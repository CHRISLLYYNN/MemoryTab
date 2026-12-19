package com.memorytab.photobooth

import android.annotation.SuppressLint
import android.content.Context
import android.os.Build
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.MessageDigest
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Android Keystore-backed persistence for LicenseSeat device identity and
 * encrypted offline license snapshots.
 *
 * - Device ID derives from app-signing-key-scoped ANDROID_ID (Android 8+) so it
 *   survives normal app updates and reinstalls signed with the same keystore,
 *   while differing automatically across physical devices.
 * - Falls back to a persisted UUID if ANDROID_ID is unavailable/placeholder.
 * - License snapshots are encrypted with an AES-256-GCM key held in Android
 *   Keystore (non-exportable, hardware-backed on supported devices such as the
 *   Samsung Galaxy Tab A9+) and bound to the current device ID hash so a backup
 *   or restored blob can never unlock a different tablet.
 */
class LicenseStore(private val context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getDeviceId(): String {
        val stableId = deriveStableDeviceId()
        if (stableId != null) {
            // Keep persisted cache aligned with the hardware/signing-key scoped ID.
            if (prefs.getString(KEY_DEVICE_ID, null) != stableId) {
                prefs.edit().putString(KEY_DEVICE_ID, stableId).apply()
            }
            return stableId
        }

        val existing = prefs.getString(KEY_DEVICE_ID, null)
        if (!existing.isNullOrBlank()) {
            return existing
        }

        val generated = UUID.randomUUID().toString()
        prefs.edit().putString(KEY_DEVICE_ID, generated).apply()
        return generated
    }

    fun getDeviceInfo(appVersion: String, appBuild: String): JSONObject {
        val manufacturer = (Build.MANUFACTURER ?: "").trim()
        val model = (Build.MODEL ?: "").trim()
        val displayName = when {
            manufacturer.isNotEmpty() && model.isNotEmpty() -> {
                if (model.startsWith(manufacturer, ignoreCase = true)) model
                else "$manufacturer $model"
            }
            model.isNotEmpty() -> model
            manufacturer.isNotEmpty() -> manufacturer
            else -> "MemoryTab Android"
        }.take(200)

        return JSONObject()
            .put("deviceId", getDeviceId())
            .put("deviceName", displayName)
            .put("model", model)
            .put("systemName", "Android")
            .put("systemVersion", Build.VERSION.RELEASE ?: "")
            .put("appVersion", appVersion)
            .put("appBuild", appBuild)
    }

    fun saveSnapshot(snapshotJson: String): Boolean {
        if (snapshotJson.isBlank()) {
            clearSnapshot()
            return true
        }
        return try {
            val deviceTag = sha256Hex(getDeviceId()).take(32)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey())
            val iv = cipher.iv
            val plainBytes = snapshotJson.toByteArray(StandardCharsets.UTF_8)
            cipher.updateAAD(deviceTag.toByteArray(StandardCharsets.UTF_8))
            val cipherBytes = cipher.doFinal(plainBytes)

            val ivB64 = Base64.encodeToString(iv, Base64.NO_WRAP)
            val dataB64 = Base64.encodeToString(cipherBytes, Base64.NO_WRAP)

            prefs.edit()
                .putString(KEY_SNAPSHOT_PAYLOAD, "$SNAPSHOT_VERSION:$ivB64:$dataB64")
                .putString(KEY_SNAPSHOT_DEVICE_TAG, deviceTag)
                .commit()
        } catch (_: KeyPermanentlyInvalidatedException) {
            clearSnapshot()
            false
        } catch (_: Exception) {
            false
        }
    }

    fun loadSnapshot(): String {
        val packed = prefs.getString(KEY_SNAPSHOT_PAYLOAD, null) ?: return ""
        val storedTag = prefs.getString(KEY_SNAPSHOT_DEVICE_TAG, null) ?: ""
        if (packed.isBlank() || storedTag.isBlank()) {
            clearSnapshot()
            return ""
        }

        val currentTag = sha256Hex(getDeviceId()).take(32)
        // Reject snapshots restored or copied from another device identity.
        if (storedTag != currentTag) {
            clearSnapshot()
            return ""
        }

        val parts = packed.split(':', limit = 3)
        if (parts.size != 3 || parts[0] != SNAPSHOT_VERSION) {
            clearSnapshot()
            return ""
        }

        return try {
            val key = getExistingSecretKey() ?: run {
                clearSnapshot()
                return ""
            }
            val iv = Base64.decode(parts[1], Base64.NO_WRAP)
            val cipherBytes = Base64.decode(parts[2], Base64.NO_WRAP)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            val spec = GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv)
            cipher.init(Cipher.DECRYPT_MODE, key, spec)
            cipher.updateAAD(currentTag.toByteArray(StandardCharsets.UTF_8))
            val plainBytes = cipher.doFinal(cipherBytes)
            String(plainBytes, StandardCharsets.UTF_8)
        } catch (_: Exception) {
            // Keystore missing, rotated, or blob tampered/transferred — discard safely
            // so the app falls back to normal LicenseSeat server validation.
            clearSnapshot()
            ""
        }
    }

    fun clearSnapshot() {
        prefs.edit()
            .remove(KEY_SNAPSHOT_PAYLOAD)
            .remove(KEY_SNAPSHOT_DEVICE_TAG)
            .apply()
    }

    @SuppressLint("HardwareIds")
    private fun deriveStableDeviceId(): String? {
        return try {
            val androidId = Settings.Secure.getString(
                context.contentResolver,
                Settings.Secure.ANDROID_ID
            )?.trim()?.lowercase()
            if (androidId.isNullOrBlank() || androidId == KNOWN_BAD_ANDROID_ID || androidId.length < 8) {
                null
            } else {
                val namespaced = "memorytab-android-v1:${context.packageName}:$androidId"
                UUID.nameUUIDFromBytes(namespaced.toByteArray(StandardCharsets.UTF_8)).toString()
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun getExistingSecretKey(): SecretKey? {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        return keyStore.getKey(KEYSTORE_ALIAS, null) as? SecretKey
    }

    private fun getOrCreateSecretKey(): SecretKey {
        getExistingSecretKey()?.let { return it }
        val keyGenerator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEYSTORE
        )
        val spec = KeyGenParameterSpec.Builder(
            KEYSTORE_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build()
        keyGenerator.init(spec)
        return keyGenerator.generateKey()
    }

    private fun sha256Hex(value: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
            .digest(value.toByteArray(StandardCharsets.UTF_8))
        val out = StringBuilder(digest.size * 2)
        for (b in digest) {
            val v = b.toInt() and 0xFF
            out.append(HEX_CHARS[v ushr 4])
            out.append(HEX_CHARS[v and 0x0F])
        }
        return out.toString()
    }

    companion object {
        const val PREFS_NAME = "memorytab_license_secure"
        private const val KEY_DEVICE_ID = "device_id"
        private const val KEY_SNAPSHOT_PAYLOAD = "license_snapshot_enc"
        private const val KEY_SNAPSHOT_DEVICE_TAG = "license_snapshot_device_tag"
        private const val KEYSTORE_ALIAS = "memorytab_license_aes_key_v1"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val GCM_TAG_LENGTH_BITS = 128
        private const val SNAPSHOT_VERSION = "v1"
        private const val KNOWN_BAD_ANDROID_ID = "9774d56d682e549c"
        private const val HEX_CHARS = "0123456789abcdef"
    }
}
