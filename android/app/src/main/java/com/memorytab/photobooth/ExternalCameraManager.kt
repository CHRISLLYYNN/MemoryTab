package com.memorytab.photobooth

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.ImageFormat
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.webkit.WebResourceResponse
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.net.ConnectException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URI
import java.net.URL
import java.net.UnknownHostException
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.atomic.AtomicBoolean
import javax.net.ssl.SSLException

/**
 * Independent native Android external camera discovery, USB permission,
 * preference storage, and Canon CCAPI HTTP/HTTPS proxy (HttpURLConnection).
 *
 * Why native CCAPI proxy:
 * - Android WebView serves bundled content from https://appassets.androidplatform.net.
 * - Direct JS fetch() to http://192.168.x.x Canon CCAPI is blocked by both CORS
 *   and Mixed Content. Running requests natively on separated background executors
 *   via HttpURLConnection avoids CORS and Mixed Content cleanly without weakening
 *   TLS verification.
 * - Live-view polling runs on its own single-thread executor so slow preview frames
 *   never block shutter triggers, liveview-off teardown, or JPEG transfers on the
 *   control/capture executor.
 * - Full-resolution DSLR JPEGs stream directly to temporary cache files served at
 *   https://appassets.androidplatform.net/__extcam_tmp/<token> without Base64
 *   buffering or evaluateJavascript IPC bloat.
 *
 * Completely isolated from 4R printing, Vozy G80 BLE receipt printing,
 * and LicenseSeat Keystore persistence.
 */
class ExternalCameraManager(private val context: Context) {

    private data class TempFileEntry(
        val file: File,
        val mimeType: String,
        val byteLength: Long,
        val createdAtMs: Long
    )

    private class InFlightRequest(
        val key: String,
        val scope: String,
        val cancelled: AtomicBoolean = AtomicBoolean(false),
        @Volatile var conn: HttpURLConnection? = null
    )

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val usbManager: UsbManager?
        get() = context.getSystemService(Context.USB_SERVICE) as? UsbManager
    private val cameraManager: CameraManager?
        get() = context.getSystemService(Context.CAMERA_SERVICE) as? CameraManager

    private val mainHandler = Handler(Looper.getMainLooper())
    private val liveViewExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private val controlExecutor: ExecutorService = Executors.newFixedThreadPool(3)
    private val inFlightRequests = ConcurrentHashMap<String, InFlightRequest>()
    private val tempFiles = ConcurrentHashMap<String, TempFileEntry>()
    private val isCleanedUp = AtomicBoolean(false)
    private val tempDir = File(context.cacheDir, "memorytab_extcam")

    private var pendingUsbCallback: ((Boolean, String?) -> Unit)? = null
    private var receiverRegistered = false

    private val usbPermReceiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
            if (intent?.action != ACTION_USB_CAM_PERMISSION) return
            val granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)
            val cb = pendingUsbCallback
            pendingUsbCallback = null
            if (!isCleanedUp.get()) {
                cb?.invoke(
                    granted,
                    if (granted) null else "USB permission was denied for the external camera."
                )
            }
        }
    }

    init {
        purgeTempDir()
        registerReceiver()
    }

    private fun registerReceiver() {
        if (receiverRegistered) return
        val filter = IntentFilter(ACTION_USB_CAM_PERMISSION)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.registerReceiver(usbPermReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                @Suppress("DEPRECATION")
                context.registerReceiver(usbPermReceiver, filter)
            }
            receiverRegistered = true
        } catch (_: Exception) {
        }
    }

    fun cleanup() {
        if (!isCleanedUp.compareAndSet(false, true)) return

        cancelCcapiRequests("all")

        if (receiverRegistered) {
            try {
                context.unregisterReceiver(usbPermReceiver)
            } catch (_: Exception) {
            }
            receiverRegistered = false
        }
        val orphanedUsbCb = pendingUsbCallback
        pendingUsbCallback = null
        try {
            orphanedUsbCb?.invoke(false, "External camera manager shut down.")
        } catch (_: Exception) {
        }

        mainHandler.removeCallbacksAndMessages(null)
        purgeTempDir()

        try {
            liveViewExecutor.shutdownNow()
        } catch (_: Exception) {
        }
        try {
            controlExecutor.shutdownNow()
        } catch (_: Exception) {
        }
    }

    // MARK: - Native External Camera Discovery

    fun detectExternalCameras(): JSONObject {
        val nativeExternal = JSONArray()
        val usbVideo = JSONArray()
        val usbPtp = JSONArray()

        // 1. Camera2 external lenses (diagnostic / capability info; WebRTC matches by label/deviceId)
        try {
            val cm = cameraManager
            if (cm != null) {
                for (camId in cm.cameraIdList) {
                    val chars = cm.getCameraCharacteristics(camId)
                    val facing = chars.get(CameraCharacteristics.LENS_FACING)
                    if (facing == CameraCharacteristics.LENS_FACING_EXTERNAL) {
                        val map = chars.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)
                        val sizes = map?.getOutputSizes(ImageFormat.JPEG)
                        val best = sizes?.maxByOrNull { it.width * it.height }
                        val maxRes = if (best != null) "${best.width}×${best.height}" else ""
                        nativeExternal.put(
                            JSONObject()
                                .put("id", camId)
                                .put("name", "External Camera ($camId)")
                                .put("protocol", "camera2_external")
                                .put("suggestedSource", "uvc_webcam")
                                .put("maxWidth", best?.width ?: 0)
                                .put("maxHeight", best?.height ?: 0)
                                .put("maxResolution", maxRes)
                        )
                    }
                }
            }
        } catch (_: Exception) {
        }

        // 2. USB Host detection (UVC Video Class 14 & PTP Still Image Class 6)
        try {
            val um = usbManager
            if (um != null) {
                um.deviceList.values.forEach { device ->
                    val isVideo = hasInterfaceClass(device, UsbConstants.USB_CLASS_VIDEO)
                    val isPtp = hasInterfaceClass(device, UsbConstants.USB_CLASS_STILL_IMAGE) ||
                        KNOWN_DSLR_VIDS.contains(device.vendorId)

                    if (isVideo) {
                        val name = friendlyUsbName(device, "USB Video Camera")
                        val lower = name.lowercase()
                        val isHdmi = lower.contains("hdmi") || lower.contains("capture") ||
                            lower.contains("cam link") || lower.contains("elgato") || lower.contains("avermedia")
                        usbVideo.put(
                            JSONObject()
                                .put("id", usbId(device))
                                .put("name", name)
                                .put("vendorId", device.vendorId)
                                .put("productId", device.productId)
                                .put("protocol", if (isHdmi) "uvc_hdmi" else "uvc_usb")
                                .put("suggestedSource", if (isHdmi) "hdmi_capture" else "uvc_webcam")
                                .put("permissionGranted", um.hasPermission(device))
                        )
                    } else if (isPtp) {
                        usbPtp.put(
                            JSONObject()
                                .put("id", usbId(device))
                                .put("name", friendlyUsbName(device, vendorName(device.vendorId)))
                                .put("vendorId", device.vendorId)
                                .put("productId", device.productId)
                                .put("protocol", "ptp_usb")
                                .put("suggestedSource", "dslr_mirrorless")
                                .put("permissionGranted", um.hasPermission(device))
                                .put("notes", "USB PTP detected. Use Canon CCAPI over Wi-Fi or install a vendor SDK adapter for remote shutter & original JPEG transfer.")
                        )
                    }
                }
            }
        } catch (_: Exception) {
        }

        val notes = when {
            nativeExternal.length() > 0 -> "Camera2 external camera(s) available. Preview matches WebRTC videoinput."
            usbVideo.length() > 0 -> "USB UVC device detected. If not listed by WebView, ensure the tablet HAL exposes UVC via Camera2 or use a UVC native engine."
            usbPtp.length() > 0 -> "USB DSLR/PTP camera detected (detection only). Enable Canon CCAPI over Wi-Fi or add a vendor SDK plugin for shutter/transfer."
            else -> "No external USB camera detected."
        }

        return JSONObject()
            .put("platform", "android")
            .put("externalCameras", nativeExternal)
            .put("usbVideoDevices", usbVideo)
            .put("usbPtpDevices", usbPtp)
            .put("saved", getSavedCamera())
            .put("notes", notes)
    }

    fun selectCamera(payload: JSONObject, callback: (Boolean, Any?) -> Unit) {
        val id = payload.optString("id", "").trim()
        val name = payload.optString("name", "").trim()
        val source = payload.optString("source", "uvc_webcam").trim()

        if (id.startsWith("usb-cam:")) {
            val device = usbManager?.deviceList?.values?.firstOrNull { usbId(it) == id }
            if (device != null && usbManager?.hasPermission(device) != true) {
                requestUsbPermission(device) { granted, err ->
                    if (!granted) {
                        callback(false, err ?: "USB permission denied.")
                        return@requestUsbPermission
                    }
                    persistSelection(id, name, source)
                    callback(true, getSavedCamera())
                }
                return
            }
        }

        persistSelection(id, name, source)
        callback(true, getSavedCamera())
    }

    fun clearSavedCamera() {
        prefs.edit()
            .remove(KEY_ID)
            .remove(KEY_NAME)
            .remove(KEY_SOURCE)
            .apply()
    }

    fun getSavedCamera(): JSONObject {
        return JSONObject()
            .put("id", prefs.getString(KEY_ID, "") ?: "")
            .put("name", prefs.getString(KEY_NAME, "") ?: "")
            .put("source", prefs.getString(KEY_SOURCE, "builtin") ?: "builtin")
    }

    // MARK: - Native Canon CCAPI HTTP/HTTPS Proxy

    fun ccapiRequest(payload: JSONObject, callback: (Boolean, Any?) -> Unit) {
        if (isCleanedUp.get()) {
            postCallback(callback, false, "Camera manager is shutting down.")
            return
        }

        val rawUrl = payload.optString("url", "").trim()
        val uri = try {
            URI(rawUrl)
        } catch (_: Exception) {
            postCallback(callback, false, "Invalid camera API URL. Use an http:// or https:// address on your local camera Wi-Fi network.")
            return
        }

        val scheme = uri.scheme?.lowercase() ?: ""
        val host = uri.host?.lowercase() ?: ""
        if ((scheme != "http" && scheme != "https") || host.isEmpty()) {
            postCallback(callback, false, "Invalid camera API URL. Use an http:// or https:// address on your local camera Wi-Fi network.")
            return
        }

        if (host == "127.0.0.1" || host == "localhost" || host == "::1" || host == "0.0.0.0") {
            postCallback(callback, false, "Camera API URL cannot point to the tablet itself (localhost/127.0.0.1). Enter the Canon camera IP address.")
            return
        }

        val method = payload.optString("method", "GET").uppercase()
        if (!ALLOWED_METHODS.contains(method)) {
            postCallback(callback, false, "Unsupported HTTP method: $method")
            return
        }

        val timeoutMs = payload.optInt("timeoutMs", 8000).coerceIn(1000, 60000)
        val responseType = payload.optString("responseType", "json").lowercase()
        val scope = payload.optString("scope", "control").lowercase()
        val bodyString = if (payload.has("body") && !payload.isNull("body")) payload.optString("body", "") else ""
        val headersObj = payload.optJSONObject("headers")

        val reqKey = UUID.randomUUID().toString()
        val req = InFlightRequest(reqKey, scope)
        inFlightRequests[reqKey] = req

        val targetExecutor = if (scope == "liveview") liveViewExecutor else controlExecutor

        try {
            targetExecutor.execute {
                var conn: HttpURLConnection? = null
                var tempFileCreated: File? = null
                try {
                    if (req.cancelled.get() || isCleanedUp.get() || Thread.currentThread().isInterrupted) {
                        postCallback(callback, false, "Camera request was cancelled.")
                        return@execute
                    }

                    conn = (URL(rawUrl).openConnection() as HttpURLConnection).apply {
                        requestMethod = method
                        connectTimeout = minOf(timeoutMs, 4000)
                        readTimeout = timeoutMs
                        useCaches = false
                        instanceFollowRedirects = true
                        setRequestProperty("Cache-Control", "no-store")
                        if (headersObj != null) {
                            val keys = headersObj.keys()
                            while (keys.hasNext()) {
                                val k = keys.next()
                                val lower = k.lowercase()
                                if (lower == "host" || lower == "cookie") continue
                                setRequestProperty(k, headersObj.optString(k, ""))
                            }
                        }
                        if (bodyString.isNotEmpty() && method != "GET") {
                            doOutput = true
                            if (getRequestProperty("Content-Type") == null) {
                                setRequestProperty("Content-Type", "application/json")
                            }
                        }
                    }
                    req.conn = conn

                    if (req.cancelled.get() || isCleanedUp.get()) {
                        postCallback(callback, false, "Camera request was cancelled.")
                        return@execute
                    }

                    if (bodyString.isNotEmpty() && method != "GET") {
                        conn.outputStream.use { out ->
                            out.write(bodyString.toByteArray(Charsets.UTF_8))
                            out.flush()
                        }
                    }

                    val status = conn.responseCode
                    val ok = status in 200..299
                    val contentType = conn.contentType ?: if (responseType == "file") "image/jpeg" else ""
                    val stream = if (ok) conn.inputStream else conn.errorStream

                    if (responseType == "file" && ok) {
                        if (stream == null) {
                            postCallback(callback, false, "Camera returned an empty image stream.")
                            return@execute
                        }
                        if (!tempDir.exists()) tempDir.mkdirs()
                        val token = UUID.randomUUID().toString()
                        val destFile = File(tempDir, "$token.jpg")
                        tempFileCreated = destFile

                        val writtenBytes = streamToTempFile(stream, destFile, MAX_RESPONSE_BYTES, req)
                        if (writtenBytes == -2L) {
                            destFile.delete()
                            tempFileCreated = null
                            postCallback(callback, false, "Camera request was cancelled.")
                            return@execute
                        }
                        if (writtenBytes == -1L) {
                            destFile.delete()
                            tempFileCreated = null
                            postCallback(callback, false, "Camera response exceeded maximum supported size (40 MB).")
                            return@execute
                        }
                        if (writtenBytes <= 0L) {
                            destFile.delete()
                            tempFileCreated = null
                            postCallback(callback, false, "Camera returned an empty image file.")
                            return@execute
                        }

                        registerTempFile(token, destFile, contentType, writtenBytes)
                        tempFileCreated = null // ownership transferred to tempFiles registry

                        val result = JSONObject()
                            .put("ok", true)
                            .put("status", status)
                            .put("contentType", contentType)
                            .put("byteLength", writtenBytes)
                            .put("isBase64", false)
                            .put("isFile", true)
                            .put("fileToken", token)
                            .put("tempUrl", "https://appassets.androidplatform.net/__extcam_tmp/$token")

                        postCallback(callback, true, result)
                        return@execute
                    }

                    val maxCap = when {
                        !ok -> 16 * 1024
                        responseType == "base64" -> MAX_BASE64_RESPONSE_BYTES
                        else -> MAX_JSON_RESPONSE_BYTES
                    }
                    val readResult = if (stream != null) {
                        readBytesCapped(stream, maxCap, req)
                    } else {
                        ReadResult(ByteArray(0), false, false)
                    }

                    if (readResult.cancelled) {
                        postCallback(callback, false, "Camera request was cancelled.")
                        return@execute
                    }
                    if (readResult.overflowed) {
                        val msg = if (responseType == "base64") {
                            "Image exceeds inline bridge limit; use temporary file transfer."
                        } else {
                            "Camera response exceeded maximum supported size."
                        }
                        postCallback(callback, false, msg)
                        return@execute
                    }

                    val bytes = readResult.bytes
                    val result = JSONObject()
                        .put("ok", ok)
                        .put("status", status)
                        .put("contentType", contentType)
                        .put("byteLength", bytes.size)
                        .put("isFile", false)

                    if (status == 401) {
                        result.put("authRequired", true)
                        result.put("error", "Camera requested authentication (HTTP 401). Check CCAPI authentication settings on the camera.")
                    }

                    if (responseType == "base64" && ok) {
                        result.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP))
                        result.put("isBase64", true)
                    } else {
                        result.put("text", String(bytes, Charsets.UTF_8))
                        result.put("isBase64", false)
                    }

                    postCallback(callback, true, result)
                } catch (e: Exception) {
                    tempFileCreated?.let { try { it.delete() } catch (_: Exception) {} }
                    if (req.cancelled.get() || isCleanedUp.get()) {
                        postCallback(callback, false, "Camera request was cancelled.")
                    } else {
                        val msg = when (e) {
                            is SocketTimeoutException -> "Camera timed out. Check Wi-Fi connection and confirm the Canon camera is awake."
                            is ConnectException -> "Cannot reach the Canon camera. Confirm the tablet is connected to the camera's Wi-Fi/LAN and CCAPI is enabled."
                            is UnknownHostException -> "Cannot resolve the Canon camera address. Check the IP address and Wi-Fi connection."
                            is SSLException -> "TLS certificate error connecting to the camera. On an isolated camera Wi-Fi network, use the camera's HTTP CCAPI address or install its CA certificate."
                            else -> e.localizedMessage ?: "Camera network request failed."
                        }
                        postCallback(callback, false, msg)
                    }
                } finally {
                    inFlightRequests.remove(reqKey)
                    val c = conn
                    req.conn = null
                    try {
                        c?.disconnect()
                    } catch (_: Exception) {
                    }
                }
            }
        } catch (_: RejectedExecutionException) {
            inFlightRequests.remove(reqKey)
            postCallback(callback, false, "Camera request cancelled during shutdown.")
        }
    }

    fun interceptTempFileRequest(uri: Uri?): WebResourceResponse? {
        if (uri == null || isCleanedUp.get()) return null
        if (uri.scheme != "https" || uri.host != "appassets.androidplatform.net") return null
        val path = uri.path ?: return null
        if (!path.startsWith("/__extcam_tmp/")) return null

        val token = path.removePrefix("/__extcam_tmp/")
        val entry = if (isValidToken(token)) tempFiles[token] else null
        if (entry == null || !entry.file.exists()) {
            return WebResourceResponse(
                "text/plain",
                "UTF-8",
                404,
                "Not Found",
                mapOf("Cache-Control" to "no-store"),
                ByteArrayInputStream(ByteArray(0))
            )
        }

        return try {
            val headers = mapOf(
                "Cache-Control" to "no-store",
                "Content-Length" to entry.file.length().toString()
            )
            WebResourceResponse(entry.mimeType, null, 200, "OK", headers, FileInputStream(entry.file))
        } catch (_: Exception) {
            WebResourceResponse(
                "text/plain",
                "UTF-8",
                404,
                "Not Found",
                mapOf("Cache-Control" to "no-store"),
                ByteArrayInputStream(ByteArray(0))
            )
        }
    }

    fun releaseTempFile(token: String) {
        if (!isValidToken(token)) return
        val entry = tempFiles.remove(token) ?: return
        try {
            entry.file.delete()
        } catch (_: Exception) {
        }
    }

    fun cancelCcapiRequests(rawScope: String) {
        val scope = rawScope.trim().lowercase()
        val matchAll = scope.isEmpty() || scope == "all"
        val connsToClose = mutableListOf<HttpURLConnection>()
        inFlightRequests.values.forEach { req ->
            if (matchAll || req.scope == scope) {
                req.cancelled.set(true)
                req.conn?.let { connsToClose.add(it) }
            }
        }
        if (connsToClose.isNotEmpty()) {
            Thread {
                connsToClose.forEach { c ->
                    try {
                        c.disconnect()
                    } catch (_: Exception) {
                    }
                }
            }.apply { isDaemon = true }.start()
        }
    }

    private data class ReadResult(val bytes: ByteArray, val overflowed: Boolean, val cancelled: Boolean)

    private fun readBytesCapped(stream: InputStream, maxBytes: Int, req: InFlightRequest): ReadResult {
        stream.use { input ->
            val output = ByteArrayOutputStream()
            val buffer = ByteArray(16 * 1024)
            var total = 0
            while (true) {
                if (req.cancelled.get() || isCleanedUp.get() || Thread.currentThread().isInterrupted) {
                    return ReadResult(ByteArray(0), overflowed = false, cancelled = true)
                }
                val read = input.read(buffer)
                if (read <= 0) break
                total += read
                if (total > maxBytes) {
                    return ReadResult(ByteArray(0), overflowed = true, cancelled = false)
                }
                output.write(buffer, 0, read)
            }
            return ReadResult(output.toByteArray(), overflowed = false, cancelled = false)
        }
    }

    private fun streamToTempFile(stream: InputStream, destFile: File, maxBytes: Int, req: InFlightRequest): Long {
        stream.use { input ->
            FileOutputStream(destFile).use { output ->
                val buffer = ByteArray(16 * 1024)
                var total = 0L
                while (true) {
                    if (req.cancelled.get() || isCleanedUp.get() || Thread.currentThread().isInterrupted) {
                        return -2L
                    }
                    val read = input.read(buffer)
                    if (read <= 0) break
                    total += read
                    if (total > maxBytes) {
                        return -1L
                    }
                    output.write(buffer, 0, read)
                }
                output.flush()
                return total
            }
        }
    }

    private fun registerTempFile(token: String, file: File, mimeType: String, byteLength: Long) {
        val now = System.currentTimeMillis()
        tempFiles[token] = TempFileEntry(file, mimeType, byteLength, now)

        val staleTokens = tempFiles.entries
            .filter { now - it.value.createdAtMs > TEMP_FILE_TTL_MS }
            .map { it.key }
        staleTokens.forEach { releaseTempFile(it) }

        if (tempFiles.size > MAX_RETAINED_TEMP_FILES) {
            tempFiles.entries
                .sortedBy { it.value.createdAtMs }
                .take(tempFiles.size - MAX_RETAINED_TEMP_FILES)
                .map { it.key }
                .filter { it != token }
                .forEach { releaseTempFile(it) }
        }
    }

    private fun purgeTempDir() {
        tempFiles.values.forEach { entry ->
            try {
                entry.file.delete()
            } catch (_: Exception) {
            }
        }
        tempFiles.clear()
        try {
            if (tempDir.exists()) {
                tempDir.listFiles()?.forEach { child ->
                    try {
                        child.delete()
                    } catch (_: Exception) {
                    }
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun isValidToken(token: String): Boolean {
        return token.isNotEmpty() && TOKEN_REGEX.matches(token)
    }

    private fun postCallback(callback: (Boolean, Any?) -> Unit, ok: Boolean, value: Any?) {
        if (isCleanedUp.get()) return
        mainHandler.post {
            if (!isCleanedUp.get()) {
                callback(ok, value)
            }
        }
    }

    // MARK: - Helpers

    private fun persistSelection(id: String, name: String, source: String) {
        prefs.edit()
            .putString(KEY_ID, id)
            .putString(KEY_NAME, name)
            .putString(KEY_SOURCE, source)
            .apply()
    }

    private fun requestUsbPermission(device: UsbDevice, callback: (Boolean, String?) -> Unit) {
        val um = usbManager ?: run {
            callback(false, "USB host service unavailable.")
            return
        }
        val prevCb = pendingUsbCallback
        pendingUsbCallback = callback
        if (prevCb != null) {
            try {
                prevCb(false, "Superseded by a newer camera selection.")
            } catch (_: Exception) {
            }
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val pi = PendingIntent.getBroadcast(
            context,
            1,
            Intent(ACTION_USB_CAM_PERMISSION).setPackage(context.packageName),
            flags
        )
        try {
            um.requestPermission(device, pi)
        } catch (e: Exception) {
            pendingUsbCallback = null
            callback(false, e.localizedMessage ?: "Could not request USB permission.")
        }
    }

    private fun hasInterfaceClass(device: UsbDevice, targetClass: Int): Boolean {
        if (device.deviceClass == targetClass) return true
        for (i in 0 until device.interfaceCount) {
            if (device.getInterface(i).interfaceClass == targetClass) return true
        }
        return false
    }

    private fun usbId(device: UsbDevice): String {
        val vid = device.vendorId.toString(16).padStart(4, '0')
        val pid = device.productId.toString(16).padStart(4, '0')
        return "usb-cam:$vid:$pid:${device.deviceName}"
    }

    private fun friendlyUsbName(device: UsbDevice, fallback: String): String {
        val mfg = try { (device.manufacturerName ?: "").trim() } catch (_: Exception) { "" }
        val prod = try { (device.productName ?: "").trim() } catch (_: Exception) { "" }
        return when {
            mfg.isNotEmpty() && prod.isNotEmpty() -> if (prod.startsWith(mfg, true)) prod else "$mfg $prod"
            prod.isNotEmpty() -> prod
            mfg.isNotEmpty() -> "$mfg Camera"
            else -> fallback
        }
    }

    private fun vendorName(vid: Int): String = when (vid) {
        0x04A9 -> "Canon DSLR/Mirrorless"
        0x054C -> "Sony Alpha Camera"
        0x04B0 -> "Nikon DSLR/Mirrorless"
        0x04CB -> "Fujifilm Camera"
        0x04DA -> "Panasonic Lumix"
        0x07B4 -> "OM / Olympus Camera"
        else -> "USB Camera (${vid.toString(16).uppercase()})"
    }

    companion object {
        const val PREFS_NAME = "memorytab_external_camera_prefs"
        private const val ACTION_USB_CAM_PERMISSION = "com.memorytab.photobooth.USB_EXTERNAL_CAM_PERMISSION"
        private const val KEY_ID = "ext_cam_id"
        private const val KEY_NAME = "ext_cam_name"
        private const val KEY_SOURCE = "ext_cam_source"
        private const val MAX_RESPONSE_BYTES = 40 * 1024 * 1024
        private const val MAX_BASE64_RESPONSE_BYTES = 4 * 1024 * 1024
        private const val MAX_JSON_RESPONSE_BYTES = 16 * 1024 * 1024
        private const val MAX_RETAINED_TEMP_FILES = 4
        private const val TEMP_FILE_TTL_MS = 300_000L
        private val TOKEN_REGEX = Regex("^[A-Za-z0-9-]+$")
        private val ALLOWED_METHODS = setOf("GET", "POST", "PUT", "DELETE")

        private val KNOWN_DSLR_VIDS = setOf(
            0x04A9, // Canon
            0x054C, // Sony
            0x04B0, // Nikon
            0x04CB, // Fujifilm
            0x04DA, // Panasonic
            0x07B4  // Olympus / OM System
        )
    }
}
