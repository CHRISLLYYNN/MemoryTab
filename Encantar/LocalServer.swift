import Foundation
import Network

/// Serves the bundled web app from http://127.0.0.1:8080 so getUserMedia works
/// (WKWebView blocks camera access on file:// URLs).
final class LocalServer {
    static let shared = LocalServer()

    private var listener: NWListener?
    private let port: NWEndpoint.Port = 8080
    private let root: URL = {
        let bundle = Bundle.main.resourceURL ?? Bundle.main.bundleURL
        let bundledWWW = bundle.appendingPathComponent("www")
        return FileManager.default.fileExists(atPath: bundledWWW.path) ? bundledWWW : bundle
    }()

    func start() {
        guard listener == nil else { return }
        let params = NWParameters.tcp
        do {
            let listener = try NWListener(using: params, on: port)
            listener.stateUpdateHandler = { [weak self] state in
                switch state {
                case .failed, .cancelled:
                    DispatchQueue.main.async {
                        if self?.listener === listener {
                            self?.listener = nil
                        }
                    }
                default:
                    break
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                connection.start(queue: .global(qos: .userInitiated))
                self?.readRequest(on: connection, accumulated: Data())
            }
            listener.start(queue: .global(qos: .userInitiated))
            self.listener = listener
        } catch {
            print("Local server could not start: \(error)")
        }
    }

    private func readRequest(on connection: NWConnection, accumulated: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 64 * 1024) { [weak self] data, _, isComplete, error in
            guard let self = self else { return }
            var buffer = accumulated
            if let chunk = data, !chunk.isEmpty { buffer.append(chunk) }
            if let text = String(data: buffer, encoding: .utf8), text.contains("\r\n\r\n") {
                self.respond(to: text, on: connection)
            } else if isComplete || error != nil {
                connection.cancel()
            } else {
                self.readRequest(on: connection, accumulated: buffer)
            }
        }
    }

    private static let bootETag: String = "\"boot-\(String(UUID().uuidString.prefix(8)))\""
    private let streamingThresholdBytes: Int64 = 256 * 1024

    private func respond(to request: String, on connection: NWConnection) {
        let lines = request.components(separatedBy: "\r\n")
        let parts = (lines.first ?? "").components(separatedBy: " ")
        let rawPath = parts.count > 1 ? parts[1] : "/"
        let path = rawPath.components(separatedBy: "?").first ?? "/"

        // Controlled, streaming temporary-file route for external camera JPEGs (zero full-file RAM buffering).
        if path.hasPrefix("/__extcam_tmp/") {
            let token = String(path.dropFirst("/__extcam_tmp/".count))
            guard let entry = ExternalCameraManager.shared.tempFileInfo(forToken: token),
                  let handle = try? FileHandle(forReadingFrom: entry.url) else {
                let notFound = Data("HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: 9\r\nCache-Control: no-store\r\nConnection: close\r\n\r\nNot found".utf8)
                connection.send(content: notFound, completion: .contentProcessed { _ in connection.cancel() })
                return
            }
            let header = "HTTP/1.1 200 OK\r\nContent-Type: \(entry.mimeType)\r\nContent-Length: \(entry.byteLength)\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
            connection.send(content: Data(header.utf8), completion: .contentProcessed { [weak self] error in
                if error != nil {
                    try? handle.close()
                    connection.cancel()
                    return
                }
                self?.streamFile(handle: handle, on: connection)
            })
            return
        }

        let resolvedPath = (path == "/") ? "/index.html" : path

        // No path traversal: strip .. and resolve inside the bundled www folder.
        let clean = resolvedPath.replacingOccurrences(of: "..", with: "")
        let fileURL = root.appendingPathComponent(String(clean.dropFirst()))

        var isDir: ObjCBool = false
        guard FileManager.default.fileExists(atPath: fileURL.path, isDirectory: &isDir), !isDir.boolValue,
              let attrs = try? FileManager.default.attributesOfItem(atPath: fileURL.path) else {
            let body = Data("Not found".utf8)
            let header = "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: \(body.count)\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
            var response = Data(header.utf8)
            response.append(body)
            connection.send(content: response, completion: .contentProcessed { _ in connection.cancel() })
            return
        }

        let mime = contentType(for: fileURL.pathExtension)
        let cachePolicy = cacheControlHeader(for: clean, ext: fileURL.pathExtension)
        let ifNoneMatch = headerValue("If-None-Match", in: lines)
        if let etag = ifNoneMatch, etag == Self.bootETag {
            let notModified = "HTTP/1.1 304 Not Modified\r\nETag: \(Self.bootETag)\r\nCache-Control: \(cachePolicy)\r\nConnection: close\r\n\r\n"
            connection.send(content: Data(notModified.utf8), completion: .contentProcessed { _ in connection.cancel() })
            return
        }

        let fileSize = (attrs[.size] as? NSNumber)?.int64Value ?? 0
        if fileSize > streamingThresholdBytes, let handle = try? FileHandle(forReadingFrom: fileURL) {
            let header = "HTTP/1.1 200 OK\r\nContent-Type: \(mime)\r\nContent-Length: \(fileSize)\r\nETag: \(Self.bootETag)\r\nCache-Control: \(cachePolicy)\r\nConnection: close\r\n\r\n"
            connection.send(content: Data(header.utf8), completion: .contentProcessed { [weak self] error in
                if error != nil {
                    try? handle.close()
                    connection.cancel()
                    return
                }
                self?.streamFile(handle: handle, on: connection)
            })
            return
        }

        guard let body = try? Data(contentsOf: fileURL) else {
            let body = Data("Not found".utf8)
            let header = "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: \(body.count)\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
            var response = Data(header.utf8)
            response.append(body)
            connection.send(content: response, completion: .contentProcessed { _ in connection.cancel() })
            return
        }

        let header = "HTTP/1.1 200 OK\r\nContent-Type: \(mime)\r\nContent-Length: \(body.count)\r\nETag: \(Self.bootETag)\r\nCache-Control: \(cachePolicy)\r\nConnection: close\r\n\r\n"
        var response = Data(header.utf8)
        response.append(body)
        connection.send(content: response, completion: .contentProcessed { _ in connection.cancel() })
    }

    private func headerValue(_ name: String, in lines: [String]) -> String? {
        let prefix = name.lowercased() + ":"
        for line in lines.dropFirst() {
            let lower = line.lowercased()
            if lower.hasPrefix(prefix) {
                return line.dropFirst(prefix.count).trimmingCharacters(in: .whitespacesAndNewlines)
            }
        }
        return nil
    }

    private func cacheControlHeader(for path: String, ext: String) -> String {
        let lowerExt = ext.lowercased()
        if path.hasPrefix("/fonts/") || path.hasPrefix("/assets/") || path.hasPrefix("/vendor/")
            || lowerExt == "woff" || lowerExt == "woff2" || lowerExt == "png" || lowerExt == "jpg" || lowerExt == "jpeg" || lowerExt == "svg" {
            return "public, max-age=86400"
        }
        return "private, max-age=300"
    }

    private func streamFile(handle: FileHandle, on connection: NWConnection) {
        let chunkSize = 131072 // 128 KB chunks
        let chunk = (try? handle.read(upToCount: chunkSize)) ?? Data()
        if chunk.isEmpty {
            try? handle.close()
            connection.cancel()
            return
        }
        connection.send(content: chunk, completion: .contentProcessed { [weak self] error in
            if error != nil {
                try? handle.close()
                connection.cancel()
                return
            }
            self?.streamFile(handle: handle, on: connection)
        })
    }

    private func contentType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "gif": return "image/gif"
        case "svg": return "image/svg+xml"
        case "woff", "woff2": return "font/woff2"
        default: return "application/octet-stream"
        }
    }
}
