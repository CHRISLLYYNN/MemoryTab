const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'www/css/styles.css'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'www/js/app.js'), 'utf8');

function makeStubEl(id = '') {
  const attrs = {};
  const styleProps = {};
  const el = {
    id,
    attrs,
    style: {
      setProperty(k, v) { styleProps[k] = String(v); },
      getPropertyValue(k) { return styleProps[k] || ''; },
      _props: styleProps
    },
    hidden: false,
    disabled: false,
    checked: false,
    value: '',
    innerHTML: '',
    innerText: '',
    textContent: '',
    children: [],
    parentElement: null,
    className: '',
    offsetWidth: 100,
    readyState: 4,
    videoWidth: 640,
    videoHeight: 480,
    classList: {
      _set: new Set(),
      add(...cs) { cs.forEach(c => this._set.add(c)); },
      remove(...cs) { cs.forEach(c => this._set.delete(c)); },
      toggle(c, f) {
        if (f === undefined) {
          if (this._set.has(c)) { this._set.delete(c); return false; }
          this._set.add(c); return true;
        }
        if (f) this._set.add(c); else this._set.delete(c);
        return !!f;
      },
      contains(c) { return this._set.has(c) || el.className.split(/\s+/).includes(c); }
    },
    appendChild(child) { child.parentElement = this; this.children.push(child); return child; },
    removeChild(child) { this.children = this.children.filter(c => c !== child); },
    remove() {},
    removeAttribute(k) { delete attrs[k]; },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    addEventListener() {},
    pause() {},
    load() {},
    play() { return Promise.resolve(); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getContext() {
      return new Proxy({}, {
        get(_t, _p) { return () => {}; },
        set() { return true; }
      });
    }
  };
  return el;
}

function createMockIndexedDB(records, opts = {}) {
  const mkReq = (run) => {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
    queueMicrotask(() => {
      try {
        req.result = run(req);
        if (req.onsuccess) req.onsuccess({ target: req });
      } catch (err) {
        req.error = err;
        if (req.onerror) req.onerror({ target: req });
      }
    });
    return req;
  };
  return {
    open() {
      const db = {
        objectStoreNames: { contains: () => true },
        createObjectStore: () => ({ createIndex() {} }),
        transaction() {
          const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
          return {
            objectStore() {
              return {
                put(rec) {
                  return mkReq(() => {
                    if (opts.putError) {
                      tx.error = opts.putError;
                      queueMicrotask(() => { if (tx.onerror) tx.onerror(); });
                      throw opts.putError;
                    }
                    records.set(rec.id, rec);
                    queueMicrotask(() => { if (tx.oncomplete) tx.oncomplete(); });
                    return rec.id;
                  });
                },
                getAll() {
                  return mkReq(() => Array.from(records.values()));
                },
                delete(id) {
                  return mkReq(() => {
                    records.delete(id);
                    return undefined;
                  });
                }
              };
            },
            get error() { return tx.error; },
            set error(v) { tx.error = v; },
            get oncomplete() { return tx.oncomplete; },
            set oncomplete(fn) { tx.oncomplete = fn; },
            get onerror() { return tx.onerror; },
            set onerror(fn) { tx.onerror = fn; },
            get onabort() { return tx.onabort; },
            set onabort(fn) { tx.onabort = fn; }
          };
        }
      };
      return mkReq((req) => {
        req.result = db;
        if (req.onupgradeneeded) req.onupgradeneeded({ target: req });
        return db;
      });
    }
  };
}

function createHarness(options = {}) {
  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeStubEl(id));
    return elements.get(id);
  };
  const dbRecords = options.dbRecords || new Map();
  const storage = new Map();
  const calls = {
    steps: [],
    toasts: [],
    goToStart: 0,
    goToStyle: 0,
    goToQr: 0,
    stopWebcam: 0,
    saveConfig: 0
  };
  let reducedMotion = !!options.reducedMotion;
  let lastMediaError = options.mediaError || null;
  let fakeAnalyserLevel = options.analyserLevel ?? 160;
  let rafQueue = [];

  class MockMediaRecorder {
    constructor(stream, opts = {}) {
      this.stream = stream;
      this.mimeType = opts.mimeType || 'audio/webm';
      this.state = 'inactive';
      this.ondataavailable = null;
      this.onstop = null;
    }
    static isTypeSupported() { return true; }
    start() {
      this.state = 'recording';
      if (this.ondataavailable) {
        this.ondataavailable({ data: new Blob(['greeting-bytes'], { type: this.mimeType }) });
      }
    }
    stop() {
      this.state = 'inactive';
      if (this.onstop) this.onstop();
    }
  }

  class MockAudioContext {
    createMediaStreamSource() {
      return { connect() {}, disconnect() {} };
    }
    createAnalyser() {
      return {
        fftSize: 128,
        frequencyBinCount: 64,
        smoothingTimeConstant: 0.75,
        disconnect() {},
        getByteTimeDomainData(arr) {
          for (let i = 0; i < arr.length; i++) {
            arr[i] = (i % 2 === 0) ? Math.min(255, 128 + Math.round(fakeAnalyserLevel / 2)) : Math.max(0, 128 - Math.round(fakeAnalyserLevel / 2));
          }
        },
        getByteFrequencyData(arr) { arr.fill(fakeAnalyserLevel); }
      };
    }
    close() { return Promise.resolve(); }
  }

  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    Promise,
    Blob,
    Uint8Array,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    queueMicrotask,
    requestAnimationFrame(fn) { rafQueue.push(fn); return rafQueue.length; },
    cancelAnimationFrame() {},
    URL: {
      createObjectURL: () => 'blob:mock-url',
      revokeObjectURL: () => {}
    },
    MediaRecorder: MockMediaRecorder,
    AudioContext: MockAudioContext,
    indexedDB: createMockIndexedDB(dbRecords, { putError: options.putError }),
    navigator: {
      mediaDevices: {
        getUserMedia: async () => {
          if (lastMediaError) throw lastMediaError;
          return {
            getTracks: () => [{ kind: 'audio', stop() {} }, { kind: 'video', stop() {} }],
            getVideoTracks: () => [{ kind: 'video', getCapabilities: () => ({}), stop() {} }],
            getAudioTracks: () => [{ kind: 'audio', stop() {} }]
          };
        }
      }
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    document: {
      body: makeStubEl('body'),
      documentElement: makeStubEl('html'),
      getElementById: (id) => getEl(id),
      createElement: (tag) => makeStubEl(tag),
      querySelector: () => null,
      querySelectorAll: () => []
    },
    matchMedia: (q) => ({
      matches: /prefers-reduced-motion:\s*reduce/.test(q) ? reducedMotion : false
    }),
    getComputedStyle: () => ({
      getPropertyValue: () => ''
    }),
    showStep: (s) => { calls.steps.push(s); sandbox.currentStep = s; },
    showToast: (m) => { calls.toasts.push(m); },
    goToStartPage: () => { calls.goToStart++; calls.steps.push('start'); sandbox.currentStep = 'start'; },
    goToStylePage: () => {
      calls.goToStyle++;
      if (typeof sandbox.syncStyleGuestbookOptions === 'function') {
        sandbox.syncStyleGuestbookOptions({ animateEntrance: true });
      }
      calls.steps.push('style');
      sandbox.currentStep = 'style';
    },
    goToQrPage: () => { calls.goToQr++; calls.steps.push('qr'); sandbox.currentStep = 'qr'; },
    stopWebcam: () => { calls.stopWebcam++; },
    saveConfig: () => { calls.saveConfig++; storage.set('CONFIG', JSON.stringify(sandbox.config)); return true; },
    syncAdminFields: () => {},
    applyAdminSettings: () => {},
    buildLayoutTiles: () => {},
    all4RTemplates: () => [{ id: 'd', name: 'Classic', format: '4x6', count: 4 }],
    allReceiptLayoutsMap: () => ({ receipt: { name: 'Classic Receipt', count: 4 } }),
    currentStep: 'start'
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const loadScript = (rel) => {
    const code = fs.readFileSync(path.join(root, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  };

  loadScript('www/js/config.js');
  Object.defineProperty(sandbox, 'config', {
    get() { return vm.runInContext('config', sandbox); },
    set(v) { sandbox.__tmpCfg = v; vm.runInContext('config = __tmpCfg', sandbox); },
    configurable: true
  });
  loadScript('www/js/guestbook.js');
  loadScript('www/js/event-presets.js');

  return {
    sandbox,
    getEl,
    dbRecords,
    storage,
    calls,
    setReducedMotion(val) { reducedMotion = !!val; },
    setMediaError(err) { lastMediaError = err; },
    setAnalyserLevel(val) { fakeAnalyserLevel = val; },
    stepRaf(count = 1) {
      for (let i = 0; i < count && rafQueue.length; i++) {
        const fn = rafQueue.shift();
        fn();
      }
    }
  };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`PASS ${name}`);
}

(async () => {
  // 1. Placement: Guestbook cards belong on Style Selection (#page-style), NEVER on Welcome (#page-start)
  await test('1. Welcome screen has zero guestbook buttons; Style Selection has Create More Memories + controls live inside existing Appearance -> Style', () => {
    const startBlock = html.slice(html.indexOf('id="page-start"'), html.indexOf('<!-- PAGE 1:'));
    const styleBlock = html.slice(html.indexOf('id="page-style"'), html.indexOf('id="page-layout"'));

    assert.ok(!/openStandaloneGuestbook|start-gb-|ed-gb-|Audio Guestbook|Video Guestbook/i.test(startBlock), 'Welcome screen must NOT contain Guestbook buttons');
    assert.ok(/id="style-gb-section"/.test(styleBlock), 'Style Selection screen must include #style-gb-section');
    assert.ok(/Create More Memories/.test(styleBlock), 'Style Selection screen must include "Create More Memories" heading');
    assert.ok(/id="style-gb-audio-btn"[^>]*openStandaloneGuestbook\('audio'\)/.test(styleBlock), 'Style Selection must include Audio Guestbook card');
    assert.ok(/id="style-gb-video-btn"[^>]*openStandaloneGuestbook\('video'\)/.test(styleBlock), 'Style Selection must include Video Guestbook card');
    assert.ok(/class="style-choices"[\s\S]*style-choice[\s\S]*id="style-gb-section"/.test(styleBlock), 'Style choices must remain intact above Create More Memories');

    // Admin settings inside existing Appearance -> Style tab (no duplicate tab)
    assert.ok(/data-group="style"[\s\S]*Guestbook Experience/.test(html), 'Guestbook Experience card must be inside data-group="style"');
    assert.ok(/data-group="style"[\s\S]*Guestbook Animation Settings/.test(html), 'Guestbook Animation Settings card must be inside data-group="style"');
    assert.equal((html.match(/id="cfg-gb-audio-enabled"/g) || []).length, 1, 'No duplicate guestbook controls');
    assert.ok(!/data-tab="guestbook-settings"/i.test(html), 'Must not add a separate guestbook settings admin tab');
  });

  // 2. Begin Session flow opens Style Selection (both 2-mode & 1-mode-with-guestbook) while preserving Admin Locked and normal photo capture
  await test('2. Begin Session opens Style Selection with guestbook options and preserves existing photo selection/capture', () => {
    assert.ok(/function beginGuestSession[\s\S]*goToStylePage\(\);/.test(appJs), 'beginGuestSession must navigate to goToStylePage');
    assert.ok(/function goToStylePage[\s\S]*shouldShowStyleGuestbookSection\(\)/.test(appJs), 'goToStylePage must display Style Selection when standalone guestbook cards are active');
    assert.ok(/function choosePrintStyle[\s\S]*goToLayoutPage\(\)/.test(appJs), 'Existing print style -> layout -> capture flow remains untouched');
  });

  // 3. Independent Audio & Video visibility toggles on Style Selection
  await test('3. Audio and Video Guestbook toggle independently on Style Selection screen', () => {
    const h = createHarness();
    const { sandbox, getEl } = h;

    // Both ON
    sandbox.config.guestbookAudioEnabled = true;
    sandbox.config.guestbookVideoEnabled = true;
    sandbox.config.guestbookStandaloneEnabled = true;
    sandbox.syncStyleGuestbookOptions({ animateEntrance: true });
    assert.equal(getEl('style-gb-section').hidden, false);
    assert.equal(getEl('style-gb-audio-btn').hidden, false);
    assert.equal(getEl('style-gb-video-btn').hidden, false);
    assert.equal(getEl('style-gb-grid').classList.contains('single-gb'), false);
    assert.equal(getEl('style-gb-section').classList.contains('gb-stage-enter'), true);

    // Audio ONLY
    sandbox.config.guestbookVideoEnabled = false;
    sandbox.syncStyleGuestbookOptions();
    assert.equal(getEl('style-gb-section').hidden, false);
    assert.equal(getEl('style-gb-audio-btn').hidden, false);
    assert.equal(getEl('style-gb-video-btn').hidden, true);
    assert.equal(getEl('style-gb-grid').classList.contains('single-gb'), true);
    assert.equal(sandbox.openStandaloneGuestbook('video'), false);

    // Video ONLY
    sandbox.config.guestbookAudioEnabled = false;
    sandbox.config.guestbookVideoEnabled = true;
    sandbox.syncStyleGuestbookOptions();
    assert.equal(getEl('style-gb-section').hidden, false);
    assert.equal(getEl('style-gb-audio-btn').hidden, true);
    assert.equal(getEl('style-gb-video-btn').hidden, false);
    assert.equal(getEl('style-gb-grid').classList.contains('single-gb'), true);
    assert.equal(sandbox.openStandaloneGuestbook('audio'), false);

    // Both OFF
    sandbox.config.guestbookVideoEnabled = false;
    sandbox.syncStyleGuestbookOptions();
    assert.equal(getEl('style-gb-section').hidden, true);
    assert.equal(sandbox.openStandaloneGuestbook('audio'), false);
    assert.equal(sandbox.openStandaloneGuestbook('video'), false);

    // Standalone OFF -> hidden on Style Selection, post-print still enabled
    sandbox.config.guestbookAudioEnabled = true;
    sandbox.config.guestbookVideoEnabled = true;
    sandbox.config.guestbookStandaloneEnabled = false;
    sandbox.syncStyleGuestbookOptions();
    assert.equal(getEl('style-gb-section').hidden, true);
    assert.equal(sandbox.isGuestbookEnabled(), true);
  });

  // 4. Standalone Audio Guestbook works without photos and returns to Style Selection after save
  await test('4. Standalone Audio Guestbook works without photos and returns to Style Selection on save', async () => {
    const h = createHarness();
    const { sandbox, calls, dbRecords, getEl } = h;
    assert.equal(sandbox.openStandaloneGuestbook('audio'), true);
    await new Promise(r => setImmediate(r));
    assert.equal(sandbox.getGuestbookEntrySource(), 'standalone');
    assert.equal(getEl('gb-skip-btn').textContent, 'Back to Style Selection');

    sandbox.beginGuestbookRecording();
    assert.equal(getEl('gb-audio-mic-hero').classList.contains('is-recording'), true);
    sandbox.stopGuestbookRecording();
    const saved = await sandbox.saveGuestbookRecording();
    assert.equal(saved, true);
    assert.equal(dbRecords.size, 1);
    const rec = Array.from(dbRecords.values())[0];
    assert.equal(rec.kind, 'audio');
    assert.equal(rec.entrySource, 'standalone');
    assert.equal(calls.goToStyle, 1);
    assert.equal(calls.goToStart, 0);
    assert.equal(calls.goToQr, 0);
  });

  // 5. Standalone Video Guestbook activates REC feedback and returns to Style Selection on cancel
  await test('5. Standalone Video Guestbook activates REC feedback and returns to Style Selection on cancel', async () => {
    const h = createHarness();
    const { sandbox, calls, getEl } = h;
    assert.equal(sandbox.openStandaloneGuestbook('video'), true);
    await new Promise(r => setImmediate(r));
    assert.equal(getEl('gb-video-rec-pill').hidden, true);
    sandbox.beginGuestbookRecording();
    assert.equal(getEl('gb-video-rec-pill').hidden, false);
    assert.equal(getEl('gb-video-stage').classList.contains('is-recording'), true);
    sandbox.exitGuestbook();
    assert.equal(calls.goToStyle, 1);
    assert.equal(calls.goToStart, 0);
    assert.equal(calls.goToQr, 0);
  });

  // 6. Post-print Guestbook flow preserved (returns to QR)
  await test('6. Post-print Guestbook preserves existing after-print flow to QR', async () => {
    const h = createHarness();
    const { sandbox, calls, dbRecords, getEl } = h;
    sandbox.goToGuestbookPage();
    assert.equal(sandbox.getGuestbookEntrySource(), 'post-print');
    assert.equal(getEl('gb-stage-prompt').hidden, false);
    sandbox.exitGuestbook();
    assert.equal(calls.goToQr, 1);
    assert.equal(calls.goToStyle, 0);

    await sandbox.startGuestbookCapture('audio');
    sandbox.beginGuestbookRecording();
    sandbox.stopGuestbookRecording();
    assert.equal(await sandbox.saveGuestbookRecording(), true);
    assert.equal(calls.goToQr, 2);
    assert.equal(Array.from(dbRecords.values())[0].entrySource, 'post-print');
  });

  // 7. Duplicate save protection prevents double writes
  await test('7. Duplicate save protection prevents duplicate IndexedDB records', async () => {
    const h = createHarness();
    const { sandbox, dbRecords } = h;
    sandbox.openStandaloneGuestbook('audio');
    await new Promise(r => setImmediate(r));
    sandbox.beginGuestbookRecording();
    sandbox.stopGuestbookRecording();
    const [r1, r2] = await Promise.all([
      sandbox.saveGuestbookRecording(),
      sandbox.saveGuestbookRecording()
    ]);
    assert.equal(r1, true);
    assert.equal(r2, false);
    assert.equal(dbRecords.size, 1);
  });

  // 8. QuotaExceededError displays inline error without crashing
  await test('8. QuotaExceededError displays friendly inline error without crashing', async () => {
    const err = new Error('Storage full');
    err.name = 'QuotaExceededError';
    const h = createHarness({ putError: err });
    const { sandbox, getEl } = h;
    sandbox.openStandaloneGuestbook('audio');
    await new Promise(r => setImmediate(r));
    sandbox.beginGuestbookRecording();
    sandbox.stopGuestbookRecording();
    const ok = await sandbox.saveGuestbookRecording();
    assert.equal(ok, false);
    assert.equal(getEl('gb-save-status').hidden, false);
    assert.equal(getEl('gb-save-status').classList.contains('is-error'), true);
    assert.match(getEl('gb-save-status').textContent, /storage is full/i);
  });

  // 9. Real AnalyserNode drives --gb-mic-level & waveform
  await test('9. Real AnalyserNode updates --gb-mic-level CSS variable and is-hearing class', async () => {
    const h = createHarness({ analyserLevel: 190 });
    const { sandbox, getEl } = h;
    await sandbox.startGuestbookCapture('audio');
    h.stepRaf(1);
    const level = parseFloat(getEl('gb-audio-mic-hero').style.getPropertyValue('--gb-mic-level'));
    assert.ok(level > 0.1, `Expected real analyser level > 0.1, got ${level}`);
    assert.equal(getEl('gb-audio-mic-hero').classList.contains('is-hearing'), true);
  });

  // 10. Animation styles, speeds, OFF mode, and prefers-reduced-motion apply cleanly on Style Selection & Guestbook pages
  await test('10. Animation styles, speeds, OFF mode, and prefers-reduced-motion apply to page-style and page-guestbook', () => {
    const h = createHarness();
    const { sandbox, getEl } = h;
    ['editorial-luxury', 'modern-minimal', 'playful'].forEach(style => {
      sandbox.config.guestbookAnimationsEnabled = true;
      sandbox.config.guestbookAnimationStyle = style;
      sandbox.config.guestbookAnimationSpeed = 'slow';
      sandbox.applyGuestbookAnimationAttrs();
      ['page-guestbook', 'page-style', 'gb-anim-preview-stage'].forEach(id => {
        assert.equal(getEl(id).getAttribute('data-gb-anim'), 'on');
        assert.equal(getEl(id).getAttribute('data-gb-anim-style'), style);
        assert.equal(getEl(id).getAttribute('data-gb-anim-speed'), 'slow');
      });
    });

    sandbox.config.guestbookAnimationsEnabled = false;
    sandbox.applyGuestbookAnimationAttrs();
    assert.equal(getEl('page-style').getAttribute('data-gb-anim'), 'off');
    assert.equal(getEl('page-guestbook').getAttribute('data-gb-anim'), 'off');

    sandbox.config.guestbookAnimationsEnabled = true;
    h.setReducedMotion(true);
    sandbox.applyGuestbookAnimationAttrs();
    assert.equal(getEl('page-style').getAttribute('data-gb-anim'), 'off');
    assert.equal(getEl('page-guestbook').getAttribute('data-gb-anim'), 'off');
    assert.equal(sandbox.isGuestbookAnimationsActive(), false);
  });

  // 11. Permission denial shows error & Audio fallback respects Audio availability
  await test('11. Permission denial displays clear error and respects Audio availability for fallback', async () => {
    const err = new Error('Denied');
    err.name = 'NotAllowedError';
    const h = createHarness({ mediaError: err });
    const { sandbox, getEl } = h;

    sandbox.config.guestbookAudioEnabled = true;
    await sandbox.startGuestbookCapture('video');
    assert.equal(getEl('gb-perm-error').hidden, false);
    assert.equal(getEl('gb-perm-audio-fallback').hidden, false);

    sandbox.config.guestbookAudioEnabled = false;
    await sandbox.startGuestbookCapture('video');
    assert.equal(getEl('gb-perm-error').hidden, false);
    assert.equal(getEl('gb-perm-audio-fallback').hidden, true);
  });

  // 12. Event Preset override & default restoration without stale leakage
  await test('12. Event Preset overrides Style Selection guestbook settings and cleanly restores defaults on deactivate/end', () => {
    const h = createHarness();
    const { sandbox, getEl } = h;
    sandbox.config.guestbookAudioEnabled = true;
    sandbox.config.guestbookVideoEnabled = true;
    sandbox.config.guestbookStandaloneEnabled = true;
    sandbox.config.guestbookAnimationsEnabled = true;
    sandbox.config.guestbookAnimationStyle = 'editorial-luxury';
    sandbox.config.guestbookAnimationSpeed = 'normal';
    sandbox.config.guestbookDefaultSettings = sandbox.captureGuestbookExperienceSettings();

    sandbox.config.eventPresets = [{
      id: 'evt_a',
      name: 'Wedding A',
      settings: {
        eventTitle: 'Wedding A',
        guestbookAudioEnabled: true,
        guestbookVideoEnabled: false,
        guestbookStandaloneEnabled: true,
        guestbookAnimationsEnabled: true,
        guestbookAnimationStyle: 'modern-minimal',
        guestbookAnimationSpeed: 'slow'
      }
    }];
    sandbox.config.activeEventPresetId = '';
    sandbox.activateEventPreset('evt_a', { silent: true });
    sandbox.syncStyleGuestbookOptions();
    assert.equal(getEl('style-gb-audio-btn').hidden, false);
    assert.equal(getEl('style-gb-video-btn').hidden, true);
    assert.equal(sandbox.getGuestbookAnimationStyle(), 'modern-minimal');

    sandbox.config.activeEventPresetId = '';
    sandbox.clearActiveEventRestrictions({ silent: true });
    sandbox.syncStyleGuestbookOptions();
    assert.equal(getEl('style-gb-audio-btn').hidden, false);
    assert.equal(getEl('style-gb-video-btn').hidden, false);
    assert.equal(sandbox.getGuestbookAnimationStyle(), 'editorial-luxury');
    assert.equal(sandbox.getGuestbookAnimationSpeed(), 'normal');
  });

  // 13. Classic and Editorial guest interface modes leave Style Selection intact
  await test('13. Classic and Editorial interface styles share Style Selection guestbook experience cleanly', () => {
    assert.ok(html.includes('id="start-classic"') && html.includes('id="start-editorial"'));
    assert.ok(css.includes('#page-style .style-gb-section'));
    assert.ok(css.includes('.style-gb-card'));
  });

  // 14. Existing IndexedDB recordings preserved intact & tagged with eventId
  await test('14. Existing memorytab_guestbook_v1 recordings are preserved intact and new recordings tag eventId', async () => {
    const seeded = new Map([
      ['legacy_1', { id: 'legacy_1', kind: 'video', eventName: 'Past Event', sizeBytes: 1234 }]
    ]);
    const h = createHarness({ dbRecords: seeded });
    const { sandbox, dbRecords } = h;
    sandbox.config.activeEventPresetId = 'evt_gal';
    sandbox.openStandaloneGuestbook('audio');
    await new Promise(r => setImmediate(r));
    sandbox.beginGuestbookRecording();
    sandbox.stopGuestbookRecording();
    await sandbox.saveGuestbookRecording();
    assert.equal(dbRecords.has('legacy_1'), true);
    assert.equal(dbRecords.size, 2);
    const created = Array.from(dbRecords.values()).find(r => r.id !== 'legacy_1');
    assert.equal(created.eventId, 'evt_gal');
    assert.equal(created.entrySource, 'standalone');
  });

  // 15. Tablet portrait/landscape CSS rules for iPad & Android tablets
  await test('15. Stylesheet includes Style Selection cards, animation styles, speeds, reduced-motion, and tablet portrait/landscape rules', () => {
    assert.ok(css.includes('.style-gb-section'));
    assert.ok(css.includes('.style-gb-card'));
    assert.ok(css.includes('data-gb-anim-style="editorial-luxury"'));
    assert.ok(css.includes('data-gb-anim-style="modern-minimal"'));
    assert.ok(css.includes('data-gb-anim-style="playful"'));
    assert.ok(css.includes('data-gb-anim-speed="slow"'));
    assert.ok(css.includes('data-gb-anim-speed="normal"'));
    assert.ok(css.includes('[data-gb-anim="off"]'));
    assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
    assert.ok(css.includes('min-height: 52px'));
    assert.ok(css.includes('@media (orientation: landscape) and (max-height: 860px)'));
  });

  console.log(`\nALL ${passed} GUESTBOOK ENHANCEMENT TESTS PASSED.`);
})().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
