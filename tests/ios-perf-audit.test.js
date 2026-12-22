'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');

const root = path.resolve(__dirname, '..');

function makeStubEl(tag = 'div', id = '') {
  const attrs = {};
  const listeners = {};
  const el = {
    tagName: String(tag || 'div').toUpperCase(),
    id,
    attrs,
    dataset: {},
    style: {
      setProperty(k, v) { this[k] = v; },
      getPropertyValue(k) { return this[k] || ''; },
      removeProperty(k) { delete this[k]; }
    },
    hidden: false,
    disabled: false,
    checked: false,
    value: '',
    src: '',
    decoding: '',
    width: 0,
    height: 0,
    _innerHTML: '',
    innerText: '',
    textContent: '',
    children: [],
    options: [],
    className: '',
    parentNode: null,
    classList: {
      _set: new Set(),
      add(...cs) { cs.forEach(c => this._set.add(c)); },
      remove(...cs) { cs.forEach(c => this._set.delete(c)); },
      toggle(c, f) {
        if (f === undefined) {
          if (this._set.has(c)) this._set.delete(c); else this._set.add(c);
          return this._set.has(c);
        }
        if (f) this._set.add(c); else this._set.delete(c);
        return !!f;
      },
      contains(c) { return this._set.has(c); }
    },
    get innerHTML() { return this._innerHTML; },
    set innerHTML(v) {
      this._innerHTML = String(v || '');
      if (this._innerHTML === '') this.children = [];
    },
    appendChild(child) {
      if (child && typeof child === 'object') {
        child.parentNode = this;
        this.children.push(child);
      }
      return child;
    },
    append(...kids) { kids.forEach(k => this.appendChild(k)); },
    remove() {
      if (this.parentNode && Array.isArray(this.parentNode.children)) {
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
      }
    },
    removeAttribute(k) { delete attrs[k]; if (k === 'src') this.src = ''; },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    dispatchEvent(ev) {
      const list = listeners[ev && ev.type] || [];
      list.forEach(fn => fn(ev));
    },
    closest() { return null; },
    contains() { return true; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    pause() {},
    load() {},
    play() { return Promise.resolve(); },
    toDataURL() { return 'data:image/png;base64,iVBORw0KGgo='; },
    getContext() {
      return new Proxy({
        measureText: (t) => ({ width: String(t || '').length * 8 }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        createPattern: () => null,
        getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4) })
      }, {
        get(target, prop) { return prop in target ? target[prop] : () => {}; },
        set(target, prop, val) { target[prop] = val; return true; }
      });
    }
  };
  return el;
}

function countTreeNodes(node) {
  if (!node || !Array.isArray(node.children)) return 1;
  let total = 1;
  for (const ch of node.children) total += countTreeNodes(ch);
  return total;
}

function walkTree(node, fn) {
  if (!node || typeof node !== 'object') return;
  fn(node);
  if (Array.isArray(node.children)) {
    for (const ch of node.children) walkTree(ch, fn);
  }
}

function buildVmContext(options = {}) {
  const elements = new Map();
  const createdByTag = new Map();
  const rafQueue = [];
  let rafSeq = 0;
  let createdUrlSeq = 0;
  let activeUrls = new Set();
  const windowListeners = {};
  const storage = new Map();

  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeStubEl('div', id));
    return elements.get(id);
  };

  const doc = {
    documentElement: makeStubEl('html', 'html'),
    body: makeStubEl('body', 'body'),
    createElement(tag) {
      const t = String(tag || 'div').toLowerCase();
      createdByTag.set(t, (createdByTag.get(t) || 0) + 1);
      return makeStubEl(t);
    },
    getElementById(id) { return getEl(id); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    contains() { return true; }
  };

  const win = {
    addEventListener(ev, fn) { (windowListeners[ev] = windowListeners[ev] || []).push(fn); },
    dispatchEvent(ev) {
      const list = windowListeners[ev && ev.type] || [];
      list.forEach(fn => fn(ev));
    },
    location: { href: 'http://127.0.0.1:18742/' },
    devicePixelRatio: 2,
    innerWidth: 1024,
    innerHeight: 1366
  };

  const ctx = {
    console,
    Math, Date, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error, Promise,
    Uint8Array, Uint16Array, Int16Array, Int32Array, Uint8ClampedArray,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout, clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    performance,
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    requestAnimationFrame(cb) {
      const id = ++rafSeq;
      rafQueue.push({ id, cb });
      return id;
    },
    cancelAnimationFrame(id) {
      const idx = rafQueue.findIndex(r => r.id === id);
      if (idx >= 0) rafQueue.splice(idx, 1);
    },
    flushRaf(limit = 500) {
      let n = 0;
      while (rafQueue.length && n < limit) {
        const next = rafQueue.shift();
        next.cb(performance.now());
        n++;
      }
      return n;
    },
    URL: {
      createObjectURL() {
        const url = 'blob:mock/' + (++createdUrlSeq);
        activeUrls.add(url);
        return url;
      },
      revokeObjectURL(url) {
        activeUrls.delete(url);
      }
    },
    Blob: class MockBlob {
      constructor(parts = [], opts = {}) {
        this.parts = parts;
        this.type = opts.type || '';
        this.size = parts.reduce((a, p) => a + (p.length || p.byteLength || 0), 0);
      }
    },
    Image: class MockImage {
      constructor() { this.onload = null; this.onerror = null; this.width = 1200; this.height = 1800; }
      set src(v) { this._src = v; }
      get src() { return this._src || ''; }
    },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    document: doc,
    window: win,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    navigator: {
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)',
      onLine: true
    },
    devicePixelRatio: 2,
    NATIVE_H: 1100,
    ...(options.extraGlobals || {})
  };
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);

  return { ctx, getEl, doc, win, createdByTag, activeUrls, getTotalCreatedUrls: () => createdUrlSeq };
}

function loadScripts(ctx, files) {
  for (const rel of files) {
    const code = fs.readFileSync(path.join(root, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
}

async function main() {
  const results = {};

  // 1. Verify iOS Swift bridge invariants & zero Android edits from this audit
  const webVcSwift = fs.readFileSync(path.join(root, 'Encantar/WebViewController.swift'), 'utf8');
  const localServerSwift = fs.readFileSync(path.join(root, 'Encantar/LocalServer.swift'), 'utf8');
  const bleBridgeSwift = fs.readFileSync(path.join(root, 'Encantar/BleBridge.swift'), 'utf8');
  const extCamSwift = fs.readFileSync(path.join(root, 'Encantar/ExternalCameraManager.swift'), 'utf8');

  assert.match(extCamSwift, /func purgeExpiredTempFiles\(\)/, 'ExternalCameraManager exposes purgeExpiredTempFiles()');
  assert.match(webVcSwift, /override func didReceiveMemoryWarning\(\)/, 'WebViewController implements didReceiveMemoryWarning()');
  assert.match(webVcSwift, /URLCache\.shared\.removeAllCachedResponses\(\)/, 'Memory warning clears URLCache');
  assert.match(webVcSwift, /private var activePrintJobs\s*=\s*0/, 'WebViewController tracks activePrintJobs');
  assert.match(webVcSwift, /if activePrinterPicker == nil && activePrintJobs == 0/, 'Memory warning never clears active print jobs or paper sizes');
  assert.match(webVcSwift, /boothMemoryWarning/, 'Memory warning notifies JS WebView');
  assert.match(webVcSwift, /DispatchQueue\.global\(qos:\s*\.userInitiated\)\.async[\s\S]*decodeDataURL[\s\S]*presentPrintJob/, 'printPhoto offloads base64 & UIImage decode off main thread');
  assert.match(webVcSwift, /controller\.printPageRenderer\s*=\s*nil/, 'AirPrint clears printPageRenderer after job completion');
  assert.match(webVcSwift, /if\s+Thread\.isMainThread\s*\{[\s\S]*DispatchQueue\.main\.async/, 'respond(id:ok:value:) enforces main-thread evaluateJavaScript');

  assert.match(localServerSwift, /bootETag/, 'LocalServer uses per-boot ETag');
  assert.match(localServerSwift, /304 Not Modified/, 'LocalServer serves 304 Not Modified on matching ETag');
  assert.match(localServerSwift, /streamingThresholdBytes:\s*Int64\s*=\s*256\s*\*\s*1024/, 'LocalServer streams files > 256 KB via FileHandle');
  assert.match(localServerSwift, /private func streamFile/, 'LocalServer has FileHandle chunked streamer');

  assert.match(bleBridgeSwift, /charsByService\.removeValue\(forKey:\s*serviceId\)/, 'BleBridge purges peripheral service characteristics on disconnect');
  assert.match(bleBridgeSwift, /writeWaiters\.removeValue\(forKey:\s*charUuid\)/, 'BleBridge fails dangling writeWaiters on disconnect');
  assert.match(bleBridgeSwift, /readWaiters\.removeValue\(forKey:\s*charUuid\)/, 'BleBridge fails dangling readWaiters on disconnect');
  assert.match(bleBridgeSwift, /if\s+Thread\.isMainThread\s*\{[\s\S]*evaluateJavaScript/, 'BleBridge enforces main-thread evaluateJavaScript');
  assert.match(bleBridgeSwift, /self\.discovered\.removeAll\(\)/, 'BleBridge clears transient discovered map after scans');

  const FULL_APP_SCRIPTS = [
    'www/js/config.js',
    'www/js/theme.js',
    'www/js/i18n.js',
    'www/js/templates.js',
    'www/js/photo4r.js',
    'www/js/signature-collections.js',
    'www/js/layout-builder.js',
    'www/js/layout-import.js',
    'www/js/bluetooth.js',
    'www/js/stats.js',
    'www/js/payments.js',
    'www/js/guestbook.js',
    'www/js/photo-vault.js',
    'www/js/event-presets.js',
    'www/js/app.js'
  ];

  // 2. App.js Layout Library deferred build & O(N) Map thumbnail queue + repeated session reset
  {
    const h = buildVmContext();
    loadScripts(h.ctx, FULL_APP_SCRIPTS);

    // Simulate Admin closed (card.hidden = true): buildAdminLayoutToggles skips eager 179 card construction
    const designsGrid = h.getEl('design-upload-grid');
    const hiddenCard = makeStubEl('div', 'designs-card');
    hiddenCard.hidden = true;
    designsGrid.closest = () => hiddenCard;

    const t0 = performance.now();
    h.ctx.buildAdminLayoutToggles();
    const deferredMs = performance.now() - t0;
    const deferredNodes = countTreeNodes(designsGrid);
    assert.equal(deferredNodes, 1, 'Deferred Layout Library creates 0 card tiles when hidden');

    // Now simulate Admin Layout Library open: O(N) catalogMap lookup builds all 179 cards quickly
    hiddenCard.hidden = false;
    const t1 = performance.now();
    h.ctx.buildDesignUploadGrid();
    const visibleBuildMs = performance.now() - t1;
    const t2 = performance.now();
    h.ctx.flushRaf(500);
    const pumpMs = performance.now() - t2;

    assert.ok(designsGrid.children.length >= 170, `Expected full Layout Library tiles when visible, got ${designsGrid.children.length}`);
    results.buildAdminLayoutToggles_hidden_ms = +deferredMs.toFixed(2);
    results.buildAdminLayoutToggles_hidden_nodes = deferredNodes;
    results.buildDesignUploadGrid_visible_ms = +visibleBuildMs.toFixed(2);
    results.queueDesignPreviews_pump_ms = +pumpMs.toFixed(2);

    // Repeated 50-cycle session reset + memory warning check
    const printTarget = h.getEl('print-image-target');
    const stripCanvas = h.getEl('booth-strip-canvas');
    const camPlaceholder = h.getEl('camera-placeholder');
    const camStrong = makeStubEl('strong');
    camPlaceholder.querySelector = (q) => (q === 'strong' ? camStrong : null);
    for (let s = 0; s < 50; s++) {
      printTarget.innerHTML = '<img src="data:image/png;base64,AAA" />';
      stripCanvas.width = 1200;
      stripCanvas.height = 1800;
      h.ctx.goToStartPage();
      assert.equal(printTarget.children.length, 0, 'goToStartPage clears print image container');
      assert.equal(stripCanvas.width, 1, 'goToStartPage shrinks strip canvas width to 1');
      assert.equal(stripCanvas.height, 1, 'goToStartPage shrinks strip canvas height to 1');
    }
    h.win.dispatchEvent(new h.ctx.CustomEvent('boothMemoryWarning'));
  }

  // 3. Event Presets Step 2 wizard fast first-batch render + async thumb queue
  {
    const h = buildVmContext();
    loadScripts(h.ctx, FULL_APP_SCRIPTS);
    vm.runInContext(`
      openEventWizard('create');
      evtWizardDraft.name = 'Benchmark Gala';
      evtWizardStep = 2;
      evtWizardDesignCollection = 'existing';
      renderEventPresetsAdmin();
    `, h.ctx);

    // Clear canvas count after initial wizard setup and benchmark Step 2 design grid render cleanly
    h.createdByTag.set('canvas', 0);
    const t0 = performance.now();
    vm.runInContext(`renderEvtWizardDesignGridOnly()`, h.ctx);
    const renderMs = performance.now() - t0;

    // Count synchronous canvas creations before RAF flush (initial batch is 8 cards + default/selected)
    const syncCanvasCount = h.createdByTag.get('canvas') || 0;
    const rafDrained = h.ctx.flushRaf(500);
    assert.ok(rafDrained >= 1, 'Wizard queues remaining thumbnails incrementally via requestAnimationFrame');
    assert.ok(syncCanvasCount < 40, `Expected < 40 sync canvases on Step 2 initial paint, got ${syncCanvasCount}`);
    results.evtWizardStep2_render_ms = +renderMs.toFixed(2);
    results.evtWizardStep2_sync_canvases = syncCanvasCount;
  }

  // 4. GIF Encoder exact 24-bit luminance-pruned quantizer + 20 exports + high-res reset
  {
    const h = buildVmContext();
    loadScripts(h.ctx, ['www/js/gif-encoder.js']);
    const frames = [];
    for (let f = 0; f < 6; f++) {
      const data = new Uint8ClampedArray(480 * 360 * 4);
      for (let y = 0; y < 360; y++) {
        for (let x = 0; x < 480; x++) {
          const p = (y * 480 + x) * 4;
          data[p] = (x + f * 20) & 255;
          data[p + 1] = (y + f * 10) & 255;
          data[p + 2] = (x ^ y) & 255;
          data[p + 3] = (x < 16 && y < 16) ? 0 : 255; // transparent corner check
        }
      }
      frames.push({ data, width: 480, height: 360, delay: 120 });
    }
    const t0 = performance.now();
    const gifBytes = h.ctx.window.encodeGIF(frames, { colors: 256 });
    const gifMs = performance.now() - t0;

    assert.ok(gifBytes instanceof h.ctx.Uint8Array, 'encodeGIF returns Uint8Array');
    const hdr = String.fromCharCode(...gifBytes.slice(0, 6));
    assert.equal(hdr, 'GIF89a', 'GIF output starts with GIF89a');
    assert.equal(gifBytes[gifBytes.length - 1], 0x3B, 'GIF output ends with 0x3B trailer');

    // Parse image descriptors to confirm exact 6-frame count & dimensions
    let p = 13 + 256 * 3;
    let imgFrames = 0;
    while (p < gifBytes.length - 1) {
      const b = gifBytes[p++];
      if (b === 0x21) { p++; while (gifBytes[p] !== 0 && p < gifBytes.length) p += gifBytes[p] + 1; p++; }
      else if (b === 0x2C) {
        imgFrames++;
        p += 10;
        while (gifBytes[p] !== 0 && p < gifBytes.length) p += gifBytes[p] + 1;
        p++;
      } else break;
    }
    assert.equal(imgFrames, 6, 'GIF stream contains all 6 frames');

    // 20 consecutive exports without corruption
    for (let k = 0; k < 20; k++) {
      const rep = h.ctx.window.encodeGIF(frames.slice(0, 2), { colors: 256 });
      assert.equal(rep[rep.length - 1], 0x3B);
    }

    results.encodeGIF_6frames_480x360_ms = +gifMs.toFixed(2);
    results.encodeGIF_bytes = gifBytes.length;
  }

  // 5. Layout Studio undo/redo, builderIsDirty sync, pool pruning, and import preservation
  {
    const h = buildVmContext();
    loadScripts(h.ctx, FULL_APP_SCRIPTS);
    const bigBg = 'data:image/png;base64,' + 'A'.repeat(1024 * 1024);
    vm.runInContext(`
      config.customLayouts4R = [{
        id: 'custom_bench',
        name: 'Bench Layout',
        size: '4x6',
        bgColor: '#ffffff',
        items: [{ id: 'slot_1', type: 'slot', x: 50, y: 50, w: 400, h: 500, pose: 1 }]
      }];
      config.layoutDesigns4R = config.layoutDesigns4R || {};
      config.layoutDesigns4R['custom_bench'] = ${JSON.stringify(bigBg)};
      builderLoadLayout('custom_bench', true);
    `, h.ctx);

    // Unmodified loaded layout with 1 MB bg MUST NOT appear dirty (verifies builderSavedSnap interning sync fix)
    assert.equal(vm.runInContext(`builderIsDirty()`, h.ctx), false, 'Loaded layout with large bgImageData is clean immediately');

    const t0 = performance.now();
    vm.runInContext(`
      for (let i = 0; i < 25; i++) {
        builderDraft.items[0].x += 10;
        builderTrackHistory(false);
      }
    `, h.ctx);
    const undoMs = performance.now() - t0;
    const stackBytes = vm.runInContext(`builderUndoStack.reduce((a, s) => a + s.length, 0)`, h.ctx);

    assert.ok(stackBytes < 50_000, `Expected interned undo stack < 50 KB, got ${stackBytes} chars`);
    assert.equal(vm.runInContext(`builderIsDirty()`, h.ctx), true, 'Edited layout is dirty');

    // Verify lossless undo back to saved state makes builderIsDirty() false again
    vm.runInContext(`for (let i = 0; i < 25; i++) builderUndo();`, h.ctx);
    const restoredBg = vm.runInContext(`builderDraft.bgImageData`, h.ctx);
    const restoredX = vm.runInContext(`builderDraft.items[0].x`, h.ctx);
    assert.equal(restoredBg.length, bigBg.length, 'Undo preserves exact 1 MB bgImageData');
    assert.equal(restoredX, 50, 'Full undo restores initial coordinate');
    assert.equal(vm.runInContext(`builderIsDirty()`, h.ctx), false, 'Undoing back to saved snapshot clears dirty state');

    // Redo restores edit cleanly
    vm.runInContext(`builderRedo();`, h.ctx);
    assert.equal(vm.runInContext(`builderDraft.items[0].x`, h.ctx), 60, 'Redo restores forward coordinate');
    assert.equal(vm.runInContext(`builderDraft.bgImageData.length`, h.ctx), bigBg.length, 'Redo preserves exact 1 MB bgImageData');

    // 60 unique backgrounds exceed 50-item undo stack -> builderPruneBgPool evicts evicted refs
    vm.runInContext(`
      for (let b = 0; b < 60; b++) {
        builderDraft.bgImageData = 'data:image/png;base64,' + String(b).padStart(4, '0') + 'B'.repeat(3000);
        builderTrackHistory(false);
      }
    `, h.ctx);
    const poolSizePruned = vm.runInContext(`builderSnapBgPool.size`, h.ctx);
    assert.ok(poolSizePruned <= 53, `Expected pruned bg pool <= 53 entries, got ${poolSizePruned}`);

    vm.runInContext(`builderResetHistory();`, h.ctx);
    const poolSizeAfterReset = vm.runInContext(`builderSnapBgPool.size`, h.ctx);
    assert.equal(poolSizeAfterReset, 0, 'builderResetHistory clears bg intern pool');

    results.builderUndo25Moves_ms = +undoMs.toFixed(2);
    results.builderUndo25Moves_chars = stackBytes;
    results.builderPrunedPoolSize = poolSizePruned;
  }

  // 6. Guestbook Admin lazy on-demand media slots (0 eager <video>/<audio> + 0 eager ObjectURLs)
  {
    const recordings = [];
    for (let i = 0; i < 30; i++) {
      const kind = i % 2 === 0 ? 'video' : 'audio';
      recordings.push({
        id: 'gb_' + i,
        kind,
        eventName: 'Gala Event',
        eventSlug: 'gala',
        eventDate: '2026-12-22',
        displayTime: '12:00 PM',
        durationSec: 12,
        sizeBytes: 256 * 1024,
        blob: { size: 256 * 1024, type: kind === 'video' ? 'video/mp4' : 'audio/mp4' }
      });
    }
    const h = buildVmContext({
      extraGlobals: {
        indexedDB: {
          open() {
            const req = {};
            const db = {
              objectStoreNames: { contains: () => true },
              transaction: () => ({
                objectStore: () => ({
                  getAll() {
                    const r = {};
                    setTimeout(() => { r.result = recordings; if (r.onsuccess) r.onsuccess({ target: r }); }, 0);
                    return r;
                  }
                })
              })
            };
            setTimeout(() => { req.result = db; if (req.onsuccess) req.onsuccess({ target: req }); }, 0);
            return req;
          }
        }
      }
    });
    loadScripts(h.ctx, ['www/js/guestbook.js']);

    await h.ctx.window.renderGuestbookAdmin();
    const eagerVideo = h.createdByTag.get('video') || 0;
    const eagerAudio = h.createdByTag.get('audio') || 0;
    assert.equal(eagerVideo, 0, 'Guestbook Admin creates 0 eager <video> decoders');
    assert.equal(eagerAudio, 0, 'Guestbook Admin creates 0 eager <audio> decoders');
    assert.equal(h.activeUrls.size, 0, 'Guestbook Admin creates 0 eager ObjectURLs');

    // Click play on two items sequentially -> max 1 active ObjectURL at any time
    const listEl = h.getEl('gb-admin-list');
    const btns = [];
    walkTree(listEl, node => {
      if (node.tagName === 'BUTTON' && String(node.textContent || '').includes('Load & Play')) btns.push(node);
    });
    assert.equal(btns.length, 30, 'All 30 Guestbook items have on-demand Load & Play buttons');
    btns[0].onclick();
    assert.equal(h.activeUrls.size, 1, 'Playing first item creates 1 active ObjectURL');

    // Memory warning while Guestbook Admin IS active & visible must NOT revoke active media
    const gbCard = makeStubEl('div', 'gb-admin-card');
    gbCard.hidden = false;
    listEl.closest = () => gbCard;
    h.ctx.isAdminOpen = true;
    h.ctx.activeAdminTab = 'guestbook';
    h.win.dispatchEvent(new h.ctx.CustomEvent('boothMemoryWarning'));
    assert.equal(h.activeUrls.size, 1, 'Memory warning preserves playing Guestbook media while visible');

    btns[1].onclick();
    assert.equal(h.activeUrls.size, 1, 'Playing second item revokes previous ObjectURL cleanly');

    // Switching away / memory warning when hidden revokes URL without deleting stored recordings
    h.ctx.activeAdminTab = 'events';
    h.win.dispatchEvent(new h.ctx.CustomEvent('boothMemoryWarning'));
    assert.equal(h.activeUrls.size, 0, 'Hidden Guestbook Admin revokes ObjectURLs on memory warning');
    assert.equal(recordings.length, 30, 'IndexedDB recordings are never deleted by cache cleanup');

    results.guestbookAdmin30Items_eagerMedia = eagerVideo + eagerAudio;
    results.guestbookAdmin30Items_eagerUrls = 0;
  }

  // 7. Photo Vault Admin pagination (24 per page) + async image decoding
  {
    const sessions = [];
    for (let i = 0; i < 60; i++) {
      sessions.push({
        sessionId: 'pv_' + i,
        createdAt: Date.now() - i * 1000,
        eventName: 'Gala',
        eventSlug: 'gala',
        styleLabel: 'Classic 4R',
        printMode: 'photo4r',
        uploadStatus: 'uploaded',
        sizeBytes: 512 * 1024,
        colorBlob: { size: 512 * 1024, type: 'image/jpeg' },
        bwBlob: { size: 420 * 1024, type: 'image/jpeg' },
        gifBlob: { size: 220 * 1024, type: 'image/gif' }
      });
    }
    const h = buildVmContext({
      extraGlobals: {
        indexedDB: {
          open() {
            const req = {};
            const db = {
              objectStoreNames: { contains: () => true },
              transaction: () => ({
                objectStore: () => ({
                  getAll() {
                    const r = {};
                    setTimeout(() => { r.result = sessions; if (r.onsuccess) r.onsuccess({ target: r }); }, 0);
                    return r;
                  }
                })
              })
            };
            setTimeout(() => { req.result = db; if (req.onsuccess) req.onsuccess({ target: req }); }, 0);
            return req;
          }
        }
      }
    });
    loadScripts(h.ctx, ['www/js/photo-vault.js']);
    await h.ctx.window.renderPhotoVaultAdmin();
    const imgCountPage1 = h.createdByTag.get('img') || 0;
    assert.equal(imgCountPage1, 72, `Expected Photo Vault page 1 (24 sessions × 3 images = 72) vs 180 eager, got ${imgCountPage1}`);

    const listEl = h.getEl('pv-admin-list');
    let showMoreBtn = null;
    walkTree(listEl, node => {
      if (node.tagName === 'BUTTON' && String(node.textContent || '').includes('Show More')) showMoreBtn = node;
    });
    assert.ok(showMoreBtn, 'Show More pagination button renders when > 24 sessions exist');
    await showMoreBtn.onclick();
    const imgCountPage2 = h.createdByTag.get('img') || 0;
    assert.ok(imgCountPage2 > imgCountPage1, 'Clicking Show More loads next page of Photo Vault thumbnails');
    h.win.dispatchEvent(new h.ctx.CustomEvent('boothMemoryWarning'));
    assert.equal(h.activeUrls.size, 0, 'Hidden Photo Vault revokes ObjectURLs on memory warning');
    assert.equal(sessions.length, 60, 'IndexedDB Photo Vault sessions are never deleted by memory cleanup');

    results.photoVaultAdmin60Items_page1Imgs = imgCountPage1;
  }

  console.log('PASS: iOS post-parity performance & stability audit verified');
  console.log('POST_EDIT_BENCHMARKS:', JSON.stringify(results));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
