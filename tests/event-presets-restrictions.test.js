const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function createHarness(initialConfig, opts = {}) {
  const sigCode = fs.readFileSync(path.join(root, 'www/js/signature-collections.js'), 'utf8');
  const photo4rCode = fs.readFileSync(path.join(root, 'www/js/photo4r.js'), 'utf8');
  const templatesCode = fs.readFileSync(path.join(root, 'www/js/templates.js'), 'utf8');
  const eventCode = fs.readFileSync(path.join(root, 'www/js/event-presets.js'), 'utf8');

  const elements = new Map();
  const makeEl = (id) => ({
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    hidden: false,
    focused: false,
    style: {},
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
    focus() { this.focused = true; },
    scrollIntoView() {},
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  });

  ['event-preset-manager-root', 'evt-wiz-name', 'evt-wiz-error', 'evt-wiz-design-grid', 'evt-wiz-select-bar'].forEach((id) => {
    elements.set(id, makeEl(id));
  });

  const savedSnapshots = [];
  let store = null;
  let syncCount = 0;
  let applyCount = 0;
  let buildTilesCount = 0;

  const sandbox = {
    console, Math, Date, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout, clearTimeout, devicePixelRatio: 1,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    document: {
      documentElement: {},
      body: makeEl('body'),
      createElement: () => makeEl('tmp'),
      getElementById: (id) => elements.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {}
    },
    window: { addEventListener() {}, location: { href: 'http://localhost:3000/' }, devicePixelRatio: 1 },
    localStorage: {
      getItem: () => store,
      setItem: (_k, v) => { store = v; },
      removeItem: () => { store = null; }
    },
    navigator: { userAgent: 'node' },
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
      brandEnabled: false,
      brandLogoPlacement: 'auto',
      brandLogoScale: 100,
      paperWidth: 576,
      printMode: 'photo4r',
      photo4rStyle: 'd',
      enableColorPhoto: true,
      enableReceiptStrip: true,
      customLayouts4R: [],
      customReceiptLayouts: [],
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
      eventCollectionBg4R: ''
    }, initialConfig || {}),
    layoutDesignImages4R: {},
    layoutDesignImages: {},
    thumb4RCache: { d: 'cached', sig_sage_botanical_4x6_4: 'cached' },
    lastBuiltPrintMode: 'photo4r',
    layoutFilterKey: 'col_sage_botanical',
    layoutTileCatalog: [{ id: 'd' }],
    currentStep: opts.currentStep || 'admin',
    NATIVE_H: 1100,
    thumbMode: false,
    blankMode: false,
    make4RThumb: (id) => `data:image/png;base64,thumb4r_${id}`,
    makeLayoutThumb: (id) => `data:image/png;base64,thumbrcpt_${id}`,
    saveConfig: () => {
      const json = JSON.stringify(sandbox.config);
      savedSnapshots.push(json);
      store = json;
    },
    syncAdminFields: () => { syncCount++; },
    applyAdminSettings: () => { applyCount++; },
    buildLayoutTiles: () => { buildTilesCount++; },
    showToast: () => {},
    notify() {}
  };

  sandbox.window.document = sandbox.document;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  vm.runInContext(sigCode, sandbox, { filename: 'www/js/signature-collections.js' });
  vm.runInContext(photo4rCode, sandbox, { filename: 'www/js/photo4r.js' });
  vm.runInContext(templatesCode, sandbox, { filename: 'www/js/templates.js' });
  vm.runInContext(eventCode, sandbox, { filename: 'www/js/event-presets.js' });

  return {
    sandbox,
    savedSnapshots,
    stats: () => ({ syncCount, applyCount, buildTilesCount }),
    run: (code) => vm.runInContext(code, sandbox)
  };
}

// Simulate loadConfig filtering semantics from www/js/app.js (including sig_ + custom_)
function simulateReload(savedJson, opts) {
  const saved = JSON.parse(savedJson);
  const freshBase = createHarness().run(`(() => {
    const { next4R, nextRcpt } = {
      next4R: Object.fromEntries(PHOTO4R_TEMPLATES.map(t => [t.id, true])),
      nextRcpt: Object.fromEntries(LAYOUT_ORDER.map(id => [id, true]))
    };
    return { next4R, nextRcpt };
  })()`);
  const layouts = Object.assign({}, freshBase.nextRcpt, saved.enabledLayouts || {});
  const templates4r = Object.assign({}, freshBase.next4R);
  Object.keys(saved.enabled4RTemplates || {}).forEach(id => {
    if (Object.prototype.hasOwnProperty.call(templates4r, id) || id.startsWith('custom_') || id.startsWith('sig_')) {
      templates4r[id] = saved.enabled4RTemplates[id];
    }
  });
  const merged = Object.assign({}, saved, {
    enabledLayouts: layouts,
    enabled4RTemplates: templates4r
  });
  const h = createHarness(merged, opts);
  h.run('ensureEventPresetConfigState()');
  return h;
}

const SAMPLE_CUSTOM_4R = {
  id: 'custom_4r_vip',
  name: 'VIP Custom 4R',
  code: 'C1',
  kind: 'photo4r',
  canvasW: 1200,
  canvasH: 1800,
  size: '4x6',
  elements: [{ id: 'p1', type: 'photo', x: 60, y: 60, w: 1080, h: 1080 }]
};

const SAMPLE_CUSTOM_RCPT = {
  id: 'custom_rcpt_vip',
  name: 'VIP Custom Receipt',
  code: 'R1',
  kind: 'receipt',
  canvasW: 576,
  canvasH: 900,
  elements: [{ id: 'p1', type: 'photo', x: 24, y: 24, w: 528, h: 528 }]
};

const BASE_CUSTOM = {
  customLayouts4R: [SAMPLE_CUSTOM_4R],
  customReceiptLayouts: [SAMPLE_CUSTOM_RCPT]
};

const SIG_COLS = ['sage_botanical', 'soft_picnic', 'editorial_bw', 'seoul_four_cut', 'champagne_wedding', 'film_35mm'];
const EXPECTED_4R_CLASSIC = 41;
const EXPECTED_RCPT_CLASSIC = 40;
const EXPECTED_SIG_4R = 72;   // 6 collections * 3 4R formats * 4 photo counts
const EXPECTED_SIG_RCPT = 24; // 6 collections * 1 receipt format * 4 photo counts
const EXPECTED_TOTAL_4R = EXPECTED_4R_CLASSIC + EXPECTED_SIG_4R + 1;     // 114
const EXPECTED_TOTAL_RCPT = EXPECTED_RCPT_CLASSIC + EXPECTED_SIG_RCPT + 1; // 65

function assertFullGalleryAvailable(h, label) {
  const guest4R = h.run("getAllowedTemplatesForGuest('photo4r')");
  const guestRcpt = h.run("getAllowedTemplatesForGuest('thermal')");
  const studio4R = h.run('all4RTemplates()');
  const studioRcpt = h.run('allReceiptLayoutOrder()');
  const catalog = h.run('getAllCatalogTemplates()');

  assert.equal(studio4R.length, EXPECTED_TOTAL_4R, `${label}: Studio 4R count`);
  assert.equal(studioRcpt.length, EXPECTED_TOTAL_RCPT, `${label}: Studio receipt count`);
  assert.equal(guest4R.length, EXPECTED_TOTAL_4R, `${label}: Guest 4R count must include all classic, Signature & custom`);
  assert.equal(guestRcpt.length, EXPECTED_TOTAL_RCPT, `${label}: Guest receipt count must include all classic, Signature & custom`);
  assert.equal(catalog.filter(x => x.isSignaturePreset).length, 96, `${label}: Must have all 96 Signature templates`);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('custom_4r_vip')"), true, `${label}: custom 4R allowed`);
  assert.equal(h.run("isEventReceiptLayoutAllowedForGuest('custom_rcpt_vip')"), true, `${label}: custom receipt allowed`);
  assert.equal(h.sandbox.config.enableColorPhoto, true, `${label}: color photo mode enabled`);
  assert.equal(h.sandbox.config.enableReceiptStrip, true, `${label}: receipt strip mode enabled`);
  assert.equal(h.sandbox.config.eventGuestMode, 'select', `${label}: guest mode reset to select`);

  // Verify all 4 formats & all photo counts 1-4 are open
  ['4x6', '4x6l', '2x6', 'receipt'].forEach(fmt => {
    assert.equal(h.sandbox.config.enabledFormats[fmt], true, `${label}: format ${fmt} must be enabled`);
  });
  ['1', '2', '3', '4'].forEach(n => {
    assert.equal(h.sandbox.config.enabledPhotoCounts[n], true, `${label}: count ${n} must be enabled`);
  });
  SIG_COLS.concat(['existing']).forEach(col => {
    assert.equal(h.sandbox.config.enabledCollections[col], true, `${label}: collection ${col} must be enabled`);
  });
  assert.equal(h.sandbox.config.eventDefaultFormat, 'auto', `${label}: eventDefaultFormat reset`);
  assert.equal(h.sandbox.config.eventDefaultPhotoCount, 0, `${label}: eventDefaultPhotoCount reset`);
  assert.equal(h.sandbox.config.eventCollectionBg4R, '', `${label}: eventCollectionBg4R reset`);

  // Verify all 6 Signature Collection tabs exist and expose 4 format cards each in Step 2
  h.run("openEventWizard('create')");
  for (const col of SIG_COLS) {
    h.run(`evtWizardSetDesignCollection('${col}')`);
    const items = h.run('getWizardFilteredTemplates()');
    assert.equal(items.length, 4, `${label}: tab ${col} must show 4 format cards`);
    assert.deepEqual(Array.from(items.map(x => x.format)).sort(), ['2x6', '4x6', '4x6l', 'receipt']);
  }
  h.run("evtWizardSetDesignCollection('existing')");
  const classicTab = h.run('getWizardFilteredTemplates()');
  assert.equal(classicTab.length, EXPECTED_4R_CLASSIC + EXPECTED_RCPT_CLASSIC + 2, `${label}: Classic tab includes all classic + custom`);
  h.run('cancelEventWizard()');
}

// Scenarios 1, 2, 6, 8, 9, 10, 11, 12: Activate restricted event -> verify Admin & Guest -> Deactivate -> Reload
{
  const h = createHarness(BASE_CUSTOM, { currentStep: 'layout' });
  const preset = h.run(`
    openEventWizard('create');
    evtWizardField('name', 'Locked Receipt Gala');
    evtWizardMakeDefaultTemplate(false, 'sig_seoul_four_cut_receipt_2');
    evtWizardSetStep(4);
    evtWizardSetGuestMode('locked');
    saveEventWizard();
  `);

  // 1 & 12: Active event restricts guest experience strictly
  assert.equal(h.sandbox.config.activeEventPresetId, preset.id);
  assert.equal(h.run('isEventAdminLocked()'), true);
  assert.equal(h.run("getAllowedTemplatesForGuest('photo4r').length"), 0, 'Active receipt-only locked event hides 4R from guests');
  assert.equal(h.run("getAllowedTemplatesForGuest('thermal').length"), 1, 'Active locked event leaves only its receipt design for guests');
  assert.equal(h.run("isEventReceiptLayoutAllowedForGuest('sig_seoul_four_cut_receipt_2')"), true);
  assert.equal(h.run("hasValidTemplatesForPrintMode('photo4r')"), false);
  assert.equal(h.run("hasValidTemplatesForPrintMode('thermal')"), true);

  // 11: Admin Layout Studio always displays complete library even while event is active
  assert.equal(h.run('all4RTemplates().length'), EXPECTED_TOTAL_4R);
  assert.equal(h.run('allReceiptLayoutOrder().length'), EXPECTED_TOTAL_RCPT);
  assert.equal(h.run('getAllCatalogTemplates().length'), EXPECTED_TOTAL_4R + EXPECTED_TOTAL_RCPT);

  // 2: Deactivate event -> all layouts return immediately & preset stays intact
  const statsBefore = h.stats();
  h.run("thumb4RCache.d = 'cached'; thumb4RCache.sig_sage_botanical_4x6_4 = 'cached';");
  h.run(`deactivateEventPreset('${preset.id}')`);
  assert.equal(h.sandbox.config.activeEventPresetId, '');
  assert.equal(h.sandbox.config.eventPresets.length, 1, 'Deactivated event remains saved');
  assert.equal(h.sandbox.config.eventPresets[0].settings.eventGuestMode, 'locked', 'Saved event config remains intact');
  assert.equal(h.sandbox.config.eventPresets[0].settings.enabledFormats['4x6'], false);
  assert.equal(h.run('layoutFilterKey'), 'all', 'Stale layoutFilterKey reset');
  assert.equal(h.run('lastBuiltPrintMode'), null, 'Stale lastBuiltPrintMode cleared');
  assert.equal(h.run('Object.keys(thumb4RCache).length'), 0, 'thumb4RCache cleared');
  assert.ok(h.stats().syncCount > statsBefore.syncCount, 'syncAdminFields called');
  assert.ok(h.stats().applyCount > statsBefore.applyCount, 'applyAdminSettings called');
  assert.ok(h.stats().buildTilesCount > statsBefore.buildTilesCount, 'buildLayoutTiles called immediately when on layout step');
  assertFullGalleryAvailable(h, 'After deactivate');

  // 6: Reload after deactivation preserves unrestricted gallery & saved preset
  const hReload = simulateReload(h.savedSnapshots[h.savedSnapshots.length - 1]);
  assert.equal(hReload.sandbox.config.activeEventPresetId, '');
  assert.equal(hReload.sandbox.config.eventPresets.length, 1);
  assert.equal(hReload.sandbox.config.eventPresets[0].settings.eventDefaultReceiptLayout, 'sig_seoul_four_cut_receipt_2');
  assertFullGalleryAvailable(hReload, 'After reload (deactivated)');
}

// Scenarios 3, 4, 7, 10: Delete active event, delete inactive event, reload after deletion & dangling activeEventPresetId
{
  const h = createHarness(BASE_CUSTOM, { currentStep: 'layout' });
  const evA = h.run(`
    openEventWizard('create');
    evtWizardField('name', 'Event A - Sage Only');
    evtWizardSetStep(2);
    evtWizardSetDesignCollection('all');
    evtWizardClearExtraSelections();
    evtWizardSetStep(4);
    evtWizardSetGuestMode('select');
    evtWizardSetGuestScope('selected');
    saveEventWizard();
  `);
  const evB = h.run(`
    openEventWizard('create');
    evtWizardField('name', 'Event B - Inactive Copy');
    evtWizardField('activateOnSave', false);
    evtWizardSetStep(2);
    evtWizardSetDesignCollection('champagne_wedding');
    evtWizardMakeDefaultTemplate(true, 'sig_champagne_wedding_4x6_4');
    evtWizardSetStep(4);
    evtWizardSetGuestMode('select');
    evtWizardSetGuestScope('collection');
    saveEventWizard();
  `);
  assert.equal(h.sandbox.config.activeEventPresetId, evA.id);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_film_35mm_4x6_4')"), false);

  // 4: Delete inactive event B -> Event A remains active and unaffected
  h.run(`deleteEventPreset('${evB.id}')`);
  assert.equal(h.sandbox.config.eventPresets.length, 1);
  assert.equal(h.sandbox.config.activeEventPresetId, evA.id);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_sage_botanical_4x6_4')"), true);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_film_35mm_4x6_4')"), false);

  // 3: Delete active event A -> clears restrictions, stale previousActiveEventSnapshot, and restores all layouts
  const beforeDel = h.stats();
  h.run(`deleteEventPreset('${evA.id}')`);
  assert.equal(h.sandbox.config.eventPresets.length, 0);
  assert.equal(h.sandbox.config.activeEventPresetId, '');
  assert.notEqual(h.sandbox.config.previousActiveEventSnapshot && h.sandbox.config.previousActiveEventSnapshot.presetId, evA.id, 'Stale previousActiveEventSnapshot reference must not point to deleted event A');
  // Explicit check: deleting a preset referenced by previousActiveEventSnapshot clears it to null
  h.run("createEventPreset('Temp C', '2026-09-01', { activate: true, silent: true });");
  const evCId = h.sandbox.config.activeEventPresetId;
  h.run(`deactivateEventPreset('${evCId}', { silent: true });`);
  assert.equal(h.sandbox.config.previousActiveEventSnapshot.presetId, evCId);
  h.run(`deleteEventPreset('${evCId}')`);
  assert.equal(h.sandbox.config.previousActiveEventSnapshot, null, 'Deleting preset referenced by previousActiveEventSnapshot clears it');
  assert.ok(h.stats().syncCount > beforeDel.syncCount);
  assert.ok(h.stats().applyCount > beforeDel.applyCount);
  assert.ok(h.stats().buildTilesCount > beforeDel.buildTilesCount);
  assertFullGalleryAvailable(h, 'After delete active');

  // 7: Reload after deletion preserves unrestricted gallery
  const hReloadDel = simulateReload(h.savedSnapshots[h.savedSnapshots.length - 1]);
  assertFullGalleryAvailable(hReloadDel, 'After reload (deleted)');

  // 7b: Reload with a corrupted/dangling activeEventPresetId pointing to a deleted event self-heals cleanly
  const danglingJson = JSON.stringify(Object.assign({}, h.sandbox.config, {
    activeEventPresetId: 'evt_missing_ghost',
    enabledCollections: { sage_botanical: true, soft_picnic: false, editorial_bw: false, seoul_four_cut: false, champagne_wedding: false, film_35mm: false, existing: false },
    enabledFormats: { '4x6': true, '4x6l': false, '2x6': false, receipt: false },
    enabledPhotoCounts: { '1': false, '2': false, '3': false, '4': true },
    enabled4RTemplates: { d: false, sig_film_35mm_4x6_4: false },
    enabledLayouts: { receipt: false },
    enableColorPhoto: true,
    enableReceiptStrip: false,
    eventGuestMode: 'locked',
    previousActiveEventSnapshot: { presetId: 'evt_missing_ghost', label: 'Ghost', settings: {} }
  }));
  const hHealed = simulateReload(danglingJson);
  assert.equal(hHealed.sandbox.config.activeEventPresetId, '');
  assert.equal(hHealed.sandbox.config.previousActiveEventSnapshot, null);
  assertFullGalleryAvailable(hHealed, 'Self-healed dangling activeEventPresetId');
}

// Scenario 5: Switching between two events with different restrictions (including sparse legacy Event B)
{
  const legacySparseB = {
    id: 'evt_sparse_b',
    name: 'Legacy Sparse Event B',
    eventDate: '2026-08-10',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    settings: {
      eventTitle: 'Legacy Sparse Event B',
      printEventName: 'Legacy B',
      eventGuestMode: 'select',
      printMode: 'photo4r',
      photo4rStyle: 'sig_champagne_wedding_4x6_4',
      eventDefaultFormat: '4x6',
      enabledFormats: { '4x6': true, '4x6l': true, '2x6': true, receipt: true },
      enabledPhotoCounts: { '1': true, '2': true, '3': true, '4': true },
      enabledCollections: {
        sage_botanical: true, soft_picnic: true, editorial_bw: true,
        seoul_four_cut: true, champagne_wedding: true, film_35mm: true, existing: true
      },
      // Sparse map: only disables one specific template; must NOT inherit Event A's false entries
      enabled4RTemplates: { d: false },
      enabledLayouts: {}
    }
  };

  const h = createHarness(Object.assign({}, BASE_CUSTOM, { eventPresets: [legacySparseB] }));
  // Create & activate restrictive Event A (Film 35mm 2x6 only)
  const evA = h.run(`
    openEventWizard('create');
    evtWizardField('name', 'Event A - Film Only');
    evtWizardSetStep(2);
    evtWizardSetDesignCollection('film_35mm');
    evtWizardMakeDefaultTemplate(true, 'sig_film_35mm_2x6_4');
    evtWizardSetStep(4);
    evtWizardSetGuestMode('locked');
    saveEventWizard();
  `);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_film_35mm_2x6_4')"), true);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_champagne_wedding_4x6_4')"), false);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('custom_4r_vip')"), false);
  assert.equal(h.run("isEventReceiptLayoutAllowedForGuest('custom_rcpt_vip')"), false);

  // Switch from A -> sparse B: Event A's restrictions must NOT leak into B
  h.run("activateEventPreset('evt_sparse_b')");
  assert.equal(h.sandbox.config.activeEventPresetId, 'evt_sparse_b');
  assert.equal(h.run('isEventAdminLocked()'), false);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('d')"), false, 'Event B explicit disable honored');
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_champagne_wedding_4x6_4')"), true);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('custom_4r_vip')"), true, 'Must not inherit Event A false for custom_4r_vip');
  assert.equal(h.run("isEventReceiptLayoutAllowedForGuest('custom_rcpt_vip')"), true, 'Must not inherit Event A false for custom_rcpt_vip');
  assert.equal(h.run("getAllowedTemplatesForGuest('thermal').length"), EXPECTED_TOTAL_RCPT);

  // Reload while Event B is active preserves Event B's restrictions accurately
  const hReloadB = simulateReload(h.savedSnapshots[h.savedSnapshots.length - 1]);
  assert.equal(hReloadB.sandbox.config.activeEventPresetId, 'evt_sparse_b');
  assert.equal(hReloadB.run("isEvent4RTemplateAllowedForGuest('d')"), false);
  assert.equal(hReloadB.run("isEvent4RTemplateAllowedForGuest('sig_champagne_wedding_4x6_4')"), true);

  // Switch back B -> A: Event A still remembers its exact restrictions
  h.run(`activateEventPreset('${evA.id}')`);
  assert.equal(h.run('isEventAdminLocked()'), true);
  assert.equal(h.run("getAllowedTemplatesForGuest('photo4r').length"), 1);
  assert.equal(h.run("getAllowedTemplatesForGuest('thermal').length"), 0);
}

// Scenario 13: Event deactivation, completion, or deletion cleanly cleanses eventTitle, printEventName,
// and ensures layout tiles (e.g. sig_seoul_four_cut_4x6l_1) resolve to 'Memory Tab', never stale 'encantar'.
{
  const h = createHarness();
  h.run(`
    openEventWizard('create');
    evtWizardField('name', 'encantar');
    evtWizardField('celebrantName', 'Host Encantar');
    evtWizardField('eventDate', '2026-12-25');
    saveEventWizard();
  `);
  const encantarEvt = h.sandbox.config.eventPresets.find(p => p.name === 'encantar');
  assert.ok(encantarEvt, 'Event preset encantar created');

  // Activate event: event details applied
  h.run(`activateEventPreset('${encantarEvt.id}')`);
  assert.equal(h.sandbox.config.activeEventPresetId, encantarEvt.id);
  assert.equal(h.sandbox.config.eventTitle, 'encantar');
  assert.equal(h.sandbox.config.printEventName, 'Host Encantar');

  // Deactivate event: MUST restore baseline 'Memory Tab', clear printEventName, and resolve layout tokens cleanly
  h.run(`deactivateEventPreset('${encantarEvt.id}')`);
  assert.equal(h.sandbox.config.activeEventPresetId, '');
  assert.equal(h.sandbox.config.printEventName, '', 'printEventName cleared after deactivate');
  assert.equal(h.sandbox.config.eventTitle, 'Memory Tab', 'eventTitle restored to Memory Tab after deactivate');
  assert.equal(h.run('evName()'), 'Memory Tab', 'evName() returns Memory Tab');
  assert.equal(h.run("resolveCustomLayoutText('{eventName}', {})"), 'MEMORY TAB', 'Layout title token resolves to clean MEMORY TAB');

  // Reactivate and finish: MUST restore baseline cleanly
  h.run(`activateEventPreset('${encantarEvt.id}')`);
  h.run(`finishEventPreset('${encantarEvt.id}', { confirmed: true })`);
  assert.equal(h.sandbox.config.activeEventPresetId, '');
  assert.equal(h.sandbox.config.printEventName, '', 'printEventName cleared after finish');
  assert.equal(h.sandbox.config.eventTitle, 'Memory Tab', 'eventTitle restored to Memory Tab after finish');
  assert.equal(h.run('evName()'), 'Memory Tab');
  assert.equal(h.run("resolveCustomLayoutText('{eventName}', {})"), 'MEMORY TAB');

  // Delete event: MUST also clean up any stale titles
  h.run(`deleteEventPreset('${encantarEvt.id}')`);
  assert.equal(h.sandbox.config.printEventName, '', 'printEventName cleared after delete');
  assert.equal(h.sandbox.config.eventTitle, 'Memory Tab', 'eventTitle restored to Memory Tab after delete');
  assert.equal(h.run('evName()'), 'Memory Tab');
  assert.equal(h.run("resolveCustomLayoutText('{eventName}', {})"), 'MEMORY TAB');
}

console.log('PASS: Event Presets restriction lifecycle tests (13/13 scenarios)');
console.log('  Active restriction & Admin Layout Studio independence: ok');
console.log('  Deactivate restores all 96 Signature + 41 classic 4R + 40 classic receipt + custom layouts: ok');
console.log('  Delete active event clears restrictions & stale previous snapshot: ok');
console.log('  Delete inactive event preserves active event: ok');
console.log('  Switch between restricted A and sparse legacy B (no leakage): ok');
console.log('  Reload after deactivate, delete, active switch & dangling ID self-heal: ok');
console.log('  All 6 Signature tabs, 4 formats, 1-4 photo counts verified: ok');
console.log('  Event deactivation/finish/delete cleanses eventTitle and printEventName from layouts: ok');
