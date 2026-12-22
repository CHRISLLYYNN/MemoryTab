/* =========================================================
   MEMORY TAB — LOCAL PHOTO VAULT & CLIENT ZIP EXPORTER
   Automatically archives every completed photo session
   (Color, B&W thermal, and animated GIF) in IndexedDB so
   no photos are lost offline. Supports status filtering,
   syncing queued sessions when online, individual downloads,
   and organized multi-folder ZIP exports.
   ========================================================= */

(function () {
  const VAULT_DB_NAME = 'memorytab_photo_vault_v1';
  const VAULT_STORE = 'sessions';

  let pvDbPromise = null;
  let pvFilterStatus = 'all'; // 'all' | 'queued' | 'uploaded' | 'local'
  let pvFilterEvent = 'all';
  let pvObjectUrls = [];
  let pvSyncBusy = false;

  /* ---------- Pure-JS STORE ZIP Builder (Shared) ---------- */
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

  window.buildMemoryTabZipBlob = async function (entries) {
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
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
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
  };

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Could not encode file data.'));
      };
      reader.onerror = () => reject(reader.error || new Error('Could not read file data.'));
      reader.readAsDataURL(blob);
    });
  }

  window.deliverMemoryTabFile = async function (blob, filename) {
    const info = window.boothNativeInfo || {};
    const isNative = !!info.isNative;
    const isAndroid = isNative && info.platform === 'android';
    const isIos = isNative && !isAndroid;
    const mime = (blob && blob.type) ? blob.type : '';
    const isImage = mime.startsWith('image/');

    if (isAndroid && window.booth) {
      try {
        const dataUrl = await blobToDataUrl(blob);
        if (isImage && window.booth.saveImage) {
          await window.booth.saveImage(dataUrl, filename);
          if (typeof showToast === 'function') showToast('Saved to Pictures/MemoryTab');
          return;
        }
        if (window.booth.saveFile) {
          await window.booth.saveFile(dataUrl, filename);
          if (typeof showToast === 'function') showToast('Saved to Downloads/MemoryTab');
          return;
        }
      } catch (e) {
        console.warn('Android native save fallback:', e);
      }
    }

    if (isIos && window.booth) {
      try {
        const dataUrl = await blobToDataUrl(blob);
        if (isImage && window.booth.saveImage) {
          await window.booth.saveImage(dataUrl, filename);
          if (typeof showToast === 'function') showToast('Saved to Photos');
          return;
        }
        if (window.booth.saveFile) {
          await window.booth.saveFile(dataUrl, filename);
          return;
        }
      } catch (e) {
        console.warn('iOS native save fallback:', e);
      }
    }

    if (isNative && typeof File !== 'undefined' && navigator.share && navigator.canShare) {
      try {
        const f = new File([blob], filename, { type: mime || 'application/octet-stream' });
        if (navigator.canShare({ files: [f] })) {
          await navigator.share({ files: [f], title: filename });
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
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
  };

  /* ---------- Helpers ---------- */
  function slugify(str) {
    return String(str || 'memory-tab')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42) || 'memory-tab';
  }

  function currentEventLabel() {
    if (typeof config === 'undefined') return 'Memory Tab';
    const printName = (config.printEventName || '').trim();
    const eventTitle = (config.eventTitle || '').trim();
    return printName || eventTitle || 'Memory Tab';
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
      minute: '2-digit'
    });
    return { dateStr, timeStr, displayTime, iso: dt.toISOString() };
  }

  function dataUrlToBlob(dataUrl, fallbackMime) {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const parts = dataUrl.split(',');
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+)/i);
    const mime = (mimeMatch && mimeMatch[1]) || fallbackMime || 'application/octet-stream';
    const bstr = atob(parts[1]);
    const len = bstr.length;
    const u8 = new Uint8Array(len);
    for (let i = 0; i < len; i++) u8[i] = bstr.charCodeAt(i);
    return new Blob([u8], { type: mime });
  }

  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function statusLabel(status) {
    if (status === 'uploaded') return 'Synced to gallery';
    if (status === 'queued') return 'Queued for upload';
    if (status === 'failed') return 'Upload paused';
    return 'Saved on device';
  }

  /* ---------- IndexedDB Persistence ---------- */
  function openVaultDb() {
    if (!pvDbPromise) {
      pvDbPromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
          reject(new Error('IndexedDB is unavailable on this browser.'));
          return;
        }
        const req = indexedDB.open(VAULT_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(VAULT_STORE)) {
            const store = db.createObjectStore(VAULT_STORE, { keyPath: 'sessionId' });
            store.createIndex('createdAt', 'createdAt', { unique: false });
            store.createIndex('eventSlug', 'eventSlug', { unique: false });
            store.createIndex('uploadStatus', 'uploadStatus', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Could not open photo vault storage.'));
      });
    }
    return pvDbPromise;
  }

  async function dbGetSession(sessionId) {
    if (!sessionId) return null;
    try {
      const db = await openVaultDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(VAULT_STORE, 'readonly');
        const req = tx.objectStore(VAULT_STORE).get(sessionId);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  }

  async function dbPutSession(record) {
    const db = await openVaultDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE, 'readwrite');
      tx.objectStore(VAULT_STORE).put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error || new Error('Could not save photo session.'));
      tx.onabort = () => reject(tx.error || new Error('Photo vault write aborted.'));
    });
  }

  function isRecordRecycled(rec) {
    return !!(rec && rec.recycledForEventId);
  }

  function currentActiveEventId() {
    if (typeof config === 'undefined' || !config) return '';
    return String(config.activeEventPresetId || '').trim();
  }

  function doesVaultRecordBelongToEvent(rec, preset, allPresets) {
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

    // Never touch un-tagged legacy records if multiple saved presets share the same name/slug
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

  async function dbGetAllSessionsRaw() {
    try {
      const db = await openVaultDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(VAULT_STORE, 'readonly');
        const req = tx.objectStore(VAULT_STORE).getAll();
        req.onsuccess = () => {
          const list = Array.isArray(req.result) ? req.result : [];
          list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.warn('Photo vault read warning:', e);
      return [];
    }
  }

  async function dbGetAllSessions() {
    const all = await dbGetAllSessionsRaw();
    return all.filter(rec => !isRecordRecycled(rec));
  }

  async function dbDeleteSession(sessionId) {
    const db = await openVaultDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE, 'readwrite');
      tx.objectStore(VAULT_STORE).delete(sessionId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function dbClearSessions() {
    const db = await openVaultDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE, 'readwrite');
      tx.objectStore(VAULT_STORE).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  /* ---------- Public Vault Integration API ---------- */
  window.savePhotoSessionToVault = async function (opts) {
    if (!opts || !opts.sessionId || !opts.assets) return null;
    try {
      const existing = await dbGetSession(opts.sessionId);
      const now = existing ? new Date(existing.createdAt) : new Date();
      const parts = dateStampParts(now);
      const eventName = existing ? existing.eventName : currentEventLabel();
      const eventSlug = existing ? existing.eventSlug : slugify(eventName);
      const eventId = existing ? (existing.eventId || '') : (opts.eventId !== undefined ? String(opts.eventId || '') : currentActiveEventId());

      const is4R = typeof isPhoto4RMode === 'function' && isPhoto4RMode();
      const layoutId = existing
        ? existing.layoutId
        : (is4R ? (typeof selected4RStyle !== 'undefined' ? selected4RStyle : '4r') : (typeof selectedLayout !== 'undefined' ? selectedLayout : 'receipt'));
      const styleLabel = existing
        ? existing.styleLabel
        : (typeof selectedStyleName === 'function' ? selectedStyleName() : (is4R ? '4R Colour Photo' : 'Receipt Strip'));

      const colorBlob = dataUrlToBlob(opts.assets.colorDataUrl, 'image/jpeg') || (existing && existing.colorBlob) || null;
      const bwBlob = dataUrlToBlob(opts.assets.bwDataUrl, 'image/png') || (existing && existing.bwBlob) || null;
      const gifBlob = (opts.assets.gifBytes && opts.assets.gifBytes.length)
        ? new Blob([opts.assets.gifBytes], { type: 'image/gif' })
        : (dataUrlToBlob(opts.assets.gifDataUrl, 'image/gif') || (existing && existing.gifBlob) || null);

      const sizeBytes = (colorBlob ? colorBlob.size : 0)
        + (bwBlob ? bwBlob.size : 0)
        + (gifBlob ? gifBlob.size : 0);

      const record = {
        sessionId: opts.sessionId,
        eventId,
        eventName,
        eventSlug,
        eventDate: existing ? existing.eventDate : parts.dateStr,
        createdAt: existing ? existing.createdAt : now.getTime(),
        timestampIso: existing ? existing.timestampIso : parts.iso,
        displayTime: existing ? existing.displayTime : parts.displayTime,
        fileBase: existing ? existing.fileBase : `${eventSlug}_${parts.dateStr}_${parts.timeStr}_${opts.sessionId}`,
        printMode: existing ? existing.printMode : (is4R ? 'photo4r' : 'thermal'),
        layoutId,
        styleLabel,
        colorBlob,
        bwBlob,
        gifBlob,
        sizeBytes,
        uploadStatus: opts.uploadStatus || (existing ? existing.uploadStatus : 'local'),
        galleryUrl: opts.galleryUrl !== undefined ? opts.galleryUrl : (existing ? existing.galleryUrl : ''),
        lastError: opts.lastError !== undefined ? opts.lastError : (existing ? existing.lastError : '')
      };

      await dbPutSession(record);
      if (isVaultTabVisible()) renderPhotoVaultAdmin();
      return record;
    } catch (e) {
      console.warn('Could not archive session in local photo vault:', e);
      return null;
    }
  };

  window.updatePhotoVaultStatus = async function (sessionId, patch) {
    if (!sessionId || !patch) return null;
    try {
      const existing = await dbGetSession(sessionId);
      if (!existing) return null;
      const updated = Object.assign({}, existing, patch);
      await dbPutSession(updated);
      if (isVaultTabVisible()) renderPhotoVaultAdmin();
      return updated;
    } catch (e) {
      console.warn('Could not update vault status:', e);
      return null;
    }
  };

  window.MemoryTabVaultEventApi = {
    doesRecordBelongToEvent: doesVaultRecordBelongToEvent,
    async inspectEvent(preset, allPresets) {
      const raw = await dbGetAllSessionsRaw();
      const nowMs = Date.now();
      let activeSessions = 0;
      let activeFiles = 0;
      let recycledSessions = 0;
      let recycledFiles = 0;
      let recycledAt = 0;
      let recycleExpiresAt = 0;
      const sessionIds = [];

      for (let i = 0; i < raw.length; i++) {
        const rec = raw[i];
        const fileCount = (rec.colorBlob ? 1 : 0) + (rec.bwBlob ? 1 : 0) + (rec.gifBlob ? 1 : 0);
        if (rec.recycledForEventId === preset.id) {
          if (rec.recycleExpiresAt && rec.recycleExpiresAt < nowMs) continue;
          recycledSessions++;
          recycledFiles += fileCount;
          if (!recycledAt || (rec.recycledAt && rec.recycledAt > recycledAt)) recycledAt = rec.recycledAt || 0;
          if (!recycleExpiresAt || (rec.recycleExpiresAt && rec.recycleExpiresAt > recycleExpiresAt)) {
            recycleExpiresAt = rec.recycleExpiresAt || 0;
          }
          continue;
        }
        if (isRecordRecycled(rec)) continue;
        if (doesVaultRecordBelongToEvent(rec, preset, allPresets)) {
          activeSessions++;
          activeFiles += fileCount;
          sessionIds.push(rec.sessionId);
        }
      }
      return {
        sessionsCount: activeSessions,
        filesCount: activeFiles,
        sessionIds,
        recycledSessions,
        recycledFiles,
        recycledAt,
        recycleExpiresAt
      };
    },
    async clearEventSessions(preset, allPresets, opts) {
      const raw = await dbGetAllSessionsRaw();
      const permanent = !!(opts && opts.permanent);
      const retentionDays = Math.max(1, Number((opts && opts.retentionDays) || 7));
      const nowMs = Date.now();
      const expiresMs = nowMs + retentionDays * 86400000;
      let clearedSessions = 0;
      let clearedFiles = 0;
      const affectedIds = [];

      for (let i = 0; i < raw.length; i++) {
        const rec = raw[i];
        if (isRecordRecycled(rec)) {
          if (rec.recycledForEventId === preset.id && permanent) {
            await dbDeleteSession(rec.sessionId);
          }
          continue;
        }
        if (!doesVaultRecordBelongToEvent(rec, preset, allPresets)) continue;
        const fileCount = (rec.colorBlob ? 1 : 0) + (rec.bwBlob ? 1 : 0) + (rec.gifBlob ? 1 : 0);
        affectedIds.push(rec.sessionId);
        if (permanent) {
          await dbDeleteSession(rec.sessionId);
        } else {
          const marked = Object.assign({}, rec, {
            recycledForEventId: preset.id,
            recycledAt: nowMs,
            recycleExpiresAt: expiresMs
          });
          await dbPutSession(marked);
        }
        clearedSessions++;
        clearedFiles += fileCount;
      }
      if (isVaultTabVisible()) renderPhotoVaultAdmin();
      return { clearedSessions, clearedFiles, affectedIds, permanent };
    },
    async restoreEventSessions(presetId) {
      if (!presetId) return 0;
      const raw = await dbGetAllSessionsRaw();
      let restored = 0;
      for (let i = 0; i < raw.length; i++) {
        const rec = raw[i];
        if (rec.recycledForEventId === presetId) {
          const clean = Object.assign({}, rec);
          delete clean.recycledForEventId;
          delete clean.recycledAt;
          delete clean.recycleExpiresAt;
          await dbPutSession(clean);
          restored++;
        }
      }
      if (isVaultTabVisible()) renderPhotoVaultAdmin();
      return restored;
    },
    async purgeRecycledEventSessions(presetId) {
      if (!presetId) return 0;
      const raw = await dbGetAllSessionsRaw();
      let purged = 0;
      for (let i = 0; i < raw.length; i++) {
        const rec = raw[i];
        if (rec.recycledForEventId === presetId) {
          await dbDeleteSession(rec.sessionId);
          purged++;
        }
      }
      if (isVaultTabVisible()) renderPhotoVaultAdmin();
      return purged;
    }
  };

  /* ---------- Admin Vault UI ---------- */
  function isVaultTabVisible() {
    const pageAdmin = document.getElementById('page-admin');
    const card = document.getElementById('photo-vault-card');
    return !!(pageAdmin && pageAdmin.classList.contains('active') && card && !card.hidden);
  }

  function revokeVaultObjectUrls() {
    pvObjectUrls.forEach(u => {
      try { URL.revokeObjectURL(u); } catch (_) {}
    });
    pvObjectUrls = [];
  }

  function filterSessions(list) {
    return list.filter(item => {
      if (pvFilterStatus !== 'all') {
        if (pvFilterStatus === 'queued') {
          if (item.uploadStatus !== 'queued' && item.uploadStatus !== 'failed') return false;
        } else if (item.uploadStatus !== pvFilterStatus) {
          return false;
        }
      }
      if (pvFilterEvent !== 'all' && item.eventSlug !== pvFilterEvent) return false;
      return true;
    });
  }

  const PV_PAGE_SIZE = 24;
  let pvVisibleCount = PV_PAGE_SIZE;

  window.setPhotoVaultStatusFilter = function (status) {
    pvFilterStatus = (status === 'queued' || status === 'uploaded' || status === 'local') ? status : 'all';
    pvVisibleCount = PV_PAGE_SIZE;
    document.querySelectorAll('.pv-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.pvFilter === pvFilterStatus);
    });
    renderPhotoVaultAdmin();
  };

  window.setPhotoVaultEventFilter = function (val) {
    pvFilterEvent = val || 'all';
    pvVisibleCount = PV_PAGE_SIZE;
    renderPhotoVaultAdmin();
  };

  const renderPhotoVaultAdmin = window.renderPhotoVaultAdmin = async function () {
    revokeVaultObjectUrls();
    const listEl = document.getElementById('pv-admin-list');
    if (!listEl) return;

    const totalEl = document.getElementById('pv-stat-total');
    const queuedEl = document.getElementById('pv-stat-queued');
    const syncedEl = document.getElementById('pv-stat-uploaded');
    const sizeEl = document.getElementById('pv-stat-size');
    const eventSelect = document.getElementById('pv-admin-event-filter');
    const exportBtn = document.getElementById('pv-export-zip-btn');
    const clearBtn = document.getElementById('pv-clear-all-btn');
    const syncBtn = document.getElementById('pv-sync-now-btn');
    const netNote = document.getElementById('pv-network-status');

    const all = await dbGetAllSessions();
    const queuedList = all.filter(s => s.uploadStatus === 'queued' || s.uploadStatus === 'failed');
    const uploadedCount = all.filter(s => s.uploadStatus === 'uploaded').length;
    const totalBytes = all.reduce((acc, s) => acc + (s.sizeBytes || 0), 0);

    if (totalEl) totalEl.textContent = String(all.length);
    if (queuedEl) queuedEl.textContent = String(queuedList.length);
    if (syncedEl) syncedEl.textContent = String(uploadedCount);
    if (sizeEl) sizeEl.textContent = formatBytes(totalBytes);
    if (clearBtn) clearBtn.disabled = all.length === 0;

    if (netNote) {
      const online = navigator.onLine !== false;
      const configured = typeof isDigitalCopyConfigured === 'function' && isDigitalCopyConfigured();
      if (!online) {
        netNote.textContent = queuedList.length
          ? `Offline · ${queuedList.length} session(s) safely saved and waiting for internet to sync.`
          : 'Offline · New photo sessions still save automatically on this device.';
      } else if (!configured) {
        netNote.textContent = 'Online · Digital Copy gallery link is off — all sessions stay backed up locally here.';
      } else if (queuedList.length) {
        netNote.textContent = `Online · ${queuedList.length} queued session(s) ready to sync to your gallery link.`;
      } else {
        netNote.textContent = 'Online · All gallery uploads are up to date.';
      }
    }

    if (syncBtn) {
      const canSync = !pvSyncBusy && queuedList.length > 0 && navigator.onLine !== false
        && typeof isDigitalCopyConfigured === 'function' && isDigitalCopyConfigured();
      syncBtn.disabled = !canSync;
      syncBtn.textContent = pvSyncBusy
        ? '☁️ Syncing…'
        : `☁️ Sync Queued (${queuedList.length})`;
    }

    if (eventSelect) {
      const seen = new Map();
      all.forEach(s => {
        if (!seen.has(s.eventSlug)) seen.set(s.eventSlug, s.eventName || s.eventSlug);
      });
      const prev = pvFilterEvent;
      eventSelect.innerHTML = '<option value="all">All Events</option>';
      seen.forEach((label, slug) => {
        const opt = document.createElement('option');
        opt.value = slug;
        opt.textContent = label;
        eventSelect.appendChild(opt);
      });
      if (prev !== 'all' && seen.has(prev)) {
        eventSelect.value = prev;
      } else {
        pvFilterEvent = 'all';
        eventSelect.value = 'all';
      }
    }

    const filtered = filterSessions(all);
    if (exportBtn) exportBtn.disabled = filtered.length === 0;

    listEl.innerHTML = '';
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'gb-empty-state';
      empty.textContent = all.length
        ? 'No photo sessions match the selected filter.'
        : 'No saved photo sessions yet. Completed guest sessions are archived here automatically — even when offline.';
      listEl.appendChild(empty);
      return;
    }

    const visibleItems = filtered.slice(0, pvVisibleCount);
    visibleItems.forEach(item => {
      const card = document.createElement('div');
      card.className = 'gb-admin-item pv-admin-item';

      const head = document.createElement('div');
      head.className = 'gb-admin-item-head';

      const info = document.createElement('div');
      info.className = 'gb-admin-item-info';

      const title = document.createElement('div');
      title.className = 'gb-admin-item-title';
      title.textContent = `${item.eventName || 'Memory Tab'} · ${item.styleLabel || (item.printMode === 'photo4r' ? '4R Photo' : 'Receipt Strip')}`;

      const meta = document.createElement('div');
      meta.className = 'gb-admin-item-meta tabular-nums';
      meta.textContent = [
        statusLabel(item.uploadStatus),
        formatBytes(item.sizeBytes || 0),
        item.displayTime || item.eventDate || ''
      ].filter(Boolean).join(' · ');

      info.appendChild(title);
      info.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'gb-admin-item-actions';

      if (item.colorBlob) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-secondary';
        b.textContent = '⬇️ Color';
        b.onclick = () => downloadVaultAsset(item.sessionId, 'color');
        actions.appendChild(b);
      }
      if (item.bwBlob) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-secondary';
        b.textContent = '⬇️ B&W';
        b.onclick = () => downloadVaultAsset(item.sessionId, 'bw');
        actions.appendChild(b);
      }
      if (item.gifBlob) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-secondary';
        b.textContent = '🎞️ GIF';
        b.onclick = () => downloadVaultAsset(item.sessionId, 'gif');
        actions.appendChild(b);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-danger';
      delBtn.textContent = '🗑️ Delete';
      delBtn.onclick = () => deletePhotoVaultSession(item.sessionId);
      actions.appendChild(delBtn);

      head.appendChild(info);
      head.appendChild(actions);
      card.appendChild(head);

      const thumbs = document.createElement('div');
      thumbs.className = 'pv-thumb-strip';

      [
        ['Color', item.colorBlob],
        ['B&W', item.bwBlob],
        ['GIF', item.gifBlob]
      ].forEach(([lbl, blob]) => {
        if (!blob) return;
        const wrap = document.createElement('div');
        wrap.className = 'pv-thumb-card';
        const url = URL.createObjectURL(blob);
        pvObjectUrls.push(url);
        const img = document.createElement('img');
        img.src = url;
        img.alt = `${lbl} output for ${item.sessionId}`;
        img.loading = 'lazy';
        img.decoding = 'async';
        const cap = document.createElement('span');
        cap.className = 'pv-thumb-cap';
        cap.textContent = lbl;
        wrap.appendChild(img);
        wrap.appendChild(cap);
        thumbs.appendChild(wrap);
      });

      card.appendChild(thumbs);
      listEl.appendChild(card);
    });

    if (filtered.length > visibleItems.length) {
      const moreWrap = document.createElement('div');
      moreWrap.className = 'pv-load-more-wrap';
      const remaining = filtered.length - visibleItems.length;
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'btn-secondary';
      moreBtn.textContent = `Show More Sessions (${remaining} more)`;
      moreBtn.onclick = () => {
        pvVisibleCount += PV_PAGE_SIZE;
        return renderPhotoVaultAdmin();
      };
      moreWrap.appendChild(moreBtn);
      listEl.appendChild(moreWrap);
    }
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('boothMemoryWarning', () => {
      if (!isVaultTabVisible()) {
        revokeVaultObjectUrls();
        const listEl = document.getElementById('pv-admin-list');
        if (listEl) listEl.innerHTML = '';
        pvVisibleCount = PV_PAGE_SIZE;
      }
    });
  }

  window.downloadVaultAsset = async function (sessionId, kind) {
    const rec = await dbGetSession(sessionId);
    if (!rec) return;
    const base = rec.fileBase || rec.sessionId;
    if (kind === 'color' && rec.colorBlob) {
      await deliverMemoryTabFile(rec.colorBlob, `${base}_color.jpg`);
    } else if (kind === 'bw' && rec.bwBlob) {
      await deliverMemoryTabFile(rec.bwBlob, `${base}_bw.png`);
    } else if (kind === 'gif' && rec.gifBlob) {
      await deliverMemoryTabFile(rec.gifBlob, `${base}_anim.gif`);
    }
  };

  window.deletePhotoVaultSession = function (sessionId) {
    const run = async () => {
      await dbDeleteSession(sessionId);
      renderPhotoVaultAdmin();
      if (typeof showToast === 'function') showToast('Saved photo session deleted.');
    };
    if (typeof showActionConfirmModal === 'function') {
      showActionConfirmModal({
        title: 'Delete saved photo session?',
        message: 'This removes the Color, Black & White, and GIF copies from this device. This cannot be undone.',
        confirmLabel: 'Delete',
        cancelLabel: 'Cancel',
        onConfirm: run
      });
    } else {
      run();
    }
  };

  window.clearAllPhotoVaultSessions = function () {
    const run = async () => {
      await dbClearSessions();
      renderPhotoVaultAdmin();
      if (typeof showToast === 'function') showToast('All saved photo sessions cleared.');
    };
    if (typeof showActionConfirmModal === 'function') {
      showActionConfirmModal({
        title: 'Clear all saved photos?',
        message: 'Export your event ZIP first if you still need these photos for your client. All local Color, B&W, and GIF backups on this device will be removed.',
        confirmLabel: 'Clear All',
        cancelLabel: 'Keep Photos',
        onConfirm: run
      });
    } else {
      run();
    }
  };

  window.syncPhotoVaultQueueNow = async function () {
    if (pvSyncBusy) return;
    if (navigator.onLine === false) {
      if (typeof showToast === 'function') showToast('Still offline — connect to Wi-Fi or cellular first.');
      return;
    }
    if (typeof isDigitalCopyConfigured !== 'function' || !isDigitalCopyConfigured()) {
      if (typeof showToast === 'function') showToast('Turn on Digital Copies and paste a gallery link first.');
      return;
    }
    pvSyncBusy = true;
    renderPhotoVaultAdmin();
    try {
      if (typeof flushUploadQueue === 'function') {
        await flushUploadQueue();
      }
      if (typeof showToast === 'function') showToast('Queued uploads synced!');
    } catch (e) {
      console.warn('Manual sync failed:', e);
      if (typeof showToast === 'function') showToast('Some uploads could not finish yet.');
    } finally {
      pvSyncBusy = false;
      renderPhotoVaultAdmin();
    }
  };

  window.exportPhotoVaultZip = async function () {
    const exportBtn = document.getElementById('pv-export-zip-btn');
    if (exportBtn) exportBtn.disabled = true;

    try {
      const all = await dbGetAllSessions();
      const filtered = filterSessions(all);
      if (!filtered.length) {
        if (typeof showToast === 'function') showToast('No saved photo sessions to export.');
        return;
      }

      const encoder = new TextEncoder();
      const entries = [];
      const csvRows = [
        ['Session ID', 'Event Name', 'Date', 'Timestamp', 'Print Format', 'Status', 'Total Size (bytes)', 'Color File', 'BW File', 'GIF File']
          .map(csvCell).join(',')
      ];

      const chronological = filtered.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      const baseSlug = pvFilterEvent !== 'all'
        ? pvFilterEvent
        : slugify(currentEventLabel());
      const todayStr = dateStampParts(new Date()).dateStr;
      const rootFolder = `${baseSlug}_Photos_${todayStr}`;

      chronological.forEach((rec, idx) => {
        const eventFolder = `${rec.eventSlug || baseSlug}_${rec.eventDate || todayStr}`;
        const seq = String(idx + 1).padStart(3, '0');
        const stem = `${seq}_${rec.fileBase || rec.sessionId}`;

        const colorPath = rec.colorBlob ? `${eventFolder}/Color/${stem}_color.jpg` : '';
        const bwPath = rec.bwBlob ? `${eventFolder}/BW/${stem}_bw.png` : '';
        const gifPath = rec.gifBlob ? `${eventFolder}/GIF/${stem}_anim.gif` : '';

        if (rec.colorBlob) {
          entries.push({ path: `${rootFolder}/${colorPath}`, blob: rec.colorBlob, date: new Date(rec.createdAt || Date.now()) });
        }
        if (rec.bwBlob) {
          entries.push({ path: `${rootFolder}/${bwPath}`, blob: rec.bwBlob, date: new Date(rec.createdAt || Date.now()) });
        }
        if (rec.gifBlob) {
          entries.push({ path: `${rootFolder}/${gifPath}`, blob: rec.gifBlob, date: new Date(rec.createdAt || Date.now()) });
        }

        csvRows.push([
          rec.sessionId,
          rec.eventName || 'Memory Tab',
          rec.eventDate || todayStr,
          rec.displayTime || rec.timestampIso || '',
          rec.styleLabel || rec.printMode || '',
          statusLabel(rec.uploadStatus),
          rec.sizeBytes || 0,
          colorPath,
          bwPath,
          gifPath
        ].map(csvCell).join(','));
      });

      const readmeText = [
        'MEMORY TAB — EVENT PHOTO VAULT EXPORT',
        `Exported: ${new Date().toLocaleString()}`,
        `Total Sessions: ${chronological.length}`,
        '',
        'Folders are organized by Event Name and Date:',
        '  <Event>_<Date>/Color/   (Full-colour photo strips & 4R prints)',
        '  <Event>_<Date>/BW/      (Black & white thermal versions)',
        '  <Event>_<Date>/GIF/     (Animated GIFs)',
        '',
        'See Photos-Index.csv for the complete timestamped manifest.'
      ].join('\n');

      entries.push({
        path: `${rootFolder}/Photos-Index.csv`,
        bytes: encoder.encode(csvRows.join('\n')),
        date: new Date()
      });
      entries.push({
        path: `${rootFolder}/README.txt`,
        bytes: encoder.encode(readmeText),
        date: new Date()
      });

      const zipBlob = await buildMemoryTabZipBlob(entries);
      await deliverMemoryTabFile(zipBlob, `${rootFolder}.zip`);
      if (typeof showToast === 'function') showToast(`Exported ${chronological.length} photo session(s).`);
    } catch (e) {
      console.error('Photo vault ZIP export failed:', e);
      if (typeof showToast === 'function') showToast('Could not create photo ZIP export.');
    } finally {
      if (exportBtn) exportBtn.disabled = false;
    }
  };
})();
