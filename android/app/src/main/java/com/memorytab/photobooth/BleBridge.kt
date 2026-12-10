package com.memorytab.photobooth

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.BluetoothStatusCodes
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.webkit.WebView
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.max
import kotlin.math.min

/**
 * Exposes native Android BLE scanning and GATT operations to the web app
 * via BlePolyfill so thermal printers like the Vozy G80 print reliably.
 */
@SuppressLint("MissingPermission")
class BleBridge(
    private val context: Context,
    private val requestPermissions: (Array<String>, (Boolean) -> Unit) -> Unit
) {
    var webView: WebView? = null

    private val mainHandler = Handler(Looper.getMainLooper())
    private val prefs = context.getSharedPreferences("encantar_prefs", Context.MODE_PRIVATE)

    private val bluetoothAdapter: BluetoothAdapter?
        get() = (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

    private val devices = ConcurrentHashMap<String, BluetoothDevice>()
    private val gatts = ConcurrentHashMap<String, BluetoothGatt>()
    private val connectedState = ConcurrentHashMap<String, Boolean>()
    private val maxWriteChunkByDevice = ConcurrentHashMap<String, Int>()
    private val servicesByDevice = ConcurrentHashMap<String, Map<String, BluetoothGattService>>()
    private val charsByService = ConcurrentHashMap<String, Map<String, BluetoothGattCharacteristic>>()

    private val connectWaiters = ConcurrentHashMap<String, (Result<Any>) -> Unit>()
    private val readWaiters = ConcurrentHashMap<String, (Result<Any>) -> Unit>()

    private data class WriteJob(
        val gatt: BluetoothGatt,
        val characteristic: BluetoothGattCharacteristic,
        val writeType: Int,
        val chunks: List<ByteArray>,
        var chunkIndex: Int,
        val callback: (Result<Any>) -> Unit
    )

    private var activeWriteJob: WriteJob? = null
    private val pendingWriteQueue = ArrayDeque<WriteJob>()

    private var activeScanCallback: ScanCallback? = null
    private var scanTimeoutRunnable: Runnable? = null

    fun requiredBlePermissions(): Array<String> {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            arrayOf(
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_CONNECT
            )
        } else {
            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
        }
    }

    private fun hasBlePermissions(): Boolean {
        return requiredBlePermissions().all { perm ->
            ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED
        }
    }

    private fun ensurePermissions(onReady: (Boolean) -> Unit) {
        if (hasBlePermissions()) {
            onReady(true)
        } else {
            requestPermissions(requiredBlePermissions(), onReady)
        }
    }

    fun handle(rawJson: String) {
        val obj = try {
            JSONObject(rawJson)
        } catch (_: Exception) {
            return
        }
        val id = obj.optString("id", "")
        val cmd = obj.optString("cmd", "")
        if (id.isEmpty() || cmd.isEmpty()) return
        val payload = obj.optJSONObject("payload") ?: JSONObject()

        mainHandler.post {
            dispatch(id, cmd, payload)
        }
    }

    private fun dispatch(id: String, cmd: String, payload: JSONObject) {
        when (cmd) {
            "requestDevice" -> requestDevice(id)
            "scanPrinters" -> scanPrinters(id)
            "getDevices" -> getDevices(id)
            "connect" -> {
                val deviceId = payload.optString("deviceId", "")
                if (deviceId.isEmpty()) reject(id, "Missing device id")
                else connect(id, deviceId)
            }
            "getServices" -> {
                val deviceId = payload.optString("deviceId", "")
                services(id, deviceId)
            }
            "getCharacteristics" -> {
                val deviceId = payload.optString("deviceId", "")
                val serviceId = payload.optString("serviceId", "")
                characteristics(id, deviceId, serviceId)
            }
            "write" -> {
                val deviceId = payload.optString("deviceId", "")
                val serviceId = payload.optString("serviceId", "")
                val charId = payload.optString("charId", "")
                val arr = payload.optJSONArray("data") ?: JSONArray()
                val bytes = ByteArray(arr.length()) { i -> (arr.optInt(i, 0) and 0xFF).toByte() }
                write(id, deviceId, serviceId, charId, bytes)
            }
            "read" -> {
                val deviceId = payload.optString("deviceId", "")
                val serviceId = payload.optString("serviceId", "")
                val charId = payload.optString("charId", "")
                read(id, deviceId, serviceId, charId)
            }
            "disconnect" -> {
                val deviceId = payload.optString("deviceId", "")
                disconnect(id, deviceId)
            }
            "isConnected" -> {
                val deviceId = payload.optString("deviceId", "")
                resolve(id, connectedState[deviceId] == true)
            }
            else -> reject(id, "Unknown Bluetooth command")
        }
    }

    private fun requestDevice(id: String) {
        ensurePermissions { granted ->
            if (!granted) {
                reject(id, "Bluetooth permission is required to connect to the printer.")
                return@ensurePermissions
            }
            val adapter = bluetoothAdapter
            if (adapter == null || !adapter.isEnabled) {
                reject(id, "Bluetooth is not turned on. Turn on Bluetooth in Android Settings and try again.")
                return@ensurePermissions
            }
            val scanner = adapter.bluetoothLeScanner
            if (scanner == null) {
                reject(id, "Bluetooth LE scanning is unavailable on this device.")
                return@ensurePermissions
            }

            stopScan()
            val discovered = linkedMapOf<String, BluetoothDevice>()
            var settled = false

            val callback = object : ScanCallback() {
                override fun onScanResult(callbackType: Int, result: ScanResult) {
                    val device = result.device ?: return
                    val address = device.address ?: return
                    discovered[address] = device
                    val name = safeDeviceName(device, result)
                    if (!settled && looksLikePrinter(name)) {
                        settled = true
                        stopScan()
                        devices[address] = device
                        val out = JSONObject()
                            .put("id", address)
                            .put("name", name ?: "Vozy G80")
                        resolve(id, out)
                    }
                }

                override fun onScanFailed(errorCode: Int) {
                    if (!settled) {
                        settled = true
                        stopScan()
                        reject(id, "Bluetooth scan failed (code $errorCode).")
                    }
                }
            }

            activeScanCallback = callback
            val settings = ScanSettings.Builder()
                .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
                .build()
            try {
                scanner.startScan(null, settings, callback)
            } catch (e: Exception) {
                activeScanCallback = null
                reject(id, e.localizedMessage ?: "Could not start Bluetooth scan.")
                return@ensurePermissions
            }

            val timeout = Runnable {
                if (settled) return@Runnable
                settled = true
                stopScan()
                val chosen = discovered.values.firstOrNull { looksLikePrinter(safeDeviceName(it, null)) }
                    ?: discovered.values.firstOrNull { !safeDeviceName(it, null).isNullOrBlank() }
                    ?: discovered.values.firstOrNull()
                if (chosen == null) {
                    reject(id, "No Bluetooth printer was found. Switch the printer on and try again.")
                    return@Runnable
                }
                val address = chosen.address
                devices[address] = chosen
                val out = JSONObject()
                    .put("id", address)
                    .put("name", safeDeviceName(chosen, null) ?: "Vozy G80")
                resolve(id, out)
            }
            scanTimeoutRunnable = timeout
            mainHandler.postDelayed(timeout, 6000L)
        }
    }

    /** Lists every named Bluetooth device nearby so the operator can pick the printer. */
    private fun scanPrinters(id: String) {
        ensurePermissions { granted ->
            if (!granted) {
                reject(id, "Bluetooth permission is required to find printers.")
                return@ensurePermissions
            }
            val adapter = bluetoothAdapter
            if (adapter == null || !adapter.isEnabled) {
                reject(id, "Bluetooth is not turned on. Turn on Bluetooth in Android Settings and try again.")
                return@ensurePermissions
            }
            val scanner = adapter.bluetoothLeScanner
            if (scanner == null) {
                reject(id, "Bluetooth LE scanning is unavailable on this device.")
                return@ensurePermissions
            }

            stopScan()
            val found = linkedMapOf<String, String>()

            val callback = object : ScanCallback() {
                override fun onScanResult(callbackType: Int, result: ScanResult) {
                    val device = result.device ?: return
                    val name = safeDeviceName(device, result) ?: return
                    if (name.isBlank()) return
                    found[device.address] = name
                    devices[device.address] = device
                }
            }

            activeScanCallback = callback
            val settings = ScanSettings.Builder()
                .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
                .build()
            try {
                scanner.startScan(null, settings, callback)
            } catch (e: Exception) {
                activeScanCallback = null
                reject(id, e.localizedMessage ?: "Could not start Bluetooth scan.")
                return@ensurePermissions
            }

            val timeout = Runnable {
                stopScan()
                val arr = JSONArray()
                found.forEach { (address, name) ->
                    arr.put(JSONObject().put("id", address).put("name", name))
                }
                resolve(id, arr)
            }
            scanTimeoutRunnable = timeout
            mainHandler.postDelayed(timeout, 6000L)
        }
    }

    private fun stopScan() {
        scanTimeoutRunnable?.let { mainHandler.removeCallbacks(it) }
        scanTimeoutRunnable = null
        val cb = activeScanCallback ?: return
        activeScanCallback = null
        try {
            if (hasBlePermissions()) {
                bluetoothAdapter?.bluetoothLeScanner?.stopScan(cb)
            }
        } catch (_: Exception) {
        }
    }

    private fun getDevices(id: String) {
        if (!hasBlePermissions()) {
            resolve(id, JSONArray())
            return
        }
        val adapter = bluetoothAdapter
        val savedAddr = prefs.getString("encantarPrinterAddress", null)
        val savedName = prefs.getString("encantarPrinterName", "Vozy G80")
        val arr = JSONArray()
        if (adapter != null && adapter.isEnabled && !savedAddr.isNullOrBlank()) {
            try {
                val dev = adapter.getRemoteDevice(savedAddr)
                devices[savedAddr] = dev
                arr.put(
                    JSONObject()
                        .put("id", savedAddr)
                        .put("name", safeDeviceName(dev, null) ?: savedName ?: "Vozy G80")
                        .put("connected", connectedState[savedAddr] == true)
                )
            } catch (_: Exception) {
            }
        }
        resolve(id, arr)
    }

    private fun connect(id: String, deviceId: String) {
        ensurePermissions { granted ->
            if (!granted) {
                reject(id, "Bluetooth permission is required to connect.")
                return@ensurePermissions
            }
            val adapter = bluetoothAdapter
            if (adapter == null || !adapter.isEnabled) {
                reject(id, "Bluetooth is turned off.")
                return@ensurePermissions
            }
            val device = devices[deviceId] ?: try {
                adapter.getRemoteDevice(deviceId).also { devices[deviceId] = it }
            } catch (_: Exception) {
                null
            }
            if (device == null) {
                reject(id, "That printer is no longer available.")
                return@ensurePermissions
            }

            if (connectedState[deviceId] == true && servicesByDevice[deviceId] != null) {
                resolve(id, true)
                return@ensurePermissions
            }

            gatts.remove(deviceId)?.let { old ->
                try {
                    old.disconnect()
                    old.close()
                } catch (_: Exception) {
                }
            }

            connectWaiters[deviceId] = { res -> finish(id, res) }

            val gattCallback = object : BluetoothGattCallback() {
                private var discoveryStarted = false

                private fun triggerDiscovery(gatt: BluetoothGatt) {
                    if (discoveryStarted) return
                    discoveryStarted = true
                    if (!gatt.discoverServices()) {
                        mainHandler.post {
                            connectWaiters.remove(deviceId)?.invoke(
                                Result.failure(IllegalStateException("Could not discover printer services."))
                            )
                        }
                    }
                }

                override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) {
                    if (newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                        connectedState[deviceId] = true
                        maxWriteChunkByDevice[deviceId] = 20
                        prefs.edit()
                            .putString("encantarPrinterAddress", deviceId)
                            .putString("encantarPrinterName", safeDeviceName(device, null) ?: "Vozy G80")
                            .apply()

                        mainHandler.post {
                            val requested = try {
                                gatt.requestMtu(185)
                            } catch (_: Exception) {
                                false
                            }
                            if (!requested) {
                                triggerDiscovery(gatt)
                            } else {
                                mainHandler.postDelayed({ triggerDiscovery(gatt) }, 1200L)
                            }
                        }
                    } else if (newState == BluetoothProfile.STATE_DISCONNECTED || status != BluetoothGatt.GATT_SUCCESS) {
                        connectedState[deviceId] = false
                        servicesByDevice.remove(deviceId)
                        gatts.remove(deviceId)
                        try {
                            gatt.close()
                        } catch (_: Exception) {
                        }
                        mainHandler.post {
                            failPendingWritesForDevice(deviceId, "Printer disconnected.")
                            connectWaiters.remove(deviceId)?.invoke(
                                Result.failure(IllegalStateException("Could not connect to the printer."))
                            )
                            emit("gattserverdisconnected", deviceId)
                        }
                    }
                }

                override fun onMtuChanged(gatt: BluetoothGatt, mtu: Int, status: Int) {
                    if (status == BluetoothGatt.GATT_SUCCESS && mtu > 23) {
                        maxWriteChunkByDevice[deviceId] = min(180, max(20, mtu - 3))
                    }
                    mainHandler.post { triggerDiscovery(gatt) }
                }

                override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) {
                    mainHandler.post {
                        if (status != BluetoothGatt.GATT_SUCCESS) {
                            connectWaiters.remove(deviceId)?.invoke(
                                Result.failure(IllegalStateException("Printer service discovery failed."))
                            )
                            return@post
                        }
                        val svcMap = linkedMapOf<String, BluetoothGattService>()
                        gatt.services.forEach { svc ->
                            val sid = svc.uuid.toString().lowercase()
                            svcMap[sid] = svc
                            val cMap = linkedMapOf<String, BluetoothGattCharacteristic>()
                            svc.characteristics.forEach { ch ->
                                cMap[ch.uuid.toString().lowercase()] = ch
                            }
                            charsByService["$deviceId:$sid"] = cMap
                        }
                        servicesByDevice[deviceId] = svcMap
                        connectWaiters.remove(deviceId)?.invoke(Result.success(true))
                    }
                }

                override fun onCharacteristicWrite(
                    gatt: BluetoothGatt,
                    characteristic: BluetoothGattCharacteristic,
                    status: Int
                ) {
                    mainHandler.post {
                        val job = activeWriteJob ?: return@post
                        if (status != BluetoothGatt.GATT_SUCCESS) {
                            activeWriteJob = null
                            job.callback(Result.failure(IllegalStateException("Printer write failed (status $status).")))
                            pumpWriteQueue()
                            return@post
                        }
                        job.chunkIndex++
                        if (job.chunkIndex >= job.chunks.size) {
                            activeWriteJob = null
                            job.callback(Result.success(true))
                            pumpWriteQueue()
                        } else {
                            sendNextWriteChunk(job)
                        }
                    }
                }

                @Deprecated("Deprecated in Java")
                override fun onCharacteristicRead(
                    gatt: BluetoothGatt,
                    characteristic: BluetoothGattCharacteristic,
                    status: Int
                ) {
                    val data = characteristic.value ?: ByteArray(0)
                    handleReadResult(deviceId, characteristic, status, data)
                }

                override fun onCharacteristicRead(
                    gatt: BluetoothGatt,
                    characteristic: BluetoothGattCharacteristic,
                    value: ByteArray,
                    status: Int
                ) {
                    handleReadResult(deviceId, characteristic, status, value)
                }
            }

            val gatt = try {
                device.connectGatt(context, false, gattCallback, BluetoothDevice.TRANSPORT_LE)
            } catch (e: Exception) {
                connectWaiters.remove(deviceId)
                reject(id, e.localizedMessage ?: "Failed to connect to printer.")
                return@ensurePermissions
            }
            if (gatt == null) {
                connectWaiters.remove(deviceId)
                reject(id, "Could not open Bluetooth connection.")
            } else {
                gatts[deviceId] = gatt
            }
        }
    }

    private fun handleReadResult(
        deviceId: String,
        characteristic: BluetoothGattCharacteristic,
        status: Int,
        data: ByteArray
    ) {
        val key = "$deviceId:${characteristic.uuid.toString().lowercase()}"
        mainHandler.post {
            val waiter = readWaiters.remove(key) ?: return@post
            if (status == BluetoothGatt.GATT_SUCCESS) {
                val arr = JSONArray()
                data.forEach { arr.put(it.toInt() and 0xFF) }
                waiter(Result.success(arr))
            } else {
                waiter(Result.failure(IllegalStateException("Read failed (status $status).")))
            }
        }
    }

    private fun services(id: String, deviceId: String) {
        val map = servicesByDevice[deviceId]
        if (map == null) {
            reject(id, "Printer is not connected.")
            return
        }
        val arr = JSONArray()
        map.forEach { (sid, svc) ->
            arr.put(
                JSONObject()
                    .put("id", sid)
                    .put("uuid", svc.uuid.toString().lowercase())
            )
        }
        resolve(id, arr)
    }

    private fun characteristics(id: String, deviceId: String, serviceId: String) {
        val map = charsByService["$deviceId:$serviceId"]
            ?: charsByService.entries.firstOrNull { (k, _) ->
                k.endsWith(":$serviceId") || k == serviceId
            }?.value
        if (map == null) {
            reject(id, "Service not found.")
            return
        }
        val arr = JSONArray()
        map.forEach { (cid, ch) ->
            val props = ch.properties
            val propsObj = JSONObject()
                .put("write", (props and BluetoothGattCharacteristic.PROPERTY_WRITE) != 0)
                .put("writeWithoutResponse", (props and BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0)
                .put("read", (props and BluetoothGattCharacteristic.PROPERTY_READ) != 0)
                .put("notify", (props and BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0)
            arr.put(
                JSONObject()
                    .put("id", cid)
                    .put("uuid", ch.uuid.toString().lowercase())
                    .put("properties", propsObj)
            )
        }
        resolve(id, arr)
    }

    private fun write(id: String, deviceId: String, serviceId: String, charId: String, bytes: ByteArray) {
        val gatt = gatts[deviceId]
        val ch = charsByService["$deviceId:$serviceId"]?.get(charId)
        if (gatt == null || ch == null || connectedState[deviceId] != true) {
            reject(id, "Printer characteristic not found.")
            return
        }

        val props = ch.properties
        val supportsNoResp = (props and BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0
        val supportsWrite = (props and BluetoothGattCharacteristic.PROPERTY_WRITE) != 0
        val writeType = if (supportsNoResp) {
            BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
        } else if (supportsWrite) {
            BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
        } else {
            reject(id, "Printer characteristic is not writable.")
            return
        }

        val maxChunk = if (writeType == BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE) {
            max(20, maxWriteChunkByDevice[deviceId] ?: 20)
        } else {
            max(20, min(512, maxWriteChunkByDevice[deviceId] ?: 128))
        }

        val chunks = mutableListOf<ByteArray>()
        var offset = 0
        while (offset < bytes.size) {
            val end = min(bytes.size, offset + maxChunk)
            chunks.add(bytes.copyOfRange(offset, end))
            offset = end
        }
        if (chunks.isEmpty()) chunks.add(ByteArray(0))

        val job = WriteJob(gatt, ch, writeType, chunks, 0) { res -> finish(id, res) }
        pendingWriteQueue.addLast(job)
        if (activeWriteJob == null) {
            pumpWriteQueue()
        }
    }

    private fun pumpWriteQueue() {
        if (activeWriteJob != null || pendingWriteQueue.isEmpty()) return
        val next = pendingWriteQueue.removeFirst()
        activeWriteJob = next
        sendNextWriteChunk(next)
    }

    private fun sendNextWriteChunk(job: WriteJob) {
        val chunk = job.chunks[job.chunkIndex]
        val started = writeCharacteristicCompat(job.gatt, job.characteristic, chunk, job.writeType)
        if (!started) {
            activeWriteJob = null
            job.callback(Result.failure(IllegalStateException("Printer did not accept write packet.")))
            pumpWriteQueue()
        }
    }

    private fun writeCharacteristicCompat(
        gatt: BluetoothGatt,
        characteristic: BluetoothGattCharacteristic,
        data: ByteArray,
        writeType: Int
    ): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                gatt.writeCharacteristic(characteristic, data, writeType) == BluetoothStatusCodes.SUCCESS
            } else {
                @Suppress("DEPRECATION")
                characteristic.writeType = writeType
                @Suppress("DEPRECATION")
                characteristic.value = data
                @Suppress("DEPRECATION")
                gatt.writeCharacteristic(characteristic)
            }
        } catch (_: Exception) {
            false
        }
    }

    private fun failPendingWritesForDevice(deviceId: String, message: String) {
        val active = activeWriteJob
        if (active != null && active.gatt.device.address == deviceId) {
            activeWriteJob = null
            active.callback(Result.failure(IllegalStateException(message)))
        }
        val remaining = ArrayDeque<WriteJob>()
        while (pendingWriteQueue.isNotEmpty()) {
            val item = pendingWriteQueue.removeFirst()
            if (item.gatt.device.address == deviceId) {
                item.callback(Result.failure(IllegalStateException(message)))
            } else {
                remaining.addLast(item)
            }
        }
        pendingWriteQueue.addAll(remaining)
    }

    private fun read(id: String, deviceId: String, serviceId: String, charId: String) {
        val gatt = gatts[deviceId]
        val ch = charsByService["$deviceId:$serviceId"]?.get(charId)
        if (gatt == null || ch == null) {
            reject(id, "Characteristic not found.")
            return
        }
        val key = "$deviceId:${ch.uuid.toString().lowercase()}"
        readWaiters[key] = { res -> finish(id, res) }
        if (!gatt.readCharacteristic(ch)) {
            readWaiters.remove(key)
            reject(id, "Could not start characteristic read.")
        }
    }

    private fun disconnect(id: String, deviceId: String) {
        connectedState[deviceId] = false
        servicesByDevice.remove(deviceId)
        gatts.remove(deviceId)?.let { gatt ->
            try {
                gatt.disconnect()
                gatt.close()
            } catch (_: Exception) {
            }
        }
        resolve(id, true)
    }

    private fun finish(id: String, result: Result<Any>) {
        result.fold(
            onSuccess = { respond(id, true, it) },
            onFailure = { respond(id, false, it.localizedMessage ?: "Bluetooth error") }
        )
    }

    private fun resolve(id: String, value: Any) {
        respond(id, true, value)
    }

    private fun reject(id: String, message: String) {
        respond(id, false, message)
    }

    private fun respond(id: String, ok: Boolean, value: Any) {
        val detail = JSONObject()
            .put("id", id)
            .put("ok", ok)
            .put("value", value)
        val script = "window.dispatchEvent(new CustomEvent('boothBleResponse', {detail: $detail}));"
        webView?.post {
            webView?.evaluateJavascript(script, null)
        }
    }

    private fun emit(type: String, deviceId: String) {
        val detail = JSONObject()
            .put("type", type)
            .put("deviceId", deviceId)
        val script = "window.dispatchEvent(new CustomEvent('boothBleEvent', {detail: $detail}));"
        webView?.post {
            webView?.evaluateJavascript(script, null)
        }
    }

    private fun safeDeviceName(device: BluetoothDevice, result: ScanResult?): String? {
        return try {
            device.name ?: result?.scanRecord?.deviceName
        } catch (_: SecurityException) {
            result?.scanRecord?.deviceName
        }
    }

    private fun looksLikePrinter(name: String?): Boolean {
        val lower = (name ?: "").lowercase()
        return lower.contains("vozy") ||
            lower.contains("g80") ||
            lower.contains("80") ||
            lower.contains("printer") ||
            lower.contains("pos") ||
            lower.contains("mpt")
    }

    fun cleanup() {
        stopScan()
        gatts.values.forEach { gatt ->
            try {
                gatt.disconnect()
                gatt.close()
            } catch (_: Exception) {
            }
        }
        gatts.clear()
    }
}
