import Foundation
import AVFoundation
import CoreMedia

/// Independent native iOS external camera discovery, preference storage, and
/// Canon CCAPI HTTP/HTTPS network proxy (URLSession).
///
/// Why native CCAPI proxy:
/// - WKWebView serves the bundled app from http://127.0.0.1:8080.
/// - Canon cameras do not return CORS headers or handle OPTIONS preflights, so
///   direct JS fetch() to the camera IP fails in WKWebView.
/// - Routing CCAPI requests through URLSession avoids CORS completely while
///   preserving standard TLS validation and ephemeral (no-cookie) sessions.
/// - Full-resolution DSLR JPEGs stream via URLSessionDownloadTask directly to
///   temporary files served on http://127.0.0.1:8080/__extcam_tmp/<token>
///   so WKWebView never parses multi-megabyte Base64 strings inline.
///
/// Hardware/API honesty:
/// - iPadOS 17+ (including iPad A16) exposes USB-C UVC webcams & UVC HDMI
///   capture cards via AVCaptureDevice.DeviceType.external.
/// - Apple restricts USBDriverKit to M-series iPads. Raw USB DSLR tethering is
///   not available on iPad A16; original DSLR stills use Wi-Fi APIs such as
///   Canon CCAPI.
///
/// Completely isolated from AirPrint, BleBridge (Vozy G80), and Keychain licensing.
final class ExternalCameraManager {

    static let shared = ExternalCameraManager()

    struct TempFileEntry {
        let url: URL
        let mimeType: String
        let byteLength: Int64
        let createdAt: Date
    }

    private let prefsKeyId = "memorytab_external_camera_id"
    private let prefsKeyName = "memorytab_external_camera_name"
    private let prefsKeySource = "memorytab_external_camera_source"
    private let maxResponseBytes = 40 * 1024 * 1024 // 40 MB safety cap for original DSLR JPEGs
    private let maxBase64Bytes = 4 * 1024 * 1024    // 4 MB cap for inline base64 bridge responses
    private let maxRetainedTempFiles = 4
    private let tempFileTtlSeconds: TimeInterval = 300

    private let stateLock = NSLock()
    private var activeTasks: [String: (scope: String, task: URLSessionTask)] = [:]
    private var tempFiles: [String: TempFileEntry] = [:]
    private let tempDir: URL = FileManager.default.temporaryDirectory
        .appendingPathComponent("memorytab_extcam", isDirectory: true)

    private lazy var ccapiSession: URLSession = {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.requestCachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        cfg.urlCache = nil
        cfg.httpShouldSetCookies = false
        cfg.httpCookieStorage = nil
        cfg.timeoutIntervalForRequest = 12
        cfg.timeoutIntervalForResource = 35
        cfg.httpMaximumConnectionsPerHost = 6
        return URLSession(configuration: cfg)
    }()

    private init() {
        purgeTempDirectory()
    }

    // MARK: - Native External Camera Discovery

    func detectExternalCameras() -> [String: Any] {
        var externalList: [[String: Any]] = []
        var notes = ""

        if #available(iOS 17.0, *) {
            let session = AVCaptureDevice.DiscoverySession(
                deviceTypes: [.external],
                mediaType: .video,
                position: .unspecified
            )
            for device in session.devices {
                let maxRes = highestResolution(for: device)
                let lowerName = device.localizedName.lowercased()
                let suggestedSource = (lowerName.contains("hdmi") || lowerName.contains("capture") || lowerName.contains("cam link") || lowerName.contains("elgato") || lowerName.contains("avermedia"))
                    ? "hdmi_capture"
                    : "uvc_webcam"
                externalList.append([
                    "id": device.uniqueID,
                    "name": device.localizedName,
                    "manufacturer": device.manufacturer,
                    "protocol": "uvc_avfoundation",
                    "suggestedSource": suggestedSource,
                    "maxWidth": maxRes.width,
                    "maxHeight": maxRes.height,
                    "maxResolution": maxRes.width > 0 ? "\(maxRes.width)×\(maxRes.height)" : ""
                ])
            }
            notes = externalList.isEmpty
                ? "No USB-C UVC external camera detected. iPadOS 17+ supports UVC webcams & UVC HDMI capture cards. For DSLR original JPEGs on iPad A16, use Canon CCAPI over Wi-Fi."
                : "Detected via AVFoundation (.external) on iPadOS 17+. Native IDs are used for diagnostics; preview matches WebRTC videoinput."
        } else {
            notes = "External USB-C UVC cameras require iPadOS 17.0 or later. Use Canon CCAPI over Wi-Fi on older iPadOS versions."
        }

        return [
            "platform": "ios",
            "externalCameras": externalList,
            "usbVideoDevices": [],
            "usbPtpDevices": [],
            "saved": getSavedCamera(),
            "notes": notes
        ]
    }

    func selectCamera(_ payload: [String: Any]) -> [String: Any] {
        let id = (payload["id"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let name = (payload["name"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let source = (payload["source"] as? String ?? "uvc_webcam").trimmingCharacters(in: .whitespacesAndNewlines)
        UserDefaults.standard.set(id, forKey: prefsKeyId)
        UserDefaults.standard.set(name, forKey: prefsKeyName)
        UserDefaults.standard.set(source, forKey: prefsKeySource)
        return getSavedCamera()
    }

    func clearSavedCamera() {
        UserDefaults.standard.removeObject(forKey: prefsKeyId)
        UserDefaults.standard.removeObject(forKey: prefsKeyName)
        UserDefaults.standard.removeObject(forKey: prefsKeySource)
    }

    func getSavedCamera() -> [String: Any] {
        let id = UserDefaults.standard.string(forKey: prefsKeyId) ?? ""
        let name = UserDefaults.standard.string(forKey: prefsKeyName) ?? ""
        let source = UserDefaults.standard.string(forKey: prefsKeySource) ?? "builtin"
        return [
            "id": id,
            "name": name,
            "source": source
        ]
    }

    // MARK: - Native Canon CCAPI HTTP/HTTPS Proxy

    func ccapiRequest(_ payload: [String: Any], completion: @escaping (Bool, Any?) -> Void) {
        let rawUrl = (payload["url"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: rawUrl),
              let scheme = url.scheme?.lowercased(),
              (scheme == "http" || scheme == "https"),
              let host = url.host?.lowercased(),
              !host.isEmpty else {
            completion(false, "Invalid camera API URL. Use an http:// or https:// address on your local camera Wi-Fi network.")
            return
        }

        // Prevent accidentally querying the app's own embedded LocalServer.
        if host == "127.0.0.1" || host == "localhost" || host == "::1" || host == "0.0.0.0" {
            completion(false, "Camera API URL cannot point to the tablet itself (localhost/127.0.0.1). Enter the Canon camera IP address.")
            return
        }

        let allowedMethods: Set<String> = ["GET", "POST", "PUT", "DELETE"]
        let method = (payload["method"] as? String ?? "GET").uppercased()
        guard allowedMethods.contains(method) else {
            completion(false, "Unsupported HTTP method: \(method)")
            return
        }

        let timeoutMs = payload["timeoutMs"] as? Double ?? 8000
        let timeoutSec = max(1.0, min(60.0, timeoutMs / 1000.0))
        let responseType = (payload["responseType"] as? String ?? "json").lowercased()
        let scope = (payload["scope"] as? String ?? "control").lowercased()

        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalAndRemoteCacheData, timeoutInterval: timeoutSec)
        request.httpMethod = method

        if let headers = payload["headers"] as? [String: String] {
            for (k, v) in headers {
                let lower = k.lowercased()
                // Never forward sensitive browser-level headers unintentionally.
                if lower == "host" || lower == "cookie" { continue }
                request.setValue(v, forHTTPHeaderField: k)
            }
        }

        if let bodyString = payload["body"] as? String, !bodyString.isEmpty, method != "GET" {
            request.httpBody = bodyString.data(using: .utf8)
            if request.value(forHTTPHeaderField: "Content-Type") == nil {
                request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            }
        }

        let taskKey = UUID().uuidString

        if responseType == "file" {
            let task = ccapiSession.downloadTask(with: request) { [weak self] tempLocation, response, error in
                guard let self = self else {
                    if let loc = tempLocation { try? FileManager.default.removeItem(at: loc) }
                    return
                }
                self.unregisterTask(key: taskKey)

                if let error = error as NSError? {
                    if let loc = tempLocation { try? FileManager.default.removeItem(at: loc) }
                    let message = self.friendlyNetworkErrorMessage(error)
                    DispatchQueue.main.async { completion(false, message) }
                    return
                }

                let http = response as? HTTPURLResponse
                let status = http?.statusCode ?? 0
                let contentType = http?.value(forHTTPHeaderField: "Content-Type") ?? "image/jpeg"
                let ok = (200...299).contains(status)

                guard ok else {
                    var errText = ""
                    if let loc = tempLocation {
                        if let fh = try? FileHandle(forReadingFrom: loc) {
                            let sample = (try? fh.read(upToCount: 16 * 1024)) ?? Data()
                            try? fh.close()
                            errText = String(data: sample, encoding: .utf8) ?? ""
                        }
                        try? FileManager.default.removeItem(at: loc)
                    }
                    var result: [String: Any] = [
                        "ok": false,
                        "status": status,
                        "contentType": contentType,
                        "byteLength": 0,
                        "text": errText,
                        "isBase64": false,
                        "isFile": false
                    ]
                    if status == 401 {
                        result["authRequired"] = true
                        result["error"] = "Camera requested authentication (HTTP 401). Check CCAPI authentication settings on the camera."
                    }
                    DispatchQueue.main.async { completion(true, result) }
                    return
                }

                guard let loc = tempLocation else {
                    DispatchQueue.main.async { completion(false, "Temporary camera transfer file was missing.") }
                    return
                }

                let attrs = try? FileManager.default.attributesOfItem(atPath: loc.path)
                let byteLength = (attrs?[.size] as? NSNumber)?.int64Value ?? 0
                if byteLength <= 0 {
                    try? FileManager.default.removeItem(at: loc)
                    DispatchQueue.main.async { completion(false, "Camera returned an empty image file.") }
                    return
                }
                if byteLength > Int64(self.maxResponseBytes) {
                    try? FileManager.default.removeItem(at: loc)
                    DispatchQueue.main.async { completion(false, "Camera response exceeded maximum supported size (40 MB).") }
                    return
                }

                guard let stored = self.storeDownloadedTempFile(from: loc, mimeType: contentType, byteLength: byteLength) else {
                    try? FileManager.default.removeItem(at: loc)
                    DispatchQueue.main.async { completion(false, "Could not prepare temporary photo file for display.") }
                    return
                }

                let result: [String: Any] = [
                    "ok": true,
                    "status": status,
                    "contentType": contentType,
                    "byteLength": byteLength,
                    "isBase64": false,
                    "isFile": true,
                    "fileToken": stored.token,
                    "tempUrl": "http://127.0.0.1:8080/__extcam_tmp/\(stored.token)"
                ]
                DispatchQueue.main.async { completion(true, result) }
            }
            registerTask(key: taskKey, scope: scope, task: task)
            task.resume()
            return
        }

        let task = ccapiSession.dataTask(with: request) { [weak self] data, response, error in
            guard let self = self else { return }
            self.unregisterTask(key: taskKey)

            if let error = error as NSError? {
                let message = self.friendlyNetworkErrorMessage(error)
                DispatchQueue.main.async {
                    completion(false, message)
                }
                return
            }

            let http = response as? HTTPURLResponse
            let status = http?.statusCode ?? 0
            let contentType = http?.value(forHTTPHeaderField: "Content-Type") ?? ""
            let bodyData = data ?? Data()

            if bodyData.count > self.maxResponseBytes {
                DispatchQueue.main.async {
                    completion(false, "Camera response exceeded maximum supported size (40 MB).")
                }
                return
            }

            let ok = (200...299).contains(status)
            if responseType == "base64" && ok && bodyData.count > self.maxBase64Bytes {
                DispatchQueue.main.async {
                    completion(false, "Image exceeds inline bridge limit; use temporary file transfer.")
                }
                return
            }

            var result: [String: Any] = [
                "ok": ok,
                "status": status,
                "contentType": contentType,
                "byteLength": bodyData.count,
                "isFile": false
            ]

            if status == 401 {
                result["authRequired"] = true
                result["error"] = "Camera requested authentication (HTTP 401). Check CCAPI authentication settings on the camera."
            }

            if responseType == "base64" && ok {
                result["base64"] = bodyData.base64EncodedString()
                result["isBase64"] = true
            } else {
                result["text"] = String(data: bodyData, encoding: .utf8) ?? ""
                result["isBase64"] = false
            }

            DispatchQueue.main.async {
                completion(true, result)
            }
        }
        registerTask(key: taskKey, scope: scope, task: task)
        task.resume()
    }

    func tempFileInfo(forToken token: String) -> TempFileEntry? {
        guard isValidToken(token) else { return nil }
        stateLock.lock()
        let entry = tempFiles[token]
        stateLock.unlock()
        guard let valid = entry, FileManager.default.fileExists(atPath: valid.url.path) else {
            return nil
        }
        return valid
    }

    func releaseTempFile(token: String) {
        guard isValidToken(token) else { return }
        stateLock.lock()
        let removed = tempFiles.removeValue(forKey: token)
        stateLock.unlock()
        if let entry = removed {
            try? FileManager.default.removeItem(at: entry.url)
        }
    }

    func cancelCcapiRequests(scope: String) {
        let cleanScope = scope.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let matchAll = cleanScope.isEmpty || cleanScope == "all"
        stateLock.lock()
        var toCancel: [URLSessionTask] = []
        var keysToRemove: [String] = []
        for (key, item) in activeTasks {
            if matchAll || item.scope == cleanScope {
                toCancel.append(item.task)
                keysToRemove.append(key)
            }
        }
        for key in keysToRemove {
            activeTasks.removeValue(forKey: key)
        }
        stateLock.unlock()
        for task in toCancel {
            task.cancel()
        }
    }

    func cleanup() {
        cancelCcapiRequests(scope: "all")
        purgeTempDirectory()
    }

    func purgeExpiredTempFiles() {
        let now = Date()
        var expired: [TempFileEntry] = []
        stateLock.lock()
        for (token, entry) in tempFiles where now.timeIntervalSince(entry.createdAt) > tempFileTtlSeconds {
            if let removed = tempFiles.removeValue(forKey: token) {
                expired.append(removed)
            }
        }
        stateLock.unlock()
        for entry in expired {
            try? FileManager.default.removeItem(at: entry.url)
        }
    }

    // MARK: - Task & Temp File Helpers

    private func registerTask(key: String, scope: String, task: URLSessionTask) {
        stateLock.lock()
        activeTasks[key] = (scope: scope, task: task)
        stateLock.unlock()
    }

    private func unregisterTask(key: String) {
        stateLock.lock()
        activeTasks.removeValue(forKey: key)
        stateLock.unlock()
    }

    private func isValidToken(_ token: String) -> Bool {
        return !token.isEmpty && token.range(of: "^[A-Za-z0-9-]+$", options: .regularExpression) != nil
    }

    private func storeDownloadedTempFile(from sourceURL: URL, mimeType: String, byteLength: Int64) -> (token: String, entry: TempFileEntry)? {
        do {
            try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true)
            let token = UUID().uuidString
            let destURL = tempDir.appendingPathComponent("\(token).jpg")
            if FileManager.default.fileExists(atPath: destURL.path) {
                try? FileManager.default.removeItem(at: destURL)
            }
            try FileManager.default.moveItem(at: sourceURL, to: destURL)
            let entry = TempFileEntry(url: destURL, mimeType: mimeType, byteLength: byteLength, createdAt: Date())

            var evicted: [TempFileEntry] = []
            let now = Date()
            stateLock.lock()
            // Evict expired files or excess oldest entries so abandoned sessions never accumulate disk bloat.
            for (k, existing) in tempFiles {
                if now.timeIntervalSince(existing.createdAt) > tempFileTtlSeconds {
                    if let rm = tempFiles.removeValue(forKey: k) {
                        evicted.append(rm)
                    }
                }
            }
            tempFiles[token] = entry
            if tempFiles.count > maxRetainedTempFiles {
                let sorted = tempFiles.sorted { $0.value.createdAt < $1.value.createdAt }
                let dropCount = tempFiles.count - maxRetainedTempFiles
                for (k, _) in sorted.prefix(dropCount) where k != token {
                    if let rm = tempFiles.removeValue(forKey: k) {
                        evicted.append(rm)
                    }
                }
            }
            stateLock.unlock()

            for stale in evicted {
                try? FileManager.default.removeItem(at: stale.url)
            }
            return (token, entry)
        } catch {
            return nil
        }
    }

    private func purgeTempDirectory() {
        stateLock.lock()
        let entries = Array(tempFiles.values)
        tempFiles.removeAll()
        stateLock.unlock()

        for entry in entries {
            try? FileManager.default.removeItem(at: entry.url)
        }
        try? FileManager.default.removeItem(at: tempDir)
        try? FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true)
    }

    private func friendlyNetworkErrorMessage(_ error: NSError) -> String {
        switch error.code {
        case NSURLErrorCancelled:
            return "Camera request was cancelled."
        case NSURLErrorTimedOut:
            return "Camera timed out. Check Wi-Fi connection and confirm the Canon camera is awake."
        case NSURLErrorCannotConnectToHost, NSURLErrorNetworkConnectionLost, NSURLErrorNotConnectedToInternet:
            return "Cannot reach the Canon camera. Confirm the tablet is connected to the camera's Wi-Fi/LAN and CCAPI is enabled."
        case NSURLErrorServerCertificateUntrusted, NSURLErrorSecureConnectionFailed:
            return "TLS certificate error connecting to the camera. On an isolated camera Wi-Fi network, use the camera's HTTP CCAPI address or trust its certificate."
        default:
            return error.localizedDescription
        }
    }

    // MARK: - Helpers

    private func highestResolution(for device: AVCaptureDevice) -> (width: Int, height: Int) {
        var bestW = 0
        var bestH = 0
        var bestArea = 0
        for format in device.formats {
            let dims = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
            let w = Int(dims.width)
            let h = Int(dims.height)
            let area = w * h
            if area > bestArea {
                bestArea = area
                bestW = w
                bestH = h
            }
        }
        return (bestW, bestH)
    }
}
