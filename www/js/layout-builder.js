/* =========================================================
   MEMORY TAB — PHOTOBOOTH LAYOUT STUDIO
   Editorial, Canva-inspired layered studio supporting 4x6, 2x6 strips,
   4x6 landscape, and 58mm/80mm thermal receipt layouts.
   ========================================================= */

let builderDraft = null;
let builderSelectedId = null;
let builderSelectedIds = [];
let builderMultiSelectMode = false;
let builderCropPanMode = false;
let builderDrag = null;
let builderSnapLines = { v: null, h: null };
let builderBgImg = null;
let builderBgSrc = '';
let builderZoomMode = 'fit'; // 'fit' | 'manual'
let builderZoom = 1;
let builderTrueSize = false;
let builderClipboard = [];
let builderRenamingId = null;
let builderLayerDragId = null;
let builderAutosaveTimer = null;
let builderPendingUnsavedCb = null;
let builderSamplePhotos = [];
let builderSampleLoading = false;
let builderElLibOpen = false;
let builderElLibCategory = 'all';
let builderElLibQuery = '';
let builderFontQuery = '';
let builderPendingVariation = null;
let builderEventSession = null;

function builderUid(prefix) {
  return (prefix || 'el') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

function builderClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function builderPageDims(draft) {
  const d = draft || builderDraft;
  if (d && d.size === 'receipt') {
    return {
      w: (typeof config !== 'undefined' && config.paperWidth) || 576,
      h: (d && d.canvasH) || (typeof NATIVE_H !== 'undefined' && NATIVE_H) || 1100
    };
  }
  return d && d.size === '4x6l' ? { w: 1800, h: 1200 } : { w: 1200, h: 1800 };
}

function builderBrandPalette() {
  const kit = (typeof config !== 'undefined' && config.brandKit) || {};
  return Array.isArray(kit.colors) && kit.colors.length
    ? kit.colors
    : ['#28231F', '#F5F2EB', '#EAE5DA', '#C2A676', '#544F49', '#FFFFFF'];
}

function builderLoadSamplePhotos() {
  if (builderSamplePhotos.length >= 9 || builderSampleLoading) return;
  builderSampleLoading = true;
  // Generate 9 warm studio portrait placeholders on offscreen canvases so 1-9 photo variations,
  // filters, crop pan/zoom, and print previews display crisp distinct imagery before capture.
  const tones = [
    ['#E8DFD1', '#C8B8A4', '#4A4038', '01'],
    ['#DFD9CE', '#B4A99A', '#3B342E', '02'],
    ['#EDE4D8', '#C9B39B', '#54453B', '03'],
    ['#E3DCD2', '#ABA194', '#2F2A25', '04'],
    ['#E9E1DA', '#C1B0A2', '#473D35', '05'],
    ['#DCE2DE', '#A8B5AD', '#2D3A34', '06'],
    ['#EAE3DC', '#C7B6A8', '#4F4339', '07'],
    ['#E5DFE6', '#B9AEBE', '#3B3340', '08'],
    ['#ECE4D5', '#C8B899', '#4A402E', '09']
  ];
  builderSamplePhotos = tones.map(([c1, c2, ink, num]) => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1200;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 1200);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    x.fillStyle = g;
    x.fillRect(0, 0, 900, 1200);
    // Soft studio silhouette
    x.fillStyle = ink;
    x.globalAlpha = 0.22;
    x.beginPath();
    x.arc(450, 410, 145, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.ellipse(450, 880, 260, 320, 0, Math.PI, 0, false);
    x.fill();
    x.globalAlpha = 0.55;
    x.fillStyle = '#FFFFFF';
    x.font = "700 32px 'Space Grotesk', sans-serif";
    x.textAlign = 'center';
    x.fillText('SAMPLE POSE ' + num, 450, 1110);
    return c;
  });
  builderSampleLoading = false;
}

function builderPreviewPhotos() {
  if (typeof capturedPhotos !== 'undefined' && Array.isArray(capturedPhotos) && capturedPhotos.length) {
    return typeof getFilteredPhotos === 'function' ? getFilteredPhotos(capturedPhotos) : capturedPhotos;
  }
  builderLoadSamplePhotos();
  return builderSamplePhotos;
}

function builderStarterItems(mode) {
  if (mode === 'receipt') {
    return [
      {
        id: builderUid('txt'), type: 'text', name: 'Event Title',
        text: '{eventName}',
        x: 38, y: 24, w: 500, h: 64,
        fontFamily: "'Playfair Display', serif", fontSize: 42, fontWeight: '900',
        italic: false, uppercase: true, color: '#000000', opacity: 1,
        bgColor: '', bgOpacity: 1, bgRadius: 0, bgPadding: 8, align: 'center', letterSpacing: 1, rotation: 0
      },
      {
        id: builderUid('txt'), type: 'text', name: 'Event Date',
        text: '{date}',
        x: 38, y: 84, w: 500, h: 36,
        fontFamily: "'Courier Prime', monospace", fontSize: 18, fontWeight: '700',
        italic: false, uppercase: true, color: '#000000', opacity: 1,
        bgColor: '', bgOpacity: 1, bgRadius: 0, bgPadding: 6, align: 'center', letterSpacing: 2, rotation: 0
      },
      {
        id: builderUid('slot'), type: 'slot', name: 'Photo Slot 1',
        x: 48, y: 138, w: 480, h: 260, pose: 1, fitMode: 'cover', cropZoom: 1, cropX: 0, cropY: 0,
        slotFilter: 'none', brightness: 100, contrast: 100, frameStyle: 'none',
        radius: 8, borderWidth: 4, borderColor: '#000000', opacity: 1, rotation: 0
      },
      {
        id: builderUid('slot'), type: 'slot', name: 'Photo Slot 2',
        x: 48, y: 418, w: 480, h: 260, pose: 2, fitMode: 'cover', cropZoom: 1, cropX: 0, cropY: 0,
        slotFilter: 'none', brightness: 100, contrast: 100, frameStyle: 'none',
        radius: 8, borderWidth: 4, borderColor: '#000000', opacity: 1, rotation: 0
      },
      {
        id: builderUid('slot'), type: 'slot', name: 'Photo Slot 3',
        x: 48, y: 698, w: 480, h: 260, pose: 3, fitMode: 'cover', cropZoom: 1, cropX: 0, cropY: 0,
        slotFilter: 'none', brightness: 100, contrast: 100, frameStyle: 'none',
        radius: 8, borderWidth: 4, borderColor: '#000000', opacity: 1, rotation: 0
      },
      {
        id: builderUid('txt'), type: 'text', name: 'Footer Note',
        text: '{note}',
        x: 38, y: 974, w: 500, h: 48,
        fontFamily: "'Courier Prime', monospace", fontSize: 20, fontWeight: '700',
        italic: false, uppercase: false, color: '#000000', opacity: 1,
        bgColor: '', bgOpacity: 1, bgRadius: 0, bgPadding: 6, align: 'center', letterSpacing: 0, rotation: 0
      },
      {
        id: builderUid('stk'), type: 'sticker', name: 'Barcode Stamp',
        kind: 'vector', stickerKey: 'barcode', x: 168, y: 1020, w: 240, h: 64,
        color: '#000000', opacity: 1, rotation: 0
      }
    ];
  }

  if (mode === '2x6') {
    const slots = [];
    for (let s = 0; s < 2; s++) {
      const ox = s * 600;
      const sideLabel = s === 0 ? 'L' : 'R';
      for (let i = 0; i < 3; i++) {
        slots.push({
          id: builderUid('slot'), type: 'slot', name: `Strip ${sideLabel} · Pose ${i + 1}`,
          x: ox + 46, y: 60 + i * 440, w: 508, h: 410, pose: i + 1,
          fitMode: 'cover', cropZoom: 1, cropX: 0, cropY: 0, slotFilter: 'none', brightness: 100, contrast: 100, frameStyle: 'none',
          radius: 12, borderWidth: 8, borderColor: '#ffffff', opacity: 1, rotation: 0
        });
      }
      slots.push({
        id: builderUid('txt'), type: 'text', name: `Strip ${sideLabel} · Title`,
        text: '{eventName}',
        x: ox + 40, y: 1410, w: 520, h: 90,
        fontFamily: "'Playfair Display', serif", fontSize: 44, fontWeight: '700',
        italic: false, uppercase: true, color: '#111111', opacity: 1,
        bgColor: '', bgOpacity: 1, bgRadius: 16, bgPadding: 14, align: 'center', letterSpacing: 2, rotation: 0
      });
      slots.push({
        id: builderUid('txt'), type: 'text', name: `Strip ${sideLabel} · Date`,
        text: '{date}',
        x: ox + 40, y: 1500, w: 520, h: 56,
        fontFamily: "'Space Grotesk', sans-serif", fontSize: 24, fontWeight: '600',
        italic: false, uppercase: true, color: '#6b665a', opacity: 1,
        bgColor: '', bgOpacity: 1, bgRadius: 12, bgPadding: 10, align: 'center', letterSpacing: 3, rotation: 0
      });
    }
    return slots;
  }

  if (mode === '4x6l') {
    return [
      {
        id: builderUid('slot'), type: 'slot', name: 'Main Portrait',
        x: 60, y: 60, w: 1080, h: 1080, pose: 1,
        fitMode: 'cover', cropZoom: 1, cropX: 0, cropY: 0, slotFilter: 'none', brightness: 100, contrast: 100, frameStyle: 'none',
        radius: 20, borderWidth: 12, borderColor: '#ffffff', opacity: 1, rotation: 0
      },
      {
        id: builderUid('txt'), type: 'text', name: 'Event Title',
        text: '{eventName}',
        x: 1180, y: 420, w: 560, h: 140,
        fontFamily: "'Playfair Display', serif", fontSize: 56, fontWeight: '700',
        italic: false, uppercase: false, color: '#111111', opacity: 1,
        bgColor: '', bgOpacity: 1, bgRadius: 16, bgPadding: 16, align: 'center', letterSpacing: 0, rotation: 0
      },
      {
        id: builderUid('txt'), type: 'text', name: 'Event Date',
        text: '{date}',
        x: 1180, y: 560, w: 560, h: 70,
        fontFamily: "'Space Grotesk', sans-serif", fontSize: 28, fontWeight: '600',
        italic: false, uppercase: true, color: '#6b665a', opacity: 1,
        bgColor: '', bgOpacity: 1, bgRadius: 12, bgPadding: 10, align: 'center', letterSpacing: 2, rotation: 0
      },
      {
        id: builderUid('stk'), type: 'sticker', name: 'Accent Sparkle',
        kind: 'vector', stickerKey: 'sparkle', x: 1410, y: 260, w: 110, h: 110,
        color: '#C2A676', opacity: 1, rotation: 0
      }
    ];
  }

  return [
    {
      id: builderUid('slot'), type: 'slot', name: 'Hero Photo (Pose 1)',
      x: 90, y: 90, w: 1020, h: 720, pose: 1,
      fitMode: 'cover', cropZoom: 1, cropX: 0, cropY: 0, slotFilter: 'none', brightness: 100, contrast: 100, frameStyle: 'none',
      radius: 18, borderWidth: 12, borderColor: '#ffffff', opacity: 1, rotation: 0
    },
    {
      id: builderUid('slot'), type: 'slot', name: 'Left Photo (Pose 2)',
      x: 90, y: 840, w: 495, h: 520, pose: 2,
      fitMode: 'cover', cropZoom: 1, cropX: 0, cropY: 0, slotFilter: 'none', brightness: 100, contrast: 100, frameStyle: 'none',
      radius: 18, borderWidth: 12, borderColor: '#ffffff', opacity: 1, rotation: 0
    },
    {
      id: builderUid('slot'), type: 'slot', name: 'Right Photo (Pose 3)',
      x: 615, y: 840, w: 495, h: 520, pose: 3,
      fitMode: 'cover', cropZoom: 1, cropX: 0, cropY: 0, slotFilter: 'none', brightness: 100, contrast: 100, frameStyle: 'none',
      radius: 18, borderWidth: 12, borderColor: '#ffffff', opacity: 1, rotation: 0
    },
    {
      id: builderUid('txt'), type: 'text', name: 'Event Title',
      text: '{eventName}',
      x: 120, y: 1430, w: 960, h: 110,
      fontFamily: "'Playfair Display', serif", fontSize: 64, fontWeight: '700',
      italic: false, uppercase: false, color: '#28231F', opacity: 1,
      bgColor: '', bgOpacity: 1, bgRadius: 16, bgPadding: 16, align: 'center', letterSpacing: 0, rotation: 0
    },
    {
      id: builderUid('txt'), type: 'text', name: 'Event Date',
      text: '{date}',
      x: 120, y: 1545, w: 960, h: 64,
      fontFamily: "'Space Grotesk', sans-serif", fontSize: 28, fontWeight: '600',
      italic: false, uppercase: true, color: '#6b665a', opacity: 1,
      bgColor: '', bgOpacity: 1, bgRadius: 12, bgPadding: 10, align: 'center', letterSpacing: 3, rotation: 0
    },
    {
      id: builderUid('stk'), type: 'sticker', name: 'Accent Mark',
      kind: 'vector', stickerKey: 'sparkle', x: 1020, y: 1435, w: 90, h: 90,
      color: '#C2A676', opacity: 1, rotation: 10
    }
  ];
}

function builderEnsureStudioDefaults() {
  if (!Array.isArray(config.customLayouts4R)) config.customLayouts4R = [];
  if (!Array.isArray(config.customReceiptLayouts)) config.customReceiptLayouts = [];
  if (!config.eventCustomLayouts || typeof config.eventCustomLayouts !== 'object') config.eventCustomLayouts = {};
  if (!config.customStickerImages4R || typeof config.customStickerImages4R !== 'object') config.customStickerImages4R = {};
  if (!config.customLayoutAssets || typeof config.customLayoutAssets !== 'object') config.customLayoutAssets = {};
  if (!Array.isArray(config.customFonts4R)) config.customFonts4R = [];
  if (!config.brandKit || typeof config.brandKit !== 'object') {
    config.brandKit = {
      logos: [],
      colors: ['#28231F', '#F5F2EB', '#EAE5DA', '#C2A676', '#544F49', '#FFFFFF'],
      assets: [],
      defaultText: '',
      defaultFooter: 'Keep this memory forever.'
    };
  }
  if (!config.layoutBuilderDrafts || typeof config.layoutBuilderDrafts !== 'object') {
    config.layoutBuilderDrafts = { autosave: null, versions: {} };
  }
}

function builderInitNewDraftState(draft, isStarterPreset) {
  if (typeof normalizeCustomLayout === 'function') normalizeCustomLayout(draft);
  if (isStarterPreset) {
    draft.variationSlotSignature = builderComputeSlotSignature(draft.items);
  }
  return draft;
}

function builderInit() {}

function initLayoutBuilder() {
  builderEnsureStudioDefaults();
  preloadCustomStickers();
  if (typeof preloadCustomLayoutAssets === 'function') preloadCustomLayoutAssets();
  if (typeof loadCustomUploadedFonts === 'function') loadCustomUploadedFonts();
  builderRenderElementLibrary();
  builderRenderSavedList();
  builderRenderTemplateLibrary();
  builderCheckAutosaveBanner();
  if (!builderDraft) {
    if (config.customLayouts4R.length) {
      builderLoadLayout(config.customLayouts4R[0].id, true);
    } else if (config.customReceiptLayouts.length) {
      builderLoadLayout(config.customReceiptLayouts[0].id, true);
    } else {
      builderNewLayout('4x6', true);
    }
  } else {
    builderSyncMetaInputs();
    renderBuilderCanvas();
    builderRenderInspector();
    builderRenderLayers();
  }
}

function builderNextCode(isReceipt) {
  const list = isReceipt ? config.customReceiptLayouts : config.customLayouts4R;
  const n = ((list && list.length) || 0) + 1;
  return (isReceipt ? 'R' : 'C') + n;
}

function builderSetSelection(ids, primaryId) {
  const validIds = new Set((builderDraft && builderDraft.items || []).map(i => i.id));
  const clean = [];
  (Array.isArray(ids) ? ids : []).forEach(id => {
    if (validIds.has(id) && !clean.includes(id)) clean.push(id);
  });
  builderSelectedIds = clean;
  if (primaryId && clean.includes(primaryId)) builderSelectedId = primaryId;
  else builderSelectedId = clean.length ? clean[clean.length - 1] : null;
}

function builderSelectedItems() {
  if (!builderDraft) return [];
  const set = new Set(builderSelectedIds);
  if (builderSelectedId) set.add(builderSelectedId);
  return (builderDraft.items || []).filter(it => set.has(it.id));
}

function builderSelectedItem() {
  if (!builderDraft || !builderSelectedId) return null;
  return (builderDraft.items || []).find(it => it.id === builderSelectedId) || null;
}

function builderNewLayout(mode, skipGuard) {
  if (!skipGuard && !builderGuardUnsaved(() => builderNewLayout(mode, true))) return;
  builderResetHistory();
  const isReceipt = mode === 'receipt';
  const isDouble = mode === '2x6';
  const size = isReceipt ? 'receipt' : (mode === '4x6l' ? '4x6l' : '4x6');
  const code = builderNextCode(isReceipt);
  const starterCount = mode === '4x6l' ? 1 : 3;
  builderDraft = {
    id: builderUid(isReceipt ? 'custom_rcpt' : 'custom'),
    name: isReceipt ? 'Custom Receipt' : (isDouble ? 'Custom 2×6 Strip' : (mode === '4x6l' ? 'Custom Landscape' : 'Custom Layout')),
    code,
    size,
    doubleStrip: isDouble,
    cutLine: isDouble,
    photoVariation: starterCount,
    variationVariant: 'classic',
    bgType: 'solid',
    bgColor: isReceipt ? '#ffffff' : '#fffdf6',
    bgColor2: '#EAE5DA',
    bgGradientAngle: 135,
    textureType: 'none',
    textureOpacity: 0.35,
    bgImageData: '',
    items: builderStarterItems(mode)
  };
  builderInitNewDraftState(builderDraft, true);
  builderCropPanMode = false;
  builderSetSelection(builderDraft.items[0] ? [builderDraft.items[0].id] : []);
  builderSyncBgCache();
  builderSyncMetaInputs();
  builderRenderSavedList();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderLoadLayout(id, skipGuard) {
  if (!skipGuard && builderDraft && builderDraft.id !== id && !builderGuardUnsaved(() => builderLoadLayout(id, true))) return;
  builderResetHistory();
  const found = (config.customLayouts4R || []).find(l => l.id === id)
    || (config.customReceiptLayouts || []).find(l => l.id === id);
  if (!found) return;
  builderDraft = builderClone(found);
  builderInitNewDraftState(builderDraft, false);
  builderDraft.bgImageData = (config.layoutDesigns4R && config.layoutDesigns4R[id]) || '';
  builderCropPanMode = false;
  builderSetSelection(builderDraft.items[0] ? [builderDraft.items[0].id] : []);
  builderSyncBgCache();
  builderSyncMetaInputs();
  builderRenderSavedList();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

/* ---------- Dynamic Photo Variations (1, 2, 3, 4, 6, 9) ---------- */

function builderFormatKey(draft) {
  const d = draft || builderDraft;
  if (!d) return '4x6';
  if (d.size === 'receipt') {
    const pw = (typeof config !== 'undefined' && config.paperWidth) || 576;
    return pw <= 420 ? 'receipt_58' : 'receipt_80';
  }
  if (d.doubleStrip) return '2x6';
  return d.size === '4x6l' ? '4x6l' : '4x6';
}

function builderAllowedVariations(formatKey) {
  if (formatKey === '2x6' || formatKey === 'receipt_58') return [1, 2, 3, 4, 6];
  return [1, 2, 3, 4, 6, 9];
}

function builderComputeSlotSignature(items) {
  const slots = (items || []).filter(it => it && it.type === 'slot').map(it => ({
    p: Number(it.pose) || 1,
    x: Math.round(Number(it.x) || 0),
    y: Math.round(Number(it.y) || 0),
    w: Math.round(Number(it.w) || 0),
    h: Math.round(Number(it.h) || 0),
    m: it.maskShape || 'rect',
    r: Math.round(Number(it.rotation) || 0)
  }));
  return JSON.stringify(slots);
}

function builderHasCustomizedSlots(draft) {
  const d = draft || builderDraft;
  if (!d) return false;
  const existingSlots = (d.items || []).filter(it => it && it.type === 'slot');
  if (!existingSlots.length) return false;
  if (!d.variationSlotSignature) return true;
  return d.variationSlotSignature !== builderComputeSlotSignature(d.items);
}

function builderMakeVariationSlot(x, y, w, h, pose, idx, count, variant, isReceipt, labelPrefix) {
  let maskShape = 'rect';
  let radius = isReceipt ? 8 : 16;
  let rotation = 0;
  let borderWidth = isReceipt ? 4 : 10;
  const tiltAngles = [-2.5, 2.2, -1.8, 2.4, -2.0, 1.6, -2.2, 2.0, -1.5];

  if (variant === 'arch') {
    maskShape = (idx === 0 || count <= 3) ? 'arch' : (idx % 2 === 0 ? 'rounded' : 'oval');
    radius = isReceipt ? 16 : 30;
  } else if (variant === 'tilt') {
    maskShape = 'rounded';
    radius = isReceipt ? 10 : 18;
    borderWidth = isReceipt ? 6 : 14;
    rotation = count === 1 ? -1.5 : tiltAngles[idx % tiltAngles.length];
  }

  return {
    id: builderUid('slot'),
    type: 'slot',
    name: `${labelPrefix || ''}${labelPrefix ? ' · ' : ''}Photo Slot ${pose}`,
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(40, Math.round(w)),
    h: Math.max(40, Math.round(h)),
    pose,
    maskShape,
    fitMode: 'cover',
    cropZoom: 1,
    cropX: 0,
    cropY: 0,
    slotFilter: 'none',
    brightness: 100,
    contrast: 100,
    saturation: 100,
    grayscale: 0,
    frameStyle: 'none',
    radius,
    borderWidth,
    borderColor: isReceipt ? '#000000' : '#ffffff',
    opacity: 1,
    rotation
  };
}

function builderGenerateVariationSlots(formatKey, count, variantStyle, pageW, pageH) {
  const variant = variantStyle || 'classic';
  const isReceipt = formatKey === 'receipt_80' || formatKey === 'receipt_58';
  const out = [];

  if (formatKey === '2x6') {
    const stripW = Math.round(pageW / 2);
    const padX = 42;
    const padY = 60;
    const innerW = stripW - padX * 2;
    const footSafe = 420;
    const availH = pageH - padY - footSafe;
    const specs = [];
    if (count === 1) {
      specs.push([padX, padY + 60, innerW, availH - 120, 1]);
    } else if (count === 2) {
      const gap = 36;
      const h = (availH - gap) / 2;
      specs.push([padX, padY, innerW, h, 1], [padX, padY + h + gap, innerW, h, 2]);
    } else if (count === 3) {
      const gap = 30;
      const h = (availH - gap * 2) / 3;
      for (let i = 0; i < 3; i++) specs.push([padX, padY + i * (h + gap), innerW, h, i + 1]);
    } else if (count === 4) {
      const gap = 24;
      const h = (availH - gap * 3) / 4;
      for (let i = 0; i < 4; i++) specs.push([padX, padY + i * (h + gap), innerW, h, i + 1]);
    } else if (count === 6) {
      const gapX = 20, gapY = 26;
      const w = (innerW - gapX) / 2;
      const h = (availH - gapY * 2) / 3;
      let p = 1;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          specs.push([padX + c * (w + gapX), padY + r * (h + gapY), w, h, p++]);
        }
      }
    }
    ['L', 'R'].forEach((side, sIdx) => {
      const ox = sIdx * stripW;
      specs.forEach(([sx, sy, sw, sh, pose], idx) => {
        out.push(builderMakeVariationSlot(ox + sx, sy, sw, sh, pose, idx, count, variant, false, `Strip ${side}`));
      });
    });
    return out;
  }

  if (isReceipt) {
    const padX = Math.round(pageW * 0.08);
    const innerW = pageW - padX * 2;
    const topY = 136;
    const availH = Math.max(420, pageH - 274);
    if (count === 1) {
      out.push(builderMakeVariationSlot(padX, topY + 60, innerW, Math.min(availH - 120, Math.round(innerW * 1.35)), 1, 0, count, variant, true));
    } else if (count === 2) {
      const gap = 26;
      const h = (availH - gap) / 2;
      out.push(builderMakeVariationSlot(padX, topY, innerW, h, 1, 0, count, variant, true));
      out.push(builderMakeVariationSlot(padX, topY + h + gap, innerW, h, 2, 1, count, variant, true));
    } else if (count === 3) {
      const gap = 20;
      const h = (availH - gap * 2) / 3;
      for (let i = 0; i < 3; i++) {
        out.push(builderMakeVariationSlot(padX, topY + i * (h + gap), innerW, h, i + 1, i, count, variant, true));
      }
    } else if (count === 4) {
      const gap = 16;
      const h = (availH - gap * 3) / 4;
      for (let i = 0; i < 4; i++) {
        out.push(builderMakeVariationSlot(padX, topY + i * (h + gap), innerW, h, i + 1, i, count, variant, true));
      }
    } else if (count === 6) {
      const gapX = 16, gapY = 20;
      const w = (innerW - gapX) / 2;
      const h = (availH - gapY * 2) / 3;
      let p = 1;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          out.push(builderMakeVariationSlot(padX + c * (w + gapX), topY + r * (h + gapY), w, h, p, p - 1, count, variant, true));
          p++;
        }
      }
    } else if (count === 9) {
      const gapX = 12, gapY = 16;
      const w = (innerW - gapX * 2) / 3;
      const h = (availH - gapY * 2) / 3;
      let p = 1;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          out.push(builderMakeVariationSlot(padX + c * (w + gapX), topY + r * (h + gapY), w, h, p, p - 1, count, variant, true));
          p++;
        }
      }
    }
    return out;
  }

  if (formatKey === '4x6l') {
    const padX = 72;
    const padY = 68;
    const innerW = pageW - padX * 2;
    const availH = pageH - padY - 190;
    if (count === 1) {
      out.push(builderMakeVariationSlot(60, 60, 1080, 1080, 1, 0, count, variant, false));
    } else if (count === 2) {
      const gap = 36;
      const w = (innerW - gap) / 2;
      out.push(builderMakeVariationSlot(padX, padY, w, availH, 1, 0, count, variant, false));
      out.push(builderMakeVariationSlot(padX + w + gap, padY, w, availH, 2, 1, count, variant, false));
    } else if (count === 3) {
      const gap = 30;
      const w = (innerW - gap * 2) / 3;
      for (let i = 0; i < 3; i++) {
        out.push(builderMakeVariationSlot(padX + i * (w + gap), padY, w, availH, i + 1, i, count, variant, false));
      }
    } else if (count === 4) {
      const gapX = 32, gapY = 28;
      const w = (innerW - gapX) / 2;
      const h = (availH - gapY) / 2;
      let p = 1;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          out.push(builderMakeVariationSlot(padX + c * (w + gapX), padY + r * (h + gapY), w, h, p, p - 1, count, variant, false));
          p++;
        }
      }
    } else if (count === 6) {
      const gapX = 28, gapY = 28;
      const w = (innerW - gapX * 2) / 3;
      const h = (availH - gapY) / 2;
      let p = 1;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          out.push(builderMakeVariationSlot(padX + c * (w + gapX), padY + r * (h + gapY), w, h, p, p - 1, count, variant, false));
          p++;
        }
      }
    } else if (count === 9) {
      const gapX = 26, gapY = 22;
      const gridAvailH = pageH - padY - 150;
      const w = (innerW - gapX * 2) / 3;
      const h = (gridAvailH - gapY * 2) / 3;
      let p = 1;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          out.push(builderMakeVariationSlot(padX + c * (w + gapX), padY + r * (h + gapY), w, h, p, p - 1, count, variant, false));
          p++;
        }
      }
    }
    return out;
  }

  // Default 4x6 Portrait (1200 x 1800)
  const padX = 84;
  const padY = 84;
  const innerW = pageW - padX * 2;
  const availH = pageH - padY - 370;
  if (count === 1) {
    out.push(builderMakeVariationSlot(100, 110, 1000, 1260, 1, 0, count, variant, false));
  } else if (count === 2) {
    const gap = 36;
    const h = (availH - gap) / 2;
    out.push(builderMakeVariationSlot(padX, padY, innerW, h, 1, 0, count, variant, false));
    out.push(builderMakeVariationSlot(padX, padY + h + gap, innerW, h, 2, 1, count, variant, false));
  } else if (count === 3) {
    if (variant === 'arch') {
      const w = (innerW - 28) / 2;
      out.push(builderMakeVariationSlot(padX, padY, innerW, 690, 1, 0, count, variant, false));
      out.push(builderMakeVariationSlot(padX, padY + 720, w, 560, 2, 1, count, variant, false));
      out.push(builderMakeVariationSlot(padX + w + 28, padY + 720, w, 560, 3, 2, count, variant, false));
    } else {
      const w = (innerW - 30) / 2;
      out.push(builderMakeVariationSlot(90, 90, 1020, 720, 1, 0, count, variant, false));
      out.push(builderMakeVariationSlot(90, 840, 495, 520, 2, 1, count, variant, false));
      out.push(builderMakeVariationSlot(615, 840, 495, 520, 3, 2, count, variant, false));
    }
  } else if (count === 4) {
    const gapX = 32, gapY = 32;
    const w = (innerW - gapX) / 2;
    const h = (availH - gapY) / 2;
    let p = 1;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        out.push(builderMakeVariationSlot(padX + c * (w + gapX), padY + r * (h + gapY), w, h, p, p - 1, count, variant, false));
        p++;
      }
    }
  } else if (count === 6) {
    const gapX = 30, gapY = 28;
    const w = (innerW - gapX) / 2;
    const h = (availH - gapY * 2) / 3;
    let p = 1;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        out.push(builderMakeVariationSlot(padX + c * (w + gapX), padY + r * (h + gapY), w, h, p, p - 1, count, variant, false));
        p++;
      }
    }
  } else if (count === 9) {
    const gapX = 24, gapY = 24;
    const gridH = pageH - padY - 340;
    const w = (innerW - gapX * 2) / 3;
    const h = (gridH - gapY * 2) / 3;
    let p = 1;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        out.push(builderMakeVariationSlot(padX + c * (w + gapX), padY + r * (h + gapY), w, h, p, p - 1, count, variant, false));
        p++;
      }
    }
  }
  return out;
}

function builderRenderVariationBar() {
  const varBar = document.getElementById('builder-variation-bar');
  if (!builderDraft) return;
  if (varBar) varBar.hidden = !!builderDraft.originClassicId;
  if (builderDraft.originClassicId) return;
  const fk = builderFormatKey(builderDraft);
  const allowed = builderAllowedVariations(fk);
  const curCount = Number(builderDraft.photoVariation) || (typeof customLayoutPoseCount === 'function' ? customLayoutPoseCount(builderDraft) : 3);
  const curStyle = builderDraft.variationVariant || 'classic';
  const styleEl = document.getElementById('builder-variation-style');
  if (styleEl) styleEl.value = curStyle;

  const btns = document.querySelectorAll('#builder-variation-btns .studio-variation-btn');
  btns.forEach(btn => {
    const c = parseInt(btn.dataset.count, 10);
    const ok = allowed.includes(c);
    btn.disabled = !ok;
    btn.title = ok ? `Arrange ${c} photo${c > 1 ? 's' : ''}` : '9-photo grid not available on narrow 2×6 strip or 58mm roll';
    btn.classList.toggle('active', ok && curCount === c);
  });

  const note = document.getElementById('builder-variation-note');
  if (note) {
    const custom = builderHasCustomizedSlots(builderDraft);
    const fmtLabel = fk === 'receipt_58' ? '58mm Receipt' : (fk === 'receipt_80' ? '80mm Receipt' : (fk === '2x6' ? '2×6 Strip' : (fk === '4x6l' ? '4×6 Landscape' : '4×6 Portrait')));
    note.textContent = `${fmtLabel} · ${curCount} Photo${curCount > 1 ? 's' : ''}${custom ? ' (Custom edited)' : ''}`;
  }
}

function builderApplyVariation(count, variantStyle) {
  if (!builderDraft) return;
  const fk = builderFormatKey(builderDraft);
  const allowed = builderAllowedVariations(fk);
  const targetCount = allowed.includes(count) ? count : (allowed.includes(3) ? 3 : allowed[0]);
  const style = variantStyle || builderDraft.variationVariant || 'classic';
  const dims = builderPageDims(builderDraft);
  const newSlots = builderGenerateVariationSlots(fk, targetCount, style, dims.w, dims.h);
  if (!newSlots.length) return;

  const firstSlotIdx = (builderDraft.items || []).findIndex(it => it && it.type === 'slot');
  const nonSlots = (builderDraft.items || []).filter(it => it && it.type !== 'slot');
  const insertAt = firstSlotIdx >= 0 ? Math.min(firstSlotIdx, nonSlots.length) : 0;
  nonSlots.splice(insertAt, 0, ...newSlots);

  builderDraft.items = nonSlots;
  builderDraft.photoVariation = targetCount;
  builderDraft.variationVariant = style;
  if (typeof normalizeCustomLayout === 'function') normalizeCustomLayout(builderDraft);
  builderDraft.variationSlotSignature = builderComputeSlotSignature(builderDraft.items);

  builderCropPanMode = false;
  builderSetSelection(newSlots[0] ? [newSlots[0].id] : []);
  builderRenderVariationBar();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  if (typeof showToast === 'function') {
    showToast(`Applied ${targetCount}-photo arrangement (${style}). Backgrounds & decorations kept.`);
  }
}

function builderSelectVariation(count, variantStyle) {
  if (!builderDraft) return;
  const fk = builderFormatKey(builderDraft);
  const allowed = builderAllowedVariations(fk);
  const targetCount = count !== null && count !== undefined
    ? Number(count)
    : (Number(builderDraft.photoVariation) || (typeof customLayoutPoseCount === 'function' ? customLayoutPoseCount(builderDraft) : 3));
  if (!allowed.includes(targetCount)) {
    if (typeof showToast === 'function') showToast(`${targetCount}-photo arrangement is unavailable for this format.`);
    return;
  }
  const targetStyle = variantStyle || (document.getElementById('builder-variation-style') || {}).value || builderDraft.variationVariant || 'classic';

  if (builderHasCustomizedSlots(builderDraft)) {
    builderPendingVariation = { count: targetCount, style: targetStyle };
    const msgEl = document.getElementById('builder-variation-message');
    if (msgEl) {
      msgEl.textContent = `You have customized your photo slots. Switch to the ${targetCount}-photo arrangement? Backgrounds, branding, text, and decorations will be preserved.`;
    }
    const modal = document.getElementById('builder-variation-modal');
    if (modal) {
      modal.classList.add('active');
      return;
    }
  }
  builderApplyVariation(targetCount, targetStyle);
}

function builderResolveVariationSwitch(confirmed) {
  const modal = document.getElementById('builder-variation-modal');
  if (modal) modal.classList.remove('active');
  const pending = builderPendingVariation;
  builderPendingVariation = null;
  if (!confirmed) {
    builderRenderVariationBar();
    return;
  }
  if (pending) builderApplyVariation(pending.count, pending.style);
}

function builderSyncBgCache() {
  const src = (builderDraft && builderDraft.bgImageData) || '';
  if (!src) {
    builderBgImg = null;
    builderBgSrc = '';
    return;
  }
  if (builderBgSrc === src && builderBgImg) return;
  builderBgSrc = src;
  const img = new Image();
  img.onload = () => {
    builderBgImg = img;
    renderBuilderCanvas();
  };
  img.src = src;
  builderBgImg = img;
}

function builderSyncEventChrome() {
  const banner = document.getElementById('builder-event-banner');
  const titleEl = document.getElementById('builder-event-title');
  const metaEl = document.getElementById('builder-event-meta');
  const headerRow = document.querySelector('.builder-card .builder-header-row');
  const savedBar = document.querySelector('.builder-card .builder-saved-bar');
  const sigLib = document.getElementById('builder-sig-library');
  const saveAsNewBtn = document.getElementById('builder-save-new-layout-btn');
  const saveBtn = document.getElementById('builder-save-layout-btn');
  const dupBtn = document.getElementById('builder-duplicate-layout-btn');
  const delBtn = document.getElementById('builder-delete-layout-btn');
  const sizeSel = document.getElementById('builder-size');
  const inEvent = !!builderEventSession;
  if (banner) banner.hidden = !inEvent;
  if (headerRow) headerRow.hidden = inEvent;
  if (savedBar) savedBar.hidden = inEvent;
  if (sigLib) sigLib.hidden = inEvent;
  if (saveAsNewBtn) saveAsNewBtn.hidden = inEvent;
  if (saveBtn) saveBtn.textContent = inEvent ? 'Save Event Copy' : 'Save Layout';
  if (inEvent) {
    if (dupBtn) dupBtn.hidden = true;
    if (delBtn) delBtn.hidden = true;
    if (titleEl) {
      const evLabel = (builderEventSession && builderEventSession.presetName) ? builderEventSession.presetName : 'Event';
      titleEl.textContent = `Customizing "${(builderDraft && builderDraft.name) || 'Layout'}" for ${evLabel}`;
    }
    if (metaEl && builderDraft) {
      const dims = builderPageDims(builderDraft);
      const dpi = builderDraft.size === 'receipt' ? 203 : 300;
      metaEl.textContent = `${dims.w} × ${dims.h} px @ ${dpi} DPI · Changes apply only to this event; master template stays untouched.`;
    }
  }
  if (sizeSel) {
    sizeSel.disabled = !!(builderDraft && builderDraft.originClassicId);
    sizeSel.title = (builderDraft && builderDraft.originClassicId)
      ? 'Classic base templates use fixed print dimensions'
      : 'Sheet format & paper dimensions';
  }
  const classicBar = document.getElementById('builder-classic-controls');
  if (classicBar) {
    const isClassic = !!(builderDraft && builderDraft.originClassicId);
    classicBar.hidden = !isClassic;
    if (isClassic) {
      const isRcpt = builderDraft.size === 'receipt';
      const hfWrap = document.getElementById('builder-classic-hide-hf-wrap');
      const tfWrap = document.getElementById('builder-classic-text-fields');
      if (hfWrap) hfWrap.hidden = isRcpt;
      if (tfWrap) tfWrap.hidden = isRcpt;
      const chk = document.getElementById('builder-classic-hide-hf');
      if (chk) chk.checked = !!builderDraft.classicHideHeaderFooter;
      const ct = builderDraft.classicTexts || {};
      const tIn = document.getElementById('builder-classic-title');
      const sIn = document.getElementById('builder-classic-sub');
      const nIn = document.getElementById('builder-classic-note');
      if (tIn) tIn.value = ct.title !== undefined ? ct.title : '{eventName}';
      if (sIn) sIn.value = ct.sub !== undefined ? ct.sub : '{date}';
      if (nIn) nIn.value = ct.note !== undefined ? ct.note : '{note}';
    }
  }
}

function builderUpdateClassicControls() {
  if (!builderDraft || !builderDraft.originClassicId) return;
  const chk = document.getElementById('builder-classic-hide-hf');
  const tIn = document.getElementById('builder-classic-title');
  const sIn = document.getElementById('builder-classic-sub');
  const nIn = document.getElementById('builder-classic-note');
  builderDraft.classicHideHeaderFooter = !!(chk && chk.checked);
  builderDraft.classicTexts = {
    title: tIn ? tIn.value : '{eventName}',
    sub: sIn ? sIn.value : '{date}',
    note: nIn ? nIn.value : '{note}'
  };
  renderBuilderCanvas();
}

function builderSyncMetaInputs() {
  if (!builderDraft) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  set('builder-name', builderDraft.name || '');
  set('builder-code', builderDraft.code || builderNextCode(builderDraft.size === 'receipt'));
  set('builder-paper-width', String(config.paperWidth || 576));
  set('builder-size', builderDraft.size === 'receipt' ? 'receipt' : (builderDraft.doubleStrip ? '2x6' : (builderDraft.size || '4x6')));
  set('builder-bg-type', builderDraft.bgType || 'solid');
  set('builder-bg-color', builderDraft.bgColor || '#fffdf6');
  set('builder-bg-color2', builderDraft.bgColor2 || '#EAE5DA');
  set('builder-bg-angle', String(builderDraft.bgGradientAngle ?? 135));
  set('builder-texture', builderDraft.textureType || 'none');
  set('builder-texture-opacity', String(Math.round((builderDraft.textureOpacity ?? 0.35) * 100)));
  const gradWrap = document.getElementById('builder-bg-grad-wrap');
  if (gradWrap) gradWrap.hidden = (builderDraft.bgType || 'solid') !== 'gradient';

  const clearBtn = document.getElementById('builder-bg-clear');
  if (clearBtn) clearBtn.hidden = !builderDraft.bgImageData;
  const thermalWrap = document.getElementById('builder-thermal-wrap');
  if (thermalWrap) thermalWrap.hidden = builderDraft.size !== 'receipt';
  const paperWrap = document.getElementById('builder-paper-wrap');
  if (paperWrap) paperWrap.hidden = builderDraft.size !== 'receipt';
  const testBtn = document.getElementById('builder-print-test-btn');
  if (testBtn) testBtn.hidden = builderDraft.size !== 'receipt';
  const syncBtn = document.getElementById('builder-sync-strips-btn');
  if (syncBtn) syncBtn.hidden = !builderDraft.doubleStrip;

  const exists = (config.customLayouts4R || []).some(l => l.id === builderDraft.id)
    || (config.customReceiptLayouts || []).some(l => l.id === builderDraft.id);
  const delBtn = document.getElementById('builder-delete-layout-btn');
  const dupBtn = document.getElementById('builder-duplicate-layout-btn');
  if (delBtn) delBtn.hidden = !exists || !!builderEventSession;
  if (dupBtn) dupBtn.hidden = !builderDraft || !!builderEventSession;

  const multiBtn = document.getElementById('builder-multiselect-btn');
  if (multiBtn) multiBtn.classList.toggle('active', builderMultiSelectMode);
  builderRenderVariationBar();
  builderSyncEventChrome();
}

function builderUpdateMeta() {
  if (!builderDraft) return;
  const nameEl = document.getElementById('builder-name');
  const codeEl = document.getElementById('builder-code');
  if (nameEl) builderDraft.name = nameEl.value;
  if (codeEl) builderDraft.code = codeEl.value.trim() || builderNextCode(builderDraft.size === 'receipt');
  builderSyncEventChrome();
  renderBuilderCanvas();
}

function builderUpdateBackdrop() {
  if (!builderDraft) return;
  const typeEl = document.getElementById('builder-bg-type');
  const bgEl = document.getElementById('builder-bg-color');
  const bg2El = document.getElementById('builder-bg-color2');
  const angEl = document.getElementById('builder-bg-angle');
  const texEl = document.getElementById('builder-texture');
  const texOpEl = document.getElementById('builder-texture-opacity');
  if (typeEl) builderDraft.bgType = typeEl.value === 'gradient' ? 'gradient' : 'solid';
  if (bgEl) builderDraft.bgColor = bgEl.value;
  if (bg2El) builderDraft.bgColor2 = bg2El.value;
  if (angEl) builderDraft.bgGradientAngle = Number(angEl.value) || 0;
  if (texEl) builderDraft.textureType = texEl.value || 'none';
  if (texOpEl) builderDraft.textureOpacity = Math.max(0.05, Math.min(1, Number(texOpEl.value) / 100));
  const gradWrap = document.getElementById('builder-bg-grad-wrap');
  if (gradWrap) gradWrap.hidden = builderDraft.bgType !== 'gradient';
  renderBuilderCanvas();
}

function builderChangeSize(val) {
  if (!builderDraft) return;
  if (builderDraft.originClassicId) {
    if (typeof showToast === 'function') showToast('Classic base layouts have fixed dimensions. Add a custom template to switch dimensions.');
    builderSyncMetaInputs();
    return;
  }
  const oldDims = builderPageDims(builderDraft);
  builderDraft.doubleStrip = val === '2x6';
  builderDraft.cutLine = val === '2x6';
  builderDraft.size = val === 'receipt' ? 'receipt' : (val === '4x6l' ? '4x6l' : '4x6');
  const newDims = builderPageDims(builderDraft);
  if (oldDims.w !== newDims.w || oldDims.h !== newDims.h) {
    const sx = newDims.w / oldDims.w;
    const sy = newDims.h / oldDims.h;
    (builderDraft.items || []).forEach(it => {
      it.x = Math.round(it.x * sx);
      it.y = Math.round(it.y * sy);
      it.w = Math.max(20, Math.round(it.w * sx));
      it.h = Math.max(12, Math.round(it.h * sy));
      if (it.type === 'text' && it.fontSize) {
        it.fontSize = Math.max(12, Math.round(it.fontSize * Math.min(sx, sy)));
      }
      if ((it.type === 'slot' || it.type === 'image') && it.borderWidth) {
        it.borderWidth = Math.max(0, Math.round(it.borderWidth * Math.min(sx, sy)));
      }
      if ((it.type === 'shape' || it.type === 'frame') && it.strokeWidth) {
        it.strokeWidth = Math.max(1, Math.round(it.strokeWidth * Math.min(sx, sy)));
      }
    });
  }
  builderSyncMetaInputs();
  builderRenderVariationBar();
  renderBuilderCanvas();
  builderRenderInspector();
}

async function builderUploadBg(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file || !builderDraft) return;
  try {
    const check = builderValidateImageFile(file, { allowSvg: false });
    const dims = builderPageDims(builderDraft);
    const data = await loadImageFile(file, dims.w, dims.h, check.isPng ? 'image/png' : 'image/jpeg', 0.88);
    builderDraft.bgImageData = data;
    builderSyncBgCache();
    builderSyncMetaInputs();
    renderBuilderCanvas();
    showToast('Background image added to layout.');
  } catch (e) {
    showToast(e && e.message ? e.message : 'Could not read that background image.');
  }
}

function builderClearBg() {
  if (!builderDraft) return;
  builderDraft.bgImageData = '';
  builderSyncBgCache();
  builderSyncMetaInputs();
  renderBuilderCanvas();
}

function builderSelect(id, additive) {
  if (!id) {
    builderCropPanMode = false;
    builderSetSelection([]);
  } else if (additive || builderMultiSelectMode) {
    const next = builderSelectedIds.slice();
    const idx = next.indexOf(id);
    if (idx >= 0 && next.length > 1) {
      next.splice(idx, 1);
      builderSetSelection(next);
    } else if (idx < 0) {
      next.push(id);
      builderSetSelection(next, id);
    } else {
      builderSetSelection([id], id);
    }
    builderCropPanMode = false;
  } else {
    const item = (builderDraft && builderDraft.items || []).find(i => i.id === id);
    if (item && item.groupId) {
      const members = builderDraft.items.filter(i => i.groupId === item.groupId).map(i => i.id);
      builderSetSelection(members, id);
    } else {
      builderSetSelection([id], id);
    }
    if (!item || item.type !== 'slot') builderCropPanMode = false;
  }
  builderRenderOverlay();
  builderRenderInspector();
  builderRenderLayers();
}

function builderToggleMultiSelectMode() {
  builderMultiSelectMode = !builderMultiSelectMode;
  const btn = document.getElementById('builder-multiselect-btn');
  if (btn) btn.classList.toggle('active', builderMultiSelectMode);
  if (typeof showToast === 'function') {
    showToast(builderMultiSelectMode ? 'Multi-select ON: tap layers or canvas items to combine selection.' : 'Multi-select OFF.');
  }
}

/* ---------- Searchable Categorized Element Library & Insert Helpers ---------- */

const STUDIO_ELEMENT_CATEGORIES = [
  ['all', 'All'],
  ['shapes', 'Shapes'],
  ['lines', 'Lines & Arrows'],
  ['ribbons', 'Ribbons & Stamps'],
  ['icons', 'Icons'],
  ['frames', 'Frames & Borders'],
  ['patterns', 'Patterns'],
  ['stickers', 'Stickers'],
  ['uploads', 'Uploaded Art']
];

function builderUpdateLibraryButtons() {
  const libBtn = document.getElementById('builder-el-lib-toggle');
  const shpBtn = document.getElementById('builder-shape-toggle');
  const frmBtn = document.getElementById('builder-frame-toggle');
  const stkBtn = document.getElementById('builder-sticker-toggle');
  if (libBtn) libBtn.classList.toggle('active', builderElLibOpen && builderElLibCategory === 'all');
  if (shpBtn) shpBtn.classList.toggle('active', builderElLibOpen && builderElLibCategory === 'shapes');
  if (frmBtn) frmBtn.classList.toggle('active', builderElLibOpen && builderElLibCategory === 'frames');
  if (stkBtn) stkBtn.classList.toggle('active', builderElLibOpen && builderElLibCategory === 'stickers');
}

function builderToggleTray(which) {
  const mapped = which === 'shape' ? 'shapes' : (which === 'frame' ? 'frames' : (which === 'sticker' ? 'stickers' : (which || 'all')));
  const lib = document.getElementById('builder-element-library');
  if (!lib) return;
  if (builderElLibOpen && builderElLibCategory === mapped) {
    builderElLibOpen = false;
  } else {
    builderElLibOpen = true;
    builderElLibCategory = mapped;
  }
  lib.hidden = !builderElLibOpen;
  builderUpdateLibraryButtons();
  if (builderElLibOpen) builderRenderElementLibrary();
}

function builderCloseElementLibrary() {
  builderElLibOpen = false;
  const lib = document.getElementById('builder-element-library');
  if (lib) lib.hidden = true;
  builderUpdateLibraryButtons();
}

function builderToggleStickers() {
  builderToggleTray('stickers');
}

function builderSetElementCategory(cat) {
  builderElLibCategory = cat || 'all';
  builderUpdateLibraryButtons();
  builderRenderElementLibrary();
}

function builderSetElementSearch(q) {
  builderElLibQuery = String(q || '').trim().toLowerCase();
  builderRenderElementLibrary();
}

function builderAddSlot() {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const existingPoses = builderDraft.items.filter(i => i.type === 'slot').map(i => parseInt(i.pose, 10) || 1);
  const nextPose = Math.min(9, existingPoses.length ? Math.max(...existingPoses) + 1 : 1);
  const isReceipt = builderDraft.size === 'receipt';
  const w = Math.round(dims.w * (isReceipt ? 0.80 : 0.42));
  const h = Math.round(w * (isReceipt ? 0.56 : 0.85));
  const offset = (existingPoses.length % 5) * (isReceipt ? 24 : 36);
  const item = {
    id: builderUid('slot'),
    type: 'slot',
    name: 'Photo Slot ' + nextPose,
    x: Math.round((dims.w - w) / 2 + offset - (isReceipt ? 20 : 60)),
    y: Math.round((dims.h - h) / 2 + offset - 60),
    w, h,
    pose: nextPose,
    maskShape: 'rect',
    fitMode: 'cover',
    cropZoom: 1,
    cropX: 0,
    cropY: 0,
    slotFilter: 'none',
    brightness: 100,
    contrast: 100,
    saturation: 100,
    grayscale: 0,
    frameStyle: 'none',
    radius: isReceipt ? 8 : 16,
    borderWidth: isReceipt ? 4 : 10,
    borderColor: isReceipt ? '#000000' : '#ffffff',
    opacity: 1,
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSetSelection([item.id], item.id);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  builderRenderVariationBar();
}

function builderAddText(customText) {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const isReceipt = builderDraft.size === 'receipt';
  const item = {
    id: builderUid('txt'),
    type: 'text',
    name: customText ? String(customText).slice(0, 18) : 'Text Layer',
    text: customText || 'Your Event Title',
    x: Math.round(dims.w * 0.1),
    y: Math.round(dims.h * 0.78),
    w: Math.round(dims.w * 0.8),
    h: isReceipt ? 70 : 110,
    fontFamily: "'Playfair Display', serif",
    fontFallback: "'Space Grotesk', sans-serif",
    fontSize: isReceipt ? 34 : 56,
    fontWeight: '700',
    italic: false,
    uppercase: false,
    color: '#28231F',
    opacity: 1,
    bgColor: '',
    bgOpacity: 1,
    bgRadius: 20,
    bgPadding: 16,
    strokeColor: '#FFFFFF',
    strokeWidth: 0,
    shadowColor: 'rgba(0,0,0,0.28)',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    align: 'center',
    letterSpacing: 0,
    lineHeight: 1.18,
    textMode: 'horizontal',
    curveRadius: 240,
    curveDirection: 'up',
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSetSelection([item.id], item.id);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderAddShape(shapeType, label) {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const lineKinds = ['line', 'dashed-line', 'double-line', 'divider', 'arrow-right', 'arrow-double', 'curved-arrow', 'swash'];
  const isLine = lineKinds.includes(shapeType);
  const w = isLine ? Math.round(dims.w * 0.65) : Math.round(Math.min(dims.w, dims.h) * 0.28);
  const h = isLine
    ? ((shapeType === 'curved-arrow' || shapeType === 'swash') ? Math.round(w * 0.22) : (shapeType === 'arrow-right' || shapeType === 'arrow-double' ? 44 : 18))
    : (shapeType === 'pill' ? Math.round(w * 0.38) : (shapeType === 'arch' ? Math.round(w * 1.25) : w));
  const labels = {
    rect: 'Rectangle', pill: 'Pill Shape', circle: 'Circle', arch: 'Editorial Arch',
    diamond: 'Diamond', hexagon: 'Hexagon', star: 'Star Shape', heart: 'Heart Shape', scallop: 'Scallop Badge',
    line: 'Hairline Rule', 'dashed-line': 'Dashed Rule', 'double-line': 'Double Rule', divider: 'Diamond Divider',
    'arrow-right': 'Arrow', 'arrow-double': 'Double Arrow', 'curved-arrow': 'Curved Arrow', swash: 'Curve Flourish'
  };
  const isRcpt = builderDraft.size === 'receipt';
  const item = {
    id: builderUid('shp'),
    type: 'shape',
    name: label || labels[shapeType] || 'Shape',
    shapeType: shapeType || 'rect',
    x: Math.round((dims.w - w) / 2),
    y: Math.round((dims.h - h) / 2),
    w,
    h,
    fillColor: isLine ? '' : (isRcpt ? '#e5e7eb' : '#EAE5DA'),
    fillOpacity: 1,
    strokeColor: isRcpt ? '#000000' : '#28231F',
    strokeWidth: isLine ? 4 : 2,
    strokeStyle: shapeType === 'dashed-line' ? 'dashed' : 'solid',
    radius: shapeType === 'rect' ? 12 : 0,
    opacity: 1,
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSetSelection([item.id], item.id);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderAddFrame(frameStyle, label) {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const pad = Math.round(Math.min(dims.w, dims.h) * 0.06);
  const isRcpt = builderDraft.size === 'receipt';
  const item = {
    id: builderUid('frm'),
    type: 'frame',
    name: label ? ('Frame · ' + label) : ('Frame · ' + (frameStyle || 'double-hairline')),
    frameStyle: frameStyle || 'double-hairline',
    x: pad,
    y: pad,
    w: dims.w - pad * 2,
    h: dims.h - pad * 2,
    color: isRcpt ? '#000000' : '#28231F',
    secondaryColor: isRcpt ? '#000000' : '#C2A676',
    strokeWidth: isRcpt ? 3 : 4,
    radius: 0,
    opacity: 1,
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSetSelection([item.id], item.id);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderAddPattern(patternStyle, label) {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const w = Math.round(dims.w * 0.72);
  const h = Math.round(dims.h * 0.35);
  const isRcpt = builderDraft.size === 'receipt';
  const item = {
    id: builderUid('pat'),
    type: 'pattern',
    name: label ? ('Pattern · ' + label) : ('Pattern · ' + (patternStyle || 'polka')),
    patternStyle: patternStyle || 'polka',
    x: Math.round((dims.w - w) / 2),
    y: Math.round((dims.h - h) / 2),
    w,
    h,
    color: isRcpt ? '#000000' : '#28231F',
    secondaryColor: isRcpt ? '#888888' : '#C2A676',
    bgColor: '',
    patternScale: isRcpt ? 28 : 48,
    radius: 12,
    opacity: 0.45,
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSetSelection([item.id], item.id);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderAddImageFromAsset(assetKey, label, aspect) {
  if (!builderDraft || !assetKey) return;
  const dims = builderPageDims(builderDraft);
  const w = Math.round(dims.w * 0.34);
  const h = Math.max(40, Math.round(w / (aspect || 1)));
  const item = {
    id: builderUid('img'),
    type: 'image',
    name: label || 'Image Layer',
    assetKey,
    x: Math.round((dims.w - w) / 2),
    y: Math.round((dims.h - h) / 2),
    w,
    h,
    fitMode: 'contain',
    cropZoom: 1,
    cropX: 0,
    cropY: 0,
    radius: 0,
    borderWidth: 0,
    borderColor: '#FFFFFF',
    opacity: 1,
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSetSelection([item.id], item.id);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

const BUILDER_MAX_IMAGE_BYTES = 15 * 1024 * 1024;

function builderSanitizeAssetFilename(name) {
  const base = String(name || 'Graphic')
    .replace(/\.[^.]+$/, '')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
  return base || 'Graphic';
}

function builderValidateImageFile(file, opts) {
  const allowSvg = !opts || opts.allowSvg !== false;
  if (!file) throw new Error('No file selected.');
  const size = Number(file.size) || 0;
  if (size <= 0) throw new Error('Selected file is empty.');
  if (size > BUILDER_MAX_IMAGE_BYTES) throw new Error('Image file exceeds the 15 MB upload limit.');
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '');
  const isSvg = type === 'image/svg+xml' || /\.svg$/i.test(name);
  if (isSvg && !allowSvg) {
    throw new Error('SVG files are not allowed for full-sheet backgrounds. Upload PNG, JPG, or WebP.');
  }
  const rasterExtOk = /\.(png|jpe?g|webp|gif)$/i.test(name);
  const rasterMimeOk = /^image\/(png|jpeg|jpg|webp|gif)$/.test(type);
  if (!isSvg && !rasterExtOk && !rasterMimeOk) {
    throw new Error('Unsupported file type. Upload a PNG, JPG, WebP, or clean SVG image.');
  }
  const isPng = /^(image\/png|image\/webp)$/.test(type) || /\.(png|webp)$/i.test(name);
  return {
    isSvg,
    isPng,
    cleanName: builderSanitizeAssetFilename(name)
  };
}

function builderSanitizeSvgText(rawSvg) {
  let clean = String(rawSvg || '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed|meta|link|base|applet)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(script|foreignObject|iframe|object|embed|meta|link|base|applet)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|xlink:href)\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*'|[^#\s>][^\s>]*)/gi, '')
    .replace(/javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|expression\s*\(/gi, '');
  if (!/<svg[\s>]/i.test(clean)) throw new Error('Invalid SVG file.');
  if (!/xmlns\s*=/i.test(clean)) {
    clean = clean.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return clean.trim();
}

async function builderUploadSvgOrPng(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file || !builderDraft) return;
  try {
    const info = builderValidateImageFile(file, { allowSvg: true });
    let dataUrl = '';
    if (info.isSvg) {
      const txt = await file.text();
      const sanitized = builderSanitizeSvgText(txt);
      dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sanitized);
    } else {
      dataUrl = await loadImageFile(file, 1400, 1400, info.isPng ? 'image/png' : 'image/jpeg', 0.92);
    }
    const key = builderUid(info.isSvg ? 'svg' : 'asset');
    builderEnsureStudioDefaults();
    config.customLayoutAssets[key] = dataUrl;
    config.customStickerImages4R[key] = dataUrl;
    if (typeof preloadCustomLayoutAssets === 'function') preloadCustomLayoutAssets();
    if (typeof preloadCustomStickers === 'function') preloadCustomStickers();
    await persistHeavyConfig();
    builderRenderElementLibrary();

    const probe = new Image();
    probe.onload = () => {
      const asp = (probe.naturalWidth || 1) / Math.max(1, probe.naturalHeight || 1);
      builderAddImageFromAsset(key, info.cleanName, asp);
    };
    probe.onerror = () => builderAddImageFromAsset(key, info.cleanName, 1);
    probe.src = dataUrl;
    if (typeof showToast === 'function') showToast(`${info.isSvg ? 'SVG vector' : 'PNG/image'} added to Element Library & canvas.`);
  } catch (err) {
    console.warn(err);
    if (typeof showToast === 'function') showToast((err && err.message) || 'Could not read that SVG/PNG file.');
  }
}

async function builderUploadImageElement(event) {
  return builderUploadSvgOrPng(event);
}

async function builderReplaceSelectedImage(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  const item = builderSelectedItem();
  if (!file || !item || item.type !== 'image') return;
  try {
    const info = builderValidateImageFile(file, { allowSvg: true });
    let dataUrl = '';
    if (info.isSvg) {
      const sanitized = builderSanitizeSvgText(await file.text());
      dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sanitized);
    } else {
      dataUrl = await loadImageFile(file, 1400, 1400, info.isPng ? 'image/png' : 'image/jpeg', 0.92);
    }
    const key = builderUid(info.isSvg ? 'svg' : 'asset');
    builderEnsureStudioDefaults();
    config.customLayoutAssets[key] = dataUrl;
    if (typeof preloadCustomLayoutAssets === 'function') preloadCustomLayoutAssets();
    await persistHeavyConfig();
    item.assetKey = key;
    if (info.cleanName) item.name = info.cleanName;
    renderBuilderCanvas();
    builderRenderInspector();
    builderRenderElementLibrary();
    if (typeof showToast === 'function') showToast('Image replaced.');
  } catch (err) {
    if (typeof showToast === 'function') showToast((err && err.message) || 'Could not replace image.');
  }
}

async function builderUploadFont(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    const baseName = (file.name || 'CustomFont').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'Custom Font';
    const family = 'MTCustom_' + Date.now().toString(36);
    if (typeof FontFace !== 'undefined') {
      const ff = new FontFace(family, `url(${dataUrl})`);
      const loaded = await ff.load();
      document.fonts.add(loaded);
    }
    builderEnsureStudioDefaults();
    config.customFonts4R.push({
      id: builderUid('fnt'),
      label: baseName,
      family,
      dataUrl
    });
    await persistHeavyConfig();
    if (typeof loadCustomUploadedFonts === 'function') await loadCustomUploadedFonts();
    const sel = builderSelectedItem();
    if (sel && sel.type === 'text') {
      sel.fontFamily = `'${family}', 'Space Grotesk', sans-serif`;
      renderBuilderCanvas();
    }
    builderRenderInspector();
    if (typeof showToast === 'function') showToast(`Font "${baseName}" installed and ready.`);
  } catch (err) {
    console.warn(err);
    if (typeof showToast === 'function') showToast('Could not install font file (use TTF, OTF, or WOFF2).');
  }
}

function builderAddSticker(def) {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const count = builderDraft.items.filter(i => i.type === 'sticker').length;
  const size = Math.round(Math.min(dims.w, dims.h) * 0.14);
  const item = {
    id: builderUid('stk'),
    type: 'sticker',
    name: def.label || 'Sticker',
    kind: def.kind,
    stickerKey: def.key,
    emoji: def.emoji || '',
    x: Math.round((dims.w - size) / 2 + ((count % 4) - 1.5) * 50),
    y: Math.round((dims.h - size) / 2 + ((count % 3) - 1) * 50),
    w: size,
    h: size,
    color: def.defaultColor || '#ff4f8b',
    opacity: 1,
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSetSelection([item.id], item.id);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderAddLibraryElement(defOrId) {
  if (!defOrId || !builderDraft) return;
  const def = typeof defOrId === 'string'
    ? (typeof ELEMENT_LIBRARY_ITEMS !== 'undefined' ? ELEMENT_LIBRARY_ITEMS.find(x => x.id === defOrId) : null)
    : defOrId;
  if (!def) return;
  if (def.itemType === 'shape') {
    builderAddShape(def.key, def.label);
  } else if (def.itemType === 'frame') {
    builderAddFrame(def.key, def.label);
  } else if (def.itemType === 'pattern') {
    builderAddPattern(def.key, def.label);
  } else if (def.itemType === 'image') {
    const img = typeof getCustomAssetImage === 'function' ? getCustomAssetImage(def.key) : null;
    const asp = (img && img.naturalWidth && img.naturalHeight) ? (img.naturalWidth / img.naturalHeight) : 1;
    builderAddImageFromAsset(def.key, def.label || 'Uploaded Art', asp);
  } else {
    builderAddSticker({
      kind: def.kind || 'vector',
      key: def.key,
      emoji: def.emoji || '',
      label: def.label,
      defaultColor: def.defaultColor || '#28231F'
    });
  }
}

async function builderDeleteUploadedAsset(assetKey, e) {
  if (e) e.stopPropagation();
  if (!assetKey) return;
  if (config.customStickerImages4R) delete config.customStickerImages4R[assetKey];
  if (config.customLayoutAssets) delete config.customLayoutAssets[assetKey];
  if (typeof customStickerImageCache === 'object') delete customStickerImageCache[assetKey];
  if (typeof customLayoutAssetCache === 'object') delete customLayoutAssetCache[assetKey];
  await persistHeavyConfig();
  builderRenderElementLibrary();
  if (typeof showToast === 'function') showToast('Uploaded asset removed from library.');
}

function builderDrawElementThumbCanvas(c, def) {
  const ctx = c.getContext('2d');
  const w = c.width, h = c.height;
  ctx.clearRect(0, 0, w, h);
  if (def.itemType === 'shape') {
    const isLine = ['line', 'dashed-line', 'double-line', 'divider', 'arrow-right', 'arrow-double', 'curved-arrow', 'swash'].includes(def.key);
    drawCustomShapeItem(ctx, {
      shapeType: def.key,
      x: 10,
      y: isLine ? h * 0.25 : 10,
      w: w - 20,
      h: isLine ? h * 0.5 : h - 20,
      fillColor: isLine ? '' : '#EAE5DA',
      strokeColor: '#28231F',
      strokeWidth: isLine ? 3 : 2,
      strokeStyle: def.key === 'dashed-line' ? 'dashed' : 'solid',
      radius: 8,
      opacity: 1
    });
  } else if (def.itemType === 'frame') {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    drawDecorativeFrameBox(ctx, w - 24, h - 24, def.key, '#28231F', '#C2A676', 2.5, 4);
    ctx.restore();
  } else if (def.itemType === 'pattern') {
    drawCustomPatternItem(ctx, {
      patternStyle: def.key,
      x: 8,
      y: 8,
      w: w - 16,
      h: h - 16,
      color: '#28231F',
      secondaryColor: '#C2A676',
      patternScale: 14,
      radius: 6,
      opacity: 0.9
    });
  } else if (def.kind === 'emoji') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '28px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(def.emoji || '✨', w / 2, h / 2 + 2);
  } else if (typeof drawVectorSticker === 'function') {
    ctx.save();
    ctx.translate(8, 8);
    drawVectorSticker(ctx, def.key, w - 16, h - 16, def.defaultColor || '#28231F');
    ctx.restore();
  }
}

function builderRenderElementLibrary() {
  const catsEl = document.getElementById('builder-el-cats');
  const grid = document.getElementById('builder-element-grid');
  if (!grid) return;

  if (catsEl) {
    catsEl.innerHTML = '';
    STUDIO_ELEMENT_CATEGORIES.forEach(([catKey, catLabel]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'studio-el-cat-btn' + (builderElLibCategory === catKey ? ' active' : '');
      btn.textContent = catLabel;
      btn.onclick = () => builderSetElementCategory(catKey);
      catsEl.appendChild(btn);
    });
  }

  const baseList = (typeof ELEMENT_LIBRARY_ITEMS !== 'undefined' && Array.isArray(ELEMENT_LIBRARY_ITEMS))
    ? ELEMENT_LIBRARY_ITEMS.slice()
    : BUILDER_STICKERS.map(st => ({
        id: 'stk-' + st.key, itemType: 'sticker', key: st.key, kind: st.kind,
        emoji: st.emoji || '', defaultColor: st.defaultColor || '#28231F',
        category: st.category || 'stickers', label: st.label, tags: st.tags || ''
      }));

  // Append uploaded PNG/SVG assets & Brand Kit assets deduplicated
  const uploadedSeen = new Set();
  const upMap = Object.assign({}, (config && config.customLayoutAssets) || {}, (config && config.customStickerImages4R) || {});
  Object.keys(upMap).forEach(key => {
    const src = upMap[key];
    if (!src || uploadedSeen.has(key)) return;
    uploadedSeen.add(key);
    const isSvg = src.startsWith('data:image/svg+xml');
    baseList.push({
      id: 'up-' + key,
      itemType: 'image',
      key,
      src,
      isUploaded: true,
      category: 'uploads',
      label: isSvg ? 'Uploaded SVG' : 'Uploaded PNG',
      tags: isSvg ? 'svg vector uploaded custom' : 'png image uploaded custom'
    });
  });

  const kit = (config && config.brandKit) || {};
  (kit.logos || []).forEach(l => {
    if (!l || !l.id || uploadedSeen.has(l.id)) return;
    uploadedSeen.add(l.id);
    baseList.push({
      id: 'kit-' + l.id, itemType: 'image', key: l.id, src: l.dataUrl,
      category: 'uploads', label: l.name || 'Brand Logo', tags: 'brand logo uploaded'
    });
  });
  (kit.assets || []).forEach(a => {
    if (!a || !a.id || uploadedSeen.has(a.id)) return;
    uploadedSeen.add(a.id);
    baseList.push({
      id: 'kit-' + a.id, itemType: 'image', key: a.id, src: a.dataUrl,
      category: 'uploads', label: a.name || 'Brand Asset', tags: 'brand asset uploaded'
    });
  });

  const q = builderElLibQuery;
  const filtered = baseList.filter(item => {
    if (builderElLibCategory !== 'all' && item.category !== builderElLibCategory) return false;
    if (!q) return true;
    const hay = `${item.label || ''} ${item.tags || ''} ${item.category || ''} ${item.key || ''}`.toLowerCase();
    return hay.includes(q);
  });

  grid.innerHTML = '';
  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.className = 'studio-el-empty';
    empty.textContent = builderElLibCategory === 'uploads'
      ? 'No uploaded PNG or SVG graphics yet. Tap "+ Upload PNG / SVG" above.'
      : 'No matching elements found. Try clearing your search or switching category.';
    grid.appendChild(empty);
    return;
  }

  filtered.forEach(def => {
    const card = document.createElement('div');
    card.className = 'studio-el-card';
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.title = 'Add ' + def.label;
    card.onclick = () => builderAddLibraryElement(def);
    card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); builderAddLibraryElement(def); } };

    if (def.itemType === 'image' && def.src) {
      const img = document.createElement('img');
      img.src = def.src;
      img.alt = def.label;
      card.appendChild(img);
    } else {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      builderDrawElementThumbCanvas(c, def);
      card.appendChild(c);
    }

    const lbl = document.createElement('span');
    lbl.className = 'studio-el-card-lbl';
    lbl.textContent = def.label;
    card.appendChild(lbl);

    if (def.isUploaded) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'studio-el-del-btn';
      del.title = 'Delete uploaded graphic';
      del.textContent = '×';
      del.onclick = (e) => builderDeleteUploadedAsset(def.key, e);
      card.appendChild(del);
    }

    grid.appendChild(card);
  });
}

function builderBuildStickerTray() {
  builderRenderElementLibrary();
}

async function builderUploadSticker(event) {
  return builderUploadSvgOrPng(event);
}

/* ---------- Canvas Zoom, Guides, and Rendering ---------- */

function builderStageMetrics() {
  const dims = builderPageDims();
  const wrap = document.getElementById('builder-stage-wrap');
  const maxW = Math.max(260, (wrap ? wrap.clientWidth - 48 : 520));
  const maxH = dims.w > dims.h ? 460 : 580;
  const trueScale = builderDraft && builderDraft.size === 'receipt' ? 96 / 203.2 : 96 / 300;
  const fitScale = Math.min(maxW / dims.w, maxH / dims.h, 1);
  let scale = fitScale;
  if (builderTrueSize) scale = trueScale;
  else if (builderZoomMode === 'manual') scale = Math.max(0.12, Math.min(2.2, fitScale * builderZoom));

  const zoomLbl = document.getElementById('builder-zoom-label');
  if (zoomLbl) {
    zoomLbl.textContent = builderTrueSize ? '1:1' : (builderZoomMode === 'fit' ? 'Fit' : Math.round(builderZoom * 100) + '%');
  }
  return {
    pageW: dims.w,
    pageH: dims.h,
    dispW: Math.round(dims.w * scale),
    dispH: Math.round(dims.h * scale),
    scale
  };
}

function builderStepZoom(delta) {
  builderTrueSize = false;
  const ts = document.getElementById('builder-true-size');
  if (ts) ts.checked = false;
  builderZoomMode = 'manual';
  builderZoom = Math.max(0.4, Math.min(3.0, Number((builderZoom + delta).toFixed(2))));
  renderBuilderCanvas();
}

function builderFitZoom() {
  builderTrueSize = false;
  const ts = document.getElementById('builder-true-size');
  if (ts) ts.checked = false;
  builderZoomMode = 'fit';
  builderZoom = 1;
  renderBuilderCanvas();
}

function builderSetTrueSize(checked) {
  builderTrueSize = !!checked;
  if (checked) builderZoomMode = 'fit';
  renderBuilderCanvas();
}

function renderBuilderCanvas(coalesce) {
  if (!builderDraft) return;
  builderTrackHistory(coalesce);
  builderScheduleAutosave();
  updateBuilderStatus();
  const m = drawBuilderPixels();
  if (m) builderRenderOverlay(m);
}

function builderDrawBgArtwork(ctx, img, w, h, draft) {
  if (!img || !img.complete || !img.naturalWidth) return;
  const fitMode = (draft && draft.bgFit) || 'cover';
  const drawFn = (fitMode === 'contain' && typeof drawImageContain === 'function')
    ? drawImageContain
    : drawImageCover;
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  if (draft && draft.doubleStrip && imgAspect < 0.48) {
    const halfW = Math.round(w / 2);
    drawFn(ctx, img, 0, 0, halfW, h);
    drawFn(ctx, img, halfW, 0, w - halfW, h);
    return;
  }
  drawFn(ctx, img, 0, 0, w, h);
}

function drawBuilderPixels() {
  if (!builderDraft) return null;
  const canvas = document.getElementById('builder-canvas');
  const box = document.getElementById('builder-canvas-box');
  if (!canvas || !box) return null;

  const m = builderStageMetrics();
  if (canvas.width !== m.pageW || canvas.height !== m.pageH) {
    canvas.width = m.pageW;
    canvas.height = m.pageH;
  }
  box.style.width = m.dispW + 'px';
  box.style.height = m.dispH + 'px';

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, m.pageW, m.pageH);
  if (typeof drawCustomLayoutBackdrop === 'function') {
    drawCustomLayoutBackdrop(ctx, builderDraft, m.pageW, m.pageH, { isReceipt: builderDraft.size === 'receipt' });
  } else {
    ctx.fillStyle = builderDraft.bgColor || '#fffdf6';
    ctx.fillRect(0, 0, m.pageW, m.pageH);
  }

  builderDrawBgArtwork(ctx, builderBgImg, m.pageW, m.pageH, builderDraft);

  const fakeEnv = {
    ctx,
    t: photo4rTheme(),
    text: default4RText(),
    photos: builderPreviewPhotos(),
    W: m.pageW,
    H: m.pageH,
    isReceipt: builderDraft.size === 'receipt',
    design: !!(builderBgImg && builderBgImg.complete && builderBgImg.naturalWidth),
    backdropDrawn: true
  };

  if (builderDraft.originClassicId) {
    if (builderDraft.size === 'receipt' && typeof renderHybridClassicReceipt === 'function') {
      const prevPhotos = typeof capturedPhotos !== 'undefined' ? capturedPhotos : [];
      try {
        if (typeof capturedPhotos !== 'undefined') capturedPhotos = fakeEnv.photos;
        renderHybridClassicReceipt(ctx, m.pageW, builderDraft);
      } finally {
        if (typeof capturedPhotos !== 'undefined') capturedPhotos = prevPhotos;
      }
    } else if (typeof drawHybridClassic4R === 'function') {
      drawHybridClassic4R(fakeEnv, builderDraft);
    }
  } else {
    if (typeof drawCustomLayoutItems === 'function') {
      drawCustomLayoutItems(fakeEnv, builderDraft.items || []);
    } else {
      (builderDraft.items || []).forEach(item => {
        if (item.hidden) return;
        if (item.type === 'slot') drawCustomSlotItem(fakeEnv, item);
        else if (item.type === 'text') drawCustomTextItem(ctx, item, fakeEnv);
        else if (item.type === 'sticker') drawCustomStickerItem(ctx, item);
      });
    }
    if (builderDraft.doubleStrip) {
      p4cut(fakeEnv);
    }
  }

  const thermalPreview = builderDraft.size === 'receipt'
    && document.getElementById('builder-thermal-preview')
    && document.getElementById('builder-thermal-preview').checked;
  if (thermalPreview && typeof drawThermalPreview === 'function') {
    drawThermalPreview(canvas, canvas);
  }

  return m;
}

function builderRenderGuides(m) {
  const guides = document.getElementById('builder-guides-overlay');
  if (!guides || !builderDraft) return;
  guides.innerHTML = '';

  const showGrid = !!(document.getElementById('builder-grid-toggle') && document.getElementById('builder-grid-toggle').checked);
  if (showGrid) {
    const stepPx = Math.max(12, Number((document.getElementById('builder-grid-size') || {}).value || 48));
    const stepDisp = Math.max(6, stepPx * m.scale);
    const gridEl = document.createElement('div');
    gridEl.className = 'guide-grid-layer';
    gridEl.style.backgroundImage =
      `linear-gradient(to right, rgba(40,35,31,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(40,35,31,0.22) 1px, transparent 1px)`;
    gridEl.style.backgroundSize = `${stepDisp}px ${stepDisp}px`;
    guides.appendChild(gridEl);
  }

  const showSafe = !!(document.getElementById('builder-safe-guides') && document.getElementById('builder-safe-guides').checked);
  if (showSafe) {
    const isReceipt = builderDraft.size === 'receipt';
    const bleed = document.createElement('div');
    bleed.className = 'guide-bleed-box';
    const bLbl = document.createElement('span');
    bLbl.className = 'guide-label';
    bLbl.textContent = isReceipt ? 'PAPER EDGE' : 'BLEED / TRIM';
    bleed.appendChild(bLbl);
    guides.appendChild(bleed);

    let topPx = 0, botPx = 0, sidePx = 0;
    if (isReceipt) {
      sidePx = Math.round(24 * m.scale); // 3mm thermal margin (8 dots/mm)
      topPx = Math.round(24 * m.scale);
      botPx = Math.round(24 * m.scale);
    } else {
      const pct = typeof getCanonSafeMarginPct === 'function' ? getCanonSafeMarginPct() : 3.7;
      const botPct = pct;
      const topPct = pct <= 5 ? Math.max(0, pct - 1.1) : pct;
      const bleedPad = Math.round(36 * m.scale); // 3mm visual inner trim margin at 300 DPI
      if (m.pageH >= m.pageW) {
        topPx = Math.max(bleedPad, Math.round(m.dispH * (topPct / 100)));
        botPx = Math.max(bleedPad, Math.round(m.dispH * (botPct / 100)));
        sidePx = bleedPad;
      } else {
        sidePx = Math.max(bleedPad, Math.round(m.dispW * (pct / 100)));
        topPx = bleedPad;
        botPx = bleedPad;
      }
    }

    const safe = document.createElement('div');
    safe.className = 'guide-safe-box';
    safe.style.top = topPx + 'px';
    safe.style.bottom = botPx + 'px';
    safe.style.left = sidePx + 'px';
    safe.style.right = sidePx + 'px';
    const sLbl = document.createElement('span');
    sLbl.className = 'guide-label';
    sLbl.style.top = 'auto';
    sLbl.style.bottom = '3px';
    sLbl.textContent = isReceipt ? 'THERMAL SAFE ZONE' : `PRINT SAFE (${typeof getCanonSafeMarginPct === 'function' ? getCanonSafeMarginPct().toFixed(1) : '3.7'}%)`;
    safe.appendChild(sLbl);
    guides.appendChild(safe);
  }
}

function builderRenderOverlay(metrics) {
  const overlay = document.getElementById('builder-overlay');
  if (!overlay || !builderDraft) return;
  const m = metrics || builderStageMetrics();
  builderRenderGuides(m);
  overlay.innerHTML = '';

  const snapV = document.createElement('div');
  snapV.className = 'builder-snap-line v';
  snapV.id = 'builder-snap-v';
  overlay.appendChild(snapV);
  const snapH = document.createElement('div');
  snapH.className = 'builder-snap-line h';
  snapH.id = 'builder-snap-h';
  overlay.appendChild(snapH);
  builderPlaceSnap(m);

  const selectedSet = new Set(builderSelectedIds);
  if (builderSelectedId) selectedSet.add(builderSelectedId);

  (builderDraft.items || []).forEach(item => {
    if (item.hidden) return;
    const box = document.createElement('div');
    const isPrimary = item.id === builderSelectedId;
    const isMulti = !isPrimary && selectedSet.has(item.id);
    box.className = 'builder-hitbox'
      + (isPrimary ? ' selected' : (isMulti ? ' multi-selected' : ''))
      + (item.locked ? ' locked' : '')
      + (item.groupId ? ' grouped' : '');
    box.dataset.id = item.id;
    box.style.left = Math.round(item.x * m.scale) + 'px';
    box.style.top = Math.round(item.y * m.scale) + 'px';
    box.style.width = Math.max(16, Math.round(item.w * m.scale)) + 'px';
    box.style.height = Math.max(12, Math.round(item.h * m.scale)) + 'px';
    if (item.rotation) box.style.transform = `rotate(${item.rotation}deg)`;

    box.addEventListener('pointerdown', e => builderStartPointer(e, item.id, (builderCropPanMode && isPrimary && item.type === 'slot') ? 'crop' : 'move'));

    if (isPrimary) {
      const badge = document.createElement('div');
      badge.className = 'builder-badge';
      const baseTag = item.name || (item.type === 'slot' ? `Pose ${item.pose}` : item.type.toUpperCase());
      badge.textContent = (builderCropPanMode && item.type === 'slot')
        ? `Pan Photo · ${baseTag}`
        : (item.locked ? `Locked · ${baseTag}` : baseTag);
      box.appendChild(badge);

      if (!item.locked && !(builderCropPanMode && item.type === 'slot')) {
        ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(dir => {
          const handle = document.createElement('div');
          handle.className = 'builder-handle ' + dir;
          handle.addEventListener('pointerdown', e => builderStartPointer(e, item.id, dir));
          box.appendChild(handle);
        });
        const rotHandle = document.createElement('div');
        rotHandle.className = 'builder-rotate-handle';
        rotHandle.title = 'Drag to rotate';
        rotHandle.textContent = '↻';
        rotHandle.addEventListener('pointerdown', e => builderStartPointer(e, item.id, 'rotate'));
        box.appendChild(rotHandle);
      }
    }

    overlay.appendChild(box);
  });
}

// Empty canvas pointerdown: start marquee multi-select or clear selection
document.addEventListener('pointerdown', (e) => {
  const overlay = document.getElementById('builder-overlay');
  if (!overlay || e.target !== overlay || !builderDraft) return;
  const m = builderStageMetrics();
  const rect = overlay.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const marquee = document.createElement('div');
  marquee.className = 'builder-marquee';
  marquee.style.left = sx + 'px';
  marquee.style.top = sy + 'px';
  overlay.appendChild(marquee);
  let moved = false;

  const onMove = (ev) => {
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    if (Math.hypot(cx - sx, cy - sy) > 6) moved = true;
    marquee.style.left = Math.min(sx, cx) + 'px';
    marquee.style.top = Math.min(sy, cy) + 'px';
    marquee.style.width = Math.abs(cx - sx) + 'px';
    marquee.style.height = Math.abs(cy - sy) + 'px';
  };
  const onUp = (ev) => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    marquee.remove();
    if (!moved) {
      builderSelect(null);
      return;
    }
    const x0 = Math.min(sx, cx) / m.scale;
    const y0 = Math.min(sy, cy) / m.scale;
    const x1 = Math.max(sx, cx) / m.scale;
    const y1 = Math.max(sy, cy) / m.scale;
    const hits = (builderDraft.items || []).filter(it =>
      !it.hidden && (it.x + it.w) >= x0 && it.x <= x1 && (it.y + it.h) >= y0 && it.y <= y1
    ).map(it => it.id);
    builderSetSelection(hits);
    builderRenderOverlay();
    builderRenderInspector();
    builderRenderLayers();
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
});

/* ---------- Drag, Resize, Rotate, Crop-Pan Pointer Interaction ---------- */

function builderStartPointer(e, id, mode) {
  e.preventDefault();
  e.stopPropagation();
  const item = (builderDraft && builderDraft.items || []).find(it => it.id === id);
  if (!item) return;

  const additive = !!(e.shiftKey || builderMultiSelectMode);
  const alreadyInMulti = builderSelectedIds.includes(id) && builderSelectedIds.length > 1 && mode === 'move' && !e.shiftKey;
  if (!alreadyInMulti && (builderSelectedId !== id || additive)) {
    builderSelect(id, additive);
  } else {
    builderSelectedId = id;
  }

  if (item.locked) return;

  const overlay = document.getElementById('builder-overlay');
  const rect = overlay ? overlay.getBoundingClientRect() : { left: 0, top: 0 };
  const m = builderStageMetrics();

  // For multi-select or group move, capture initial positions of all selected unlocked items
  const moveTargets = (mode === 'move')
    ? builderSelectedItems().filter(it => !it.locked)
    : [item];

  builderDrag = {
    id,
    mode,
    startX: e.clientX,
    startY: e.clientY,
    scale: m.scale,
    pageW: m.pageW,
    pageH: m.pageH,
    origX: item.x,
    origY: item.y,
    origW: item.w,
    origH: item.h,
    origFontSize: item.fontSize || 48,
    origCropX: Number(item.cropX) || 0,
    origCropY: Number(item.cropY) || 0,
    centerClientX: rect.left + (item.x + item.w / 2) * m.scale,
    centerClientY: rect.top + (item.y + item.h / 2) * m.scale,
    multiOrig: moveTargets.map(it => ({ id: it.id, x: it.x, y: it.y, w: it.w, h: it.h }))
  };

  window.addEventListener('pointermove', builderOnPointerMove);
  window.addEventListener('pointerup', builderOnPointerUp);
  window.addEventListener('pointercancel', builderOnPointerUp);
}

function builderComputeSnap(nx, ny, w, h, excludeIds, pageW, pageH) {
  const thresh = Number((document.getElementById('builder-snap-threshold') || {}).value || 16);
  const xTargets = builderDraft && builderDraft.doubleStrip
    ? [pageW * 0.25, pageW * 0.5, pageW * 0.75]
    : [pageW * 0.5];
  const yTargets = [pageH * 0.5];
  const xEdgeTargets = [0, pageW];
  const yEdgeTargets = [0, pageH];

  (builderDraft.items || []).forEach(other => {
    if (!other || other.hidden || excludeIds.has(other.id)) return;
    xTargets.push(other.x + other.w / 2);
    yTargets.push(other.y + other.h / 2);
    xEdgeTargets.push(other.x, other.x + other.w);
    yEdgeTargets.push(other.y, other.y + other.h);
  });

  let bestX = nx, vLine = null, bestDx = thresh + 1;
  const cx = nx + w / 2;
  for (const tx of xTargets) {
    const d = Math.abs(cx - tx);
    if (d < bestDx) { bestDx = d; bestX = Math.round(tx - w / 2); vLine = tx; }
  }
  for (const ex of xEdgeTargets) {
    if (Math.abs(nx - ex) < bestDx) { bestDx = Math.abs(nx - ex); bestX = Math.round(ex); vLine = ex; }
    if (Math.abs(nx + w - ex) < bestDx) { bestDx = Math.abs(nx + w - ex); bestX = Math.round(ex - w); vLine = ex; }
  }

  let bestY = ny, hLine = null, bestDy = thresh + 1;
  const cy = ny + h / 2;
  for (const ty of yTargets) {
    const d = Math.abs(cy - ty);
    if (d < bestDy) { bestDy = d; bestY = Math.round(ty - h / 2); hLine = ty; }
  }
  for (const ey of yEdgeTargets) {
    if (Math.abs(ny - ey) < bestDy) { bestDy = Math.abs(ny - ey); bestY = Math.round(ey); hLine = ey; }
    if (Math.abs(ny + h - ey) < bestDy) { bestDy = Math.abs(ny + h - ey); bestY = Math.round(ey - h); hLine = ey; }
  }
  return { x: bestX, y: bestY, v: vLine, h: hLine };
}

function builderOnPointerMove(e) {
  if (!builderDrag || !builderDraft) return;
  const item = builderDraft.items.find(it => it.id === builderDrag.id);
  if (!item) return;

  const dx = Math.round((e.clientX - builderDrag.startX) / builderDrag.scale);
  const dy = Math.round((e.clientY - builderDrag.startY) / builderDrag.scale);
  const snapOn = !!(document.getElementById('builder-snap') && document.getElementById('builder-snap').checked);
  builderSnapLines = { v: null, h: null };

  if (builderDrag.mode === 'crop') {
    const stepX = (e.clientX - builderDrag.startX) / Math.max(40, item.w * builderDrag.scale) * 150;
    const stepY = (e.clientY - builderDrag.startY) / Math.max(40, item.h * builderDrag.scale) * 150;
    item.cropX = Math.max(-100, Math.min(100, Math.round(builderDrag.origCropX + stepX)));
    item.cropY = Math.max(-100, Math.min(100, Math.round(builderDrag.origCropY + stepY)));
    builderSyncInspectorNumbers(item);
    builderScheduleDrag(item);
    return;
  }

  if (builderDrag.mode === 'rotate') {
    const rad = Math.atan2(e.clientY - builderDrag.centerClientY, e.clientX - builderDrag.centerClientX);
    let deg = Math.round((rad * 180 / Math.PI) + 90);
    if (deg > 180) deg -= 360;
    if (e.shiftKey) deg = Math.round(deg / 15) * 15;
    item.rotation = Math.max(-180, Math.min(180, deg));
    builderSyncInspectorNumbers(item);
    builderPlaceHitbox(item);
    builderScheduleDrag(item);
    return;
  }

  if (builderDrag.mode === 'move') {
    if (builderDrag.multiOrig.length > 1) {
      let sdx = dx, sdy = dy;
      if (snapOn) {
        const exclude = new Set(builderDrag.multiOrig.map(o => o.id));
        const res = builderComputeSnap(builderDrag.origX + dx, builderDrag.origY + dy, item.w, item.h, exclude, builderDrag.pageW, builderDrag.pageH);
        sdx = res.x - builderDrag.origX;
        sdy = res.y - builderDrag.origY;
        builderSnapLines = { v: res.v, h: res.h };
      }
      builderDrag.multiOrig.forEach(o => {
        const target = builderDraft.items.find(it => it.id === o.id);
        if (!target) return;
        target.x = Math.max(-target.w + 40, Math.min(builderDrag.pageW - 40, o.x + sdx));
        target.y = Math.max(-target.h + 40, Math.min(builderDrag.pageH - 40, o.y + sdy));
        builderPlaceHitbox(target);
      });
    } else {
      let nx = builderDrag.origX + dx;
      let ny = builderDrag.origY + dy;
      if (snapOn) {
        const res = builderComputeSnap(nx, ny, item.w, item.h, new Set([item.id]), builderDrag.pageW, builderDrag.pageH);
        nx = res.x;
        ny = res.y;
        builderSnapLines = { v: res.v, h: res.h };
      }
      item.x = Math.max(-item.w + 40, Math.min(builderDrag.pageW - 40, nx));
      item.y = Math.max(-item.h + 40, Math.min(builderDrag.pageH - 40, ny));
    }
  } else {
    const isLineShape = item.type === 'shape' && ['line', 'dashed-line', 'double-line', 'divider', 'arrow-right', 'arrow-double', 'curved-arrow', 'swash'].includes(item.shapeType);
    const minSize = isLineShape ? 12 : (item.type === 'sticker' ? 32 : 40);
    let x = builderDrag.origX;
    let y = builderDrag.origY;
    let w = builderDrag.origW;
    let h = builderDrag.origH;
    const mode = builderDrag.mode;

    if (mode.includes('e')) w = Math.max(minSize, builderDrag.origW + dx);
    if (mode.includes('s')) h = Math.max(minSize, builderDrag.origH + dy);
    if (mode.includes('w')) {
      const nw = Math.max(minSize, builderDrag.origW - dx);
      x = builderDrag.origX + (builderDrag.origW - nw);
      w = nw;
    }
    if (mode.includes('n')) {
      const nh = Math.max(minSize, builderDrag.origH - dy);
      y = builderDrag.origY + (builderDrag.origH - nh);
      h = nh;
    }

    if ((item.type === 'sticker' || item.lockAspect) && mode.length === 2) {
      const ratio = builderDrag.origW / Math.max(1, builderDrag.origH);
      h = Math.max(minSize, Math.round(w / ratio));
    }
    if (item.type === 'text' && mode.length === 2) {
      const ratio = h / Math.max(1, builderDrag.origH);
      item.fontSize = Math.max(12, Math.min(200, Math.round(builderDrag.origFontSize * ratio)));
    }

    item.x = Math.round(x);
    item.y = Math.round(y);
    item.w = Math.round(w);
    item.h = Math.round(h);
  }

  builderSyncInspectorNumbers(item);
  builderScheduleDrag(item);
}

let builderFrameQueued = false;

function builderPlaceHitbox(item) {
  const overlay = document.getElementById('builder-overlay');
  const scale = builderDrag ? builderDrag.scale : builderStageMetrics().scale;
  const el = overlay && overlay.querySelector('.builder-hitbox[data-id="' + item.id + '"]');
  if (!el) return;
  el.style.left = Math.round(item.x * scale) + 'px';
  el.style.top = Math.round(item.y * scale) + 'px';
  el.style.width = Math.max(16, Math.round(item.w * scale)) + 'px';
  el.style.height = Math.max(12, Math.round(item.h * scale)) + 'px';
  el.style.transform = item.rotation ? `rotate(${item.rotation}deg)` : '';
}

function builderPlaceSnap(m) {
  const sv = document.getElementById('builder-snap-v');
  const sh = document.getElementById('builder-snap-h');
  if (sv) {
    sv.hidden = builderSnapLines.v === null;
    sv.style.left = builderSnapLines.v === null ? '0px' : Math.round(builderSnapLines.v * m.scale) + 'px';
  }
  if (sh) {
    sh.hidden = builderSnapLines.h === null;
    sh.style.top = builderSnapLines.h === null ? '0px' : Math.round(builderSnapLines.h * m.scale) + 'px';
  }
}

function builderScheduleDrag(item) {
  builderPlaceHitbox(item);
  builderPlaceSnap({ scale: builderDrag ? builderDrag.scale : 1 });
  if (builderFrameQueued) return;
  builderFrameQueued = true;
  requestAnimationFrame(() => {
    builderFrameQueued = false;
    drawBuilderPixels();
  });
}

function builderOnPointerUp() {
  if (!builderDrag) return;
  builderDrag = null;
  builderSnapLines = { v: null, h: null };
  window.removeEventListener('pointermove', builderOnPointerMove);
  window.removeEventListener('pointerup', builderOnPointerUp);
  window.removeEventListener('pointercancel', builderOnPointerUp);
  renderBuilderCanvas();
}

/* ---------- Inspector & Brand Swatches ---------- */

function builderSyncInspectorNumbers(item) {
  if (!item) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v; };
  set('insp-x', Math.round(item.x));
  set('insp-y', Math.round(item.y));
  set('insp-w', Math.round(item.w));
  set('insp-h', Math.round(item.h));
  set('insp-rot', Math.round(item.rotation || 0));
  if (item.type === 'text') set('insp-font-size', Math.round(item.fontSize || 48));
  if (item.type === 'slot' || item.type === 'image') {
    set('insp-crop-x', Math.round(item.cropX || 0));
    set('insp-crop-y', Math.round(item.cropY || 0));
  }
}

function builderBrandSwatchesHtml(targetKey) {
  const colors = builderBrandPalette();
  return `<div class="studio-brand-swatch-row">${colors.map(c =>
    `<button type="button" class="studio-swatch-btn" style="background:${c};" title="Apply brand color ${c}" onclick="builderMutate('${targetKey}', '${c}', true)"></button>`
  ).join('')}</div>`;
}

function builderRenderInspector() {
  const box = document.getElementById('builder-inspector');
  if (!box) return;
  const selectedList = builderSelectedItems();
  const item = builderSelectedItem();

  if (selectedList.length > 1) {
    const allSameGroup = selectedList[0].groupId && selectedList.every(it => it.groupId === selectedList[0].groupId);
    box.innerHTML = `
      <div class="builder-insp-head">
        <h4>${selectedList.length} Elements Selected</h4>
        <div class="builder-insp-actions">
          ${allSameGroup
            ? `<button type="button" class="btn-secondary studio-btn-sm" onclick="builderUngroupSelection()">Ungroup</button>`
            : `<button type="button" class="btn-secondary studio-btn-sm" onclick="builderGroupSelection()">Group</button>`}
          <button type="button" class="btn-secondary studio-btn-sm" onclick="builderDuplicateItem()">Duplicate</button>
          <button type="button" class="btn-danger studio-btn-sm" onclick="builderDeleteItem()">Delete</button>
        </div>
      </div>
      <p class="hint">Use the Align &amp; Distribute bar above or drag any selected item to move them together. Tap an individual layer below to edit it alone.</p>`;
    return;
  }

  if (!item) {
    box.innerHTML = `
      <div class="builder-empty-inspector">
        <b>No element selected</b>
        <p>Select a photo slot, text layer, shape, image, frame, or sticker on the canvas to edit its properties.</p>
      </div>`;
    return;
  }

  const typeLabel = {
    slot: `Photo Slot · Pose ${item.pose}`,
    text: 'Text Layer',
    shape: 'Shape / Line Layer',
    image: 'Image / SVG Layer',
    frame: 'Frame Layer',
    pattern: 'Pattern Layer',
    sticker: 'Sticker / Graphic Layer'
  }[item.type] || 'Layer';

  let specificHtml = '';
  if (item.type === 'slot') {
    const maskOpts = [
      ['rect', 'Rect'], ['rounded', 'Rounded'], ['square', 'Square'],
      ['circle', 'Circle'], ['oval', 'Oval'], ['arch', 'Arch'],
      ['heart', 'Heart'], ['star', 'Star'], ['hexagon', 'Hexagon'],
      ['diamond', 'Diamond'], ['scallop', 'Scallop']
    ];
    if (item.maskShape === 'custom' && Array.isArray(item.customMaskPath)) {
      maskOpts.push(['custom', 'Custom Path']);
    }
    const curMask = String(item.maskShape || 'rect').toLowerCase();
    specificHtml = `
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Photo Pose #</label>
          <select id="insp-pose" onchange="builderMutate('pose', Number(this.value))">
            ${[1,2,3,4,5,6,7,8,9].map(p => `<option value="${p}" ${Number(item.pose) === p ? 'selected' : ''}>Pose ${p}</option>`).join('')}
          </select>
        </div>
        <div class="builder-field">
          <label>Fit / Fill Mode</label>
          <div class="builder-chip-row">
            <button type="button" class="builder-mini-btn ${(item.fitMode || 'cover') === 'cover' ? 'active' : ''}" onclick="builderMutate('fitMode', 'cover', true)">Fill</button>
            <button type="button" class="builder-mini-btn ${item.fitMode === 'contain' ? 'active' : ''}" onclick="builderMutate('fitMode', 'contain', true)">Fit</button>
            <button type="button" class="builder-mini-btn ${item.lockAspect ? 'active' : ''}" onclick="builderMutate('lockAspect', !builderSelectedItem().lockAspect, true)" title="Lock aspect ratio on corner drag">Lock Ratio</button>
          </div>
        </div>
      </div>

      ${item.fitMode === 'contain' ? `
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Fit Mat Background</label>
          <input type="color" value="${item.matColor || '#FAF7F0'}" oninput="builderMutate('matColor', this.value)" />
          ${builderBrandSwatchesHtml('matColor')}
        </div>
        <div class="builder-field">
          <label>Aspect Ratio</label>
          <div class="builder-chip-row">
            <button type="button" class="builder-mini-btn" onclick="builderAspect(4,3)">4:3</button>
            <button type="button" class="builder-mini-btn" onclick="builderAspect(3,4)">3:4</button>
            <button type="button" class="builder-mini-btn" onclick="builderAspect(1,1)">1:1</button>
            <button type="button" class="builder-mini-btn" onclick="builderAspect(16,9)">16:9</button>
            <button type="button" class="builder-mini-btn" onclick="builderAspect(2,3)">2:3</button>
          </div>
        </div>
      </div>` : `
      <div class="builder-field">
        <label>Aspect Ratio Presets</label>
        <div class="builder-chip-row">
          <button type="button" class="builder-mini-btn" onclick="builderAspect(4,3)">4:3</button>
          <button type="button" class="builder-mini-btn" onclick="builderAspect(3,4)">3:4</button>
          <button type="button" class="builder-mini-btn" onclick="builderAspect(1,1)">1:1</button>
          <button type="button" class="builder-mini-btn" onclick="builderAspect(16,9)">16:9</button>
          <button type="button" class="builder-mini-btn" onclick="builderAspect(2,3)">2:3</button>
        </div>
      </div>`}

      <div class="builder-field">
        <label>Photo Mask Shape</label>
        <div class="studio-mask-grid">
          ${maskOpts.map(([val, lbl]) =>
            `<button type="button" class="builder-mini-btn ${curMask === val ? 'active' : ''}" onclick="builderChangeSlotMaskShape('${val}')">${lbl}</button>`
          ).join('')}
        </div>
      </div>

      <div class="builder-row-2">
        <div class="builder-field">
          <label>Rotation (${item.rotation || 0}°)</label>
          <input type="range" id="insp-rot" min="-180" max="180" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" />
        </div>
        ${curMask === 'custom' && Array.isArray(item.customMaskPath) ? `
        <div class="builder-field">
          <label>Custom Mask</label>
          <div class="builder-chip-row">
            <span class="hint" style="margin:0;">${item.customMaskPath.length} pts</span>
            <button type="button" class="builder-mini-btn" onclick="builderChangeSlotMaskShape('rect')">Reset to Rect</button>
          </div>
        </div>` : `
        <div class="builder-field">
          <label>Corner Radius (${item.radius || 0}px)</label>
          <input type="range" min="0" max="240" value="${item.radius || 0}" oninput="builderMutate('radius', Number(this.value))" />
        </div>`}
      </div>

      <div class="studio-section-divider">Crop &amp; Reposition</div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Crop Zoom (${Number(item.cropZoom || 1).toFixed(2)}×)</label>
          <input type="range" min="100" max="300" value="${Math.round((item.cropZoom || 1) * 100)}" oninput="builderMutate('cropZoom', Number(this.value)/100)" />
        </div>
        <div class="builder-field">
          <label>Interactive Crop</label>
          <div class="builder-chip-row">
            <button type="button" class="builder-mini-btn ${builderCropPanMode ? 'active' : ''}" onclick="builderToggleCropPanMode()">${builderCropPanMode ? 'Done Pan' : 'Pan on Canvas'}</button>
            <button type="button" class="builder-mini-btn" onclick="builderResetSlotCrop()">Reset</button>
          </div>
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Pan X (${item.cropX || 0}%)</label>
          <input type="range" id="insp-crop-x" min="-100" max="100" value="${item.cropX || 0}" oninput="builderMutate('cropX', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Pan Y (${item.cropY || 0}%)</label>
          <input type="range" id="insp-crop-y" min="-100" max="100" value="${item.cropY || 0}" oninput="builderMutate('cropY', Number(this.value))" />
        </div>
      </div>

      <div class="studio-section-divider">Tone, Filters &amp; Borders</div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Color Preset</label>
          <select onchange="builderMutate('slotFilter', this.value)">
            ${[['none','Natural'],['warm','Warm Studio'],['cool','Cool Editorial'],['mono','Monochrome'],['vintage','Vintage Film'],['softglow','Soft Glow']].map(([val, lbl]) =>
              `<option value="${val}" ${(item.slotFilter || 'none') === val ? 'selected' : ''}>${lbl}</option>`
            ).join('')}
          </select>
        </div>
        <div class="builder-field">
          <label>Decorative Frame</label>
          <select onchange="builderMutate('frameStyle', this.value)">
            ${[['none','Clean Edge'],['polaroid','Polaroid Mat'],['double-hairline','Double Hairline'],['corner-brackets','Corner Brackets'],['editorial-mat','Gallery Mat'],['film-border','35mm Film'],['film-sprocket-h','35mm Strip Horizontal'],['scallop-lace','Scallop Lace'],['stamp-edge','Stamp Edge'],['tick-border','Ruler Ticks'],['minimal-card','Minimal Card']].map(([val, lbl]) =>
              `<option value="${val}" ${(item.frameStyle || 'none') === val ? 'selected' : ''}>${lbl}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Brightness (${item.brightness ?? 100}%)</label>
          <input type="range" min="50" max="150" value="${item.brightness ?? 100}" oninput="builderMutate('brightness', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Contrast (${item.contrast ?? 100}%)</label>
          <input type="range" min="50" max="160" value="${item.contrast ?? 100}" oninput="builderMutate('contrast', Number(this.value))" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Saturation (${item.saturation ?? 100}%)</label>
          <input type="range" min="0" max="200" value="${item.saturation ?? 100}" oninput="builderMutate('saturation', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Grayscale (${item.grayscale ?? 0}%)</label>
          <input type="range" min="0" max="100" value="${item.grayscale ?? 0}" oninput="builderMutate('grayscale', Number(this.value))" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Border (${item.borderWidth || 0}px)</label>
          <input type="range" min="0" max="40" value="${item.borderWidth || 0}" oninput="builderMutate('borderWidth', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Opacity (${Math.round((item.opacity ?? 1) * 100)}%)</label>
          <input type="range" min="10" max="100" value="${Math.round((item.opacity ?? 1) * 100)}" oninput="builderMutate('opacity', Number(this.value)/100)" />
        </div>
      </div>
      <div class="builder-field">
        <label>Border / Frame Color</label>
        <input type="color" value="${item.borderColor || '#ffffff'}" oninput="builderMutate('borderColor', this.value)" />
        ${builderBrandSwatchesHtml('borderColor')}
      </div>`;
  } else if (item.type === 'text') {
    const fonts = typeof getAllBuilderFonts === 'function' ? getAllBuilderFonts() : BUILDER_FONTS;
    const primaryCur = typeof extractPrimaryFontName === 'function' ? extractPrimaryFontName(item.fontFamily) : '';
    const fontOpts = fonts.map(f => {
      const sel = item.fontFamily === f.value || (primaryCur && (primaryCur === f.family || (typeof extractPrimaryFontName === 'function' && primaryCur === extractPrimaryFontName(f.value))));
      return `<option value="${f.value.replace(/"/g, '&quot;')}" ${sel ? 'selected' : ''}>${f.isCustom ? '[Custom] ' : ''}${f.label}</option>`;
    }).join('');
    const fontPreviews = fonts.map((f, idx) => {
      if (builderFontQuery && !f.label.toLowerCase().includes(builderFontQuery)) return '';
      const sel = item.fontFamily === f.value || (primaryCur && (primaryCur === f.family || (typeof extractPrimaryFontName === 'function' && primaryCur === extractPrimaryFontName(f.value))));
      return `<button type="button" class="studio-font-chip ${sel ? 'active' : ''}" style="font-family:${escapeHtml(f.value)};" onclick="builderSelectFontByIndex(${idx})">
        <span>${escapeHtml(f.label)}</span>
        <span class="studio-font-sample">Aa 26</span>
      </button>`;
    }).join('');
    const customFontsHtml = (config.customFonts4R || []).map(f => `
      <div class="studio-custom-font-row">
        <span style="font-family:'${escapeHtml(f.family)}', sans-serif; font-size:13px;">${escapeHtml(f.label)} · AaBb</span>
        <button type="button" class="builder-mini-btn" onclick="builderRemoveCustomFont('${f.id}')">Del</button>
      </div>`).join('');
    const curMode = item.textMode || 'horizontal';
    specificHtml = `
      <div class="builder-field">
        <label>Text Content</label>
        <textarea id="insp-text" rows="2" oninput="builderMutate('text', this.value)">${escapeHtml(item.text || '')}</textarea>
        <div class="builder-chip-row">
          <button type="button" class="builder-mini-btn" onclick="builderAppendToken('{eventName}')">+ Event</button>
          <button type="button" class="builder-mini-btn" onclick="builderAppendToken('{date}')">+ Date</button>
          <button type="button" class="builder-mini-btn" onclick="builderAppendToken('{note}')">+ Note</button>
        </div>
      </div>

      <div class="studio-section-divider">Font &amp; Custom Typefaces</div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Selected Font</label>
          <select onchange="builderMutate('fontFamily', this.value, true)">${fontOpts}</select>
        </div>
        <div class="builder-field">
          <label>Weight &amp; Fallback</label>
          <div class="studio-inline-row">
            <select onchange="builderMutate('fontWeight', this.value)" title="Font weight">
              ${['300','400','500','600','700','900'].map(w => `<option value="${w}" ${String(item.fontWeight || '700') === w ? 'selected' : ''}>${w}</option>`).join('')}
            </select>
            <select onchange="builderMutate('fontFallback', this.value)" title="Graceful fallback font">
              ${[["'Space Grotesk', sans-serif",'Sans'],["'Playfair Display', serif",'Serif'],["'Courier Prime', monospace",'Mono']].map(([v, l]) =>
                `<option value="${v.replace(/"/g, '&quot;')}" ${(item.fontFallback || "'Space Grotesk', sans-serif") === v ? 'selected' : ''}>FB: ${l}</option>`
              ).join('')}
            </select>
          </div>
        </div>
      </div>
      <div class="builder-field">
        <div class="studio-inline-row" style="justify-content:space-between;">
          <input type="search" id="studio-font-search-input" class="studio-mini-search" value="${escapeHtml(builderFontQuery)}" placeholder="Search fonts…" oninput="builderSetFontFilter(this.value)" />
          <label class="builder-mini-btn builder-upload-btn" title="Upload custom TTF, OTF, or WOFF2 font">+ TTF/OTF<input type="file" accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff2" hidden onchange="builderUploadFont(event)" /></label>
        </div>
        <div id="builder-font-picker" class="studio-font-picker">${fontPreviews || '<span class="hint">No matching fonts</span>'}</div>
        ${customFontsHtml ? `<div class="studio-custom-fonts-list">${customFontsHtml}</div>` : ''}
      </div>

      <div class="studio-section-divider">Spacing, Alignment &amp; Path</div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Size (${item.fontSize || 48}px)</label>
          <input type="range" id="insp-font-size" min="10" max="200" value="${item.fontSize || 48}" oninput="builderMutate('fontSize', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Letter Spacing (${item.letterSpacing || 0}px)</label>
          <input type="range" min="-4" max="30" value="${item.letterSpacing || 0}" oninput="builderMutate('letterSpacing', Number(this.value))" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Line Height (${Number(item.lineHeight || 1.18).toFixed(2)})</label>
          <input type="range" min="75" max="250" step="5" value="${Math.round((item.lineHeight || 1.18) * 100)}" oninput="builderMutate('lineHeight', Number(this.value)/100)" />
        </div>
        <div class="builder-field">
          <label>Style &amp; Align</label>
          <div class="builder-chip-row">
            <button type="button" class="builder-mini-btn ${item.align === 'left' ? 'active' : ''}" onclick="builderMutate('align', 'left', true)">L</button>
            <button type="button" class="builder-mini-btn ${(!item.align || item.align === 'center') ? 'active' : ''}" onclick="builderMutate('align', 'center', true)">C</button>
            <button type="button" class="builder-mini-btn ${item.align === 'right' ? 'active' : ''}" onclick="builderMutate('align', 'right', true)">R</button>
            <button type="button" class="builder-mini-btn ${item.italic ? 'active' : ''}" onclick="builderMutate('italic', !builderSelectedItem().italic, true)"><i>I</i></button>
            <button type="button" class="builder-mini-btn ${item.uppercase ? 'active' : ''}" onclick="builderMutate('uppercase', !builderSelectedItem().uppercase, true)">AA</button>
          </div>
        </div>
      </div>
      <div class="builder-field">
        <label>Text Orientation / Curve Mode</label>
        <div class="builder-chip-row">
          <button type="button" class="builder-mini-btn ${curMode === 'horizontal' ? 'active' : ''}" onclick="builderMutate('textMode', 'horizontal', true)">Horizontal</button>
          <button type="button" class="builder-mini-btn ${curMode === 'vertical' ? 'active' : ''}" onclick="builderMutate('textMode', 'vertical', true)">Vertical ↓</button>
          <button type="button" class="builder-mini-btn ${curMode === 'curved' ? 'active' : ''}" onclick="builderMutate('textMode', 'curved', true)">Curved ⌒</button>
        </div>
      </div>
      ${curMode === 'curved' ? `
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Curve Direction</label>
          <div class="builder-chip-row">
            <button type="button" class="builder-mini-btn ${(item.curveDirection || 'up') === 'up' ? 'active' : ''}" onclick="builderMutate('curveDirection', 'up', true)">Arch Up ⌒</button>
            <button type="button" class="builder-mini-btn ${item.curveDirection === 'down' ? 'active' : ''}" onclick="builderMutate('curveDirection', 'down', true)">Smile Down ⌣</button>
          </div>
        </div>
        <div class="builder-field">
          <label>Curve Radius (${item.curveRadius || 240}px)</label>
          <input type="range" min="80" max="800" value="${item.curveRadius || 240}" oninput="builderMutate('curveRadius', Number(this.value))" />
        </div>
      </div>` : ''}

      <div class="studio-section-divider">Color, Box &amp; Effects</div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Text Color</label>
          <input type="color" value="${item.color || '#28231F'}" oninput="builderMutate('color', this.value)" />
          ${builderBrandSwatchesHtml('color')}
        </div>
        <div class="builder-field">
          <label>Box Fill (${Math.round((item.bgOpacity ?? 1) * 100)}%)</label>
          <div class="studio-inline-row">
            <input type="color" value="${item.bgColor || '#ffffff'}" oninput="builderMutate('bgColor', this.value)" />
            <button type="button" class="builder-mini-btn" onclick="builderMutate('bgColor', '', true)">Clear</button>
          </div>
          <input type="range" min="10" max="100" value="${Math.round((item.bgOpacity ?? 1) * 100)}" oninput="builderMutate('bgOpacity', Number(this.value)/100)" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Box Radius (${item.bgRadius || 0}px)</label>
          <input type="range" min="0" max="80" value="${item.bgRadius || 0}" oninput="builderMutate('bgRadius', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Box Padding (${item.bgPadding ?? 14}px)</label>
          <input type="range" min="0" max="48" value="${item.bgPadding ?? 14}" oninput="builderMutate('bgPadding', Number(this.value))" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Outline (${item.strokeWidth || 0}px)</label>
          <div class="studio-inline-row">
            <input type="color" value="${item.strokeColor || '#ffffff'}" oninput="builderMutate('strokeColor', this.value)" />
            <input type="range" min="0" max="16" value="${item.strokeWidth || 0}" oninput="builderMutate('strokeWidth', Number(this.value))" />
          </div>
        </div>
        <div class="builder-field">
          <label>Shadow Blur (${item.shadowBlur || 0}px)</label>
          <div class="studio-inline-row">
            <input type="color" value="${item.shadowColor && item.shadowColor.startsWith('#') ? item.shadowColor : '#000000'}" oninput="builderMutate('shadowColor', this.value)" />
            <input type="range" min="0" max="32" value="${item.shadowBlur || 0}" oninput="builderMutate('shadowBlur', Number(this.value))" />
          </div>
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Shadow X / Y (${item.shadowOffsetX || 0} / ${item.shadowOffsetY || 0})</label>
          <div class="studio-inline-row">
            <input type="range" min="-24" max="24" value="${item.shadowOffsetX || 0}" oninput="builderMutate('shadowOffsetX', Number(this.value))" title="Shadow X offset" />
            <input type="range" min="-24" max="24" value="${item.shadowOffsetY || 0}" oninput="builderMutate('shadowOffsetY', Number(this.value))" title="Shadow Y offset" />
          </div>
        </div>
        <div class="builder-field">
          <label>Opacity (${Math.round((item.opacity ?? 1) * 100)}%) · Rot (${item.rotation || 0}°)</label>
          <div class="studio-inline-row">
            <input type="range" min="10" max="100" value="${Math.round((item.opacity ?? 1) * 100)}" oninput="builderMutate('opacity', Number(this.value)/100)" title="Text opacity" />
            <input type="range" id="insp-rot" min="-180" max="180" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" title="Text rotation" />
          </div>
        </div>
      </div>`;
  } else if (item.type === 'shape') {
    const shapeChoices = [
      ['rect','Rectangle'],['pill','Rounded Pill'],['circle','Circle / Oval'],['arch','Editorial Arch'],
      ['diamond','Diamond'],['hexagon','Hexagon'],['star','Star'],['heart','Heart'],['scallop','Scallop Badge'],
      ['line','Hairline Rule'],['dashed-line','Dashed Rule'],['double-line','Double Rule'],['divider','Diamond Divider'],
      ['arrow-right','Arrow'],['arrow-double','Double Arrow'],['curved-arrow','Curved Arrow'],['swash','Curve Flourish']
    ];
    specificHtml = `
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Shape / Line Type</label>
          <select onchange="builderMutate('shapeType', this.value, true)">
            ${shapeChoices.map(([v, l]) =>
              `<option value="${v}" ${(item.shapeType || 'rect') === v ? 'selected' : ''}>${l}</option>`
            ).join('')}
          </select>
        </div>
        <div class="builder-field">
          <label>Stroke Style</label>
          <select onchange="builderMutate('strokeStyle', this.value)">
            ${[['solid','Solid'],['dashed','Dashed'],['dotted','Dotted']].map(([v, l]) =>
              `<option value="${v}" ${(item.strokeStyle || 'solid') === v ? 'selected' : ''}>${l}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Fill Color</label>
          <div class="studio-inline-row">
            <input type="color" value="${item.fillColor || '#EAE5DA'}" oninput="builderMutate('fillColor', this.value)" />
            <button type="button" class="builder-mini-btn" onclick="builderMutate('fillColor', '', true)">None</button>
          </div>
          ${builderBrandSwatchesHtml('fillColor')}
        </div>
        <div class="builder-field">
          <label>Stroke Color &amp; Width (${item.strokeWidth || 0}px)</label>
          <div class="studio-inline-row">
            <input type="color" value="${item.strokeColor || '#28231F'}" oninput="builderMutate('strokeColor', this.value)" />
            <input type="range" min="0" max="24" value="${item.strokeWidth || 0}" oninput="builderMutate('strokeWidth', Number(this.value))" />
          </div>
          ${builderBrandSwatchesHtml('strokeColor')}
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Radius (${item.radius || 0}px)</label>
          <input type="range" min="0" max="160" value="${item.radius || 0}" oninput="builderMutate('radius', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Opacity (${Math.round((item.opacity ?? 1) * 100)}%) · Rot (${item.rotation || 0}°)</label>
          <div class="studio-inline-row">
            <input type="range" min="5" max="100" value="${Math.round((item.opacity ?? 1) * 100)}" oninput="builderMutate('opacity', Number(this.value)/100)" />
            <input type="range" id="insp-rot" min="-180" max="180" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" />
          </div>
        </div>
      </div>`;
  } else if (item.type === 'pattern') {
    const patStyles = [
      ['polka','Polka Dots'],['checker','Checkerboard'],['diagonal-stripes','Diagonal Stripes'],
      ['confetti','Confetti Scatter'],['sparkle-field','Starlight Field'],['terrazzo','Terrazzo Flecks'],
      ['gingham','Soft Gingham'],['crosshatch','Crosshatch Grid']
    ];
    specificHtml = `
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Pattern Style</label>
          <select onchange="builderMutate('patternStyle', this.value, true)">
            ${patStyles.map(([v, l]) =>
              `<option value="${v}" ${(item.patternStyle || 'polka') === v ? 'selected' : ''}>${l}</option>`
            ).join('')}
          </select>
        </div>
        <div class="builder-field">
          <label>Pattern Scale (${item.patternScale || 44}px)</label>
          <input type="range" min="16" max="140" value="${item.patternScale || 44}" oninput="builderMutate('patternScale', Number(this.value))" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Primary Ink</label>
          <input type="color" value="${item.color || '#28231F'}" oninput="builderMutate('color', this.value)" />
          ${builderBrandSwatchesHtml('color')}
        </div>
        <div class="builder-field">
          <label>Accent Ink</label>
          <input type="color" value="${item.secondaryColor || '#C2A676'}" oninput="builderMutate('secondaryColor', this.value)" />
          ${builderBrandSwatchesHtml('secondaryColor')}
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Tile Backdrop</label>
          <div class="studio-inline-row">
            <input type="color" value="${item.bgColor || '#FAF7F0'}" oninput="builderMutate('bgColor', this.value)" />
            <button type="button" class="builder-mini-btn" onclick="builderMutate('bgColor', '', true)">Clear</button>
          </div>
        </div>
        <div class="builder-field">
          <label>Opacity (${Math.round((item.opacity ?? 0.85) * 100)}%) · Rad (${item.radius || 0}px)</label>
          <div class="studio-inline-row">
            <input type="range" min="5" max="100" value="${Math.round((item.opacity ?? 0.85) * 100)}" oninput="builderMutate('opacity', Number(this.value)/100)" />
            <input type="range" min="0" max="160" value="${item.radius || 0}" oninput="builderMutate('radius', Number(this.value))" />
          </div>
        </div>
      </div>
      <div class="builder-field">
        <label>Rotation (${item.rotation || 0}°)</label>
        <input type="range" id="insp-rot" min="-180" max="180" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" />
      </div>`;
  } else if (item.type === 'image') {
    specificHtml = `
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Fit Mode</label>
          <div class="builder-chip-row">
            <button type="button" class="builder-mini-btn ${(item.fitMode || 'contain') === 'contain' ? 'active' : ''}" onclick="builderMutate('fitMode', 'contain', true)">Fit</button>
            <button type="button" class="builder-mini-btn ${item.fitMode === 'cover' ? 'active' : ''}" onclick="builderMutate('fitMode', 'cover', true)">Fill</button>
            <label class="builder-mini-btn builder-upload-btn">Replace<input type="file" accept="image/*,.svg" hidden onchange="builderReplaceSelectedImage(event)" /></label>
          </div>
        </div>
        <div class="builder-field">
          <label>Opacity (${Math.round((item.opacity ?? 1) * 100)}%)</label>
          <input type="range" min="5" max="100" value="${Math.round((item.opacity ?? 1) * 100)}" oninput="builderMutate('opacity', Number(this.value)/100)" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Corner Radius (${item.radius || 0}px)</label>
          <input type="range" min="0" max="160" value="${item.radius || 0}" oninput="builderMutate('radius', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Border (${item.borderWidth || 0}px)</label>
          <div class="studio-inline-row">
            <input type="color" value="${item.borderColor || '#ffffff'}" oninput="builderMutate('borderColor', this.value)" />
            <input type="range" min="0" max="30" value="${item.borderWidth || 0}" oninput="builderMutate('borderWidth', Number(this.value))" />
          </div>
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Zoom (${Number(item.cropZoom || 1).toFixed(2)}×)</label>
          <input type="range" min="100" max="300" value="${Math.round((item.cropZoom || 1) * 100)}" oninput="builderMutate('cropZoom', Number(this.value)/100)" />
        </div>
        <div class="builder-field">
          <label>Rotation (${item.rotation || 0}°)</label>
          <input type="range" id="insp-rot" min="-180" max="180" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" />
        </div>
      </div>`;
  } else if (item.type === 'frame') {
    specificHtml = `
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Frame Style</label>
          <select onchange="builderMutate('frameStyle', this.value)">
            ${[['double-hairline','Double Hairline'],['corner-brackets','Corner Brackets'],['editorial-mat','Gallery Mat'],['film-border','35mm Film'],['film-sprocket-h','35mm Strip Horizontal'],['scallop-lace','Scallop Lace'],['stamp-edge','Postage Stamp'],['botanical-border','Botanical Vine'],['tick-border','Ruler Ticks'],['minimal-card','Minimal Card'],['polaroid','Polaroid Card']].map(([v, l]) =>
              `<option value="${v}" ${(item.frameStyle || 'double-hairline') === v ? 'selected' : ''}>${l}</option>`
            ).join('')}
          </select>
        </div>
        <div class="builder-field">
          <label>Line Weight (${item.strokeWidth || 4}px)</label>
          <input type="range" min="1" max="20" value="${item.strokeWidth || 4}" oninput="builderMutate('strokeWidth', Number(this.value))" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Primary Color</label>
          <input type="color" value="${item.color || '#28231F'}" oninput="builderMutate('color', this.value)" />
          ${builderBrandSwatchesHtml('color')}
        </div>
        <div class="builder-field">
          <label>Accent Color</label>
          <input type="color" value="${item.secondaryColor || '#C2A676'}" oninput="builderMutate('secondaryColor', this.value)" />
          ${builderBrandSwatchesHtml('secondaryColor')}
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Radius (${item.radius || 0}px)</label>
          <input type="range" min="0" max="120" value="${item.radius || 0}" oninput="builderMutate('radius', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Opacity (${Math.round((item.opacity ?? 1) * 100)}%) · Rot (${item.rotation || 0}°)</label>
          <div class="studio-inline-row">
            <input type="range" min="5" max="100" value="${Math.round((item.opacity ?? 1) * 100)}" oninput="builderMutate('opacity', Number(this.value)/100)" />
            <input type="range" id="insp-rot" min="-180" max="180" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" />
          </div>
        </div>
      </div>`;
  } else {
    specificHtml = `
      <div class="builder-row-2">
        ${item.kind === 'vector' ? `
        <div class="builder-field">
          <label>Sticker Color</label>
          <input type="color" value="${item.color || '#ff4f8b'}" oninput="builderMutate('color', this.value)" />
          ${builderBrandSwatchesHtml('color')}
        </div>` : `
        <div class="builder-field">
          <label>Quick Align</label>
          <button type="button" class="builder-mini-btn" onclick="builderAlignSelection('centerX')">Center on Sheet</button>
        </div>`}
        <div class="builder-field">
          <label>Opacity (${Math.round((item.opacity ?? 1) * 100)}%)</label>
          <input type="range" min="10" max="100" value="${Math.round((item.opacity ?? 1) * 100)}" oninput="builderMutate('opacity', Number(this.value) / 100)" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Rotation (${item.rotation || 0}°)</label>
          <input type="range" id="insp-rot" min="-180" max="180" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Center on Sheet</label>
          <button type="button" class="builder-mini-btn active" onclick="builderAlignSelection('centerX')">Center X</button>
        </div>
      </div>`;
  }

  box.innerHTML = `
    <div class="builder-insp-head">
      <h4>${escapeHtml(typeLabel)}</h4>
      <div class="builder-insp-actions">
        <button type="button" class="btn-secondary studio-btn-sm" onclick="builderToggleItemProp('${item.id}', 'locked')" title="${item.locked ? 'Unlock' : 'Lock'}">${item.locked ? 'Locked' : 'Lock'}</button>
        <button type="button" class="btn-secondary studio-btn-sm" onclick="builderDuplicateItem()" title="Duplicate (Ctrl+D)">Dup</button>
        <button type="button" class="btn-danger studio-btn-sm" onclick="builderDeleteItem()" title="Delete">Del</button>
      </div>
    </div>
    ${specificHtml}
    <div class="builder-row-4">
      <div class="builder-field"><label>X</label><input id="insp-x" type="number" value="${Math.round(item.x)}" oninput="builderMutate('x', Number(this.value))" /></div>
      <div class="builder-field"><label>Y</label><input id="insp-y" type="number" value="${Math.round(item.y)}" oninput="builderMutate('y', Number(this.value))" /></div>
      <div class="builder-field"><label>W</label><input id="insp-w" type="number" min="12" value="${Math.round(item.w)}" oninput="builderMutate('w', Math.max(12, Number(this.value)))" /></div>
      <div class="builder-field"><label>H</label><input id="insp-h" type="number" min="12" value="${Math.round(item.h)}" oninput="builderMutate('h', Math.max(12, Number(this.value)))" /></div>
    </div>`;
}

function builderSelectFontByIndex(idx) {
  const fonts = typeof getAllBuilderFonts === 'function' ? getAllBuilderFonts() : BUILDER_FONTS;
  const f = fonts[idx];
  if (!f) return;
  builderMutate('fontFamily', f.value, true);
}

function builderSetFontFilter(q) {
  builderFontQuery = String(q || '').trim().toLowerCase();
  const picker = document.getElementById('builder-font-picker');
  const item = builderSelectedItem();
  if (!picker || !item || item.type !== 'text') {
    builderRenderInspector();
    return;
  }
  const fonts = typeof getAllBuilderFonts === 'function' ? getAllBuilderFonts() : BUILDER_FONTS;
  const primaryCur = typeof extractPrimaryFontName === 'function' ? extractPrimaryFontName(item.fontFamily) : '';
  const html = fonts.map((f, idx) => {
    if (builderFontQuery && !f.label.toLowerCase().includes(builderFontQuery)) return '';
    const sel = item.fontFamily === f.value || (primaryCur && (primaryCur === f.family || (typeof extractPrimaryFontName === 'function' && primaryCur === extractPrimaryFontName(f.value))));
    return `<button type="button" class="studio-font-chip ${sel ? 'active' : ''}" style="font-family:${escapeHtml(f.value)};" onclick="builderSelectFontByIndex(${idx})">
      <span>${escapeHtml(f.label)}</span>
      <span class="studio-font-sample">Aa 26</span>
    </button>`;
  }).join('');
  picker.innerHTML = html || '<span class="hint">No matching fonts</span>';
}

function builderToggleCropPanMode() {
  builderCropPanMode = !builderCropPanMode;
  builderRenderOverlay();
  builderRenderInspector();
}

function builderResetSlotCrop() {
  const item = builderSelectedItem();
  if (!item) return;
  item.cropZoom = 1;
  item.cropX = 0;
  item.cropY = 0;
  renderBuilderCanvas();
  builderRenderInspector();
}

function builderMutate(key, val, refreshInspector) {
  const item = builderSelectedItem();
  if (!item) return;
  item[key] = val;
  renderBuilderCanvas(!refreshInspector);
  if (key === 'pose' || key === 'text' || key === 'name') builderRenderLayers();
  if (item.type === 'slot' && (key === 'pose' || key === 'maskShape' || key === 'rotation' || key === 'x' || key === 'y' || key === 'w' || key === 'h')) {
    builderRenderVariationBar();
  }
  if (refreshInspector) builderRenderInspector();
}

function builderAppendToken(token) {
  const item = builderSelectedItem();
  if (!item || item.type !== 'text') return;
  const el = document.getElementById('insp-text');
  item.text = item.text ? item.text + ' ' + token : token;
  if (el) el.value = item.text;
  renderBuilderCanvas();
  builderRenderLayers();
}

function builderChangeSlotMaskShape(shape) {
  const item = builderSelectedItem();
  if (!item || item.type !== 'slot') return;
  item.maskShape = shape || 'rect';
  if (shape === 'square' || shape === 'circle') {
    const side = Math.round((item.w + item.h) / 2);
    item.w = side;
    item.h = side;
    item.lockAspect = true;
  }
  renderBuilderCanvas();
  builderRenderVariationBar();
  builderRenderInspector();
}

function builderAspect(rw, rh) {
  const item = builderSelectedItem();
  if (!item) return;
  item.h = Math.max(24, Math.round(item.w * (rh / rw)));
  builderSyncInspectorNumbers(item);
  renderBuilderCanvas();
}

function builderCenterItem() {
  builderAlignSelection('centerX');
}

/* ---------- Align, Distribute, Copy/Paste, Group/Ungroup ---------- */

function builderAlignSelection(mode) {
  const sel = builderSelectedItems().filter(it => !it.locked);
  if (!sel.length || !builderDraft) return;
  const dims = builderPageDims();

  if (sel.length === 1) {
    const it = sel[0];
    let rx = 0, rw = dims.w;
    if (builderDraft.doubleStrip) {
      const halfW = dims.w / 2;
      const right = (it.x + it.w / 2) >= halfW;
      rx = right ? halfW : 0;
      rw = halfW;
    }
    if (mode === 'left') it.x = rx;
    else if (mode === 'centerX') it.x = Math.round(rx + (rw - it.w) / 2);
    else if (mode === 'right') it.x = Math.round(rx + rw - it.w);
    else if (mode === 'top') it.y = 0;
    else if (mode === 'centerY') it.y = Math.round((dims.h - it.h) / 2);
    else if (mode === 'bottom') it.y = Math.round(dims.h - it.h);
    builderSyncInspectorNumbers(it);
  } else {
    const minX = Math.min(...sel.map(i => i.x));
    const maxX = Math.max(...sel.map(i => i.x + i.w));
    const minY = Math.min(...sel.map(i => i.y));
    const maxY = Math.max(...sel.map(i => i.y + i.h));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    sel.forEach(it => {
      if (mode === 'left') it.x = minX;
      else if (mode === 'centerX') it.x = Math.round(midX - it.w / 2);
      else if (mode === 'right') it.x = maxX - it.w;
      else if (mode === 'top') it.y = minY;
      else if (mode === 'centerY') it.y = Math.round(midY - it.h / 2);
      else if (mode === 'bottom') it.y = maxY - it.h;
    });
  }
  renderBuilderCanvas();
}

function builderDistributeSelection(axis) {
  const sel = builderSelectedItems().filter(it => !it.locked);
  if (sel.length < 3) {
    if (typeof showToast === 'function') showToast('Select 3 or more elements to distribute evenly.');
    return;
  }
  if (axis === 'h') {
    const sorted = sel.slice().sort((a, b) => a.x - b.x);
    const minX = sorted[0].x;
    const maxRight = Math.max(...sorted.map(i => i.x + i.w));
    const totalW = sorted.reduce((s, i) => s + i.w, 0);
    const gap = (maxRight - minX - totalW) / (sorted.length - 1);
    let cursor = minX;
    sorted.forEach(it => { it.x = Math.round(cursor); cursor += it.w + gap; });
  } else {
    const sorted = sel.slice().sort((a, b) => a.y - b.y);
    const minY = sorted[0].y;
    const maxBot = Math.max(...sorted.map(i => i.y + i.h));
    const totalH = sorted.reduce((s, i) => s + i.h, 0);
    const gap = (maxBot - minY - totalH) / (sorted.length - 1);
    let cursor = minY;
    sorted.forEach(it => { it.y = Math.round(cursor); cursor += it.h + gap; });
  }
  renderBuilderCanvas();
}

function builderCopySelection() {
  const sel = builderSelectedItems();
  if (!sel.length) return;
  builderClipboard = builderClone(sel);
  if (typeof showToast === 'function') showToast(`Copied ${sel.length} element${sel.length > 1 ? 's' : ''}.`);
}

function builderPasteSelection() {
  if (!builderDraft || !builderClipboard.length) return;
  const groupMap = {};
  const pastedIds = [];
  builderClipboard.forEach(src => {
    const copy = builderClone(src);
    copy.id = builderUid(copy.type.slice(0, 3));
    copy.x = Math.round((copy.x || 0) + 28);
    copy.y = Math.round((copy.y || 0) + 28);
    copy.locked = false;
    if (copy.groupId) {
      if (!groupMap[copy.groupId]) groupMap[copy.groupId] = builderUid('grp');
      copy.groupId = groupMap[copy.groupId];
    }
    builderDraft.items.push(copy);
    pastedIds.push(copy.id);
  });
  builderSetSelection(pastedIds);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderGroupSelection() {
  const sel = builderSelectedItems();
  if (sel.length < 2) {
    if (typeof showToast === 'function') showToast('Select 2 or more elements to group.');
    return;
  }
  const gid = builderUid('grp');
  sel.forEach(it => { it.groupId = gid; });
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  if (typeof showToast === 'function') showToast(`Grouped ${sel.length} elements.`);
}

function builderUngroupSelection() {
  const sel = builderSelectedItems();
  if (!sel.length) return;
  sel.forEach(it => { delete it.groupId; });
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  if (typeof showToast === 'function') showToast('Group dissolved.');
}

function builderDuplicateItem() {
  const sel = builderSelectedItems();
  if (!sel.length || !builderDraft) return;
  builderClipboard = builderClone(sel);
  builderPasteSelection();
}

function builderDeleteItem() {
  if (!builderDraft) return;
  const selIds = new Set(builderSelectedItems().filter(it => !it.locked).map(it => it.id));
  if (!selIds.size) {
    if (typeof showToast === 'function') showToast('Unlock element before deleting.');
    return;
  }
  builderDraft.items = builderDraft.items.filter(it => !selIds.has(it.id));
  const last = builderDraft.items[builderDraft.items.length - 1];
  builderSetSelection(last ? [last.id] : []);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  builderRenderVariationBar();
}

function builderSyncStrips() {
  if (!builderDraft || !builderDraft.doubleStrip) return;
  const dims = builderPageDims(builderDraft);
  const halfW = Math.round(dims.w / 2);
  const items = builderDraft.items || [];
  const leftItems = items.filter(it => (Number(it.x) || 0) + (Number(it.w) || 0) / 2 < halfW);
  const rightItems = items.filter(it => (Number(it.x) || 0) + (Number(it.w) || 0) / 2 >= halfW);
  const sourceItems = leftItems.length ? leftItems : rightItems;
  const shift = leftItems.length ? halfW : -halfW;
  const synced = [];
  sourceItems.forEach(it => {
    const primary = builderClone(it);
    const mirror = builderClone(it);
    mirror.id = builderUid(it.type.slice(0, 3));
    mirror.x = Math.round((Number(it.x) || 0) + shift);
    if (leftItems.length) synced.push(primary, mirror);
    else synced.push(mirror, primary);
  });
  builderDraft.items = synced;
  builderSetSelection(synced[0] ? [synced[0].id] : []);
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  if (typeof showToast === 'function') showToast('Both 2×6 strips synced to exact equal size.');
}

/* ---------- Professional Layer Panel (Visibility, Lock, Rename, Reorder) ---------- */

function builderMoveLayer(deltaOrDir) {
  if (!builderDraft || !builderSelectedId) return;
  const items = builderDraft.items;
  const idx = items.findIndex(it => it.id === builderSelectedId);
  if (idx < 0) return;
  const [moved] = items.splice(idx, 1);
  if (deltaOrDir === 'front') items.push(moved);
  else if (deltaOrDir === 'back') items.unshift(moved);
  else {
    const next = Math.max(0, Math.min(items.length, idx + Number(deltaOrDir || 0)));
    items.splice(next, 0, moved);
  }
  renderBuilderCanvas();
  builderRenderLayers();
}

function builderToggleItemProp(id, prop) {
  if (!builderDraft) return;
  const it = (builderDraft.items || []).find(i => i.id === id);
  if (!it) return;
  it[prop] = !it[prop];
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderReorderLayers(dragId, targetId) {
  if (!builderDraft || !dragId || !targetId || dragId === targetId) return;
  const items = builderDraft.items;
  const fromIdx = items.findIndex(i => i.id === dragId);
  const toIdx = items.findIndex(i => i.id === targetId);
  if (fromIdx < 0 || toIdx < 0) return;
  const [moved] = items.splice(fromIdx, 1);
  items.splice(toIdx, 0, moved);
  renderBuilderCanvas();
  builderRenderLayers();
}

function builderLayerTypeTag(it) {
  if (!it) return 'EL';
  if (it.type === 'slot') return 'PHOTO';
  if (it.type === 'text') return 'TEXT';
  if (it.type === 'shape') {
    const isL = ['line', 'dashed-line', 'double-line', 'divider', 'arrow-right', 'arrow-double', 'curved-arrow', 'swash'].includes(it.shapeType);
    return isL ? 'LINE' : 'SHAPE';
  }
  if (it.type === 'frame') return 'FRAME';
  if (it.type === 'pattern') return 'PATTERN';
  if (it.type === 'image') return 'IMG';
  return 'STAMP';
}

function builderDefaultLayerLabel(it) {
  if (it.name) return it.name;
  if (it.type === 'slot') return `Photo Slot · Pose ${it.pose}`;
  if (it.type === 'text') return (it.text || 'Text').slice(0, 26);
  if (it.type === 'shape') return `Shape · ${it.shapeType || 'rect'}`;
  if (it.type === 'frame') return `Frame · ${it.frameStyle || 'double'}`;
  if (it.type === 'pattern') return `Pattern · ${it.patternStyle || 'polka'}`;
  if (it.type === 'image') return 'Image Layer';
  return `Sticker (${it.emoji || it.stickerKey || 'custom'})`;
}

function builderRenderLayers() {
  const list = document.getElementById('builder-layers');
  if (!list || !builderDraft) return;
  const items = builderDraft.items || [];
  if (!items.length) {
    list.innerHTML = '<div class="hint">No layers yet. Add a photo slot, text, shape, image, or frame above.</div>';
    return;
  }
  const selectedSet = new Set(builderSelectedIds);
  if (builderSelectedId) selectedSet.add(builderSelectedId);
  list.innerHTML = '';

  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    const isPrimary = it.id === builderSelectedId;
    const isMulti = !isPrimary && selectedSet.has(it.id);
    const row = document.createElement('div');
    row.className = 'builder-layer-item'
      + (isPrimary ? ' active' : (isMulti ? ' multi' : ''))
      + (it.hidden ? ' is-hidden' : '');
    row.dataset.id = it.id;

    // Touch & pointer drag-to-reorder handle
    const grip = document.createElement('span');
    grip.className = 'layer-drag-handle';
    grip.textContent = '≡';
    grip.title = 'Drag to reorder layer';
    grip.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      builderLayerDragId = it.id;
      const onMove = (mv) => {
        const el = document.elementFromPoint(mv.clientX, mv.clientY);
        const targetRow = el && el.closest && el.closest('.builder-layer-item');
        list.querySelectorAll('.builder-layer-item').forEach(r => r.classList.remove('drag-over'));
        if (targetRow && targetRow.dataset.id !== builderLayerDragId) {
          targetRow.classList.add('drag-over');
        }
      };
      const onUp = (up) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        list.querySelectorAll('.builder-layer-item').forEach(r => r.classList.remove('drag-over'));
        const el = document.elementFromPoint(up.clientX, up.clientY);
        const targetRow = el && el.closest && el.closest('.builder-layer-item');
        const dragId = builderLayerDragId;
        builderLayerDragId = null;
        if (targetRow && targetRow.dataset.id && targetRow.dataset.id !== dragId) {
          builderReorderLayers(dragId, targetRow.dataset.id);
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });
    row.appendChild(grip);

    if (builderRenamingId === it.id) {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'layer-name-input';
      inp.value = builderDefaultLayerLabel(it);
      inp.onclick = e => e.stopPropagation();
      const commit = () => {
        const v = inp.value.trim();
        if (v) it.name = v;
        builderRenamingId = null;
        builderRenderLayers();
        builderRenderOverlay();
      };
      inp.onblur = commit;
      inp.onkeydown = (e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { builderRenamingId = null; builderRenderLayers(); } };
      row.appendChild(inp);
      setTimeout(() => { inp.focus(); inp.select(); }, 10);
    } else {
      const tag = document.createElement('span');
      tag.className = 'layer-type-badge';
      tag.textContent = builderLayerTypeTag(it);
      row.appendChild(tag);

      const nameSpan = document.createElement('span');
      nameSpan.className = 'layer-name-btn';
      nameSpan.textContent = (it.groupId ? '[G] ' : '') + builderDefaultLayerLabel(it);
      nameSpan.ondblclick = (e) => { e.stopPropagation(); builderRenamingId = it.id; builderRenderLayers(); };
      row.appendChild(nameSpan);
    }

    const renBtn = document.createElement('button');
    renBtn.type = 'button';
    renBtn.className = 'layer-icon-btn';
    renBtn.textContent = 'Ren';
    renBtn.title = 'Rename layer';
    renBtn.onclick = (e) => { e.stopPropagation(); builderRenamingId = it.id; builderRenderLayers(); };

    const visBtn = document.createElement('button');
    visBtn.type = 'button';
    visBtn.className = 'layer-icon-btn';
    visBtn.textContent = it.hidden ? 'Off' : 'Eye';
    visBtn.title = it.hidden ? 'Show layer' : 'Hide layer';
    visBtn.onclick = (e) => { e.stopPropagation(); builderToggleItemProp(it.id, 'hidden'); };

    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.className = 'layer-icon-btn';
    lockBtn.textContent = it.locked ? 'Lck' : 'Unl';
    lockBtn.title = it.locked ? 'Unlock layer' : 'Lock layer';
    lockBtn.onclick = (e) => { e.stopPropagation(); builderToggleItemProp(it.id, 'locked'); };

    row.append(renBtn, visBtn, lockBtn);
    row.onclick = (e) => builderSelect(it.id, e.shiftKey || builderMultiSelectMode);
    list.appendChild(row);
  }
}

/* ---------- Signature Collections Library Browser ---------- */

const builderSigFilter = {
  collection: 'all',
  format: 'all',
  count: 'all',
  search: '',
  collapsed: false
};
let builderSigThumbRaf = 0;

function builderSetSigFilter(kind, value) {
  if (kind === 'collection') builderSigFilter.collection = value || 'all';
  if (kind === 'format') builderSigFilter.format = value || 'all';
  if (kind === 'count') builderSigFilter.count = (value == null || value === '') ? 'all' : String(value);
  if (kind === 'search') builderSigFilter.search = String(value || '');
  builderRenderTemplateLibrary();
}

function builderResetSigFilters() {
  builderSigFilter.collection = 'all';
  builderSigFilter.format = 'all';
  builderSigFilter.count = 'all';
  builderSigFilter.search = '';
  builderRenderTemplateLibrary();
}

function builderToggleSigLibrary() {
  builderSigFilter.collapsed = !builderSigFilter.collapsed;
  builderRenderTemplateLibrary();
}

function builderFormatShortLabel(fmt, doubleStrip) {
  if (fmt === 'receipt') return 'Receipt';
  if (doubleStrip || fmt === '2x6') return '2×6 Strip';
  if (fmt === '4x6l') return '4×6 Land';
  return '4×6 Port';
}

function builderGetLibraryCatalog() {
  // Always exposes the complete library regardless of active Event Presets or boothAcceptingGuests.
  const out = [];
  const seen = new Set();
  const sigCols = (typeof SIGNATURE_COLLECTIONS !== 'undefined' && Array.isArray(SIGNATURE_COLLECTIONS))
    ? SIGNATURE_COLLECTIONS
    : [];
  const colLabelMap = {};
  sigCols.forEach(c => { colLabelMap[c.id] = c.name || c.shortName || c.id; });
  colLabelMap.existing = 'Classic Templates';
  colLabelMap.custom = 'Customer-Created Layouts';

  if (typeof buildAllSignatureLayouts === 'function') {
    buildAllSignatureLayouts().forEach(l => {
      if (!l || !l.id) return;
      const fmt = l.size === 'receipt' ? 'receipt' : (l.doubleStrip ? '2x6' : (l.size === '4x6l' ? '4x6l' : '4x6'));
      const key = `${fmt === 'receipt' ? 'rcpt' : '4r'}:${l.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(Object.assign({}, l, {
        is4R: fmt !== 'receipt',
        format: fmt,
        photoVariation: Number(l.photoVariation) || 1,
        collection: l.collection || 'sage_botanical',
        collectionLabel: colLabelMap[l.collection] || 'Signature',
        isSignaturePreset: true,
        isCustom: false
      }));
    });
  }

  if (typeof PHOTO4R_TEMPLATES !== 'undefined' && Array.isArray(PHOTO4R_TEMPLATES)) {
    PHOTO4R_TEMPLATES.forEach(t => {
      if (!t || !t.id) return;
      const fmt = t.doubleStrip || t.size === '2x6' ? '2x6' : (t.size === '4x6l' ? '4x6l' : '4x6');
      const key = `4r:${t.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        id: t.id,
        name: t.name || t.id,
        code: t.code || 'CL',
        size: t.size || (fmt === '4x6l' ? '4x6l' : '4x6'),
        doubleStrip: !!t.doubleStrip,
        format: fmt,
        is4R: true,
        photoVariation: Number(t.poses) || 1,
        collection: 'existing',
        collectionLabel: 'Classic Templates',
        isSignaturePreset: false,
        isCustom: false
      });
    });
  }

  const rcptMap = (typeof LAYOUTS !== 'undefined' && LAYOUTS) ? LAYOUTS : {};
  const rcptOrder = (typeof LAYOUT_ORDER !== 'undefined' && Array.isArray(LAYOUT_ORDER)) ? LAYOUT_ORDER : Object.keys(rcptMap);
  rcptOrder.forEach(id => {
    const L = rcptMap[id];
    if (!L) return;
    const key = `rcpt:${id}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      id,
      name: L.name || id,
      code: L.code || 'RC',
      size: 'receipt',
      doubleStrip: false,
      format: 'receipt',
      is4R: false,
      photoVariation: Number(L.photoCount) || 1,
      collection: 'existing',
      collectionLabel: 'Classic Templates',
      isSignaturePreset: false,
      isCustom: false
    });
  });

  if (typeof config !== 'undefined' && config) {
    (Array.isArray(config.customLayouts4R) ? config.customLayouts4R : []).forEach(c => {
      if (!c || !c.id) return;
      const fmt = c.doubleStrip || c.size === '2x6' ? '2x6' : (c.size === '4x6l' ? '4x6l' : '4x6');
      const key = `4r:${c.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      const hasSlots = Array.isArray(c.items) && c.items.some(it => it && it.type === 'slot');
      const count = (hasSlots && typeof customLayoutPoseCount === 'function' ? customLayoutPoseCount(c) : 0)
        || Number(c.photoVariation)
        || (typeof customLayoutPoseCount === 'function' ? customLayoutPoseCount(c) : 1);
      out.push(Object.assign({}, c, {
        is4R: true,
        format: fmt,
        photoVariation: count,
        collection: 'custom',
        collectionLabel: 'Customer-Created Layouts',
        isSignaturePreset: false,
        isCustom: true
      }));
    });
    (Array.isArray(config.customReceiptLayouts) ? config.customReceiptLayouts : []).forEach(c => {
      if (!c || !c.id) return;
      const key = `rcpt:${c.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      const hasSlots = Array.isArray(c.items) && c.items.some(it => it && it.type === 'slot');
      const count = (hasSlots && typeof customReceiptPoseCount === 'function' ? customReceiptPoseCount(c) : 0)
        || Number(c.photoVariation)
        || (typeof customReceiptPoseCount === 'function' ? customReceiptPoseCount(c) : 1);
      out.push(Object.assign({}, c, {
        size: 'receipt',
        doubleStrip: false,
        is4R: false,
        format: 'receipt',
        photoVariation: count,
        collection: 'custom',
        collectionLabel: 'Customer-Created Layouts',
        isSignaturePreset: false,
        isCustom: true
      }));
    });
  }
  return out;
}

function builderFilterLibraryCatalog(allLayouts) {
  const catalog = Array.isArray(allLayouts) ? allLayouts : builderGetLibraryCatalog();
  const q = String(builderSigFilter.search || '').trim().toLowerCase();
  return catalog.filter(l => {
    if (builderSigFilter.collection !== 'all' && l.collection !== builderSigFilter.collection) return false;
    const fmtKey = l.format || (l.size === 'receipt' ? 'receipt' : (l.doubleStrip ? '2x6' : (l.size === '4x6l' ? '4x6l' : '4x6')));
    if (builderSigFilter.format !== 'all' && fmtKey !== builderSigFilter.format) return false;
    if (builderSigFilter.count !== 'all' && Number(l.photoVariation) !== Number(builderSigFilter.count)) return false;
    if (q) {
      const fmtLabel = builderFormatShortLabel(l.size, l.doubleStrip);
      const haystack = [
        l.name,
        l.code,
        l.id,
        l.collectionLabel,
        fmtLabel,
        fmtKey === '2x6' ? '2x6 2×6 double strip' : '',
        fmtKey === '4x6l' ? '4x6 4r landscape' : '',
        fmtKey === '4x6' ? '4x6 4r portrait' : '',
        fmtKey === 'receipt' ? 'thermal receipt strip' : '',
        l.isCustom ? 'custom customer-created' : '',
        !l.isCustom && !l.isSignaturePreset ? 'classic' : '',
        `${l.photoVariation} photo${Number(l.photoVariation) === 1 ? '' : 's'}`,
        `${l.photoVariation}p`
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function builderOpenCatalogTemplate(id, is4R, skipGuard) {
  const all = builderGetLibraryCatalog();
  const entry = all.find(x => x.id === id && (is4R == null || x.is4R === !!is4R));
  if (!entry) return null;
  if (typeof switchAdminTab === 'function' && typeof document !== 'undefined' && document.getElementById('builder-canvas')) {
    switchAdminTab('builder', true);
  }
  if (entry.isSignaturePreset) {
    return builderOpenSignatureTemplate(entry.id, skipGuard);
  }
  if (entry.isCustom) {
    return builderLoadLayout(entry.id, skipGuard);
  }
  // Classic 4R or Classic Receipt: open a safe copy so master templates are never overwritten
  if (!skipGuard && builderDraft && builderDraft.id !== entry.id && !builderGuardUnsaved(() => builderOpenCatalogTemplate(id, is4R, true))) return null;
  if (typeof builderCreateEventDraftFromSource !== 'function') return null;
  const newId = 'custom_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  const draft = builderCreateEventDraftFromSource({
    sourceType: entry.is4R ? 'classic_4r' : 'classic_receipt',
    sourceId: entry.id,
    format: entry.format,
    photoCount: entry.photoVariation,
    name: `${entry.name} (Copy)`
  }, { forceFresh: true, preserveId: newId });
  if (!draft) return null;
  draft.id = newId;
  delete draft.isEventCustom;
  builderEventSession = null;
  builderResetHistory();
  builderDraft = draft;
  builderCropPanMode = false;
  const firstSel = (builderDraft.items || []).find(i => i.type === 'slot') || (builderDraft.items || [])[0];
  builderSetSelection(firstSel ? [firstSel.id] : []);
  builderSavedSnap = builderSnapEncode(builderDraft);
  builderSyncBgCache();
  builderSyncMetaInputs();
  builderRenderSavedList();
  builderRenderTemplateLibrary();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  updateBuilderStatus();
  if (typeof showToast === 'function') {
    showToast(`Opened a copy of "${entry.name}" — original master template stays untouched.`);
  }
  return builderDraft;
}

function builderGetCachedSigThumb(layout) {
  if (!layout) return '';
  if (layout.size === 'receipt') {
    const pw = (typeof config !== 'undefined' && config.paperWidth) || 576;
    if (typeof thumbReceiptCache !== 'undefined' && thumbReceiptCache[`${pw}:${layout.id}`]) {
      return thumbReceiptCache[`${pw}:${layout.id}`];
    }
    return '';
  }
  if (typeof thumb4RCache !== 'undefined' && thumb4RCache[layout.id]) {
    return thumb4RCache[layout.id];
  }
  return '';
}

function builderQueueSigThumbs(gridEl, entries) {
  if (builderSigThumbRaf) {
    cancelAnimationFrame(builderSigThumbRaf);
    builderSigThumbRaf = 0;
  }
  const pending = entries.filter(x => !builderGetCachedSigThumb(x.layout));
  if (!pending.length) return;
  let cursor = 0;
  const pump = () => {
    builderSigThumbRaf = 0;
    if (!gridEl || !document.body.contains(gridEl)) return;
    let painted = 0;
    while (cursor < pending.length && painted < 3) {
      const entry = pending[cursor++];
      const img = gridEl.querySelector(`img[data-sig-thumb="${entry.layout.id}"]`);
      if (!img) continue;
      let src = '';
      try {
        src = entry.layout.size === 'receipt'
          ? (typeof makeLayoutThumb === 'function' ? makeLayoutThumb(entry.layout.id) : '')
          : (typeof make4RThumb === 'function' ? make4RThumb(entry.layout.id) : '');
      } catch (_err) {
        src = '';
      }
      if (src) {
        img.src = src;
        img.hidden = false;
        const placeholder = img.parentElement && img.parentElement.querySelector('.studio-sig-thumb-empty');
        if (placeholder) placeholder.remove();
      }
      painted++;
    }
    if (cursor < pending.length) {
      builderSigThumbRaf = requestAnimationFrame(pump);
    }
  };
  builderSigThumbRaf = requestAnimationFrame(pump);
}

function builderRenderTemplateLibrary() {
  const wrap = document.getElementById('builder-sig-grid-wrap');
  const grid = document.getElementById('builder-sig-grid');
  const tabsEl = document.getElementById('builder-sig-tabs');
  const toggleBtn = document.getElementById('builder-sig-toggle-btn');
  if (!tabsEl || !grid) return;

  if (toggleBtn) toggleBtn.textContent = builderSigFilter.collapsed ? 'Show Library' : 'Hide Library';
  if (wrap) wrap.hidden = !!builderSigFilter.collapsed;

  const fmtSel = document.getElementById('builder-sig-format');
  if (fmtSel && fmtSel.value !== builderSigFilter.format) fmtSel.value = builderSigFilter.format;
  const cntSel = document.getElementById('builder-sig-count');
  if (cntSel && cntSel.value !== String(builderSigFilter.count)) cntSel.value = String(builderSigFilter.count);
  const searchEl = document.getElementById('builder-sig-search');
  if (searchEl && searchEl.value !== builderSigFilter.search) searchEl.value = builderSigFilter.search;

  const allLayouts = builderGetLibraryCatalog();
  const cols = (typeof SIGNATURE_COLLECTIONS !== 'undefined' && Array.isArray(SIGNATURE_COLLECTIONS))
    ? SIGNATURE_COLLECTIONS
    : [];

  tabsEl.innerHTML = '';
  const addTab = (id, label, countNum, swatch) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'studio-sig-tab' + (builderSigFilter.collection === id ? ' active' : '');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', builderSigFilter.collection === id ? 'true' : 'false');
    if (swatch) {
      const dot = document.createElement('span');
      dot.className = 'studio-sig-swatch';
      dot.style.background = swatch;
      b.appendChild(dot);
    }
    const txt = document.createElement('span');
    txt.textContent = `${label} (${countNum})`;
    b.appendChild(txt);
    b.onclick = () => builderSetSigFilter('collection', id);
    tabsEl.appendChild(b);
  };
  addTab('all', 'All Collections', allLayouts.length, '');
  cols.forEach(c => {
    const num = allLayouts.filter(l => l.collection === c.id).length;
    addTab(c.id, c.shortName || c.name, num, c.swatch);
  });
  const classicCount = allLayouts.filter(l => l.collection === 'existing').length;
  const customCount = allLayouts.filter(l => l.collection === 'custom').length;
  addTab('existing', 'Classic Templates', classicCount, 'linear-gradient(135deg,#f5f2eb,#ddd5c7)');
  addTab('custom', 'Customer-Created', customCount, 'linear-gradient(135deg,#e8e3d9,#8a7968)');

  const filtered = builderFilterLibraryCatalog(allLayouts);
  const resEl = document.getElementById('builder-sig-results');
  if (resEl) resEl.textContent = `${filtered.length} / ${allLayouts.length}`;
  const resetBtn = document.getElementById('builder-sig-reset-btn');
  if (resetBtn) {
    resetBtn.hidden = builderSigFilter.collection === 'all'
      && builderSigFilter.format === 'all'
      && String(builderSigFilter.count) === 'all'
      && !String(builderSigFilter.search || '').trim();
  }

  if (builderSigFilter.collapsed) {
    if (builderSigThumbRaf) {
      cancelAnimationFrame(builderSigThumbRaf);
      builderSigThumbRaf = 0;
    }
    return;
  }

  grid.innerHTML = '';
  if (!filtered.length) {
    grid.innerHTML = '<div class="studio-sig-empty">No templates match the current collection, format, photo count, and search filters.</div>';
    return;
  }

  const activeId = builderDraft && (builderDraft.originSignatureId || builderDraft.originClassicId || builderDraft.id);
  const queueEntries = [];
  filtered.forEach(l => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'studio-sig-card' + (activeId === l.id ? ' active' : '');
    card.title = `${l.name} — Click to customize in Layout Studio`;
    card.onclick = () => builderOpenCatalogTemplate(l.id, l.is4R);

    const thumbBox = document.createElement('div');
    thumbBox.className = 'studio-sig-thumb';
    const cachedSrc = builderGetCachedSigThumb(l);
    const img = document.createElement('img');
    img.dataset.sigThumb = l.id;
    img.alt = l.name;
    img.draggable = false;
    if (cachedSrc) {
      img.src = cachedSrc;
    } else {
      img.hidden = true;
      const ph = document.createElement('span');
      ph.className = 'studio-sig-thumb-empty';
      ph.textContent = l.code || 'PREVIEW';
      thumbBox.appendChild(ph);
    }
    thumbBox.appendChild(img);

    const meta = document.createElement('div');
    meta.className = 'studio-sig-meta';
    const title = document.createElement('span');
    title.className = 'studio-sig-title';
    title.textContent = l.name;

    const sub = document.createElement('div');
    sub.className = 'studio-sig-sub';
    const badge = document.createElement('span');
    badge.className = 'studio-sig-badge';
    badge.textContent = l.code || (l.isCustom ? 'CUST' : (l.isSignaturePreset ? 'SIG' : 'CL'));
    const info = document.createElement('span');
    info.textContent = `${builderFormatShortLabel(l.size, l.doubleStrip)} · ${l.photoVariation}P`;
    sub.append(badge, info);

    meta.append(title, sub);
    card.append(thumbBox, meta);
    grid.appendChild(card);
    queueEntries.push({ layout: l });
  });

  builderQueueSigThumbs(grid, queueEntries);
}

function builderOpenSignatureTemplate(id, skipGuard) {
  if (!skipGuard && builderDraft && builderDraft.id !== id && !builderGuardUnsaved(() => builderOpenSignatureTemplate(id, true))) return;
  if (typeof getSignatureLayoutDraft !== 'function') return;
  const draft = getSignatureLayoutDraft(id);
  if (!draft) return;
  builderResetHistory();
  builderDraft = draft;
  builderInitNewDraftState(builderDraft, false);
  builderDraft.bgImageData = '';
  builderCropPanMode = false;
  const firstSlot = (builderDraft.items || []).find(i => i.type === 'slot');
  builderSetSelection(firstSlot ? [firstSlot.id] : (builderDraft.items[0] ? [builderDraft.items[0].id] : []));
  builderSavedSnap = builderSnapEncode(builderDraft);
  builderSyncBgCache();
  builderSyncMetaInputs();
  builderRenderSavedList();
  builderRenderTemplateLibrary();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  updateBuilderStatus();
  if (typeof showToast === 'function') {
    showToast(`Opened "${builderDraft.name}" in Layout Studio — customize and click Save Layout to save a copy.`);
  }
}

/* ---------- Save / Save As New / Duplicate / Delete / Export / Import ---------- */

function builderRenderSavedList() {
  const container = document.getElementById('builder-saved-list');
  if (!container) return;
  const list4R = (config && Array.isArray(config.customLayouts4R)) ? config.customLayouts4R : [];
  const listRcpt = (config && Array.isArray(config.customReceiptLayouts)) ? config.customReceiptLayouts : [];
  const combined = [
    ...list4R.map((l, idx) => ({ l, prefix: '4R', fallback: 'C' + (idx + 1) })),
    ...listRcpt.map((l, idx) => ({ l, prefix: 'RCPT', fallback: 'R' + (idx + 1) }))
  ];
  if (!combined.length) {
    container.innerHTML = '<span class="builder-saved-empty">None saved yet — pick a Signature template below or design from scratch, then press Save Layout.</span>';
    return;
  }
  container.innerHTML = '';
  combined.forEach(({ l, prefix, fallback }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'builder-saved-chip' + (builderDraft && builderDraft.id === l.id ? ' active' : '');
    const paper = prefix === 'RCPT'
      ? ((config.paperWidth === 384) ? '58 mm' : '80 mm')
      : (l.size === '4x6l' ? '4×6 landscape' : (l.size === '2x6' || l.doubleStrip) ? '2×6 strip' : '4×6');
    const colMeta = (l.collection && typeof SIGNATURE_COLLECTION_MAP !== 'undefined' && SIGNATURE_COLLECTION_MAP[l.collection])
      ? SIGNATURE_COLLECTION_MAP[l.collection].codePrefix + ' · '
      : '';
    btn.textContent = `[${prefix}] ${colMeta}${l.code || fallback} · ${l.name || 'Custom'} · ${paper}`;
    btn.onclick = () => builderLoadLayout(l.id);
    container.appendChild(btn);
  });
}

function builderSyncAfterChange(savedId) {
  if (builderDraft) builderSavedSnap = builderSnapEncode(builderDraft);
  updateBuilderStatus();
  if (typeof thumb4RCache === 'object') Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
  if (typeof clearReceiptThumbCache === 'function') clearReceiptThumbCache();
  if (typeof buildAdminLayoutToggles === 'function') buildAdminLayoutToggles();
  const styleSel = document.getElementById('cfg-photo4r-style');
  if (styleSel && typeof all4RTemplates === 'function') {
    styleSel.innerHTML = all4RTemplates().map(t =>
      `<option value="${t.id}">${t.code} · ${t.name} (${t.poses} poses)</option>`).join('');
  }
  if (typeof syncAdminFields === 'function') syncAdminFields();
  if (typeof applyAdminSettings === 'function') applyAdminSettings();
  if (typeof saveConfig === 'function') saveConfig();
  builderRenderSavedList();
  builderRenderTemplateLibrary();
  builderSyncMetaInputs();
  if (savedId && typeof showToast === 'function') {
    showToast('Layout saved and added to guest gallery.');
  }
}

function builderRecordVersionSnapshot(label) {
  if (!builderDraft) return;
  builderEnsureStudioDefaults();
  const versionsMap = config.layoutBuilderDrafts.versions || {};
  const list = Array.isArray(versionsMap[builderDraft.id]) ? versionsMap[builderDraft.id] : [];
  list.unshift({
    id: builderUid('ver'),
    ts: Date.now(),
    label: label || ('Saved · ' + (builderDraft.name || 'Layout')),
    snapshot: builderClone(builderDraft)
  });
  versionsMap[builderDraft.id] = list.slice(0, 15);
  config.layoutBuilderDrafts.versions = versionsMap;
}

async function builderSaveLayout() {
  if (!builderDraft) return false;
  const slots = (builderDraft.items || []).filter(i => i.type === 'slot');
  if (!slots.length && !builderDraft.originClassicId) {
    showToast('Add at least one Photo Slot before saving.');
    return false;
  }
  builderEnsureStudioDefaults();

  const isReceipt = builderDraft.size === 'receipt';
  const toSave = builderClone(builderDraft);

  // Event Design Mode saves an isolated copy in config.eventCustomLayouts without touching master templates
  if (builderEventSession) {
    if (!toSave.id || !String(toSave.id).startsWith('evlay_')) {
      toSave.id = builderUid('evlay');
      builderDraft.id = toSave.id;
    }
    delete toSave.isSignaturePreset;
    delete builderDraft.isSignaturePreset;
    toSave.isEventCustom = true;
    toSave.name = (toSave.name || '').trim() || (isReceipt ? 'Event Receipt' : 'Event Layout');
    toSave.code = (toSave.code || '').trim() || 'EV';
    const bgData = toSave.bgImageData || '';
    delete toSave.bgImageData;

    if (!config.layoutDesigns4R) config.layoutDesigns4R = {};
    if (bgData) {
      config.layoutDesigns4R[toSave.id] = bgData;
    } else {
      delete config.layoutDesigns4R[toSave.id];
      delete layoutDesignImages4R[toSave.id];
    }
    preload4RDesigns();

    if (!config.eventCustomLayouts || typeof config.eventCustomLayouts !== 'object') {
      config.eventCustomLayouts = {};
    }
    config.eventCustomLayouts[toSave.id] = toSave;
    if (typeof normalizeCustomLayout === 'function') normalizeCustomLayout(toSave);
    if (typeof clear4RThumbCache === 'function') clear4RThumbCache();
    if (typeof clearReceiptThumbCache === 'function') clearReceiptThumbCache();
    builderSavedSnap = builderSnapEncode(builderDraft);
    updateBuilderStatus();
    await persistHeavyConfig();
    if (typeof saveConfig === 'function') saveConfig();
    if (typeof builderEventSession.onSave === 'function') {
      await builderEventSession.onSave(builderClone(toSave));
    }
    if (typeof showToast === 'function') showToast(`Saved event design "${toSave.name}" (master template preserved).`);
    return true;
  }

  const isSigOrigin = String(toSave.id || '').startsWith('sig_') || !!toSave.isSignaturePreset;
  if (isSigOrigin) {
    const origSig = (typeof getSignatureLayoutById === 'function')
      ? getSignatureLayoutById(toSave.originSignatureId || toSave.id)
      : null;
    toSave.originSignatureId = toSave.originSignatureId || toSave.id;
    toSave.id = builderUid(isReceipt ? 'custom_rcpt' : 'custom');
    if (!toSave.code || (origSig && toSave.code === origSig.code)) {
      toSave.code = builderNextCode(isReceipt);
    }
    delete toSave.isSignaturePreset;
    builderDraft.id = toSave.id;
    builderDraft.code = toSave.code;
    builderDraft.originSignatureId = toSave.originSignatureId;
    delete builderDraft.isSignaturePreset;
  }

  toSave.name = (toSave.name || '').trim() || (isReceipt ? 'Custom Receipt' : 'Custom Layout');
  toSave.code = (toSave.code || '').trim() || builderNextCode(isReceipt);
  const bgData = toSave.bgImageData || '';
  delete toSave.bgImageData;

  if (!config.layoutDesigns4R) config.layoutDesigns4R = {};
  if (bgData) {
    config.layoutDesigns4R[toSave.id] = bgData;
  } else {
    delete config.layoutDesigns4R[toSave.id];
    delete layoutDesignImages4R[toSave.id];
  }
  preload4RDesigns();

  if (isReceipt) {
    config.customLayouts4R = config.customLayouts4R.filter(l => l.id !== toSave.id);
    if (config.enabled4RTemplates) delete config.enabled4RTemplates[toSave.id];
    if (Array.isArray(config.order4RTemplates)) {
      config.order4RTemplates = config.order4RTemplates.filter(id => id !== toSave.id);
    }
    const idx = config.customReceiptLayouts.findIndex(l => l.id === toSave.id);
    if (idx >= 0) config.customReceiptLayouts[idx] = toSave;
    else config.customReceiptLayouts.push(toSave);
    if (!config.enabledLayouts) config.enabledLayouts = {};
    if (config.enabledLayouts[toSave.id] === undefined) config.enabledLayouts[toSave.id] = true;
  } else {
    config.customReceiptLayouts = config.customReceiptLayouts.filter(l => l.id !== toSave.id);
    if (config.enabledLayouts) delete config.enabledLayouts[toSave.id];
    if (Array.isArray(config.orderReceiptLayouts)) {
      config.orderReceiptLayouts = config.orderReceiptLayouts.filter(id => id !== toSave.id);
    }
    const idx = config.customLayouts4R.findIndex(l => l.id === toSave.id);
    if (idx >= 0) config.customLayouts4R[idx] = toSave;
    else config.customLayouts4R.push(toSave);
    if (!config.enabled4RTemplates) config.enabled4RTemplates = {};
    if (config.enabled4RTemplates[toSave.id] === undefined) config.enabled4RTemplates[toSave.id] = true;
  }

  builderRecordVersionSnapshot('Saved · ' + toSave.name);
  config.layoutBuilderDrafts.autosave = null;
  builderCheckAutosaveBanner();
  await persistHeavyConfig();
  builderSyncAfterChange(toSave.id);
  return true;
}

async function builderSaveAsNewLayout() {
  if (!builderDraft) return;
  const isReceipt = builderDraft.size === 'receipt';
  const copy = builderClone(builderDraft);
  if (String(copy.id || '').startsWith('sig_')) copy.originSignatureId = copy.originSignatureId || copy.id;
  delete copy.isSignaturePreset;
  copy.id = builderUid(isReceipt ? 'custom_rcpt' : 'custom');
  copy.name = ((copy.name || 'Custom').trim()) + ' New';
  copy.code = builderNextCode(isReceipt);
  builderDraft = copy;
  builderSyncMetaInputs();
  await builderSaveLayout();
}

async function builderDuplicateLayout() {
  if (!builderDraft) return;
  const isReceipt = builderDraft.size === 'receipt';
  const copy = builderClone(builderDraft);
  if (String(copy.id || '').startsWith('sig_')) copy.originSignatureId = copy.originSignatureId || copy.id;
  delete copy.isSignaturePreset;
  copy.id = builderUid(isReceipt ? 'custom_rcpt' : 'custom');
  copy.name = (copy.name || 'Custom') + ' Copy';
  copy.code = builderNextCode(isReceipt);
  builderDraft = copy;
  await builderSaveLayout();
}

let builderDeleteArmedAt = 0;
async function builderDeleteLayout() {
  if (!builderDraft) return;
  const btn = document.getElementById('builder-delete-layout-btn');
  if (Date.now() - builderDeleteArmedAt > 3000) {
    builderDeleteArmedAt = Date.now();
    if (btn) btn.textContent = 'Tap Again to Delete';
    setTimeout(() => { if (btn && Date.now() - builderDeleteArmedAt >= 3000) btn.textContent = 'Delete'; }, 3100);
    return;
  }
  builderDeleteArmedAt = 0;
  if (btn) btn.textContent = 'Delete';
  const id = builderDraft.id;
  config.customLayouts4R = (config.customLayouts4R || []).filter(l => l.id !== id);
  config.customReceiptLayouts = (config.customReceiptLayouts || []).filter(l => l.id !== id);
  if (config.layoutDesigns4R) delete config.layoutDesigns4R[id];
  delete layoutDesignImages4R[id];
  if (config.enabled4RTemplates) delete config.enabled4RTemplates[id];
  if (Array.isArray(config.order4RTemplates)) {
    config.order4RTemplates = config.order4RTemplates.filter(x => x !== id);
  }
  if (config.enabledLayouts) delete config.enabledLayouts[id];
  if (Array.isArray(config.orderReceiptLayouts)) {
    config.orderReceiptLayouts = config.orderReceiptLayouts.filter(x => x !== id);
  }
  if (config.photo4rStyle === id) config.photo4rStyle = 'd';
  if (typeof selectedLayout !== 'undefined' && selectedLayout === id) selectedLayout = 'receipt';

  await persistHeavyConfig();
  builderDraft = null;
  initLayoutBuilder();
  builderSyncAfterChange(null);
  showToast('Custom layout deleted.');
}

function builderExportLayoutJson() {
  if (!builderDraft) return;
  const exported = builderClone(builderDraft);
  const assets = {};
  const stickers = {};
  const usedFontNames = new Set();
  (exported.items || []).forEach(it => {
    const key = it.assetKey || it.stickerKey;
    if (key && config.customLayoutAssets && config.customLayoutAssets[key]) {
      assets[key] = config.customLayoutAssets[key];
    }
    if (key && config.customStickerImages4R && config.customStickerImages4R[key]) {
      stickers[key] = config.customStickerImages4R[key];
    }
    if (it.type === 'text' && it.fontFamily) {
      const primary = typeof extractPrimaryFontName === 'function'
        ? extractPrimaryFontName(it.fontFamily)
        : String(it.fontFamily).split(',')[0].replace(/['"]/g, '').trim();
      if (primary) usedFontNames.add(primary);
    }
  });
  const fonts = (config.customFonts4R || []).filter(f => f && (usedFontNames.has(f.family) || usedFontNames.has(f.label)));
  const pkg = {
    type: 'memorytab-layout',
    version: 3,
    exportedAt: new Date().toISOString(),
    layout: exported,
    assets,
    stickers,
    fonts
  };
  const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
  const slug = (exported.name || 'layout').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  if (typeof downloadBlob === 'function') downloadBlob(blob, `memorytab-layout-${slug}.json`);
  if (typeof showToast === 'function') showToast('Layout JSON exported.');
}

async function builderImportLayoutJson(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const pkg = JSON.parse(text);
    const incoming = pkg.layout || pkg;
    if (!incoming || !Array.isArray(incoming.items)) throw new Error('Invalid layout file.');
    builderEnsureStudioDefaults();
    if (pkg.assets) Object.assign(config.customLayoutAssets, pkg.assets);
    if (pkg.stickers) Object.assign(config.customStickerImages4R, pkg.stickers);
    if (Array.isArray(pkg.fonts)) {
      pkg.fonts.forEach(f => {
        if (f && f.family && !config.customFonts4R.some(e => e.family === f.family)) {
          config.customFonts4R.push(f);
        }
      });
    }
    if (typeof preloadCustomLayoutAssets === 'function') preloadCustomLayoutAssets();
    preloadCustomStickers();
    if (typeof loadCustomUploadedFonts === 'function') await loadCustomUploadedFonts();

    const imported = builderClone(incoming);
    const isReceipt = imported.size === 'receipt';
    imported.id = builderUid(isReceipt ? 'custom_rcpt' : 'custom');
    imported.code = builderNextCode(isReceipt);
    builderInitNewDraftState(imported, false);
    builderResetHistory();
    builderDraft = imported;
    builderSetSelection(imported.items[0] ? [imported.items[0].id] : []);
    builderSyncBgCache();
    builderSyncMetaInputs();
    renderBuilderCanvas();
    builderRenderInspector();
    builderRenderLayers();
    builderRenderElementLibrary();
    await persistHeavyConfig();
    if (typeof showToast === 'function') showToast('Layout imported! Press Save Layout to publish.');
  } catch (err) {
    if (typeof showToast === 'function') showToast('Could not import layout JSON.');
  }
}

/* ---------- Autosave Drafts, Unsaved Guard, Version History ---------- */

function builderScheduleAutosave() {
  if (!builderDraft || builderDrag) return;
  clearTimeout(builderAutosaveTimer);
  builderAutosaveTimer = setTimeout(() => {
    if (!builderDraft || !builderIsDirty()) return;
    builderEnsureStudioDefaults();
    config.layoutBuilderDrafts.autosave = {
      savedAt: Date.now(),
      draft: builderClone(builderDraft)
    };
    if (typeof persistHeavyConfig === 'function') persistHeavyConfig();
  }, 1500);
}

function builderCheckAutosaveBanner() {
  const banner = document.getElementById('builder-draft-banner');
  const meta = document.getElementById('builder-draft-meta');
  if (!banner) return;
  const auto = config && config.layoutBuilderDrafts && config.layoutBuilderDrafts.autosave;
  if (auto && auto.draft && Array.isArray(auto.draft.items)) {
    banner.hidden = false;
    if (meta) {
      const dt = auto.savedAt ? new Date(auto.savedAt).toLocaleTimeString() : 'recently';
      meta.textContent = ` — "${auto.draft.name || 'Untitled'}" auto-saved at ${dt}`;
    }
  } else {
    banner.hidden = true;
  }
}

function builderRestoreAutosaveDraft() {
  const auto = config && config.layoutBuilderDrafts && config.layoutBuilderDrafts.autosave;
  if (!auto || !auto.draft) return;
  builderResetHistory();
  builderDraft = builderClone(auto.draft);
  builderInitNewDraftState(builderDraft, false);
  const savedCopy = (config.customLayouts4R || []).find(l => l.id === builderDraft.id)
    || (config.customReceiptLayouts || []).find(l => l.id === builderDraft.id);
  if (savedCopy) {
    const withBg = builderClone(savedCopy);
    withBg.bgImageData = (config.layoutDesigns4R && config.layoutDesigns4R[savedCopy.id]) || '';
    builderSavedSnap = builderSnapEncode(withBg);
  }
  builderSetSelection(builderDraft.items[0] ? [builderDraft.items[0].id] : []);
  builderSyncBgCache();
  builderSyncMetaInputs();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  const banner = document.getElementById('builder-draft-banner');
  if (banner) banner.hidden = true;
  if (typeof showToast === 'function') showToast('Autosaved draft restored.');
}

async function builderDismissAutosaveDraft() {
  if (config && config.layoutBuilderDrafts) config.layoutBuilderDrafts.autosave = null;
  builderCheckAutosaveBanner();
  await persistHeavyConfig();
}

function builderGuardUnsaved(onProceed) {
  const builderTabVisible = document.getElementById('builder-canvas') && document.getElementById('builder-canvas').offsetParent !== null;
  if (!builderTabVisible || !builderIsDirty()) return true;
  const modal = document.getElementById('builder-unsaved-modal');
  if (!modal) return true;
  builderPendingUnsavedCb = typeof onProceed === 'function' ? onProceed : null;
  modal.classList.add('active');
  return false;
}

async function builderResolveUnsaved(choice) {
  const modal = document.getElementById('builder-unsaved-modal');
  if (modal) modal.classList.remove('active');
  const cb = builderPendingUnsavedCb;
  builderPendingUnsavedCb = null;
  if (choice === 'cancel') return;
  if (choice === 'save') {
    const ok = await builderSaveLayout();
    if (!ok) return;
  } else if (choice === 'discard') {
    if (builderDraft) builderSavedSnap = builderSnapEncode(builderDraft);
    updateBuilderStatus();
  }
  if (cb) cb();
}

window.addEventListener('beforeunload', (e) => {
  const canvas = document.getElementById('builder-canvas');
  if (canvas && canvas.offsetParent !== null && builderIsDirty()) {
    e.preventDefault();
    e.returnValue = '';
  }
});

function builderOpenHistoryModal() {
  const modal = document.getElementById('builder-history-modal');
  if (!modal || !builderDraft) return;
  builderRenderHistoryList();
  modal.classList.add('active');
}

function builderCloseHistoryModal() {
  const modal = document.getElementById('builder-history-modal');
  if (modal) modal.classList.remove('active');
}

async function builderSaveSnapshotNow() {
  if (!builderDraft) return;
  builderRecordVersionSnapshot('Snapshot · ' + new Date().toLocaleTimeString());
  await persistHeavyConfig();
  builderRenderHistoryList();
  if (typeof showToast === 'function') showToast('Version snapshot saved.');
}

function builderRenderHistoryList() {
  const listEl = document.getElementById('builder-history-list');
  if (!listEl || !builderDraft) return;
  const list = (config.layoutBuilderDrafts && config.layoutBuilderDrafts.versions && config.layoutBuilderDrafts.versions[builderDraft.id]) || [];
  if (!list.length) {
    listEl.innerHTML = '<p class="hint">No saved versions for this layout yet. Press Save Snapshot or Save Layout to record one.</p>';
    return;
  }
  listEl.innerHTML = '';
  list.forEach(entry => {
    const row = document.createElement('div');
    row.className = 'studio-history-row';
    const info = document.createElement('div');
    info.innerHTML = `<strong>${escapeHtml(entry.label || 'Snapshot')}</strong><div class="hint">${new Date(entry.ts).toLocaleString()} · ${(entry.snapshot && entry.snapshot.items || []).length} layers</div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-secondary studio-btn-sm';
    btn.textContent = 'Restore';
    btn.onclick = () => {
      builderDraft = builderClone(entry.snapshot);
      builderInitNewDraftState(builderDraft, false);
      builderSetSelection(builderDraft.items[0] ? [builderDraft.items[0].id] : []);
      builderSyncBgCache();
      builderSyncMetaInputs();
      renderBuilderCanvas();
      builderRenderInspector();
      builderRenderLayers();
      builderCloseHistoryModal();
      if (typeof showToast === 'function') showToast('Version restored.');
    };
    row.append(info, btn);
    listEl.appendChild(row);
  });
}

/* ---------- Brand Kit Modal ---------- */

function builderOpenBrandKit() {
  builderEnsureStudioDefaults();
  builderRenderBrandKit();
  const modal = document.getElementById('builder-brandkit-modal');
  if (modal) modal.classList.add('active');
}

function builderCloseBrandKit() {
  const modal = document.getElementById('builder-brandkit-modal');
  if (modal) modal.classList.remove('active');
}

function builderRenderBrandKit() {
  const body = document.getElementById('builder-brandkit-body');
  if (!body) return;
  const kit = config.brandKit;
  const logosHtml = (kit.logos || []).map(l => `
    <div class="studio-kit-card">
      <img src="${l.dataUrl}" alt="${escapeHtml(l.name || 'Logo')}" />
      <div class="builder-chip-row">
        <button type="button" class="builder-mini-btn" onclick="builderPlaceKitAsset('${l.id}', 'Brand Logo')">Place</button>
        <button type="button" class="builder-mini-btn" onclick="builderRemoveKitItem('logos', '${l.id}')">Del</button>
      </div>
    </div>`).join('') || '<span class="hint">No logos saved yet.</span>';

  const assetsHtml = (kit.assets || []).map(a => `
    <div class="studio-kit-card">
      <img src="${a.dataUrl}" alt="${escapeHtml(a.name || 'Asset')}" />
      <div class="builder-chip-row">
        <button type="button" class="builder-mini-btn" onclick="builderPlaceKitAsset('${a.id}', 'Brand Asset')">Place</button>
        <button type="button" class="builder-mini-btn" onclick="builderRemoveKitItem('assets', '${a.id}')">Del</button>
      </div>
    </div>`).join('') || '<span class="hint">No decorative assets saved yet.</span>';

  const colorsHtml = (kit.colors || []).map((c, idx) => `
    <div class="studio-inline-row">
      <span class="studio-swatch-btn" style="background:${c};display:inline-block;" title="${c}"></span>
      <button type="button" class="builder-mini-btn" onclick="builderRemoveKitColor(${idx})">×</button>
    </div>`).join('');

  const fontsHtml = (config.customFonts4R || []).map(f => `
    <div class="studio-inline-row" style="background:var(--bg-surface);padding:4px 8px;border:1px solid var(--border-color);border-radius:3px;">
      <span style="font-size:12px;">${escapeHtml(f.label)}</span>
      <button type="button" class="builder-mini-btn" onclick="builderRemoveCustomFont('${f.id}')">Del</button>
    </div>`).join('') || '<span class="hint">Upload TTF/OTF/WOFF2 fonts from the toolbar or below.</span>';

  body.innerHTML = `
    <div class="studio-kit-section">
      <div class="studio-modal-head">
        <strong>Business Logos</strong>
        <label class="btn-secondary studio-btn-sm builder-upload-btn">
          + Upload Logo
          <input type="file" accept="image/*" hidden onchange="builderUploadKitAsset(event, 'logos')" />
        </label>
      </div>
      <div class="studio-kit-grid">${logosHtml}</div>
    </div>

    <div class="studio-kit-section">
      <div class="studio-modal-head">
        <strong>Brand Colors</strong>
        <div class="studio-inline-row">
          <input type="color" id="kit-new-color" value="#C2A676" />
          <button type="button" class="btn-secondary studio-btn-sm" onclick="builderAddKitColor()">+ Add Swatch</button>
        </div>
      </div>
      <div class="studio-chip-actions">${colorsHtml}</div>
    </div>

    <div class="studio-kit-section">
      <div class="studio-modal-head">
        <strong>Custom Fonts</strong>
        <label class="btn-secondary studio-btn-sm builder-upload-btn">
          + Upload Font (TTF/OTF)
          <input type="file" accept=".ttf,.otf,.woff,.woff2" hidden onchange="builderUploadFont(event).then(builderRenderBrandKit)" />
        </label>
      </div>
      <div class="studio-chip-actions">${fontsHtml}</div>
    </div>

    <div class="studio-kit-section">
      <div class="studio-modal-head">
        <strong>Decorative Brand Assets</strong>
        <label class="btn-secondary studio-btn-sm builder-upload-btn">
          + Upload Asset
          <input type="file" accept="image/*" hidden onchange="builderUploadKitAsset(event, 'assets')" />
        </label>
      </div>
      <div class="studio-kit-grid">${assetsHtml}</div>
    </div>

    <div class="studio-kit-section">
      <strong>Default Title &amp; Footer Copy</strong>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Default Brand Headline</label>
          <div class="studio-inline-row">
            <input type="text" id="kit-default-text" value="${escapeHtml(kit.defaultText || '')}" placeholder="e.g. MEMORY TAB STUDIO" oninput="builderUpdateKitCopy()" />
            <button type="button" class="btn-secondary studio-btn-sm" onclick="builderInsertKitCopy('defaultText')">Insert</button>
          </div>
        </div>
        <div class="builder-field">
          <label>Default Footer Message</label>
          <div class="studio-inline-row">
            <input type="text" id="kit-default-footer" value="${escapeHtml(kit.defaultFooter || '')}" placeholder="Keep this memory forever." oninput="builderUpdateKitCopy()" />
            <button type="button" class="btn-secondary studio-btn-sm" onclick="builderInsertKitCopy('defaultFooter')">Insert</button>
          </div>
        </div>
      </div>
    </div>`;
}

async function builderUploadKitAsset(event, bucket) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const isPng = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/svg+xml';
    const dataUrl = await loadImageFile(file, 1000, 1000, isPng ? 'image/png' : 'image/jpeg', 0.92);
    const id = builderUid(bucket === 'logos' ? 'logo' : 'kasset');
    config.brandKit[bucket].push({ id, name: (file.name || 'Asset').slice(0, 24), dataUrl });
    config.customLayoutAssets[id] = dataUrl;
    if (typeof preloadCustomLayoutAssets === 'function') preloadCustomLayoutAssets();
    await persistHeavyConfig();
    builderRenderBrandKit();
  } catch (err) {
    if (typeof showToast === 'function') showToast('Could not upload Brand Kit image.');
  }
}

function builderPlaceKitAsset(id, label) {
  builderCloseBrandKit();
  const img = typeof getCustomAssetImage === 'function' ? getCustomAssetImage(id) : null;
  const asp = (img && img.naturalWidth && img.naturalHeight) ? (img.naturalWidth / img.naturalHeight) : 1;
  builderAddImageFromAsset(id, label, asp);
}

async function builderRemoveKitItem(bucket, id) {
  config.brandKit[bucket] = (config.brandKit[bucket] || []).filter(x => x.id !== id);
  await persistHeavyConfig();
  builderRenderBrandKit();
}

async function builderAddKitColor() {
  const el = document.getElementById('kit-new-color');
  if (!el) return;
  const hex = el.value.toUpperCase();
  if (!config.brandKit.colors.includes(hex)) config.brandKit.colors.push(hex);
  await persistHeavyConfig();
  builderRenderBrandKit();
  builderRenderInspector();
}

async function builderRemoveKitColor(idx) {
  config.brandKit.colors.splice(idx, 1);
  await persistHeavyConfig();
  builderRenderBrandKit();
  builderRenderInspector();
}

async function builderRemoveCustomFont(id) {
  config.customFonts4R = (config.customFonts4R || []).filter(f => f.id !== id);
  await persistHeavyConfig();
  builderRenderBrandKit();
  builderRenderInspector();
}

function builderUpdateKitCopy() {
  const t = document.getElementById('kit-default-text');
  const f = document.getElementById('kit-default-footer');
  if (t) config.brandKit.defaultText = t.value;
  if (f) config.brandKit.defaultFooter = f.value;
  if (typeof persistHeavyConfig === 'function') persistHeavyConfig();
}

function builderInsertKitCopy(field) {
  const txt = (config.brandKit && config.brandKit[field]) || (field === 'defaultFooter' ? 'Keep this memory forever.' : 'MEMORY TAB');
  builderCloseBrandKit();
  builderAddText(txt);
}

/* ---------- Calibrated Print Preview & High-Res PNG Export ---------- */

function builderRenderFullOutputCanvas(applyPrintSafe) {
  if (!builderDraft) return null;
  const dims = builderPageDims(builderDraft);
  const out = document.createElement('canvas');
  out.width = dims.w;
  out.height = dims.h;
  const ctx = out.getContext('2d');
  if (typeof drawCustomLayoutBackdrop === 'function') {
    drawCustomLayoutBackdrop(ctx, builderDraft, dims.w, dims.h, { isReceipt: builderDraft.size === 'receipt' });
  } else {
    ctx.fillStyle = builderDraft.bgColor || '#fffdf6';
    ctx.fillRect(0, 0, dims.w, dims.h);
  }
  builderDrawBgArtwork(ctx, builderBgImg, dims.w, dims.h, builderDraft);
  const env = {
    ctx,
    t: photo4rTheme(),
    text: default4RText(),
    photos: builderPreviewPhotos(),
    W: dims.w,
    H: dims.h,
    isReceipt: builderDraft.size === 'receipt',
    design: !!(builderBgImg && builderBgImg.complete && builderBgImg.naturalWidth),
    backdropDrawn: true
  };
  if (builderDraft.originClassicId) {
    if (builderDraft.size === 'receipt' && typeof renderHybridClassicReceipt === 'function') {
      const prevPhotos = typeof capturedPhotos !== 'undefined' ? capturedPhotos : [];
      try {
        if (typeof capturedPhotos !== 'undefined') capturedPhotos = env.photos;
        renderHybridClassicReceipt(ctx, dims.w, builderDraft);
      } finally {
        if (typeof capturedPhotos !== 'undefined') capturedPhotos = prevPhotos;
      }
    } else if (typeof drawHybridClassic4R === 'function') {
      drawHybridClassic4R(env, builderDraft);
    }
  } else {
    if (typeof drawCustomLayoutItems === 'function') {
      drawCustomLayoutItems(env, builderDraft.items || []);
    }
    if (builderDraft.doubleStrip && builderDraft.cutLine !== false) {
      p4cut(env);
    }
  }
  if (builderDraft.size === 'receipt') {
    const thermal = document.getElementById('builder-thermal-preview') && document.getElementById('builder-thermal-preview').checked;
    if (thermal && typeof drawThermalPreview === 'function') drawThermalPreview(out, out);
    return out;
  }
  if (applyPrintSafe && typeof makeCanonSafePrintCanvas === 'function') {
    return makeCanonSafePrintCanvas(out);
  }
  return out;
}

function builderOpenPrintPreview() {
  const modal = document.getElementById('builder-preview-modal');
  if (!modal || !builderDraft) return;
  builderRefreshPrintPreview();
  modal.classList.add('active');
}

function builderClosePrintPreview() {
  const modal = document.getElementById('builder-preview-modal');
  if (modal) modal.classList.remove('active');
}

function builderRefreshPrintPreview() {
  const target = document.getElementById('builder-preview-canvas');
  const meta = document.getElementById('builder-preview-meta');
  const applySafe = !!(document.getElementById('builder-preview-safe-apply') && document.getElementById('builder-preview-safe-apply').checked);
  if (!target || !builderDraft) return;
  const rendered = builderRenderFullOutputCanvas(applySafe);
  if (!rendered) return;
  target.width = rendered.width;
  target.height = rendered.height;
  target.getContext('2d').drawImage(rendered, 0, 0);
  if (meta) {
    const isRcpt = builderDraft.size === 'receipt';
    const dpi = isRcpt ? 203.2 : 300;
    const mmW = isRcpt ? rendered.width / 8 : (rendered.width / 300) * 25.4;
    const mmH = isRcpt ? rendered.height / 8 : (rendered.height / 300) * 25.4;
    meta.textContent = `${rendered.width} × ${rendered.height} px · ${mmW.toFixed(1)} × ${mmH.toFixed(1)} mm (${(mmW / 25.4).toFixed(2)} × ${(mmH / 25.4).toFixed(2)} in) @ ${Math.round(dpi)} DPI`;
  }
}

function builderExportHighResPng(fromPreview) {
  if (!builderDraft) return;
  const applySafe = fromPreview
    ? !!(document.getElementById('builder-preview-safe-apply') && document.getElementById('builder-preview-safe-apply').checked)
    : false;
  const canvas = builderRenderFullOutputCanvas(applySafe);
  if (!canvas) return;
  const link = document.createElement('a');
  const slug = (builderDraft.name || 'layout').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  link.download = `memorytab-${slug}-${canvas.width}x${canvas.height}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (typeof showToast === 'function') showToast(`Exported ${canvas.width} × ${canvas.height} PNG.`);
}

window.addEventListener('resize', () => {
  if (isAdminOpen && document.querySelector('.admin-subtab[data-tab="builder"].active, .admin-tab[data-tab="builder"].active')) {
    renderBuilderCanvas();
  }
});

/* ---------- Undo / Redo ---------- */
let builderUndoStack = [];
let builderRedoStack = [];
let builderLastSnap = null;
let builderLastSnapTime = 0;
let builderLastCoalesce = false;
let builderSavedSnap = null;
let builderSnapBgPool = new Map();
let builderSnapBgRev = new Map();
let builderSnapBgSeq = 0;

function builderInternBgString(str) {
  if (typeof str !== 'string' || str.length <= 2048) return null;
  let ref = builderSnapBgRev.get(str);
  if (!ref) {
    ref = '__bgref_' + (++builderSnapBgSeq);
    builderSnapBgRev.set(str, ref);
    builderSnapBgPool.set(ref, str);
  }
  return ref;
}

function builderSnapEncode(draft) {
  if (!draft) return '';
  const ref = builderInternBgString(draft.bgImageData);
  if (!ref) return JSON.stringify(draft);
  return JSON.stringify(draft, (key, val) => (key === 'bgImageData' && val === draft.bgImageData ? ref : val));
}

function builderSnapDecode(snap) {
  const parsed = JSON.parse(snap);
  if (parsed && typeof parsed.bgImageData === 'string' && parsed.bgImageData.startsWith('__bgref_')) {
    parsed.bgImageData = builderSnapBgPool.get(parsed.bgImageData) || '';
  }
  return parsed;
}

function builderPruneBgPool() {
  if (!builderSnapBgPool.size) return;
  const keep = new Set();
  const extract = (snap) => {
    if (typeof snap !== 'string') return;
    const m = snap.match(/"bgImageData":"(__bgref_\d+)"/);
    if (m && m[1]) keep.add(m[1]);
  };
  builderUndoStack.forEach(extract);
  builderRedoStack.forEach(extract);
  extract(builderLastSnap);
  extract(builderSavedSnap);
  if (keep.size >= builderSnapBgPool.size) return;
  builderSnapBgPool.forEach((str, ref) => {
    if (!keep.has(ref)) {
      builderSnapBgPool.delete(ref);
      if (builderSnapBgRev.get(str) === ref) builderSnapBgRev.delete(str);
    }
  });
}

function builderResetHistory() {
  builderUndoStack = [];
  builderRedoStack = [];
  builderLastSnap = null;
  builderLastSnapTime = 0;
  builderLastCoalesce = false;
  builderSavedSnap = null;
  builderSnapBgPool = new Map();
  builderSnapBgRev = new Map();
  builderSnapBgSeq = 0;
}

function builderTrackHistory(coalesce) {
  if (!builderDraft || builderDrag) return;
  const snap = builderSnapEncode(builderDraft);
  if (builderLastSnap === null) {
    builderLastSnap = snap;
    if (builderSavedSnap === null) builderSavedSnap = snap;
    return;
  }
  if (snap === builderLastSnap) return;
  const now = Date.now();
  const shouldCoalesce = !!coalesce && builderLastCoalesce && (now - builderLastSnapTime <= 600) && builderUndoStack.length > 0;
  let shiftedOrCleared = builderRedoStack.length > 0;
  if (!shouldCoalesce) {
    builderUndoStack.push(builderLastSnap);
    if (builderUndoStack.length > 50) {
      builderUndoStack.shift();
      shiftedOrCleared = true;
    }
  }
  builderLastCoalesce = !!coalesce;
  builderLastSnapTime = now;
  builderRedoStack = [];
  builderLastSnap = snap;
  if (shiftedOrCleared) builderPruneBgPool();
}

function builderRestoreSnap(snap) {
  builderDraft = builderSnapDecode(snap);
  builderLastSnap = snap;
  builderLastSnapTime = 0;
  builderLastCoalesce = false;
  builderSetSelection(builderSelectedIds);
  builderSyncBgCache();
  builderSyncMetaInputs();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderUndo() {
  if (!builderDraft || !builderUndoStack.length) return;
  builderRedoStack.push(builderSnapEncode(builderDraft));
  builderRestoreSnap(builderUndoStack.pop());
}

function builderRedo() {
  if (!builderDraft || !builderRedoStack.length) return;
  builderUndoStack.push(builderSnapEncode(builderDraft));
  builderRestoreSnap(builderRedoStack.pop());
}

/* ---------- Desktop Keyboard Shortcuts ---------- */

document.addEventListener('keydown', (e) => {
  const canvas = document.getElementById('builder-canvas');
  if (!canvas || canvas.offsetParent === null) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;

  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();

  if (mod && key === 'a') {
    e.preventDefault();
    builderSetSelection((builderDraft && builderDraft.items || []).filter(i => !i.hidden).map(i => i.id));
    builderRenderOverlay(); builderRenderInspector(); builderRenderLayers();
    return;
  }
  if (mod && key === 'c') { e.preventDefault(); builderCopySelection(); return; }
  if (mod && key === 'v') { e.preventDefault(); builderPasteSelection(); return; }
  if (mod && key === 'd') { e.preventDefault(); builderDuplicateItem(); return; }
  if (mod && !e.shiftKey && key === 'g') { e.preventDefault(); builderGroupSelection(); return; }
  if (mod && e.shiftKey && key === 'g') { e.preventDefault(); builderUngroupSelection(); return; }
  if (mod && !e.shiftKey && key === 'z') { e.preventDefault(); builderUndo(); return; }
  if (mod && (key === 'y' || (e.shiftKey && key === 'z'))) { e.preventDefault(); builderRedo(); return; }
  if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); builderStepZoom(0.1); return; }
  if (mod && e.key === '-') { e.preventDefault(); builderStepZoom(-0.1); return; }
  if (mod && e.key === '0') { e.preventDefault(); builderFitZoom(); return; }
  if (e.key === ']' && builderSelectedId) { e.preventDefault(); builderMoveLayer(1); return; }
  if (e.key === '[' && builderSelectedId) { e.preventDefault(); builderMoveLayer(-1); return; }

  const selList = builderSelectedItems();
  if (selList.length && (e.key === 'Delete' || e.key === 'Backspace')) {
    e.preventDefault();
    builderDeleteItem();
    return;
  }
  if (selList.length && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const d = e.shiftKey ? 10 : 1;
    selList.filter(i => !i.locked).forEach(it => {
      if (e.key === 'ArrowLeft') it.x -= d;
      if (e.key === 'ArrowRight') it.x += d;
      if (e.key === 'ArrowUp') it.y -= d;
      if (e.key === 'ArrowDown') it.y += d;
    });
    if (builderSelectedItem()) builderSyncInspectorNumbers(builderSelectedItem());
    renderBuilderCanvas();
  }
});

/* ---------- Receipt Print Test & Paper Width ---------- */

async function builderPrintTest() {
  if (!builderDraft || builderDraft.size !== 'receipt') {
    notify('Print test works for receipt layouts.');
    return;
  }
  renderBuilderCanvas();
  const canvas = document.getElementById('builder-canvas');
  notify('Sending test print…');
  const result = await printWithRecovery(canvas, (msg) => notify(msg));
  notify(result && result.ok ? 'Test print sent. Check the paper.' : ((result && result.reason) || 'The test print did not go through.'));
}

function builderScaleLayoutX(layout, sx) {
  const wasUnedited = !!(layout.variationSlotSignature && !builderHasCustomizedSlots(layout));
  (layout.items || []).forEach(it => {
    it.x = Math.round(it.x * sx);
    it.w = Math.max(16, Math.round(it.w * sx));
    if (it.type === 'text' && it.fontSize) it.fontSize = Math.max(12, Math.round(it.fontSize * sx));
    if ((it.type === 'slot' || it.type === 'image') && it.borderWidth) it.borderWidth = Math.max(0, Math.round(it.borderWidth * sx));
    if ((it.type === 'shape' || it.type === 'frame') && it.strokeWidth) it.strokeWidth = Math.max(1, Math.round(it.strokeWidth * sx));
    if (it.radius) it.radius = Math.max(0, Math.round(it.radius * sx));
    if (it.cornerRadius) it.cornerRadius = Math.max(0, Math.round(it.cornerRadius * sx));
    if (it.type === 'pattern' && it.patternScale) it.patternScale = Number((it.patternScale * sx).toFixed(2));
  });
  if (wasUnedited) {
    layout.variationSlotSignature = builderComputeSlotSignature(layout.items);
  }
}

function builderChangePaperWidth(val) {
  const newW = Number(val) === 384 ? 384 : 576;
  const oldW = config.paperWidth || 576;
  if (newW === oldW) return;
  const sx = newW / oldW;
  config.paperWidth = newW;
  (config.customReceiptLayouts || []).forEach(l => builderScaleLayoutX(l, sx));
  if (builderDraft && builderDraft.size === 'receipt') builderScaleLayoutX(builderDraft, sx);
  if (typeof saveConfig === 'function') saveConfig();
  if (typeof clearReceiptThumbCache === 'function') clearReceiptThumbCache();
  builderSyncMetaInputs();
  builderRenderVariationBar();
  builderRenderTemplateLibrary();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  if (typeof showToast === 'function') showToast(`Receipt paper set to ${newW === 384 ? '58 mm' : '80 mm'}.`);
}

/* ---------- Status: Physical Size + DPI + Unsaved ---------- */

function builderIsDirty() {
  if (!builderDraft) return false;
  const curSnap = builderSnapEncode(builderDraft);
  if (builderEventSession) {
    return builderSavedSnap !== null && curSnap !== builderSavedSnap;
  }
  if (builderDraft.originSignatureId && String(builderDraft.id || '').startsWith('sig_')) {
    return builderSavedSnap !== null && curSnap !== builderSavedSnap;
  }
  const inConfig = [...(config.customLayouts4R || []), ...(config.customReceiptLayouts || [])]
    .some(l => l.id === builderDraft.id);
  if (!inConfig) return true;
  return builderSavedSnap !== null && curSnap !== builderSavedSnap;
}

function updateBuilderStatus() {
  const el = document.getElementById('builder-status');
  const undoBtn = document.getElementById('builder-undo-btn');
  const redoBtn = document.getElementById('builder-redo-btn');
  if (undoBtn) undoBtn.disabled = !builderUndoStack.length;
  if (redoBtn) redoBtn.disabled = !builderRedoStack.length;
  if (!el || !builderDraft) return;
  const dims = builderPageDims();
  const isRcpt = builderDraft.size === 'receipt';
  const dpi = isRcpt ? 203 : 300;
  const mmW = isRcpt ? dims.w / 8 : (dims.w / 300) * 25.4;
  const mmH = isRcpt ? dims.h / 8 : (dims.h / 300) * 25.4;
  const inW = (mmW / 25.4).toFixed(2);
  const inH = (mmH / 25.4).toFixed(2);
  const dirty = builderIsDirty();
  el.textContent = `${dims.w}×${dims.h} px · ${mmW.toFixed(0)}×${mmH.toFixed(0)} mm (${inW}×${inH} in @ ${dpi} DPI) · ${dirty ? '● Unsaved changes' : 'Saved'}`;
  el.style.color = dirty ? '#B45309' : '';
}

/* ---------- Event Design Mode Session Helpers ---------- */

function builderCreateEventDraftFromSource(entry, opts) {
  const o = opts || {};
  builderEnsureStudioDefaults();
  if (!entry) return null;
  const existing = (!o.forceFresh && entry.customLayoutId && config.eventCustomLayouts && config.eventCustomLayouts[entry.customLayoutId])
    ? config.eventCustomLayouts[entry.customLayoutId]
    : null;
  if (existing) {
    const cloned = builderClone(existing);
    cloned.bgImageData = (config.layoutDesigns4R && config.layoutDesigns4R[cloned.id]) || '';
    if (typeof normalizeCustomLayout === 'function') normalizeCustomLayout(cloned);
    return cloned;
  }

  const keepId = (o.preserveId && String(o.preserveId).startsWith('evlay_'))
    ? o.preserveId
    : (entry.customLayoutId && String(entry.customLayoutId).startsWith('evlay_') ? entry.customLayoutId : builderUid('evlay'));
  const sid = entry.sourceId || '';
  let draft = null;

  // 1. Signature preset
  if (String(sid).startsWith('sig_') && typeof getSignatureLayoutDraft === 'function') {
    const sigDraft = getSignatureLayoutDraft(sid);
    if (sigDraft) {
      draft = builderClone(sigDraft);
      draft.originSignatureId = sid;
      delete draft.isSignaturePreset;
    }
  }

  // 2. Customer-created custom layout (4R or Receipt)
  if (!draft) {
    const cust = (config.customLayouts4R || []).find(l => l.id === sid)
      || (config.customReceiptLayouts || []).find(l => l.id === sid);
    if (cust) {
      draft = builderClone(cust);
      draft.originCustomId = sid;
      draft.bgImageData = (config.layoutDesigns4R && config.layoutDesigns4R[sid]) || '';
    }
  }

  // 3. Classic 4R procedural template
  if (!draft && typeof PHOTO4R_TEMPLATES !== 'undefined') {
    const orig4r = PHOTO4R_TEMPLATES.find(t => t.id === sid);
    if (orig4r) {
      draft = {
        id: keepId,
        name: entry.name || orig4r.name || 'Classic Design',
        code: orig4r.code || 'CL',
        size: orig4r.size === '4x6l' ? '4x6l' : '4x6',
        doubleStrip: !!orig4r.doubleStrip,
        cutLine: !!orig4r.doubleStrip,
        photoVariation: orig4r.poses || 3,
        collection: 'existing',
        originClassicId: orig4r.id,
        classicHideHeaderFooter: false,
        classicTexts: { title: '{eventName}', sub: '{date}', note: '{note}' },
        bgType: 'solid',
        bgColor: '#fffdf6',
        bgColor2: '#EAE5DA',
        bgGradientAngle: 135,
        textureType: 'none',
        textureOpacity: 0.35,
        bgImageData: (config.layoutDesigns4R && config.layoutDesigns4R[orig4r.id]) || '',
        items: []
      };
    }
  }

  // 4. Classic Receipt procedural template
  if (!draft && typeof LAYOUTS !== 'undefined' && LAYOUTS[sid]) {
    const origRcpt = LAYOUTS[sid];
    draft = {
      id: keepId,
      name: entry.name || origRcpt.name || 'Receipt Design',
      code: 'RC',
      size: 'receipt',
      doubleStrip: false,
      cutLine: false,
      canvasH: origRcpt.height || (typeof NATIVE_H !== 'undefined' ? NATIVE_H : 1100),
      photoVariation: origRcpt.photoCount || 2,
      collection: 'existing',
      originClassicId: sid,
      bgType: 'solid',
      bgColor: origRcpt.bg || '#ffffff',
      bgColor2: '#EAE5DA',
      bgGradientAngle: 135,
      textureType: 'none',
      textureOpacity: 0.35,
      bgImageData: '',
      items: []
    };
  }

  // 5. Fallback blank/starter draft matching requested format
  if (!draft) {
    const fmt = entry.format === 'receipt' ? 'receipt' : (entry.format === '2x6' ? '2x6' : (entry.format === '4x6l' ? '4x6l' : '4x6'));
    const count = Math.max(1, Number(entry.photoCount) || 3);
    draft = {
      id: keepId,
      name: entry.name || 'Event Layout',
      code: 'EV',
      size: fmt === 'receipt' ? 'receipt' : (fmt === '4x6l' ? '4x6l' : '4x6'),
      doubleStrip: fmt === '2x6',
      cutLine: fmt === '2x6',
      photoVariation: count,
      bgType: 'solid',
      bgColor: fmt === 'receipt' ? '#ffffff' : '#fffdf6',
      bgColor2: '#EAE5DA',
      bgGradientAngle: 135,
      textureType: 'none',
      textureOpacity: 0.35,
      bgImageData: '',
      items: typeof builderStarterItems === 'function' ? builderStarterItems(fmt) : []
    };
  }

  draft.id = keepId;
  draft.isEventCustom = true;
  if (entry.name && o.preferEntryName !== false && (!draft.name || o.forceEntryName)) {
    draft.name = entry.name;
  }
  builderInitNewDraftState(draft, false);
  return draft;
}

function builderOpenForEvent(opts) {
  const o = opts || {};
  const entry = o.entry;
  if (!entry) return null;
  const draft = builderCreateEventDraftFromSource(entry);
  if (!draft) return null;
  builderResetHistory();
  builderEventSession = {
    presetId: o.presetId || '',
    presetName: o.presetName || 'Event Preset',
    entryId: entry.entryId || '',
    sourceType: entry.sourceType || '',
    sourceId: entry.sourceId || '',
    entry: builderClone(entry),
    onSave: o.onSave || null,
    onCancel: o.onCancel || null,
    onReset: o.onReset || null
  };
  builderDraft = draft;
  builderCropPanMode = false;
  const firstSel = (builderDraft.items || []).find(i => i.type === 'text')
    || (builderDraft.items || []).find(i => i.type === 'slot')
    || (builderDraft.items || [])[0];
  builderSetSelection(firstSel ? [firstSel.id] : []);
  builderSavedSnap = builderSnapEncode(builderDraft);

  if (typeof switchAdminTab === 'function' && typeof document !== 'undefined' && document.getElementById('builder-canvas')) {
    switchAdminTab('builder', true);
  }
  builderSyncBgCache();
  builderSyncMetaInputs();
  builderRenderSavedList();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  updateBuilderStatus();
  if (typeof showToast === 'function') {
    showToast(`Editing "${builderDraft.name}" for ${builderEventSession.presetName}. Click "Save & Return to Event" when ready.`);
  }
  return builderDraft;
}

function builderResetEventDraft() {
  if (!builderEventSession) return;
  const keepId = (builderDraft && builderDraft.id) || undefined;
  const fresh = builderCreateEventDraftFromSource(builderEventSession.entry, { forceFresh: true, preserveId: keepId });
  if (!fresh) return;
  builderResetHistory();
  builderDraft = fresh;
  const firstSel = (builderDraft.items || []).find(i => i.type === 'slot') || (builderDraft.items || [])[0];
  builderSetSelection(firstSel ? [firstSel.id] : []);
  builderSyncBgCache();
  builderSyncMetaInputs();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  updateBuilderStatus();
  if (typeof showToast === 'function') showToast('Reset layout to original master template. Save & Return to apply.');
}

async function builderFinishEventSession(save) {
  const session = builderEventSession;
  if (!session) return true;
  if (save) {
    const ok = await builderSaveLayout();
    if (!ok) return false;
  }
  builderEventSession = null;
  builderSavedSnap = builderDraft ? builderSnapEncode(builderDraft) : null;
  builderDraft = null;
  builderSyncEventChrome();
  if (typeof switchAdminTab === 'function' && typeof document !== 'undefined' && document.getElementById('event-preset-manager-root')) {
    switchAdminTab('events', true);
  }
  if (!save && typeof session.onCancel === 'function') {
    session.onCancel();
  }
  if (typeof renderEventPresetsAdmin === 'function') {
    renderEventPresetsAdmin();
  }
  return true;
}

document.addEventListener('wheel', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const wrap = document.getElementById('builder-stage-wrap');
  if (!wrap || !wrap.contains(e.target)) return;
  e.preventDefault();
  builderStepZoom(e.deltaY < 0 ? 0.1 : -0.1);
}, { passive: false });

