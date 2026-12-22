/* =========================================================
   MEMORY TAB — AUDIO & VIDEO GUESTBOOK MODULE
   Self-contained IndexedDB persistence, MediaRecorder capture,
   live waveform meter, preview/retake, and organized ZIP export.
   Completely separate from photo prints and QR uploads.
   ========================================================= */

(function () {
  const GB_DB_NAME = 'memorytab_guestbook_v1';
  const GB_STORE = 'recordings';

  let gbDbPromise = null;
  let gbModeKind = 'video'; // 'video' | 'audio'
  let gbStream = null;
  let gbRawStream = null;
  let gbZoomCanvas = null;
  let gbZoomCtx = null;
  let gbZoomRaf = null;
  let gbSoftZoom = 1;
  let gbRecorder = null;
  let gbChunks = [];
  let gbMimeType = '';
  let gbRecordedBlob = null;
  let gbPreviewUrl = null;
  let gbRecordStartMs = 0;
  let gbElapsedSec = 0;
  let gbTimerInterval = null;
  let gbAudioCtx = null;
  let gbAnalyser = null;
  let gbAudioSource = null;
  let gbMeterRaf = null;
  let gbIsRecording = false;
  let gbIsSaving = false;
  let gbEntrySource = 'post-print'; // 'post-print' | 'standalone'
  let gbAdminTypeFilter = 'all';
  let gbAdminEventFilter = 'all';
  let gbAdminObjectUrls = [];

  const GB_ANIM_STYLES = ['editorial-luxury', 'modern-minimal', 'playful'];
  const GB_ANIM_STYLE_LABELS = {
    'editorial-luxury': 'Editorial Luxury',
    'modern-minimal': 'Modern Minimal',
    'playful': 'Playful'
  };
  const GB_MIC_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>';
  const GB_CAM_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10l5-3v10l-5-3z"/><circle cx="7.5" cy="10" r="1" fill="currentColor" stroke="none"/></svg>';

  /* ---------- Settings Helpers (single source of truth) ---------- */
  function deriveLegacyGbMode() {
    if (typeof config === 'undefined' || !config) return 'both';
    const m = config.guestbookMode;
    return (m === 'video' || m === 'audio' || m === 'both') ? m : 'both';
  }

  window.isGuestbookAudioEnabled = function () {
    if (typeof config === 'undefined' || !config) return true;
    if (typeof config.guestbookAudioEnabled === 'boolean') return config.guestbookAudioEnabled;
    if (config.guestbookEnabled === false) return false;
    return deriveLegacyGbMode() !== 'video';
  };

  window.isGuestbookVideoEnabled = function () {
    if (typeof config === 'undefined' || !config) return true;
    if (typeof config.guestbookVideoEnabled === 'boolean') return config.guestbookVideoEnabled;
    if (config.guestbookEnabled === false) return false;
    return deriveLegacyGbMode() !== 'audio';
  };

  function syncGuestbookLegacyFlags() {
    if (typeof config === 'undefined' || !config) return;
    const aud = isGuestbookAudioEnabled();
    const vid = isGuestbookVideoEnabled();
    config.guestbookAudioEnabled = aud;
    config.guestbookVideoEnabled = vid;
    config.guestbookEnabled = aud || vid;
    if (aud && vid) config.guestbookMode = 'both';
    else if (vid) config.guestbookMode = 'video';
    else if (aud) config.guestbookMode = 'audio';
  }
  window.syncGuestbookLegacyFlags = syncGuestbookLegacyFlags;

  window.isGuestbookEnabled = function () {
    return isGuestbookAudioEnabled() || isGuestbookVideoEnabled();
  };

  window.getGuestbookMode = function () {
    const aud = isGuestbookAudioEnabled();
    const vid = isGuestbookVideoEnabled();
    if (aud && vid) return 'both';
    if (vid) return 'video';
    if (aud) return 'audio';
    return deriveLegacyGbMode();
  };

  window.isGuestbookStandaloneEnabled = function () {
    if (typeof config === 'undefined' || !config) return true;
    return config.guestbookStandaloneEnabled !== false;
  };

  window.isGuestbookShowOnWelcome = function () {
    if (typeof config === 'undefined' || !config) return true;
    return config.guestbookShowOnWelcome !== false;
  };

  window.getGuestbookAnimationStyle = function () {
    const s = typeof config !== 'undefined' && config ? config.guestbookAnimationStyle : 'editorial-luxury';
    return GB_ANIM_STYLES.includes(s) ? s : 'editorial-luxury';
  };

  window.getGuestbookAnimationSpeed = function () {
    const sp = typeof config !== 'undefined' && config ? config.guestbookAnimationSpeed : 'normal';
    return sp === 'slow' ? 'slow' : 'normal';
  };

  window.isGuestbookAnimationsEnabled = function () {
    if (typeof config === 'undefined' || !config) return true;
    return config.guestbookAnimationsEnabled !== false;
  };

  window.prefersGuestbookReducedMotion = function () {
    try {
      return typeof window !== 'undefined'
        && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_) {
      return false;
    }
  };

  window.isGuestbookAnimationsActive = function () {
    return isGuestbookAnimationsEnabled() && !prefersGuestbookReducedMotion();
  };

  window.captureGuestbookExperienceSettings = function () {
    return {
      guestbookAudioEnabled: isGuestbookAudioEnabled(),
      guestbookVideoEnabled: isGuestbookVideoEnabled(),
      guestbookStandaloneEnabled: isGuestbookStandaloneEnabled(),
      guestbookShowOnWelcome: isGuestbookShowOnWelcome(),
      guestbookAnimationsEnabled: isGuestbookAnimationsEnabled(),
      guestbookAnimationStyle: getGuestbookAnimationStyle(),
      guestbookAnimationSpeed: getGuestbookAnimationSpeed(),
      guestbookMaxSeconds: getGuestbookMaxSeconds(),
      guestbookPromptTitle: typeof config !== 'undefined' && config ? String(config.guestbookPromptTitle || '') : '',
      guestbookPromptSub: typeof config !== 'undefined' && config ? String(config.guestbookPromptSub || '') : ''
    };
  };

  window.applyGuestbookExperienceSettings = function (snap) {
    if (typeof config === 'undefined' || !config || !snap || typeof snap !== 'object') return;
    if (typeof snap.guestbookAudioEnabled === 'boolean') config.guestbookAudioEnabled = snap.guestbookAudioEnabled;
    else if (typeof snap.guestbookEnabled === 'boolean' || typeof snap.guestbookMode === 'string') {
      const en = snap.guestbookEnabled !== false;
      const m = snap.guestbookMode || 'both';
      config.guestbookAudioEnabled = en && m !== 'video';
    }
    if (typeof snap.guestbookVideoEnabled === 'boolean') config.guestbookVideoEnabled = snap.guestbookVideoEnabled;
    else if (typeof snap.guestbookEnabled === 'boolean' || typeof snap.guestbookMode === 'string') {
      const en = snap.guestbookEnabled !== false;
      const m = snap.guestbookMode || 'both';
      config.guestbookVideoEnabled = en && m !== 'audio';
    }
    if (typeof snap.guestbookStandaloneEnabled === 'boolean') config.guestbookStandaloneEnabled = snap.guestbookStandaloneEnabled;
    if (typeof snap.guestbookShowOnWelcome === 'boolean') config.guestbookShowOnWelcome = snap.guestbookShowOnWelcome;
    if (typeof snap.guestbookAnimationsEnabled === 'boolean') config.guestbookAnimationsEnabled = snap.guestbookAnimationsEnabled;
    if (GB_ANIM_STYLES.includes(snap.guestbookAnimationStyle)) config.guestbookAnimationStyle = snap.guestbookAnimationStyle;
    if (snap.guestbookAnimationSpeed === 'slow' || snap.guestbookAnimationSpeed === 'normal') {
      config.guestbookAnimationSpeed = snap.guestbookAnimationSpeed;
    }
    if (Number.isFinite(Number(snap.guestbookMaxSeconds))) {
      config.guestbookMaxSeconds = Math.min(180, Math.max(10, parseInt(snap.guestbookMaxSeconds, 10)));
    }
    if (typeof snap.guestbookPromptTitle === 'string') config.guestbookPromptTitle = snap.guestbookPromptTitle;
    if (typeof snap.guestbookPromptSub === 'string') config.guestbookPromptSub = snap.guestbookPromptSub;
    syncGuestbookLegacyFlags();
    applyGuestbookAnimationAttrs();
    syncStyleGuestbookOptions();
  };

  window.shouldShowStyleGuestbookSection = function () {
    return isGuestbookStandaloneEnabled() && (isGuestbookAudioEnabled() || isGuestbookVideoEnabled());
  };

  window.applyGuestbookAnimationAttrs = function (override) {
    const enabled = override && typeof override.enabled === 'boolean' ? override.enabled : isGuestbookAnimationsEnabled();
    const active = enabled && !prefersGuestbookReducedMotion();
    const style = (override && GB_ANIM_STYLES.includes(override.style)) ? override.style : getGuestbookAnimationStyle();
    const speed = (override && (override.speed === 'slow' || override.speed === 'normal')) ? override.speed : getGuestbookAnimationSpeed();

    ['page-guestbook', 'page-style', 'gb-anim-preview-stage'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.setAttribute('data-gb-anim', active ? 'on' : 'off');
      el.setAttribute('data-gb-anim-style', style);
      el.setAttribute('data-gb-anim-speed', speed);
    });
    const tag = document.getElementById('gb-anim-preview-tag');
    if (tag) tag.textContent = GB_ANIM_STYLE_LABELS[style] || 'Editorial Luxury';
  };

  window.syncStyleGuestbookOptions = function (opts) {
    opts = opts || {};
    const aud = isGuestbookAudioEnabled();
    const vid = isGuestbookVideoEnabled();
    const show = isGuestbookStandaloneEnabled() && (aud || vid);
    const closed = typeof config !== 'undefined' && config && config.boothAcceptingGuests === false;

    const section = document.getElementById('style-gb-section');
    const grid = document.getElementById('style-gb-grid');
    const aBtn = document.getElementById('style-gb-audio-btn');
    const vBtn = document.getElementById('style-gb-video-btn');

    if (section) {
      section.hidden = !show;
      if (opts.animateEntrance) {
        section.classList.remove('gb-stage-enter');
        if (show && isGuestbookAnimationsActive()) {
          void section.offsetWidth;
          section.classList.add('gb-stage-enter');
        }
      }
    }
    if (grid) grid.classList.toggle('single-gb', (aud && !vid) || (!aud && vid));
    if (aBtn) { aBtn.hidden = !(show && aud); aBtn.disabled = closed; }
    if (vBtn) { vBtn.hidden = !(show && vid); vBtn.disabled = closed; }
    applyGuestbookAnimationAttrs();
  };

  window.syncWelcomeGuestbookButtons = function () {
    syncStyleGuestbookOptions();
  };

  window.getGuestbookMaxSeconds = function () {
    const raw = typeof config !== 'undefined' ? parseInt(config.guestbookMaxSeconds, 10) : 30;
    if (!Number.isFinite(raw)) return 30;
    return Math.min(180, Math.max(10, raw));
  };

  window.getGuestbookCameraZoom = function () {
    const raw = typeof config !== 'undefined' ? parseFloat(config.cameraZoom) : 1.5;
    if (!Number.isFinite(raw)) return 1.5;
    return Math.min(3, Math.max(1, raw));
  };

  function applyGuestbookVideoTransform(el, zoom, mirrored) {
    if (!el) return;
    const z = Math.max(1, Number(zoom) || 1);
    el.style.transformOrigin = 'center center';
    if (mirrored) {
      el.style.transform = z > 1 ? `scaleX(-1) scale(${z})` : 'scaleX(-1)';
    } else {
      el.style.transform = z > 1 ? `scale(${z})` : '';
    }
  }

  function syncGuestbookRotatedPreview() {
    const liveVid = document.getElementById('gb-live-video');
    if (!liveVid) return;
    const stage = liveVid.parentElement;
    const facing = (typeof config !== 'undefined' && config.cameraFacing === 'environment') ? 'environment' : 'user';
    const rotDeg = typeof cameraRotationDegrees === 'function' ? cameraRotationDegrees('builtin') : 0;
    const rotated = (rotDeg % 360) !== 0;

    if (rotated && gbZoomCanvas && stage) {
      if (gbZoomCanvas.parentElement !== stage) {
        stage.style.position = stage.style.position || 'relative';
        gbZoomCanvas.id = 'gb-rotated-preview';
        gbZoomCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;';
        stage.appendChild(gbZoomCanvas);
      }
      gbZoomCanvas.style.display = 'block';
      gbZoomCanvas.style.transform = facing === 'user' ? 'scaleX(-1)' : '';
      liveVid.style.opacity = '0';
    } else {
      const prev = document.getElementById('gb-rotated-preview');
      if (prev) prev.style.display = 'none';
      liveVid.style.opacity = '';
      applyGuestbookVideoTransform(liveVid, gbSoftZoom, facing === 'user');
    }
  }

  window.refreshGuestbookVideoOrientation = function () {
    if (!gbRawStream || gbModeKind !== 'video') return;
    syncGuestbookRotatedPreview();
  };

  async function tryApplyGuestbookHwZoom(stream, targetZoom) {
    let hw = 1;
    try {
      const track = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
      const caps = track && track.getCapabilities ? track.getCapabilities() : {};
      if (caps && caps.zoom && targetZoom > 1) {
        const z = Math.min(caps.zoom.max, Math.max(caps.zoom.min, targetZoom));
        await track.applyConstraints({ advanced: [{ zoom: z }] });
        const st = track.getSettings ? track.getSettings() : {};
        hw = st.zoom || z;
      }
    } catch (_) {
      hw = 1;
    }
    return Math.max(1, Number(hw) || 1);
  }

  function currentEventLabel() {
    if (typeof config === 'undefined') return 'Memory Tab';
    const printName = (config.printEventName || '').trim();
    const eventTitle = (config.eventTitle || '').trim();
    return printName || eventTitle || 'Memory Tab';
  }

  function slugify(str) {
    return String(str || 'memory-tab')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42) || 'memory-tab';
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function formatBytes(bytes) {
    const b = Math.max(0, Number(bytes) || 0);
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  }

  function dateStampParts(d) {
    const dt = d instanceof Date ? d : new Date(d || Date.now());
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    const timeStr = `${pad(dt.getHours())}-${pad(dt.getMinutes())}-${pad(dt.getSeconds())}`;
    const displayTime = dt.toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit'
    });
    return { dateStr, timeStr, displayTime, iso: dt.toISOString() };
  }

  function extensionForMime(mime, kind) {
    const m = String(mime || '').toLowerCase();
    if (m.includes('mp4') || m.includes('aac') || m.includes('m4a')) {
      return kind === 'audio' ? 'm4a' : 'mp4';
    }
    if (m.includes('ogg')) return 'ogg';
    if (m.includes('wav')) return 'wav';
    if (m.includes('webm')) return 'webm';
    return kind === 'audio' ? 'webm' : 'webm';
  }

  function pickRecorderMime(kind) {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
      return '';
    }
    const candidates = kind === 'video'
      ? [
          'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
          'video/mp4;codecs=h264,aac',
          'video/mp4',
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm;codecs=h264,opus',
          'video/webm'
        ]
      : [
          'audio/mp4;codecs=mp4a.40.2',
          'audio/mp4',
          'audio/webm;codecs=opus',
          'audio/webm',
          'audio/ogg;codecs=opus'
        ];
    for (const type of candidates) {
      try {
        if (MediaRecorder.isTypeSupported(type)) return type;
      } catch (_) {}
    }
    return '';
  }

  /* ---------- IndexedDB Persistence ---------- */
  function openGuestbookDb() {
    if (!gbDbPromise) {
      gbDbPromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
          reject(new Error('IndexedDB is unavailable on this browser.'));
          return;
        }
        const req = indexedDB.open(GB_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(GB_STORE)) {
            const store = db.createObjectStore(GB_STORE, { keyPath: 'id' });
            store.createIndex('createdAt', 'createdAt', { unique: false });
            store.createIndex('eventSlug', 'eventSlug', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Could not open guestbook storage.'));
      });
    }
    return gbDbPromise;
  }

  async function dbPutRecording(record) {
    const db = await openGuestbookDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GB_STORE, 'readwrite');
      tx.objectStore(GB_STORE).put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error || new Error('Failed to save recording.'));
      tx.onabort = () => reject(tx.error || new Error('Recording save aborted.'));
    });
  }

  function isGuestbookRecordRecycled(rec) {
    return !!(rec && rec.recycledForEventId);
  }

  function currentActiveEventId() {
    if (typeof config === 'undefined' || !config) return '';
    return String(config.activeEventPresetId || '').trim();
  }

  function doesGuestbookRecordBelongToEvent(rec, preset, allPresets) {
    if (!rec || !preset || !preset.id) return false;
    if (rec.eventId) return rec.eventId === preset.id;
    const presetList = Array.isArray(allPresets)
      ? allPresets
      : (typeof config !== 'undefined' && Array.isArray(config.eventPresets) ? config.eventPresets : []);
    const s = preset.settings || {};
    const names = [preset.name, s.printEventName, s.eventTitle]
      .map(v => String(v || '').trim().toLowerCase())
      .filter(Boolean);
    const slugs = names.map(v => slugify(v)).filter(Boolean);
    const recSlug = String(rec.eventSlug || '').trim().toLowerCase();
    const recName = String(rec.eventName || '').trim().toLowerCase();
    const matchesTarget = (recSlug && slugs.includes(recSlug)) || (recName && names.includes(recName));
    if (!matchesTarget) return false;

    let matchingPresets = 0;
    for (let i = 0; i < presetList.length; i++) {
      const p = presetList[i];
      if (!p || !p.id) continue;
      const ps = p.settings || {};
      const pNames = [p.name, ps.printEventName, ps.eventTitle]
        .map(v => String(v || '').trim().toLowerCase())
        .filter(Boolean);
      const pSlugs = pNames.map(v => slugify(v)).filter(Boolean);
      if ((recSlug && pSlugs.includes(recSlug)) || (recName && pNames.includes(recName))) {
        matchingPresets++;
      }
    }
    return matchingPresets <= 1;
  }

  async function dbGetAllRecordingsRaw() {
    try {
      const db = await openGuestbookDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(GB_STORE, 'readonly');
        const req = tx.objectStore(GB_STORE).getAll();
        req.onsuccess = () => {
          const list = Array.isArray(req.result) ? req.result : [];
          list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(list);
        };
        req.onerror = () => reject(req.error || new Error('Could not read guestbook recordings.'));
      });
    } catch (e) {
      console.warn('Guestbook DB read warning:', e);
      return [];
    }
  }

  async function dbGetAllRecordings() {
    const raw = await dbGetAllRecordingsRaw();
    return raw.filter(r => !isGuestbookRecordRecycled(r));
  }

  async function dbDeleteRecording(id) {
    const db = await openGuestbookDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GB_STORE, 'readwrite');
      tx.objectStore(GB_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Failed to delete recording.'));
    });
  }

  async function dbClearRecordings() {
    const db = await openGuestbookDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GB_STORE, 'readwrite');
      tx.objectStore(GB_STORE).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Failed to clear guestbook recordings.'));
    });
  }

  window.MemoryTabGuestbookEventApi = {
    doesRecordBelongToEvent: doesGuestbookRecordBelongToEvent,
    async inspectEvent(preset, allPresets) {
      const raw = await dbGetAllRecordingsRaw();
      const nowMs = Date.now();
      let total = 0;
      let videos = 0;
      let audios = 0;
      let recycledCount = 0;
      let recycledAt = 0;
      let recycleExpiresAt = 0;

      for (let i = 0; i < raw.length; i++) {
        const rec = raw[i];
        if (rec.recycledForEventId === preset.id) {
          if (rec.recycleExpiresAt && rec.recycleExpiresAt < nowMs) continue;
          recycledCount++;
          if (!recycledAt || (rec.recycledAt && rec.recycledAt > recycledAt)) recycledAt = rec.recycledAt || 0;
          if (!recycleExpiresAt || (rec.recycleExpiresAt && rec.recycleExpiresAt > recycleExpiresAt)) {
            recycleExpiresAt = rec.recycleExpiresAt || 0;
          }
          continue;
        }
        if (isGuestbookRecordRecycled(rec)) continue;
        if (doesGuestbookRecordBelongToEvent(rec, preset, allPresets)) {
          total++;
          if (rec.kind === 'video') videos++;
          else audios++;
        }
      }
      return { total, videos, audios, recycledCount, recycledAt, recycleExpiresAt };
    },
    async clearEventRecordings(preset, allPresets, opts) {
      const raw = await dbGetAllRecordingsRaw();
      const permanent = !!(opts && opts.permanent);
      const retentionDays = Math.max(1, Number((opts && opts.retentionDays) || 7));
      const nowMs = Date.now();
      const expiresMs = nowMs + retentionDays * 86400000;
      let cleared = 0;

      for (let i = 0; i < raw.length; i++) {
        const rec = raw[i];
        if (isGuestbookRecordRecycled(rec)) {
          if (rec.recycledForEventId === preset.id && permanent) {
            await dbDeleteRecording(rec.id);
          }
          continue;
        }
        if (!doesGuestbookRecordBelongToEvent(rec, preset, allPresets)) continue;
        if (permanent) {
          await dbDeleteRecording(rec.id);
        } else {
          const marked = Object.assign({}, rec, {
            recycledForEventId: preset.id,
            recycledAt: nowMs,
            recycleExpiresAt: expiresMs
          });
          await dbPutRecording(marked);
        }
        cleared++;
      }
      if (typeof window.renderGuestbookAdmin === 'function') {
        try { await window.renderGuestbookAdmin(); } catch (_) {}
      }
      return { cleared, permanent };
    },
    async restoreEventRecordings(presetId) {
      if (!presetId) return 0;
      const raw = await dbGetAllRecordingsRaw();
      let restored = 0;
      for (let i = 0; i < raw.length; i++) {
        const rec = raw[i];
        if (rec.recycledForEventId === presetId) {
          const clean = Object.assign({}, rec);
          delete clean.recycledForEventId;
          delete clean.recycledAt;
          delete clean.recycleExpiresAt;
          await dbPutRecording(clean);
          restored++;
        }
      }
      if (typeof window.renderGuestbookAdmin === 'function') {
        try { await window.renderGuestbookAdmin(); } catch (_) {}
      }
      return restored;
    },
    async purgeRecycledEventRecordings(presetId) {
      if (!presetId) return 0;
      const raw = await dbGetAllRecordingsRaw();
      let purged = 0;
      for (let i = 0; i < raw.length; i++) {
        const rec = raw[i];
        if (rec.recycledForEventId === presetId) {
          await dbDeleteRecording(rec.id);
          purged++;
        }
      }
      if (typeof window.renderGuestbookAdmin === 'function') {
        try { await window.renderGuestbookAdmin(); } catch (_) {}
      }
      return purged;
    }
  };

  /* ---------- Stream, Audio Meter & Preview Cleanup ---------- */
  function stopMeterAndAudioCtx() {
    if (gbMeterRaf) {
      cancelAnimationFrame(gbMeterRaf);
      gbMeterRaf = null;
    }
    if (gbAudioSource) {
      try { gbAudioSource.disconnect(); } catch (_) {}
      gbAudioSource = null;
    }
    if (gbAnalyser) {
      try { gbAnalyser.disconnect(); } catch (_) {}
      gbAnalyser = null;
    }
    if (gbAudioCtx) {
      try { gbAudioCtx.close(); } catch (_) {}
      gbAudioCtx = null;
    }
    const meterFill = document.getElementById('gb-mic-meter-fill');
    if (meterFill) meterFill.style.width = '0%';
    const heroMic = document.getElementById('gb-audio-mic-hero');
    if (heroMic) {
      heroMic.style.setProperty('--gb-mic-level', '0');
      heroMic.classList.remove('is-hearing');
    }
  }

  function stopZoomRenderLoop() {
    if (gbZoomRaf) {
      cancelAnimationFrame(gbZoomRaf);
      gbZoomRaf = null;
    }
    if (gbZoomCanvas) {
      try {
        gbZoomCanvas.width = 0;
        gbZoomCanvas.height = 0;
      } catch (_) {}
    }
    gbZoomCanvas = null;
    gbZoomCtx = null;
    gbSoftZoom = 1;
  }

  function stopLiveStream() {
    stopMeterAndAudioCtx();
    stopZoomRenderLoop();
    if (gbStream) {
      gbStream.getTracks().forEach(track => {
        try { track.stop(); } catch (_) {}
      });
      gbStream = null;
    }
    if (gbRawStream) {
      gbRawStream.getTracks().forEach(track => {
        try { track.stop(); } catch (_) {}
      });
      gbRawStream = null;
    }
    const prevCanvas = document.getElementById('gb-rotated-preview');
    if (prevCanvas && prevCanvas.parentElement) {
      prevCanvas.parentElement.removeChild(prevCanvas);
    }
    const liveVid = document.getElementById('gb-live-video');
    if (liveVid) {
      liveVid.srcObject = null;
      liveVid.style.transform = '';
      liveVid.style.opacity = '';
    }
  }

  function clearTimerInterval() {
    if (gbTimerInterval) {
      clearInterval(gbTimerInterval);
      gbTimerInterval = null;
    }
  }

  function revokePreviewUrl() {
    if (gbPreviewUrl) {
      URL.revokeObjectURL(gbPreviewUrl);
      gbPreviewUrl = null;
    }
    const pvVid = document.getElementById('gb-preview-video');
    if (pvVid) {
      try { pvVid.pause(); } catch (_) {}
      pvVid.removeAttribute('src');
      pvVid.load();
    }
    const pvAud = document.getElementById('gb-preview-audio');
    if (pvAud) {
      try { pvAud.pause(); } catch (_) {}
      pvAud.removeAttribute('src');
      pvAud.load();
    }
  }

  window.cleanupGuestbookSession = function () {
    clearTimerInterval();
    if (gbRecorder && gbRecorder.state !== 'inactive') {
      try {
        gbRecorder.ondataavailable = null;
        gbRecorder.onstop = null;
        gbRecorder.stop();
      } catch (_) {}
    }
    gbRecorder = null;
    gbIsRecording = false;
    gbChunks = [];
    gbRecordedBlob = null;
    stopLiveStream();
    revokePreviewUrl();
    if (typeof releaseIdle === 'function') releaseIdle('guestbook-rec');
  };

  /* ---------- Guest Stage Switching ---------- */
  function setGuestbookStage(stageName) {
    ['prompt', 'record', 'preview'].forEach(name => {
      const el = document.getElementById('gb-stage-' + name);
      if (!el) return;
      const show = (name === stageName);
      el.hidden = !show;
      if (show) {
        el.classList.remove('gb-stage-enter');
        if (isGuestbookAnimationsActive()) {
          void el.offsetWidth;
          el.classList.add('gb-stage-enter');
        }
      }
    });
    const saveStatus = document.getElementById('gb-save-status');
    if (saveStatus && stageName !== 'preview') {
      saveStatus.hidden = true;
      saveStatus.textContent = '';
      saveStatus.className = 'gb-save-status';
    }
  }

  function syncExitButtonLabels() {
    const isStandalone = gbEntrySource === 'standalone';
    const skipBtn = document.getElementById('gb-skip-btn');
    const recCancelBtn = document.getElementById('gb-record-cancel-btn');
    const prevCancelBtn = document.getElementById('gb-preview-cancel-btn');
    const permExitBtn = document.getElementById('gb-perm-exit-btn');
    const backChoiceBtn = document.getElementById('gb-back-choice-btn');

    if (skipBtn) skipBtn.textContent = isStandalone ? 'Back to Style Selection' : (typeof t === 'function' ? t('gb.skip') : 'No thanks, continue to QR');
    if (recCancelBtn) recCancelBtn.textContent = isStandalone ? 'Back to Styles' : (typeof t === 'function' ? t('gb.cancel') : 'Cancel');
    if (prevCancelBtn) prevCancelBtn.textContent = isStandalone ? 'Discard & Back' : (typeof t === 'function' ? t('gb.cancel') : 'Cancel');
    if (permExitBtn) permExitBtn.textContent = isStandalone ? 'Back to Style Selection' : 'Skip to QR';
    if (backChoiceBtn) {
      const canSwitch = isGuestbookAudioEnabled() && isGuestbookVideoEnabled();
      backChoiceBtn.hidden = isStandalone && !canSwitch;
      backChoiceBtn.textContent = isStandalone ? 'Switch Mode' : (typeof t === 'function' ? t('gb.backChoices') : 'Change Option');
    }
  }

  function updatePromptView() {
    const aud = isGuestbookAudioEnabled();
    const vid = isGuestbookVideoEnabled();
    const mode = getGuestbookMode();
    const maxSec = getGuestbookMaxSeconds();
    const titleEl = document.getElementById('gb-prompt-title');
    const subEl = document.getElementById('gb-prompt-sub');
    const customTitle = typeof config !== 'undefined' ? (config.guestbookPromptTitle || '').trim() : '';
    const customSub = typeof config !== 'undefined' ? (config.guestbookPromptSub || '').trim() : '';

    if (titleEl) {
      titleEl.textContent = customTitle || `Leave a greeting for ${currentEventLabel()}`;
    }
    if (subEl) {
      if (customSub) {
        subEl.textContent = customSub;
      } else if (gbEntrySource === 'standalone') {
        subEl.textContent = 'No photos needed! Leave a quick voice or video greeting for the host.';
      } else {
        subEl.textContent = typeof t === 'function'
          ? t('gb.promptSub')
          : 'Your print is on its way. Would you like to leave a short greeting for the host?';
      }
    }

    const vidBtn = document.getElementById('gb-choose-video');
    const audBtn = document.getElementById('gb-choose-audio');
    const choicesWrap = document.getElementById('gb-choice-grid');
    if (vidBtn) vidBtn.hidden = !vid;
    if (audBtn) audBtn.hidden = !aud;
    if (choicesWrap) choicesWrap.classList.toggle('single-choice', !(aud && vid) || mode !== 'both');

    const vidDur = document.getElementById('gb-video-limit-label');
    const audDur = document.getElementById('gb-audio-limit-label');
    if (vidDur) vidDur.textContent = `Up to ${maxSec}s · Camera & Mic`;
    if (audDur) audDur.textContent = `Up to ${maxSec}s · Voice Note`;
    syncExitButtonLabels();
    applyGuestbookAnimationAttrs();
  }

  window.getGuestbookEntrySource = function () {
    return gbEntrySource;
  };

  window.openStandaloneGuestbook = function (kind) {
    if (typeof config !== 'undefined' && config && config.boothAcceptingGuests === false) {
      if (typeof showToast === 'function') showToast('This event has ended and is no longer accepting new guest sessions.');
      return false;
    }
    if (!isGuestbookStandaloneEnabled()) {
      if (typeof showToast === 'function') showToast('Standalone Guestbook is currently turned off.');
      return false;
    }
    const want = (kind === 'audio' || kind === 'video') ? kind : '';
    if (want === 'audio' && !isGuestbookAudioEnabled()) {
      if (typeof showToast === 'function') showToast('Audio Guestbook is currently turned off.');
      return false;
    }
    if (want === 'video' && !isGuestbookVideoEnabled()) {
      if (typeof showToast === 'function') showToast('Video Guestbook is currently turned off.');
      return false;
    }
    if (!isGuestbookEnabled()) {
      if (typeof showToast === 'function') showToast('Guestbook is currently disabled.');
      return false;
    }
    goToGuestbookPage({ source: 'standalone', kind: want });
    return true;
  };

  window.goToGuestbookPage = function (opts) {
    opts = opts || {};
    gbEntrySource = opts.source === 'standalone' ? 'standalone' : 'post-print';
    gbIsSaving = false;
    cleanupGuestbookSession();
    if (typeof stopWebcam === 'function') stopWebcam();
    if (gbEntrySource === 'post-print' && typeof consumeActiveUnlockToken === 'function') {
      consumeActiveUnlockToken();
    }
    applyGuestbookAnimationAttrs();
    updatePromptView();
    if (typeof showStep === 'function') showStep('guestbook');

    const chosenKind = (opts.kind === 'audio' && isGuestbookAudioEnabled())
      ? 'audio'
      : ((opts.kind === 'video' && isGuestbookVideoEnabled()) ? 'video' : '');

    if (chosenKind) {
      startGuestbookCapture(chosenKind);
    } else if (isGuestbookAudioEnabled() && !isGuestbookVideoEnabled()) {
      setGuestbookStage('prompt');
    } else if (!isGuestbookAudioEnabled() && isGuestbookVideoEnabled()) {
      setGuestbookStage('prompt');
    } else {
      setGuestbookStage('prompt');
    }
  };

  function returnAfterStandaloneGuestbook() {
    if (typeof goToStylePage === 'function') {
      goToStylePage({ forceShow: true });
      return;
    }
    if (typeof showStep === 'function') {
      syncStyleGuestbookOptions({ animateEntrance: true });
      showStep('style');
      return;
    }
    if (typeof goToStartPage === 'function') goToStartPage();
  }

  window.exitGuestbook = function () {
    const src = gbEntrySource;
    cleanupGuestbookSession();
    if (src === 'standalone') {
      returnAfterStandaloneGuestbook();
      return;
    }
    if (typeof goToQrPage === 'function') goToQrPage();
  };

  window.skipGuestbookToQr = function () {
    exitGuestbook();
  };

  /* ---------- Audio Waveform & Level Meter ---------- */
  function startAudioVisualizer(stream, isAudioMode) {
    stopMeterAndAudioCtx();
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      gbAudioCtx = new AudioContextClass();
      if (gbAudioCtx.state === 'suspended') {
        gbAudioCtx.resume().catch(() => {});
      }
      gbAnalyser = gbAudioCtx.createAnalyser();
      gbAnalyser.fftSize = 64;
      gbAnalyser.smoothingTimeConstant = 0.78;
      gbAudioSource = gbAudioCtx.createMediaStreamSource(stream);
      gbAudioSource.connect(gbAnalyser);

      const data = new Uint8Array(gbAnalyser.frequencyBinCount);
      const meterFill = document.getElementById('gb-mic-meter-fill');
      const waveCanvas = document.getElementById('gb-audio-wave');
      const accentColor = getComputedStyle(document.documentElement).getPropertyValue('--accent-color').trim() || '#28231F';

      const draw = () => {
        if (!gbAnalyser) return;
        gbAnalyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = data.length ? sum / data.length : 0;
        const pct = Math.min(100, Math.round((avg / 128) * 100));
        if (meterFill) meterFill.style.width = pct + '%';

        if (isAudioMode) {
          const heroMic = document.getElementById('gb-audio-mic-hero');
          if (heroMic) {
            const norm = Math.min(1, avg / 110);
            heroMic.style.setProperty('--gb-mic-level', norm.toFixed(3));
            heroMic.classList.toggle('is-hearing', norm > 0.08);
          }
        }

        if (isAudioMode && waveCanvas) {
          const ctx = waveCanvas.getContext('2d');
          const w = waveCanvas.width;
          const h = waveCanvas.height;
          ctx.clearRect(0, 0, w, h);
          const bars = 28;
          const gap = 8;
          const barW = Math.max(4, Math.floor((w - gap * (bars - 1)) / bars));
          const startX = Math.floor((w - (barW * bars + gap * (bars - 1))) / 2);
          for (let i = 0; i < bars; i++) {
            const idx = Math.min(data.length - 1, Math.floor((i / bars) * (data.length * 0.75)));
            const amp = data[idx] / 255;
            const barH = Math.max(10, Math.round(amp * (h * 0.78)));
            const x = startX + i * (barW + gap);
            const y = Math.round((h - barH) / 2);
            ctx.fillStyle = gbIsRecording ? '#d9483b' : accentColor;
            ctx.globalAlpha = gbIsRecording ? (0.45 + amp * 0.55) : (0.28 + amp * 0.6);
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(x, y, barW, barH, Math.floor(barW / 2));
            } else {
              ctx.rect(x, y, barW, barH);
            }
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        gbMeterRaf = requestAnimationFrame(draw);
      };
      draw();
    } catch (e) {
      console.warn('Audio meter unavailable:', e);
    }
  }

  /* ---------- Permissions & Stream Opening ---------- */
  function setPermissionBanner(message, canFallbackAudio) {
    const box = document.getElementById('gb-perm-error');
    const text = document.getElementById('gb-perm-error-text');
    const audioFallbackBtn = document.getElementById('gb-perm-audio-fallback');
    if (!box || !text) return;
    if (!message) {
      box.hidden = true;
      text.textContent = '';
      if (audioFallbackBtn) audioFallbackBtn.hidden = true;
      return;
    }
    text.textContent = message;
    if (audioFallbackBtn) {
      audioFallbackBtn.hidden = !(canFallbackAudio && isGuestbookAudioEnabled());
    }
    box.hidden = false;
  }

  function updateRecordUiState(recording) {
    const maxSec = getGuestbookMaxSeconds();
    const recBtn = document.getElementById('gb-record-btn');
    const stopBtn = document.getElementById('gb-stop-btn');
    const backBtn = document.getElementById('gb-back-choice-btn');
    const badge = document.getElementById('gb-rec-indicator');
    const timerEl = document.getElementById('gb-timer-text');
    const progressEl = document.getElementById('gb-timer-fill');
    const statusEl = document.getElementById('gb-record-status');
    const heroMic = document.getElementById('gb-audio-mic-hero');
    const audStage = document.getElementById('gb-audio-stage');
    const vidStage = document.getElementById('gb-video-stage');
    const vidPill = document.getElementById('gb-video-rec-pill');

    if (recBtn) recBtn.hidden = !!recording;
    if (stopBtn) stopBtn.hidden = !recording;
    if (backBtn) backBtn.disabled = !!recording;
    if (badge) badge.classList.toggle('recording', !!recording);
    if (heroMic) heroMic.classList.toggle('is-recording', !!recording);
    if (audStage) audStage.classList.toggle('is-recording', !!recording);
    if (vidStage) vidStage.classList.toggle('is-recording', !!recording);
    if (vidPill) vidPill.hidden = !recording;
    if (!recording) {
      gbElapsedSec = 0;
      if (timerEl) timerEl.textContent = `00:00 / ${formatDuration(maxSec)}`;
      if (progressEl) progressEl.style.width = '0%';
      if (statusEl) {
        statusEl.textContent = gbModeKind === 'video'
          ? 'Camera & microphone ready. Press Start Recording when you are ready.'
          : 'Microphone ready. Press Start Recording and speak clearly.';
      }
    } else if (statusEl) {
      statusEl.textContent = 'Recording your greeting… tap Stop & Preview anytime.';
    }
  }

  window.startGuestbookCapture = async function (kind) {
    gbModeKind = (kind === 'audio') ? 'audio' : 'video';
    if (gbModeKind === 'audio' && !isGuestbookAudioEnabled()) {
      setPermissionBanner('Audio Guestbook is currently turned off.', false);
      return;
    }
    if (gbModeKind === 'video' && !isGuestbookVideoEnabled()) {
      setPermissionBanner('Video Guestbook is currently turned off.', false);
      return;
    }
    cleanupGuestbookSession();
    applyGuestbookAnimationAttrs();
    setGuestbookStage('record');
    setPermissionBanner(null, false);
    syncExitButtonLabels();

    const isVideo = gbModeKind === 'video';
    const stageTitle = document.getElementById('gb-record-title');
    if (stageTitle) {
      stageTitle.textContent = isVideo ? 'Record Video Greeting' : 'Record Audio Greeting';
    }
    const stageIcon = document.getElementById('gb-stage-icon');
    if (stageIcon) {
      stageIcon.innerHTML = isVideo ? GB_CAM_SVG : GB_MIC_SVG;
      stageIcon.className = 'gb-stage-icon ' + (isVideo ? 'is-video' : 'is-audio');
    }
    const videoBox = document.getElementById('gb-video-stage');
    const audioBox = document.getElementById('gb-audio-stage');
    if (videoBox) videoBox.hidden = !isVideo;
    if (audioBox) audioBox.hidden = isVideo;

    const recBtn = document.getElementById('gb-record-btn');
    if (recBtn) recBtn.disabled = true;
    const statusEl = document.getElementById('gb-record-status');
    if (statusEl) {
      statusEl.textContent = isVideo
        ? 'Requesting camera and microphone permission…'
        : 'Requesting microphone permission…';
    }
    updateRecordUiState(false);
    if (statusEl) {
      statusEl.textContent = isVideo
        ? 'Requesting camera and microphone permission…'
        : 'Requesting microphone permission…';
    }

    if (typeof holdIdle === 'function') holdIdle('guestbook-rec');

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('This browser does not support camera or microphone recording.');
      }

      if (isVideo && window.booth && typeof window.booth.startCamera === 'function') {
        try { await window.booth.startCamera(); } catch (_) {}
      }
      if (window.booth && typeof window.booth.startMicrophone === 'function') {
        try { await window.booth.startMicrophone(); } catch (_) {}
      }

      const facing = (typeof config !== 'undefined' && config.cameraFacing === 'environment') ? 'environment' : 'user';
      const attempts = isVideo
        ? [
            { video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: { echoCancellation: true, noiseSuppression: true } },
            { video: { facingMode: facing }, audio: true },
            { video: true, audio: true }
          ]
        : [
            { audio: { echoCancellation: true, noiseSuppression: true } },
            { audio: true }
          ];

      let stream = null;
      let lastErr = null;
      for (const constraints of attempts) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (!stream) throw lastErr || new Error('Permission was denied.');
      gbRawStream = stream;
      gbStream = stream;

      if (isVideo) {
        const targetZoom = getGuestbookCameraZoom();
        const hwZoom = await tryApplyGuestbookHwZoom(stream, targetZoom);
        gbSoftZoom = Math.max(1, targetZoom / hwZoom);
        const liveVid = document.getElementById('gb-live-video');
        if (liveVid) {
          liveVid.srcObject = stream;
          liveVid.classList.toggle('mirrored', facing === 'user');
          applyGuestbookVideoTransform(liveVid, gbSoftZoom, facing === 'user');
          if (liveVid.play) liveVid.play().catch(() => {});
        }

        const rotDeg = typeof cameraRotationDegrees === 'function' ? cameraRotationDegrees('builtin') : 0;
        const needsCanvasStream = (gbSoftZoom > 1.01 || (rotDeg % 360) !== 0)
          && liveVid
          && typeof HTMLCanvasElement !== 'undefined'
          && typeof HTMLCanvasElement.prototype.captureStream === 'function';

        if (needsCanvasStream) {
          gbZoomCanvas = document.createElement('canvas');
          gbZoomCanvas.width = 960;
          gbZoomCanvas.height = 720;
          gbZoomCtx = gbZoomCanvas.getContext('2d');

          const drawZoomFrame = () => {
            if (!gbZoomCtx || !liveVid || liveVid.readyState < 2) return;
            const vw = liveVid.videoWidth || 640;
            const vh = liveVid.videoHeight || 480;
            const rot = typeof cameraRotationDegrees === 'function' ? cameraRotationDegrees('builtin') : 0;
            const swap = Math.abs(rot % 180) === 90;
            const cw = swap ? vh : vw;
            const ch = swap ? vw : vh;
            const outW = gbZoomCanvas.width;
            const outH = gbZoomCanvas.height;
            const outAspect = outW / outH;
            let sw, sh;
            if (cw / ch > outAspect) { sh = ch; sw = ch * outAspect; }
            else { sw = cw; sh = cw / outAspect; }
            const z = Math.max(1, gbSoftZoom || 1);
            sw /= z;
            sh /= z;
            const sx = (cw - sw) / 2;
            const sy = (ch - sh) / 2;

            gbZoomCtx.save();
            gbZoomCtx.clearRect(0, 0, outW, outH);
            gbZoomCtx.scale(outW / sw, outH / sh);
            gbZoomCtx.translate(-sx, -sy);
            gbZoomCtx.translate(cw / 2, ch / 2);
            if (rot) gbZoomCtx.rotate(rot * Math.PI / 180);
            gbZoomCtx.translate(-vw / 2, -vh / 2);
            gbZoomCtx.drawImage(liveVid, 0, 0, vw, vh);
            gbZoomCtx.restore();
          };

          const pump = () => {
            if (!gbZoomCanvas || !gbRawStream) return;
            drawZoomFrame();
            gbZoomRaf = requestAnimationFrame(pump);
          };
          drawZoomFrame();
          gbZoomRaf = requestAnimationFrame(pump);
          syncGuestbookRotatedPreview();

          try {
            const canvasStream = gbZoomCanvas.captureStream(30);
            const compositeTracks = [
              ...canvasStream.getVideoTracks(),
              ...stream.getAudioTracks()
            ];
            if (compositeTracks.some(tr => tr.kind === 'video')) {
              gbStream = new MediaStream(compositeTracks);
            }
          } catch (capErr) {
            console.warn('Guestbook canvas zoom fallback:', capErr);
            stopZoomRenderLoop();
            gbStream = stream;
            syncGuestbookRotatedPreview();
          }
        }
      }

      startAudioVisualizer(stream, !isVideo);
      if (recBtn) recBtn.disabled = false;
      updateRecordUiState(false);
    } catch (err) {
      console.warn('Guestbook permission/stream error:', err);
      const name = err && err.name ? err.name : '';
      let msg = 'Could not access your microphone.';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        msg = isVideo
          ? 'Camera and microphone access were blocked. Please allow access in your browser or device Settings and tap Retry.'
          : 'Microphone access was blocked. Please allow microphone access in your browser or device Settings and tap Retry.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        msg = isVideo
          ? 'No working camera or microphone was found on this device.'
          : 'No working microphone was found on this device.';
      } else if (err && err.message) {
        msg = err.message;
      }
      if (statusEl) statusEl.textContent = 'Permission required before recording.';
      setPermissionBanner(msg, isVideo);
    }
  };

  window.retryGuestbookPermissions = function () {
    startGuestbookCapture(gbModeKind);
  };

  window.beginGuestbookRecording = function () {
    if (!gbStream) {
      retryGuestbookPermissions();
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setPermissionBanner('Recording is not supported in this browser version.', false);
      return;
    }

    gbChunks = [];
    gbRecordedBlob = null;
    gbMimeType = pickRecorderMime(gbModeKind);

    try {
      gbRecorder = gbMimeType
        ? new MediaRecorder(gbStream, { mimeType: gbMimeType })
        : new MediaRecorder(gbStream);
    } catch (_) {
      gbMimeType = '';
      gbRecorder = new MediaRecorder(gbStream);
    }

    gbRecorder.ondataavailable = (e) => {
      if (e && e.data && e.data.size > 0) {
        gbChunks.push(e.data);
      }
    };

    gbRecorder.onstop = () => {
      clearTimerInterval();
      gbIsRecording = false;
      const finalMime = (gbRecorder && gbRecorder.mimeType) || gbMimeType || (gbModeKind === 'video' ? 'video/webm' : 'audio/webm');
      gbMimeType = finalMime;
      gbRecordedBlob = new Blob(gbChunks, { type: finalMime });
      gbElapsedSec = Math.max(1, Math.round((Date.now() - gbRecordStartMs) / 1000));
      stopLiveStream();
      openGuestbookPreview();
    };

    gbRecordStartMs = Date.now();
    gbIsRecording = true;
    updateRecordUiState(true);

    try {
      gbRecorder.start(500);
    } catch (_) {
      gbRecorder.start();
    }

    const maxSec = getGuestbookMaxSeconds();
    const timerEl = document.getElementById('gb-timer-text');
    const progressEl = document.getElementById('gb-timer-fill');

    clearTimerInterval();
    gbTimerInterval = setInterval(() => {
      const elapsed = (Date.now() - gbRecordStartMs) / 1000;
      const clamped = Math.min(maxSec, elapsed);
      if (timerEl) timerEl.textContent = `${formatDuration(clamped)} / ${formatDuration(maxSec)}`;
      if (progressEl) progressEl.style.width = `${Math.min(100, (clamped / maxSec) * 100)}%`;
      if (elapsed >= maxSec) {
        stopGuestbookRecording();
      }
    }, 150);
  };

  window.stopGuestbookRecording = function () {
    clearTimerInterval();
    if (!gbRecorder || gbRecorder.state === 'inactive') return;
    try {
      gbRecorder.stop();
    } catch (e) {
      console.warn('Error stopping recorder:', e);
    }
  };

  function openGuestbookPreview() {
    if (!gbRecordedBlob || gbRecordedBlob.size === 0) {
      if (typeof showToast === 'function') showToast('Recording was empty. Please try again.');
      startGuestbookCapture(gbModeKind);
      return;
    }

    revokePreviewUrl();
    gbPreviewUrl = URL.createObjectURL(gbRecordedBlob);
    setGuestbookStage('preview');

    const isVideo = gbModeKind === 'video';
    const pvVidWrap = document.getElementById('gb-preview-video-wrap');
    const pvAudWrap = document.getElementById('gb-preview-audio-wrap');
    const pvVid = document.getElementById('gb-preview-video');
    const pvAud = document.getElementById('gb-preview-audio');
    const pvMeta = document.getElementById('gb-preview-meta');

    if (pvVidWrap) pvVidWrap.hidden = !isVideo;
    if (pvAudWrap) pvAudWrap.hidden = isVideo;

    if (isVideo && pvVid) {
      pvVid.src = gbPreviewUrl;
      pvVid.load();
    } else if (!isVideo && pvAud) {
      pvAud.src = gbPreviewUrl;
      pvAud.load();
    }

    if (pvMeta) {
      pvMeta.textContent = `${isVideo ? 'Video' : 'Audio'} · ${formatDuration(gbElapsedSec)} · ${formatBytes(gbRecordedBlob.size)} · ${currentEventLabel()}`;
    }
  }

  window.retakeGuestbookRecording = function () {
    const kind = gbModeKind;
    cleanupGuestbookSession();
    startGuestbookCapture(kind);
  };

  window.cancelGuestbookRecording = function () {
    cleanupGuestbookSession();
    updatePromptView();
    setGuestbookStage('prompt');
  };

  function setSaveStatus(message, tone) {
    const el = document.getElementById('gb-save-status');
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = '';
      el.className = 'gb-save-status';
      return;
    }
    el.hidden = false;
    el.textContent = message;
    el.className = 'gb-save-status' + (tone ? ' is-' + tone : '');
  }

  window.saveGuestbookRecording = async function () {
    if (gbIsSaving || !gbRecordedBlob) return false;
    gbIsSaving = true;
    const saveBtn = document.getElementById('gb-save-btn');
    const retakeBtn = document.getElementById('gb-retake-btn');
    if (saveBtn) saveBtn.disabled = true;
    if (retakeBtn) retakeBtn.disabled = true;
    setSaveStatus('Saving your greeting safely…', 'busy');

    try {
      const now = new Date();
      const parts = dateStampParts(now);
      const eventName = currentEventLabel();
      const eventSlug = slugify(eventName);
      const ext = extensionForMime(gbMimeType || gbRecordedBlob.type, gbModeKind);
      const suffix = Math.random().toString(36).slice(2, 6);
      const fileName = `${eventSlug}_${parts.dateStr}_${parts.timeStr}_${gbModeKind}_${suffix}.${ext}`;

      const record = {
        id: `gb_${now.getTime()}_${suffix}`,
        eventId: currentActiveEventId(),
        entrySource: gbEntrySource,
        kind: gbModeKind,
        eventName,
        eventSlug,
        eventDate: parts.dateStr,
        createdAt: now.getTime(),
        timestampIso: parts.iso,
        displayTime: parts.displayTime,
        durationSec: gbElapsedSec,
        mimeType: gbMimeType || gbRecordedBlob.type || (gbModeKind === 'video' ? 'video/webm' : 'audio/webm'),
        ext,
        sizeBytes: gbRecordedBlob.size,
        fileName,
        blob: gbRecordedBlob
      };

      await dbPutRecording(record);
      // Clear blob immediately so repeated taps cannot create duplicates
      gbRecordedBlob = null;
      const returnSource = gbEntrySource;
      setSaveStatus('Saved! Thank you for leaving a message.', 'ok');
      if (typeof showToast === 'function') showToast('Greeting saved! Thank you.');
      cleanupGuestbookSession();
      if (returnSource === 'standalone') {
        returnAfterStandaloneGuestbook();
      } else if (typeof goToQrPage === 'function') {
        goToQrPage();
      }
      return true;
    } catch (e) {
      console.error('Could not save guestbook greeting:', e);
      const quota = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || '')));
      const errMsg = quota
        ? 'Device storage is full. Please free space or export older recordings before saving.'
        : 'Could not save your greeting on this device. Please try again.';
      setSaveStatus(errMsg, 'error');
      if (typeof showToast === 'function') showToast(errMsg);
      return false;
    } finally {
      gbIsSaving = false;
      if (saveBtn) saveBtn.disabled = false;
      if (retakeBtn) retakeBtn.disabled = false;
    }
  };

  /* ---------- Admin Settings Integration (Style Picker + Guestbook Tab) ---------- */
  window.syncGuestbookAdminFields = function () {
    if (typeof config === 'undefined') return;
    const aud = isGuestbookAudioEnabled();
    const vid = isGuestbookVideoEnabled();
    const enabledEl = document.getElementById('cfg-guestbook-enabled');
    const modeEl = document.getElementById('cfg-guestbook-mode');
    const maxEl = document.getElementById('cfg-guestbook-max-seconds');
    const titleEl = document.getElementById('cfg-guestbook-title');
    const subEl = document.getElementById('cfg-guestbook-sub');

    if (enabledEl) enabledEl.checked = aud || vid;
    if (modeEl) modeEl.value = getGuestbookMode();
    if (maxEl) maxEl.value = String(getGuestbookMaxSeconds());
    if (titleEl) titleEl.value = config.guestbookPromptTitle || '';
    if (subEl) subEl.value = config.guestbookPromptSub || '';

    const styleAud = document.getElementById('cfg-gb-audio-enabled');
    const styleVid = document.getElementById('cfg-gb-video-enabled');
    const styleStandalone = document.getElementById('cfg-gb-standalone-enabled');
    const styleAnimOn = document.getElementById('cfg-gb-animations-enabled');
    const styleAnimType = document.getElementById('cfg-gb-anim-style');
    const styleAnimSpeed = document.getElementById('cfg-gb-anim-speed');

    if (styleAud) styleAud.checked = aud;
    if (styleVid) styleVid.checked = vid;
    if (styleStandalone) styleStandalone.checked = isGuestbookStandaloneEnabled();
    if (styleAnimOn) styleAnimOn.checked = isGuestbookAnimationsEnabled();
    if (styleAnimType) styleAnimType.value = getGuestbookAnimationStyle();
    if (styleAnimSpeed) styleAnimSpeed.value = getGuestbookAnimationSpeed();

    const noteEl = document.getElementById('gb-style-event-note');
    if (noteEl) {
      const activeEvt = (typeof getActiveEventPreset === 'function') ? getActiveEventPreset() : null;
      if (activeEvt) {
        noteEl.hidden = false;
        noteEl.textContent = `Active event "${activeEvt.name}" is currently controlling Guestbook settings. When this event ends, your Appearance defaults will be restored.`;
      } else {
        noteEl.hidden = true;
        noteEl.textContent = '';
      }
    }

    applyGuestbookAnimationAttrs();
    syncStyleGuestbookOptions();
  };

  window.readGuestbookAdminFields = function () {
    if (typeof config === 'undefined') return;
    const styleAud = document.getElementById('cfg-gb-audio-enabled');
    const styleVid = document.getElementById('cfg-gb-video-enabled');
    const styleStandalone = document.getElementById('cfg-gb-standalone-enabled');
    const styleAnimOn = document.getElementById('cfg-gb-animations-enabled');
    const styleAnimType = document.getElementById('cfg-gb-anim-style');
    const styleAnimSpeed = document.getElementById('cfg-gb-anim-speed');
    const maxEl = document.getElementById('cfg-guestbook-max-seconds');
    const titleEl = document.getElementById('cfg-guestbook-title');
    const subEl = document.getElementById('cfg-guestbook-sub');

    if (styleAud) config.guestbookAudioEnabled = !!styleAud.checked;
    if (styleVid) config.guestbookVideoEnabled = !!styleVid.checked;
    if (styleStandalone) config.guestbookStandaloneEnabled = !!styleStandalone.checked;
    if (styleAnimOn) config.guestbookAnimationsEnabled = !!styleAnimOn.checked;
    if (styleAnimType && GB_ANIM_STYLES.includes(styleAnimType.value)) {
      config.guestbookAnimationStyle = styleAnimType.value;
    }
    if (styleAnimSpeed && (styleAnimSpeed.value === 'slow' || styleAnimSpeed.value === 'normal')) {
      config.guestbookAnimationSpeed = styleAnimSpeed.value;
    }
    if (maxEl) {
      const n = parseInt(maxEl.value, 10);
      config.guestbookMaxSeconds = Number.isFinite(n) ? Math.min(180, Math.max(10, n)) : 30;
    }
    if (titleEl) config.guestbookPromptTitle = titleEl.value.trim();
    if (subEl) config.guestbookPromptSub = subEl.value.trim();
    syncGuestbookLegacyFlags();
  };

  window.onGuestbookStyleControlChange = function () {
    readGuestbookAdminFields();
    const enabledEl = document.getElementById('cfg-guestbook-enabled');
    const modeEl = document.getElementById('cfg-guestbook-mode');
    if (enabledEl) enabledEl.checked = isGuestbookEnabled();
    if (modeEl) modeEl.value = getGuestbookMode();
    applyGuestbookAnimationAttrs();
    syncStyleGuestbookOptions();
  };

  window.previewGuestbookAnimation = function () {
    readGuestbookAdminFields();
    const stage = document.getElementById('gb-anim-preview-stage');
    applyGuestbookAnimationAttrs();
    if (stage) {
      stage.classList.remove('is-replaying');
      void stage.offsetWidth;
      if (isGuestbookAnimationsActive()) {
        stage.classList.add('is-replaying');
      } else if (typeof showToast === 'function') {
        showToast(prefersGuestbookReducedMotion()
          ? 'Device Reduced Motion is enabled — animations stay static.'
          : 'Guestbook animations are disabled — previewing static state.');
      }
    }
  };

  window.saveGuestbookExperienceFromStyle = function () {
    readGuestbookAdminFields();
    if (typeof config !== 'undefined' && config && !config.activeEventPresetId) {
      config.guestbookDefaultSettings = captureGuestbookExperienceSettings();
    }
    if (typeof saveConfig === 'function') saveConfig();
    syncGuestbookAdminFields();
    if (typeof showToast === 'function') showToast('Guestbook Experience settings saved!');
  };

  window.saveGuestbookAdminSettings = function () {
    if (typeof config !== 'undefined') {
      const enabledEl = document.getElementById('cfg-guestbook-enabled');
      const modeEl = document.getElementById('cfg-guestbook-mode');
      const maxEl = document.getElementById('cfg-guestbook-max-seconds');
      const titleEl = document.getElementById('cfg-guestbook-title');
      const subEl = document.getElementById('cfg-guestbook-sub');

      if (enabledEl && !enabledEl.checked) {
        config.guestbookAudioEnabled = false;
        config.guestbookVideoEnabled = false;
      } else if (modeEl) {
        const m = (modeEl.value === 'video' || modeEl.value === 'audio' || modeEl.value === 'both') ? modeEl.value : 'both';
        config.guestbookAudioEnabled = m !== 'video';
        config.guestbookVideoEnabled = m !== 'audio';
      }
      if (maxEl) {
        const n = parseInt(maxEl.value, 10);
        config.guestbookMaxSeconds = Number.isFinite(n) ? Math.min(180, Math.max(10, n)) : 30;
      }
      if (titleEl) config.guestbookPromptTitle = titleEl.value.trim();
      if (subEl) config.guestbookPromptSub = subEl.value.trim();
      syncGuestbookLegacyFlags();
      if (!config.activeEventPresetId) {
        config.guestbookDefaultSettings = captureGuestbookExperienceSettings();
      }
    }
    syncGuestbookAdminFields();
    if (typeof saveConfig === 'function') saveConfig();
    if (typeof showToast === 'function') showToast('Guestbook settings saved!');
  };

  /* ---------- Admin Recordings Manager & Client ZIP Export ---------- */
  let activeGbAdminPlayer = null;
  let activeGbAdminSlot = null;

  function revokeAdminObjectUrls() {
    gbAdminObjectUrls.forEach(u => {
      try { URL.revokeObjectURL(u); } catch (_) {}
    });
    gbAdminObjectUrls = [];
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('boothMemoryWarning', () => {
      const listEl = document.getElementById('gb-admin-list');
      const card = listEl && typeof listEl.closest === 'function' ? listEl.closest('.admin-card') : null;
      const isVisible = !!(listEl && (!card || !card.hidden) && typeof isAdminOpen !== 'undefined' && isAdminOpen && typeof activeAdminTab !== 'undefined' && activeAdminTab === 'guestbook');
      if (!isVisible) {
        if (typeof window.stopGuestbookAdminMedia === 'function') window.stopGuestbookAdminMedia();
        else revokeAdminObjectUrls();
        if (listEl) listEl.innerHTML = '';
      }
    });
  }

  window.setGuestbookAdminTypeFilter = function (type) {
    gbAdminTypeFilter = (type === 'video' || type === 'audio') ? type : 'all';
    document.querySelectorAll('.gb-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.gbFilter === gbAdminTypeFilter);
    });
    renderGuestbookAdmin();
  };

  window.setGuestbookAdminEventFilter = function (val) {
    gbAdminEventFilter = val || 'all';
    renderGuestbookAdmin();
  };

  function filterRecordings(list) {
    return list.filter(item => {
      if (gbAdminTypeFilter !== 'all' && item.kind !== gbAdminTypeFilter) return false;
      if (gbAdminEventFilter !== 'all' && item.eventSlug !== gbAdminEventFilter) return false;
      return true;
    });
  }

  const renderGuestbookAdmin = window.renderGuestbookAdmin = async function () {
    if (typeof window.stopGuestbookAdminMedia === 'function') window.stopGuestbookAdminMedia();
    else revokeAdminObjectUrls();
    const listEl = document.getElementById('gb-admin-list');
    const countEl = document.getElementById('gb-stat-total');
    const vidCountEl = document.getElementById('gb-stat-video');
    const audCountEl = document.getElementById('gb-stat-audio');
    const sizeEl = document.getElementById('gb-stat-size');
    const eventSelect = document.getElementById('gb-admin-event-filter');
    const exportBtn = document.getElementById('gb-export-zip-btn');
    const clearBtn = document.getElementById('gb-clear-all-btn');
    if (!listEl) return;

    const all = await dbGetAllRecordings();
    const totalVideos = all.filter(r => r.kind === 'video').length;
    const totalAudios = all.filter(r => r.kind === 'audio').length;
    const totalBytes = all.reduce((acc, r) => acc + (r.sizeBytes || 0), 0);

    if (countEl) countEl.textContent = String(all.length);
    if (vidCountEl) vidCountEl.textContent = String(totalVideos);
    if (audCountEl) audCountEl.textContent = String(totalAudios);
    if (sizeEl) sizeEl.textContent = formatBytes(totalBytes);
    if (clearBtn) clearBtn.disabled = all.length === 0;

    if (eventSelect) {
      const seen = new Map();
      all.forEach(r => {
        if (!seen.has(r.eventSlug)) seen.set(r.eventSlug, r.eventName || r.eventSlug);
      });
      const prev = gbAdminEventFilter;
      eventSelect.innerHTML = '<option value="all">All Events</option>';
      seen.forEach((label, slug) => {
        const opt = document.createElement('option');
        opt.value = slug;
        opt.textContent = label;
        eventSelect.appendChild(opt);
      });
      gbAdminEventFilter = (prev === 'all' || seen.has(prev)) ? prev : 'all';
      eventSelect.value = gbAdminEventFilter;
    }

    const filtered = filterRecordings(all);
    if (exportBtn) exportBtn.disabled = filtered.length === 0;

    if (!filtered.length) {
      listEl.innerHTML = all.length === 0
        ? '<p class="gb-empty-state">No guestbook greetings recorded yet. Once enabled, guests can record a video or voice message right after printing.</p>'
        : '<p class="gb-empty-state">No recordings match the current filter.</p>';
      return;
    }

    listEl.innerHTML = '';
    const stopActiveAdminPlayer = () => {
      if (activeGbAdminPlayer) {
        try { activeGbAdminPlayer.pause(); } catch (_) {}
        try {
          activeGbAdminPlayer.removeAttribute('src');
          if (typeof activeGbAdminPlayer.load === 'function') activeGbAdminPlayer.load();
        } catch (_) {}
        activeGbAdminPlayer = null;
      }
      if (activeGbAdminSlot) {
        const prevBtn = activeGbAdminSlot._loadBtn;
        activeGbAdminSlot.innerHTML = '';
        if (prevBtn) activeGbAdminSlot.appendChild(prevBtn);
        activeGbAdminSlot = null;
      }
      revokeAdminObjectUrls();
    };
    window.stopGuestbookAdminMedia = stopActiveAdminPlayer;

    filtered.forEach(rec => {
      const card = document.createElement('div');
      card.className = 'gb-admin-item';

      const head = document.createElement('div');
      head.className = 'gb-admin-item-head';

      const info = document.createElement('div');
      info.className = 'gb-admin-item-info';

      const title = document.createElement('strong');
      title.className = 'gb-admin-item-title';
      title.textContent = `${rec.kind === 'video' ? 'Video Greeting' : 'Audio Greeting'} · ${rec.eventName || 'Memory Tab'}`;

      const meta = document.createElement('span');
      meta.className = 'gb-admin-item-meta';
      meta.textContent = `${rec.displayTime || rec.eventDate} · ${formatDuration(rec.durationSec)} · ${formatBytes(rec.sizeBytes)}`;

      info.appendChild(title);
      info.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'gb-admin-item-actions';

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'btn-secondary';
      dlBtn.textContent = '⬇️ Download';
      dlBtn.onclick = () => downloadGuestbookItem(rec.id);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-danger';
      delBtn.textContent = '🗑️ Delete';
      delBtn.onclick = () => deleteGuestbookItem(rec.id);

      actions.appendChild(dlBtn);
      actions.appendChild(delBtn);

      head.appendChild(info);
      head.appendChild(actions);
      card.appendChild(head);

      if (rec.blob) {
        const playerSlot = document.createElement('div');
        playerSlot.className = 'gb-admin-player-slot';
        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'btn-secondary';
        playBtn.textContent = rec.kind === 'video' ? '▶ Load & Play Video' : '▶ Load & Play Audio';
        playerSlot._loadBtn = playBtn;
        playBtn.onclick = () => {
          stopActiveAdminPlayer();
          const url = URL.createObjectURL(rec.blob);
          gbAdminObjectUrls.push(url);
          const player = document.createElement(rec.kind === 'video' ? 'video' : 'audio');
          player.className = rec.kind === 'video' ? 'gb-admin-video-player' : 'gb-admin-audio-player';
          player.controls = true;
          player.preload = 'metadata';
          if (rec.kind === 'video') player.playsInline = true;
          player.src = url;
          playerSlot.innerHTML = '';
          playerSlot.appendChild(player);
          activeGbAdminPlayer = player;
          activeGbAdminSlot = playerSlot;
          if (typeof player.play === 'function') {
            Promise.resolve(player.play()).catch(() => {});
          }
        };
        playerSlot.appendChild(playBtn);
        card.appendChild(playerSlot);
      }

      listEl.appendChild(card);
    });
  };

  async function deliverFileToUser(blob, filename) {
    if (typeof window.deliverMemoryTabFile === 'function') {
      await window.deliverMemoryTabFile(blob, filename);
      return;
    }
    if (typeof downloadBlob === 'function') {
      downloadBlob(blob, filename);
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
  }

  window.downloadGuestbookItem = async function (id) {
    const all = await dbGetAllRecordings();
    const rec = all.find(r => r.id === id);
    if (!rec || !rec.blob) return;
    await deliverFileToUser(rec.blob, rec.fileName || `${rec.id}.${rec.ext || 'webm'}`);
  };

  window.deleteGuestbookItem = function (id) {
    const run = async () => {
      await dbDeleteRecording(id);
      renderGuestbookAdmin();
      if (typeof showToast === 'function') showToast('Recording deleted.');
    };
    if (typeof showActionConfirmModal === 'function') {
      showActionConfirmModal({
        title: 'Delete guestbook greeting?',
        message: 'This removes this audio or video greeting from this device. This cannot be undone.',
        confirmLabel: 'Delete',
        cancelLabel: 'Cancel',
        onConfirm: run
      });
    } else {
      run();
    }
  };

  window.clearAllGuestbookRecordings = function () {
    const run = async () => {
      await dbClearRecordings();
      renderGuestbookAdmin();
      if (typeof showToast === 'function') showToast('All guestbook recordings cleared.');
    };
    if (typeof showActionConfirmModal === 'function') {
      showActionConfirmModal({
        title: 'Clear all guestbook greetings?',
        message: 'Export your client ZIP first if you still need these recordings. All local guestbook greetings will be removed.',
        confirmLabel: 'Clear All',
        cancelLabel: 'Keep Recordings',
        onConfirm: run
      });
    } else {
      run();
    }
  };

  /* ---------- Pure-JS Uncompressed (STORE) ZIP Builder for Client Delivery ---------- */
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32Bytes(u8) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) {
      crc = CRC_TABLE[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function dosDateTime(dt) {
    const d = dt instanceof Date ? dt : new Date();
    const year = Math.max(1980, d.getFullYear());
    const dosTime = ((d.getHours() & 0x1F) << 11) | ((d.getMinutes() & 0x3F) << 5) | ((d.getSeconds() >> 1) & 0x1F);
    const dosDate = (((year - 1980) & 0x7F) << 9) | (((d.getMonth() + 1) & 0x0F) << 5) | (d.getDate() & 0x1F);
    return { dosTime, dosDate };
  }

  async function buildZipBlob(entries) {
    const encoder = new TextEncoder();
    const fileParts = [];
    const centralDirs = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.path);
      const dataBytes = entry.bytes instanceof Uint8Array
        ? entry.bytes
        : new Uint8Array(await entry.blob.arrayBuffer());
      const crc = crc32Bytes(dataBytes);
      const { dosTime, dosDate } = dosDateTime(entry.date);

      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true);      // method 0 = STORE
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);

      fileParts.push(local, dataBytes);

      const central = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);
      centralDirs.push(central);

      offset += local.length + dataBytes.length;
    }

    let centralSize = 0;
    centralDirs.forEach(c => { centralSize += c.length; });

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...fileParts, ...centralDirs, eocd], { type: 'application/zip' });
  }

  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  window.exportGuestbookZip = async function () {
    const exportBtn = document.getElementById('gb-export-zip-btn');
    if (exportBtn) exportBtn.disabled = true;

    try {
      const all = await dbGetAllRecordings();
      const filtered = filterRecordings(all);
      if (!filtered.length) {
        if (typeof showToast === 'function') showToast('No guestbook recordings to export.');
        return;
      }

      const encoder = new TextEncoder();
      const entries = [];
      const csvRows = [
        ['Event Name', 'Date', 'Timestamp', 'Type', 'Duration (s)', 'Size (bytes)', 'Folder / File']
          .map(csvCell).join(',')
      ];

      // Sort chronologically (oldest first) for a clean client viewing sequence
      const chronological = filtered.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      const baseSlug = gbAdminEventFilter !== 'all'
        ? gbAdminEventFilter
        : slugify(currentEventLabel());
      const todayStr = dateStampParts(new Date()).dateStr;
      const rootFolder = `${baseSlug}_Guestbook_${todayStr}`;

      chronological.forEach((rec, idx) => {
        const eventFolder = `${rec.eventSlug || baseSlug}_${rec.eventDate || todayStr}`;
        const subFolder = rec.kind === 'video' ? 'Video-Greetings' : 'Audio-Greetings';
        const seq = String(idx + 1).padStart(3, '0');
        const fname = rec.fileName || `${eventFolder}_${seq}_${rec.kind}.${rec.ext || 'webm'}`;
        const relPath = `${rootFolder}/${eventFolder}/${subFolder}/${fname}`;

        if (rec.blob) {
          entries.push({
            path: relPath,
            blob: rec.blob,
            date: new Date(rec.createdAt || Date.now())
          });
        }
        csvRows.push([
          rec.eventName || 'Memory Tab',
          rec.eventDate || todayStr,
          rec.displayTime || rec.timestampIso || '',
          rec.kind === 'video' ? 'Video' : 'Audio',
          Math.round(rec.durationSec || 0),
          rec.sizeBytes || 0,
          `${eventFolder}/${subFolder}/${fname}`
        ].map(csvCell).join(','));
      });

      const videoTotal = chronological.filter(r => r.kind === 'video').length;
      const audioTotal = chronological.filter(r => r.kind === 'audio').length;
      const readmeText = [
        `MEMORY TAB — AUDIO & VIDEO GUESTBOOK EXPORT`,
        `Exported: ${new Date().toLocaleString()}`,
        `Total Recordings: ${chronological.length} (${videoTotal} Video, ${audioTotal} Audio)`,
        ``,
        `Folders are organized by Event Name and Date:`,
        `  <Event>_<Date>/Video-Greetings/`,
        `  <Event>_<Date>/Audio-Greetings/`,
        ``,
        `See Guestbook-Index.csv for the complete timestamped manifest.`
      ].join('\n');

      entries.push({
        path: `${rootFolder}/Guestbook-Index.csv`,
        bytes: encoder.encode(csvRows.join('\n')),
        date: new Date()
      });
      entries.push({
        path: `${rootFolder}/README.txt`,
        bytes: encoder.encode(readmeText),
        date: new Date()
      });

      const zipBlob = typeof window.buildMemoryTabZipBlob === 'function'
        ? await window.buildMemoryTabZipBlob(entries)
        : await buildZipBlob(entries);
      await deliverFileToUser(zipBlob, `${rootFolder}.zip`);
      if (typeof showToast === 'function') showToast(`Exported ${chronological.length} greeting(s).`);
    } catch (e) {
      console.error('Guestbook ZIP export failed:', e);
      if (typeof showToast === 'function') showToast('Could not create guestbook export.');
    } finally {
      if (exportBtn) exportBtn.disabled = false;
    }
  };
})();
