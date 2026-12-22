/* =========================================================
   MEMORYTAB LICENSESEAT INTEGRATION (@licenseseat/js v0.5.0)
   - One-time purchase license per device seat (productSlug: 'memorytab')
   - Persistent iOS Keychain UUID & license snapshot storage
   - Offline signed token grace target: 30 days (subject to server exp)
   - Online revalidation interval: 24 hours
   ========================================================= */

const LICENSESEAT_CONFIG = {
  productSlug: 'memorytab',
  // Replace with your LicenseSeat Publishable Key (pk_live_... or pk_test_...).
  // NEVER embed a Secret Key (sk_...) in client JavaScript or native app bundles.
  apiKey: "pk_live_MiWCHBqqZE2csPCcUVD9Tx6Q3WD4wWRqN",
  // Pin Ed25519 signing public key(s) by Key ID (kid) so offline verification
  // continues working across WKWebView cold restarts when the device is offline.
  signingPublicKeys: {
    "org-7cedf841-6f62-4da9-8062-b4cc7ee0f742-offline-v1": "Zfd4jXpToNtQwO+HIIPq3T9d41lgra7IEF4SnAbjVx4="
  },
  maxOfflineDays: 30,
  autoValidateInterval: 24 * 60 * 60 * 1000, // 24 hours
  heartbeatInterval: 5 * 60 * 1000,         // 5 minutes
  offlineLicenseRefreshInterval: 24 * 60 * 60 * 1000,
  requestTimeoutMs: 6000,
  maxRetries: 1,
  retryDelay: 600
};

const LICENSE_STORAGE_PREFIX = 'licenseseat_';
const LICENSE_LOCAL_DEVICE_KEY = 'memorytab_license_device_id';
const ACTIVE_SESSION_STEPS = new Set(['style', 'layout', 'pay', 'capture', 'preview', 'print', 'qr', 'guestbook']);

let licenseSdk = null;
let licenseInitPromise = null;
let licenseDeviceInfo = null;
let licenseStartupOfflineValid = false;
let licenseStartupSettled = false;
let licenseBusyAction = '';
let licenseDeactivateConfirmPending = false;
let pendingAdminLicenseTab = false;
let licenseLastErrorMessage = '';

function getEffectiveLicenseSettings() {
  const override = (typeof window !== 'undefined' && window.MEMORYTAB_LICENSE_CONFIG && typeof window.MEMORYTAB_LICENSE_CONFIG === 'object')
    ? window.MEMORYTAB_LICENSE_CONFIG
    : {};
  const pinnedSource = (override.signingPublicKeys && typeof override.signingPublicKeys === 'object')
    ? override.signingPublicKeys
    : LICENSESEAT_CONFIG.signingPublicKeys;
  const cleanPinned = {};
  Object.keys(pinnedSource || {}).forEach((kid) => {
    const val = pinnedSource[kid];
    if (typeof kid === 'string' && kid.trim() && typeof val === 'string' && val.trim() && !val.startsWith('YOUR_')) {
      cleanPinned[kid.trim()] = val.trim();
    }
  });
  return {
    productSlug: String(override.productSlug || LICENSESEAT_CONFIG.productSlug || 'memorytab').trim(),
    apiKey: String(override.apiKey !== undefined ? override.apiKey : LICENSESEAT_CONFIG.apiKey).trim(),
    apiBaseUrl: override.apiBaseUrl ? String(override.apiBaseUrl).trim() : undefined,
    allowInsecureHttp: Boolean(override.allowInsecureHttp),
    debug: Boolean(override.debug),
    signingPublicKeys: cleanPinned,
    maxOfflineDays: Number.isFinite(Number(override.maxOfflineDays)) ? Number(override.maxOfflineDays) : LICENSESEAT_CONFIG.maxOfflineDays,
    autoValidateInterval: Number.isFinite(Number(override.autoValidateInterval)) ? Number(override.autoValidateInterval) : LICENSESEAT_CONFIG.autoValidateInterval,
    heartbeatInterval: Number.isFinite(Number(override.heartbeatInterval)) ? Number(override.heartbeatInterval) : LICENSESEAT_CONFIG.heartbeatInterval,
    offlineLicenseRefreshInterval: Number.isFinite(Number(override.offlineLicenseRefreshInterval)) ? Number(override.offlineLicenseRefreshInterval) : LICENSESEAT_CONFIG.offlineLicenseRefreshInterval,
    requestTimeoutMs: Number.isFinite(Number(override.requestTimeoutMs)) ? Number(override.requestTimeoutMs) : LICENSESEAT_CONFIG.requestTimeoutMs,
    maxRetries: Number.isFinite(Number(override.maxRetries)) ? Number(override.maxRetries) : LICENSESEAT_CONFIG.maxRetries,
    retryDelay: Number.isFinite(Number(override.retryDelay)) ? Number(override.retryDelay) : LICENSESEAT_CONFIG.retryDelay
  };
}

function isPlaceholderLicenseApiKey(apiKey) {
  const key = String(apiKey || '').trim();
  return !key || key === 'YOUR_LICENSESEAT_PUBLISHABLE_KEY' || key.startsWith('YOUR_');
}

function hasPinnedSigningKeys(settings) {
  return Boolean(settings && settings.signingPublicKeys && Object.keys(settings.signingPublicKeys).length > 0);
}

function generateUuidV4Fallback() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().toLowerCase();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  } catch {}
  return 'mt-' + Date.now().toString(16) + '-' + Math.random().toString(16).slice(2, 14);
}

function sanitizeLicenseOptionString(value, maxLen) {
  if (typeof value !== 'string') return '';
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (!cleaned) return '';
  return maxLen && cleaned.length > maxLen ? cleaned.slice(0, maxLen).trim() : cleaned;
}

function buildLicenseActivationOptions(dev) {
  const info = (dev && typeof dev === 'object') ? dev : {};
  const deviceId = sanitizeLicenseOptionString(info.deviceId, 255);
  const deviceName = sanitizeLicenseOptionString(info.deviceName, 200);
  const platform = sanitizeLicenseOptionString(info.systemName, 64) || 'web';
  const model = sanitizeLicenseOptionString(info.model, 128);
  const appVersion = sanitizeLicenseOptionString(info.appVersion, 64);

  const metadata = { platform };
  if (model) metadata.model = model;
  if (appVersion) metadata.app_version = appVersion;

  const options = { metadata };
  if (deviceId) options.deviceId = deviceId;
  if (deviceName) options.deviceName = deviceName;
  return options;
}

async function resolvePersistentLicenseDevice() {
  const booth = (typeof window !== 'undefined' && window.booth) ? window.booth : null;
  if (booth && typeof booth.getLicenseDeviceInfo === 'function') {
    try {
      const info = await booth.getLicenseDeviceInfo();
      if (info && info.deviceId) {
        try { localStorage.setItem(LICENSE_LOCAL_DEVICE_KEY, String(info.deviceId)); } catch {}
        const fallbackName = (typeof window !== 'undefined' && window.boothNativeInfo && window.boothNativeInfo.platform === 'android')
          ? 'MemoryTab Android'
          : 'MemoryTab iPad';
        return {
          deviceId: String(info.deviceId),
          deviceName: String(info.deviceName || fallbackName).slice(0, 200),
          model: String(info.model || ''),
          systemName: String(info.systemName || ''),
          systemVersion: String(info.systemVersion || ''),
          appVersion: String(info.appVersion || ''),
          appBuild: String(info.appBuild || ''),
          source: 'keychain'
        };
      }
    } catch {}
  }

  if (booth && typeof booth.getLicenseDeviceId === 'function') {
    try {
      const nativeId = await booth.getLicenseDeviceId();
      if (nativeId) {
        try { localStorage.setItem(LICENSE_LOCAL_DEVICE_KEY, String(nativeId)); } catch {}
        const nativeMeta = (typeof window !== 'undefined' && window.boothNativeInfo) || {};
        return {
          deviceId: String(nativeId),
          deviceName: nativeMeta.platform === 'android' ? 'MemoryTab Android' : 'MemoryTab iOS',
          model: nativeMeta.model || '',
          systemName: nativeMeta.platform || '',
          systemVersion: nativeMeta.systemVersion || '',
          appVersion: nativeMeta.appVersion || '',
          appBuild: nativeMeta.appBuild || '',
          source: 'keychain'
        };
      }
    } catch {}
  }

  let storedId = '';
  try { storedId = localStorage.getItem(LICENSE_LOCAL_DEVICE_KEY) || ''; } catch {}
  if (!storedId) {
    storedId = generateUuidV4Fallback();
    try { localStorage.setItem(LICENSE_LOCAL_DEVICE_KEY, storedId); } catch {}
  }
  const nativeMeta = (typeof window !== 'undefined' && window.boothNativeInfo) || {};
  const uaLabel = (typeof navigator !== 'undefined' && /iPad/i.test(navigator.userAgent || ''))
    ? 'MemoryTab iPad (Web)'
    : 'MemoryTab Booth';
  return {
    deviceId: storedId,
    deviceName: uaLabel,
    model: nativeMeta.model || '',
    systemName: nativeMeta.platform || 'web',
    systemVersion: nativeMeta.systemVersion || '',
    appVersion: nativeMeta.appVersion || '',
    appBuild: nativeMeta.appBuild || '',
    source: 'localStorage'
  };
}

function captureLicenseStorageSnapshot() {
  const snapshot = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(LICENSE_STORAGE_PREFIX)) {
        const val = localStorage.getItem(key);
        if (val !== null) snapshot[key] = val;
      }
    }
  } catch {}
  return snapshot;
}

function clearLocalLicenseStorage() {
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(LICENSE_STORAGE_PREFIX)) toRemove.push(key);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

async function persistLicenseSnapshotToKeychain() {
  const booth = (typeof window !== 'undefined' && window.booth) ? window.booth : null;
  if (!booth || typeof booth.saveLicenseSnapshot !== 'function') return;
  try {
    const snapshot = captureLicenseStorageSnapshot();
    if (Object.keys(snapshot).length > 0) {
      await booth.saveLicenseSnapshot(snapshot);
    }
  } catch {}
}

async function clearKeychainLicenseSnapshot() {
  const booth = (typeof window !== 'undefined' && window.booth) ? window.booth : null;
  if (!booth || typeof booth.clearLicenseSnapshot !== 'function') return;
  try {
    await booth.clearLicenseSnapshot();
  } catch {}
}

async function rehydrateLicenseSnapshotFromKeychain() {
  const booth = (typeof window !== 'undefined' && window.booth) ? window.booth : null;
  if (!booth || typeof booth.loadLicenseSnapshot !== 'function') return false;
  try {
    const hasLocalLicense = Boolean(localStorage.getItem(LICENSE_STORAGE_PREFIX + 'license'));
    if (hasLocalLicense) return false;
    const rawSnapshot = await booth.loadLicenseSnapshot();
    let snapshot = rawSnapshot;
    if (typeof rawSnapshot === 'string') {
      if (!rawSnapshot.trim()) return false;
      try { snapshot = JSON.parse(rawSnapshot); } catch { return false; }
    }
    if (!snapshot || typeof snapshot !== 'object') return false;
    let restoredAny = false;
    Object.keys(snapshot).forEach((key) => {
      if (typeof key === 'string' && key.startsWith(LICENSE_STORAGE_PREFIX) && typeof snapshot[key] === 'string') {
        if (localStorage.getItem(key) === null) {
          localStorage.setItem(key, snapshot[key]);
          restoredAny = true;
        }
      }
    });
    return restoredAny;
  } catch {
    return false;
  }
}

function readCachedLicenseMeta() {
  let cachedLicense = null;
  let offlineToken = null;
  try {
    const rawLic = localStorage.getItem(LICENSE_STORAGE_PREFIX + 'license');
    if (rawLic) cachedLicense = JSON.parse(rawLic);
  } catch {}
  try {
    const rawTok = localStorage.getItem(LICENSE_STORAGE_PREFIX + 'offline_token');
    if (rawTok) offlineToken = JSON.parse(rawTok);
  } catch {}
  return { cachedLicense, offlineToken };
}

function maskLicenseKey(key) {
  const clean = String(key || '').trim();
  if (!clean) return '—';
  if (clean.length <= 8) return clean.slice(0, 2) + '••••';
  return clean.slice(0, 4) + ' •••• •••• ' + clean.slice(-4);
}

function formatLicenseDate(isoOrUnix) {
  if (!isoOrUnix) return '—';
  try {
    const date = typeof isoOrUnix === 'number'
      ? new Date(isoOrUnix < 1e12 ? isoOrUnix * 1000 : isoOrUnix)
      : new Date(isoOrUnix);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit'
    });
  } catch {
    return '—';
  }
}

function getLicenseSdkClass() {
  const ns = (typeof window !== 'undefined' && window.LicenseSeat) ? window.LicenseSeat : null;
  if (!ns) return null;
  return ns.LicenseSeatSDK || ns.default || null;
}

function getRawLicenseStatus() {
  if (!licenseSdk) {
    return { status: 'inactive', message: 'Licensing module unavailable' };
  }
  try {
    return licenseSdk.getStatus() || { status: 'inactive' };
  } catch {
    return { status: 'inactive' };
  }
}

function getEffectiveLicenseStatus() {
  const statusObj = getRawLicenseStatus();
  if (statusObj.status === 'pending' && licenseStartupOfflineValid && !licenseStartupSettled) {
    const { cachedLicense } = readCachedLicenseMeta();
    return {
      status: 'offline-valid',
      license: cachedLicense ? cachedLicense.license_key : statusObj.license,
      device: cachedLicense ? cachedLicense.device_id : statusObj.device,
      activated_at: cachedLicense ? cachedLicense.activated_at : undefined,
      last_validated: cachedLicense ? cachedLicense.last_validated : undefined,
      message: 'Verified offline'
    };
  }
  return statusObj;
}

function isMemoryTabLicensed() {
  const st = getEffectiveLicenseStatus().status;
  return st === 'active' || st === 'offline-valid';
}

function isActiveGuestSessionStep() {
  if (typeof isAdminOpen !== 'undefined' && isAdminOpen) return false;
  if (typeof currentStep === 'string' && ACTIVE_SESSION_STEPS.has(currentStep)) return true;
  const printModal = document.getElementById('print-progress-modal');
  if (printModal && printModal.classList.contains('active')) return true;
  return false;
}

function isSetupWizardCurrentlyOpen() {
  const wiz = document.getElementById('setup-wizard');
  return Boolean(wiz && wiz.classList.contains('active'));
}

function isAdminLoginCurrentlyOpen() {
  const login = document.getElementById('admin-login');
  return Boolean(login && login.classList.contains('active'));
}

function formatLicenseError(err, fallbackMsg) {
  if (!err) return fallbackMsg || 'License verification failed.';
  const code = err.code || (err.data && err.data.error && err.data.error.code) || '';
  const msg = (err.data && err.data.error && err.data.error.message) || err.message || '';
  if (code === 'seat_limit_exceeded' || code === 'max_seats_reached' || code === 'activation_limit_exceeded' || err.status === 409) {
    return 'This license is already activated on another device (1 seat limit). Deactivate the previous device first.';
  }
  if (code === 'license_not_found' || code === 'not_found') {
    return 'License key not found for product "memorytab". Check the key and try again.';
  }
  if (code === 'license_revoked' || code === 'revoked') {
    return 'This license key has been revoked.';
  }
  if (code === 'license_expired' || code === 'expired') {
    return 'This license key or offline token has expired. Connect to the internet to revalidate.';
  }
  if (code === 'clock_tamper') {
    return 'Device clock appears to have moved backwards. Verify device Date & Time and connect to the internet.';
  }
  if (code === 'offline_expired' || code === 'grace_period_expired') {
    return 'The 30-day offline grace window has ended. Connect to the internet to revalidate this seat.';
  }
  if (code === 'not_yet_valid') {
    return 'Offline token is not yet valid. Check device Date & Time settings.';
  }
  if (code === 'signature_invalid' || code === 'token_mismatch') {
    return 'Cached offline token failed cryptographic verification. Connect to the internet to resync.';
  }
  if (code === 'device_mismatch' || code === 'product_mismatch' || code === 'license_mismatch') {
    return 'Cached offline token does not match this device or product. Reactivate online.';
  }
  if (code === 'untrusted_public_key' || code === 'no_signing_key' || /signingPublicKeys|trusted signing key/i.test(msg)) {
    return 'Offline signing public key is not pinned in this app build. Connect to the internet or configure signingPublicKeys.';
  }
  if (code === 'offline_disabled') {
    return 'Offline validation is disabled by local policy.';
  }
  if (err.status === 0 || err.status === 408 || /network|fetch|timeout|offline/i.test(msg)) {
    return 'Cannot reach LicenseSeat servers. Check your internet connection and try again.';
  }
  return msg || fallbackMsg || 'License request failed.';
}

async function initMemoryTabLicense() {
  if (licenseInitPromise) return licenseInitPromise;

  licenseInitPromise = (async () => {
    licenseDeviceInfo = await resolvePersistentLicenseDevice();
    await rehydrateLicenseSnapshotFromKeychain();

    const SDKClass = getLicenseSdkClass();
    if (!SDKClass) {
      licenseLastErrorMessage = 'LicenseSeat SDK bundle failed to load.';
      syncLicenseGateUI();
      renderLicenseAdminCard();
      return getEffectiveLicenseStatus();
    }

    const settings = getEffectiveLicenseSettings();
    const sdkOptions = {
      productSlug: settings.productSlug,
      apiKey: isPlaceholderLicenseApiKey(settings.apiKey) ? undefined : settings.apiKey,
      autoInitialize: false,
      offlineFallbackEnabled: true,
      maxOfflineDays: settings.maxOfflineDays,
      autoValidateInterval: settings.autoValidateInterval,
      heartbeatInterval: settings.heartbeatInterval,
      offlineLicenseRefreshInterval: settings.offlineLicenseRefreshInterval,
      requestTimeoutMs: settings.requestTimeoutMs,
      maxRetries: settings.maxRetries,
      retryDelay: settings.retryDelay,
      telemetryEnabled: true,
      signingPublicKeys: Object.assign({}, settings.signingPublicKeys),
      storagePrefix: LICENSE_STORAGE_PREFIX
    };
    if (licenseDeviceInfo.appVersion) {
      const cleanVer = sanitizeLicenseOptionString(licenseDeviceInfo.appVersion, 255);
      if (cleanVer) sdkOptions.appVersion = cleanVer;
    }
    if (licenseDeviceInfo.appBuild) {
      const cleanBuild = sanitizeLicenseOptionString(licenseDeviceInfo.appBuild, 255);
      if (cleanBuild) sdkOptions.appBuild = cleanBuild;
    }
    if (settings.apiBaseUrl) sdkOptions.apiBaseUrl = settings.apiBaseUrl;
    if (settings.allowInsecureHttp) sdkOptions.allowInsecureHttp = true;
    if (settings.debug) sdkOptions.debug = true;

    licenseSdk = new SDKClass(sdkOptions);

    const markSettledAndSync = () => {
      licenseStartupSettled = true;
      syncLicenseGateUI();
      renderLicenseAdminCard();
    };

    licenseSdk.on('activation:success', () => {
      licenseLastErrorMessage = '';
      licenseDeactivateConfirmPending = false;
      void persistLicenseSnapshotToKeychain();
      markSettledAndSync();
    });

    licenseSdk.on('offlineToken:ready', () => {
      void persistLicenseSnapshotToKeychain();
      renderLicenseAdminCard();
    });

    licenseSdk.on('validation:success', () => {
      licenseLastErrorMessage = '';
      void persistLicenseSnapshotToKeychain();
      markSettledAndSync();
    });

    licenseSdk.on('validation:offline-success', () => {
      licenseLastErrorMessage = '';
      licenseStartupOfflineValid = true;
      void persistLicenseSnapshotToKeychain();
      markSettledAndSync();
    });

    licenseSdk.on('validation:failed', (res) => {
      licenseStartupOfflineValid = false;
      licenseLastErrorMessage = formatLicenseError(res, 'License validation failed.');
      markSettledAndSync();
    });

    licenseSdk.on('validation:offline-failed', (res) => {
      licenseStartupOfflineValid = false;
      licenseLastErrorMessage = formatLicenseError(res, 'Offline license check failed.');
      markSettledAndSync();
    });

    licenseSdk.on('validation:auth-failed', (info) => {
      licenseStartupOfflineValid = false;
      licenseLastErrorMessage = formatLicenseError(info && info.error, 'License API authentication failed.');
      markSettledAndSync();
    });

    licenseSdk.on('license:revoked', () => {
      licenseStartupOfflineValid = false;
      clearLocalLicenseStorage();
      void clearKeychainLicenseSnapshot();
      markSettledAndSync();
    });

    licenseSdk.on('deactivation:success', () => {
      licenseStartupOfflineValid = false;
      licenseDeactivateConfirmPending = false;
      licenseLastErrorMessage = '';
      clearLocalLicenseStorage();
      void clearKeychainLicenseSnapshot();
      markSettledAndSync();
    });

    const { cachedLicense, offlineToken } = readCachedLicenseMeta();
    const isOfflineAtBoot = (typeof navigator !== 'undefined' && navigator.onLine === false);

    // Wait cleanly for initial background settlement (with fast offline bypass if offline token verifies).
    const settlePromise = new Promise((resolve) => {
      if (!cachedLicense) { resolve(); return; }
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      const unsubs = [
        licenseSdk.on('validation:success', finish),
        licenseSdk.on('validation:offline-success', finish),
        licenseSdk.on('validation:failed', finish),
        licenseSdk.on('validation:offline-failed', finish),
        licenseSdk.on('validation:auth-failed', finish)
      ];
      setTimeout(() => {
        unsubs.forEach((fn) => { try { fn(); } catch {} });
        finish();
      }, isOfflineAtBoot ? 350 : 2200);
    });

    licenseSdk.initialize();

    if (cachedLicense && offlineToken) {
      try {
        const offlineResult = await licenseSdk.verifyCachedOffline();
        if (offlineResult && offlineResult.valid) {
          licenseStartupOfflineValid = true;
          licenseLastErrorMessage = '';
        } else if (offlineResult && !offlineResult.valid) {
          licenseStartupOfflineValid = false;
          licenseLastErrorMessage = formatLicenseError(offlineResult, '');
        }
      } catch {}
    }

    await settlePromise;

    if (!isMemoryTabLicensed() && cachedLicense && isOfflineAtBoot) {
      try {
        const retryOffline = await licenseSdk.verifyCachedOffline();
        if (retryOffline && retryOffline.valid) {
          licenseStartupOfflineValid = true;
        }
      } catch {}
    }

    syncLicenseGateUI();
    renderLicenseAdminCard();
    return getEffectiveLicenseStatus();
  })();

  return licenseInitPromise;
}

async function activateMemoryTabLicense(rawKey, source) {
  await initMemoryTabLicense();
  const key = String(rawKey || '').trim();
  const settings = getEffectiveLicenseSettings();
  const setErr = (msg) => {
    licenseLastErrorMessage = msg;
    setLicenseActionFeedback(msg, true, source);
  };

  if (!key) {
    setErr('Enter your MemoryTab license key to activate this device.');
    return false;
  }
  if (!licenseSdk) {
    setErr('LicenseSeat SDK is not loaded. Refresh the app and try again.');
    return false;
  }
  if (isPlaceholderLicenseApiKey(settings.apiKey)) {
    setErr('LicenseSeat Publishable API Key is not configured yet. Insert your pk_live_... key and signingPublicKeys in www/js/license.js.');
    return false;
  }
  if (licenseBusyAction) return false;

  licenseBusyAction = 'activate';
  setLicenseBusyUI(true, source, 'Activating seat…');
  setLicenseActionFeedback('', false, source);

  try {
    const dev = licenseDeviceInfo || await resolvePersistentLicenseDevice();
    const activationOptions = buildLicenseActivationOptions(dev);
    const result = await licenseSdk.activate(key, activationOptions);
    if (!result || !result.license_key) {
      throw new Error('Activation did not return a confirmed seat.');
    }
    if (licenseSdk.syncingOfflineAssets) {
      await new Promise((resolve) => {
        let timer = null;
        const unsub = licenseSdk.on('offlineToken:ready', () => {
          clearTimeout(timer);
          unsub();
          resolve();
        });
        timer = setTimeout(() => {
          unsub();
          resolve();
        }, 1500);
      });
    } else {
      try { await licenseSdk.syncOfflineAssets(); } catch {}
    }
    await persistLicenseSnapshotToKeychain();
    licenseStartupSettled = true;
    licenseLastErrorMessage = '';
    setLicenseActionFeedback('License activated and device seat bound.', false, source);
    syncLicenseGateUI();
    renderLicenseAdminCard();
    if (typeof showToast === 'function') showToast('MemoryTab license activated.');
    return true;
  } catch (err) {
    const friendly = formatLicenseError(err, 'Could not activate license.');
    setErr(friendly);
    syncLicenseGateUI();
    renderLicenseAdminCard();
    return false;
  } finally {
    licenseBusyAction = '';
    setLicenseBusyUI(false, source);
  }
}

async function validateMemoryTabLicenseNow() {
  await initMemoryTabLicense();
  if (!licenseSdk) return false;
  const settings = getEffectiveLicenseSettings();
  const { cachedLicense } = readCachedLicenseMeta();
  const statusObj = getEffectiveLicenseStatus();
  const licenseKey = (cachedLicense && cachedLicense.license_key) || statusObj.license;
  if (!licenseKey) {
    setLicenseActionFeedback('No active license key on this device.', true, 'admin');
    return false;
  }
  if (licenseBusyAction) return false;

  licenseBusyAction = 'validate';
  setLicenseBusyUI(true, 'admin', 'Validating…');
  setLicenseActionFeedback('', false, 'admin');

  try {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (isOffline || isPlaceholderLicenseApiKey(settings.apiKey)) {
      const offlineRes = await licenseSdk.verifyCachedOffline();
      if (offlineRes && offlineRes.valid) {
        licenseStartupOfflineValid = true;
        licenseLastErrorMessage = '';
        setLicenseActionFeedback('Offline signed token verified successfully.', false, 'admin');
      } else {
        licenseStartupOfflineValid = false;
        setLicenseActionFeedback(formatLicenseError(offlineRes, 'Offline token verification failed.'), true, 'admin');
      }
      renderLicenseAdminCard();
      return Boolean(offlineRes && offlineRes.valid);
    }

    const dev = licenseDeviceInfo || await resolvePersistentLicenseDevice();
    const cleanDeviceId = sanitizeLicenseOptionString(dev && dev.deviceId, 255);
    const validationOptions = cleanDeviceId ? { deviceId: cleanDeviceId } : {};
    const res = await licenseSdk.validateLicense(licenseKey, validationOptions);
    if (res && res.valid) {
      try { await licenseSdk.syncOfflineAssets(); } catch {}
      await persistLicenseSnapshotToKeychain();
      licenseLastErrorMessage = '';
      setLicenseActionFeedback(
        res.offline ? 'Verified via cached offline token (network unreachable).' : 'Online license check passed and offline token refreshed.',
        false,
        'admin'
      );
      if (typeof showToast === 'function') showToast('License verified.');
    } else {
      setLicenseActionFeedback(formatLicenseError(res, 'License is no longer valid.'), true, 'admin');
    }
    syncLicenseGateUI();
    renderLicenseAdminCard();
    return Boolean(res && res.valid);
  } catch (err) {
    const friendly = formatLicenseError(err, 'License check failed.');
    setLicenseActionFeedback(friendly, true, 'admin');
    syncLicenseGateUI();
    renderLicenseAdminCard();
    return false;
  } finally {
    licenseBusyAction = '';
    setLicenseBusyUI(false, 'admin');
  }
}

async function refreshMemoryTabOfflineTokenNow() {
  await initMemoryTabLicense();
  if (!licenseSdk) return false;
  const settings = getEffectiveLicenseSettings();
  if (isPlaceholderLicenseApiKey(settings.apiKey)) {
    setLicenseActionFeedback('Configure your Publishable API Key first to sync an offline token.', true, 'admin');
    return false;
  }
  if (licenseBusyAction) return false;

  licenseBusyAction = 'sync';
  setLicenseBusyUI(true, 'admin', 'Syncing offline token…');
  try {
    await licenseSdk.syncOfflineAssets();
    await persistLicenseSnapshotToKeychain();
    const { offlineToken } = readCachedLicenseMeta();
    if (offlineToken && offlineToken.token) {
      setLicenseActionFeedback('Offline signed token synced (valid until ' + formatLicenseDate(offlineToken.token.exp) + ').', false, 'admin');
      if (typeof showToast === 'function') showToast('Offline token updated.');
      renderLicenseAdminCard();
      return true;
    }
    setLicenseActionFeedback('Could not retrieve offline token yet. Verify license status.', true, 'admin');
    return false;
  } catch (err) {
    setLicenseActionFeedback(formatLicenseError(err, 'Offline token sync failed.'), true, 'admin');
    return false;
  } finally {
    licenseBusyAction = '';
    setLicenseBusyUI(false, 'admin');
  }
}

function requestDeactivateMemoryTabLicense() {
  if (licenseBusyAction) return;
  licenseDeactivateConfirmPending = true;
  renderLicenseAdminCard();
}

function cancelDeactivateMemoryTabLicense() {
  licenseDeactivateConfirmPending = false;
  renderLicenseAdminCard();
}

async function confirmDeactivateMemoryTabLicense() {
  await initMemoryTabLicense();
  if (!licenseSdk || licenseBusyAction) return false;
  const settings = getEffectiveLicenseSettings();
  if (isPlaceholderLicenseApiKey(settings.apiKey)) {
    setLicenseActionFeedback('Publishable API Key is not configured; cannot deactivate seat remotely.', true, 'admin');
    return false;
  }

  licenseBusyAction = 'deactivate';
  setLicenseBusyUI(true, 'admin', 'Deactivating…');
  setLicenseActionFeedback('', false, 'admin');

  try {
    await licenseSdk.deactivate();
    licenseStartupOfflineValid = false;
    licenseDeactivateConfirmPending = false;
    licenseLastErrorMessage = '';
    clearLocalLicenseStorage();
    await clearKeychainLicenseSnapshot();
    setLicenseActionFeedback('Seat deactivated on this device. License is free to activate elsewhere.', false, 'admin');
    syncLicenseGateUI();
    renderLicenseAdminCard();
    if (typeof showToast === 'function') showToast('Device seat deactivated.');
    return true;
  } catch (err) {
    licenseDeactivateConfirmPending = false;
    setLicenseActionFeedback(formatLicenseError(err, 'Could not deactivate this seat. Check internet connection.'), true, 'admin');
    renderLicenseAdminCard();
    return false;
  } finally {
    licenseBusyAction = '';
    setLicenseBusyUI(false, 'admin');
  }
}

function setLicenseActionFeedback(message, isError, source) {
  const targets = [];
  if (!source || source === 'gate') {
    const gateErr = document.getElementById('license-gate-error');
    if (gateErr) targets.push(gateErr);
  }
  if (!source || source === 'admin') {
    const adminMsg = document.getElementById('license-admin-feedback');
    if (adminMsg) targets.push(adminMsg);
  }
  targets.forEach((el) => {
    el.textContent = message || '';
    el.classList.toggle('is-error', Boolean(isError && message));
    el.classList.toggle('is-ok', Boolean(!isError && message));
  });
}

function setLicenseBusyUI(busy, source, labelText) {
  if (!source || source === 'gate') {
    const btn = document.getElementById('license-gate-activate-btn');
    const input = document.getElementById('license-gate-key-input');
    if (btn) {
      btn.disabled = busy;
      btn.textContent = busy ? (labelText || 'Activating…') : 'Activate License';
    }
    if (input) input.disabled = busy;
  }
  if (!source || source === 'admin') {
    const wrap = document.getElementById('license-admin-card');
    if (wrap) {
      wrap.querySelectorAll('button, input').forEach((node) => {
        if (node.id === 'license-copy-device-btn') return;
        node.disabled = busy;
      });
    }
  }
}

function shouldShowLicenseGateModal() {
  if (isMemoryTabLicensed()) return false;
  if (typeof isAdminOpen !== 'undefined' && isAdminOpen) return false;
  if (isSetupWizardCurrentlyOpen()) return false;
  if (isAdminLoginCurrentlyOpen()) return false;
  if (isActiveGuestSessionStep()) return false;
  return true;
}

function syncLicenseGateUI() {
  const modal = document.getElementById('license-gate-modal');
  if (!modal) return;
  const shouldShow = shouldShowLicenseGateModal();
  modal.classList.toggle('active', shouldShow);
  if (document.body && document.body.classList) {
    document.body.classList.toggle('license-locked', shouldShow);
  }

  const devIdEl = document.getElementById('license-gate-device-id');
  if (devIdEl && licenseDeviceInfo) {
    devIdEl.textContent = licenseDeviceInfo.deviceId;
  }

  const settings = getEffectiveLicenseSettings();
  const cfgNote = document.getElementById('license-gate-config-note');
  if (cfgNote) {
    const needsKey = isPlaceholderLicenseApiKey(settings.apiKey);
    const needsPin = !hasPinnedSigningKeys(settings);
    if (needsKey) {
      cfgNote.hidden = false;
      cfgNote.textContent = 'Developer setup required: insert your LicenseSeat Publishable API Key (pk_...) and signingPublicKeys in www/js/license.js.';
    } else if (needsPin) {
      cfgNote.hidden = false;
      cfgNote.textContent = 'Note: signingPublicKeys are not pinned yet in www/js/license.js (required for 30-day offline restarts).';
    } else {
      cfgNote.hidden = true;
      cfgNote.textContent = '';
    }
  }

  const statusObj = getEffectiveLicenseStatus();
  const statusPill = document.getElementById('license-gate-status');
  if (statusPill) {
    const map = {
      inactive: 'Activation Required',
      pending: 'Verifying…',
      invalid: 'License Invalid',
      'offline-invalid': 'Offline Window Expired'
    };
    statusPill.textContent = map[statusObj.status] || 'Activation Required';
  }

  const errEl = document.getElementById('license-gate-error');
  if (errEl && !errEl.textContent && licenseLastErrorMessage) {
    errEl.textContent = licenseLastErrorMessage;
    errEl.classList.add('is-error');
  }
}

function renderLicenseAdminCard() {
  const card = document.getElementById('license-admin-card');
  if (!card) return;

  const settings = getEffectiveLicenseSettings();
  const statusObj = getEffectiveLicenseStatus();
  const licensed = isMemoryTabLicensed();
  const { cachedLicense, offlineToken } = readCachedLicenseMeta();
  const activeKey = statusObj.license || (cachedLicense && cachedLicense.license_key) || '';
  const deviceId = (licenseDeviceInfo && licenseDeviceInfo.deviceId) || statusObj.device || '—';
  const deviceLabel = (licenseDeviceInfo && licenseDeviceInfo.deviceName) || 'MemoryTab Booth';

  const badge = document.getElementById('license-admin-badge');
  if (badge) {
    badge.className = 'license-status-badge';
    if (statusObj.status === 'active') {
      badge.textContent = 'Active (Online)';
      badge.classList.add('is-active');
    } else if (statusObj.status === 'offline-valid') {
      badge.textContent = 'Active (Offline)';
      badge.classList.add('is-offline');
    } else if (statusObj.status === 'pending') {
      badge.textContent = 'Verifying…';
      badge.classList.add('is-pending');
    } else if (statusObj.status === 'offline-invalid' || statusObj.status === 'invalid') {
      badge.textContent = statusObj.status === 'offline-invalid' ? 'Offline Expired' : 'Invalid / Revoked';
      badge.classList.add('is-invalid');
    } else {
      badge.textContent = 'Not Activated';
      badge.classList.add('is-inactive');
    }
  }

  const keyEl = document.getElementById('license-admin-key-display');
  if (keyEl) keyEl.textContent = activeKey ? maskLicenseKey(activeKey) : 'None';

  const devEl = document.getElementById('license-admin-device-id');
  if (devEl) devEl.textContent = deviceId;

  const devNameEl = document.getElementById('license-admin-device-name');
  if (devNameEl) devNameEl.textContent = deviceLabel;

  const valEl = document.getElementById('license-admin-last-validated');
  if (valEl) valEl.textContent = formatLicenseDate(statusObj.last_validated || (cachedLicense && cachedLicense.last_validated));

  const offEl = document.getElementById('license-admin-offline-expiry');
  if (offEl) {
    if (offlineToken && offlineToken.token && offlineToken.token.exp) {
      const tokenExp = Number(offlineToken.token.exp);
      const tokenIat = Number(offlineToken.token.iat);
      const graceCap = Number.isFinite(tokenIat) && settings.maxOfflineDays > 0
        ? tokenIat + settings.maxOfflineDays * 86400
        : tokenExp;
      const effectiveExp = Math.min(tokenExp, graceCap);
      offEl.textContent = 'Valid until ' + formatLicenseDate(effectiveExp);
    } else if (licensed) {
      offEl.textContent = 'Pending sync';
    } else {
      offEl.textContent = '30-day policy (inactive)';
    }
  }

  const warnBox = document.getElementById('license-admin-config-warning');
  if (warnBox) {
    const missingKey = isPlaceholderLicenseApiKey(settings.apiKey);
    const missingPin = !hasPinnedSigningKeys(settings);
    if (missingKey || missingPin) {
      warnBox.hidden = false;
      warnBox.textContent = missingKey
        ? 'Placeholder credentials active: add your Publishable API Key (pk_live_...) and pinned signingPublicKeys in www/js/license.js.'
        : 'Offline signingPublicKeys not pinned yet in www/js/license.js. Online validation works, but cold offline restarts require pinned public keys.';
    } else {
      warnBox.hidden = true;
      warnBox.textContent = '';
    }
  }

  const inactivePanel = document.getElementById('license-admin-activate-panel');
  const activePanel = document.getElementById('license-admin-active-panel');
  const confirmPanel = document.getElementById('license-admin-deactivate-confirm');
  if (inactivePanel) inactivePanel.hidden = licensed;
  if (activePanel) activePanel.hidden = !licensed;
  if (confirmPanel) confirmPanel.hidden = !(licensed && licenseDeactivateConfirmPending);
}

function submitGateLicenseActivation() {
  const input = document.getElementById('license-gate-key-input');
  return activateMemoryTabLicense(input ? input.value : '', 'gate');
}

function submitAdminLicenseActivation() {
  const input = document.getElementById('license-admin-key-input');
  return activateMemoryTabLicense(input ? input.value : '', 'admin');
}

function copyLicenseDeviceId() {
  const devId = (licenseDeviceInfo && licenseDeviceInfo.deviceId) || '';
  if (!devId) return;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(devId).then(() => {
      if (typeof showToast === 'function') showToast('Device ID copied.');
    }).catch(() => {});
  } else {
    if (typeof showToast === 'function') showToast('Device ID: ' + devId);
  }
}

function openSetupWizardFromLicenseGate() {
  const modal = document.getElementById('license-gate-modal');
  if (modal) modal.classList.remove('active');
  if (document.body && document.body.classList) {
    document.body.classList.remove('license-locked');
  }
  if (typeof openSetupWizard === 'function') {
    openSetupWizard(typeof config !== 'undefined' ? config.setupComplete !== true : true);
  }
}

function openAdminFromLicenseGate() {
  pendingAdminLicenseTab = true;
  if (typeof toggleAdminPanel === 'function') {
    toggleAdminPanel();
  }
}

function consumePendingAdminLicenseTab() {
  const flag = pendingAdminLicenseTab;
  pendingAdminLicenseTab = false;
  return flag;
}

function enforceLicenseBeforeSession() {
  if (isMemoryTabLicensed()) return true;
  syncLicenseGateUI();
  if (typeof showToast === 'function') {
    showToast('Activate a MemoryTab license before starting a booth session.');
  }
  return false;
}
