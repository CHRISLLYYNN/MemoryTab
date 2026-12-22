const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function createStudioHarness(initialConfig) {
  const sigCode = fs.readFileSync(path.join(root, 'www/js/signature-collections.js'), 'utf8');
  const photo4rCode = fs.readFileSync(path.join(root, 'www/js/photo4r.js'), 'utf8');
  const templatesCode = fs.readFileSync(path.join(root, 'www/js/templates.js'), 'utf8');
  const builderCode = fs.readFileSync(path.join(root, 'www/js/layout-builder.js'), 'utf8');
  const eventCode = fs.readFileSync(path.join(root, 'www/js/event-presets.js'), 'utf8');

  const elements = new Map();
  const makeMockCtx = (canvasRef) => ({
    canvas: canvasRef,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    globalAlpha: 1,
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillRect() {},
    strokeRect() {},
    clearRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    rect() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    roundRect() {},
    fill() {},
    stroke() {},
    clip() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setLineDash() {},
    drawImage() {},
    fillText() {},
    strokeText() {},
    measureText(str) { return { width: String(str || '').length * 10 }; },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createPattern() { return {}; }
  });

  const makeEl = (id, tag) => {
    const el = {
      id: id || '',
      tagName: String(tag || 'DIV').toUpperCase(),
      innerHTML: '',
      textContent: '',
      value: '',
      checked: false,
      disabled: false,
      hidden: false,
      focused: false,
      width: 300,
      height: 150,
      children: [],
      dataset: {},
      style: {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 480, right: 640, bottom: 480 }),
      offsetParent: {},
      parentElement: { clientWidth: 640, clientHeight: 480 },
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
      getContext() { return makeMockCtx(el); },
      toDataURL() { return `data:image/png;base64,canvas_${el.width}x${el.height}`; },
      appendChild(c) { el.children.push(c); return c; },
      append(...nodes) { el.children.push(...nodes); },
      insertBefore(c) { el.children.unshift(c); return c; },
      contains() { return false; },
      focus() { el.focused = true; },
      scrollIntoView() {},
      setAttribute() {},
      getAttribute() { return null; },
      addEventListener() {},
      click() {},
      remove() {},
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
    return el;
  };

  [
    'event-preset-manager-root',
    'evt-wiz-name',
    'evt-wiz-error',
    'evt-wiz-design-grid',
    'evt-wiz-select-bar',
    'evt-wiz-selected-tray',
    'builder-canvas',
    'builder-stage-wrap',
    'builder-overlay',
    'builder-inspector',
    'builder-layers',
    'builder-status',
    'builder-event-banner',
    'builder-event-title',
    'builder-event-meta',
    'builder-event-reset-btn',
    'builder-classic-controls',
    'builder-classic-title',
    'builder-classic-sub',
    'builder-classic-note',
    'builder-classic-hide-hf',
    'builder-classic-text-fields',
    'builder-save-new-layout-btn',
    'builder-save-layout-btn',
    'builder-sig-library',
    'builder-saved-list',
    'builder-variation-bar',
    'builder-name',
    'builder-code',
    'builder-size',
    'builder-bg-type',
    'builder-bg-color'
  ].forEach((id) => {
    const el = makeEl(id, id === 'builder-canvas' ? 'CANVAS' : 'DIV');
    elements.set(id, el);
  });

  const savedSnapshots = [];
  const toasts = [];
  let store = null;
  let activeTab = 'events';

  class MockImage {
    constructor() {
      this._src = '';
      this.complete = true;
      this.naturalWidth = 400;
      this.naturalHeight = 300;
      this.onload = null;
      this.onerror = null;
    }
    set src(val) {
      this._src = val;
      if (this.onload) this.onload();
    }
    get src() { return this._src; }
  }

  const sandbox = {
    console, Math, Date, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error, Promise,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout, clearTimeout,
    devicePixelRatio: 1,
    Image: MockImage,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    document: {
      documentElement: {},
      body: makeEl('body', 'BODY'),
      createElement: (tag) => makeEl('', tag),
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
      layout: 'receipt',
      enableColorPhoto: true,
      enableReceiptStrip: true,
      customLayouts4R: [],
      customReceiptLayouts: [],
      eventCustomLayouts: {},
      layoutDesigns4R: {},
      customLayoutAssets: {},
      customStickerImages4R: {},
      customFonts4R: [],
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
    capturedPhotos: [],
    layoutDesignImages4R: {},
    layoutDesignImages: {},
    thumb4RCache: {},
    thumbCache: {},
    NATIVE_H: 1100,
    thumbMode: false,
    blankMode: false,
    frameBorderStyle: 'polaroid',
    isAdminOpen: true,
    photoMode: 'photo4r',
    switchAdminTab(tab) { activeTab = tab; },
    getActiveTab: () => activeTab,
    preload4RDesigns() {},
    preloadCustomStickers() {},
    preloadCustomLayoutAssets() {},
    persistHeavyConfig: async () => {
      const json = JSON.stringify(sandbox.config);
      savedSnapshots.push(json);
      store = json;
    },
    saveConfig: () => {
      const json = JSON.stringify(sandbox.config);
      savedSnapshots.push(json);
      store = json;
    },
    syncAdminFields() {},
    applyAdminSettings() {},
    buildLayoutTiles() {},
    setPhotoMode(m) { sandbox.photoMode = m; },
    showToast(msg) { toasts.push(msg); },
    notify(msg) { toasts.push(msg); },
    escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    },
    drawThermalPreview() {}
  };

  vm.createContext(sandbox);
  vm.runInContext(sigCode, sandbox, { filename: 'signature-collections.js' });
  vm.runInContext(photo4rCode, sandbox, { filename: 'photo4r.js' });
  vm.runInContext(templatesCode, sandbox, { filename: 'templates.js' });
  vm.runInContext(builderCode, sandbox, { filename: 'layout-builder.js' });
  vm.runInContext(eventCode, sandbox, { filename: 'event-presets.js' });

  return { sandbox, elements, toasts, savedSnapshots, getActiveTab: () => activeTab };
}

(async () => {
  // Seed one customer custom 4R layout and one customer custom receipt layout
  const h = createStudioHarness({
    customLayouts4R: [{
      id: 'cust_4r_studio',
      name: 'Customer Ivory Strip',
      code: 'C1',
      size: '4x6',
      doubleStrip: true,
      photoVariation: 3,
      items: [
        { id: 'cs1', type: 'slot', x: 50, y: 60, w: 500, h: 420, pose: 1 },
        { id: 'cs2', type: 'slot', x: 50, y: 500, w: 500, h: 420, pose: 2 },
        { id: 'cs3', type: 'slot', x: 50, y: 940, w: 500, h: 420, pose: 3 }
      ]
    }],
    customReceiptLayouts: [{
      id: 'cust_rcpt_studio',
      name: 'Customer Mono Receipt',
      code: 'R1',
      size: 'receipt',
      photoVariation: 2,
      items: [
        { id: 'cr1', type: 'slot', x: 40, y: 120, w: 496, h: 320, pose: 1 },
        { id: 'cr2', type: 'slot', x: 40, y: 460, w: 496, h: 320, pose: 2 }
      ]
    }]
  });
  const ctx = h.sandbox;

  const initialMasterSigCount = vm.runInContext('SIGNATURE_COLLECTIONS.length', ctx);
  const initialMaster4RCount = vm.runInContext('PHOTO4R_TEMPLATES.length', ctx);
  const initialMasterReceiptKeys = vm.runInContext('Object.keys(LAYOUTS).length', ctx);
  assert.equal(initialMasterSigCount, 6);
  assert.equal(initialMaster4RCount, 41);
  assert.equal(initialMasterReceiptKeys, 40);

  // ---------------------------------------------------------------------------
  // 1. Multi-layout selection across Signature, Classic 4R, Classic Receipt & Customer Custom Layouts
  // ---------------------------------------------------------------------------
  ctx.openEventWizard('create');
  ctx.evtWizardField('name', 'Clara & Mateo Wedding');
  ctx.evtWizardField('celebrantName', 'Clara & Mateo');
  ctx.evtWizardField('eventDate', 'November 14, 2026');
  ctx.evtWizardSetStep(2);

  // Filter by format chips (4x6, 4x6l, 2x6, receipt)
  ctx.evtWizardSetFormatFilter('2x6');
  const sageStrip = ctx.getWizardFilteredTemplates();
  assert.equal(sageStrip.length, 1, 'Collection-scoped 2x6 filter shows that collection 2x6 strip');

  ctx.evtWizardSetDesignCollection('all');
  ctx.evtWizardSetFormatFilter('4x6l');
  const landscapeCatalog = ctx.getWizardFilteredTemplates();
  assert.ok(landscapeCatalog.length > 0 && landscapeCatalog.every(t => t.format === '4x6l'), '4x6l filter only shows 4R Landscape');

  ctx.evtWizardSetFormatFilter('2x6');
  const stripCatalog = ctx.getWizardFilteredTemplates();
  assert.ok(stripCatalog.some(t => t.id === 'cust_4r_studio'), '2x6 filter includes double-strip custom 4R layout');
  assert.ok(stripCatalog.every(t => t.format === '2x6'), '2x6 filter only shows 2x6 double strips');

  ctx.evtWizardSetFormatFilter('receipt');
  const receiptCatalog = ctx.getWizardFilteredTemplates();
  assert.ok(receiptCatalog.some(t => t.id === 'cust_rcpt_studio'), 'Receipt filter includes customer custom receipt');
  assert.ok(receiptCatalog.some(t => !t.is4R && t.collection === 'existing'), 'Receipt filter includes classic receipts');

  ctx.evtWizardSetFormatFilter('all');
  // Select multi-collection + classic + customer custom + receipt
  ctx.evtWizardSelectTemplate(true, 'sig_champagne_wedding_4x6_3', 'sigcol:champagne_wedding');
  // Adding a second signature collection (cards on "all" are sigcol:, select soft_picnic too)
  ctx.evtWizardSelectTemplate(true, 'sig_soft_picnic_4x6_4', 'sigcol:soft_picnic');
  // Add Classic 4R and Classic Receipt and Customer Custom 4R
  ctx.evtWizardSelectTemplate(true, 'd', '4r:d');
  ctx.evtWizardSelectTemplate(true, 'cust_4r_studio', '4r:cust_4r_studio');
  ctx.evtWizardSelectTemplate(false, 'receipt', 'rcpt:receipt');

  const draft = vm.runInContext('evtWizardDraft', ctx);
  assert.ok(draft.eventLayouts.length >= 5, `Expected multi-layout tray >=5 entries, got ${draft.eventLayouts.length}`);
  assert.ok(draft.eventLayouts.some(e => e.sourceId === 'd'), 'Classic 4R included in tray');
  assert.ok(draft.eventLayouts.some(e => e.sourceId === 'cust_4r_studio'), 'Customer custom 4R included in tray');
  assert.ok(draft.eventLayouts.some(e => e.sourceId === 'receipt'), 'Classic receipt included in tray');

  // Compatibility checks: clean multi-format guest selection vs Admin Locked multi-layout advisory
  assert.equal(ctx.getWizardCompatibilityWarnings(draft).length, 0, 'Valid Guest Selection multi-format setup has no warnings');
  draft.guestMode = 'locked';
  const lockedWarnings = ctx.getWizardCompatibilityWarnings(draft);
  assert.ok(lockedWarnings.some(w => /Admin Locked uses only your Default layout/i.test(w)), 'Admin Locked with >1 layout warns clearly');
  draft.guestMode = 'select';
  assert.equal(ctx.validateWizardCompatibility(draft), '', 'Valid multi-layout draft passes compatibility check');

  // Tray DOM renders individual thumbnails, order numbers, Edit Design buttons
  const trayEl = h.elements.get('evt-wiz-selected-tray');
  assert.ok(trayEl.innerHTML.includes('Selected Event Layouts'), 'Tray renders selected layout heading');
  assert.ok(trayEl.innerHTML.includes('Edit Design'), 'Tray renders Edit Design action');

  // Reorder tray entries & switch Default
  const secondId = draft.eventLayouts[1].entryId;
  const firstId = draft.eventLayouts[0].entryId;
  ctx.evtWizardMoveEntry(secondId, -1);
  assert.equal(draft.eventLayouts[0].entryId, secondId, 'Moving entry up updates tray order');

  ctx.evtWizardSetDefaultEntry(secondId);
  assert.equal(draft.eventLayouts.find(e => e.entryId === secondId).isDefault, true, 'Selected entry becomes default');

  // Duplicate an entry -> creates independent customized copy
  const beforeDupLen = draft.eventLayouts.length;
  ctx.evtWizardDuplicateEntry(firstId);
  assert.equal(draft.eventLayouts.length, beforeDupLen + 1, 'Duplicate adds an extra entry');
  const clonedEntry = draft.eventLayouts.find(e => e.entryId !== firstId && e.sourceId === draft.eventLayouts.find(x => x.entryId === firstId).sourceId);
  assert.ok(clonedEntry && clonedEntry.customLayoutId && String(clonedEntry.customLayoutId).startsWith('evlay_'), 'Duplicated entry creates independent evlay_ copy');

  // Remove the duplicate safely; cannot remove when only 1 left
  ctx.evtWizardRemoveEntry(clonedEntry.entryId);
  assert.equal(draft.eventLayouts.length, beforeDupLen, 'Removing tray entry removes only that entry');

  // Switch photo count on Signature entry updates sourceId cleanly
  const softEntry = draft.eventLayouts.find(e => String(e.sourceId).startsWith('sig_soft_picnic'));
  ctx.evtWizardSetEntryPhotoCount(softEntry.entryId, 2);
  assert.equal(softEntry.photoCount, 2);
  assert.ok(softEntry.sourceId.endsWith('_2'), 'Signature entry switched to 2P template');

  // ---------------------------------------------------------------------------
  // 2. Canva-Style Customization on Signature Layout + Isolation Guarantees
  // ---------------------------------------------------------------------------
  const masterSigCopyBefore = JSON.stringify(ctx.getSignatureLayoutDraft(softEntry.sourceId));
  ctx.evtWizardEditEntryDesign(softEntry.entryId);
  assert.equal(h.getActiveTab(), 'builder', 'Edit Design navigates directly into Layout Studio');

  const activeSession = vm.runInContext('builderEventSession', ctx);
  assert.ok(activeSession && activeSession.entryId === softEntry.entryId, 'Studio enters Event Design Mode');

  // Edit / add text with full typography properties
  ctx.builderAddText('Clara & Mateo Forever');
  const addedTxt = ctx.builderSelectedItem();
  assert.equal(addedTxt.type, 'text');
  addedTxt.fontFamily = "'Playfair Display', serif";
  addedTxt.fontSize = 54;
  addedTxt.color = '#3A2E25';
  addedTxt.align = 'right';
  addedTxt.letterSpacing = 4;
  addedTxt.x = 120;
  addedTxt.y = 1480;

  // Add built-in decorative sticker
  ctx.builderAddSticker({ key: 'sparkle', name: 'Wedding Sparkle', w: 96, h: 96, color: '#C2A676' });
  const addedStk = ctx.builderSelectedItem();
  assert.equal(addedStk.type, 'sticker');
  addedStk.rotation = 18;

  // Add transparent PNG/SVG asset & verify upload security guards
  const cleanAssetKey = 'asset_logo_test';
  ctx.config.customLayoutAssets[cleanAssetKey] = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  ctx.builderAddImageFromAsset(cleanAssetKey, 'Monogram PNG', 1.5);
  const addedImg = ctx.builderSelectedItem();
  assert.equal(addedImg.type, 'image');
  assert.equal(addedImg.assetKey, cleanAssetKey);

  // Layer ordering, Lock/Unlock protection, Duplicate, Delete, Undo/Redo
  const itemsRef = vm.runInContext('builderDraft.items', ctx);
  const imgIdxBefore = itemsRef.findIndex(i => i.id === addedImg.id);
  ctx.builderMoveLayer('back');
  assert.equal(itemsRef[0].id, addedImg.id, 'Move layer back puts image at bottom of stack');
  ctx.builderMoveLayer('front');
  assert.equal(itemsRef[itemsRef.length - 1].id, addedImg.id, 'Move layer front brings image to top of stack');
  assert.ok(imgIdxBefore >= 0);

  // Lock image layer -> builderDeleteItem must NOT delete locked layer
  ctx.builderToggleItemProp(addedImg.id, 'locked');
  assert.equal(addedImg.locked, true);
  const countBeforeLockedDelete = itemsRef.length;
  ctx.builderDeleteItem();
  assert.equal(itemsRef.length, countBeforeLockedDelete, 'Locked element cannot be deleted');

  // Unlock -> duplicate -> undo deletes duplicate -> redo restores duplicate
  ctx.builderToggleItemProp(addedImg.id, 'locked');
  ctx.builderDuplicateItem();
  assert.equal(itemsRef.length, countBeforeLockedDelete + 1, 'Duplicate adds cloned layer');
  ctx.builderUndo();
  assert.equal(vm.runInContext('builderDraft.items', ctx).length, countBeforeLockedDelete, 'Undo reverts duplicate');
  ctx.builderRedo();
  assert.equal(vm.runInContext('builderDraft.items', ctx).length, countBeforeLockedDelete + 1, 'Redo restores duplicate');

  // Render full print output canvas dimensions (4R Portrait = 1200x1800)
  const outPortrait = ctx.builderRenderFullOutputCanvas(false);
  assert.equal(outPortrait.width, 1200);
  assert.equal(outPortrait.height, 1800);

  // Save & return to Event Wizard
  await ctx.builderFinishEventSession(true);
  assert.equal(vm.runInContext('builderEventSession', ctx), null, 'Event Design session closed');
  assert.equal(h.getActiveTab(), 'events', 'Returns cleanly to Event Presets wizard');
  assert.ok(softEntry.customLayoutId && String(softEntry.customLayoutId).startsWith('evlay_'), 'Entry now points to isolated evlay_ copy');
  assert.ok(ctx.config.eventCustomLayouts[softEntry.customLayoutId], 'Customized design saved inside config.eventCustomLayouts');
  assert.equal(ctx.config.customLayouts4R.length, 1, 'Studio Save did NOT pollute customer customLayouts4R');

  // Master template strictly untouched!
  const masterSigCopyAfter = JSON.stringify(ctx.getSignatureLayoutDraft(softEntry.sourceId));
  assert.equal(masterSigCopyAfter, masterSigCopyBefore, 'Master Signature template remains 100% unmodified');

  // Resetting to original removes customization cleanly
  const prevCustomId = softEntry.customLayoutId;
  ctx.evtWizardResetEntryCustomization(softEntry.entryId);
  assert.equal(softEntry.customLayoutId, '', 'Reset clears customLayoutId from entry');
  assert.ok(prevCustomId);

  // Re-customize softEntry so we verify saved customized state during Guest Mode & Duplication
  ctx.evtWizardEditEntryDesign(softEntry.entryId);
  ctx.builderAddText('VIP Custom Copy');
  await ctx.builderFinishEventSession(true);
  const customIdSaved = softEntry.customLayoutId;
  assert.ok(customIdSaved && ctx.config.eventCustomLayouts[customIdSaved]);

  // ---------------------------------------------------------------------------
  // 3. Hybrid Classic 4R & Classic Receipt Customization + Dimensions Preservation
  // ---------------------------------------------------------------------------
  const classicEntry = draft.eventLayouts.find(e => e.sourceId === 'd');
  ctx.evtWizardEditEntryDesign(classicEntry.entryId);
  const classicDraft = vm.runInContext('builderDraft', ctx);
  assert.equal(classicDraft.originClassicId, 'd', 'Classic 4R retains originClassicId for hybrid rendering');
  ctx.builderAddText('Classic Sticker Caption');
  h.elements.get('builder-classic-title').value = 'Custom Classic Title';
  h.elements.get('builder-classic-hide-hf').checked = true;
  ctx.builderUpdateClassicControls();
  const hybridClassicCanvas = ctx.builderRenderFullOutputCanvas(false);
  assert.equal(hybridClassicCanvas.width, 1200, 'Classic 4R hybrid maintains 1200px width');
  assert.equal(hybridClassicCanvas.height, 1800, 'Classic 4R hybrid maintains 1800px height');
  await ctx.builderFinishEventSession(true);

  const rcptEntry = draft.eventLayouts.find(e => e.sourceId === 'receipt');
  ctx.evtWizardEditEntryDesign(rcptEntry.entryId);
  const rcptCanvas = ctx.builderRenderFullOutputCanvas(false);
  assert.equal(rcptCanvas.width, 576, 'Thermal receipt hybrid maintains 576px width');
  assert.equal(rcptCanvas.height, 1100, 'Thermal receipt hybrid maintains 1100px native height');
  await ctx.builderFinishEventSession(true);

  // 4R Landscape + 2x6 Strip output dimension check via builderCreateEventDraftFromSource
  const landscapeDraft = ctx.builderCreateEventDraftFromSource({ sourceId: 'sig_champagne_wedding_4x6l_2', format: '4x6l', photoCount: 2 });
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.builderPageDims(landscapeDraft))), { w: 1800, h: 1200 }, '4R Landscape preserves 1800x1200 @ 300 DPI');
  const stripDraft = ctx.builderCreateEventDraftFromSource({ sourceId: 'sig_champagne_wedding_2x6_3', format: '2x6', photoCount: 3 });
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.builderPageDims(stripDraft))), { w: 1200, h: 1800 }, '2x6 Double Strip preserves 1200x1800 @ 300 DPI');

  // ---------------------------------------------------------------------------
  // 4. SVG & PNG Upload Validation / Security Guards
  // ---------------------------------------------------------------------------
  assert.throws(() => ctx.builderValidateImageFile({ name: 'hack.html', type: 'text/html', size: 100 }), /Unsupported/);
  assert.throws(() => ctx.builderValidateImageFile({ name: 'huge.png', type: 'image/png', size: 20 * 1024 * 1024 }), /15 MB/);
  // File extension fallback preserves PNG transparency when browser leaves MIME blank
  const mimeFallback = ctx.builderValidateImageFile({ name: 'logo.PNG', type: '', size: 1024 });
  assert.equal(mimeFallback.isPng, true, 'Empty MIME .png preserves transparent PNG encoding');

  const dirtySvg = '<svg><script>alert(1)</script><foreignObject><b>x</b></foreignObject><image xlink:href="https://evil.test/x.png" /><rect onload="evil()" onclick="evil()" width="10" height="10"/><a href="javascript:alert(1)"></a></svg>';
  const cleanSvg = ctx.builderSanitizeSvgText(dirtySvg);
  assert.ok(!/script|foreignObject|onload|onclick|javascript:|https:\/\/evil/i.test(cleanSvg), 'SVG sanitizer strips all XSS vectors');
  assert.ok(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(cleanSvg), 'SVG sanitizer adds SVG namespace');

  // ---------------------------------------------------------------------------
  // 5. Save Event, Guest Experience Modes, Duplication, Deactivation & Deletion
  // ---------------------------------------------------------------------------
  ctx.evtWizardSetStep(4);
  ctx.evtWizardSetGuestMode('select');
  ctx.evtWizardSetGuestScope('selected');
  ctx.evtWizardSetStep(5);
  await ctx.saveEventWizard();

  assert.equal(ctx.config.eventPresets.length, 1);
  const savedPreset = ctx.config.eventPresets[0];
  assert.equal(ctx.config.activeEventPresetId, savedPreset.id);

  // Guest 4R gallery includes customized Soft Picnic copy + Classic 4R + Customer 4R (and resolves evlay_ copy!)
  const guest4RItems = ctx.getActiveEventGuestItems(true);
  assert.ok(guest4RItems.some(it => it.id === customIdSaved && it.isEventCustom), 'Guest 4R items expose customized evlay_ copy');
  assert.ok(ctx.resolveGuest4RTemplate(customIdSaved), 'resolveGuest4RTemplate resolves isolated evlay_ layout');
  assert.ok(!ctx.all4RTemplates().some(t => t.id === customIdSaved), 'Admin Layout Studio all4RTemplates() excludes event-only copies');

  // Guest Receipt gallery exposes customized receipt copy without polluting allReceiptLayoutOrder()
  const guestRcptItems = ctx.getActiveEventGuestItems(false);
  const customRcptId = rcptEntry.customLayoutId;
  assert.ok(guestRcptItems.some(it => it.id === customRcptId && it.isEventCustom), 'Guest receipt items expose customized evlay_ receipt');
  assert.ok(ctx.resolveGuestReceiptLayout(customRcptId), 'resolveGuestReceiptLayout resolves isolated evlay_ receipt');
  assert.ok(!ctx.allReceiptLayoutOrder().includes(customRcptId), 'Master allReceiptLayoutOrder() excludes event-only receipt copies');

  // Admin Locked mode exposes ONLY the default layout to guests
  ctx.openEventWizard('edit', savedPreset.id, 4);
  ctx.evtWizardSetGuestMode('locked');
  await ctx.saveEventWizard();
  const lockedGuest4R = ctx.getActiveEventGuestItems(true);
  assert.ok(lockedGuest4R.length <= 1, 'Admin Locked restricts guest experience to single default design');

  // Restore guest selection, duplicate event, and verify deep cloning of eventCustomLayouts
  ctx.openEventWizard('edit', savedPreset.id, 4);
  ctx.evtWizardSetGuestMode('select');
  ctx.evtWizardSetGuestScope('selected');
  await ctx.saveEventWizard();

  ctx.duplicateEventPreset(savedPreset.id);
  assert.equal(ctx.config.eventPresets.length, 2, 'Event duplicated cleanly');
  const latestOrig = ctx.config.eventPresets.find(p => p.id === savedPreset.id);
  const dupPreset = ctx.config.eventPresets.find(p => p.id !== savedPreset.id);
  const origIds = new Set(latestOrig.settings.eventLayouts.map(e => e.customLayoutId).filter(Boolean));
  const dupIds = dupPreset.settings.eventLayouts.map(e => e.customLayoutId).filter(Boolean);
  assert.equal(dupIds.length, origIds.size, 'Duplicate event clones all customized layouts');
  dupIds.forEach(id => assert.ok(!origIds.has(id) && ctx.config.eventCustomLayouts[id], 'Duplicate event uses independent evlay_ IDs'));

  // Deactivating event clears guest restrictions completely while keeping saved customizations
  ctx.deactivateEventPreset(savedPreset.id);
  assert.equal(ctx.config.activeEventPresetId, '', 'Deactivating clears activeEventPresetId');
  assert.equal(ctx.getActiveEventGuestItems(true), null, 'No active event -> full unrestricted 4R gallery restored');
  assert.equal(ctx.getActiveEventGuestItems(false), null, 'No active event -> full unrestricted receipt gallery restored');

  // Deleting both events restores full catalog & prunes orphaned eventCustomLayouts
  ctx.deleteEventPreset(dupPreset.id);
  ctx.deleteEventPreset(savedPreset.id);
  assert.equal(ctx.config.eventPresets.length, 0);
  assert.equal(Object.keys(ctx.config.eventCustomLayouts).length, 0, 'Deleting events prunes orphaned eventCustomLayouts');
  assert.equal(vm.runInContext('SIGNATURE_COLLECTIONS.length', ctx), initialMasterSigCount);
  assert.equal(vm.runInContext('PHOTO4R_TEMPLATES.length', ctx), initialMaster4RCount);
  assert.equal(vm.runInContext('Object.keys(LAYOUTS).length', ctx), initialMasterReceiptKeys);
  assert.equal(ctx.config.customLayouts4R.length, 1);
  assert.equal(ctx.config.customReceiptLayouts.length, 1);

  console.log('✓ Multi-layout Event Designer + Canva Studio customization tests passed');
})();
