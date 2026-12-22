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
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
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

function createHarness() {
  const noop = () => {};
  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeStubEl(id));
    return elements.get(id);
  };
  const storage = new Map();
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
    NATIVE_H: 1100,
    thumbMode: false,
    blankMode: false,
    thumb4RCache: {},
    thumbReceiptCache: {},
    layoutDesignImages4R: {},
    layoutDesignImages: {},
    showToast: noop,
    notify: noop,
    saveConfig: noop,
    saveAdminSettings: noop,
    persistHeavyConfig: async () => true,
    escapeHtml: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    confirm: () => true,
    alert: noop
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

  // Load the Admin Layout Library block from www/js/app.js
  const appCode = fs.readFileSync(path.join(root, 'www/js/app.js'), 'utf8');
  const start = appCode.indexOf('let designFilterKey = \'all\';');
  const end = appCode.indexOf('function applyDesignPreset(');
  assert.ok(start !== -1 && end > start, 'Could not locate Admin Layout Library block in www/js/app.js');
  vm.runInContext(appCode.slice(start, end), ctx, { filename: 'www/js/app.js#design-library' });

  // Stub thumbnail generators so buildDesignUploadGrid runs cleanly in Node
  vm.runInContext(`
    make4RThumb = (id) => 'data:image/png;base64,4r_' + id;
    makeLayoutThumb = (id) => 'data:image/png;base64,rcpt_' + id;
    render4RPhoto = () => {};
    switchAdminTab = () => {};
  `, ctx);

  // Add 1 custom 4R layout (4 photos) and 1 custom receipt layout (2 photos)
  vm.runInContext(`
    config.customLayouts4R = [
      {
        id: 'custom_4r_demo', code: 'C1', name: 'My Custom 4R', size: '4x6', doubleStrip: false, photoVariation: 4, isCustom: true,
        items: [
          { type: 'slot', pose: 1 }, { type: 'slot', pose: 2 },
          { type: 'slot', pose: 3 }, { type: 'slot', pose: 4 }
        ]
      }
    ];
    config.customReceiptLayouts = [
      {
        id: 'custom_rcpt_demo', code: 'R1', name: 'My Custom Receipt', size: 'receipt', photoVariation: 2, isCustom: true,
        items: [
          { type: 'slot', pose: 1 }, { type: 'slot', pose: 2 }
        ]
      }
    ];
  `, ctx);

  return { ctx, run: (code) => vm.runInContext(code, ctx), getEl };
}

const h = createHarness();
const EXPECTED_SIG = 96;
const EXPECTED_CLASSIC_4R = 41;
const EXPECTED_CLASSIC_RCPT = 40;
const EXPECTED_CUSTOM = 2;
const EXPECTED_TOTAL = EXPECTED_SIG + EXPECTED_CLASSIC_4R + EXPECTED_CLASSIC_RCPT + EXPECTED_CUSTOM;

function assertAllFiltersWork(stageLabel) {
  h.run('resetDesignFilters(); builderResetSigFilters();');

  const adminAll = h.run('getDesignLibraryCatalog()');
  const studioAll = h.run('builderGetLibraryCatalog()');
  assert.equal(adminAll.length, EXPECTED_TOTAL, `[${stageLabel}] Admin catalog must contain all ${EXPECTED_TOTAL} layouts`);
  assert.equal(studioAll.length, EXPECTED_TOTAL, `[${stageLabel}] Studio catalog must contain all ${EXPECTED_TOTAL} layouts`);

  // Format filters
  const expectedByFmt = {
    '4x6': adminAll.filter(x => x.format === '4x6').length,
    '4x6l': adminAll.filter(x => x.format === '4x6l').length,
    '2x6': adminAll.filter(x => x.format === '2x6').length,
    'receipt': adminAll.filter(x => x.format === 'receipt').length
  };
  assert.equal(
    expectedByFmt['4x6'] + expectedByFmt['4x6l'] + expectedByFmt['2x6'] + expectedByFmt['receipt'],
    EXPECTED_TOTAL,
    `[${stageLabel}] Formats must partition all layouts`
  );
  for (const [fmt, expected] of Object.entries(expectedByFmt)) {
    h.run(`setDesignFormatFilter('${fmt}'); builderSetSigFilter('format', '${fmt}');`);
    assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), expected, `[${stageLabel}] Admin format=${fmt}`);
    assert.equal(h.run('builderFilterLibraryCatalog().length'), expected, `[${stageLabel}] Studio format=${fmt}`);
  }
  assert.equal(expectedByFmt['receipt'], EXPECTED_CLASSIC_RCPT + 24 + 1, `[${stageLabel}] Receipt count must include classic + 24 sig + 1 custom`);

  // Collection filters
  h.run('resetDesignFilters(); builderResetSigFilters();');
  const sigCols = ['sage_botanical', 'soft_picnic', 'editorial_bw', 'seoul_four_cut', 'champagne_wedding', 'film_35mm'];
  for (const col of sigCols) {
    h.run(`setDesignCollectionFilter('${col}'); builderSetSigFilter('collection', '${col}');`);
    assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), 16, `[${stageLabel}] Admin collection=${col} must have 16 Signature layouts`);
    assert.equal(h.run('builderFilterLibraryCatalog().length'), 16, `[${stageLabel}] Studio collection=${col} must have 16 Signature layouts`);
  }
  h.run(`setDesignCollectionFilter('existing'); builderSetSigFilter('collection', 'existing');`);
  assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), EXPECTED_CLASSIC_4R + EXPECTED_CLASSIC_RCPT, `[${stageLabel}] Admin Classic Templates`);
  assert.equal(h.run('builderFilterLibraryCatalog().length'), EXPECTED_CLASSIC_4R + EXPECTED_CLASSIC_RCPT, `[${stageLabel}] Studio Classic Templates`);

  h.run(`setDesignCollectionFilter('custom'); builderSetSigFilter('collection', 'custom');`);
  assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), EXPECTED_CUSTOM, `[${stageLabel}] Admin Customer-Created`);
  assert.equal(h.run('builderFilterLibraryCatalog().length'), EXPECTED_CUSTOM, `[${stageLabel}] Studio Customer-Created`);

  // Photo count filters: 1, 2, 3, 4, 6, 9
  h.run('resetDesignFilters(); builderResetSigFilters();');
  for (const cnt of [1, 2, 3, 4, 6, 9]) {
    const expected = adminAll.filter(x => Number(x.count) === cnt).length;
    assert.ok(expected > 0, `[${stageLabel}] Expected at least 1 layout with ${cnt} photo(s)`);
    h.run(`setDesignCountFilter('${cnt}'); builderSetSigFilter('count', '${cnt}');`);
    assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), expected, `[${stageLabel}] Admin count=${cnt}`);
    assert.equal(h.run('builderFilterLibraryCatalog().length'), expected, `[${stageLabel}] Studio count=${cnt}`);
  }

  // Combined filter: Sage & Botanical + Thermal Receipt + 3 Photos + Search
  h.run(`
    resetDesignFilters();
    setDesignCollectionFilter('sage_botanical');
    setDesignFormatFilter('receipt');
    setDesignCountFilter('3');
    setDesignSearch('sage');
    builderResetSigFilters();
    builderSetSigFilter('collection', 'sage_botanical');
    builderSetSigFilter('format', 'receipt');
    builderSetSigFilter('count', '3');
    builderSetSigFilter('search', 'sage');
  `);
  assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), 1, `[${stageLabel}] Admin combined filter`);
  assert.equal(h.run('builderFilterLibraryCatalog().length'), 1, `[${stageLabel}] Studio combined filter`);

  // Search by format / photo count / custom
  h.run(`resetDesignFilters(); setDesignSearch('double strip');`);
  assert.ok(h.run('getFilteredDesignLibraryCatalog().every(x => x.format === "2x6")'), `[${stageLabel}] Admin search "double strip"`);
  h.run(`resetDesignFilters(); setDesignSearch('My Custom Receipt');`);
  assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), 1, `[${stageLabel}] Admin search custom receipt`);

  // Reset restores all
  h.run('resetDesignFilters(); builderResetSigFilters();');
  assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), EXPECTED_TOTAL, `[${stageLabel}] Admin reset restores all`);
  assert.equal(h.run('builderFilterLibraryCatalog().length'), EXPECTED_TOTAL, `[${stageLabel}] Studio reset restores all`);
}

// 1. No Event Presets created
assertAllFiltersWork('0-no-events');

// 2. Event Preset exists, none active
h.run(`
  createEventPreset('Restrictive Gala', '2026-11-15', {
    activate: false,
    silent: true,
    settings: Object.assign(captureCurrentEventSnapshot(), {
      enabledCollections: { sage_botanical: true, soft_picnic: false, editorial_bw: false, seoul_four_cut: false, champagne_wedding: false, film_35mm: false, existing: false },
      enabledFormats: { '4x6': true, '4x6l': false, '2x6': false, receipt: false },
      enabledPhotoCounts: { '1': false, '2': false, '3': false, '4': true },
      guestScope: 'selected'
    })
  });
`);
assertAllFiltersWork('1-inactive-event');

// 3. Active restrictive event AND boothAcceptingGuests = false
h.run(`
  const evtId = config.eventPresets[0].id;
  activateEventPreset(evtId, { silent: true });
  config.boothAcceptingGuests = false;
  config.enabled4RTemplates = { d: false, f: false };
  config.enabledLayouts = { receipt: false };
`);
assertAllFiltersWork('2-active-restrictive-event-and-closed-booth');

// 4. Finished event
h.run(`finishEventPreset(config.eventPresets[0].id, { silent: true });`);
assertAllFiltersWork('3-finished-event');

(async () => {
  // 5. Reset event
  await h.run(`
    executeEventReset(config.eventPresets[0].id, {
      clearPhotos: true,
      clearPrints: true,
      clearGuestbook: false,
      clearQr: true
    })
  `);
  assertAllFiltersWork('4-reset-event');

  // 6. Deactivated event (reactivate then deactivate)
  h.run(`
    activateEventPreset(config.eventPresets[0].id, { silent: true });
    deactivateEventPreset(config.eventPresets[0].id, { silent: true });
  `);
  assertAllFiltersWork('5-deactivated-event');

  // 7. Deleted event
  h.run(`deleteEventPreset(config.eventPresets[0].id, { silent: true });`);
  assertAllFiltersWork('6-deleted-event');

  // 8. Legacy setDesignFilterTab compatibility
  h.run(`setDesignFilterTab('custom');`);
  assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), EXPECTED_CUSTOM);
  h.run(`setDesignFilterTab('2x6');`);
  assert.equal(h.run('getFilteredDesignLibraryCatalog().length'), 0); // combined with collection='custom' -> 0 (no 2x6 custom layout)
  h.run(`resetDesignFilters(); setDesignFilterTab('2x6');`);
  assert.ok(h.run('getFilteredDesignLibraryCatalog().every(x => x.format === "2x6")'));

  // 9. Opening a classic template from Layout Studio creates a non-destructive copy
  const origCount = h.run('PHOTO4R_TEMPLATES.length');
  const opened = h.run(`builderOpenCatalogTemplate('d', true, true)`);
  assert.ok(opened && opened.originClassicId === 'd', 'Opening classic 4R template must set originClassicId');
  assert.ok(String(opened.id).startsWith('custom_'), 'Opening classic template must assign a new custom ID');
  assert.equal(h.run('PHOTO4R_TEMPLATES.length'), origCount, 'Original master template list must remain untouched');

  // 10. Results counter updates in DOM
  h.run('resetDesignFilters(); buildDesignUploadGrid();');
  assert.equal(h.getEl('design-filter-count-badge').innerText, `Showing ${EXPECTED_TOTAL} of ${EXPECTED_TOTAL} layouts`);

  console.log(`PASS: admin-layout-library-filters verified across all 7 event lifecycle states (${EXPECTED_TOTAL} total layouts: ${EXPECTED_SIG} Signature + ${EXPECTED_CLASSIC_4R} classic 4R + ${EXPECTED_CLASSIC_RCPT} classic receipt + ${EXPECTED_CUSTOM} custom)`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
