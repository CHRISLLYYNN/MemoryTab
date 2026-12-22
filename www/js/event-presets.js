/* =========================================================
   EVENT DESIGN PRESET MANAGER
   Clean visual Dashboard + 5-step Guided Event Setup Wizard.
   Reuses MemoryTab's existing config.eventPresets store,
   LAYOUTS, PHOTO4R_TEMPLATES, SIGNATURE_COLLECTIONS,
   makeLayoutThumb, make4RThumb, layout-inspect-modal, and saveConfig().
   ========================================================= */

const EVENT_COLLECTIONS = [
  {
    id: 'sage_botanical',
    name: 'Sage & Botanical',
    desc: 'Muted sage greenery, warm ivory stationery, delicate serif framing',
    bgPreset: 'sage-botanical',
    swatch: 'linear-gradient(135deg,#faf7f0,#dce7d6,#5f7460)'
  },
  {
    id: 'soft_picnic',
    name: 'Soft Picnic',
    desc: 'Warm cream linen, subtle pastel gingham trim, scallops & wildflowers',
    bgPreset: 'soft-picnic',
    swatch: 'linear-gradient(180deg,rgba(216,156,166,0.48) 0 22%,#fffdf7 22% 78%,rgba(122,148,119,0.42) 78% 100%)'
  },
  {
    id: 'editorial_bw',
    name: 'Editorial Black & White',
    desc: 'Magazine minimalism, film archive, monochrome luxury',
    bgPreset: 'editorial-bw',
    swatch: 'linear-gradient(135deg,#ffffff 0%,#ecece8 54%,#181818 100%)'
  },
  {
    id: 'seoul_four_cut',
    name: 'Seoul Four Cut',
    desc: 'Modern Korean self-photo studio frames, clean gutters & cut tags',
    bgPreset: '',
    swatch: 'linear-gradient(135deg,#ffffff 0%,#faf9f6 62%,#242321 100%)'
  },
  {
    id: 'champagne_wedding',
    name: 'Champagne Wedding',
    desc: 'Champagne ivory, antique gold crests & timeless couple keepsakes',
    bgPreset: 'champagne',
    swatch: 'linear-gradient(135deg,#fdfbf6 0%,#f3e7d2 55%,#b6965d 100%)'
  },
  {
    id: 'film_35mm',
    name: '35mm Film',
    desc: 'Analog dark film border, sprocket perforations & amber timestamps',
    bgPreset: '',
    swatch: 'linear-gradient(135deg,#1a1917 0%,#2e2b27 65%,#c89b54 100%)'
  },
  {
    id: 'existing',
    name: 'Classic Templates',
    desc: 'Original MemoryTab favorites and custom saved layouts',
    bgPreset: '',
    swatch: 'linear-gradient(135deg,#f5f2eb,#ddd5c7)'
  }
];

const EVENT_FORMATS = [
  { id: '4x6',     label: '4R Portrait',       short: '4×6 Port',  desc: 'Vertical 4×6 in print (1200 × 1800 px)', is4R: true  },
  { id: '4x6l',    label: '4R Landscape',      short: '4×6 Land',  desc: 'Horizontal 6×4 in print (1800 × 1200 px)', is4R: true  },
  { id: '2x6',     label: '2×6 Double Strip',  short: '2×6 ×2',    desc: 'Two side-by-side strips on one 4R sheet', is4R: true  },
  { id: 'receipt', label: 'Thermal Receipt',   short: 'Receipt',   desc: '80mm / 58mm black & white thermal strip', is4R: false }
];

const EVENT_PHOTO_COUNTS = [1, 2, 3, 4];

const EVENT_RECEIPT_COLLECTION_MAP = {
  modern_wedding: 'sage_botanical',
  minimal_romance: 'sage_botanical',
  summer_journal: 'sage_botanical',
  soft_pastel: 'sage_botanical',
  heart: 'sage_botanical',
  postcard: 'sage_botanical',
  birthday_diary: 'soft_picnic',
  photo_diary: 'soft_picnic',
  diary: 'soft_picnic',
  scrapbook: 'soft_picnic',
  polaroid: 'soft_picnic',
  stamps: 'soft_picnic',
  vintage_memories: 'soft_picnic',
  memory: 'soft_picnic',
  korean_editorial: 'editorial_bw',
  black_label: 'editorial_bw',
  film_archive: 'editorial_bw',
  memory_archive: 'editorial_bw',
  signature_collection: 'editorial_bw',
  news: 'editorial_bw',
  magazine: 'editorial_bw',
  classic: 'editorial_bw',
  frontpage: 'editorial_bw',
  cashreceipt: 'editorial_bw',
  receipt: 'editorial_bw',
  digicam: 'editorial_bw',
  insta: 'editorial_bw'
};

const EVENT_4R_COLLECTION_MAP = {
  d: 'sage_botanical',
  e: 'sage_botanical',
  f: 'sage_botanical',
  g: 'sage_botanical',
  k: 'sage_botanical',
  calendar2027: 'sage_botanical',
  lovestory: 'sage_botanical',
  c: 'soft_picnic',
  i: 'soft_picnic',
  j: 'soft_picnic',
  a: 'soft_picnic',
  b: 'soft_picnic',
  daypass: 'soft_picnic',
  instacollage: 'soft_picnic',
  tinyarchive: 'soft_picnic',
  leopard: 'soft_picnic',
  h: 'editorial_bw',
  filmnegative: 'editorial_bw',
  viewfinder: 'editorial_bw',
  news: 'editorial_bw',
  breakingnews: 'editorial_bw',
  breakingedition: 'editorial_bw',
  dailyreport: 'editorial_bw',
  caramelcinema: 'editorial_bw',
  cinema: 'editorial_bw',
  movie: 'editorial_bw',
  receiptcut: 'editorial_bw',
  lyfereceipt: 'editorial_bw',
  martreceipt: 'editorial_bw',
  memorygram: 'editorial_bw'
};

const DEFAULT_EVENT_FORMATS = { '4x6': true, '4x6l': true, '2x6': true, receipt: true };
const DEFAULT_EVENT_COUNTS = { '1': true, '2': true, '3': true, '4': true };
const DEFAULT_EVENT_COLLECTIONS = {
  sage_botanical: true,
  soft_picnic: true,
  editorial_bw: true,
  seoul_four_cut: true,
  champagne_wedding: true,
  film_35mm: true,
  existing: true
};

const EVT_WIZARD_STEPS = [
  { num: 1, title: 'Event Info',       short: 'Details' },
  { num: 2, title: 'Choose Design',    short: 'Design' },
  { num: 3, title: 'Print Settings',   short: 'Print' },
  { num: 4, title: 'Guest Experience', short: 'Guests' },
  { num: 5, title: 'Review & Save',    short: 'Review' }
];

// Internal Admin UI state (never persisted inside guest state)
let evtUiCollectionFilter = 'all';
let evtUiFormatFilter = 'all';
let evtUiSearch = '';
let evtUiConfirmDeleteId = '';
let evtUiConfirmFinishId = '';
let evtUiConfirmPurgeId = '';
let evtUiEditingId = '';
let evtUiModalMode = ''; // '' | 'create' | 'edit'
let evtUiView = 'dashboard'; // 'dashboard' | 'wizard'
let evtUiResetModalState = null;
let evtUiRecoverableCache = {}; // presetId -> { total, photosCount, guestbookCount, expiresAt }
let evtWizardStep = 1;
let evtWizardDraft = null;
let evtWizardDesignCollection = 'sage_botanical';
let evtWizardFormatFilter = 'all';
let evtWizardDesignSearch = '';
let evtWizardShowAdvancedSound = false;
let evtWizardShowBrandingExtras = false;
let evtWizardShowGuestExtraFormats = false;
let evtWizardError = '';

function evtClone(obj) {
  try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return obj; }
}

function evtEsc(str) {
  if (typeof escapeHtml === 'function') return escapeHtml(str);
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function ensureEventPresetConfigState() {
  if (typeof config === 'undefined' || !config) return;
  if (!Array.isArray(config.eventPresets)) config.eventPresets = [];
  if (!config.eventCustomLayouts || typeof config.eventCustomLayouts !== 'object' || Array.isArray(config.eventCustomLayouts)) {
    config.eventCustomLayouts = {};
  }
  if (!config.layoutDesigns4R || typeof config.layoutDesigns4R !== 'object' || Array.isArray(config.layoutDesigns4R)) {
    config.layoutDesigns4R = {};
  }
  if (typeof config.activeEventPresetId !== 'string') config.activeEventPresetId = '';
  if (config.eventGuestMode !== 'locked') config.eventGuestMode = 'select';
  config.enabledFormats = Object.assign({}, DEFAULT_EVENT_FORMATS, config.enabledFormats || {});
  config.enabledPhotoCounts = Object.assign({}, DEFAULT_EVENT_COUNTS, config.enabledPhotoCounts || {});
  config.enabledCollections = Object.assign({}, DEFAULT_EVENT_COLLECTIONS, config.enabledCollections || {});
  if (typeof config.eventDefaultReceiptLayout !== 'string' || !config.eventDefaultReceiptLayout) {
    config.eventDefaultReceiptLayout = 'receipt';
  }
  if (!['auto', '4x6', '4x6l', '2x6', 'receipt'].includes(config.eventDefaultFormat)) {
    config.eventDefaultFormat = 'auto';
  }
  if (!Number.isFinite(Number(config.eventDefaultPhotoCount))) config.eventDefaultPhotoCount = 0;
  if (!['', 'sage-botanical', 'soft-picnic', 'editorial-bw'].includes(config.eventCollectionBg4R || '')) {
    config.eventCollectionBg4R = '';
  }
  if (!config.guestDefaultVisible4R || typeof config.guestDefaultVisible4R !== 'object' || Array.isArray(config.guestDefaultVisible4R)) {
    config.guestDefaultVisible4R = {};
  }
  if (!config.guestDefaultVisibleReceipt || typeof config.guestDefaultVisibleReceipt !== 'object' || Array.isArray(config.guestDefaultVisibleReceipt)) {
    config.guestDefaultVisibleReceipt = {};
  }
  if (typeof config.guestDefault4RLayoutId !== 'string') config.guestDefault4RLayoutId = '';
  if (typeof config.guestDefaultReceiptLayoutId !== 'string') config.guestDefaultReceiptLayoutId = '';
  // One-time seamless migration from legacy Appearance -> Display visibility checkboxes
  if (!config.guestLayoutPrefsMigrated && !config.activeEventPresetId) {
    const old4R = (config.enabled4RTemplates && typeof config.enabled4RTemplates === 'object') ? config.enabled4RTemplates : {};
    const oldRcpt = (config.enabledLayouts && typeof config.enabledLayouts === 'object') ? config.enabledLayouts : {};
    Object.keys(old4R).forEach(id => {
      if (old4R[id] === false && !Object.prototype.hasOwnProperty.call(config.guestDefaultVisible4R, id)) {
        config.guestDefaultVisible4R[id] = false;
      }
    });
    Object.keys(oldRcpt).forEach(id => {
      if (oldRcpt[id] === false && !Object.prototype.hasOwnProperty.call(config.guestDefaultVisibleReceipt, id)) {
        config.guestDefaultVisibleReceipt[id] = false;
      }
    });
    config.guestLayoutPrefsMigrated = true;
  }
  let clearedDanglingActive = false;
  if (config.activeEventPresetId && !config.eventPresets.some(p => p && p.id === config.activeEventPresetId)) {
    config.activeEventPresetId = '';
    clearedDanglingActive = true;
  }
  if (config.previousActiveEventSnapshot && config.previousActiveEventSnapshot.presetId
      && !config.eventPresets.some(p => p && p.id === config.previousActiveEventSnapshot.presetId)) {
    config.previousActiveEventSnapshot = null;
  }
  if (clearedDanglingActive) {
    clearActiveEventRestrictions({ silent: true });
  } else if (!config.activeEventPresetId) {
    config.eventGuestMode = 'select';
    config.enabledFormats = Object.assign({}, DEFAULT_EVENT_FORMATS);
    config.enabledPhotoCounts = Object.assign({}, DEFAULT_EVENT_COUNTS);
    config.enabledCollections = Object.assign({}, DEFAULT_EVENT_COLLECTIONS);
    config.eventDefaultFormat = 'auto';
    config.eventDefaultPhotoCount = 0;
    config.eventCollectionBg4R = '';
    applyDefaultGuestVisibilityToMaps();

    let changed = false;
    if (config.printEventName) {
      config.printEventName = '';
      changed = true;
    }
    if (config.printEventDate) {
      config.printEventDate = '';
      changed = true;
    }
    if (config.celebrationName) config.celebrationName = '';
    if (config.printMessage) config.printMessage = '';
    const isStaleEventTitle = /^encantar$/i.test(config.eventTitle) ||
      (Array.isArray(config.eventPresets) && config.eventPresets.some(p => p && (p.name === config.eventTitle || (p.settings && p.settings.eventTitle === config.eventTitle))));
    if (isStaleEventTitle) {
      config.eventTitle = (config.studioName && !/^encantar$/i.test(config.studioName)) ? config.studioName : 'Memory Tab';
      config.headerTitle = config.eventTitle;
      config.receiptHeaderTitle = config.eventTitle;
      changed = true;
    }
    if (/^encantar$/i.test(config.studioName)) {
      config.studioName = '';
    }
    if (changed) {
      invalidateEventGalleryCaches();
    }
  }
}

function buildAllEnabledTemplateMaps() {
  const catalog = getAllCatalogTemplates();
  const next4R = {};
  const nextRcpt = {};
  catalog.forEach(it => {
    if (it.is4R) next4R[it.id] = true;
    else nextRcpt[it.id] = true;
  });
  return { next4R, nextRcpt };
}

let _invalidatingEventGallery = false;
function invalidateEventGalleryCaches() {
  if (_invalidatingEventGallery) return;
  _invalidatingEventGallery = true;
  try {
    if (typeof clear4RThumbCache === 'function') {
      clear4RThumbCache();
    } else if (typeof thumb4RCache !== 'undefined' && thumb4RCache) {
      Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
    }
    if (typeof clearReceiptThumbCache === 'function') {
      clearReceiptThumbCache();
    } else if (typeof thumbReceiptCache !== 'undefined' && thumbReceiptCache) {
      Object.keys(thumbReceiptCache).forEach(k => delete thumbReceiptCache[k]);
    }
    if (typeof lastBuiltPrintMode !== 'undefined') lastBuiltPrintMode = null;
    if (typeof resetGuestLayoutFilters === 'function') resetGuestLayoutFilters();
    else if (typeof layoutFilterKey !== 'undefined') layoutFilterKey = 'all';
    if (typeof layoutTileCatalog !== 'undefined' && Array.isArray(layoutTileCatalog)) {
      layoutTileCatalog = [];
    }
    if (typeof buildLayoutTiles === 'function' && typeof document !== 'undefined' && document.getElementById('layout-grid')) {
      buildLayoutTiles();
    }
  } finally {
    _invalidatingEventGallery = false;
  }
}

function isGuestDefaultLayoutVisible(is4R, id) {
  if (typeof config === 'undefined' || !config || !id) return true;
  const map = is4R ? config.guestDefaultVisible4R : config.guestDefaultVisibleReceipt;
  if (map && typeof map === 'object' && Object.prototype.hasOwnProperty.call(map, id)) {
    return map[id] !== false;
  }
  return true;
}

function validateGuestDefaultLayouts() {
  if (typeof config === 'undefined' || !config) return;
  if (!config.guestDefaultVisible4R || typeof config.guestDefaultVisible4R !== 'object') config.guestDefaultVisible4R = {};
  if (!config.guestDefaultVisibleReceipt || typeof config.guestDefaultVisibleReceipt !== 'object') config.guestDefaultVisibleReceipt = {};
  if (config.guestDefault4RLayoutId) {
    const list4R = (typeof all4RTemplates === 'function') ? all4RTemplates() : [];
    const exists = !list4R.length || list4R.some(t => t && t.id === config.guestDefault4RLayoutId);
    if (!exists || config.guestDefaultVisible4R[config.guestDefault4RLayoutId] === false) {
      config.guestDefault4RLayoutId = '';
    }
  }
  if (config.guestDefaultReceiptLayoutId) {
    const rcptMap = (typeof allReceiptLayoutsMap === 'function') ? allReceiptLayoutsMap() : {};
    const exists = !Object.keys(rcptMap).length || !!rcptMap[config.guestDefaultReceiptLayoutId];
    if (!exists || config.guestDefaultVisibleReceipt[config.guestDefaultReceiptLayoutId] === false) {
      config.guestDefaultReceiptLayoutId = '';
    }
  }
}

function applyDefaultGuestVisibilityToMaps() {
  if (typeof config === 'undefined' || !config) return;
  const { next4R, nextRcpt } = buildAllEnabledTemplateMaps();
  const vis4R = (config.guestDefaultVisible4R && typeof config.guestDefaultVisible4R === 'object') ? config.guestDefaultVisible4R : {};
  const visRcpt = (config.guestDefaultVisibleReceipt && typeof config.guestDefaultVisibleReceipt === 'object') ? config.guestDefaultVisibleReceipt : {};
  Object.keys(vis4R).forEach(id => {
    if (vis4R[id] === false) next4R[id] = false;
    else if (vis4R[id] === true) next4R[id] = true;
  });
  Object.keys(visRcpt).forEach(id => {
    if (visRcpt[id] === false) nextRcpt[id] = false;
    else if (visRcpt[id] === true) nextRcpt[id] = true;
  });
  config.enabled4RTemplates = next4R;
  config.enabledLayouts = nextRcpt;
  validateGuestDefaultLayouts();
}

function clearActiveEventRestrictions(opts) {
  if (typeof config === 'undefined' || !config) return;
  opts = opts || {};

  config.eventGuestMode = 'select';
  config.enabledFormats = Object.assign({}, DEFAULT_EVENT_FORMATS);
  config.enabledPhotoCounts = Object.assign({}, DEFAULT_EVENT_COUNTS);
  config.enabledCollections = Object.assign({}, DEFAULT_EVENT_COLLECTIONS);
  // Restore the admin's saved default guest layout visibility (all visible if no overrides set)
  applyDefaultGuestVisibilityToMaps();
  config.enableColorPhoto = true;
  config.enableReceiptStrip = true;
  config.eventDefaultFormat = 'auto';
  config.eventDefaultPhotoCount = 0;
  config.eventCollectionBg4R = '';

  // Cleanly restore baseline event details so no event name/title lingers on gallery layouts
  config.printEventName = '';
  config.printEventDate = '';
  config.celebrationName = '';
  config.celebrationAge = '';
  config.printMessage = '';
  config.eventTitle = (config.studioName && !/^encantar$/i.test(config.studioName)) ? config.studioName : 'Memory Tab';
  config.headerTitle = config.eventTitle;
  config.receiptHeaderTitle = config.eventTitle;
  config.receiptHeaderSub = 'RECEIPT MEMORY #001';
  config.receiptFooterText = 'Thank you for visiting! Keep this memory forever.';
  config.brandEnabled = false;

  if (typeof all4RTemplates === 'function') {
    const list4R = all4RTemplates();
    if (config.guestDefault4RLayoutId && list4R.some(t => t && t.id === config.guestDefault4RLayoutId) && isGuestDefaultLayoutVisible(true, config.guestDefault4RLayoutId)) {
      config.photo4rStyle = config.guestDefault4RLayoutId;
    } else if (list4R.length && (!list4R.some(t => t && t.id === config.photo4rStyle) || !isGuestDefaultLayoutVisible(true, config.photo4rStyle))) {
      const firstVis = list4R.find(t => t && isGuestDefaultLayoutVisible(true, t.id));
      config.photo4rStyle = firstVis ? firstVis.id : (list4R.some(t => t && t.id === 'd') ? 'd' : list4R[0].id);
    }
  }
  if (typeof allReceiptLayoutsMap === 'function') {
    const rcptMap = allReceiptLayoutsMap();
    if (config.guestDefaultReceiptLayoutId && rcptMap[config.guestDefaultReceiptLayoutId] && isGuestDefaultLayoutVisible(false, config.guestDefaultReceiptLayoutId)) {
      config.eventDefaultReceiptLayout = config.guestDefaultReceiptLayoutId;
    } else if (!rcptMap[config.eventDefaultReceiptLayout] || !isGuestDefaultLayoutVisible(false, config.eventDefaultReceiptLayout)) {
      const keys = Object.keys(rcptMap);
      const firstVis = keys.find(k => isGuestDefaultLayoutVisible(false, k));
      config.eventDefaultReceiptLayout = firstVis || (rcptMap.receipt ? 'receipt' : (keys[0] || 'receipt'));
    }
  }

  invalidateEventGalleryCaches();

  // Restore non-event Appearance guestbook defaults so ended/reset/deleted events never leak overrides
  const gbDefaults = (config.guestbookDefaultSettings && typeof config.guestbookDefaultSettings === 'object')
    ? config.guestbookDefaultSettings
    : {
      guestbookAudioEnabled: true,
      guestbookVideoEnabled: true,
      guestbookStandaloneEnabled: true,
      guestbookShowOnWelcome: true,
      guestbookAnimationsEnabled: true,
      guestbookAnimationStyle: 'editorial-luxury',
      guestbookAnimationSpeed: 'normal',
      guestbookEnabled: true,
      guestbookMode: 'both'
    };
  if (typeof applyGuestbookExperienceSettings === 'function') {
    applyGuestbookExperienceSettings(gbDefaults, { syncUI: !opts.silent });
  } else {
    config.guestbookAudioEnabled = gbDefaults.guestbookAudioEnabled !== false;
    config.guestbookVideoEnabled = gbDefaults.guestbookVideoEnabled !== false;
    config.guestbookStandaloneEnabled = gbDefaults.guestbookStandaloneEnabled !== false;
    config.guestbookShowOnWelcome = gbDefaults.guestbookShowOnWelcome !== false;
    config.guestbookAnimationsEnabled = gbDefaults.guestbookAnimationsEnabled !== false;
    config.guestbookAnimationStyle = gbDefaults.guestbookAnimationStyle || 'editorial-luxury';
    config.guestbookAnimationSpeed = gbDefaults.guestbookAnimationSpeed === 'slow' ? 'slow' : 'normal';
    config.guestbookEnabled = config.guestbookAudioEnabled || config.guestbookVideoEnabled;
    config.guestbookMode = (config.guestbookAudioEnabled && config.guestbookVideoEnabled)
      ? 'both' : (config.guestbookVideoEnabled ? 'video' : (config.guestbookAudioEnabled ? 'audio' : 'both'));
  }

  if (!opts.silent) {
    if (typeof syncAdminFields === 'function') syncAdminFields();
    if (typeof applyAdminSettings === 'function') applyAdminSettings();
    if (typeof syncGuestbookAdminFields === 'function') syncGuestbookAdminFields();
    if (typeof syncWelcomeGuestbookButtons === 'function') syncWelcomeGuestbookButtons();
    if (typeof applyGuestbookAnimationAttrs === 'function') applyGuestbookAnimationAttrs();
    if (typeof saveConfig === 'function') saveConfig();
    if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
      buildLayoutTiles();
    }
  }
}

function getCollectionMeta(colId) {
  return EVENT_COLLECTIONS.find(c => c.id === colId)
    || EVENT_COLLECTIONS.find(c => c.id === 'existing')
    || EVENT_COLLECTIONS[0];
}

function getFormatMeta(fmtId) {
  return EVENT_FORMATS.find(f => f.id === fmtId) || EVENT_FORMATS[0];
}

function get4RTemplateCollection(id) {
  if (!id) return 'existing';
  const list4R = (typeof all4RTemplates === 'function') ? all4RTemplates() : [];
  const tpl = list4R.find(x => x.id === id);
  if (tpl && tpl.collection) return tpl.collection;
  if (tpl && tpl.customLayout && tpl.customLayout.collection) return tpl.customLayout.collection;
  if (String(id).startsWith('custom_')) return 'existing';
  return EVENT_4R_COLLECTION_MAP[id] || 'existing';
}

function getReceiptTemplateCollection(id) {
  if (!id) return 'existing';
  const rcptMap = (typeof allReceiptLayoutsMap === 'function') ? allReceiptLayoutsMap() : {};
  const L = rcptMap[id];
  if (L && L.collection) return L.collection;
  if (L && L.customLayout && L.customLayout.collection) return L.customLayout.collection;
  if (String(id).startsWith('custom_')) return 'existing';
  return EVENT_RECEIPT_COLLECTION_MAP[id] || 'existing';
}

function get4RTemplateFormat(tpl) {
  if (!tpl) return '4x6';
  if (tpl.doubleStrip || tpl.size === '2x6') return '2x6';
  if (tpl.size === '4x6l') return '4x6l';
  return '4x6';
}

function getAllCatalogTemplates() {
  const list4R = (typeof all4RTemplates === 'function') ? all4RTemplates() : (typeof PHOTO4R_TEMPLATES !== 'undefined' ? PHOTO4R_TEMPLATES : []);
  const rcptMap = (typeof allReceiptLayoutsMap === 'function') ? allReceiptLayoutsMap() : (typeof LAYOUTS !== 'undefined' ? LAYOUTS : {});
  const rcptOrder = (typeof allReceiptLayoutOrder === 'function') ? allReceiptLayoutOrder() : (typeof LAYOUT_ORDER !== 'undefined' ? LAYOUT_ORDER : Object.keys(rcptMap));

  const out = [];
  list4R.forEach(t => {
    if (!t || !t.id) return;
    out.push({
      key: '4r:' + t.id,
      id: t.id,
      is4R: true,
      name: t.code ? `${t.code} · ${t.name}` : t.name,
      shortName: t.name,
      format: get4RTemplateFormat(t),
      count: Number(t.poses) || 1,
      collection: get4RTemplateCollection(t.id),
      isCustom: !!t.isCustom,
      isSignaturePreset: !!(t.isSignaturePreset || String(t.id).startsWith('sig_'))
    });
  });
  rcptOrder.forEach(id => {
    const L = rcptMap[id];
    if (!L) return;
    out.push({
      key: 'rcpt:' + id,
      id: id,
      is4R: false,
      name: L.isCustom && L.code ? `${L.code} · ${L.name}` : L.name,
      shortName: L.name,
      format: 'receipt',
      count: Number(L.photoCount) || 1,
      collection: getReceiptTemplateCollection(id),
      isCustom: !!L.isCustom,
      isSignaturePreset: !!(L.isSignaturePreset || String(id).startsWith('sig_'))
    });
  });
  return out;
}

function parseSignatureTemplateId(id) {
  const s = String(id || '');
  if (!s.startsWith('sig_')) return null;
  const sigCols = (typeof SIGNATURE_COLLECTIONS !== 'undefined' && Array.isArray(SIGNATURE_COLLECTIONS))
    ? SIGNATURE_COLLECTIONS.map(c => c.id)
    : ['sage_botanical', 'soft_picnic', 'editorial_bw', 'seoul_four_cut', 'champagne_wedding', 'film_35mm'];
  for (const colId of sigCols) {
    const prefix = `sig_${colId}_`;
    if (s.startsWith(prefix)) {
      const rest = s.slice(prefix.length);
      const m = rest.match(/^(4x6l|4x6|2x6|receipt)_([1-4])$/);
      if (m) return { collection: colId, format: m[1], count: Number(m[2]) };
    }
  }
  return null;
}

function isEventPhotoCountStrict() {
  ensureEventPresetConfigState();
  const c = config.enabledPhotoCounts;
  return !(c['1'] !== false && c['2'] !== false && c['3'] !== false && c['4'] !== false);
}

function isEventPhotoCountAllowed(count) {
  ensureEventPresetConfigState();
  const n = Number(count) || 1;
  if (!isEventPhotoCountStrict()) return true;
  if (n >= 1 && n <= 4) return config.enabledPhotoCounts[String(n)] !== false;
  return false;
}

function isEventTemplateAllowed(item, opts) {
  ensureEventPresetConfigState();
  opts = opts || {};
  if (!item) return false;
  const hasActiveEvent = !!getActiveEventPreset();
  if (hasActiveEvent) {
    if (!opts.ignoreFormat && config.enabledFormats[item.format] === false) return false;
    if (!opts.ignoreCount && !isEventPhotoCountAllowed(item.count)) return false;
    if (!opts.ignoreCollection && config.enabledCollections[item.collection] === false) return false;
  } else {
    // No active event: obey administrator's default guest visibility preferences
    if (!opts.ignoreIndividual && !isGuestDefaultLayoutVisible(!!item.is4R, item.id)) return false;
  }
  if (!opts.ignoreIndividual) {
    if (item.is4R) {
      if (config.enabled4RTemplates && config.enabled4RTemplates[item.id] === false) return false;
    } else {
      if (config.enabledLayouts && config.enabledLayouts[item.id] === false) return false;
    }
  }
  return true;
}

function isEvent4RTemplateAllowedForGuest(id) {
  ensureEventPresetConfigState();
  if (id && config.eventCustomLayouts && config.eventCustomLayouts[id]) {
    const custom = config.eventCustomLayouts[id];
    if (custom.size === 'receipt') return false;
    const active = getActiveEventPreset();
    if (!active) return false;
    if (active.settings && Array.isArray(active.settings.eventLayouts)) {
      return active.settings.eventLayouts.some(el => el && el.customLayoutId === id);
    }
    return config.enabled4RTemplates ? config.enabled4RTemplates[id] !== false : true;
  }
  const list4R = (typeof all4RTemplates === 'function') ? all4RTemplates() : [];
  const t = list4R.find(x => x.id === id);
  if (!t) return false;
  return isEventTemplateAllowed({
    id: t.id,
    is4R: true,
    format: get4RTemplateFormat(t),
    count: Number(t.poses) || 1,
    collection: get4RTemplateCollection(t.id)
  });
}

function isEventReceiptLayoutAllowedForGuest(id) {
  ensureEventPresetConfigState();
  if (id && config.eventCustomLayouts && config.eventCustomLayouts[id]) {
    const custom = config.eventCustomLayouts[id];
    if (custom.size !== 'receipt') return false;
    const active = getActiveEventPreset();
    if (!active) return false;
    if (active.settings && Array.isArray(active.settings.eventLayouts)) {
      return active.settings.eventLayouts.some(el => el && el.customLayoutId === id);
    }
    return config.enabledLayouts ? config.enabledLayouts[id] !== false : true;
  }
  const rcptMap = (typeof allReceiptLayoutsMap === 'function') ? allReceiptLayoutsMap() : {};
  const L = rcptMap[id];
  if (!L) return false;
  return isEventTemplateAllowed({
    id,
    is4R: false,
    format: 'receipt',
    count: Number(L.photoCount) || 1,
    collection: getReceiptTemplateCollection(id)
  });
}

function getCustomEventCatalogItemById(customId) {
  if (!customId || !config || !config.eventCustomLayouts) return null;
  const layout = config.eventCustomLayouts[customId];
  if (!layout) return null;
  const is4R = layout.size !== 'receipt';
  const fmt = is4R ? (layout.doubleStrip ? '2x6' : (layout.size === '4x6l' ? '4x6l' : '4x6')) : 'receipt';
  let count = Number(layout.photoVariation) || 0;
  if (!count) {
    if (is4R && typeof customLayoutPoseCount === 'function') count = customLayoutPoseCount(layout);
    else if (!is4R && typeof customReceiptPoseCount === 'function') count = customReceiptPoseCount(layout);
  }
  return {
    key: (is4R ? '4r:' : 'rcpt:') + layout.id,
    id: layout.id,
    is4R,
    name: layout.name || 'Custom Event Layout',
    shortName: layout.name || 'Custom Event Layout',
    format: fmt,
    count: Math.max(1, count || 1),
    collection: layout.collection || 'existing',
    isCustom: true,
    isEventCustom: true,
    isSignaturePreset: false
  };
}

function getAllowedTemplatesForGuest(mode) {
  const active = getActiveEventPreset();
  if (active && active.settings && Array.isArray(active.settings.eventLayouts) && active.settings.eventLayouts.length) {
    const isLocked = active.settings.eventGuestMode === 'locked';
    const isSelectedScope = active.settings.guestScope === 'selected';
    if (isLocked || isSelectedScope) {
      const defEntry = active.settings.eventLayouts.find(el => el && el.isDefault) || active.settings.eventLayouts[0];
      const entriesToExpose = isLocked ? (defEntry ? [defEntry] : []) : active.settings.eventLayouts;
      const seen = new Set();
      const explicitOut = [];
      entriesToExpose.forEach(el => {
        if (!el) return;
        const is4R = el.format !== 'receipt';
        if (mode === 'photo4r' && !is4R) return;
        if (mode === 'thermal' && is4R) return;
        const runtimeId = (el.customLayoutId && config.eventCustomLayouts && config.eventCustomLayouts[el.customLayoutId])
          ? el.customLayoutId
          : el.sourceId;
        if (!runtimeId || seen.has(runtimeId)) return;
        seen.add(runtimeId);
        const item = getCustomEventCatalogItemById(runtimeId)
          || getAllCatalogTemplates().find(c => c.is4R === is4R && c.id === runtimeId);
        if (item) explicitOut.push(item);
      });
      return explicitOut;
    }
  }

  const catalog = getAllCatalogTemplates();
  const baseAllowed = catalog.filter(item => {
    if (mode === 'photo4r' && !item.is4R) return false;
    if (mode === 'thermal' && item.is4R) return false;
    return isEventTemplateAllowed(item);
  });

  if (active && active.settings && Array.isArray(active.settings.eventLayouts)) {
    const seenIds = new Set(baseAllowed.map(x => x.id));
    active.settings.eventLayouts.forEach(el => {
      if (!el || !el.customLayoutId || seenIds.has(el.customLayoutId)) return;
      const customItem = getCustomEventCatalogItemById(el.customLayoutId);
      if (!customItem) return;
      if (mode === 'photo4r' && !customItem.is4R) return;
      if (mode === 'thermal' && customItem.is4R) return;
      seenIds.add(customItem.id);
      baseAllowed.unshift(customItem);
    });
  }
  return baseAllowed;
}

function getActiveEventGuestItems(photoMode) {
  ensureEventPresetConfigState();
  const active = getActiveEventPreset();
  if (!active || !active.settings) return null;
  const s = active.settings;
  const layouts = Array.isArray(s.eventLayouts) ? s.eventLayouts : [];
  if (!layouts.length) return null;

  const isLocked = s.eventGuestMode === 'locked';
  const isCustomOrSelected = isLocked
    || s.guestScope === 'selected'
    || layouts.some(el => el && el.customLayoutId && config.eventCustomLayouts && config.eventCustomLayouts[el.customLayoutId]);
  if (!isCustomOrSelected) return null;

  const catalog = getAllCatalogTemplates();
  const mapEntryToGuestItem = (entry) => {
    const is4R = entry.format !== 'receipt';
    const hasCustom = !!(entry.customLayoutId && config.eventCustomLayouts && config.eventCustomLayouts[entry.customLayoutId]);
    const runtimeId = hasCustom ? entry.customLayoutId : entry.sourceId;
    const customObj = hasCustom ? config.eventCustomLayouts[entry.customLayoutId] : null;
    const master = catalog.find(x => x.is4R === is4R && x.id === entry.sourceId)
      || catalog.find(x => x.id === entry.sourceId);
    const fmt = customObj
      ? (customObj.size === 'receipt' ? 'receipt' : (customObj.doubleStrip ? '2x6' : (customObj.size === '4x6l' ? '4x6l' : '4x6')))
      : (entry.format || (master ? master.format : (is4R ? '4x6' : 'receipt')));
    const count = customObj
      ? (Number(customObj.photoVariation)
          || (is4R && typeof customLayoutPoseCount === 'function' ? customLayoutPoseCount(customObj) : 0)
          || (typeof customReceiptPoseCount === 'function' ? customReceiptPoseCount(customObj) : 0)
          || entry.photoCount || 1)
      : (entry.photoCount || (master ? master.count : 1));
    const displayName = (customObj && customObj.name) || entry.name || (master ? master.name : runtimeId);
    return {
      id: runtimeId,
      entryId: entry.entryId,
      sourceId: entry.sourceId,
      name: displayName,
      count: Math.max(1, Number(count) || 1),
      size: fmt === 'receipt' ? 'receipt' : (fmt === '4x6l' ? '4x6l' : '4x6'),
      doubleStrip: fmt === '2x6',
      collection: entry.collection || (master ? master.collection : ''),
      isCustom: !!(hasCustom || (master && master.isCustom)),
      isEventCustom: hasCustom,
      popular: !!entry.isDefault
    };
  };

  const want4R = (photoMode === 'receipt' || photoMode === 'thermal') ? false : !!photoMode;

  if (isLocked) {
    const def = layouts.find(x => x && x.isDefault) || layouts[0];
    if (!def) return null;
    const is4R = def.format !== 'receipt';
    if (want4R !== is4R) return [];
    return [mapEntryToGuestItem(def)];
  }

  if (s.guestScope === 'selected') {
    const matching = layouts.filter(entry => entry && (want4R === (entry.format !== 'receipt')));
    const out = [];
    const seenRuntimeIds = new Set();
    matching.forEach(entry => {
      const mapped = mapEntryToGuestItem(entry);
      if (!seenRuntimeIds.has(mapped.id)) {
        seenRuntimeIds.add(mapped.id);
        out.push(mapped);
      }
    });
    return out;
  }

  // Scope is collection or all, while carrying customized eventLayouts copies: prepend customized copies, then remaining allowed master items
  const customFirst = layouts
    .filter(entry => entry && entry.customLayoutId && config.eventCustomLayouts && config.eventCustomLayouts[entry.customLayoutId] && (want4R === (entry.format !== 'receipt')))
    .map(mapEntryToGuestItem);
  if (!customFirst.length) return null;

  const rest = catalog.filter(item => {
    if (want4R !== !!item.is4R) return false;
    return isEventTemplateAllowed(item);
  }).map(item => ({
    id: item.id,
    name: item.name,
    count: item.count,
    size: item.format === 'receipt' ? 'receipt' : (item.format === '4x6l' ? '4x6l' : '4x6'),
    doubleStrip: item.format === '2x6',
    collection: item.collection,
    isCustom: !!item.isCustom,
    popular: item.id === (want4R ? s.photo4rStyle : s.eventDefaultReceiptLayout)
  }));
  return customFirst.concat(rest);
}

function hasValidTemplatesForPrintMode(mode) {
  ensureEventPresetConfigState();
  if (mode === 'photo4r') {
    if (config.enableColorPhoto === false) return false;
    return getAllowedTemplatesForGuest('photo4r').length > 0;
  }
  if (config.enableReceiptStrip === false) return false;
  return getAllowedTemplatesForGuest('thermal').length > 0;
}

function syncPrintModeFlagsFromFormats() {
  ensureEventPresetConfigState();
  const any4RFormat = !!(config.enabledFormats['4x6'] || config.enabledFormats['4x6l'] || config.enabledFormats['2x6']);
  const any4RValid = any4RFormat && getAllowedTemplatesForGuest('photo4r').length > 0;
  const rcptValid = !!config.enabledFormats.receipt && getAllowedTemplatesForGuest('thermal').length > 0;

  config.enableColorPhoto = any4RValid;
  config.enableReceiptStrip = rcptValid;

  if (any4RValid) {
    const allowed4R = getAllowedTemplatesForGuest('photo4r');
    if (!allowed4R.some(x => x.id === config.photo4rStyle)) {
      config.photo4rStyle = allowed4R[0].id;
    }
  }
  if (rcptValid) {
    const allowedRcpt = getAllowedTemplatesForGuest('thermal');
    if (!allowedRcpt.some(x => x.id === config.eventDefaultReceiptLayout)) {
      config.eventDefaultReceiptLayout = allowedRcpt[0].id;
    }
  }

  if (config.eventDefaultFormat === 'receipt' && rcptValid) {
    config.printMode = 'thermal';
  } else if (['4x6', '4x6l', '2x6'].includes(config.eventDefaultFormat) && any4RValid) {
    config.printMode = 'photo4r';
  } else if (config.printMode === 'photo4r' && !any4RValid && rcptValid) {
    config.printMode = 'thermal';
  } else if (config.printMode === 'thermal' && !rcptValid && any4RValid) {
    config.printMode = 'photo4r';
  }
}

function buildValidFormatPhotoMatrix() {
  const catalog = getAllCatalogTemplates();
  const matrix = {};
  EVENT_FORMATS.forEach(fmt => {
    matrix[fmt.id] = { label: fmt.label, total: 0, counts: {} };
    EVENT_PHOTO_COUNTS.forEach(n => {
      const existingMatches = catalog.filter(it => it.format === fmt.id && it.count === n);
      const enabledMatches = existingMatches.filter(it => isEventTemplateAllowed(it));
      matrix[fmt.id].counts[n] = {
        available: existingMatches.length,
        enabled: enabledMatches.length
      };
      matrix[fmt.id].total += enabledMatches.length;
    });
    const extra = catalog.filter(it => it.format === fmt.id && it.count > 4 && isEventTemplateAllowed(it)).length;
    matrix[fmt.id].extra5Plus = extra;
    matrix[fmt.id].total += extra;
  });
  return matrix;
}

function isEventAdminLocked() {
  return typeof config !== 'undefined' && config.eventGuestMode === 'locked';
}

function resolveActiveEventDefaultSelection() {
  ensureEventPresetConfigState();
  const allowed4R = getAllowedTemplatesForGuest('photo4r');
  const allowedRcpt = getAllowedTemplatesForGuest('thermal');
  const fmtPref = config.eventDefaultFormat || 'auto';

  let mode = (config.printMode === 'photo4r') ? 'photo4r' : 'thermal';
  if (fmtPref === 'receipt' && allowedRcpt.length) mode = 'thermal';
  else if (['4x6', '4x6l', '2x6'].includes(fmtPref) && allowed4R.length) mode = 'photo4r';
  else if (mode === 'photo4r' && !allowed4R.length && allowedRcpt.length) mode = 'thermal';
  else if (mode === 'thermal' && !allowedRcpt.length && allowed4R.length) mode = 'photo4r';

  let styleId = config.photo4rStyle || 'd';
  if (allowed4R.length && !allowed4R.some(x => x.id === styleId)) {
    const byFmt = ['4x6', '4x6l', '2x6'].includes(fmtPref) ? allowed4R.find(x => x.format === fmtPref) : null;
    styleId = (byFmt || allowed4R[0]).id;
  }

  let layoutId = config.eventDefaultReceiptLayout || 'receipt';
  if (allowedRcpt.length && !allowedRcpt.some(x => x.id === layoutId)) {
    layoutId = allowedRcpt[0].id;
  }

  const chosen = mode === 'photo4r'
    ? (allowed4R.find(x => x.id === styleId) || null)
    : (allowedRcpt.find(x => x.id === layoutId) || null);

  return {
    printMode: mode,
    styleId,
    layoutId,
    template: chosen,
    allowed4RCount: allowed4R.length,
    allowedRcptCount: allowedRcpt.length
  };
}

function eventModePreviewSummary() {
  const res = resolveActiveEventDefaultSelection();
  const locked = isEventAdminLocked();
  if (!res.allowed4RCount && !res.allowedRcptCount) {
    return 'No matching templates are currently enabled for this event.';
  }
  const defText = res.template
    ? `${res.template.name} (${res.template.count} photo${res.template.count > 1 ? 's' : ''} · ${getFormatMeta(res.template.format).label})`
    : 'Default layout';
  if (locked) {
    return `Guests go straight to capture with ${defText}.`;
  }
  const parts = [];
  if (res.allowed4RCount) parts.push(`${res.allowed4RCount} 4R / strip`);
  if (res.allowedRcptCount) parts.push(`${res.allowedRcptCount} receipt`);
  return `Guests can choose from ${parts.join(' and ')} approved designs. Starts on ${defText}.`;
}

/* ---------- Template Resolution & Format/Count Helpers ---------- */

function resolveTemplateSummaryFromSettings(settings) {
  const s = settings || {};
  const catalog = getAllCatalogTemplates();
  const mode = s.printMode === 'photo4r' ? 'photo4r' : 'thermal';
  const fmtPref = s.eventDefaultFormat || 'auto';
  const primaryIs4R = fmtPref === 'receipt'
    ? false
    : (['4x6', '4x6l', '2x6'].includes(fmtPref) ? true : (mode === 'photo4r'));
  const targetId = primaryIs4R ? (s.photo4rStyle || 'd') : (s.eventDefaultReceiptLayout || 'receipt');

  const customMatch = getCustomEventCatalogItemById(targetId);
  if (customMatch) return customMatch;

  if (Array.isArray(s.eventLayouts) && s.eventLayouts.length) {
    const defEntry = s.eventLayouts.find(el => el && el.isDefault) || s.eventLayouts[0];
    if (defEntry && defEntry.customLayoutId) {
      const fromEntry = getCustomEventCatalogItemById(defEntry.customLayoutId);
      if (fromEntry) return fromEntry;
    }
  }

  let item = catalog.find(x => x.is4R === primaryIs4R && x.id === targetId)
    || catalog.find(x => x.id === targetId)
    || catalog.find(x => x.is4R === primaryIs4R)
    || catalog[0]
    || null;
  if (!item) return null;
  return item;
}

function getTemplateThumbSrc(item) {
  if (!item) return '';
  try {
    return item.is4R
      ? (typeof make4RThumb === 'function' ? make4RThumb(item.id) : '')
      : (typeof makeLayoutThumb === 'function' ? makeLayoutThumb(item.id) : '');
  } catch (e) {
    return '';
  }
}

function getEventEntryThumbSrc(entry) {
  if (!entry) return '';
  const hasCustom = !!(entry.customLayoutId && config && config.eventCustomLayouts && config.eventCustomLayouts[entry.customLayoutId]);
  const id = hasCustom ? entry.customLayoutId : entry.sourceId;
  const is4R = hasCustom
    ? config.eventCustomLayouts[entry.customLayoutId].size !== 'receipt'
    : (entry.format !== 'receipt');
  try {
    return is4R
      ? (typeof make4RThumb === 'function' ? make4RThumb(id) : '')
      : (typeof makeLayoutThumb === 'function' ? makeLayoutThumb(id) : '');
  } catch (e) {
    return '';
  }
}

function getSupportedFormatsForDraftTemplate(item) {
  if (!item) return ['4x6'];
  const parsed = parseSignatureTemplateId(item.id);
  if (parsed) {
    const catalog = getAllCatalogTemplates();
    const avail = EVENT_FORMATS
      .map(f => f.id)
      .filter(fmtId => catalog.some(c => {
        const p = parseSignatureTemplateId(c.id);
        return p && p.collection === parsed.collection && p.format === fmtId;
      }));
    return avail.length ? avail : [item.format];
  }
  return [item.format];
}

function getSupportedCountsForDraftTemplate(item, formatId) {
  if (!item) return [1, 2, 3, 4];
  const parsed = parseSignatureTemplateId(item.id);
  if (parsed) {
    const catalog = getAllCatalogTemplates();
    const counts = EVENT_PHOTO_COUNTS.filter(n => catalog.some(c => {
      const p = parseSignatureTemplateId(c.id);
      return p && p.collection === parsed.collection && p.format === formatId && p.count === n;
    }));
    return counts.length ? counts : [item.count];
  }
  return [item.count];
}

function resolveWizardVariantTemplate(draft) {
  const catalog = getAllCatalogTemplates();
  if (!draft) return catalog[0] || null;
  const sig = parseSignatureTemplateId(draft.selectedTemplateId);
  if (sig) {
    const targetId = `sig_${sig.collection}_${draft.selectedFormat}_${draft.selectedPhotoCount}`;
    const exact = catalog.find(x => x.id === targetId);
    if (exact) return exact;
    const sameFmt = catalog.find(x => {
      const p = parseSignatureTemplateId(x.id);
      return p && p.collection === sig.collection && p.format === draft.selectedFormat;
    });
    if (sameFmt) return sameFmt;
  }
  return catalog.find(x => x.is4R === !!draft.selectedTemplateIs4R && x.id === draft.selectedTemplateId)
    || catalog.find(x => x.id === draft.selectedTemplateId)
    || catalog[0]
    || null;
}

/* ---------- Snapshot, CRUD, Activation, Deactivation & Restore ---------- */

function captureCurrentEventSnapshot() {
  ensureEventPresetConfigState();
  const actSound = activePresetForSoundSnapshot();
  return {
    eventTitle: String(config.eventTitle || 'Memory Tab'),
    printEventName: String(config.printEventName || ''),
    celebrationName: String(config.celebrationName || ''),
    celebrationAge: String(config.celebrationAge || ''),
    printEventDate: String(config.printEventDate || ''),
    printMessage: String(config.printMessage || ''),
    receiptHeaderTitle: String(config.receiptHeaderTitle || 'Memory Tab'),
    receiptHeaderSub: String(config.receiptHeaderSub || 'RECEIPT MEMORY #001'),
    receiptFooterText: String(config.receiptFooterText || ''),
    brandEnabled: !!config.brandEnabled,
    brandLogoPlacement: config.brandLogoPlacement || 'auto',
    brandLogoScale: Math.max(30, Math.min(300, Number(config.brandLogoScale) || 100)),
    eventGuestMode: config.eventGuestMode === 'locked' ? 'locked' : 'select',
    printMode: config.printMode === 'photo4r' ? 'photo4r' : 'thermal',
    enableColorPhoto: config.enableColorPhoto !== false,
    enableReceiptStrip: config.enableReceiptStrip !== false,
    enabledFormats: evtClone(config.enabledFormats),
    enabledPhotoCounts: evtClone(config.enabledPhotoCounts),
    enabledCollections: evtClone(config.enabledCollections),
    enabled4RTemplates: evtClone(config.enabled4RTemplates || {}),
    enabledLayouts: evtClone(config.enabledLayouts || {}),
    photo4rStyle: String(config.photo4rStyle || 'd'),
    eventDefaultReceiptLayout: String(config.eventDefaultReceiptLayout || 'receipt'),
    eventDefaultFormat: String(config.eventDefaultFormat || 'auto'),
    eventDefaultPhotoCount: Number(config.eventDefaultPhotoCount) || 0,
    eventCollectionBg4R: String(config.eventCollectionBg4R || ''),
    captureSoundOverrideEnabled: !!(actSound && actSound.settings && actSound.settings.captureSoundOverrideEnabled),
    captureSoundOverride: (actSound && actSound.settings && actSound.settings.captureSoundOverride)
      ? evtClone(actSound.settings.captureSoundOverride)
      : null,
    ...(typeof captureGuestbookExperienceSettings === 'function'
      ? captureGuestbookExperienceSettings()
      : {
        guestbookAudioEnabled: config.guestbookAudioEnabled !== false,
        guestbookVideoEnabled: config.guestbookVideoEnabled !== false,
        guestbookStandaloneEnabled: config.guestbookStandaloneEnabled !== false,
        guestbookShowOnWelcome: config.guestbookShowOnWelcome !== false,
        guestbookAnimationsEnabled: config.guestbookAnimationsEnabled !== false,
        guestbookAnimationStyle: String(config.guestbookAnimationStyle || 'editorial-luxury'),
        guestbookAnimationSpeed: config.guestbookAnimationSpeed === 'slow' ? 'slow' : 'normal',
        guestbookEnabled: (config.guestbookAudioEnabled !== false) || (config.guestbookVideoEnabled !== false),
        guestbookMode: ((config.guestbookAudioEnabled !== false) && (config.guestbookVideoEnabled !== false))
          ? 'both' : ((config.guestbookVideoEnabled !== false) ? 'video' : ((config.guestbookAudioEnabled !== false) ? 'audio' : 'both'))
      })
  };
}

function activePresetForSoundSnapshot() {
  if (!config || !Array.isArray(config.eventPresets) || !config.activeEventPresetId) return null;
  return config.eventPresets.find(p => p && p.id === config.activeEventPresetId) || null;
}

function getNormalizedEventSoundOverride(preset) {
  const raw = (preset && preset.settings && preset.settings.captureSoundOverride)
    ? preset.settings.captureSoundOverride
    : (config && config.captureSound ? config.captureSound : null);
  return typeof normalizeCaptureSoundConfig === 'function'
    ? normalizeCaptureSoundConfig(raw)
    : Object.assign({
      profile: 'classic-dslr', shutterSound: 'classic-dslr', shutterEnabled: true,
      countdownBeepEnabled: true, voiceEnabled: false, voiceGender: 'female',
      voiceLanguage: 'en', voiceFinalAnnouncement: 'say-cheese', voiceSmileEnabled: true, volume: 80
    }, raw || {});
}

function toggleEventCaptureSoundOverride(enabled) {
  const active = getActiveEventPreset();
  if (!active) return;
  if (!active.settings || typeof active.settings !== 'object') {
    active.settings = captureCurrentEventSnapshot();
  }
  active.settings.captureSoundOverrideEnabled = !!enabled;
  if (enabled && !active.settings.captureSoundOverride) {
    active.settings.captureSoundOverride = getNormalizedEventSoundOverride(null);
  }
  active.updatedAt = new Date().toISOString();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function onEventCaptureSoundProfileChange(profileId) {
  const active = getActiveEventPreset();
  if (!active || !active.settings) return;
  const cur = getNormalizedEventSoundOverride(active);
  const meta = typeof getCaptureSoundProfileMeta === 'function' ? getCaptureSoundProfileMeta(profileId) : null;
  cur.profile = profileId;
  if (meta) {
    if (meta.shutterSound) cur.shutterSound = meta.shutterSound;
    cur.shutterEnabled = !!meta.shutterEnabled;
    cur.countdownBeepEnabled = !!meta.countdownBeepEnabled;
    cur.voiceEnabled = !!meta.voiceEnabled;
  }
  active.settings.captureSoundOverrideEnabled = true;
  active.settings.captureSoundOverride = typeof normalizeCaptureSoundConfig === 'function'
    ? normalizeCaptureSoundConfig(cur) : cur;
  active.updatedAt = new Date().toISOString();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function onEventCaptureSoundFieldChange(field, value) {
  const active = getActiveEventPreset();
  if (!active || !active.settings) return;
  const cur = getNormalizedEventSoundOverride(active);
  if (field === 'volume') {
    const n = parseInt(value, 10);
    cur.volume = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : cur.volume;
    const lbl = document.getElementById('evt-lbl-sound-volume');
    if (lbl) lbl.textContent = `${cur.volume}%`;
  } else if (field === 'voiceVolume') {
    const n = parseInt(value, 10);
    cur.voiceVolume = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : cur.voiceVolume;
    const lbl = document.getElementById('evt-lbl-sound-voice-volume');
    if (lbl) lbl.textContent = `${cur.voiceVolume}%`;
  } else if (field === 'shutterEnabled' || field === 'countdownBeepEnabled' || field === 'voiceEnabled' || field === 'voiceSmileEnabled') {
    cur[field] = !!value;
    if (field === 'voiceSmileEnabled') {
      cur.voiceFinalAnnouncement = value ? (cur.voiceLanguage === 'fil' ? 'ngiti' : 'say-cheese') : 'none';
    }
  } else if (field === 'voiceFinalAnnouncement') {
    cur.voiceFinalAnnouncement = String(value || 'none');
    cur.voiceSmileEnabled = cur.voiceFinalAnnouncement !== 'none';
  } else if (field === 'voiceLanguage') {
    const nextLang = String(value || 'en').toLowerCase();
    cur.voiceLanguage = nextLang;
    if (cur.voiceFinalAnnouncement !== 'none' && typeof getDefaultFinalAnnouncementForLanguage === 'function') {
      cur.voiceFinalAnnouncement = getDefaultFinalAnnouncementForLanguage(nextLang);
    }
  } else {
    cur[field] = String(value || '');
  }
  const normalized = typeof normalizeCaptureSoundConfig === 'function'
    ? normalizeCaptureSoundConfig(cur) : cur;
  active.settings.captureSoundOverrideEnabled = true;
  active.settings.captureSoundOverride = typeof applySafeVoiceSelectionToConfig === 'function'
    ? applySafeVoiceSelectionToConfig(normalized)
    : normalized;
  active.updatedAt = new Date().toISOString();
  if (typeof saveConfig === 'function') saveConfig();
  if (field === 'voiceGender' || field === 'voiceLanguage' || field === 'voiceFinalAnnouncement' || field === 'voiceEnabled') {
    renderEventPresetsAdmin();
  }
}

function previewEventCaptureSound(kind) {
  const active = getActiveEventPreset();
  if (!active) return;
  const cfg = active.settings && active.settings.captureSoundOverrideEnabled
    ? getNormalizedEventSoundOverride(active)
    : (typeof getAppearanceCaptureSoundConfig === 'function' ? getAppearanceCaptureSoundConfig() : config.captureSound);
  const setStatus = (msg) => {
    const el = document.getElementById('evt-sound-preview-status');
    if (el) el.textContent = msg || '';
  };
  if (kind === 'shutter' && typeof previewShutterSound === 'function') {
    previewShutterSound(cfg, setStatus);
  } else if (kind === 'voice' && typeof previewVoiceCountdown === 'function') {
    previewVoiceCountdown(cfg, setStatus);
  } else if (kind === 'full' && typeof previewCompleteCaptureSequence === 'function') {
    previewCompleteCaptureSequence(cfg, 3, setStatus);
  } else if (kind === 'stop' && typeof cancelAllCaptureAudio === 'function') {
    cancelAllCaptureAudio();
    setStatus('Preview stopped.');
  }
}

function applyEventSnapshot(snap, opts) {
  if (!snap || typeof snap !== 'object') return false;
  ensureEventPresetConfigState();
  opts = opts || {};

  if (typeof snap.eventTitle === 'string') config.eventTitle = snap.eventTitle;
  if (typeof snap.printEventName === 'string') config.printEventName = snap.printEventName;
  if (typeof snap.celebrationName === 'string') config.celebrationName = snap.celebrationName;
  if (typeof snap.celebrationAge === 'string') config.celebrationAge = snap.celebrationAge;
  if (typeof snap.printEventDate === 'string') config.printEventDate = snap.printEventDate;
  if (typeof snap.printMessage === 'string') config.printMessage = snap.printMessage;
  if (typeof snap.receiptHeaderTitle === 'string') config.receiptHeaderTitle = snap.receiptHeaderTitle;
  if (typeof snap.receiptHeaderSub === 'string') config.receiptHeaderSub = snap.receiptHeaderSub;
  if (typeof snap.receiptFooterText === 'string') config.receiptFooterText = snap.receiptFooterText;
  if (typeof snap.brandEnabled === 'boolean') config.brandEnabled = snap.brandEnabled;
  if (typeof snap.brandLogoPlacement === 'string') config.brandLogoPlacement = snap.brandLogoPlacement;
  if (Number.isFinite(Number(snap.brandLogoScale))) {
    config.brandLogoScale = Math.max(30, Math.min(300, Number(snap.brandLogoScale)));
  }

  config.eventGuestMode = snap.eventGuestMode === 'locked' ? 'locked' : 'select';
  config.printMode = snap.printMode === 'photo4r' ? 'photo4r' : 'thermal';
  config.enabledFormats = Object.assign({}, DEFAULT_EVENT_FORMATS, snap.enabledFormats || {});
  config.enabledPhotoCounts = Object.assign({}, DEFAULT_EVENT_COUNTS, snap.enabledPhotoCounts || {});
  config.enabledCollections = Object.assign({}, DEFAULT_EVENT_COLLECTIONS, snap.enabledCollections || {});

  const { next4R, nextRcpt } = buildAllEnabledTemplateMaps();
  if (snap.enabled4RTemplates && typeof snap.enabled4RTemplates === 'object') {
    Object.keys(snap.enabled4RTemplates).forEach(k => { next4R[k] = !!snap.enabled4RTemplates[k]; });
  }
  config.enabled4RTemplates = next4R;
  if (snap.enabledLayouts && typeof snap.enabledLayouts === 'object') {
    Object.keys(snap.enabledLayouts).forEach(k => { nextRcpt[k] = !!snap.enabledLayouts[k]; });
  }
  config.enabledLayouts = nextRcpt;

  if (typeof snap.photo4rStyle === 'string' && snap.photo4rStyle) {
    config.photo4rStyle = snap.photo4rStyle;
  }
  if (typeof snap.eventDefaultReceiptLayout === 'string' && snap.eventDefaultReceiptLayout) {
    config.eventDefaultReceiptLayout = snap.eventDefaultReceiptLayout;
  }
  if (['auto', '4x6', '4x6l', '2x6', 'receipt'].includes(snap.eventDefaultFormat)) {
    config.eventDefaultFormat = snap.eventDefaultFormat;
  }
  config.eventDefaultPhotoCount = Number(snap.eventDefaultPhotoCount) || 0;
  config.eventCollectionBg4R = ['sage-botanical', 'soft-picnic', 'editorial-bw'].includes(snap.eventCollectionBg4R)
    ? snap.eventCollectionBg4R : '';
  config.enableColorPhoto = snap.enableColorPhoto !== false;
  config.enableReceiptStrip = snap.enableReceiptStrip !== false;

  syncPrintModeFlagsFromFormats();

  // Apply event-specific guestbook settings (supports legacy guestbookEnabled/guestbookMode snapshots)
  const hasGbSnap = Object.prototype.hasOwnProperty.call(snap, 'guestbookAudioEnabled')
    || Object.prototype.hasOwnProperty.call(snap, 'guestbookVideoEnabled')
    || Object.prototype.hasOwnProperty.call(snap, 'guestbookStandaloneEnabled')
    || Object.prototype.hasOwnProperty.call(snap, 'guestbookShowOnWelcome')
    || Object.prototype.hasOwnProperty.call(snap, 'guestbookAnimationsEnabled')
    || Object.prototype.hasOwnProperty.call(snap, 'guestbookAnimationStyle')
    || Object.prototype.hasOwnProperty.call(snap, 'guestbookAnimationSpeed')
    || Object.prototype.hasOwnProperty.call(snap, 'guestbookEnabled')
    || Object.prototype.hasOwnProperty.call(snap, 'guestbookMode');
  if (hasGbSnap) {
    if (typeof applyGuestbookExperienceSettings === 'function') {
      applyGuestbookExperienceSettings(snap, { syncUI: !opts.silent });
    } else {
      const legacyEn = snap.guestbookEnabled !== false;
      const legacyMode = String(snap.guestbookMode || 'both');
      const aEn = typeof snap.guestbookAudioEnabled === 'boolean'
        ? snap.guestbookAudioEnabled : (legacyEn && (legacyMode === 'both' || legacyMode === 'audio'));
      const vEn = typeof snap.guestbookVideoEnabled === 'boolean'
        ? snap.guestbookVideoEnabled : (legacyEn && (legacyMode === 'both' || legacyMode === 'video'));
      config.guestbookAudioEnabled = aEn;
      config.guestbookVideoEnabled = vEn;
      if (typeof snap.guestbookStandaloneEnabled === 'boolean') config.guestbookStandaloneEnabled = snap.guestbookStandaloneEnabled;
      if (typeof snap.guestbookShowOnWelcome === 'boolean') config.guestbookShowOnWelcome = snap.guestbookShowOnWelcome;
      if (typeof snap.guestbookAnimationsEnabled === 'boolean') config.guestbookAnimationsEnabled = snap.guestbookAnimationsEnabled;
      if (typeof snap.guestbookAnimationStyle === 'string') config.guestbookAnimationStyle = snap.guestbookAnimationStyle;
      if (typeof snap.guestbookAnimationSpeed === 'string') config.guestbookAnimationSpeed = snap.guestbookAnimationSpeed;
      config.guestbookEnabled = aEn || vEn;
      config.guestbookMode = (aEn && vEn) ? 'both' : (vEn ? 'video' : (aEn ? 'audio' : 'both'));
    }
  }

  invalidateEventGalleryCaches();

  if (!opts.silent) {
    if (typeof syncAdminFields === 'function') syncAdminFields();
    if (typeof applyAdminSettings === 'function') applyAdminSettings();
    if (typeof syncGuestbookAdminFields === 'function') syncGuestbookAdminFields();
    if (typeof syncWelcomeGuestbookButtons === 'function') syncWelcomeGuestbookButtons();
    if (typeof applyGuestbookAnimationAttrs === 'function') applyGuestbookAnimationAttrs();
    if (typeof saveConfig === 'function') saveConfig();
    if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
      buildLayoutTiles();
    }
    renderEventPresetsAdmin();
  }
  return true;
}

function getActiveEventPreset() {
  ensureEventPresetConfigState();
  if (!config.activeEventPresetId) return null;
  return config.eventPresets.find(p => p && p.id === config.activeEventPresetId) || null;
}

function commitLiveChangesToActivePreset() {
  const active = getActiveEventPreset();
  if (!active) return false;
  const prevSettings = active.settings || {};
  const preservedLayouts = Array.isArray(prevSettings.eventLayouts) ? evtClone(prevSettings.eventLayouts) : undefined;
  const preservedScope = prevSettings.guestScope;
  active.settings = captureCurrentEventSnapshot();
  if (preservedLayouts) active.settings.eventLayouts = preservedLayouts;
  if (preservedScope) active.settings.guestScope = preservedScope;
  if (active.settings.printEventName) active.name = active.name || active.settings.printEventName;
  active.updatedAt = new Date().toISOString();
  return true;
}

function generateEventPresetId() {
  return 'evt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

function createEventPreset(name, dateStr, opts) {
  ensureEventPresetConfigState();
  opts = opts || {};
  const cleanName = String(name || '').trim();
  if (!cleanName) return null;
  const cleanDate = String(dateStr || '').trim();

  commitLiveChangesToActivePreset();
  const prevSnap = captureCurrentEventSnapshot();

  const snap = opts.settings ? evtClone(opts.settings) : captureCurrentEventSnapshot();
  if (!opts.settings) {
    snap.eventTitle = cleanName;
    snap.printEventName = cleanName;
    snap.printEventDate = cleanDate;
    snap.captureSoundOverrideEnabled = false;
    snap.captureSoundOverride = null;
  }

  const now = new Date().toISOString();
  const preset = {
    id: generateEventPresetId(),
    name: cleanName,
    eventDate: cleanDate,
    createdAt: now,
    updatedAt: now,
    settings: snap
  };
  config.eventPresets.push(preset);

  if (opts.activate !== false) {
    config.previousActiveEventSnapshot = {
      presetId: config.activeEventPresetId || '',
      label: prevSnap.printEventName || prevSnap.eventTitle || 'Previous settings',
      savedAt: now,
      settings: prevSnap
    };
    config.activeEventPresetId = preset.id;
    applyEventSnapshot(preset.settings, { silent: opts.silent });
  } else if (!opts.silent) {
    if (typeof saveConfig === 'function') saveConfig();
    renderEventPresetsAdmin();
  }
  return preset;
}

function editEventPresetMeta(id, name, dateStr) {
  ensureEventPresetConfigState();
  const preset = config.eventPresets.find(p => p && p.id === id);
  if (!preset) return false;
  const cleanName = String(name || '').trim();
  if (!cleanName) return false;
  const cleanDate = String(dateStr || '').trim();
  preset.name = cleanName;
  preset.eventDate = cleanDate;
  preset.updatedAt = new Date().toISOString();
  if (preset.settings) {
    preset.settings.eventTitle = cleanName;
    preset.settings.printEventName = cleanName;
    preset.settings.printEventDate = cleanDate;
  }
  if (config.activeEventPresetId === preset.id) {
    config.eventTitle = cleanName;
    config.printEventName = cleanName;
    config.printEventDate = cleanDate;
    if (typeof syncAdminFields === 'function') syncAdminFields();
    if (typeof applyAdminSettings === 'function') applyAdminSettings();
  }
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
  return true;
}

function collectReferencedEventCustomLayoutIds() {
  const used = new Set();
  const presets = (config && Array.isArray(config.eventPresets)) ? config.eventPresets : [];
  presets.forEach(p => {
    const s = (p && p.settings) || {};
    if (Array.isArray(s.eventLayouts)) {
      s.eventLayouts.forEach(el => {
        if (el && el.customLayoutId) used.add(el.customLayoutId);
      });
    }
    if (s.photo4rStyle && String(s.photo4rStyle).startsWith('evlay_')) used.add(s.photo4rStyle);
    if (s.eventDefaultReceiptLayout && String(s.eventDefaultReceiptLayout).startsWith('evlay_')) used.add(s.eventDefaultReceiptLayout);
  });
  if (evtWizardDraft && Array.isArray(evtWizardDraft.eventLayouts)) {
    evtWizardDraft.eventLayouts.forEach(el => {
      if (el && el.customLayoutId) used.add(el.customLayoutId);
    });
  }
  return used;
}

function pruneUnusedEventCustomLayouts() {
  ensureEventPresetConfigState();
  const used = collectReferencedEventCustomLayoutIds();
  let removedAny = false;
  Object.keys(config.eventCustomLayouts).forEach(cid => {
    if (!used.has(cid)) {
      delete config.eventCustomLayouts[cid];
      if (config.layoutDesigns4R && cid.startsWith('evlay_')) {
        delete config.layoutDesigns4R[cid];
      }
      if (typeof layoutDesignImages4R !== 'undefined' && layoutDesignImages4R && cid.startsWith('evlay_')) {
        delete layoutDesignImages4R[cid];
      }
      removedAny = true;
    }
  });
  if (removedAny) invalidateEventGalleryCaches();
}

function cloneEventCustomLayoutCopy(oldId) {
  if (!oldId || !config || !config.eventCustomLayouts || !config.eventCustomLayouts[oldId]) return '';
  const newId = 'evlay_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  const copyObj = evtClone(config.eventCustomLayouts[oldId]);
  copyObj.id = newId;
  config.eventCustomLayouts[newId] = copyObj;
  if (config.layoutDesigns4R && config.layoutDesigns4R[oldId]) {
    config.layoutDesigns4R[newId] = config.layoutDesigns4R[oldId];
  }
  if (typeof layoutDesignImages4R !== 'undefined' && layoutDesignImages4R && layoutDesignImages4R[oldId]) {
    layoutDesignImages4R[newId] = layoutDesignImages4R[oldId];
  }
  return newId;
}

function duplicateEventPreset(id) {
  ensureEventPresetConfigState();
  const src = config.eventPresets.find(p => p && p.id === id);
  if (!src) return null;
  if (config.activeEventPresetId === src.id) commitLiveChangesToActivePreset();
  const now = new Date().toISOString();
  const clonedSettings = evtClone(src.settings || captureCurrentEventSnapshot());

  // Deep-clone any customized event layouts so duplicate event owns independent copies
  const idRemap = {};
  if (Array.isArray(clonedSettings.eventLayouts)) {
    clonedSettings.eventLayouts.forEach(el => {
      if (el && el.customLayoutId && config.eventCustomLayouts[el.customLayoutId]) {
        const nextId = cloneEventCustomLayoutCopy(el.customLayoutId);
        if (nextId) {
          idRemap[el.customLayoutId] = nextId;
          el.customLayoutId = nextId;
        }
      }
      if (el) {
        el.entryId = 'ev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      }
    });
  }
  if (clonedSettings.photo4rStyle && idRemap[clonedSettings.photo4rStyle]) {
    clonedSettings.photo4rStyle = idRemap[clonedSettings.photo4rStyle];
  }
  if (clonedSettings.eventDefaultReceiptLayout && idRemap[clonedSettings.eventDefaultReceiptLayout]) {
    clonedSettings.eventDefaultReceiptLayout = idRemap[clonedSettings.eventDefaultReceiptLayout];
  }
  Object.keys(idRemap).forEach(oldId => {
    const newId = idRemap[oldId];
    if (clonedSettings.enabled4RTemplates && Object.prototype.hasOwnProperty.call(clonedSettings.enabled4RTemplates, oldId)) {
      clonedSettings.enabled4RTemplates[newId] = clonedSettings.enabled4RTemplates[oldId];
      delete clonedSettings.enabled4RTemplates[oldId];
    }
    if (clonedSettings.enabledLayouts && Object.prototype.hasOwnProperty.call(clonedSettings.enabledLayouts, oldId)) {
      clonedSettings.enabledLayouts[newId] = clonedSettings.enabledLayouts[oldId];
      delete clonedSettings.enabledLayouts[oldId];
    }
  });

  const copy = {
    id: generateEventPresetId(),
    name: `${src.name} (Copy)`,
    eventDate: src.eventDate || '',
    createdAt: now,
    updatedAt: now,
    settings: clonedSettings
  };
  copy.settings.eventTitle = copy.name;
  copy.settings.printEventName = copy.name;
  config.eventPresets.push(copy);
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') showToast(`Duplicated "${src.name}".`);
  return copy;
}

function activateEventPreset(id, opts) {
  ensureEventPresetConfigState();
  opts = opts || {};
  const target = config.eventPresets.find(p => p && p.id === id);
  if (!target) return false;
  if (target.status === 'completed') {
    delete target.status;
    delete target.completedAt;
    target.updatedAt = new Date().toISOString();
  }
  config.boothAcceptingGuests = true;
  config.boothClosedEventName = '';
  if (typeof window !== 'undefined' && window.MemoryTabBoothLifecycle && typeof window.MemoryTabBoothLifecycle.setGuestSessionsAccepted === 'function') {
    window.MemoryTabBoothLifecycle.setGuestSessionsAccepted(true, '');
  }
  if (config.activeEventPresetId === target.id) {
    if (!opts.silent && typeof showToast === 'function') showToast(`"${target.name}" is already active.`);
    return true;
  }
  const prevPreset = getActiveEventPreset();
  // Snapshot non-event Appearance guestbook defaults before first event activation
  if (!prevPreset && typeof captureGuestbookExperienceSettings === 'function') {
    config.guestbookDefaultSettings = captureGuestbookExperienceSettings();
  }
  commitLiveChangesToActivePreset();
  const prevSnap = captureCurrentEventSnapshot();
  config.previousActiveEventSnapshot = {
    presetId: prevPreset ? prevPreset.id : '',
    label: prevPreset ? prevPreset.name : (prevSnap.printEventName || prevSnap.eventTitle || 'Previous settings'),
    savedAt: new Date().toISOString(),
    settings: prevSnap
  };
  config.activeEventPresetId = target.id;
  applyEventSnapshot(target.settings, { silent: opts.silent });
  if (!opts.silent && typeof showToast === 'function') showToast(`Activated "${target.name}".`);
  return true;
}

function startEventPreset(id, opts) {
  ensureEventPresetConfigState();
  opts = opts || {};
  const target = config.eventPresets.find(p => p && p.id === id);
  if (!target) return false;
  const wasCompleted = target.status === 'completed';
  const ok = activateEventPreset(id, opts);
  if (ok && wasCompleted && !opts.silent && typeof showToast === 'function') {
    showToast(`Started "${target.name}". Booth is now accepting guests.`);
  }
  return ok;
}

function deactivateEventPreset(id, opts) {
  ensureEventPresetConfigState();
  opts = opts || {};
  const targetId = id || config.activeEventPresetId;
  if (!targetId || config.activeEventPresetId !== targetId) return false;
  const active = config.eventPresets.find(p => p && p.id === targetId);
  if (!active) {
    config.activeEventPresetId = '';
    clearActiveEventRestrictions({ silent: opts.silent });
    if (!opts.silent) {
      renderEventPresetsAdmin();
    }
    return true;
  }
  // Persist live tweaks back into this preset before deactivating so nothing is lost
  commitLiveChangesToActivePreset();
  const outgoing = captureCurrentEventSnapshot();
  config.previousActiveEventSnapshot = {
    presetId: active.id,
    label: active.name,
    savedAt: new Date().toISOString(),
    settings: outgoing
  };
  config.activeEventPresetId = '';
  // Restore the full unrestricted gallery without altering saved presets
  clearActiveEventRestrictions({ silent: opts.silent });
  if (!opts.silent) {
    renderEventPresetsAdmin();
    if (typeof showToast === 'function') showToast(`Deactivated "${active.name}". All layouts are now available.`);
  }
  return true;
}

function askFinishEventPreset(id) {
  evtUiConfirmDeleteId = '';
  evtUiConfirmPurgeId = '';
  evtUiConfirmFinishId = id ? String(id) : '';
  renderEventPresetsAdmin();
}

function finishEventPreset(id, opts) {
  ensureEventPresetConfigState();
  opts = opts || {};
  const targetId = id || config.activeEventPresetId;
  const target = config.eventPresets.find(p => p && p.id === targetId);
  if (!target) return { ok: false, error: 'Event preset not found.' };

  const wasActive = config.activeEventPresetId === target.id;
  if (wasActive) {
    commitLiveChangesToActivePreset();
  }

  let stopResult = { activePrintPreserved: false, cancelledPendingPrints: 0 };
  if (typeof window !== 'undefined' && window.MemoryTabBoothLifecycle && typeof window.MemoryTabBoothLifecycle.stopGuestOperationsForEventClose === 'function') {
    stopResult = window.MemoryTabBoothLifecycle.stopGuestOperationsForEventClose(target) || stopResult;
  } else {
    config.boothAcceptingGuests = false;
    config.boothClosedEventName = target.name;
  }

  const nowIso = new Date().toISOString();
  target.status = 'completed';
  target.completedAt = nowIso;
  target.updatedAt = nowIso;
  evtUiConfirmFinishId = '';

  if (wasActive) {
    const outgoing = captureCurrentEventSnapshot();
    config.previousActiveEventSnapshot = {
      presetId: target.id,
      label: target.name,
      savedAt: nowIso,
      settings: outgoing
    };
    config.activeEventPresetId = '';
    clearActiveEventRestrictions({ silent: opts.silent });
  } else if (!opts.silent) {
    if (typeof saveConfig === 'function') saveConfig();
  }

  if (!opts.silent) {
    renderEventPresetsAdmin();
    if (typeof showToast === 'function') {
      showToast(stopResult.activePrintPreserved
        ? `Finished "${target.name}". Active physical print is completing safely; new guest sessions stopped.`
        : `Finished "${target.name}". Event marked completed and all layouts & records preserved.`);
    }
  }
  return {
    ok: true,
    preset: target,
    wasActive,
    activePrintPreserved: !!stopResult.activePrintPreserved,
    cancelledPendingPrints: Number(stopResult.cancelledPendingPrints || 0)
  };
}

function restorePreviousEventConfig() {
  ensureEventPresetConfigState();
  const prev = config.previousActiveEventSnapshot;
  if (!prev || !prev.settings) {
    if (typeof showToast === 'function') showToast('No previous configuration saved yet.');
    return false;
  }
  const currentPreset = getActiveEventPreset();
  commitLiveChangesToActivePreset();
  const outgoing = captureCurrentEventSnapshot();
  const outgoingMeta = {
    presetId: currentPreset ? currentPreset.id : '',
    label: currentPreset ? currentPreset.name : (outgoing.printEventName || outgoing.eventTitle || 'Previous settings'),
    savedAt: new Date().toISOString(),
    settings: outgoing
  };

  const targetPresetId = (prev.presetId && config.eventPresets.some(p => p && p.id === prev.presetId))
    ? prev.presetId : '';
  config.activeEventPresetId = targetPresetId;
  config.previousActiveEventSnapshot = outgoingMeta;
  if (targetPresetId) {
    config.boothAcceptingGuests = true;
    config.boothClosedEventName = '';
    if (typeof window !== 'undefined' && window.MemoryTabBoothLifecycle && typeof window.MemoryTabBoothLifecycle.setGuestSessionsAccepted === 'function') {
      window.MemoryTabBoothLifecycle.setGuestSessionsAccepted(true, '');
    }
    applyEventSnapshot(prev.settings);
  } else {
    clearActiveEventRestrictions({ silent: false });
    renderEventPresetsAdmin();
  }
  if (typeof showToast === 'function') showToast(`Restored "${prev.label || 'previous configuration'}".`);
  return true;
}

function deleteEventPreset(id, opts) {
  ensureEventPresetConfigState();
  opts = opts || {};
  const idx = config.eventPresets.findIndex(p => p && p.id === id);
  if (idx < 0) return false;
  const removed = config.eventPresets[idx];
  const wasActive = config.activeEventPresetId === id;
  config.eventPresets.splice(idx, 1);
  if (config.previousActiveEventSnapshot && config.previousActiveEventSnapshot.presetId === id) {
    config.previousActiveEventSnapshot = null;
  }
  evtUiConfirmDeleteId = '';
  if (evtUiConfirmFinishId === id) evtUiConfirmFinishId = '';
  if (evtUiConfirmPurgeId === id) evtUiConfirmPurgeId = '';
  if (evtUiResetModalState && evtUiResetModalState.presetId === id) evtUiResetModalState = null;
  if (evtUiEditingId === id) {
    evtUiView = 'dashboard';
    evtWizardDraft = null;
    evtUiEditingId = '';
  }
  pruneUnusedEventCustomLayouts();
  if (wasActive) {
    config.activeEventPresetId = '';
    clearActiveEventRestrictions({ silent: opts.silent });
  } else if (!opts.silent) {
    if (typeof saveConfig === 'function') saveConfig();
  }
  if (!opts.silent) {
    renderEventPresetsAdmin();
    if (typeof showToast === 'function') {
      showToast(wasActive
        ? `Deleted "${removed.name}". All layouts are now available.`
        : `Deleted "${removed.name}".`);
    }
  }
  return true;
}

/* ---------- Event Reset & Activity Recovery ---------- */

async function inspectEventActivitySummary(id) {
  ensureEventPresetConfigState();
  const preset = config.eventPresets.find(p => p && p.id === id);
  if (!preset) return null;
  const allPresets = config.eventPresets;

  let vault = { sessionsCount: 0, filesCount: 0, sessionIds: [], recycledSessions: 0, recycledFiles: 0, recycledAt: 0, recycleExpiresAt: 0 };
  if (typeof window !== 'undefined' && window.MemoryTabVaultEventApi && typeof window.MemoryTabVaultEventApi.inspectEvent === 'function') {
    try {
      vault = await window.MemoryTabVaultEventApi.inspectEvent(preset, allPresets);
    } catch (_) {}
  }

  let guestbook = { total: 0, videos: 0, audios: 0, recycledCount: 0, recycledAt: 0, recycleExpiresAt: 0 };
  if (typeof window !== 'undefined' && window.MemoryTabGuestbookEventApi && typeof window.MemoryTabGuestbookEventApi.inspectEvent === 'function') {
    try {
      guestbook = await window.MemoryTabGuestbookEventApi.inspectEvent(preset, allPresets);
    } catch (_) {}
  }

  const sessionSet = new Set(vault.sessionIds || []);
  let prints = { activePhysicalRunning: false, pendingCopiesCount: 0, hasPendingPrintCache: false, pendingTotalCount: 0 };
  let inMemory = { hasCaptured: false, capturedFrameCount: 0, hasQrActive: false, captureInFlight: false };
  let qrQueue = { queuedUploadsCount: 0, hasActiveQr: false, totalCount: 0 };

  if (typeof window !== 'undefined' && window.MemoryTabBoothLifecycle) {
    const bl = window.MemoryTabBoothLifecycle;
    if (typeof bl.getPrintRuntimeSummary === 'function') prints = bl.getPrintRuntimeSummary(preset.id);
    if (typeof bl.getInMemorySessionSummary === 'function') inMemory = bl.getInMemorySessionSummary(preset.id);
    if (typeof bl.inspectUploadQueueForEvent === 'function') {
      try {
        qrQueue = await bl.inspectUploadQueueForEvent(preset, sessionSet);
      } catch (_) {}
    }
  }

  const eventStats = (typeof inspectEventStats === 'function')
    ? inspectEventStats(preset.id)
    : { sessions: 0, photoSets: 0, prints: 0, printJobs: 0 };

  const photoSessionsTotal = Number(vault.sessionsCount || 0) + (inMemory.hasCaptured ? 1 : 0);
  const photoFilesTotal = Number(vault.filesCount || 0) + Number(inMemory.capturedFrameCount || 0);
  const recoverableSessions = Number(vault.recycledSessions || 0);
  const recoverableGuestbook = Number(guestbook.recycledCount || 0);

  evtUiRecoverableCache[preset.id] = {
    total: recoverableSessions + recoverableGuestbook,
    sessionsCount: recoverableSessions,
    filesCount: Number(vault.recycledFiles || 0),
    guestbookCount: recoverableGuestbook,
    expiresAt: Math.max(Number(vault.recycleExpiresAt || 0), Number(guestbook.recycleExpiresAt || 0))
  };

  return {
    presetId: preset.id,
    presetName: preset.name,
    vault,
    guestbook,
    prints,
    inMemory,
    qrQueue,
    eventStats,
    photoSessionsTotal,
    photoFilesTotal,
    pendingPrintJobsTotal: Number(prints.pendingTotalCount || 0),
    activePhysicalPrintRunning: !!prints.activePhysicalRunning,
    guestbookTotal: Number(guestbook.total || 0),
    qrDataTotal: Number(qrQueue.totalCount || 0),
    recoverableTotal: recoverableSessions + recoverableGuestbook
  };
}

async function openResetEventModal(id) {
  ensureEventPresetConfigState();
  const preset = config.eventPresets.find(p => p && p.id === id);
  if (!preset) return null;
  evtUiConfirmDeleteId = '';
  evtUiConfirmFinishId = '';
  evtUiResetModalState = {
    presetId: preset.id,
    presetName: preset.name,
    presetDate: preset.eventDate || (preset.settings && preset.settings.printEventDate) || '',
    loading: true,
    busy: false,
    error: '',
    summary: null,
    options: {
      photos: true,
      prints: true,
      guestbook: false,
      qr: true,
      clearAll: false,
      guestbookAck: false,
      permanent: false
    }
  };
  renderEventPresetsAdmin();
  const summary = await inspectEventActivitySummary(preset.id);
  if (evtUiResetModalState && evtUiResetModalState.presetId === preset.id) {
    evtUiResetModalState.loading = false;
    evtUiResetModalState.summary = summary;
    renderEventPresetsAdmin();
  }
  return evtUiResetModalState;
}

function closeResetEventModal() {
  if (evtUiResetModalState && evtUiResetModalState.busy) return;
  evtUiResetModalState = null;
  renderEventPresetsAdmin();
}

function toggleResetEventOption(key, checked) {
  if (!evtUiResetModalState) return;
  const opts = evtUiResetModalState.options;
  const val = !!checked;
  evtUiResetModalState.error = '';
  if (key === 'clearAll') {
    opts.clearAll = val;
    opts.photos = val;
    opts.prints = val;
    opts.guestbook = val;
    opts.qr = val;
    if (!val) opts.guestbookAck = false;
  } else if (key === 'guestbook') {
    opts.guestbook = val;
    if (!val) opts.guestbookAck = false;
    opts.clearAll = !!(opts.photos && opts.prints && opts.guestbook && opts.qr);
  } else if (key === 'guestbookAck') {
    opts.guestbookAck = val;
  } else if (key === 'permanent') {
    opts.permanent = val;
  } else if (Object.prototype.hasOwnProperty.call(opts, key)) {
    opts[key] = val;
    opts.clearAll = !!(opts.photos && opts.prints && opts.guestbook && opts.qr);
  }
  renderEventPresetsAdmin();
}

async function executeEventReset(id, rawChoices) {
  ensureEventPresetConfigState();
  const preset = config.eventPresets.find(p => p && p.id === id);
  if (!preset) return { ok: false, error: 'Event preset not found.' };

  const base = rawChoices || (evtUiResetModalState ? evtUiResetModalState.options : {}) || {};
  const clearAll = !!base.clearAll;
  const opts = {
    clearPhotos: !!(clearAll || base.clearPhotos || base.photos),
    clearPrints: !!(clearAll || base.clearPrints || base.prints),
    clearGuestbook: !!(clearAll || base.clearGuestbook || base.guestbook),
    clearQr: !!(clearAll || base.clearQr || base.qr),
    clearStats: base.clearStats !== undefined ? !!base.clearStats : !!(clearAll || base.photos || base.clearPhotos || base.prints || base.clearPrints),
    confirmGuestbook: !!(base.confirmGuestbook || base.guestbookAck),
    permanent: !!base.permanent
  };

  if (!opts.clearPhotos && !opts.clearPrints && !opts.clearGuestbook && !opts.clearQr) {
    const errMsg = 'Select at least one activity item to reset.';
    if (evtUiResetModalState && evtUiResetModalState.presetId === preset.id) {
      evtUiResetModalState.error = errMsg;
      renderEventPresetsAdmin();
    }
    return { ok: false, error: errMsg };
  }

  const summary = await inspectEventActivitySummary(preset.id);
  const gbTotal = summary ? summary.guestbookTotal : 0;
  if (opts.clearGuestbook && gbTotal > 0 && !opts.confirmGuestbook) {
    const errMsg = 'Please confirm the Guestbook warning checkbox before clearing guestbook recordings.';
    if (evtUiResetModalState && evtUiResetModalState.presetId === preset.id) {
      evtUiResetModalState.error = errMsg;
      renderEventPresetsAdmin();
    }
    return { ok: false, error: errMsg };
  }

  if (evtUiResetModalState && evtUiResetModalState.presetId === preset.id) {
    evtUiResetModalState.busy = true;
    evtUiResetModalState.error = '';
    renderEventPresetsAdmin();
  }

  const vaultSessionIds = new Set((summary && summary.vault && summary.vault.sessionIds) || []);
  const result = {
    ok: true,
    presetId: preset.id,
    presetName: preset.name,
    permanent: opts.permanent,
    cleared: {
      photoSessions: 0,
      photoFiles: 0,
      inMemoryFrames: 0,
      cancelledPendingPrints: 0,
      clearedPrintCache: false,
      activePrintPreserved: false,
      guestbookRecordings: 0,
      qrQueueItems: 0,
      clearedActiveQr: false,
      statsCleared: false
    }
  };

  const bl = (typeof window !== 'undefined' && window.MemoryTabBoothLifecycle) ? window.MemoryTabBoothLifecycle : null;

  if (opts.clearPrints && bl) {
    const pr = bl.cancelPendingPrintsForEvent(preset.id);
    result.cleared.cancelledPendingPrints = Number(pr.cancelledPending || 0);
    result.cleared.clearedPrintCache = !!pr.clearedCache;
    result.cleared.activePrintPreserved = !!pr.activePrintPreserved;
  }

  if (opts.clearPhotos) {
    if (bl && typeof bl.clearInMemoryPhotosForEvent === 'function') {
      const mr = bl.clearInMemoryPhotosForEvent(preset.id);
      result.cleared.inMemoryFrames = Number(mr.clearedFrames || 0);
    }
    if (typeof window !== 'undefined' && window.MemoryTabVaultEventApi && typeof window.MemoryTabVaultEventApi.clearEventSessions === 'function') {
      const vr = await window.MemoryTabVaultEventApi.clearEventSessions(preset, config.eventPresets, { permanent: opts.permanent });
      result.cleared.photoSessions = Number(vr.clearedSessions || 0);
      result.cleared.photoFiles = Number(vr.clearedFiles || 0);
    }
  }

  if (opts.clearGuestbook) {
    if (typeof window !== 'undefined' && window.MemoryTabGuestbookEventApi && typeof window.MemoryTabGuestbookEventApi.clearEventRecordings === 'function') {
      const gr = await window.MemoryTabGuestbookEventApi.clearEventRecordings(preset, config.eventPresets, { permanent: opts.permanent });
      result.cleared.guestbookRecordings = Number(gr.cleared || 0);
    }
  }

  if (opts.clearQr && bl && typeof bl.clearTemporaryQrAndSessionDataForEvent === 'function') {
    const qrRes = await bl.clearTemporaryQrAndSessionDataForEvent(preset, vaultSessionIds);
    result.cleared.qrQueueItems = Number(qrRes.removedQueueItems || 0);
    result.cleared.clearedActiveQr = !!qrRes.clearedActiveQr;
  }

  if (opts.clearStats && typeof clearStatsForEvent === 'function') {
    result.cleared.statsCleared = !!clearStatsForEvent(preset.id);
  }

  const nowIso = new Date().toISOString();
  preset.lastResetAt = nowIso;
  preset.updatedAt = nowIso;
  if (typeof saveConfig === 'function') saveConfig();

  await inspectEventActivitySummary(preset.id);
  evtUiResetModalState = null;
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') {
    const pieces = [];
    if (result.cleared.photoSessions || result.cleared.inMemoryFrames) {
      pieces.push(`${result.cleared.photoSessions} photo session(s)`);
    }
    if (result.cleared.cancelledPendingPrints || result.cleared.clearedPrintCache) {
      pieces.push(`pending prints`);
    }
    if (result.cleared.guestbookRecordings) {
      pieces.push(`${result.cleared.guestbookRecordings} guestbook item(s)`);
    }
    if (result.cleared.qrQueueItems || result.cleared.clearedActiveQr) {
      pieces.push(`QR session data`);
    }
    const summaryLabel = pieces.length ? pieces.join(', ') : 'selected activity';
    showToast(result.cleared.activePrintPreserved
      ? `Reset ${summaryLabel} for "${preset.name}". Active physical print continues safely; layouts & branding preserved.`
      : `Reset ${summaryLabel} for "${preset.name}". Layouts, customizations & branding preserved.`);
  }
  return result;
}

async function submitResetEventModal() {
  if (!evtUiResetModalState || evtUiResetModalState.loading || evtUiResetModalState.busy) return null;
  return executeEventReset(evtUiResetModalState.presetId, evtUiResetModalState.options);
}

async function restoreResetEventActivity(id) {
  ensureEventPresetConfigState();
  const preset = config.eventPresets.find(p => p && p.id === id);
  if (!preset) return { restoredSessions: 0, restoredRecordings: 0 };
  let restoredSessions = 0;
  let restoredRecordings = 0;
  if (typeof window !== 'undefined' && window.MemoryTabVaultEventApi && typeof window.MemoryTabVaultEventApi.restoreEventSessions === 'function') {
    restoredSessions = await window.MemoryTabVaultEventApi.restoreEventSessions(preset.id);
  }
  if (typeof window !== 'undefined' && window.MemoryTabGuestbookEventApi && typeof window.MemoryTabGuestbookEventApi.restoreEventRecordings === 'function') {
    restoredRecordings = await window.MemoryTabGuestbookEventApi.restoreEventRecordings(preset.id);
  }
  await inspectEventActivitySummary(preset.id);
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') {
    showToast(`Restored ${restoredSessions} photo session(s) and ${restoredRecordings} guestbook item(s) for "${preset.name}".`);
  }
  return { restoredSessions, restoredRecordings };
}

function askPurgeRecycledEvent(id) {
  evtUiConfirmDeleteId = '';
  evtUiConfirmFinishId = '';
  evtUiConfirmPurgeId = id ? String(id) : '';
  renderEventPresetsAdmin();
}

async function purgeResetEventActivity(id) {
  ensureEventPresetConfigState();
  const preset = config.eventPresets.find(p => p && p.id === id);
  if (!preset) return { purgedSessions: 0, purgedRecordings: 0 };
  let purgedSessions = 0;
  let purgedRecordings = 0;
  if (typeof window !== 'undefined' && window.MemoryTabVaultEventApi && typeof window.MemoryTabVaultEventApi.purgeRecycledEventSessions === 'function') {
    purgedSessions = await window.MemoryTabVaultEventApi.purgeRecycledEventSessions(preset.id);
  }
  if (typeof window !== 'undefined' && window.MemoryTabGuestbookEventApi && typeof window.MemoryTabGuestbookEventApi.purgeRecycledEventRecordings === 'function') {
    purgedRecordings = await window.MemoryTabGuestbookEventApi.purgeRecycledEventRecordings(preset.id);
  }
  evtUiConfirmPurgeId = '';
  await inspectEventActivitySummary(preset.id);
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') {
    showToast(`Permanently removed cleared backup items for "${preset.name}".`);
  }
  return { purgedSessions, purgedRecordings };
}

function refreshAllEventRecoverableCaches() {
  if (!config || !Array.isArray(config.eventPresets) || !config.eventPresets.length) return;
  Promise.all(config.eventPresets.map(p => (p && p.id ? inspectEventActivitySummary(p.id) : null)))
    .then(() => {
      if (evtUiView !== 'dashboard') return;
      const root = document.getElementById('event-preset-manager-root');
      if (!root) return;
      config.eventPresets.forEach(p => {
        if (!p || !p.id) return;
        const slot = root.querySelector(`[data-evt-recovery-for="${p.id}"]`);
        if (!slot) return;
        const rec = evtUiRecoverableCache[p.id];
        if (!rec || rec.total <= 0) {
          slot.hidden = true;
          slot.innerHTML = '';
        } else {
          slot.hidden = false;
          slot.innerHTML = renderEvtRecoverySlotHtml(p.id, rec);
        }
      });
    })
    .catch(() => {});
}

function saveActiveEventPresetNow() {
  ensureEventPresetConfigState();
  const active = getActiveEventPreset();
  if (!active) {
    openEventWizard('create');
    return;
  }
  commitLiveChangesToActivePreset();
  active.eventDate = config.printEventDate || '';
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') showToast(`Saved changes to "${active.name}".`);
}

/* ---------- Legacy Modal Route (now forwards to Guided Wizard) ---------- */

function openEventPresetModal(mode, id) {
  openEventWizard(mode === 'edit' ? 'edit' : 'create', id);
}

function closeEventPresetModal() {
  const modal = document.getElementById('evt-preset-modal');
  if (modal) {
    modal.classList.remove('active');
    modal.hidden = true;
  }
  evtUiModalMode = '';
  evtUiEditingId = '';
}

function submitEventPresetModal() {
  const nameEl = document.getElementById('evt-modal-name');
  const dateEl = document.getElementById('evt-modal-date');
  const name = nameEl ? nameEl.value.trim() : '';
  const dateStr = dateEl ? dateEl.value.trim() : '';
  if (!name) {
    if (typeof showToast === 'function') showToast('Please enter an event name.');
    if (nameEl) nameEl.focus();
    return;
  }
  if (evtUiModalMode === 'edit' && evtUiEditingId) {
    editEventPresetMeta(evtUiEditingId, name, dateStr);
    if (typeof showToast === 'function') showToast(`Updated "${name}".`);
  } else {
    createEventPreset(name, dateStr, { activate: true });
    if (typeof showToast === 'function') showToast(`Created & activated "${name}".`);
  }
  closeEventPresetModal();
}

/* ---------- Existing Live Config Helpers (preserved for compatibility) ---------- */

function onEventFieldInput(field, value) {
  ensureEventPresetConfigState();
  if (field === 'brandLogoScale') {
    config.brandLogoScale = Math.max(30, Math.min(300, Number(value) || 100));
  } else if (field === 'brandEnabled') {
    config.brandEnabled = !!value;
  } else {
    config[field] = String(value == null ? '' : value);
  }
  const active = getActiveEventPreset();
  if (active) {
    if (field === 'printEventDate') active.eventDate = config.printEventDate;
    active.updatedAt = new Date().toISOString();
    active.settings = captureCurrentEventSnapshot();
  }
  if (typeof thumb4RCache !== 'undefined' && thumb4RCache) {
    Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
  }
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
}

function setEventGuestMode(mode) {
  ensureEventPresetConfigState();
  config.eventGuestMode = mode === 'locked' ? 'locked' : 'select';
  commitLiveChangesToActivePreset();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function toggleEventFormat(fmtId, checked) {
  ensureEventPresetConfigState();
  config.enabledFormats[fmtId] = !!checked;
  syncPrintModeFlagsFromFormats();
  commitLiveChangesToActivePreset();
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function toggleEventPhotoCount(num, checked) {
  ensureEventPresetConfigState();
  config.enabledPhotoCounts[String(num)] = !!checked;
  syncPrintModeFlagsFromFormats();
  commitLiveChangesToActivePreset();
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function toggleEventCollection(colId, checked) {
  ensureEventPresetConfigState();
  config.enabledCollections[colId] = !!checked;
  syncPrintModeFlagsFromFormats();
  commitLiveChangesToActivePreset();
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function setCollectionTemplatesEnabled(colId, enable) {
  ensureEventPresetConfigState();
  const catalog = getAllCatalogTemplates().filter(x => x.collection === colId);
  catalog.forEach(item => {
    if (item.is4R) config.enabled4RTemplates[item.id] = !!enable;
    else config.enabledLayouts[item.id] = !!enable;
  });
  if (enable) config.enabledCollections[colId] = true;
  syncPrintModeFlagsFromFormats();
  commitLiveChangesToActivePreset();
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function toggleEventSingleTemplate(is4R, id, checked) {
  ensureEventPresetConfigState();
  if (is4R) config.enabled4RTemplates[id] = !!checked;
  else config.enabledLayouts[id] = !!checked;
  syncPrintModeFlagsFromFormats();
  commitLiveChangesToActivePreset();
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function setEventDefaultTemplate(is4R, id) {
  ensureEventPresetConfigState();
  if (is4R) {
    config.enabled4RTemplates[id] = true;
    const list4R = (typeof all4RTemplates === 'function') ? all4RTemplates() : [];
    const tpl = list4R.find(x => x.id === id);
    if (tpl) {
      const fmt = get4RTemplateFormat(tpl);
      config.enabledFormats[fmt] = true;
      config.enabledCollections[get4RTemplateCollection(id)] = true;
      config.eventDefaultFormat = fmt;
    }
    config.photo4rStyle = id;
    config.printMode = 'photo4r';
  } else {
    config.enabledLayouts[id] = true;
    config.enabledFormats.receipt = true;
    config.enabledCollections[getReceiptTemplateCollection(id)] = true;
    config.eventDefaultReceiptLayout = id;
    config.eventDefaultFormat = 'receipt';
    config.printMode = 'thermal';
  }
  syncPrintModeFlagsFromFormats();
  commitLiveChangesToActivePreset();
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') showToast('Default event template updated.');
}

function setEventDefaultFormatPref(val) {
  ensureEventPresetConfigState();
  config.eventDefaultFormat = ['auto', '4x6', '4x6l', '2x6', 'receipt'].includes(val) ? val : 'auto';
  syncPrintModeFlagsFromFormats();
  commitLiveChangesToActivePreset();
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function setEventCollectionBg4R(presetId) {
  ensureEventPresetConfigState();
  config.eventCollectionBg4R = ['sage-botanical', 'soft-picnic', 'editorial-bw'].includes(presetId) ? presetId : '';
  if (typeof thumb4RCache !== 'undefined' && thumb4RCache) {
    Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
  }
  commitLiveChangesToActivePreset();
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
}

function askDeleteEventPreset(id) {
  evtUiConfirmFinishId = '';
  evtUiConfirmPurgeId = '';
  evtUiConfirmDeleteId = (evtUiConfirmDeleteId === id) ? '' : id;
  renderEventPresetsAdmin();
}

function toggleEvtSoundSection() {
  evtWizardShowAdvancedSound = !evtWizardShowAdvancedSound;
  renderEventPresetsAdmin();
}

/* ---------- Template Preview Modal Integration ---------- */

let evtSavedInspectBtn = null;

function restoreEventPreviewModalBtn() {
  if (!evtSavedInspectBtn) return;
  const useBtn = document.getElementById('layout-inspect-use-btn');
  if (useBtn) {
    useBtn.innerHTML = evtSavedInspectBtn.html;
    useBtn.onclick = evtSavedInspectBtn.onclick;
  }
  evtSavedInspectBtn = null;
}

function openEventTemplatePreview(is4R, id, fromWizard) {
  const modal = document.getElementById('layout-inspect-modal');
  const img = document.getElementById('layout-inspect-img');
  const titleEl = document.getElementById('layout-inspect-title');
  const metaEl = document.getElementById('layout-inspect-meta');
  const useBtn = document.getElementById('layout-inspect-use-btn');
  if (!modal || !img) return;
  const item = getAllCatalogTemplates().find(x => x.is4R === !!is4R && x.id === id);
  if (!item) return;
  img.src = getTemplateThumbSrc(item);
  img.alt = item.name;
  if (titleEl) titleEl.textContent = item.name;
  if (metaEl) {
    metaEl.textContent = `${getCollectionMeta(item.collection).name} · ${getFormatMeta(item.format).label} · ${item.count} photo${item.count > 1 ? 's' : ''}`;
  }
  if (useBtn) {
    if (!evtSavedInspectBtn) {
      evtSavedInspectBtn = { html: useBtn.innerHTML, onclick: useBtn.onclick };
    }
    useBtn.textContent = fromWizard ? 'Select This Design' : 'Set as Active Event Default';
    useBtn.onclick = () => {
      if (fromWizard && evtWizardDraft) {
        evtWizardSelectTemplate(!!is4R, id);
      } else {
        setEventDefaultTemplate(!!is4R, id);
      }
      if (typeof closeLayoutInspect === 'function') closeLayoutInspect();
      restoreEventPreviewModalBtn();
    };
  }
  modal.hidden = false;
  modal.classList.add('active');
}

/* ---------- 5-Step Guided Wizard State & Compatibility Adapter ---------- */

function getWizardCardSelectionKey(item, colFilter, searchQuery) {
  if (!item) return '';
  const q = String(searchQuery || '').trim();
  const sig = parseSignatureTemplateId(item.id);
  if (sig && !q) {
    if ((colFilter || 'all') === 'all') return `sigcol:${sig.collection}`;
    return `sigfmt:${sig.collection}:${sig.format}`;
  }
  return item.key || `${item.is4R ? '4r' : 'rcpt'}:${item.id}`;
}

function expandWizardSelectionKey(selKey, catalog) {
  const list = catalog || getAllCatalogTemplates();
  const key = String(selKey || '');
  if (key.startsWith('sigcol:')) {
    const colId = key.slice(7);
    return list.filter(x => {
      const p = parseSignatureTemplateId(x.id);
      return p && p.collection === colId;
    });
  }
  if (key.startsWith('sigfmt:')) {
    const rest = key.slice(7);
    const sep = rest.lastIndexOf(':');
    if (sep > 0) {
      const colId = rest.slice(0, sep);
      const fmtId = rest.slice(sep + 1);
      return list.filter(x => {
        const p = parseSignatureTemplateId(x.id);
        return p && p.collection === colId && p.format === fmtId;
      });
    }
  }
  return list.filter(x => x.key === key);
}

function getWizardExpandedSelectedTemplates(draft) {
  const catalog = getAllCatalogTemplates();
  if (!draft) return [];
  const seen = new Set();
  const out = [];
  const keys = Array.isArray(draft.selectedTemplateKeys) ? draft.selectedTemplateKeys : [];
  keys.forEach(k => {
    expandWizardSelectionKey(k, catalog).forEach(item => {
      if (!seen.has(item.key)) {
        seen.add(item.key);
        out.push(item);
      }
    });
  });
  const primary = resolveWizardVariantTemplate(draft);
  if (primary && !seen.has(primary.key)) {
    out.unshift(primary);
  }
  return out;
}

function isWizardKeyCovered(keys, cardKey) {
  const list = Array.isArray(keys) ? keys : [];
  if (list.includes(cardKey)) return true;
  if (cardKey.startsWith('sigfmt:')) {
    const rest = cardKey.slice(7);
    const sep = rest.lastIndexOf(':');
    if (sep > 0) {
      const colId = rest.slice(0, sep);
      if (list.includes(`sigcol:${colId}`)) return true;
    }
  }
  if (cardKey.startsWith('4r:sig_') || cardKey.startsWith('rcpt:sig_')) {
    const id = cardKey.slice(cardKey.indexOf(':') + 1);
    const p = parseSignatureTemplateId(id);
    if (p && (list.includes(`sigcol:${p.collection}`) || list.includes(`sigfmt:${p.collection}:${p.format}`))) {
      return true;
    }
  }
  return false;
}

function isWizardColPartiallySelected(keys, colId) {
  const list = Array.isArray(keys) ? keys : [];
  if (list.includes(`sigcol:${colId}`)) return false;
  return list.some(k => {
    if (k.startsWith(`sigfmt:${colId}:`)) return true;
    if (k.startsWith('4r:sig_') || k.startsWith('rcpt:sig_')) {
      const p = parseSignatureTemplateId(k.slice(k.indexOf(':') + 1));
      return p && p.collection === colId;
    }
    return false;
  });
}

function getWizardSelectionLabel(selKey) {
  const key = String(selKey || '');
  if (key.startsWith('sigcol:')) {
    return getCollectionMeta(key.slice(7)).name;
  }
  if (key.startsWith('sigfmt:')) {
    const rest = key.slice(7);
    const sep = rest.lastIndexOf(':');
    if (sep > 0) {
      return `${getCollectionMeta(rest.slice(0, sep)).name} (${getFormatMeta(rest.slice(sep + 1)).label})`;
    }
  }
  const found = getAllCatalogTemplates().find(x => x.key === key);
  return found ? (found.isSignaturePreset ? found.name : found.name) : key;
}

function deriveWizardSelectionKeysFromSettings(base, primaryItem, catalog) {
  const list = catalog || getAllCatalogTemplates();
  const s = base || {};
  const fallbackKey = primaryItem
    ? (parseSignatureTemplateId(primaryItem.id)
        ? `sigcol:${parseSignatureTemplateId(primaryItem.id).collection}`
        : primaryItem.key)
    : 'sigcol:sage_botanical';

  if (s.eventGuestMode === 'locked') {
    return [fallbackKey];
  }

  const hasExplicit4R = s.enabled4RTemplates && Object.keys(s.enabled4RTemplates).length > 0;
  const hasExplicitRcpt = s.enabledLayouts && Object.keys(s.enabledLayouts).length > 0;
  const fmts = Object.assign({}, DEFAULT_EVENT_FORMATS, s.enabledFormats || {});
  const counts = Object.assign({}, DEFAULT_EVENT_COUNTS, s.enabledPhotoCounts || {});
  const cols = Object.assign({}, DEFAULT_EVENT_COLLECTIONS, s.enabledCollections || {});
  const strictCount = !(counts['1'] !== false && counts['2'] !== false && counts['3'] !== false && counts['4'] !== false);

  const allowed = list.filter(item => {
    if (fmts[item.format] === false) return false;
    if (strictCount && (item.count < 1 || item.count > 4 || counts[String(item.count)] === false)) return false;
    if (cols[item.collection] === false) return false;
    if (item.is4R && hasExplicit4R && s.enabled4RTemplates[item.id] === false) return false;
    if (!item.is4R && hasExplicitRcpt && s.enabledLayouts[item.id] === false) return false;
    return true;
  });

  if (!allowed.length) return [fallbackKey];

  const allowedSet = new Set(allowed.map(x => x.key));
  const keys = [];
  const consumed = new Set();

  // Group complete Signature collections and formats cleanly
  const sigCols = EVENT_COLLECTIONS.map(c => c.id).filter(id => id !== 'existing');
  sigCols.forEach(colId => {
    const allInCol = list.filter(x => {
      const p = parseSignatureTemplateId(x.id);
      return p && p.collection === colId;
    });
    if (allInCol.length && allInCol.every(x => allowedSet.has(x.key))) {
      keys.push(`sigcol:${colId}`);
      allInCol.forEach(x => consumed.add(x.key));
      return;
    }
    EVENT_FORMATS.forEach(f => {
      const allInFmt = allInCol.filter(x => x.format === f.id);
      if (allInFmt.length && allInFmt.every(x => allowedSet.has(x.key))) {
        keys.push(`sigfmt:${colId}:${f.id}`);
        allInFmt.forEach(x => consumed.add(x.key));
      }
    });
  });

  allowed.forEach(x => {
    if (!consumed.has(x.key)) keys.push(x.key);
  });

  return keys.length ? keys : [fallbackKey];
}

function makeEventEntryId() {
  return 'ev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

function getEntrySourceType(item) {
  if (!item) return 'classic_4r';
  if (item.isSignaturePreset || String(item.id || '').startsWith('sig_')) return 'signature';
  if (item.isCustom) return item.is4R ? 'custom_4r' : 'custom_rcpt';
  return item.is4R ? 'classic_4r' : 'classic_rcpt';
}

function buildEventLayoutEntryFromItem(item, opts) {
  const o = opts || {};
  const isSig = !!(item && (item.isSignaturePreset || parseSignatureTemplateId(item.id)));
  const colMeta = item ? getCollectionMeta(item.collection) : getCollectionMeta('existing');
  const defaultName = isSig && item
    ? `${colMeta.name} — ${getFormatMeta(item.format).label}`
    : ((item && (item.shortName || item.name)) || 'Layout');
  return {
    entryId: o.entryId || makeEventEntryId(),
    sourceType: getEntrySourceType(item),
    sourceId: (item && item.id) || 'd',
    customLayoutId: o.customLayoutId || '',
    isDefault: !!o.isDefault,
    format: (item && item.format) || '4x6',
    photoCount: Math.max(1, Number(item && item.count) || 1),
    collection: (item && item.collection) || 'existing',
    name: o.name || defaultName,
    order: Number(o.order) || 0
  };
}

function isEventEntryCustomized(entry) {
  return !!(entry && entry.customLayoutId && config && config.eventCustomLayouts && config.eventCustomLayouts[entry.customLayoutId]);
}

function syncEntryMetaFromCustomLayout(entry, catalog) {
  if (!entry) return entry;
  const hasCustom = isEventEntryCustomized(entry);
  if (hasCustom) {
    const cl = config.eventCustomLayouts[entry.customLayoutId];
    const is4R = cl.size !== 'receipt';
    entry.format = is4R ? (cl.doubleStrip ? '2x6' : (cl.size === '4x6l' ? '4x6l' : '4x6')) : 'receipt';
    const rawCount = Number(cl.photoVariation)
      || (is4R && typeof customLayoutPoseCount === 'function' ? customLayoutPoseCount(cl) : 0)
      || (!is4R && typeof customReceiptPoseCount === 'function' ? customReceiptPoseCount(cl) : 0)
      || entry.photoCount || 1;
    entry.photoCount = Math.max(1, rawCount);
    if (cl.name) entry.name = cl.name;
    return entry;
  }
  if (entry.customLayoutId) entry.customLayoutId = '';
  const list = catalog || getAllCatalogTemplates();
  const is4R = entry.format !== 'receipt';
  const master = list.find(x => x.is4R === is4R && x.id === entry.sourceId) || list.find(x => x.id === entry.sourceId);
  if (master) {
    entry.format = master.format;
    entry.photoCount = master.count;
    entry.collection = master.collection;
    entry.sourceType = getEntrySourceType(master);
  }
  return entry;
}

function normalizeEventLayoutsList(list, fallbackPrimaryItem) {
  const catalog = getAllCatalogTemplates();
  const raw = Array.isArray(list) ? list : [];
  const out = [];
  const seenEntryIds = new Set();
  raw.forEach(entry => {
    if (!entry || !entry.sourceId) return;
    const clone = evtClone(entry);
    if (!clone.entryId || seenEntryIds.has(clone.entryId)) clone.entryId = makeEventEntryId();
    seenEntryIds.add(clone.entryId);
    syncEntryMetaFromCustomLayout(clone, catalog);
    out.push(clone);
  });
  if (!out.length && fallbackPrimaryItem) {
    out.push(buildEventLayoutEntryFromItem(fallbackPrimaryItem, { isDefault: true, order: 0 }));
  }
  let defIdx = out.findIndex(x => x.isDefault);
  if (defIdx < 0 && out.length) defIdx = 0;
  out.forEach((x, idx) => {
    x.isDefault = idx === defIdx;
    x.order = idx;
  });
  return out;
}

function getSelectionBaseKeyForEntry(entry) {
  if (!entry) return '';
  const p = parseSignatureTemplateId(entry.sourceId);
  if (p) return `sigfmt:${p.collection}:${p.format}`;
  return (entry.format === 'receipt' ? 'rcpt:' : '4r:') + entry.sourceId;
}

function syncEventLayoutsFromWizardSelections(draft) {
  if (!draft) return [];
  const catalog = getAllCatalogTemplates();
  const keys = Array.isArray(draft.selectedTemplateKeys) ? draft.selectedTemplateKeys : [];
  const sigCount = Math.min(4, Math.max(1, Number(draft.selectedPhotoCount) || 4));
  const existing = Array.isArray(draft.eventLayouts) ? draft.eventLayouts : [];

  // Keep existing entries if still covered by selectedTemplateKeys (or if customized/default-matched)
  const kept = [];
  const coveredBaseKeys = new Set();
  existing.forEach(entry => {
    const baseKey = getSelectionBaseKeyForEntry(entry);
    const covered = isWizardKeyCovered(keys, baseKey);
    if (covered) {
      kept.push(syncEntryMetaFromCustomLayout(evtClone(entry), catalog));
      coveredBaseKeys.add(baseKey);
    }
  });

  // Add newly selected keys cleanly (avoid dumping 16 variations per Signature collection — 1 hero per format)
  keys.forEach(k => {
    if (k.startsWith('sigcol:')) {
      const colId = k.slice(7);
      EVENT_FORMATS.forEach(fmt => {
        const baseKey = `sigfmt:${colId}:${fmt.id}`;
        if (coveredBaseKeys.has(baseKey)) return;
        const desiredCount = (draft.selectedCollection === colId && draft.selectedFormat === fmt.id) ? sigCount : 4;
        const target = catalog.find(x => x.id === `sig_${colId}_${fmt.id}_${desiredCount}`)
          || catalog.find(x => {
            const p = parseSignatureTemplateId(x.id);
            return p && p.collection === colId && p.format === fmt.id;
          });
        if (target) {
          kept.push(buildEventLayoutEntryFromItem(target));
          coveredBaseKeys.add(baseKey);
        }
      });
    } else if (k.startsWith('sigfmt:')) {
      if (coveredBaseKeys.has(k)) return;
      const rest = k.slice(7);
      const sep = rest.lastIndexOf(':');
      const colId = sep > 0 ? rest.slice(0, sep) : '';
      const fmtId = sep > 0 ? rest.slice(sep + 1) : '';
      const desiredCount = (draft.selectedCollection === colId && draft.selectedFormat === fmtId) ? sigCount : 4;
      const target = catalog.find(x => x.id === `sig_${colId}_${fmtId}_${desiredCount}`)
        || catalog.find(x => {
          const p = parseSignatureTemplateId(x.id);
          return p && p.collection === colId && p.format === fmtId;
        });
      if (target) {
        kept.push(buildEventLayoutEntryFromItem(target));
        coveredBaseKeys.add(k);
      }
    } else {
      if (coveredBaseKeys.has(k)) return;
      const target = catalog.find(x => x.key === k);
      if (target) {
        kept.push(buildEventLayoutEntryFromItem(target));
        coveredBaseKeys.add(k);
      }
    }
  });

  const primary = resolveWizardVariantTemplate(draft) || catalog[0];
  const normalized = normalizeEventLayoutsList(kept, primary);

  // Align default flag with selectedTemplateId / selectedFormat when unambiguous
  if (primary) {
    const sigP = parseSignatureTemplateId(primary.id);
    const matchingIdx = normalized.findIndex(el =>
      el.sourceId === primary.id
      || (sigP && el.collection === sigP.collection && el.format === sigP.format && !el.customLayoutId)
    );
    if (matchingIdx >= 0) {
      normalized.forEach((el, i) => { el.isDefault = (i === matchingIdx); });
    }
  }

  draft.eventLayouts = normalized;
  return normalized;
}

function getWizardDefaultEntry(draft) {
  if (!draft || !Array.isArray(draft.eventLayouts) || !draft.eventLayouts.length) return null;
  return draft.eventLayouts.find(el => el.isDefault) || draft.eventLayouts[0];
}

function getWizardCompatibilityWarnings(draft) {
  const warnings = [];
  if (!draft) return warnings;
  const entries = Array.isArray(draft.eventLayouts) ? draft.eventLayouts : [];
  if (!entries.length) {
    warnings.push('Select at least one layout for your event.');
    return warnings;
  }
  const catalog = getAllCatalogTemplates();
  entries.forEach(entry => {
    if (isEventEntryCustomized(entry)) {
      const cl = config.eventCustomLayouts[entry.customLayoutId];
      const expectedFmt = cl.size === 'receipt' ? 'receipt' : (cl.doubleStrip ? '2x6' : (cl.size === '4x6l' ? '4x6l' : '4x6'));
      if (entry.format && expectedFmt !== entry.format) {
        warnings.push(`"${entry.name}" format (${expectedFmt}) does not match configured print size.`);
      }
      const slots = cl.size === 'receipt'
        ? (typeof customReceiptPoseCount === 'function' ? customReceiptPoseCount(cl) : entry.photoCount)
        : (typeof customLayoutPoseCount === 'function' ? customLayoutPoseCount(cl) : entry.photoCount);
      if (slots < 1) {
        warnings.push(`"${entry.name}" has no photo frames. Add at least 1 photo slot in Layout Studio.`);
      }
    } else {
      const is4R = entry.format !== 'receipt';
      const exists = catalog.some(x => x.is4R === is4R && x.id === entry.sourceId);
      if (!exists) {
        warnings.push(`Layout "${entry.name}" is missing from the template library.`);
      }
    }
  });
  if (draft.guestMode === 'locked' && entries.length > 1) {
    const def = getWizardDefaultEntry(draft);
    warnings.push(`Admin Locked uses only your Default layout ("${def ? def.name : 'Default'}"). Switch to Guest Selection in Step 4 if guests should choose between all ${entries.length} selected layouts.`);
  }
  return warnings;
}

function validateWizardCompatibility(draft) {
  const entries = (draft && Array.isArray(draft.eventLayouts)) ? draft.eventLayouts : [];
  if (!entries.length) return 'Please keep at least one layout selected.';
  const catalog = getAllCatalogTemplates();
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (isEventEntryCustomized(entry)) {
      const cl = config.eventCustomLayouts[entry.customLayoutId];
      if (!cl.originClassicId && (!Array.isArray(cl.items) || !cl.items.some(it => it && it.type === 'slot'))) {
        return `"${entry.name}" has zero photo slots. Add at least 1 photo frame in Edit Design.`;
      }
    } else {
      const is4R = entry.format !== 'receipt';
      if (!catalog.some(x => x.is4R === is4R && x.id === entry.sourceId)) {
        return `Selected layout "${entry.name}" could not be resolved.`;
      }
    }
  }
  return '';
}

function buildWizardDraftFromPreset(mode, id) {
  ensureEventPresetConfigState();
  const catalog = getAllCatalogTemplates();
  const defaultSig = catalog.find(x => x.id === 'sig_sage_botanical_4x6_4')
    || catalog.find(x => x.id === 'd')
    || catalog[0];

  if (mode === 'edit' && id) {
    const existing = config.eventPresets.find(p => p && p.id === id);
    if (!existing) return null;
    if (config.activeEventPresetId === existing.id) {
      commitLiveChangesToActivePreset();
    }
    const base = evtClone(existing.settings || captureCurrentEventSnapshot());
    const chosen = resolveTemplateSummaryFromSettings(base) || defaultSig;
    const chosenMaster = chosen && chosen.isEventCustom && Array.isArray(base.eventLayouts)
      ? (() => {
          const defEl = base.eventLayouts.find(el => el && (el.customLayoutId === chosen.id || el.isDefault));
          return (defEl && catalog.find(x => x.id === defEl.sourceId)) || chosen;
        })()
      : chosen;
    const supportedFmts = getSupportedFormatsForDraftTemplate(chosenMaster || chosen);
    const chosenFmt = supportedFmts.includes(chosen.format) ? chosen.format : supportedFmts[0];
    const supportedCounts = getSupportedCountsForDraftTemplate(chosenMaster || chosen, chosenFmt);
    const chosenCount = supportedCounts.includes(chosen.count) ? chosen.count : supportedCounts[0];

    const allColsOn = EVENT_COLLECTIONS.every(c => !base.enabledCollections || base.enabledCollections[c.id] !== false);
    const derivedKeys = deriveWizardSelectionKeysFromSettings(base, chosenMaster || chosen, catalog);

    const draft = {
      mode: 'edit',
      editingId: existing.id,
      baseSettings: base,
      name: existing.name || '',
      eventDate: existing.eventDate || base.printEventDate || '',
      celebrantName: base.printEventName || '',
      eventTitle: base.eventTitle || existing.name || '',
      printMessage: base.printMessage || '',
      brandEnabled: !!base.brandEnabled,
      brandLogoPlacement: base.brandLogoPlacement || 'auto',
      selectedTemplateId: chosenMaster ? chosenMaster.id : (chosen ? chosen.id : 'd'),
      selectedTemplateIs4R: chosen ? !!chosen.is4R : true,
      selectedCollection: chosen ? chosen.collection : 'sage_botanical',
      selectedFormat: chosenFmt,
      selectedPhotoCount: chosenCount,
      selectedTemplateKeys: derivedKeys,
      eventLayouts: [],
      designModified: false,
      guestModeChanged: false,
      guestMode: base.eventGuestMode === 'locked' ? 'locked' : 'select',
      guestScope: base.guestScope || (allColsOn ? 'all' : 'keep'),
      extraFormats: Object.assign({}, DEFAULT_EVENT_FORMATS, base.enabledFormats || {}),
      gbAudioEnabled: typeof base.guestbookAudioEnabled === 'boolean'
        ? base.guestbookAudioEnabled
        : (base.guestbookEnabled !== false && (!base.guestbookMode || base.guestbookMode === 'both' || base.guestbookMode === 'audio')),
      gbVideoEnabled: typeof base.guestbookVideoEnabled === 'boolean'
        ? base.guestbookVideoEnabled
        : (base.guestbookEnabled !== false && (!base.guestbookMode || base.guestbookMode === 'both' || base.guestbookMode === 'video')),
      gbStandaloneEnabled: base.guestbookStandaloneEnabled !== false,
      gbShowOnWelcome: base.guestbookShowOnWelcome !== false,
      activateOnSave: config.activeEventPresetId === existing.id
    };
    if (Array.isArray(base.eventLayouts) && base.eventLayouts.length) {
      draft.eventLayouts = normalizeEventLayoutsList(base.eventLayouts, chosen);
    } else {
      syncEventLayoutsFromWizardSelections(draft);
    }
    return draft;
  }

  // Create mode: starts clean with friendly defaults
  const base = captureCurrentEventSnapshot();
  base.captureSoundOverrideEnabled = false;
  base.captureSoundOverride = null;
  const defSig = defaultSig ? parseSignatureTemplateId(defaultSig.id) : null;
  const initKey = defSig ? `sigcol:${defSig.collection}` : (defaultSig ? defaultSig.key : '4r:d');
  const draft = {
    mode: 'create',
    editingId: '',
    baseSettings: base,
    name: '',
    eventDate: '',
    celebrantName: '',
    eventTitle: '',
    printMessage: '',
    brandEnabled: !!base.brandEnabled,
    brandLogoPlacement: base.brandLogoPlacement || 'auto',
    selectedTemplateId: defaultSig ? defaultSig.id : 'd',
    selectedTemplateIs4R: defaultSig ? !!defaultSig.is4R : true,
    selectedCollection: defaultSig ? defaultSig.collection : 'sage_botanical',
    selectedFormat: defaultSig ? defaultSig.format : '4x6',
    selectedPhotoCount: defaultSig ? defaultSig.count : 4,
    selectedTemplateKeys: [initKey],
    eventLayouts: [],
    designModified: false,
    guestModeChanged: false,
    guestMode: 'select',
    guestScope: 'selected',
    extraFormats: { '4x6': true, '4x6l': true, '2x6': true, receipt: true },
    gbAudioEnabled: base.guestbookAudioEnabled !== false,
    gbVideoEnabled: base.guestbookVideoEnabled !== false,
    gbStandaloneEnabled: base.guestbookStandaloneEnabled !== false,
    gbShowOnWelcome: base.guestbookShowOnWelcome !== false,
    activateOnSave: true
  };
  syncEventLayoutsFromWizardSelections(draft);
  return draft;
}

function openEventWizard(mode, id, initialStep) {
  const draft = buildWizardDraftFromPreset(mode === 'edit' ? 'edit' : 'create', id);
  if (!draft) return;
  evtWizardDraft = draft;
  evtUiEditingId = draft.editingId;
  evtUiView = 'wizard';
  evtWizardStep = Math.max(1, Math.min(5, Number(initialStep) || 1));
  evtWizardDesignCollection = getWizardTemplatePickerCollection(draft.selectedTemplateId);
  evtWizardFormatFilter = 'all';
  evtWizardDesignSearch = '';
  evtWizardError = '';
  evtWizardShowBrandingExtras = !!(draft.printMessage || draft.brandEnabled);
  evtWizardShowGuestExtraFormats = false;
  evtUiConfirmDeleteId = '';
  renderEventPresetsAdmin();
  const root = document.getElementById('event-preset-manager-root');
  if (root && typeof root.scrollIntoView === 'function') {
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function cancelEventWizard() {
  evtWizardDraft = null;
  evtUiEditingId = '';
  evtUiView = 'dashboard';
  evtWizardStep = 1;
  evtWizardError = '';
  pruneUnusedEventCustomLayouts();
  renderEventPresetsAdmin();
}

function evtWizardSetStep(stepNum) {
  if (!evtWizardDraft) return;
  const target = Math.max(1, Math.min(5, Number(stepNum) || 1));
  if (target > evtWizardStep && evtWizardStep === 1) {
    if (!String(evtWizardDraft.name || '').trim()) {
      evtWizardError = 'Please enter an event name before continuing.';
      renderEventPresetsAdmin();
      const inp = document.getElementById('evt-wiz-name');
      if (inp) inp.focus();
      return;
    }
  }
  evtWizardError = '';
  evtWizardStep = target;
  renderEventPresetsAdmin();
}

function evtWizardField(field, value) {
  if (!evtWizardDraft) return;
  if (field === 'brandEnabled' || field === 'activateOnSave') {
    evtWizardDraft[field] = !!value;
  } else {
    evtWizardDraft[field] = String(value == null ? '' : value);
  }
  if (field === 'name' && evtWizardError && evtWizardDraft.name.trim()) {
    evtWizardError = '';
    const errEl = document.getElementById('evt-wiz-error');
    if (errEl) errEl.textContent = '';
  }
  if (field === 'brandEnabled') {
    renderEventPresetsAdmin();
  }
}

function evtWizardToggleBrandingExtras() {
  evtWizardShowBrandingExtras = !evtWizardShowBrandingExtras;
  renderEventPresetsAdmin();
}

function evtWizardSetDesignCollection(colId) {
  evtWizardDesignCollection = colId || 'all';
  renderEventPresetsAdmin();
}

function evtWizardSetFormatFilter(fmtId) {
  evtWizardFormatFilter = fmtId || 'all';
  renderEventPresetsAdmin();
}

function evtWizardSetDesignSearch(val) {
  evtWizardDesignSearch = String(val || '').trim().toLowerCase();
  renderEvtWizardDesignGridOnly();
}

function setWizardPrimaryTemplate(item) {
  if (!evtWizardDraft || !item) return;
  evtWizardDraft.selectedTemplateId = item.id;
  evtWizardDraft.selectedTemplateIs4R = !!item.is4R;
  evtWizardDraft.selectedCollection = item.collection;
  const supportedFmts = getSupportedFormatsForDraftTemplate(item);
  evtWizardDraft.selectedFormat = supportedFmts.includes(item.format) ? item.format : supportedFmts[0];
  const supportedCounts = getSupportedCountsForDraftTemplate(item, evtWizardDraft.selectedFormat);
  evtWizardDraft.selectedPhotoCount = supportedCounts.includes(item.count) ? item.count : supportedCounts[0];
}

function evtWizardMakeDefaultTemplate(is4R, id) {
  if (!evtWizardDraft) return;
  const catalog = getAllCatalogTemplates();
  const item = catalog.find(x => x.is4R === !!is4R && x.id === id);
  if (!item) return;
  const cardKey = getWizardCardSelectionKey(item, evtWizardDesignCollection, evtWizardDesignSearch);
  if (!Array.isArray(evtWizardDraft.selectedTemplateKeys)) {
    evtWizardDraft.selectedTemplateKeys = [];
  }
  if (!isWizardKeyCovered(evtWizardDraft.selectedTemplateKeys, cardKey)) {
    evtWizardDraft.selectedTemplateKeys.push(cardKey);
  }
  setWizardPrimaryTemplate(item);
  syncEventLayoutsFromWizardSelections(evtWizardDraft);
  evtWizardDraft.designModified = true;
  if (evtWizardDraft.guestMode !== 'locked') {
    evtWizardDraft.guestScope = 'selected';
  }
  renderEventPresetsAdmin();
}

function compactWizardSelectionKeys(keys) {
  let out = Array.from(new Set(Array.isArray(keys) ? keys : []));
  const sigCols = EVENT_COLLECTIONS.map(c => c.id).filter(id => id !== 'existing');
  sigCols.forEach(colId => {
    const colKey = `sigcol:${colId}`;
    const allFmtKeys = EVENT_FORMATS.map(f => `sigfmt:${colId}:${f.id}`);
    if (out.includes(colKey) || allFmtKeys.every(k => out.includes(k))) {
      out = out.filter(k => {
        if (allFmtKeys.includes(k)) return false;
        if (k.startsWith('4r:sig_') || k.startsWith('rcpt:sig_')) {
          const p = parseSignatureTemplateId(k.slice(k.indexOf(':') + 1));
          return !(p && p.collection === colId);
        }
        return true;
      });
      if (!out.includes(colKey)) out.push(colKey);
    }
  });
  return out;
}

function evtWizardSelectTemplate(is4R, id, explicitKey) {
  if (!evtWizardDraft) return;
  const catalog = getAllCatalogTemplates();
  const item = catalog.find(x => x.is4R === !!is4R && x.id === id);
  if (!item) return;

  if (!Array.isArray(evtWizardDraft.selectedTemplateKeys)) {
    evtWizardDraft.selectedTemplateKeys = [];
  }
  const keys = evtWizardDraft.selectedTemplateKeys;
  const selKey = explicitKey || getWizardCardSelectionKey(item, evtWizardDesignCollection, evtWizardDesignSearch);
  const idx = keys.indexOf(selKey);

  // If clicking a single format inside a whole-selected Signature collection, unpack to the other 3 formats
  if (idx === -1 && selKey.startsWith('sigfmt:')) {
    const rest = selKey.slice(7);
    const sep = rest.lastIndexOf(':');
    const colId = sep > 0 ? rest.slice(0, sep) : '';
    const fmtId = sep > 0 ? rest.slice(sep + 1) : '';
    const colKey = `sigcol:${colId}`;
    const colIdx = keys.indexOf(colKey);
    if (colIdx !== -1) {
      keys.splice(colIdx, 1);
      EVENT_FORMATS.forEach(f => {
        if (f.id !== fmtId) {
          const otherKey = `sigfmt:${colId}:${f.id}`;
          if (!keys.includes(otherKey)) keys.push(otherKey);
        }
      });
    } else {
      keys.push(selKey);
    }
  } else if (idx !== -1) {
    // Deselect if more than 1 design remains
    if (keys.length > 1) {
      keys.splice(idx, 1);
    } else {
      if (typeof showToast === 'function') showToast('Keep at least one design selected.');
      return;
    }
  } else {
    evtWizardDraft.selectedTemplateKeys.push(selKey);
  }

  evtWizardDraft.selectedTemplateKeys = compactWizardSelectionKeys(evtWizardDraft.selectedTemplateKeys);

  // Keep primary/default design valid and aligned with current selection
  const finalKeys = evtWizardDraft.selectedTemplateKeys;
  const currentPrimary = catalog.find(x => x.is4R === !!evtWizardDraft.selectedTemplateIs4R && x.id === evtWizardDraft.selectedTemplateId);
  const currentPrimaryCovered = currentPrimary && isWizardKeyCovered(finalKeys, currentPrimary.key);
  if (!currentPrimaryCovered) {
    const firstExpanded = expandWizardSelectionKey(finalKeys[0], catalog);
    const nextPrimary = firstExpanded.find(x => x.format === '4x6' && x.count === 4) || firstExpanded[0] || item;
    setWizardPrimaryTemplate(nextPrimary);
  }

  syncEventLayoutsFromWizardSelections(evtWizardDraft);
  evtWizardDraft.designModified = true;
  if (evtWizardDraft.guestMode !== 'locked') {
    evtWizardDraft.guestScope = 'selected';
  }
  if (evtWizardDraft.mode === 'create' || evtWizardDraft.guestScope === 'keep') {
    evtWizardDraft.extraFormats = Object.assign({}, DEFAULT_EVENT_FORMATS);
  }
  renderEventPresetsAdmin();
}

function evtWizardSelectAllVisible() {
  if (!evtWizardDraft) return;
  const visible = getWizardFilteredTemplates();
  if (!visible.length) return;
  if (!Array.isArray(evtWizardDraft.selectedTemplateKeys)) {
    evtWizardDraft.selectedTemplateKeys = [];
  }
  visible.forEach(item => {
    const selKey = getWizardCardSelectionKey(item, evtWizardDesignCollection, evtWizardDesignSearch);
    if (!isWizardKeyCovered(evtWizardDraft.selectedTemplateKeys, selKey)) {
      evtWizardDraft.selectedTemplateKeys.push(selKey);
    }
  });
  evtWizardDraft.selectedTemplateKeys = compactWizardSelectionKeys(evtWizardDraft.selectedTemplateKeys);
  syncEventLayoutsFromWizardSelections(evtWizardDraft);
  evtWizardDraft.designModified = true;
  if (evtWizardDraft.guestMode !== 'locked') {
    evtWizardDraft.guestScope = 'selected';
  }
  renderEventPresetsAdmin();
}

function evtWizardClearExtraSelections() {
  if (!evtWizardDraft) return;
  const defEntry = getWizardDefaultEntry(evtWizardDraft);
  const resolved = resolveWizardVariantTemplate(evtWizardDraft);
  if (defEntry) {
    evtWizardDraft.eventLayouts = [Object.assign({}, defEntry, { isDefault: true, order: 0 })];
    const sig = parseSignatureTemplateId(defEntry.sourceId);
    const keepKey = sig ? `sigcol:${sig.collection}` : ((defEntry.format === 'receipt' ? 'rcpt:' : '4r:') + defEntry.sourceId);
    evtWizardDraft.selectedTemplateKeys = [keepKey];
  } else if (resolved) {
    const sig = parseSignatureTemplateId(resolved.id);
    const keepKey = sig ? `sigcol:${sig.collection}` : resolved.key;
    evtWizardDraft.selectedTemplateKeys = [keepKey];
    syncEventLayoutsFromWizardSelections(evtWizardDraft);
  }
  evtWizardDraft.designModified = true;
  if (evtWizardDraft.guestMode !== 'locked') {
    evtWizardDraft.guestScope = 'selected';
  }
  renderEventPresetsAdmin();
}

function evtWizardMoveEntry(entryId, delta) {
  if (!evtWizardDraft || !Array.isArray(evtWizardDraft.eventLayouts)) return;
  const arr = evtWizardDraft.eventLayouts;
  const idx = arr.findIndex(x => x && x.entryId === entryId);
  const target = idx + (Number(delta) || 0);
  if (idx < 0 || target < 0 || target >= arr.length) return;
  const item = arr.splice(idx, 1)[0];
  arr.splice(target, 0, item);
  arr.forEach((el, i) => { el.order = i; });
  evtWizardDraft.designModified = true;
  renderEventPresetsAdmin();
}

function evtWizardSetDefaultEntry(entryId) {
  if (!evtWizardDraft || !Array.isArray(evtWizardDraft.eventLayouts)) return;
  const target = evtWizardDraft.eventLayouts.find(x => x && x.entryId === entryId);
  if (!target) return;
  evtWizardDraft.eventLayouts.forEach(el => { el.isDefault = (el.entryId === entryId); });
  evtWizardDraft.selectedTemplateId = target.sourceId;
  evtWizardDraft.selectedTemplateIs4R = target.format !== 'receipt';
  evtWizardDraft.selectedCollection = target.collection || 'existing';
  evtWizardDraft.selectedFormat = target.format;
  evtWizardDraft.selectedPhotoCount = target.photoCount;
  evtWizardDraft.designModified = true;
  renderEventPresetsAdmin();
}

function evtWizardSetEntryPhotoCount(entryId, count) {
  if (!evtWizardDraft || !Array.isArray(evtWizardDraft.eventLayouts)) return;
  const entry = evtWizardDraft.eventLayouts.find(x => x && x.entryId === entryId);
  if (!entry) return;
  if (isEventEntryCustomized(entry)) {
    if (typeof showToast === 'function') showToast('Reset to original or edit photo frames inside Edit Design.');
    return;
  }
  const p = parseSignatureTemplateId(entry.sourceId);
  if (!p) {
    if (typeof showToast === 'function') showToast('This classic layout uses a fixed photo count.');
    return;
  }
  const n = Math.max(1, Math.min(4, Number(count) || 4));
  const nextId = `sig_${p.collection}_${p.format}_${n}`;
  const master = getAllCatalogTemplates().find(x => x.id === nextId);
  if (!master) return;
  entry.sourceId = master.id;
  entry.photoCount = n;
  entry.name = `${getCollectionMeta(master.collection).name} — ${getFormatMeta(master.format).label}`;
  if (entry.isDefault) {
    evtWizardDraft.selectedTemplateId = master.id;
    evtWizardDraft.selectedTemplateIs4R = !!master.is4R;
    evtWizardDraft.selectedFormat = master.format;
    evtWizardDraft.selectedPhotoCount = n;
  }
  evtWizardDraft.designModified = true;
  renderEventPresetsAdmin();
}

function evtWizardCreateClonedCustomLayoutForEntry(srcEntry) {
  ensureEventPresetConfigState();
  const newId = 'evlay_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  if (typeof builderCreateEventDraftFromSource === 'function') {
    const cloned = builderCreateEventDraftFromSource(srcEntry, { preserveId: newId });
    if (cloned) {
      const bg = cloned.bgImageData || '';
      const toSave = evtClone(cloned);
      delete toSave.bgImageData;
      config.eventCustomLayouts[newId] = toSave;
      if (bg) config.layoutDesigns4R[newId] = bg;
      return { customLayoutId: newId, layout: toSave };
    }
  }
  // Minimal fallback when layout-builder.js isn't loaded
  const srcCustom = (srcEntry.customLayoutId && config.eventCustomLayouts[srcEntry.customLayoutId])
    ? evtClone(config.eventCustomLayouts[srcEntry.customLayoutId])
    : null;
  if (srcCustom) {
    srcCustom.id = newId;
    srcCustom.isEventCustom = true;
    srcCustom.name = (srcEntry.name || srcCustom.name || 'Layout') + ' (Copy)';
    config.eventCustomLayouts[newId] = srcCustom;
    if (config.layoutDesigns4R[srcEntry.customLayoutId]) {
      config.layoutDesigns4R[newId] = config.layoutDesigns4R[srcEntry.customLayoutId];
    }
    return { customLayoutId: newId, layout: srcCustom };
  }
  const sigDraft = (typeof getSignatureLayoutDraft === 'function' && String(srcEntry.sourceId || '').startsWith('sig_'))
    ? evtClone(getSignatureLayoutDraft(srcEntry.sourceId))
    : null;
  if (sigDraft) {
    sigDraft.id = newId;
    sigDraft.originSignatureId = srcEntry.sourceId;
    sigDraft.isEventCustom = true;
    delete sigDraft.isSignaturePreset;
    sigDraft.name = (srcEntry.name || sigDraft.name || 'Layout') + ' (Copy)';
    config.eventCustomLayouts[newId] = sigDraft;
    return { customLayoutId: newId, layout: sigDraft };
  }
  const isRcpt = srcEntry.format === 'receipt';
  const fallbackObj = {
    id: newId,
    name: (srcEntry.name || 'Layout') + ' (Copy)',
    size: isRcpt ? 'receipt' : (srcEntry.format === '4x6l' ? '4x6l' : '4x6'),
    doubleStrip: srcEntry.format === '2x6',
    photoVariation: srcEntry.photoCount || 3,
    originClassicId: srcEntry.sourceId,
    isEventCustom: true,
    items: []
  };
  config.eventCustomLayouts[newId] = fallbackObj;
  return { customLayoutId: newId, layout: fallbackObj };
}

function evtWizardDuplicateEntry(entryId) {
  if (!evtWizardDraft || !Array.isArray(evtWizardDraft.eventLayouts)) return null;
  const idx = evtWizardDraft.eventLayouts.findIndex(x => x && x.entryId === entryId);
  if (idx < 0) return null;
  const src = evtWizardDraft.eventLayouts[idx];
  const created = evtWizardCreateClonedCustomLayoutForEntry(src);
  const nextName = (created.layout && created.layout.name) || ((src.name || 'Layout') + ' (Copy)');
  if (created.layout) created.layout.name = nextName;
  const dup = {
    entryId: makeEventEntryId(),
    sourceType: src.sourceType,
    sourceId: src.sourceId,
    customLayoutId: created.customLayoutId,
    isDefault: false,
    format: src.format,
    photoCount: src.photoCount,
    collection: src.collection,
    name: nextName,
    order: idx + 1
  };
  evtWizardDraft.eventLayouts.splice(idx + 1, 0, dup);
  evtWizardDraft.eventLayouts.forEach((el, i) => { el.order = i; });
  evtWizardDraft.designModified = true;
  if (evtWizardDraft.guestMode !== 'locked') evtWizardDraft.guestScope = 'selected';
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') showToast(`Duplicated "${src.name}" as an independent customized copy.`);
  return dup;
}

function evtWizardResetEntryCustomization(entryId) {
  if (!evtWizardDraft || !Array.isArray(evtWizardDraft.eventLayouts)) return;
  const entry = evtWizardDraft.eventLayouts.find(x => x && x.entryId === entryId);
  if (!entry || !entry.customLayoutId) return;
  const oldId = entry.customLayoutId;
  entry.customLayoutId = '';
  const catalog = getAllCatalogTemplates();
  const is4R = entry.format !== 'receipt';
  const master = catalog.find(x => x.is4R === is4R && x.id === entry.sourceId) || catalog.find(x => x.id === entry.sourceId);
  if (master) {
    entry.format = master.format;
    entry.photoCount = master.count;
    entry.collection = master.collection;
    const colMeta = getCollectionMeta(master.collection);
    entry.name = master.isSignaturePreset ? `${colMeta.name} — ${getFormatMeta(master.format).label}` : (master.shortName || master.name);
  }
  if (entry.isDefault) {
    evtWizardDraft.selectedTemplateId = entry.sourceId;
    evtWizardDraft.selectedTemplateIs4R = entry.format !== 'receipt';
    evtWizardDraft.selectedFormat = entry.format;
    evtWizardDraft.selectedPhotoCount = entry.photoCount;
  }
  pruneUnusedEventCustomLayouts();
  invalidateEventGalleryCaches();
  evtWizardDraft.designModified = true;
  renderEventPresetsAdmin();
  if (typeof showToast === 'function' && oldId) showToast(`Reset "${entry.name}" to original design.`);
}

function evtWizardRemoveEntry(entryId) {
  if (!evtWizardDraft || !Array.isArray(evtWizardDraft.eventLayouts)) return;
  if (evtWizardDraft.eventLayouts.length <= 1) {
    if (typeof showToast === 'function') showToast('Keep at least one layout selected.');
    return;
  }
  const idx = evtWizardDraft.eventLayouts.findIndex(x => x && x.entryId === entryId);
  if (idx < 0) return;
  const removed = evtWizardDraft.eventLayouts.splice(idx, 1)[0];
  if (removed.isDefault && evtWizardDraft.eventLayouts.length) {
    evtWizardDraft.eventLayouts[0].isDefault = true;
    const nxt = evtWizardDraft.eventLayouts[0];
    evtWizardDraft.selectedTemplateId = nxt.sourceId;
    evtWizardDraft.selectedTemplateIs4R = nxt.format !== 'receipt';
    evtWizardDraft.selectedCollection = nxt.collection || 'existing';
    evtWizardDraft.selectedFormat = nxt.format;
    evtWizardDraft.selectedPhotoCount = nxt.photoCount;
  }
  evtWizardDraft.eventLayouts.forEach((el, i) => { el.order = i; });

  // Keep selectedTemplateKeys consistent if no remaining entry uses the removed key
  const stillUsesBase = evtWizardDraft.eventLayouts.some(el => getSelectionBaseKeyForEntry(el) === getSelectionBaseKeyForEntry(removed));
  if (!stillUsesBase && Array.isArray(evtWizardDraft.selectedTemplateKeys)) {
    const baseKey = getSelectionBaseKeyForEntry(removed);
    const sig = parseSignatureTemplateId(removed.sourceId);
    if (sig && evtWizardDraft.selectedTemplateKeys.includes(`sigcol:${sig.collection}`)) {
      const colIdx = evtWizardDraft.selectedTemplateKeys.indexOf(`sigcol:${sig.collection}`);
      evtWizardDraft.selectedTemplateKeys.splice(colIdx, 1);
      EVENT_FORMATS.forEach(f => {
        if (f.id !== sig.format) {
          evtWizardDraft.selectedTemplateKeys.push(`sigfmt:${sig.collection}:${f.id}`);
        }
      });
    } else {
      evtWizardDraft.selectedTemplateKeys = evtWizardDraft.selectedTemplateKeys.filter(k => k !== baseKey);
    }
    if (!evtWizardDraft.selectedTemplateKeys.length && evtWizardDraft.eventLayouts.length) {
      evtWizardDraft.selectedTemplateKeys.push(getSelectionBaseKeyForEntry(evtWizardDraft.eventLayouts[0]));
    }
  }
  pruneUnusedEventCustomLayouts();
  evtWizardDraft.designModified = true;
  if (evtWizardDraft.guestMode !== 'locked') evtWizardDraft.guestScope = 'selected';
  renderEventPresetsAdmin();
}

function evtWizardEditEntryDesign(entryId) {
  if (!evtWizardDraft || !Array.isArray(evtWizardDraft.eventLayouts)) return false;
  const entry = evtWizardDraft.eventLayouts.find(x => x && x.entryId === entryId);
  if (!entry) return false;
  if (typeof builderOpenForEvent !== 'function') {
    if (typeof showToast === 'function') showToast('Layout Studio is not loaded.');
    return false;
  }
  builderOpenForEvent({
    presetId: evtWizardDraft.editingId || '',
    presetName: evtWizardDraft.name || 'New Event',
    entry,
    onSave: (savedCopy) => {
      if (!savedCopy || !savedCopy.id) return;
      entry.customLayoutId = savedCopy.id;
      syncEntryMetaFromCustomLayout(entry);
      if (entry.isDefault) {
        evtWizardDraft.selectedFormat = entry.format;
        evtWizardDraft.selectedPhotoCount = entry.photoCount;
      }
      evtWizardDraft.designModified = true;
      evtUiView = 'wizard';
      invalidateEventGalleryCaches();
    },
    onCancel: () => {
      evtUiView = 'wizard';
    }
  });
  return true;
}

function openDashboardPresetEntryEdit(presetId, entryId) {
  ensureEventPresetConfigState();
  const preset = config.eventPresets.find(p => p && p.id === presetId);
  if (!preset || !preset.settings) return false;
  if (!Array.isArray(preset.settings.eventLayouts) || !preset.settings.eventLayouts.length) {
    const chosen = resolveTemplateSummaryFromSettings(preset.settings);
    if (chosen) {
      preset.settings.eventLayouts = [buildEventLayoutEntryFromItem(chosen, { isDefault: true, order: 0 })];
    }
  }
  const entry = (preset.settings.eventLayouts || []).find(e => e && (entryId ? e.entryId === entryId : e.isDefault))
    || (preset.settings.eventLayouts && preset.settings.eventLayouts[0]);
  if (!entry || typeof builderOpenForEvent !== 'function') return false;
  builderOpenForEvent({
    presetId: preset.id,
    presetName: preset.name,
    entry,
    onSave: (savedCopy) => {
      if (!savedCopy || !savedCopy.id) return;
      entry.customLayoutId = savedCopy.id;
      syncEntryMetaFromCustomLayout(entry);
      if (entry.isDefault) {
        if (entry.format === 'receipt') {
          preset.settings.eventDefaultReceiptLayout = savedCopy.id;
          preset.settings.printMode = 'thermal';
        } else {
          preset.settings.photo4rStyle = savedCopy.id;
          preset.settings.printMode = 'photo4r';
        }
        preset.settings.eventDefaultFormat = entry.format;
        preset.settings.eventDefaultPhotoCount = entry.photoCount;
      }
      preset.updatedAt = new Date().toISOString();
      if (config.activeEventPresetId === preset.id) {
        applyEventSnapshot(preset.settings, { silent: false });
      } else if (typeof saveConfig === 'function') {
        saveConfig();
      }
      invalidateEventGalleryCaches();
    }
  });
  return true;
}

function evtWizardSelectFormat(fmtId) {
  if (!evtWizardDraft) return;
  const defEntry = getWizardDefaultEntry(evtWizardDraft);
  if (defEntry && isEventEntryCustomized(defEntry)) {
    if (typeof showToast === 'function') showToast('Reset this customized layout to original before switching dimensions.');
    return;
  }
  const baseItem = resolveWizardVariantTemplate(evtWizardDraft);
  const supported = getSupportedFormatsForDraftTemplate(baseItem);
  if (!supported.includes(fmtId)) return;
  evtWizardDraft.selectedFormat = fmtId;
  const counts = getSupportedCountsForDraftTemplate(baseItem, fmtId);
  if (!counts.includes(evtWizardDraft.selectedPhotoCount)) {
    evtWizardDraft.selectedPhotoCount = counts[0];
  }
  const resolved = resolveWizardVariantTemplate(evtWizardDraft);
  if (resolved) {
    evtWizardDraft.selectedTemplateId = resolved.id;
    evtWizardDraft.selectedTemplateIs4R = resolved.is4R;
    if (defEntry && parseSignatureTemplateId(defEntry.sourceId)) {
      defEntry.sourceId = resolved.id;
      defEntry.format = resolved.format;
      defEntry.photoCount = resolved.count;
      defEntry.name = `${getCollectionMeta(resolved.collection).name} — ${getFormatMeta(resolved.format).label}`;
    }
  }
  evtWizardDraft.designModified = true;
  renderEventPresetsAdmin();
}

function evtWizardSelectPhotoCount(count) {
  if (!evtWizardDraft) return;
  const defEntry = getWizardDefaultEntry(evtWizardDraft);
  if (defEntry && isEventEntryCustomized(defEntry)) {
    if (typeof showToast === 'function') showToast('Reset to original or adjust photo frames inside Edit Design.');
    return;
  }
  const n = Number(count);
  const baseItem = resolveWizardVariantTemplate(evtWizardDraft);
  const counts = getSupportedCountsForDraftTemplate(baseItem, evtWizardDraft.selectedFormat);
  if (!counts.includes(n)) return;
  evtWizardDraft.selectedPhotoCount = n;
  const resolved = resolveWizardVariantTemplate(evtWizardDraft);
  if (resolved) {
    evtWizardDraft.selectedTemplateId = resolved.id;
    evtWizardDraft.selectedTemplateIs4R = resolved.is4R;
    if (defEntry && parseSignatureTemplateId(defEntry.sourceId)) {
      defEntry.sourceId = resolved.id;
      defEntry.format = resolved.format;
      defEntry.photoCount = n;
      defEntry.name = `${getCollectionMeta(resolved.collection).name} — ${getFormatMeta(resolved.format).label}`;
    }
  }
  evtWizardDraft.designModified = true;
  renderEventPresetsAdmin();
}

function evtWizardSetGuestMode(mode) {
  if (!evtWizardDraft) return;
  const next = mode === 'locked' ? 'locked' : 'select';
  if (evtWizardDraft.guestMode !== next) {
    evtWizardDraft.guestModeChanged = true;
  }
  evtWizardDraft.guestMode = next;
  renderEventPresetsAdmin();
}

function evtWizardSetGuestScope(scope) {
  if (!evtWizardDraft) return;
  evtWizardDraft.guestScope = scope;
  renderEventPresetsAdmin();
}

function evtWizardToggleExtraFormat(fmtId, checked) {
  if (!evtWizardDraft) return;
  if (!evtWizardDraft.extraFormats) evtWizardDraft.extraFormats = Object.assign({}, DEFAULT_EVENT_FORMATS);
  evtWizardDraft.extraFormats[fmtId] = !!checked;
  // Always keep the selected default format enabled
  evtWizardDraft.extraFormats[evtWizardDraft.selectedFormat] = true;
  evtWizardDraft.designModified = true;
  renderEventPresetsAdmin();
}

function evtWizardToggleExtraFormatsDisclosure() {
  evtWizardShowGuestExtraFormats = !evtWizardShowGuestExtraFormats;
  renderEventPresetsAdmin();
}

function evtWizardToggleGuestbook(key, checked) {
  if (!evtWizardDraft) return;
  const allowed = ['gbAudioEnabled', 'gbVideoEnabled', 'gbStandaloneEnabled', 'gbShowOnWelcome'];
  if (!allowed.includes(key)) return;
  evtWizardDraft[key] = !!checked;
  renderEventPresetsAdmin();
}

function buildSettingsFromWizardDraft(draft) {
  const settings = evtClone(draft.baseSettings || captureCurrentEventSnapshot());
  const cleanName = String(draft.name || '').trim();
  const cleanDate = String(draft.eventDate || '').trim();
  const cleanCelebrant = String(draft.celebrantName || '').trim();
  const cleanTitle = String(draft.eventTitle || '').trim() || cleanName;
  const cleanMsg = String(draft.printMessage || '').trim();

  settings.eventTitle = cleanTitle;
  settings.printEventName = cleanCelebrant || cleanName;
  settings.printEventDate = cleanDate;
  settings.printMessage = cleanMsg;
  settings.brandEnabled = !!draft.brandEnabled;
  settings.brandLogoPlacement = draft.brandLogoPlacement || 'auto';
  settings.eventGuestMode = draft.guestMode === 'locked' ? 'locked' : 'select';
  settings.guestScope = draft.guestScope || 'selected';

  const gbA = draft.gbAudioEnabled !== false;
  const gbV = draft.gbVideoEnabled !== false;
  settings.guestbookAudioEnabled = gbA;
  settings.guestbookVideoEnabled = gbV;
  settings.guestbookStandaloneEnabled = draft.gbStandaloneEnabled !== false;
  settings.guestbookShowOnWelcome = draft.gbShowOnWelcome !== false;
  settings.guestbookEnabled = gbA || gbV;
  settings.guestbookMode = (gbA && gbV) ? 'both' : (gbV ? 'video' : (gbA ? 'audio' : 'both'));

  const resolved = resolveWizardVariantTemplate(draft);
  const catalog = getAllCatalogTemplates();
  const normalizedLayouts = normalizeEventLayoutsList(draft.eventLayouts, resolved || catalog[0]);
  settings.eventLayouts = evtClone(normalizedLayouts);

  const defEntry = normalizedLayouts.find(el => el.isDefault) || normalizedLayouts[0] || null;
  if (defEntry && isEventEntryCustomized(defEntry)) {
    settings.eventDefaultFormat = defEntry.format;
    settings.eventDefaultPhotoCount = defEntry.photoCount;
    if (defEntry.format !== 'receipt') {
      settings.photo4rStyle = defEntry.customLayoutId;
      settings.printMode = 'photo4r';
    } else {
      settings.eventDefaultReceiptLayout = defEntry.customLayoutId;
      settings.printMode = 'thermal';
    }
  } else if (resolved) {
    settings.eventDefaultFormat = resolved.format;
    settings.eventDefaultPhotoCount = resolved.count;
    if (resolved.is4R) {
      settings.photo4rStyle = resolved.id;
      settings.printMode = 'photo4r';
    } else {
      settings.eventDefaultReceiptLayout = resolved.id;
      settings.printMode = 'thermal';
    }
  }

  const anyCustomizedInTray = normalizedLayouts.some(el => isEventEntryCustomized(el));

  // Only overwrite approved format/count/collection pools when creating or when design/scope/mode was changed
  if (draft.mode === 'create' || draft.designModified || draft.guestModeChanged || draft.guestScope !== 'keep' || anyCustomizedInTray) {
    if (draft.guestMode === 'locked' && (defEntry || resolved)) {
      const targetFmt = defEntry ? defEntry.format : resolved.format;
      const targetCount = defEntry ? defEntry.photoCount : resolved.count;
      const targetCol = defEntry ? defEntry.collection : resolved.collection;
      const targetIs4R = targetFmt !== 'receipt';
      const targetRuntimeId = defEntry ? (defEntry.customLayoutId || defEntry.sourceId) : resolved.id;

      settings.enabledFormats = {
        '4x6': targetFmt === '4x6',
        '4x6l': targetFmt === '4x6l',
        '2x6': targetFmt === '2x6',
        receipt: targetFmt === 'receipt'
      };
      settings.enabledPhotoCounts = {
        '1': targetCount === 1,
        '2': targetCount === 2,
        '3': targetCount === 3,
        '4': targetCount === 4
      };
      const nextCols = {};
      EVENT_COLLECTIONS.forEach(c => { nextCols[c.id] = (c.id === targetCol); });
      settings.enabledCollections = nextCols;
      const { next4R: locked4R, nextRcpt: lockedRcpt } = buildAllEnabledTemplateMaps();
      Object.keys(locked4R).forEach(k => { locked4R[k] = targetIs4R && k === targetRuntimeId; });
      Object.keys(lockedRcpt).forEach(k => { lockedRcpt[k] = !targetIs4R && k === targetRuntimeId; });
      if (targetIs4R) locked4R[targetRuntimeId] = true;
      else lockedRcpt[targetRuntimeId] = true;
      settings.enabled4RTemplates = locked4R;
      settings.enabledLayouts = lockedRcpt;
      settings.enableColorPhoto = targetIs4R;
      settings.enableReceiptStrip = !targetIs4R;
    } else {
      // Guest Selection mode
      if (draft.guestScope === 'selected') {
        const expanded = getWizardExpandedSelectedTemplates(draft);
        const allow4R = new Set(expanded.filter(x => x.is4R).map(x => x.id));
        const allowRcpt = new Set(expanded.filter(x => !x.is4R).map(x => x.id));
        const nextCols = {};
        EVENT_COLLECTIONS.forEach(c => { nextCols[c.id] = false; });
        const nextFmts = { '4x6': false, '4x6l': false, '2x6': false, receipt: false };
        const nextCounts = { '1': false, '2': false, '3': false, '4': false };
        let has5Plus = false;

        expanded.forEach(it => {
          nextCols[it.collection] = true;
          nextFmts[it.format] = true;
          if (it.count >= 1 && it.count <= 4) nextCounts[String(it.count)] = true;
          else if (it.count > 4) has5Plus = true;
        });

        normalizedLayouts.forEach(el => {
          const is4R = el.format !== 'receipt';
          const runtimeId = isEventEntryCustomized(el) ? el.customLayoutId : el.sourceId;
          if (is4R) allow4R.add(runtimeId);
          else allowRcpt.add(runtimeId);
          if (el.collection) nextCols[el.collection] = true;
          if (el.format) nextFmts[el.format] = true;
          if (el.photoCount >= 1 && el.photoCount <= 4) nextCounts[String(el.photoCount)] = true;
          else if (el.photoCount > 4) has5Plus = true;
        });

        const nextEnabled4R = {};
        const nextEnabledRcpt = {};
        catalog.forEach(it => {
          if (it.is4R) nextEnabled4R[it.id] = allow4R.has(it.id);
          else nextEnabledRcpt[it.id] = allowRcpt.has(it.id);
        });
        normalizedLayouts.forEach(el => {
          if (isEventEntryCustomized(el)) {
            if (el.format !== 'receipt') nextEnabled4R[el.customLayoutId] = true;
            else nextEnabledRcpt[el.customLayoutId] = true;
          }
        });

        settings.enabledCollections = nextCols;
        settings.enabledFormats = nextFmts;
        settings.enabledPhotoCounts = has5Plus ? { '1': true, '2': true, '3': true, '4': true } : nextCounts;
        settings.enabled4RTemplates = nextEnabled4R;
        settings.enabledLayouts = nextEnabledRcpt;
        settings.enableColorPhoto = !!(nextFmts['4x6'] || nextFmts['4x6l'] || nextFmts['2x6']);
        settings.enableReceiptStrip = !!nextFmts.receipt;
      } else {
        if (draft.guestScope === 'collection' && resolved) {
          const nextCols = {};
          EVENT_COLLECTIONS.forEach(c => { nextCols[c.id] = (c.id === resolved.collection); });
          settings.enabledCollections = nextCols;
        } else if (draft.guestScope === 'all') {
          settings.enabledCollections = Object.assign({}, DEFAULT_EVENT_COLLECTIONS);
        } else if (resolved) {
          if (!settings.enabledCollections) settings.enabledCollections = Object.assign({}, DEFAULT_EVENT_COLLECTIONS);
          settings.enabledCollections[resolved.collection] = true;
        }
        const nextFmts = Object.assign({}, DEFAULT_EVENT_FORMATS, draft.extraFormats || {});
        if (resolved) nextFmts[resolved.format] = true;
        normalizedLayouts.forEach(el => { if (el.format) nextFmts[el.format] = true; });
        settings.enabledFormats = nextFmts;
        settings.enabledPhotoCounts = { '1': true, '2': true, '3': true, '4': true };
        if (resolved) {
          if (resolved.is4R) {
            if (!settings.enabled4RTemplates) settings.enabled4RTemplates = {};
            settings.enabled4RTemplates[resolved.id] = true;
          } else {
            if (!settings.enabledLayouts) settings.enabledLayouts = {};
            settings.enabledLayouts[resolved.id] = true;
          }
        }
        normalizedLayouts.forEach(el => {
          if (isEventEntryCustomized(el)) {
            if (el.format !== 'receipt') {
              if (!settings.enabled4RTemplates) settings.enabled4RTemplates = {};
              settings.enabled4RTemplates[el.customLayoutId] = true;
            } else {
              if (!settings.enabledLayouts) settings.enabledLayouts = {};
              settings.enabledLayouts[el.customLayoutId] = true;
            }
          }
        });
        settings.enableColorPhoto = !!(nextFmts['4x6'] || nextFmts['4x6l'] || nextFmts['2x6']);
        settings.enableReceiptStrip = !!nextFmts.receipt;
      }
    }
  }

  return settings;
}

function saveEventWizard() {
  if (!evtWizardDraft) return null;
  const cleanName = String(evtWizardDraft.name || '').trim();
  if (!cleanName) {
    evtWizardStep = 1;
    evtWizardError = 'Please enter an event name before saving.';
    renderEventPresetsAdmin();
    const inp = document.getElementById('evt-wiz-name');
    if (inp) inp.focus();
    return null;
  }

  const compatErr = validateWizardCompatibility(evtWizardDraft);
  if (compatErr) {
    evtWizardError = compatErr;
    evtWizardStep = 2;
    renderEventPresetsAdmin();
    if (typeof showToast === 'function') showToast(compatErr);
    return null;
  }

  const nextSettings = buildSettingsFromWizardDraft(evtWizardDraft);
  const cleanDate = String(evtWizardDraft.eventDate || '').trim();
  let savedPreset = null;

  if (evtWizardDraft.mode === 'edit' && evtWizardDraft.editingId) {
    const existing = config.eventPresets.find(p => p && p.id === evtWizardDraft.editingId);
    if (!existing) return null;
    existing.name = cleanName;
    existing.eventDate = cleanDate;
    existing.updatedAt = new Date().toISOString();
    existing.settings = nextSettings;
    savedPreset = existing;

    if (config.activeEventPresetId === existing.id) {
      applyEventSnapshot(existing.settings, { silent: false });
    } else if (evtWizardDraft.activateOnSave) {
      activateEventPreset(existing.id, { silent: false });
    } else {
      if (typeof saveConfig === 'function') saveConfig();
      renderEventPresetsAdmin();
    }
    if (typeof showToast === 'function') showToast(`Saved "${cleanName}".`);
  } else {
    savedPreset = createEventPreset(cleanName, cleanDate, {
      settings: nextSettings,
      activate: !!evtWizardDraft.activateOnSave,
      silent: false
    });
    if (typeof showToast === 'function') {
      showToast(evtWizardDraft.activateOnSave
        ? `Created & activated "${cleanName}".`
        : `Saved "${cleanName}".`);
    }
  }

  evtWizardDraft = null;
  evtUiEditingId = '';
  evtUiView = 'dashboard';
  evtWizardStep = 1;
  evtWizardError = '';
  pruneUnusedEventCustomLayouts();
  renderEventPresetsAdmin();
  return savedPreset;
}

/* ---------- Inline SVG Icons (minimal, affordance-only) ---------- */

function evtFormatDiagramSvg(fmtId) {
  if (fmtId === '4x6') {
    return `<svg viewBox="0 0 36 48" width="32" height="42" aria-hidden="true" fill="none">
      <rect x="4" y="2" width="28" height="44" rx="2" stroke="currentColor" stroke-width="1.6"/>
      <rect x="8" y="6" width="9" height="14" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
      <rect x="19" y="6" width="9" height="14" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
      <rect x="8" y="22" width="9" height="14" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
      <rect x="19" y="22" width="9" height="14" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
      <line x1="11" y1="41" x2="25" y2="41" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
    </svg>`;
  }
  if (fmtId === '4x6l') {
    return `<svg viewBox="0 0 48 36" width="42" height="32" aria-hidden="true" fill="none">
      <rect x="2" y="4" width="44" height="28" rx="2" stroke="currentColor" stroke-width="1.6"/>
      <rect x="6" y="8" width="17" height="16" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
      <rect x="25" y="8" width="17" height="16" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
      <line x1="14" y1="28" x2="34" y2="28" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>
    </svg>`;
  }
  if (fmtId === '2x6') {
    return `<svg viewBox="0 0 40 48" width="36" height="42" aria-hidden="true" fill="none">
      <rect x="4" y="2" width="32" height="44" rx="2" stroke="currentColor" stroke-width="1.6"/>
      <line x1="20" y1="3" x2="20" y2="45" stroke="currentColor" stroke-width="1.1" stroke-dasharray="2.5 2.5" opacity="0.55"/>
      <rect x="7" y="6" width="10" height="9" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>
      <rect x="7" y="17" width="10" height="9" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>
      <rect x="7" y="28" width="10" height="9" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>
      <rect x="23" y="6" width="10" height="9" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>
      <rect x="23" y="17" width="10" height="9" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>
      <rect x="23" y="28" width="10" height="9" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 32 48" width="28" height="42" aria-hidden="true" fill="none">
    <path d="M5 2h22v44l-3-2.5L21 46l-2.5-2.5L16 46l-2.5-2.5L11 46l-3-2.5L5 46V2z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="9" y="8" width="14" height="12" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
    <rect x="9" y="23" width="14" height="12" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
    <line x1="10" y1="39" x2="22" y2="39" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>
  </svg>`;
}

/* ---------- Dashboard Renderer ---------- */

function renderEvtRecoverySlotHtml(presetId, rec) {
  if (!rec || rec.total <= 0) return '';
  const parts = [];
  if (rec.sessionsCount > 0) parts.push(`${rec.sessionsCount} photo session${rec.sessionsCount === 1 ? '' : 's'}`);
  if (rec.guestbookCount > 0) parts.push(`${rec.guestbookCount} guestbook item${rec.guestbookCount === 1 ? '' : 's'}`);
  const confirmingPurge = evtUiConfirmPurgeId === presetId;
  return `
    <div class="evt-recovery-strip">
      <div class="evt-recovery-copy">
        <strong>Recently cleared activity (${evtEsc(parts.join(' · '))})</strong>
        <span>Saved temporarily in case you need to undo this reset.</span>
      </div>
      <div class="evt-recovery-btns">
        ${confirmingPurge ? `
          <button type="button" class="btn-danger evt-action-btn" onclick="purgeResetEventActivity('${evtEsc(presetId)}')">Confirm Permanent Delete</button>
          <button type="button" class="btn-secondary evt-action-btn" onclick="askPurgeRecycledEvent('')">Cancel</button>
        ` : `
          <button type="button" class="btn-secondary evt-action-btn" onclick="restoreResetEventActivity('${evtEsc(presetId)}')">Restore Activity</button>
          <button type="button" class="evt-text-action" onclick="askPurgeRecycledEvent('${evtEsc(presetId)}')">Purge Backup</button>
        `}
      </div>
    </div>
  `;
}

function renderResetEventModalHtml() {
  if (!evtUiResetModalState) return '';
  const st = evtUiResetModalState;
  const s = st.summary;
  const opts = st.options;
  const safeId = evtEsc(st.presetId);

  const photosCountLabel = s
    ? `${s.photoSessionsTotal} session${s.photoSessionsTotal === 1 ? '' : 's'} (${s.photoFilesTotal} file${s.photoFilesTotal === 1 ? '' : 's'})`
    : 'Counting…';
  const printsCountLabel = s
    ? (s.activePhysicalPrintRunning
        ? `${s.pendingPrintJobsTotal} pending job${s.pendingPrintJobsTotal === 1 ? '' : 's'} · 1 physical print currently running (will finish safely)`
        : `${s.pendingPrintJobsTotal} pending / cached job${s.pendingPrintJobsTotal === 1 ? '' : 's'}`)
    : 'Checking printer queue…';
  const gbCountLabel = s
    ? `${s.guestbookTotal} recording${s.guestbookTotal === 1 ? '' : 's'}${s.guestbookTotal ? ` (${s.guestbook.videos} video, ${s.guestbook.audios} audio)` : ''}`
    : 'Counting…';
  const qrCountLabel = s
    ? `${s.qrDataTotal} temporary item${s.qrDataTotal === 1 ? '' : 's'}`
    : 'Checking QR & sync queue…';

  const needsGbAck = !!(opts.guestbook && s && s.guestbookTotal > 0);
  const nothingChecked = !(opts.photos || opts.prints || opts.guestbook || opts.qr);
  const submitDisabled = !!(st.loading || st.busy || nothingChecked || (needsGbAck && !opts.guestbookAck));

  return `
    <div class="evt-reset-overlay" role="dialog" aria-modal="true" aria-labelledby="evt-reset-modal-title">
      <div class="evt-reset-dialog">
        <div class="evt-reset-head">
          <div>
            <h3 id="evt-reset-modal-title">Reset Event Activity</h3>
            <p class="evt-reset-sub">${evtEsc(st.presetName)}${st.presetDate ? ` · ${evtEsc(st.presetDate)}` : ''}</p>
          </div>
          <button type="button" class="btn-secondary evt-action-btn" onclick="closeResetEventModal()" ${st.busy ? 'disabled' : ''}>Close</button>
        </div>

        <div class="evt-reset-preserve-box">
          <div class="evt-reset-preserve-title">Kept safe by default</div>
          <p>Event name &amp; details, selected layouts, event-specific customized copies, edited text, stickers &amp; uploaded PNG assets, business logo &amp; branding, print format &amp; photo-count rules, guest experience mode, capture sounds, LicenseSeat license, paper roll counter, and master templates are never overwritten.</p>
        </div>

        ${st.loading ? `<p class="evt-reset-loading">Scanning photos, print queue, guestbook, and QR session data for this event…</p>` : `
          <div class="evt-reset-options">
            <label class="evt-reset-master-opt">
              <input type="checkbox" ${opts.clearAll ? 'checked' : ''} onchange="toggleResetEventOption('clearAll', this.checked)" />
              <div>
                <strong>Clear all selected event activity</strong>
                <span>Select all activity categories below for a fresh booking using this same setup.</span>
              </div>
            </label>

            <label class="evt-reset-opt">
              <input type="checkbox" ${opts.photos ? 'checked' : ''} onchange="toggleResetEventOption('photos', this.checked)" />
              <div>
                <div class="evt-reset-opt-head">
                  <strong>A. Clear captured photos and temporary sessions</strong>
                  <span class="evt-reset-count">${evtEsc(photosCountLabel)}</span>
                </div>
                <span>Removes saved photo vault sessions (color, B&amp;W, GIF) and current temporary camera frames for this event only.</span>
              </div>
            </label>

            <label class="evt-reset-opt">
              <input type="checkbox" ${opts.prints ? 'checked' : ''} onchange="toggleResetEventOption('prints', this.checked)" />
              <div>
                <div class="evt-reset-opt-head">
                  <strong>B. Clear print queue and pending jobs</strong>
                  <span class="evt-reset-count">${evtEsc(printsCountLabel)}</span>
                </div>
                <span>Safely cancels queued copies and cached reprints that have not started printing. Active physical prints complete uninterrupted.</span>
              </div>
            </label>

            <div class="evt-reset-opt-wrap${opts.guestbook ? ' is-warn' : ''}">
              <label class="evt-reset-opt">
                <input type="checkbox" ${opts.guestbook ? 'checked' : ''} onchange="toggleResetEventOption('guestbook', this.checked)" />
                <div>
                  <div class="evt-reset-opt-head">
                    <strong>C. Clear guestbook recordings and messages</strong>
                    <span class="evt-reset-count">${evtEsc(gbCountLabel)}</span>
                  </div>
                  <span>Clears audio and video guestbook greetings recorded for this event.</span>
                </div>
              </label>
              ${opts.guestbook ? `
                <div class="evt-reset-gb-warning">
                  <strong>Guestbook warning:</strong> Export your client Guestbook ZIP before resetting if the host still needs these video/audio greetings.
                  ${s && s.guestbookTotal > 0 ? `
                    <label class="evt-inline-chk evt-reset-ack-chk">
                      <input type="checkbox" ${opts.guestbookAck ? 'checked' : ''} onchange="toggleResetEventOption('guestbookAck', this.checked)" />
                      <span>I understand this will clear ${s.guestbookTotal} guestbook recording${s.guestbookTotal === 1 ? '' : 's'} for ${evtEsc(st.presetName)}</span>
                    </label>
                  ` : ''}
                </div>
              ` : ''}
            </div>

            <label class="evt-reset-opt">
              <input type="checkbox" ${opts.qr ? 'checked' : ''} onchange="toggleResetEventOption('qr', this.checked)" />
              <div>
                <div class="evt-reset-opt-head">
                  <strong>D. Clear temporary QR and guest-sharing session data</strong>
                  <span class="evt-reset-count">${evtEsc(qrCountLabel)}</span>
                </div>
                <span>Clears temporary QR sharing links, offline upload queue entries for this event, and current payment gate unlock state.</span>
              </div>
            </label>

            <label class="evt-inline-chk evt-reset-perm-chk">
              <input type="checkbox" ${opts.permanent ? 'checked' : ''} onchange="toggleResetEventOption('permanent', this.checked)" />
              <span>Permanently delete immediately (unchecked keeps a 7-day recoverable backup inside Event Presets)</span>
            </label>
          </div>
        `}

        ${st.error ? `<p class="evt-reset-error" role="alert">${evtEsc(st.error)}</p>` : ''}

        <footer class="evt-reset-foot">
          <button type="button" class="btn-secondary evt-action-btn" onclick="closeResetEventModal()" ${st.busy ? 'disabled' : ''}>Cancel</button>
          <button type="button" class="btn-danger evt-action-btn" onclick="submitResetEventModal('${safeId}')" ${submitDisabled ? 'disabled' : ''}>
            ${st.busy ? 'Resetting…' : 'Confirm Reset Event'}
          </button>
        </footer>
      </div>
    </div>
  `;
}

function renderEventDashboardHtml() {
  const active = getActiveEventPreset();
  const prev = config.previousActiveEventSnapshot;
  const presets = Array.isArray(config.eventPresets) ? config.eventPresets : [];
  const boothClosed = config.boothAcceptingGuests === false;

  const cardsHtml = presets.length
    ? presets.map(p => {
        const isAct = p.id === config.activeEventPresetId;
        const isCompleted = !isAct && p.status === 'completed';
        const s = p.settings || {};
        const tpl = resolveTemplateSummaryFromSettings(s);
        const layoutsArr = Array.isArray(s.eventLayouts) ? s.eventLayouts : [];
        const defEntry = layoutsArr.find(x => x && x.isDefault) || layoutsArr[0] || null;
        const customCount = layoutsArr.filter(x => isEventEntryCustomized(x)).length;
        const thumb = defEntry ? getEventEntryThumbSrc(defEntry) : getTemplateThumbSrc(tpl);
        const extraThumbs = layoutsArr
          .filter(x => x && (!defEntry || x.entryId !== defEntry.entryId))
          .slice(0, 2)
          .map(x => getEventEntryThumbSrc(x))
          .filter(Boolean);
        const colName = tpl ? getCollectionMeta(tpl.collection).name : 'Template';
        const fmtLabel = tpl ? getFormatMeta(tpl.format).label : '4R Portrait';
        const countLabel = tpl ? `${tpl.count} photo${tpl.count === 1 ? '' : 's'}` : '';
        const modeTxt = s.eventGuestMode === 'locked' ? 'Admin Locked' : 'Guest Selection';
        const dateTxt = p.eventDate || s.printEventDate || '';
        const confirmingDelete = evtUiConfirmDeleteId === p.id;
        const confirmingFinish = evtUiConfirmFinishId === p.id;
        const layoutCountTxt = layoutsArr.length > 1 ? `${layoutsArr.length} layouts` : '';
        const customBadgeTxt = customCount > 0 ? `${customCount} customized` : '';
        const statusText = isAct ? 'Active event' : (isCompleted ? 'Completed' : 'Ready / Inactive');
        const statusClass = isAct ? ' active' : (isCompleted ? ' completed' : '');
        const recInfo = evtUiRecoverableCache[p.id];
        const hasRecovery = !!(recInfo && recInfo.total > 0);

        return `
          <article class="evt-dash-card${isAct ? ' is-active' : (isCompleted ? ' is-completed' : '')}" data-preset-id="${evtEsc(p.id)}">
            <div class="evt-dash-thumb${extraThumbs.length ? ' is-multi' : ''}">
              ${thumb
                ? `<img src="${thumb}" alt="${evtEsc(tpl ? tpl.name : p.name)}" loading="lazy" />`
                : `<div class="evt-thumb-fallback">${evtEsc(colName)}</div>`
              }
              ${extraThumbs.length ? `
                <div class="evt-dash-thumb-stack" aria-hidden="true">
                  ${extraThumbs.map(src => `<img src="${src}" alt="" loading="lazy" />`).join('')}
                </div>
              ` : ''}
            </div>
            <div class="evt-dash-body">
              <div class="evt-dash-top">
                <div class="evt-dash-status${statusClass}">${statusText}${p.lastResetAt ? ' · Activity Reset' : ''}</div>
                <h4 class="evt-dash-title">${evtEsc(p.name)}</h4>
                <div class="evt-dash-meta">
                  ${dateTxt ? `<span>${evtEsc(dateTxt)}</span><span aria-hidden="true">·</span>` : ''}
                  <span>${evtEsc(colName)}</span>
                  ${layoutCountTxt ? `<span aria-hidden="true">·</span><span>${evtEsc(layoutCountTxt)}</span>` : ''}
                  ${customBadgeTxt ? `<span aria-hidden="true">·</span><span class="evt-dash-custom-tag">${evtEsc(customBadgeTxt)}</span>` : ''}
                </div>
                <div class="evt-dash-meta">
                  <span>${evtEsc(fmtLabel)}</span>
                  ${countLabel ? `<span aria-hidden="true">·</span><span>${evtEsc(countLabel)}</span>` : ''}
                  <span aria-hidden="true">·</span>
                  <span>${evtEsc(modeTxt)}</span>
                </div>
              </div>
            </div>
            <div class="evt-recovery-slot" data-evt-recovery-for="${evtEsc(p.id)}" ${hasRecovery ? '' : 'hidden'}>
              ${hasRecovery ? renderEvtRecoverySlotHtml(p.id, recInfo) : ''}
            </div>
            <div class="evt-dash-actions">
              ${confirmingDelete ? `
                <div class="evt-inline-confirm">
                  <span class="evt-confirm-copy">Delete this event? Saved photos &amp; guestbook files stay safe unless reset.</span>
                  <div class="evt-inline-confirm-btns">
                    <button type="button" class="btn-danger evt-action-btn" onclick="deleteEventPreset('${evtEsc(p.id)}')">Confirm Delete</button>
                    <button type="button" class="btn-secondary evt-action-btn" onclick="askDeleteEventPreset('')">Cancel</button>
                  </div>
                </div>
              ` : confirmingFinish ? `
                <div class="evt-inline-confirm">
                  <span class="evt-confirm-copy is-info">Finish "${evtEsc(p.name)}"? Stops new guest sessions, completes active prints safely, marks Completed, and keeps all layouts, photos &amp; branding intact.</span>
                  <div class="evt-inline-confirm-btns">
                    <button type="button" class="btn-primary evt-action-btn" onclick="finishEventPreset('${evtEsc(p.id)}', { confirmed: true })">Confirm Finish Event</button>
                    <button type="button" class="btn-secondary evt-action-btn" onclick="askFinishEventPreset('')">Cancel</button>
                  </div>
                </div>
              ` : `
                <button type="button" class="${isAct ? 'btn-secondary' : 'btn-primary'} evt-action-btn" title="${isAct ? 'Event is already running' : 'Activate and start this event'}" onclick="startEventPreset('${evtEsc(p.id)}')" ${isAct ? 'disabled' : ''}>Start Event</button>
                <button type="button" class="${isAct ? 'btn-primary' : 'btn-secondary'} evt-action-btn" onclick="askFinishEventPreset('${evtEsc(p.id)}')" ${isCompleted ? 'disabled title="This event is already completed"' : ''}>Finish Event</button>
                <button type="button" class="btn-secondary evt-action-btn" onclick="openEventWizard('edit', '${evtEsc(p.id)}')">Edit Event</button>
                <button type="button" class="btn-secondary evt-action-btn" onclick="duplicateEventPreset('${evtEsc(p.id)}')">Duplicate Event</button>
                <button type="button" class="btn-secondary evt-action-btn" onclick="openResetEventModal('${evtEsc(p.id)}')">Reset Event</button>
                <button type="button" class="btn-secondary evt-action-btn evt-delete-trigger" onclick="askDeleteEventPreset('${evtEsc(p.id)}')">Delete Event</button>
              `}
            </div>
          </article>
        `;
      }).join('')
    : `
      <div class="evt-empty-state">
        <div class="evt-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="44" height="44" fill="none">
            <rect x="6" y="10" width="36" height="30" rx="3" stroke="currentColor" stroke-width="1.6"/>
            <line x1="6" y1="18" x2="42" y2="18" stroke="currentColor" stroke-width="1.4"/>
            <line x1="16" y1="6" x2="16" y2="12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="32" y1="6" x2="32" y2="12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="16" y1="26" x2="32" y2="26" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
            <line x1="16" y1="32" x2="26" y2="32" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>
          </svg>
        </div>
        <h4>No saved events yet</h4>
        <p>Create your first event in five quick steps to pair a signature design, print format, and guest experience.</p>
        <button type="button" class="btn-primary evt-cta-btn" onclick="openEventWizard('create')">Create New Event</button>
      </div>
    `;

  const soundPanelHtml = active ? (() => {
    const ovEnabled = !!(active.settings && active.settings.captureSoundOverrideEnabled);
    const ovSound = getNormalizedEventSoundOverride(active);
    const ovSilent = ovSound.profile === 'silent';
    const safeVoice = typeof resolveSafeVoiceSelection === 'function'
      ? resolveSafeVoiceSelection(ovSound)
      : {
          voiceLanguage: ovSound.voiceLanguage === 'fil' ? 'fil' : 'en',
          voiceGender: ovSound.voiceGender === 'male' ? 'male' : 'female',
          voiceFinalAnnouncement: ovSound.voiceFinalAnnouncement || 'none',
          voiceAvailable: true
        };
    const availLangs = typeof getAvailableVoiceLanguages === 'function'
      ? getAvailableVoiceLanguages(true)
      : [{ value: 'en', label: 'English' }, { value: 'fil', label: 'Filipino' }];
    const availGenders = typeof getAvailableVoiceGenders === 'function'
      ? getAvailableVoiceGenders(safeVoice.voiceLanguage)
      : [{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }];
    const availAnns = typeof getAvailableFinalAnnouncements === 'function'
      ? getAvailableFinalAnnouncements(safeVoice.voiceLanguage, safeVoice.voiceGender, { shortNone: true })
      : [{ value: 'none', label: 'None' }];

    return `
      <section class="evt-optional-section">
        <button type="button" class="evt-disclosure-btn" aria-expanded="${evtWizardShowAdvancedSound}" onclick="toggleEvtSoundSection()">
          <span>Optional sound settings for ${evtEsc(active.name)}</span>
          <span class="evt-disclosure-meta">${ovEnabled ? 'Custom sound active' : 'Using default sound'} ${evtWizardShowAdvancedSound ? '−' : '+'}</span>
        </button>
        ${evtWizardShowAdvancedSound ? `
          <div class="evt-disclosure-body">
            <label class="evt-inline-chk">
              <input type="checkbox" id="evt-sound-override-enabled" ${ovEnabled ? 'checked' : ''} onchange="toggleEventCaptureSoundOverride(this.checked)" />
              <span>Use a custom capture sound for this event</span>
            </label>
            ${ovEnabled ? `
              <div class="evt-sound-override-grid">
                <div class="form-group evt-span-2">
                  <label for="evt-sound-profile">Sound Profile</label>
                  <select id="evt-sound-profile" onchange="onEventCaptureSoundProfileChange(this.value)">
                    <option value="classic-dslr"${ovSound.profile === 'classic-dslr' ? ' selected' : ''}>Classic DSLR Shutter</option>
                    <option value="vintage-film"${ovSound.profile === 'vintage-film' ? ' selected' : ''}>Vintage Film Camera</option>
                    <option value="korean-booth"${ovSound.profile === 'korean-booth' ? ' selected' : ''}>Korean Photobooth</option>
                    <option value="soft-click"${ovSound.profile === 'soft-click' ? ' selected' : ''}>Soft Camera Click</option>
                    <option value="fun-party"${ovSound.profile === 'fun-party' ? ' selected' : ''}>Fun Party Sound</option>
                    <option value="voice-countdown"${ovSound.profile === 'voice-countdown' ? ' selected' : ''}>Voice Countdown</option>
                    <option value="silent"${ovSound.profile === 'silent' ? ' selected' : ''}>Silent Capture</option>
                  </select>
                </div>
                ${ovSilent ? `<div class="sound-silent-note evt-span-2">Silent Capture enabled for this event.</div>` : `
                  <div class="form-group">
                    <label class="evt-inline-chk"><input type="checkbox" ${ovSound.voiceEnabled ? 'checked' : ''} onchange="onEventCaptureSoundFieldChange('voiceEnabled', this.checked)" /> <span>Voice countdown</span></label>
                  </div>
                  ${availLangs.length ? `
                    <div class="form-group">
                      <label for="evt-sound-voice-ann">Announcement</label>
                      <select id="evt-sound-voice-ann" onchange="onEventCaptureSoundFieldChange('voiceFinalAnnouncement', this.value)">
                        ${availAnns.map(item => `<option value="${evtEsc(item.value)}"${safeVoice.voiceFinalAnnouncement === item.value ? ' selected' : ''}>${evtEsc(item.label)}</option>`).join('')}
                      </select>
                    </div>
                    <div class="form-group">
                      <label for="evt-sound-voice-gender">Voice</label>
                      <select id="evt-sound-voice-gender" onchange="onEventCaptureSoundFieldChange('voiceGender', this.value)">
                        ${availGenders.map(item => `<option value="${evtEsc(item.value)}"${safeVoice.voiceGender === item.value ? ' selected' : ''}>${evtEsc(item.label)}</option>`).join('')}
                      </select>
                    </div>
                    <div class="form-group">
                      <label for="evt-sound-voice-lang">Language</label>
                      <select id="evt-sound-voice-lang" onchange="onEventCaptureSoundFieldChange('voiceLanguage', this.value)">
                        ${availLangs.map(item => `<option value="${evtEsc(item.value)}"${safeVoice.voiceLanguage === item.value ? ' selected' : ''}>${evtEsc(item.label)}</option>`).join('')}
                      </select>
                    </div>
                  ` : `<div class="hint evt-span-2">No complete voice packs installed.</div>`}
                  <div class="form-group">
                    <label class="evt-inline-chk"><input type="checkbox" ${ovSound.shutterEnabled ? 'checked' : ''} onchange="onEventCaptureSoundFieldChange('shutterEnabled', this.checked)" /> <span>Shutter sound</span></label>
                  </div>
                  <div class="form-group">
                    <label for="evt-sound-shutter">Shutter Style</label>
                    <select id="evt-sound-shutter" onchange="onEventCaptureSoundFieldChange('shutterSound', this.value)">
                      <option value="classic-dslr"${ovSound.shutterSound === 'classic-dslr' ? ' selected' : ''}>Classic DSLR</option>
                      <option value="vintage-film"${ovSound.shutterSound === 'vintage-film' ? ' selected' : ''}>Vintage Film</option>
                      <option value="korean-booth"${ovSound.shutterSound === 'korean-booth' ? ' selected' : ''}>Korean Photobooth</option>
                      <option value="soft-click"${ovSound.shutterSound === 'soft-click' ? ' selected' : ''}>Soft Click</option>
                      <option value="fun-party"${ovSound.shutterSound === 'fun-party' ? ' selected' : ''}>Fun Party</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="evt-sound-voice-volume">Voice Volume <span class="evt-tabular" id="evt-lbl-sound-voice-volume">${ovSound.voiceVolume}%</span></label>
                    <input type="range" id="evt-sound-voice-volume" min="0" max="100" step="1" value="${ovSound.voiceVolume}" oninput="onEventCaptureSoundFieldChange('voiceVolume', this.value)" />
                  </div>
                  <div class="form-group">
                    <label for="evt-sound-volume">Shutter Volume <span class="evt-tabular" id="evt-lbl-sound-volume">${ovSound.volume}%</span></label>
                    <input type="range" id="evt-sound-volume" min="0" max="100" step="1" value="${ovSound.volume}" oninput="onEventCaptureSoundFieldChange('volume', this.value)" />
                  </div>
                `}
              </div>
              <div class="sound-preview-actions">
                <button type="button" class="btn-secondary" onclick="previewEventCaptureSound('shutter')">Preview Shutter</button>
                <button type="button" class="btn-secondary" onclick="previewEventCaptureSound('voice')">Preview Voice</button>
                <button type="button" class="btn-secondary" onclick="previewEventCaptureSound('full')">Test Sequence</button>
                <button type="button" class="btn-secondary sound-stop-btn" onclick="previewEventCaptureSound('stop')">Stop</button>
              </div>
              <p class="hint sound-preview-status" id="evt-sound-preview-status" aria-live="polite"></p>
            ` : ''}
          </div>
        ` : ''}
      </section>
    `;
  })() : '';

  return `
    <div class="evt-shell-inner">
      <header class="evt-dash-header">
        <div>
          <h2 class="evt-page-title">Event Presets</h2>
          <p class="evt-page-desc">
            Prepare each celebration with its own design, print format, and guest rules.
            ${active ? ` Currently active: <strong>${evtEsc(active.name)}</strong>.` : ''}
          </p>
        </div>
        <div class="evt-header-actions">
          ${prev && prev.settings
            ? `<button type="button" class="btn-secondary evt-action-btn" onclick="restorePreviousEventConfig()">Restore Previous</button>`
            : ''
          }
          <button type="button" class="btn-primary evt-cta-btn" onclick="openEventWizard('create')">Create New Event</button>
        </div>
      </header>

      ${boothClosed ? `
        <div class="evt-booth-paused-banner">
          <div>
            <strong>Booth guest sessions are paused</strong>${config.boothClosedEventName ? ` after finishing "${evtEsc(config.boothClosedEventName)}"` : ''}.
            <span>Select Start Event on any event below, or reopen free-choice mode when ready.</span>
          </div>
          <button type="button" class="btn-secondary evt-action-btn" onclick="config.boothAcceptingGuests = true; config.boothClosedEventName = ''; if (window.MemoryTabBoothLifecycle) window.MemoryTabBoothLifecycle.setGuestSessionsAccepted(true, ''); if (typeof saveConfig === 'function') saveConfig(); renderEventPresetsAdmin();">Reopen Open Booth</button>
        </div>
      ` : ''}

      <div class="${presets.length ? 'evt-dash-grid' : 'evt-empty-wrap'}">
        ${cardsHtml}
      </div>

      ${soundPanelHtml}
      ${renderResetEventModalHtml()}
    </div>
  `;
}

/* ---------- 5-Step Guided Wizard Renderer ---------- */

function getWizardTemplatePickerCollection(id) {
  const sig = parseSignatureTemplateId(id);
  return sig ? sig.collection : 'existing';
}

function getWizardFilteredTemplates() {
  const catalog = getAllCatalogTemplates();
  const col = evtWizardDesignCollection || 'all';
  const fmtFilter = evtWizardFormatFilter || 'all';
  const q = String(evtWizardDesignSearch || '').trim().toLowerCase();

  let list = catalog.filter(item => {
    const sig = parseSignatureTemplateId(item.id);
    const pickerCol = sig ? sig.collection : 'existing';
    if (col !== 'all' && pickerCol !== col) return false;
    if (fmtFilter !== 'all' && item.format !== fmtFilter) return false;
    if (q) {
      const colMeta = getCollectionMeta(pickerCol);
      const fmtMeta = getFormatMeta(item.format);
      const haystack = [
        item.name,
        item.shortName,
        item.id,
        sig ? colMeta.name : 'classic',
        colMeta.name,
        fmtMeta.label,
        fmtMeta.short,
        `${item.count} photo${item.count === 1 ? '' : 's'}`
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  // Keep collection browsing visual and scannable:
  // For Signature Collections without a search query, show 1 hero card per collection (on 'all' with 'all' format)
  // or 1 hero card per format (when browsing a single collection or a specific format filter), ordered with Signature Collections first.
  if (!q) {
    const seenSig = new Set();
    const rawCount = Number(evtWizardDraft && evtWizardDraft.selectedPhotoCount) || 4;
    const targetCount = (rawCount >= 1 && rawCount <= 4) ? rawCount : 4;
    list = list.filter(item => {
      const p = parseSignatureTemplateId(item.id);
      if (!p) return true;
      if (col === 'all' && fmtFilter === 'all') {
        if (p.format !== '4x6' || p.count !== 4) return false;
        if (seenSig.has(p.collection)) return false;
        seenSig.add(p.collection);
        return true;
      }
      if (p.count !== targetCount) return false;
      const key = `${p.collection}:${p.format}`;
      if (seenSig.has(key)) return false;
      seenSig.add(key);
      return true;
    });
  }

  // Always present the six Signature Collections before classic templates when viewing all
  if (col === 'all') {
    const sigOrder = EVENT_COLLECTIONS.map(c => c.id);
    list.sort((a, b) => {
      const pa = parseSignatureTemplateId(a.id);
      const pb = parseSignatureTemplateId(b.id);
      if (pa && !pb) return -1;
      if (!pa && pb) return 1;
      if (pa && pb) {
        const diff = sigOrder.indexOf(pa.collection) - sigOrder.indexOf(pb.collection);
        if (diff !== 0) return diff;
      }
      return 0;
    });
  }
  return list;
}

function renderEvtWizardSelectionBar() {
  const bar = document.getElementById('evt-wiz-select-bar');
  if (!bar || !evtWizardDraft) return;
  const keys = Array.isArray(evtWizardDraft.selectedTemplateKeys) ? evtWizardDraft.selectedTemplateKeys : [];
  const count = keys.length;
  const layouts = Array.isArray(evtWizardDraft.eventLayouts) ? evtWizardDraft.eventLayouts : [];
  const defEntry = getWizardDefaultEntry(evtWizardDraft);
  const resolved = resolveWizardVariantTemplate(evtWizardDraft);
  const defName = defEntry ? defEntry.name : (resolved ? (resolved.isSignaturePreset ? getCollectionMeta(resolved.collection).name : resolved.shortName) : '');
  bar.innerHTML = `
    <span class="evt-select-summary">
      <strong>${count}</strong> design${count === 1 ? '' : 's'} selected · <strong>${layouts.length}</strong> layout${layouts.length === 1 ? '' : 's'} in event${defName ? ` · Default: ${evtEsc(defName)}` : ''}
    </span>
    <div class="evt-select-actions">
      <button type="button" class="evt-text-action" onclick="evtWizardSelectAllVisible()">Select visible</button>
      ${layouts.length > 1 || count > 1 ? `<button type="button" class="evt-text-action" onclick="evtWizardClearExtraSelections()">Keep default only</button>` : ''}
    </div>
  `;
}

function renderEvtWizardSelectedTray() {
  const trayEl = document.getElementById('evt-wiz-selected-tray');
  if (!trayEl || !evtWizardDraft) return;
  const layouts = Array.isArray(evtWizardDraft.eventLayouts) ? evtWizardDraft.eventLayouts : [];
  const warnings = getWizardCompatibilityWarnings(evtWizardDraft);

  const cards = layouts.map((entry, idx) => {
    const customized = isEventEntryCustomized(entry);
    const thumb = getEventEntryThumbSrc(entry);
    const fmtMeta = getFormatMeta(entry.format);
    const isSig = !customized && !!parseSignatureTemplateId(entry.sourceId);
    const dimsText = entry.format === '4x6l'
      ? '1800×1200'
      : (entry.format === 'receipt' ? 'Thermal' : '1200×1800');
    return `
      <article class="evt-tray-card${entry.isDefault ? ' is-default' : ''}${customized ? ' is-customized' : ''}" data-entry-id="${evtEsc(entry.entryId)}">
        <div class="evt-tray-thumb">
          ${thumb
            ? `<img src="${thumb}" alt="${evtEsc(entry.name)}" loading="lazy" />`
            : `<div class="evt-thumb-fallback">${evtEsc(fmtMeta.short)}</div>`
          }
          <span class="evt-tray-order">${idx + 1}</span>
        </div>
        <div class="evt-tray-body">
          <div class="evt-tray-title-row">
            <h5 class="evt-tray-name" title="${evtEsc(entry.name)}">${evtEsc(entry.name)}</h5>
            ${entry.isDefault ? `<span class="evt-tray-tag is-default">Default</span>` : ''}
            ${customized ? `<span class="evt-tray-tag is-custom">Customized</span>` : ''}
          </div>
          <div class="evt-tray-meta">
            <span>${evtEsc(fmtMeta.label)} (${dimsText})</span>
            <span aria-hidden="true">·</span>
            <span>${entry.photoCount} photo${entry.photoCount === 1 ? '' : 's'}</span>
          </div>
          ${isSig ? `
            <div class="evt-tray-count-row" aria-label="Photos for ${evtEsc(entry.name)}">
              <span class="evt-tray-count-lbl">Photos:</span>
              ${EVENT_PHOTO_COUNTS.map(n => `
                <button type="button" class="evt-mini-count-btn${Number(entry.photoCount) === n ? ' active' : ''}"
                        onclick="evtWizardSetEntryPhotoCount('${evtEsc(entry.entryId)}', ${n})">${n}P</button>
              `).join('')}
            </div>
          ` : ''}
          <div class="evt-tray-actions">
            <button type="button" class="btn-primary studio-btn-sm evt-edit-design-btn" onclick="evtWizardEditEntryDesign('${evtEsc(entry.entryId)}')">Edit Design</button>
            ${!entry.isDefault
              ? `<button type="button" class="btn-secondary studio-btn-sm" onclick="evtWizardSetDefaultEntry('${evtEsc(entry.entryId)}')">Make Default</button>`
              : ''
            }
            <button type="button" class="btn-secondary studio-btn-sm" onclick="evtWizardDuplicateEntry('${evtEsc(entry.entryId)}')" title="Create independent customizable copy">Duplicate</button>
            ${customized
              ? `<button type="button" class="btn-secondary studio-btn-sm" onclick="evtWizardResetEntryCustomization('${evtEsc(entry.entryId)}')">Reset</button>`
              : ''
            }
            <button type="button" class="btn-secondary studio-btn-sm" ${idx === 0 ? 'disabled' : ''} onclick="evtWizardMoveEntry('${evtEsc(entry.entryId)}', -1)" title="Move earlier">↑</button>
            <button type="button" class="btn-secondary studio-btn-sm" ${idx === layouts.length - 1 ? 'disabled' : ''} onclick="evtWizardMoveEntry('${evtEsc(entry.entryId)}', 1)" title="Move later">↓</button>
            <button type="button" class="btn-secondary studio-btn-sm evt-tray-rm" ${layouts.length <= 1 ? 'disabled' : ''} onclick="evtWizardRemoveEntry('${evtEsc(entry.entryId)}')">Remove</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  trayEl.innerHTML = `
    <div class="evt-tray-head">
      <div>
        <strong>Selected Event Layouts (${layouts.length})</strong>
        <span class="evt-tray-sub">Order sets how guests see your gallery. Click <em>Edit Design</em> on any layout to customize text, stickers &amp; PNG overlays without changing master templates.</span>
      </div>
    </div>
    ${warnings.length ? `
      <div class="evt-compat-note" role="status">
        ${warnings.map(w => `<div>${evtEsc(w)}</div>`).join('')}
      </div>
    ` : ''}
    <div class="evt-tray-grid">${cards}</div>
  `;
}

let evtWizThumbQueueRaf = 0;

function evtCancelWizardThumbQueue() {
  if (evtWizThumbQueueRaf) {
    cancelAnimationFrame(evtWizThumbQueueRaf);
    evtWizThumbQueueRaf = 0;
  }
}

function getCachedTemplateThumbSrc(item) {
  if (!item) return '';
  try {
    if (item.is4R) {
      return (typeof thumb4RCache !== 'undefined' && thumb4RCache[item.id]) ? thumb4RCache[item.id] : '';
    }
    const pw = (typeof config !== 'undefined' && config.paperWidth) || 576;
    const key = `${pw}:${item.id}`;
    return (typeof thumbReceiptCache !== 'undefined' && thumbReceiptCache[key]) ? thumbReceiptCache[key] : '';
  } catch (e) {
    return '';
  }
}

function evtQueueWizardDesignThumbs(pendingItems) {
  evtCancelWizardThumbQueue();
  if (!pendingItems || !pendingItems.length || typeof requestAnimationFrame !== 'function') return;
  let cursor = 0;
  const step = () => {
    evtWizThumbQueueRaf = 0;
    const grid = document.getElementById('evt-wiz-design-grid');
    if (!grid || !evtWizardDraft || evtWizardStep !== 2) return;
    if (typeof document.body !== 'undefined' && document.body && typeof document.body.contains === 'function' && !document.body.contains(grid)) return;
    let count = 0;
    while (cursor < pendingItems.length && count < 3) {
      const entry = pendingItems[cursor++];
      const src = getTemplateThumbSrc(entry.item);
      if (src && typeof grid.querySelector === 'function') {
        const slot = grid.querySelector(`[data-evt-thumb-id="${entry.domId}"]`);
        if (slot) {
          slot.innerHTML = `<img src="${src}" alt="${evtEsc(entry.alt)}" loading="lazy" />`;
        }
      }
      count++;
    }
    if (cursor < pendingItems.length) {
      evtWizThumbQueueRaf = requestAnimationFrame(step);
    }
  };
  evtWizThumbQueueRaf = requestAnimationFrame(step);
}

function renderEvtWizardDesignGridOnly() {
  evtCancelWizardThumbQueue();
  const grid = document.getElementById('evt-wiz-design-grid');
  if (!grid || !evtWizardDraft) return;
  renderEvtWizardSelectionBar();
  renderEvtWizardSelectedTray();
  const list = getWizardFilteredTemplates();
  if (!list.length) {
    grid.innerHTML = `<div class="evt-empty-note">No designs match your filters. Try clearing the search or choosing another collection or format.</div>`;
    return;
  }

  const keys = Array.isArray(evtWizardDraft.selectedTemplateKeys) ? evtWizardDraft.selectedTemplateKeys : [];
  const selSig = parseSignatureTemplateId(evtWizardDraft.selectedTemplateId);
  const multiMode = keys.length > 1;
  const effFilter = (evtWizardFormatFilter && evtWizardFormatFilter !== 'all') ? 'single' : evtWizardDesignCollection;
  const pendingThumbs = [];

  grid.innerHTML = list.map((item, idx) => {
    const itemSig = parseSignatureTemplateId(item.id);
    const cardKey = getWizardCardSelectionKey(item, effFilter, evtWizardDesignSearch);
    const isSelected = isWizardKeyCovered(keys, cardKey);
    const isPartial = !isSelected && cardKey.startsWith('sigcol:') && isWizardColPartiallySelected(keys, cardKey.slice(7));
    const isDefault = (item.id === evtWizardDraft.selectedTemplateId && item.is4R === !!evtWizardDraft.selectedTemplateIs4R)
      || (selSig && itemSig && selSig.collection === itemSig.collection && (effFilter === 'all' || selSig.format === itemSig.format));
    const colMeta = getCollectionMeta(item.collection);
    const displayName = itemSig
      ? (effFilter === 'all' && !evtWizardDesignSearch ? colMeta.name : `${colMeta.name} — ${getFormatMeta(item.format).label}`)
      : item.name;
    let thumb = getCachedTemplateThumbSrc(item);
    const domId = `${item.is4R ? '4r' : 'rc'}_${evtEsc(item.id)}`;
    if (!thumb) {
      if (idx < 8 || isSelected || isDefault) {
        thumb = getTemplateThumbSrc(item);
      } else {
        pendingThumbs.push({ item, domId, alt: displayName });
      }
    }
    const displayMeta = itemSig
      ? (effFilter === 'all' && !evtWizardDesignSearch
          ? '4 formats · 1–4 photos'
          : `${getFormatMeta(item.format).label} · 1–4 photos`)
      : `${getFormatMeta(item.format).label} · ${item.count} photo${item.count === 1 ? '' : 's'}`;

    const badgeText = isDefault && isSelected && multiMode
      ? 'Default'
      : (isSelected ? 'Selected' : (isPartial ? 'Partly selected' : ''));

    return `
      <div class="evt-wiz-tpl-card${isSelected ? ' is-selected' : (isPartial ? ' is-partial' : '')}" role="button" tabindex="0"
           aria-pressed="${isSelected}"
           onclick="evtWizardSelectTemplate(${item.is4R}, '${evtEsc(item.id)}', '${evtEsc(cardKey)}')"
           onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();evtWizardSelectTemplate(${item.is4R}, '${evtEsc(item.id)}', '${evtEsc(cardKey)}');}">
        <div class="evt-wiz-tpl-thumb">
          <span class="evt-wiz-tpl-thumb-media" data-evt-thumb-id="${domId}">
            ${thumb
              ? `<img src="${thumb}" alt="${evtEsc(displayName)}" loading="lazy" />`
              : `<div class="evt-thumb-fallback">${evtEsc(colMeta.name)}</div>`
            }
          </span>
          ${badgeText ? `<span class="evt-selected-mark${isPartial ? ' is-partial' : ''}">${badgeText}</span>` : ''}
        </div>
        <div class="evt-wiz-tpl-info">
          <div class="evt-wiz-tpl-name" title="${evtEsc(displayName)}">${evtEsc(displayName)}</div>
          <div class="evt-wiz-tpl-meta">${evtEsc(displayMeta)}</div>
        </div>
        <div class="evt-wiz-tpl-foot">
          <button type="button" class="evt-text-action" onclick="event.stopPropagation();openEventTemplatePreview(${item.is4R}, '${evtEsc(item.id)}', true)">Preview</button>
          ${isSelected && !isDefault && multiMode
            ? `<button type="button" class="evt-text-action evt-default-link" onclick="event.stopPropagation();evtWizardMakeDefaultTemplate(${item.is4R}, '${evtEsc(item.id)}')">Make default</button>`
            : `<span class="evt-pick-indicator">${isDefault && isSelected && multiMode ? 'Default' : (isSelected ? 'Selected' : 'Select')}</span>`
          }
        </div>
      </div>
    `;
  }).join('');

  if (pendingThumbs.length) {
    evtQueueWizardDesignThumbs(pendingThumbs);
  }
}

function renderEventWizardHtml() {
  const d = evtWizardDraft;
  if (!d) return renderEventDashboardHtml();
  const defEntry = getWizardDefaultEntry(d);
  const resolved = resolveWizardVariantTemplate(d);
  const defCustomized = isEventEntryCustomized(defEntry);
  const resolvedThumb = defEntry ? getEventEntryThumbSrc(defEntry) : getTemplateThumbSrc(resolved);
  const resolvedCol = resolved ? getCollectionMeta(resolved.collection) : getCollectionMeta('existing');
  const supportedFmts = defCustomized ? [defEntry.format] : getSupportedFormatsForDraftTemplate(resolved);
  const supportedCounts = defCustomized ? [defEntry.photoCount] : getSupportedCountsForDraftTemplate(resolved, d.selectedFormat);
  const isSigSelected = !defCustomized && !!(resolved && parseSignatureTemplateId(resolved.id));

  const stepperHtml = EVT_WIZARD_STEPS.map(st => {
    const isActive = evtWizardStep === st.num;
    const isDone = evtWizardStep > st.num;
    return `
      <button type="button" class="evt-step-btn${isActive ? ' active' : ''}${isDone ? ' done' : ''}"
              aria-current="${isActive ? 'step' : 'false'}"
              onclick="evtWizardSetStep(${st.num})">
        <span class="evt-step-num">${isDone ? '✓' : st.num}</span>
        <span class="evt-step-label">${evtEsc(st.short)}</span>
      </button>
    `;
  }).join('');

  let bodyHtml = '';

  if (evtWizardStep === 1) {
    bodyHtml = `
      <div class="evt-wiz-section">
        <div class="evt-step-intro">
          <h3>Event Information</h3>
          <p>Start with the name and date for this celebration. Branding details are optional.</p>
        </div>
        ${evtWizardError ? `<div class="evt-inline-error" id="evt-wiz-error" role="alert">${evtEsc(evtWizardError)}</div>` : `<div id="evt-wiz-error"></div>`}
        <div class="evt-form-grid evt-wiz-form">
          <div class="form-group evt-span-2">
            <label for="evt-wiz-name">Event Name</label>
            <input type="text" id="evt-wiz-name" maxlength="80" placeholder="e.g. Sophia &amp; Liam Wedding" value="${evtEsc(d.name)}" oninput="evtWizardField('name', this.value)" />
          </div>
          <div class="form-group">
            <label for="evt-wiz-celebrant">Celebrant or Customer Names</label>
            <input type="text" id="evt-wiz-celebrant" maxlength="80" placeholder="e.g. Sophia &amp; Liam" value="${evtEsc(d.celebrantName)}" oninput="evtWizardField('celebrantName', this.value)" />
          </div>
          <div class="form-group">
            <label for="evt-wiz-date">Event Date</label>
            <input type="text" id="evt-wiz-date" maxlength="40" placeholder="e.g. October 18, 2026" value="${evtEsc(d.eventDate)}" oninput="evtWizardField('eventDate', this.value)" />
          </div>
        </div>

        <div class="evt-divider-row">
          <button type="button" class="evt-disclosure-btn" aria-expanded="${evtWizardShowBrandingExtras}" onclick="evtWizardToggleBrandingExtras()">
            <span>Optional title, message &amp; MemoryTab logo</span>
            <span class="evt-disclosure-meta">${evtWizardShowBrandingExtras ? 'Hide' : 'Show'}</span>
          </button>
        </div>

        ${evtWizardShowBrandingExtras ? `
          <div class="evt-form-grid evt-wiz-form">
            <div class="form-group">
              <label for="evt-wiz-title">Print Display Title</label>
              <input type="text" id="evt-wiz-title" maxlength="80" placeholder="Defaults to Event Name" value="${evtEsc(d.eventTitle)}" oninput="evtWizardField('eventTitle', this.value)" />
            </div>
            <div class="form-group">
              <label for="evt-wiz-msg">Short Print Note or Tagline</label>
              <input type="text" id="evt-wiz-msg" maxlength="100" placeholder="e.g. Captured with love" value="${evtEsc(d.printMessage)}" oninput="evtWizardField('printMessage', this.value)" />
            </div>
            <div class="form-group evt-span-2">
              <label class="evt-inline-chk evt-touch-chk">
                <input type="checkbox" ${d.brandEnabled ? 'checked' : ''} onchange="evtWizardField('brandEnabled', this.checked)" />
                <span>Show existing MemoryTab logo on prints</span>
              </label>
            </div>
            ${d.brandEnabled ? `
              <div class="form-group">
                <label for="evt-wiz-logo-place">Logo Placement</label>
                <select id="evt-wiz-logo-place" onchange="evtWizardField('brandLogoPlacement', this.value)">
                  <option value="auto"${d.brandLogoPlacement === 'auto' ? ' selected' : ''}>Automatic (best fit per layout)</option>
                  <option value="crest"${d.brandLogoPlacement === 'crest' ? ' selected' : ''}>Top Center</option>
                  <option value="corner"${d.brandLogoPlacement === 'corner' ? ' selected' : ''}>Corner Seal</option>
                  <option value="bottom"${d.brandLogoPlacement === 'bottom' ? ' selected' : ''}>Bottom Edge</option>
                </select>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `;
  } else if (evtWizardStep === 2) {
    const colTabs = [{ id: 'all', name: 'All Collections' }].concat(EVENT_COLLECTIONS.map(c => ({ id: c.id, name: c.name })));
    const fmtTabs = [{ id: 'all', label: 'All Formats' }].concat(EVENT_FORMATS.map(f => ({ id: f.id, label: f.label })));
    bodyHtml = `
      <div class="evt-wiz-section">
        <div class="evt-step-intro">
          <h3>Choose &amp; Customize Designs</h3>
          <p>Select one or more templates from Signature Collections, Classic 4R, Thermal Receipts, or your Saved Layouts. Click <strong>Edit Design</strong> in your Selected Tray below to customize any layout.</p>
        </div>

        ${evtWizardError ? `<div class="evt-inline-error" id="evt-wiz-error" role="alert">${evtEsc(evtWizardError)}</div>` : `<div id="evt-wiz-error"></div>`}

        <div id="evt-wiz-select-bar" class="evt-select-bar" aria-live="polite"></div>

        <div id="evt-wiz-selected-tray" class="evt-selected-tray"></div>

        <div class="evt-design-toolbar">
          <div class="evt-seg-tabs" role="tablist" aria-label="Design collections">
            ${colTabs.map(c => `
              <button type="button" role="tab" aria-selected="${evtWizardDesignCollection === c.id}"
                      class="evt-seg-tab${evtWizardDesignCollection === c.id ? ' active' : ''}"
                      onclick="evtWizardSetDesignCollection('${evtEsc(c.id)}')">${evtEsc(c.name)}</button>
            `).join('')}
          </div>
          <input type="search" class="evt-search-input" placeholder="Search designs..." value="${evtEsc(evtWizardDesignSearch)}" oninput="evtWizardSetDesignSearch(this.value)" aria-label="Search designs" />
        </div>

        <div class="evt-fmt-filter-row" role="tablist" aria-label="Filter by print format">
          ${fmtTabs.map(f => `
            <button type="button" role="tab" aria-selected="${evtWizardFormatFilter === f.id}"
                    class="evt-fmt-chip${evtWizardFormatFilter === f.id ? ' active' : ''}"
                    onclick="evtWizardSetFormatFilter('${evtEsc(f.id)}')">${evtEsc(f.label)}</button>
          `).join('')}
        </div>

        <div id="evt-wiz-design-grid" class="evt-wiz-design-grid"></div>
      </div>
    `;
  } else if (evtWizardStep === 3) {
    const fmtCardsHtml = EVENT_FORMATS
      .filter(f => supportedFmts.includes(f.id))
      .map(f => {
        const active = d.selectedFormat === f.id;
        return `
          <button type="button" class="evt-format-card${active ? ' active' : ''}" aria-pressed="${active}" onclick="evtWizardSelectFormat('${evtEsc(f.id)}')">
            <div class="evt-format-icon">${evtFormatDiagramSvg(f.id)}</div>
            <div class="evt-format-copy">
              <strong>${evtEsc(f.label)}</strong>
              <span>${evtEsc(f.desc)}</span>
            </div>
          </button>
        `;
      }).join('');

    const countBtnsHtml = supportedCounts.map(n => {
      const active = Number(d.selectedPhotoCount) === Number(n);
      return `
        <button type="button" class="evt-count-btn${active ? ' active' : ''}" aria-pressed="${active}" onclick="evtWizardSelectPhotoCount(${n})">
          <span class="evt-count-num">${n}</span>
          <span class="evt-count-label">photo${n === 1 ? '' : 's'}</span>
        </button>
      `;
    }).join('');

    bodyHtml = `
      <div class="evt-wiz-section">
        <div class="evt-step-intro">
          <h3>Print Settings</h3>
          <p>${defCustomized
            ? `Your default design ("${evtEsc(defEntry.name)}") is customized with a fixed ${evtEsc(getFormatMeta(d.selectedFormat).label)} print size. Edit or reset it in Step 2 to change dimensions.`
            : (isSigSelected
                ? `Only formats and photo counts supported by ${evtEsc(resolvedCol.name)} are shown.`
                : `This template uses a fixed format and photo count. Switch designs in Step 2 to change them.`)}</p>
        </div>

        <div class="evt-print-split">
          <div class="evt-print-preview-pane">
            <div class="evt-preview-stage">
              ${resolvedThumb
                ? `<img src="${resolvedThumb}" alt="${evtEsc(defEntry ? defEntry.name : (resolved ? resolved.name : 'Selected design'))}" />`
                : `<div class="evt-thumb-fallback">${evtEsc(resolvedCol.name)}</div>`
              }
            </div>
            <div class="evt-preview-caption">
              <strong>${evtEsc(defEntry ? defEntry.name : resolvedCol.name)}</strong>
              <span>${evtEsc(getFormatMeta(d.selectedFormat).label)} · ${d.selectedPhotoCount} photo${d.selectedPhotoCount === 1 ? '' : 's'}</span>
            </div>
          </div>

          <div class="evt-print-controls">
            <div class="evt-control-block">
              <div class="evt-control-label">Print Format</div>
              <div class="evt-format-grid">${fmtCardsHtml}</div>
            </div>

            <div class="evt-control-block">
              <div class="evt-control-label">Photos per Print</div>
              <div class="evt-count-grid">${countBtnsHtml}</div>
            </div>

            ${d.guestMode !== 'locked' && supportedFmts.length > 1 ? `
              <div class="evt-divider-row">
                <button type="button" class="evt-disclosure-btn" aria-expanded="${evtWizardShowGuestExtraFormats}" onclick="evtWizardToggleExtraFormatsDisclosure()">
                  <span>Optional: allow extra print formats for guests</span>
                  <span class="evt-disclosure-meta">${evtWizardShowGuestExtraFormats ? 'Hide' : 'Customize'}</span>
                </button>
                ${evtWizardShowGuestExtraFormats ? `
                  <div class="evt-extra-fmt-row">
                    ${EVENT_FORMATS.map(f => {
                      const isPrimary = f.id === d.selectedFormat;
                      const on = isPrimary || (d.extraFormats ? d.extraFormats[f.id] !== false : true);
                      return `
                        <label class="evt-inline-chk evt-touch-chk">
                          <input type="checkbox" ${on ? 'checked' : ''} ${isPrimary ? 'disabled' : ''} onchange="evtWizardToggleExtraFormat('${evtEsc(f.id)}', this.checked)" />
                          <span>${evtEsc(f.label)}${isPrimary ? ' (default)' : ''}</span>
                        </label>
                      `;
                    }).join('')}
                  </div>
                ` : ''}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  } else if (evtWizardStep === 4) {
    const isLocked = d.guestMode === 'locked';
    const layoutTotal = Array.isArray(d.eventLayouts) ? d.eventLayouts.length : 1;
    bodyHtml = `
      <div class="evt-wiz-section">
        <div class="evt-step-intro">
          <h3>Guest Experience</h3>
          <p>Decide whether guests can browse your selected designs before their session or start right away with your default look.</p>
        </div>

        <div class="evt-guest-choice-grid" role="radiogroup" aria-label="Guest experience mode">
          <button type="button" class="evt-guest-card${!isLocked ? ' active' : ''}" role="radio" aria-checked="${!isLocked}" onclick="evtWizardSetGuestMode('select')">
            <div class="evt-guest-icon" aria-hidden="true">
              <svg viewBox="0 0 36 36" width="32" height="32" fill="none">
                <rect x="4" y="4" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.7"/>
                <rect x="20" y="4" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.7"/>
                <rect x="4" y="20" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.7"/>
                <rect x="20" y="20" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.7"/>
              </svg>
            </div>
            <strong>Guest Selection</strong>
            <p>Guests can choose from your approved layouts and print formats before taking photos.</p>
            <span class="evt-choice-state">${!isLocked ? 'Selected' : 'Choose this option'}</span>
          </button>

          <button type="button" class="evt-guest-card${isLocked ? ' active' : ''}" role="radio" aria-checked="${isLocked}" onclick="evtWizardSetGuestMode('locked')">
            <div class="evt-guest-icon" aria-hidden="true">
              <svg viewBox="0 0 36 36" width="32" height="32" fill="none">
                <rect x="7" y="16" width="22" height="15" rx="2.5" stroke="currentColor" stroke-width="1.7"/>
                <path d="M12 16v-4a6 6 0 0 1 12 0v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                <circle cx="18" cy="23.5" r="2" fill="currentColor"/>
              </svg>
            </div>
            <strong>Admin Locked</strong>
            <p>Guests cannot change your default design or print format. They go straight to the camera.</p>
            <span class="evt-choice-state">${isLocked ? 'Selected' : 'Choose this option'}</span>
          </button>
        </div>

        ${isLocked && layoutTotal > 1 ? `
          <div class="evt-compat-note" role="status">
            Admin Locked uses your <strong>Default</strong> layout only. Guests will not see the other ${layoutTotal - 1} selected layouts unless you switch back to Guest Selection.
          </div>
        ` : ''}

        ${!isLocked ? `
          <div class="evt-scope-panel">
            <div class="evt-control-label">Which designs should guests see?</div>
            <div class="evt-scope-row">
              <button type="button" class="evt-scope-btn${d.guestScope === 'selected' ? ' active' : ''}" aria-pressed="${d.guestScope === 'selected'}" onclick="evtWizardSetGuestScope('selected')">
                Selected designs only (${layoutTotal})
              </button>
              <button type="button" class="evt-scope-btn${d.guestScope === 'collection' ? ' active' : ''}" aria-pressed="${d.guestScope === 'collection'}" onclick="evtWizardSetGuestScope('collection')">
                ${evtEsc(resolvedCol.name)} only
              </button>
              <button type="button" class="evt-scope-btn${d.guestScope === 'all' ? ' active' : ''}" aria-pressed="${d.guestScope === 'all'}" onclick="evtWizardSetGuestScope('all')">
                All approved collections
              </button>
              ${d.mode === 'edit' ? `
                <button type="button" class="evt-scope-btn${d.guestScope === 'keep' ? ' active' : ''}" aria-pressed="${d.guestScope === 'keep'}" onclick="evtWizardSetGuestScope('keep')">
                  Keep existing selection
                </button>
              ` : ''}
            </div>
          </div>
        ` : ''}

        <div class="evt-scope-panel evt-guestbook-panel">
          <div class="evt-control-label">Event Guestbook</div>
          <p class="hint" style="margin:0 0 10px;">Override Audio and Video Guestbook availability for this event. Default Appearance settings are automatically restored when this event finishes, resets, or deactivates.</p>
          <div class="evt-gb-checks">
            <label class="check-row"><input type="checkbox" ${d.gbAudioEnabled !== false ? 'checked' : ''} onchange="evtWizardToggleGuestbook('gbAudioEnabled', this.checked)" /> Audio Guestbook</label>
            <label class="check-row"><input type="checkbox" ${d.gbVideoEnabled !== false ? 'checked' : ''} onchange="evtWizardToggleGuestbook('gbVideoEnabled', this.checked)" /> Video Guestbook</label>
            <label class="check-row"><input type="checkbox" ${d.gbStandaloneEnabled !== false ? 'checked' : ''} onchange="evtWizardToggleGuestbook('gbStandaloneEnabled', this.checked)" /> Standalone Guestbook on Style Screen (no photos required)</label>
          </div>
        </div>
      </div>
    `;
  } else {
    // Step 5 — Review & Save
    const fmtLabel = getFormatMeta(d.selectedFormat).label;
    const selKeys = Array.isArray(d.selectedTemplateKeys) ? d.selectedTemplateKeys : [];
    const selNames = selKeys.map(getWizardSelectionLabel);
    const layouts = Array.isArray(d.eventLayouts) ? d.eventLayouts : [];
    const customCount = layouts.filter(isEventEntryCustomized).length;
    const guestLabel = d.guestMode === 'locked'
      ? 'Admin Locked — guests start with your default design only'
      : (d.guestScope === 'selected'
          ? `Guest Selection — ${layouts.length || selNames.length} selected design${(layouts.length || selNames.length) === 1 ? '' : 's'}`
          : (d.guestScope === 'collection'
              ? `Guest Selection — ${resolvedCol.name} layouts`
              : (d.guestScope === 'all' ? 'Guest Selection — all approved collections' : 'Guest Selection — existing approved selection')));

    const reviewLayoutsHtml = layouts.length ? `
      <div class="evt-review-layouts-strip">
        ${layouts.map(el => {
          const thumb = getEventEntryThumbSrc(el);
          const custom = isEventEntryCustomized(el);
          return `
            <div class="evt-review-mini-card">
              <div class="evt-review-mini-thumb">
                ${thumb ? `<img src="${thumb}" alt="${evtEsc(el.name)}" loading="lazy" />` : `<div class="evt-thumb-fallback">${evtEsc(getFormatMeta(el.format).short)}</div>`}
              </div>
              <div class="evt-review-mini-meta">
                <div class="evt-review-mini-name">${evtEsc(el.name)}</div>
                <div class="evt-review-mini-sub">${evtEsc(getFormatMeta(el.format).short)} · ${el.photoCount}P${el.isDefault ? ' · Default' : ''}${custom ? ' · Customized' : ''}</div>
              </div>
              <button type="button" class="evt-text-action" onclick="evtWizardEditEntryDesign('${evtEsc(el.entryId)}')">Edit Design</button>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    bodyHtml = `
      <div class="evt-wiz-section">
        <div class="evt-step-intro">
          <h3>Review &amp; Save</h3>
          <p>Double-check your setup before saving. You can customize any design or edit any step anytime later.</p>
        </div>

        <div class="evt-review-split">
          <div class="evt-print-preview-pane">
            <div class="evt-preview-stage">
              ${resolvedThumb
                ? `<img src="${resolvedThumb}" alt="${evtEsc(defEntry ? defEntry.name : (resolved ? resolved.name : 'Selected design'))}" />`
                : `<div class="evt-thumb-fallback">${evtEsc(resolvedCol.name)}</div>`
              }
            </div>
            <div class="evt-preview-caption">
              <strong>${evtEsc(defEntry ? defEntry.name : (resolved ? resolved.shortName : resolvedCol.name))}</strong>
              <span>${evtEsc(fmtLabel)} · ${d.selectedPhotoCount} photo${d.selectedPhotoCount === 1 ? '' : 's'}</span>
            </div>
          </div>

          <div class="evt-review-list">
            <div class="evt-review-row">
              <div>
                <div class="evt-review-k">Event Name</div>
                <div class="evt-review-v">${evtEsc(d.name || 'Untitled event')}</div>
              </div>
              <button type="button" class="evt-text-action" onclick="evtWizardSetStep(1)">Edit</button>
            </div>
            <div class="evt-review-row">
              <div>
                <div class="evt-review-k">Names &amp; Date</div>
                <div class="evt-review-v">${evtEsc([d.celebrantName || d.name, d.eventDate || 'No date set'].filter(Boolean).join(' · '))}</div>
              </div>
              <button type="button" class="evt-text-action" onclick="evtWizardSetStep(1)">Edit</button>
            </div>
            <div class="evt-review-row">
              <div>
                <div class="evt-review-k">Branding</div>
                <div class="evt-review-v">${d.brandEnabled ? 'MemoryTab logo shown on prints' : 'No logo overlay'}${d.printMessage ? ` · ${evtEsc(d.printMessage)}` : ''}</div>
              </div>
              <button type="button" class="evt-text-action" onclick="evtWizardSetStep(1)">Edit</button>
            </div>
            <div class="evt-review-row">
              <div style="min-width:0;flex:1;">
                <div class="evt-review-k">${layouts.length > 1 || selNames.length > 1 ? `Selected Designs (${layouts.length}${customCount ? `, ${customCount} customized` : ''})` : 'Selected Design'}</div>
                <div class="evt-review-v">${layouts.length > 1
                  ? `${evtEsc(layouts.slice(0, 6).map(x => x.name).join(', '))}${layouts.length > 6 ? ` + ${layouts.length - 6} more` : ''}`
                  : (selNames.length > 1
                      ? `${evtEsc(selNames.slice(0, 6).join(', '))}${selNames.length > 6 ? ` + ${selNames.length - 6} more` : ''}`
                      : (defEntry
                          ? evtEsc(defEntry.name)
                          : (resolved
                              ? (resolved.isSignaturePreset ? evtEsc(resolved.name) : `${evtEsc(resolvedCol.name)} · ${evtEsc(resolved.name)}`)
                              : evtEsc(resolvedCol.name))))}</div>
                ${reviewLayoutsHtml}
              </div>
              <button type="button" class="evt-text-action" onclick="evtWizardSetStep(2)">Edit</button>
            </div>
            <div class="evt-review-row">
              <div>
                <div class="evt-review-k">Print Format &amp; Photo Count</div>
                <div class="evt-review-v">${evtEsc(fmtLabel)} · ${d.selectedPhotoCount} photo${d.selectedPhotoCount === 1 ? '' : 's'}</div>
              </div>
              <button type="button" class="evt-text-action" onclick="evtWizardSetStep(3)">Edit</button>
            </div>
            <div class="evt-review-row">
              <div>
                <div class="evt-review-k">Guest Experience</div>
                <div class="evt-review-v">${evtEsc(guestLabel)}</div>
              </div>
              <button type="button" class="evt-text-action" onclick="evtWizardSetStep(4)">Edit</button>
            </div>

            ${d.mode === 'create' ? `
              <label class="evt-inline-chk evt-touch-chk evt-activate-toggle">
                <input type="checkbox" ${d.activateOnSave ? 'checked' : ''} onchange="evtWizardField('activateOnSave', this.checked)" />
                <span>Make this the active event right away</span>
              </label>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="evt-shell-inner evt-wizard-shell">
      <div class="evt-wiz-header">
        <button type="button" class="evt-back-link" onclick="cancelEventWizard()">← Back to Events</button>
        <h2 class="evt-page-title">${d.mode === 'edit' ? `Edit Event` : 'Create New Event'}</h2>
      </div>

      <nav class="evt-stepper" aria-label="Event setup steps">
        ${stepperHtml}
      </nav>

      <div class="evt-wiz-card">
        ${bodyHtml}
      </div>

      <footer class="evt-wiz-footer">
        <div class="evt-wiz-footer-left">
          <button type="button" class="btn-secondary evt-action-btn" onclick="cancelEventWizard()">Cancel</button>
        </div>
        <div class="evt-wiz-footer-right">
          ${evtWizardStep > 1
            ? `<button type="button" class="btn-secondary evt-action-btn" onclick="evtWizardSetStep(${evtWizardStep - 1})">Back</button>`
            : ''
          }
          ${evtWizardStep < 5
            ? `<button type="button" class="btn-primary evt-cta-btn" onclick="evtWizardSetStep(${evtWizardStep + 1})">Continue</button>`
            : `<button type="button" class="btn-primary evt-cta-btn" onclick="saveEventWizard()">Save Event</button>`
          }
        </div>
      </footer>
    </div>
  `;
}

/* ---------- Main Entry Point ---------- */

function renderEventPresetsAdmin() {
  const root = document.getElementById('event-preset-manager-root');
  if (!root) return;
  ensureEventPresetConfigState();

  if (evtUiView === 'wizard' && evtWizardDraft) {
    root.innerHTML = renderEventWizardHtml();
    if (evtWizardStep === 2) {
      renderEvtWizardDesignGridOnly();
    }
    return;
  }

  evtUiView = 'dashboard';
  root.innerHTML = renderEventDashboardHtml();
  if (!evtUiResetModalState) {
    refreshAllEventRecoverableCaches();
  }
}
