const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function makeStubEl(id = '') {
  const attrs = {};
  const dataset = {};
  return {
    id,
    attrs,
    dataset,
    style: {},
    hidden: false,
    disabled: false,
    value: '',
    innerHTML: '',
    innerText: '',
    textContent: '',
    children: [],
    className: '',
    classList: {
      _set: new Set(),
      add(...cs) { cs.forEach(c => this._set.add(c)); },
      remove(...cs) { cs.forEach(c => this._set.delete(c)); },
      toggle(c, f) {
        if (f === undefined) { if (this._set.has(c)) this._set.delete(c); else this._set.add(c); return this._set.has(c); }
        if (f) this._set.add(c); else this._set.delete(c);
        return !!f;
      },
      contains(c) { return this._set.has(c); }
    },
    appendChild(child) { this.children.push(child); return child; },
    append(...kids) { this.children.push(...kids); },
    remove() {},
    removeAttribute(k) { delete attrs[k]; },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    toDataURL() { return 'data:image/png;base64,stub'; },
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
}

function createHarness(initialStorage = null) {
  const noop = () => {};
  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeStubEl(id));
    return elements.get(id);
  };
  const storage = new Map();
  if (initialStorage) {
    Object.entries(initialStorage).forEach(([k, v]) => storage.set(k, v));
  }

  const ctx = {
    console, Math, Date, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout, clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: noop,
    devicePixelRatio: 1,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    document: {
      documentElement: makeStubEl('html'),
      body: makeStubEl('body'),
      createElement: (tag) => makeStubEl(tag),
      getElementById: (id) => getEl(id),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: noop,
      contains: () => true
    },
    window: { addEventListener: noop, location: { href: 'http://localhost:3000/' }, devicePixelRatio: 1 },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    navigator: { userAgent: 'node' },
    CONFIG_KEY: 'memorytab_config_v1',
    HEAVY_CONFIG_KEYS: [],
    NATIVE_H: 1100,
    thumbMode: false,
    blankMode: false,
    thumb4RCache: {},
    thumbReceiptCache: {},
    layoutDesignImages4R: {},
    layoutDesignImages: {},
    selected4RStyle: 'd',
    selectedLayout: 'receipt',
    adminDefault4RStyle: 'd',
    layoutFilterKey: 'all',
    layoutTileCatalog: [],
    lastBuiltPrintMode: null,
    lastBuiltLayoutPickerStyle: null,
    lastLayoutsPerView: 4,
    currentStep: 'admin',
    showToast: noop,
    notify: noop,
    persistHeavyConfig: async () => true,
    escapeHtml: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    confirm: () => true,
    alert: noop,
    migrateLegacy4RWords: noop,
    clear4RThumbCache: noop,
    clearReceiptThumbCache: noop,
    getLayoutPickerStyle: () => 'grid',
    layoutsPerView: () => 4,
    updateLayoutGridSizing: noop,
    scheduleLayoutThumbQueue: noop,
    getLayoutThumbFast: (_p, id) => `data:image/png;base64,thumb_${id}`,
    isPhoto4RMode: () => vm.runInContext("config.printMode === 'photo4r'", ctx),
    layoutFormatLabel: (photoMode, item) => (!photoMode ? 'Thermal Receipt' : (item.doubleStrip || item.size === '2x6' ? '2×6 Cut Strip (×2)' : (item.size === '4x6l' ? '4×6 Landscape' : '4×6 Portrait'))),
    buildLayoutFilterBar: (_photoMode, allItems) => allItems,
    make4RThumb: (id) => `data:image/png;base64,4r_${id}`,
    makeLayoutThumb: (id) => `data:image/png;base64,rcpt_${id}`,
    render4RPhoto: noop,
    switchAdminTab: noop,
    syncAdminFields: noop,
    applyAdminSettings: noop,
    saveAdminSettings: noop
  };
  ctx.window.document = ctx.document;
  ctx.globalThis = ctx;
  vm.createContext(ctx);

  const load = (rel) => vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), ctx, { filename: rel });
  load('www/js/config.js');
  load('www/js/signature-collections.js');
  load('www/js/templates.js');
  load('www/js/photo4r.js');
  load('www/js/layout-builder.js');
  load('www/js/event-presets.js');

  const appCode = fs.readFileSync(path.join(root, 'www/js/app.js'), 'utf8');
  // Load saveConfig & loadConfig (with minimal stub for QR_AUTO_RETURN_SECONDS)
  ctx.QR_AUTO_RETURN_SECONDS = 30;
  const saveStart = appCode.indexOf('function saveConfig() {');
  const saveEnd = appCode.indexOf('\nfunction migrateLegacy4RWords(', saveStart);
  assert.ok(saveStart !== -1 && saveEnd > saveStart, 'Could not locate saveConfig/loadConfig in app.js');
  vm.runInContext(appCode.slice(saveStart, saveEnd), ctx, { filename: 'www/js/app.js#persistence' });

  // Load Admin Layout Library + Guest Visibility block
  const libStart = appCode.indexOf("let designFilterKey = 'all';");
  const libEnd = appCode.indexOf('function applyDesignPreset(', libStart);
  assert.ok(libStart !== -1 && libEnd > libStart, 'Could not locate Admin Layout Library block in app.js');
  vm.runInContext(appCode.slice(libStart, libEnd), ctx, { filename: 'www/js/app.js#design-library' });

  // Load updateLayoutConfirmBar & buildLayoutTiles
  const tilesStart = appCode.indexOf('function updateLayoutConfirmBar() {');
  const tilesEnd = appCode.indexOf('// Spotlight mode shows 1 hero item centered per step;', tilesStart);
  assert.ok(tilesStart !== -1 && tilesEnd > tilesStart, 'Could not locate buildLayoutTiles in app.js');
  vm.runInContext(appCode.slice(tilesStart, tilesEnd), ctx, { filename: 'www/js/app.js#guest-gallery' });

  if (initialStorage && initialStorage.memorytab_config_v1) {
    vm.runInContext('loadConfig();', ctx);
  }

  return { ctx, run: (code) => vm.runInContext(code, ctx), getEl, storage };
}

(async () => {
  const h = createHarness();
  // Add 1 custom 4R + 1 custom receipt layout
  h.run(`
    config.customLayouts4R = [
      { id: 'custom_4r_vip', code: 'C1', name: 'VIP Custom 4R', size: '4x6', doubleStrip: false, isCustom: true,
        items: [{ type: 'slot', pose: 1 }, { type: 'slot', pose: 2 }, { type: 'slot', pose: 3 }, { type: 'slot', pose: 4 }] }
    ];
    config.customReceiptLayouts = [
      { id: 'custom_rcpt_vip', code: 'R1', name: 'VIP Custom Receipt', size: 'receipt', isCustom: true,
        items: [{ type: 'slot', pose: 1 }, { type: 'slot', pose: 2 }] }
    ];
    config.printMode = 'photo4r';
  `);

  const TOTAL = 96 + 41 + 40 + 2;

  // 1. Controls appear in existing Layout Library cards & toolbar HTML (and duplicate Display grids are gone)
  const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
  assert.ok(!html.includes('id="layout4r-toggle-grid"'), 'Duplicate #layout4r-toggle-grid must be removed from Appearance -> Display');
  assert.ok(!html.includes('id="layout-toggle-grid"'), 'Duplicate #layout-toggle-grid must be removed from Appearance -> Display');
  assert.ok(html.includes('id="design-bulk-show-btn"'), 'Bulk Show All button must exist');
  assert.ok(html.includes('id="design-bulk-hide-btn"'), 'Bulk Hide All button must exist');
  assert.ok(html.includes('id="design-reset-order-btn"'), 'Reset Order button must exist');
  assert.ok(html.includes('id="design-set-default-btn"'), 'Set Default button must exist');
  assert.ok(html.includes('id="design-clear-default-btn"'), 'Clear Default button must exist');
  assert.ok(html.includes('id="design-save-guest-btn"'), 'Save Changes button must exist');
  assert.ok(html.includes('id="design-order-hint"'), 'Display order drag-and-drop hint must exist');
  assert.ok(html.includes('Open Layout Library (Visibility &amp; Order)'), 'Display card should link directly to Layout Library');

  h.run('buildDesignUploadGrid();');
  const gridKids = h.getEl('design-upload-grid').children;
  assert.equal(gridKids.length, TOTAL, 'All 179 layouts must render in Admin Layout Library');
  assert.equal(gridKids[0].draggable, true, 'Layout cards must be draggable for display ordering');
  assert.ok(gridKids[0].innerHTML.includes('design-drag-handle'), 'Layout cards must include drag handle');
  assert.ok(gridKids[0].innerHTML.includes('design-rank-badge'), 'Layout cards must include rank badge');
  assert.ok(gridKids[0].innerHTML.includes('moveDesignCard('), 'Layout cards must include up/down order arrows');
  assert.ok(gridKids[0].innerHTML.includes('Show to Guests'), 'Layout cards must include Show to Guests toggle');
  assert.ok(gridKids[0].innerHTML.includes('Set Default'), 'Layout cards must include Set Default button');

  // 2. Individual Show to Guests toggles work (4R, Strip, Landscape, Receipt, Custom)
  h.run(`
    toggleDesignGuestVisibility('d', false, true);
    toggleDesignGuestVisibility('sig_sage_botanical_2x6_3', false, true);
    toggleDesignGuestVisibility('sig_film_35mm_4x6l_2', false, true);
    toggleDesignGuestVisibility('receipt', false, false);
    toggleDesignGuestVisibility('custom_4r_vip', false, true);
  `);
  assert.equal(h.run("isDesignVisibleToGuests('d', true)"), false);
  assert.equal(h.run("isDesignVisibleToGuests('sig_sage_botanical_2x6_3', true)"), false);
  assert.equal(h.run("isDesignVisibleToGuests('sig_film_35mm_4x6l_2', true)"), false);
  assert.equal(h.run("isDesignVisibleToGuests('receipt', false)"), false);
  assert.equal(h.run("isDesignVisibleToGuests('custom_4r_vip', true)"), false);
  assert.equal(h.run("isDesignVisibleToGuests('f', true)"), true);

  // Admin Layout Library STILL shows all 179 layouts even when 5 are hidden from guests
  assert.equal(h.run('getDesignLibraryCatalog().length'), TOTAL);

  // 3. Bulk show/hide respects active search & filters
  h.run(`
    resetDesignFilters();
    setDesignCollectionFilter('sage_botanical');
    bulkSetGuestVisibility(false);
  `);
  // All 16 Sage & Botanical layouts hidden; other collections untouched
  const sageHidden = h.run(`getDesignLibraryCatalog().filter(x => x.collection === 'sage_botanical' && !isDesignVisibleToGuests(x)).length`);
  assert.equal(sageHidden, 16, 'Bulk hide on filtered Sage & Botanical must hide all 16 Sage layouts');
  assert.equal(h.run("isDesignVisibleToGuests('sig_soft_picnic_4x6_4', true)"), true, 'Bulk hide must NOT touch unfiltered collections');

  h.run(`bulkSetGuestVisibility(true); resetDesignFilters();`);
  assert.equal(h.run("isDesignVisibleToGuests('sig_sage_botanical_2x6_3', true)"), true, 'Bulk show on filtered Sage must re-enable Sage');
  assert.equal(h.run("isDesignVisibleToGuests('d', true)"), false, 'Classic "d" must remain hidden from earlier individual toggle');

  // 4. Default layout selection + auto-enable + auto-clear on hide
  h.run(`
    setGuestDefaultLayout('d', true);
    setGuestDefaultLayout('custom_rcpt_vip', false);
  `);
  assert.equal(h.run('config.guestDefault4RLayoutId'), 'd');
  assert.equal(h.run("isDesignVisibleToGuests('d', true)"), true, 'Setting a default must auto-enable Show to Guests');
  assert.equal(h.run('config.guestDefaultReceiptLayoutId'), 'custom_rcpt_vip');
  assert.equal(h.run("isDesignVisibleToGuests('custom_rcpt_vip', false)"), true);

  // Hiding the current default clears it safely
  h.run(`toggleDesignGuestVisibility('d', false, true);`);
  assert.equal(h.run('config.guestDefault4RLayoutId'), '', 'Hiding the default 4R layout must clear guestDefault4RLayoutId');
  h.run(`setGuestDefaultLayout('sig_editorial_bw_4x6_4', true);`);
  assert.equal(h.run('config.guestDefault4RLayoutId'), 'sig_editorial_bw_4x6_4');

  // 5. Guest gallery with NO active event shows ONLY enabled layouts & preselects default
  h.run(`
    config.printMode = 'photo4r';
    buildLayoutTiles();
  `);
  assert.equal(h.run('layoutTileCatalog.some(x => x.id === "sig_film_35mm_4x6l_2")'), false, 'Hidden 4R Landscape must be excluded from guest gallery');
  assert.equal(h.run('layoutTileCatalog.some(x => x.id === "d")'), false, 'Hidden classic 4R must be excluded from guest gallery');
  assert.equal(h.run('layoutTileCatalog.some(x => x.id === "custom_4r_vip")'), false, 'Hidden custom 4R must be excluded from guest gallery');
  assert.equal(h.run('selected4RStyle'), 'sig_editorial_bw_4x6_4', 'Admin default 4R layout must be preselected for guests');
  assert.equal(h.run('layoutTileCatalog.find(x => x.id === "sig_editorial_bw_4x6_4").popular'), true);

  // Receipt guest gallery
  h.run(`
    config.printMode = 'thermal';
    buildLayoutTiles();
  `);
  assert.equal(h.run('layoutTileCatalog.some(x => x.id === "receipt")'), false, 'Hidden thermal receipt must be excluded from guest gallery');
  assert.equal(h.run('selectedLayout'), 'custom_rcpt_vip', 'Admin default custom receipt must be preselected for guests');

  // Friendly empty state when 0 layouts are enabled for guests
  const hEmpty = createHarness();
  hEmpty.run(`
    config.printMode = 'photo4r';
    bulkSetGuestVisibility(false);
    buildLayoutTiles();
  `);
  assert.equal(hEmpty.run('layoutTileCatalog.length'), 0);
  assert.ok(hEmpty.getEl('layout-grid').children.some(c => c.id === 'layout-empty-guests-msg'), 'Friendly empty message must appear when 0 layouts enabled');
  assert.equal(hEmpty.getEl('layout-go-btn').disabled, true, 'Confirm button must be disabled when 0 layouts enabled');

  // 6. Active Event Preset overrides default guest layouts (both Guest Selection & Admin Locked)
  h.run(`
    config.printMode = 'photo4r';
    const evt = createEventPreset('Locked Wedding', '2026-12-01', {
      activate: false,
      silent: true,
      settings: Object.assign(captureCurrentEventSnapshot(), {
        printMode: 'photo4r',
        eventGuestMode: 'locked',
        guestScope: 'selected',
        enabledCollections: { sage_botanical: true, soft_picnic: false, editorial_bw: false, seoul_four_cut: false, champagne_wedding: false, film_35mm: false, existing: false },
        enabledFormats: { '4x6': true, '4x6l': false, '2x6': false, receipt: false },
        enabledPhotoCounts: { '1': false, '2': false, '3': false, '4': true },
        eventLayouts: [{
          entryId: 'el_wed_1', sourceType: 'signature', sourceId: 'sig_champagne_wedding_4x6_4',
          format: '4x6', photoCount: 4, collection: 'champagne_wedding', name: 'Champagne 4-Cut', isDefault: true
        }]
      })
    });
    activateEventPreset(evt.id, { silent: true });
    buildLayoutTiles();
  `);
  assert.deepEqual(
    Array.from(h.run('layoutTileCatalog.map(x => x.id)')),
    ['sig_champagne_wedding_4x6_4'],
    'Active Admin Locked event must show ONLY its assigned layout, not default guest layouts'
  );
  // Toggling default visibility while an event is active must NOT alter the active event
  h.run(`
    toggleDesignGuestVisibility('sig_champagne_wedding_4x6_4', false, true);
    buildLayoutTiles();
  `);
  assert.deepEqual(
    Array.from(h.run('layoutTileCatalog.map(x => x.id)')),
    ['sig_champagne_wedding_4x6_4'],
    'Changing default guest visibility must not disrupt an active event preset'
  );
  assert.equal(h.getEl('design-event-priority-note').hidden, false, 'Active event priority notice must be visible in toolbar');
  h.run(`toggleDesignGuestVisibility('sig_champagne_wedding_4x6_4', true, true);`);

  // 7. Finishing, resetting, deactivating, and deleting an event restore default guest preferences without erasing them
  h.run(`finishEventPreset(config.eventPresets[0].id, { silent: true });`);
  assert.equal(h.run("isDesignVisibleToGuests('d', true)"), false, 'Finish Event must preserve hidden default layout');
  assert.equal(h.run('config.guestDefault4RLayoutId'), 'sig_editorial_bw_4x6_4', 'Finish Event must restore default 4R layout');
  assert.equal(h.run('config.photo4rStyle'), 'sig_editorial_bw_4x6_4');
  assert.equal(h.run("isDesignVisibleToGuests('receipt', false)"), false, 'Finish Event must preserve hidden default receipt');

  await h.run(`executeEventReset(config.eventPresets[0].id, { clearPhotos: true, clearPrints: true })`);
  assert.equal(h.run("isDesignVisibleToGuests('d', true)"), false, 'Reset Event must preserve default visibility');
  assert.equal(h.run('config.guestDefault4RLayoutId'), 'sig_editorial_bw_4x6_4');

  h.run(`
    activateEventPreset(config.eventPresets[0].id, { silent: true });
    deactivateEventPreset(config.eventPresets[0].id, { silent: true });
  `);
  assert.equal(h.run("isDesignVisibleToGuests('d', true)"), false, 'Deactivate Event must preserve default visibility');
  assert.equal(h.run('config.guestDefault4RLayoutId'), 'sig_editorial_bw_4x6_4');
  assert.equal(h.run('config.guestDefaultReceiptLayoutId'), 'custom_rcpt_vip');

  h.run(`
    activateEventPreset(config.eventPresets[0].id, { silent: true });
    deleteEventPreset(config.eventPresets[0].id, { silent: true });
  `);
  assert.equal(h.run("isDesignVisibleToGuests('d', true)"), false, 'Delete Event must preserve default visibility');
  assert.equal(h.run('config.guestDefault4RLayoutId'), 'sig_editorial_bw_4x6_4');
  assert.equal(h.run('config.guestDefaultReceiptLayoutId'), 'custom_rcpt_vip');

  // 8. Persistence after simulated restart / offline localStorage reload
  h.run('saveGuestVisibilityPreferences();');
  const savedRaw = h.storage.get('memorytab_config_v1');
  assert.ok(savedRaw, 'saveGuestVisibilityPreferences must persist to localStorage');
  const hReload = createHarness({ memorytab_config_v1: savedRaw });
  assert.equal(hReload.run("config.guestDefaultVisible4R['d']"), false, 'Hidden 4R preference must survive restart');
  assert.equal(hReload.run("config.guestDefaultVisibleReceipt['receipt']"), false, 'Hidden receipt preference must survive restart');
  assert.equal(hReload.run('config.guestDefault4RLayoutId'), 'sig_editorial_bw_4x6_4', 'Default 4R layout must survive restart');
  assert.equal(hReload.run('config.guestDefaultReceiptLayoutId'), 'custom_rcpt_vip', 'Default receipt layout must survive restart');
  assert.equal(hReload.run('config.enabled4RTemplates.d'), false, 'Runtime guest map must restore hidden layout on reload');

  // 9. Search and filtering never alter guest visibility or defaults
  const snapBefore = JSON.stringify({
    v4: h.run('config.guestDefaultVisible4R'),
    vr: h.run('config.guestDefaultVisibleReceipt'),
    d4: h.run('config.guestDefault4RLayoutId'),
    dr: h.run('config.guestDefaultReceiptLayoutId')
  });
  h.run(`
    setDesignFormatFilter('2x6');
    setDesignCollectionFilter('seoul_four_cut');
    setDesignCountFilter('3');
    setDesignSearch('seoul');
    resetDesignFilters();
  `);
  const snapAfter = JSON.stringify({
    v4: h.run('config.guestDefaultVisible4R'),
    vr: h.run('config.guestDefaultVisibleReceipt'),
    d4: h.run('config.guestDefault4RLayoutId'),
    dr: h.run('config.guestDefaultReceiptLayoutId')
  });
  assert.equal(snapAfter, snapBefore, 'Filtering, searching, and switching collections must NEVER modify guest visibility');

  // 10. All master templates and custom layouts remain intact
  assert.equal(h.run('PHOTO4R_TEMPLATES.length'), 41);
  assert.equal(h.run('LAYOUT_ORDER.length'), 40);
  assert.equal(h.run('buildAllSignatureLayouts().length'), 96);
  assert.equal(h.run('config.customLayouts4R.length'), 1);
  assert.equal(h.run('config.customReceiptLayouts.length'), 1);

  // 11. Display Order: drag-and-drop (reorderDesignCard), arrows (moveDesignCard), guest gallery sync, Reset Order
  const orig4RFirst = h.run('getGuestOrderIds(true)[0]');
  const origRcptFirst = h.run('getGuestOrderIds(false)[0]');
  h.run(`
    config.printMode = 'photo4r';
    toggleDesignGuestVisibility('sig_sage_botanical_4x6_4', true, true);
    toggleDesignGuestVisibility('custom_4r_vip', true, true);
    toggleDesignGuestVisibility('f', true, true);
    reorderDesignCard('custom_4r_vip', '${orig4RFirst}', true);
    reorderDesignCard('sig_sage_botanical_4x6_4', 'custom_4r_vip', true);
    moveDesignCard('f', 'top', true);
    buildLayoutTiles();
  `);
  const ordered4RGuest = Array.from(h.run('layoutTileCatalog.map(x => x.id)'));
  assert.equal(ordered4RGuest[0], 'f', 'moveDesignCard top must place layout #1 in 4R guest gallery');
  assert.equal(ordered4RGuest[1], 'sig_sage_botanical_4x6_4', 'reorderDesignCard must place Signature layout #2');
  assert.equal(ordered4RGuest[2], 'custom_4r_vip', 'reorderDesignCard must place Custom 4R layout #3');

  h.run(`
    config.printMode = 'thermal';
    toggleDesignGuestVisibility('custom_rcpt_vip', true, false);
    toggleDesignGuestVisibility('comic', true, false);
    reorderDesignCard('custom_rcpt_vip', '${origRcptFirst}', false);
    moveDesignCard('comic', 'top', false);
    moveDesignCard('comic', 'down', false);
    buildLayoutTiles();
  `);
  const orderedRcptGuest = Array.from(h.run('layoutTileCatalog.map(x => x.id)'));
  assert.equal(orderedRcptGuest[0], 'custom_rcpt_vip', 'Custom receipt moved to #1 must appear first in guest gallery');
  assert.equal(orderedRcptGuest[1], 'comic', 'moveDesignCard down must swap receipt layout to #2');

  // Ordering persists across simulated reload
  h.run('saveConfig();');
  const hOrderReload = createHarness({ memorytab_config_v1: h.storage.get('memorytab_config_v1') });
  assert.equal(hOrderReload.run('config.order4RTemplates[0]'), 'f', 'Saved 4R order must persist after reload');
  assert.equal(hOrderReload.run('config.orderReceiptLayouts[0]'), 'custom_rcpt_vip', 'Saved Receipt order must persist after reload');

  // Reset Order respects scope ('receipt' leaves 4R order intact, '4r' resets 4R, 'all' clears both)
  h.run(`resetGuestLayoutOrder('receipt');`);
  assert.equal(h.run('config.orderReceiptLayouts.length'), 0, 'Reset receipt order must clear orderReceiptLayouts');
  assert.ok(h.run('config.order4RTemplates.length > 0'), 'Reset receipt order must NOT clear 4R order');
  h.run(`resetGuestLayoutOrder('4r');`);
  assert.equal(h.run('config.order4RTemplates.length'), 0, 'Reset 4R order must clear order4RTemplates');
  h.run(`
    reorderDesignCard('custom_4r_vip', '${orig4RFirst}', true);
    reorderDesignCard('custom_rcpt_vip', '${origRcptFirst}', false);
    resetGuestLayoutOrder('all');
  `);
  assert.equal(h.run('config.order4RTemplates.length'), 0);
  assert.equal(h.run('config.orderReceiptLayouts.length'), 0);

  // 12. One-time legacy migration from Appearance -> Display checkboxes
  const legacySave = JSON.stringify({
    enabled4RTemplates: { a: false, f: true },
    enabledLayouts: { comic: false, newspaper: true },
    order4RTemplates: ['f', 'a'],
    orderReceiptLayouts: ['newspaper', 'comic'],
    activeEventPresetId: ''
  });
  const hLegacy = createHarness({ memorytab_config_v1: legacySave });
  assert.equal(hLegacy.run('config.guestLayoutPrefsMigrated'), true, 'Legacy migration flag must be set to true');
  assert.equal(hLegacy.run('config.guestDefaultVisible4R.a'), false, 'Legacy hidden 4R layout must migrate');
  assert.equal(hLegacy.run('config.guestDefaultVisibleReceipt.comic'), false, 'Legacy hidden receipt layout must migrate');
  assert.equal(hLegacy.run("isDesignVisibleToGuests('a', true)"), false);
  assert.equal(hLegacy.run("isDesignVisibleToGuests('comic', false)"), false);
  assert.equal(hLegacy.run("isDesignVisibleToGuests('f', true)"), true);
  assert.equal(hLegacy.run('config.order4RTemplates[0]'), 'f', 'Legacy 4R ordering must be preserved');
  assert.equal(hLegacy.run('config.orderReceiptLayouts[0]'), 'newspaper', 'Legacy receipt ordering must be preserved');

  // If an event is active on first load, legacy migration must NOT leak event restrictions into defaults
  const activeEvtLegacySave = JSON.stringify({
    enabled4RTemplates: { d: false },
    enabledLayouts: { receipt: false },
    activeEventPresetId: 'evt_live',
    eventPresets: [{ id: 'evt_live', name: 'Live Event', status: 'active', settings: { printMode: 'photo4r' } }]
  });
  const hEvtLegacy = createHarness({ memorytab_config_v1: activeEvtLegacySave });
  assert.equal(hEvtLegacy.run('config.guestDefaultVisible4R.d'), undefined, 'Active event restrictions must NOT overwrite guestDefaultVisible4R');
  assert.equal(hEvtLegacy.run('config.guestDefaultVisibleReceipt.receipt'), undefined, 'Active event restrictions must NOT overwrite guestDefaultVisibleReceipt');

  console.log('PASS: guest-layout-visibility verified (12/12 requirements)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
