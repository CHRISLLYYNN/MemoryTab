/* =========================================================
   EVENT DESIGN PRESET MANAGER
   Extends MemoryTab's existing Admin & config store so each
   event keeps its own isolated design, collection, format,
   photo count, branding, and guest-mode configuration.
   Reuses existing LAYOUTS, PHOTO4R_TEMPLATES, makeLayoutThumb,
   make4RThumb, layout-inspect-modal, and saveConfig().
   ========================================================= */

const EVENT_COLLECTIONS = [
  {
    id: 'sage_botanical',
    name: 'Sage & Botanical',
    desc: 'Soft greenery, wedding stationery, delicate serif framing',
    bgPreset: 'sage-botanical',
    swatch: 'linear-gradient(135deg,#eef4ec,#cddcc8)'
  },
  {
    id: 'soft_picnic',
    name: 'Soft Picnic / Gingham',
    desc: 'Airy woven gingham, scrapbook notes, playful diary layouts',
    bgPreset: 'soft-picnic',
    swatch: 'repeating-linear-gradient(0deg,rgba(218,165,172,0.34) 0 10px,transparent 10px 20px),repeating-linear-gradient(90deg,rgba(218,165,172,0.34) 0 10px,transparent 10px 20px),#fffdf8'
  },
  {
    id: 'editorial_bw',
    name: 'Editorial Black & White',
    desc: 'Korean magazine minimalism, film archive, monochrome luxury',
    bgPreset: 'editorial-bw',
    swatch: 'linear-gradient(135deg,#ffffff 0%,#ecece8 54%,#181818 100%)'
  },
  {
    id: 'existing',
    name: 'Existing MemoryTab Templates',
    desc: 'Signature MemoryTab classics and all custom saved layouts',
    bgPreset: '',
    swatch: 'linear-gradient(135deg,#f5f2eb,#ddd5c7)'
  }
];

const EVENT_FORMATS = [
  { id: '4x6',     label: '4R Portrait',     short: '4×6 Port',  is4R: true  },
  { id: '4x6l',    label: '4R Landscape',    short: '4×6 Land',  is4R: true  },
  { id: '2x6',     label: '2×6 Photo Strip', short: '2×6 ×2',    is4R: true  },
  { id: 'receipt', label: 'Receipt Printing', short: '80mm Rec', is4R: false }
];

const EVENT_PHOTO_COUNTS = [1, 2, 3, 4];

const EVENT_RECEIPT_COLLECTION_MAP = {
  // Sage & Botanical
  modern_wedding: 'sage_botanical',
  minimal_romance: 'sage_botanical',
  summer_journal: 'sage_botanical',
  soft_pastel: 'sage_botanical',
  heart: 'sage_botanical',
  postcard: 'sage_botanical',
  // Soft Picnic / Gingham
  birthday_diary: 'soft_picnic',
  photo_diary: 'soft_picnic',
  diary: 'soft_picnic',
  scrapbook: 'soft_picnic',
  polaroid: 'soft_picnic',
  stamps: 'soft_picnic',
  vintage_memories: 'soft_picnic',
  memory: 'soft_picnic',
  // Editorial Black & White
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
  // Sage & Botanical
  d: 'sage_botanical',
  e: 'sage_botanical',
  f: 'sage_botanical',
  g: 'sage_botanical',
  k: 'sage_botanical',
  calendar2027: 'sage_botanical',
  lovestory: 'sage_botanical',
  // Soft Picnic / Gingham
  c: 'soft_picnic',
  i: 'soft_picnic',
  j: 'soft_picnic',
  a: 'soft_picnic',
  b: 'soft_picnic',
  daypass: 'soft_picnic',
  instacollage: 'soft_picnic',
  tinyarchive: 'soft_picnic',
  leopard: 'soft_picnic',
  // Editorial Black & White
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
const DEFAULT_EVENT_COLLECTIONS = { sage_botanical: true, soft_picnic: true, editorial_bw: true, existing: true };

// Internal Admin UI filter state (never persisted inside guest state)
let evtUiCollectionFilter = 'all';
let evtUiFormatFilter = 'all';
let evtUiSearch = '';
let evtUiConfirmDeleteId = '';
let evtUiEditingId = '';
let evtUiModalMode = ''; // '' | 'create' | 'edit'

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
  // Ensure activeEventPresetId still references an existing preset
  if (config.activeEventPresetId && !config.eventPresets.some(p => p && p.id === config.activeEventPresetId)) {
    config.activeEventPresetId = '';
  }
}

function getCollectionMeta(colId) {
  return EVENT_COLLECTIONS.find(c => c.id === colId) || EVENT_COLLECTIONS[3];
}

function get4RTemplateCollection(id) {
  if (!id || String(id).startsWith('custom_')) return 'existing';
  return EVENT_4R_COLLECTION_MAP[id] || 'existing';
}

function getReceiptTemplateCollection(id) {
  if (!id || String(id).startsWith('custom_')) return 'existing';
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
      isCustom: !!t.isCustom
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
      isCustom: !!L.isCustom
    });
  });
  return out;
}

function isEventPhotoCountStrict() {
  ensureEventPresetConfigState();
  const c = config.enabledPhotoCounts;
  return !(c['1'] !== false && c['2'] !== false && c['3'] !== false && c['4'] !== false);
}

function isEventPhotoCountAllowed(count) {
  ensureEventPresetConfigState();
  const n = Number(count) || 1;
  // When Admin keeps all 1-4 enabled (default), also keep legacy 5+/6/9 templates visible
  if (!isEventPhotoCountStrict()) return true;
  if (n >= 1 && n <= 4) return config.enabledPhotoCounts[String(n)] !== false;
  return false;
}

function isEventTemplateAllowed(item, opts) {
  ensureEventPresetConfigState();
  opts = opts || {};
  if (!item) return false;
  if (!opts.ignoreFormat && config.enabledFormats[item.format] === false) return false;
  if (!opts.ignoreCount && !isEventPhotoCountAllowed(item.count)) return false;
  if (!opts.ignoreCollection && config.enabledCollections[item.collection] === false) return false;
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

function getAllowedTemplatesForGuest(mode) {
  const catalog = getAllCatalogTemplates();
  return catalog.filter(item => {
    if (mode === 'photo4r' && !item.is4R) return false;
    if (mode === 'thermal' && item.is4R) return false;
    return isEventTemplateAllowed(item);
  });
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

  // Keep default printMode aligned with valid available modes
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
    // Also count 5+ photo templates for total reporting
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
    return 'Warning: No valid templates match the active format, photo count, and collection filters.';
  }
  const defText = res.template
    ? `${res.template.name} (${res.template.count} photo${res.template.count > 1 ? 's' : ''} · ${res.template.format === 'receipt' ? 'Receipt' : res.template.format.toUpperCase()})`
    : 'Default layout';
  if (locked) {
    return `Admin Locked: Guests skip style and layout pickers and go straight to capture with ${defText}.`;
  }
  const parts = [];
  if (res.allowed4RCount) parts.push(`${res.allowed4RCount} 4R/strip`);
  if (res.allowedRcptCount) parts.push(`${res.allowedRcptCount} receipt`);
  return `Guest Selection: Guests can choose from ${parts.join(' and ')} enabled template${(res.allowed4RCount + res.allowedRcptCount) === 1 ? '' : 's'}. Default: ${defText}.`;
}

/* ---------- Snapshot, CRUD, Activation & Restore ---------- */

function captureCurrentEventSnapshot() {
  ensureEventPresetConfigState();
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
    captureSoundOverrideEnabled: !!(activePresetForSoundSnapshot() && activePresetForSoundSnapshot().settings && activePresetForSoundSnapshot().settings.captureSoundOverrideEnabled),
    captureSoundOverride: (activePresetForSoundSnapshot() && activePresetForSoundSnapshot().settings && activePresetForSoundSnapshot().settings.captureSoundOverride)
      ? evtClone(activePresetForSoundSnapshot().settings.captureSoundOverride)
      : null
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

  // Merge template flags carefully so newly added built-in or custom layouts remain intact
  if (snap.enabled4RTemplates && typeof snap.enabled4RTemplates === 'object') {
    const next4R = Object.assign({}, config.enabled4RTemplates);
    Object.keys(snap.enabled4RTemplates).forEach(k => { next4R[k] = !!snap.enabled4RTemplates[k]; });
    config.enabled4RTemplates = next4R;
  }
  if (snap.enabledLayouts && typeof snap.enabledLayouts === 'object') {
    const nextRcpt = Object.assign({}, config.enabledLayouts);
    Object.keys(snap.enabledLayouts).forEach(k => { nextRcpt[k] = !!snap.enabledLayouts[k]; });
    config.enabledLayouts = nextRcpt;
  }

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

  syncPrintModeFlagsFromFormats();

  // Invalidate cached previews so event backdrop & branding changes show up immediately
  if (typeof thumb4RCache !== 'undefined' && thumb4RCache) {
    Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
  }
  if (typeof lastBuiltPrintMode !== 'undefined') lastBuiltPrintMode = null;

  if (!opts.silent) {
    if (typeof syncAdminFields === 'function') syncAdminFields();
    if (typeof applyAdminSettings === 'function') applyAdminSettings();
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
  active.settings = captureCurrentEventSnapshot();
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

  // Save current edits back to whichever preset was active before creating a new one
  commitLiveChangesToActivePreset();
  const prevSnap = captureCurrentEventSnapshot();

  const snap = captureCurrentEventSnapshot();
  snap.eventTitle = cleanName;
  snap.printEventName = cleanName;
  snap.printEventDate = cleanDate;
  snap.captureSoundOverrideEnabled = false;
  snap.captureSoundOverride = null;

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

function duplicateEventPreset(id) {
  ensureEventPresetConfigState();
  const src = config.eventPresets.find(p => p && p.id === id);
  if (!src) return null;
  if (config.activeEventPresetId === src.id) commitLiveChangesToActivePreset();
  const now = new Date().toISOString();
  const copy = {
    id: generateEventPresetId(),
    name: `${src.name} (Copy)`,
    eventDate: src.eventDate || '',
    createdAt: now,
    updatedAt: now,
    settings: evtClone(src.settings || captureCurrentEventSnapshot())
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
  if (config.activeEventPresetId === target.id) {
    if (!opts.silent && typeof showToast === 'function') showToast(`"${target.name}" is already active.`);
    return true;
  }
  // Persist current live configuration back to the outgoing active preset
  const prevPreset = getActiveEventPreset();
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
  if (!opts.silent && typeof showToast === 'function') showToast(`Activated event: "${target.name}".`);
  return true;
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

  config.activeEventPresetId = (prev.presetId && config.eventPresets.some(p => p && p.id === prev.presetId))
    ? prev.presetId : '';
  config.previousActiveEventSnapshot = outgoingMeta;
  applyEventSnapshot(prev.settings);
  if (typeof showToast === 'function') showToast(`Restored "${prev.label || 'previous configuration'}".`);
  return true;
}

function deleteEventPreset(id) {
  ensureEventPresetConfigState();
  const idx = config.eventPresets.findIndex(p => p && p.id === id);
  if (idx < 0) return false;
  const removed = config.eventPresets[idx];
  config.eventPresets.splice(idx, 1);
  if (config.activeEventPresetId === id) {
    config.activeEventPresetId = '';
  }
  evtUiConfirmDeleteId = '';
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') showToast(`Deleted event preset "${removed.name}".`);
  return true;
}

function saveActiveEventPresetNow() {
  ensureEventPresetConfigState();
  const active = getActiveEventPreset();
  if (!active) {
    openEventPresetModal('create');
    return;
  }
  commitLiveChangesToActivePreset();
  active.eventDate = config.printEventDate || '';
  if (typeof saveConfig === 'function') saveConfig();
  renderEventPresetsAdmin();
  if (typeof showToast === 'function') showToast(`Saved changes to "${active.name}".`);
}

/* ---------- Modal Create / Edit ---------- */

function openEventPresetModal(mode, id) {
  evtUiModalMode = mode;
  evtUiEditingId = id || '';
  const modal = document.getElementById('evt-preset-modal');
  const titleEl = document.getElementById('evt-modal-title');
  const nameEl = document.getElementById('evt-modal-name');
  const dateEl = document.getElementById('evt-modal-date');
  const submitEl = document.getElementById('evt-modal-submit');
  if (!modal || !nameEl || !dateEl) return;

  if (mode === 'edit') {
    const p = config.eventPresets.find(x => x && x.id === id);
    if (!p) return;
    if (titleEl) titleEl.textContent = 'Edit Event Preset';
    if (submitEl) submitEl.textContent = 'Save Changes';
    nameEl.value = p.name || '';
    dateEl.value = p.eventDate || (p.settings && p.settings.printEventDate) || '';
  } else {
    if (titleEl) titleEl.textContent = 'New Event Preset';
    if (submitEl) submitEl.textContent = 'Create & Activate';
    nameEl.value = '';
    dateEl.value = '';
  }
  modal.hidden = false;
  modal.classList.add('active');
  setTimeout(() => nameEl.focus(), 40);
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

/* ---------- Live Form Handlers ---------- */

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
  const sumEl = document.getElementById('evt-guest-mode-summary');
  if (sumEl) sumEl.textContent = eventModePreviewSummary();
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

function setEvtUiCollectionFilter(val) {
  evtUiCollectionFilter = val || 'all';
  renderEventPresetsAdmin();
}

function setEvtUiFormatFilter(val) {
  evtUiFormatFilter = val || 'all';
  renderEventPresetsAdmin();
}

function setEvtUiSearch(val) {
  evtUiSearch = String(val || '').trim().toLowerCase();
  renderEventTemplateGridOnly();
}

function askDeleteEventPreset(id) {
  evtUiConfirmDeleteId = (evtUiConfirmDeleteId === id) ? '' : id;
  renderEventPresetsAdmin();
}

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

function openEventTemplatePreview(is4R, id) {
  const modal = document.getElementById('layout-inspect-modal');
  const img = document.getElementById('layout-inspect-img');
  const titleEl = document.getElementById('layout-inspect-title');
  const metaEl = document.getElementById('layout-inspect-meta');
  const useBtn = document.getElementById('layout-inspect-use-btn');
  if (!modal || !img) return;
  const item = getAllCatalogTemplates().find(x => x.is4R === !!is4R && x.id === id);
  if (!item) return;
  const src = is4R
    ? (typeof make4RThumb === 'function' ? make4RThumb(id) : '')
    : (typeof makeLayoutThumb === 'function' ? makeLayoutThumb(id) : '');
  img.src = src;
  img.alt = item.name;
  if (titleEl) titleEl.textContent = item.name;
  const fmtMeta = EVENT_FORMATS.find(f => f.id === item.format);
  if (metaEl) {
    metaEl.textContent = `${getCollectionMeta(item.collection).name} · ${fmtMeta ? fmtMeta.label : item.format} · ${item.count} photo${item.count > 1 ? 's' : ''}`;
  }
  if (useBtn) {
    if (!evtSavedInspectBtn) {
      evtSavedInspectBtn = { html: useBtn.innerHTML, onclick: useBtn.onclick };
    }
    useBtn.textContent = '★ Set as Event Default';
    useBtn.onclick = () => {
      setEventDefaultTemplate(!!is4R, id);
      if (typeof closeLayoutInspect === 'function') closeLayoutInspect();
      restoreEventPreviewModalBtn();
    };
  }
  modal.hidden = false;
  modal.classList.add('active');
}

/* ---------- Admin DOM Rendering ---------- */

function renderEventTemplateGridOnly() {
  const grid = document.getElementById('evt-template-grid');
  if (!grid) return;
  const catalog = getAllCatalogTemplates();
  const filtered = catalog.filter(item => {
    if (evtUiCollectionFilter !== 'all' && item.collection !== evtUiCollectionFilter) return false;
    if (evtUiFormatFilter !== 'all' && item.format !== evtUiFormatFilter) return false;
    if (evtUiSearch && !item.name.toLowerCase().includes(evtUiSearch) && !item.id.toLowerCase().includes(evtUiSearch)) return false;
    return true;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="evt-empty-note">No templates match the current filter.</div>`;
    return;
  }

  const def4R = config.photo4rStyle || 'd';
  const defRcpt = config.eventDefaultReceiptLayout || 'receipt';
  const fmtMap = Object.fromEntries(EVENT_FORMATS.map(f => [f.id, f.short]));

  grid.innerHTML = filtered.map(item => {
    const individuallyOn = item.is4R
      ? config.enabled4RTemplates[item.id] !== false
      : config.enabledLayouts[item.id] !== false;
    const guestVisible = isEventTemplateAllowed(item);
    const isDefault = item.is4R ? (item.id === def4R) : (item.id === defRcpt);
    const colMeta = getCollectionMeta(item.collection);
    const thumb = item.is4R
      ? (typeof make4RThumb === 'function' ? make4RThumb(item.id) : '')
      : (typeof makeLayoutThumb === 'function' ? makeLayoutThumb(item.id) : '');

    return `
      <div class="evt-tpl-card${guestVisible ? '' : ' muted'}${isDefault ? ' is-default' : ''}">
        <div class="evt-tpl-thumb-wrap" onclick="openEventTemplatePreview(${item.is4R}, '${evtEsc(item.id)}')">
          <img src="${thumb}" alt="${evtEsc(item.name)}" loading="lazy" />
          ${isDefault ? '<span class="evt-tpl-badge">Default</span>' : ''}
          ${!guestVisible && individuallyOn ? '<span class="evt-tpl-badge warn">Filtered</span>' : ''}
        </div>
        <div class="evt-tpl-info">
          <div class="evt-tpl-name" title="${evtEsc(item.name)}">${evtEsc(item.name)}</div>
          <div class="evt-tpl-meta">${evtEsc(fmtMap[item.format] || item.format)} · ${item.count} photo${item.count > 1 ? 's' : ''} · ${evtEsc(colMeta.name.split(' ')[0])}</div>
        </div>
        <div class="evt-tpl-actions">
          <label class="evt-tpl-chk" title="Allow guests to choose this template">
            <input type="checkbox" ${individuallyOn ? 'checked' : ''} onchange="toggleEventSingleTemplate(${item.is4R}, '${evtEsc(item.id)}', this.checked)" />
            <span>Show</span>
          </label>
          <button type="button" class="evt-mini-btn" onclick="openEventTemplatePreview(${item.is4R}, '${evtEsc(item.id)}')">Preview</button>
          <button type="button" class="evt-mini-btn${isDefault ? ' active' : ''}" onclick="setEventDefaultTemplate(${item.is4R}, '${evtEsc(item.id)}')" title="Set as default">${isDefault ? '★ Default' : '☆ Default'}</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderEventPresetsAdmin() {
  const root = document.getElementById('event-preset-manager-root');
  if (!root) return;
  ensureEventPresetConfigState();

  const active = getActiveEventPreset();
  const prev = config.previousActiveEventSnapshot;
  const matrix = buildValidFormatPhotoMatrix();
  const catalog = getAllCatalogTemplates();
  const totalGuestAllowed = catalog.filter(it => isEventTemplateAllowed(it)).length;
  const summaryText = eventModePreviewSummary();

  // 1. Saved Event Presets list card
  const presetsHtml = config.eventPresets.length
    ? config.eventPresets.map(p => {
        const isAct = p.id === config.activeEventPresetId;
        const modeTxt = (p.settings && p.settings.eventGuestMode === 'locked') ? 'Admin Locked' : 'Guest Selection';
        const fmts = (p.settings && p.settings.enabledFormats) || DEFAULT_EVENT_FORMATS;
        const fmtList = EVENT_FORMATS.filter(f => fmts[f.id] !== false).map(f => f.short).join(' · ') || 'None';
        const confirming = evtUiConfirmDeleteId === p.id;
        return `
          <div class="evt-preset-item${isAct ? ' active' : ''}">
            <div class="evt-preset-main">
              <div class="evt-preset-title-row">
                <b>${evtEsc(p.name)}</b>
                ${isAct ? '<span class="evt-tag active">Active</span>' : ''}
                <span class="evt-tag">${evtEsc(modeTxt)}</span>
              </div>
              <div class="evt-preset-meta">
                ${p.eventDate ? `<span>Date: ${evtEsc(p.eventDate)}</span>` : '<span>No date set</span>'}
                <span>·</span>
                <span>${evtEsc(fmtList)}</span>
              </div>
            </div>
            <div class="evt-preset-btns">
              ${isAct
                ? `<button type="button" class="btn-secondary evt-btn-sm" onclick="saveActiveEventPresetNow()">Save Active</button>`
                : `<button type="button" class="btn-primary evt-btn-sm" onclick="activateEventPreset('${evtEsc(p.id)}')">Activate</button>`
              }
              <button type="button" class="btn-secondary evt-btn-sm" onclick="openEventPresetModal('edit', '${evtEsc(p.id)}')">Edit</button>
              <button type="button" class="btn-secondary evt-btn-sm" onclick="duplicateEventPreset('${evtEsc(p.id)}')">Duplicate</button>
              ${confirming
                ? `<button type="button" class="btn-danger evt-btn-sm" onclick="deleteEventPreset('${evtEsc(p.id)}')">Confirm Delete</button>
                   <button type="button" class="btn-secondary evt-btn-sm" onclick="askDeleteEventPreset('')">Cancel</button>`
                : `<button type="button" class="btn-secondary evt-btn-sm" onclick="askDeleteEventPreset('${evtEsc(p.id)}')">Delete</button>`
              }
            </div>
          </div>
        `;
      }).join('')
    : `<div class="evt-empty-note">No saved event presets yet. Click <b>+ New Event</b> to save your current configuration as a reusable event preset.</div>`;

  // 2. Collections cards
  const collectionsHtml = EVENT_COLLECTIONS.map(col => {
    const items = catalog.filter(x => x.collection === col.id);
    const enabledCount = items.filter(x => isEventTemplateAllowed(x)).length;
    const on = config.enabledCollections[col.id] !== false;
    return `
      <div class="evt-col-card${on ? ' enabled' : ''}">
        <div class="evt-col-swatch" style="background:${evtEsc(col.swatch)};"></div>
        <div class="evt-col-body">
          <label class="evt-col-head">
            <input type="checkbox" ${on ? 'checked' : ''} onchange="toggleEventCollection('${evtEsc(col.id)}', this.checked)" />
            <b>${evtEsc(col.name)}</b>
          </label>
          <p class="hint" style="margin:2px 0 6px;">${evtEsc(col.desc)}</p>
          <div class="evt-col-foot">
            <span>${enabledCount} / ${items.length} visible</span>
            <div>
              <button type="button" class="evt-mini-btn" onclick="setCollectionTemplatesEnabled('${evtEsc(col.id)}', true)">All</button>
              <button type="button" class="evt-mini-btn" onclick="setCollectionTemplatesEnabled('${evtEsc(col.id)}', false)">None</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // 3. Valid format × photo count matrix
  const matrixRowsHtml = EVENT_FORMATS.map(fmt => {
    const row = matrix[fmt.id];
    const fmtOn = config.enabledFormats[fmt.id] !== false;
    const cells = EVENT_PHOTO_COUNTS.map(n => {
      const info = row.counts[n];
      const countOn = config.enabledPhotoCounts[String(n)] !== false;
      if (!info.available) {
        return `<td class="evt-mx-cell unavail" title="No ${fmt.label} template supports ${n} photo(s)">—</td>`;
      }
      const cls = (fmtOn && countOn && info.enabled > 0) ? 'valid' : 'off';
      return `<td class="evt-mx-cell ${cls}" title="${info.enabled} of ${info.available} templates visible">${info.enabled}/${info.available}</td>`;
    }).join('');
    return `
      <tr>
        <td class="evt-mx-name">${evtEsc(fmt.label)}${row.extra5Plus ? ` <small>(+${row.extra5Plus} 5+)</small>` : ''}</td>
        ${cells}
        <td class="evt-mx-total">${row.total}</td>
      </tr>
    `;
  }).join('');

  root.innerHTML = `
    <div class="evt-card evt-wide-card">
      <div class="evt-header-row">
        <div>
          <h3>Event Design Preset Manager</h3>
          <p class="hint" style="margin-bottom:0;">
            Configure the full design, print format, photo count, and guest mode for each event.
            ${active ? `Active: <b>${evtEsc(active.name)}</b>.` : 'Editing live booth configuration (not linked to a saved preset).'}
          </p>
        </div>
        <div class="evt-header-actions">
          ${prev && prev.settings
            ? `<button type="button" class="btn-secondary" onclick="restorePreviousEventConfig()">↺ Restore Previous</button>`
            : ''
          }
          <button type="button" class="btn-primary" onclick="openEventPresetModal('create')">+ New Event</button>
        </div>
      </div>
      <div class="evt-preset-list">${presetsHtml}</div>
    </div>

    <div class="evt-card">
      <h3>Guest Experience Mode</h3>
      <p class="hint">Choose whether guests pick from the active event's enabled templates and formats, or go straight to capture with your locked design.</p>
      <div class="evt-mode-switch" role="radiogroup" aria-label="Guest experience mode">
        <button type="button" class="evt-mode-btn${!isEventAdminLocked() ? ' active' : ''}" aria-pressed="${!isEventAdminLocked()}" onclick="setEventGuestMode('select')">
          <b>Guest Selection</b>
          <span>Guests choose from enabled templates, formats &amp; counts</span>
        </button>
        <button type="button" class="evt-mode-btn${isEventAdminLocked() ? ' active' : ''}" aria-pressed="${isEventAdminLocked()}" onclick="setEventGuestMode('locked')">
          <b>Admin Locked</b>
          <span>Guests cannot change design or format</span>
        </button>
      </div>
      <div class="evt-summary-banner${totalGuestAllowed === 0 ? ' warn' : ''}" id="evt-guest-mode-summary">${evtEsc(summaryText)}</div>

      <div class="form-group" style="margin-top:12px;">
        <label for="evt-default-format">Default Start Format</label>
        <select id="evt-default-format" onchange="setEventDefaultFormatPref(this.value)">
          <option value="auto"${config.eventDefaultFormat === 'auto' ? ' selected' : ''}>Auto (follow enabled formats)</option>
          <option value="4x6"${config.eventDefaultFormat === '4x6' ? ' selected' : ''}>4R Portrait</option>
          <option value="4x6l"${config.eventDefaultFormat === '4x6l' ? ' selected' : ''}>4R Landscape</option>
          <option value="2x6"${config.eventDefaultFormat === '2x6' ? ' selected' : ''}>2×6 Photo Strip</option>
          <option value="receipt"${config.eventDefaultFormat === 'receipt' ? ' selected' : ''}>Receipt Printing</option>
        </select>
      </div>
    </div>

    <div class="evt-card">
      <h3>Event-Specific Customization</h3>
      <p class="hint">These values apply to the active event only and never overwrite your saved custom layouts.</p>
      <div class="evt-form-grid">
        <div class="form-group">
          <label for="evt-inp-title">Event Title</label>
          <input type="text" id="evt-inp-title" value="${evtEsc(config.eventTitle || '')}" oninput="onEventFieldInput('eventTitle', this.value)" />
        </div>
        <div class="form-group">
          <label for="evt-inp-names">Names / Celebrant</label>
          <input type="text" id="evt-inp-names" placeholder="e.g. Sora &amp; Minho" value="${evtEsc(config.printEventName || '')}" oninput="onEventFieldInput('printEventName', this.value)" />
        </div>
        <div class="form-group">
          <label for="evt-inp-date">Event Date (Optional)</label>
          <input type="text" id="evt-inp-date" placeholder="e.g. October 18, 2026" value="${evtEsc(config.printEventDate || '')}" oninput="onEventFieldInput('printEventDate', this.value)" />
        </div>
        <div class="form-group">
          <label for="evt-inp-age">Celebration Age (Optional)</label>
          <input type="text" id="evt-inp-age" placeholder="e.g. 25" value="${evtEsc(config.celebrationAge || '')}" oninput="onEventFieldInput('celebrationAge', this.value)" />
        </div>
        <div class="form-group evt-span-2">
          <label for="evt-inp-msg">Custom Print Text / Tagline</label>
          <input type="text" id="evt-inp-msg" placeholder="Shown on prints when branding is enabled" value="${evtEsc(config.printMessage || '')}" oninput="onEventFieldInput('printMessage', this.value)" />
        </div>
        <div class="form-group">
          <label for="evt-inp-rcpt-title">Receipt Header Title</label>
          <input type="text" id="evt-inp-rcpt-title" value="${evtEsc(config.receiptHeaderTitle || '')}" oninput="onEventFieldInput('receiptHeaderTitle', this.value)" />
        </div>
        <div class="form-group">
          <label for="evt-inp-rcpt-sub">Receipt Subtitle</label>
          <input type="text" id="evt-inp-rcpt-sub" value="${evtEsc(config.receiptHeaderSub || '')}" oninput="onEventFieldInput('receiptHeaderSub', this.value)" />
        </div>
        <div class="form-group evt-span-2">
          <label for="evt-inp-rcpt-foot">Receipt Footer Text</label>
          <textarea id="evt-inp-rcpt-foot" rows="2" oninput="onEventFieldInput('receiptFooterText', this.value)">${evtEsc(config.receiptFooterText || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="evt-inline-chk">
            <input type="checkbox" ${config.brandEnabled ? 'checked' : ''} onchange="onEventFieldInput('brandEnabled', this.checked)" />
            <span>Enable MemoryTab Logo / Branding</span>
          </label>
        </div>
        <div class="form-group">
          <label for="evt-inp-brand-place">Logo Placement</label>
          <select id="evt-inp-brand-place" onchange="onEventFieldInput('brandLogoPlacement', this.value)">
            <option value="auto"${(config.brandLogoPlacement || 'auto') === 'auto' ? ' selected' : ''}>Auto (per layout)</option>
            <option value="crest"${config.brandLogoPlacement === 'crest' ? ' selected' : ''}>Top Crest</option>
            <option value="corner"${config.brandLogoPlacement === 'corner' ? ' selected' : ''}>Corner Seal</option>
            <option value="bottom"${config.brandLogoPlacement === 'bottom' ? ' selected' : ''}>Bottom Band</option>
          </select>
        </div>
      </div>
    </div>

    ${active ? (() => {
      const ovEnabled = !!(active.settings && active.settings.captureSoundOverrideEnabled);
      const ovSound = getNormalizedEventSoundOverride(active);
      const ovSilent = ovSound.profile === 'silent';
      return `
    <div class="evt-card">
      <h3>Event Capture Sound Override</h3>
      <p class="hint">By default this event uses your Appearance Settings → Capture Sound defaults. Turn this on to assign a custom sound profile only for <b>${evtEsc(active.name)}</b>.</p>
      <label class="evt-inline-chk">
        <input type="checkbox" id="evt-sound-override-enabled" ${ovEnabled ? 'checked' : ''} onchange="toggleEventCaptureSoundOverride(this.checked)" />
        <span>Override Capture Sound for this event</span>
      </label>
      ${ovEnabled ? `
      <div class="evt-sound-override-grid">
        <div class="form-group evt-span-2">
          <label for="evt-sound-profile">Event Sound Profile</label>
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
        ${(() => {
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
          if (!availLangs.length) {
            return `<div class="hint evt-span-2">No complete human voice packs installed in <code>voice-manifest.json</code>.</div>`;
          }
          const annOptionsHtml = availAnns.map(item =>
            `<option value="${evtEsc(item.value)}"${safeVoice.voiceFinalAnnouncement === item.value ? ' selected' : ''}>${evtEsc(item.label)}</option>`
          ).join('');
          const genderOptionsHtml = availGenders.map(item =>
            `<option value="${evtEsc(item.value)}"${safeVoice.voiceGender === item.value ? ' selected' : ''}>${evtEsc(item.label)}</option>`
          ).join('');
          const langOptionsHtml = availLangs.map(item =>
            `<option value="${evtEsc(item.value)}"${safeVoice.voiceLanguage === item.value ? ' selected' : ''}>${evtEsc(item.label)}</option>`
          ).join('');
          return `
        <div class="form-group">
          <label for="evt-sound-voice-ann">Final Announcement</label>
          <select id="evt-sound-voice-ann" onchange="onEventCaptureSoundFieldChange('voiceFinalAnnouncement', this.value)">
            ${annOptionsHtml}
          </select>
        </div>
        <div class="form-group">
          <label for="evt-sound-voice-gender">Voice</label>
          <select id="evt-sound-voice-gender" onchange="onEventCaptureSoundFieldChange('voiceGender', this.value)">
            ${genderOptionsHtml}
          </select>
        </div>
        <div class="form-group">
          <label for="evt-sound-voice-lang">Language</label>
          <select id="evt-sound-voice-lang" onchange="onEventCaptureSoundFieldChange('voiceLanguage', this.value)">
            ${langOptionsHtml}
          </select>
        </div>`;
        })()}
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
          <label for="evt-sound-voice-volume">Voice Volume: <b id="evt-lbl-sound-voice-volume">${ovSound.voiceVolume}%</b></label>
          <input type="range" id="evt-sound-voice-volume" min="0" max="100" step="1" value="${ovSound.voiceVolume}" oninput="onEventCaptureSoundFieldChange('voiceVolume', this.value)" />
        </div>
        <div class="form-group">
          <label for="evt-sound-volume">Shutter Volume: <b id="evt-lbl-sound-volume">${ovSound.volume}%</b></label>
          <input type="range" id="evt-sound-volume" min="0" max="100" step="1" value="${ovSound.volume}" oninput="onEventCaptureSoundFieldChange('volume', this.value)" />
        </div>
        `}
      </div>
      <div class="sound-preview-actions" style="margin-top: 10px;">
        <button type="button" class="btn-secondary" onclick="previewEventCaptureSound('shutter')">Preview Shutter</button>
        <button type="button" class="btn-secondary" onclick="previewEventCaptureSound('voice')">Preview Voice</button>
        <button type="button" class="btn-secondary" onclick="previewEventCaptureSound('full')">Test Sequence</button>
        <button type="button" class="btn-secondary sound-stop-btn" onclick="previewEventCaptureSound('stop')">Stop</button>
      </div>
      <p class="hint sound-preview-status" id="evt-sound-preview-status" aria-live="polite"></p>
      ` : ''}
    </div>`;
    })() : ''}

    <div class="evt-card evt-wide-card">
      <h3>Print Formats &amp; Photo Counts</h3>
      <p class="hint">Only valid combinations backed by existing templates are shown as available. Actual printed output depends on your connected printer hardware.</p>
      <div class="evt-fp-grid">
        <div>
          <div class="evt-subhead">Enabled Formats</div>
          <div class="evt-chip-row">
            ${EVENT_FORMATS.map(fmt => `
              <label class="evt-toggle-chip${config.enabledFormats[fmt.id] !== false ? ' on' : ''}">
                <input type="checkbox" ${config.enabledFormats[fmt.id] !== false ? 'checked' : ''} onchange="toggleEventFormat('${evtEsc(fmt.id)}', this.checked)" />
                <span>${evtEsc(fmt.label)}</span>
              </label>
            `).join('')}
          </div>
        </div>
        <div>
          <div class="evt-subhead">Enabled Photo Counts</div>
          <div class="evt-chip-row">
            ${EVENT_PHOTO_COUNTS.map(n => `
              <label class="evt-toggle-chip${config.enabledPhotoCounts[String(n)] !== false ? ' on' : ''}">
                <input type="checkbox" ${config.enabledPhotoCounts[String(n)] !== false ? 'checked' : ''} onchange="toggleEventPhotoCount(${n}, this.checked)" />
                <span>${n} photo${n > 1 ? 's' : ''}</span>
              </label>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="evt-matrix-wrap">
        <table class="evt-matrix">
          <thead>
            <tr>
              <th>Format</th>
              <th>1 Photo</th>
              <th>2 Photos</th>
              <th>3 Photos</th>
              <th>4 Photos</th>
              <th>Visible</th>
            </tr>
          </thead>
          <tbody>${matrixRowsHtml}</tbody>
        </table>
      </div>
    </div>

    <div class="evt-card evt-wide-card">
      <div class="evt-header-row">
        <div>
          <h3>Design Collections</h3>
          <p class="hint" style="margin-bottom:0;">Enable one or more collections. Optionally apply a non-destructive 4R backdrop fallback for templates using default backgrounds.</p>
        </div>
        <div class="form-group" style="min-width:210px; margin:0;">
          <label for="evt-bg-fallback">4R Collection Backdrop</label>
          <select id="evt-bg-fallback" onchange="setEventCollectionBg4R(this.value)">
            <option value=""${!config.eventCollectionBg4R ? ' selected' : ''}>Keep Template Defaults</option>
            <option value="sage-botanical"${config.eventCollectionBg4R === 'sage-botanical' ? ' selected' : ''}>Sage &amp; Botanical</option>
            <option value="soft-picnic"${config.eventCollectionBg4R === 'soft-picnic' ? ' selected' : ''}>Soft Picnic / Gingham</option>
            <option value="editorial-bw"${config.eventCollectionBg4R === 'editorial-bw' ? ' selected' : ''}>Editorial Black &amp; White</option>
          </select>
        </div>
      </div>
      <div class="evt-col-grid">${collectionsHtml}</div>
    </div>

    <div class="evt-card evt-wide-card">
      <div class="evt-header-row">
        <div>
          <h3>Template Selection &amp; Preview</h3>
          <p class="hint" style="margin-bottom:0;">Showing <b>${totalGuestAllowed}</b> guest-visible template${totalGuestAllowed === 1 ? '' : 's'} across enabled formats, counts, and collections.</p>
        </div>
        <div class="evt-tpl-filters">
          <select onchange="setEvtUiCollectionFilter(this.value)" aria-label="Filter by collection">
            <option value="all"${evtUiCollectionFilter === 'all' ? ' selected' : ''}>All Collections</option>
            ${EVENT_COLLECTIONS.map(c => `<option value="${evtEsc(c.id)}"${evtUiCollectionFilter === c.id ? ' selected' : ''}>${evtEsc(c.name)}</option>`).join('')}
          </select>
          <select onchange="setEvtUiFormatFilter(this.value)" aria-label="Filter by format">
            <option value="all"${evtUiFormatFilter === 'all' ? ' selected' : ''}>All Formats</option>
            ${EVENT_FORMATS.map(f => `<option value="${evtEsc(f.id)}"${evtUiFormatFilter === f.id ? ' selected' : ''}>${evtEsc(f.label)}</option>`).join('')}
          </select>
          <input type="search" placeholder="Search template..." value="${evtEsc(evtUiSearch)}" oninput="setEvtUiSearch(this.value)" aria-label="Search templates" />
        </div>
      </div>
      <div id="evt-template-grid" class="evt-tpl-grid"></div>
    </div>
  `;

  renderEventTemplateGridOnly();
}
