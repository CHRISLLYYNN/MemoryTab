package com.memorytab.photobooth

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbManager
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.print.pdf.PrintedPdfDocument
import org.json.JSONArray
import org.json.JSONObject
import java.io.FileOutputStream
import kotlin.math.min

/**
 * Independent manager strictly for 4R (4 x 6 inch) COLOR photo printers over
 * USB and Wi-Fi on Android.
 *
 * Completely isolated from receipt printing:
 * - Uses its own SharedPreferences ("memorytab_photo4r_printer_prefs").
 * - Never accesses Bluetooth/BLE, Vozy G80, ESC/POS, or "encantar_prefs".
 * - Never accesses LicenseSeat storage.
 *
 * Printing uses Android's PrintManager with an explicit 4 x 6 inch borderless
 * color PrintDocumentAdapter (NA_INDEX_4X6, Margins.NO_MARGINS, COLOR_MODE_COLOR,
 * aspect-fit preserving full resolution and orientation). USB detection uses
 * UsbManager (Printer Class 7 + common photo-printer vendor IDs) with runtime
 * USB permission prompts; Wi-Fi discovery uses NsdManager (_ipp._tcp / _ipps._tcp).
 */
class Photo4RPrinterManager(private val context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val usbManager: UsbManager?
        get() = context.getSystemService(Context.USB_SERVICE) as? UsbManager
    private val nsdManager: NsdManager?
        get() = context.getSystemService(Context.NSD_SERVICE) as? NsdManager
    private val printManager: PrintManager?
        get() = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager

    private val activeNsdListeners = mutableListOf<NsdManager.DiscoveryListener>()
    private var multicastLock: WifiManager.MulticastLock? = null
    private var pendingUsbPermissionCallback: ((Boolean, String?) -> Unit)? = null
    private var pendingUsbTargetId: String? = null
    private var receiversRegistered = false

    private val usbReceiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
            if (intent == null) return
            when (intent.action) {
                ACTION_USB_PERMISSION -> {
                    val device = extractUsbDevice(intent)
                    val granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)
                    val cb = pendingUsbPermissionCallback
                    val expectedId = pendingUsbTargetId
                    pendingUsbPermissionCallback = null
                    pendingUsbTargetId = null
                    if (cb != null) {
                        if (granted && device != null && (expectedId == null || usbStableId(device) == expectedId)) {
                            cb(true, null)
                        } else if (granted) {
                            cb(true, null)
                        } else {
                            cb(false, "USB permission was denied for the selected 4R printer.")
                        }
                    }
                }
                UsbManager.ACTION_USB_DEVICE_ATTACHED,
                UsbManager.ACTION_USB_DEVICE_DETACHED -> {
                    // Status is queried on demand from JS via getPhoto4RPrinterStatus.
                }
            }
        }
    }

    init {
        registerReceivers()
    }

    private fun registerReceivers() {
        if (receiversRegistered) return
        val filter = IntentFilter().apply {
            addAction(ACTION_USB_PERMISSION)
            addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED)
            addAction(UsbManager.ACTION_USB_DEVICE_DETACHED)
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.registerReceiver(usbReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                @Suppress("DEPRECATION")
                context.registerReceiver(usbReceiver, filter)
            }
            receiversRegistered = true
        } catch (_: Exception) {
        }
    }

    fun cleanup() {
        stopWifiDiscovery()
        if (receiversRegistered) {
            try {
                context.unregisterReceiver(usbReceiver)
            } catch (_: Exception) {
            }
            receiversRegistered = false
        }
        pendingUsbPermissionCallback = null
        pendingUsbTargetId = null
    }

    // MARK: - Saved 4R printer preference

    fun getStatus(): JSONObject {
        val type = prefs.getString(KEY_SAVED_TYPE, "") ?: ""
        val id = prefs.getString(KEY_SAVED_ID, "") ?: ""
        val name = prefs.getString(KEY_SAVED_NAME, "") ?: ""
        val host = prefs.getString(KEY_SAVED_HOST, "") ?: ""
        val port = prefs.getInt(KEY_SAVED_PORT, 631)
        val usbAttached = if (type == "usb" && id.isNotEmpty()) findUsbPrinterById(id) != null else false
        val usbGranted = if (type == "usb" && usbAttached) {
            findUsbPrinterById(id)?.let { usbManager?.hasPermission(it) == true } ?: false
        } else false

        val savedObj = if (type.isNotEmpty() && id.isNotEmpty()) {
            JSONObject()
                .put("type", type)
                .put("id", id)
                .put("name", name.ifBlank { if (type == "usb") "USB 4R Photo Printer" else "Wi-Fi 4R Photo Printer" })
                .put("host", host)
                .put("port", port)
                .put("attached", if (type == "usb") usbAttached else true)
                .put("permissionGranted", if (type == "usb") usbGranted else true)
        } else {
            JSONObject.NULL
        }

        val usbCount = listUsbPrinters().size
        return JSONObject()
            .put("saved", savedObj)
            .put("usbAttachedCount", usbCount)
            .put("supportsUsbHost", context.packageManager.hasSystemFeature("android.hardware.usb.host"))
            .put("supportsBorderlessRequest", true)
    }

    fun forgetSavedPrinter() {
        prefs.edit()
            .remove(KEY_SAVED_TYPE)
            .remove(KEY_SAVED_ID)
            .remove(KEY_SAVED_NAME)
            .remove(KEY_SAVED_HOST)
            .remove(KEY_SAVED_PORT)
            .apply()
    }

    fun selectPrinter(payload: JSONObject, callback: (Boolean, Any?) -> Unit) {
        val type = payload.optString("type", "").lowercase().trim()
        val id = payload.optString("id", "").trim()
        val name = payload.optString("name", "").trim()
        val host = payload.optString("host", "").trim()
        val port = payload.optInt("port", 631)

        if (type != "usb" && type != "wifi" && type != "system") {
            callback(false, "Invalid 4R printer connection type.")
            return
        }

        if (type == "system") {
            prefs.edit()
                .putString(KEY_SAVED_TYPE, "system")
                .putString(KEY_SAVED_ID, "android_print_manager")
                .putString(KEY_SAVED_NAME, name.ifBlank { "Android Print Service (Wi-Fi / USB)" })
                .putString(KEY_SAVED_HOST, "")
                .putInt(KEY_SAVED_PORT, 0)
                .apply()
            callback(true, getStatus())
            return
        }

        if (id.isEmpty()) {
            callback(false, "Missing 4R printer identifier.")
            return
        }

        if (type == "usb") {
            val device = findUsbPrinterById(id)
            if (device == null) {
                callback(false, "That USB printer is no longer connected. Check the USB-C/OTG cable and try again.")
                return
            }
            ensureUsbPermission(device) { granted, err ->
                if (!granted) {
                    callback(false, err ?: "USB permission denied.")
                    return@ensureUsbPermission
                }
                prefs.edit()
                    .putString(KEY_SAVED_TYPE, "usb")
                    .putString(KEY_SAVED_ID, id)
                    .putString(KEY_SAVED_NAME, name.ifBlank { friendlyUsbName(device) })
                    .putString(KEY_SAVED_HOST, "")
                    .putInt(KEY_SAVED_PORT, 0)
                    .apply()
                callback(true, getStatus())
            }
            return
        }

        // Wi-Fi (IPP / AirPrint / Mopria)
        prefs.edit()
            .putString(KEY_SAVED_TYPE, "wifi")
            .putString(KEY_SAVED_ID, id)
            .putString(KEY_SAVED_NAME, name.ifBlank { "Wi-Fi 4R Photo Printer" })
            .putString(KEY_SAVED_HOST, host)
            .putInt(KEY_SAVED_PORT, port)
            .apply()
        callback(true, getStatus())
    }

    // MARK: - Discovery (USB + Wi-Fi NSD/IPP)

    fun discoverPrinters(callback: (JSONObject) -> Unit) {
        val usbArray = JSONArray()
        listUsbPrinters().forEach { device ->
            val id = usbStableId(device)
            usbArray.put(
                JSONObject()
                    .put("type", "usb")
                    .put("id", id)
                    .put("name", friendlyUsbName(device))
                    .put("vendorId", device.vendorId)
                    .put("productId", device.productId)
                    .put("permissionGranted", usbManager?.hasPermission(device) == true)
            )
        }

        discoverWifiIppPrinters { wifiArray ->
            val result = JSONObject()
                .put("usb", usbArray)
                .put("wifi", wifiArray)
                .put("status", getStatus())
            callback(result)
        }
    }

    private fun listUsbPrinters(): List<UsbDevice> {
        val mgr = usbManager ?: return emptyList()
        return mgr.deviceList.values.filter { isLikelyPhotoPrinter(it) }
    }

    private fun isLikelyPhotoPrinter(device: UsbDevice): Boolean {
        if (device.deviceClass == UsbConstants.USB_CLASS_PRINTER) return true
        for (i in 0 until device.interfaceCount) {
            if (device.getInterface(i).interfaceClass == UsbConstants.USB_CLASS_PRINTER) return true
        }
        return KNOWN_PHOTO_PRINTER_VIDS.contains(device.vendorId)
    }

    private fun findUsbPrinterById(targetId: String): UsbDevice? {
        return listUsbPrinters().firstOrNull { usbStableId(it) == targetId }
    }

    private fun usbStableId(device: UsbDevice): String {
        val vid = device.vendorId.toString(16).padStart(4, '0')
        val pid = device.productId.toString(16).padStart(4, '0')
        val serial = try {
            if (usbManager?.hasPermission(device) == true) device.serialNumber ?: "" else ""
        } catch (_: SecurityException) {
            ""
        }
        return if (serial.isNotBlank()) "usb:$vid:$pid:$serial" else "usb:$vid:$pid:${device.deviceName}"
    }

    private fun friendlyUsbName(device: UsbDevice): String {
        val mfg = try {
            (device.manufacturerName ?: "").trim()
        } catch (_: Exception) {
            ""
        }
        val prod = try {
            (device.productName ?: "").trim()
        } catch (_: Exception) {
            ""
        }
        val combined = when {
            mfg.isNotEmpty() && prod.isNotEmpty() -> {
                if (prod.startsWith(mfg, ignoreCase = true)) prod else "$mfg $prod"
            }
            prod.isNotEmpty() -> prod
            mfg.isNotEmpty() -> "$mfg USB Printer"
            else -> vendorLabel(device.vendorId)
        }
        return "$combined (USB)"
    }

    private fun vendorLabel(vid: Int): String = when (vid) {
        0x04B8 -> "Epson USB Printer"
        0x04A9 -> "Canon USB Printer"
        0x03F0 -> "HP USB Printer"
        0x04F9 -> "Brother USB Printer"
        0x1343 -> "DNP Photo Printer"
        0x1D90 -> "Citizen Photo Printer"
        0x10C4 -> "HiTi Photo Printer"
        else -> "USB Printer (${vid.toString(16).uppercase()})"
    }

    private fun ensureUsbPermission(device: UsbDevice, callback: (Boolean, String?) -> Unit) {
        val mgr = usbManager ?: run {
            callback(false, "USB host service is unavailable on this tablet.")
            return
        }
        if (mgr.hasPermission(device)) {
            callback(true, null)
            return
        }
        pendingUsbTargetId = usbStableId(device)
        pendingUsbPermissionCallback = callback
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val pi = PendingIntent.getBroadcast(
            context,
            0,
            Intent(ACTION_USB_PERMISSION).setPackage(context.packageName),
            flags
        )
        try {
            mgr.requestPermission(device, pi)
        } catch (e: Exception) {
            pendingUsbPermissionCallback = null
            pendingUsbTargetId = null
            callback(false, e.localizedMessage ?: "Could not request USB permission.")
        }
    }

    private fun discoverWifiIppPrinters(callback: (JSONArray) -> Unit) {
        stopWifiDiscovery()
        val mgr = nsdManager
        if (mgr == null) {
            callback(JSONArray())
            return
        }

        val discovered = linkedMapOf<String, JSONObject>()
        var finished = false

        try {
            val wifiMgr = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
            multicastLock = wifiMgr?.createMulticastLock("memorytab_photo4r_nsd")?.apply {
                setReferenceCounted(false)
                acquire()
            }
        } catch (_: Exception) {
        }

        fun resolveService(info: NsdServiceInfo) {
            try {
                @Suppress("DEPRECATION")
                mgr.resolveService(info, object : NsdManager.ResolveListener {
                    override fun onResolveFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {}
                    override fun onServiceResolved(resolved: NsdServiceInfo) {
                        @Suppress("DEPRECATION")
                        val hostAddr = resolved.host?.hostAddress ?: ""
                        val port = resolved.port
                        val svcName = resolved.serviceName?.trim().orEmpty()
                        if (svcName.isEmpty()) return
                        val key = "wifi:${hostAddr.ifBlank { svcName }}:$port"
                        synchronized(discovered) {
                            discovered[key] = JSONObject()
                                .put("type", "wifi")
                                .put("id", key)
                                .put("name", svcName)
                                .put("host", hostAddr)
                                .put("port", port)
                                .put("serviceType", resolved.serviceType ?: "_ipp._tcp.")
                        }
                    }
                })
            } catch (_: Exception) {
            }
        }

        for (serviceType in arrayOf("_ipp._tcp.", "_ipps._tcp.")) {
            val listener = object : NsdManager.DiscoveryListener {
                override fun onStartDiscoveryFailed(type: String, errorCode: Int) {}
                override fun onStopDiscoveryFailed(type: String, errorCode: Int) {}
                override fun onDiscoveryStarted(type: String) {}
                override fun onDiscoveryStopped(type: String) {}
                override fun onServiceFound(serviceInfo: NsdServiceInfo) {
                    val svcName = serviceInfo.serviceName?.trim().orEmpty()
                    if (svcName.isNotEmpty()) {
                        val fallbackKey = "wifi:$svcName"
                        synchronized(discovered) {
                            if (discovered.values.none { it.optString("name") == svcName }) {
                                discovered[fallbackKey] = JSONObject()
                                    .put("type", "wifi")
                                    .put("id", fallbackKey)
                                    .put("name", svcName)
                                    .put("host", "")
                                    .put("port", 631)
                                    .put("serviceType", serviceType)
                            }
                        }
                    }
                    resolveService(serviceInfo)
                }
                override fun onServiceLost(serviceInfo: NsdServiceInfo) {}
            }
            try {
                activeNsdListeners.add(listener)
                mgr.discoverServices(serviceType, NsdManager.PROTOCOL_DNS_SD, listener)
            } catch (_: Exception) {
                activeNsdListeners.remove(listener)
            }
        }

        mainHandler.postDelayed({
            if (finished) return@postDelayed
            finished = true
            stopWifiDiscovery()
            val arr = JSONArray()
            synchronized(discovered) {
                // Prefer resolved entries (with host IP) over unresolved duplicates by name
                val byName = linkedMapOf<String, JSONObject>()
                discovered.values.forEach { obj ->
                    val name = obj.optString("name")
                    val existing = byName[name]
                    if (existing == null || (existing.optString("host").isEmpty() && obj.optString("host").isNotEmpty())) {
                        byName[name] = obj
                    }
                }
                byName.values.forEach { arr.put(it) }
            }
            callback(arr)
        }, WIFI_DISCOVERY_MS)
    }

    private fun stopWifiDiscovery() {
        val mgr = nsdManager
        if (mgr != null) {
            activeNsdListeners.forEach { listener ->
                try {
                    mgr.stopServiceDiscovery(listener)
                } catch (_: Exception) {
                }
            }
        }
        activeNsdListeners.clear()
        try {
            if (multicastLock?.isHeld == true) {
                multicastLock?.release()
            }
        } catch (_: Exception) {
        }
        multicastLock = null
    }

    // MARK: - 4R Borderless Color Printing (Portrait & Landscape)

    fun printBitmap4R(
        bitmap: Bitmap,
        widthMm: Double,
        heightMm: Double,
        callback: (Boolean, String?) -> Unit
    ) {
        val savedType = prefs.getString(KEY_SAVED_TYPE, "") ?: ""
        val savedId = prefs.getString(KEY_SAVED_ID, "") ?: ""
        val savedName = prefs.getString(KEY_SAVED_NAME, "") ?: ""

        if (savedType == "usb" && savedId.isNotEmpty()) {
            val device = findUsbPrinterById(savedId)
            if (device != null && usbManager?.hasPermission(device) != true) {
                ensureUsbPermission(device) { granted, err ->
                    if (!granted) {
                        callback(false, err ?: "USB permission is required to print to $savedName.")
                    } else {
                        launchBorderlessPrintJob(bitmap, widthMm, heightMm, savedName, callback)
                    }
                }
                return
            }
        }

        launchBorderlessPrintJob(bitmap, widthMm, heightMm, savedName, callback)
    }

    private fun launchBorderlessPrintJob(
        bitmap: Bitmap,
        widthMm: Double,
        heightMm: Double,
        savedLabel: String,
        callback: (Boolean, String?) -> Unit
    ) {
        val mgr = printManager
        if (mgr == null) {
            callback(false, "Android Print Service is unavailable on this device.")
            return
        }

        val isLandscape = widthMm > heightMm
        val mediaSize = if (isLandscape) {
            PrintAttributes.MediaSize.NA_INDEX_4X6.asLandscape()
        } else {
            PrintAttributes.MediaSize.NA_INDEX_4X6.asPortrait()
        }

        val attributes = PrintAttributes.Builder()
            .setMediaSize(mediaSize)
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
            .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
            .setResolution(PrintAttributes.Resolution("memorytab_300dpi", "300 DPI", 300, 300))
            .build()

        val jobLabel = if (savedLabel.isNotBlank()) {
            "MemoryTab 4x6 ($savedLabel)"
        } else {
            "MemoryTab 4x6"
        }

        try {
            val adapter = Photo4RPrintDocumentAdapter(
                context = context,
                bitmap = bitmap,
                jobName = jobLabel,
                isLandscape = isLandscape
            )
            mgr.print(jobLabel, adapter, attributes)
            callback(true, null)
        } catch (e: Exception) {
            callback(false, e.localizedMessage ?: "Could not start 4R print job.")
        }
    }

    private class Photo4RPrintDocumentAdapter(
        private val context: Context,
        private val bitmap: Bitmap,
        private val jobName: String,
        private val isLandscape: Boolean
    ) : PrintDocumentAdapter() {

        private var pdfDocument: PrintedPdfDocument? = null

        override fun onLayout(
            oldAttributes: PrintAttributes?,
            newAttributes: PrintAttributes,
            cancellationSignal: CancellationSignal?,
            callback: LayoutResultCallback,
            extras: Bundle?
        ) {
            if (cancellationSignal?.isCanceled == true) {
                callback.onLayoutCancelled()
                return
            }

            // Enforce exact 4x6 orientation matching the rendered template while keeping
            // NO_MARGINS so borderless-capable printers can print edge to edge.
            val targetMedia = if (isLandscape) {
                PrintAttributes.MediaSize.NA_INDEX_4X6.asLandscape()
            } else {
                PrintAttributes.MediaSize.NA_INDEX_4X6.asPortrait()
            }
            val effectiveAttrs = PrintAttributes.Builder()
                .setMediaSize(newAttributes.mediaSize ?: targetMedia)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                .setResolution(newAttributes.resolution ?: PrintAttributes.Resolution("memorytab_300dpi", "300 DPI", 300, 300))
                .build()

            pdfDocument = PrintedPdfDocument(context, effectiveAttrs)

            val info = PrintDocumentInfo.Builder("$jobName.pdf")
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_PHOTO)
                .setPageCount(1)
                .build()
            callback.onLayoutFinished(info, true)
        }

        override fun onWrite(
            pages: Array<out PageRange>?,
            destination: ParcelFileDescriptor,
            cancellationSignal: CancellationSignal?,
            callback: WriteResultCallback
        ) {
            val doc = pdfDocument ?: run {
                callback.onWriteFailed("Print document was not initialized.")
                return
            }
            try {
                if (cancellationSignal?.isCanceled == true) {
                    callback.onWriteCancelled()
                    return
                }
                val page = doc.startPage(0)
                val canvas = page.canvas
                val pageW = canvas.width.toFloat().coerceAtLeast(1f)
                val pageH = canvas.height.toFloat().coerceAtLeast(1f)

                canvas.drawColor(Color.WHITE)

                val bmpW = bitmap.width.toFloat().coerceAtLeast(1f)
                val bmpH = bitmap.height.toFloat().coerceAtLeast(1f)
                // Strict aspect-fit preserves layout proportions without stretching or cropping.
                val scale = min(pageW / bmpW, pageH / bmpH)
                val drawW = bmpW * scale
                val drawH = bmpH * scale
                val left = (pageW - drawW) * 0.5f
                val top = (pageH - drawH) * 0.5f

                val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
                canvas.drawBitmap(bitmap, null, RectF(left, top, left + drawW, top + drawH), paint)
                doc.finishPage(page)

                if (cancellationSignal?.isCanceled == true) {
                    callback.onWriteCancelled()
                    return
                }

                FileOutputStream(destination.fileDescriptor).use { out ->
                    doc.writeTo(out)
                }
                callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
            } catch (e: Exception) {
                callback.onWriteFailed(e.localizedMessage ?: "Failed to render 4R print page.")
            } finally {
                doc.close()
                pdfDocument = null
            }
        }

        override fun onFinish() {
            try {
                pdfDocument?.close()
            } catch (_: Exception) {
            }
            pdfDocument = null
        }
    }

    private fun extractUsbDevice(intent: Intent): UsbDevice? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(UsbManager.EXTRA_DEVICE, UsbDevice::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(UsbManager.EXTRA_DEVICE)
        }
    }

    companion object {
        const val PREFS_NAME = "memorytab_photo4r_printer_prefs"
        private const val ACTION_USB_PERMISSION = "com.memorytab.photobooth.USB_4R_PRINTER_PERMISSION"
        private const val KEY_SAVED_TYPE = "saved_4r_type"
        private const val KEY_SAVED_ID = "saved_4r_id"
        private const val KEY_SAVED_NAME = "saved_4r_name"
        private const val KEY_SAVED_HOST = "saved_4r_host"
        private const val KEY_SAVED_PORT = "saved_4r_port"
        private const val WIFI_DISCOVERY_MS = 4000L

        private val KNOWN_PHOTO_PRINTER_VIDS = setOf(
            0x04B8, // Epson
            0x04A9, // Canon
            0x03F0, // HP
            0x04F9, // Brother
            0x1343, // DNP
            0x1D90, // Citizen
            0x10C4  // HiTi
        )
    }
}
