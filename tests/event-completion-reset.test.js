const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

/* ---------- In-Memory IndexedDB Mock (supports Vault, Guestbook & Upload Queue) ---------- */
function createMockIndexedDB(backingStores) {
  // backingStores: Map<dbName, Map<storeName, Map<key, record>>>
  const cloneRec = (val) => {
    if (val === null || val === undefined) return val;
    if (val instanceof Blob) return val;
    if (typeof val !== 'object') return val;
    if (Array.isArray(val)) return val.map(cloneRec);
    const out = {};
    Object.keys(val).forEach((k) => {
      const v = val[k];
      if (v instanceof Blob) {
        out[k] = v;
      } else if (v instanceof Uint8Array) {
        out[k] = new Uint8Array(v);
      } else if (typeof v === 'object' && v !== null) {
        out[k] = cloneRec(v);
      } else {
        out[k] = v;
      }
    });
    return out;
  };

  function makeRequest(exec) {
    const req = {
      result: null,
      error: null,
      onsuccess: null,
      onerror: null,
      onupgradeneeded: null
    };
    setImmediate(() => {
      try {
        exec(req);
      } catch (err) {
        req.error = err;
        if (typeof req.onerror === 'function') req.onerror({ target: req });
      }
    });
    return req;
  }

  return {
    open(dbName) {
      if (!backingStores.has(dbName)) backingStores.set(dbName, new Map());
      const storesMap = backingStores.get(dbName);
      const req = {
        result: null,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null
      };
      setImmediate(() => {
        const dbApi = {
          objectStoreNames: {
            contains: (name) => storesMap.has(name)
          },
          createObjectStore(name, opts) {
            if (!storesMap.has(name)) storesMap.set(name, new Map());
            return {
              keyPath: opts && opts.keyPath,
              createIndex() {}
            };
          },
          transaction(storeName) {
            if (!storesMap.has(storeName)) storesMap.set(storeName, new Map());
            const kv = storesMap.get(storeName);
            const tx = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore() {
                return {
                  get(key) {
                    return makeRequest((r) => {
                      r.result = kv.has(key) ? cloneRec(kv.get(key)) : undefined;
                      if (typeof r.onsuccess === 'function') r.onsuccess({ target: r });
                    });
                  },
                  getAll() {
                    return makeRequest((r) => {
                      r.result = Array.from(kv.values()).map(cloneRec);
                      if (typeof r.onsuccess === 'function') r.onsuccess({ target: r });
                    });
                  },
                  put(record, explicitKey) {
                    const kp = dbName === 'memorytab_photo_vault_v1'
                      ? 'sessionId'
                      : (dbName === 'memorytab-upload-queue' ? 'session' : 'id');
                    const key = explicitKey !== undefined ? explicitKey : record[kp];
                    kv.set(key, cloneRec(record));
                    return makeRequest((r) => {
                      r.result = key;
                      if (typeof r.onsuccess === 'function') r.onsuccess({ target: r });
                    });
                  },
                  delete(key) {
                    kv.delete(key);
                    return makeRequest((r) => {
                      r.result = undefined;
                      if (typeof r.onsuccess === 'function') r.onsuccess({ target: r });
                    });
                  },
                  clear() {
                    kv.clear();
                    return makeRequest((r) => {
                      r.result = undefined;
                      if (typeof r.onsuccess === 'function') r.onsuccess({ target: r });
                    });
                  }
                };
              }
            };
            setImmediate(() => {
              if (typeof tx.oncomplete === 'function') tx.oncomplete();
            });
            return tx;
          },
          close() {}
        };
        req.result = dbApi;
        if (typeof req.onupgradeneeded === 'function') req.onupgradeneeded({ target: req });
        if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
      });
      return req;
    }
  };
}

function createHarness(opts = {}) {
  const lsStore = opts.localStorageMap || new Map();
  const idbStores = opts.idbStores || new Map();
  const toasts = [];

  const elements = new Map();
  const makeEl = (id) => ({
    id,
    innerHTML: '',
    textContent: '',
    innerText: '',
    value: '',
    hidden: false,
    disabled: false,
    style: {},
    dataset: {},
    children: [],
    classList: {
      set: new Set(),
      add(c) { this.set.add(c); },
      remove(c) { this.set.delete(c); },
      contains(c) { return this.set.has(c); },
      toggle(c, force) {
        if (force === undefined) {
          if (this.set.has(c)) this.set.delete(c);
          else this.set.add(c);
        } else if (force) this.set.add(c);
        else this.set.delete(c);
      }
    },
    insertBefore(node) { this.children.unshift(node); if (node && node.id) elements.set(node.id, node); },
    appendChild(node) { this.children.push(node); if (node && node.id) elements.set(node.id, node); },
    focus() {},
    scrollIntoView() {},
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  });

  [
    'event-preset-manager-root', 'page-admin', 'page-start',
    'display-cta-btn', 'ed-cta-btn', 'photo-vault-card', 'pv-admin-list',
    'gb-admin-list', 'post-print-qr', 'qrcode'
  ].forEach((id) => elements.set(id, makeEl(id)));

  // Pre-seed LicenseSeat protection keys
  if (!lsStore.has('licenseseat_token')) lsStore.set('licenseseat_token', 'ls_live_license_token_xyz');
  if (!lsStore.has('memorytab_license_device_id')) lsStore.set('memorytab_license_device_id', 'device_uuid_001');

  const sigCode = fs.readFileSync(path.join(root, 'www/js/signature-collections.js'), 'utf8');
  const photo4rCode = fs.readFileSync(path.join(root, 'www/js/photo4r.js'), 'utf8');
  const templatesCode = fs.readFileSync(path.join(root, 'www/js/templates.js'), 'utf8');
  const statsCode = fs.readFileSync(path.join(root, 'www/js/stats.js'), 'utf8');
  const vaultCode = fs.readFileSync(path.join(root, 'www/js/photo-vault.js'), 'utf8');
  const gbCode = fs.readFileSync(path.join(root, 'www/js/guestbook.js'), 'utf8');
  const eventCode = fs.readFileSync(path.join(root, 'www/js/event-presets.js'), 'utf8');

  const runtime = {
    currentStep: opts.currentStep || 'start',
    isAdminOpen: false,
    captureSessionInFlight: false,
    countdownCancelledCount: 0,
    webcamStoppedCount: 0,
    guestbookCleanedCount: 0,
    paymentResetCount: 0,
    goToStartCount: 0,
    capturedPhotos: [],
    motionFrames: [],
    currentDownloadUrl: '',
    uploadPromise: null,
    deliveryState: 'off',
    currentSessionId: '',
    activePrintJob: null,
    pendingPrintQueue: [],
    lastPrintCache: null,
    reprintBusy: false
  };

  const sandbox = {
    console, Math, Date, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error, Promise,
    Uint8Array, Uint32Array, DataView, Blob, TextEncoder,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, atob, btoa,
    setTimeout, clearTimeout, devicePixelRatio: 1,
    indexedDB: createMockIndexedDB(idbStores),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL() {} },
    document: {
      documentElement: makeEl('html'),
      body: makeEl('body'),
      createElement: (tag) => makeEl(`el_${tag}`),
      getElementById: (id) => elements.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {}
    },
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => { lsStore.set(String(k), String(v)); },
      removeItem: (k) => { lsStore.delete(k); }
    },
    navigator: { userAgent: 'node', onLine: opts.onLine !== false },
    window: null,
    config: Object.assign({
      eventTitle: 'Memory Tab',
      printEventName: '',
      celebrationName: '',
      celebrationAge: '',
      printEventDate: '',
      printMessage: '',
      receiptHeaderTitle: 'Memory Tab',
      receiptHeaderSub: 'RECEIPT MEMORY #001',
      receiptFooterText: 'Thank you!',
      brandEnabled: true,
      brandLogoPlacement: 'auto',
      brandLogoScale: 100,
      printLogoData: 'data:image/png;base64,BUSINESS_LOGO_DATA',
      brandKit: {
        logos: [{ id: 'logo_1', name: 'Studio Crest', dataUrl: 'data:image/png;base64,CREST' }],
        colors: ['#28231F', '#F5F2EB'],
        assets: [],
        defaultText: 'Studio Default',
        defaultFooter: 'Keep forever'
      },
      paperWidth: 576,
      paperHeight: 1100,
      printMode: 'photo4r',
      photo4rStyle: 'd',
      enableColorPhoto: true,
      enableReceiptStrip: true,
      customLayouts4R: [
        {
          id: 'custom_master_1',
          name: 'Master Custom Layout',
          code: 'MC',
          kind: 'photo4r',
          size: '4x6',
          canvasW: 1200,
          canvasH: 1800,
          elements: [{ id: 'p1', type: 'photo', x: 60, y: 60, w: 1080, h: 1080 }]
        }
      ],
      customReceiptLayouts: [],
      eventCustomLayouts: {},
      customLayoutAssets: {
        asset_png_1: { id: 'asset_png_1', name: 'Gold Ribbon PNG', dataUrl: 'data:image/png;base64,RIBBON' }
      },
      customStickerImages4R: { stk_1: 'data:image/png;base64,STK1' },
      layoutDesigns4R: {},
      order4RTemplates: [],
      orderReceiptLayouts: [],
      selected4RTemplates: [],
      designSettings4R: {},
      enabled4RTemplates: {},
      enabledLayouts: {},
      eventPresets: [],
      activeEventPresetId: '',
      previousActiveEventSnapshot: null,
      eventGuestMode: 'select',
      enabledFormats: { '4x6': true, '4x6l': true, '2x6': true, receipt: true },
      enabledPhotoCounts: { '1': true, '2': true, '3': true, '4': true },
      enabledCollections: {
        sage_botanical: true, soft_picnic: true, editorial_bw: true,
        seoul_four_cut: true, champagne_wedding: true, film_35mm: true, existing: true
      },
      eventDefaultFormat: 'auto',
      eventDefaultReceiptLayout: 'receipt',
      eventDefaultPhotoCount: 0,
      eventCollectionBg4R: '',
      boothAcceptingGuests: true,
      boothClosedEventName: '',
      captureSound: {
        profile: 'korean-booth',
        shutterSound: 'korean-booth',
        shutterEnabled: true,
        countdownBeepEnabled: true,
        voiceEnabled: true,
        voiceGender: 'female',
        voiceLanguage: 'en',
        voiceFinalAnnouncement: 'say-cheese',
        voiceSmileEnabled: true,
        voiceVolume: 80,
        volume: 80
      }
    }, opts.initialConfig || {}),
    layoutDesignImages4R: {},
    layoutDesignImages: {},
    NATIVE_H: 1100,
    thumbMode: false,
    blankMode: false,
    currentStep: 'start',
    make4RThumb: (id) => `data:image/png;base64,thumb4r_${id}`,
    makeLayoutThumb: (id) => `data:image/png;base64,thumbrcpt_${id}`,
    isPhoto4RMode: () => sandbox.config.printMode === 'photo4r',
    selectedStyleName: () => 'Selected Layout',
    selected4RStyle: 'd',
    selectedLayout: 'receipt',
    saveConfig: () => {
      lsStore.set('encantar_config_v1', JSON.stringify(sandbox.config));
    },
    syncAdminFields() {},
    applyAdminSettings() {},
    buildLayoutTiles() {},
    showToast: (msg) => { toasts.push(msg); },
    notify(msg) { toasts.push(msg); },
    updatePrinterPill() {},
    builderOpenForEvent: ({ entry, onSave }) => {
      const cid = entry.customLayoutId || ('evlay_' + Math.random().toString(36).slice(2, 8));
      sandbox.config.eventCustomLayouts[cid] = {
        id: cid,
        name: entry.name || 'Custom Copy',
        kind: entry.format === 'receipt' ? 'receipt' : 'photo4r',
        size: entry.format || '4x6',
        photoVariation: entry.photoCount || 4,
        items: [{ id: 's1', type: 'slot', x: 60, y: 60, w: 1080, h: 1080 }],
        textOverrides: {}
      };
      if (typeof onSave === 'function') onSave(sandbox.config.eventCustomLayouts[cid]);
    }
  };

  // Load persisted config from localStorage when simulating reload
  if (opts.loadFromStorage && lsStore.has('encantar_config_v1')) {
    const saved = JSON.parse(lsStore.get('encantar_config_v1'));
    sandbox.config = Object.assign(sandbox.config, saved);
  }

  sandbox.window = sandbox;
  sandbox.window.document = sandbox.document;
  sandbox.window.location = { href: 'http://localhost:3000/' };
  sandbox.globalThis = sandbox;

  // Wire booth runtime lifecycle bridge matching app.js semantics directly against the shared IDB stores
  sandbox.window.MemoryTabBoothLifecycle = {
    isAcceptingGuestSessions: () => sandbox.config.boothAcceptingGuests !== false,
    setGuestSessionsAccepted: (accepted, eventName) => {
      sandbox.config.boothAcceptingGuests = !!accepted;
      sandbox.config.boothClosedEventName = accepted ? '' : String(eventName || '');
    },
    beginGuestSessionSim: () => {
      if (sandbox.config.boothAcceptingGuests === false) return false;
      return true;
    },
    getPrintRuntimeSummary: (presetId) => {
      const a = runtime.activePrintJob;
      const activeMatch = !!(a && a.status === 'printing' && (!presetId || !a.eventId || a.eventId === presetId));
      const repMatch = !!(runtime.reprintBusy && runtime.lastPrintCache && (!presetId || !runtime.lastPrintCache.eventId || runtime.lastPrintCache.eventId === presetId));
      const queuedCopies = (a && (!presetId || !a.eventId || a.eventId === presetId) && !a.cancelPendingRequested)
        ? Math.max(0, (a.totalCopies || 1) - (a.completedCopies || 0) - 1)
        : 0;
      const queued = runtime.pendingPrintQueue.filter((j) => j && !j.cancelled && (!presetId || !j.eventId || j.eventId === presetId));
      const hasCache = !!(runtime.lastPrintCache && (!presetId || !runtime.lastPrintCache.eventId || runtime.lastPrintCache.eventId === presetId) && !repMatch);
      return {
        activePhysicalRunning: activeMatch || repMatch,
        pendingCopiesCount: queuedCopies + queued.length,
        hasPendingPrintCache: hasCache,
        pendingTotalCount: queuedCopies + queued.length + (hasCache ? 1 : 0)
      };
    },
    cancelPendingPrintsForEvent: (presetId) => {
      let cancelledPending = 0;
      let deferredActive = 0;
      const a = runtime.activePrintJob;
      if (a && (!presetId || !a.eventId || a.eventId === presetId)) {
        const rem = Math.max(0, (a.totalCopies || 1) - (a.completedCopies || 0) - 1);
        if (!a.cancelPendingRequested) {
          a.cancelPendingRequested = true;
          cancelledPending += rem;
        }
        deferredActive = 1;
      }
      if (runtime.reprintBusy && runtime.lastPrintCache && (!presetId || !runtime.lastPrintCache.eventId || runtime.lastPrintCache.eventId === presetId)) {
        deferredActive++;
      }
      const keep = [];
      runtime.pendingPrintQueue.forEach((j) => {
        if (!j || (presetId && j.eventId && j.eventId !== presetId)) keep.push(j);
        else cancelledPending++;
      });
      runtime.pendingPrintQueue = keep;
      let clearedCache = false;
      if (runtime.lastPrintCache && !runtime.reprintBusy && !(a && a.status === 'printing')) {
        if (!presetId || !runtime.lastPrintCache.eventId || runtime.lastPrintCache.eventId === presetId) {
          runtime.lastPrintCache = null;
          clearedCache = true;
        }
      }
      return { cancelledPending, clearedCache, activePrintPreserved: deferredActive > 0, deferredActiveCount: deferredActive };
    },
    getInMemorySessionSummary: (presetId) => {
      const m = !presetId || sandbox.config.activeEventPresetId === presetId;
      return {
        hasCaptured: !!(m && runtime.capturedPhotos.length > 0),
        capturedFrameCount: m ? runtime.capturedPhotos.length : 0,
        hasQrActive: !!(m && (runtime.currentDownloadUrl || runtime.uploadPromise)),
        captureInFlight: !!(m && runtime.captureSessionInFlight)
      };
    },
    clearInMemoryPhotosForEvent: (presetId) => {
      const m = !presetId || sandbox.config.activeEventPresetId === presetId;
      if (!m) return { clearedFrames: 0 };
      const count = runtime.capturedPhotos.length;
      runtime.countdownCancelledCount++;
      runtime.captureSessionInFlight = false;
      runtime.webcamStoppedCount++;
      runtime.capturedPhotos = [];
      runtime.motionFrames = [];
      if (!runtime.reprintBusy && !(runtime.activePrintJob && runtime.activePrintJob.status === 'printing')) {
        if (runtime.lastPrintCache && (!presetId || !runtime.lastPrintCache.eventId || runtime.lastPrintCache.eventId === presetId)) {
          runtime.lastPrintCache = null;
        }
      }
      return { clearedFrames: count };
    },
    stopGuestOperationsForEventClose: (preset) => {
      const pid = preset && preset.id ? preset.id : '';
      const pr = sandbox.window.MemoryTabBoothLifecycle.cancelPendingPrintsForEvent(pid);
      runtime.countdownCancelledCount++;
      runtime.captureSessionInFlight = false;
      runtime.guestbookCleanedCount++;
      if (!pr.activePrintPreserved) {
        runtime.paymentResetCount++;
        runtime.webcamStoppedCount++;
        runtime.capturedPhotos = [];
        runtime.motionFrames = [];
        if (runtime.currentStep !== 'start' && !runtime.isAdminOpen) runtime.goToStartCount++;
      }
      sandbox.window.MemoryTabBoothLifecycle.setGuestSessionsAccepted(false, preset && preset.name ? preset.name : '');
      return { activePrintPreserved: pr.activePrintPreserved, cancelledPendingPrints: pr.cancelledPending };
    },
    inspectUploadQueueForEvent: async (preset, knownSessionIds) => {
      const dbMap = idbStores.get('memorytab-upload-queue');
      const storeMap = dbMap && dbMap.get('queue');
      const items = storeMap ? Array.from(storeMap.values()) : [];
      const matched = items.filter((it) => (it.eventId ? it.eventId === preset.id : (knownSessionIds && knownSessionIds.has(it.session))));
      const hasActiveQr = !!(sandbox.config.activeEventPresetId === preset.id && (runtime.currentDownloadUrl || runtime.uploadPromise));
      return { queuedUploadsCount: matched.length, hasActiveQr, totalCount: matched.length + (hasActiveQr ? 1 : 0) };
    },
    clearTemporaryQrAndSessionDataForEvent: async (preset, knownSessionIds) => {
      const dbMap = idbStores.get('memorytab-upload-queue');
      const storeMap = dbMap && dbMap.get('queue');
      let removedQueueItems = 0;
      if (storeMap) {
        for (const [k, it] of Array.from(storeMap.entries())) {
          const belongs = it.eventId ? it.eventId === preset.id : (knownSessionIds && knownSessionIds.has(it.session));
          if (belongs) {
            storeMap.delete(k);
            removedQueueItems++;
          }
        }
      }
      const m = sandbox.config.activeEventPresetId === preset.id;
      let clearedActiveQr = false;
      if (m) {
        if (runtime.currentDownloadUrl || runtime.uploadPromise) clearedActiveQr = true;
        runtime.currentDownloadUrl = '';
        runtime.uploadPromise = null;
        runtime.deliveryState = 'off';
        runtime.currentSessionId = '';
        runtime.paymentResetCount++;
      }
      return { removedQueueItems, clearedActiveQr };
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(sigCode, sandbox, { filename: 'www/js/signature-collections.js' });
  vm.runInContext(photo4rCode, sandbox, { filename: 'www/js/photo4r.js' });
  vm.runInContext(templatesCode, sandbox, { filename: 'www/js/templates.js' });
  vm.runInContext(statsCode, sandbox, { filename: 'www/js/stats.js' });
  vm.runInContext(vaultCode, sandbox, { filename: 'www/js/photo-vault.js' });
  vm.runInContext(gbCode, sandbox, { filename: 'www/js/guestbook.js' });
  vm.runInContext(eventCode, sandbox, { filename: 'www/js/event-presets.js' });
  vm.runInContext('if (typeof loadStats === "function") loadStats();', sandbox);

  const flushTick = () => new Promise((r) => setImmediate(r));

  async function seedVaultSession({ sessionId, eventId, eventName, eventSlug, hasGif = true }) {
    const dbName = 'memorytab_photo_vault_v1';
    if (!idbStores.has(dbName)) idbStores.set(dbName, new Map());
    const db = idbStores.get(dbName);
    if (!db.has('sessions')) db.set('sessions', new Map());
    db.get('sessions').set(sessionId, {
      sessionId,
      eventId,
      eventName,
      eventSlug,
      eventDate: '2026-10-18',
      createdAt: Date.now(),
      colorBlob: new Blob(['color'], { type: 'image/jpeg' }),
      bwBlob: new Blob(['bw'], { type: 'image/png' }),
      gifBlob: hasGif ? new Blob(['gif'], { type: 'image/gif' }) : null,
      sizeBytes: 300,
      uploadStatus: 'queued'
    });
    await flushTick();
  }

  async function seedGuestbookRecording({ id, eventId, eventName, eventSlug, kind = 'video' }) {
    const dbName = 'memorytab_guestbook_v1';
    if (!idbStores.has(dbName)) idbStores.set(dbName, new Map());
    const db = idbStores.get(dbName);
    if (!db.has('recordings')) db.set('recordings', new Map());
    db.get('recordings').set(id, {
      id,
      eventId,
      kind,
      eventName,
      eventSlug,
      eventDate: '2026-10-18',
      createdAt: Date.now(),
      durationSec: 12,
      sizeBytes: 1024,
      blob: new Blob(['gb-media'], { type: kind === 'video' ? 'video/webm' : 'audio/webm' })
    });
    await flushTick();
  }

  function seedUploadQueue({ session, eventId, eventName }) {
    const dbName = 'memorytab-upload-queue';
    if (!idbStores.has(dbName)) idbStores.set(dbName, new Map());
    const db = idbStores.get(dbName);
    if (!db.has('queue')) db.set('queue', new Map());
    db.get('queue').set(session, {
      session,
      eventId,
      eventName,
      createdAt: Date.now(),
      files: [{ kind: 'color', filename: `${session}.jpg`, dataUrl: 'data:image/jpeg;base64,AA==' }]
    });
  }

  return {
    sandbox,
    runtime,
    lsStore,
    idbStores,
    toasts,
    rootEl: elements.get('event-preset-manager-root'),
    run: (code) => vm.runInContext(code, sandbox),
    flushTick,
    seedVaultSession,
    seedGuestbookRecording,
    seedUploadQueue
  };
}

async function runTests() {
  /* =========================================================
     1. Dashboard Actions (6 clear labels) & Confirmation UIs
     ========================================================= */
  {
    const h = createHarness();
    h.run(`
      openEventWizard('create');
      evtWizardField('name', 'Aria 18th Birthday');
      evtWizardField('celebrantName', 'Aria Reyes');
      evtWizardField('eventDate', 'November 14, 2026');
      evtWizardMakeDefaultTemplate(true, 'sig_sage_botanical_4x6_4');
      evtWizardSetStep(2);
      evtWizardEditEntryDesign(evtWizardDraft.eventLayouts[0].entryId);
      // Customize copied layout without modifying master templates
      config.eventCustomLayouts[evtWizardDraft.eventLayouts[0].customLayoutId].textOverrides = { headline: 'Aria @ 18' };
      saveEventWizard();
    `);

    h.run('renderEventPresetsAdmin()');
    const html = h.rootEl.innerHTML;
    ['Start Event', 'Finish Event', 'Edit Event', 'Duplicate Event', 'Reset Event', 'Delete Event'].forEach((label) => {
      assert.ok(html.includes(label), `Dashboard card must display clear action label "${label}"`);
    });

    const preset = h.sandbox.config.eventPresets[0];
    const customId = preset.settings.eventLayouts[0].customLayoutId;
    assert.ok(customId && customId.startsWith('evlay_'), 'Event customized copy uses evlay_ ID');

    // Finish confirmation UI
    h.run(`askFinishEventPreset('${preset.id}')`);
    assert.match(h.rootEl.innerHTML, /Confirm Finish Event/);
    assert.match(h.rootEl.innerHTML, /keeps all layouts, photos/);
    h.run("askFinishEventPreset('')");
    assert.ok(!h.rootEl.innerHTML.includes('Confirm Finish Event'));
  }

  /* =========================================================
     2. Finish Event: guest stop, pending capture/print vs active physical print, completion state
     ========================================================= */
  {
    const h = createHarness();
    h.run(`
      openEventWizard('create');
      evtWizardField('name', 'Leo & Maya Reception');
      evtWizardMakeDefaultTemplate(true, 'sig_champagne_wedding_4x6_4');
      saveEventWizard();
    `);
    const evt = h.sandbox.config.eventPresets[0];
    const customId = evt.settings.eventLayouts[0].customLayoutId || '';

    // Simulate active physical print running copy 1 of 3 + queued job + active capture flag
    h.runtime.activePrintJob = {
      id: 'prj_active',
      eventId: evt.id,
      mode: '4r',
      status: 'printing',
      totalCopies: 3,
      completedCopies: 0,
      cancelPendingRequested: false
    };
    h.runtime.pendingPrintQueue = [
      { id: 'pq_1', eventId: evt.id, mode: '4r', copies: 1, cancelled: false },
      { id: 'pq_other', eventId: 'evt_other', mode: '4r', copies: 1, cancelled: false }
    ];
    h.runtime.captureSessionInFlight = true;
    h.sandbox.statBump('sessions');
    h.sandbox.recordPhotoPrint();

    await h.seedVaultSession({ sessionId: 'sess_leo_1', eventId: evt.id, eventName: evt.name, eventSlug: 'leo-maya-reception' });
    await h.seedGuestbookRecording({ id: 'gb_leo_1', eventId: evt.id, eventName: evt.name, eventSlug: 'leo-maya-reception' });

    const fin = h.run(`finishEventPreset('${evt.id}', { confirmed: true })`);
    assert.equal(fin.ok, true);
    assert.equal(fin.activePrintPreserved, true, 'Must report active physical print was kept running safely');
    assert.equal(h.runtime.activePrintJob.status, 'printing', 'Active physical print job must NOT be aborted');
    assert.equal(h.runtime.activePrintJob.cancelPendingRequested, true, 'Pending future copies 2-3 must be cancelled safely');
    assert.deepEqual(h.runtime.pendingPrintQueue.map((j) => j.id), ['pq_other'], 'Pending queue for finished event cleared, other events untouched');
    assert.equal(h.runtime.captureSessionInFlight, false, 'In-flight capture stopped safely');
    assert.equal(h.sandbox.config.boothAcceptingGuests, false, 'Booth must stop accepting new guest sessions');
    assert.equal(h.sandbox.window.MemoryTabBoothLifecycle.beginGuestSessionSim(), false, 'New guest sessions blocked while closed');
    assert.equal(evt.status, 'completed');
    assert.ok(evt.completedAt);
    assert.equal(h.sandbox.config.activeEventPresetId, '', 'Event must be deactivated cleanly on finish');
    assert.equal(h.run("getAllowedTemplatesForGuest('photo4r').length"), 114, 'Unrestricted gallery restored after Finish Event');

    // Vault & guestbook & branding & layouts remain intact
    const vSum = await h.sandbox.inspectEventActivitySummary(evt.id);
    assert.equal(vSum.photoSessionsTotal, 1, 'Finished event photos preserved');
    assert.equal(vSum.guestbookTotal, 1, 'Finished event guestbook preserved');
    assert.equal(h.sandbox.config.printLogoData, 'data:image/png;base64,BUSINESS_LOGO_DATA');
    if (customId) assert.ok(h.sandbox.config.eventCustomLayouts[customId], 'Custom layout copy preserved');
  }

  /* =========================================================
     3-7. Selective Reset Event (A, B, C with confirmation, D, E), Multi-Event Isolation & Recoverable Undo
     ========================================================= */
  {
    const h = createHarness();
    // Event A and Event B share the exact same display name to verify strict eventId isolation!
    h.run(`
      openEventWizard('create');
      evtWizardField('name', 'Shared Gala Name');
      evtWizardField('celebrantName', 'Host One');
      evtWizardField('eventDate', '2026-11-20');
      evtWizardMakeDefaultTemplate(true, 'sig_editorial_bw_4x6_4');
      evtWizardSetStep(2);
      evtWizardEditEntryDesign(evtWizardDraft.eventLayouts[0].entryId);
      config.eventCustomLayouts[evtWizardDraft.eventLayouts[0].customLayoutId].textOverrides = { headline: 'Gala A Copy' };
      saveEventWizard();
    `);
    const evtA = h.sandbox.config.eventPresets[0];
    const evtACustomId = evtA.settings.eventLayouts[0].customLayoutId;

    h.run(`
      openEventWizard('create');
      evtWizardField('name', 'Shared Gala Name');
      evtWizardField('celebrantName', 'Host Two');
      evtWizardField('eventDate', '2026-12-05');
      evtWizardMakeDefaultTemplate(true, 'sig_soft_picnic_4x6_2');
      saveEventWizard();
    `);
    const evtB = h.sandbox.config.eventPresets[1];

    // Activate A and record stats + paper roll
    h.run(`activateEventPreset('${evtA.id}')`);
    h.sandbox.statBump('sessions');
    h.sandbox.statBump('photoSets');
    h.sandbox.recordPrintedCopy(1100);
    h.sandbox.statBump('printJobs');
    const rollBefore = h.run('stats.rollUsedDots');
    assert.ok(rollBefore > 1000, 'Paper roll counter recorded thermal usage');

    // Switch to B and record B stats too
    h.run(`activateEventPreset('${evtB.id}')`);
    h.sandbox.statBump('sessions');
    h.sandbox.recordPhotoPrint();
    // Switch back to A
    h.run(`activateEventPreset('${evtA.id}')`);

    // Seed IndexedDB activity for A, B, AND an ambiguous untagged legacy session with same name
    await h.seedVaultSession({ sessionId: 'va_1', eventId: evtA.id, eventName: 'Shared Gala Name', eventSlug: 'shared-gala-name' });
    await h.seedVaultSession({ sessionId: 'va_2', eventId: evtA.id, eventName: 'Shared Gala Name', eventSlug: 'shared-gala-name' });
    await h.seedVaultSession({ sessionId: 'vb_1', eventId: evtB.id, eventName: 'Shared Gala Name', eventSlug: 'shared-gala-name' });
    await h.seedVaultSession({ sessionId: 'v_legacy_ambig', eventId: '', eventName: 'Shared Gala Name', eventSlug: 'shared-gala-name' });

    await h.seedGuestbookRecording({ id: 'gba_1', eventId: evtA.id, eventName: 'Shared Gala Name', eventSlug: 'shared-gala-name', kind: 'video' });
    await h.seedGuestbookRecording({ id: 'gba_2', eventId: evtA.id, eventName: 'Shared Gala Name', eventSlug: 'shared-gala-name', kind: 'audio' });
    await h.seedGuestbookRecording({ id: 'gbb_1', eventId: evtB.id, eventName: 'Shared Gala Name', eventSlug: 'shared-gala-name', kind: 'video' });

    h.seedUploadQueue({ session: 'va_1', eventId: evtA.id, eventName: 'Shared Gala Name' });
    h.seedUploadQueue({ session: 'vb_1', eventId: evtB.id, eventName: 'Shared Gala Name' });

    // Seed in-memory session & QR + pending print queue for A
    h.runtime.capturedPhotos = [{ frame: 1 }, { frame: 2 }];
    h.runtime.currentDownloadUrl = 'https://gallery.example/session/va_1';
    h.runtime.currentSessionId = 'va_1';
    h.runtime.lastPrintCache = { mode: '4r', at: Date.now(), eventId: evtA.id };
    h.runtime.pendingPrintQueue = [{ id: 'pqa_1', eventId: evtA.id, cancelled: false }];

    // 3. Inspection shows EXACT counts for Event A without leaking Event B or ambiguous legacy items
    const summaryA = await h.sandbox.inspectEventActivitySummary(evtA.id);
    assert.equal(summaryA.photoSessionsTotal, 3, '2 Vault sessions + 1 active in-memory session');
    assert.equal(summaryA.photoFilesTotal, 8, '6 vault files (2*3) + 2 in-memory frames');
    assert.equal(summaryA.guestbookTotal, 2, 'Strictly Event A 2 guestbook items');
    assert.equal(summaryA.pendingPrintJobsTotal, 2, '1 queued print + 1 cached reprint');
    assert.equal(summaryA.qrDataTotal, 2, '1 queued offline upload + 1 active QR link');

    // Open Reset modal UI & verify numbers appear
    await h.sandbox.openResetEventModal(evtA.id);
    assert.match(h.rootEl.innerHTML, /3 sessions \(8 files\)/);
    assert.match(h.rootEl.innerHTML, /2 recordings \(1 video, 1 audio\)/);
    assert.match(h.rootEl.innerHTML, /Kept safe by default/);

    // Guardrail 1: Cannot submit when nothing is selected
    const emptyRes = await h.sandbox.executeEventReset(evtA.id, {});
    assert.equal(emptyRes.ok, false);

    // Guardrail 2: Option C MUST block if guestbook recordings exist & confirmGuestbook is false
    const unconfirmedGb = await h.sandbox.executeEventReset(evtA.id, { clearGuestbook: true, confirmGuestbook: false });
    assert.equal(unconfirmedGb.ok, false);
    assert.match(unconfirmedGb.error, /Guestbook warning/);

    // Option E (Clear all selected activity) + explicit Guestbook confirmation (soft recycle default)
    const resetRes = await h.sandbox.executeEventReset(evtA.id, { clearAll: true, confirmGuestbook: true });
    assert.equal(resetRes.ok, true);
    assert.equal(resetRes.cleared.photoSessions, 2);
    assert.equal(resetRes.cleared.inMemoryFrames, 2);
    assert.equal(resetRes.cleared.guestbookRecordings, 2);
    assert.equal(resetRes.cleared.qrQueueItems, 1);
    assert.equal(resetRes.cleared.clearedActiveQr, true);
    assert.equal(resetRes.cleared.clearedPrintCache, true);
    assert.equal(resetRes.cleared.statsCleared, true);

    // Event A active queries now show 0
    const afterA = await h.sandbox.inspectEventActivitySummary(evtA.id);
    assert.equal(afterA.photoSessionsTotal, 0);
    assert.equal(afterA.guestbookTotal, 0);
    assert.equal(afterA.pendingPrintJobsTotal, 0);
    assert.equal(afterA.qrDataTotal, 0);
    assert.equal(afterA.recoverableTotal, 4, '2 photo sessions + 2 guestbook items safely in recoverable backup');

    // Event B + ambiguous legacy session + global hardware + LicenseSeat + branding + master templates MUST BE 100% INTACT
    const afterB = await h.sandbox.inspectEventActivitySummary(evtB.id);
    assert.equal(afterB.photoSessionsTotal, 1, 'Event B vault session completely untouched');
    assert.equal(afterB.guestbookTotal, 1, 'Event B guestbook recording completely untouched');
    assert.equal(afterB.qrDataTotal, 1, 'Event B offline QR upload queue completely untouched');
    assert.ok(h.idbStores.get('memorytab_photo_vault_v1').get('sessions').has('v_legacy_ambig'), 'Ambiguous untagged record protected');
    assert.equal(h.run('stats.rollUsedDots'), rollBefore, 'Paper roll counter NEVER reset with event');
    assert.equal(h.run('stats.sessions'), 1, 'Only Event B session remains counted in stats');
    assert.equal(h.lsStore.get('licenseseat_token'), 'ls_live_license_token_xyz', 'LicenseSeat token intact');
    assert.equal(h.lsStore.get('memorytab_license_device_id'), 'device_uuid_001', 'LicenseSeat device id intact');
    assert.equal(h.sandbox.config.printLogoData, 'data:image/png;base64,BUSINESS_LOGO_DATA', 'Business logo intact');
    assert.equal(h.sandbox.config.brandKit.logos.length, 1, 'BrandKit intact');
    assert.ok(h.sandbox.config.customLayoutAssets.asset_png_1, 'Custom PNG assets intact');
    assert.ok(h.sandbox.config.customStickerImages4R.stk_1, 'Custom stickers intact');
    assert.ok(h.sandbox.config.eventCustomLayouts[evtACustomId], 'Event-specific custom layout copy preserved');
    assert.equal(h.sandbox.config.eventCustomLayouts[evtACustomId].textOverrides.headline, 'Gala A Copy');
    assert.equal(h.sandbox.config.customLayouts4R.length, 1, 'Customer master layout untouched');
    assert.equal(h.run('PHOTO4R_TEMPLATES.length'), 41, 'Classic 4R templates untouched');
    h.run("deactivateEventPreset()");
    assert.equal(h.run("getAllowedTemplatesForGuest('photo4r').filter(t => !t.isCustom).length"), 113, 'All 113 built-in 4R templates untouched');
    h.run(`activateEventPreset('${evtA.id}')`);

    // Recovery flow restores cleared photos + guestbook items cleanly!
    const restored = await h.sandbox.restoreResetEventActivity(evtA.id);
    assert.equal(restored.restoredSessions, 2);
    assert.equal(restored.restoredRecordings, 2);
    const afterRestoreA = await h.sandbox.inspectEventActivitySummary(evtA.id);
    assert.equal(afterRestoreA.photoSessionsTotal, 2);
    assert.equal(afterRestoreA.guestbookTotal, 2);
    assert.equal(afterRestoreA.recoverableTotal, 0);

    // Permanent delete removes permanently
    await h.sandbox.executeEventReset(evtA.id, { clearPhotos: true, permanent: true });
    assert.equal(h.idbStores.get('memorytab_photo_vault_v1').get('sessions').has('va_1'), false, 'Permanent delete removes record completely');
  }

  /* =========================================================
     8 & 9. Reuse After Completion & Reset + Offline Reload Consistency
     ========================================================= */
  {
    const sharedLs = new Map();
    const sharedIdb = new Map();
    const hOffline = createHarness({ onLine: false, localStorageMap: sharedLs, idbStores: sharedIdb });

    hOffline.run(`
      openEventWizard('create');
      evtWizardField('name', 'Spring Reception');
      evtWizardField('celebrantName', 'Claire & Ben');
      evtWizardField('eventDate', '2026-04-10');
      evtWizardMakeDefaultTemplate(true, 'sig_seoul_four_cut_2x6_4');
      evtWizardSetStep(2);
      evtWizardEditEntryDesign(evtWizardDraft.eventLayouts[0].entryId);
      config.eventCustomLayouts[evtWizardDraft.eventLayouts[0].customLayoutId].textOverrides = { headline: 'Spring 2026' };
      saveEventWizard();
    `);
    const evt = hOffline.sandbox.config.eventPresets[0];
    const customId = evt.settings.eventLayouts[0].customLayoutId;
    await hOffline.seedVaultSession({ sessionId: 'off_1', eventId: evt.id, eventName: evt.name, eventSlug: 'spring-reception' });
    hOffline.seedUploadQueue({ session: 'off_1', eventId: evt.id, eventName: evt.name });

    // Finish & Reset while completely offline
    hOffline.run(`finishEventPreset('${evt.id}', { confirmed: true })`);
    assert.equal(hOffline.sandbox.config.boothAcceptingGuests, false);
    await hOffline.sandbox.executeEventReset(evt.id, { clearPhotos: true, clearQr: true });

    // Simulate full page reload offline
    const hReloaded = createHarness({
      onLine: false,
      localStorageMap: sharedLs,
      idbStores: sharedIdb,
      loadFromStorage: true
    });
    const reloadedEvt = hReloaded.sandbox.config.eventPresets[0];
    assert.equal(reloadedEvt.status, 'completed');
    assert.equal(hReloaded.sandbox.config.boothAcceptingGuests, false, 'Booth stays paused across reload until operator restarts');

    const postReloadSummary = await hReloaded.sandbox.inspectEventActivitySummary(reloadedEvt.id);
    assert.equal(postReloadSummary.photoSessionsTotal, 0, 'Cleared photos stay hidden after reload');
    assert.equal(postReloadSummary.qrDataTotal, 0, 'Cleared upload queue stays gone after reload');
    assert.equal(postReloadSummary.recoverableTotal, 1, 'Soft-recycled backup survives offline reload');

    // Reuse event: edit name, celebrant, date & customized layout, keep branding, then Start Event!
    hReloaded.run(`
      openEventWizard('edit', '${reloadedEvt.id}');
      evtWizardField('name', 'Autumn Wedding Booking');
      evtWizardField('celebrantName', 'Nina & Noah');
      evtWizardField('eventDate', '2026-10-02');
      saveEventWizard();
      startEventPreset('${reloadedEvt.id}');
    `);
    const reused = hReloaded.sandbox.config.eventPresets[0];
    assert.equal(reused.name, 'Autumn Wedding Booking');
    assert.equal(reused.eventDate, '2026-10-02');
    assert.notEqual(reused.status, 'completed', 'Completed badge cleared upon starting reused event');
    assert.equal(hReloaded.sandbox.config.activeEventPresetId, reused.id);
    assert.equal(hReloaded.sandbox.config.boothAcceptingGuests, true, 'Booth accepts guests again once started');
    assert.equal(hReloaded.sandbox.window.MemoryTabBoothLifecycle.beginGuestSessionSim(), true);
    assert.ok(hReloaded.sandbox.config.eventCustomLayouts[customId], 'Customized layout retained for reused booking');
    assert.equal(hReloaded.sandbox.config.printLogoData, 'data:image/png;base64,BUSINESS_LOGO_DATA', 'Branding reused seamlessly');
  }

  /* =========================================================
     10. Delete Event stays separate from Reset Event
     ========================================================= */
  {
    const h = createHarness();
    h.run(`
      openEventWizard('create');
      evtWizardField('name', 'Temp Event');
      evtWizardMakeDefaultTemplate(true, 'sig_film_35mm_4x6_4');
      saveEventWizard();
    `);
    const evt = h.sandbox.config.eventPresets[0];
    await h.seedVaultSession({ sessionId: 'keep_photo_1', eventId: evt.id, eventName: evt.name, eventSlug: 'temp-event' });

    h.run(`deleteEventPreset('${evt.id}')`);
    assert.equal(h.sandbox.config.eventPresets.length, 0);
    assert.equal(h.sandbox.config.activeEventPresetId, '');
    assert.equal(h.idbStores.get('memorytab_photo_vault_v1').get('sessions').has('keep_photo_1'), true, 'Delete Event removes preset only and never silently deletes Vault photos');
  }

  console.log('✓ Event Completion, Selective Reset, Safety & Reuse test suite passed (10/10 scenarios)');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
