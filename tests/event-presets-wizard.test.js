const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function createHarness(initialConfig) {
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
  const toasts = [];
  let store = null;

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
      selected4RTemplates: [],
      designSettings4R: {},
      enabled4RTemplates: {},
      enabledLayouts: {},
      eventPresets: [],
      activeEventPresetId: '',
      eventGuestMode: 'select',
      eventDefaultFormat: 'auto',
      eventDefaultReceiptLayout: 'receipt',
      eventDefaultPhotoCount: 0,
      eventCollectionBg4R: ''
    }, initialConfig || {}),
    layoutDesignImages4R: {},
    layoutDesignImages: {},
    thumb4RCache: {},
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
    syncAdminFields() {},
    applyAdminSettings() {},
    buildLayoutTiles() {},
    showToast: (msg) => { toasts.push(msg); },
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
    rootEl: elements.get('event-preset-manager-root'),
    gridEl: elements.get('evt-wiz-design-grid'),
    savedSnapshots,
    toasts,
    run: (code) => vm.runInContext(code, sandbox)
  };
}

// 1. Empty dashboard state
{
  const h = createHarness();
  h.run('renderEventPresetsAdmin()');
  const html = h.rootEl.innerHTML;
  assert.match(html, /Event Presets/);
  assert.match(html, /No saved events yet/);
  assert.match(html, /Create New Event/);
}

// 2. 5-step Guided Wizard Create flow + Step 1 validation + Signature 4x4 support + Guest Selection mode
{
  const h = createHarness();
  h.run("openEventWizard('create')");
  assert.match(h.rootEl.innerHTML, /Create New Event/);
  assert.match(h.rootEl.innerHTML, /Event Information/);

  // Step 1 validation prevents advancing without name
  h.run('evtWizardSetStep(2)');
  assert.equal(h.run('evtWizardStep'), 1, 'Must stay on step 1 when event name is empty');
  assert.match(h.rootEl.innerHTML, /Please enter an event name/);

  // Fill Step 1 info + branding
  h.run(`
    evtWizardField('name', 'Sophia & Liam Wedding');
    evtWizardField('celebrantName', 'Sophia & Liam');
    evtWizardField('eventDate', 'October 18, 2026');
    evtWizardField('printMessage', 'Forever begins today');
    evtWizardField('brandEnabled', true);
    evtWizardSetStep(2);
  `);
  assert.equal(h.run('evtWizardStep'), 2);
  // All six Signature Collections must appear first when viewing "All Collections"
  h.run("evtWizardSetDesignCollection('all')");
  const firstSixCols = h.run("getWizardFilteredTemplates().slice(0, 6).map(t => t.collection)");
  assert.deepEqual(
    Array.from(firstSixCols),
    ['sage_botanical', 'soft_picnic', 'editorial_bw', 'seoul_four_cut', 'champagne_wedding', 'film_35mm'],
    'All 6 Signature Collections must appear first on the All Collections tab'
  );
  assert.match(h.gridEl.innerHTML, /Champagne Wedding/);
  assert.match(h.gridEl.innerHTML, /Sage &amp; Botanical/);

  // Select Signature collection (Champagne Wedding) as the default design
  h.run("evtWizardSetDesignCollection('champagne_wedding')");
  h.run("evtWizardMakeDefaultTemplate(true, 'sig_champagne_wedding_4x6_4')");
  h.run('evtWizardSetStep(3)');
  assert.equal(h.run('evtWizardStep'), 3);

  // Verify all 4 formats and 1-4 counts are available for Signature templates
  const supportedFmts = h.run('getSupportedFormatsForDraftTemplate(resolveWizardVariantTemplate(evtWizardDraft))');
  assert.deepEqual(Array.from(supportedFmts), ['4x6', '4x6l', '2x6', 'receipt']);
  h.run("evtWizardSelectFormat('2x6')");
  const supportedCounts = h.run('getSupportedCountsForDraftTemplate(resolveWizardVariantTemplate(evtWizardDraft), "2x6")');
  assert.deepEqual(Array.from(supportedCounts), [1, 2, 3, 4]);
  h.run('evtWizardSelectPhotoCount(3)');
  assert.equal(h.run('evtWizardDraft.selectedTemplateId'), 'sig_champagne_wedding_2x6_3');

  // Switch to Step 4: Guest Selection scoped to collection only
  h.run('evtWizardSetStep(4)');
  h.run("evtWizardSetGuestMode('select')");
  h.run("evtWizardSetGuestScope('collection')");

  // Step 5: Review & Save
  h.run('evtWizardSetStep(5)');
  const reviewHtml = h.rootEl.innerHTML;
  assert.match(reviewHtml, /Review &amp; Save/);
  assert.match(reviewHtml, /Sophia &amp; Liam Wedding/);
  assert.match(reviewHtml, /October 18, 2026/);
  assert.match(reviewHtml, /2×6 Double Strip/);
  assert.match(reviewHtml, /3 photos/);

  const saved = h.run('saveEventWizard()');
  assert.ok(saved && saved.id, 'Saved preset should have an id');
  assert.equal(h.sandbox.config.eventPresets.length, 1);
  assert.equal(h.sandbox.config.activeEventPresetId, saved.id);
  assert.equal(h.sandbox.config.photo4rStyle, 'sig_champagne_wedding_2x6_3');
  assert.equal(h.sandbox.config.eventGuestMode, 'select');
  assert.equal(h.sandbox.config.enabledCollections.champagne_wedding, true);
  assert.equal(h.sandbox.config.enabledCollections.soft_picnic, false);
  assert.equal(h.sandbox.config.printEventName, 'Sophia & Liam');
  assert.equal(h.sandbox.config.printMessage, 'Forever begins today');
  assert.equal(h.sandbox.config.brandEnabled, true);
  assert.match(h.rootEl.innerHTML, /Active event/);
  assert.match(h.rootEl.innerHTML, /Sophia &amp; Liam Wedding/);
}

// 3. Signature Receipt variant + Admin Locked mode + Classic fixed format constraint
{
  const h = createHarness();
  h.run(`
    openEventWizard('create');
    evtWizardField('name', 'Seoul Receipt Pop-Up');
    evtWizardMakeDefaultTemplate(true, 'sig_seoul_four_cut_4x6_4');
    evtWizardSetStep(3);
    evtWizardSelectFormat('receipt');
    evtWizardSelectPhotoCount(2);
    evtWizardSetStep(4);
    evtWizardSetGuestMode('locked');
    saveEventWizard();
  `);
  const created = h.sandbox.config.eventPresets[0];
  assert.equal(created.settings.printMode, 'thermal');
  assert.equal(created.settings.eventDefaultFormat, 'receipt');
  assert.equal(created.settings.eventDefaultReceiptLayout, 'sig_seoul_four_cut_receipt_2');
  assert.equal(created.settings.eventGuestMode, 'locked');
  assert.equal(created.settings.enabledFormats.receipt, true);
  assert.equal(created.settings.enabledFormats['4x6'], false);
  assert.equal(created.settings.enabledPhotoCounts['2'], true);
  assert.equal(created.settings.enabledPhotoCounts['4'], false);
  assert.equal(h.run('isEventAdminLocked()'), true);

  // Classic template should only expose its single fixed format & photo count
  h.run(`
    openEventWizard('create');
    evtWizardField('name', 'Classic Fixed');
    evtWizardMakeDefaultTemplate(true, 'd');
  `);
  const classicFmts = h.run('getSupportedFormatsForDraftTemplate(resolveWizardVariantTemplate(evtWizardDraft))');
  assert.equal(classicFmts.length, 1);
  const classicCounts = h.run(`getSupportedCountsForDraftTemplate(resolveWizardVariantTemplate(evtWizardDraft), '${classicFmts[0]}')`);
  assert.equal(classicCounts.length, 1);
  // Attempting to switch to unsupported format is ignored safely
  const beforeId = h.run('evtWizardDraft.selectedTemplateId');
  h.run("evtWizardSelectFormat('receipt')");
  assert.equal(h.run('evtWizardDraft.selectedTemplateId'), beforeId);
}

// 4. Editing preserves untouched settings (sound overrides, footer, custom template flags)
{
  const legacyPreset = {
    id: 'evt_legacy_1',
    name: 'Legacy Gala',
    eventDate: '2025-12-31',
    createdAt: '2025-12-01T00:00:00.000Z',
    updatedAt: '2025-12-01T00:00:00.000Z',
    settings: {
      eventTitle: 'Legacy Gala',
      printEventName: 'Legacy Gala',
      printEventDate: '2025-12-31',
      receiptFooterText: 'Keep this custom footer!',
      brandLogoScale: 145,
      eventGuestMode: 'select',
      printMode: 'photo4r',
      photo4rStyle: 'sig_editorial_bw_4x6_4',
      eventDefaultFormat: '4x6',
      enabledFormats: { '4x6': true, '4x6l': false, '2x6': true, receipt: false },
      enabledPhotoCounts: { '1': false, '2': true, '3': false, '4': true },
      enabledCollections: { editorial_bw: true, sage_botanical: false, soft_picnic: false, seoul_four_cut: false, champagne_wedding: false, film_35mm: false, existing: false },
      enabled4RTemplates: { custom_special_1: false },
      enabledLayouts: { receipt: true },
      captureSoundOverrideEnabled: true,
      captureSoundOverride: { profile: 'korean-booth', voiceEnabled: true, voiceLanguage: 'en', voiceGender: 'female', voiceFinalAnnouncement: 'say-cheese', volume: 64, voiceVolume: 72 }
    }
  };
  const h = createHarness({ eventPresets: [legacyPreset], activeEventPresetId: '' });
  h.run("openEventWizard('edit', 'evt_legacy_1')");
  h.run("evtWizardField('name', 'Legacy Gala 2026')");
  h.run('saveEventWizard()');

  const updated = h.sandbox.config.eventPresets[0];
  assert.equal(updated.name, 'Legacy Gala 2026');
  assert.equal(updated.settings.receiptFooterText, 'Keep this custom footer!');
  assert.equal(updated.settings.brandLogoScale, 145);
  assert.equal(updated.settings.captureSoundOverrideEnabled, true);
  assert.equal(updated.settings.captureSoundOverride.volume, 64);
  assert.equal(updated.settings.enabled4RTemplates.custom_special_1, false);
  assert.equal(updated.settings.enabledFormats['4x6l'], false, 'Untouched enabledFormats must be preserved');
  assert.equal(updated.settings.enabledPhotoCounts['1'], false, 'Untouched enabledPhotoCounts must be preserved');

  // Switching Guest Selection -> Admin Locked updates format/count locks properly
  h.run("openEventWizard('edit', 'evt_legacy_1')");
  h.run("evtWizardSetGuestMode('locked')");
  h.run('saveEventWizard()');
  const locked = h.sandbox.config.eventPresets[0];
  assert.equal(locked.settings.eventGuestMode, 'locked');
  assert.equal(locked.settings.enabledFormats['4x6'], true);
  assert.equal(locked.settings.enabledFormats['2x6'], false);
  assert.equal(locked.settings.enabledPhotoCounts['4'], true);
  assert.equal(locked.settings.enabledPhotoCounts['2'], false);
}

// 5. Duplicate, Activate, Deactivate, Inline Delete Confirmation, Persistence Round-Trip & XSS Escaping
{
  const h = createHarness();
  const xssName = '<script>alert("x")</script> & Co.';
  h.run(`
    openEventWizard('create');
    evtWizardField('name', ${JSON.stringify(xssName)});
    evtWizardSelectTemplate(true, 'sig_soft_picnic_4x6l_2');
    saveEventWizard();
  `);
  const firstId = h.sandbox.config.eventPresets[0].id;
  assert.equal(h.sandbox.config.activeEventPresetId, firstId);
  assert.equal(h.rootEl.innerHTML.includes('<script>'), false, 'Event names must be HTML-escaped');
  assert.match(h.rootEl.innerHTML, /&lt;script&gt;/);

  // Duplicate
  const copy = h.run(`duplicateEventPreset('${firstId}')`);
  assert.equal(h.sandbox.config.eventPresets.length, 2);
  assert.ok(copy.name.endsWith('(Copy)'));

  // Activate copy
  h.run(`activateEventPreset('${copy.id}')`);
  assert.equal(h.sandbox.config.activeEventPresetId, copy.id);
  assert.equal(h.sandbox.config.previousActiveEventSnapshot.presetId, firstId);

  // Deactivate copy without deleting saved presets
  h.run(`deactivateEventPreset('${copy.id}')`);
  assert.equal(h.sandbox.config.activeEventPresetId, '');
  assert.equal(h.sandbox.config.eventPresets.length, 2);
  assert.match(h.rootEl.innerHTML, /Activate/);

  // Re-activate then delete via inline confirmation
  h.run(`activateEventPreset('${firstId}')`);
  h.run(`askDeleteEventPreset('${firstId}')`);
  assert.match(h.rootEl.innerHTML, /Delete this event\?/);
  assert.match(h.rootEl.innerHTML, /Confirm Delete/);
  h.run(`deleteEventPreset('${firstId}')`);
  assert.equal(h.sandbox.config.eventPresets.length, 1);
  assert.equal(h.sandbox.config.activeEventPresetId, '');

  // Reload / persistence round-trip
  const reloaded = JSON.parse(h.savedSnapshots[h.savedSnapshots.length - 1]);
  const h2 = createHarness(reloaded);
  h2.run('renderEventPresetsAdmin()');
  assert.equal(h2.sandbox.config.eventPresets.length, 1);
  assert.equal(h2.sandbox.config.eventPresets[0].id, copy.id);
  assert.match(h2.rootEl.innerHTML, /\(Copy\)/);
}

// 6. Step 2 design picker filtering: strict Signature vs Classic tabs, 6P clamp, edit tab, search
{
  const h = createHarness();
  h.run("openEventWizard('create')");

  const sigTabs = ['sage_botanical', 'soft_picnic', 'editorial_bw', 'seoul_four_cut', 'champagne_wedding', 'film_35mm'];
  for (const tab of sigTabs) {
    h.run(`evtWizardSetDesignCollection('${tab}')`);
    const items = h.run('getWizardFilteredTemplates()');
    assert.equal(items.length, 4, `Tab ${tab} must show exactly 4 Signature format cards`);
    assert.ok(items.every(x => x.isSignaturePreset && x.id.startsWith(`sig_${tab}_`)), `Tab ${tab} must contain only ${tab} Signature templates`);
    assert.deepEqual(
      Array.from(items.map(x => x.format)).sort(),
      ['2x6', '4x6', '4x6l', 'receipt'],
      `Tab ${tab} must expose all 4 formats`
    );
  }

  // Classic Templates tab must include ALL non-Signature templates (81 built-ins) and zero Signature presets
  h.run("evtWizardSetDesignCollection('existing')");
  const classicItems = h.run('getWizardFilteredTemplates()');
  const expectedClassicCount = h.run('getAllCatalogTemplates().filter(x => !parseSignatureTemplateId(x.id)).length');
  assert.equal(classicItems.length, expectedClassicCount, 'Classic Templates tab must include every non-Signature template');
  assert.ok(classicItems.every(x => !x.isSignaturePreset), 'Classic Templates tab must not include Signature presets');

  // Selecting a 6-photo classic template must not empty Signature tabs
  h.run("evtWizardSelectTemplate(true, 'dailyreport')");
  h.run("evtWizardSetDesignCollection('seoul_four_cut')");
  const after6P = h.run('getWizardFilteredTemplates()');
  assert.equal(after6P.length, 4, 'Signature tab must clamp 6-photo classic count and still show 4 format cards');

  // Editing an event with classic template 'd' (legacy-mapped to sage_botanical) opens Step 2 on Classic Templates tab
  h.run(`
    createEventPreset('Classic Portrait Event', '2026-06-01', {
      activate: false,
      silent: true,
      settings: Object.assign(captureCurrentEventSnapshot(), {
        printMode: 'photo4r',
        eventDefaultFormat: '4x6',
        photo4rStyle: 'd'
      })
    });
    openEventWizard('edit', config.eventPresets[config.eventPresets.length - 1].id);
  `);
  assert.equal(h.run('evtWizardDesignCollection'), 'existing', 'Editing a classic template must open Classic Templates tab');

  // Search matches format labels and collection names
  h.run("evtWizardSetDesignCollection('all'); evtWizardSetDesignSearch('double strip');");
  const stripSearch = h.run('getWizardFilteredTemplates()');
  assert.ok(stripSearch.length > 0 && stripSearch.every(x => x.format === '2x6'), 'Searching "double strip" must match 2x6 double-strip layouts');

  h.run("evtWizardSetDesignCollection('sage_botanical'); evtWizardSetDesignSearch('receipt');");
  const rcptSearch = h.run('getWizardFilteredTemplates()');
  assert.equal(rcptSearch.length, 4, 'Searching "receipt" in Sage & Botanical must return the 4 receipt variants (1-4P)');
  assert.ok(rcptSearch.every(x => x.isSignaturePreset && x.format === 'receipt'));
}

// 7. Multi-select: multiple collections, unpack/re-compact format, mixed Classic + Signature, bulk select & rehydrate
{
  const h = createHarness();
  h.run(`
    openEventWizard('create');
    evtWizardField('name', 'Multi-Choice Gala');
    evtWizardSetStep(2);
    evtWizardSetDesignCollection('all');
    evtWizardSelectTemplate(true, 'sig_champagne_wedding_4x6_4', 'sigcol:champagne_wedding');
    evtWizardSelectTemplate(true, 'sig_film_35mm_4x6_4', 'sigcol:film_35mm');
  `);
  assert.deepEqual(
    Array.from(h.run('evtWizardDraft.selectedTemplateKeys')),
    ['sigcol:sage_botanical', 'sigcol:champagne_wedding', 'sigcol:film_35mm'],
    'All three Signature collections should be selected together'
  );
  assert.match(h.rootEl.innerHTML, /evt-wiz-select-bar/);
  assert.match(h.run('document.getElementById("evt-wiz-select-bar").innerHTML'), /<strong>3<\/strong> designs selected/);

  // Deselecting 1 format inside a selected Signature collection unpacks it to the remaining 3 formats
  h.run("evtWizardSetDesignCollection('champagne_wedding')");
  h.run("evtWizardSelectTemplate(false, 'sig_champagne_wedding_receipt_4', 'sigfmt:champagne_wedding:receipt')");
  const unpacked = Array.from(h.run('evtWizardDraft.selectedTemplateKeys'));
  assert.ok(!unpacked.includes('sigcol:champagne_wedding'));
  assert.ok(unpacked.includes('sigfmt:champagne_wedding:4x6'));
  assert.ok(unpacked.includes('sigfmt:champagne_wedding:4x6l'));
  assert.ok(unpacked.includes('sigfmt:champagne_wedding:2x6'));
  assert.ok(!unpacked.includes('sigfmt:champagne_wedding:receipt'));

  // Re-selecting the 4th format re-compacts back into sigcol:champagne_wedding
  h.run("evtWizardSelectTemplate(false, 'sig_champagne_wedding_receipt_4', 'sigfmt:champagne_wedding:receipt')");
  assert.ok(Array.from(h.run('evtWizardDraft.selectedTemplateKeys')).includes('sigcol:champagne_wedding'));

  // Keep default only, then build a mixed Signature + Classic 4R + Classic Receipt selection
  h.run('evtWizardClearExtraSelections()');
  assert.equal(h.run('evtWizardDraft.selectedTemplateKeys.length'), 1);

  // Attempting to deselect the sole remaining design keeps it selected
  h.run("evtWizardSelectTemplate(true, 'sig_sage_botanical_4x6_4', 'sigcol:sage_botanical')");
  assert.equal(h.run('evtWizardDraft.selectedTemplateKeys.length'), 1);

  // Select classic 4R 'd' and classic receipt 'modern_wedding' alongside Sage & Botanical -> 2x6 format only
  h.run(`
    evtWizardSetDesignCollection('sage_botanical');
    evtWizardSelectTemplate(false, 'sig_sage_botanical_receipt_4', 'sigfmt:sage_botanical:receipt');
    evtWizardSetDesignCollection('existing');
    evtWizardSelectTemplate(true, 'd', '4r:d');
    evtWizardSelectTemplate(false, 'modern_wedding', 'rcpt:modern_wedding');
    evtWizardMakeDefaultTemplate(true, 'd');
    evtWizardSetStep(4);
    evtWizardSetGuestMode('select');
    evtWizardSetGuestScope('selected');
  `);
  assert.equal(h.run('evtWizardDraft.selectedTemplateId'), 'd');

  // Verify Step 5 lists multiple designs
  h.run('evtWizardSetStep(5)');
  assert.match(h.rootEl.innerHTML, /Selected Designs/);
  assert.match(h.rootEl.innerHTML, /selected designs/);

  const savedMulti = h.run('saveEventWizard()');
  assert.ok(savedMulti);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('d')"), true);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_sage_botanical_4x6_4')"), true);
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_sage_botanical_2x6_4')"), true);
  assert.equal(h.run("isEventReceiptLayoutAllowedForGuest('modern_wedding')"), true);
  assert.equal(h.run("isEventReceiptLayoutAllowedForGuest('sig_sage_botanical_receipt_4')"), false, 'Deselected receipt format must stay hidden from guests');
  assert.equal(h.run("isEvent4RTemplateAllowedForGuest('sig_film_35mm_4x6_4')"), false, 'Unselected collection must stay hidden from guests');

  // Bulk select visible inside Seoul Four Cut tab
  h.run(`
    openEventWizard('create');
    evtWizardField('name', 'Seoul Full');
    evtWizardSetStep(2);
    evtWizardSetDesignCollection('seoul_four_cut');
    evtWizardSelectAllVisible();
  `);
  assert.ok(Array.from(h.run('evtWizardDraft.selectedTemplateKeys')).includes('sigcol:seoul_four_cut'));

  // Re-opening saved multi-design event preserves its exact selection in Edit mode
  h.run(`openEventWizard('edit', '${savedMulti.id}')`);
  const rehydrated = Array.from(h.run('evtWizardDraft.selectedTemplateKeys'));
  assert.ok(rehydrated.includes('4r:d'));
  assert.ok(rehydrated.includes('rcpt:modern_wedding'));
  assert.ok(rehydrated.includes('sigfmt:sage_botanical:4x6'));
  assert.ok(!rehydrated.includes('sigfmt:sage_botanical:receipt'));
}

console.log('PASS: Event Presets dashboard & 5-step wizard tests (7 suites)');
console.log('  Empty state: ok');
console.log('  Create wizard + validation + Signature 4x4 + Guest Selection: ok');
console.log('  Signature Receipt + Admin Locked + Classic fixed format guard: ok');
console.log('  Edit preserves untouched settings & sound override + mode switch lock: ok');
console.log('  Duplicate, activate, deactivate, inline delete, persistence round-trip, XSS escape: ok');
console.log('  Step 2 filtering (strict Signature/Classic tabs, 6P clamp, edit tab, search): ok');
console.log('  Step 2 multi-select (toggle, unpack/compact, Make default, bulk, save & rehydrate): ok');
