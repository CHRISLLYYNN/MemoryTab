import Foundation
import CoreBluetooth
import WebKit

/// Exposes just enough of the Web Bluetooth API for the existing web app to
/// talk to the Vozy G80 through native CoreBluetooth.
final class BleBridge: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {

    static let shared = BleBridge()

    weak var webView: WKWebView?

    private var central: CBCentralManager!
    private var peripherals: [String: CBPeripheral] = [:]
    private var servicesByDevice: [String: [String: CBService]] = [:]
    private var charsByService: [String: [String: CBCharacteristic]] = [:]

    private var pending: [String: (Result<Any, Error>) -> Void] = [:]
    private var connectWaiters: [String: (Result<Any, Error>) -> Void] = [:]
    private var writeWaiters: [String: (Result<Any, Error>) -> Void] = [:]
    private var readWaiters: [String: (Result<Any, Error>) -> Void] = [:]
    private var discoveryRemaining: [String: Int] = [:]

    /// One write request at a time, split into chunks that CoreBluetooth will accept whole.
    private struct WriteJob {
        let id: String
        let peripheral: CBPeripheral
        let characteristic: CBCharacteristic
        let type: CBCharacteristicWriteType
        let chunks: [Data]
        var next: Int
    }
    private var writeJob: WriteJob?

    private var scanId: String?
    private var discovered: [CBPeripheral] = []
    private var scanTimer: DispatchWorkItem?

    private enum BridgeError: LocalizedError {
        case unavailable(String)
        var errorDescription: String? {
            switch self { case .unavailable(let message): return message }
        }
    }

    override init() {
        super.init()
        central = CBCentralManager(delegate: self, queue: .main)
    }

    // MARK: - JS message entry point

    func handle(_ body: [String: Any]) {
        guard let id = body["id"] as? String, let command = body["cmd"] as? String else { return }
        let payload = body["payload"] as? [String: Any] ?? [:]

        pending[id] = { [weak self] result in
            switch result {
            case .success(let value): self?.respond(id: id, ok: true, value: value)
            case .failure(let error): self?.respond(id: id, ok: false, value: error.localizedDescription)
            }
        }

        switch command {
        case "requestDevice":
            requestDevice(id)
        case "scanPrinters":
            scanPrinters(id)
        case "getDevices":
            getDevices(id)
        case "connect":
            guard let deviceId = payload["deviceId"] as? String else { reject(id, "Missing device id"); return }
            connect(id, deviceId)
        case "getServices":
            guard let deviceId = payload["deviceId"] as? String else { reject(id, "Missing device id"); return }
            services(id, deviceId)
        case "getCharacteristics":
            guard let serviceId = payload["serviceId"] as? String else { reject(id, "Missing service id"); return }
            characteristics(id, serviceId)
        case "write":
            guard let deviceId = payload["deviceId"] as? String,
                  let serviceId = payload["serviceId"] as? String,
                  let charId = payload["charId"] as? String else { reject(id, "Missing write target"); return }
            write(id, deviceId, serviceId, charId, payload["data"] as? [Int] ?? [])
        case "read":
            guard let serviceId = payload["serviceId"] as? String,
                  let charId = payload["charId"] as? String else { reject(id, "Missing read target"); return }
            read(id, serviceId, charId)
        case "disconnect":
            guard let deviceId = payload["deviceId"] as? String else { reject(id, "Missing device id"); return }
            disconnect(id, deviceId)
        case "isConnected":
            let connected = (payload["deviceId"] as? String).flatMap { peripherals[$0] }?.state == .connected
            resolve(id, connected)
        default:
            reject(id, "Unknown Bluetooth command")
        }
    }

    // MARK: - Commands

    private func requestDevice(_ id: String) {
        guard central.state == .poweredOn else { reject(id, "Bluetooth is not available on this device."); return }
        scanTimer?.cancel()
        scanId = id
        discovered = []
        central.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: false])

        let timer = DispatchWorkItem { [weak self] in
            guard let self = self, let scanId = self.scanId else { return }
            self.central.stopScan()
            self.scanId = nil
            let chosen = self.discovered.first { BleBridge.looksLikePrinter($0.name) } ?? self.discovered.first
            self.discovered.removeAll()
            guard let peripheral = chosen else {
                self.reject(scanId, "No Bluetooth printer was found. Switch the printer on and try again.")
                return
            }
            let did = peripheral.identifier.uuidString
            self.peripherals[did] = peripheral
            self.resolve(scanId, ["id": did, "name": peripheral.name ?? "Vozy G80", "connected": peripheral.state == .connected])
        }
        scanTimer = timer
        DispatchQueue.main.asyncAfter(deadline: .now() + 6, execute: timer)
    }

    /// Lists every named Bluetooth device nearby so the operator can pick the printer.
    private func scanPrinters(_ id: String) {
        guard central.state == .poweredOn else { reject(id, "Bluetooth is not available on this device."); return }
        scanTimer?.cancel()
        scanId = nil
        discovered = []
        central.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: false])

        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in
            guard let self = self else { return }
            self.central.stopScan()
            var list: [[String: Any]] = []
            for peripheral in self.discovered {
                guard let name = peripheral.name, !name.isEmpty else { continue }
                let did = peripheral.identifier.uuidString
                self.peripherals[did] = peripheral
                list.append(["id": did, "name": name, "connected": peripheral.state == .connected])
            }
            self.discovered.removeAll()
            self.resolve(id, list)
        }
    }

    private func getDevices(_ id: String) {
        guard let saved = UserDefaults.standard.string(forKey: "encantarPrinterId"),
              let uuid = UUID(uuidString: saved) else { resolve(id, []); return }
        let found = central.retrievePeripherals(withIdentifiers: [uuid])
        for peripheral in found { peripherals[peripheral.identifier.uuidString] = peripheral }
        resolve(id, found.map { ["id": $0.identifier.uuidString, "name": $0.name ?? "Vozy G80", "connected": $0.state == .connected] })
    }

    private func connect(_ id: String, _ deviceId: String) {
        guard let peripheral = peripherals[deviceId] else { reject(id, "That printer is no longer available."); return }
        peripheral.delegate = self
        connectWaiters[deviceId] = { [weak self] result in self?.finish(id, result) }
        central.connect(peripheral, options: nil)
    }

    private func services(_ id: String, _ deviceId: String) {
        guard let map = servicesByDevice[deviceId] else { reject(id, "Printer is not connected."); return }
        resolve(id, map.map { ["id": $0.key, "uuid": $0.value.uuid.uuidString] })
    }

    private func characteristics(_ id: String, _ serviceId: String) {
        guard let map = charsByService[serviceId] else { reject(id, "Service not found."); return }
        resolve(id, map.map { entry in
            let props = entry.value.properties
            return [
                "id": entry.key,
                "uuid": entry.value.uuid.uuidString,
                "properties": [
                    "write": props.contains(.write),
                    "writeWithoutResponse": props.contains(.writeWithoutResponse),
                    "read": props.contains(.read),
                    "notify": props.contains(.notify)
                ]
            ]
        })
    }

    private func write(_ id: String, _ deviceId: String, _ serviceId: String, _ charId: String, _ bytes: [Int]) {
        guard let peripheral = peripherals[deviceId],
              let characteristic = charsByService[serviceId]?[charId] else {
            reject(id, "Printer characteristic not found.")
            return
        }
        guard writeJob == nil else {
            reject(id, "Printer is busy. Try again.")
            return
        }
        let data = Data(bytes.map { UInt8(clamping: $0) })
        let type: CBCharacteristicWriteType = characteristic.properties.contains(.writeWithoutResponse)
            ? .withoutResponse : .withResponse

        // CoreBluetooth silently truncates any single write longer than the link's
        // maximum write size. Split the data to that size so no bytes are lost.
        let maxLen = max(20, peripheral.maximumWriteValueLength(for: type))
        var chunks: [Data] = []
        var start = 0
        while start < data.count {
            let end = min(start + maxLen, data.count)
            chunks.append(data.subdata(in: start..<end))
            start = end
        }

        writeJob = WriteJob(id: id, peripheral: peripheral, characteristic: characteristic,
                            type: type, chunks: chunks, next: 0)
        pumpWrites()
    }

    /// Sends queued chunks. Write-with-response goes one chunk at a time (next chunk
    /// is sent when the printer acknowledges the last). Write-without-response only
    /// sends while CoreBluetooth reports it can accept more; peripheralIsReady resumes it.
    private func pumpWrites() {
        guard var job = writeJob else { return }

        if job.type == .withoutResponse {
            // Hand over every chunk CoreBluetooth can take right now; resume on peripheralIsReady.
            while job.next < job.chunks.count && job.peripheral.canSendWriteWithoutResponse {
                job.peripheral.writeValue(job.chunks[job.next], for: job.characteristic, type: .withoutResponse)
                job.next += 1
            }
            if job.next >= job.chunks.count {
                writeJob = nil
                resolve(job.id, true)
            } else {
                writeJob = job
            }
            return
        }

        // Write-with-response: send one chunk, and only finish once every chunk is acknowledged.
        if job.next >= job.chunks.count {
            writeJob = nil
            resolve(job.id, true)
            return
        }
        job.peripheral.writeValue(job.chunks[job.next], for: job.characteristic, type: .withResponse)
        job.next += 1
        writeJob = job
    }

    private func read(_ id: String, _ serviceId: String, _ charId: String) {
        guard let peripheral = peripherals.first(where: { $0.value.state == .connected })?.value,
              let characteristic = charsByService[serviceId]?[charId] else {
            reject(id, "Characteristic not found.")
            return
        }
        readWaiters[characteristic.uuid.uuidString] = { [weak self] result in self?.finish(id, result) }
        peripheral.readValue(for: characteristic)
    }

    private func disconnect(_ id: String, _ deviceId: String) {
        guard let peripheral = peripherals[deviceId] else { resolve(id, true); return }
        central.cancelPeripheralConnection(peripheral)
        resolve(id, true)
    }

    // MARK: - Result plumbing

    private func finish(_ id: String, _ result: Result<Any, Error>) {
        guard let callback = pending.removeValue(forKey: id) else { return }
        callback(result)
    }

    private func resolve(_ id: String, _ value: Any) {
        finish(id, .success(value))
    }

    private func reject(_ id: String, _ message: String) {
        finish(id, .failure(BridgeError.unavailable(message)))
    }

    private func respond(id: String, ok: Bool, value: Any) {
        let detail: [String: Any] = ["id": id, "ok": ok, "value": value]
        guard let json = try? JSONSerialization.data(withJSONObject: detail, options: []),
              let jsonString = String(data: json, encoding: .utf8) else { return }
        let script = "window.dispatchEvent(new CustomEvent('boothBleResponse', {detail: \(jsonString)}));"
        if Thread.isMainThread {
            webView?.evaluateJavaScript(script, completionHandler: nil)
        } else {
            DispatchQueue.main.async { [weak self] in
                self?.webView?.evaluateJavaScript(script, completionHandler: nil)
            }
        }
    }

    private func emit(_ type: String, deviceId: String) {
        let detail: [String: Any] = ["type": type, "deviceId": deviceId]
        guard let json = try? JSONSerialization.data(withJSONObject: detail, options: []),
              let jsonString = String(data: json, encoding: .utf8) else { return }
        let script = "window.dispatchEvent(new CustomEvent('boothBleEvent', {detail: \(jsonString)}));"
        if Thread.isMainThread {
            webView?.evaluateJavaScript(script, completionHandler: nil)
        } else {
            DispatchQueue.main.async { [weak self] in
                self?.webView?.evaluateJavaScript(script, completionHandler: nil)
            }
        }
    }

    private static func looksLikePrinter(_ name: String?) -> Bool {
        let lower = (name ?? "").lowercased()
        return lower.contains("vozy") || lower.contains("g80") || lower.contains("80")
    }

    // MARK: - CBCentralManagerDelegate

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        if central.state != .poweredOn {
            scanTimer?.cancel()
            scanId = nil
            discovered.removeAll()
        }
    }

    func centralManager(
        _ central: CBCentralManager,
        didDiscover peripheral: CBPeripheral,
        advertisementData: [String: Any],
        rssi RSSI: NSNumber
    ) {
        if !discovered.contains(where: { $0.identifier == peripheral.identifier }) {
            discovered.append(peripheral)
        }
        guard let scanId = scanId, BleBridge.looksLikePrinter(peripheral.name) else { return }
        scanTimer?.cancel()
        central.stopScan()
        self.scanId = nil
        self.discovered.removeAll()
        let did = peripheral.identifier.uuidString
        peripherals[did] = peripheral
        resolve(scanId, ["id": did, "name": peripheral.name ?? "Vozy G80", "connected": peripheral.state == .connected])
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        let did = peripheral.identifier.uuidString
        UserDefaults.standard.set(did, forKey: "encantarPrinterId")
        peripheral.delegate = self
        peripheral.discoverServices(nil)
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        let did = peripheral.identifier.uuidString
        discoveryRemaining.removeValue(forKey: did)
        if let waiter = connectWaiters.removeValue(forKey: did) {
            waiter(.failure(error ?? BridgeError.unavailable("Could not connect to the printer.")))
        }
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        let did = peripheral.identifier.uuidString
        if let job = writeJob, job.peripheral.identifier == peripheral.identifier {
            writeJob = nil
            finish(job.id, .failure(BridgeError.unavailable("Printer disconnected.")))
        }
        discoveryRemaining.removeValue(forKey: did)
        if let removedServices = servicesByDevice.removeValue(forKey: did) {
            for serviceId in removedServices.keys {
                if let removedChars = charsByService.removeValue(forKey: serviceId) {
                    for charUuid in removedChars.keys {
                        if let w = writeWaiters.removeValue(forKey: charUuid) {
                            w(.failure(BridgeError.unavailable("Printer disconnected.")))
                        }
                        if let r = readWaiters.removeValue(forKey: charUuid) {
                            r(.failure(BridgeError.unavailable("Printer disconnected.")))
                        }
                    }
                }
            }
        }
        if let waiter = connectWaiters.removeValue(forKey: did) {
            waiter(.failure(error ?? BridgeError.unavailable("Printer disconnected.")))
        }
        emit("gattserverdisconnected", deviceId: did)
    }

    // MARK: - CBPeripheralDelegate

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        let did = peripheral.identifier.uuidString
        if let error = error {
            if let waiter = connectWaiters.removeValue(forKey: did) { waiter(.failure(error)) }
            return
        }
        var map: [String: CBService] = [:]
        for service in peripheral.services ?? [] { map[service.uuid.uuidString] = service }
        servicesByDevice[did] = map
        discoveryRemaining[did] = map.count
        if map.isEmpty {
            if let waiter = connectWaiters.removeValue(forKey: did) { waiter(.success(true)) }
            return
        }
        for service in map.values { peripheral.discoverCharacteristics(nil, for: service) }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        let did = peripheral.identifier.uuidString
        let sid = service.uuid.uuidString
        if let error = error {
            if let waiter = connectWaiters.removeValue(forKey: did) { waiter(.failure(error)) }
            return
        }
        var map: [String: CBCharacteristic] = [:]
        for characteristic in service.characteristics ?? [] { map[characteristic.uuid.uuidString] = characteristic }
        charsByService[sid] = map
        let remaining = (discoveryRemaining[did] ?? 1) - 1
        discoveryRemaining[did] = remaining
        if remaining <= 0 {
            discoveryRemaining.removeValue(forKey: did)
            if let waiter = connectWaiters.removeValue(forKey: did) { waiter(.success(true)) }
        }
    }

    func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic, error: Error?) {
        if let job = writeJob, job.type == .withResponse, job.characteristic.uuid == characteristic.uuid {
            if let error = error {
                writeJob = nil
                finish(job.id, .failure(error))
            } else {
                pumpWrites()
            }
            return
        }
        let key = characteristic.uuid.uuidString
        guard let waiter = writeWaiters.removeValue(forKey: key) else { return }
        if let error = error { waiter(.failure(error)) } else { waiter(.success(true)) }
    }

    func peripheralIsReady(toSendWriteWithoutResponse peripheral: CBPeripheral) {
        pumpWrites()
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        let key = characteristic.uuid.uuidString
        guard let waiter = readWaiters.removeValue(forKey: key) else { return }
        if let error = error { waiter(.failure(error)) } else { waiter(.success(Array(characteristic.value ?? Data()))) }
    }
}
