package com.memorytab.photobooth

import android.Manifest
import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.util.Base64
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var bleBridge: BleBridge
    private lateinit var licenseStore: LicenseStore
    private lateinit var photo4RPrinterManager: Photo4RPrinterManager
    private lateinit var externalCameraManager: ExternalCameraManager
    private var appVersionName: String = "1.4"
    private var appBuildNumber: String = "5"
    private val activityAlive = AtomicBoolean(true)

    private val permissionQueue = ArrayDeque<Pair<Array<String>, (Boolean) -> Unit>>()
    private var activePermCallback: ((Boolean) -> Unit)? = null
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val allGranted = results.values.all { it }
        val cb = activePermCallback
        activePermCallback = null
        cb?.invoke(allGranted)
        pumpPermissionQueue()
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val cb = fileUploadCallback
        fileUploadCallback = null
        if (cb == null) return@registerForActivityResult
        if (result.resultCode == RESULT_OK) {
            val data = result.data
            val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, data)
            cb.onReceiveValue(uris)
        } else {
            cb.onReceiveValue(null)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyImmersiveMode()

        licenseStore = LicenseStore(this)
        photo4RPrinterManager = Photo4RPrinterManager(this)
        externalCameraManager = ExternalCameraManager(this)
        bleBridge = BleBridge(this) { perms, cb ->
            requestPermissionsSequential(perms, cb)
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.BLACK)
        }
        setContentView(webView)
        bleBridge.webView = webView

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = true
        settings.allowContentAccess = true
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        settings.cacheMode = WebSettings.LOAD_DEFAULT

        val pkgInfo = try {
            packageManager.getPackageInfo(packageName, 0)
        } catch (_: Exception) {
            null
        }
        appVersionName = pkgInfo?.versionName ?: "1.4"
        appBuildNumber = if (pkgInfo != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) pkgInfo.longVersionCode.toString()
            else @Suppress("DEPRECATION") pkgInfo.versionCode.toString()
        } else "1"

        val nativeInfoJson = JSONObject()
            .put("platform", "android")
            .put("model", Build.MODEL ?: "")
            .put("systemVersion", Build.VERSION.RELEASE ?: "")
            .put("appVersion", appVersionName)
            .put("appBuild", appBuildNumber)
            .put("isNative", true)
        val nativeInfoScript = "window.boothNativeInfo = $nativeInfoJson;"
        val startupScript = "$nativeInfoScript\n${BlePolyfill.source}\n${NativeBridge.source}"

        webView.addJavascriptInterface(AndroidBoothInterface(), "_androidBooth")

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(
                webView,
                startupScript,
                setOf("https://appassets.androidplatform.net")
            )
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                externalCameraManager.interceptTempFileRequest(request.url)?.let { return it }
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                view.evaluateJavascript(startupScript, null)
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                val resources = request.resources ?: emptyArray()
                val wantsCamera = resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
                val wantsAudio = resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                if (!wantsCamera && !wantsAudio) {
                    request.grant(resources)
                    return
                }
                val perms = mutableListOf<String>()
                if (wantsCamera) perms.add(Manifest.permission.CAMERA)
                if (wantsAudio) perms.add(Manifest.permission.RECORD_AUDIO)

                runOnUiThread {
                    ensurePermissionsGranted(perms.toTypedArray()) { granted ->
                        if (granted) {
                            request.grant(resources)
                        } else {
                            request.deny()
                        }
                    }
                }
            }

            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback
                return try {
                    val intent = fileChooserParams.createIntent()
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    fileUploadCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ if (typeof guestBack === 'function' && typeof isAdminOpen !== 'undefined' && !isAdminOpen && typeof currentStep !== 'undefined' && currentStep !== 'start') { guestBack(); return 'handled'; } return 'ignore'; })()"
                ) { res ->
                    if (res == "\"ignore\"" && webView.canGoBack()) {
                        webView.goBack()
                    }
                }
            }
        })

        webView.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    override fun onResume() {
        super.onResume()
        applyImmersiveMode()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyImmersiveMode()
    }

    override fun onDestroy() {
        activityAlive.set(false)
        permissionQueue.clear()
        activePermCallback = null
        externalCameraManager.cleanup()
        photo4RPrinterManager.cleanup()
        bleBridge.cleanup()
        webView.destroy()
        super.onDestroy()
    }

    private fun applyImmersiveMode() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    private fun ensurePermissionsGranted(perms: Array<String>, onResult: (Boolean) -> Unit) {
        val missing = perms.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            onResult(true)
        } else {
            requestPermissionsSequential(missing.toTypedArray(), onResult)
        }
    }

    private fun requestPermissionsSequential(perms: Array<String>, onResult: (Boolean) -> Unit) {
        runOnUiThread {
            val missing = perms.filter {
                ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
            }
            if (missing.isEmpty()) {
                onResult(true)
                return@runOnUiThread
            }
            permissionQueue.addLast(missing.toTypedArray() to onResult)
            if (activePermCallback == null) {
                pumpPermissionQueue()
            }
        }
    }

    private fun pumpPermissionQueue() {
        while (activePermCallback == null && permissionQueue.isNotEmpty()) {
            val (perms, cb) = permissionQueue.removeFirst()
            val stillMissing = perms.filter {
                ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
            }
            if (stillMissing.isEmpty()) {
                cb(true)
            } else {
                activePermCallback = cb
                permissionLauncher.launch(stillMissing.toTypedArray())
                return
            }
        }
    }

    inner class AndroidBoothInterface {
        @JavascriptInterface
        fun postBle(jsonString: String) {
            bleBridge.handle(jsonString)
        }

        @JavascriptInterface
        fun postNative(jsonString: String) {
            if (!activityAlive.get()) return
            val obj = try {
                JSONObject(jsonString)
            } catch (_: Exception) {
                return
            }
            val id = obj.optString("id", "")
            val cmd = obj.optString("cmd", "")
            val payload = obj.optJSONObject("payload") ?: JSONObject()
            if (id.isEmpty() || cmd.isEmpty()) return

            runOnUiThread {
                if (!activityAlive.get() || isDestroyed || isFinishing) return@runOnUiThread
                handleNativeCommand(id, cmd, payload)
            }
        }
    }

    private fun handleNativeCommand(id: String, cmd: String, payload: JSONObject) {
        when (cmd) {
            "startCamera" -> {
                ensurePermissionsGranted(arrayOf(Manifest.permission.CAMERA)) { granted ->
                    if (granted) {
                        respondNative(id, true, null)
                    } else {
                        respondNative(
                            id,
                            false,
                            "Camera access is turned off. Enable Camera in Android Settings > Apps > Memory Tab > Permissions."
                        )
                    }
                }
            }

            "startMicrophone" -> {
                ensurePermissionsGranted(arrayOf(Manifest.permission.RECORD_AUDIO)) { granted ->
                    if (granted) {
                        respondNative(id, true, null)
                    } else {
                        respondNative(
                            id,
                            false,
                            "Microphone access is turned off. Enable Microphone in Android Settings > Apps > Memory Tab > Permissions."
                        )
                    }
                }
            }

            "warmPrinter" -> {
                respondNative(id, true, photo4RPrinterManager.getStatus())
            }

            "printWebView" -> {
                val printManager = getSystemService(PrintManager::class.java)
                if (printManager == null) {
                    respondNative(id, false, "Android print service is unavailable.")
                } else {
                    val adapter = webView.createPrintDocumentAdapter("Memory Tab")
                    printManager.print("Memory Tab", adapter, PrintAttributes.Builder().build())
                    respondNative(id, true, null)
                }
            }

            "print" -> {
                val dataUrl = payload.optString("dataUrl", "")
                val widthMm = payload.optDouble("widthMm", 101.6)
                val heightMm = payload.optDouble("heightMm", 152.4)
                printPhoto(id, dataUrl, widthMm, heightMm)
            }

            "saveImage" -> {
                val dataUrl = payload.optString("dataUrl", "")
                val filename = payload.optString("filename", "memorytab-${System.currentTimeMillis()}.png")
                saveImageToGallery(id, dataUrl, filename)
            }

            "saveFile" -> {
                val dataUrl = payload.optString("dataUrl", "")
                val filename = payload.optString("filename", "memorytab-export.zip")
                saveFileToDownloads(id, dataUrl, filename)
            }

            "forgetPrinter" -> {
                getSharedPreferences("encantar_prefs", MODE_PRIVATE)
                    .edit()
                    .remove("encantarPrinterAddress")
                    .remove("encantarPrinterName")
                    .apply()
                respondNative(id, true, null)
            }

            "getLicenseDeviceId" -> {
                respondNative(id, true, licenseStore.getDeviceId())
            }

            "getLicenseDeviceInfo" -> {
                respondNative(id, true, licenseStore.getDeviceInfo(appVersionName, appBuildNumber))
            }

            "saveLicenseSnapshot" -> {
                val snapshot = payload.optString("snapshot", "")
                val saved = licenseStore.saveSnapshot(snapshot)
                respondNative(
                    id,
                    saved,
                    if (saved) null else "Could not save license snapshot securely."
                )
            }

            "loadLicenseSnapshot" -> {
                respondNative(id, true, licenseStore.loadSnapshot())
            }

            "clearLicenseSnapshot" -> {
                licenseStore.clearSnapshot()
                respondNative(id, true, null)
            }

            "discoverPhoto4RPrinters" -> {
                photo4RPrinterManager.discoverPrinters { result ->
                    respondNative(id, true, result)
                }
            }

            "selectPhoto4RPrinter" -> {
                photo4RPrinterManager.selectPrinter(payload) { ok, value ->
                    respondNative(id, ok, value)
                }
            }

            "getPhoto4RPrinterStatus" -> {
                respondNative(id, true, photo4RPrinterManager.getStatus())
            }

            "forgetPhoto4RPrinter" -> {
                photo4RPrinterManager.forgetSavedPrinter()
                respondNative(id, true, photo4RPrinterManager.getStatus())
            }

            "detectExternalCameras" -> {
                respondNative(id, true, externalCameraManager.detectExternalCameras())
            }

            "selectExternalCamera" -> {
                externalCameraManager.selectCamera(payload) { ok, value ->
                    respondNative(id, ok, value)
                }
            }

            "clearExternalCamera" -> {
                externalCameraManager.clearSavedCamera()
                respondNative(id, true, externalCameraManager.getSavedCamera())
            }

            "getSavedExternalCamera" -> {
                respondNative(id, true, externalCameraManager.getSavedCamera())
            }

            "ccapiRequest" -> {
                externalCameraManager.ccapiRequest(payload) { ok, value ->
                    respondNative(id, ok, value)
                }
            }

            "releaseExternalCameraFile" -> {
                externalCameraManager.releaseTempFile(payload.optString("token", ""))
                respondNative(id, true, null)
            }

            "cancelCcapiRequests" -> {
                externalCameraManager.cancelCcapiRequests(payload.optString("scope", ""))
                respondNative(id, true, null)
            }

            else -> respondNative(id, false, "Unknown native command: $cmd")
        }
    }

    private fun printPhoto(id: String, dataUrl: String, widthMm: Double, heightMm: Double) {
        val decoded = decodeDataUrl(dataUrl)
        if (decoded == null) {
            respondNative(id, false, "The print image could not be read.")
            return
        }
        val bitmap = BitmapFactory.decodeByteArray(decoded.bytes, 0, decoded.bytes.size)
        if (bitmap == null) {
            respondNative(id, false, "Could not decode the print image.")
            return
        }
        photo4RPrinterManager.printBitmap4R(bitmap, widthMm, heightMm) { ok, message ->
            respondNative(id, ok, message)
        }
    }

    private fun saveImageToGallery(id: String, dataUrl: String, rawFilename: String) {
        val decoded = decodeDataUrl(dataUrl)
        if (decoded == null) {
            respondNative(id, false, "The image could not be read.")
            return
        }
        val writeSave: () -> Unit = {
            try {
                val mime = decoded.mime.ifBlank { "image/png" }
                val ext = when {
                    mime.contains("gif") -> "gif"
                    mime.contains("jpeg") || mime.contains("jpg") -> "jpg"
                    else -> "png"
                }
                val safeName = sanitizeFilename(rawFilename, "memorytab-${System.currentTimeMillis()}.$ext")

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.Images.Media.DISPLAY_NAME, safeName)
                        put(MediaStore.Images.Media.MIME_TYPE, mime)
                        put(
                            MediaStore.Images.Media.RELATIVE_PATH,
                            Environment.DIRECTORY_PICTURES + "/MemoryTab"
                        )
                        put(MediaStore.Images.Media.IS_PENDING, 1)
                    }
                    val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                        ?: throw IllegalStateException("Could not create gallery entry.")
                    contentResolver.openOutputStream(uri)?.use { out ->
                        out.write(decoded.bytes)
                    } ?: throw IllegalStateException("Could not write gallery file.")
                    values.clear()
                    values.put(MediaStore.Images.Media.IS_PENDING, 0)
                    contentResolver.update(uri, values, null, null)
                } else {
                    @Suppress("DEPRECATION")
                    val dir = File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                        "MemoryTab"
                    )
                    if (!dir.exists()) dir.mkdirs()
                    val file = File(dir, safeName)
                    FileOutputStream(file).use { it.write(decoded.bytes) }
                    @Suppress("DEPRECATION")
                    sendBroadcast(Intent(Intent.ACTION_MEDIA_SCANNER_SCAN_FILE, Uri.fromFile(file)))
                }
                respondNative(id, true, null)
            } catch (e: Exception) {
                respondNative(id, false, e.localizedMessage ?: "Could not save image.")
            }
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            ensurePermissionsGranted(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE)) { granted ->
                if (granted) writeSave()
                else respondNative(id, false, "Storage permission was denied.")
            }
        } else {
            writeSave()
        }
    }

    private fun saveFileToDownloads(id: String, dataUrl: String, rawFilename: String) {
        val decoded = decodeDataUrl(dataUrl)
        if (decoded == null) {
            respondNative(id, false, "Could not read file data.")
            return
        }
        val safeName = sanitizeFilename(rawFilename, "memorytab-export.zip")
        val resolvedMime = inferMimeType(safeName, decoded.mime)
        val saveAction: () -> Unit = {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                        put(MediaStore.Downloads.MIME_TYPE, resolvedMime)
                        put(
                            MediaStore.Downloads.RELATIVE_PATH,
                            Environment.DIRECTORY_DOWNLOADS + "/MemoryTab"
                        )
                        put(MediaStore.Downloads.IS_PENDING, 1)
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                        ?: throw IllegalStateException("Could not create download entry.")
                    contentResolver.openOutputStream(uri)?.use { it.write(decoded.bytes) }
                        ?: throw IllegalStateException("Could not write download file.")
                    values.clear()
                    values.put(MediaStore.Downloads.IS_PENDING, 0)
                    contentResolver.update(uri, values, null, null)
                } else {
                    @Suppress("DEPRECATION")
                    val dir = File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                        "MemoryTab"
                    )
                    if (!dir.exists()) dir.mkdirs()
                    FileOutputStream(File(dir, safeName)).use { it.write(decoded.bytes) }
                }
                respondNative(id, true, null)
            } catch (e: Exception) {
                respondNative(id, false, e.localizedMessage ?: "Could not save file.")
            }
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            ensurePermissionsGranted(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE)) { granted ->
                if (granted) saveAction()
                else respondNative(id, false, "Storage permission was denied.")
            }
        } else {
            saveAction()
        }
    }

    private fun inferMimeType(filename: String, declaredMime: String): String {
        val cleanDeclared = declaredMime.trim().lowercase()
        if (cleanDeclared.isNotEmpty() && cleanDeclared != "application/octet-stream") {
            return cleanDeclared
        }
        val lower = filename.lowercase()
        return when {
            lower.endsWith(".zip") -> "application/zip"
            lower.endsWith(".json") -> "application/json"
            lower.endsWith(".mp4") -> "video/mp4"
            lower.endsWith(".m4a") -> "audio/mp4"
            lower.endsWith(".webm") -> "video/webm"
            lower.endsWith(".wav") -> "audio/wav"
            lower.endsWith(".png") -> "image/png"
            lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
            lower.endsWith(".gif") -> "image/gif"
            lower.endsWith(".csv") -> "text/csv"
            else -> "application/octet-stream"
        }
    }

    private fun respondNative(id: String, ok: Boolean, value: Any?) {
        if (!activityAlive.get() || isDestroyed || isFinishing) return
        val detail = JSONObject()
            .put("id", id)
            .put("ok", ok)
            .put("value", value ?: JSONObject.NULL)
        val script = "window.dispatchEvent(new CustomEvent('boothNativeResponse', {detail: $detail}));"
        webView.post {
            if (!activityAlive.get() || isDestroyed || isFinishing) return@post
            webView.evaluateJavascript(script, null)
        }
    }

    private data class DecodedDataUrl(val mime: String, val bytes: ByteArray)

    private fun decodeDataUrl(value: String): DecodedDataUrl? {
        val comma = value.indexOf(',')
        if (comma < 0) return null
        val header = value.substring(0, comma)
        val mime = header.removePrefix("data:").substringBefore(';').trim()
        val encoded = value.substring(comma + 1)
        return try {
            val bytes = Base64.decode(encoded, Base64.DEFAULT)
            DecodedDataUrl(mime, bytes)
        } catch (_: Exception) {
            null
        }
    }

    private fun sanitizeFilename(raw: String, fallback: String): String {
        val cleaned = raw.trim().replace(Regex("[^a-zA-Z0-9._-]"), "_")
        return cleaned.ifBlank { fallback }
    }
}
