/* =========================================================
   MEMORYTAB EXTERNAL CAMERA PHOTOBOOTH MODE
   Modular camera source & protocol compatibility layer.

   Transport & Architecture:
   - Canon CCAPI HTTP/HTTPS calls are routed through the native bridge
     (window.booth.ccapiRequest -> URLSession on iOS / HttpURLConnection on
     Android). There are NO direct browser fetch() calls to Canon cameras,
     avoiding WKWebView CORS blocks and Android WebView Mixed Content blocks.
   - Full-resolution DSLR JPEGs transfer via temporary files served from the
     same local origin (/__extcam_tmp/<token>) instead of inline Base64 IPC,
     keeping original JPEG quality/resolution intact without OOM or bridge stalls.
   - Print canvases placed in capturedPhotos are capped at PRINT_CANVAS_MAX_EDGE
     (2600 px long edge) to prevent OOM crashes on 4 GB tablets.
   - Camera session generation tokens & serialized live-view start/stop prevent
     async connect, capture, preview, and teardown races.
   - DSLR mode does not currently support webcam-based animated GIF motion
     capture (captureMotionFrames skips when no live MediaStream is active).

   Strictly isolated from 4R printing, Vozy G80 BLE receipt printing,
   QR delivery, photo vault, guestbook, payments, and LicenseSeat licensing.
   ========================================================= */

(function () {
  'use strict';

  const CAMERA_SOURCES = {
    BUILTIN: 'builtin',
    DSLR: 'dslr_mirrorless',
    UVC_WEBCAM: 'uvc_webcam',
    HDMI_CAPTURE: 'hdmi_capture'
  };

  // 2600 px long edge gives full 300 DPI for 4R (1200x1800) with generous crop
  // headroom while keeping uncompressed canvas memory ~15-20 MB instead of 96-180 MB.
  const PRINT_CANVAS_MAX_EDGE = 2600;
  const CCAPI_POLL_DELAY_MS = 260;

  // Vendor/protocol compatibility matrix (honest capability flags — no universal claims).
  const DSLR_ADAPTER_REGISTRY = {
    canon_ccapi: {
      id: 'canon_ccapi',
      brand: 'Canon',
      label: 'Canon EOS (CCAPI Wi-Fi / Direct)',
      protocol: 'ccapi_http',
      supportsRemoteShutter: true,
      supportsOriginalTransfer: true,
      supportsLiveView: true,
      supportsMotionClips: false,
      requiresEndpoint: true,
      implementationStatus: 'implemented',
      notes: 'Uses native HTTP proxy on iOS/Android. Requires Camera Control API (CCAPI) enabled on the Canon camera. Animated GIF motion clips are not supported in DSLR mode.'
    },
    sony_remote: {
      id: 'sony_remote',
      brand: 'Sony',
      label: 'Sony Alpha (Camera Remote SDK / PTP-IP)',
      protocol: 'sony_sdk',
      supportsRemoteShutter: false,
      supportsOriginalTransfer: false,
      supportsLiveView: false,
      supportsMotionClips: false,
      requiresEndpoint: true,
      implementationStatus: 'adapter_required',
      notes: 'Adapter slot ready. Requires Sony Camera Remote SDK native plugin (proprietary download).'
    },
    nikon_ptp: {
      id: 'nikon_ptp',
      brand: 'Nikon',
      label: 'Nikon Z / DSLR (MTP/PTP SDK)',
      protocol: 'nikon_sdk',
      supportsRemoteShutter: false,
      supportsOriginalTransfer: false,
      supportsLiveView: false,
      supportsMotionClips: false,
      requiresEndpoint: true,
      implementationStatus: 'adapter_required',
      notes: 'Adapter slot ready. Requires Nikon MAID/PTP native SDK integration.'
    },
    ptp_usb: {
      id: 'ptp_usb',
      brand: 'Generic PTP',
      label: 'USB PTP Camera (Detection Only)',
      protocol: 'ptp_usb',
      supportsRemoteShutter: false,
      supportsOriginalTransfer: false,
      supportsLiveView: false,
      supportsMotionClips: false,
      requiresEndpoint: false,
      implementationStatus: 'detection_only',
      notes: 'Detects USB Still-Image (PTP Class 6) cameras on Android. Original-image shutter transfer requires a manufacturer SDK or Canon CCAPI.'
    }
  };

  let sessionGeneration = 0;
  let liveViewDesired = false;
  let liveViewDesiredEpoch = 0;
  let liveViewOpPromise = Promise.resolve();
  const activeFileTokens = new Set();

  const state = {
    sessionGeneration: 0,
    detected: { nativeExternal: [], usbVideo: [], usbPtp: [], webDevices: [] },
    connected: false,
    activeCamera: null,
    activeProtocol: '',
    lastResolution: '',
    lastOriginalResolution: '',
    lastCaptureMeta: null,
    lastOriginalPhoto: null, // Lightweight metadata only (never retains multi-MB dataUrl)
    statusMessage: 'Using built-in camera.',
    ccapiBaseUrl: '',
    ccapiVersion: 'ver100',
    dslrLiveViewTimer: null,
    dslrLiveViewRunning: false,
    dslrLiveViewPaused: false,
    dslrLiveViewInFlight: false,
    dslrLiveViewActivated: false,
    dslrLiveViewCanvasId: '',
    activeStream: null
  };

  const customAdapters = {};

  function beginNewCameraSession() {
    sessionGeneration += 1;
    state.sessionGeneration = sessionGeneration;
    return sessionGeneration;
  }

  function isSessionCurrent(gen) {
    return gen === sessionGeneration;
  }

  function releaseExternalFile(token) {
    if (!token) return;
    activeFileTokens.delete(token);
    if (token.startsWith('sim-file-') && window.MemoryTabCcapiSimulator && typeof window.MemoryTabCcapiSimulator.releaseSimFile === 'function') {
      try { window.MemoryTabCcapiSimulator.releaseSimFile(token); } catch {}
      return;
    }
    if (window.booth && typeof window.booth.releaseExternalCameraFile === 'function') {
      try {
        Promise.resolve(window.booth.releaseExternalCameraFile(token)).catch(() => {});
      } catch {}
    }
  }

  function releaseAllExternalFiles() {
    const tokens = Array.from(activeFileTokens);
    activeFileTokens.clear();
    tokens.forEach((tok) => {
      if (tok.startsWith('sim-file-') && window.MemoryTabCcapiSimulator && typeof window.MemoryTabCcapiSimulator.releaseSimFile === 'function') {
        try { window.MemoryTabCcapiSimulator.releaseSimFile(tok); } catch {}
        return;
      }
      if (window.booth && typeof window.booth.releaseExternalCameraFile === 'function') {
        try {
          Promise.resolve(window.booth.releaseExternalCameraFile(tok)).catch(() => {});
        } catch {}
      }
    });
  }

  function cancelNativeCcapi(scope) {
    if (window.booth && typeof window.booth.cancelCcapiRequests === 'function') {
      try {
        Promise.resolve(window.booth.cancelCcapiRequests(scope || 'all')).catch(() => {});
      } catch {}
    }
  }

  function clearRetainedPhotoReferences() {
    releaseAllExternalFiles();
    state.lastOriginalPhoto = null;
    state.lastOriginalResolution = '';
    state.lastCaptureMeta = null;
  }

  function getPlatform() {
    const info = (typeof window !== 'undefined' && window.boothNativeInfo) || {};
    if (info.platform === 'android') return 'android';
    if (info.isNative) return 'ios';
    return 'web';
  }

  function hasNativeExternalCameraBridge() {
    return !!(window.booth && typeof window.booth.detectExternalCameras === 'function');
  }

  function hasNativeCcapiProxy() {
    return !!(window.booth && typeof window.booth.ccapiRequest === 'function');
  }

  function getConfigObj() {
    return (typeof config !== 'undefined' && config && typeof config === 'object') ? config : {};
  }

  function getCameraSource() {
    const src = getConfigObj().cameraSource;
    if (src === CAMERA_SOURCES.DSLR || src === CAMERA_SOURCES.UVC_WEBCAM || src === CAMERA_SOURCES.HDMI_CAPTURE) {
      return src;
    }
    return CAMERA_SOURCES.BUILTIN;
  }

  function getPreferredCameraId() {
    return String(getConfigObj().externalCameraId || '');
  }

  function getPreferredCameraName() {
    return String(getConfigObj().externalCameraName || '');
  }

  function getDslrAdapterId() {
    const id = String(getConfigObj().dslrAdapter || 'canon_ccapi');
    return (DSLR_ADAPTER_REGISTRY[id] || customAdapters[id]) ? id : 'canon_ccapi';
  }

  function isCcapiSimulatorEnabled() {
    const cfg = getConfigObj();
    if (cfg.ccapiSimulatorEnabled !== true) return false;
    if (!window.MemoryTabCcapiSimulator) return false;
    if (getDslrAdapterId() !== 'canon_ccapi') return false;
    const src = getCameraSource();
    return src === CAMERA_SOURCES.DSLR || (src === CAMERA_SOURCES.HDMI_CAPTURE && Boolean(cfg.hdmiPairDslrShutter));
  }

  function getCcapiBaseUrl() {
    if (isCcapiSimulatorEnabled()) {
      return window.MemoryTabCcapiSimulator.SIM_BASE_URL;
    }
    const raw = String(getConfigObj().dslrEndpointUrl || '').trim();
    if (!raw) return '';
    return raw.replace(/\/+$/, '');
  }

  function shouldMirrorCurrentSource() {
    const src = getCameraSource();
    if (src === CAMERA_SOURCES.BUILTIN) {
      return getConfigObj().cameraFacing !== 'environment';
    }
    return Boolean(getConfigObj().externalCameraMirror);
  }

  function isExternalSourceActive() {
    return getCameraSource() !== CAMERA_SOURCES.BUILTIN;
  }

  function registerAdapter(id, adapter) {
    if (!id || !adapter || typeof adapter !== 'object') return;
    customAdapters[id] = adapter;
  }

  function ccapiPath(baseUrl, subPath) {
    const clean = subPath.startsWith('/') ? subPath : `/${subPath}`;
    return `${baseUrl}/ccapi/${state.ccapiVersion}${clean}`;
  }

  function resolveAbsoluteCcapiUrl(baseUrl, raw) {
    const s = String(raw || '');
    if (/^https?:\/\//i.test(s)) return s;
    return `${baseUrl}${s.startsWith('/') ? '' : '/'}${s}`;
  }

  function appendQueryParam(url, queryPart) {
    const sep = String(url).includes('?') ? '&' : '?';
    return `${url}${sep}${queryPart}`;
  }

  function isJpegUrl(u) {
    return /\.jpe?g(\?.*)?$/i.test(String(u || ''));
  }

  function isRawUrl(u) {
    return /\.(cr2|cr3|crw|raw|dng)(\?.*)?$/i.test(String(u || ''));
  }

  function normalizeLabel(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function isNativeOnlyCameraId(id) {
    if (!id) return false;
    if (id.startsWith('usb-cam:')) return true;
    if (state.detected.nativeExternal.some((d) => d.id === id)) return true;
    if (state.detected.usbVideo.some((d) => d.id === id)) return true;
    if (state.detected.usbPtp.some((d) => d.id === id)) return true;
    return false;
  }

  // ---------- Canon CCAPI Native Proxy Transport ----------
  // All Canon CCAPI network calls go through window.booth.ccapiRequest (URLSession / HttpURLConnection).
  // No direct browser fetch() is ever issued to the camera IP.

  async function ccapiRequest(url, opts) {
    const o = opts || {};
    const method = (o.method || 'GET').toUpperCase();
    const responseType = o.responseType || 'json';
    const headers = Object.assign({}, o.headers || {});
    let body = '';
    if (o.body !== undefined && o.body !== null && method !== 'GET') {
      body = typeof o.body === 'string' ? o.body : JSON.stringify(o.body);
      if (!headers['Content-Type'] && !headers['content-type']) {
        headers['Content-Type'] = 'application/json';
      }
    }

    let res;
    if (isCcapiSimulatorEnabled() && window.MemoryTabCcapiSimulator.isSimulatorUrl(url)) {
      window.MemoryTabCcapiSimulator.setFailureMode(getConfigObj().ccapiSimulatorFailureMode || 'none');
      res = await window.MemoryTabCcapiSimulator.handleRequest({
        url,
        method,
        headers,
        body,
        timeoutMs: o.timeoutMs || 8000,
        responseType,
        scope: o.scope || 'control'
      });
    } else {
      if (!hasNativeCcapiProxy()) {
        throw new Error('Canon CCAPI requires the native MemoryTab iOS or Android app bridge (window.booth.ccapiRequest).');
      }
      res = await window.booth.ccapiRequest({
        url,
        method,
        headers,
        body,
        timeoutMs: o.timeoutMs || 8000,
        responseType,
        scope: o.scope || 'control'
      });
    }

    if (!res || typeof res !== 'object') {
      throw new Error('Invalid response from native camera proxy.');
    }

    let json = null;
    if (responseType === 'json') {
      try { json = res.text ? JSON.parse(res.text) : {}; } catch { json = null; }
    }

    return {
      ok: Boolean(res.ok),
      status: Number(res.status || 0),
      contentType: String(res.contentType || ''),
      byteLength: Number(res.byteLength || 0),
      text: String(res.text || ''),
      base64: String(res.base64 || ''),
      isFile: Boolean(res.isFile),
      fileToken: String(res.fileToken || ''),
      tempUrl: String(res.tempUrl || ''),
      authRequired: Boolean(res.authRequired),
      error: String(res.error || ''),
      json
    };
  }

  function formatCcapiHttpError(prefix, res) {
    if (res && res.authRequired) {
      return `${prefix}: Camera requires authentication (HTTP 401). Check CCAPI auth settings on the camera.`;
    }
    if (res && res.status === 503) {
      return `${prefix}: Camera is busy (HTTP 503). Wait a moment and try again.`;
    }
    return `${prefix} (HTTP ${res ? res.status : 'network'}).`;
  }

  async function detectCcapiVersion(baseUrl) {
    try {
      const root = await ccapiRequest(`${baseUrl}/ccapi`, { method: 'GET', timeoutMs: 5000, scope: 'control' });
      if (root.ok && root.json && typeof root.json === 'object') {
        const versions = Object.keys(root.json).filter((k) => /^ver\d+$/i.test(k)).sort();
        if (versions.length) {
          // Prefer ver100 for widest compatibility across EOS models, else first available.
          state.ccapiVersion = versions.includes('ver100') ? 'ver100' : versions[0];
          return state.ccapiVersion;
        }
      }
    } catch {}
    state.ccapiVersion = 'ver100';
    return state.ccapiVersion;
  }

  async function ccapiConnect(baseUrl, expectedGen) {
    const gen = expectedGen || beginNewCameraSession();
    if (!baseUrl) throw new Error('Enter your Canon camera CCAPI address (e.g., http://192.168.1.2:8080).');
    if (!/^https?:\/\//i.test(baseUrl)) {
      throw new Error('CCAPI URL must start with http:// or https://.');
    }
    await detectCcapiVersion(baseUrl);
    if (!isSessionCurrent(gen)) throw new Error('Camera connection was superseded.');

    const info = await ccapiRequest(ccapiPath(baseUrl, '/deviceinformation'), {
      method: 'GET',
      timeoutMs: 6000,
      scope: 'control'
    });
    if (!isSessionCurrent(gen)) throw new Error('Camera connection was superseded.');
    if (!info.ok || !info.json) {
      throw new Error(formatCcapiHttpError(`Could not reach Canon CCAPI at ${baseUrl}`, info));
    }

    const isSim = isCcapiSimulatorEnabled() && window.MemoryTabCcapiSimulator.isSimulatorUrl(baseUrl);
    state.ccapiBaseUrl = baseUrl;
    state.connected = true;
    state.activeProtocol = 'canon_ccapi';
    const name = info.json.productname || 'Canon EOS (CCAPI)';
    state.activeCamera = {
      id: `canon_ccapi:${baseUrl}`,
      name,
      source: CAMERA_SOURCES.DSLR,
      protocol: 'canon_ccapi',
      endpoint: baseUrl,
      firmware: info.json.firmwareversion || '',
      ccapiVersion: state.ccapiVersion,
      isSimulated: isSim
    };
    state.statusMessage = isSim
      ? `[DEV SIMULATOR] Connected to ${name} (CCAPI ${state.ccapiVersion}, simulated 4000×2667 JPEG; failure mode: ${getConfigObj().ccapiSimulatorFailureMode || 'none'}).`
      : `Connected to ${name} (CCAPI ${state.ccapiVersion}, original DSLR JPEG transfer ready; GIF motion clips disabled in DSLR mode).`;
    return state.activeCamera;
  }

  // ---------- Canon CCAPI Storage, Pagination & Event Discovery ----------

  async function ccapiListAllStorages(baseUrl) {
    const storages = [];
    const rootRes = await ccapiRequest(ccapiPath(baseUrl, '/contents'), {
      method: 'GET',
      timeoutMs: 5000,
      scope: 'capture'
    }).catch(() => null);
    if (rootRes && rootRes.ok && rootRes.json && Array.isArray(rootRes.json.url)) {
      for (const s of rootRes.json.url) storages.push(resolveAbsoluteCcapiUrl(baseUrl, s));
    }
    if (!storages.length) {
      storages.push(ccapiPath(baseUrl, '/contents/sd'));
    }
    return storages;
  }

  async function ccapiListFolderTailJpegs(baseUrl, folderUrl) {
    const found = [];

    // 1. Prefer Canon CCAPI kind=number metadata to jump straight to the final page(s).
    const numRes = await ccapiRequest(appendQueryParam(folderUrl, 'kind=number'), {
      method: 'GET',
      timeoutMs: 4000,
      scope: 'capture'
    }).catch(() => null);

    if (numRes && numRes.ok && numRes.json && Number.isFinite(Number(numRes.json.pagenumber))) {
      const totalPages = Math.max(1, Math.floor(Number(numRes.json.pagenumber)));
      const pagesToRead = totalPages > 1 ? [totalPages - 1, totalPages] : [1];
      for (const p of pagesToRead) {
        const pageRes = await ccapiRequest(appendQueryParam(folderUrl, `page=${p}`), {
          method: 'GET',
          timeoutMs: 5000,
          scope: 'capture'
        }).catch(() => null);
        const list = (pageRes && pageRes.ok && pageRes.json && Array.isArray(pageRes.json.url))
          ? pageRes.json.url
          : [];
        for (const item of list) {
          if (isJpegUrl(item)) found.push(resolveAbsoluteCcapiUrl(baseUrl, item));
        }
      }
      found.sort();
      return found;
    }

    // 2. Fallback: step pages sequentially if kind=number is unsupported on this firmware.
    let page = 1;
    let keepGoing = true;
    const maxPages = 50;
    while (keepGoing && page <= maxPages) {
      const pageUrl = page === 1 ? folderUrl : appendQueryParam(folderUrl, `page=${page}`);
      const pageRes = await ccapiRequest(pageUrl, {
        method: 'GET',
        timeoutMs: 5000,
        scope: 'capture'
      }).catch(() => null);
      const list = (pageRes && pageRes.ok && pageRes.json && Array.isArray(pageRes.json.url))
        ? pageRes.json.url
        : [];
      if (!list.length) break;
      for (const item of list) {
        if (isJpegUrl(item)) found.push(resolveAbsoluteCcapiUrl(baseUrl, item));
      }
      if (list.length < 100) {
        keepGoing = false;
      } else {
        page += 1;
      }
    }

    found.sort();
    return found;
  }

  async function ccapiFindLatestJpegSnapshot(baseUrl, gen) {
    const storages = await ccapiListAllStorages(baseUrl);
    if (gen && !isSessionCurrent(gen)) throw new Error('Camera session changed.');

    const allJpegs = new Set();
    const latestPerStorage = [];

    for (const storageUrl of storages) {
      if (gen && !isSessionCurrent(gen)) throw new Error('Camera session changed.');
      const fRes = await ccapiRequest(storageUrl, {
        method: 'GET',
        timeoutMs: 5000,
        scope: 'capture'
      }).catch(() => null);
      const folders = (fRes && fRes.ok && fRes.json && Array.isArray(fRes.json.url))
        ? fRes.json.url.slice().sort()
        : [];
      if (!folders.length) continue;

      // Inspect latest 2 folders in case of 100CANON -> 101CANON rollover.
      const candidates = folders.slice(-2);
      const storageJpegs = [];
      for (const folder of candidates) {
        if (gen && !isSessionCurrent(gen)) throw new Error('Camera session changed.');
        const folderUrl = resolveAbsoluteCcapiUrl(baseUrl, folder);
        const tailJpegs = await ccapiListFolderTailJpegs(baseUrl, folderUrl);
        for (const jUrl of tailJpegs) {
          allJpegs.add(jUrl);
          storageJpegs.push(jUrl);
        }
      }
      if (storageJpegs.length) {
        storageJpegs.sort();
        latestPerStorage.push(storageJpegs[storageJpegs.length - 1]);
      }
    }

    latestPerStorage.sort();
    return {
      allJpegs,
      latestPerStorage,
      latestUrl: latestPerStorage.length ? latestPerStorage[latestPerStorage.length - 1] : null
    };
  }

  async function ccapiDrainStaleEvents(baseUrl, gen) {
    const drainedUrls = new Set();
    for (let i = 0; i < 3; i++) {
      if (!isSessionCurrent(gen)) break;
      const ev = await ccapiRequest(ccapiPath(baseUrl, '/event/polling?continue=off'), {
        method: 'GET',
        timeoutMs: 2500,
        scope: 'capture'
      }).catch(() => null);
      if (!ev || !ev.ok || !ev.json) break;
      const added = Array.isArray(ev.json.addedcontents) ? ev.json.addedcontents : [];
      if (!added.length) break;
      for (const item of added) {
        if (isJpegUrl(item)) {
          drainedUrls.add(resolveAbsoluteCcapiUrl(baseUrl, item));
        }
      }
    }
    return drainedUrls;
  }

  async function ccapiPollAddedJpeg(baseUrl, baseline, gen) {
    const { drainedUrls, beforeJpegs } = baseline;
    let sawRawOnly = false;

    // Poll CCAPI event queue first (handles RAW+JPEG, dual card slots, and folder rollover cleanly).
    for (let attempt = 0; attempt < 24; attempt++) {
      await new Promise((r) => setTimeout(r, 320));
      if (!isSessionCurrent(gen)) {
        throw new Error('Camera session stopped before photo transfer finished.');
      }

      const ev = await ccapiRequest(ccapiPath(baseUrl, '/event/polling?continue=off'), {
        method: 'GET',
        timeoutMs: 5000,
        scope: 'capture'
      }).catch(() => null);

      if (!isSessionCurrent(gen)) {
        throw new Error('Camera session stopped before photo transfer finished.');
      }

      if (ev && ev.ok && ev.json && Array.isArray(ev.json.addedcontents) && ev.json.addedcontents.length) {
        const added = ev.json.addedcontents;
        const freshJpegs = added
          .filter(isJpegUrl)
          .map((u) => resolveAbsoluteCcapiUrl(baseUrl, u))
          .filter((absUrl) => !drainedUrls.has(absUrl) && !beforeJpegs.has(absUrl));

        if (freshJpegs.length) {
          return freshJpegs[freshJpegs.length - 1];
        }
        if (added.some(isRawUrl)) {
          sawRawOnly = true;
          continue; // Keep polling briefly for JPEG pair in RAW+JPEG mode.
        }
      }

      // Fallback paginated folder scan across all storages every few attempts.
      if (attempt === 2 || attempt === 5 || attempt === 9 || attempt === 14 || attempt === 19 || attempt === 23) {
        const snap = await ccapiFindLatestJpegSnapshot(baseUrl, gen).catch(() => null);
        if (!isSessionCurrent(gen)) {
          throw new Error('Camera session stopped before photo transfer finished.');
        }
        if (snap && snap.latestPerStorage.length) {
          const freshCandidates = snap.latestPerStorage.filter(
            (u) => !beforeJpegs.has(u) && !drainedUrls.has(u)
          );
          if (freshCandidates.length) {
            return freshCandidates[freshCandidates.length - 1];
          }
        }
      }
    }

    if (sawRawOnly) {
      throw new Error('Shutter fired, but the camera recorded RAW only. Enable JPEG or RAW+JPEG recording on your Canon camera.');
    }
    return null;
  }

  // ---------- Canon CCAPI Shutter with Firmware Fallbacks ----------

  async function ccapiTriggerShutter(baseUrl, gen) {
    if (!isSessionCurrent(gen)) throw new Error('Camera session was stopped.');
    // 1. Standard single-call shutter with AF
    let trig = await ccapiRequest(ccapiPath(baseUrl, '/shooting/control/shutterbutton'), {
      method: 'POST',
      body: { af: true },
      timeoutMs: 12000,
      scope: 'capture'
    });
    if (trig.ok) return;
    if (!isSessionCurrent(gen)) throw new Error('Camera session was stopped.');

    // 2. Retry without AF if camera is in manual focus or returned 400/503
    if (trig.status === 400 || trig.status === 503) {
      await new Promise((r) => setTimeout(r, 250));
      if (!isSessionCurrent(gen)) throw new Error('Camera session was stopped.');
      trig = await ccapiRequest(ccapiPath(baseUrl, '/shooting/control/shutterbutton'), {
        method: 'POST',
        body: { af: false },
        timeoutMs: 12000,
        scope: 'capture'
      });
      if (trig.ok) return;
    }

    // 3. Fallback to manual shutter endpoint on firmware that separates press/release
    if (trig.status === 404 || trig.status === 405) {
      if (!isSessionCurrent(gen)) throw new Error('Camera session was stopped.');
      const manualUrl = ccapiPath(baseUrl, '/shooting/control/shutterbutton/manual');
      const press = await ccapiRequest(manualUrl, {
        method: 'POST',
        body: { action: 'full_press', af: true },
        timeoutMs: 12000,
        scope: 'capture'
      });
      if (press.ok) {
        await ccapiRequest(manualUrl, {
          method: 'POST',
          body: { action: 'release', af: false },
          timeoutMs: 5000,
          scope: 'capture'
        }).catch(() => {});
        return;
      }
    }

    throw new Error(formatCcapiHttpError('Remote shutter failed', trig));
  }

  // ---------- Canon CCAPI Serialized Live View Start / Pause / Stop ----------

  async function ccapiActivateLiveView(baseUrl, gen) {
    if (!isSessionCurrent(gen)) return false;
    const lvUrl = ccapiPath(baseUrl, '/shooting/liveview');
    let res = await ccapiRequest(lvUrl, {
      method: 'POST',
      body: { liveviewsize: 'medium', cameradisplay: 'on' },
      timeoutMs: 6000,
      scope: 'control'
    }).catch(() => null);
    if (res && res.ok) {
      state.dslrLiveViewActivated = true;
      return true;
    }
    if (!isSessionCurrent(gen)) return false;

    // Fallback for bodies that only support 'small' or already have liveview active
    res = await ccapiRequest(lvUrl, {
      method: 'POST',
      body: { liveviewsize: 'small', cameradisplay: 'on' },
      timeoutMs: 6000,
      scope: 'control'
    }).catch(() => null);
    if (res && res.ok) {
      state.dslrLiveViewActivated = true;
      return true;
    }
    return false;
  }

  async function waitForLiveViewIdle(maxWaitMs) {
    const deadline = Date.now() + (maxWaitMs || 1500);
    while (state.dslrLiveViewInFlight && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 40));
    }
  }

  function scheduleNextLiveViewTick(gen, epoch) {
    if (!state.dslrLiveViewRunning || !liveViewDesired || liveViewDesiredEpoch !== epoch || !isSessionCurrent(gen)) {
      return;
    }
    if (state.dslrLiveViewTimer) clearTimeout(state.dslrLiveViewTimer);
    state.dslrLiveViewTimer = setTimeout(() => runLiveViewTick(gen, epoch), CCAPI_POLL_DELAY_MS);
  }

  async function runLiveViewTick(gen, epoch) {
    if (!state.dslrLiveViewRunning || !liveViewDesired || liveViewDesiredEpoch !== epoch || !isSessionCurrent(gen)) {
      return;
    }
    if (state.dslrLiveViewPaused) {
      scheduleNextLiveViewTick(gen, epoch);
      return;
    }
    const baseUrl = state.ccapiBaseUrl || getCcapiBaseUrl();
    const canvas = state.dslrLiveViewCanvasId ? document.getElementById(state.dslrLiveViewCanvasId) : null;
    if (!baseUrl || !canvas) {
      scheduleNextLiveViewTick(gen, epoch);
      return;
    }

    state.dslrLiveViewInFlight = true;
    try {
      const res = await ccapiRequest(ccapiPath(baseUrl, '/shooting/liveview/flip'), {
        method: 'GET',
        responseType: 'base64',
        timeoutMs: 4000,
        scope: 'liveview'
      });
      if (
        state.dslrLiveViewRunning &&
        !state.dslrLiveViewPaused &&
        liveViewDesired &&
        liveViewDesiredEpoch === epoch &&
        isSessionCurrent(gen) &&
        res.ok &&
        res.base64
      ) {
        const dataUrl = `data:${res.contentType || 'image/jpeg'};base64,${res.base64}`;
        await imageUrlToCanvas(dataUrl, canvas, shouldMirrorCurrentSource());
      }
    } catch {
      // Ignore transient single-frame errors during polling.
    } finally {
      state.dslrLiveViewInFlight = false;
      scheduleNextLiveViewTick(gen, epoch);
    }
  }

  function clearLiveViewDomState() {
    state.dslrLiveViewRunning = false;
    state.dslrLiveViewPaused = false;
    if (state.dslrLiveViewTimer) {
      clearTimeout(state.dslrLiveViewTimer);
      state.dslrLiveViewTimer = null;
    }
    if (state.dslrLiveViewCanvasId) {
      const prevCanvas = document.getElementById(state.dslrLiveViewCanvasId);
      if (prevCanvas) prevCanvas.style.display = '';
      state.dslrLiveViewCanvasId = '';
    }
  }

  async function sendCcapiLiveViewOff(baseUrl) {
    if (!baseUrl || !hasNativeCcapiProxy()) return;
    state.dslrLiveViewActivated = false;
    await ccapiRequest(ccapiPath(baseUrl, '/shooting/liveview'), {
      method: 'POST',
      body: { liveviewsize: 'off' },
      timeoutMs: 3000,
      scope: 'control'
    }).catch(() => {});
  }

  function startCcapiLiveView(canvasId, expectedGen) {
    const gen = expectedGen || sessionGeneration;
    liveViewDesired = true;
    const myEpoch = ++liveViewDesiredEpoch;

    // Immediately pause any prior loop UI while serialized handoff runs.
    clearLiveViewDomState();
    cancelNativeCcapi('liveview');

    liveViewOpPromise = liveViewOpPromise.then(async () => {
      if (!liveViewDesired || liveViewDesiredEpoch !== myEpoch || !isSessionCurrent(gen)) {
        return;
      }
      const baseUrl = state.ccapiBaseUrl || getCcapiBaseUrl();
      if (!baseUrl) return;
      const canvas = document.getElementById(canvasId);
      if (!canvas) return;

      await waitForLiveViewIdle(400);
      if (state.dslrLiveViewActivated) {
        await sendCcapiLiveViewOff(baseUrl);
      }

      if (!liveViewDesired || liveViewDesiredEpoch !== myEpoch || !isSessionCurrent(gen)) {
        return;
      }

      state.dslrLiveViewRunning = true;
      state.dslrLiveViewPaused = false;
      state.dslrLiveViewCanvasId = canvasId;
      canvas.style.display = 'block';

      await ccapiActivateLiveView(baseUrl, gen);

      // If stopped/disconnected while activation HTTP POST was in flight, shut live view right back off.
      if (!liveViewDesired || liveViewDesiredEpoch !== myEpoch || !isSessionCurrent(gen)) {
        clearLiveViewDomState();
        if (state.dslrLiveViewActivated) {
          await sendCcapiLiveViewOff(baseUrl);
        }
        return;
      }

      runLiveViewTick(gen, myEpoch);
    }).catch(() => {
      clearLiveViewDomState();
    });

    return liveViewOpPromise;
  }

  function stopCcapiLiveView() {
    liveViewDesired = false;
    const stopEpoch = ++liveViewDesiredEpoch;
    const baseUrl = state.ccapiBaseUrl || getCcapiBaseUrl();
    clearLiveViewDomState();
    cancelNativeCcapi('liveview');

    liveViewOpPromise = liveViewOpPromise.then(async () => {
      await waitForLiveViewIdle(400);
      // Only send 'off' if a newer startCcapiLiveView hasn't superseded this stop.
      if (!liveViewDesired && liveViewDesiredEpoch === stopEpoch && state.dslrLiveViewActivated && baseUrl) {
        await sendCcapiLiveViewOff(baseUrl);
      } else if (!liveViewDesired && liveViewDesiredEpoch === stopEpoch) {
        state.dslrLiveViewActivated = false;
      }
    }).catch(() => {
      state.dslrLiveViewActivated = false;
    });

    return liveViewOpPromise;
  }

  // ---------- Image Decoding & Optimized Print-Sized Canvases ----------

  function getManualRotationDegrees() {
    const val = getConfigObj().cameraRotation;
    if (val === undefined || val === null || val === '' || val === 'auto') return 0;
    const deg = parseInt(val, 10);
    return isNaN(deg) ? 0 : (((deg % 360) + 360) % 360);
  }

  function drawSourceWithRotationAndMirror(source, srcW, srcH, maxEdge, mirror, rotationDeg) {
    const rot = (((rotationDeg || 0) % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const baseW = swap ? srcH : srcW;
    const baseH = swap ? srcW : srcH;
    const limit = maxEdge || PRINT_CANVAS_MAX_EDGE;
    const scale = Math.min(1, limit / Math.max(baseW, baseH, 1));
    const outW = Math.max(1, Math.round(baseW * scale));
    const outH = Math.max(1, Math.round(baseH * scale));
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = outH;
    const ctx = c.getContext('2d');
    ctx.save();
    if (mirror) {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    ctx.scale(outW / baseW, outH / baseH);
    ctx.translate(baseW / 2, baseH / 2);
    if (rot) ctx.rotate((rot * Math.PI) / 180);
    ctx.translate(-srcW / 2, -srcH / 2);
    ctx.drawImage(source, 0, 0, srcW, srcH);
    ctx.restore();
    return { canvas: c, origW: baseW, origH: baseH, outW, outH };
  }

  function imageUrlToCanvas(srcUrl, canvas, mirror) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (img.style) img.style.imageOrientation = 'from-image';
      img.onload = () => {
        try {
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.save();
          if (mirror) {
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          ctx.restore();
          resolve({ width: canvas.width, height: canvas.height });
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Could not decode camera image.'));
      img.src = srcUrl;
    });
  }

  function imageUrlToScaledCanvas(srcUrl, maxEdge, mirror, rotationDeg) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (img.style) img.style.imageOrientation = 'from-image';
      img.onload = () => {
        try {
          const origW = img.naturalWidth || img.width;
          const origH = img.naturalHeight || img.height;
          resolve(drawSourceWithRotationAndMirror(img, origW, origH, maxEdge, mirror, rotationDeg || 0));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Could not decode original camera image.'));
      img.src = srcUrl;
    });
  }

  // ---------- Canon CCAPI Original JPEG Capture (Paused Live View) ----------

  async function ccapiCaptureOriginalCanvas() {
    const baseUrl = state.ccapiBaseUrl || getCcapiBaseUrl();
    if (!baseUrl) throw new Error('Canon CCAPI endpoint is not configured.');

    const gen = sessionGeneration;
    if (!gen) throw new Error('Camera session is not active.');

    // Pause live view polling so Canon's HTTP server is free for shutter & JPEG transfer.
    const wasPolling = state.dslrLiveViewRunning;
    state.dslrLiveViewPaused = true;
    cancelNativeCcapi('liveview');
    await waitForLiveViewIdle(600);
    if (!isSessionCurrent(gen)) throw new Error('Camera session changed before shutter.');

    let downloadedFileToken = '';
    try {
      // 1. Drain stale pre-shutter events & snapshot latest JPEGs across all storages/pages.
      const drainedUrls = await ccapiDrainStaleEvents(baseUrl, gen);
      if (!isSessionCurrent(gen)) throw new Error('Camera session changed before shutter.');

      const beforeSnap = await ccapiFindLatestJpegSnapshot(baseUrl, gen).catch(() => ({
        allJpegs: new Set(),
        latestPerStorage: [],
        latestUrl: null
      }));
      if (!isSessionCurrent(gen)) throw new Error('Camera session changed before shutter.');

      // 2. Fire remote shutter (AF -> manual AF fallback -> /manual endpoint fallback).
      await ccapiTriggerShutter(baseUrl, gen);
      if (!isSessionCurrent(gen)) throw new Error('Camera session changed after shutter.');

      // 3. Identify newly created original JPEG.
      const newestUrl = await ccapiPollAddedJpeg(baseUrl, {
        drainedUrls,
        beforeJpegs: beforeSnap.allJpegs
      }, gen);
      if (!newestUrl) {
        throw new Error('Shutter fired, but the original JPEG was not found on the camera card in time. Verify JPEG recording is enabled.');
      }
      if (!isSessionCurrent(gen)) throw new Error('Camera session changed before photo transfer.');

      // 4. Stream original full-resolution JPEG to native temp file (zero inline Base64 IPC).
      const imgRes = await ccapiRequest(newestUrl, {
        method: 'GET',
        responseType: 'file',
        timeoutMs: 30000,
        scope: 'capture'
      });
      if (imgRes.fileToken) {
        downloadedFileToken = imgRes.fileToken;
        activeFileTokens.add(downloadedFileToken);
      }
      if (!isSessionCurrent(gen)) throw new Error('Camera session changed during photo transfer.');

      if (!imgRes.ok) {
        throw new Error(formatCcapiHttpError('Could not transfer original photo from camera', imgRes));
      }

      const mime = imgRes.contentType || 'image/jpeg';
      let srcUrl = '';
      if (imgRes.isFile && imgRes.tempUrl) {
        srcUrl = imgRes.tempUrl;
      } else if (imgRes.base64) {
        srcUrl = `data:${mime};base64,${imgRes.base64}`;
      } else {
        throw new Error('Original photo transfer returned no image data.');
      }

      const decoded = await imageUrlToScaledCanvas(srcUrl, PRINT_CANVAS_MAX_EDGE, shouldMirrorCurrentSource());
      if (!isSessionCurrent(gen)) throw new Error('Camera session changed during photo decode.');

      // Keep lightweight original JPEG metadata only; never retain multi-MB image buffers in JS state.
      const original = {
        url: newestUrl,
        mime,
        bytes: imgRes.byteLength || 0,
        width: decoded.origW,
        height: decoded.origH
      };
      state.lastOriginalPhoto = original;
      state.lastOriginalResolution = `${decoded.origW}×${decoded.origH}`;
      state.lastResolution = `${decoded.outW}×${decoded.outH} (from ${decoded.origW}×${decoded.origH} original)`;
      state.lastCaptureMeta = {
        source: CAMERA_SOURCES.DSLR,
        protocol: 'canon_ccapi',
        captureKind: 'dslr_original',
        label: 'Original DSLR JPEG (print-optimized canvas)',
        width: decoded.outW,
        height: decoded.outH,
        originalWidth: decoded.origW,
        originalHeight: decoded.origH,
        bytes: original.bytes,
        timestamp: new Date().toISOString()
      };
      return { canvas: decoded.canvas, meta: state.lastCaptureMeta, original };
    } catch (err) {
      if (isCcapiSimulatorEnabled() && window.MemoryTabCcapiSimulator && !window.MemoryTabCcapiSimulator.state.connected) {
        state.connected = false;
        state.activeCamera = null;
        clearLiveViewDomState();
      }
      throw err;
    } finally {
      if (downloadedFileToken) {
        releaseExternalFile(downloadedFileToken);
      }
      if (wasPolling && state.dslrLiveViewRunning && liveViewDesired && isSessionCurrent(gen)) {
        state.dslrLiveViewPaused = false;
      }
    }
  }

  // ---------- Detection (Native + WebRTC enumerateDevices) ----------

  async function enumerateWebVideoDevices() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return [];
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      return list
        .filter((d) => d.kind === 'videoinput')
        .map((d) => ({
          id: d.deviceId,
          label: d.label || 'Video Camera',
          sourceGuess: /hdmi|capture|cam\s*link|elgato|avermedia/i.test(d.label || '')
            ? CAMERA_SOURCES.HDMI_CAPTURE
            : (/usb|uvc|webcam|external/i.test(d.label || '') ? CAMERA_SOURCES.UVC_WEBCAM : CAMERA_SOURCES.BUILTIN)
        }));
    } catch {
      return [];
    }
  }

  async function detectCameras() {
    const out = {
      platform: getPlatform(),
      nativeExternal: [],
      usbVideo: [],
      usbPtp: [],
      webDevices: [],
      simDevices: [],
      platformNotes: ''
    };

    if (hasNativeExternalCameraBridge()) {
      try {
        const res = await window.booth.detectExternalCameras();
        if (res && typeof res === 'object') {
          out.nativeExternal = Array.isArray(res.externalCameras) ? res.externalCameras : [];
          out.usbVideo = Array.isArray(res.usbVideoDevices) ? res.usbVideoDevices : [];
          out.usbPtp = Array.isArray(res.usbPtpDevices) ? res.usbPtpDevices : [];
          out.platformNotes = String(res.notes || '');
        }
      } catch (err) {
        out.platformNotes = err && err.message ? err.message : 'Native camera detection failed.';
      }
    }

    if (getConfigObj().ccapiSimulatorEnabled === true && window.MemoryTabCcapiSimulator) {
      out.simDevices.push({
        id: `canon_ccapi_sim:${window.MemoryTabCcapiSimulator.SIM_BASE_URL}`,
        name: window.MemoryTabCcapiSimulator.SIM_MODEL,
        source: CAMERA_SOURCES.DSLR,
        endpoint: window.MemoryTabCcapiSimulator.SIM_BASE_URL,
        detail: 'DEV ONLY — Simulated CCAPI camera (no physical Canon hardware required)'
      });
    }

    out.webDevices = await enumerateWebVideoDevices();
    state.detected = out;
    return out;
  }

  // Match preferred external camera strictly against actual WebRTC videoinput devices.
  // Never passes native AVCaptureDevice, Camera2, or usb-cam:* IDs into getUserMedia().
  function matchWebRtcDevice(webDevices, sourceType, preferredId, preferredName) {
    if (!webDevices.length) return null;

    // 1. Exact WebRTC deviceId match (only if not a native-only ID)
    if (preferredId && !isNativeOnlyCameraId(preferredId)) {
      const exact = webDevices.find((d) => d.id === preferredId);
      if (exact) return exact;
    }

    // 2. Normalized label match against preferred camera name
    const targetLabel = normalizeLabel(preferredName);
    if (targetLabel) {
      const byLabel = webDevices.find((d) => {
        const lbl = normalizeLabel(d.label);
        return lbl && (lbl === targetLabel || lbl.includes(targetLabel) || targetLabel.includes(lbl));
      });
      if (byLabel) return byLabel;
    }

    // 3. Heuristic match by source category (HDMI capture vs USB UVC webcam)
    const guessed = webDevices.find((d) => d.sourceGuess === sourceType);
    if (guessed) return guessed;

    // 4. Non-front/non-built-in fallback label match
    const nonBuiltin = webDevices.find((d) => !/\b(front|back|rear|built-?in|facetime|truedepth|ultra\s*wide)\b/i.test(d.label || ''));
    if (nonBuiltin && nonBuiltin.label && nonBuiltin.label !== 'Video Camera') return nonBuiltin;

    return null;
  }

  // ---------- Opening UVC Webcam / HDMI Capture Stream ----------

  function stopTracks(stream) {
    if (!stream) return;
    try { stream.getTracks().forEach((t) => t.stop()); } catch {}
  }

  function stopActiveExternalStream() {
    if (state.activeStream) {
      stopTracks(state.activeStream);
      state.activeStream = null;
    }
  }

  async function openExternalVideoStream(sourceType, requestedId, requestedName, opts) {
    const gen = (opts && opts.generation) ? opts.generation : beginNewCameraSession();
    // Always release any prior external MediaStream first to avoid NotReadableError.
    stopActiveExternalStream();

    if (window.booth && typeof window.booth.startCamera === 'function') {
      try { await window.booth.startCamera(); } catch {}
    }
    if (!isSessionCurrent(gen)) throw new Error('Camera session was superseded.');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Video capture API is not available on this device.');
    }

    const webDevices = await enumerateWebVideoDevices();
    if (!isSessionCurrent(gen)) throw new Error('Camera session was superseded.');

    state.detected.webDevices = webDevices;
    const prefId = requestedId !== undefined ? requestedId : getPreferredCameraId();
    const prefName = requestedName !== undefined ? requestedName : getPreferredCameraName();
    const matched = matchWebRtcDevice(webDevices, sourceType, prefId, prefName);

    // If user explicitly saved a preferred camera and it is not exposed to WebRTC, fail honestly
    // instead of silently opening the tablet's built-in camera.
    const explicitNative = isNativeOnlyCameraId(prefId);
    if (!matched && (prefId || prefName)) {
      throw new Error(
        explicitNative
          ? `The selected camera "${prefName || prefId}" was detected natively, but is not exposed as a WebRTC video input on this device.`
          : `Could not find "${prefName || prefId}" among available video cameras. Re-run Detect Camera.`
      );
    }

    const targetWebDeviceId = matched ? matched.id : '';

    // Request highest practical resolution first, then fall back cleanly.
    const highRes = sourceType === CAMERA_SOURCES.HDMI_CAPTURE
      ? [
          { width: { ideal: 3840 }, height: { ideal: 2160 } },
          { width: { ideal: 1920 }, height: { ideal: 1080 } },
          { width: { ideal: 1280 }, height: { ideal: 720 } }
        ]
      : [
          { width: { ideal: 3840 }, height: { ideal: 2160 } },
          { width: { ideal: 1920 }, height: { ideal: 1440 } },
          { width: { ideal: 1920 }, height: { ideal: 1080 } },
          { width: { ideal: 1280 }, height: { ideal: 720 } }
        ];

    const attempts = [];
    for (const res of highRes) {
      const videoConstraint = Object.assign({}, res);
      if (targetWebDeviceId) videoConstraint.deviceId = { exact: targetWebDeviceId };
      attempts.push({ video: videoConstraint, audio: false });
    }
    if (targetWebDeviceId) {
      attempts.push({ video: { deviceId: { exact: targetWebDeviceId } }, audio: false });
    } else {
      attempts.push({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      attempts.push({ video: true, audio: false });
    }

    let stream = null;
    let lastErr = null;
    for (const constraints of attempts) {
      if (!isSessionCurrent(gen)) break;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!isSessionCurrent(gen)) {
      stopTracks(stream);
      throw new Error('Camera session was superseded.');
    }
    if (!stream) {
      throw lastErr || new Error('Could not open the selected external video device.');
    }

    const track = stream.getVideoTracks()[0];
    const settings = (track && track.getSettings) ? track.getSettings() : {};
    if (settings.width && settings.height) {
      state.lastResolution = `${settings.width}×${settings.height}`;
    }
    state.activeStream = stream;
    state.connected = true;
    state.activeProtocol = sourceType === CAMERA_SOURCES.HDMI_CAPTURE ? 'uvc_hdmi' : 'uvc_video';
    state.activeCamera = {
      id: targetWebDeviceId || settings.deviceId || sourceType,
      name: (track && track.label) || (matched && matched.label) || prefName || (sourceType === CAMERA_SOURCES.HDMI_CAPTURE ? 'HDMI Capture Card' : 'USB UVC Webcam'),
      source: sourceType,
      protocol: state.activeProtocol
    };
    state.statusMessage = sourceType === CAMERA_SOURCES.HDMI_CAPTURE
      ? `HDMI live video feed active (${state.lastResolution || 'unknown resolution'}). Video frames are NOT original DSLR stills.`
      : `USB webcam active (${state.lastResolution || 'auto resolution'}).`;
    return { stream, hw: 1, meta: state.activeCamera, generation: gen };
  }

  // ---------- High-Resolution Still Capture (Consistent Mirroring & Max Canvas Size) ----------

  async function captureHighResFromVideo(videoEl, sourceType) {
    if (!videoEl || videoEl.readyState < 2) {
      throw new Error('External camera preview is not ready yet.');
    }
    const mirror = shouldMirrorCurrentSource();
    // External cameras never get the iPadOS 26 built-in auto rotation workaround;
    // only apply an explicit manual admin override (90 / -90 / 180) so capture matches preview.
    const rotation = getManualRotationDegrees();

    // Prefer ImageCapture API (Chromium/Android WebView) for max still resolution on UVC webcams.
    if (sourceType === CAMERA_SOURCES.UVC_WEBCAM && typeof ImageCapture === 'function' && videoEl.srcObject) {
      const track = videoEl.srcObject.getVideoTracks()[0];
      if (track) {
        let objUrl = '';
        let bitmap = null;
        try {
          const ic = new ImageCapture(track);
          const blob = await ic.takePhoto();
          let decoded;
          if (typeof createImageBitmap === 'function') {
            try {
              bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
              decoded = drawSourceWithRotationAndMirror(bitmap, bitmap.width, bitmap.height, PRINT_CANVAS_MAX_EDGE, mirror, rotation);
            } catch {
              bitmap = null;
            }
          }
          if (!decoded) {
            objUrl = URL.createObjectURL(blob);
            decoded = await imageUrlToScaledCanvas(objUrl, PRINT_CANVAS_MAX_EDGE, mirror, rotation);
          }
          const meta = {
            source: sourceType,
            protocol: 'uvc_image_capture',
            captureKind: 'uvc_still',
            label: 'UVC Webcam Still Photo',
            width: decoded.outW,
            height: decoded.outH,
            originalWidth: decoded.origW,
            originalHeight: decoded.origH,
            bytes: blob.size,
            mirrored: mirror,
            rotation,
            timestamp: new Date().toISOString()
          };
          state.lastResolution = `${decoded.outW}×${decoded.outH}`;
          state.lastCaptureMeta = meta;
          return { canvas: decoded.canvas, meta };
        } catch {
          // Fall through cleanly to highest-resolution video frame below.
        } finally {
          if (bitmap && typeof bitmap.close === 'function') {
            try { bitmap.close(); } catch {}
          }
          if (objUrl) {
            try { URL.revokeObjectURL(objUrl); } catch {}
          }
        }
      }
    }

    const vw = videoEl.videoWidth || 1280;
    const vh = videoEl.videoHeight || 720;
    const drawn = drawSourceWithRotationAndMirror(videoEl, vw, vh, PRINT_CANVAS_MAX_EDGE, mirror, rotation);

    const isHdmi = sourceType === CAMERA_SOURCES.HDMI_CAPTURE;
    const meta = {
      source: sourceType,
      protocol: isHdmi ? 'uvc_hdmi' : 'uvc_video',
      captureKind: isHdmi ? 'hdmi_video_frame' : 'uvc_frame',
      label: isHdmi ? 'HDMI Capture Video Frame (not original DSLR still)' : 'UVC Webcam Frame Capture',
      width: drawn.outW,
      height: drawn.outH,
      mirrored: mirror,
      rotation,
      timestamp: new Date().toISOString()
    };
    state.lastResolution = `${drawn.outW}×${drawn.outH}`;
    state.lastCaptureMeta = meta;
    return { canvas: drawn.canvas, meta };
  }

  async function capturePhotoboothShot(videoEl) {
    const src = getCameraSource();
    if (src === CAMERA_SOURCES.BUILTIN) return null; // Caller runs untouched built-in captureFrame()

    if (src === CAMERA_SOURCES.DSLR) {
      const adapterId = getDslrAdapterId();
      if (customAdapters[adapterId] && typeof customAdapters[adapterId].captureOriginal === 'function') {
        return customAdapters[adapterId].captureOriginal();
      }
      if (adapterId === 'canon_ccapi') {
        return ccapiCaptureOriginalCanvas();
      }
      const meta = DSLR_ADAPTER_REGISTRY[adapterId];
      throw new Error(`${meta ? meta.label : adapterId} requires its manufacturer SDK plugin before shutter capture is available.`);
    }

    if (src === CAMERA_SOURCES.HDMI_CAPTURE && getConfigObj().hdmiPairDslrShutter) {
      const adapterId = getDslrAdapterId();
      if (adapterId === 'canon_ccapi' && getCcapiBaseUrl()) {
        return ccapiCaptureOriginalCanvas();
      }
    }

    return captureHighResFromVideo(videoEl, src);
  }

  async function connectConfiguredCamera(options) {
    const opts = options || {};
    const src = getCameraSource();
    if (src === CAMERA_SOURCES.BUILTIN) {
      await disconnectCamera();
      state.statusMessage = 'Built-in tablet camera selected.';
      return { source: src, connected: true };
    }

    const gen = beginNewCameraSession();

    if (src === CAMERA_SOURCES.DSLR) {
      const adapterId = getDslrAdapterId();
      if (customAdapters[adapterId] && typeof customAdapters[adapterId].connect === 'function') {
        const res = await customAdapters[adapterId].connect(getConfigObj());
        if (!isSessionCurrent(gen)) throw new Error('Camera connection was superseded.');
        return res;
      }
      if (adapterId === 'canon_ccapi') {
        return ccapiConnect(getCcapiBaseUrl(), gen);
      }
      const info = DSLR_ADAPTER_REGISTRY[adapterId];
      throw new Error(info ? info.notes : 'Selected DSLR adapter is not installed yet.');
    }

    // UVC webcam or HDMI capture card: request native USB permission if applicable, then verify stream.
    const camId = getPreferredCameraId();
    if (hasNativeExternalCameraBridge() && typeof window.booth.selectExternalCamera === 'function' && camId && isNativeOnlyCameraId(camId)) {
      try { await window.booth.selectExternalCamera({ id: camId, source: src, name: getPreferredCameraName() }); } catch {}
      if (!isSessionCurrent(gen)) throw new Error('Camera connection was superseded.');
    }
    const streamRes = await openExternalVideoStream(src, camId || '', getPreferredCameraName(), { generation: gen });
    if (!isSessionCurrent(gen)) {
      stopTracks(streamRes.stream);
      throw new Error('Camera connection was superseded.');
    }
    if (opts.releaseAfterCheck) {
      // Admin Connect probe: release immediately so camera is never left occupied.
      stopActiveExternalStream();
      state.statusMessage = `${state.activeCamera.name} verified (${state.lastResolution || 'ready'}). Tap Start camera preview to view live feed.`;
    }
    return streamRes.meta;
  }

  async function disconnectCamera() {
    beginNewCameraSession();
    cancelNativeCcapi('control');
    await stopCcapiLiveView();
    stopActiveExternalStream();
    clearRetainedPhotoReferences();
    if (window.MemoryTabCcapiSimulator) {
      window.MemoryTabCcapiSimulator.reset();
    }
    state.connected = false;
    state.activeCamera = null;
    state.activeProtocol = '';
    state.statusMessage = isCcapiSimulatorEnabled()
      ? '[DEV SIMULATOR] Simulated camera disconnected.'
      : 'External camera disconnected.';
  }

  // ---------- Admin UI Helpers ----------

  function syncAdminExternalCameraUI() {
    const cfg = getConfigObj();
    const srcSel = document.getElementById('cfg-camera-source');
    const src = srcSel ? srcSel.value : getCameraSource();
    const adapterSel = document.getElementById('cfg-dslr-adapter');
    const adapterId = adapterSel ? adapterSel.value : getDslrAdapterId();
    const simModeSel = document.getElementById('cfg-ccapi-simulator-enabled');
    const simEnabled = simModeSel ? (simModeSel.value === 'simulator') : (cfg.ccapiSimulatorEnabled === true);
    const simActive = simEnabled && adapterId === 'canon_ccapi' && (src === CAMERA_SOURCES.DSLR || (src === CAMERA_SOURCES.HDMI_CAPTURE && Boolean(cfg.hdmiPairDslrShutter)));

    const extPanel = document.getElementById('external-camera-panel');
    const dslrPanel = document.getElementById('external-dslr-panel');
    const hdmiNote = document.getElementById('external-hdmi-note');
    const uvcNote = document.getElementById('external-uvc-note');
    const statusEl = document.getElementById('external-camera-status');
    const resEl = document.getElementById('external-camera-resolution');
    const platformEl = document.getElementById('external-camera-platform-note');
    const simControls = document.getElementById('ccapi-simulator-controls');
    const simBanner = document.getElementById('external-camera-sim-banner');
    const endpointGroup = document.getElementById('external-dslr-endpoint-group');

    if (extPanel) extPanel.hidden = (src === CAMERA_SOURCES.BUILTIN);
    if (dslrPanel) dslrPanel.hidden = (src !== CAMERA_SOURCES.DSLR && src !== CAMERA_SOURCES.HDMI_CAPTURE);
    if (hdmiNote) hdmiNote.hidden = (src !== CAMERA_SOURCES.HDMI_CAPTURE);
    if (uvcNote) uvcNote.hidden = (src !== CAMERA_SOURCES.UVC_WEBCAM);
    if (simControls) simControls.hidden = !(simEnabled && adapterId === 'canon_ccapi');
    if (simBanner) simBanner.hidden = !simActive;
    if (endpointGroup) endpointGroup.hidden = simEnabled && adapterId === 'canon_ccapi';

    if (statusEl) {
      statusEl.textContent = simActive && !String(state.statusMessage || '').includes('DEV SIMULATOR')
        ? `[DEV SIMULATOR] ${state.statusMessage}`
        : state.statusMessage;
    }
    if (resEl) resEl.textContent = state.lastResolution || '—';
    if (platformEl) {
      const p = getPlatform();
      if (p === 'ios') {
        platformEl.textContent = 'iPad A16 (iPadOS 17+): USB-C UVC webcams & UVC HDMI capture cards use WebRTC/AVFoundation (.external). Canon CCAPI uses native URLSession HTTP proxy (animated GIF motion clips disabled in DSLR mode).';
      } else if (p === 'android') {
        platformEl.textContent = 'Android (Galaxy Tab A9+): Detects Camera2 external cameras, USB UVC webcams/HDMI capture cards, and USB PTP DSLRs. Canon CCAPI uses native HttpURLConnection proxy (animated GIF motion clips disabled in DSLR mode).';
      } else {
        platformEl.textContent = 'Web preview: Supports browser videoinput selection. Real Canon CCAPI hardware requires the native iOS/Android bridge; Development Simulator works directly in browser.';
      }
    }
  }

  function renderDetectedCameraList(res) {
    const listEl = document.getElementById('external-camera-device-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const items = [];
    (res.simDevices || []).forEach((d) => {
      items.push({ badge: '[DEV SIMULATOR]', id: d.id, name: d.name, source: d.source || CAMERA_SOURCES.DSLR, detail: d.detail, isSimulated: true });
    });
    (res.webDevices || []).forEach((d) => {
      items.push({ badge: '[Video Input]', id: d.id, name: d.label, source: d.sourceGuess, detail: 'WebRTC selectable', isNativeOnly: false });
    });
    (res.nativeExternal || []).forEach((d) => {
      items.push({ badge: '[Native UVC]', id: d.id, name: d.name, source: d.suggestedSource || CAMERA_SOURCES.UVC_WEBCAM, detail: `${d.maxResolution || d.protocol || ''} (matched by label)`, isNativeOnly: true });
    });
    (res.usbVideo || []).forEach((d) => {
      items.push({ badge: '[USB UVC]', id: d.id, name: d.name, source: d.suggestedSource || CAMERA_SOURCES.UVC_WEBCAM, detail: 'USB Video Class (permission/label match)', isNativeOnly: true });
    });
    (res.usbPtp || []).forEach((d) => {
      items.push({ badge: '[USB PTP DSLR]', id: d.id, name: d.name, source: CAMERA_SOURCES.DSLR, detail: d.notes || 'Detection only — requires SDK or CCAPI', isNativeOnly: true });
    });

    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'No external cameras detected yet. Plug in a USB-C webcam / HDMI capture card or configure a Canon CCAPI camera URL below.';
      listEl.appendChild(p);
      return;
    }

    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-secondary';
      btn.style.cssText = 'width:100%; padding:10px; margin-top:6px; text-align:left;';
      btn.textContent = `${item.badge} ${item.name}${item.detail ? ' — ' + item.detail : ''}`;
      btn.onclick = () => selectDetectedCamera(item);
      listEl.appendChild(btn);
    });
  }

  async function selectDetectedCamera(item) {
    const cfg = getConfigObj();
    cfg.externalCameraId = item.id;
    cfg.externalCameraName = item.name;
    if (item.isSimulated) {
      cfg.dslrAdapter = 'canon_ccapi';
      cfg.ccapiSimulatorEnabled = true;
      const adapterSel = document.getElementById('cfg-dslr-adapter');
      if (adapterSel) adapterSel.value = 'canon_ccapi';
      const simModeSel = document.getElementById('cfg-ccapi-simulator-enabled');
      if (simModeSel) simModeSel.value = 'simulator';
    }
    if (item.source && item.source !== CAMERA_SOURCES.BUILTIN) {
      cfg.cameraSource = item.source;
      const sel = document.getElementById('cfg-camera-source');
      if (sel) sel.value = item.source;
    }
    if (typeof saveConfig === 'function') saveConfig();
    if (!item.isSimulated && hasNativeExternalCameraBridge() && typeof window.booth.selectExternalCamera === 'function') {
      try { await window.booth.selectExternalCamera({ id: item.id, name: item.name, source: item.source }); } catch {}
    }
    state.statusMessage = item.isSimulated
      ? `[DEV SIMULATOR] Selected ${item.name}. Tap Connect to verify.`
      : `Selected: ${item.name}. Tap Connect to verify.`;
    syncAdminExternalCameraUI();
    if (typeof showToast === 'function') showToast(`Preferred camera saved: ${item.name}`);
  }

  async function handleAdminCameraSourceChange() {
    if (typeof stopAdminCamera === 'function') await stopAdminCamera();
    await disconnectCamera();
    const sel = document.getElementById('cfg-camera-source');
    const cfg = getConfigObj();
    if (sel) cfg.cameraSource = sel.value || CAMERA_SOURCES.BUILTIN;
    syncAdminExternalCameraUI();
  }

  async function handleAdminSimulatorModeChange() {
    if (typeof stopAdminCamera === 'function') await stopAdminCamera();
    await disconnectCamera();
    const simSel = document.getElementById('cfg-ccapi-simulator-enabled');
    const cfg = getConfigObj();
    const enableSim = !!(simSel && simSel.value === 'simulator');
    cfg.ccapiSimulatorEnabled = enableSim;
    if (window.MemoryTabCcapiSimulator) {
      window.MemoryTabCcapiSimulator.reset();
      window.MemoryTabCcapiSimulator.setFailureMode(cfg.ccapiSimulatorFailureMode || 'none');
    }
    if (typeof saveConfig === 'function') saveConfig();
    state.statusMessage = enableSim
      ? '[DEV SIMULATOR] Simulator enabled (dev-only). Real Canon camera requests will NOT be sent until switched back to Real Camera.'
      : 'Switched to Real Camera mode. Production hardware CCAPI active.';
    syncAdminExternalCameraUI();
  }

  function handleAdminSimulatorFailureChange() {
    const failSel = document.getElementById('cfg-ccapi-sim-failure');
    const cfg = getConfigObj();
    const mode = failSel ? (failSel.value || 'none') : 'none';
    cfg.ccapiSimulatorFailureMode = mode;
    if (window.MemoryTabCcapiSimulator) {
      window.MemoryTabCcapiSimulator.setFailureMode(mode);
    }
    if (typeof saveConfig === 'function') saveConfig();
    if (isCcapiSimulatorEnabled()) {
      state.statusMessage = `[DEV SIMULATOR] Failure scenario set to: ${mode}`;
      syncAdminExternalCameraUI();
    }
  }

  async function restoreDefaultCamera() {
    if (typeof stopAdminCamera === 'function') await stopAdminCamera();
    await disconnectCamera();
    const cfg = getConfigObj();
    cfg.cameraSource = CAMERA_SOURCES.BUILTIN;
    cfg.externalCameraId = '';
    cfg.externalCameraName = '';
    cfg.ccapiSimulatorEnabled = false;
    cfg.ccapiSimulatorFailureMode = 'none';
    const sel = document.getElementById('cfg-camera-source');
    if (sel) sel.value = CAMERA_SOURCES.BUILTIN;
    const simSel = document.getElementById('cfg-ccapi-simulator-enabled');
    if (simSel) simSel.value = 'real';
    const failSel = document.getElementById('cfg-ccapi-sim-failure');
    if (failSel) failSel.value = 'none';
    if (hasNativeExternalCameraBridge() && typeof window.booth.clearExternalCamera === 'function') {
      try { await window.booth.clearExternalCamera(); } catch {}
    }
    if (typeof saveConfig === 'function') saveConfig();
    state.lastResolution = '';
    state.statusMessage = 'Restored default built-in tablet camera.';
    syncAdminExternalCameraUI();
    if (typeof showToast === 'function') showToast('Restored built-in camera.');
  }

  async function adminDetectExternalCameras() {
    const statusEl = document.getElementById('external-camera-status');
    if (statusEl) statusEl.textContent = 'Scanning for external cameras…';
    const res = await detectCameras();
    renderDetectedCameraList(res);
    const total = res.nativeExternal.length + res.usbVideo.length + res.usbPtp.length + res.webDevices.length + res.simDevices.length;
    state.statusMessage = `Detected ${total} camera device(s).` + (res.platformNotes ? ' ' + res.platformNotes : '');
    syncAdminExternalCameraUI();
  }

  async function adminConnectExternalCamera() {
    try {
      const cfg = getConfigObj();
      const srcSel = document.getElementById('cfg-camera-source');
      const adapterSel = document.getElementById('cfg-dslr-adapter');
      const urlInput = document.getElementById('cfg-dslr-endpoint');
      const mirrorChk = document.getElementById('cfg-external-mirror');
      const hdmiPairChk = document.getElementById('cfg-hdmi-pair-dslr');
      const simSel = document.getElementById('cfg-ccapi-simulator-enabled');
      const failSel = document.getElementById('cfg-ccapi-sim-failure');
      if (srcSel) cfg.cameraSource = srcSel.value;
      if (adapterSel) cfg.dslrAdapter = adapterSel.value;
      if (urlInput) cfg.dslrEndpointUrl = urlInput.value.trim();
      if (mirrorChk) cfg.externalCameraMirror = mirrorChk.checked;
      if (hdmiPairChk) cfg.hdmiPairDslrShutter = hdmiPairChk.checked;
      if (simSel) cfg.ccapiSimulatorEnabled = (simSel.value === 'simulator');
      if (failSel) cfg.ccapiSimulatorFailureMode = failSel.value || 'none';
      if (typeof saveConfig === 'function') saveConfig();

      // Verify connection without leaving an unused MediaStream open.
      const adminPreviewRunning = !!(typeof adminCamStream !== 'undefined' && adminCamStream);
      await connectConfiguredCamera({ releaseAfterCheck: !adminPreviewRunning });
      syncAdminExternalCameraUI();
      if (typeof showToast === 'function') {
        showToast(isCcapiSimulatorEnabled() ? '[DEV SIMULATOR] Canon CCAPI camera connected.' : 'External camera connected.');
      }
    } catch (err) {
      state.statusMessage = 'Connect failed: ' + (err && err.message ? err.message : err);
      syncAdminExternalCameraUI();
      if (typeof showToast === 'function') showToast(state.statusMessage);
    }
  }

  async function adminDisconnectExternalCamera() {
    if (typeof stopAdminCamera === 'function') await stopAdminCamera();
    await disconnectCamera();
    syncAdminExternalCameraUI();
    if (typeof showToast === 'function') showToast('External camera disconnected.');
  }

  async function adminTestExternalCapture() {
    const statusEl = document.getElementById('external-camera-status');
    const previewCanvas = document.getElementById('external-camera-test-canvas');
    try {
      if (statusEl) statusEl.textContent = 'Running test capture…';
      if (getCameraSource() === CAMERA_SOURCES.DSLR && !state.connected) {
        await connectConfiguredCamera();
      }
      const adminVideo = document.getElementById('admin-cam');
      const res = await capturePhotoboothShot(adminVideo);
      if (!res || !res.canvas) {
        if (statusEl) statusEl.textContent = 'Built-in camera is selected. Switch Camera Source to test an external camera.';
        return;
      }
      if (previewCanvas) {
        previewCanvas.hidden = false;
        previewCanvas.width = res.canvas.width;
        previewCanvas.height = res.canvas.height;
        previewCanvas.getContext('2d').drawImage(res.canvas, 0, 0);
      }
      const simTag = isCcapiSimulatorEnabled() ? '[DEV SIMULATOR] ' : '';
      state.statusMessage = `${simTag}Test capture OK — ${res.meta.label} (${res.meta.width}×${res.meta.height}, from ${res.meta.originalWidth || res.meta.width}×${res.meta.originalHeight || res.meta.height}).`;
      syncAdminExternalCameraUI();
    } catch (err) {
      state.statusMessage = 'Test capture failed: ' + (err && err.message ? err.message : err);
      syncAdminExternalCameraUI();
    }
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    const handlePageExit = () => {
      beginNewCameraSession();
      cancelNativeCcapi('all');
      releaseAllExternalFiles();
      stopActiveExternalStream();
      clearRetainedPhotoReferences();
    };
    window.addEventListener('pagehide', handlePageExit);
    window.addEventListener('beforeunload', handlePageExit);
  }

  window.MemoryTabExternalCamera = {
    CAMERA_SOURCES,
    DSLR_ADAPTER_REGISTRY,
    PRINT_CANVAS_MAX_EDGE,
    state,
    beginNewCameraSession,
    isSessionCurrent,
    isCcapiSimulatorEnabled,
    clearRetainedPhotoReferences,
    getCameraSource,
    getPreferredCameraId,
    getPreferredCameraName,
    getDslrAdapterId,
    shouldMirrorCurrentSource,
    isExternalSourceActive,
    registerAdapter,
    detectCameras,
    matchWebRtcDevice,
    openExternalVideoStream,
    stopActiveExternalStream,
    capturePhotoboothShot,
    connectConfiguredCamera,
    disconnectCamera,
    startCcapiLiveView,
    stopCcapiLiveView,
    handleAdminCameraSourceChange,
    handleAdminSimulatorModeChange,
    handleAdminSimulatorFailureChange,
    syncAdminExternalCameraUI,
    restoreDefaultCamera,
    adminDetectExternalCameras,
    adminConnectExternalCamera,
    adminDisconnectExternalCamera,
    adminTestExternalCapture
  };
})();
