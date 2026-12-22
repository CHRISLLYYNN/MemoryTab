import UIKit
import WebKit
import Photos
import AVFoundation
import Security

final class WebViewController: UIViewController, WKScriptMessageHandler, WKUIDelegate, UIPrintInteractionControllerDelegate {

    private var webView: WKWebView!
    private var printController: UIPrintInteractionController?
    private var pendingPrintPaperSize: CGSize?
    private var cachedSelphyPrinter: UIPrinter?
    private var activePrinterPicker: UIPrinterPickerController?
    private var activePrintJobs = 0
    private let selphyPrinterURLKey = "selphyPrinterURL"

    deinit {
        ExternalCameraManager.shared.cleanup()
    }

    override func didReceiveMemoryWarning() {
        super.didReceiveMemoryWarning()
        URLCache.shared.removeAllCachedResponses()
        if activePrinterPicker == nil && activePrintJobs == 0 {
            cachedSelphyPrinter = nil
            printController = nil
            pendingPrintPaperSize = nil
        }
        ExternalCameraManager.shared.purgeExpiredTempFiles()
        let notifyJs = "window.dispatchEvent(new CustomEvent('boothMemoryWarning'));"
        if Thread.isMainThread {
            webView?.evaluateJavaScript(notifyJs, completionHandler: nil)
        } else {
            DispatchQueue.main.async { [weak self] in
                self?.webView?.evaluateJavaScript(notifyJs, completionHandler: nil)
            }
        }
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        LocalServer.shared.start()

        let configuration = WKWebViewConfiguration()
        configuration.defaultWebpagePreferences.allowsContentJavaScript = true
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.add(self, name: "boothNative")
        configuration.userContentController.add(self, name: "boothBle")
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "?"
        let build = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "?"
        let nativeInfo = "window.boothNativeInfo = { platform: 'ios', systemVersion: '\(UIDevice.current.systemVersion)', appVersion: '\(version)', appBuild: '\(build)', isNative: true };"
        let injected = nativeInfo + "\n" + BlePolyfill.source + "\n" + NativeBridge.source
        configuration.userContentController.addUserScript(
            WKUserScript(source: injected, injectionTime: .atDocumentStart, forMainFrameOnly: false)
        )

        let webView = WKWebView(frame: view.bounds, configuration: configuration)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.scrollView.bounces = false
        webView.scrollView.alwaysBounceVertical = false
        // Portrait pages (especially Admin) can be taller than the screen.
        webView.scrollView.isScrollEnabled = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.backgroundColor = .black
        webView.isOpaque = false
        webView.isUserInteractionEnabled = true
        webView.navigationDelegate = self
        webView.uiDelegate = self
        view.isUserInteractionEnabled = true
        view.addSubview(webView)
        view.bringSubviewToFront(webView)
        self.webView = webView
        BleBridge.shared.webView = webView

        if let url = URL(string: "http://127.0.0.1:8080/index.html") {
            webView.load(URLRequest(url: url))
        }
    }

    // MARK: - Kiosk chrome

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        UIDevice.current.userInterfaceIdiom == .pad ? .all : .allButUpsideDown
    }

    // MARK: - WKUIDelegate

    @available(iOS 15.0, *)
    func webView(
        _ webView: WKWebView,
        decideMediaCapturePermissionsFor origin: WKSecurityOrigin,
        initiatedBy frame: WKFrameInfo,
        type: WKMediaCaptureType
    ) async -> WKPermissionDecision {
        // The app serves trusted bundled content from localhost and needs camera access for the photobooth.
        return .grant
    }

    // MARK: - WKScriptMessageHandler

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if message.name == "boothBle" {
            BleBridge.shared.handle(body)
        } else if message.name == "boothNative" {
            handleNative(body)
        }
    }

    private func handleNative(_ body: [String: Any]) {
        guard let id = body["id"] as? String, let command = body["cmd"] as? String else { return }
        let payload = body["payload"] as? [String: Any] ?? [:]

        switch command {
        case "warmPrinter":
            warmSelphy()
            respond(id: id, ok: true, value: nil)

        case "print":
            let dataUrl = payload["dataUrl"] as? String ?? ""
            let widthMm = payload["widthMm"] as? Double ?? 101.6
            let heightMm = payload["heightMm"] as? Double ?? 152.4
            printPhoto(dataUrl: dataUrl, widthMm: widthMm, heightMm: heightMm) { [weak self] ok, message in
                self?.respond(id: id, ok: ok, value: message)
            }

        case "saveImage":
            let dataUrl = payload["dataUrl"] as? String ?? ""
            saveImage(dataUrl: dataUrl) { [weak self] ok, message in
                self?.respond(id: id, ok: ok, value: message)
            }

        case "saveFile":
            let dataUrl = payload["dataUrl"] as? String ?? ""
            let filename = payload["filename"] as? String ?? "memorytab-export.zip"
            saveFile(dataUrl: dataUrl, filename: filename) { [weak self] ok, message in
                self?.respond(id: id, ok: ok, value: message)
            }

        case "startCamera":
            requestCameraAccess { [weak self] ok, message in
                self?.respond(id: id, ok: ok, value: message)
            }

        case "startMicrophone":
            requestMicrophoneAccess { [weak self] ok, message in
                self?.respond(id: id, ok: ok, value: message)
            }

        case "forgetPrinter":
            UserDefaults.standard.removeObject(forKey: selphyPrinterURLKey)
            UserDefaults.standard.removeObject(forKey: "selphyPrinterID")
            cachedSelphyPrinter = nil
            respond(id: id, ok: true, value: nil)

        case "getLicenseDeviceId":
            respond(id: id, ok: true, value: getOrCreateKeychainDeviceId())

        case "getLicenseDeviceInfo":
            let appVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
            let appBuild = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? ""
            respond(id: id, ok: true, value: [
                "deviceId": getOrCreateKeychainDeviceId(),
                "deviceName": UIDevice.current.name,
                "model": UIDevice.current.model,
                "systemName": UIDevice.current.systemName,
                "systemVersion": UIDevice.current.systemVersion,
                "appVersion": appVersion,
                "appBuild": appBuild
            ])

        case "saveLicenseSnapshot":
            let snapshot = payload["snapshot"] as? String ?? ""
            let saved = saveKeychainString(snapshot, account: keychainLicenseSnapshotAccount)
            respond(id: id, ok: saved, value: saved ? nil : "Could not save license snapshot to Keychain.")

        case "loadLicenseSnapshot":
            respond(id: id, ok: true, value: loadKeychainString(account: keychainLicenseSnapshotAccount) ?? "")

        case "clearLicenseSnapshot":
            deleteKeychainItem(account: keychainLicenseSnapshotAccount)
            respond(id: id, ok: true, value: nil)

        case "detectExternalCameras":
            respond(id: id, ok: true, value: ExternalCameraManager.shared.detectExternalCameras())

        case "selectExternalCamera":
            respond(id: id, ok: true, value: ExternalCameraManager.shared.selectCamera(payload))

        case "clearExternalCamera":
            ExternalCameraManager.shared.clearSavedCamera()
            respond(id: id, ok: true, value: ExternalCameraManager.shared.getSavedCamera())

        case "getSavedExternalCamera":
            respond(id: id, ok: true, value: ExternalCameraManager.shared.getSavedCamera())

        case "ccapiRequest":
            ExternalCameraManager.shared.ccapiRequest(payload) { [weak self] ok, value in
                self?.respond(id: id, ok: ok, value: value)
            }

        case "releaseExternalCameraFile":
            let token = payload["token"] as? String ?? ""
            ExternalCameraManager.shared.releaseTempFile(token: token)
            respond(id: id, ok: true, value: nil)

        case "cancelCcapiRequests":
            let scope = payload["scope"] as? String ?? ""
            ExternalCameraManager.shared.cancelCcapiRequests(scope: scope)
            respond(id: id, ok: true, value: nil)

        default:
            respond(id: id, ok: false, value: "Unknown command")
        }
    }

    private func respond(id: String, ok: Bool, value: Any?) {
        let detail: [String: Any] = [
            "id": id,
            "ok": ok,
            "value": value ?? NSNull()
        ]
        guard let json = try? JSONSerialization.data(withJSONObject: detail, options: []),
              let jsonString = String(data: json, encoding: .utf8) else { return }
        let script = "window.dispatchEvent(new CustomEvent('boothNativeResponse', {detail: \(jsonString)}));"
        if Thread.isMainThread {
            webView?.evaluateJavaScript(script, completionHandler: nil)
        } else {
            DispatchQueue.main.async { [weak self] in
                self?.webView?.evaluateJavaScript(script, completionHandler: nil)
            }
        }
    }

    // MARK: - Camera permission

    /// Asks iOS for camera access. This triggers the system prompt and makes the
    /// Camera toggle appear under Settings > Privacy & Security > Camera.
    private func requestCameraAccess(completion: @escaping (Bool, String?) -> Void) {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            DispatchQueue.main.async { completion(true, nil) }
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { granted in
                DispatchQueue.main.async {
                    completion(granted, granted ? nil : "Camera access was denied.")
                }
            }
        case .denied, .restricted:
            DispatchQueue.main.async {
                completion(false, "Camera access is turned off for this app. Enable it in Settings > Privacy & Security > Camera.")
            }
        @unknown default:
            DispatchQueue.main.async { completion(false, "Camera access is unavailable.") }
        }
    }

    /// Asks iOS for microphone access so Audio & Video Guestbook greetings prompt cleanly.
    private func requestMicrophoneAccess(completion: @escaping (Bool, String?) -> Void) {
        switch AVCaptureDevice.authorizationStatus(for: .audio) {
        case .authorized:
            DispatchQueue.main.async { completion(true, nil) }
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .audio) { granted in
                DispatchQueue.main.async {
                    completion(granted, granted ? nil : "Microphone access was denied.")
                }
            }
        case .denied, .restricted:
            DispatchQueue.main.async {
                completion(false, "Microphone access is turned off for this app. Enable it in Settings > Privacy & Security > Microphone.")
            }
        @unknown default:
            DispatchQueue.main.async { completion(false, "Microphone access is unavailable.") }
        }
    }

    // MARK: - AirPrint (Canon SELPHY CP1500)

    /// Wakes the saved SELPHY early (when the guest starts) so it is ready when the photo is sent.
    private func warmSelphy() {
        guard let saved = UserDefaults.standard.string(forKey: selphyPrinterURLKey),
              !saved.isEmpty,
              let printerURL = URL(string: saved) else { return }
        let printer = (cachedSelphyPrinter?.url == printerURL) ? cachedSelphyPrinter! : UIPrinter(url: printerURL)
        cachedSelphyPrinter = printer
        if printer.displayName.isEmpty {
            printer.contactPrinter { _ in }
        }
    }

    private func printPhoto(
        dataUrl: String,
        widthMm: Double,
        heightMm: Double,
        completion: @escaping (Bool, String?) -> Void
    ) {
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            guard let data = self?.decodeDataURL(dataUrl), let image = UIImage(data: data) else {
                DispatchQueue.main.async {
                    completion(false, "The print image could not be read.")
                }
                return
            }
            DispatchQueue.main.async { [weak self] in
                guard let self = self else {
                    completion(false, "The print view is unavailable.")
                    return
                }
                self.presentPrintJob(image: image, widthMm: widthMm, heightMm: heightMm, completion: completion)
            }
        }
    }

    private func presentPrintJob(
        image: UIImage,
        widthMm: Double,
        heightMm: Double,
        completion: @escaping (Bool, String?) -> Void
    ) {
        activePrintJobs += 1
        var finished = false
        let finishPrint: (Bool, String?) -> Void = { [weak self] ok, msg in
            guard !finished else { return }
            finished = true
            if let self = self, self.activePrintJobs > 0 {
                self.activePrintJobs -= 1
            }
            completion(ok, msg)
        }

        let controller = UIPrintInteractionController.shared
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .photo
        let isThermal = abs(widthMm - 80.0) < 5.0
        info.jobName = isThermal ? "Memory Tab Receipt" : "Memory Tab 4x6"
        info.orientation = widthMm > heightMm ? .landscape : .portrait
        info.duplex = .none
        // skip the extra copies and paper screens so the job goes out straight away
        controller.showsNumberOfCopies = false
        controller.showsPaperSelectionForLoadedPapers = false
        controller.printInfo = info
        controller.delegate = self
        // Use a custom aspect-fit renderer instead of printingItem so AirPrint never
        // aspect-fill crops or stretches a 4x6 / 2x6x2 layout across Canon tear-off tabs.
        controller.printingItem = nil
        controller.printPageRenderer = BoothPhotoPrintRenderer(image: image)
        printController = controller

        // Convert requested paper size (mm) to points (72pt/in). Used for paper selection.
        let targetW = CGFloat(max(1.0, widthMm) / 25.4 * 72.0)
        let targetH = CGFloat(max(1.0, heightMm) / 25.4 * 72.0)
        pendingPrintPaperSize = CGSize(width: targetW, height: targetH)

        let sendToPrinter: (UIPrinter) -> Void = { [weak self] printer in
            info.printerID = printer.url.absoluteString
            controller.printInfo = info
            controller.print(to: printer) { _, completed, error in
                DispatchQueue.main.async {
                    controller.printPageRenderer = nil
                    self?.printController = nil
                    self?.pendingPrintPaperSize = nil
                    if let error = error {
                        // Reset only the in-memory Bonjour handle on failure so the next print
                        // can re-contact the saved printer instead of forcing the picker dialog.
                        self?.cachedSelphyPrinter = nil
                        finishPrint(false, error.localizedDescription)
                        return
                    }
                    finishPrint(completed, nil)
                }
            }
        }

        let presentPicker: () -> Void = { [weak self] in
            DispatchQueue.main.async {
                guard let self = self else {
                    finishPrint(false, "The print view is unavailable.")
                    return
                }
                let picker = UIPrinterPickerController(initiallySelectedPrinter: self.cachedSelphyPrinter)
                self.activePrinterPicker = picker
                let anchor = CGRect(
                    x: self.view.bounds.midX - 1,
                    y: self.view.bounds.midY - 1,
                    width: 2,
                    height: 2
                )
                picker.present(from: anchor, in: self.view, animated: true) { [weak self] ctrl, userDidSelect, error in
                    DispatchQueue.main.async {
                        guard let self = self else {
                            finishPrint(false, "The print view is unavailable.")
                            return
                        }
                        self.activePrinterPicker = nil
                        guard userDidSelect, let selected = ctrl.selectedPrinter else {
                            controller.printPageRenderer = nil
                            self.printController = nil
                            self.pendingPrintPaperSize = nil
                            finishPrint(false, error?.localizedDescription ?? "Printing was cancelled.")
                            return
                        }
                        UserDefaults.standard.set(selected.url.absoluteString, forKey: self.selphyPrinterURLKey)
                        UserDefaults.standard.removeObject(forKey: "selphyPrinterID")
                        self.cachedSelphyPrinter = selected
                        if selected.displayName.isEmpty {
                            selected.contactPrinter { _ in
                                DispatchQueue.main.async { sendToPrinter(selected) }
                            }
                        } else {
                            sendToPrinter(selected)
                        }
                    }
                }
            }
        }

        // Fast path: if we already have the contacted UIPrinter in memory (same session or warmed),
        // print straight to it without re-running contactPrinter (which can transiently return false
        // right after a print job finishes on Canon SELPHY).
        if let printer = cachedSelphyPrinter, !printer.displayName.isEmpty {
            sendToPrinter(printer)
            return
        }

        // Cold-start path: resolve the saved UIPrinter URL via Bonjour before printing so
        // displayName is populated (prevents "Printing to (null)"). Retry once on slow wake.
        if let saved = UserDefaults.standard.string(forKey: selphyPrinterURLKey),
           !saved.isEmpty,
           let printerURL = URL(string: saved) {
            let printer = UIPrinter(url: printerURL)
            cachedSelphyPrinter = printer

            func attemptContact(retriesLeft: Int) {
                printer.contactPrinter { [weak self] available in
                    DispatchQueue.main.async {
                        guard let self = self else {
                            finishPrint(false, "The print view is unavailable.")
                            return
                        }
                        if (available && !printer.displayName.isEmpty) || !printer.displayName.isEmpty {
                            sendToPrinter(printer)
                        } else if retriesLeft > 0 {
                            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
                                attemptContact(retriesLeft: retriesLeft - 1)
                            }
                        } else {
                            UserDefaults.standard.removeObject(forKey: self.selphyPrinterURLKey)
                            self.cachedSelphyPrinter = nil
                            presentPicker()
                        }
                    }
                }
            }

            attemptContact(retriesLeft: 1)
            return
        }

        presentPicker()
    }

    func printInteractionController(
        _ printInteractionController: UIPrintInteractionController,
        choosePaper paperList: [UIPrintPaper]
    ) -> UIPrintPaper {

        // Pick paper by the actual requested print size (supports 4x6, 4x6 landscape, 2x6, and thermal receipts).
        if let target = pendingPrintPaperSize {
            return UIPrintPaper.bestPaper(forPageSize: target, withPapersFrom: paperList)
        }
        let orientation = printInteractionController.printInfo?.orientation ?? .portrait
        let target = (orientation == .landscape) ? CGSize(width: 432, height: 288) : CGSize(width: 288, height: 432)
        return UIPrintPaper.bestPaper(forPageSize: target, withPapersFrom: paperList)
    }

    private final class BoothPhotoPrintRenderer: UIPrintPageRenderer {
        private let image: UIImage

        init(image: UIImage) {
            self.image = image
            super.init()
            self.headerHeight = 0
            self.footerHeight = 0
        }

        override var numberOfPages: Int { 1 }

        override func drawPage(at pageIndex: Int, in printableRect: CGRect) {
            let targetRect = (paperRect.width > 1 && paperRect.height > 1) ? paperRect : printableRect
            UIColor.white.setFill()
            UIRectFill(paperRect.union(targetRect))

            let imgW = max(1, image.size.width)
            let imgH = max(1, image.size.height)
            let scale = min(targetRect.width / imgW, targetRect.height / imgH)
            let drawW = imgW * scale
            let drawH = imgH * scale
            let drawRect = CGRect(
                x: targetRect.midX - drawW * 0.5,
                y: targetRect.midY - drawH * 0.5,
                width: drawW,
                height: drawH
            )
            image.draw(in: drawRect)
        }
    }

    // MARK: - Save to Photos

    private func saveImage(dataUrl: String, completion: @escaping (Bool, String?) -> Void) {
        func finish(_ ok: Bool, _ message: String?) {
            DispatchQueue.main.async { completion(ok, message) }
        }

        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            guard let data = self?.decodeDataURL(dataUrl), UIImage(data: data) != nil else {
                finish(false, "The image could not be read.")
                return
            }
            PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
                guard status == .authorized || status == .limited else {
                    finish(false, "Photo library access is turned off for this app. Enable it in Settings > Privacy & Security > Photos > Memory Tab.")
                    return
                }
                PHPhotoLibrary.shared().performChanges({
                    // Store the original encoded bytes so animated GIFs and full-res JPEGs keep their format.
                    let request = PHAssetCreationRequest.forAsset()
                    request.addResource(with: .photo, data: data, options: nil)
                }) { success, error in
                    finish(success, error?.localizedDescription)
                }
            }
        }
    }

    private func saveFile(dataUrl: String, filename: String, completion: @escaping (Bool, String?) -> Void) {
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            guard let data = self?.decodeDataURL(dataUrl) else {
                DispatchQueue.main.async { completion(false, "Could not read file data.") }
                return
            }
            let cleaned = filename.trimmingCharacters(in: .whitespacesAndNewlines)
                .replacingOccurrences(of: "[^a-zA-Z0-9._-]", with: "_", options: .regularExpression)
            let safeName = cleaned.isEmpty ? "memorytab-export.zip" : cleaned
            let fileURL = FileManager.default.temporaryDirectory.appendingPathComponent(safeName)

            do {
                try data.write(to: fileURL, options: .atomic)
            } catch {
                DispatchQueue.main.async { completion(false, error.localizedDescription) }
                return
            }

            DispatchQueue.main.async { [weak self] in
                guard let self = self else {
                    try? FileManager.default.removeItem(at: fileURL)
                    completion(false, "The share view is unavailable.")
                    return
                }
                let activity = UIActivityViewController(activityItems: [fileURL], applicationActivities: nil)
                if let popover = activity.popoverPresentationController {
                    popover.sourceView = self.view
                    popover.sourceRect = CGRect(
                        x: self.view.bounds.midX - 1,
                        y: self.view.bounds.midY - 1,
                        width: 2,
                        height: 2
                    )
                    popover.permittedArrowDirections = []
                }
                activity.completionWithItemsHandler = { _, completed, _, error in
                    try? FileManager.default.removeItem(at: fileURL)
                    if let error = error {
                        completion(false, error.localizedDescription)
                    } else {
                        completion(completed, nil)
                    }
                }
                self.present(activity, animated: true)
            }
        }
    }

    private func decodeDataURL(_ value: String) -> Data? {
        guard let comma = value.firstIndex(of: ",") else { return nil }
        let encoded = String(value[value.index(after: comma)...])
        return Data(base64Encoded: encoded)
    }

    // MARK: - Keychain (Persistent Licensing & Device ID)

    private var keychainService: String {
        Bundle.main.bundleIdentifier ?? "com.memorytab.photobooth"
    }
    private let keychainDeviceIdAccount = "memorytab.license.device_id"
    private let keychainLicenseSnapshotAccount = "memorytab.license.snapshot"

    private func getOrCreateKeychainDeviceId() -> String {
        if let existing = loadKeychainString(account: keychainDeviceIdAccount), !existing.isEmpty {
            return existing
        }
        let generated = UIDevice.current.identifierForVendor?.uuidString ?? UUID().uuidString
        _ = saveKeychainString(generated, account: keychainDeviceIdAccount)
        return generated
    }

    private func saveKeychainString(_ value: String, account: String) -> Bool {
        guard let data = value.data(using: .utf8) else { return false }
        let baseQuery: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: keychainService,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(baseQuery as CFDictionary)
        var item = baseQuery
        item[kSecValueData as String] = data
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        let status = SecItemAdd(item as CFDictionary, nil)
        return status == errSecSuccess
    }

    private func loadKeychainString(account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: keychainService,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess, let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private func deleteKeychainItem(account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: keychainService,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
    }
}

extension WebViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, didReceive response: URLResponse,
                 navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let http = response as? HTTPURLResponse, http.statusCode >= 400 {
            showLoadError("Server returned error \(http.statusCode). The bundled www folder may be missing.")
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        view.subviews.filter { $0.tag == 999 }.forEach { $0.removeFromSuperview() }
        webView.becomeFirstResponder()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        showLoadError(error.localizedDescription)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        showLoadError(error.localizedDescription)
    }

    private func showLoadError(_ message: String) {
        view.subviews.filter { $0.tag == 999 }.forEach { $0.removeFromSuperview() }
        let label = UILabel(frame: view.bounds.insetBy(dx: 24, dy: 80))
        label.tag = 999
        label.textColor = .white
        label.numberOfLines = 0
        label.textAlignment = .center
        label.font = .systemFont(ofSize: 16, weight: .semibold)
        label.text = "Could not load the photobooth.\n\n\(message)"
        view.addSubview(label)
    }
}
