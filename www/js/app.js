let capturedPhotos = [];
let webcamStream = null;
let selectedLayout = 'receipt';
let frameBorderStyle = 'polaroid';
let isAdminOpen = false;
let currentDownloadUrl = "";
let selectedPrintQty = 1;
let selectedColorMode = 'color';   // customer choice on the 4R print screen: color | bw
let selected4RStyle = 'auto';      // customer's 4R arrangement choice
let adminDefaultPrintMode = 'thermal';
let adminDefault4RStyle = 'auto';
let lastBuiltPrintMode = null;

let currentStep = 'start';
let qrReturnTimer = null;
let photosMirrored = false;
let uploadPromise = null;
let cameraHwZoom = 1;      // zoom the camera itself applied (where the browser allows it)
let adminCamStream = null;
let sessionPrinted = false;
let ditherTimer = null;
let currentSessionId = null;
let sessionAssetsPromise = null;
let sessionVaultPromise = null;
let motionFrames = null;       // one short camera clip per photo slot, used to animate every photo in the layout
let retakeIndex = null;        // when set, the guest is replacing one photo from the print screen
let deliveryState = 'ok';      // ok | off | offline | failed - why a QR may be unavailable
const QR_AUTO_RETURN_SECONDS = 60;
const GIF_WIDTH = 480;
const GIF_FRAME_DELAY_MS = 160;
const MOTION_CLIP_MS = 1600;   // motion captured for EACH photo slot, not just the last one
const PRINT_LABEL = '🖨️ Print my receipt';
const CONFIG_KEY = 'encantar_config_v1';
const BACKUP_VERSION = 1;
let idleTimer = null;
// Reasons the idle reset is paused right now (e.g. 'capture', 'print').
const idleHolds = new Set();
function holdIdle(reason) { idleHolds.add(reason); clearTimeout(idleTimer); }
function releaseIdle(reason) { idleHolds.delete(reason); resetIdleTimer(); }

const STEP_SUBTITLES = {
  start: '',
  style: 'Choose colour photo or receipt strip',
  layout: 'Tap a layout to begin',
  pay: 'Pay via QRPh or enter a voucher code',
  capture: 'Smile! Press Take Photo when you are ready',
  print: 'Retake, mirror, or print',
  guestbook: 'Leave a quick video or audio greeting',
  qr: 'Scan to save your photos'
};

const CTA_STYLES = {
  doodle: 'Doodle Outline',
  pill: 'Solid Pill',
  gradient: 'Gradient Glow',
  sticker: 'Sticker',
  neon: 'Neon Glow',
  glass: 'Frosted Glass',
  script: 'Handwritten Script',
  minimal: 'Minimal Underline'
};
const CTA_ANIMS = { pulse: 'Pulse', bounce: 'Bounce', glow: 'Soft Glow', receipt: 'Receipt Feed', none: 'None' };

// weight / scale keep very wide or very narrow fonts looking balanced
const CTA_FONTS = {
  '':        { label: "Style default" },
  baloo:     { label: "Bubbly (Baloo)",              css: "'Baloo 2', sans-serif",        weight: 800, upper: true,  scale: 1 },
  fredoka:   { label: "Rounded (Fredoka)",           css: "'Fredoka', sans-serif",        weight: 700, upper: true,  scale: 1 },
  comfortaa: { label: "Soft Rounded (Comfortaa)",    css: "'Comfortaa', sans-serif",      weight: 700, upper: true,  scale: 0.94 },
  pacifico:  { label: "Retro Script (Pacifico)",     css: "'Pacifico', cursive",          weight: 400, upper: false, scale: 1.05 },
  dancing:   { label: "Flowing Script (Dancing)",    css: "'Dancing Script', cursive",    weight: 700, upper: false, scale: 1.25 },
  alexbrush: { label: "Elegant Script (Alex Brush)", css: "'Alex Brush', cursive",        weight: 400, upper: false, scale: 1.5 },
  caveat:    { label: "Handwritten (Caveat)",        css: "'Caveat', cursive",            weight: 700, upper: false, scale: 1.35 },
  playfair:  { label: "Classic Serif (Playfair)",    css: "'Playfair Display', serif",    weight: 900, upper: true,  scale: 0.95 },
  abril:     { label: "Bold Serif (Abril Fatface)",  css: "'Abril Fatface', serif",       weight: 400, upper: true,  scale: 0.95 },
  bebas:     { label: "Tall Condensed (Bebas Neue)", css: "'Bebas Neue', sans-serif",     weight: 400, upper: true,  scale: 1.3 },
  righteous: { label: "Retro Display (Righteous)",   css: "'Righteous', sans-serif",      weight: 400, upper: true,  scale: 1 },
  grotesk:   { label: "Modern Sans (Space Grotesk)", css: "'Space Grotesk', sans-serif",  weight: 700, upper: true,  scale: 0.9 },
  courier:   { label: "Typewriter (Courier Prime)",  css: "'Courier Prime', monospace",   weight: 700, upper: true,  scale: 0.85 },
  pixel:     { label: "Pixel Arcade (Press Start)",  css: "'Press Start 2P', monospace",  weight: 400, upper: true,  scale: 0.5 }
};
const CTA_COLORS = [
  ['#e8341c', 'Red'], ['#ff4f8b', 'Hot pink'], ['#ff8a3d', 'Orange'], ['#ffc400', 'Yellow'],
  ['#34c759', 'Green'], ['#12b5a6', 'Teal'], ['#2f80ed', 'Blue'], ['#7c4dff', 'Purple'],
  ['#ff9eb8', 'Pastel pink'], ['#a78bfa', 'Lavender'], ['#111111', 'Black'], ['#ffffff', 'White']
];
let adminCtaColor = '';

function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
// readable text color (dark or white) on top of a given background color
function inkFor(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#1a1a1a' : '#ffffff';
}

const pageStart = document.getElementById('page-start');
const pageStyle = document.getElementById('page-style');
const pageLayout = document.getElementById('page-layout');
const pageCapture = document.getElementById('page-capture');
const pagePrint = document.getElementById('page-print');
const pageGuestbook = document.getElementById('page-guestbook');
const pageQr = document.getElementById('page-qr');
const pageAdmin = document.getElementById('page-admin');
const video = document.getElementById('webcam');
const countdownEl = document.getElementById('countdown');
const flashEl = document.getElementById('flash-effect');

const retakeBtn = document.getElementById('retake-btn');
const saveDeviceBtn = document.getElementById('save-device-btn');
const printBtn = document.getElementById('print-btn');
const displayStartPhoto = document.getElementById('display-start-photo');
const postPrintQrContainer = document.getElementById('post-print-qr-container');
const qrcodeDisplayTarget = document.getElementById('qrcode-display-target');

/* =========================================================
   SAVED SETTINGS (kept on the iPad between reloads)
   ========================================================= */

// Photos, backgrounds and custom layout artwork are far too large for
// localStorage on an iPad. Keep the small text settings there and store the
// big data URLs in IndexedDB, which has a much larger quota.
const HEAVY_CONFIG_KEYS = [
  'layoutDesigns4R',
  'customLayouts4R',
  'customReceiptLayouts',
  'eventCustomLayouts',
  'customStickerImages4R',
  'customLayoutAssets',
  'customFonts4R',
  'brandKit',
  'layoutBuilderDrafts',
  'startPhotoData',
  'startIllustrationData',
  'startBgLandscape',
  'startBgPortrait',
  'printLogoData',
  'paymentStaticQrData'
];
const HEAVY_DB_NAME = 'encantar_assets';
const HEAVY_STORE_NAME = 'config';
let heavyDBPromise = null;
let heavyWriteChain = Promise.resolve(true);

function openHeavyDB() {
  if (!heavyDBPromise) {
    heavyDBPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is not available'));
        return;
      }
      const req = indexedDB.open(HEAVY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(HEAVY_STORE_NAME)) {
          db.createObjectStore(HEAVY_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Could not open asset storage'));
    });
  }
  return heavyDBPromise;
}

async function writeHeavyConfig(snapshot) {
  try {
    const db = await openHeavyDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(HEAVY_STORE_NAME, 'readwrite');
      const store = tx.objectStore(HEAVY_STORE_NAME);
      HEAVY_CONFIG_KEYS.forEach(key => store.put(snapshot[key] === undefined ? null : snapshot[key], key));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Could not store images'));
      tx.onabort = () => reject(tx.error || new Error('Could not store images'));
    });
    return true;
  } catch (e) {
    console.warn('Could not store large images on this device:', e);
    return false;
  }
}

// Writes are serialised so two quick saves cannot overwrite each other.
function persistHeavyConfig() {
  const snapshot = {};
  HEAVY_CONFIG_KEYS.forEach(key => { snapshot[key] = config[key]; });
  heavyWriteChain = heavyWriteChain.catch(() => true).then(() => writeHeavyConfig(snapshot));
  return heavyWriteChain;
}

async function loadHeavyConfig() {
  try {
    const db = await openHeavyDB();
    const values = await new Promise((resolve, reject) => {
      const tx = db.transaction(HEAVY_STORE_NAME, 'readonly');
      const store = tx.objectStore(HEAVY_STORE_NAME);
      const out = {};
      const keys = HEAVY_CONFIG_KEYS.slice();
      let pending = keys.length;
      if (!pending) { resolve(out); return; }
      keys.forEach(key => {
        const req = store.get(key);
        req.onsuccess = () => {
          if (req.result !== undefined && req.result !== null) out[key] = req.result;
          pending--;
          if (!pending) resolve(out);
        };
        req.onerror = () => {
          pending--;
          if (!pending) resolve(out);
        };
      });
      tx.onerror = () => reject(tx.error || new Error('Could not read images'));
    });
    Object.keys(values).forEach(key => { config[key] = values[key]; });
  } catch (e) {
    console.warn('Could not load large images from this device:', e);
  }
}

function saveConfig() {
  let stored = false;
  try {
    const light = {};
    Object.keys(config).forEach(key => {
      if (!HEAVY_CONFIG_KEYS.includes(key)) light[key] = config[key];
    });
    localStorage.setItem(CONFIG_KEY, JSON.stringify(light));
    stored = true;
  } catch (e) {
    console.warn('Could not store settings on this device:', e);
  }
  persistHeavyConfig();
  return stored;
}

function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    const layouts = Object.assign({}, config.enabledLayouts, saved.enabledLayouts || {});
    // drop template ids from older versions (c1–c7) so only current templates stay configurable
    const templates4r = Object.assign({}, config.enabled4RTemplates);
    Object.keys(saved.enabled4RTemplates || {}).forEach(id => {
      if (Object.prototype.hasOwnProperty.call(templates4r, id) || id.startsWith('custom_') || id.startsWith('sig_')) {
        templates4r[id] = saved.enabled4RTemplates[id];
      }
    });
    const words4r = Object.assign({}, config.template4RWords, saved.template4RWords || {});
    migrateLegacy4RWords(words4r);
    const designs4r = Object.assign({}, config.layoutDesigns4R, saved.layoutDesigns4R || {});
    const designMeta4r = Object.assign({}, config.layoutDesignSettings4R, saved.layoutDesignSettings4R || {});
    Object.assign(config, saved);
    config.enabledLayouts = layouts;
    config.enabled4RTemplates = templates4r;
    config.template4RWords = words4r;
    config.layoutDesigns4R = designs4r;
    config.layoutDesignSettings4R = designMeta4r;
    if (!Array.isArray(config.customLayouts4R)) config.customLayouts4R = [];
    if (!Array.isArray(config.customReceiptLayouts)) config.customReceiptLayouts = [];
    if (!config.eventCustomLayouts || typeof config.eventCustomLayouts !== 'object') config.eventCustomLayouts = {};
    if (!Array.isArray(config.order4RTemplates)) config.order4RTemplates = [];
    if (!Array.isArray(config.orderReceiptLayouts)) config.orderReceiptLayouts = [];
    if (!config.guestDefaultVisible4R || typeof config.guestDefaultVisible4R !== 'object' || Array.isArray(config.guestDefaultVisible4R)) {
      config.guestDefaultVisible4R = {};
    }
    if (!config.guestDefaultVisibleReceipt || typeof config.guestDefaultVisibleReceipt !== 'object' || Array.isArray(config.guestDefaultVisibleReceipt)) {
      config.guestDefaultVisibleReceipt = {};
    }
    if (typeof config.guestDefault4RLayoutId !== 'string') config.guestDefault4RLayoutId = '';
    if (typeof config.guestDefaultReceiptLayoutId !== 'string') config.guestDefaultReceiptLayoutId = '';
    // One-time migration from legacy Appearance -> Display visibility checkboxes (zero loss of prior selections)
    if (!saved.guestLayoutPrefsMigrated && !saved.activeEventPresetId) {
      Object.keys(layouts).forEach(id => {
        if (layouts[id] === false && !Object.prototype.hasOwnProperty.call(config.guestDefaultVisibleReceipt, id)) {
          config.guestDefaultVisibleReceipt[id] = false;
        }
      });
      Object.keys(templates4r).forEach(id => {
        if (templates4r[id] === false && !Object.prototype.hasOwnProperty.call(config.guestDefaultVisible4R, id)) {
          config.guestDefaultVisible4R[id] = false;
        }
      });
      config.guestLayoutPrefsMigrated = true;
    } else {
      config.guestLayoutPrefsMigrated = true;
    }
    if (!config.customLayoutAssets || typeof config.customLayoutAssets !== 'object') config.customLayoutAssets = {};
    if (!Array.isArray(config.customFonts4R)) config.customFonts4R = [];
    if (!config.brandKit || typeof config.brandKit !== 'object') {
      config.brandKit = { logos: [], colors: ['#28231F', '#F5F2EB', '#EAE5DA', '#C2A676', '#544F49', '#FFFFFF'], assets: [], defaultText: '', defaultFooter: 'Keep this memory forever.' };
    }
    if (!config.layoutBuilderDrafts || typeof config.layoutBuilderDrafts !== 'object') {
      config.layoutBuilderDrafts = { autosave: null, versions: {} };
    }
    if (typeof config.celebrationName !== 'string') config.celebrationName = '';
    if (typeof config.celebrationAge !== 'string') config.celebrationAge = '';
    if (typeof config.startIllustrationData !== 'string') config.startIllustrationData = '';
    config.ccapiSimulatorEnabled = config.ccapiSimulatorEnabled === true;
    if (typeof config.ccapiSimulatorFailureMode !== 'string') config.ccapiSimulatorFailureMode = 'none';
    if (typeof ensureThemeConfigState === 'function') ensureThemeConfigState();
    if (typeof ensureEventPresetConfigState === 'function') ensureEventPresetConfigState();
    if (typeof normalizeCaptureSoundConfig === 'function') {
      config.captureSound = normalizeCaptureSoundConfig(config.captureSound);
    }
    // Derive independent Audio/Video Guestbook flags from legacy config when upgrading
    const legacyGbEn = saved.guestbookEnabled !== false;
    const legacyGbMode = String(saved.guestbookMode || 'both');
    if (typeof saved.guestbookAudioEnabled !== 'boolean') {
      config.guestbookAudioEnabled = legacyGbEn && (legacyGbMode === 'both' || legacyGbMode === 'audio');
    }
    if (typeof saved.guestbookVideoEnabled !== 'boolean') {
      config.guestbookVideoEnabled = legacyGbEn && (legacyGbMode === 'both' || legacyGbMode === 'video');
    }
    if (typeof saved.guestbookStandaloneEnabled !== 'boolean') config.guestbookStandaloneEnabled = true;
    if (typeof saved.guestbookShowOnWelcome !== 'boolean') config.guestbookShowOnWelcome = true;
    if (typeof saved.guestbookAnimationsEnabled !== 'boolean') config.guestbookAnimationsEnabled = true;
    if (!['editorial-luxury', 'modern-minimal', 'playful'].includes(saved.guestbookAnimationStyle)) {
      config.guestbookAnimationStyle = 'editorial-luxury';
    }
    if (saved.guestbookAnimationSpeed !== 'slow' && saved.guestbookAnimationSpeed !== 'normal') {
      config.guestbookAnimationSpeed = 'normal';
    }
    if (typeof syncGuestbookLegacyFlags === 'function') syncGuestbookLegacyFlags();
    if (!config.activeEventPresetId && (!config.guestbookDefaultSettings || typeof config.guestbookDefaultSettings !== 'object')) {
      if (typeof captureGuestbookExperienceSettings === 'function') {
        config.guestbookDefaultSettings = captureGuestbookExperienceSettings();
      }
    }
    if (typeof normalizeAllCustomLayouts === 'function') normalizeAllCustomLayouts();
    // the receipt header used to default to the studio name; move it to the new title
    if (config.receiptHeaderTitle === 'AESTHETIC STUDIO') config.receiptHeaderTitle = 'Memory Tab';

    // Sanitize any legacy Encantar titles from earlier app builds or saved storage
    if (/^encantar$/i.test(config.eventTitle)) config.eventTitle = 'Memory Tab';
    if (/^encantar$/i.test(config.headerTitle)) config.headerTitle = 'Memory Tab';
    if (/^encantar$/i.test(config.receiptHeaderTitle)) config.receiptHeaderTitle = 'Memory Tab';
    if (/^encantar$/i.test(config.printEventName)) config.printEventName = '';
    if (/^encantar$/i.test(config.studioName)) config.studioName = '';

    // If no event preset is currently active, ensure printEventName is clear and stale event titles are not displayed
    if (!config.activeEventPresetId) {
      config.printEventName = '';
      if (Array.isArray(config.eventPresets) && config.eventPresets.some(p => p && (p.name === config.eventTitle || (p.settings && p.settings.eventTitle === config.eventTitle)))) {
        config.eventTitle = (config.studioName && !/^encantar$/i.test(config.studioName)) ? config.studioName : 'Memory Tab';
        config.headerTitle = config.eventTitle;
        config.receiptHeaderTitle = config.eventTitle;
      }
    }
    if (typeof clear4RThumbCache === 'function') clear4RThumbCache();
    if (typeof clearReceiptThumbCache === 'function') clearReceiptThumbCache();

    // older installs had a working link but no on/off flag
    if (saved.digitalCopyEnabled === undefined) config.digitalCopyEnabled = !!config.galleryUrl;
    // existing booths are already configured: never show the first-run wizard to them
    if (saved.setupComplete === undefined) config.setupComplete = true;
    // upgrade older saves (or the previous 6% default) to calibrated 3.7% full-width Canon SELPHY fit
    if (saved.canonSafeMarginPct === undefined || !Number.isFinite(Number(config.canonSafeMarginPct)) || (!saved.canonSafeFitV2 && Number(config.canonSafeMarginPct) === 6)) {
      config.canonSafeMarginPct = 3.7;
    }
    config.canonSafeFitV2 = true;
    config.photoPrinterProfile = (saved.photoPrinterProfile === 'epson_l8050') ? 'epson_l8050' : 'canon_selphy';
    if (saved.epsonBorderMarginPct === undefined || !Number.isFinite(Number(config.epsonBorderMarginPct))) {
      config.epsonBorderMarginPct = 0;
    } else {
      config.epsonBorderMarginPct = Math.max(0, Math.min(12, Number(config.epsonBorderMarginPct)));
    }
    if (saved.qrReturnSeconds === undefined) {
      config.qrReturnSeconds = QR_AUTO_RETURN_SECONDS;
    }
    if (saved.countdown4r === undefined) {
      const legacyCd = parseInt(saved.countdown, 10);
      config.countdown4r = Number.isFinite(legacyCd) ? Math.min(15, Math.max(0, legacyCd)) : 5;
    }
    if (saved.countdownReceipt === undefined) {
      const legacyCd = parseInt(saved.countdown, 10);
      config.countdownReceipt = Number.isFinite(legacyCd) ? Math.min(15, Math.max(0, legacyCd)) : 5;
    }
  } catch (e) {
    console.warn('Ignoring unreadable saved settings:', e);
  }
}

function migrateLegacy4RWords(words4r) {
  if (!words4r || typeof words4r !== 'object' || typeof DEFAULT_4R_WORDS !== 'object') return;
  const LEGACY_WORD_DEFAULTS = {
    rNewsMasthead: ["PHOTOPLACE NEWS"],
    rNewsPublisher: ["PHOTOPLACE INDONESIA"],
    gridBrand: ["BY THEMCHC"],
    gridDate: ["09.12.22"],
    spotifyBrand: ["Spotify"],
    spotifyTitle: ["sesipotrait"],
    spotifySubtitle: ["warga negara instastory"],
    cinemaBrand: ["Photo Star"],
    movieTicker: ["PHOTO PLACE", "PHOTO-PLACE"],
    movieTitle: ["MOVIE TICKET"],
    movieAdmit: ["*  ADMIT MORE  *"],
    pixelBrand: ["PIX3LBOOTH", "PIXEL BOOTH"],
    boardingAirline: ["PICTASSO"],
    boardingAirlineSub: ["air"],
    boardingLany: ["Lany"],
    boardingMsgLabel: ["MASSAGE:"],
    boardingMsg: ["It took both of us\nto go through\nthat moment"],
    playlist: ["Poserbox's Playlist", "The Photo Booth Playlist", "Memory Tab"],
    song1: ["ABOUT YOU", "Memory Tab", "Memories With You"],
    artist1: ["The 1975", "The Best Day", "You & Friends"],
    song2: ["SO CLOSE YET SO FAR", "Smile For The Camera", "Good Vibes"],
    artist2: ["The Police", "Good Times", "Forever"],
    newsTitle: ["Photomatics News", "PHOTO NEWS"],
    newsLead: ["Memory di sudut kota"],
    newsHeadline: ["SNAP Ched", "MEMORY OF A LIFETIME"],
    newsFooter: ["Photomatics"],
    catchTitle: ["Catch Yours"],
    catchPhotoBrand: ["PICTASSO\nPHOTO", "PHOTO\nPLACE"],
    catchSub: ["PHOTO BOOTH MEMORIES"],
    tinyArchiveCaption: ["A tiny archive 찍고"],
    bnLocation: ["South Korea"],
    bnKicker: ["SOMEONE HAS\nBEEN SNAPPED\nIN A COOL\nPHOTO BOOTH\nAT PICTOPIA"],
    bnFooter: ["PHOTOPLACE"],
    frTab2: ["TegoerSapa"],
    frComment1User: ["TegoerSapa"],
    bcBadge1: ["Boothy"],
    bcBadge2: ["Call"],
    picBrand: ["PICTOP!A"],
    picSub: ["the\nPhotostudio"],
    picSong: ["Penjaga Hati"],
    picArtist: ["Nadhif Basalamah"],
    picLyricsBody: ["Karna bersamamu semua terasa indah\nGundah gulana hatiku pun hancur sirna\nJanji ku tak kan ku lepas wahai kau bidadariku\ndari surga\nTuk selamanya"],
    certTitle: ["CERTIFICATE OF CONFUSION", "CERTIFICATE OF STATUS"],
    certNameLabel: ["Full Name"],
    certOpt1: ["Confused"],
    certOpt2: ["Very Confused"],
    certOpt3: ["Totally Lost"],
    rcHeading: ["PICTOP!A"],
    rcSubheading: ["Plaza Semanggi Lt. UG No. 6"],
    rcLine3: ["4 EVER WOULDN'T BE LONG ENOUGH"],
    rcHandle: ["@pictopia.id"],
    lsArtist: ["Taylor Swift"],
    leoDate1: ["02.03.26"],
    leoDate2: ["15.03.26"],
    leoDate3: ["27.03.26"],
    fnBrand: ["FILM NEGATIVE"],
    vfDate: ["Aug.03.2025"],
    ddDate: ["2026.03.08"],
    ddFootBrand: ["인생네컷"],
    ddFootCopy: ["Press play on our youth. A band, a moment, a memory in motion.\nWe collect the noise, the silence, the rush of being young"],
    drMasthead: ["The 1975"],
    drSubLeft: ["DIRTY HIT RECORDS"],
    drSubMid: ["BEING FUNNY IN FOREIGN LANGUAGE"],
    drSubDate: ["14 OKT 2022"],
    drHeadline: ["ABOUT YOU"],
    drCardScript: ["Greyva Phooto"],
    drCardTag: ["GREYVA"],
    drCardCity: ["KEPANJEN CITY"],
    drCardQuote: ["Relationship itu bukan tentang siapa yang paling effort, but who stays when things get hard."],
    beHandleTop: ["@selfprojectbooth"],
    beHandleBot: ["selfprojectbooth"],
    beDate: ["Saturday, September\n20, 2035"],
    mrStore: ["SAYCHEESE MART"],
    mrAddr: ["Mataram, Nusa Tenggara Barat"],
    mrTel: ["Tel. (0370) 111234"],
    mrDate: ["10/01/2026"],
    mrTime: ["10:20:30 AM"],
    mrInvoice: ["Invoice No. 1112233"],
    mrItem1: ["1  X  PHOTO STRIP 2X3"],
    mrPrice1: ["RP. 25.000"],
    mrPrice2: ["RP.        0"],
    mrPrice3: ["RP.        0"],
    mrTotalPrice: ["RP. 25.000"],
    mrHandle: ["@its.saycheese"],
    icUser: ["DailyMates"],
    icStudioMain: ["Daily"],
    icStudioDrop: ["S"],
    icStudioTop: ["pace"],
    icStudioBot: ["tudio"],
    ccTitle: ["CARAMEL CLICK"],
    ccLoc: ["Location: Caramel cinema"],
    ccClass: ["Adult Gold Class"],
    ccStubBrand: ["Caramel Click"],
    ccQuote: ["\"Wish you have a nice time with Caramel Click ! \""],
    gpApp: ["iPhoto"],
    gpTitle: ["Tjepret Dulu, Senang Kemudian"],
    gpArtist: ["Tjepret Box"],
    calBrand: ["Photomatics"],
    calTagRight: ["PHOTOMATICS NEWSPAPER"],
    calTitle: ["Photomatics Calendar"],
    calYear: ["2026"],
    lyBrand: ["LYFE"],
    fpAirline: ["DETIK AIR"],
    fpFrom: ["USA"],
    fpTo: ["CN"],
    fpFlight: ["GF 6815"],
    fpDepDate: ["AUG 16"],
    fpDepTime: ["10:15 AM"],
    fpMargin: ["DETIK RUPA"],
    fpDestVal: ["CHINA"],
    fpFootDate: ["AUG 16, 2026"],
    fpBoothVal: ["DETIK RUPA"],
    mgTime: ["2 HOURS AGO"]
  };
  Object.keys(LEGACY_WORD_DEFAULTS).forEach(k => {
    if (LEGACY_WORD_DEFAULTS[k].includes(words4r[k])) {
      words4r[k] = DEFAULT_4R_WORDS[k];
    }
  });
}

/* =========================================================
   ADMIN PANEL
   ========================================================= */

function toggleAdminPanel() {
  if (isAdminOpen) {
    if (typeof builderGuardUnsaved === 'function' && !builderGuardUnsaved(() => goToStartPage())) return;
    goToStartPage();
    return;
  }
  const modal = document.getElementById('admin-login');
  document.getElementById('admin-pass-input').value = '';
  document.getElementById('admin-pass-error').innerText = '';
  modal.classList.add('active');
  setTimeout(() => document.getElementById('admin-pass-input').focus(), 50);
}

function closeAdminLogin() {
  document.getElementById('admin-login').classList.remove('active');
}

function submitAdminLogin() {
  if (document.getElementById('admin-pass-input').value !== config.adminPass) {
    document.getElementById('admin-pass-error').innerText = 'Incorrect password. Try again.';
    return;
  }
  closeAdminLogin();
  hideAllPages();
  clearQrTimer();
  syncAdminFields();
  renderStatsAdmin();
  updateDitherPreview();
  refreshAdminPrinterStatus();
  refreshSelphyStatus();
  pageAdmin.classList.add('active');
  document.body.classList.add('admin-open');
  document.getElementById('admin-btn-label').innerText = "Exit Admin";
  isAdminOpen = true;
  currentStep = 'admin';
  updateStepper('admin');
  const openLicenseTab = (typeof consumePendingAdminLicenseTab === 'function' && consumePendingAdminLicenseTab());
  switchAdminTab(openLicenseTab ? 'setup' : ((typeof activeAdminTab === 'string' && activeAdminTab) || document.querySelector('.admin-subtab.active')?.dataset.tab || 'printer'));
  switchLayoutTab('color');
  stopWebcam();
  if (typeof cleanupGuestbookSession === 'function') cleanupGuestbookSession();
  if (typeof ensurePayAdminAuth === 'function') {
    ensurePayAdminAuth(config.adminPass);
  }
}

// Small in-app notification instead of a browser alert
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.innerText = message;
  toast.classList.add('active');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('active'), 4000);
}

function exitAdmin() {
  if (typeof builderGuardUnsaved === 'function' && !builderGuardUnsaved(() => goToStartPage())) return;
  if (typeof cancelAllCaptureAudio === 'function') cancelAllCaptureAudio();
  goToStartPage();
}

function hasGuestProgress() {
  if (currentStep === 'start' || currentStep === 'qr') return false;
  if (currentStep === 'guestbook') {
    const recEl = document.getElementById('gb-stage-record');
    const prevEl = document.getElementById('gb-stage-preview');
    return Boolean((recEl && !recEl.hidden) || (prevEl && !prevEl.hidden));
  }
  return capturedPhotos.length > 0 || sessionPrinted || uploadPromise;
}

let pendingLeaveConfirmAction = null;

function resetConfirmModalLabels() {
  const titleEl = document.getElementById('confirm-leave-title');
  const okBtn = document.getElementById('confirm-leave-ok');
  const cancelBtn = document.getElementById('confirm-leave-cancel');
  if (titleEl) {
    titleEl.textContent = (typeof t === 'function') ? t('confirm.leaveTitle') : 'Leave current session?';
  }
  if (cancelBtn) {
    cancelBtn.textContent = (typeof t === 'function') ? t('confirm.stay') : 'Stay';
  }
  if (okBtn) {
    okBtn.textContent = (typeof t === 'function') ? t('confirm.leave') : 'Leave';
    okBtn.className = 'btn-primary';
  }
}

function closeConfirmLeave(confirmed) {
  const modal = document.getElementById('confirm-leave-modal');
  if (modal) modal.classList.remove('active');
  releaseIdle('confirm');
  const action = pendingLeaveConfirmAction;
  pendingLeaveConfirmAction = null;
  resetConfirmModalLabels();
  if (confirmed && typeof action === 'function') {
    action();
  }
}

function showActionConfirmModal(opts) {
  const modal = document.getElementById('confirm-leave-modal');
  const titleEl = document.getElementById('confirm-leave-title');
  const msgEl = document.getElementById('confirm-leave-message');
  const okBtn = document.getElementById('confirm-leave-ok');
  const cancelBtn = document.getElementById('confirm-leave-cancel');
  const o = opts || {};
  if (!modal || !msgEl) {
    if (typeof o.onConfirm === 'function') o.onConfirm();
    return;
  }
  if (titleEl) titleEl.textContent = o.title || 'Confirm action';
  msgEl.textContent = o.message || 'Are you sure?';
  if (cancelBtn) cancelBtn.textContent = o.cancelLabel || 'Cancel';
  if (okBtn) {
    okBtn.textContent = o.confirmLabel || 'Confirm';
    okBtn.className = /delete|clear|remove/i.test(o.confirmLabel || '') ? 'btn-danger' : 'btn-primary';
  }
  pendingLeaveConfirmAction = typeof o.onConfirm === 'function' ? o.onConfirm : null;
  holdIdle('confirm');
  modal.classList.add('active');
}

function confirmLeaveGuest(message, onConfirm) {
  if (!hasGuestProgress()) {
    if (typeof onConfirm === 'function') onConfirm();
    return true;
  }
  const modal = document.getElementById('confirm-leave-modal');
  const msgEl = document.getElementById('confirm-leave-message');
  if (!modal || !msgEl) {
    if (typeof onConfirm === 'function') onConfirm();
    return true;
  }
  resetConfirmModalLabels();
  msgEl.textContent = message || 'Leave this session? The current photos will be cleared.';
  pendingLeaveConfirmAction = typeof onConfirm === 'function' ? onConfirm : null;
  holdIdle('confirm');
  modal.classList.add('active');
  return false;
}

function guestBack() {
  if (isAdminOpen) { exitAdmin(); return; }
  if (currentStep === 'style') { goToStartPage(); return; }
  if (currentStep === 'layout') {
    const showGb = typeof shouldShowStyleGuestbookSection === 'function' && shouldShowStyleGuestbookSection();
    if (availablePrintModes().length > 1 || showGb) goToStylePage();
    else goToStartPage();
    return;
  }
  if (currentStep === 'pay') {
    if (typeof clearPaymentTimers === 'function') clearPaymentTimers();
    if (typeof isEventAdminLocked === 'function' && isEventAdminLocked()) goToStartPage();
    else goToLayoutPage();
    return;
  }
  if (currentStep === 'capture') {
    if (retakeIndex !== null) { cancelRetake(); return; }
    if (typeof isEventAdminLocked === 'function' && isEventAdminLocked()) {
      confirmLeaveGuest('Leave capture and return to the start screen? Current photos will be cleared.', () => {
        goToStartPage();
      });
      return;
    }
    confirmLeaveGuest('Go back and choose a different layout? Current photos will be cleared.', () => {
      goToLayoutPage();
    });
    return;
  }
  if (currentStep === 'print') {
    if (retakeBtn && retakeBtn.disabled) return;
    confirmLeaveGuest('Go back to retake photos? Current photos will be cleared.', () => {
      goToCapturePage();
    });
    return;
  }
  if (currentStep === 'guestbook') {
    const promptEl = document.getElementById('gb-stage-prompt');
    const isStandaloneGb = typeof getGuestbookEntrySource === 'function' && getGuestbookEntrySource() === 'standalone';
    const bothEnabled = typeof isGuestbookAudioEnabled === 'function' && typeof isGuestbookVideoEnabled === 'function'
      && isGuestbookAudioEnabled() && isGuestbookVideoEnabled();
    if (promptEl && promptEl.hidden && !(isStandaloneGb && !bothEnabled) && typeof cancelGuestbookRecording === 'function') {
      cancelGuestbookRecording();
      return;
    }
    if (typeof exitGuestbook === 'function') exitGuestbook();
    else if (typeof skipGuestbookToQr === 'function') skipGuestbookToQr();
    else goToStartPage();
    return;
  }
  if (currentStep === 'qr') { goToStartPage(); return; }
  goToStartPage();
}

function resetIdleTimer() {
  clearTimeout(idleTimer);
  const secs = Math.max(0, parseInt(config.idleResetSeconds, 10) || 0);
  if (idleHolds.size) { clearTimeout(idleTimer); return; }
  if (!secs || isAdminOpen || currentStep === 'start') return;
  idleTimer = setTimeout(() => {
    if (isAdminOpen || currentStep === 'start') return;
    showToast('Session reset after inactivity.');
    goToStartPage();
  }, secs * 1000);
}

['pointerdown','touchstart','keydown','click','mousemove'].forEach(evt => {
  document.addEventListener(evt, resetIdleTimer, { passive: true });
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) resetIdleTimer(); });

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportSettings() {
  try {
    await persistHeavyConfig();
    const heavy = {};
    for (const key of HEAVY_CONFIG_KEYS) heavy[key] = config[key] || '';
    const payload = {
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      app: 'MemoryTab',
      config: Object.assign({}, config),
      heavy,
      stats: Object.assign({}, stats)
    };
    // avoid duplicating heavy in config and exclude any licensing/device fields from backups
    HEAVY_CONFIG_KEYS.forEach(k => { payload.config[k] = ''; });
    Object.keys(payload.config).forEach(k => {
      if (/^(licenseseat_|memorytab_license)/i.test(k)) delete payload.config[k];
    });
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    downloadBlob(blob, `memorytab-backup-${new Date().toISOString().slice(0, 10)}.json`);
    showToast('Backup exported.');
  } catch (e) {
    console.error(e);
    alert('Could not export backup: ' + (e.message || e));
  }
}

async function importSettings(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (!confirm('Import this backup? Current settings and designs on this device will be replaced.')) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const incomingRaw = data.config || data;
    if (!incomingRaw || typeof incomingRaw !== 'object') throw new Error('Invalid backup file.');
    const incoming = Object.assign({}, incomingRaw);
    Object.keys(incoming).forEach(k => {
      if (/^(licenseseat_|memorytab_license)/i.test(k)) delete incoming[k];
    });
    const layouts = Object.assign({}, config.enabledLayouts, incoming.enabledLayouts || {});
    const templates4r = Object.assign({}, config.enabled4RTemplates);
    Object.keys(incoming.enabled4RTemplates || {}).forEach(id => {
      if (Object.prototype.hasOwnProperty.call(templates4r, id) || id.startsWith('custom_') || id.startsWith('sig_')) {
        templates4r[id] = incoming.enabled4RTemplates[id];
      }
    });
    const words4r = Object.assign({}, DEFAULT_4R_WORDS, (incoming.template4RWords || data.template4RWords || {}));
    migrateLegacy4RWords(words4r);
    Object.assign(config, incoming);
    config.enabledLayouts = layouts;
    config.enabled4RTemplates = templates4r;
    config.template4RWords = words4r;
    const heavy = data.heavy || {};
    HEAVY_CONFIG_KEYS.forEach(k => {
      if (heavy[k] !== undefined) config[k] = heavy[k];
      else if (incoming[k]) config[k] = incoming[k];
    });
    if (!Array.isArray(config.customLayouts4R)) config.customLayouts4R = [];
    if (!Array.isArray(config.customReceiptLayouts)) config.customReceiptLayouts = [];
    if (!config.eventCustomLayouts || typeof config.eventCustomLayouts !== 'object') config.eventCustomLayouts = {};
    if (!Array.isArray(config.order4RTemplates)) config.order4RTemplates = [];
    if (!Array.isArray(config.orderReceiptLayouts)) config.orderReceiptLayouts = [];
    if (!config.customStickerImages4R || typeof config.customStickerImages4R !== 'object') config.customStickerImages4R = {};
    if (!config.customLayoutAssets || typeof config.customLayoutAssets !== 'object') config.customLayoutAssets = {};
    if (!Array.isArray(config.customFonts4R)) config.customFonts4R = [];
    if (!config.brandKit || typeof config.brandKit !== 'object') {
      config.brandKit = { logos: [], colors: ['#28231F', '#F5F2EB', '#EAE5DA', '#C2A676', '#544F49', '#FFFFFF'], assets: [], defaultText: '', defaultFooter: 'Keep this memory forever.' };
    }
    if (!config.layoutBuilderDrafts || typeof config.layoutBuilderDrafts !== 'object') {
      config.layoutBuilderDrafts = { autosave: null, versions: {} };
    }
    if (typeof config.celebrationName !== 'string') config.celebrationName = '';
    if (typeof config.celebrationAge !== 'string') config.celebrationAge = '';
    if (typeof config.startIllustrationData !== 'string') config.startIllustrationData = '';
    config.photoPrinterProfile = (config.photoPrinterProfile === 'epson_l8050') ? 'epson_l8050' : 'canon_selphy';
    config.epsonBorderMarginPct = Number.isFinite(Number(config.epsonBorderMarginPct))
      ? Math.max(0, Math.min(12, Number(config.epsonBorderMarginPct)))
      : 0;
    if (typeof ensureThemeConfigState === 'function') ensureThemeConfigState();
    if (typeof normalizeAllCustomLayouts === 'function') normalizeAllCustomLayouts();
    if (data.stats && typeof data.stats === 'object') { stats = Object.assign(defaultStats(), data.stats); saveStats(); }
    await persistHeavyConfig();
    saveConfig();
    preload4RDesigns();
    if (typeof preloadCustomStickers === 'function') preloadCustomStickers();
    if (typeof preloadCustomLayoutAssets === 'function') preloadCustomLayoutAssets();
    if (typeof loadCustomUploadedFonts === 'function') await loadCustomUploadedFonts();
    buildAdminLayoutToggles();
    applyAdminSettings();
    syncAdminFields();
    renderStatsAdmin();
    buildLayoutTiles();
    if (typeof builderDraft !== 'undefined') { builderDraft = null; }
    if (typeof initLayoutBuilder === 'function' && isAdminOpen) initLayoutBuilder();
    if (typeof applyLanguage === 'function') applyLanguage();
    showToast('Backup imported.');
  } catch (e) {
    console.error(e);
    alert('Could not import backup: ' + (e.message || e));
  }
}

// Applies style, animation, font and color to a start-button element (real button or admin preview)
function styleCtaElement(el, text, o) {
  const style = CTA_STYLES[o.style] ? o.style : 'pill';
  const anim = CTA_ANIMS[o.anim] ? o.anim : 'none';
  const t = o.theme || THEMES.memorytab || THEMES.doodle;
  const custom = /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color : '';
  const main = custom || t.accent;

  el.style.setProperty('--cta-main', main);
  el.style.setProperty('--cta-alt', custom ? mixHex(custom, '#ffffff', 0.35) : t.alt);
  el.style.setProperty('--cta-ink', custom ? inkFor(custom) : (t.onAccent || '#000000'));
  el.style.setProperty('--cta-dark', mixHex(main, '#000000', 0.55));
  el.style.setProperty('--cta-textc', custom || t.text);
  if (custom) {
    el.style.setProperty('--cta-custom', custom);
    el.style.setProperty('--cta-custom-ink', inkFor(custom));
  } else {
    el.style.removeProperty('--cta-custom');
    el.style.removeProperty('--cta-custom-ink');
  }

  const f = CTA_FONTS[o.font];
  if (f && f.css) {
    el.style.fontFamily = f.css;
    el.style.fontWeight = f.weight;
    el.style.textTransform = f.upper ? 'uppercase' : 'none';
    el.style.setProperty('--cta-scale', f.scale);
  } else {
    el.style.fontFamily = '';
    el.style.fontWeight = '';
    el.style.textTransform = '';
    el.style.removeProperty('--cta-scale');
  }

  el.className = `cta-btn cta-${style} cta-anim-${anim}`;
  el.innerText = text;
}

function highlightCtaSwatch() {
  document.querySelectorAll('#cta-swatches .swatch').forEach(s => {
    s.classList.toggle('selected', s.dataset.color === adminCtaColor);
  });
}

function setCtaColor(hex) {
  adminCtaColor = hex || '';
  if (hex) document.getElementById('cfg-cta-color-picker').value = hex;
  highlightCtaSwatch();
  previewCtaStyle();
}

function onQuickThemePresetChange(presetId) {
  if (typeof selectStudioPreset === 'function') {
    selectStudioPreset(presetId);
  } else {
    config.themePreset = presetId;
  }
  previewCtaStyle();
}

// Live preview of the start button inside the admin panel (uses the theme chosen in the dropdown)
function previewCtaStyle() {
  const presetEl = document.getElementById('cfg-theme-preset');
  const chosenId = (presetEl && presetEl.value) || config.themePreset || 'editorial_luxury';
  let themeObj = THEMES[chosenId] || THEMES.editorial_luxury || THEMES.memorytab || THEMES.doodle;
  if (typeof resolveThemePalette === 'function' && typeof ensureThemeConfigState === 'function') {
    const resolved = resolveThemePalette(Object.assign({}, ensureThemeConfigState(), { presetId: chosenId }));
    themeObj = {
      accent: resolved.palette.accent,
      alt: resolved.palette.accentAlt,
      text: resolved.palette.text,
      onAccent: resolved.palette.onAccent
    };
  }
  styleCtaElement(
    document.getElementById('cta-preview'),
    document.getElementById('cfg-cta-text').value || ' ',
    {
      style: document.getElementById('cfg-cta-style').value,
      anim: document.getElementById('cfg-cta-anim').value,
      font: document.getElementById('cfg-cta-font').value,
      color: adminCtaColor,
      theme: themeObj
    }
  );
}

function buildAdminLayoutToggles() {
  const fill = (id, map) => {
    const sel = document.getElementById(id);
    sel.innerHTML = '';
    Object.keys(map).forEach(k => {
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = map[k];
      sel.appendChild(opt);
    });
  };
  fill('cfg-cta-style', CTA_STYLES);
  fill('cfg-cta-anim', CTA_ANIMS);
  const fontMap = {};
  Object.keys(CTA_FONTS).forEach(k => { fontMap[k] = CTA_FONTS[k].label; });
  fill('cfg-cta-font', fontMap);

  // colour swatches: "A" = follow the theme, then the palette
  const row = document.getElementById('cta-swatches');
  row.innerHTML = '';
  const addSwatch = (hex, label, text) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch' + (hex ? '' : ' swatch-auto');
    b.dataset.color = hex;
    b.title = label;
    if (hex) b.style.background = hex; else b.textContent = text;
    b.onclick = () => setCtaColor(hex);
    row.appendChild(b);
  };
  addSwatch('', 'Theme color', 'A');
  CTA_COLORS.forEach(([hex, label]) => addSwatch(hex, label, ''));

  // theme dropdown, grouped (includes Signature Studio Presets first)
  const themeSel = document.getElementById('cfg-theme-preset');
  themeSel.innerHTML = '';
  ['Studio Presets', 'Welcome & Party', 'Kiosk', 'Aesthetic', 'Minimalist', 'Classic'].forEach(group => {
    const keys = Object.keys(THEMES).filter(k => (THEMES[k].group || 'Classic') === group);
    if (!keys.length) return;
    const og = document.createElement('optgroup');
    og.label = group;
    keys.forEach(k => {
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = THEMES[k].label || k;
      og.appendChild(opt);
    });
    themeSel.appendChild(og);
  });
  if (typeof renderThemeStudio === 'function') renderThemeStudio();

  const designsCard = document.querySelector('#admin-grid .admin-card[data-group="designs"]');
  const canBuildDesignGrid = (typeof isAdminOpen !== 'undefined' && isAdminOpen && typeof activeAdminTab === 'string' && activeAdminTab === 'designs')
    || (designsCard && designsCard.hidden === false);
  if (canBuildDesignGrid || (document.getElementById('layout-toggle-grid') || document.getElementById('layout4r-toggle-grid'))) {
    renderLayoutReceiptOrderList();
    renderLayout4ROrderList();
  }

  const sel = document.getElementById('cfg-frame-override');
  sel.innerHTML = '<option value="auto">Auto (each layout uses its own style)</option>';
  Object.keys(FRAME_STYLES).forEach(key => {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = FRAME_STYLES[key];
    sel.appendChild(opt);
  });
  if (canBuildDesignGrid) {
    buildDesignUploadGrid();
  }
  buildTemplateWordsUI();
}

let dragged4ROrderId = null;

function renderLayout4ROrderList(opts) {
  const grid4r = document.getElementById('layout4r-toggle-grid');
  if (!grid4r || typeof all4RTemplates !== 'function') return;

  const preserveChecks = !!(opts && opts.preserveDomChecks);
  const existingChecks = {};
  if (preserveChecks) {
    grid4r.querySelectorAll('input[type="checkbox"][id^="chk4r-"]').forEach(chk => {
      existingChecks[chk.id.slice(6)] = chk.checked;
    });
  }

  const list = all4RTemplates();
  const defId = (typeof photo4rPickStyle === 'function')
    ? photo4rPickStyle((document.getElementById('cfg-photo4r-style') && document.getElementById('cfg-photo4r-style').value) || config.photo4rStyle)
    : config.photo4rStyle;

  grid4r.innerHTML = '';
  list.forEach((t, idx) => {
    const checked = preserveChecks && Object.prototype.hasOwnProperty.call(existingChecks, t.id)
      ? existingChecks[t.id]
      : (config.enabled4RTemplates[t.id] !== false);

    const row = document.createElement('div');
    row.className = 'layout-order-row' + (idx === 0 ? ' is-first' : '') + (checked ? '' : ' is-hidden-tpl');
    row.dataset.layoutId = t.id;
    row.draggable = true;

    row.addEventListener('dragstart', (ev) => {
      dragged4ROrderId = t.id;
      row.classList.add('is-dragging');
      if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', t.id);
      }
    });
    row.addEventListener('dragend', () => {
      dragged4ROrderId = null;
      grid4r.querySelectorAll('.layout-order-row').forEach(r => r.classList.remove('is-dragging', 'is-drop-target'));
    });
    row.addEventListener('dragover', (ev) => {
      if (!dragged4ROrderId || dragged4ROrderId === t.id) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
      row.classList.add('is-drop-target');
    });
    row.addEventListener('dragleave', () => {
      row.classList.remove('is-drop-target');
    });
    row.addEventListener('drop', (ev) => {
      ev.preventDefault();
      row.classList.remove('is-drop-target');
      const srcId = dragged4ROrderId || (ev.dataTransfer && ev.dataTransfer.getData('text/plain'));
      dragged4ROrderId = null;
      if (!srcId || srcId === t.id) return;
      const ids = all4RTemplates().map(x => x.id);
      const from = ids.indexOf(srcId);
      const to = ids.indexOf(t.id);
      if (from < 0 || to < 0) return;
      ids.splice(from, 1);
      ids.splice(to, 0, srcId);
      apply4ROrder(ids);
    });

    const handle = document.createElement('span');
    handle.className = 'layout-order-handle';
    handle.title = 'Drag to reorder';
    handle.textContent = '⋮⋮';

    const rank = document.createElement('span');
    rank.className = 'layout-order-rank';
    rank.textContent = '#' + (idx + 1);

    const label = document.createElement('label');
    label.className = 'layout-order-label';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.id = 'chk4r-' + t.id;
    chk.checked = checked;
    chk.onchange = () => {
      row.classList.toggle('is-hidden-tpl', !chk.checked);
    };
    const nameSpan = document.createElement('span');
    nameSpan.className = 'layout-order-name';
    nameSpan.textContent = `${t.code} · ${t.name}`;
    label.append(chk, nameSpan);

    const badges = document.createElement('span');
    badges.className = 'layout-order-badges';
    if (t.isCustom) {
      const bCustom = document.createElement('span');
      bCustom.className = 'layout-order-tag is-custom';
      bCustom.textContent = 'Custom';
      badges.appendChild(bCustom);
    }
    if (t.id === defId) {
      const bDef = document.createElement('span');
      bDef.className = 'layout-order-tag is-default';
      bDef.textContent = 'Default';
      badges.appendChild(bDef);
    }
    const bSize = document.createElement('span');
    bSize.className = 'layout-order-tag';
    bSize.textContent = t.size === '2x6' ? '2×6' : (t.size === '4x6l' ? '4×6L' : '4×6');
    badges.appendChild(bSize);

    const actions = document.createElement('div');
    actions.className = 'layout-order-actions';

    const btnTop = document.createElement('button');
    btnTop.type = 'button';
    btnTop.className = 'layout-order-btn';
    btnTop.textContent = 'Top';
    btnTop.title = 'Show first (#1)';
    btnTop.disabled = idx === 0;
    btnTop.onclick = () => move4RLayout(t.id, 'top');

    const btnUp = document.createElement('button');
    btnUp.type = 'button';
    btnUp.className = 'layout-order-btn';
    btnUp.textContent = '↑';
    btnUp.title = 'Move up';
    btnUp.disabled = idx === 0;
    btnUp.onclick = () => move4RLayout(t.id, 'up');

    const btnDown = document.createElement('button');
    btnDown.type = 'button';
    btnDown.className = 'layout-order-btn';
    btnDown.textContent = '↓';
    btnDown.title = 'Move down';
    btnDown.disabled = idx === list.length - 1;
    btnDown.onclick = () => move4RLayout(t.id, 'down');

    actions.append(btnTop, btnUp, btnDown);
    row.append(handle, rank, label, badges, actions);
    grid4r.appendChild(row);
  });
}

function apply4ROrder(nextIds, toastMsg) {
  config.order4RTemplates = Array.isArray(nextIds) ? nextIds.slice() : [];

  const styleSel = document.getElementById('cfg-photo4r-style');
  if (styleSel && typeof all4RTemplates === 'function') {
    const prevVal = styleSel.value || photo4rPickStyle(config.photo4rStyle);
    styleSel.innerHTML = all4RTemplates().map(t =>
      `<option value="${t.id}">${escapeHtml(t.code)} · ${escapeHtml(t.name)} (${t.poses} poses)</option>`).join('');
    styleSel.value = photo4rPickStyle(prevVal);
  }

  renderLayout4ROrderList({ preserveDomChecks: true });
  if (typeof buildDesignUploadGrid === 'function') buildDesignUploadGrid();
  saveConfig();
  if (typeof buildLayoutTiles === 'function' && currentStep === 'layout' && isPhoto4RMode()) {
    buildLayoutTiles();
  }
  if (toastMsg && typeof showToast === 'function') showToast(toastMsg);
}

function move4RLayout(id, dir) {
  if (typeof all4RTemplates !== 'function') return;
  const ids = all4RTemplates().map(t => t.id);
  const idx = ids.indexOf(id);
  if (idx < 0) return;
  if (dir === 'top') {
    if (idx === 0) return;
    ids.splice(idx, 1);
    ids.unshift(id);
  } else if (dir === 'up') {
    if (idx === 0) return;
    [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
  } else if (dir === 'down') {
    if (idx >= ids.length - 1) return;
    [ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
  }
  apply4ROrder(ids);
}

function pinDefault4RFirst() {
  if (typeof all4RTemplates !== 'function') return;
  const sel = document.getElementById('cfg-photo4r-style');
  const defId = photo4rPickStyle((sel && sel.value) || config.photo4rStyle);
  const ids = all4RTemplates().map(t => t.id).filter(x => x !== defId);
  ids.unshift(defId);
  apply4ROrder(ids, 'Default 4R layout moved to #1.');
}

function moveCustom4RFirst() {
  if (typeof all4RTemplates !== 'function') return;
  const all = all4RTemplates();
  const custom = all.filter(t => t.isCustom).map(t => t.id);
  if (!custom.length) {
    if (typeof showToast === 'function') showToast('No custom 4R layouts yet.');
    return;
  }
  const rest = all.filter(t => !t.isCustom).map(t => t.id);
  apply4ROrder(custom.concat(rest), 'Custom 4R layouts moved to the top.');
}

function toggleAll4RVisibility(showAll) {
  ensureGuestVisibilityState();
  const visible = !!showAll;
  all4RTemplates().forEach(t => {
    config.guestDefaultVisible4R[t.id] = visible;
    if (!visible && config.guestDefault4RLayoutId === t.id) config.guestDefault4RLayoutId = '';
    if (!hasActiveEventPresetNow()) config.enabled4RTemplates[t.id] = visible;
  });
  if (typeof buildDesignUploadGrid === 'function') buildDesignUploadGrid();
  saveConfig();
  if (typeof buildLayoutTiles === 'function' && currentStep === 'layout' && isPhoto4RMode()) {
    buildLayoutTiles();
  }
  if (typeof showToast === 'function') showToast(visible ? 'All 4R layouts set visible.' : 'All 4R layouts hidden from guests.');
}

function reset4ROrder() {
  apply4ROrder([], '4R layout order reset to default.');
}

let draggedReceiptOrderId = null;

function renderLayoutReceiptOrderList(opts) {
  const grid = document.getElementById('layout-toggle-grid');
  if (!grid) return;

  const preserveChecks = !!(opts && opts.preserveDomChecks);
  const existingChecks = {};
  if (preserveChecks) {
    grid.querySelectorAll('input[type="checkbox"][id^="chk-"]').forEach(chk => {
      existingChecks[chk.id.slice(4)] = chk.checked;
    });
  }

  const rcptMap = typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS;
  const rcptOrder = (typeof allReceiptLayoutOrder === 'function' ? allReceiptLayoutOrder() : LAYOUT_ORDER)
    .filter(id => !!rcptMap[id]);

  grid.innerHTML = '';
  rcptOrder.forEach((id, idx) => {
    const L = rcptMap[id];
    const checked = preserveChecks && Object.prototype.hasOwnProperty.call(existingChecks, id)
      ? existingChecks[id]
      : (config.enabledLayouts[id] !== false);

    const row = document.createElement('div');
    row.className = 'layout-order-row' + (idx === 0 ? ' is-first' : '') + (checked ? '' : ' is-hidden-tpl');
    row.dataset.layoutId = id;
    row.draggable = true;

    row.addEventListener('dragstart', (ev) => {
      draggedReceiptOrderId = id;
      row.classList.add('is-dragging');
      if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', id);
      }
    });
    row.addEventListener('dragend', () => {
      draggedReceiptOrderId = null;
      grid.querySelectorAll('.layout-order-row').forEach(r => r.classList.remove('is-dragging', 'is-drop-target'));
    });
    row.addEventListener('dragover', (ev) => {
      if (!draggedReceiptOrderId || draggedReceiptOrderId === id) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
      row.classList.add('is-drop-target');
    });
    row.addEventListener('dragleave', () => {
      row.classList.remove('is-drop-target');
    });
    row.addEventListener('drop', (ev) => {
      ev.preventDefault();
      row.classList.remove('is-drop-target');
      const srcId = draggedReceiptOrderId || (ev.dataTransfer && ev.dataTransfer.getData('text/plain'));
      draggedReceiptOrderId = null;
      if (!srcId || srcId === id) return;
      const ids = rcptOrder.slice();
      const from = ids.indexOf(srcId);
      const to = ids.indexOf(id);
      if (from < 0 || to < 0) return;
      ids.splice(from, 1);
      ids.splice(to, 0, srcId);
      applyReceiptOrder(ids);
    });

    const handle = document.createElement('span');
    handle.className = 'layout-order-handle';
    handle.title = 'Drag to reorder';
    handle.textContent = '⋮⋮';

    const rank = document.createElement('span');
    rank.className = 'layout-order-rank';
    rank.textContent = '#' + (idx + 1);

    const label = document.createElement('label');
    label.className = 'layout-order-label';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.id = 'chk-' + id;
    chk.checked = checked;
    chk.onchange = () => {
      row.classList.toggle('is-hidden-tpl', !chk.checked);
    };
    const nameSpan = document.createElement('span');
    nameSpan.className = 'layout-order-name';
    const prefix = L.isCustom && L.code ? `${L.code} · ` : '';
    nameSpan.textContent = `${prefix}${L.name}`;
    label.append(chk, nameSpan);

    const badges = document.createElement('span');
    badges.className = 'layout-order-badges';
    if (L.isCustom) {
      const bCustom = document.createElement('span');
      bCustom.className = 'layout-order-tag is-custom';
      bCustom.textContent = 'Custom';
      badges.appendChild(bCustom);
    }
    const bPoses = document.createElement('span');
    bPoses.className = 'layout-order-tag';
    bPoses.textContent = `${L.photoCount || 4}P`;
    badges.appendChild(bPoses);

    const actions = document.createElement('div');
    actions.className = 'layout-order-actions';

    const btnTop = document.createElement('button');
    btnTop.type = 'button';
    btnTop.className = 'layout-order-btn';
    btnTop.textContent = 'Top';
    btnTop.title = 'Show first (#1)';
    btnTop.disabled = idx === 0;
    btnTop.onclick = () => moveReceiptLayout(id, 'top');

    const btnUp = document.createElement('button');
    btnUp.type = 'button';
    btnUp.className = 'layout-order-btn';
    btnUp.textContent = '↑';
    btnUp.title = 'Move up';
    btnUp.disabled = idx === 0;
    btnUp.onclick = () => moveReceiptLayout(id, 'up');

    const btnDown = document.createElement('button');
    btnDown.type = 'button';
    btnDown.className = 'layout-order-btn';
    btnDown.textContent = '↓';
    btnDown.title = 'Move down';
    btnDown.disabled = idx === rcptOrder.length - 1;
    btnDown.onclick = () => moveReceiptLayout(id, 'down');

    actions.append(btnTop, btnUp, btnDown);
    row.append(handle, rank, label, badges, actions);
    grid.appendChild(row);
  });
}

function applyReceiptOrder(nextIds, toastMsg) {
  config.orderReceiptLayouts = Array.isArray(nextIds) ? nextIds.slice() : [];
  renderLayoutReceiptOrderList({ preserveDomChecks: true });
  saveConfig();
  if (typeof buildLayoutTiles === 'function' && currentStep === 'layout' && !isPhoto4RMode()) {
    buildLayoutTiles();
  }
  if (toastMsg && typeof showToast === 'function') showToast(toastMsg);
}

function moveReceiptLayout(id, dir) {
  const rcptMap = typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS;
  const ids = (typeof allReceiptLayoutOrder === 'function' ? allReceiptLayoutOrder() : LAYOUT_ORDER)
    .filter(x => !!rcptMap[x]);
  const idx = ids.indexOf(id);
  if (idx < 0) return;
  if (dir === 'top') {
    if (idx === 0) return;
    ids.splice(idx, 1);
    ids.unshift(id);
  } else if (dir === 'up') {
    if (idx === 0) return;
    [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
  } else if (dir === 'down') {
    if (idx >= ids.length - 1) return;
    [ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
  }
  applyReceiptOrder(ids);
}

function moveCustomReceiptFirst() {
  const rcptMap = typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS;
  const all = (typeof allReceiptLayoutOrder === 'function' ? allReceiptLayoutOrder() : LAYOUT_ORDER)
    .filter(id => !!rcptMap[id]);
  const custom = all.filter(id => !!(rcptMap[id] && rcptMap[id].isCustom));
  if (!custom.length) {
    if (typeof showToast === 'function') showToast('No custom receipt layouts yet.');
    return;
  }
  const rest = all.filter(id => !(rcptMap[id] && rcptMap[id].isCustom));
  applyReceiptOrder(custom.concat(rest), 'Custom receipt layouts moved to the top.');
}

function toggleAllReceiptVisibility(showAll) {
  ensureGuestVisibilityState();
  const visible = !!showAll;
  const rcptMap = typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS;
  const ids = (typeof allReceiptLayoutOrder === 'function' ? allReceiptLayoutOrder() : LAYOUT_ORDER)
    .filter(id => !!rcptMap[id]);
  ids.forEach(id => {
    config.guestDefaultVisibleReceipt[id] = visible;
    if (!visible && config.guestDefaultReceiptLayoutId === id) config.guestDefaultReceiptLayoutId = '';
    if (!hasActiveEventPresetNow()) config.enabledLayouts[id] = visible;
  });
  if (typeof buildDesignUploadGrid === 'function') buildDesignUploadGrid();
  saveConfig();
  if (typeof buildLayoutTiles === 'function' && currentStep === 'layout' && !isPhoto4RMode()) {
    buildLayoutTiles();
  }
  if (typeof showToast === 'function') showToast(visible ? 'All receipt layouts set visible.' : 'All receipt layouts hidden from guests.');
}

function resetReceiptOrder() {
  applyReceiptOrder([], 'Receipt layout order reset to default.');
}

function buildTemplateWordsUI() {
  const container = document.getElementById('cfg-words-container');
  if (!container || typeof TEMPLATE_WORD_GROUPS === 'undefined') return;
  container.innerHTML = '';
  TEMPLATE_WORD_GROUPS.forEach((group, idx) => {
    const details = document.createElement('details');
    details.className = 'word-group-details';
    if (idx === 0) details.open = true;

    const summary = document.createElement('summary');
    summary.className = 'word-group-summary';
    summary.textContent = group.title;
    details.appendChild(summary);

    const grid = document.createElement('div');
    grid.className = 'word-group-fields';
    group.fields.forEach(f => {
      const wrap = document.createElement('div');
      wrap.className = 'form-group' + (f.type === 'textarea' ? ' word-field-wide' : '');
      const lbl = document.createElement('label');
      lbl.textContent = f.label;
      let input;
      if (f.type === 'textarea') {
        input = document.createElement('textarea');
        input.rows = f.rows || 3;
      } else {
        input = document.createElement('input');
        input.type = 'text';
      }
      input.setAttribute('data-word-key', f.key);
      if (f.max) input.maxLength = f.max;
      wrap.append(lbl, input);
      grid.appendChild(wrap);
    });
    details.appendChild(grid);
    container.appendChild(details);
  });
}

// Fill every admin input from the saved settings
function syncAdminFields() {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  set('cfg-event-title', config.eventTitle);
  set('cfg-header-title', config.headerTitle || 'Memory Tab');
  set('cfg-celebration-name', config.celebrationName || '');
  set('cfg-celebration-age', config.celebrationAge || '');
  set('cfg-studio-name', config.studioName || '');
  set('cfg-cta-text', config.ctaText);
  set('cfg-cta-style', config.ctaStyle || 'pill');
  set('cfg-cta-anim', config.ctaAnim || 'none');
  set('cfg-start-layout', config.startLayout || 'classic');
  const cashChk = document.getElementById('cfg-pay-cash-enabled');
  if (cashChk) cashChk.checked = !!config.paymentCashEnabled;
  set('cfg-cta-font', config.ctaFont || '');
  adminCtaColor = config.ctaColor || '';
  if (adminCtaColor) document.getElementById('cfg-cta-color-picker').value = adminCtaColor;
  highlightCtaSwatch();
  set('cfg-receipt-header-title', config.receiptHeaderTitle);
  set('cfg-receipt-header-sub', config.receiptHeaderSub);
  set('cfg-receipt-footer-text', config.receiptFooterText);
  set('cfg-gallery-url', config.galleryUrl || '');
  set('cfg-digital-mode', (config.digitalCopyEnabled === false || !config.galleryUrl) ? 'off' : 'link');
  toggleDigitalSettings();
  const themeState = typeof ensureThemeConfigState === 'function' ? ensureThemeConfigState() : null;
  const activePresetId = (themeState && themeState.presetId) || config.themePreset || 'editorial_luxury';
  set('cfg-theme-preset', THEMES[activePresetId] ? activePresetId : 'editorial_luxury');
  if (typeof renderThemeStudio === 'function') renderThemeStudio();
  set('cfg-ui-language', config.uiLanguage === 'fil' ? 'fil' : 'en');
  set('cfg-idle-reset', config.idleResetSeconds ?? 40);
  set('cfg-qr-return-seconds', config.qrReturnSeconds ?? QR_AUTO_RETURN_SECONDS);
  previewCtaStyle();
  set('cfg-admin-pass', config.adminPass);
  set('cfg-custom-font', config.customFont);
  set('cfg-header-size', config.customHeaderSize);
  set('cfg-footer-size', config.customFooterSize);
  set('cfg-frame-override', config.frameOverride || 'auto');
  set('cfg-layout-picker-style', getLayoutPickerStyle());
  set('cfg-layout-arrow-style', getLayoutArrowStyle());

  set('cfg-print-brightness', config.printBrightness);
  set('cfg-print-contrast', config.printContrast);
  set('cfg-print-dither', config.printDither);
  document.getElementById('cfg-print-sharpen').checked = !!config.printSharpen;
  const styleSel = document.getElementById('cfg-photo4r-style');
  if (styleSel) {
    styleSel.innerHTML = all4RTemplates().map(t =>
      `<option value="${t.id}">${escapeHtml(t.code)} · ${escapeHtml(t.name)} (${t.poses} poses)</option>`).join('');
  }
  set('cfg-print-mode', config.printMode || 'thermal');
  document.getElementById('cfg-enable-color-photo').checked = config.enableColorPhoto !== false;
  document.getElementById('cfg-enable-receipt-strip').checked = config.enableReceiptStrip !== false;
  set('cfg-photo4r-style', photo4rPickStyle(config.photo4rStyle));
  document.getElementById('cfg-4r-use-theme').checked = config.photo4rUseTheme !== false;
  document.getElementById('cfg-4r-accent').value = config.photo4rAccent || '#0d0c0b';
  document.getElementById('cfg-4r-paper').value = config.photo4rPaper || '#fffdf6';
  const safeMarginVal = Number.isFinite(Number(config.canonSafeMarginPct)) ? Number(config.canonSafeMarginPct) : 3.7;
  set('cfg-canon-safe-margin', String(safeMarginVal));
  const epsonMarginVal = Number.isFinite(Number(config.epsonBorderMarginPct)) ? Number(config.epsonBorderMarginPct) : 0;
  set('cfg-epson-border-margin', String(epsonMarginVal));
  if (typeof syncPhotoPrinterAdminUI === 'function') syncPhotoPrinterAdminUI();
  toggle4RSettings();

  document.getElementById('cfg-brand-enabled').checked = !!config.brandEnabled;
  document.getElementById('cfg-brand-logo-scale').value = config.brandLogoScale || 100;
  if (typeof setAdminBrandPlacement === 'function') setAdminBrandPlacement(config.brandLogoPlacement || 'auto', true);
  set('cfg-print-event-name', config.printEventName);
  set('cfg-print-event-date', config.printEventDate);
  set('cfg-print-message', config.printMessage);
  if (typeof updateBrandLogoThumbUI === 'function') updateBrandLogoThumbUI();
  if (typeof refreshAdminBrandPreview === 'function') refreshAdminBrandPreview();

  const wordsContainer = document.getElementById('cfg-words-container');
  if (wordsContainer) {
    if (!wordsContainer.children.length) buildTemplateWordsUI();
    wordsContainer.querySelectorAll('[data-word-key]').forEach(el => {
      const k = el.getAttribute('data-word-key');
      const val = (config.template4RWords && config.template4RWords[k] !== undefined)
        ? config.template4RWords[k]
        : (DEFAULT_4R_WORDS[k] || '');
      el.value = val;
    });
  }

  set('cfg-max-copies', config.maxCopies);
  set('cfg-print-limit', config.printLimit);
  set('cfg-roll-length', config.rollLengthM);
  set('cfg-camera-zoom', config.cameraZoom);
  set('cfg-camera-rotation', config.cameraRotation || 'auto');
  set('cfg-camera-facing', config.cameraFacing === 'environment' ? 'environment' : 'user');
  set('cfg-camera-source', config.cameraSource || 'builtin');
  set('cfg-dslr-adapter', config.dslrAdapter || 'canon_ccapi');
  set('cfg-dslr-endpoint', config.dslrEndpointUrl || '');
  set('cfg-ccapi-simulator-enabled', config.ccapiSimulatorEnabled === true ? 'simulator' : 'real');
  set('cfg-ccapi-sim-failure', config.ccapiSimulatorFailureMode || 'none');
  const extMirrorEl = document.getElementById('cfg-external-mirror');
  if (extMirrorEl) extMirrorEl.checked = Boolean(config.externalCameraMirror);
  const hdmiPairEl = document.getElementById('cfg-hdmi-pair-dslr');
  if (hdmiPairEl) hdmiPairEl.checked = Boolean(config.hdmiPairDslrShutter);
  if (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.syncAdminExternalCameraUI === 'function') {
    window.MemoryTabExternalCamera.syncAdminExternalCameraUI();
  }
  set('cfg-countdown-4r', config.countdown4r ?? config.countdown ?? 5);
  set('cfg-countdown-receipt', config.countdownReceipt ?? config.countdown ?? 5);
  syncCaptureSoundAdminUI();
  updateCameraZoomPreview();
  const hs = document.getElementById('lbl-header-size');
  const fs = document.getElementById('lbl-footer-size');
  if (hs) hs.innerText = config.customHeaderSize;
  if (fs) fs.innerText = config.customFooterSize;
  if (document.getElementById('layout-toggle-grid')) renderLayoutReceiptOrderList();
  if (document.getElementById('layout4r-toggle-grid')) {
    renderLayout4ROrderList();
    all4RTemplates().forEach(t => {
      const chk = document.getElementById('chk4r-' + t.id);
      if (chk) chk.checked = config.enabled4RTemplates[t.id] !== false;
    });
  }
  if (typeof syncGuestbookAdminFields === 'function') syncGuestbookAdminFields();
}

function readCaptureSoundFromAdminUI() {
  const profileEl = document.getElementById('cfg-sound-profile');
  const shutterEl = document.getElementById('cfg-sound-shutter');
  const shutterChk = document.getElementById('cfg-sound-shutter-enabled');
  const beepChk = document.getElementById('cfg-sound-countdown-beep');
  const voiceChk = document.getElementById('cfg-sound-voice-enabled');
  const genderEl = document.getElementById('cfg-sound-voice-gender');
  const langEl = document.getElementById('cfg-sound-voice-language');
  const annEl = document.getElementById('cfg-sound-voice-announcement');
  const volEl = document.getElementById('cfg-sound-volume');
  const voiceVolEl = document.getElementById('cfg-sound-voice-volume');

  const voiceLanguage = langEl ? langEl.value : 'en';
  const voiceFinalAnnouncement = annEl ? annEl.value : (voiceLanguage === 'fil' ? 'ngiti' : 'say-cheese');

  const raw = {
    profile: profileEl ? profileEl.value : (config.captureSound && config.captureSound.profile),
    shutterSound: shutterEl ? shutterEl.value : (config.captureSound && config.captureSound.shutterSound),
    shutterEnabled: shutterChk ? shutterChk.checked : true,
    countdownBeepEnabled: beepChk ? beepChk.checked : true,
    voiceEnabled: voiceChk ? voiceChk.checked : false,
    voiceGender: genderEl ? genderEl.value : 'female',
    voiceLanguage,
    voiceFinalAnnouncement,
    voiceSmileEnabled: voiceFinalAnnouncement !== 'none',
    voiceVolume: voiceVolEl ? parseInt(voiceVolEl.value, 10) : (volEl ? parseInt(volEl.value, 10) : 80),
    volume: volEl ? parseInt(volEl.value, 10) : 80
  };
  return typeof normalizeCaptureSoundConfig === 'function' ? normalizeCaptureSoundConfig(raw) : raw;
}

function updateCaptureSoundVisualState() {
  const profileEl = document.getElementById('cfg-sound-profile');
  const profileId = profileEl ? profileEl.value : 'classic-dslr';
  const meta = typeof getCaptureSoundProfileMeta === 'function' ? getCaptureSoundProfileMeta(profileId) : null;
  const descEl = document.getElementById('cfg-sound-profile-desc');
  if (descEl && meta) descEl.textContent = meta.desc;

  const isSilent = profileId === 'silent';
  const silentNote = document.getElementById('cfg-sound-silent-note');
  if (silentNote) silentNote.hidden = !isSilent;
  const wrap = document.getElementById('cfg-sound-controls-wrap');
  if (wrap) wrap.classList.toggle('is-muted', isSilent);

  const voiceChk = document.getElementById('cfg-sound-voice-enabled');
  const voiceOn = !isSilent && !!(voiceChk && voiceChk.checked);
  const voiceFields = document.getElementById('cfg-sound-voice-fields');
  if (voiceFields) voiceFields.style.opacity = voiceOn ? '1' : '0.52';
  const smileRow = document.getElementById('cfg-sound-voice-smile-row');
  if (smileRow) smileRow.style.opacity = voiceOn ? '1' : '0.52';

  const shutterChk = document.getElementById('cfg-sound-shutter-enabled');
  const shutterWrap = document.getElementById('cfg-sound-shutter-select-wrap');
  if (shutterWrap) shutterWrap.style.opacity = (!isSilent && shutterChk && shutterChk.checked) ? '1' : '0.52';

  const volEl = document.getElementById('cfg-sound-volume');
  const volLbl = document.getElementById('lbl-sound-volume');
  if (volEl && volLbl) volLbl.textContent = `${Math.min(100, Math.max(0, parseInt(volEl.value, 10) || 0))}%`;
  const voiceVolWrap = document.getElementById('cfg-sound-voice-vol-wrap');
  if (voiceVolWrap) voiceVolWrap.style.opacity = voiceOn ? '1' : '0.52';
  const voiceVolEl = document.getElementById('cfg-sound-voice-volume');
  const voiceVolLbl = document.getElementById('lbl-sound-voice-volume');
  if (voiceVolEl && voiceVolLbl) voiceVolLbl.textContent = `${Math.min(100, Math.max(0, parseInt(voiceVolEl.value, 10) || 0))}%`;
  updateVoicePackStatusUI();
}

function rebuildSelectOptions(selectEl, items, selectedValue) {
  if (!selectEl) return '';
  selectEl.innerHTML = '';
  const list = Array.isArray(items) ? items : [];
  list.forEach(item => {
    const opt = document.createElement('option');
    opt.value = item.value;
    opt.textContent = item.label;
    selectEl.appendChild(opt);
  });
  if (!list.length) return '';
  const chosen = list.some(item => item.value === selectedValue) ? selectedValue : list[0].value;
  selectEl.value = chosen;
  return chosen;
}

function updateVoicePackStatusUI(preferredConfig) {
  const box = document.getElementById('cfg-sound-voice-status');
  const langEl = document.getElementById('cfg-sound-voice-language');
  const genderEl = document.getElementById('cfg-sound-voice-gender');
  const annEl = document.getElementById('cfg-sound-voice-announcement');
  const voiceFieldsEl = document.getElementById('cfg-sound-voice-fields');
  const smileRowEl = document.getElementById('cfg-sound-voice-smile-row');
  if (typeof resolveSafeVoiceSelection !== 'function' || typeof getAvailableVoiceLanguages !== 'function') return;

  const baseInput = preferredConfig && typeof preferredConfig === 'object'
    ? preferredConfig
    : {
      voiceLanguage: langEl ? langEl.value : (config.captureSound && config.captureSound.voiceLanguage),
      voiceGender: genderEl ? genderEl.value : (config.captureSound && config.captureSound.voiceGender),
      voiceFinalAnnouncement: annEl ? annEl.value : (config.captureSound && config.captureSound.voiceFinalAnnouncement),
      voiceSmileEnabled: config.captureSound ? config.captureSound.voiceSmileEnabled : true
    };

  const availLangs = getAvailableVoiceLanguages(false);
  const safe = resolveSafeVoiceSelection(baseInput);

  if (!availLangs.length) {
    rebuildSelectOptions(langEl, [], '');
    rebuildSelectOptions(genderEl, [], '');
    rebuildSelectOptions(annEl, [], '');
    if (voiceFieldsEl) voiceFieldsEl.hidden = true;
    if (smileRowEl) smileRowEl.hidden = true;
    if (box) {
      box.classList.remove('is-ready');
      box.classList.add('is-missing');
      box.textContent = 'No complete human voice packs available in voice-manifest.json.';
    }
    return;
  }

  if (voiceFieldsEl) voiceFieldsEl.hidden = false;
  if (smileRowEl) smileRowEl.hidden = false;

  const chosenLang = rebuildSelectOptions(langEl, availLangs, safe.voiceLanguage);
  const availGenders = typeof getAvailableVoiceGenders === 'function'
    ? getAvailableVoiceGenders(chosenLang)
    : [];
  const chosenGender = rebuildSelectOptions(genderEl, availGenders, safe.voiceGender);
  const availAnns = typeof getAvailableFinalAnnouncements === 'function'
    ? getAvailableFinalAnnouncements(chosenLang, chosenGender)
    : [];
  const chosenAnn = rebuildSelectOptions(annEl, availAnns, safe.voiceFinalAnnouncement);

  if (!box || typeof getVoicePackStatus !== 'function') return;
  const selected = getVoicePackStatus(chosenLang, chosenGender, chosenAnn || 'none');
  box.classList.toggle('is-ready', !!selected.ready);
  box.classList.toggle('is-missing', !selected.ready);

  if (selected.ready) {
    const annInfo = (chosenAnn && chosenAnn !== 'none' && selected.announcements) ? selected.announcements[chosenAnn] : null;
    const annText = !annInfo ? 'countdown only' : `"${annInfo.label}" ready`;
    box.textContent = `${selected.label}: Ready — countdown ${selected.countdownPresentCount}/${selected.countdownTotalCount}, ${annText}.`;
  } else {
    box.textContent = `${selected.label}: Checking human voice recordings…`;
  }
}

function syncCaptureSoundAdminUI() {
  const cs = typeof normalizeCaptureSoundConfig === 'function'
    ? normalizeCaptureSoundConfig(config.captureSound)
    : Object.assign({
      profile: 'classic-dslr', shutterSound: 'classic-dslr', shutterEnabled: true,
      countdownBeepEnabled: true, voiceEnabled: false, voiceGender: 'female',
      voiceLanguage: 'en', voiceFinalAnnouncement: 'say-cheese', voiceSmileEnabled: true,
      voiceVolume: 80, volume: 80
    }, config.captureSound || {});
  const safeCs = typeof applySafeVoiceSelectionToConfig === 'function'
    ? applySafeVoiceSelectionToConfig(cs)
    : cs;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };

  setVal('cfg-sound-profile', safeCs.profile);
  setVal('cfg-sound-shutter', safeCs.shutterSound);
  setChk('cfg-sound-shutter-enabled', safeCs.shutterEnabled);
  setChk('cfg-sound-countdown-beep', safeCs.countdownBeepEnabled);
  setChk('cfg-sound-voice-enabled', safeCs.voiceEnabled);
  updateVoicePackStatusUI(safeCs);
  setVal('cfg-sound-voice-volume', String(safeCs.voiceVolume));
  setVal('cfg-sound-volume', String(safeCs.volume));
  setVal('cfg-sound-cd-4r', config.countdown4r ?? config.countdown ?? 5);
  setVal('cfg-sound-cd-receipt', config.countdownReceipt ?? config.countdown ?? 5);
  updateCaptureSoundVisualState();
}

function syncSoundCountdownInput(kind, value) {
  const n = parseInt(value, 10);
  const clamped = Number.isFinite(n) ? Math.min(15, Math.max(0, n)) : 5;
  if (kind === '4r') {
    const camEl = document.getElementById('cfg-countdown-4r');
    if (camEl) camEl.value = String(clamped);
    config.countdown4r = clamped;
  } else {
    const camEl = document.getElementById('cfg-countdown-receipt');
    if (camEl) camEl.value = String(clamped);
    config.countdownReceipt = clamped;
    config.countdown = clamped;
  }
}

function onCaptureSoundProfileChange(profileId) {
  const meta = typeof getCaptureSoundProfileMeta === 'function' ? getCaptureSoundProfileMeta(profileId) : null;
  if (meta) {
    const shutterEl = document.getElementById('cfg-sound-shutter');
    const shutterChk = document.getElementById('cfg-sound-shutter-enabled');
    const beepChk = document.getElementById('cfg-sound-countdown-beep');
    const voiceChk = document.getElementById('cfg-sound-voice-enabled');
    if (shutterEl && meta.shutterSound) shutterEl.value = meta.shutterSound;
    if (shutterChk) shutterChk.checked = !!meta.shutterEnabled;
    if (beepChk) beepChk.checked = !!meta.countdownBeepEnabled;
    if (voiceChk) voiceChk.checked = !!meta.voiceEnabled;
  }
  config.captureSound = readCaptureSoundFromAdminUI();
  updateCaptureSoundVisualState();
}

function onCaptureSoundLanguageChange(lang) {
  const cur = readCaptureSoundFromAdminUI();
  const nextLang = String(lang || cur.voiceLanguage || 'en').toLowerCase();
  const wantDefaultAnn = cur.voiceFinalAnnouncement !== 'none';
  const targetDraft = Object.assign({}, cur, {
    voiceLanguage: nextLang,
    voiceFinalAnnouncement: wantDefaultAnn && typeof getDefaultFinalAnnouncementForLanguage === 'function'
      ? getDefaultFinalAnnouncementForLanguage(nextLang)
      : cur.voiceFinalAnnouncement
  });
  updateVoicePackStatusUI(targetDraft);
  config.captureSound = readCaptureSoundFromAdminUI();
  updateCaptureSoundVisualState();
}

function onCaptureSoundFieldChange() {
  const draft = readCaptureSoundFromAdminUI();
  updateVoicePackStatusUI(draft);
  config.captureSound = readCaptureSoundFromAdminUI();
  updateCaptureSoundVisualState();
}

function onCaptureSoundVolumeInput(val) {
  const volLbl = document.getElementById('lbl-sound-volume');
  const clamped = Math.min(100, Math.max(0, parseInt(val, 10) || 0));
  if (volLbl) volLbl.textContent = `${clamped}%`;
  config.captureSound = readCaptureSoundFromAdminUI();
}

function onCaptureSoundVoiceVolumeInput(val) {
  const volLbl = document.getElementById('lbl-sound-voice-volume');
  const clamped = Math.min(100, Math.max(0, parseInt(val, 10) || 0));
  if (volLbl) volLbl.textContent = `${clamped}%`;
  config.captureSound = readCaptureSoundFromAdminUI();
}

function handlePreviewVoiceSample() {
  if (typeof previewVoiceSample !== 'function') return;
  const draftCfg = readCaptureSoundFromAdminUI();
  previewVoiceSample(draftCfg, setSoundPreviewStatusUI).then(() => {
    setSoundPreviewStatusUI(document.getElementById('cfg-sound-preview-status')?.textContent || '');
  });
}

function handleRefreshVoiceRecordings() {
  if (typeof loadVoiceRecordingManifest !== 'function') return;
  setSoundPreviewStatusUI('Checking www/assets/audio/voices/voice-manifest.json...');
  loadVoiceRecordingManifest(true).then(() => {
    updateVoicePackStatusUI(config.captureSound);
    if (typeof renderEventPresetsAdmin === 'function') renderEventPresetsAdmin();
    const statusBox = document.getElementById('cfg-sound-voice-status');
    setSoundPreviewStatusUI(statusBox ? statusBox.textContent : 'Voice recordings checked.');
  });
}

function setSoundPreviewStatusUI(msg) {
  const statusEl = document.getElementById('cfg-sound-preview-status');
  if (statusEl) statusEl.textContent = msg || '';
  const stopBtn = document.getElementById('btn-stop-sound-preview');
  if (stopBtn) {
    const running = typeof isSoundPreviewActive === 'function' && isSoundPreviewActive();
    stopBtn.hidden = !running;
  }
}

function handlePreviewVoiceCountdown() {
  if (typeof previewVoiceCountdown !== 'function') return;
  const draftCfg = readCaptureSoundFromAdminUI();
  previewVoiceCountdown(draftCfg, setSoundPreviewStatusUI).then(() => setSoundPreviewStatusUI(document.getElementById('cfg-sound-preview-status')?.textContent || ''));
}

function handlePreviewShutterSound() {
  if (typeof previewShutterSound !== 'function') return;
  const draftCfg = readCaptureSoundFromAdminUI();
  previewShutterSound(draftCfg, setSoundPreviewStatusUI);
}

function handlePreviewCompleteSoundSequence() {
  if (typeof previewCompleteCaptureSequence !== 'function') return;
  const draftCfg = readCaptureSoundFromAdminUI();
  const cdEl = document.getElementById('cfg-sound-cd-receipt') || document.getElementById('cfg-countdown-receipt');
  const rawSec = cdEl ? parseInt(cdEl.value, 10) : 3;
  const sec = Number.isFinite(rawSec) ? Math.min(5, Math.max(0, rawSec)) : 3;
  previewCompleteCaptureSequence(draftCfg, sec, setSoundPreviewStatusUI).then(() => setSoundPreviewStatusUI(document.getElementById('cfg-sound-preview-status')?.textContent || ''));
}

function stopSoundPreview() {
  if (typeof cancelAllCaptureAudio === 'function') cancelAllCaptureAudio();
  setSoundPreviewStatusUI('Preview stopped.');
}

function toggleDigitalSettings() {
  const mode = document.getElementById('cfg-digital-mode');
  const group = document.getElementById('digital-link-group');
  if (!mode || !group) return;
  group.style.display = mode.value === 'link' ? '' : 'none';
}

// A quick reachability check so the buyer knows the link is live before the event.
// Optional ids let the setup wizard reuse it with its own fields.
async function testGalleryConnection(inputId, statusId) {
  const input = document.getElementById(inputId || 'cfg-gallery-url');
  const status = document.getElementById(statusId || 'gallery-test-status');
  if (!input || !status) return;
  const url = input.value.trim().replace(/\/+$/, '');
  status.style.color = '#ff4757';
  if (!url) { status.innerText = 'Paste your upload link first.'; return; }
  if (!/^https:\/\//i.test(url)) { status.innerText = 'The link must start with https://'; return; }
  if (navigator.onLine === false) { status.innerText = 'This iPad is offline right now.'; return; }

  status.style.color = 'var(--text-muted)';
  status.innerText = 'Testing…';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // Apps Script does not send CORS headers, so an opaque response still proves reachability.
    await fetch(url, { method: 'GET', mode: 'no-cors', cache: 'no-store', signal: controller.signal });
    status.style.color = '#2ed573';
    status.innerText = 'Link looks reachable. Print one set to confirm the upload.';
  } catch (e) {
    status.style.color = '#ff4757';
    status.innerText = 'Could not reach the link. Check it is deployed with access set to "Anyone".';
  } finally {
    clearTimeout(timer);
  }
}

// Copies the ready-made Apps Script so the buyer can paste it into script.google.com.
async function copyUploadScript() {
  const status = document.getElementById('gallery-test-status');
  const show = (text, color) => { if (status) { status.style.color = color; status.innerText = text; } };
  try {
    const res = await fetch('apps-script/Code.gs', { cache: 'no-store' });
    if (!res.ok) throw new Error('script not found');
    const code = await res.text();
    try {
      await navigator.clipboard.writeText(code);
    } catch (clipboardError) {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    show('Upload script copied. Paste it into a new project at script.google.com.', '#2ed573');
  } catch (e) {
    show('Could not copy the script. Open apps-script/Code.gs from the app files.', '#ff4757');
  }
}

async function saveAdminSettings() {
  config.eventTitle = document.getElementById('cfg-event-title').value;
  const headerTitleInput = document.getElementById('cfg-header-title');
  config.headerTitle = headerTitleInput
    ? (headerTitleInput.value.trim() || 'Memory Tab')
    : (config.headerTitle || 'Memory Tab');
  const celebNameEl = document.getElementById('cfg-celebration-name');
  if (celebNameEl) config.celebrationName = celebNameEl.value.trim();
  const celebAgeEl = document.getElementById('cfg-celebration-age');
  if (celebAgeEl) config.celebrationAge = celebAgeEl.value.trim();
  const studioInput = document.getElementById('cfg-studio-name');
  if (studioInput) config.studioName = studioInput.value.trim();
  config.ctaText = document.getElementById('cfg-cta-text').value;
  config.ctaStyle = document.getElementById('cfg-cta-style').value;
  config.ctaAnim = document.getElementById('cfg-cta-anim').value;
  const layoutSel = document.getElementById('cfg-start-layout');
  if (layoutSel) config.startLayout = layoutSel.value;
  config.ctaFont = document.getElementById('cfg-cta-font').value;
  config.ctaColor = adminCtaColor;
  config.receiptHeaderTitle = document.getElementById('cfg-receipt-header-title').value;
  config.receiptHeaderSub = document.getElementById('cfg-receipt-header-sub').value;
  config.receiptFooterText = document.getElementById('cfg-receipt-footer-text').value;
  const galleryInput = document.getElementById('cfg-gallery-url');
  config.galleryUrl = galleryInput ? galleryInput.value.trim().replace(/\/+$/, '') : '';
  const digitalMode = document.getElementById('cfg-digital-mode');
  config.digitalCopyEnabled = digitalMode ? digitalMode.value === 'link' : !!config.galleryUrl;
  if (config.digitalCopyEnabled && !config.galleryUrl) {
    config.digitalCopyEnabled = false;
    alert('Digital copies need an upload link. Paste your Apps Script Web app URL (ends in /exec), or choose "Off".');
  }
  if (digitalMode) digitalMode.value = config.digitalCopyEnabled ? 'link' : 'off';
  toggleDigitalSettings();
  const chosenPreset = document.getElementById('cfg-theme-preset').value;
  config.themePreset = chosenPreset;
  if (typeof ensureThemeConfigState === 'function') {
    const ts = ensureThemeConfigState();
    const normId = chosenPreset === 'memorytab' ? 'editorial_luxury' : chosenPreset;
    if (ts.presetId !== normId) {
      ts.presetId = normId;
      const sp = typeof getStudioThemePreset === 'function' ? getStudioThemePreset(normId) : null;
      if (sp && ts.colorMode !== 'system') ts.colorMode = sp.defaultMode || 'light';
      ts.customAccent = '';
      ts.customBg = '';
      ts.customSidebar = '';
    }
  }
  const uiLang = document.getElementById('cfg-ui-language');
  if (uiLang) config.uiLanguage = uiLang.value === 'fil' ? 'fil' : 'en';
  const idleEl = document.getElementById('cfg-idle-reset');
  if (idleEl) config.idleResetSeconds = Math.max(0, parseInt(idleEl.value, 10) || 0);
  const qrReturnEl = document.getElementById('cfg-qr-return-seconds');
  if (qrReturnEl) {
    const parsedQrSec = parseInt(qrReturnEl.value, 10);
    config.qrReturnSeconds = Number.isFinite(parsedQrSec) ? Math.min(600, Math.max(0, parsedQrSec)) : QR_AUTO_RETURN_SECONDS;
  }
  const prevAdminPass = config.adminPass;
  config.adminPass = document.getElementById('cfg-admin-pass').value;
  if (config.adminPass && config.adminPass !== prevAdminPass && typeof syncAdminPasswordToPayServer === 'function') {
    // Ensure the payment admin is unlocked first so the password can be synced.
    if (!payAdminToken) {
      const unlocked = await ensurePayAdminAuth(prevAdminPass || 'admin');
      if (!unlocked) {
        await ensurePayAdminAuth('admin');
      }
    }
    syncAdminPasswordToPayServer(config.adminPass);
  }
  const customFontEl = document.getElementById('cfg-custom-font');
  if (customFontEl) config.customFont = customFontEl.value;
  const headerSizeEl = document.getElementById('cfg-header-size');
  if (headerSizeEl) config.customHeaderSize = parseInt(headerSizeEl.value, 10) || config.customHeaderSize;
  const footerSizeEl = document.getElementById('cfg-footer-size');
  if (footerSizeEl) config.customFooterSize = parseInt(footerSizeEl.value, 10) || config.customFooterSize;
  config.frameOverride = document.getElementById('cfg-frame-override').value;
  const pickerSel = document.getElementById('cfg-layout-picker-style');
  if (pickerSel) config.layoutPickerStyle = pickerSel.value;
  const arrowSel = document.getElementById('cfg-layout-arrow-style');
  if (arrowSel) config.layoutArrowStyle = arrowSel.value;
  lastBuiltLayoutPickerStyle = '';

  const ps = getAdminPrintSettings();
  config.printBrightness = ps.brightness;
  config.printContrast = ps.contrast;
  config.printDither = ps.method;
  config.printSharpen = ps.sharpen;
  config.printMode = document.getElementById('cfg-print-mode').value;
  const colorOn = document.getElementById('cfg-enable-color-photo').checked;
  const receiptOn = document.getElementById('cfg-enable-receipt-strip').checked;
  if (!colorOn && !receiptOn) {
    alert("At least one print option must stay enabled. Guest options were not changed.");
    document.getElementById('cfg-enable-color-photo').checked = config.enableColorPhoto !== false;
    document.getElementById('cfg-enable-receipt-strip').checked = config.enableReceiptStrip !== false;
  } else {
    config.enableColorPhoto = colorOn;
    config.enableReceiptStrip = receiptOn;
    // never leave the default pointing at an option guests can no longer see
    if (!printModeAvailable(config.printMode)) {
      const first = availablePrintModes()[0];
      if (first) {
        config.printMode = first;
        document.getElementById('cfg-print-mode').value = first;
      }
    }
  }
  config.photo4rStyle = document.getElementById('cfg-photo4r-style').value;
  config.photo4rUseTheme = document.getElementById('cfg-4r-use-theme').checked;
  config.photo4rAccent = document.getElementById('cfg-4r-accent').value;
  config.photo4rPaper = document.getElementById('cfg-4r-paper').value;
  const safeSel = document.getElementById('cfg-canon-safe-margin');
  if (safeSel) {
    const parsedPct = parseFloat(safeSel.value);
    config.canonSafeMarginPct = Number.isFinite(parsedPct) ? Math.max(0, Math.min(12, parsedPct)) : 3.7;
    config.canonSafeFitV2 = true;
  }
  const epsonSel = document.getElementById('cfg-epson-border-margin');
  if (epsonSel) {
    const parsedEpsonPct = parseFloat(epsonSel.value);
    config.epsonBorderMarginPct = Number.isFinite(parsedEpsonPct) ? Math.max(0, Math.min(12, parsedEpsonPct)) : 0;
  }
  if (typeof syncPhotoPrinterAdminUI === 'function') syncPhotoPrinterAdminUI();

  config.brandEnabled = document.getElementById('cfg-brand-enabled').checked;
  config.brandLogoScale = Math.max(30, Math.min(300, Number(document.getElementById('cfg-brand-logo-scale').value) || 100));
  const placeEl = document.getElementById('cfg-brand-placement');
  config.brandLogoPlacement = placeEl ? placeEl.value : (config.brandLogoPlacement || 'auto');
  config.printEventName = document.getElementById('cfg-print-event-name').value.trim();
  config.printEventDate = document.getElementById('cfg-print-event-date').value.trim();
  config.printMessage = document.getElementById('cfg-print-message').value.trim();
  if (typeof thumb4RCache !== 'undefined') Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);

  const words = Object.assign({}, DEFAULT_4R_WORDS, config.template4RWords || {});
  document.querySelectorAll('#cfg-words-container [data-word-key]').forEach(el => {
    const k = el.getAttribute('data-word-key');
    if (k) words[k] = el.value;
  });
  config.template4RWords = words;
  // thumbnails are cached, so rebuild them when the printed words change
  if (typeof thumb4RCache !== 'undefined') Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
  lastBuiltPrintMode = null;

  config.maxCopies = Math.min(10, Math.max(1, parseInt(document.getElementById('cfg-max-copies').value) || 5));
  config.printLimit = Math.max(0, parseInt(document.getElementById('cfg-print-limit').value) || 0);
  config.rollLengthM = Math.max(1, parseFloat(document.getElementById('cfg-roll-length').value) || 30);
  config.cameraZoom = Math.min(3, Math.max(1, parseFloat(document.getElementById('cfg-camera-zoom').value) || 1));
  const rotationSelect = document.getElementById('cfg-camera-rotation');
  config.cameraRotation = rotationSelect ? rotationSelect.value : (config.cameraRotation || 'auto');
  const facingSelect = document.getElementById('cfg-camera-facing');
  config.cameraFacing = (facingSelect && facingSelect.value === 'environment') ? 'environment' : 'user';
  const camSrcSel = document.getElementById('cfg-camera-source');
  if (camSrcSel) config.cameraSource = camSrcSel.value || 'builtin';
  const dslrAdapterSel = document.getElementById('cfg-dslr-adapter');
  if (dslrAdapterSel) config.dslrAdapter = dslrAdapterSel.value || 'canon_ccapi';
  const dslrEndpointEl = document.getElementById('cfg-dslr-endpoint');
  if (dslrEndpointEl) config.dslrEndpointUrl = dslrEndpointEl.value.trim();
  const simModeSel = document.getElementById('cfg-ccapi-simulator-enabled');
  if (simModeSel) config.ccapiSimulatorEnabled = (simModeSel.value === 'simulator');
  const simFailSel = document.getElementById('cfg-ccapi-sim-failure');
  if (simFailSel) config.ccapiSimulatorFailureMode = simFailSel.value || 'none';
  if (window.MemoryTabCcapiSimulator && typeof window.MemoryTabCcapiSimulator.setFailureMode === 'function') {
    window.MemoryTabCcapiSimulator.setFailureMode(config.ccapiSimulatorFailureMode);
  }
  const extMirrorChk = document.getElementById('cfg-external-mirror');
  if (extMirrorChk) config.externalCameraMirror = extMirrorChk.checked;
  const hdmiPairChk = document.getElementById('cfg-hdmi-pair-dslr');
  if (hdmiPairChk) config.hdmiPairDslrShutter = hdmiPairChk.checked;
  if (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.syncAdminExternalCameraUI === 'function') {
    window.MemoryTabExternalCamera.syncAdminExternalCameraUI();
  }
  const cd4rEl = document.getElementById('cfg-countdown-4r');
  if (cd4rEl) {
    const n = parseInt(cd4rEl.value, 10);
    config.countdown4r = Number.isFinite(n) ? Math.min(15, Math.max(0, n)) : 5;
  }
  const cdRecEl = document.getElementById('cfg-countdown-receipt');
  if (cdRecEl) {
    const n = parseInt(cdRecEl.value, 10);
    config.countdownReceipt = Number.isFinite(n) ? Math.min(15, Math.max(0, n)) : 5;
  }
  config.countdown = config.countdownReceipt ?? 5;
  const sCd4r = document.getElementById('cfg-sound-cd-4r');
  if (sCd4r) sCd4r.value = String(config.countdown4r ?? 5);
  const sCdRec = document.getElementById('cfg-sound-cd-receipt');
  if (sCdRec) sCdRec.value = String(config.countdownReceipt ?? 5);
  config.captureSound = readCaptureSoundFromAdminUI();

  // Guest layout visibility, display ordering, and defaults are consolidated in Layouts -> Layout Library.
  if (typeof syncRuntimeGuestMapIfNoActiveEvent === 'function') {
    syncRuntimeGuestMapIfNoActiveEvent();
  }
  if (typeof buildDesignUploadGrid === 'function' && document.getElementById('design-upload-grid')) {
    buildDesignUploadGrid();
  }

  if (typeof readGuestbookAdminFields === 'function') readGuestbookAdminFields();
  if (!config.activeEventPresetId && typeof captureGuestbookExperienceSettings === 'function') {
    config.guestbookDefaultSettings = captureGuestbookExperienceSettings();
  }

  applyAdminSettings();
  renderStatsAdmin();
  if (typeof updatePrinterPill === 'function') updatePrinterPill();
  if (typeof commitLiveChangesToActivePreset === 'function') commitLiveChangesToActivePreset();
  const stored = saveConfig();
  showToast(stored
    ? "Settings saved successfully!"
    : "Settings applied, but this device could not store them (storage full). They will reset on reload.");
}

// Restore the original fixed words used inside the 4R templates
function resetTemplateWords() {
  config.template4RWords = Object.assign({}, DEFAULT_4R_WORDS);
  syncAdminFields();
  saveAdminSettings();
}

function applyAdminSettings() {
  document.getElementById('display-event-title').innerText = config.eventTitle;
  const brandWordmark = document.getElementById('brand-wordmark') || document.querySelector('#brand-hotspot .brand-wordmark');
  if (brandWordmark) brandWordmark.textContent = (config.headerTitle || '').trim() || 'Memory Tab';
  if (typeof applyStartLayoutClasses === 'function') {
    applyStartLayoutClasses(config.startLayout || 'classic');
  } else {
    document.body.classList.toggle('layout-editorial', config.startLayout === 'editorial' || config.startLayout === 'strip');
    document.body.classList.toggle('layout-strip', config.startLayout === 'strip');
  }
  const pickerStyle = getLayoutPickerStyle();
  document.body.classList.toggle('layout-picker-grid', pickerStyle === 'grid');
  document.body.classList.toggle('layout-picker-stage', pickerStyle === 'stage');
  document.body.classList.toggle('layout-picker-spotlight', pickerStyle === 'spotlight');
  const arrowStyle = getLayoutArrowStyle();
  document.body.classList.toggle('arrow-style-pill', arrowStyle === 'pill');
  document.body.classList.toggle('arrow-style-rail', arrowStyle === 'rail');
  document.body.classList.toggle('arrow-style-circle', arrowStyle === 'circle');
  const edTitle = document.getElementById('ed-title');
  if (edTitle) edTitle.innerText = config.eventTitle || 'Memory Tab';
  document.title = config.eventTitle || config.studioName || 'Memory Tab';
  if (typeof syncBoothClosedStartUI === 'function') syncBoothClosedStartUI();
  adminDefaultPrintMode = config.printMode || 'thermal';
  if (!printModeAvailable(adminDefaultPrintMode)) {
    adminDefaultPrintMode = availablePrintModes()[0] || adminDefaultPrintMode;
    config.printMode = adminDefaultPrintMode;
  }
  adminDefault4RStyle = photo4rPickStyle(config.photo4rStyle);
  config.photo4rStyle = adminDefault4RStyle;
  selected4RStyle = adminDefault4RStyle;

  let activeCtaTheme = THEMES[config.themePreset] || THEMES.editorial_luxury || THEMES.memorytab || THEMES.doodle;
  if (typeof applyThemeAndSyncUI === 'function') {
    const resolvedTheme = applyThemeAndSyncUI({ persist: false, refreshBoothOutputs: false, skipStudioSync: false });
    if (resolvedTheme && resolvedTheme.palette) {
      activeCtaTheme = {
        bg: resolvedTheme.palette.bg,
        card: resolvedTheme.palette.surface,
        panel: resolvedTheme.palette.subtle,
        accent: resolvedTheme.palette.accent,
        alt: resolvedTheme.palette.accentAlt,
        text: resolvedTheme.palette.text,
        muted: resolvedTheme.palette.muted,
        border: resolvedTheme.palette.border,
        onAccent: resolvedTheme.palette.onAccent
      };
    }
  } else {
    const t = activeCtaTheme;
    const root = document.documentElement;
    root.style.setProperty('--bg-color', t.bg);
    root.style.setProperty('--card-bg', t.card);
    root.style.setProperty('--panel-bg', t.panel);
    root.style.setProperty('--accent-color', t.accent);
    root.style.setProperty('--accent-alt', t.alt);
    root.style.setProperty('--text-main', t.text);
    root.style.setProperty('--text-muted', t.muted);
    root.style.setProperty('--border-color', t.border);
    root.style.setProperty('--input-bg', t.inputBg);
    root.style.setProperty('--input-text', t.inputText);
    root.style.setProperty('--on-accent', t.onAccent || '#000');
    root.style.setProperty('--border-glow', t.glow || 'rgba(0, 242, 254, 0.25)');
    document.body.classList.toggle('doodle-bg', config.themePreset === 'doodle');
    document.body.classList.toggle('themed-bg', !!t.bgImage);
    document.body.style.backgroundImage = t.bgImage || '';
    document.body.style.backgroundSize = t.bgSize || '';
    document.body.style.backgroundRepeat = t.bgSize ? 'repeat' : '';
    document.body.style.backgroundAttachment = t.bgSize ? 'scroll' : '';
  }

  styleCtaElement(document.getElementById('display-cta-btn'), config.ctaText, {
    style: config.ctaStyle, anim: config.ctaAnim, font: config.ctaFont, color: config.ctaColor, theme: activeCtaTheme
  });

  if (document.getElementById('ed-cta-btn')) {
    styleCtaElement(document.getElementById('ed-cta-btn'), config.ctaText, {
      style: config.ctaStyle, anim: config.ctaAnim, font: config.ctaFont, color: config.ctaColor, theme: activeCtaTheme
    });
  }

  if (config.startPhotoData) {
    displayStartPhoto.src = config.startPhotoData;
    displayStartPhoto.classList.add('active');
  } else {
    const fallbackSrc = displayStartPhoto.getAttribute('data-default-src') || 'assets/images/memorytab_booth_stage.svg';
    displayStartPhoto.src = fallbackSrc;
    displayStartPhoto.classList.add('active');
  }

  applyStartBackground();
  if (typeof syncStartShowcase === 'function') syncStartShowcase(config.startLayout || 'classic', false);
  updatePrintModeUI();
  updatePrintStyleUI();
  if (typeof thumb4RCache !== 'undefined') Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
  loadBrandLogo(() => {
    renderCanvas();
    buildLayoutTiles();
    if (typeof updateBrandLogoThumbUI === 'function') updateBrandLogoThumbUI();
    if (typeof refreshAdminBrandPreview === 'function') refreshAdminBrandPreview();
  });
  buildLayoutTiles();
  if (typeof updateBrandLogoThumbUI === 'function') updateBrandLogoThumbUI();
  if (typeof refreshAdminBrandPreview === 'function') refreshAdminBrandPreview();
  if (typeof applyCameraRotation === 'function') applyCameraRotation();
  if (typeof applyLanguage === 'function') applyLanguage();
  updateBrandFooters();
  updateSetupStatus();
  if (typeof syncPhotoPrinterAdminUI === 'function') syncPhotoPrinterAdminUI();
  if (typeof syncStyleGuestbookOptions === 'function') syncStyleGuestbookOptions();
  if (typeof applyGuestbookAnimationAttrs === 'function') applyGuestbookAnimationAttrs();
  refreshSelphyStatus();
}

/* =========================================================
   START SCREEN PHOTO + BACKGROUNDS
   ========================================================= */

// Reads an image file and shrinks it so it fits comfortably in device storage
function loadImageFile(file, maxW, maxH, mime, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(mime, quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function warnIfNotStored() {
  const lightOk = saveConfig();
  const heavyOk = await persistHeavyConfig();
  if (!lightOk || !heavyOk) {
    alert("The image is showing now, but this device ran out of storage so it will not be kept after a reload. Try a smaller image.");
  }
}

async function previewStartPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const png = file.type === 'image/png';
    config.startPhotoData = await loadImageFile(file, 1400, 1400, png ? 'image/png' : 'image/jpeg', 0.85);
    applyAdminSettings();
    warnIfNotStored();
  } catch (e) { alert("Could not read that image."); }
}

function clearStartPhoto() {
  config.startPhotoData = "";
  const inp = document.getElementById('cfg-start-photo-input') || document.getElementById('cfg-start-photo');
  if (inp) inp.value = "";
  applyAdminSettings();
  saveConfig();
}

function onCelebrationFieldInput() {
  const nameEl = document.getElementById('cfg-celebration-name');
  const ageEl = document.getElementById('cfg-celebration-age');
  if (nameEl) config.celebrationName = nameEl.value.trim();
  if (ageEl) config.celebrationAge = ageEl.value.trim();
  if (typeof renderWelcomeThemeDecor === 'function') renderWelcomeThemeDecor();
  if (typeof renderWelcomePreviewStage === 'function') renderWelcomePreviewStage();
}

function onHeaderTitleInput() {
  const headerTitleInput = document.getElementById('cfg-header-title');
  const brandWordmark = document.getElementById('brand-wordmark') || document.querySelector('#brand-hotspot .brand-wordmark');
  if (brandWordmark && headerTitleInput) {
    brandWordmark.textContent = headerTitleInput.value.trim() || 'Memory Tab';
  }
}

async function uploadStartIllustration(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  try {
    const isAlpha = file.type === 'image/png' || file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
    config.startIllustrationData = await loadImageFile(file, 900, 900, isAlpha ? 'image/png' : 'image/jpeg', 0.88);
    if (typeof renderWelcomeThemeDecor === 'function') renderWelcomeThemeDecor();
    if (typeof renderWelcomePreviewStage === 'function') renderWelcomePreviewStage();
    warnIfNotStored();
    showToast('Custom illustration updated.');
  } catch (e) {
    showToast('Could not read that illustration image.');
  }
}

function clearStartIllustration() {
  config.startIllustrationData = "";
  const inp = document.getElementById('cfg-start-illustration-input');
  if (inp) inp.value = "";
  if (typeof renderWelcomeThemeDecor === 'function') renderWelcomeThemeDecor();
  if (typeof renderWelcomePreviewStage === 'function') renderWelcomePreviewStage();
  saveConfig();
  showToast('Custom illustration removed.');
}

function applyStartBackground() {
  const root = document.documentElement;
  const land = config.startBgLandscape, port = config.startBgPortrait;
  if (land) root.style.setProperty('--bg-landscape', `url("${land}")`); else root.style.removeProperty('--bg-landscape');
  if (port) root.style.setProperty('--bg-portrait', `url("${port}")`); else root.style.removeProperty('--bg-portrait');
  document.getElementById('start-bg').classList.toggle('has-bg', !!(land || port));
  if (typeof syncStartShowcase === 'function') syncStartShowcase(config.startLayout || 'classic', false);
}

async function setStartBackground(kind, event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const [w, h] = kind === 'landscape' ? [2360, 1640] : [1640, 2360];
    const data = await loadImageFile(file, w, h, 'image/jpeg', 0.82);
    if (kind === 'landscape') config.startBgLandscape = data; else config.startBgPortrait = data;
    applyStartBackground();
    warnIfNotStored();
  } catch (e) { alert("Could not read that image."); }
}

function clearStartBackground(kind) {
  if (kind === 'landscape') config.startBgLandscape = ""; else config.startBgPortrait = "";
  document.getElementById('cfg-start-bg-' + kind).value = "";
  applyStartBackground();
  saveConfig();
}

/* =========================================================
    4R BACKGROUND & LAYERED DESIGN STUDIO
    ========================================================= */

let designFilterKey = 'all';
let designFilterFormat = 'all';
let designFilterCollection = 'all';
let designFilterCount = 'all';
let designSearchQuery = '';
let selectedDesignId = 'd';
let designDropBound = false;

const DESIGN_COLLECTION_LABELS = {
  sage_botanical: 'Sage & Botanical',
  soft_picnic: 'Soft Picnic',
  editorial_bw: 'Editorial Black & White',
  seoul_four_cut: 'Seoul Four Cut',
  champagne_wedding: 'Champagne Wedding',
  film_35mm: '35mm Film',
  existing: 'Classic Templates',
  custom: 'Customer-Created Layouts'
};

function designTemplateGroupKey(t) {
  if (!t) return '4x6';
  if (t.format === 'receipt' || t.size === 'receipt' || t.is4R === false) return 'receipt';
  if (t.doubleStrip || t.size === '2x6' || t.format === '2x6') return '2x6';
  if (t.size === '4x6l' || t.format === '4x6l') return '4x6l';
  return '4x6';
}

function designTemplateGroupLabel(t) {
  const g = designTemplateGroupKey(t);
  if (g === 'receipt') return 'Thermal Receipt';
  if (g === '2x6') return '2×6 Double Strip';
  if (g === '4x6l') return '4R Landscape';
  return '4R Portrait';
}

function designCollectionKeyForItem(raw) {
  if (!raw) return 'existing';
  if (raw.isCustom) return 'custom';
  const idStr = String(raw.id || '');
  const sigInfo = (typeof parseSignatureTemplateId === 'function') ? parseSignatureTemplateId(idStr) : null;
  if (sigInfo && sigInfo.collection) return sigInfo.collection;
  if (raw.isSignaturePreset || idStr.startsWith('sig_')) {
    if (raw.collection && DESIGN_COLLECTION_LABELS[raw.collection]) return raw.collection;
    const match = idStr.match(/^sig_(sage_botanical|soft_picnic|editorial_bw|seoul_four_cut|champagne_wedding|film_35mm)_/);
    if (match) return match[1];
  }
  return 'existing';
}

function getDesignLibraryCatalog() {
  // Admin Layout Library is always independent of active Event Presets, guest filters, and boothAcceptingGuests.
  const out = [];
  const list4R = (typeof all4RTemplates === 'function')
    ? all4RTemplates()
    : (typeof PHOTO4R_TEMPLATES !== 'undefined' && Array.isArray(PHOTO4R_TEMPLATES) ? PHOTO4R_TEMPLATES : []);
  list4R.forEach(t => {
    if (!t || !t.id) return;
    const format = designTemplateGroupKey(t);
    const isCustom = !!t.isCustom;
    const isSig = !!(t.isSignaturePreset || String(t.id).startsWith('sig_'));
    const collection = designCollectionKeyForItem({ id: t.id, isCustom, isSignaturePreset: isSig, collection: t.collection });
    const count = Number(t.poses) || 1;
    out.push({
      id: t.id,
      is4R: true,
      code: t.code || (isCustom ? 'CU' : '4R'),
      name: t.code ? `${t.code} · ${t.name}` : (t.name || t.id),
      shortName: t.name || t.id,
      format,
      size: t.size || (format === '4x6l' ? '4x6l' : '4x6'),
      doubleStrip: !!t.doubleStrip,
      count,
      poses: count,
      collection,
      collectionLabel: DESIGN_COLLECTION_LABELS[collection] || 'Classic Templates',
      formatLabel: designTemplateGroupLabel({ format }),
      isCustom,
      isSignaturePreset: isSig
    });
  });

  const rcptMap = (typeof allReceiptLayoutsMap === 'function')
    ? allReceiptLayoutsMap()
    : (typeof LAYOUTS !== 'undefined' ? LAYOUTS : {});
  const rcptOrder = (typeof allReceiptLayoutOrder === 'function')
    ? allReceiptLayoutOrder()
    : (typeof LAYOUT_ORDER !== 'undefined' ? LAYOUT_ORDER : Object.keys(rcptMap));
  rcptOrder.forEach(id => {
    const L = rcptMap[id];
    if (!L) return;
    const isCustom = !!L.isCustom;
    const isSig = !!(L.isSignaturePreset || String(id).startsWith('sig_'));
    const collection = designCollectionKeyForItem({ id, isCustom, isSignaturePreset: isSig, collection: L.collection });
    const count = Number(L.photoCount) || 1;
    out.push({
      id,
      is4R: false,
      code: L.code || (isCustom ? 'CR' : 'RC'),
      name: (L.isCustom && L.code) ? `${L.code} · ${L.name}` : (L.name || id),
      shortName: L.name || id,
      format: 'receipt',
      size: 'receipt',
      doubleStrip: false,
      count,
      poses: count,
      collection,
      collectionLabel: DESIGN_COLLECTION_LABELS[collection] || 'Classic Templates',
      formatLabel: 'Thermal Receipt',
      isCustom,
      isSignaturePreset: isSig
    });
  });
  return out;
}

function getFilteredDesignLibraryCatalog(catalog) {
  const all = Array.isArray(catalog) ? catalog : getDesignLibraryCatalog();
  const fmt = designFilterFormat || 'all';
  const col = designFilterCollection || 'all';
  const cnt = designFilterCount == null || designFilterCount === '' ? 'all' : String(designFilterCount);
  const q = String(designSearchQuery || '').trim().toLowerCase();

  return all.filter(item => {
    if (fmt !== 'all' && item.format !== fmt) return false;
    if (col === 'custom') {
      if (!item.isCustom) return false;
    } else if (col === 'existing') {
      if (item.isCustom || item.isSignaturePreset) return false;
    } else if (col !== 'all') {
      if (item.collection !== col) return false;
    }
    if (cnt !== 'all' && Number(item.count) !== Number(cnt)) return false;
    if (q) {
      const haystack = [
        item.name,
        item.shortName,
        item.code,
        item.id,
        item.collectionLabel,
        item.formatLabel,
        item.format === '2x6' ? '2x6 2×6 strip double strip' : '',
        item.format === '4x6l' ? '4x6 landscape 4r landscape' : '',
        item.format === '4x6' ? '4x6 portrait 4r portrait' : '',
        item.format === 'receipt' ? 'thermal receipt strip' : '',
        item.isCustom ? 'custom customer-created' : '',
        !item.isCustom && !item.isSignaturePreset ? 'classic' : '',
        `${item.count} photo${item.count === 1 ? '' : 's'}`,
        `${item.count}p`
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function designTileMetaText(t) {
  const g = designTemplateGroupKey(t);
  const sizeLabel = g === 'receipt' ? 'Receipt' : (g === '2x6' ? '2×6 ×2' : (g === '4x6l' ? '4×6 Land' : '4×6 Port'));
  const cnt = Number(t.count || t.poses) || 1;
  const parts = [sizeLabel, `${cnt}P`];
  if (g === 'receipt') {
    parts.push(t.isCustom ? 'Custom' : (t.isSignaturePreset ? 'Signature' : 'Classic'));
    return parts.join(' · ');
  }
  const hasImg = !!(config.layoutDesigns4R && config.layoutDesigns4R[t.id]);
  const meta = (typeof get4RDesignSettings === 'function') ? get4RDesignSettings(t.id) : { presetId: 'none', layer: 'backdrop' };
  if (hasImg) {
    parts.push(meta.layer === 'overlay' ? 'PNG Overlay' : 'Custom Backdrop');
  } else if (meta.presetId && meta.presetId !== 'none') {
    const p = (typeof BUILTIN_4R_BACKGROUNDS !== 'undefined') && BUILTIN_4R_BACKGROUNDS.find(x => x.id === meta.presetId);
    parts.push(p ? p.name : 'Custom Theme');
  } else if (t.isCustom) {
    parts.push('Custom');
  }
  return parts.join(' · ');
}

function syncDesignFilterControls() {
  document.querySelectorAll('#design-filter-tabs .design-ftab').forEach(btn => {
    const key = btn.dataset.format || btn.dataset.filter || 'all';
    btn.classList.toggle('active', key === designFilterFormat);
    btn.setAttribute('aria-selected', key === designFilterFormat ? 'true' : 'false');
  });
  document.querySelectorAll('#design-collection-tabs .layout-lib-chip').forEach(btn => {
    const key = btn.dataset.collection || 'all';
    btn.classList.toggle('active', key === designFilterCollection);
    btn.setAttribute('aria-selected', key === designFilterCollection ? 'true' : 'false');
  });
  const countSel = document.getElementById('design-count-filter');
  if (countSel && countSel.value !== String(designFilterCount)) {
    countSel.value = String(designFilterCount);
  }
  const searchEl = document.getElementById('design-search-input');
  if (searchEl && searchEl.value !== designSearchQuery) {
    searchEl.value = designSearchQuery;
  }
  const hasFilter = designFilterFormat !== 'all'
    || designFilterCollection !== 'all'
    || String(designFilterCount) !== 'all'
    || String(designSearchQuery).trim() !== '';
  const resetBtn = document.getElementById('design-filter-reset-btn');
  if (resetBtn) resetBtn.hidden = !hasFilter;
}

function setDesignFormatFilter(fmt) {
  designFilterFormat = fmt || 'all';
  designFilterKey = designFilterFormat;
  syncDesignFilterControls();
  buildDesignUploadGrid();
}

function setDesignCollectionFilter(col) {
  designFilterCollection = col || 'all';
  syncDesignFilterControls();
  buildDesignUploadGrid();
}

function setDesignCountFilter(cnt) {
  designFilterCount = (cnt == null || cnt === '') ? 'all' : String(cnt);
  syncDesignFilterControls();
  buildDesignUploadGrid();
}

function setDesignSearch(query) {
  designSearchQuery = String(query || '');
  syncDesignFilterControls();
  buildDesignUploadGrid();
}

function resetDesignFilters() {
  designFilterFormat = 'all';
  designFilterCollection = 'all';
  designFilterCount = 'all';
  designSearchQuery = '';
  designFilterKey = 'all';
  syncDesignFilterControls();
  buildDesignUploadGrid();
}

function setDesignFilterTab(key) {
  const k = key || 'all';
  if (k === 'custom') {
    designFilterFormat = 'all';
    designFilterCollection = 'custom';
  } else {
    designFilterFormat = k;
  }
  designFilterKey = k;
  syncDesignFilterControls();
  buildDesignUploadGrid();
}

function openDesignInLayoutStudio(id) {
  const item = getDesignLibraryCatalog().find(x => x.id === id);
  if (!item) return;
  if (typeof builderOpenCatalogTemplate === 'function') {
    builderOpenCatalogTemplate(item.id, item.is4R);
    return;
  }
  if (item.isSignaturePreset && typeof builderOpenSignatureTemplate === 'function') {
    if (typeof switchAdminTab === 'function') switchAdminTab('builder', true);
    builderOpenSignatureTemplate(item.id);
    return;
  }
  if (item.isCustom && typeof builderLoadLayout === 'function') {
    if (typeof switchAdminTab === 'function') switchAdminTab('builder', true);
    builderLoadLayout(item.id);
  }
}

function selectDesignTemplate(id) {
  selectedDesignId = id;
  document.querySelectorAll('#design-upload-grid .design-tile').forEach(tile => {
    tile.classList.toggle('selected', tile.id === 'design-tile-' + id);
  });
  refreshDesignInspector();
}

function buildDesignPresetSwatches() {
  const grid = document.getElementById('design-preset-grid');
  if (!grid || typeof BUILTIN_4R_BACKGROUNDS === 'undefined') return;
  grid.innerHTML = BUILTIN_4R_BACKGROUNDS.map(p => `
    <button type="button" class="design-preset-chip" data-preset="${escapeHtml(p.id)}" onclick="applyDesignPreset('${escapeHtml(p.id)}')" title="${escapeHtml(p.name)}">
      <span class="design-preset-swatch" style="background:${escapeHtml(p.swatch)};"></span>
      <span class="design-preset-label">${escapeHtml(p.name)}</span>
    </button>
  `).join('');
}

function refreshDesignInspector() {
  const list = getDesignLibraryCatalog();
  const tpl = list.find(t => t.id === selectedDesignId) || list[0];
  if (!tpl) return;
  selectedDesignId = tpl.id;

  const is4R = !!tpl.is4R;
  const page = is4R
    ? ((typeof photo4rPage === 'function') ? photo4rPage(tpl.id) : { w: 1200, h: 1800 })
    : { w: (typeof config !== 'undefined' && config.paperWidth) || 576, h: 'auto' };
  const titleEl = document.getElementById('design-insp-title');
  const metaEl = document.getElementById('design-insp-meta');
  if (titleEl) titleEl.innerText = tpl.name;
  if (metaEl) {
    metaEl.innerText = is4R
      ? `${tpl.formatLabel} · ${tpl.count}P · ${tpl.collectionLabel} · ${page.w} × ${page.h} px`
      : `${tpl.formatLabel} · ${tpl.count}P · ${tpl.collectionLabel} · ${page.w}px Thermal`;
  }

  const canvaBtn = document.getElementById('design-insp-canva-btn');
  const controls4R = document.getElementById('design-inspector-4r-controls');
  const rcptNote = document.getElementById('design-inspector-rcpt-note');
  const canvas = document.getElementById('design-inspector-canvas');
  const imgPrev = document.getElementById('design-inspector-img');

  if (canvaBtn) canvaBtn.hidden = !is4R;
  if (controls4R) controls4R.hidden = !is4R;
  if (rcptNote) rcptNote.hidden = is4R;

  if (!is4R) {
    if (canvas) canvas.hidden = true;
    if (imgPrev) {
      imgPrev.hidden = false;
      if (typeof makeLayoutThumb === 'function') imgPrev.src = makeLayoutThumb(tpl.id);
    }
    return;
  }

  if (canvas) canvas.hidden = false;
  if (imgPrev) imgPrev.hidden = true;

  const meta = (typeof get4RDesignSettings === 'function') ? get4RDesignSettings(tpl.id) : { presetId: 'none', color: '#f5ebe0', layer: 'backdrop' };
  document.querySelectorAll('#design-preset-grid .design-preset-chip').forEach(chip => {
    chip.classList.toggle('active', chip.dataset.preset === meta.presetId);
  });

  const colorRow = document.getElementById('design-color-row');
  const colorInput = document.getElementById('design-custom-color');
  const colorHex = document.getElementById('design-color-hex');
  if (colorRow) colorRow.hidden = meta.presetId !== 'custom-color';
  if (colorInput) colorInput.value = meta.color || '#f5ebe0';
  if (colorHex) colorHex.innerText = (meta.color || '#f5ebe0').toUpperCase();

  document.querySelectorAll('#design-layer-bar .design-layer-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.layer === meta.layer);
  });
  const layerHint = document.getElementById('design-layer-hint');
  if (layerHint) {
    layerHint.innerText = meta.layer === 'overlay'
      ? 'Transparent PNG frame sits ON TOP of photos so flowers, cutouts, and ribbons hug photo edges.'
      : 'Artwork sits BEHIND photo frames as a full-bleed background.';
  }

  const clearImgBtn = document.getElementById('design-clear-img-btn');
  const hasImg = !!(config.layoutDesigns4R && config.layoutDesigns4R[tpl.id]);
  if (clearImgBtn) clearImgBtn.disabled = !hasImg;

  const batchBtn = document.getElementById('design-batch-btn');
  if (batchBtn) batchBtn.innerText = `Apply to All ${designTemplateGroupLabel(tpl)} Layouts`;

  if (canvas && typeof render4RPhoto === 'function') {
    const prevThumb = typeof thumbMode !== 'undefined' ? thumbMode : false;
    try {
      if (typeof thumbMode !== 'undefined') thumbMode = true;
      render4RPhoto(canvas, [], tpl.id, 'color');
    } finally {
      if (typeof thumbMode !== 'undefined') thumbMode = prevThumb;
    }
  }
}

function ensureGuestVisibilityState() {
  if (typeof config === 'undefined' || !config) return;
  if (!config.guestDefaultVisible4R || typeof config.guestDefaultVisible4R !== 'object' || Array.isArray(config.guestDefaultVisible4R)) {
    config.guestDefaultVisible4R = {};
  }
  if (!config.guestDefaultVisibleReceipt || typeof config.guestDefaultVisibleReceipt !== 'object' || Array.isArray(config.guestDefaultVisibleReceipt)) {
    config.guestDefaultVisibleReceipt = {};
  }
  if (typeof config.guestDefault4RLayoutId !== 'string') config.guestDefault4RLayoutId = '';
  if (typeof config.guestDefaultReceiptLayoutId !== 'string') config.guestDefaultReceiptLayoutId = '';
}

function isDesignVisibleToGuests(itemOrId, explicitIs4R) {
  ensureGuestVisibilityState();
  const item = (itemOrId && typeof itemOrId === 'object')
    ? itemOrId
    : getDesignLibraryCatalog().find(x => x.id === itemOrId && (explicitIs4R == null || x.is4R === !!explicitIs4R));
  if (!item) return true;
  const map = item.is4R ? config.guestDefaultVisible4R : config.guestDefaultVisibleReceipt;
  if (Object.prototype.hasOwnProperty.call(map, item.id)) return map[item.id] !== false;
  return true;
}

function isDesignGuestDefault(item) {
  ensureGuestVisibilityState();
  if (!item) return false;
  return item.is4R
    ? (config.guestDefault4RLayoutId === item.id)
    : (config.guestDefaultReceiptLayoutId === item.id);
}

function validateDesignGuestDefaults(catalog) {
  ensureGuestVisibilityState();
  const all = Array.isArray(catalog) ? catalog : getDesignLibraryCatalog();
  if (config.guestDefault4RLayoutId) {
    const match = all.find(x => x.is4R && x.id === config.guestDefault4RLayoutId);
    if (!match || config.guestDefaultVisible4R[match.id] === false) {
      config.guestDefault4RLayoutId = '';
    }
  }
  if (config.guestDefaultReceiptLayoutId) {
    const match = all.find(x => !x.is4R && x.id === config.guestDefaultReceiptLayoutId);
    if (!match || config.guestDefaultVisibleReceipt[match.id] === false) {
      config.guestDefaultReceiptLayoutId = '';
    }
  }
}

function hasActiveEventPresetNow() {
  return (typeof getActiveEventPreset === 'function')
    ? !!getActiveEventPreset()
    : !!(typeof config !== 'undefined' && config && config.activeEventPresetId);
}

function syncRuntimeGuestMapIfNoActiveEvent() {
  if (hasActiveEventPresetNow()) return;
  if (typeof applyDefaultGuestVisibilityToMaps === 'function') {
    applyDefaultGuestVisibilityToMaps();
  } else {
    const all = getDesignLibraryCatalog();
    if (!config.enabled4RTemplates) config.enabled4RTemplates = {};
    if (!config.enabledLayouts) config.enabledLayouts = {};
    all.forEach(item => {
      const vis = isDesignVisibleToGuests(item);
      if (item.is4R) config.enabled4RTemplates[item.id] = vis;
      else config.enabledLayouts[item.id] = vis;
    });
  }
  if (config.guestDefault4RLayoutId && isDesignVisibleToGuests(config.guestDefault4RLayoutId, true)) {
    config.photo4rStyle = config.guestDefault4RLayoutId;
    if (typeof adminDefault4RStyle !== 'undefined') adminDefault4RStyle = config.guestDefault4RLayoutId;
    if (typeof selected4RStyle !== 'undefined') selected4RStyle = config.guestDefault4RLayoutId;
  }
  if (config.guestDefaultReceiptLayoutId && isDesignVisibleToGuests(config.guestDefaultReceiptLayoutId, false)) {
    config.eventDefaultReceiptLayout = config.guestDefaultReceiptLayoutId;
    if (typeof selectedLayout !== 'undefined') selectedLayout = config.guestDefaultReceiptLayoutId;
  }
  if (typeof invalidateEventGalleryCaches === 'function') invalidateEventGalleryCaches();
}

function updateDesignGuestSummary(all, filtered) {
  ensureGuestVisibilityState();
  const catalog = Array.isArray(all) ? all : getDesignLibraryCatalog();
  const visibleItems = Array.isArray(filtered) ? filtered : getFilteredDesignLibraryCatalog(catalog);
  validateDesignGuestDefaults(catalog);

  const totalCount = catalog.length;
  const shownCount = catalog.filter(x => isDesignVisibleToGuests(x)).length;
  const def4RItem = config.guestDefault4RLayoutId ? catalog.find(x => x.is4R && x.id === config.guestDefault4RLayoutId) : null;
  const defRcptItem = config.guestDefaultReceiptLayoutId ? catalog.find(x => !x.is4R && x.id === config.guestDefaultReceiptLayoutId) : null;

  const summaryEl = document.getElementById('design-guest-vis-summary');
  if (summaryEl) {
    const parts = [`${shownCount} of ${totalCount} visible to guests`];
    parts.push(`Default 4R: ${def4RItem ? def4RItem.shortName : 'Auto'}`);
    parts.push(`Default Receipt: ${defRcptItem ? defRcptItem.shortName : 'Auto'}`);
    summaryEl.innerText = parts.join(' · ');
  }

  const isFiltered = visibleItems.length !== catalog.length;
  const showBtn = document.getElementById('design-bulk-show-btn');
  const hideBtn = document.getElementById('design-bulk-hide-btn');
  if (showBtn) {
    showBtn.innerText = isFiltered ? `Show Filtered (${visibleItems.length})` : 'Show All';
    showBtn.disabled = !visibleItems.length;
  }
  if (hideBtn) {
    hideBtn.innerText = isFiltered ? `Hide Filtered (${visibleItems.length})` : 'Hide All';
    hideBtn.disabled = !visibleItems.length;
  }
  const resetOrderBtn = document.getElementById('design-reset-order-btn');
  if (resetOrderBtn) {
    const has4ROrder = Array.isArray(config.order4RTemplates) && config.order4RTemplates.length > 0;
    const hasRcptOrder = Array.isArray(config.orderReceiptLayouts) && config.orderReceiptLayouts.length > 0;
    if (designFilterFormat === 'receipt') {
      resetOrderBtn.innerText = 'Reset Receipt Order';
      resetOrderBtn.disabled = !hasRcptOrder;
    } else if (['4x6', '4x6l', '2x6'].includes(designFilterFormat)) {
      resetOrderBtn.innerText = 'Reset 4R Order';
      resetOrderBtn.disabled = !has4ROrder;
    } else {
      resetOrderBtn.innerText = 'Reset Order';
      resetOrderBtn.disabled = !has4ROrder && !hasRcptOrder;
    }
  }

  const setDefBtn = document.getElementById('design-set-default-btn');
  if (setDefBtn) {
    const sel = catalog.find(x => x.id === selectedDesignId);
    setDefBtn.disabled = !sel;
    setDefBtn.innerText = sel && isDesignGuestDefault(sel) ? '★ Default Selected' : 'Set Default';
  }
  const clearDefBtn = document.getElementById('design-clear-default-btn');
  if (clearDefBtn) {
    clearDefBtn.disabled = !config.guestDefault4RLayoutId && !config.guestDefaultReceiptLayoutId;
  }

  const eventNote = document.getElementById('design-event-priority-note');
  if (eventNote) {
    const activeEvt = (typeof getActiveEventPreset === 'function') ? getActiveEventPreset() : null;
    if (activeEvt) {
      eventNote.hidden = false;
      eventNote.innerText = `Event Preset "${activeEvt.name}" is currently active and overrides default guest layouts. Changes here are saved as your default non-event gallery and restore automatically when the event finishes or is deactivated.`;
    } else {
      eventNote.hidden = true;
    }
  }
}

function toggleDesignGuestVisibility(id, isVisible, explicitIs4R) {
  ensureGuestVisibilityState();
  const item = getDesignLibraryCatalog().find(x => x.id === id && (explicitIs4R == null || x.is4R === !!explicitIs4R));
  if (!item) return false;
  const visible = !!isVisible;
  if (item.is4R) {
    config.guestDefaultVisible4R[item.id] = visible;
    if (!visible && config.guestDefault4RLayoutId === item.id) config.guestDefault4RLayoutId = '';
  } else {
    config.guestDefaultVisibleReceipt[item.id] = visible;
    if (!visible && config.guestDefaultReceiptLayoutId === item.id) config.guestDefaultReceiptLayoutId = '';
  }
  syncRuntimeGuestMapIfNoActiveEvent();
  if (typeof saveConfig === 'function') saveConfig();
  if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
    buildLayoutTiles();
  }
  buildDesignUploadGrid();
  return true;
}

function bulkSetGuestVisibility(isVisible) {
  ensureGuestVisibilityState();
  const all = getDesignLibraryCatalog();
  const targets = getFilteredDesignLibraryCatalog(all);
  if (!targets.length) return 0;
  const visible = !!isVisible;
  targets.forEach(item => {
    if (item.is4R) {
      config.guestDefaultVisible4R[item.id] = visible;
      if (!visible && config.guestDefault4RLayoutId === item.id) config.guestDefault4RLayoutId = '';
    } else {
      config.guestDefaultVisibleReceipt[item.id] = visible;
      if (!visible && config.guestDefaultReceiptLayoutId === item.id) config.guestDefaultReceiptLayoutId = '';
    }
  });
  syncRuntimeGuestMapIfNoActiveEvent();
  if (typeof saveConfig === 'function') saveConfig();
  if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
    buildLayoutTiles();
  }
  buildDesignUploadGrid();
  if (typeof showToast === 'function') {
    showToast(visible
      ? `Enabled ${targets.length} layout${targets.length === 1 ? '' : 's'} for guests.`
      : `Hidden ${targets.length} layout${targets.length === 1 ? '' : 's'} from guests.`);
  }
  return targets.length;
}

function setGuestDefaultLayout(id, explicitIs4R) {
  ensureGuestVisibilityState();
  const item = getDesignLibraryCatalog().find(x => x.id === id && (explicitIs4R == null || x.is4R === !!explicitIs4R));
  if (!item) return false;
  // Ensure the default layout is always enabled and visible to guests
  if (item.is4R) {
    config.guestDefaultVisible4R[item.id] = true;
    config.guestDefault4RLayoutId = item.id;
  } else {
    config.guestDefaultVisibleReceipt[item.id] = true;
    config.guestDefaultReceiptLayoutId = item.id;
  }
  syncRuntimeGuestMapIfNoActiveEvent();
  if (typeof saveConfig === 'function') saveConfig();
  if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
    buildLayoutTiles();
  }
  buildDesignUploadGrid();
  if (typeof showToast === 'function') {
    showToast(`Set "${item.shortName}" as the default ${item.is4R ? '4R' : 'Thermal Receipt'} layout for guests.`);
  }
  return true;
}

function clearGuestDefaultLayout(scope) {
  ensureGuestVisibilityState();
  const targetScope = scope || (designFilterFormat === 'receipt' ? 'receipt' : (['4x6', '4x6l', '2x6'].includes(designFilterFormat) ? '4r' : 'all'));
  if (targetScope === '4r' || targetScope === 'all') config.guestDefault4RLayoutId = '';
  if (targetScope === 'receipt' || targetScope === 'all') config.guestDefaultReceiptLayoutId = '';
  if (typeof saveConfig === 'function') saveConfig();
  if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
    buildLayoutTiles();
  }
  buildDesignUploadGrid();
  if (typeof showToast === 'function') {
    showToast(targetScope === 'all' ? 'Cleared default guest layouts.' : `Cleared default ${targetScope === 'receipt' ? 'Thermal Receipt' : '4R'} layout.`);
  }
  return true;
}

function saveGuestVisibilityPreferences() {
  ensureGuestVisibilityState();
  validateDesignGuestDefaults();
  syncRuntimeGuestMapIfNoActiveEvent();
  const ok = (typeof saveConfig === 'function') ? saveConfig() : true;
  if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
    buildLayoutTiles();
  }
  if (typeof showToast === 'function') {
    showToast(ok ? 'Guest layout visibility preferences saved.' : 'Could not persist preferences on this device.');
  }
  return ok;
}

let draggedDesignCard = null;

function getGuestOrderIds(is4R) {
  if (is4R) {
    return (typeof all4RTemplates === 'function')
      ? all4RTemplates().map(t => t.id)
      : getDesignLibraryCatalog().filter(x => x.is4R).map(x => x.id);
  }
  const rcptMap = (typeof allReceiptLayoutsMap === 'function') ? allReceiptLayoutsMap() : (typeof LAYOUTS !== 'undefined' ? LAYOUTS : {});
  const rcptOrder = (typeof allReceiptLayoutOrder === 'function') ? allReceiptLayoutOrder() : Object.keys(rcptMap);
  return rcptOrder.filter(id => !!rcptMap[id]);
}

function saveGuestOrderIds(is4R, nextIds, toastMsg) {
  const clean = Array.isArray(nextIds) ? nextIds.slice() : [];
  if (is4R) config.order4RTemplates = clean;
  else config.orderReceiptLayouts = clean;

  if (is4R) {
    const styleSel = document.getElementById('cfg-photo4r-style');
    if (styleSel && typeof all4RTemplates === 'function') {
      const prevVal = styleSel.value || (typeof photo4rPickStyle === 'function' ? photo4rPickStyle(config.photo4rStyle) : config.photo4rStyle);
      styleSel.innerHTML = all4RTemplates().map(t =>
        `<option value="${t.id}">${escapeHtml(t.code)} · ${escapeHtml(t.name)} (${t.poses} poses)</option>`).join('');
      if (prevVal) styleSel.value = prevVal;
    }
  }
  if (typeof saveConfig === 'function') saveConfig();
  if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
    buildLayoutTiles();
  }
  buildDesignUploadGrid();
  if (toastMsg && typeof showToast === 'function') showToast(toastMsg);
  return true;
}

function reorderDesignCard(srcId, targetId, is4R) {
  if (!srcId || !targetId || srcId === targetId) return false;
  const ids = getGuestOrderIds(!!is4R);
  const from = ids.indexOf(srcId);
  const to = ids.indexOf(targetId);
  if (from < 0 || to < 0) return false;
  ids.splice(from, 1);
  ids.splice(to, 0, srcId);
  return saveGuestOrderIds(!!is4R, ids);
}

function moveDesignCard(id, dir, is4R) {
  const ids = getGuestOrderIds(!!is4R);
  const idx = ids.indexOf(id);
  if (idx < 0) return false;
  if (dir === 'top') {
    if (idx === 0) return false;
    ids.splice(idx, 1);
    ids.unshift(id);
  } else if (dir === 'up') {
    if (idx === 0) return false;
    [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
  } else if (dir === 'down') {
    if (idx >= ids.length - 1) return false;
    [ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
  } else {
    return false;
  }
  return saveGuestOrderIds(!!is4R, ids);
}

function resetGuestLayoutOrder(scope) {
  const target = scope || (designFilterFormat === 'receipt' ? 'receipt' : (['4x6', '4x6l', '2x6'].includes(designFilterFormat) ? '4r' : 'all'));
  if (target === '4r' || target === 'all') config.order4RTemplates = [];
  if (target === 'receipt' || target === 'all') config.orderReceiptLayouts = [];
  if (typeof saveConfig === 'function') saveConfig();
  if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') {
    buildLayoutTiles();
  }
  buildDesignUploadGrid();
  if (typeof showToast === 'function') {
    showToast(target === 'all' ? 'Guest layout display order reset.' : `Reset ${target === 'receipt' ? 'Thermal Receipt' : '4R'} display order.`);
  }
  return true;
}

function buildDesignUploadGrid() {
  const grid = document.getElementById('design-upload-grid');
  if (!grid) return;
  buildDesignPresetSwatches();
  syncDesignFilterControls();

  const dropBox = document.getElementById('design-upload-drop');
  if (dropBox && !designDropBound) {
    designDropBound = true;
    dropBox.addEventListener('dragover', ev => { ev.preventDefault(); dropBox.classList.add('drag-over'); });
    dropBox.addEventListener('dragleave', () => dropBox.classList.remove('drag-over'));
    dropBox.addEventListener('drop', ev => {
      ev.preventDefault();
      dropBox.classList.remove('drag-over');
      const file = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (file) setLayoutDesign(selectedDesignId, { target: { files: [file] } });
    });
  }

  const all = getDesignLibraryCatalog();
  const filtered = getFilteredDesignLibraryCatalog(all);
  updateDesignGuestSummary(all, filtered);

  const badge = document.getElementById('design-filter-count-badge');
  if (badge) {
    badge.innerText = `Showing ${filtered.length} of ${all.length} layout${all.length === 1 ? '' : 's'}`;
  }

  if (!filtered.some(t => t.id === selectedDesignId) && filtered.length) {
    selectedDesignId = filtered[0].id;
  }

  grid.innerHTML = '';
  if (!filtered.length) {
    grid.innerHTML = '<div class="design-lib-empty">No layouts match the current format, collection, photo count, and search filters. <button type="button" class="btn-secondary" style="margin-left:8px; padding:5px 10px; font-size:12px;" onclick="resetDesignFilters()">Clear Filters</button></div>';
    refreshDesignInspector();
    return;
  }

  const order4R = getGuestOrderIds(true);
  const orderRcpt = getGuestOrderIds(false);
  const rankMap4R = new Map();
  order4R.forEach((id, i) => rankMap4R.set(id, i));
  const rankMapRcpt = new Map();
  orderRcpt.forEach((id, i) => rankMapRcpt.set(id, i));

  const catalogMap = new Map();
  all.forEach(item => catalogMap.set(item.id, item));

  const pendingPreviewIds = [];
  filtered.forEach((t, idx) => {
    const isGuestVis = isDesignVisibleToGuests(t);
    const isDefault = isDesignGuestDefault(t);
    const rankIdx = t.is4R ? (rankMap4R.get(t.id) ?? idx) : (rankMapRcpt.get(t.id) ?? idx);
    const groupLen = t.is4R ? order4R.length : orderRcpt.length;
    const tile = document.createElement('div');
    tile.className = 'design-tile'
      + (t.id === selectedDesignId ? ' selected' : '')
      + (!isGuestVis ? ' is-guest-hidden' : '')
      + (isDefault ? ' is-guest-default' : '');
    tile.id = 'design-tile-' + t.id;
    tile.dataset.layoutId = t.id;
    tile.dataset.is4r = t.is4R ? '1' : '0';
    tile.draggable = true;
    tile.onclick = () => selectDesignTemplate(t.id);

    tile.addEventListener('dragstart', (ev) => {
      draggedDesignCard = { id: t.id, is4R: !!t.is4R };
      tile.classList.add('is-dragging');
      if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', t.id);
      }
    });
    tile.addEventListener('dragend', () => {
      draggedDesignCard = null;
      grid.querySelectorAll('.design-tile').forEach(el => el.classList.remove('is-dragging', 'is-drop-target'));
    });
    tile.addEventListener('dragover', (ev) => {
      if (!draggedDesignCard || draggedDesignCard.id === t.id || draggedDesignCard.is4R !== !!t.is4R) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
      tile.classList.add('is-drop-target');
    });
    tile.addEventListener('dragleave', () => {
      tile.classList.remove('is-drop-target');
    });
    tile.addEventListener('drop', (ev) => {
      ev.preventDefault();
      tile.classList.remove('is-drop-target');
      const src = draggedDesignCard;
      draggedDesignCard = null;
      if (!src || src.id === t.id || src.is4R !== !!t.is4R) return;
      reorderDesignCard(src.id, t.id, !!t.is4R);
    });

    const orderBarHtml = `
      <div class="design-order-bar" onclick="event.stopPropagation()">
        <div class="design-order-left">
          <span class="design-drag-handle" title="Drag to reorder in guest gallery" aria-label="Drag to reorder">⋮⋮</span>
          <span class="design-rank-badge" title="Guest display order (${t.is4R ? '4R' : 'Receipt'})">#${rankIdx + 1}</span>
        </div>
        <div class="design-order-arrows">
          <button type="button" class="design-order-arrow-btn" onclick="moveDesignCard('${escapeHtml(t.id)}', 'up', ${t.is4R ? 'true' : 'false'})" title="Move earlier" ${rankIdx <= 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="design-order-arrow-btn" onclick="moveDesignCard('${escapeHtml(t.id)}', 'down', ${t.is4R ? 'true' : 'false'})" title="Move later" ${rankIdx >= groupLen - 1 ? 'disabled' : ''}>↓</button>
        </div>
      </div>`;
    const actionHtml = t.is4R
      ? `<button type="button" class="btn-secondary" onclick="event.stopPropagation(); downloadCanvaBlank('${escapeHtml(t.id)}')" title="Download Canva blank with photo guides">Canva Blank</button>
         <button type="button" class="btn-secondary" onclick="event.stopPropagation(); clearLayoutDesign('${escapeHtml(t.id)}')">Reset</button>`
      : `<button type="button" class="btn-secondary" style="flex:1;" onclick="event.stopPropagation(); openDesignInLayoutStudio('${escapeHtml(t.id)}')">Edit in Studio</button>`;
    const guestControlsHtml = `
      <div class="design-guest-controls" onclick="event.stopPropagation()">
        <label class="design-guest-toggle" title="Show this layout to guests when no Event Preset is active">
          <input type="checkbox" ${isGuestVis ? 'checked' : ''} onchange="toggleDesignGuestVisibility('${escapeHtml(t.id)}', this.checked, ${t.is4R ? 'true' : 'false'})" />
          <span>${isGuestVis ? 'Show to Guests' : 'Hidden'}</span>
        </label>
        <button type="button" class="design-default-btn ${isDefault ? 'is-default' : ''}" onclick="setGuestDefaultLayout('${escapeHtml(t.id)}', ${t.is4R ? 'true' : 'false'})" title="${isDefault ? 'Preselected default layout for guests' : 'Set as preselected default layout for guests'}">${isDefault ? '★ Default' : 'Set Default'}</button>
      </div>`;
    tile.innerHTML = `
      ${orderBarHtml}
      <div class="design-tile-thumb-wrap">
        <img id="design-preview-${escapeHtml(t.id)}" alt="${escapeHtml(t.name)} composite preview" />
      </div>
      <div class="design-name">${escapeHtml(t.name)}</div>
      <div class="design-meta-line" id="design-meta-${escapeHtml(t.id)}">${escapeHtml(designTileMetaText(t))}</div>
      <div class="design-actions">${actionHtml}</div>
      ${guestControlsHtml}`;
    grid.appendChild(tile);
    const pw = (typeof config !== 'undefined' && config.paperWidth) || 576;
    const isCached = t.is4R
      ? (typeof thumb4RCache !== 'undefined' && !!thumb4RCache[t.id])
      : (typeof thumbReceiptCache !== 'undefined' && !!thumbReceiptCache[`${pw}:${t.id}`]);
    if (isCached || idx < 8 || t.id === selectedDesignId) {
      updateDesignPreview(t.id, t);
    } else {
      pendingPreviewIds.push(t.id);
    }
  });
  queueDesignPreviews(pendingPreviewIds, catalogMap);
  refreshDesignInspector();
}

let designPreviewQueueRaf = 0;
function cancelDesignPreviewQueue() {
  if (designPreviewQueueRaf) {
    cancelAnimationFrame(designPreviewQueueRaf);
    designPreviewQueueRaf = 0;
  }
}

function queueDesignPreviews(ids, prebuiltCatalogMap) {
  cancelDesignPreviewQueue();
  const list = Array.isArray(ids) ? ids.slice() : [];
  if (!list.length) return;
  let catalogMap = prebuiltCatalogMap instanceof Map ? prebuiltCatalogMap : null;
  let i = 0;
  const step = () => {
    designPreviewQueueRaf = 0;
    const grid = document.getElementById('design-upload-grid');
    if (!grid || !document.body.contains(grid)) return;
    const card = typeof grid.closest === 'function' ? grid.closest('.admin-card') : null;
    if (card && card.hidden) return;
    if (!catalogMap) {
      catalogMap = new Map();
      getDesignLibraryCatalog().forEach(item => catalogMap.set(item.id, item));
    }
    let count = 0;
    while (i < list.length && count < 3) {
      const id = list[i++];
      updateDesignPreview(id, catalogMap.get(id));
      count++;
    }
    if (i < list.length) {
      designPreviewQueueRaf = requestAnimationFrame(step);
    }
  };
  designPreviewQueueRaf = requestAnimationFrame(step);
}

function updateDesignPreview(id, preloadedTpl) {
  const img = document.getElementById('design-preview-' + id);
  const tile = document.getElementById('design-tile-' + id);
  const metaLine = document.getElementById('design-meta-' + id);
  const tpl = preloadedTpl || getDesignLibraryCatalog().find(x => x.id === id);
  if (!tpl) return;
  const is4R = !!tpl.is4R;
  if (is4R) {
    const hasImg = !!(config.layoutDesigns4R && config.layoutDesigns4R[id]);
    const meta = (typeof get4RDesignSettings === 'function') ? get4RDesignSettings(id) : { presetId: 'none' };
    const hasAny = hasImg || (meta.presetId && meta.presetId !== 'none');
    if (img && typeof make4RThumb === 'function') img.src = make4RThumb(id);
    if (tile) {
      tile.classList.toggle('has-design', hasAny);
      tile.classList.toggle('selected', id === selectedDesignId);
    }
  } else {
    if (img && typeof makeLayoutThumb === 'function') img.src = makeLayoutThumb(id);
    if (tile) {
      tile.classList.toggle('has-design', !!tpl.isCustom);
      tile.classList.toggle('selected', id === selectedDesignId);
    }
  }
  if (metaLine) metaLine.innerText = designTileMetaText(tpl);
}

function refreshDesignPreviews() {
  const grid = document.getElementById('design-upload-grid');
  const card = grid && typeof grid.closest === 'function' ? grid.closest('.admin-card') : null;
  if (!grid || (card && card.hidden)) return;
  const all = getDesignLibraryCatalog();
  const catalogMap = new Map();
  all.forEach(item => catalogMap.set(item.id, item));
  const ids = all.map(t => t.id);
  const immediate = ids.slice(0, 8);
  immediate.forEach(id => updateDesignPreview(id, catalogMap.get(id)));
  queueDesignPreviews(ids.slice(8), catalogMap);
  refreshDesignInspector();
}

function applyDesignPreset(presetId) {
  if (!selectedDesignId) return;
  if (!config.layoutDesignSettings4R) config.layoutDesignSettings4R = {};
  const cur = Object.assign({}, config.layoutDesignSettings4R[selectedDesignId] || {});
  cur.presetId = presetId || 'none';
  if (cur.presetId === 'custom-color' && !cur.color) cur.color = '#f5ebe0';
  config.layoutDesignSettings4R[selectedDesignId] = cur;
  if (typeof thumb4RCache !== 'undefined') delete thumb4RCache[selectedDesignId];
  updateDesignPreview(selectedDesignId);
  refreshDesignInspector();
  saveConfig();
  if (typeof buildLayoutTiles === 'function' && currentStep === 'layout') buildLayoutTiles();
}

function setDesignCustomColor(hex) {
  if (!selectedDesignId) return;
  if (!config.layoutDesignSettings4R) config.layoutDesignSettings4R = {};
  const cur = Object.assign({}, config.layoutDesignSettings4R[selectedDesignId] || {});
  cur.presetId = 'custom-color';
  cur.color = hex || '#f5ebe0';
  config.layoutDesignSettings4R[selectedDesignId] = cur;
  if (typeof thumb4RCache !== 'undefined') delete thumb4RCache[selectedDesignId];
  updateDesignPreview(selectedDesignId);
  refreshDesignInspector();
  saveConfig();
}

function setDesignLayerMode(layer) {
  if (!selectedDesignId) return;
  if (!config.layoutDesignSettings4R) config.layoutDesignSettings4R = {};
  const cur = Object.assign({}, config.layoutDesignSettings4R[selectedDesignId] || {});
  cur.layer = layer === 'overlay' ? 'overlay' : 'backdrop';
  config.layoutDesignSettings4R[selectedDesignId] = cur;
  if (typeof thumb4RCache !== 'undefined') delete thumb4RCache[selectedDesignId];
  updateDesignPreview(selectedDesignId);
  refreshDesignInspector();
  saveConfig();
  if (typeof buildLayoutTiles === 'function' && currentStep === 'layout') buildLayoutTiles();
}

function triggerDesignUpload() {
  const input = document.getElementById('design-inspector-file');
  if (input) {
    input.value = '';
    input.click();
  }
}

function handleInspectorFileUpload(event) {
  if (selectedDesignId) setLayoutDesign(selectedDesignId, event);
}

function detectPngHasTransparency(dataUrl) {
  return new Promise(resolve => {
    if (!dataUrl || !dataUrl.startsWith('data:image/png')) { resolve(false); return; }
    const img = new Image();
    img.onerror = () => resolve(false);
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 64; c.height = 64;
        const cx = c.getContext('2d');
        cx.drawImage(img, 0, 0, 64, 64);
        const d = cx.getImageData(0, 0, 64, 64).data;
        let transparentCount = 0;
        for (let i = 3; i < d.length; i += 4) {
          if (d[i] < 245) transparentCount++;
        }
        resolve(transparentCount > 120); // > ~3% transparent pixels -> transparent frame overlay
      } catch (e) {
        resolve(false);
      }
    };
    img.src = dataUrl;
  });
}

async function setLayoutDesign(id, event) {
  const item = getDesignLibraryCatalog().find(x => x.id === id);
  if (item && !item.is4R) {
    showToast('Thermal Receipt layouts do not use 4R image backdrops. Click Open in Layout Studio to edit.');
    return;
  }
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.type && !file.type.startsWith('image/')) { alert('Please choose an image file.'); return; }
  try {
    const isPng = file.type === 'image/png';
    const page = (typeof photo4rPage === 'function') ? photo4rPage(id) : { w: 1200, h: 1800 };
    const data = await loadImageFile(file, page.w, page.h, isPng ? 'image/png' : 'image/jpeg', 0.85);
    if (!config.layoutDesigns4R) config.layoutDesigns4R = {};
    config.layoutDesigns4R[id] = data;

    const hasAlpha = isPng ? await detectPngHasTransparency(data) : false;
    if (!config.layoutDesignSettings4R) config.layoutDesignSettings4R = {};
    const cur = Object.assign({}, config.layoutDesignSettings4R[id] || {});
    if (hasAlpha) cur.layer = 'overlay';
    else if (!cur.layer) cur.layer = 'backdrop';
    config.layoutDesignSettings4R[id] = cur;

    selectedDesignId = id;
    delete thumb4RCache[id];
    preload4RDesigns();
    updateDesignPreview(id);
    refreshDesignInspector();
    saveAdminSettings();
    const stored = await persistHeavyConfig();
    if (!stored) {
      showToast('Design applied, but this iPad could not store it. Try a smaller image.');
    } else if (hasAlpha) {
      showToast('Transparent PNG detected — layered cleanly on top of photos for ' + photo4rTemplateName(id));
    } else {
      showToast('Custom design saved for ' + photo4rTemplateName(id));
    }
  } catch (e) { alert('Could not read that image.'); }
}

function clearLayoutDesignImage(id) {
  if (!id) return;
  if (config.layoutDesigns4R) delete config.layoutDesigns4R[id];
  delete layoutDesignImages4R[id];
  delete thumb4RCache[id];
  updateDesignPreview(id);
  refreshDesignInspector();
  saveAdminSettings();
  persistHeavyConfig();
  showToast('Uploaded image removed for ' + photo4rTemplateName(id));
}

function clearLayoutDesign(id) {
  if (!id) return;
  if (config.layoutDesigns4R) delete config.layoutDesigns4R[id];
  if (config.layoutDesignSettings4R) delete config.layoutDesignSettings4R[id];
  delete layoutDesignImages4R[id];
  delete thumb4RCache[id];
  updateDesignPreview(id);
  refreshDesignInspector();
  saveAdminSettings();
  persistHeavyConfig();
  showToast('Design reset for ' + photo4rTemplateName(id));
}

async function applyDesignToMatchingSize() {
  const all = all4RTemplates();
  const srcTpl = all.find(t => t.id === selectedDesignId);
  if (!srcTpl) return;
  const targetGroup = designTemplateGroupKey(srcTpl);
  const srcImg = (config.layoutDesigns4R && config.layoutDesigns4R[srcTpl.id]) || '';
  const srcMeta = (typeof get4RDesignSettings === 'function')
    ? get4RDesignSettings(srcTpl.id)
    : { presetId: 'none', color: '#f5ebe0', layer: 'backdrop' };

  if (!config.layoutDesigns4R) config.layoutDesigns4R = {};
  if (!config.layoutDesignSettings4R) config.layoutDesignSettings4R = {};

  let count = 0;
  all.forEach(t => {
    if (designTemplateGroupKey(t) !== targetGroup) return;
    count++;
    if (srcImg) config.layoutDesigns4R[t.id] = srcImg;
    else {
      delete config.layoutDesigns4R[t.id];
      delete layoutDesignImages4R[t.id];
    }
    config.layoutDesignSettings4R[t.id] = Object.assign({}, srcMeta);
    delete thumb4RCache[t.id];
  });

  preload4RDesigns();
  refreshDesignPreviews();
  saveAdminSettings();
  await persistHeavyConfig();
  showToast(`Applied style to all ${count} ${designTemplateGroupLabel(srcTpl)} layouts!`);
}

function clearAllLayoutDesigns() {
  if (!confirm('Reset all 4R custom designs and background themes?')) return;
  config.layoutDesigns4R = {};
  config.layoutDesignSettings4R = {};
  Object.keys(layoutDesignImages4R).forEach(k => delete layoutDesignImages4R[k]);
  Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
  refreshDesignPreviews();
  saveAdminSettings();
  persistHeavyConfig();
  showToast('All 4R designs reset to defaults.');
}

/* =========================================================
   PRINT QUALITY PREVIEW + CLIENT LOGO
   ========================================================= */

function getAdminPrintSettings() {
  const b = parseInt(document.getElementById('cfg-print-brightness').value, 10);
  const c = parseInt(document.getElementById('cfg-print-contrast').value, 10);
  return {
    brightness: Number.isFinite(b) ? b : 14,
    contrast: Number.isFinite(c) ? c : 115,
    method: document.getElementById('cfg-print-dither').value,
    sharpen: document.getElementById('cfg-print-sharpen').checked
  };
}

// shows what the printer will really print (1-bit), using a test picture with a face-like portrait
function updateDitherPreview() {
  const s = getAdminPrintSettings();
  document.getElementById('lbl-print-brightness').innerText = (s.brightness > 0 ? '+' : '') + s.brightness;
  document.getElementById('lbl-print-contrast').innerText = s.contrast;
  clearTimeout(ditherTimer);
  ditherTimer = setTimeout(() => {
    drawThermalPreview(buildTestChart(s), document.getElementById('dither-preview'), s);
  }, 120);
}

function toggleDitherZoom() {
  document.querySelector('.dither-preview-wrap').classList.toggle('actual');
}

function resetPrintDefaults() {
  document.getElementById('cfg-print-brightness').value = 14;
  document.getElementById('cfg-print-contrast').value = 115;
  document.getElementById('cfg-print-dither').value = 'atkinson';
  document.getElementById('cfg-print-sharpen').checked = false;
  updateDitherPreview();
}

let adminBrandPreviewMode = 'thermal';

const BRAND_PLACEMENT_HINTS = {
  auto:   'Auto picks Top Crest on classic/scrapbook strips and Corner Seal on ticket, music, and 4R layouts.',
  crest:  'Places your event logo centered as a clean crest emblem at the top margin.',
  corner: 'Stamps your event logo as a circular/pill corner seal with crisp paper backing.',
  bottom: 'Places your event logo cleanly in the bottom tagline strip without duplicating event name or date.'
};

function setAdminBrandPlacement(mode, skipPreview) {
  const val = ['auto', 'crest', 'corner', 'bottom'].includes(mode) ? mode : 'auto';
  const hidden = document.getElementById('cfg-brand-placement');
  if (hidden) hidden.value = val;
  document.querySelectorAll('#brand-placement-bar .brand-place-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.place === val);
  });
  const hint = document.getElementById('brand-placement-hint');
  if (hint && BRAND_PLACEMENT_HINTS[val]) hint.innerText = BRAND_PLACEMENT_HINTS[val];
  if (!skipPreview) refreshAdminBrandPreview();
}

function setAdminBrandPreviewMode(mode) {
  adminBrandPreviewMode = mode === '4r' ? '4r' : 'thermal';
  document.querySelectorAll('.brand-preview-tabs .brand-prev-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === adminBrandPreviewMode);
  });
  refreshAdminBrandPreview();
}

function updateBrandLogoThumbUI() {
  const img = document.getElementById('brand-logo-thumb');
  const empty = document.getElementById('brand-logo-empty');
  if (!img || !empty) return;
  if (config.printLogoData) {
    img.src = config.printLogoData;
    img.hidden = false;
    empty.hidden = true;
  } else {
    img.removeAttribute('src');
    img.hidden = true;
    empty.hidden = false;
  }
}

function refreshAdminBrandPreview() {
  const canvas = document.getElementById('brand-live-preview');
  if (!canvas) return;
  const enabledEl = document.getElementById('cfg-brand-enabled');
  const placeEl = document.getElementById('cfg-brand-placement');
  const nameEl = document.getElementById('cfg-print-event-name');
  const dateEl = document.getElementById('cfg-print-event-date');
  const msgEl = document.getElementById('cfg-print-message');
  if (!enabledEl) return;

  const prev = {
    brandEnabled: config.brandEnabled,
    brandLogoPlacement: config.brandLogoPlacement,
    printEventName: config.printEventName,
    printEventDate: config.printEventDate,
    printMessage: config.printMessage
  };
  try {
    config.brandEnabled = enabledEl.checked;
    config.brandLogoPlacement = placeEl ? placeEl.value : 'auto';
    config.printEventName = nameEl ? nameEl.value.trim() : '';
    config.printEventDate = dateEl ? dateEl.value.trim() : '';
    config.printMessage = msgEl ? msgEl.value.trim() : '';

    if (adminBrandPreviewMode === '4r') {
      const styleId = (typeof photo4rPickStyle === 'function')
        ? photo4rPickStyle((document.getElementById('cfg-photo4r-style') && document.getElementById('cfg-photo4r-style').value) || config.photo4rStyle)
        : 'd';
      const prevThumb = typeof thumbMode !== 'undefined' ? thumbMode : false;
      try {
        if (typeof thumbMode !== 'undefined') thumbMode = true;
        if (typeof render4RPhoto === 'function') render4RPhoto(canvas, [], styleId, 'color');
      } finally {
        if (typeof thumbMode !== 'undefined') thumbMode = prevThumb;
      }
    } else {
      const sampleLayout = (config.brandLogoPlacement === 'crest') ? 'classic' : 'receipt';
      if (typeof paintLayout === 'function') paintLayout(canvas, sampleLayout, [], true);
    }
  } finally {
    config.brandEnabled = prev.brandEnabled;
    config.brandLogoPlacement = prev.brandLogoPlacement;
    config.printEventName = prev.printEventName;
    config.printEventDate = prev.printEventDate;
    config.printMessage = prev.printMessage;
  }
}

async function setPrintLogo(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    config.printLogoData = await loadImageFile(file, 700, 300, 'image/png', 0.9);
    updateBrandLogoThumbUI();
    applyAdminSettings();
    warnIfNotStored();
  } catch (e) { alert("Could not read that image."); }
}

function clearPrintLogo() {
  config.printLogoData = "";
  document.getElementById('cfg-print-logo').value = "";
  updateBrandLogoThumbUI();
  applyAdminSettings();
  saveConfig();
}

/* =========================================================
   LAYOUT TILES
   ========================================================= */

let layoutFilterKey = 'all';
let layoutFilterFormat = 'all';
let layoutFilterCount = 'all';
let layoutFilterCollection = 'all';
let layoutTileCatalog = [];
let lastLayoutsPerView = 0;
let lastBuiltLayoutPickerStyle = '';

function resetGuestLayoutFilters() {
  layoutFilterKey = 'all';
  layoutFilterFormat = 'all';
  layoutFilterCount = 'all';
  layoutFilterCollection = 'all';
}

function strictGuestCollectionKey(raw) {
  if (!raw) return 'classic';
  if (raw.isCustom) return 'custom';
  if (typeof designCollectionKeyForItem === 'function') {
    const key = designCollectionKeyForItem(raw);
    return key === 'existing' ? 'classic' : key;
  }
  const idStr = String(raw.id || '');
  const isSig = !!(raw.isSignaturePreset || idStr.startsWith('sig_'));
  if (isSig) {
    if (raw.collection && raw.collection !== 'existing' && raw.collection !== 'custom') return raw.collection;
    const match = idStr.match(/^sig_(sage_botanical|soft_picnic|editorial_bw|seoul_four_cut|champagne_wedding|film_35mm)_/);
    if (match) return match[1];
  }
  return 'classic';
}

function getLayoutPickerStyle() {
  const v = typeof config !== 'undefined' && config.layoutPickerStyle;
  return (v === 'stage' || v === 'spotlight') ? v : 'grid';
}

function getLayoutArrowStyle() {
  const v = typeof config !== 'undefined' && config.layoutArrowStyle;
  return (v === 'rail' || v === 'circle') ? v : 'pill';
}

function layoutFormatLabel(photoMode, item) {
  if (photoMode) {
    if (item.doubleStrip || item.size === '2x6') return '2×6 Cut Strip (×2)';
    if (item.size === '4x6l') return '4×6 Landscape';
    return '4×6 Portrait';
  }
  return item.isCustom ? 'Custom Receipt' : '80mm Thermal Strip';
}

function layoutFilterDefs(photoMode, allItems) {
  const collectionChips = (typeof SIGNATURE_COLLECTIONS !== 'undefined' && Array.isArray(SIGNATURE_COLLECTIONS))
    ? SIGNATURE_COLLECTIONS.map(col => ({
        key: 'col_' + col.id,
        label: col.shortName || col.name,
        match: x => x.collection === col.id
      }))
    : [];
  const base = photoMode
    ? [
        { key: 'all', label: 'All', match: () => true },
        { key: '2x6', label: '2×6 Strips', match: x => !!(x.doubleStrip || x.size === '2x6') },
        { key: '4x6', label: '4×6 Portrait', match: x => !x.doubleStrip && x.size === '4x6' },
        { key: '4x6l', label: '4×6 Landscape', match: x => !x.doubleStrip && x.size === '4x6l' },
        { key: 'p13', label: '1–3 Photos', match: x => x.count <= 3 },
        { key: 'p4', label: '4+ Photos', match: x => x.count >= 4 },
        { key: 'classic', label: 'Classic', match: x => !x.isCustom && !x.isSignaturePreset && (!x.collection || x.collection === 'classic' || x.collection === 'existing') },
        { key: 'custom', label: 'Custom', match: x => !!x.isCustom }
      ]
    : [
        { key: 'all', label: 'All', match: () => true },
        { key: 'p12', label: '1–2 Photos', match: x => x.count <= 2 },
        { key: 'p3', label: '3 Photos', match: x => x.count === 3 },
        { key: 'p4', label: '4+ Photos', match: x => x.count >= 4 },
        { key: 'classic', label: 'Classic', match: x => !x.isCustom && !x.isSignaturePreset && (!x.collection || x.collection === 'classic' || x.collection === 'existing') },
        { key: 'custom', label: 'Custom', match: x => !!x.isCustom }
      ];
  return base.concat(collectionChips).filter(def => def.key === 'all' || allItems.some(def.match));
}

function buildLayoutFilterBar(photoMode, allItems) {
  const bar = document.getElementById('layout-filter-bar');
  if (!bar) return allItems;

  const formatDefs = photoMode
    ? [
        { key: 'all', label: 'All Formats', match: () => true },
        { key: '2x6', label: '2×6 Strips', match: x => !!(x.doubleStrip || x.size === '2x6') },
        { key: '4x6', label: '4×6 Portrait', match: x => !x.doubleStrip && x.size === '4x6' },
        { key: '4x6l', label: '4×6 Landscape', match: x => !x.doubleStrip && x.size === '4x6l' }
      ].filter(d => d.key === 'all' || allItems.some(d.match))
    : [];

  const countDefs = [
    { key: 'all', label: 'All Photos', match: () => true },
    { key: 'p1', label: '1 Photo', match: x => Number(x.count) === 1 },
    { key: 'p2', label: '2 Photos', match: x => Number(x.count) === 2 },
    { key: 'p3', label: '3 Photos', match: x => Number(x.count) === 3 },
    { key: 'p4p', label: '4+ Photos', match: x => Number(x.count) >= 4 }
  ].filter(d => d.key === 'all' || allItems.some(d.match));

  const sigCols = (typeof SIGNATURE_COLLECTIONS !== 'undefined' && Array.isArray(SIGNATURE_COLLECTIONS))
    ? SIGNATURE_COLLECTIONS.map(col => ({
        key: 'col_' + col.id,
        label: col.shortName || col.name,
        match: x => x.collection === col.id
      }))
    : [];

  const collectionDefs = [
    { key: 'all', label: 'All Collections', match: () => true },
    { key: 'classic', label: 'Classic', match: x => !x.isCustom && !x.isSignaturePreset && (!x.collection || x.collection === 'classic' || x.collection === 'existing') },
    { key: 'custom', label: 'Custom', match: x => !!x.isCustom }
  ].concat(sigCols).filter(d => d.key === 'all' || allItems.some(d.match));

  if (!photoMode || !formatDefs.some(d => d.key === layoutFilterFormat)) layoutFilterFormat = 'all';
  if (!countDefs.some(d => d.key === layoutFilterCount)) layoutFilterCount = 'all';
  if (!collectionDefs.some(d => d.key === layoutFilterCollection)) layoutFilterCollection = 'all';

  const activeFmt = formatDefs.find(d => d.key === layoutFilterFormat) || null;
  const activeCnt = countDefs.find(d => d.key === layoutFilterCount) || countDefs[0];
  const activeCol = collectionDefs.find(d => d.key === layoutFilterCollection) || collectionDefs[0];

  const hasAnyFilter = layoutFilterFormat !== 'all' || layoutFilterCount !== 'all' || layoutFilterCollection !== 'all';
  layoutFilterKey = !hasAnyFilter
    ? 'all'
    : (layoutFilterCollection !== 'all' ? layoutFilterCollection : (layoutFilterFormat !== 'all' ? layoutFilterFormat : layoutFilterCount));

  const matchWith = (item, fmtKey, cntKey, colKey) => {
    if (photoMode && fmtKey !== 'all') {
      const fd = formatDefs.find(d => d.key === fmtKey);
      if (fd && !fd.match(item)) return false;
    }
    if (cntKey !== 'all') {
      const cd = countDefs.find(d => d.key === cntKey);
      if (cd && !cd.match(item)) return false;
    }
    if (colKey !== 'all') {
      const kd = collectionDefs.find(d => d.key === colKey);
      if (kd && !kd.match(item)) return false;
    }
    return true;
  };

  const applyAndRedraw = () => {
    buildLayoutTiles();
    const grid = document.getElementById('layout-grid');
    if (typeof layoutPageCursor !== 'undefined') layoutPageCursor = 0;
    if (grid && typeof grid.scrollTo === 'function') {
      grid.scrollTo({ left: 0, behavior: 'instant' });
    }
    if (typeof updateLayoutCarousel === 'function') updateLayoutCarousel(0);
  };

  const filtered = allItems.filter(x =>
    (!activeFmt || activeFmt.match(x))
    && (!activeCnt || activeCnt.match(x))
    && (!activeCol || activeCol.match(x))
  );

  const makeSelect = (id, ariaLabel, defs, activeKey, axis) => {
    const sel = document.createElement('select');
    sel.id = id;
    sel.className = 'layout-filter-select' + (activeKey !== 'all' ? ' active' : '');
    sel.setAttribute('aria-label', ariaLabel);
    defs.forEach(def => {
      const count = allItems.filter(x => matchWith(
        x,
        axis === 'format' ? def.key : layoutFilterFormat,
        axis === 'count' ? def.key : layoutFilterCount,
        axis === 'collection' ? def.key : layoutFilterCollection
      )).length;
      const opt = document.createElement('option');
      opt.value = def.key;
      opt.textContent = `${def.label} (${count})`;
      if (def.key === activeKey) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.onchange = () => {
      const next = sel.value || 'all';
      if (axis === 'format') layoutFilterFormat = next;
      else if (axis === 'count') layoutFilterCount = next;
      else layoutFilterCollection = next;
      applyAndRedraw();
    };
    return sel;
  };

  bar.innerHTML = '';
  const showFmt = formatDefs.length > 1;
  const showCnt = countDefs.length > 2;
  const showCol = collectionDefs.length > 2;

  if (!showFmt && !showCnt && !showCol) return filtered;

  if (showFmt) {
    bar.appendChild(makeSelect('layout-filter-format', 'Filter by format', formatDefs, layoutFilterFormat, 'format'));
  }
  if (showCnt) {
    bar.appendChild(makeSelect('layout-filter-count', 'Filter by photo count', countDefs, layoutFilterCount, 'count'));
  }
  if (showCol) {
    bar.appendChild(makeSelect('layout-filter-collection', 'Filter by collection', collectionDefs, layoutFilterCollection, 'collection'));
  }

  const meta = document.createElement('span');
  meta.className = 'layout-filter-meta';
  meta.id = 'layout-filter-meta';
  meta.textContent = hasAnyFilter ? `${filtered.length} / ${allItems.length}` : `${allItems.length} layouts`;
  bar.appendChild(meta);

  if (hasAnyFilter) {
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'layout-filter-chip layout-filter-clear';
    clearBtn.id = 'layout-filter-clear-btn';
    clearBtn.textContent = 'Reset';
    clearBtn.onclick = () => {
      resetGuestLayoutFilters();
      applyAndRedraw();
    };
    bar.appendChild(clearBtn);
  }

  return filtered;
}

let layoutThumbQueueRaf = 0;
let layoutThumbQueueState = null;
let layoutThumbQueuePriorityPage = -1;
let layoutThumbFailedIds = new Set();

function getLayoutThumbFast(photoMode, id, forceCompute) {
  if (photoMode) {
    const resolved = (typeof resolveGuest4RTemplate === 'function') ? resolveGuest4RTemplate(id) : null;
    const cacheKey = (resolved && resolved.id && resolved.id !== id) ? `${id}::${resolved.id}` : id;
    if (typeof thumb4RCache !== 'undefined' && thumb4RCache[cacheKey]) return thumb4RCache[cacheKey];
    return (forceCompute && typeof make4RThumb === 'function') ? make4RThumb(id) : '';
  }
  const pw = (typeof config !== 'undefined' && config.paperWidth) || 576;
  const resolved = (typeof resolveGuestReceiptLayout === 'function') ? resolveGuestReceiptLayout(id) : null;
  const evSuffix = (resolved && resolved.isEventCustom && resolved.customLayout) ? `::${resolved.customLayout.id}` : '';
  const cacheKey = `${pw}:${id}${evSuffix}`;
  if (typeof thumbReceiptCache !== 'undefined' && thumbReceiptCache[cacheKey]) return thumbReceiptCache[cacheKey];
  return (forceCompute && typeof makeLayoutThumb === 'function') ? makeLayoutThumb(id) : '';
}

function cancelLayoutThumbQueue() {
  if (layoutThumbQueueRaf) {
    cancelAnimationFrame(layoutThumbQueueRaf);
    layoutThumbQueueRaf = 0;
  }
  layoutThumbQueuePriorityPage = -1;
}

function layoutPageHasMissingThumbs(pageIndex) {
  const grid = document.getElementById('layout-grid');
  const pageEl = grid && grid.children && grid.children[pageIndex];
  if (!pageEl) return false;
  const imgs = pageEl.querySelectorAll('img.tile-thumb');
  for (let i = 0; i < imgs.length; i++) {
    if (imgs[i].getAttribute('src')) continue;
    const tile = imgs[i].closest('.layout-tile');
    const id = tile && tile.dataset && tile.dataset.layoutId;
    if (id && layoutThumbFailedIds.has(id)) continue;
    return true;
  }
  return false;
}

function applyLayoutThumbToTile(photoMode, item, src) {
  if (!item || !src) return;
  item.thumb = src;
  const tile = document.getElementById('tile-' + item.id);
  const img = tile && tile.querySelector('img.tile-thumb');
  if (img && !img.getAttribute('src')) img.src = src;
  const chosenId = photoMode ? selected4RStyle : selectedLayout;
  if (item.id === chosenId) {
    const stImg = document.getElementById('layout-stage-img');
    if (stImg && !stImg.getAttribute('src')) stImg.src = src;
  }
}

function isLayoutStepVisible() {
  if (typeof isAdminOpen !== 'undefined' && isAdminOpen) return false;
  const pageLayout = document.getElementById('page-layout');
  if (pageLayout && pageLayout.classList && typeof pageLayout.classList.contains === 'function'
      && currentStep !== 'layout' && !pageLayout.classList.contains('active')) {
    return false;
  }
  return true;
}

function scheduleLayoutThumbQueue(photoMode, items, priorityPage) {
  cancelLayoutThumbQueue();
  const list = Array.isArray(items) ? items : [];
  layoutThumbQueueState = { photoMode: !!photoMode, items: list };
  if (!list.length) return;
  if (!isLayoutStepVisible()) return;

  const grid = document.getElementById('layout-grid');
  if (!grid || !document.body.contains(grid)) return;

  const perPage = Math.max(1, (typeof layoutsPerView === 'function') ? layoutsPerView() : 4);
  const activePage = (typeof priorityPage === 'number' && isFinite(priorityPage))
    ? Math.max(0, Math.floor(priorityPage))
    : ((typeof layoutPageCursor === 'number' && isFinite(layoutPageCursor)) ? Math.max(0, layoutPageCursor) : 0);

  const pending = [];
  list.forEach((item, idx) => {
    if (!item || !item.id || layoutThumbFailedIds.has(item.id)) return;
    const tile = document.getElementById('tile-' + item.id);
    if (!tile) return;
    const img = tile.querySelector('img.tile-thumb');
    const missingDom = img && !img.getAttribute('src');
    if (item.thumb && missingDom) {
      img.src = item.thumb;
      return;
    }
    if (!item.thumb || missingDom) {
      const tilePage = Number(tile.dataset && tile.dataset.pageIndex);
      const pageIdx = isFinite(tilePage) ? tilePage : Math.floor(idx / perPage);
      pending.push({ item, pageIdx, dist: Math.abs(pageIdx - activePage), idx });
    }
  });
  if (!pending.length) return;

  pending.sort((a, b) => (a.dist - b.dist) || (a.idx - b.idx));
  layoutThumbQueuePriorityPage = activePage;

  let cursor = 0;
  let firstTick = true;
  const pump = () => {
    layoutThumbQueueRaf = 0;
    const g = document.getElementById('layout-grid');
    if (!g || !document.body.contains(g)) return;
    if (!isLayoutStepVisible()) return;

    const batchLimit = firstTick ? Math.max(2, perPage) : 2;
    firstTick = false;
    let built = 0;
    while (cursor < pending.length && built < batchLimit) {
      const entry = pending[cursor++];
      let src = '';
      try {
        src = getLayoutThumbFast(photoMode, entry.item.id, true);
      } catch (err) {
        layoutThumbFailedIds.add(entry.item.id);
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('Layout preview failed for ' + entry.item.id, err);
        }
      }
      if (src) applyLayoutThumbToTile(photoMode, entry.item, src);
      built++;
    }
    if (cursor < pending.length) {
      layoutThumbQueueRaf = requestAnimationFrame(pump);
    } else {
      layoutThumbQueuePriorityPage = -1;
    }
  };
  layoutThumbQueueRaf = requestAnimationFrame(pump);
}

function ensureLayoutThumbQueue(priorityPage) {
  if (!isLayoutStepVisible()) return;
  const grid = document.getElementById('layout-grid');
  if (!grid || !document.body.contains(grid)) return;
  const photoMode = (layoutThumbQueueState && typeof layoutThumbQueueState.photoMode === 'boolean')
    ? layoutThumbQueueState.photoMode
    : isPhoto4RMode();
  const items = (layoutThumbQueueState && Array.isArray(layoutThumbQueueState.items) && layoutThumbQueueState.items.length)
    ? layoutThumbQueueState.items
    : (Array.isArray(layoutTileCatalog) ? layoutTileCatalog : []);
  if (!items.length) return;
  const targetPage = (typeof priorityPage === 'number' && isFinite(priorityPage))
    ? Math.max(0, Math.floor(priorityPage))
    : ((typeof layoutPageCursor === 'number' && isFinite(layoutPageCursor)) ? Math.max(0, layoutPageCursor) : 0);
  const pageMissing = layoutPageHasMissingThumbs(targetPage);
  if (!layoutThumbQueueRaf || (pageMissing && layoutThumbQueuePriorityPage !== targetPage)) {
    scheduleLayoutThumbQueue(photoMode, items, targetPage);
  }
}

function updateLayoutConfirmBar() {
  const photoMode = isPhoto4RMode();
  const chosenId = photoMode ? selected4RStyle : selectedLayout;
  const item = layoutTileCatalog.find(x => x.id === chosenId) || layoutTileCatalog[0];
  const nameEl = document.getElementById('layout-confirm-name');
  const metaEl = document.getElementById('layout-confirm-meta');
  const goBtn = document.getElementById('layout-go-btn');
  const stagePanel = document.getElementById('layout-stage-panel');
  const stageActive = getLayoutPickerStyle() === 'stage';
  if (stagePanel) stagePanel.hidden = !stageActive;
  if (!item) {
    if (nameEl) nameEl.textContent = 'No layouts available';
    if (metaEl) metaEl.textContent = 'Please ask the booth attendant to enable a layout.';
    if (goBtn) goBtn.disabled = true;
    if (stageActive) {
      const stImg = document.getElementById('layout-stage-img');
      const stName = document.getElementById('layout-stage-name');
      const stMeta = document.getElementById('layout-stage-meta');
      const stGoBtn = document.getElementById('layout-stage-go-btn');
      if (stImg) stImg.removeAttribute('src');
      if (stName) stName.textContent = 'No layouts available';
      if (stMeta) stMeta.textContent = 'Please ask the booth attendant to enable a layout.';
      if (stGoBtn) stGoBtn.disabled = true;
    }
    return;
  }
  if (!item.thumb) {
    try {
      item.thumb = getLayoutThumbFast(photoMode, item.id, true);
    } catch (err) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('Layout preview failed for ' + item.id, err);
      }
    }
  }
  if (nameEl) nameEl.textContent = item.name;
  if (metaEl) metaEl.textContent = `${item.formatLabel} · ${item.count} photo${item.count > 1 ? 's' : ''}`;
  if (goBtn) goBtn.disabled = false;
  if (stageActive) {
    const stImg = document.getElementById('layout-stage-img');
    const stName = document.getElementById('layout-stage-name');
    const stMeta = document.getElementById('layout-stage-meta');
    const stGoBtn = document.getElementById('layout-stage-go-btn');
    if (stImg) {
      if (item.thumb) stImg.src = item.thumb;
      else stImg.removeAttribute('src');
    }
    if (stName) stName.textContent = item.name;
    if (stMeta) stMeta.textContent = `${item.formatLabel} · ${item.count} photo${item.count > 1 ? 's' : ''}`;
    if (stGoBtn) stGoBtn.disabled = false;
  }
}

function buildLayoutTiles() {
  const grid = document.getElementById('layout-grid');
  grid.innerHTML = '';
  const photoMode = isPhoto4RMode();

  document.getElementById('layout-title').innerText = photoMode ? 'Choose your photo style' : 'Choose your layout';
  document.getElementById('layout-subtitle').innerText = photoMode
    ? 'Tap a style to preview it, then hit Use This Layout.'
    : 'Tap a style to preview it, then hit Use This Layout.';

  const eventOrderedItems = (typeof getActiveEventGuestItems === 'function')
    ? getActiveEventGuestItems(photoMode)
    : null;

  const hasActiveEvt = (typeof getActiveEventPreset === 'function')
    ? !!getActiveEventPreset()
    : !!(typeof config !== 'undefined' && config && config.activeEventPresetId);
  const rcptMap = typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS;
  const rcptOrder = typeof allReceiptLayoutOrder === 'function' ? allReceiptLayoutOrder() : LAYOUT_ORDER;
  const adminDef4R = (!hasActiveEvt && config && config.guestDefault4RLayoutId) ? config.guestDefault4RLayoutId : '';
  const adminDefRcpt = (!hasActiveEvt && config && config.guestDefaultReceiptLayoutId) ? config.guestDefaultReceiptLayoutId : '';
  const popularId = photoMode
    ? (adminDef4R || adminDefault4RStyle || 'd')
    : (adminDefRcpt || (typeof config !== 'undefined' && config.eventDefaultReceiptLayout) || 'receipt');

  const allItems = Array.isArray(eventOrderedItems)
    ? eventOrderedItems.map(item => {
        const isSig = !!(item.isSignaturePreset || String(item.sourceId || item.id || '').startsWith('sig_'));
        item.isSignaturePreset = isSig;
        item.collection = typeof strictGuestCollectionKey === 'function'
          ? strictGuestCollectionKey({ id: item.sourceId || item.id, isCustom: !!item.isCustom, isSignaturePreset: isSig, collection: item.collection })
          : item.collection;
        item.thumb = getLayoutThumbFast(photoMode, item.id, false);
        item.formatLabel = layoutFormatLabel(photoMode, item);
        return item;
      })
    : (photoMode
      ? all4RTemplates().filter(t => (typeof isEvent4RTemplateAllowedForGuest === 'function'
          ? isEvent4RTemplateAllowedForGuest(t.id)
          : (config.enabled4RTemplates[t.id] !== false && (!config.guestDefaultVisible4R || config.guestDefaultVisible4R[t.id] !== false))))
          .map(t => {
            const isSig = !!(t.isSignaturePreset || String(t.id || '').startsWith('sig_'));
            const item = {
              id: t.id,
              name: `${t.code} · ${t.name}`,
              count: t.poses,
              size: t.size || '4x6',
              doubleStrip: !!t.doubleStrip,
              collection: typeof strictGuestCollectionKey === 'function'
                ? strictGuestCollectionKey({ id: t.id, isCustom: !!t.isCustom, isSignaturePreset: isSig, collection: t.collection })
                : (t.collection || ''),
              isSignaturePreset: isSig,
              isCustom: !!t.isCustom,
              popular: t.id === popularId,
              thumb: getLayoutThumbFast(true, t.id, false)
            };
            item.formatLabel = layoutFormatLabel(true, item);
            return item;
          })
      : rcptOrder.filter(id => rcptMap[id] && (typeof isEventReceiptLayoutAllowedForGuest === 'function'
          ? isEventReceiptLayoutAllowedForGuest(id)
          : (config.enabledLayouts[id] !== false && (!config.guestDefaultVisibleReceipt || config.guestDefaultVisibleReceipt[id] !== false))))
          .map(id => {
            const L = rcptMap[id];
            const isSig = !!(L.isSignaturePreset || String(id || '').startsWith('sig_'));
            const label = L.isCustom && L.code ? `${L.code} · ${L.name}` : L.name;
            const item = {
              id,
              name: label,
              count: L.photoCount,
              size: 'receipt',
              collection: typeof strictGuestCollectionKey === 'function'
                ? strictGuestCollectionKey({ id, isCustom: !!L.isCustom, isSignaturePreset: isSig, collection: L.collection })
                : (L.collection || ''),
              isSignaturePreset: isSig,
              isCustom: !!L.isCustom,
              popular: id === popularId,
              thumb: getLayoutThumbFast(false, id, false)
            };
            item.formatLabel = layoutFormatLabel(false, item);
            return item;
          }));

  layoutTileCatalog = allItems;
  const items = buildLayoutFilterBar(photoMode, allItems);

  // Distinguish "no layouts enabled" vs "no layouts match selected filters"
  if (!items.length) {
    const emptyEl = document.createElement('div');
    emptyEl.className = 'layout-empty-guests';
    if (allItems.length > 0) {
      emptyEl.id = 'layout-empty-filter-msg';
      emptyEl.innerHTML = '<h3>No matching layouts</h3><p>No layouts match your selected filters. Try another combination or clear filters to see all available layouts.</p><button type="button" class="btn-secondary" style="margin-top:12px;" onclick="resetGuestLayoutFilters(); buildLayoutTiles();">Show All Layouts</button>';
    } else {
      emptyEl.id = 'layout-empty-guests-msg';
      emptyEl.innerHTML = '<h3>No layouts available yet</h3><p>No layouts are currently enabled for guests. Please ask the booth attendant to turn on a layout in the Layout Library.</p>';
    }
    grid.appendChild(emptyEl);
    lastBuiltPrintMode = config.printMode;
    lastBuiltLayoutPickerStyle = getLayoutPickerStyle();
    lastLayoutsPerView = layoutsPerView();
    updateLayoutGridSizing();
    updateLayoutConfirmBar();
    return;
  }

  // Preselect administrator's default layout when no event is active (if still valid & visible)
  if (!hasActiveEvt) {
    if (photoMode && adminDef4R && items.some(x => x.id === adminDef4R)) {
      selected4RStyle = adminDef4R;
      config.photo4rStyle = adminDef4R;
    } else if (!photoMode && adminDefRcpt && items.some(x => x.id === adminDefRcpt)) {
      selectedLayout = adminDefRcpt;
    }
  }

  // if the admin hid the default template or filter excluded it, select first visible one
  if (photoMode && items.length && !items.some(x => x.id === selected4RStyle)) {
    selected4RStyle = items[0].id;
    config.photo4rStyle = selected4RStyle;
  } else if (!photoMode && items.length && !items.some(x => x.id === selectedLayout)) {
    selectedLayout = items[0].id;
  }

  const perPage = layoutsPerView();
  const chosenIdNow = photoMode ? selected4RStyle : selectedLayout;
  let pageEl = null;
  items.forEach((item, index) => {
    const pageIndex = Math.floor(index / perPage);
    if (index % perPage === 0) {
      pageEl = document.createElement('div');
      pageEl.className = 'layout-page count-' + Math.min(perPage, items.length - index);
      pageEl.dataset.page = String(pageIndex);
      grid.appendChild(pageEl);
    }
    if (!item.thumb && (index < perPage || item.id === chosenIdNow)) {
      item.thumb = getLayoutThumbFast(photoMode, item.id, true);
    }
    const tile = document.createElement('div');
    tile.className = 'layout-tile' + (item.id === chosenIdNow ? ' selected' : '');
    tile.id = 'tile-' + item.id;
    tile.dataset.layoutId = item.id;
    tile.dataset.pageIndex = String(pageIndex);
    tile.onclick = () => selectLayout(item.id);

    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 'tile-zoom-btn';
    zoomBtn.title = 'Zoom preview';
    zoomBtn.setAttribute('aria-label', 'Preview ' + item.name);
    zoomBtn.textContent = '🔍';
    zoomBtn.onclick = (ev) => {
      ev.stopPropagation();
      selectLayout(item.id, true);
      openLayoutInspect(item.id);
    };

    const img = document.createElement('img');
    img.className = 'tile-thumb';
    img.alt = item.name;
    img.draggable = false;
    if (item.thumb) img.src = item.thumb;

    const meta = document.createElement('div');
    meta.className = 'tile-meta';

    if (item.popular) {
      const pop = document.createElement('span');
      pop.className = 'tile-popular';
      pop.textContent = '★ Popular Pick';
      meta.appendChild(pop);
    }

    const name = document.createElement('span');
    name.className = 'tile-name';
    name.textContent = item.name;

    const count = document.createElement('span');
    count.className = 'tile-count';
    count.textContent = `${item.count} photo${item.count > 1 ? 's' : ''}`;

    const fmt = document.createElement('span');
    fmt.className = 'tile-format';
    fmt.textContent = item.formatLabel;

    meta.append(name, count, fmt);

    const inner = document.createElement('div');
    inner.className = 'tile-inner';
    inner.append(zoomBtn, img, meta);

    tile.append(inner);
    pageEl.appendChild(tile);
  });
  lastBuiltPrintMode = config.printMode;
  lastBuiltLayoutPickerStyle = getLayoutPickerStyle();
  lastLayoutsPerView = perPage;
  updateLayoutGridSizing();
  updateLayoutConfirmBar();
  const chosenIdx = Math.max(0, items.findIndex(x => x.id === chosenIdNow));
  if (typeof layoutThumbFailedIds !== 'undefined' && layoutThumbFailedIds) layoutThumbFailedIds.clear();
  if (typeof scheduleLayoutThumbQueue === 'function') {
    scheduleLayoutThumbQueue(photoMode, items, Math.floor(chosenIdx / perPage));
  }
}

// Spotlight mode shows 1 hero item centered per step; grid & stage show 4 per page.
function layoutsPerView() {
  if (getLayoutPickerStyle() === 'spotlight') return 1;
  return 4;
}

function updateLayoutGridSizing() {
  const grid = document.getElementById('layout-grid');
  const per = layoutsPerView();
  const tiles = grid.querySelectorAll('.layout-tile').length;
  const pages = Math.max(1, Math.ceil(tiles / per));
  const dots = document.getElementById('layout-dots');
  const counter = document.getElementById('layout-counter');
  dots.innerHTML = '';
  const showDots = pages > 1 && pages <= 12;
  if (showDots) {
    for (let i = 0; i < pages; i++) {
      const d = document.createElement('button');
      d.type = 'button';
      d.setAttribute('aria-label', 'Page ' + (i + 1));
      d.onclick = () => scrollLayoutsToPage(i);
      dots.appendChild(d);
    }
  }
  dots.style.display = showDots ? 'flex' : 'none';
  if (counter) {
    counter.hidden = pages <= 1;
    counter.style.display = pages > 1 ? 'block' : 'none';
  }
  const hint = document.querySelector('.layout-hint');
  if (hint) hint.style.display = 'none';
  updateLayoutCarousel();
}

function layoutPageWidth() {
  const grid = document.getElementById('layout-grid');
  const first = grid.children[0];
  if (!first) return grid.clientWidth;
  const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
  return first.getBoundingClientRect().width + gap;
}

// Scroll position that lines a page up with the left edge (or center in spotlight mode).
function layoutPageLeft(i) {
  const grid = document.getElementById('layout-grid');
  const page = grid.children[i];
  if (!page) return 0;
  if (getLayoutPickerStyle() === 'spotlight') {
    return Math.max(0, page.offsetLeft - (grid.clientWidth - page.offsetWidth) / 2);
  }
  return page.offsetLeft;
}

function currentLayoutPage() {
  const grid = document.getElementById('layout-grid');
  const pages = Array.from(grid.children);
  const lastPage = Math.max(0, pages.length - 1);
  if (!pages.length) return 0;
  if (getLayoutPickerStyle() === 'spotlight') {
    const center = grid.scrollLeft + grid.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Infinity;
    pages.forEach((p, idx) => {
      const pc = p.offsetLeft + p.offsetWidth / 2;
      const d = Math.abs(pc - center);
      if (d < bestDist) { bestDist = d; bestIdx = idx; }
    });
    return bestIdx;
  }
  const pw = layoutPageWidth() || 1;
  const base = pages[0].offsetLeft;
  if (grid.scrollLeft >= grid.scrollWidth - grid.clientWidth - 4) return lastPage;
  return Math.max(0, Math.min(Math.round((grid.scrollLeft - base) / pw), lastPage));
}

// Remembers where the pager is heading so two quick taps on the arrow still
// move two pages while the smooth scroll is still animating.
let layoutPageCursor = 0;
let spotlightProgrammaticScroll = false;
let spotlightProgrammaticTimer = null;

function scrollLayoutsToPage(i) {
  const grid = document.getElementById('layout-grid');
  const lastPage = Math.max(0, grid.children.length - 1);
  const page = Math.max(0, Math.min(i, lastPage));
  layoutPageCursor = page;
  if (getLayoutPickerStyle() === 'spotlight') {
    spotlightProgrammaticScroll = true;
    clearTimeout(spotlightProgrammaticTimer);
    spotlightProgrammaticTimer = setTimeout(() => { spotlightProgrammaticScroll = false; }, 420);
    const tile = grid.children[page] && grid.children[page].querySelector('.layout-tile');
    if (tile && tile.dataset.layoutId) {
      selectLayout(tile.dataset.layoutId, true, true);
    }
  }
  grid.scrollTo({ left: layoutPageLeft(page), behavior: 'smooth' });
  // Paint the counter/arrows for the target page right away; the scroll
  // listener keeps them in sync while the smooth scroll animates.
  updateLayoutCarousel(page);
  if (typeof ensureLayoutThumbQueue === 'function') ensureLayoutThumbQueue(page);
}

function scrollLayouts(dir) {
  scrollLayoutsToPage(layoutPageCursor + dir);
}

// highlights the current page dot and hides the arrows at either end
function updateLayoutCarousel(targetPage) {
  const grid = document.getElementById('layout-grid');
  const lastPage = Math.max(0, grid.children.length - 1);
  const forced = typeof targetPage === 'number';
  const spotlight = getLayoutPickerStyle() === 'spotlight';
  const page = forced ? Math.max(0, Math.min(targetPage, lastPage)) : currentLayoutPage();
  const atEnd = spotlight ? page >= lastPage : (forced ? targetPage >= lastPage : grid.scrollLeft >= grid.scrollWidth - grid.clientWidth - 4);
  if (!forced) layoutPageCursor = page;
  Array.from(grid.children).forEach((p, idx) => p.classList.toggle('is-spotlight-active', spotlight && idx === page));
  if (spotlight && !forced && !spotlightProgrammaticScroll && currentStep === 'layout') {
    const activeTile = grid.children[page] && grid.children[page].querySelector('.layout-tile');
    if (activeTile && activeTile.dataset.layoutId) {
      selectLayout(activeTile.dataset.layoutId, true, true);
    }
  }
  document.querySelectorAll('#layout-dots button').forEach((d, i) => d.classList.toggle('active', i === page));
  const counter = document.getElementById('layout-counter');
  if (counter && !counter.hidden) counter.textContent = `${page + 1} / ${lastPage + 1}`;
  document.getElementById('layout-prev').disabled = page <= 0;
  document.getElementById('layout-next').disabled = atEnd;
  if (!forced && currentStep === 'layout' && typeof layoutPageHasMissingThumbs === 'function' && layoutPageHasMissingThumbs(page)) {
    if (typeof ensureLayoutThumbQueue === 'function') ensureLayoutThumbQueue(page);
  }
}

let suppressLayoutSwipeClickUntil = 0;

function stepLayoutSelection(dir) {
  if (currentStep !== 'layout') return;
  const tiles = Array.from(document.querySelectorAll('#layout-grid .layout-tile'));
  if (!tiles.length) return;
  const currentId = isPhoto4RMode() ? selected4RStyle : selectedLayout;
  const idx = Math.max(0, tiles.findIndex(t => t.dataset.layoutId === currentId));
  const nextIdx = Math.max(0, Math.min(tiles.length - 1, idx + dir));
  if (nextIdx === idx) return;
  const nextTile = tiles[nextIdx];
  if (!nextTile || !nextTile.dataset.layoutId) return;
  selectLayout(nextTile.dataset.layoutId, true, true);
  const pageIdx = Number(nextTile.dataset.pageIndex || 0);
  if (pageIdx !== currentLayoutPage()) {
    scrollLayoutsToPage(pageIdx);
  } else {
    updateLayoutCarousel(pageIdx);
  }
}

function initLayoutPickerSwipe() {
  const grid = document.getElementById('layout-grid');
  if (grid && !grid.dataset.swipeBound) {
    grid.dataset.swipeBound = '1';

    grid.addEventListener('click', ev => {
      if (Date.now() < suppressLayoutSwipeClickUntil) {
        ev.stopPropagation();
        ev.preventDefault();
      }
    }, true);

    let pointerState = null;
    grid.addEventListener('pointerdown', ev => {
      if (ev.pointerType === 'touch') return;
      if (ev.button !== 0) return;
      if (ev.target && ev.target.closest('button')) return;
      pointerState = {
        id: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        startScroll: grid.scrollLeft,
        startPage: currentLayoutPage(),
        startTime: performance.now(),
        moved: false
      };
    });

    window.addEventListener('pointermove', ev => {
      if (!pointerState || ev.pointerId !== pointerState.id) return;
      const dx = ev.clientX - pointerState.startX;
      const dy = ev.clientY - pointerState.startY;
      if (!pointerState.moved) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy) * 0.9) return;
        pointerState.moved = true;
        grid.classList.add('is-dragging');
      }
      if (ev.cancelable) ev.preventDefault();
      grid.scrollLeft = pointerState.startScroll - dx;
    });

    const finishGridPointer = ev => {
      if (!pointerState || ev.pointerId !== pointerState.id) return;
      const st = pointerState;
      pointerState = null;
      grid.classList.remove('is-dragging');
      if (!st.moved) return;
      suppressLayoutSwipeClickUntil = Date.now() + 260;
      const dx = ev.clientX - st.startX;
      const dt = Math.max(1, performance.now() - st.startTime);
      const vx = dx / dt;
      let target = currentLayoutPage();
      if (Math.abs(dx) > 42 || Math.abs(vx) > 0.32) {
        target = dx < 0 ? st.startPage + 1 : st.startPage - 1;
      }
      scrollLayoutsToPage(target);
    };
    window.addEventListener('pointerup', finishGridPointer);
    window.addEventListener('pointercancel', finishGridPointer);

    let touchState = null;
    grid.addEventListener('touchstart', ev => {
      if (!ev.touches || ev.touches.length !== 1) { touchState = null; return; }
      const t = ev.touches[0];
      touchState = {
        startX: t.clientX,
        startY: t.clientY,
        startTime: performance.now(),
        startPage: currentLayoutPage()
      };
    }, { passive: true });

    grid.addEventListener('touchend', ev => {
      if (!touchState || !ev.changedTouches || !ev.changedTouches.length) { touchState = null; return; }
      const st = touchState;
      touchState = null;
      const t = ev.changedTouches[0];
      const dx = t.clientX - st.startX;
      const dy = t.clientY - st.startY;
      const dt = performance.now() - st.startTime;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2 && dt < 360) {
        if (currentLayoutPage() === st.startPage) {
          scrollLayoutsToPage(st.startPage + (dx < 0 ? 1 : -1));
        }
      }
    }, { passive: true });
  }

  const stagePanel = document.getElementById('layout-stage-panel');
  if (stagePanel && !stagePanel.dataset.swipeBound) {
    stagePanel.dataset.swipeBound = '1';
    const stageImg = document.getElementById('layout-stage-img');
    let stageSwipe = null;

    stagePanel.addEventListener('pointerdown', ev => {
      if (ev.pointerType !== 'touch' && ev.button !== 0) return;
      if (ev.target && ev.target.closest('button')) return;
      stageSwipe = {
        id: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        startTime: performance.now(),
        dragging: false
      };
    });

    window.addEventListener('pointermove', ev => {
      if (!stageSwipe || ev.pointerId !== stageSwipe.id) return;
      const dx = ev.clientX - stageSwipe.startX;
      const dy = ev.clientY - stageSwipe.startY;
      if (!stageSwipe.dragging) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.05) return;
        stageSwipe.dragging = true;
        stagePanel.classList.add('is-dragging');
      }
      if (stageImg) {
        const shift = Math.max(-56, Math.min(56, dx * 0.4));
        stageImg.style.transform = `translateX(${shift}px)`;
      }
    });

    const finishStageSwipe = ev => {
      if (!stageSwipe || ev.pointerId !== stageSwipe.id) return;
      const st = stageSwipe;
      stageSwipe = null;
      stagePanel.classList.remove('is-dragging');
      if (stageImg) stageImg.style.transform = '';
      if (!st.dragging) return;
      const dx = ev.clientX - st.startX;
      const dt = Math.max(1, performance.now() - st.startTime);
      const vx = dx / dt;
      if (Math.abs(dx) > 42 || (Math.abs(dx) > 22 && Math.abs(vx) > 0.3)) {
        stepLayoutSelection(dx < 0 ? 1 : -1);
      }
    };
    window.addEventListener('pointerup', finishStageSwipe);
    window.addEventListener('pointercancel', finishStageSwipe);
  }
}

// First tap highlights the tile & updates the confirm bar; tapping the already-selected
// tile again (or clicking "Use This Layout →") proceeds straight to the camera.
function selectLayout(id, selectOnly, skipScroll) {
  if (currentStep !== 'layout') return;
  if (Date.now() < suppressLayoutSwipeClickUntil && !selectOnly) return;
  const currentId = isPhoto4RMode() ? selected4RStyle : selectedLayout;
  const alreadySelected = (currentId === id);
  if (isPhoto4RMode()) {
    selected4RStyle = id;
    config.photo4rStyle = id;
  } else {
    selectedLayout = id;
  }
  const tileEl = document.getElementById('tile-' + id);
  document.querySelectorAll('.layout-tile').forEach(t => t.classList.toggle('selected', t.id === 'tile-' + id));
  updateLayoutConfirmBar();
  if (getLayoutPickerStyle() === 'spotlight' && !alreadySelected && !skipScroll && tileEl) {
    scrollLayoutsToPage(Number(tileEl.dataset.pageIndex || 0));
    return;
  }
  if (!selectOnly && alreadySelected) {
    confirmSelectedLayout();
  }
}

function confirmSelectedLayout() {
  if (currentStep !== 'layout') return;
  if (isPhoto4RMode()) {
    statLayoutChosen('4r-' + selected4RStyle);
  } else {
    statLayoutChosen(selectedLayout);
  }
  capturedPhotos = [];
  resetSessionAssets();
  if (typeof isPaymentGateActive === 'function' && isPaymentGateActive() && typeof openPaymentGatePage === 'function') {
    openPaymentGatePage();
    return;
  }
  goToCapturePage();
}

function openLayoutInspect(id) {
  const photoMode = isPhoto4RMode();
  const targetId = id || (photoMode ? selected4RStyle : selectedLayout);
  const item = layoutTileCatalog.find(x => x.id === targetId);
  const modal = document.getElementById('layout-inspect-modal');
  if (!modal || !item) return;
  if (!item.thumb) item.thumb = getLayoutThumbFast(photoMode, item.id, true);
  const img = document.getElementById('layout-inspect-img');
  const title = document.getElementById('layout-inspect-title');
  const meta = document.getElementById('layout-inspect-meta');
  if (img) img.src = item.thumb;
  if (title) title.textContent = item.name;
  if (meta) meta.textContent = `${item.formatLabel} · ${item.count} photo${item.count > 1 ? 's' : ''}`;
  modal.classList.add('active');
}

function closeLayoutInspect() {
  const modal = document.getElementById('layout-inspect-modal');
  if (modal) modal.classList.remove('active');
  if (typeof restoreEventPreviewModalBtn === 'function') restoreEventPreviewModalBtn();
}

/* =========================================================
   STEP FLOW: start > style > layout > (pay) > photos > print > QR
   ========================================================= */

function hideAllPages() {
  const pagePay = document.getElementById('page-pay');
  const pageGb = document.getElementById('page-guestbook');
  [pageStart, pageStyle, pageLayout, pagePay, pageCapture, pagePrint, pageGb, pageQr, pageAdmin]
    .filter(Boolean)
    .forEach(p => p.classList.remove('active'));
  document.body.classList.remove('on-start');
}

function clearQrTimer() {
  if (qrReturnTimer) { clearInterval(qrReturnTimer); qrReturnTimer = null; }
}

// Keep the progress pill in sync with the guest flow (hidden in admin)
function updateStepper(step) {
  const payOn = typeof isPaymentGateActive === 'function' && isPaymentGateActive();
  if (typeof updatePaymentStepperVisibility === 'function') updatePaymentStepperVisibility();
  const order = payOn
    ? ['start', 'style', 'layout', 'pay', 'capture', 'print', 'qr']
    : ['start', 'style', 'layout', 'capture', 'print', 'qr'];
  const effectiveStep = (step === 'guestbook') ? 'qr' : step;
  const idx = order.indexOf(effectiveStep);
  const stepper = document.getElementById('stepper');
  if (!stepper) return;
  stepper.classList.toggle('hidden', idx < 0);
  const visibleSteps = Array.from(stepper.querySelectorAll('.step')).filter(el => !el.hidden);
  visibleSteps.forEach((el, i) => {
    el.classList.toggle('active', step !== 'guestbook' && i === idx);
    el.classList.toggle('done', idx >= 0 && (i < idx || (step === 'guestbook' && i < idx)));
  });
}

// Two-tier admin navigation mapping (7 primary sections -> 13 functional views)
const ADMIN_SECTIONS = {
  devices:    ['printer', 'print'],
  appearance: ['style', 'theme', 'branding', 'display'],
  layouts:    ['designs', 'builder', 'events'],
  guestbook:  ['guestbook'],
  gallery:    ['vault'],
  business:   ['payments', 'stats'],
  system:     ['setup']
};

const ADMIN_TAB_TO_SECTION = {
  printer: 'devices', print: 'devices',
  style: 'appearance', theme: 'appearance', branding: 'appearance', display: 'appearance',
  designs: 'layouts', builder: 'layouts', events: 'layouts',
  guestbook: 'guestbook',
  vault: 'gallery',
  payments: 'business', stats: 'business',
  setup: 'system'
};

let activeAdminTab = 'printer';
let activeAdminSection = 'devices';
const adminLastSubTab = {
  devices: 'printer',
  appearance: 'style',
  layouts: 'designs',
  guestbook: 'guestbook',
  gallery: 'vault',
  business: 'payments',
  system: 'setup'
};

function switchAdminSection(section) {
  if (section === 'events') {
    switchAdminTab('events');
    return;
  }
  const tabs = ADMIN_SECTIONS[section];
  if (!tabs || !tabs.length) return;
  const preferred = adminLastSubTab[section];
  const target = preferred && tabs.includes(preferred) ? preferred : tabs[0];
  switchAdminTab(target);
}

// Switch between the grouped sections and sub-views of the admin dashboard
function switchAdminTab(name, skipDirtyGuard) {
  if (!ADMIN_TAB_TO_SECTION[name]) name = 'printer';
  if (!skipDirtyGuard && activeAdminTab === 'builder' && name !== 'builder') {
    if (typeof builderGuardUnsaved === 'function' && !builderGuardUnsaved(() => switchAdminTab(name, true))) {
      return;
    }
  }
  if (name !== 'printer') stopAdminCamera();
  if (name !== 'designs' && typeof cancelDesignPreviewQueue === 'function') cancelDesignPreviewQueue();
  if (name !== 'guestbook' && typeof window.stopGuestbookAdminMedia === 'function') window.stopGuestbookAdminMedia();
  if (name !== 'display' && name !== 'events' && typeof cancelAllCaptureAudio === 'function') {
    cancelAllCaptureAudio();
  }

  const section = ADMIN_TAB_TO_SECTION[name] || 'devices';
  activeAdminTab = name;
  activeAdminSection = section;
  adminLastSubTab[section] = name;

  document.querySelectorAll('.admin-tab').forEach(b => {
    const isActive = b.dataset.section === section;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });

  const subtabsBar = document.getElementById('admin-subtabs');
  const sectionTabs = ADMIN_SECTIONS[section] || [];
  if (subtabsBar) {
    subtabsBar.hidden = sectionTabs.length <= 1;
  }
  document.querySelectorAll('.admin-subtab').forEach(b => {
    const belongs = b.dataset.section === section;
    const isActive = belongs && b.dataset.tab === name;
    b.hidden = !belongs;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });

  document.querySelectorAll('#admin-grid .admin-card').forEach(c => {
    if (c.id === 'pay-admin-auth-box') {
      c.hidden = (name !== 'payments') || (typeof payAdminToken === 'string' && Boolean(payAdminToken));
    } else {
      c.hidden = c.dataset.group !== name;
    }
  });
  const payUnlockedWrap = document.getElementById('pay-admin-unlocked');
  if (payUnlockedWrap) {
    payUnlockedWrap.hidden = name !== 'payments' || !(typeof payAdminToken === 'string' && payAdminToken);
  }
  document.querySelectorAll('.admin-tab.active, .admin-subtab.active').forEach(b => {
    if (typeof b.scrollIntoView === 'function') b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  if (name === 'builder' && typeof initLayoutBuilder === 'function') {
    requestAnimationFrame(() => initLayoutBuilder());
  } else if (name === 'display') {
    if (typeof preloadCaptureAudioAssets === 'function') preloadCaptureAudioAssets();
    syncCaptureSoundAdminUI();
    if (typeof loadVoiceRecordingManifest === 'function') {
      loadVoiceRecordingManifest().then(() => updateVoicePackStatusUI(config.captureSound));
    }
  } else if (name === 'events' && typeof renderEventPresetsAdmin === 'function') {
    requestAnimationFrame(() => renderEventPresetsAdmin());
    if (typeof loadVoiceRecordingManifest === 'function') {
      loadVoiceRecordingManifest().then(() => renderEventPresetsAdmin());
    }
  } else if (name === 'branding' && typeof refreshAdminBrandPreview === 'function') {
    requestAnimationFrame(() => refreshAdminBrandPreview());
  } else if (name === 'designs' && typeof buildDesignUploadGrid === 'function') {
    requestAnimationFrame(() => buildDesignUploadGrid());
  } else if (name === 'payments' && typeof loadPayAdminTab === 'function') {
    requestAnimationFrame(() => loadPayAdminTab());
  } else if (name === 'guestbook' && typeof renderGuestbookAdmin === 'function') {
    requestAnimationFrame(() => {
      if (typeof syncGuestbookAdminFields === 'function') syncGuestbookAdminFields();
      renderGuestbookAdmin();
    });
  } else if (name === 'vault' && typeof renderPhotoVaultAdmin === 'function') {
    requestAnimationFrame(() => renderPhotoVaultAdmin());
  } else if (name === 'setup' && typeof refreshPwaStatusUi === 'function') {
    requestAnimationFrame(() => refreshPwaStatusUi());
  } else if (name === 'theme') {
    requestAnimationFrame(() => {
      if (typeof renderThemeStudio === 'function') renderThemeStudio();
      if (typeof previewCtaStyle === 'function') previewCtaStyle();
    });
  }
}

// Switch the layout visibility card between coloured 4R and black & white receipt layouts
function switchLayoutTab(name) {
  document.querySelectorAll('.layout-subtab').forEach(b => b.classList.toggle('active', b.dataset.layoutTab === name));
  const color = document.getElementById('layout-tab-color');
  const bw = document.getElementById('layout-tab-bw');
  if (color) color.hidden = name !== 'color';
  if (bw) bw.hidden = name !== 'bw';
}

function setCaptureLive(on) {
  document.body.classList.toggle('capture-live', !!on);
}

function showStep(step) {
  stopAdminCamera();
  closeConfirmLeave(false);
  if (step !== 'guestbook' && typeof cleanupGuestbookSession === 'function') cleanupGuestbookSession();
  if (step !== 'layout' && typeof cancelLayoutThumbQueue === 'function') cancelLayoutThumbQueue();
  if (typeof cancelDesignPreviewQueue === 'function') cancelDesignPreviewQueue();
  if (typeof closeLayoutInspect === 'function') closeLayoutInspect();
  hideAllPages();
  clearQrTimer();
  resetIdleTimer();
  if (step !== 'capture') setCaptureLive(false);
  currentStep = step;
  isAdminOpen = false;
  if (step === 'capture') holdIdle('capture'); else if (idleHolds.has('capture')) releaseIdle('capture');
  document.getElementById('page-' + step).classList.add('active');
  document.body.classList.toggle('on-start', step === 'start');
  document.body.classList.toggle('on-pay', step === 'pay');
  document.body.classList.toggle('on-layout', step === 'layout');
  document.body.classList.toggle('admin-open', step === 'admin');
  document.getElementById('admin-btn-label').innerText = "Admin Panel";
  document.getElementById('header-subtitle').innerText = STEP_SUBTITLES[step] || '';
  updateStepper(step);
  if (step === 'layout') ensureLayoutThumbQueue();
  if (step === 'start' && typeof syncStartShowcase === 'function') syncStartShowcase(config.startLayout || 'classic', true);
}

function getPhotoCount() {
  if (isPhoto4RMode()) return photo4rChoiceCount(selected4RStyle);
  const L = (typeof resolveGuestReceiptLayout === 'function' && resolveGuestReceiptLayout(selectedLayout))
    || ((typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS)[selectedLayout])
    || LAYOUTS.receipt;
  return L.photoCount;
}

function selectedStyleName() {
  if (isPhoto4RMode()) return photo4rTemplateName(selected4RStyle);
  const L = (typeof resolveGuestReceiptLayout === 'function' && resolveGuestReceiptLayout(selectedLayout))
    || ((typeof allReceiptLayoutsMap === 'function' ? allReceiptLayoutsMap() : LAYOUTS)[selectedLayout])
    || LAYOUTS.receipt;
  return L.isCustom && L.code ? `${L.code} · ${L.name}` : L.name;
}

/* ---------- guest-editable text on 4R prints ---------- */
let guest4RText = default4RText();

function resetGuest4RText() {
  guest4RText = default4RText();
  writeGuest4RTextInputs();
}

function writeGuest4RTextInputs() {
  const map = { title: 'guest-4r-title', sub: 'guest-4r-sub', note: 'guest-4r-note' };
  Object.keys(map).forEach(k => {
    const el = document.getElementById(map[k]);
    if (el) el.value = guest4RText[k] || '';
  });
}

function updateGuest4RText() {
  const baseline = default4RText();
  const map = { title: 'guest-4r-title', sub: 'guest-4r-sub', note: 'guest-4r-note' };
  Object.keys(map).forEach(k => {
    const el = document.getElementById(map[k]);
    if (el) {
      guest4RText[k] = el.value;
      if (el.value !== (baseline[k] || '')) {
        guest4RText['_custom_' + k] = true;
      } else {
        delete guest4RText['_custom_' + k];
      }
    }
  });
  renderCanvas();
}

function toggleTextEditor() {
  const panel = document.getElementById('text-editor-panel');
  if (panel) panel.classList.toggle('open');
}

// START
function goHomeWithConfirm() {
  const isStandaloneGb = currentStep === 'guestbook'
    && typeof getGuestbookEntrySource === 'function'
    && getGuestbookEntrySource() === 'standalone';
  const msg = currentStep === 'guestbook'
    ? (isStandaloneGb ? 'Discard your greeting and return to the welcome screen?' : 'Discard your greeting and return to start?')
    : 'Return to start? Current photos will be cleared.';
  confirmLeaveGuest(msg, () => {
    goToStartPage();
  });
}

function goToStartPage() {
  clearTimeout(idleTimer);
  if (typeof window.stopGuestbookAdminMedia === 'function') window.stopGuestbookAdminMedia();
  if (typeof cleanupGuestbookSession === 'function') cleanupGuestbookSession();
  if (typeof resetPaymentSession === 'function') resetPaymentSession();
  if (typeof syncPublicPaymentConfig === 'function') syncPublicPaymentConfig();
  resetRetakeState();
  if (typeof cancelCaptureCountdown === 'function') cancelCaptureCountdown();
  if (typeof cancelAllCaptureAudio === 'function') cancelAllCaptureAudio();
  stopWebcam();
  if (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.clearRetainedPhotoReferences === 'function') {
    window.MemoryTabExternalCamera.clearRetainedPhotoReferences();
  }
  capturedPhotos = [];
  clearGuestStickers(true);
  resetGuestPhotoPolish(true);
  resetSessionAssets();
  const printTarget = document.getElementById('print-image-target');
  if (printTarget) printTarget.innerHTML = '';
  const stripCanvas = document.getElementById('booth-strip-canvas');
  if (stripCanvas && stripCanvas.width > 1) {
    stripCanvas.width = 1;
    stripCanvas.height = 1;
  }
  const qrDisplay = document.getElementById('qrcode-display') || document.getElementById('qrcode');
  if (qrDisplay) qrDisplay.innerHTML = '';
  // every new guest starts from the admin's default choice
  config.printMode = defaultPrintModeNow();
  config.photo4rStyle = adminDefault4RStyle;
  selected4RStyle = adminDefault4RStyle;
  selectedColorMode = 'color';
  resetGuest4RText();
  updatePrintModeUI();
  uploadPromise = null;
  sessionPrinted = false;
  selectedPrintQty = 1;
  const qtyDisplay = document.getElementById('print-qty-display');
  if (qtyDisplay) qtyDisplay.innerText = 1;
  showStep('start');
  if (typeof syncStyleGuestbookOptions === 'function') syncStyleGuestbookOptions();
  if (typeof applyGuestbookAnimationAttrs === 'function') applyGuestbookAnimationAttrs();
  if (typeof syncLicenseGateUI === 'function') syncLicenseGateUI();
}

function syncBoothClosedStartUI() {
  const closed = typeof config !== 'undefined' && config && config.boothAcceptingGuests === false;
  if (typeof document !== 'undefined' && document.body && document.body.classList) {
    document.body.classList.toggle('booth-event-closed', closed);
  }
  const ctaPrimary = document.getElementById('display-cta-btn');
  const ctaEd = document.getElementById('ed-cta-btn');
  const closedEvt = (typeof config !== 'undefined' && config && config.boothClosedEventName)
    ? String(config.boothClosedEventName).trim()
    : '';
  let banner = document.getElementById('start-event-closed-banner');
  const pageStart = document.getElementById('page-start');
  if (closed && pageStart && typeof document.createElement === 'function') {
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'start-event-closed-banner';
      banner.className = 'start-event-closed-banner';
      pageStart.insertBefore(banner, pageStart.firstChild);
    }
    banner.hidden = false;
    banner.textContent = closedEvt
      ? `${closedEvt} has finished — booth is paused until an operator starts the next event.`
      : 'This event has finished — booth is paused until an operator starts an event.';
  } else if (banner) {
    banner.hidden = true;
  }
  if (ctaPrimary && ctaPrimary.classList) {
    ctaPrimary.classList.toggle('is-closed', closed);
  }
  if (ctaEd && ctaEd.classList) {
    ctaEd.classList.toggle('is-closed', closed);
  }
  if (typeof syncStyleGuestbookOptions === 'function') syncStyleGuestbookOptions();
}

// a guest taps the start screen
function beginGuestSession() {
  if (typeof config !== 'undefined' && config && config.boothAcceptingGuests === false) {
    showToast('This event has ended and is no longer accepting new guest sessions.');
    return false;
  }
  if (typeof enforceLicenseBeforeSession === 'function' && !enforceLicenseBeforeSession()) return;
  if (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.clearRetainedPhotoReferences === 'function') {
    window.MemoryTabExternalCamera.clearRetainedPhotoReferences();
  }
  // wake the photo printer now, so it is ready when the photo is sent
  try { Promise.resolve(window.booth && window.booth.warmPrinter && window.booth.warmPrinter()).catch(() => {}); } catch (e) {}
  statBump('sessions');
  // fresh guest: start from the active event's defaults, not the previous guest's edits
  const evtSel = (typeof resolveActiveEventDefaultSelection === 'function')
    ? resolveActiveEventDefaultSelection()
    : null;
  if (evtSel) {
    config.printMode = evtSel.printMode;
    config.photo4rStyle = evtSel.styleId;
    selected4RStyle = evtSel.styleId;
    selectedLayout = evtSel.layoutId;
  } else {
    config.printMode = defaultPrintModeNow();
    config.photo4rStyle = adminDefault4RStyle;
    selected4RStyle = adminDefault4RStyle;
    const rcptOrderNow = typeof allReceiptLayoutOrder === 'function' ? allReceiptLayoutOrder() : LAYOUT_ORDER;
    selectedLayout = rcptOrderNow.find(id => config.enabledLayouts[id] !== false) || 'receipt';
  }
  selectedColorMode = 'color';
  clearGuestStickers(true);
  resetGuestPhotoPolish(true);
  resetGuest4RText();
  updatePrintModeUI();

  // Admin Locked mode: guests cannot change design or format, proceed straight to payment/capture
  if (typeof isEventAdminLocked === 'function' && isEventAdminLocked()) {
    if (evtSel && !evtSel.allowed4RCount && !evtSel.allowedRcptCount) {
      showToast('No templates are enabled for the active event. Ask staff for help.');
      return;
    }
    if (typeof statRecordSessionStyle === 'function') {
      statRecordSessionStyle(isPhoto4RMode() ? 'photo4r' : 'thermal');
    }
    if (typeof isPaymentGateActive === 'function' && isPaymentGateActive() && typeof openPaymentGatePage === 'function') {
      openPaymentGatePage();
      return;
    }
    goToCapturePage();
    return;
  }
  goToStylePage();
}

// first choice after start: colour 4R photo, thermal receipt strip, or guestbook
function goToStylePage(opts) {
  opts = opts || {};
  stopWebcam();
  capturedPhotos = [];
  resetSessionAssets();
  const available = availablePrintModes();
  const showGb = typeof shouldShowStyleGuestbookSection === 'function' && shouldShowStyleGuestbookSection();
  if (available.length === 1 && !showGb && !opts.forceShow) {
    config.printMode = available[0];   // only one option and no guestbook: skip the choice screen
    goToLayoutPage();
    return;
  }
  if (!printModeAvailable(config.printMode)) config.printMode = available[0];
  updatePrintStyleUI();
  if (typeof syncStyleGuestbookOptions === 'function') {
    syncStyleGuestbookOptions({ animateEntrance: true });
  }
  showStep('style');
}

function printModeAvailable(mode) {
  if (typeof hasValidTemplatesForPrintMode === 'function') {
    return hasValidTemplatesForPrintMode(mode);
  }
  return mode === 'photo4r' ? config.enableColorPhoto !== false : config.enableReceiptStrip !== false;
}

function availablePrintModes() {
  const list = [];
  if (printModeAvailable('photo4r')) list.push('photo4r');
  if (printModeAvailable('thermal')) list.push('thermal');
  if (!list.length) {
    // corrupt/old settings should never trap guests with no choice at all
    config.enableColorPhoto = true;
    config.enableReceiptStrip = true;
    list.push('photo4r', 'thermal');
  }
  return list;
}

function defaultPrintModeNow() {
  const wanted = adminDefaultPrintMode || config.printMode || 'thermal';
  return printModeAvailable(wanted) ? wanted : availablePrintModes()[0];
}

function updatePrintStyleUI() {
  const wanted = isPhoto4RMode() ? 'photo4r' : 'thermal';
  const available = availablePrintModes();
  const grid = document.querySelector('.style-choices');
  if (grid) grid.classList.toggle('single', available.length === 1);
  document.querySelectorAll('.style-choice').forEach(b => {
    const allowed = printModeAvailable(b.dataset.mode);
    b.hidden = !allowed;
    b.disabled = !allowed;
    const on = allowed && b.dataset.mode === wanted;
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  if (typeof syncStyleGuestbookOptions === 'function') syncStyleGuestbookOptions();
}

function choosePrintStyle(mode) {
  if (!printModeAvailable(mode)) return;
  config.printMode = (mode === 'photo4r') ? 'photo4r' : 'thermal';
  if (config.printMode === 'photo4r') config.photo4rStyle = selected4RStyle || 'auto';
  updatePrintStyleUI();
  goToLayoutPage();
}

function retakeAll() {
  resetRetakeState();
  statBump('retakes');
  goToCapturePage();
}

function setCaptureBackLabel(key) {
  const span = document.querySelector('#capture-back-btn [data-i18n]');
  if (!span) return;
  span.setAttribute('data-i18n', key);
  if (typeof t === 'function') span.textContent = t(key);
}

function resetRetakeState() {
  retakeIndex = null;
  const cancelBtn = document.getElementById('cancel-retake-btn');
  if (cancelBtn) cancelBtn.hidden = true;
  setCaptureBackLabel('capture.changeLayout');
}

// Show one small preview per captured photo so a guest can replace a single
// shot from the print screen without redoing the whole set.
function renderPrintThumbs() {
  const wrap = document.getElementById('photo-thumbs');
  if (!wrap) return;
  wrap.innerHTML = '';
  const busy = !!(document.getElementById('print-btn') && document.getElementById('print-btn').disabled);
  capturedPhotos.forEach((photo, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'photo-thumb';
    btn.disabled = busy;
    btn.setAttribute('aria-label', (typeof t === 'function' ? t('capture.retakeOne', { n: i + 1 }) : 'Retake photo ' + (i + 1)));
    btn.title = btn.getAttribute('aria-label');
    const img = document.createElement('img');
    const filteredThumb = typeof getFilteredPhotoCanvas === 'function' ? getFilteredPhotoCanvas(photo) : photo;
    img.src = filteredThumb.toDataURL('image/jpeg', 0.72);
    img.alt = 'Photo ' + (i + 1);
    const badge = document.createElement('span');
    badge.className = 'thumb-retake';
    badge.textContent = '↺';
    btn.appendChild(img);
    btn.appendChild(badge);
    btn.onclick = () => retakeSinglePhoto(i);
    wrap.appendChild(btn);
  });
}

function retakeSinglePhoto(index) {
  if (currentStep !== 'print' || index < 0 || index >= capturedPhotos.length) return;
  if (document.getElementById('print-btn') && document.getElementById('print-btn').disabled) return;
  statBump('retakes');
  retakeIndex = index;
  const count = capturedPhotos.length;
  const cancelBtn = document.getElementById('cancel-retake-btn');
  if (cancelBtn) cancelBtn.hidden = false;
  setCaptureBackLabel('capture.cancelRetake');
  document.getElementById('capture-layout-name').innerText = selectedStyleName();
  document.getElementById('capture-photo-count').innerText = count;
  document.getElementById('capture-progress').innerText = (typeof t === 'function'
    ? t('capture.retaking', { n: index + 1, total: count })
    : 'Retaking photo ' + (index + 1) + ' of ' + count);
  renderCaptureDots(count, index);
  document.getElementById('start-btn').disabled = false;
  showStep('capture');
  renderCanvas();
  startWebcam();
}

function cancelRetake() {
  if (retakeIndex === null) { guestBack(); return; }
  resetRetakeState();
  returnToPrintAfterRetake();
}

function returnToPrintAfterRetake() {
  stopWebcam();
  resetSessionAssets(true);
  buildGuestFilterTray();
  renderCanvas();
  renderPrintThumbs();
  renderGuestStickerOverlay();
  updatePrintLimitUI();
  showStep('print');
}

// CHOOSE LAYOUT
function goToLayoutPage() {
  resetRetakeState();
  stopWebcam();
  capturedPhotos = [];
  clearGuestStickers(true);
  resetGuestPhotoPolish(true);
  resetSessionAssets();
  const gridEl = document.getElementById('layout-grid');
  if (lastBuiltPrintMode !== config.printMode || !gridEl || !gridEl.children.length || layoutFilterKey !== 'all' || layoutFilterFormat !== 'all' || layoutFilterCount !== 'all' || layoutFilterCollection !== 'all' || lastLayoutsPerView !== layoutsPerView() || lastBuiltLayoutPickerStyle !== getLayoutPickerStyle()) {
    resetGuestLayoutFilters();
    buildLayoutTiles();
    lastBuiltPrintMode = config.printMode;
  } else {
    updateLayoutConfirmBar();
  }
  showStep('layout');
  if (typeof statRecordSessionStyle === 'function') {
    statRecordSessionStyle(isPhoto4RMode() ? 'photo4r' : 'thermal');
  }
  // The in-card title is hidden to keep the previews big; put the step hint in the header.
  const subEl = document.getElementById('header-subtitle');
  if (subEl) subEl.innerText = isPhoto4RMode() ? 'Choose your 4 × 6 photo style' : 'Tap a style to begin';
  // measure the carousel now that it is visible, then show the page holding the current pick
  updateLayoutGridSizing();
  const chosenId = isPhoto4RMode() ? selected4RStyle : selectedLayout;
  const tiles = Array.from(document.querySelectorAll('#layout-grid .layout-tile'));
  const chosenIndex = Math.max(0, tiles.findIndex(t => t.id === 'tile-' + chosenId));
  const pageIndex = Math.floor(chosenIndex / layoutsPerView());
  layoutPageCursor = pageIndex;
  document.getElementById('layout-grid').scrollTo({ left: layoutPageLeft(pageIndex), behavior: 'instant' });
  updateLayoutCarousel(pageIndex);
  ensureLayoutThumbQueue(pageIndex);
}

function mirrorCanvas(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const x = c.getContext('2d');
  x.translate(c.width, 0);
  x.scale(-1, 1);
  x.drawImage(src, 0, 0);
  return c;
}

// Flip every captured photo left/right (guest choice on the review screen)
function mirrorPhotos() {
  if (!capturedPhotos.length) return;
  capturedPhotos = capturedPhotos.map(mirrorCanvas);
  // the motion clips must be flipped too, or they would face the other way in the GIF
  if (motionFrames) {
    motionFrames = motionFrames.map(clip => clip ? clip.map(f => ({ canvas: mirrorCanvas(f.canvas), delay: f.delay })) : clip);
  }
  photosMirrored = !photosMirrored;
  resetSessionAssets(true);   // the strip changed: rebuild colour / GIF / B&W
  document.getElementById('mirror-btn').classList.toggle('active', photosMirrored);
  buildGuestFilterTray();
  renderCanvas();
  renderPrintThumbs();
  renderGuestStickerOverlay();
}

function renderCaptureDots(total, done) {
  const wrap = document.getElementById('capture-dots');
  wrap.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const d = document.createElement('span');
    d.className = 'capture-dot' + (i < done ? ' done' : '');
    wrap.appendChild(d);
  }
}

// TAKE PICTURES
function goToCapturePage() {
  const styleType = isPhoto4RMode() ? 'photo4r' : 'thermal';
  if (typeof isPaymentGateActive === 'function' && isPaymentGateActive()
      && typeof hasValidPaymentUnlockForStyle === 'function' && !hasValidPaymentUnlockForStyle(styleType)) {
    if (typeof openPaymentGatePage === 'function') openPaymentGatePage();
    return;
  }
  resetRetakeState();
  capturedPhotos = [];
  clearGuestStickers(true);
  resetGuestPhotoPolish(true);
  resetSessionAssets();
  photosMirrored = false;
  uploadPromise = null;
  sessionPrinted = false;
  const count = getPhotoCount();
  document.getElementById('capture-layout-name').innerText = selectedStyleName();
  document.getElementById('capture-photo-count').innerText = count;
  document.getElementById('capture-progress').innerText = 'Get ready! Press "Take Photo" when you are.';
  renderCaptureDots(count, 0);
  document.getElementById('start-btn').disabled = false;
  document.getElementById('capture-back-btn').disabled = false;
  showStep('capture');
  renderCanvas();
  startWebcam();
}

// PRINT
function goToPrintPage() {
  stopWebcam();
  statBump('photoSets');
  selectedPrintQty = 1;
  document.getElementById('print-qty-display').innerText = 1;
  document.getElementById('print-status').innerText = '';
  setPrintNotice(null);
  selectedColorMode = 'color';
  setColorMode('color');
  updatePrintModeUI();
  printBtn.disabled = false;
  retakeBtn.disabled = false;
  saveDeviceBtn.disabled = false;
  const saveGifBtn = document.getElementById('save-gif-btn');
  if (saveGifBtn) saveGifBtn.disabled = false;
  const mirrorBtn = document.getElementById('mirror-btn');
  mirrorBtn.disabled = false;
  mirrorBtn.classList.remove('active');
  photosMirrored = false;
  buildGuestFilterTray();
  buildGuestStickerTray();
  renderCanvas();
  renderPrintThumbs();
  renderGuestStickerOverlay();
  updatePrintLimitUI();
  showStep('print');
}

// QR CODE
function getQrReturnSeconds() {
  const raw = parseInt(config.qrReturnSeconds, 10);
  if (!Number.isFinite(raw)) return QR_AUTO_RETURN_SECONDS;
  return Math.min(600, Math.max(0, raw));
}

function goToQrPage() {
  if (typeof consumeActiveUnlockToken === 'function') consumeActiveUnlockToken();
  if (!uploadPromise && capturedPhotos.length) {
    ensureUploadStarted();
  } else if (capturedPhotos.length && typeof archiveCurrentSessionToVault === 'function') {
    archiveCurrentSessionToVault(
      deliveryState === 'queued' ? 'queued' : (deliveryState === 'ok' ? 'uploaded' : (deliveryState === 'failed' ? 'failed' : 'local')),
      currentDownloadUrl || ''
    );
  }
  statBump('qrShown');
  displayPostPrintQR();
  showStep('qr');
  clearQrTimer();
  const label = document.getElementById('qr-auto-return');
  const total = getQrReturnSeconds();
  if (total <= 0) {
    if (label) label.innerText = '';
    return;
  }
  let left = total;
  const formatReturn = (n) => (typeof t === 'function' ? t('qr.returning', { n }) : `Returning to start in ${n}s...`);
  if (label) label.innerText = formatReturn(left);
  qrReturnTimer = setInterval(() => {
    left--;
    if (left <= 0) {
      goToStartPage();
    } else if (label) {
      label.innerText = formatReturn(left);
    }
  }, 1000);
}

// Opens the front camera as a 4:3 picture and, where the browser supports it, lets the camera zoom itself
async function openCameraStream(zoom) {
  if (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.isExternalSourceActive === 'function' && window.MemoryTabExternalCamera.isExternalSourceActive()) {
    const extSource = window.MemoryTabExternalCamera.getCameraSource();
    if (extSource === 'uvc_webcam' || extSource === 'hdmi_capture') {
      return window.MemoryTabExternalCamera.openExternalVideoStream(extSource, window.MemoryTabExternalCamera.getPreferredCameraId());
    }
  }
  // In the native iOS build, ask iOS for camera permission first. This shows the
  // system prompt and creates the Camera toggle in Settings. In Safari this is a no-op.
  if (window.booth && window.booth.startCamera) {
    try { await window.booth.startCamera(); } catch (e) { /* getUserMedia below reports the error */ }
  }
  // WKWebView/iPadOS can reject complex constraints before iOS ever shows the
  // camera permission prompt. Try simpler requests in order.
  const facing = config.cameraFacing === 'environment' ? 'environment' : 'user';
  const attempts = [
    { video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false },
    { video: { facingMode: facing }, audio: false },
    { video: true, audio: false }
  ];
  let stream = null;
  let lastError = null;
  for (const constraints of attempts) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      break;
    } catch (e) {
      lastError = e;
    }
  }
  if (!stream) throw lastError || new Error('Camera could not be opened');
  let hw = 1;
  try {
    const track = stream.getVideoTracks()[0];
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.zoom && zoom > 1) {
      const z = Math.min(caps.zoom.max, Math.max(caps.zoom.min, zoom));
      await track.applyConstraints({ advanced: [{ zoom: z }] });
      const st = track.getSettings ? track.getSettings() : {};
      hw = st.zoom || z;
    }
  } catch (e) { hw = 1; }
  return { stream, hw };
}

// the rest of the zoom is done by cropping the middle of the picture
function softZoom() {
  return Math.max(1, (config.cameraZoom || 1) / (cameraHwZoom || 1));
}

function applyVideoZoom(el, z) {
  if (!el) return;
  const mirror = (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.shouldMirrorCurrentSource === 'function')
    ? window.MemoryTabExternalCamera.shouldMirrorCurrentSource()
    : true;
  el.style.transform = mirror ? `scaleX(-1) scale(${z})` : `scale(${z})`;
}

/* ---------------------------------------------------------
   CAMERA ORIENTATION
   iPadOS 26+ standalone/WKWebView builds can paint the camera
   90° sideways. "auto" corrects that, and the admin can override
   the angle if a different iPad needs the other direction.
   --------------------------------------------------------- */

function deviceSystemMajorVersion() {
  const info = window.boothNativeInfo;
  let version = info && info.systemVersion;
  if (!version && navigator.userAgent) {
    const match = navigator.userAgent.match(/(?:OS|CPU OS) (\d+)[._]/);
    if (match) version = match[1];
  }
  return parseInt(version, 10) || 0;
}

function isStandaloneWebApp() {
  if (window.boothNativeInfo && window.boothNativeInfo.isNative) return true;
  if (window.navigator && window.navigator.standalone === true) return true;
  return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
}

function isAppleiOSPlatform() {
  const info = (typeof window !== 'undefined' && window.boothNativeInfo) || null;
  if (info && info.platform === 'android') return false;
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  if (/Android/i.test(ua)) return false;
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  if (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1) return true;
  return !!(info && info.isNative);
}

function getDisplayOrientationAngle() {
  if (typeof window !== 'undefined') {
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
      return ((window.screen.orientation.angle % 360) + 360) % 360;
    }
    if (typeof window.orientation === 'number') {
      return ((window.orientation % 360) + 360) % 360;
    }
  }
  return null;
}

function cameraRotationDegrees(sourceOverride) {
  const src = sourceOverride || (
    (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.getCameraSource === 'function')
      ? window.MemoryTabExternalCamera.getCameraSource()
      : (config.cameraSource || 'builtin')
  );
  const value = config.cameraRotation;
  if (value !== undefined && value !== null && value !== '' && value !== 'auto') {
    const degrees = parseInt(value, 10);
    return isNaN(degrees) ? 0 : degrees;
  }
  // Auto mode only applies the iPadOS 26+ built-in camera workaround.
  // Never rotate Android tablets (e.g., Galaxy Tab A9+) or external UVC/HDMI/DSLR sources automatically.
  if (src !== 'builtin') return 0;
  if (!isAppleiOSPlatform()) return 0;

  // Portrait is upright; only compensate in landscape on iPadOS 26+ standalone/WKWebView.
  const portrait = window.innerHeight >= window.innerWidth;
  if (portrait) return 0;
  if (deviceSystemMajorVersion() < 26 || !isStandaloneWebApp()) return 0;

  // Distinguish landscape-primary (90°) vs landscape-secondary (270° / -90°)
  // so flipping between Landscape Left and Landscape Right stays upright.
  const angle = getDisplayOrientationAngle();
  if (angle === 270) return 90;
  return -90;
}

// Draw the live camera into any canvas, applying the correction rotation,
// the 4:3 centre crop, the zoom and the selfie mirror. Both the on-screen
// preview and the saved photos use this, so they always match.
function drawCameraFrameToContext(ctx, outW, outH, sourceVideo, zoom) {
  if (!ctx || !sourceVideo || sourceVideo.readyState < 2) return false;
  const vw = sourceVideo.videoWidth || 640;
  const vh = sourceVideo.videoHeight || 480;
  const rotation = cameraRotationDegrees();
  const swap = Math.abs(rotation % 180) === 90;
  const cw = swap ? vh : vw;
  const ch = swap ? vw : vh;
  const crop = getCameraCrop(cw, ch, zoom || 1);
  // Crop the source to the output's aspect ratio (centred), so the frame is never stretched.
  let sx = crop.sx, sy = crop.sy, sw = crop.sw, sh = crop.sh;
  const outAspect = outW / outH;
  if (sw / sh > outAspect) { const nw = sh * outAspect; sx += (sw - nw) / 2; sw = nw; }
  else if (sw / sh < outAspect) { const nh = sw / outAspect; sy += (sh - nh) / 2; sh = nh; }

  ctx.save();
  const mirror = (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.shouldMirrorCurrentSource === 'function')
    ? window.MemoryTabExternalCamera.shouldMirrorCurrentSource()
    : true;
  if (mirror) {
    ctx.translate(outW, 0);
    ctx.scale(-1, 1); // front camera is mirrored
  }
  ctx.scale(outW / sw, outH / sh);
  ctx.translate(-sx, -sy);
  ctx.translate(cw / 2, ch / 2);
  if (rotation) ctx.rotate(rotation * Math.PI / 180);
  ctx.translate(-vw / 2, -vh / 2);
  ctx.drawImage(sourceVideo, 0, 0, vw, vh);
  ctx.restore();
  return true;
}

const cameraPreviewLoops = {};

function startCameraPreview(key, sourceVideo, canvasId, getZoom) {
  stopCameraPreview(key);
  const canvas = document.getElementById(canvasId);
  if (!canvas || !sourceVideo) return;
  const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  const wrapper = canvas.parentElement;
  const state = { raf: 0, active: true, lastDrawTs: 0 };
  cameraPreviewLoops[key] = state;
  const draw = (ts) => {
    if (!state.active) return;
    if (wrapper && sourceVideo.readyState >= 2) {
      if (!ts || !state.lastDrawTs || (ts - state.lastDrawTs) >= 30) {
        state.lastDrawTs = ts || performance.now();
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = Math.max(1, Math.round((wrapper.clientWidth || 1) * dpr));
        const h = Math.max(1, Math.round((wrapper.clientHeight || 1) * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const zoom = typeof getZoom === 'function' ? getZoom() : 1;
        drawCameraFrameToContext(ctx, w, h, sourceVideo, zoom);
      }
    }
    state.raf = requestAnimationFrame(draw);
  };
  state.raf = requestAnimationFrame(draw);
}

function stopCameraPreview(key) {
  const state = cameraPreviewLoops[key];
  if (!state) return;
  state.active = false;
  if (state.raf) cancelAnimationFrame(state.raf);
  delete cameraPreviewLoops[key];
}

function applyCameraRotation() {
  const extSrc = (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.getCameraSource === 'function')
    ? window.MemoryTabExternalCamera.getCameraSource()
    : (config.cameraSource || 'builtin');
  const isDslr = extSrc === 'dslr_mirrorless';
  const rotated = !isDslr && (cameraRotationDegrees(extSrc) % 360) !== 0;

  const wrapper = document.getElementById('capture-video-wrapper');
  if (wrapper) wrapper.classList.toggle('cam-rotate', rotated);
  const adminWrap = document.querySelector('.cam-preview-wrap');
  if (adminWrap) adminWrap.classList.toggle('cam-rotate', rotated);

  if (isDslr) {
    // Canon CCAPI renders directly into the preview canvas; do not overwrite its loop.
    stopCameraPreview('capture');
    stopCameraPreview('admin');
    return;
  }

  if (rotated && webcamStream) {
    startCameraPreview('capture', video, 'camera-preview', softZoom);
  } else {
    stopCameraPreview('capture');
    if (webcamStream && video) applyVideoZoom(video, softZoom());
  }

  const adminVideo = document.getElementById('admin-cam');
  if (rotated && adminCamStream) {
    startCameraPreview('admin', adminVideo, 'admin-cam-preview', () => {
      return parseFloat(document.getElementById('cfg-camera-zoom').value) || 1;
    });
  } else {
    stopCameraPreview('admin');
    if (adminCamStream) updateCameraZoomPreview();
  }
}

let guestCamOpToken = 0;
let adminCamOpToken = 0;

async function startWebcam() {
  const opToken = ++guestCamOpToken;
  try {
    if (window.MemoryTabExternalCamera) {
      if (typeof window.MemoryTabExternalCamera.stopCcapiLiveView === 'function') {
        await window.MemoryTabExternalCamera.stopCcapiLiveView();
      }
      if (typeof window.MemoryTabExternalCamera.stopActiveExternalStream === 'function') {
        window.MemoryTabExternalCamera.stopActiveExternalStream();
      }
    }
    if (opToken !== guestCamOpToken || currentStep !== 'capture' || isAdminOpen) return;

    if (window.MemoryTabExternalCamera && window.MemoryTabExternalCamera.getCameraSource() === 'dslr_mirrorless') {
      await window.MemoryTabExternalCamera.connectConfiguredCamera();
      if (opToken !== guestCamOpToken || currentStep !== 'capture' || isAdminOpen) {
        await window.MemoryTabExternalCamera.disconnectCamera();
        return;
      }
      cameraHwZoom = 1;
      await window.MemoryTabExternalCamera.startCcapiLiveView('camera-preview');
      if (opToken !== guestCamOpToken || currentStep !== 'capture' || isAdminOpen) {
        await window.MemoryTabExternalCamera.stopCcapiLiveView();
        return;
      }
      const wrapper = document.getElementById('capture-video-wrapper');
      if (wrapper) {
        wrapper.classList.remove('cam-rotate');
        wrapper.classList.add('cam-live');
      }
      const startBtn = document.getElementById('start-btn');
      if (startBtn) startBtn.disabled = false;
      return;
    }

    const r = await openCameraStream(config.cameraZoom || 1);
    if (opToken !== guestCamOpToken || currentStep !== 'capture' || isAdminOpen) {
      if (r && r.stream) {
        try { r.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
      }
      if (window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.stopActiveExternalStream === 'function') {
        window.MemoryTabExternalCamera.stopActiveExternalStream();
      }
      return;
    }
    webcamStream = r.stream;
    cameraHwZoom = r.hw;
    video.srcObject = r.stream;
    applyVideoZoom(video, softZoom());
    const wrapper = document.getElementById('capture-video-wrapper');
    if (wrapper) wrapper.classList.add('cam-live');
    const startBtn = document.getElementById('start-btn');
    if (startBtn) startBtn.disabled = false;
    applyCameraRotation();
  } catch (err) {
    if (opToken !== guestCamOpToken || currentStep !== 'capture' || isAdminOpen) return;
    const hint = document.getElementById('camera-placeholder');
    if (hint) {
      hint.querySelector('strong').innerText = 'Camera unavailable';
      const sub = hint.querySelector('span');
      if (sub) sub.innerText = 'Tap here to try again, or ask the host to allow camera access.';
      hint.onclick = () => { hint.onclick = null; startWebcam(); };
    }
    const startBtn = document.getElementById('start-btn');
    if (startBtn) startBtn.disabled = true;
    alert("Camera error: " + (err.name ? err.name + ' - ' : '') + err.message);
  }
}

// admin: live camera preview so the zoom can be tuned by eye
async function toggleAdminCamera() {
  const ccapiLive = !!(window.MemoryTabExternalCamera && window.MemoryTabExternalCamera.state && window.MemoryTabExternalCamera.state.dslrLiveViewRunning);
  if (adminCamStream || ccapiLive) { await stopAdminCamera(); return; }
  const opToken = ++adminCamOpToken;
  try {
    if (window.MemoryTabExternalCamera && window.MemoryTabExternalCamera.isExternalSourceActive()) {
      const extSrc = window.MemoryTabExternalCamera.getCameraSource();
      if (extSrc === 'dslr_mirrorless') {
        await window.MemoryTabExternalCamera.connectConfiguredCamera();
        if (opToken !== adminCamOpToken || !isAdminOpen || activeAdminTab !== 'printer') {
          await window.MemoryTabExternalCamera.disconnectCamera();
          return;
        }
        document.getElementById('admin-cam-btn').innerText = '⏹ Stop camera preview';
        const adminWrap = document.querySelector('.cam-preview-wrap');
        if (adminWrap) adminWrap.classList.remove('cam-rotate');
        window.MemoryTabExternalCamera.syncAdminExternalCameraUI();
        await window.MemoryTabExternalCamera.startCcapiLiveView('admin-cam-preview');
        if (opToken !== adminCamOpToken || !isAdminOpen || activeAdminTab !== 'printer') {
          await stopAdminCamera();
          return;
        }
        return;
      }
      const extRes = await window.MemoryTabExternalCamera.openExternalVideoStream(extSrc, window.MemoryTabExternalCamera.getPreferredCameraId());
      if (opToken !== adminCamOpToken || !isAdminOpen || activeAdminTab !== 'printer') {
        if (extRes && extRes.stream) {
          try { extRes.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
        }
        window.MemoryTabExternalCamera.stopActiveExternalStream();
        return;
      }
      adminCamStream = extRes.stream;
      document.getElementById('admin-cam').srcObject = adminCamStream;
      document.getElementById('admin-cam-btn').innerText = '⏹ Stop camera preview';
      updateCameraZoomPreview();
      applyCameraRotation();
      window.MemoryTabExternalCamera.syncAdminExternalCameraUI();
      return;
    }
    if (window.booth && window.booth.startCamera) {
      try { await window.booth.startCamera(); } catch (e) { /* getUserMedia below reports the error */ }
    }
    if (opToken !== adminCamOpToken || !isAdminOpen || activeAdminTab !== 'printer') return;
    const facing = config.cameraFacing === 'environment' ? 'environment' : 'user';
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false
    });
    if (opToken !== adminCamOpToken || !isAdminOpen || activeAdminTab !== 'printer') {
      try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
      return;
    }
    adminCamStream = stream;
    document.getElementById('admin-cam').srcObject = adminCamStream;
    document.getElementById('admin-cam-btn').innerText = '⏹ Stop camera preview';
    updateCameraZoomPreview();
    applyCameraRotation();
  } catch (e) {
    if (opToken !== adminCamOpToken || !isAdminOpen) return;
    alert("Camera error: " + e.message);
  }
}

function stopAdminCamera() {
  adminCamOpToken++;
  let stopPromise = Promise.resolve();
  if (window.MemoryTabExternalCamera) {
    if (typeof window.MemoryTabExternalCamera.stopCcapiLiveView === 'function') {
      stopPromise = Promise.resolve(window.MemoryTabExternalCamera.stopCcapiLiveView()).catch(() => {});
    }
    if (typeof window.MemoryTabExternalCamera.stopActiveExternalStream === 'function') {
      window.MemoryTabExternalCamera.stopActiveExternalStream();
    }
  }
  if (adminCamStream) {
    adminCamStream.getTracks().forEach(t => t.stop());
    adminCamStream = null;
  }
  stopCameraPreview('admin');
  const adminWrap = document.querySelector('.cam-preview-wrap');
  if (adminWrap) adminWrap.classList.remove('cam-rotate');
  const v = document.getElementById('admin-cam');
  if (v) v.srcObject = null;
  const btn = document.getElementById('admin-cam-btn');
  if (btn) btn.innerText = '📷 Start camera preview';
  return stopPromise;
}

function updateCameraZoomPreview() {
  const el = document.getElementById('cfg-camera-zoom');
  const z = el ? (parseFloat(el.value) || 1) : 1;
  document.getElementById('lbl-camera-zoom').innerText = z.toFixed(1);
  applyVideoZoom(document.getElementById('admin-cam'), z);
}

function stopWebcam() {
  guestCamOpToken++;
  if (typeof cancelCaptureCountdown === 'function') cancelCaptureCountdown();
  if (typeof cancelAllCaptureAudio === 'function') cancelAllCaptureAudio();
  let stopPromise = Promise.resolve();
  if (window.MemoryTabExternalCamera) {
    if (typeof window.MemoryTabExternalCamera.stopCcapiLiveView === 'function') {
      stopPromise = Promise.resolve(window.MemoryTabExternalCamera.stopCcapiLiveView()).catch(() => {});
    }
    if (typeof window.MemoryTabExternalCamera.stopActiveExternalStream === 'function') {
      window.MemoryTabExternalCamera.stopActiveExternalStream();
    }
  }
  if (webcamStream) {
    webcamStream.getTracks().forEach(track => track.stop());
    webcamStream = null;
  }
  stopCameraPreview('capture');
  const wrapper = document.getElementById('capture-video-wrapper');
  if (wrapper) wrapper.classList.remove('cam-live', 'cam-rotate');
  const hint = document.getElementById('camera-placeholder');
  if (hint) hint.querySelector('strong').innerText = 'Warming up the camera…';
  if (countdownEl) {
    countdownEl.classList.remove('active');
    countdownEl.innerText = '';
  }
  return stopPromise;
}

function getShutterSeconds() {
  const raw = isPhoto4RMode()
    ? (config.countdown4r !== undefined ? config.countdown4r : config.countdown)
    : (config.countdownReceipt !== undefined ? config.countdownReceipt : config.countdown);
  const n = parseInt(raw, 10);
  return Number.isFinite(n) ? Math.min(15, Math.max(0, n)) : 5;
}

let captureSessionInFlight = false;
let captureCountdownGeneration = 0;
let captureCountdownTimer = null;
let captureCountdownResolve = null;

function cancelCaptureCountdown() {
  captureCountdownGeneration++;
  if (captureCountdownTimer) {
    clearTimeout(captureCountdownTimer);
    captureCountdownTimer = null;
  }
  if (countdownEl) {
    countdownEl.classList.remove('active');
    countdownEl.innerText = '';
  }
  if (typeof cancelAllCaptureAudio === 'function') cancelAllCaptureAudio();
  if (typeof captureCountdownResolve === 'function') {
    const resolveFn = captureCountdownResolve;
    captureCountdownResolve = null;
    resolveFn({ cancelled: true });
  }
}

// Replace one photo in an already-finished set, then go straight back to print.
async function runSingleRetake() {
  if (captureSessionInFlight) return;
  captureSessionInFlight = true;
  if (typeof unlockCaptureAudio === 'function') unlockCaptureAudio();
  if (typeof cancelAllCaptureAudio === 'function') cancelAllCaptureAudio();
  const index = retakeIndex;
  const count = capturedPhotos.length;
  const startBtn = document.getElementById('start-btn');
  const backBtn = document.getElementById('capture-back-btn');
  const progress = document.getElementById('capture-progress');
  startBtn.disabled = true;
  if (backBtn) backBtn.disabled = false;
  setCaptureLive(true);

  try {
    progress.innerText = 'Photo ' + (index + 1) + ' of ' + count;
    const cdRes = await runCountdown(getShutterSeconds());
    if ((cdRes && cdRes.cancelled) || currentStep !== 'capture' || retakeIndex !== index) return;
    const effSound = typeof getEffectiveCaptureSoundConfig === 'function' ? getEffectiveCaptureSoundConfig() : null;
    triggerFlash();
    if (typeof playCaptureShutter === 'function') playCaptureShutter(effSound);
    else playShutterSound();
    let shot;
    if (window.MemoryTabExternalCamera && window.MemoryTabExternalCamera.isExternalSourceActive()) {
      try {
        const extShot = await window.MemoryTabExternalCamera.capturePhotoboothShot(video);
        shot = extShot && extShot.canvas ? extShot.canvas : captureFrame();
      } catch (extErr) {
        progress.innerText = 'External camera capture failed.';
        alert('External camera error: ' + (extErr && extErr.message ? extErr.message : extErr));
        return;
      }
    } else {
      shot = captureFrame();
    }
    const clip = await captureMotionFrames(MOTION_CLIP_MS);
    if (currentStep !== 'capture' || retakeIndex !== index) return;
    capturedPhotos[index] = shot;
    if (motionFrames && clip) motionFrames[index] = clip;

    progress.innerText = (typeof t === 'function' ? t('capture.retakeUpdated') : 'Updated! Back to your print...');
    await new Promise(r => setTimeout(r, 500));
    if (currentStep !== 'capture' || retakeIndex !== index) return;
    resetRetakeState();
    returnToPrintAfterRetake();
  } finally {
    captureSessionInFlight = false;
    if (currentStep === 'capture' && retakeIndex === index) {
      // Interrupted (e.g. user left mid-retake): restore controls.
      setCaptureLive(false);
      startBtn.disabled = false;
      if (backBtn) backBtn.disabled = false;
    }
  }
}

async function startPhotoSession() {
  if (currentStep !== 'capture') return;
  if (captureSessionInFlight) return;
  if (retakeIndex !== null) { await runSingleRetake(); return; }
  captureSessionInFlight = true;
  if (typeof unlockCaptureAudio === 'function') unlockCaptureAudio();
  if (typeof cancelAllCaptureAudio === 'function') cancelAllCaptureAudio();
  const count = getPhotoCount();
  const startBtn = document.getElementById('start-btn');
  const backBtn = document.getElementById('capture-back-btn');
  const progress = document.getElementById('capture-progress');

  capturedPhotos = [];
  resetSessionAssets();
  motionFrames = [];               // one motion clip per photo slot
  startBtn.disabled = true;
  if (backBtn) backBtn.disabled = false;
  renderCaptureDots(count, 0);
  setCaptureLive(true);

  try {
    for (let i = 0; i < count; i++) {
      if (currentStep !== 'capture') return;
      progress.innerText = `Photo ${i + 1} of ${count}`;
      const cdRes = await runCountdown(getShutterSeconds());
      if ((cdRes && cdRes.cancelled) || currentStep !== 'capture') return; // user left or cancelled mid-countdown
      const effSound = typeof getEffectiveCaptureSoundConfig === 'function' ? getEffectiveCaptureSoundConfig() : null;
      triggerFlash();
      if (typeof playCaptureShutter === 'function') playCaptureShutter(effSound);
      else playShutterSound();
      if (window.MemoryTabExternalCamera && window.MemoryTabExternalCamera.isExternalSourceActive()) {
        try {
          const extShot = await window.MemoryTabExternalCamera.capturePhotoboothShot(video);
          capturedPhotos.push(extShot && extShot.canvas ? extShot.canvas : captureFrame());
        } catch (extErr) {
          capturedPhotos = [];
          resetSessionAssets();
          motionFrames = [];
          renderCaptureDots(count, 0);
          progress.innerText = 'External camera capture failed. Session cleared — tap Start to retry.';
          alert('External camera error: ' + (extErr && extErr.message ? extErr.message : extErr) + '\n\nPartial photos were cleared. Please check the camera and try again.');
          return;
        }
      } else {
        capturedPhotos.push(captureFrame());
      }
      renderCaptureDots(count, i + 1);
      const clip = await captureMotionFrames(MOTION_CLIP_MS);
      if (currentStep !== 'capture') return;
      if (motionFrames) motionFrames.push(clip);
    }

    progress.innerText = 'All done! Preparing your print...';
    await new Promise(r => setTimeout(r, 700));
    if (currentStep !== 'capture') return;
    goToPrintPage();
  } finally {
    captureSessionInFlight = false;
    if (currentStep === 'capture') {
      // Only reached when the session was interrupted before handoff.
      setCaptureLive(false);
      startBtn.disabled = false;
      if (backBtn) backBtn.disabled = false;
    }
  }
}

function runCountdown(seconds) {
  cancelCaptureCountdown();
  return new Promise((resolve) => {
    const gen = captureCountdownGeneration;
    captureCountdownResolve = resolve;
    const finish = (cancelled) => {
      if (gen !== captureCountdownGeneration) return;
      if (captureCountdownTimer) {
        clearTimeout(captureCountdownTimer);
        captureCountdownTimer = null;
      }
      if (countdownEl) {
        countdownEl.classList.remove('active');
        countdownEl.innerText = '';
      }
      captureCountdownResolve = null;
      resolve({ cancelled: !!cancelled });
    };

    const effSound = typeof getEffectiveCaptureSoundConfig === 'function' ? getEffectiveCaptureSoundConfig() : null;
    let count = Math.max(0, parseInt(seconds, 10) || 0);
    if (!countdownEl || count <= 0) {
      if (effSound && effSound.profile !== 'silent' && effSound.voiceEnabled && effSound.voiceSmileEnabled && typeof playVoiceSmileAnnouncement === 'function') {
        playVoiceSmileAnnouncement(effSound, { timeoutMs: 750 }).then(() => finish(currentStep !== 'capture'));
        return;
      }
      finish(currentStep !== 'capture');
      return;
    }

    const showNum = (n) => {
      countdownEl.classList.remove('active');
      countdownEl.innerText = n;
      void countdownEl.offsetWidth;
      countdownEl.classList.add('active');
    };

    const tick = () => {
      if (gen !== captureCountdownGeneration) return;
      if (currentStep !== 'capture') {
        cancelCaptureCountdown();
        return;
      }
      if (count > 0) {
        const current = count;
        const startedAt = Date.now();
        showNum(current);
        count--;
        const cuePromise = typeof playCountdownCue === 'function'
          ? playCountdownCue(current, effSound, { timeoutMs: 1800, fallbackBeep: true })
          : Promise.resolve(playBeepSound(current === 1));
        Promise.resolve(cuePromise).then((res) => {
          if (gen !== captureCountdownGeneration) return;
          if (currentStep !== 'capture') {
            cancelCaptureCountdown();
            return;
          }
          const playedRealVoice = res && (res.method === 'voice-buffer' || res.method === 'voice-html');
          const elapsed = Date.now() - startedAt;
          const waitMs = playedRealVoice ? Math.max(360, 1000 - elapsed) : Math.max(0, 1000 - elapsed);
          captureCountdownTimer = setTimeout(tick, waitMs);
        });
      } else {
        if (countdownEl) {
          countdownEl.classList.remove('active');
          countdownEl.innerText = '';
        }
        const hasAnn = effSound && effSound.profile !== 'silent' && effSound.voiceEnabled &&
          (effSound.voiceFinalAnnouncement ? effSound.voiceFinalAnnouncement !== 'none' : !!effSound.voiceSmileEnabled);
        if (hasAnn && typeof playVoiceSmileAnnouncement === 'function') {
          playVoiceSmileAnnouncement(effSound, { timeoutMs: 2600 }).then(() => {
            if (gen !== captureCountdownGeneration) return;
            finish(currentStep !== 'capture');
          });
        } else {
          finish(false);
        }
      }
    };
    tick();
  });
}

function triggerFlash() {
  flashEl.classList.add('active');
  setTimeout(() => {
    flashEl.classList.remove('active');
  }, 120);
}

// the 4:3 area of the camera picture that is kept: centred, cropped (never squeezed), then zoomed in
function getCameraCrop(vw, vh, zoom) {
  const aspect = 4 / 3;
  let sw, sh;
  if (vw / vh > aspect) { sh = vh; sw = vh * aspect; } else { sw = vw; sh = vw / aspect; }
  const z = Math.max(1, zoom || 1);
  sw /= z;
  sh /= z;
  return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh };
}

function captureFrame() {
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = 960;
  tempCanvas.height = 720;
  drawCameraFrameToContext(tempCanvas.getContext('2d'), tempCanvas.width, tempCanvas.height, video, softZoom());
  return tempCanvas;
}

function savePhotoToDevice() {
  // always save the colour version, even when the guest chose a B&W print
  const colorCanvas = paintStripWithPhotos(capturedPhotos);
  downloadDataUrl(colorCanvas.toDataURL('image/png'), `photobooth-color-${Date.now()}.png`);
}

/* =========================================================
   ANIMATED GIF + THREE-FILE DIGITAL GALLERY
   ========================================================= */

// Clear anything tied to the previous guest's photos. Pass true to keep the
// (already flipped) motion clips when mirrorPhotos() changes the strip.
function resetSessionAssets(keepMotion) {
  sessionAssetsPromise = null;
  sessionVaultPromise = null;
  if (!keepMotion) motionFrames = null;
  currentSessionId = null;
}

// Records REAL movement by sampling the live camera for a short moment after
// each photo. No MediaRecorder needed, so it works on iPad browsers.
async function captureMotionFrames(durationMs) {
  if (!webcamStream || !video || video.readyState < 2) return null;
  const frames = [];
  const frameCount = Math.max(1, Math.round(durationMs / GIF_FRAME_DELAY_MS));
  for (let i = 0; i < frameCount; i++) {
    if (currentStep !== 'capture') return null;
    const frame = document.createElement('canvas');
    frame.width = GIF_WIDTH;
    frame.height = Math.round(GIF_WIDTH * 3 / 4);
    drawCameraFrameToContext(frame.getContext('2d'), frame.width, frame.height, video, softZoom());
    frames.push({ canvas: frame, delay: GIF_FRAME_DELAY_MS });
    if (i < frameCount - 1) await new Promise(resolve => setTimeout(resolve, GIF_FRAME_DELAY_MS));
  }
  return frames.length ? frames : null;
}

function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function saveGifToDevice() {
  const btn = document.getElementById('save-gif-btn');
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  const oldLabel = btn.innerText;
  btn.innerText = 'Preparing GIF…';
  try {
    const assets = await buildSessionAssets();
    downloadDataUrl(assets.gifDataUrl, `photobooth-${Date.now()}.gif`);
  } catch (e) {
    console.error('Could not build the GIF:', e);
    if (typeof showToast === 'function') showToast('The GIF could not be prepared on this device.');
  } finally {
    btn.innerText = oldLabel || '🎞️ Save GIF';
    btn.disabled = false;
  }
}

function getGalleryBaseUrl() {
  return (config.galleryUrl || '').trim().replace(/\/+$/, '');
}

function isDigitalCopyConfigured() {
  return config.digitalCopyEnabled !== false && !!getGalleryBaseUrl();
}

function buildGalleryUrl(session) {
  return getGalleryBaseUrl() + '?session=' + encodeURIComponent(session);
}

function makeSessionId() {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return 'M' + Date.now().toString(36).toUpperCase() + '-' + random;
}

function bytesToDataUrl(bytes, mime) {
  let binary = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

// Compose a full colour print with the supplied photos, using whichever layout
// the guest chose (thermal strip or one of the 4R layouts).
function paintStripWithPhotos(photos) {
  const strip = document.createElement('canvas');
  const filtered = typeof getFilteredPhotos === 'function' ? getFilteredPhotos(photos) : photos;
  if (typeof isPhoto4RMode === 'function' && isPhoto4RMode()) {
    render4RPhoto(strip, filtered, config.photo4rStyle, 'color', guest4RText);
  } else {
    paintLayout(strip, selectedLayout, filtered, false);
  }
  return strip;
}

// Keep GIF frames small enough to encode quickly on an iPad (4R is 1200x1800).
function fitGifFrame(source) {
  if (source.width <= GIF_WIDTH) return source;
  const c = document.createElement('canvas');
  c.width = GIF_WIDTH;
  c.height = Math.max(1, Math.round(source.height * GIF_WIDTH / source.width));
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  return c;
}

function renderLayoutFrame(photoCanvas, photos) {
  const list = (photos && photos.length) ? photos.slice() : [];
  if (list.length) list[list.length - 1] = photoCanvas;
  else list.push(photoCanvas);
  return paintStripWithPhotos(list);
}

// One animated frame: EVERY photo slot shows its own motion clip at the same
// point in time, so the whole layout moves instead of just the last photo.
function createLayoutMotionFrames(clipsBySlot, photos) {
  if (!clipsBySlot || !clipsBySlot.length) return null;
  if (!clipsBySlot.some(c => c && c.length)) return null;
  const frameCount = Math.max(...clipsBySlot.map(c => (c && c.length) || 0));
  const frames = [];
  for (let t = 0; t < frameCount; t++) {
    const list = (photos && photos.length) ? photos.slice() : [];
    clipsBySlot.forEach((clip, slot) => {
      if (!clip || !clip.length || slot >= list.length) return; // no clip for this slot -> keep its still
      list[slot] = clip[Math.min(t, clip.length - 1)].canvas;
    });
    frames.push({ canvas: fitGifFrame(paintStripWithPhotos(list)), delay: GIF_FRAME_DELAY_MS });
  }
  return frames;
}

// Fallback if the camera clip is unavailable: a still of the finished strip.
function createStaticPhotoFrames(photos, fallbackCanvas) {
  const source = (photos && photos.length) ? photos[photos.length - 1] : fallbackCanvas;
  return [{ canvas: fitGifFrame(renderLayoutFrame(source, photos)), delay: 600 }];
}

// Memoised so the iPad only builds the GIF/B&W/colour versions once per session.
function buildSessionAssets() {
  if (!sessionAssetsPromise) {
    sessionAssetsPromise = (async () => {
      const colorCanvas = paintStripWithPhotos(capturedPhotos);
      const bwCanvas = document.createElement('canvas');
      drawThermalPreview(colorCanvas, bwCanvas, currentPrintSettings());
      const gifFrames = createLayoutMotionFrames(motionFrames, capturedPhotos)
        || createStaticPhotoFrames(capturedPhotos, colorCanvas);
      const gifBytes = encodeGIF(gifFrames, { colors: 256 });
      return {
        colorDataUrl: colorCanvas.toDataURL('image/jpeg', 0.85),
        bwDataUrl: bwCanvas.toDataURL('image/png'),
        gifBytes: gifBytes,
        gifDataUrl: bytesToDataUrl(gifBytes, 'image/gif')
      };
    })();
  }
  return sessionAssetsPromise;
}

async function uploadAsset(session, kind, filename, dataUrl) {
  const params = new URLSearchParams();
  params.append('action', 'upload');
  params.append('session', session);
  params.append('kind', kind);
  params.append('filename', filename);
  params.append('fileData', dataUrl);

  try {
    const response = await fetch(getGalleryBaseUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: params.toString()
    });
    try { return await response.json(); } catch (e) { return null; }
  } catch (e) {
    // Apps Script often omits CORS headers; the POST still reaches the script.
    console.warn('Upload response was not readable; assuming the file was sent.', e);
    return null;
  }
}

function archiveCurrentSessionToVault(uploadStatus, galleryUrl, lastError) {
  if (!capturedPhotos.length || typeof window.savePhotoSessionToVault !== 'function') {
    return Promise.resolve(null);
  }
  if (!currentSessionId) currentSessionId = makeSessionId();
  const sid = currentSessionId;
  if (!sessionVaultPromise) {
    sessionVaultPromise = (async () => {
      const assets = await buildSessionAssets();
      return window.savePhotoSessionToVault({
        sessionId: sid,
        assets,
        uploadStatus: uploadStatus || 'local',
        galleryUrl: galleryUrl || '',
        lastError: lastError || ''
      });
    })().catch(err => {
      console.warn('Could not save session to local photo vault:', err);
      sessionVaultPromise = null;
      return null;
    });
  } else if (uploadStatus && typeof window.updatePhotoVaultStatus === 'function') {
    return sessionVaultPromise.then(() =>
      window.updatePhotoVaultStatus(sid, {
        uploadStatus,
        galleryUrl: galleryUrl !== undefined ? galleryUrl : '',
        lastError: lastError || ''
      })
    );
  }
  return sessionVaultPromise;
}

async function uploadSessionAssets(session) {
  try {
    const assets = await buildSessionAssets();
    await archiveCurrentSessionToVault('queued', buildGalleryUrl(session));
    if (navigator.onLine === false) {
      await queueSessionForLater(session, assets);
      deliveryState = 'queued';
      currentDownloadUrl = buildGalleryUrl(session);
      if (typeof window.updatePhotoVaultStatus === 'function') {
        await window.updatePhotoVaultStatus(session, { uploadStatus: 'queued', galleryUrl: currentDownloadUrl });
      }
      return;
    }
    const files = [
      ['color', `${session}-color.jpg`, assets.colorDataUrl],
      ['bw', `${session}-bw.png`, assets.bwDataUrl],
      ['gif', `${session}-gif.gif`, assets.gifDataUrl]
    ];
    let lastResult = null;
    for (const [kind, filename, dataUrl] of files) {
      if (navigator.onLine === false) {
        await queueSessionForLater(session, assets);
        deliveryState = 'queued';
        currentDownloadUrl = buildGalleryUrl(session);
        if (typeof window.updatePhotoVaultStatus === 'function') {
          await window.updatePhotoVaultStatus(session, { uploadStatus: 'queued', galleryUrl: currentDownloadUrl });
        }
        return;
      }
      lastResult = await uploadAsset(session, kind, filename, dataUrl);
      if (lastResult && lastResult.status === 'error') console.warn('Upload error:', lastResult.message);
    }
    currentDownloadUrl = (lastResult && lastResult.viewUrl) || buildGalleryUrl(session);
    deliveryState = 'ok';
    if (typeof window.updatePhotoVaultStatus === 'function') {
      await window.updatePhotoVaultStatus(session, {
        uploadStatus: 'uploaded',
        galleryUrl: currentDownloadUrl,
        lastError: ''
      });
    }
  } catch (e) {
    console.error('Digital copy upload failed:', e);
    deliveryState = 'failed';
    currentDownloadUrl = null;   // never send guests to an unrelated folder
    if (typeof window.updatePhotoVaultStatus === 'function') {
      await window.updatePhotoVaultStatus(session, {
        uploadStatus: 'failed',
        lastError: e && e.message ? e.message : 'Upload failed'
      });
    }
  }
}

function displayPostPrintQR() {
  qrcodeDisplayTarget.innerHTML = "";
  const offlineBox = document.getElementById('qr-offline');
  const intro = document.getElementById('qr-intro');
  const pill = document.getElementById('qr-status-pill');
  if (pill) pill.hidden = true;

  // No configured storage, no internet, or a failed upload: offer the
  // on-device copies instead of a QR code that leads nowhere.
  if (!currentDownloadUrl) {
    postPrintQrContainer.classList.remove('active');
    if (offlineBox) offlineBox.hidden = false;
    const titleEl = document.getElementById('qr-offline-title');
    const textEl = document.getElementById('qr-offline-text');
    let title = '⚠️ Digital copy unavailable';
    let text = 'Your photos are safely saved on this device. Save extra copies below before you go.';
    if (deliveryState === 'off' || !isDigitalCopyConfigured()) {
      title = '💾 Saved on this device';
      text = 'All photos (Color, B&W, and GIF) are safely archived in the host Vault. Save copies below before you go.';
    } else if (deliveryState === 'offline' || navigator.onLine === false) {
      title = '📴 No internet connection';
      text = 'Your Color, B&W, and GIF files are safely saved on this device. Save copies below before you go.';
    }
    if (titleEl) titleEl.innerText = title;
    if (textEl) textEl.innerText = text;
    if (intro) intro.innerText = text;
    return;
  }

  if (offlineBox) offlineBox.hidden = true;
  if (pill) {
    const queued = deliveryState === 'queued';
    pill.hidden = !queued;
    pill.textContent = queued ? 'Saved offline · Queued to upload automatically once back online.' : '';
  }
  if (intro && typeof t === 'function') intro.innerText = t('qr.intro');
  try {
    const qr = qrcode(0, 'L');
    qr.addData(currentDownloadUrl);
    qr.make();
    const qrImgTag = qr.createImgTag(7, 4);
    qrcodeDisplayTarget.innerHTML = qrImgTag;
    postPrintQrContainer.classList.add('active');
  } catch (err) {
    qrcodeDisplayTarget.innerText = currentDownloadUrl;
    postPrintQrContainer.classList.add('active');
  }
}

function ensureUploadStarted() {
  if (!uploadPromise) {
    if (!currentSessionId) currentSessionId = makeSessionId();
    // No link configured: keep everything on this device in the Photo Vault and skip remote upload.
    if (!isDigitalCopyConfigured()) {
      deliveryState = 'off';
      currentDownloadUrl = null;
      uploadPromise = archiveCurrentSessionToVault('local', '');
      return uploadPromise;
    }
    // Offline: show QR right away, queue the 3 files in IndexedDB, and archive in Photo Vault.
    if (navigator.onLine === false) {
      deliveryState = 'queued';
      currentDownloadUrl = buildGalleryUrl(currentSessionId);
      uploadPromise = queueSessionForLater(currentSessionId)
        .then(() => archiveCurrentSessionToVault('queued', currentDownloadUrl))
        .catch(err => {
          console.error('Could not keep the photos for later upload:', err);
          deliveryState = 'failed';
          currentDownloadUrl = null;
          return archiveCurrentSessionToVault('failed', '', err && err.message ? err.message : '');
        });
      return uploadPromise;
    }
    deliveryState = 'ok';
    // The QR is valid straight away; the gallery shows "still uploading" until all files land.
    currentDownloadUrl = buildGalleryUrl(currentSessionId);
    uploadPromise = uploadSessionAssets(currentSessionId);
  }
  return uploadPromise;
}

/* ---------- Offline upload queue ----------
   Photos taken while the booth has no internet are kept in IndexedDB and sent
   to the gallery when it comes back online. The gallery link on the QR works
   straight away and shows "still uploading" until the files arrive. */
const UPLOAD_QUEUE_DB = 'memorytab-upload-queue';
let uploadQueueBusy = false;

function openUploadQueueDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(UPLOAD_QUEUE_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('queue', { keyPath: 'session' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function uploadQueueWrite(fn) {
  return openUploadQueueDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('queue', 'readwrite');
    fn(tx.objectStore('queue'));
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}

function uploadQueueAll() {
  return openUploadQueueDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('queue', 'readonly');
    const req = tx.objectStore('queue').getAll();
    tx.oncomplete = () => { db.close(); resolve(req.result || []); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}

async function queueSessionForLater(session, prebuiltAssets) {
  const assets = prebuiltAssets || await buildSessionAssets();
  const activeId = (typeof config !== 'undefined' && config && config.activeEventPresetId)
    ? String(config.activeEventPresetId).trim()
    : '';
  const evName = (typeof config !== 'undefined' && config)
    ? (String(config.printEventName || config.eventTitle || 'Memory Tab').trim())
    : 'Memory Tab';
  const evSlug = evName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'memory-tab';
  await uploadQueueWrite(store => store.put({
    session,
    eventId: activeId,
    eventName: evName,
    eventSlug: evSlug,
    createdAt: Date.now(),
    files: [
      { kind: 'color', filename: `${session}-color.jpg`, dataUrl: assets.colorDataUrl },
      { kind: 'bw', filename: `${session}-bw.png`, dataUrl: assets.bwDataUrl },
      { kind: 'gif', filename: `${session}-gif.gif`, dataUrl: assets.gifDataUrl }
    ]
  }));
}

async function flushUploadQueue() {
  if (uploadQueueBusy || navigator.onLine === false || !isDigitalCopyConfigured()) {
    return { synced: 0, remaining: 0 };
  }
  uploadQueueBusy = true;
  let synced = 0;
  let remaining = 0;
  try {
    const items = await uploadQueueAll();
    remaining = items.length;
    for (const item of items) {
      if (navigator.onLine === false) break;
      let ok = true;
      for (const f of item.files) {
        const result = await uploadAsset(item.session, f.kind, f.filename, f.dataUrl);
        if (result && result.status === 'error') ok = false;
      }
      if (ok) {
        await uploadQueueWrite(store => store.delete(item.session));
        synced++;
        remaining--;
        if (typeof window.updatePhotoVaultStatus === 'function') {
          await window.updatePhotoVaultStatus(item.session, {
            uploadStatus: 'uploaded',
            galleryUrl: buildGalleryUrl(item.session),
            lastError: ''
          });
        }
        if (currentSessionId === item.session && currentStep === 'qr') {
          deliveryState = 'ok';
          const pill = document.getElementById('qr-status-pill');
          if (pill) pill.hidden = true;
        }
      }
    }
  } catch (err) {
    console.warn('Upload queue paused:', err);
  } finally {
    uploadQueueBusy = false;
    if (typeof window.renderPhotoVaultAdmin === 'function' && isAdminOpen) {
      const vaultCard = document.getElementById('photo-vault-card');
      if (vaultCard && !vaultCard.hidden) window.renderPhotoVaultAdmin();
    }
  }
  return { synced, remaining };
}

// Let the host know when the booth gains or loses internet, without blocking anything.
function updateConnectivityNotice() {
  if (navigator.onLine === false) {
    showToast('Offline: photos save automatically to Saved Photos, and QR links queue until online.');
  } else if (isDigitalCopyConfigured()) {
    showToast('Back online: syncing queued digital copies.');
  }
  if (typeof window.renderPhotoVaultAdmin === 'function' && isAdminOpen) {
    const vaultCard = document.getElementById('photo-vault-card');
    if (vaultCard && !vaultCard.hidden) window.renderPhotoVaultAdmin();
  }
  if (typeof refreshPwaStatusUi === 'function') refreshPwaStatusUi();
}
window.addEventListener('offline', updateConnectivityNotice);
window.addEventListener('online', updateConnectivityNotice);
window.addEventListener('online', flushUploadQueue);
setTimeout(flushUploadQueue, 4000);
setInterval(flushUploadQueue, 60000);

// one place to show / hide the notice box (also makes room for it on small screens)
function setPrintNotice(text) {
  const box = document.getElementById('print-error-box');
  if (text) {
    document.getElementById('print-error-text').innerText = text;
    box.style.display = 'block';
  } else {
    box.style.display = 'none';
  }
  pagePrint.classList.toggle('has-notice', !!text);
}

function setPrintButtonsBusy(busy) {
  printBtn.disabled = busy;
  retakeBtn.disabled = busy;
  document.querySelectorAll('.photo-thumb').forEach(b => { b.disabled = busy; });
  saveDeviceBtn.disabled = busy;
  const sharePrintBtn = document.getElementById('share-print-btn');
  if (sharePrintBtn) sharePrintBtn.disabled = busy;
  const saveGifBtn = document.getElementById('save-gif-btn');
  if (saveGifBtn) saveGifBtn.disabled = busy;
  document.getElementById('mirror-btn').disabled = busy;
  document.querySelectorAll('.guest-sticker-btn, .gs-tool-btn, .guest-filter-btn').forEach(b => { b.disabled = busy; });
  const brightSlider = document.getElementById('guest-bright-slider');
  if (brightSlider) brightSlider.disabled = busy;
}

/* ---------- Post-Capture Photo Filter & Brightness Polish ---------- */
const GUEST_PHOTO_FILTERS = [
  { id: 'original',   name: 'Original',     brightness: 1.00, contrast: 1.00, saturate: 1.00, sepia: 0.00, grayscale: 0, hueDeg:  0, overlay: null },
  { id: 'softglow',   name: 'Soft Glow',    brightness: 1.09, contrast: 0.95, saturate: 1.06, sepia: 0.00, grayscale: 0, hueDeg:  0, overlay: [255, 244, 236, 0.10] },
  { id: 'korean',     name: 'K-Studio',     brightness: 1.10, contrast: 1.04, saturate: 0.86, sepia: 0.00, grayscale: 0, hueDeg:  0, overlay: [245, 248, 255, 0.08] },
  { id: 'warm',       name: 'Warm Golden',  brightness: 1.04, contrast: 1.02, saturate: 1.18, sepia: 0.18, grayscale: 0, hueDeg:  0, overlay: [255, 175,  90, 0.08] },
  { id: 'peach',      name: 'Peach Pop',    brightness: 1.06, contrast: 0.98, saturate: 1.22, sepia: 0.00, grayscale: 0, hueDeg: -6, overlay: [255, 160, 150, 0.09] },
  { id: 'cool',       name: 'Cool Crisp',   brightness: 1.03, contrast: 1.06, saturate: 0.94, sepia: 0.00, grayscale: 0, hueDeg:  6, overlay: [130, 190, 255, 0.08] },
  { id: 'vintage',    name: 'Vintage Film', brightness: 1.03, contrast: 0.92, saturate: 0.88, sepia: 0.30, grayscale: 0, hueDeg:  0, overlay: [235, 205, 155, 0.10] },
  { id: 'disposable', name: 'Disposable',   brightness: 1.02, contrast: 1.18, saturate: 1.12, sepia: 0.12, grayscale: 0, hueDeg:  0, overlay: [180, 220, 170, 0.07] },
  { id: 'bw',         name: 'Crisp B&W',    brightness: 1.03, contrast: 1.12, saturate: 1.00, sepia: 0.00, grayscale: 1, hueDeg:  0, overlay: null },
  { id: 'noir',       name: 'Noir Drama',   brightness: 0.97, contrast: 1.38, saturate: 1.00, sepia: 0.00, grayscale: 1, hueDeg:  0, overlay: null }
];

let guestPhotoFilter = 'original';
let guestPhotoBrightness = 0; // -25 .. +35
let filteredPhotoCache = new WeakMap();
let _ctxFilterSupport = null;
let _filterRafId = 0;

function supportsCtxFilter() {
  if (_ctxFilterSupport !== null) return _ctxFilterSupport;
  try {
    const c = document.createElement('canvas');
    c.width = 2; c.height = 2;
    const x = c.getContext('2d');
    if (!x || !('filter' in x)) { _ctxFilterSupport = false; return false; }
    x.filter = 'grayscale(1)';
    x.fillStyle = '#ff0000';
    x.fillRect(0, 0, 2, 2);
    const d = x.getImageData(0, 0, 1, 1).data;
    _ctxFilterSupport = (d[0] === d[1] && d[1] === d[2] && d[0] < 200);
  } catch (_) {
    _ctxFilterSupport = false;
  }
  return _ctxFilterSupport;
}

function activeGuestFilterPreset() {
  return GUEST_PHOTO_FILTERS.find(f => f.id === guestPhotoFilter) || GUEST_PHOTO_FILTERS[0];
}

function applyFilterPresetToCanvas(src, preset, brightOffset, outW, outH) {
  const w = outW || src.width || 960;
  const h = outH || src.height || 720;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  const userBright = Math.max(0.55, Math.min(1.55, 1 + (brightOffset || 0) / 100));
  const totalBright = (preset.brightness || 1) * userBright;

  if (supportsCtxFilter()) {
    const parts = [];
    if (preset.grayscale) parts.push(`grayscale(${preset.grayscale})`);
    if (preset.sepia) parts.push(`sepia(${preset.sepia})`);
    if (preset.saturate !== 1) parts.push(`saturate(${preset.saturate})`);
    if (preset.contrast !== 1) parts.push(`contrast(${preset.contrast})`);
    if (preset.hueDeg) parts.push(`hue-rotate(${preset.hueDeg}deg)`);
    if (Math.abs(totalBright - 1) > 0.005) parts.push(`brightness(${totalBright.toFixed(3)})`);
    ctx.save();
    ctx.filter = parts.length ? parts.join(' ') : 'none';
    ctx.drawImage(src, 0, 0, w, h);
    ctx.restore();
    if (preset.overlay) {
      const [or, og, ob, oa] = preset.overlay;
      ctx.save();
      ctx.fillStyle = `rgba(${or},${og},${ob},${oa})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    return out;
  }

  // Pixel fallback for iPadOS / WebKit environments where ctx.filter is disabled
  ctx.drawImage(src, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const sat = preset.saturate != null ? preset.saturate : 1;
  const con = preset.contrast != null ? preset.contrast : 1;
  const sep = preset.sepia || 0;
  const gray = preset.grayscale || 0;
  const hueShift = (preset.hueDeg || 0) * 0.5;
  const ov = preset.overlay;
  const ovA = ov ? ov[3] : 0;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * totalBright;
    let g = d[i + 1] * totalBright;
    let b = d[i + 2] * totalBright;

    if (con !== 1) {
      r = (r - 128) * con + 128;
      g = (g - 128) * con + 128;
      b = (b - 128) * con + 128;
    }
    if (gray >= 1) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = lum;
    } else if (sat !== 1) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * sat;
      g = lum + (g - lum) * sat;
      b = lum + (b - lum) * sat;
    }
    if (sep > 0) {
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = r * (1 - sep) + sr * sep;
      g = g * (1 - sep) + sg * sep;
      b = b * (1 - sep) + sb * sep;
    }
    if (hueShift !== 0) {
      r -= hueShift;
      b += hueShift;
    }
    if (ovA > 0) {
      r = r * (1 - ovA) + ov[0] * ovA;
      g = g * (1 - ovA) + ov[1] * ovA;
      b = b * (1 - ovA) + ov[2] * ovA;
    }
    d[i] = r < 0 ? 0 : (r > 255 ? 255 : r);
    d[i + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
    d[i + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

function getFilteredPhotoCanvas(src) {
  if (!src) return src;
  if (guestPhotoFilter === 'original' && guestPhotoBrightness === 0) return src;
  const key = `${guestPhotoFilter}:${guestPhotoBrightness}`;
  const cached = filteredPhotoCache.get(src);
  if (cached && cached.key === key) return cached.canvas;
  const result = applyFilterPresetToCanvas(src, activeGuestFilterPreset(), guestPhotoBrightness);
  filteredPhotoCache.set(src, { key, canvas: result });
  return result;
}

function getFilteredPhotos(list) {
  if (!list || !list.length) return list;
  if (guestPhotoFilter === 'original' && guestPhotoBrightness === 0) return list;
  return list.map(p => getFilteredPhotoCanvas(p));
}

function syncGuestFilterUI() {
  const preset = activeGuestFilterPreset();
  const activeEl = document.getElementById('guest-filter-active-name');
  if (activeEl) activeEl.textContent = preset.name;
  const slider = document.getElementById('guest-bright-slider');
  if (slider) slider.value = String(guestPhotoBrightness);
  const valEl = document.getElementById('guest-bright-val');
  if (valEl) valEl.textContent = (guestPhotoBrightness > 0 ? '+' : '') + guestPhotoBrightness + '%';
  const resetBtn = document.getElementById('guest-filter-reset-btn');
  if (resetBtn) resetBtn.hidden = (guestPhotoFilter === 'original' && guestPhotoBrightness === 0);
  document.querySelectorAll('#guest-filter-tray .guest-filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filterId === guestPhotoFilter);
  });
}

function buildGuestFilterTray() {
  const row = document.getElementById('guest-filter-row');
  const tray = document.getElementById('guest-filter-tray');
  if (!row || !tray) return;
  const sample = (capturedPhotos && capturedPhotos[0]) || null;
  tray.innerHTML = '';

  GUEST_PHOTO_FILTERS.forEach(preset => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'guest-filter-btn' + (preset.id === guestPhotoFilter ? ' active' : '');
    btn.dataset.filterId = preset.id;
    btn.title = preset.name;
    btn.setAttribute('aria-label', 'Filter: ' + preset.name);
    btn.onclick = () => setGuestPhotoFilter(preset.id);

    let thumb;
    if (sample) {
      thumb = applyFilterPresetToCanvas(sample, preset, 0, 128, 96);
    } else {
      thumb = document.createElement('canvas');
      thumb.width = 128; thumb.height = 96;
      const tc = thumb.getContext('2d');
      tc.fillStyle = '#d8d4e2';
      tc.fillRect(0, 0, 128, 96);
    }

    const label = document.createElement('span');
    label.className = 'guest-filter-name';
    label.textContent = preset.name;

    btn.append(thumb, label);
    tray.appendChild(btn);
  });

  syncGuestFilterUI();
}

function scheduleFilterRender(refreshThumbs) {
  if (_filterRafId) cancelAnimationFrame(_filterRafId);
  _filterRafId = requestAnimationFrame(() => {
    _filterRafId = 0;
    renderCanvas();
    if (refreshThumbs) renderPrintThumbs();
  });
}

function setGuestPhotoFilter(id) {
  if (printBtn && printBtn.disabled) return;
  if (!GUEST_PHOTO_FILTERS.some(f => f.id === id)) return;
  guestPhotoFilter = id;
  resetSessionAssets(true);
  syncGuestFilterUI();
  scheduleFilterRender(true);
}

function setGuestBrightness(val) {
  if (printBtn && printBtn.disabled) return;
  const n = Math.max(-25, Math.min(35, parseInt(val, 10) || 0));
  guestPhotoBrightness = n;
  resetSessionAssets(true);
  syncGuestFilterUI();
  scheduleFilterRender(false);
}

function resetGuestPhotoPolish(silent) {
  guestPhotoFilter = 'original';
  guestPhotoBrightness = 0;
  filteredPhotoCache = new WeakMap();
  syncGuestFilterUI();
  if (!silent) {
    resetSessionAssets(true);
    renderCanvas();
    renderPrintThumbs();
  }
}

/* ---------- Guest Sticker Stamp Bar ---------- */
let guestStickers = [];
let selectedGuestStickerId = null;

function isGuestStickersAllowed() {
  return true;
}

function guestStickerChoices() {
  const choices = [];
  const customMap = (config && config.customStickerImages4R) || {};
  Object.keys(customMap).forEach(key => {
    if (customMap[key]) choices.push({ kind: 'image', key, label: 'Event sticker' });
  });
  if (typeof BUILDER_STICKERS !== 'undefined') {
    const curatedKeys = [
      'heart', 'star', 'sparkle', 'crown', 'bow', 'flower', 'burst',
      'em-spark', 'em-heart', 'em-kiss', 'em-cam', 'em-party',
      'em-conf', 'em-cool', 'em-cherry', 'em-butter', 'em-daisy',
      'em-crown', 'em-ribbon', 'em-disco'
    ];
    curatedKeys.forEach(k => {
      const def = BUILDER_STICKERS.find(s => s.key === k);
      if (def) choices.push(def);
    });
  }
  return choices;
}

function buildGuestStickerTray() {
  const row = document.getElementById('guest-sticker-row');
  const tray = document.getElementById('guest-sticker-tray');
  if (!row || !tray) return;
  const allowed = isGuestStickersAllowed();
  row.hidden = !allowed;
  if (!allowed) return;

  tray.innerHTML = '';
  guestStickerChoices().forEach(def => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'guest-sticker-btn';
    btn.title = def.label || 'Add sticker';
    btn.setAttribute('aria-label', def.label || 'Add sticker');
    btn.onclick = () => addGuestSticker(def);

    if (def.kind === 'image') {
      const img = document.createElement('img');
      img.src = config.customStickerImages4R[def.key];
      img.alt = def.label || 'Sticker';
      btn.appendChild(img);
    } else if (def.kind === 'emoji') {
      const em = document.createElement('span');
      em.className = 'gs-emoji';
      em.textContent = def.emoji || '✨';
      btn.appendChild(em);
    } else if (typeof drawVectorSticker === 'function') {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      drawVectorSticker(c.getContext('2d'), def.key, 64, 64, def.defaultColor || '#ff4f8b');
      btn.appendChild(c);
    }
    tray.appendChild(btn);
  });
  syncGuestStickerButtons();
}

function addGuestSticker(def) {
  if (!isGuestStickersAllowed()) return;
  const n = guestStickers.length;
  const offsets = [
    [0.24, 0.22], [0.76, 0.22], [0.24, 0.78], [0.76, 0.78],
    [0.50, 0.20], [0.50, 0.80], [0.22, 0.50], [0.78, 0.50]
  ];
  const spot = offsets[n % offsets.length];
  const jitterX = ((n % 3) - 1) * 0.03;
  const jitterY = ((Math.floor(n / 3) % 3) - 1) * 0.03;
  const sticker = {
    id: 'gs_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    kind: def.kind || 'vector',
    stickerKey: def.key || 'heart',
    emoji: def.emoji || '',
    color: def.defaultColor || '#ff4f8b',
    nx: Math.max(0.1, Math.min(0.9, spot[0] + jitterX)),
    ny: Math.max(0.1, Math.min(0.9, spot[1] + jitterY)),
    sizeNorm: 0.14,
    rotation: ((n % 2 === 0) ? -10 : 10)
  };
  guestStickers.push(sticker);
  selectedGuestStickerId = sticker.id;
  resetSessionAssets(true);
  renderCanvas();
  renderGuestStickerOverlay();
}

function syncGuestStickerButtons() {
  const tools = document.getElementById('guest-sticker-tools');
  const actions = document.getElementById('guest-sticker-actions');
  if (tools) tools.hidden = !selectedGuestStickerId || !guestStickers.some(s => s.id === selectedGuestStickerId);
  if (actions) actions.hidden = guestStickers.length === 0;
}

function resizeSelectedGuestSticker(factor) {
  const s = guestStickers.find(x => x.id === selectedGuestStickerId);
  if (!s) return;
  s.sizeNorm = Math.max(0.06, Math.min(0.45, s.sizeNorm * factor));
  resetSessionAssets(true);
  renderCanvas();
  renderGuestStickerOverlay();
}

function rotateSelectedGuestSticker(deg) {
  const s = guestStickers.find(x => x.id === selectedGuestStickerId);
  if (!s) return;
  s.rotation = ((s.rotation || 0) + deg) % 360;
  resetSessionAssets(true);
  renderCanvas();
  renderGuestStickerOverlay();
}

function deleteSelectedGuestSticker() {
  if (!selectedGuestStickerId) return;
  guestStickers = guestStickers.filter(x => x.id !== selectedGuestStickerId);
  selectedGuestStickerId = guestStickers.length ? guestStickers[guestStickers.length - 1].id : null;
  resetSessionAssets(true);
  renderCanvas();
  renderGuestStickerOverlay();
}

function undoGuestSticker() {
  if (!guestStickers.length) return;
  const removed = guestStickers.pop();
  if (selectedGuestStickerId === removed.id) {
    selectedGuestStickerId = guestStickers.length ? guestStickers[guestStickers.length - 1].id : null;
  }
  resetSessionAssets(true);
  renderCanvas();
  renderGuestStickerOverlay();
}

function clearGuestStickers(silent) {
  guestStickers = [];
  selectedGuestStickerId = null;
  if (!silent) {
    resetSessionAssets(true);
    renderCanvas();
  }
  renderGuestStickerOverlay();
}

function drawGuestStickersOnCanvas(canvas) {
  if (!canvas || !guestStickers.length || typeof drawCustomStickerItem !== 'function') return;
  const ctx = canvas.getContext('2d');
  const cw = canvas.width || 1200;
  const ch = canvas.height || 1800;
  const minDim = Math.min(cw, ch);
  guestStickers.forEach(s => {
    const size = Math.max(24, Math.round(minDim * (s.sizeNorm || 0.14)));
    drawCustomStickerItem(ctx, {
      kind: s.kind,
      stickerKey: s.stickerKey,
      emoji: s.emoji,
      color: s.color,
      x: (s.nx * cw) - size / 2,
      y: (s.ny * ch) - size / 2,
      w: size,
      h: size,
      rotation: s.rotation || 0,
      opacity: 1
    });
  });
}

function renderGuestStickerOverlay() {
  const overlay = document.getElementById('guest-sticker-overlay');
  const canvas = document.getElementById('booth-strip-canvas');
  syncGuestStickerButtons();
  if (!overlay || !canvas) return;
  overlay.innerHTML = '';
  if (!guestStickers.length || !isGuestStickersAllowed()) return;

  const cw = canvas.width || 1200;
  const ch = canvas.height || 1800;
  const minDim = Math.min(cw, ch);

  guestStickers.forEach(s => {
    const sizePx = minDim * (s.sizeNorm || 0.14);
    const wPct = (sizePx / cw) * 100;
    const hPct = (sizePx / ch) * 100;
    const hit = document.createElement('div');
    hit.className = 'guest-sticker-hitbox' + (s.id === selectedGuestStickerId ? ' selected' : '');
    hit.style.left = (s.nx * 100 - wPct / 2) + '%';
    hit.style.top = (s.ny * 100 - hPct / 2) + '%';
    hit.style.width = wPct + '%';
    hit.style.height = hPct + '%';
    hit.title = 'Drag to move sticker';

    hit.addEventListener('pointerdown', (ev) => {
      if (printBtn && printBtn.disabled) return;
      ev.preventDefault();
      ev.stopPropagation();
      selectedGuestStickerId = s.id;
      syncGuestStickerButtons();
      overlay.querySelectorAll('.guest-sticker-hitbox').forEach(el => {
        el.classList.toggle('selected', el === hit);
      });

      const rect = overlay.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const startX = ev.clientX;
      const startY = ev.clientY;
      const origNx = s.nx;
      const origNy = s.ny;
      let moved = false;

      if (hit.setPointerCapture) {
        try { hit.setPointerCapture(ev.pointerId); } catch (_) {}
      }

      const onMove = (mev) => {
        const dx = (mev.clientX - startX) / rect.width;
        const dy = (mev.clientY - startY) / rect.height;
        if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) moved = true;
        s.nx = Math.max(0.05, Math.min(0.95, origNx + dx));
        s.ny = Math.max(0.05, Math.min(0.95, origNy + dy));
        hit.style.left = (s.nx * 100 - wPct / 2) + '%';
        hit.style.top = (s.ny * 100 - hPct / 2) + '%';
        renderCanvas();
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (moved) {
          resetSessionAssets(true);
          renderCanvas();
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    overlay.appendChild(hit);
  });
  const stripCanvasEl = document.getElementById('booth-strip-canvas');
  if (stripCanvasEl && !stripCanvasEl.dataset.gsBound) {
    stripCanvasEl.dataset.gsBound = '1';
    stripCanvasEl.addEventListener('pointerdown', () => {
      if (selectedGuestStickerId) {
        selectedGuestStickerId = null;
        renderGuestStickerOverlay();
      }
    });
  }
}

// limits: copies per guest + total prints left for the event
function updatePrintLimitUI() {
  const note = document.getElementById('print-limit-note');
  const remaining = printsRemaining();
  const maxNow = maxCopiesNow();

  if (maxNow >= 1 && selectedPrintQty > maxNow) selectedPrintQty = maxNow;
  document.getElementById('print-qty-display').innerText = selectedPrintQty;

  if (remaining === 0) {
    printBtn.disabled = true;
    note.className = 'print-limit-note warn';
    note.innerText = '';
    setPrintNotice("All the prints for this event have been used - but you can still save your photos to your phone!");
  } else if (remaining !== Infinity) {
    note.className = 'print-limit-note' + (remaining <= 5 ? ' warn' : '');
    note.innerText = `Prints left for this event: ${remaining}`;
  } else {
    note.className = 'print-limit-note';
    note.innerText = '';
  }
}

/* ---------- 4R photo + customer colour choice ---------- */
function isPhoto4RMode() {
  return config.printMode === 'photo4r';
}

function setColorMode(mode) {
  selectedColorMode = (mode === 'bw') ? 'bw' : 'color';
  document.querySelectorAll('#color-mode-row .seg').forEach(b => {
    b.classList.toggle('active', b.dataset.color === selectedColorMode);
  });
  renderCanvas();
  renderGuestStickerOverlay();
}

function updatePrintModeUI() {
  const photoMode = isPhoto4RMode();
  const row = document.getElementById('color-mode-row');
  if (row) row.hidden = !photoMode;
  const editor = document.getElementById('text-editor-row');
  if (editor) {
    editor.hidden = !photoMode;
    if (photoMode) writeGuest4RTextInputs();
  }
  const page = photoMode && typeof photo4rPage === 'function' ? photo4rPage(config.photo4rStyle) : null;
  const doubled = photoMode && typeof photo4rIsDoubled === 'function' && photo4rIsDoubled(config.photo4rStyle);
  const label = document.getElementById('print-preview-label');
  if (label) label.innerText = photoMode ? (doubled ? 'YOUR 2 × 6 STRIPS ×2' : 'YOUR 4 × 6 PHOTO') : 'YOUR RECEIPT';
  const btn = document.getElementById('print-btn');
  if (btn) btn.innerText = photoMode ? (doubled ? '🖨️ Print my doubled strips' : '🖨️ Print my 4R photo') : PRINT_LABEL;
  buildGuestStickerTray();
  const pageEl = document.getElementById('page-print');
  if (pageEl) {
    pageEl.classList.toggle('mode-4r', photoMode);
    pageEl.classList.toggle('mode-double', !!doubled);
    pageEl.classList.toggle('mode-2x6', !!(page && page.cls === 'mode-2x6'));
    pageEl.classList.toggle('mode-4r-land', !!(page && page.cls === 'mode-4r-land'));
  }
}

// show/hide the 4R arrangement field while editing settings
function toggle4RSettings() {
  const sel = document.getElementById('cfg-print-mode');
  if (!sel) return;
  const show = sel.value === 'photo4r';
  document.querySelectorAll('.four-r-only').forEach(el => { el.hidden = !show; });
}

// the browser has no API for paper size, so inject the right @page rule before printing
function setPrintPageSize(photoMode) {
  let style = document.getElementById('print-page-size');
  if (!style) {
    style = document.createElement('style');
    style.id = 'print-page-size';
    document.head.appendChild(style);
  }
  if (photoMode && typeof photo4rPage === 'function') {
    const page = photo4rPage(config.photo4rStyle);
    style.textContent = `@media print { @page { size: ${page.pageW}mm ${page.pageH}mm; margin: 0 !important; } }`;
    return page.cls;
  }
  style.textContent = '@media print { @page { size: 80mm auto; margin: 0 !important; } }';
  return 'mode-thermal';
}

function getPhotoPrinterProfile() {
  return (typeof config !== 'undefined' && config.photoPrinterProfile === 'epson_l8050')
    ? 'epson_l8050'
    : 'canon_selphy';
}

function getPhotoPrinterLabel(profile) {
  const p = profile || getPhotoPrinterProfile();
  return p === 'epson_l8050' ? 'Borderless 4 × 6 Printer' : 'Canon SELPHY CP1500';
}

function getEpsonBorderMarginPct() {
  const raw = (typeof config !== 'undefined' && config.epsonBorderMarginPct !== undefined)
    ? Number(config.epsonBorderMarginPct)
    : 0;
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(12, raw));
}

function isAndroidPlatform() {
  return !!(
    (typeof window !== 'undefined' && window.boothNativeInfo && window.boothNativeInfo.platform === 'android') ||
    (typeof window !== 'undefined' && window.booth && typeof window.booth.discoverPhoto4RPrinters === 'function')
  );
}

function syncPhotoPrinterAdminUI() {
  const profile = getPhotoPrinterProfile();
  const isEpson = profile === 'epson_l8050';
  const isAndroid = isAndroidPlatform();
  document.querySelectorAll('.printer-profile-btn[data-printer-profile]').forEach(btn => {
    const active = btn.getAttribute('data-printer-profile') === profile;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const canonGroup = document.getElementById('canon-margin-group');
  const epsonGroup = document.getElementById('epson-margin-group');
  if (canonGroup) canonGroup.hidden = isEpson;
  if (epsonGroup) epsonGroup.hidden = !isEpson;

  const hintEl = document.getElementById('admin-photo-printer-hint');
  if (hintEl) {
    if (isAndroid) {
      hintEl.textContent = isEpson
        ? 'Prints full-bleed borderless 4 × 6 photos over USB-C/OTG or Wi-Fi via Android Print Service (Epson EcoTank L8050, Canon, HP, Brother, Mopria), with Share fallback for printer apps.'
        : 'Colour photos print over USB-C/OTG or Wi-Fi via Android Print Service. Keep the Canon SELPHY CP1500 connected on USB or the same Wi-Fi network.';
    } else {
      hintEl.textContent = isEpson
        ? 'Prints full-bleed borderless 4 × 6 photos to any AirPrint-compatible printer (e.g. Epson EcoTank L8050, Canon PIXMA, HP, Brother) over Wi-Fi, with Share Sheet fallback for printer apps.'
        : 'Colour photos print through Apple AirPrint over Wi-Fi. Keep the Canon SELPHY CP1500 and the iPad on the same Wi-Fi network.';
    }
  }
  const guideEl = document.getElementById('admin-photo-printer-guide');
  if (guideEl) {
    if (isAndroid) {
      guideEl.innerHTML = isEpson
        ? 'First time: tap <b>Scan USB &amp; Wi-Fi 4 × 6 Printers</b> (or <b>Send 4 × 6 Test Print</b>), choose your printer, and select <b>4 × 6 in / 10 × 15 cm Borderless</b>. If needed, tap <b>Share 4 × 6 Test to Printer App</b> (e.g. Epson Smart Panel or Canon PRINT).'
        : 'First time: tap <b>Scan USB &amp; Wi-Fi 4 × 6 Printers</b> or print a colour photo, choose <b>Canon SELPHY CP1500</b> in the Android Print Service dialog, and pick <b>4 × 6 in / 10 × 15 cm</b> paper.';
    } else {
      guideEl.innerHTML = isEpson
        ? 'First time: tap <b>Send 4 × 6 Test Print</b>, select your printer and choose <b>4 × 6 in / 10 × 15 cm Borderless</b>. If AirPrint trims edges or hides the printer on your network, tap <b>Share to Printer App</b> to print straight through your printer&apos;s app (e.g. Epson Smart Panel, Canon PRINT, HP Smart).'
        : 'First time: print a colour photo, choose <b>Canon SELPHY CP1500</b> in the AirPrint sheet and pick <b>4 × 6 in / 10 × 15 cm</b> paper. The app remembers it for later guests.';
    }
  }
}

function setPhotoPrinterProfile(profile) {
  config.photoPrinterProfile = (profile === 'epson_l8050') ? 'epson_l8050' : 'canon_selphy';
  syncPhotoPrinterAdminUI();
  refreshSelphyStatus();
  saveConfig();
  if (typeof showToast === 'function') {
    showToast(`4 × 6 printer set to ${getPhotoPrinterLabel(config.photoPrinterProfile)}.`);
  }
}

// Returns the configured pure-white border (%) that keeps Canon SELPHY dye inside
// the tear-off perforations on 4x6 postcard paper.
function getCanonSafeMarginPct() {
  const raw = (typeof config !== 'undefined' && config.canonSafeMarginPct !== undefined)
    ? Number(config.canonSafeMarginPct)
    : 3.7;
  if (!Number.isFinite(raw)) return 3.7;
  return Math.max(0, Math.min(12, raw));
}

// Formats a 4R canvas symmetrically for Epson L8050 borderless 4x6 (0% = edge-to-edge full bleed).
function makeEpsonBorderlessCanvas(sourceCanvas) {
  if (!sourceCanvas) return sourceCanvas;
  const pct = getEpsonBorderMarginPct();
  if (pct <= 0) return sourceCanvas;
  const w = sourceCanvas.width || 1200;
  const h = sourceCanvas.height || 1800;
  const scale = Math.max(0.5, 1 - (pct * 2) / 100);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const dw = w * scale;
  const dh = h * scale;
  const dx = (w - dw) * 0.5;
  const dy = (h - dh) * 0.5;
  ctx.drawImage(sourceCanvas, 0, 0, w, h, dx, dy, dw, dh);
  return out;
}

// Fits a 4R / 2x6x2 print canvas cleanly inside Canon SELPHY's cuttable 4x6 area:
// - Tear-off tab ends stay pure #ffffff just inside the perforation lines so zero dye bleeds onto cut-off tabs.
// - Compensates for Canon SELPHY's ~1.1% top-to-bottom feed offset (removing the thin white sliver at top
//   while keeping the bottom flush to the perforation).
// - Clean 4-inch edges bleed edge-to-edge when pct <= 5 so the print fills full paper width without distortion.
function makeCanonSafePrintCanvas(sourceCanvas) {
  if (!sourceCanvas) return sourceCanvas;
  const pct = getCanonSafeMarginPct();
  if (pct <= 0) return sourceCanvas;
  const w = sourceCanvas.width || 1200;
  const h = sourceCanvas.height || 1800;
  const botPct = pct;
  const topPct = (pct <= 5) ? Math.max(0, pct - 1.1) : pct;
  const scale = Math.max(0.5, 1 - (topPct + botPct) / 100);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  // Pure white sends zero dye to the SELPHY head over the tear-off perforations.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const dw = w * scale;
  const dh = h * scale;
  const dx = (h >= w) ? (w - dw) * 0.5 : w * (topPct / 100);
  const dy = (h >= w) ? h * (topPct / 100) : (h - dh) * 0.5;

  // For calibrated full-width presets (pct <= 5), fill the 4-inch clean edges edge-to-edge
  // while preserving strict 1:1 aspect ratio and pure white tear-off tab guards.
  if (pct <= 5) {
    const slice = Math.max(2, Math.min(4, Math.floor(Math.min(w, h) * 0.005)));
    if (h >= w) {
      // Portrait 4x6 / 2x6x2: tear-off tabs are top & bottom; left & right bleed full width.
      ctx.drawImage(sourceCanvas, 0, 0, slice, h, 0, dy, dx + 2, dh);
      ctx.drawImage(sourceCanvas, w - slice, 0, slice, h, dx + dw - 2, dy, w - (dx + dw) + 2, dh);
    } else {
      // Landscape 4x6L: tear-off tabs are left & right; top & bottom bleed full height.
      ctx.drawImage(sourceCanvas, 0, 0, w, slice, dx, 0, dw, dy + 2);
      ctx.drawImage(sourceCanvas, 0, h - slice, w, slice, dx, dy + dh - 2, dw, h - (dy + dh) + 2);
    }
  }

  ctx.drawImage(sourceCanvas, 0, 0, w, h, dx, dy, dw, dh);
  return out;
}

function format4RPrintCanvas(sourceCanvas) {
  if (!sourceCanvas) return sourceCanvas;
  return getPhotoPrinterProfile() === 'epson_l8050'
    ? makeEpsonBorderlessCanvas(sourceCanvas)
    : makeCanonSafePrintCanvas(sourceCanvas);
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || '').split(',');
  const header = parts[0] || '';
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const raw = atob(parts[1] || '');
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve) => {
    if (canvas && typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (blob) { resolve(blob); return; }
        resolve(dataUrlToBlob(canvas.toDataURL('image/png')));
      }, 'image/png');
      return;
    }
    resolve(dataUrlToBlob(canvas.toDataURL('image/png')));
  });
}

async function sharePrintCanvasToApp(canvas, opts) {
  if (!canvas) return { ok: false, reason: 'missing' };
  const o = opts || {};
  const profile = getPhotoPrinterProfile();
  const formatted = o.photoMode ? format4RPrintCanvas(canvas) : canvas;
  const filename = o.filename || `memorytab-${profile === 'epson_l8050' ? 'borderless-4x6' : 'print'}-${Date.now()}.png`;
  const title = o.title || `${config.eventTitle || 'Memory Tab'} · 4 × 6 Print`;
  const setFeedback = typeof o.onStatus === 'function' ? o.onStatus : null;

  try {
    const blob = await canvasToPngBlob(formatted);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
      const file = new File([blob], filename, { type: 'image/png' });
      const canShareFiles = !navigator.canShare || navigator.canShare({ files: [file] });
      if (canShareFiles) {
        if (setFeedback) setFeedback('Opening Share Sheet — choose your printer app or Print…', 'var(--text-muted)');
        await navigator.share({ files: [file], title });
        if (setFeedback) setFeedback('Print file shared to your selected printer app.', '#2ed573');
        if (typeof showToast === 'function') showToast('Shared 4 × 6 file to printer app.');
        return { ok: true, method: 'web-share' };
      }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      if (setFeedback) setFeedback('Share sheet closed.', 'var(--text-muted)');
      return { ok: false, reason: 'cancelled' };
    }
  }

  // Fallback when Web Share for files is not available in this WebView/browser: save straight to Photos / Downloads.
  const dataUrl = formatted.toDataURL('image/png');
  if (window.booth && typeof window.booth.saveImage === 'function') {
    try {
      await window.booth.saveImage(dataUrl, filename);
      const msg = 'Saved borderless 4 × 6 PNG to Photos — open your printer app to print.';
      if (setFeedback) setFeedback(msg, '#2ed573');
      if (typeof showToast === 'function') showToast(msg);
      return { ok: true, method: 'native-save' };
    } catch (_) {}
  }
  downloadDataUrl(dataUrl, filename);
  const msg = 'Downloaded borderless 4 × 6 PNG — open it in your printer app to print.';
  if (setFeedback) setFeedback(msg, 'var(--text-muted)');
  if (typeof showToast === 'function') showToast(msg);
  return { ok: true, method: 'download' };
}

function shareCurrentPrintToApp() {
  const canvasBooth = document.getElementById('booth-strip-canvas');
  if (!canvasBooth) return Promise.resolve({ ok: false });
  const photoMode = isPhoto4RMode();
  return sharePrintCanvasToApp(canvasBooth, {
    photoMode,
    title: `${config.eventTitle || 'Memory Tab'} · ${photoMode ? '4 × 6 Photo' : 'Receipt Strip'}`
  });
}

function browserPrint(canvasBooth, photoMode) {
  const printCanvas = photoMode ? format4RPrintCanvas(canvasBooth) : canvasBooth;
  const imgData = printCanvas.toDataURL('image/png');
  const printContainer = document.getElementById('print-image-target');
  const modeClass = setPrintPageSize(!!photoMode);
  const isBorderless = !!(photoMode && getPhotoPrinterProfile() === 'epson_l8050' && getEpsonBorderMarginPct() <= 0);

  // Native app (iOS/Android): print 4R photos via the bridge (AirPrint/Android print).
  // IMPORTANT: thermal receipts must NOT go through AirPrint/image bridge - Vozy/ESC-POS
  // thermal printers need the Bluetooth ESC/POS path (printWithRecovery). Sending a photo
  // to a thermal printer over AirPrint/raw image channel produces gibberish.
  if (photoMode && window.booth && typeof window.booth.print === 'function') {
    const page = (typeof photo4rPage === 'function') ? photo4rPage(config.photo4rStyle) : { pageW: 101.6, pageH: 152.4 };
    return window.booth.print(imgData, page.pageW, page.pageH);
  }

  if (!printContainer) { window.print(); return Promise.resolve(); }
  printContainer.className = modeClass + (isBorderless ? ' is-borderless' : '');
  printContainer.innerHTML = '';
  const printImg = document.createElement('img');
  printImg.alt = '';
  printImg.src = imgData;
  printContainer.appendChild(printImg);
  const waitReady = typeof printImg.decode === 'function'
    ? Promise.race([printImg.decode().catch(() => {}), new Promise(r => setTimeout(r, 350))])
    : new Promise(r => setTimeout(r, 150));
  return waitReady.then(() => {
    window.print();
    return new Promise((resolve) => {
      setTimeout(() => {
        printContainer.innerHTML = '';
        printContainer.className = '';
        resolve();
      }, 500);
    });
  });
}

/* ---------- 4 × 6 AirPrint & Epson L8050 admin helpers ---------- */

function hasAndroid4RPrinterBridge() {
  return !!(window.booth && typeof window.booth.discoverPhoto4RPrinters === 'function');
}

// Tells the host whether AirPrint (iOS) or USB/Wi-Fi 4R Print Service (Android) is available.
function refreshSelphyStatus() {
  const el = document.getElementById('admin-selphy-status');
  const connEl = document.getElementById('admin-photo-printer-conn');
  const androidBox = document.getElementById('android-photo4r-discovery-box');
  if (androidBox) androidBox.hidden = !hasAndroid4RPrinterBridge();
  if (!el) return;
  const native = !!(window.booth && typeof window.booth.print === 'function');
  const label = getPhotoPrinterLabel();
  el.style.color = 'var(--text-muted)';

  if (hasAndroid4RPrinterBridge()) {
    if (connEl) connEl.textContent = 'USB & Wi-Fi (4 × 6 Borderless) · Android Print Service';
    el.innerText = `${label} · Ready for USB or Wi-Fi 4 × 6 color printing.`;
    if (typeof window.booth.getPhoto4RPrinterStatus === 'function') {
      window.booth.getPhoto4RPrinterStatus().then((st) => {
        if (!st || !el) return;
        const saved = st.saved;
        if (saved && saved.name) {
          const modeLabel = saved.type === 'usb' ? 'USB' : (saved.type === 'wifi' ? 'Wi-Fi' : 'Print Service');
          const usbWarn = (saved.type === 'usb' && saved.attached === false) ? ' (cable disconnected)' : '';
          el.style.color = usbWarn ? '#ff4757' : '#2ed573';
          el.innerText = `Saved 4 × 6 (${modeLabel}): ${saved.name}${usbWarn}`;
        } else {
          const usbNote = st.usbAttachedCount > 0 ? ` · ${st.usbAttachedCount} USB printer detected` : '';
          el.style.color = 'var(--text-muted)';
          el.innerText = `${label} · No saved 4 × 6 printer yet${usbNote}.`;
        }
      }).catch(() => {});
    }
    return;
  }

  el.innerText = native
    ? `${label} · AirPrint ready (or use Share to Printer App fallback).`
    : `${label} · Browser print dialog in preview; iPadOS uses AirPrint + Share Sheet.`;
}

async function discoverAndroid4RPrinters() {
  const list = document.getElementById('android-photo4r-list');
  const status = document.getElementById('admin-selphy-status');
  if (!list || !hasAndroid4RPrinterBridge()) return;
  list.innerHTML = '<p class="hint">Scanning USB &amp; Wi-Fi for 4 × 6 color printers…</p>';
  try {
    const res = await window.booth.discoverPhoto4RPrinters();
    const usb = (res && Array.isArray(res.usb)) ? res.usb : [];
    const wifi = (res && Array.isArray(res.wifi)) ? res.wifi : [];
    list.innerHTML = '';

    const addOption = (item, badge) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-secondary';
      btn.style.cssText = 'width:100%; padding:10px; margin-top:6px; text-align:left;';
      btn.textContent = `${badge} ${item.name}`;
      btn.onclick = () => selectAndroid4RPrinter(item);
      list.appendChild(btn);
    };

    usb.forEach((p) => addOption(p, '🔌 [USB]'));
    wifi.forEach((p) => addOption(p, '📶 [Wi-Fi]'));
    addOption({ type: 'system', id: 'android_print_manager', name: 'Android Print Service (choose in print dialog)' }, '🖨️ [System]');

    if (!usb.length && !wifi.length) {
      const note = document.createElement('p');
      note.className = 'hint';
      note.style.marginTop = '6px';
      note.textContent = 'No direct USB or IPP Wi-Fi printers found. Use Android Print Service above or install Mopria / Canon / Epson Print Service.';
      list.appendChild(note);
    }
    if (status) {
      status.style.color = 'var(--text-muted)';
      status.innerText = `Found ${usb.length} USB and ${wifi.length} Wi-Fi 4 × 6 printer(s).`;
    }
  } catch (e) {
    list.innerHTML = '';
    const err = document.createElement('p');
    err.className = 'hint';
    err.textContent = 'Scan failed: ' + (e && e.message ? e.message : 'Printer scan error');
    list.appendChild(err);
  }
}

async function selectAndroid4RPrinter(item) {
  const status = document.getElementById('admin-selphy-status');
  const setStatus = (text, color) => { if (status) { status.style.color = color; status.innerText = text; } };
  if (!window.booth || typeof window.booth.selectPhoto4RPrinter !== 'function') return;
  try {
    setStatus(`Saving ${item.name}…`, 'var(--text-muted)');
    await window.booth.selectPhoto4RPrinter(item);
    refreshSelphyStatus();
    if (typeof showToast === 'function') showToast(`4 × 6 printer saved: ${item.name}`);
  } catch (e) {
    setStatus('Could not select 4 × 6 printer: ' + (e && e.message ? e.message : e), '#ff4757');
  }
}

function build4RTestSheetCanvas() {
  const profile = getPhotoPrinterProfile();
  const isEpson = profile === 'epson_l8050';
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 1800;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#0d0c0b';
  ctx.lineWidth = isEpson ? 8 : 4;
  ctx.strokeRect(isEpson ? 4 : 12, isEpson ? 4 : 12, c.width - (isEpson ? 8 : 24), c.height - (isEpson ? 8 : 24));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0d0c0b';
  ctx.font = "700 62px 'Space Grotesk', sans-serif";
  ctx.fillText((config.eventTitle || 'Memory Tab').slice(0, 24), 600, 300);
  ctx.font = "400 38px 'Space Grotesk', sans-serif";
  const transportLabel = isAndroidPlatform() ? '4 × 6 print test' : '4 × 6 AirPrint test';
  ctx.fillText(isEpson ? `Borderless 4 × 6 · ${transportLabel}` : `Canon SELPHY · ${transportLabel}`, 600, 372);
  const bars = ['#e8341c', '#ffc400', '#2ed573', '#2f93bd', '#7f62d9', '#f0589f'];
  bars.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(120 + i * 160, 500, 160, 240); });
  const grad = ctx.createLinearGradient(120, 820, 1080, 820);
  grad.addColorStop(0, '#000'); grad.addColorStop(1, '#fff');
  ctx.fillStyle = grad;
  ctx.fillRect(120, 820, 960, 120);
  ctx.fillStyle = '#0d0c0b';
  ctx.font = "400 34px 'Space Grotesk', sans-serif";
  ctx.fillText(
    isEpson
      ? 'Borderless check: outer black frame should reach all 4 paper edges.'
      : 'If the black border sits inside the perforations, alignment is ready.',
    600,
    1080
  );
  ctx.fillStyle = '#6b665a';
  ctx.font = "400 28px 'Space Grotesk', sans-serif";
  ctx.fillText(
    isEpson
      ? 'Choose 4 × 6 in / 10 × 15 cm Borderless (or open in your printer app).'
      : 'Choose 4 × 6 in / 10 × 15 cm paper in the print dialog.',
    600,
    1140
  );
  ctx.fillText(new Date().toLocaleString(), 600, 1200);
  return c;
}

// Builds a colour test sheet and sends it through the same 4 × 6 path guests use.
async function testAirPrint() {
  const status = document.getElementById('admin-selphy-status');
  const setStatus = (text, color) => { if (status) { status.style.color = color; status.innerText = text; } };
  const label = getPhotoPrinterLabel();
  const c = build4RTestSheetCanvas();

  if (window.booth && typeof window.booth.print === 'function') {
    const formatted = format4RPrintCanvas(c);
    const dataUrl = formatted.toDataURL('image/png');
    setStatus(`Sending the 4 × 6 test to ${label}…`, 'var(--text-muted)');
    try {
      await window.booth.print(dataUrl, 101.6, 152.4);
      setStatus(`Test sent. Check ${label} for output.`, '#2ed573');
    } catch (e) {
      setStatus('The test did not print: ' + (e && e.message ? e.message : e), '#ff4757');
    }
    return;
  }

  setStatus('Opening the system print dialog…', 'var(--text-muted)');
  try {
    await browserPrint(c, true);
    setStatus('Print dialog closed. In the native iPad/Android app this routes straight to your 4 × 6 printer.', 'var(--text-muted)');
  } catch (e) {
    setStatus('Could not open the print dialog: ' + (e && e.message ? e.message : e), '#ff4757');
  }
}

function shareTest4RPrint() {
  const status = document.getElementById('admin-selphy-status');
  const setStatus = (text, color) => { if (status) { status.style.color = color; status.innerText = text; } };
  const c = build4RTestSheetCanvas();
  return sharePrintCanvasToApp(c, {
    photoMode: true,
    filename: `memorytab-test-${getPhotoPrinterProfile()}-${Date.now()}.png`,
    title: `${getPhotoPrinterLabel()} · 4 × 6 Test`,
    onStatus: setStatus
  });
}

// Clears the remembered 4R color photo printer (never affects the BLE receipt printer).
async function forgetSelphy() {
  const status = document.getElementById('admin-selphy-status');
  const setStatus = (text, color) => { if (status) { status.style.color = color; status.innerText = text; } };
  if (window.booth && typeof window.booth.forgetPhoto4RPrinter === 'function') {
    try {
      await window.booth.forgetPhoto4RPrinter();
      setStatus('Saved 4 × 6 printer cleared. Receipt printer settings were not changed.', '#2ed573');
    } catch (e) {
      setStatus('Could not clear the saved 4 × 6 printer.', '#ff4757');
    }
    return;
  }
  if (!window.booth || typeof window.booth.forgetPrinter !== 'function') {
    setStatus('Saved 4 × 6 printers can only be cleared inside the native app.', 'var(--text-muted)');
    return;
  }
  try {
    await window.booth.forgetPrinter();
    setStatus('Saved printer cleared. The next 4 × 6 print will ask you to pick a printer again.', '#2ed573');
  } catch (e) {
    setStatus('Could not clear the saved printer.', '#ff4757');
  }
}

function showPrintVisualModal(canvas, copyIndex, totalCopies, opts) {
  const modal = document.getElementById('print-progress-modal');
  const stripImg = document.getElementById('print-progress-strip');
  const sheet = document.getElementById('print-progress-sheet');
  const fill = document.getElementById('print-progress-fill');
  const title = document.getElementById('print-progress-title');
  const sub = document.getElementById('print-progress-sub');
  const o = opts || {};
  if (!modal) return;
  if (stripImg && canvas) {
    try { stripImg.src = canvas.toDataURL('image/png'); } catch (_) {}
  }
  if (sheet) {
    sheet.style.transition = 'none';
    sheet.style.transform = 'translateY(-100%)';
    void sheet.offsetHeight;
    sheet.style.transition = 'transform 0.18s linear';
  }
  if (fill) fill.style.width = '0%';
  if (title) title.innerText = `Printing copy ${copyIndex} of ${totalCopies} - 0%`;
  if (sub) sub.innerText = o.subtext || 'Sending to the printer - please wait...';
  modal._printSubtext = o.subtext || 'Sending to the printer - please wait...';
  modal._printDoneText = o.doneText || 'Print complete! Grab your print when it comes out.';
  modal.classList.add('active');
}

function updatePrintVisualProgress(pct, copyIndex, totalCopies, statusMsg, opts) {
  const p = Math.max(0, Math.min(100, Math.round(pct || 0)));
  const modal = document.getElementById('print-progress-modal');
  const sheet = document.getElementById('print-progress-sheet');
  const fill = document.getElementById('print-progress-fill');
  const title = document.getElementById('print-progress-title');
  const sub = document.getElementById('print-progress-sub');
  const o = opts || {};
  if (sheet) sheet.style.transform = `translateY(${-100 + p}%)`;
  if (fill) fill.style.width = `${p}%`;
  if (title) {
    title.innerText = statusMsg
      ? statusMsg
      : `Printing copy ${copyIndex} of ${totalCopies} - ${p}%`;
  }
  if (sub) {
    if (o.subtext) {
      sub.innerText = o.subtext;
    } else if (p >= 100) {
      sub.innerText = (modal && modal._printDoneText) || 'Print complete! Grab your print when it comes out.';
    } else {
      sub.innerText = (modal && modal._printSubtext) || 'Sending to the printer - please wait...';
    }
  }
}

function hidePrintVisualModal() {
  const modal = document.getElementById('print-progress-modal');
  if (modal) modal.classList.remove('active');
}

let activePrintJob = null;    // { id, eventId, mode, status: 'printing', totalCopies, completedCopies, cancelPendingRequested }
let pendingPrintQueue = [];    // unstarted pending print items: [{ id, eventId, mode, copies, createdAt }]

async function printStripInner() {
  const canvasBooth = document.getElementById('booth-strip-canvas');
  const statusEl = document.getElementById('print-status');
  setPrintNotice(null);

  const remaining = printsRemaining();
  if (remaining <= 0) { updatePrintLimitUI(); return; }
  const qty = Math.min(selectedPrintQty, remaining);

  setPrintButtonsBusy(true);
  const upload = ensureUploadStarted();   // saving the digital copy runs while the printer works

  const photoMode = isPhoto4RMode();
  const printEventId = (typeof config !== 'undefined' && config && config.activeEventPresetId)
    ? String(config.activeEventPresetId).trim()
    : '';
  cacheLastPrint(canvasBooth, photoMode, printEventId);
  const bluetoothMode = printerExpected() && !photoMode;
  let printed = 0;
  let failure = null;

  activePrintJob = {
    id: 'prj_' + Date.now().toString(36),
    eventId: printEventId,
    mode: photoMode ? '4r' : 'thermal',
    status: 'printing',
    totalCopies: qty,
    completedCopies: 0,
    cancelPendingRequested: false
  };

  try {
    for (let i = 0; i < qty; i++) {
      if (activePrintJob && activePrintJob.cancelPendingRequested) {
        break;
      }
      const label = `copy ${i + 1} of ${qty}`;
      statusEl.innerText = `Printing ${label}...`;

      if (bluetoothMode) {
        showPrintVisualModal(canvasBooth, i + 1, qty, {
          subtext: 'Sending photo to Vozy G80 via Bluetooth - please wait...',
          doneText: 'Grab your memory strip below the printer!'
        });
        let curPct = 0;
        let bleWriteStartedAt = 0;
        const r = await printWithRecovery(
          canvasBooth,
          (msg) => {
            statusEl.innerText = `${msg} (${label})`;
            updatePrintVisualProgress(curPct, i + 1, qty, `${msg} (${label})`);
          },
          (pct) => {
            if (!bleWriteStartedAt && pct > 0) bleWriteStartedAt = Date.now();
            curPct = Math.min(45, Math.round((pct || 0) * 0.45));
            statusEl.innerText = `Sending ${label} - ${curPct}%`;
            updatePrintVisualProgress(curPct, i + 1, qty, `Sending ${label} - ${curPct}%`, {
              subtext: 'Sending photo to Vozy G80 via Bluetooth - please wait...'
            });
          }
        );
        if (!r.ok) { failure = r; break; }

        // BLE write completes before the thermal head finishes feeding and cutting the strip.
        // Continue animating smoothly through the remaining physical print & cut cycle (~6.5s total).
        const RECEIPT_TOTAL_MS = 6500;
        const bleElapsed = bleWriteStartedAt ? (Date.now() - bleWriteStartedAt) : 0;
        const feedMs = Math.max(3500, RECEIPT_TOTAL_MS - bleElapsed);
        const feedStartAt = Date.now();
        const startPct = curPct;
        while (true) {
          const elapsed = Date.now() - feedStartAt;
          const t = Math.min(1, elapsed / feedMs);
          const pct = startPct + t * (99 - startPct);
          const msg = pct < 88
            ? `Printing ${label} - ${Math.round(pct)}%`
            : `Cutting ${label} - ${Math.round(pct)}%`;
          statusEl.innerText = msg;
          updatePrintVisualProgress(pct, i + 1, qty, msg, {
            subtext: 'Vozy G80 is printing your memory strip - please wait...'
          });
          if (t >= 1) break;
          await sleep(160);
        }
        updatePrintVisualProgress(100, i + 1, qty, qty > 1 && i + 1 < qty ? `Copy ${i + 1} done! Next copy...` : 'Print complete!');
        await sleep(900);
      } else {
        const isNativeAirPrint = !!(photoMode && window.booth && typeof window.booth.print === 'function');
        const activePrinterLabel = getPhotoPrinterLabel();
        const isEpsonProfile = getPhotoPrinterProfile() === 'epson_l8050';
        const subtext = photoMode
          ? `Sending your 4 × 6 photo to ${activePrinterLabel} - please wait...`
          : 'Sending your receipt to the printer - please wait...';
        showPrintVisualModal(canvasBooth, i + 1, qty, {
          subtext,
          doneText: photoMode
            ? `Print complete! Grab your 4 × 6 photo from the ${activePrinterLabel}.`
            : 'Print sent! Grab your print when it comes out.'
        });
        updatePrintVisualProgress(4, i + 1, qty, `Preparing ${label}...`, { subtext });
        const printPromise = browserPrint(canvasBooth, photoMode);

        // Phase 1: AirPrint spooling / first-time printer picker (0 -> 14%).
        let fake = 4;
        const spoolStartedAt = Date.now();
        const spoolCap = isNativeAirPrint ? 14 : 92;
        const spoolStepMs = isNativeAirPrint ? 250 : 350;
        const ticker = setInterval(() => {
          if (isNativeAirPrint) {
            fake = Math.min(spoolCap, fake + 1.5);
          } else {
            fake = Math.min(spoolCap, fake + (fake < 40 ? 10 : fake < 70 ? 6 : 2));
          }
          updatePrintVisualProgress(fake, i + 1, qty, `Sending ${label} (${Math.round(fake)}%)...`, { subtext });
        }, spoolStepMs);
        try {
          await printPromise;
        } catch (err) {
          clearInterval(ticker);
          failure = { reason: 'airprint', error: err };
          break;
        }
        clearInterval(ticker);

        if (isNativeAirPrint) {
          // Phase 2: Profile-calibrated print animation (~25s Epson L8050 / ~30s Canon SELPHY).
          const spoolElapsed = Date.now() - spoolStartedAt;
          const targetTotalMs = isEpsonProfile ? 25000 : 30000;
          const minRemainingMs = isEpsonProfile ? 20000 : 25000;
          const PHOTO_PRINT_MS = Math.max(minRemainingMs, targetTotalMs - Math.min(spoolElapsed, 5000));
          const startPct = Math.max(4, Math.min(spoolCap, fake));
          const startAt = Date.now();
          while (true) {
            const elapsed = Date.now() - startAt;
            const t = Math.min(1, elapsed / PHOTO_PRINT_MS);
            const pct = startPct + t * (99 - startPct);
            const secsLeft = Math.max(1, Math.ceil((PHOTO_PRINT_MS - elapsed) / 1000));
            let stageMsg = `Printing ${label} - ${Math.round(pct)}%`;
            if (isEpsonProfile) {
              if (pct < 30) stageMsg = `Preparing borderless 4 × 6 (${label}) - ${Math.round(pct)}%`;
              else if (pct < 75) stageMsg = `Printing borderless photo (${label}) - ${Math.round(pct)}%`;
              else if (pct < 95) stageMsg = `Finishing borderless print (${label}) - ${Math.round(pct)}%`;
              else stageMsg = `Ejecting photo (${label}) - ${Math.round(pct)}%`;
            } else {
              if (pct < 34) stageMsg = `Printing yellow layer (${label}) - ${Math.round(pct)}%`;
              else if (pct < 56) stageMsg = `Printing magenta layer (${label}) - ${Math.round(pct)}%`;
              else if (pct < 78) stageMsg = `Printing cyan layer (${label}) - ${Math.round(pct)}%`;
              else if (pct < 95) stageMsg = `Applying protective gloss (${label}) - ${Math.round(pct)}%`;
              else stageMsg = `Finishing ${label} - ${Math.round(pct)}%`;
            }

            const liveSub = `${activePrinterLabel} is printing (~${secsLeft}s remaining) - please wait...`;
            statusEl.innerText = stageMsg;
            updatePrintVisualProgress(pct, i + 1, qty, stageMsg, { subtext: liveSub });
            if (t >= 1) break;
            await sleep(250);
          }
          updatePrintVisualProgress(
            100,
            i + 1,
            qty,
            qty > 1 && i + 1 < qty ? `Copy ${i + 1} complete! Starting next copy...` : 'Print complete! 100%',
            { subtext: `Grab your 4 × 6 photo from the ${activePrinterLabel}.` }
          );
          await sleep(800);
        } else {
          updatePrintVisualProgress(100, i + 1, qty, qty > 1 && i + 1 < qty ? `Copy ${i + 1} done! Next copy...` : 'Print sent!', { subtext: 'Print sent! Grab your print when it comes out.' });
          await sleep(500);
        }
      }

      printed++;
      if (activePrintJob) activePrintJob.completedCopies = printed;
      sessionPrinted = true;
      if (photoMode) recordPhotoPrint();
      else recordPrintedCopy(canvasBooth.height);
      if (activePrintJob && activePrintJob.cancelPendingRequested) break;
      if (i < qty - 1) await sleep(800);
    }
  } finally {
    const wasCancelledByFinish = !!(activePrintJob && activePrintJob.cancelPendingRequested && config.boothAcceptingGuests === false);
    activePrintJob = null;
    hidePrintVisualModal();
    if (wasCancelledByFinish && typeof goToStartPage === 'function' && !isAdminOpen) {
      setTimeout(() => goToStartPage(), 50);
    }
  }
  if (printed > 0) statBump('printJobs');

  await Promise.race([upload, sleep(20000)]);   // QR needs the link, but never wait forever

  if (failure) {
    statBump('printFailures');
    statusEl.innerText = '';
    const partial = printed > 0 ? `Only ${printed} of ${qty} ${printed === 1 ? 'copy' : 'copies'} printed. ` : '';
    const isCancel = !!(failure.error && /cancel/i.test(failure.error.message || ''));
    const shareHint = photoMode ? ' Use "Share to Printer App" or grab your digital copy below.' : ' Your digital copy is ready below.';
    setPrintNotice(isCancel
      ? `${partial}Printing was cancelled. Tap Print again whenever you are ready.${shareHint}`
      : (failure.reason === 'disconnected'
        ? `${partial}The printer isn't responding right now. Please ask the host for a hand - it may need to be switched on or moved closer.${shareHint}`
        : `${partial}${isAndroidPlatform() ? "The printer didn't accept the 4 × 6 print job." : "The printer didn't accept the print over AirPrint."}${shareHint}`));
    setPrintButtonsBusy(false);
    printBtn.innerText = '🔄 Try printing again';
    updatePrintLimitUI();
    if (printsRemaining() === 0) printBtn.disabled = true;
    return;
  }

  statusEl.innerText = '';
  if (typeof isGuestbookEnabled === 'function' && isGuestbookEnabled() && typeof goToGuestbookPage === 'function') {
    goToGuestbookPage();
  } else {
    goToQrPage();
  }
}

// digital copy only (no print): used when printing is unavailable or the limit is reached
async function getDigitalCopy() {
  if (!sessionPrinted) statBump('digitalOnly');
  document.getElementById('print-status').innerText = 'Preparing your digital copy…';
  await Promise.race([ensureUploadStarted(), sleep(20000)]);
  document.getElementById('print-status').innerText = '';
  goToQrPage();
}

function renderBuildInfo() {
  const el = document.getElementById('build-info');
  if (!el) return;
  const info = window.boothNativeInfo || {};
  const parts = [];
  if (info.appVersion) {
    parts.push('App v' + info.appVersion + (info.appBuild ? ' (' + info.appBuild + ')' : ''));
  } else {
    parts.push('Browser build');
  }
  if (info.systemVersion) parts.push((info.platform === 'android' ? 'Android ' : 'iPadOS ') + info.systemVersion);
  parts.push(window.innerWidth + '×' + window.innerHeight);
  parts.push(window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape');
  parts.push(info.isNative ? 'native' : 'web');
  el.textContent = parts.join(' · ');
}

let orientationRefreshTimer = null;
function handleOrientationChange() {
  if (typeof applyCameraRotation === 'function') applyCameraRotation();
  if (typeof window.refreshGuestbookVideoOrientation === 'function') window.refreshGuestbookVideoOrientation();
  renderBuildInfo();
  if (orientationRefreshTimer) clearTimeout(orientationRefreshTimer);
  orientationRefreshTimer = setTimeout(() => {
    orientationRefreshTimer = null;
    if (typeof applyCameraRotation === 'function') applyCameraRotation();
    if (typeof window.refreshGuestbookVideoOrientation === 'function') window.refreshGuestbookVideoOrientation();
    renderBuildInfo();
  }, 120);
}

window.addEventListener('resize', () => {
  if (document.getElementById('layout-grid') && currentStep === 'layout') {
    if (lastLayoutsPerView !== layoutsPerView() || lastBuiltLayoutPickerStyle !== getLayoutPickerStyle()) {
      buildLayoutTiles();
      const chosenId = isPhoto4RMode() ? selected4RStyle : selectedLayout;
      const tiles = Array.from(document.querySelectorAll('#layout-grid .layout-tile'));
      const chosenIndex = Math.max(0, tiles.findIndex(t => t.id === 'tile-' + chosenId));
      const pageIndex = Math.floor(chosenIndex / layoutsPerView());
      layoutPageCursor = pageIndex;
      document.getElementById('layout-grid').scrollTo({ left: layoutPageLeft(pageIndex), behavior: 'instant' });
      updateLayoutCarousel(pageIndex);
    } else {
      updateLayoutGridSizing();
    }
  }
  handleOrientationChange();
});
window.addEventListener('orientationchange', handleOrientationChange);
if (window.screen && window.screen.orientation && typeof window.screen.orientation.addEventListener === 'function') {
  window.screen.orientation.addEventListener('change', handleOrientationChange);
}
document.getElementById('layout-grid').addEventListener('scroll', () => updateLayoutCarousel(), { passive: true });
initLayoutPickerSwipe();

window.onload = async () => {
  loadConfig();
  await loadHeavyConfig();
  if (typeof normalizeAllCustomLayouts === 'function') normalizeAllCustomLayouts();
  saveConfig();   // move any large images out of localStorage into IndexedDB
  loadStats();
  buildAdminLayoutToggles();
  preload4RDesigns();
  if (typeof preloadCustomStickers === 'function') preloadCustomStickers();
  if (typeof preloadCustomLayoutAssets === 'function') preloadCustomLayoutAssets();
  if (typeof loadCustomUploadedFonts === 'function') await loadCustomUploadedFonts();
  syncAdminFields();
  applyAdminSettings();
  if (typeof syncPublicPaymentConfig === 'function') await syncPublicPaymentConfig();
  applyCameraRotation();
  renderBuildInfo();
  showStep('start');
  renderCanvas();
  updatePrinterPill();
  renderStatsAdmin();
  tryRestorePairedPrinter();   // quietly reconnect to the remembered printer where the browser allows it
  // once the canvas fonts are really loaded, mark font readiness cleanly
  await preloadCanvasFonts();
  // First launch: guide the buyer through branding, security and delivery.
  if (config.setupComplete !== true) {
    openSetupWizard(true);
  }
  if (typeof initMemoryTabLicense === 'function') await initMemoryTabLicense();
  if (typeof loadVoiceRecordingManifest === 'function') {
    loadVoiceRecordingManifest().then(() => {
      updateVoicePackStatusUI(config.captureSound);
      if (typeof renderEventPresetsAdmin === 'function') renderEventPresetsAdmin();
    });
  }
};

window.addEventListener('boothMemoryWarning', () => {
  if (typeof cancelLayoutThumbQueue === 'function') cancelLayoutThumbQueue();
  layoutThumbQueueState = null;
  layoutThumbFailedIds.clear();
  if (typeof cancelDesignPreviewQueue === 'function') cancelDesignPreviewQueue();
  if (typeof clear4RThumbCache === 'function') clear4RThumbCache();
  if (typeof clearReceiptThumbCache === 'function') clearReceiptThumbCache();
  filteredPhotoCache = new WeakMap();
  if (typeof layoutTileCatalog !== 'undefined' && Array.isArray(layoutTileCatalog) && currentStep !== 'layout') {
    layoutTileCatalog.forEach(item => { if (item) item.thumb = ''; });
    lastBuiltPrintMode = null;
  }
  if (currentStep === 'start' && !isAdminOpen
      && window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.clearRetainedPhotoReferences === 'function') {
    window.MemoryTabExternalCamera.clearRetainedPhotoReferences();
  }
});

function adjustPrintQty(change) {
  const max = Math.max(1, maxCopiesNow());
  selectedPrintQty = Math.min(max, Math.max(1, selectedPrintQty + change));
  const qtyDisplay = document.getElementById('print-qty-display');
  if (qtyDisplay) qtyDisplay.innerText = selectedPrintQty;
}

/* =========================================================
   FIRST-RUN SETUP WIZARD + WHITE-LABEL BRAND
   ========================================================= */

const SETUP_TOTAL_STEPS = 5;   // brand, password, printing, digital copies, finish
let setupStep = 0;
let setupFirstRun = false;
let setupDraft = null;

function defaultSetupDraft() {
  return {
    studio: config.studioName || '',
    event: config.eventTitle || 'Memory Tab',
    pass: '',
    printMode: config.printMode === 'photo4r' ? 'photo4r' : 'thermal',
    digitalMode: config.digitalCopyEnabled ? 'link' : 'off',
    galleryUrl: config.galleryUrl || ''
  };
}

function openSetupWizard(firstRun) {
  setupFirstRun = !!firstRun;
  setupStep = 0;
  setupDraft = defaultSetupDraft();
  setSetupError('');
  const wizard = document.getElementById('setup-wizard');
  if (!wizard) return;
  wizard.classList.add('active');
  document.body.classList.add('setup-open');
  renderSetupWizard();
}

function closeSetupWizard() {
  const wizard = document.getElementById('setup-wizard');
  if (wizard) wizard.classList.remove('active');
  document.body.classList.remove('setup-open');
  if (typeof syncLicenseGateUI === 'function') syncLicenseGateUI();
}

function skipSetupWizard() {
  // On first run, remember the skip so the wizard does not appear on every launch.
  if (setupFirstRun) {
    config.setupComplete = true;
    saveConfig();
    closeSetupWizard();
    showToast('You can finish setup any time in Admin → Setup.');
  } else {
    closeSetupWizard();
  }
}

function setupWizardBack() {
  if (setupStep > 0) {
    const val = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
    if (setupStep === 0) {
      setupDraft.studio = val('wiz-studio').trim();
      setupDraft.event = val('wiz-event').trim() || setupDraft.event;
    } else if (setupStep === 2) {
      const checked = document.querySelector('input[name="wiz-print"]:checked');
      if (checked) setupDraft.printMode = checked.value === 'photo4r' ? 'photo4r' : 'thermal';
    } else if (setupStep === 3) {
      setupDraft.digitalMode = val('wiz-digital-mode') === 'link' ? 'link' : 'off';
      setupDraft.galleryUrl = val('wiz-gallery-url').trim().replace(/\/+$/, '');
    }
    setSetupError('');
    setupStep--;
    renderSetupWizard();
  }
}

function setupWizardNext() {
  if (!collectSetupStep()) return;
  if (setupStep >= SETUP_TOTAL_STEPS - 1) {
    finishSetupWizard();
    return;
  }
  setupStep++;
  renderSetupWizard();
}

function setSetupError(message) {
  const el = document.getElementById('wizard-error');
  if (el) el.innerText = message || '';
}

// Reads the current step's fields into the draft and validates them.
function collectSetupStep() {
  const val = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
  setSetupError('');
  if (setupStep === 0) {
    setupDraft.studio = val('wiz-studio').trim();
    setupDraft.event = val('wiz-event').trim();
    if (!setupDraft.event) { setSetupError('Please enter an event or booth title.'); return false; }
    if (!setupDraft.studio) setupDraft.studio = setupDraft.event;
  } else if (setupStep === 1) {
    const pass = val('wiz-pass');
    const pass2 = val('wiz-pass2');
    if (!pass && !pass2 && !setupFirstRun) {
      // re-run with empty fields: keep the existing password
    } else {
      if (pass.length < 4) { setSetupError('Use at least 4 characters for the admin password.'); return false; }
      if (pass !== pass2) { setSetupError('The two passwords do not match.'); return false; }
      setupDraft.pass = pass;
    }
  } else if (setupStep === 2) {
    const checked = document.querySelector('input[name="wiz-print"]:checked');
    setupDraft.printMode = checked && checked.value === 'photo4r' ? 'photo4r' : 'thermal';
  } else if (setupStep === 3) {
    setupDraft.digitalMode = val('wiz-digital-mode') === 'link' ? 'link' : 'off';
    setupDraft.galleryUrl = val('wiz-gallery-url').trim().replace(/\/+$/, '');
    if (setupDraft.digitalMode === 'link') {
      if (!setupDraft.galleryUrl) { setSetupError('Paste your upload link, or choose Off.'); return false; }
      if (!/^https:\/\//i.test(setupDraft.galleryUrl)) { setSetupError('The upload link must start with https://'); return false; }
    }
  }
  return true;
}

function renderSetupWizard() {
  const body = document.getElementById('wizard-body');
  if (!body) return;
  setSetupError('');
  const total = SETUP_TOTAL_STEPS;
  const step = setupStep;

  const dots = document.getElementById('wizard-steps');
  if (dots) {
    dots.innerHTML = Array.from({ length: total }, (_, i) =>
      `<span class="wizard-dot${i === step ? ' active' : ''}${i < step ? ' done' : ''}"></span>`).join('');
  }
  const count = document.getElementById('wizard-count');
  if (count) count.innerText = `Step ${step + 1} of ${total}`;

  const back = document.getElementById('wizard-back');
  if (back) back.style.visibility = step === 0 ? 'hidden' : 'visible';
  const skip = document.getElementById('wizard-skip');
  if (skip) skip.style.display = setupFirstRun ? '' : 'none';
  const next = document.getElementById('wizard-next');
  if (next) next.innerText = step === total - 1 ? 'Finish setup' : 'Next';

  const d = setupDraft;
  if (step === 0) {
    body.innerHTML = `
      <h2 id="wizard-title">Welcome to your booth 👋</h2>
      <p class="wizard-sub">Let's set it up in about two minutes. Everything here can be changed later in Admin.</p>
      <div class="form-group">
        <label>Studio / business name</label>
        <input type="text" id="wiz-studio" maxlength="40" placeholder="e.g. Memories by Ana" />
      </div>
      <div class="form-group">
        <label>Event or booth title</label>
        <input type="text" id="wiz-event" maxlength="40" placeholder="Memory Tab" />
      </div>`;
    const studio = document.getElementById('wiz-studio');
    const event = document.getElementById('wiz-event');
    if (studio) studio.value = d.studio;
    if (event) event.value = d.event;
  } else if (step === 1) {
    body.innerHTML = `
      <h2 id="wizard-title">Protect your settings 🔒</h2>
      <p class="wizard-sub">Guests should never be able to open Admin. Choose a password only you know, or keep the default and change it later in Admin → Setup.</p>
      <div class="form-group">
        <label>New admin password</label>
        <input type="password" id="wiz-pass" autocomplete="new-password" placeholder="${setupFirstRun ? 'Choose a password' : 'Leave blank to keep current'}" />
      </div>
      <div class="form-group">
        <label>Confirm password</label>
        <input type="password" id="wiz-pass2" autocomplete="new-password" placeholder="Type it again" />
      </div>
      <p class="hint">At least 4 characters. The factory password is <b>admin</b>; you can keep it and change it later in Admin → Setup.</p>`;
  } else if (step === 2) {
    body.innerHTML = `
      <h2 id="wizard-title">How do you print? 🖨️</h2>
      <p class="wizard-sub">Pick the output highlighted first. Guests still see both unless you hide one in Admin → Style.</p>
      <div class="wizard-choice-row">
        <label class="wizard-choice">
          <input type="radio" name="wiz-print" value="thermal" />
          <b>Receipt strip</b><span>80 mm thermal roll (Bluetooth)</span>
        </label>
        <label class="wizard-choice">
          <input type="radio" name="wiz-print" value="photo4r" />
          <b>Colour 4 × 6 photo</b><span>AirPrint / Canon SELPHY</span>
        </label>
      </div>`;
    document.querySelectorAll('input[name="wiz-print"]').forEach(r => { r.checked = r.value === d.printMode; });
  } else if (step === 3) {
    body.innerHTML = `
      <h2 id="wizard-title">Digital copies ☁️</h2>
      <p class="wizard-sub">After printing, guests can scan a QR code for the colour, GIF and black &amp; white versions. This needs an upload link.</p>
      <div class="form-group">
        <label>Where should digital copies go?</label>
        <select id="wiz-digital-mode" onchange="toggleWizardDigital()">
          <option value="off">Off — keep everything on this iPad</option>
          <option value="link">My own storage link (Google Drive or server)</option>
        </select>
      </div>
      <div id="wiz-link-group">
        <div class="form-group">
          <label>Upload link (Web app URL ending in /exec)</label>
          <input type="text" id="wiz-gallery-url" placeholder="https://script.google.com/macros/s/.../exec" />
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="btn-secondary" style="flex: 1;" onclick="testSetupGallery()">🔌 Test connection</button>
        </div>
        <p id="wiz-gallery-status" class="hint"></p>
        <p class="hint">No link yet? Choose Off. Guests can still print and save to this iPad.</p>
      </div>`;
    const mode = document.getElementById('wiz-digital-mode');
    if (mode) mode.value = d.digitalMode;
    const url = document.getElementById('wiz-gallery-url');
    if (url) url.value = d.galleryUrl;
    toggleWizardDigital();
  } else {
    const studio = d.studio || d.event;
    body.innerHTML = `
      <h2 id="wizard-title">You're all set 🎉</h2>
      <p class="wizard-sub">We'll apply these settings now.</p>
      <ul class="wizard-summary">
        <li><b>Studio:</b> ${escapeHtml(studio)}</li>
        <li><b>Event title:</b> ${escapeHtml(d.event)}</li>
        <li><b>Admin password:</b> ${d.pass ? 'changed' : 'kept as current'}</li>
        <li><b>Printing:</b> ${d.printMode === 'photo4r' ? 'Colour 4 × 6 photo' : 'Receipt strip'}</li>
        <li><b>Digital copies:</b> ${d.digitalMode === 'link' ? 'On — ' + escapeHtml(d.galleryUrl) : 'Off (save to iPad)'}</li>
      </ul>
      <p class="hint">You can reopen this any time from Admin → Setup.</p>`;
  }
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function toggleWizardDigital() {
  const mode = document.getElementById('wiz-digital-mode');
  const group = document.getElementById('wiz-link-group');
  if (!mode || !group) return;
  group.style.display = mode.value === 'link' ? '' : 'none';
}

async function testSetupGallery() {
  await testGalleryConnection('wiz-gallery-url', 'wiz-gallery-status');
}

function finishSetupWizard() {
  const eventTitle = (setupDraft.event || '').trim() || 'Memory Tab';
  config.studioName = (setupDraft.studio || '').trim() || eventTitle;
  config.eventTitle = eventTitle;
  if (!config.headerTitle || config.headerTitle === 'Memory Tab') {
    config.headerTitle = eventTitle;
  }
  // keep a custom receipt header, but follow the new title if it was still the default
  if (!config.receiptHeaderTitle || config.receiptHeaderTitle === 'Memory Tab') {
    config.receiptHeaderTitle = eventTitle;
  }
  config.printMode = setupDraft.printMode === 'photo4r' ? 'photo4r' : 'thermal';
  if (setupDraft.pass) config.adminPass = setupDraft.pass;
  config.digitalCopyEnabled = setupDraft.digitalMode === 'link' && !!setupDraft.galleryUrl;
  config.galleryUrl = setupDraft.digitalMode === 'link' ? setupDraft.galleryUrl : '';
  config.setupComplete = true;

  applyAdminSettings();
  syncAdminFields();
  updatePrintStyleUI();
  updatePrintModeUI();
  saveConfig();
  closeSetupWizard();
  // Sync the chosen admin password to the payment server so both use the same password.
  if (setupDraft.pass) {
    syncAdminPasswordToPayServerInitial(setupDraft.pass);
  }
  showToast('Setup complete! Your booth is ready.');
}

async function syncAdminPasswordToPayServerInitial(newPassword) {
  try {
    await fetch('/api/pay/admin/password/initial', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword })
    });
  } catch {}
}

// White-label credit: only shown when the studio name differs from the event title.
function updateBrandFooters() {
  const studio = (config.studioName || '').trim();
  const event = (config.eventTitle || '').trim();
  const show = !!studio && studio !== event;
  ['start-brand-footer', 'qr-brand-footer'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = !show;
    el.innerText = show ? studio : '';
  });
  const adminLine = document.getElementById('admin-studio-line');
  if (adminLine) {
    adminLine.hidden = !studio;
    adminLine.innerText = studio ? `Studio: ${studio}` : '';
  }
}

function updateSetupStatus() {
  const el = document.getElementById('setup-status');
  if (!el) return;
  el.innerText = config.setupComplete === true
    ? '✓ Setup complete. Run the wizard again any time to rebrand this booth.'
    : 'Setup has not been finished yet. Run the wizard to brand and secure this booth.';
}

/* ---------- Printing: idle pause wrapper ---------- */
async function printStrip() {
  holdIdle('print');
  try { return await printStripInner(); }
  finally { releaseIdle('print'); }
}

/* ---------- Reprint last print (staff) ---------- */
// The rendered image and its format (80mm thermal or 4R) are kept in memory
// from the last print. Reprint sends them to the matching printer.
let lastPrintCache = null;   // { mode: 'thermal' | '4r', canvas, at, eventId }
let reprintBusy = false;

function cacheLastPrint(canvasBooth, photoMode, eventIdOverride) {
  const copy = document.createElement('canvas');
  copy.width = canvasBooth.width;
  copy.height = canvasBooth.height;
  copy.getContext('2d').drawImage(canvasBooth, 0, 0);
  const evId = eventIdOverride !== undefined
    ? String(eventIdOverride || '')
    : ((typeof config !== 'undefined' && config && config.activeEventPresetId) ? String(config.activeEventPresetId) : '');
  lastPrintCache = { mode: photoMode ? '4r' : 'thermal', canvas: copy, at: Date.now(), eventId: evId };
  updateReprintInfo();
}

function updateReprintInfo() {
  let text = 'No print yet on this booth since it was started.';
  if (lastPrintCache) {
    const mins = Math.max(0, Math.round((Date.now() - lastPrintCache.at) / 60000));
    const name = lastPrintCache.mode === '4r' ? '4R photo' : '80mm thermal strip';
    text = `Last print: ${name}, ${mins < 1 ? 'just now' : mins + ' min ago'}.`;
  }
  document.querySelectorAll('.reprint-info').forEach(el => { el.textContent = text; });
  document.querySelectorAll('.reprint-last-btn').forEach(btn => { btn.disabled = !lastPrintCache; });
}

async function reprintLastPrint() {
  if (!lastPrintCache) throw new Error('Nothing to reprint yet.');
  if (reprintBusy) throw new Error('A reprint is already running.');
  reprintBusy = true;
  holdIdle('print');
  try {
    const { mode, canvas } = lastPrintCache;
    if (mode === '4r') {
      await browserPrint(canvas, true);
      return '4R photo sent to the photo printer.';
    }
    const r = await printWithRecovery(canvas, msg => showToast(msg), () => {});
    if (!r || !r.ok) throw new Error('The 80mm thermal printer did not respond. Check it is on and paired.');
    return '80mm strip sent to the thermal printer.';
  } finally {
    reprintBusy = false;
    releaseIdle('print');
  }
}

// Checks the Staff PIN (locally on an offline booth, on the server otherwise), then reprints.
async function reprintFromModal(inputId, errorId) {
  const input = document.getElementById(inputId);
  const errEl = document.getElementById(errorId);
  const pin = (input ? input.value : '').trim();
  const setErr = msg => { if (errEl) errEl.textContent = msg || ''; };
  if (!pin) { setErr('Enter the Staff PIN to reprint.'); return; }
  setErr('');
  try {
    if (!payAdminToken) {
      if (!(await verifyLocalStaffPin(pin))) throw new Error('Incorrect Staff PIN.');
    } else {
      const res = await fetch('/api/pay/staff-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'Incorrect Staff PIN.');
    }
    const msg = await reprintLastPrint();
    showToast(msg);
    if (input) input.value = '';
  } catch (err) {
    setErr(err.message || 'Reprint failed.');
  }
}

/* ---------- Event Lifecycle Bridge (Finish / Reset / Reuse) ---------- */
function matchesUploadQueueItemToEvent(item, preset, knownSessionIds) {
  if (!item || !preset || !preset.id) return false;
  if (item.eventId) return item.eventId === preset.id;
  if (knownSessionIds && item.session && knownSessionIds.has(item.session)) return true;
  return false;
}

window.MemoryTabBoothLifecycle = {
  isAcceptingGuestSessions() {
    return typeof config === 'undefined' || !config || config.boothAcceptingGuests !== false;
  },
  setGuestSessionsAccepted(accepted, eventName) {
    if (typeof config !== 'undefined' && config) {
      config.boothAcceptingGuests = !!accepted;
      config.boothClosedEventName = accepted ? '' : String(eventName || '');
    }
    syncBoothClosedStartUI();
  },
  getPrintRuntimeSummary(presetId) {
    const activeMatch = !!(activePrintJob && activePrintJob.status === 'printing' && (!presetId || !activePrintJob.eventId || activePrintJob.eventId === presetId));
    const reprintMatch = !!(reprintBusy && lastPrintCache && (!presetId || !lastPrintCache.eventId || lastPrintCache.eventId === presetId));
    const activePhysicalRunning = activeMatch || reprintMatch;
    const queuedPendingCopies = (activePrintJob && (!presetId || !activePrintJob.eventId || activePrintJob.eventId === presetId) && !activePrintJob.cancelPendingRequested)
      ? Math.max(0, (activePrintJob.totalCopies || 1) - (activePrintJob.completedCopies || 0) - 1)
      : 0;
    const queuedJobs = pendingPrintQueue.filter(j => j && !j.cancelled && (!presetId || !j.eventId || j.eventId === presetId));
    const hasPendingCache = !!(lastPrintCache && (!presetId || !lastPrintCache.eventId || lastPrintCache.eventId === presetId) && !reprintMatch);
    return {
      activePhysicalRunning,
      pendingCopiesCount: queuedPendingCopies + queuedJobs.length,
      hasPendingPrintCache: hasPendingCache,
      pendingTotalCount: queuedPendingCopies + queuedJobs.length + (hasPendingCache ? 1 : 0)
    };
  },
  cancelPendingPrintsForEvent(presetId) {
    let cancelledPending = 0;
    let deferredActiveCount = 0;
    // Mark unstarted copies on active multi-copy print job so physical copy finishes cleanly
    if (activePrintJob && (!presetId || !activePrintJob.eventId || activePrintJob.eventId === presetId)) {
      const rem = Math.max(0, (activePrintJob.totalCopies || 1) - (activePrintJob.completedCopies || 0) - 1);
      if (!activePrintJob.cancelPendingRequested) {
        activePrintJob.cancelPendingRequested = true;
        cancelledPending += rem;
      }
      deferredActiveCount = 1;
    }
    if (reprintBusy && lastPrintCache && (!presetId || !lastPrintCache.eventId || lastPrintCache.eventId === presetId)) {
      deferredActiveCount += 1;
    }
    const keptQueue = [];
    for (let i = 0; i < pendingPrintQueue.length; i++) {
      const job = pendingPrintQueue[i];
      if (!job || (presetId && job.eventId && job.eventId !== presetId)) {
        keptQueue.push(job);
      } else {
        cancelledPending++;
      }
    }
    pendingPrintQueue = keptQueue;

    // Only clear lastPrintCache if no reprint/print on it is actively running
    let clearedCache = false;
    if (lastPrintCache && !reprintBusy && !(activePrintJob && activePrintJob.status === 'printing')) {
      if (!presetId || !lastPrintCache.eventId || lastPrintCache.eventId === presetId) {
        lastPrintCache = null;
        updateReprintInfo();
        clearedCache = true;
      }
    }
    return {
      cancelledPending,
      clearedCache,
      activePrintPreserved: deferredActiveCount > 0,
      deferredActiveCount
    };
  },
  getInMemorySessionSummary(presetId) {
    const activeEventMatches = !presetId || (typeof config !== 'undefined' && config && config.activeEventPresetId === presetId);
    const hasCaptured = !!(activeEventMatches && Array.isArray(capturedPhotos) && capturedPhotos.length > 0);
    const hasQrActive = !!(activeEventMatches && (currentDownloadUrl || uploadPromise || (typeof currentStep !== 'undefined' && currentStep === 'qr')));
    const captureInFlight = !!(activeEventMatches && captureSessionInFlight);
    return {
      hasCaptured,
      capturedFrameCount: hasCaptured ? capturedPhotos.length : 0,
      hasQrActive,
      captureInFlight
    };
  },
  clearInMemoryPhotosForEvent(presetId) {
    const activeEventMatches = !presetId || (typeof config !== 'undefined' && config && config.activeEventPresetId === presetId);
    if (!activeEventMatches) return { clearedFrames: 0 };
    const count = Array.isArray(capturedPhotos) ? capturedPhotos.length : 0;
    if (typeof cancelCaptureCountdown === 'function') cancelCaptureCountdown();
    captureSessionInFlight = false;
    if (typeof stopWebcam === 'function') stopWebcam();
    if (typeof window.MemoryTabExternalCamera !== 'undefined' && window.MemoryTabExternalCamera && typeof window.MemoryTabExternalCamera.clearRetainedPhotoReferences === 'function') {
      window.MemoryTabExternalCamera.clearRetainedPhotoReferences();
    }
    capturedPhotos = [];
    motionFrames = [];
    if (typeof resetSessionAssets === 'function') resetSessionAssets();
    if (!reprintBusy && !(activePrintJob && activePrintJob.status === 'printing')) {
      if (lastPrintCache && (!presetId || !lastPrintCache.eventId || lastPrintCache.eventId === presetId)) {
        lastPrintCache = null;
        updateReprintInfo();
      }
    }
    return { clearedFrames: count };
  },
  stopGuestOperationsForEventClose(preset) {
    const presetId = preset && preset.id ? preset.id : '';
    const printResult = this.cancelPendingPrintsForEvent(presetId);
    if (typeof cancelCaptureCountdown === 'function') cancelCaptureCountdown();
    if (typeof cancelAllCaptureAudio === 'function') cancelAllCaptureAudio();
    if (typeof cleanupGuestbookSession === 'function') cleanupGuestbookSession();
    captureSessionInFlight = false;

    const physicalBusy = printResult.activePrintPreserved;
    if (!physicalBusy) {
      if (typeof resetPaymentSession === 'function') resetPaymentSession();
      if (typeof stopWebcam === 'function') stopWebcam();
      capturedPhotos = [];
      motionFrames = [];
      if (typeof resetSessionAssets === 'function') resetSessionAssets();
      if (typeof currentStep !== 'undefined' && currentStep !== 'start' && !isAdminOpen && typeof goToStartPage === 'function') {
        goToStartPage();
      }
    }
    this.setGuestSessionsAccepted(false, preset && preset.name ? preset.name : '');
    return {
      activePrintPreserved: physicalBusy,
      cancelledPendingPrints: printResult.cancelledPending
    };
  },
  async inspectUploadQueueForEvent(preset, knownSessionIds) {
    try {
      const items = await uploadQueueAll();
      const matched = items.filter(it => matchesUploadQueueItemToEvent(it, preset, knownSessionIds));
      const activeEventMatches = preset && typeof config !== 'undefined' && config && config.activeEventPresetId === preset.id;
      const hasActiveQr = !!(activeEventMatches && (currentDownloadUrl || uploadPromise));
      return {
        queuedUploadsCount: matched.length,
        hasActiveQr,
        totalCount: matched.length + (hasActiveQr ? 1 : 0)
      };
    } catch (_) {
      return { queuedUploadsCount: 0, hasActiveQr: false, totalCount: 0 };
    }
  },
  async clearTemporaryQrAndSessionDataForEvent(preset, knownSessionIds) {
    let removedQueueItems = 0;
    try {
      const items = await uploadQueueAll();
      const toRemove = items
        .filter(it => matchesUploadQueueItemToEvent(it, preset, knownSessionIds))
        .map(it => it.session);
      if (toRemove.length) {
        await uploadQueueWrite(store => {
          toRemove.forEach(sid => store.delete(sid));
        });
        removedQueueItems = toRemove.length;
      }
    } catch (_) {}

    const activeEventMatches = preset && typeof config !== 'undefined' && config && config.activeEventPresetId === preset.id;
    let clearedActiveQr = false;
    if (activeEventMatches) {
      if (currentDownloadUrl || uploadPromise) clearedActiveQr = true;
      currentDownloadUrl = '';
      uploadPromise = null;
      deliveryState = 'off';
      currentSessionId = '';
      const qrBox = document.getElementById('post-print-qr');
      const qrTarget = document.getElementById('qrcode');
      if (qrBox && qrBox.classList) qrBox.classList.remove('active');
      if (qrTarget) qrTarget.innerHTML = '';
      if (typeof resetPaymentSession === 'function') resetPaymentSession();
    }
    return { removedQueueItems, clearedActiveQr };
  }
};

/* ---------- Keep the screen awake ---------- */
let wakeLockSentinel = null;

async function requestBoothWakeLock() {
  if (!('wakeLock' in navigator) || wakeLockSentinel) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
  } catch (err) {
    console.warn('Screen wake lock unavailable:', err);
  }
}

requestBoothWakeLock();
document.addEventListener('pointerdown', requestBoothWakeLock, { passive: true });
// The lock is released whenever the page is hidden, so ask again when it comes back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') requestBoothWakeLock();
});
