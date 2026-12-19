/* =========================================================
   MEMORYTAB DEVELOPMENT-ONLY CANON CCAPI CAMERA SIMULATOR
   Simulates a Canon EOS camera over CCAPI v1.00 / v1.10 so
   full DSLR photobooth workflows (discovery, connection,
   live view, shutter, storage/folder pagination, event
   polling, full-res JPEG transfer, retake, print, QR, and
   failure modes) can be tested without physical hardware.

   SAFETY INVARIANTS:
   - Disabled by default in config (ccapiSimulatorEnabled: false).
   - Never intercepts real camera IP/HTTP requests.
   - Never masks or falls back from real Canon CCAPI errors.
   - Strictly isolated from LicenseSeat, 4R printing, Vozy G80
     BLE receipt printing, and built-in tablet cameras.
   ========================================================= */

(function () {
  'use strict';

  const SIM_BASE_URL = 'http://canon-ccapi-sim.local:8080';
  const SIM_MODEL = 'Canon EOS R6 Mark II (DEV SIMULATOR)';
  const SIM_FIRMWARE = '1.4.0-sim';
  const SIM_LIVE_WIDTH = 960;
  const SIM_LIVE_HEIGHT = 640;
  const SIM_FULL_WIDTH = 4000;
  const SIM_FULL_HEIGHT = 2667;

  const FAILURE_MODES = {
    NONE: 'none',
    CAMERA_UNAVAILABLE: 'camera_unavailable',
    CONNECTION_TIMEOUT: 'connection_timeout',
    SHUTTER_FAILURE: 'shutter_failure',
    TRANSFER_FAILURE: 'transfer_failure',
    INVALID_IMAGE: 'invalid_image',
    DISCONNECT_DURING_CAPTURE: 'disconnect_during_capture'
  };

  const SIM_FAILURE_LABELS = {
    none: 'Normal Operation (4000×2667 Full-Res JPEG)',
    camera_unavailable: 'Camera Unavailable (Connection / Discovery Error)',
    connection_timeout: 'Connection Timeout',
    shutter_failure: 'Shutter Failure (HTTP 503 Busy)',
    transfer_failure: 'JPEG Transfer Failure (HTTP 500)',
    invalid_image: 'Invalid / Corrupt Image Response',
    disconnect_during_capture: 'Disconnect During Capture'
  };

  const SIM_ENDPOINTS = [
    { path: '/ccapi/ver100/deviceinformation', get: true, post: false, put: false, delete: false },
    { path: '/ccapi/ver100/shooting/liveview', get: false, post: true, put: false, delete: false },
    { path: '/ccapi/ver100/shooting/liveview/flip', get: true, post: false, put: false, delete: false },
    { path: '/ccapi/ver100/shooting/control/shutterbutton', get: false, post: true, put: false, delete: false },
    { path: '/ccapi/ver100/shooting/control/shutterbutton/manual', get: false, post: true, put: false, delete: false },
    { path: '/ccapi/ver100/event/polling', get: true, post: false, put: false, delete: false },
    { path: '/ccapi/ver100/contents', get: true, post: false, put: false, delete: false },
    { path: '/ccapi/ver100/contents/sd', get: true, post: false, put: false, delete: false },
    { path: '/ccapi/ver100/contents/cf', get: true, post: false, put: false, delete: false }
  ];

  // Seed virtual SD card with 102 baseline photos in 101CANON (> 100 items so pagination runs cleanly)
  // plus 2 older photos in 100CANON so multi-folder / rollover discovery is exercised too.
  function buildInitialFolders() {
    const folder100 = [
      '/ccapi/ver100/contents/sd/100CANON/IMG_0001.JPG',
      '/ccapi/ver100/contents/sd/100CANON/IMG_0002.JPG'
    ];
    const folder101 = [];
    for (let i = 1; i <= 102; i++) {
      const num = String(i).padStart(4, '0');
      folder101.push(`/ccapi/ver100/contents/sd/101CANON/IMG_${num}.JPG`);
    }
    return {
      '100CANON': folder100,
      '101CANON': folder101
    };
  }

  const simState = {
    failureMode: FAILURE_MODES.NONE,
    connected: false,
    liveViewActive: false,
    liveViewSize: 'off',
    liveViewFrameSeq: 0,
    shotSeq: 102,
    folders: buildInitialFolders(),
    staleSeedPending: true,
    eventQueue: ['/ccapi/ver100/contents/sd/101CANON/IMG_0102.JPG'], // Stale pre-existing event to verify drain
    rawPendingForShot: null,
    capturedBlobs: new Map(), // imagePath -> { blob, invalid }
    activeBlobTokens: new Map(), // token -> objectUrl
    liveCanvas: null
  };

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function isValidFailureMode(mode) {
    return Object.prototype.hasOwnProperty.call(SIM_FAILURE_LABELS, mode);
  }

  function setFailureMode(mode) {
    simState.failureMode = isValidFailureMode(mode) ? mode : FAILURE_MODES.NONE;
    return simState.failureMode;
  }

  function getFailureMode() {
    return simState.failureMode;
  }

  function revokeAllBlobTokens() {
    for (const [, url] of simState.activeBlobTokens.entries()) {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try { URL.revokeObjectURL(url); } catch {}
      }
    }
    simState.activeBlobTokens.clear();
  }

  function releaseSimFile(token) {
    if (!token || !simState.activeBlobTokens.has(token)) return false;
    const url = simState.activeBlobTokens.get(token);
    simState.activeBlobTokens.delete(token);
    if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try { URL.revokeObjectURL(url); } catch {}
    }
    return true;
  }

  function reset() {
    simState.connected = false;
    simState.liveViewActive = false;
    simState.liveViewSize = 'off';
    simState.liveViewFrameSeq = 0;
    simState.shotSeq = 102;
    simState.folders = buildInitialFolders();
    simState.staleSeedPending = true;
    simState.eventQueue = ['/ccapi/ver100/contents/sd/101CANON/IMG_0102.JPG'];
    simState.rawPendingForShot = null;
    simState.capturedBlobs.clear();
    revokeAllBlobTokens();
  }

  function isSimulatorUrl(rawUrl) {
    const clean = String(rawUrl || '').trim().toLowerCase();
    return clean === SIM_BASE_URL || clean.startsWith(SIM_BASE_URL + '/');
  }

  function jsonResponse(status, obj) {
    return {
      ok: status >= 200 && status <= 299,
      status,
      contentType: 'application/json',
      byteLength: 0,
      text: JSON.stringify(obj),
      base64: '',
      isBase64: false,
      isFile: false,
      fileToken: '',
      tempUrl: '',
      authRequired: status === 401,
      error: ''
    };
  }

  function generateLiveViewBase64() {
    simState.liveViewFrameSeq += 1;
    const seq = simState.liveViewFrameSeq;

    if (typeof document === 'undefined') {
      // Headless fallback for automated unit tests
      return { base64: 'U0lNX0xJVkVfSlBFRw==', contentType: 'image/jpeg' };
    }

    if (!simState.liveCanvas) {
      simState.liveCanvas = document.createElement('canvas');
      simState.liveCanvas.width = SIM_LIVE_WIDTH;
      simState.liveCanvas.height = SIM_LIVE_HEIGHT;
    }
    const c = simState.liveCanvas;
    const ctx = c.getContext('2d');
    const w = c.width;
    const h = c.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#181c26');
    grad.addColorStop(0.55, '#2b2434');
    grad.addColorStop(1, '#12151c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Animated key light sweep so preview clearly looks alive
    const phase = (seq * 0.14) % (Math.PI * 2);
    const orbX = w * 0.5 + Math.cos(phase) * (w * 0.2);
    const orbY = h * 0.45 + Math.sin(phase * 0.7) * (h * 0.08);
    const glow = ctx.createRadialGradient(orbX, orbY, 20, orbX, orbY, 260);
    glow.addColorStop(0, 'rgba(255, 214, 158, 0.55)');
    glow.addColorStop(0.5, 'rgba(218, 134, 172, 0.22)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Studio subject framing card
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, w - 96, h - 96);

    // Rule-of-thirds grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo((w / 3) * i, 48);
      ctx.lineTo((w / 3) * i, h - 48);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(48, (h / 3) * i);
      ctx.lineTo(w - 48, (h / 3) * i);
      ctx.stroke();
    }

    // Center autofocus bracket
    const afW = 130;
    const afH = 96;
    const afX = w / 2 - afW / 2;
    const afY = h / 2 - afH / 2;
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 3;
    ctx.strokeRect(afX, afY, afW, afH);

    // Center typography
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('DEV SIMULATOR · LIVE VIEW', w / 2, h / 2 - 14);
    ctx.font = '18px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${SIM_LIVE_WIDTH}×${SIM_LIVE_HEIGHT} · Frame #${seq} · Next Shot #${simState.shotSeq + 1}`, w / 2, h / 2 + 24);

    // Bottom HUD exposure bar
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.fillRect(48, h - 96, w - 96, 48);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CANON EOS R6 II [SIM]   1/250   f/2.8   ISO 200   AF-SERVO', 68, h - 66);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`MODE: ${simState.failureMode.toUpperCase()}`, w - 68, h - 66);
    ctx.restore();

    const dataUrl = c.toDataURL('image/jpeg', 0.82);
    const comma = dataUrl.indexOf(',');
    return {
      base64: comma >= 0 ? dataUrl.slice(comma + 1) : '',
      contentType: 'image/jpeg'
    };
  }

  async function generateFullResTestJpegBlob(shotNumber, fileName) {
    if (typeof document === 'undefined') {
      return new Blob([`SIMULATED_FULL_RES_JPEG_${shotNumber}`], { type: 'image/jpeg' });
    }

    const canvas = document.createElement('canvas');
    canvas.width = SIM_FULL_WIDTH;
    canvas.height = SIM_FULL_HEIGHT;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    try {
      // Rich studio portrait backdrop palette varied per shot so retakes are visually unmistakable
      const palettes = [
        ['#f6efe2', '#e7d5bc', '#26211e', '#b77942'],
        ['#e8eff7', '#c8d9ee', '#162031', '#3b73b9'],
        ['#f7e9ef', '#ecc9d8', '#2f1924', '#c15c82'],
        ['#eaf2ea', '#cadcc9', '#1c2b21', '#4c7c59']
      ];
      const pal = palettes[shotNumber % palettes.length];

      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, pal[0]);
      bg.addColorStop(1, pal[1]);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft studio key-light gradient
      const key = ctx.createRadialGradient(w * 0.5, h * 0.42, 120, w * 0.5, h * 0.45, w * 0.52);
      key.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
      key.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = key;
      ctx.fillRect(0, 0, w, h);

      // Crisp studio frame border
      ctx.strokeStyle = pal[2];
      ctx.lineWidth = 14;
      ctx.strokeRect(90, 90, w - 180, h - 180);

      // Stylized photobooth subject silhouette + studio backdrop arch so test prints look like real portraits
      ctx.fillStyle = pal[3];
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(w * 0.34, h * 0.16, w * 0.32, h * 0.58, 360) : ctx.fillRect(w * 0.34, h * 0.16, w * 0.32, h * 0.58);
      ctx.fill();

      // Portrait figure silhouette inside arch
      ctx.fillStyle = pal[2];
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.38, 220, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.67, 360, 220, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Color & greyscale calibration bar on left side
      const swatches = ['#d62828', '#f77f00', '#fcbf49', '#2a9d8f', '#264653', '#8338ec', '#111111', '#ffffff'];
      swatches.forEach((hex, idx) => {
        ctx.fillStyle = hex;
        ctx.fillRect(150, 220 + idx * 140, 120, 120);
      });

      // Top metadata header
      ctx.fillStyle = pal[2];
      ctx.textAlign = 'center';
      ctx.font = 'bold 116px sans-serif';
      ctx.fillText(`MEMORY TAB · SHOT #${shotNumber}`, w / 2, 270);

      ctx.font = 'bold 58px monospace';
      ctx.fillText(`${fileName}  ·  ${SIM_FULL_WIDTH}×${SIM_FULL_HEIGHT} ORIGINAL DSLR JPEG`, w / 2, h - 220);
      ctx.font = '44px monospace';
      ctx.fillText(`${SIM_MODEL}  ·  50mm f/2.8  1/250s  ISO 200  ·  ${new Date().toISOString()}`, w / 2, h - 140);

      const blob = await new Promise((resolve, reject) => {
        if (typeof canvas.toBlob === 'function') {
          canvas.toBlob((b) => {
            if (b) resolve(b);
            else reject(new Error('Could not encode simulated JPEG blob.'));
          }, 'image/jpeg', 0.94);
        } else {
          resolve(new Blob([`SIMULATED_FULL_RES_JPEG_${shotNumber}`], { type: 'image/jpeg' }));
        }
      });
      return blob;
    } finally {
      // Immediately release 4000x2667 offscreen backing store
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  async function handleRequest(req) {
    const rawUrl = String((req && req.url) || '').trim();
    if (!isSimulatorUrl(rawUrl)) {
      throw new Error('Simulator received a non-simulator URL; aborting to protect real hardware traffic.');
    }

    const method = String((req && req.method) || 'GET').toUpperCase();
    const responseType = String((req && req.responseType) || 'json').toLowerCase();
    const parsedUrl = new URL(rawUrl);
    const path = parsedUrl.pathname;
    const mode = simState.failureMode;

    // 1. Connection / availability failures
    if (mode === FAILURE_MODES.CAMERA_UNAVAILABLE) {
      await sleep(90);
      throw new Error('Simulated failure: Canon camera unavailable (unreachable on local Wi-Fi).');
    }
    if (mode === FAILURE_MODES.CONNECTION_TIMEOUT) {
      await sleep(Math.min(Number(req && req.timeoutMs) || 1200, 900));
      throw new Error('Simulated failure: Camera timed out. Check Wi-Fi connection and confirm the Canon camera is awake.');
    }

    await sleep(35);

    // 2. GET /ccapi — API discovery
    if (path === '/ccapi' && method === 'GET') {
      return jsonResponse(200, {
        ver100: SIM_ENDPOINTS,
        ver110: SIM_ENDPOINTS
      });
    }

    // 3. GET /ccapi/{ver}/deviceinformation
    if (/^\/ccapi\/ver\d+\/deviceinformation$/.test(path) && method === 'GET') {
      simState.connected = true;
      return jsonResponse(200, {
        manufacturer: 'Canon Inc. (Simulated)',
        productname: SIM_MODEL,
        firmwareversion: SIM_FIRMWARE,
        serialnumber: 'SIM-CCAPI-0001',
        macaddress: '00:00:00:51:4D:01'
      });
    }

    // 4. POST /ccapi/{ver}/shooting/liveview
    if (/^\/ccapi\/ver\d+\/shooting\/liveview$/.test(path) && method === 'POST') {
      let bodyObj = {};
      try { bodyObj = req && req.body ? JSON.parse(req.body) : {}; } catch {}
      const size = String(bodyObj.liveviewsize || 'medium').toLowerCase();
      simState.liveViewSize = size;
      simState.liveViewActive = size !== 'off';
      return jsonResponse(200, {});
    }

    // 5. GET /ccapi/{ver}/shooting/liveview/flip
    if (/^\/ccapi\/ver\d+\/shooting\/liveview\/flip$/.test(path) && method === 'GET') {
      if (!simState.connected || !simState.liveViewActive) {
        return jsonResponse(503, { message: 'Live view is not active.' });
      }
      const frame = generateLiveViewBase64();
      return {
        ok: true,
        status: 200,
        contentType: frame.contentType,
        byteLength: frame.base64.length,
        text: '',
        base64: frame.base64,
        isBase64: true,
        isFile: false,
        fileToken: '',
        tempUrl: '',
        authRequired: false,
        error: ''
      };
    }

    // 6. GET /ccapi/{ver}/contents (storage list)
    if (/^\/ccapi\/ver\d+\/contents$/.test(path) && method === 'GET') {
      return jsonResponse(200, {
        url: ['/ccapi/ver100/contents/sd', '/ccapi/ver100/contents/cf']
      });
    }

    // 7. GET /ccapi/{ver}/contents/sd or /cf (folder list)
    if (/^\/ccapi\/ver\d+\/contents\/sd$/.test(path) && method === 'GET') {
      return jsonResponse(200, {
        url: [
          '/ccapi/ver100/contents/sd/100CANON',
          '/ccapi/ver100/contents/sd/101CANON'
        ]
      });
    }
    if (/^\/ccapi\/ver\d+\/contents\/cf$/.test(path) && method === 'GET') {
      return jsonResponse(200, { url: [] });
    }

    // 8. GET /ccapi/{ver}/contents/sd/{folder} (?kind=number or ?page=N)
    const folderMatch = path.match(/^\/ccapi\/ver\d+\/contents\/sd\/([^/]+)$/);
    if (folderMatch && method === 'GET') {
      const folderName = folderMatch[1];
      const list = simState.folders[folderName] || [];
      const kind = parsedUrl.searchParams.get('kind');
      const pageSize = 100;
      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (kind === 'number') {
        return jsonResponse(200, {
          contentsnumber: list.length,
          pagenumber: totalPages
        });
      }
      const page = Math.max(1, parseInt(parsedUrl.searchParams.get('page') || '1', 10) || 1);
      const start = (page - 1) * pageSize;
      return jsonResponse(200, {
        url: list.slice(start, start + pageSize)
      });
    }

    // 9. POST /ccapi/{ver}/shooting/control/shutterbutton (or /manual)
    if (/^\/ccapi\/ver\d+\/shooting\/control\/shutterbutton(\/manual)?$/.test(path) && method === 'POST') {
      if (!simState.connected) {
        return jsonResponse(503, { message: 'Simulated camera is not connected.' });
      }
      if (mode === FAILURE_MODES.SHUTTER_FAILURE) {
        return jsonResponse(503, { message: 'Simulated failure: Shutter release failed / device busy.' });
      }

      simState.shotSeq += 1;
      const shotNum = simState.shotSeq;
      const fileNum = String(shotNum).padStart(4, '0');
      const jpgName = `IMG_${fileNum}.JPG`;
      const jpgPath = `/ccapi/ver100/contents/sd/101CANON/${jpgName}`;
      const cr3Path = `/ccapi/ver100/contents/sd/101CANON/IMG_${fileNum}.CR3`;

      if (mode === FAILURE_MODES.INVALID_IMAGE) {
        simState.capturedBlobs.set(jpgPath, {
          blob: new Blob(['CORRUPT_SIMULATED_JPEG_BYTES'], { type: 'image/jpeg' }),
          invalid: true
        });
      } else if (mode === FAILURE_MODES.DISCONNECT_DURING_CAPTURE || mode === FAILURE_MODES.TRANSFER_FAILURE) {
        // Defer full JPEG creation since transfer will simulate failure/disconnect below
        simState.capturedBlobs.set(jpgPath, {
          blob: new Blob(['SIM_ABORTED_TRANSFER'], { type: 'image/jpeg' }),
          invalid: false
        });
      } else {
        const fullBlob = await generateFullResTestJpegBlob(shotNum, jpgName);
        simState.capturedBlobs.set(jpgPath, { blob: fullBlob, invalid: false });
      }

      simState.folders['101CANON'].push(jpgPath);
      // Emit CR3 first then JPG on subsequent poll to exercise RAW+JPEG discovery faithfully
      simState.rawPendingForShot = { cr3Path, jpgPath };
      return jsonResponse(200, {});
    }

    // 10. GET /ccapi/{ver}/event/polling
    if (/^\/ccapi\/ver\d+\/event\/polling$/.test(path) && method === 'GET') {
      if (simState.eventQueue.length) {
        const drained = simState.eventQueue.slice();
        simState.eventQueue = [];
        return jsonResponse(200, { addedcontents: drained });
      }
      if (simState.rawPendingForShot) {
        const pending = simState.rawPendingForShot;
        simState.rawPendingForShot = null;
        simState.eventQueue.push(pending.jpgPath);
        return jsonResponse(200, { addedcontents: [pending.cr3Path] });
      }
      return jsonResponse(200, { addedcontents: [] });
    }

    // 11. GET /ccapi/{ver}/contents/sd/{folder}/{file}.JPG
    if (/^\/ccapi\/ver\d+\/contents\/sd\/[^/]+\/[^/]+\.jpe?g$/i.test(path) && method === 'GET') {
      if (mode === FAILURE_MODES.TRANSFER_FAILURE) {
        await sleep(80);
        return jsonResponse(500, { message: 'Simulated failure: JPEG file transfer failed.' });
      }
      if (mode === FAILURE_MODES.DISCONNECT_DURING_CAPTURE || !simState.connected) {
        await sleep(60);
        simState.connected = false;
        simState.liveViewActive = false;
        throw new Error('Simulated failure: Camera disconnected during JPEG capture transfer.');
      }

      let stored = simState.capturedBlobs.get(path);
      if (!stored) {
        const fallbackBlob = await generateFullResTestJpegBlob(simState.shotSeq, path.split('/').pop() || 'IMG.JPG');
        stored = { blob: fallbackBlob, invalid: false };
      }

      if (responseType === 'file') {
        const token = `sim-file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        let tempUrl = '';
        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          tempUrl = URL.createObjectURL(stored.blob);
          simState.activeBlobTokens.set(token, tempUrl);
        }
        return {
          ok: true,
          status: 200,
          contentType: 'image/jpeg',
          byteLength: stored.blob.size || 0,
          text: '',
          base64: '',
          isBase64: false,
          isFile: true,
          fileToken: token,
          tempUrl,
          authRequired: false,
          error: ''
        };
      }

      return jsonResponse(200, { ok: true });
    }

    return jsonResponse(404, { message: `Simulated CCAPI endpoint not found: ${path}` });
  }

  window.MemoryTabCcapiSimulator = {
    SIM_BASE_URL,
    SIM_MODEL,
    SIM_FIRMWARE,
    SIM_LIVE_WIDTH,
    SIM_LIVE_HEIGHT,
    SIM_FULL_WIDTH,
    SIM_FULL_HEIGHT,
    FAILURE_MODES,
    SIM_FAILURE_LABELS,
    state: simState,
    isSimulatorUrl,
    setFailureMode,
    getFailureMode,
    releaseSimFile,
    reset,
    handleRequest
  };
})();
