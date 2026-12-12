/* =========================================================
   INTERACTIVE CUSTOM LAYOUT BUILDER (Admin → Create Layout)
   Supports dragging & resizing photo slots, customizable text
   layers (fonts, colors, pills, placeholders), and stickers.
   ========================================================= */

let builderDraft = null;
let builderSelectedId = null;
let builderDrag = null;
let builderSnapLines = { v: null, h: null };
let builderBgImg = null;
let builderBgSrc = '';

function builderUid(prefix) {
  return (prefix || 'el') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

function builderPageDims(draft) {
  const d = draft || builderDraft;
  if (d && d.size === 'receipt') {
    return {
      w: (typeof config !== 'undefined' && config.paperWidth) || 576,
      h: (typeof NATIVE_H !== 'undefined' && NATIVE_H) || 1100
    };
  }
  return d && d.size === '4x6l' ? { w: 1800, h: 1200 } : { w: 1200, h: 1800 };
}

function builderClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function builderStarterItems(mode) {
  if (mode === 'receipt') {
    return [
      {
        id: builderUid('txt'), type: 'text',
        text: '{eventName}',
        x: 38, y: 24, w: 500, h: 64,
        fontFamily: "'Playfair Display', serif", fontSize: 42, fontWeight: '900',
        italic: false, uppercase: true, color: '#000000',
        bgColor: '', bgRadius: 0, bgPadding: 8, align: 'center', letterSpacing: 1, rotation: 0
      },
      {
        id: builderUid('txt'), type: 'text',
        text: '{date}',
        x: 38, y: 84, w: 500, h: 36,
        fontFamily: "'Courier Prime', monospace", fontSize: 18, fontWeight: '700',
        italic: false, uppercase: true, color: '#000000',
        bgColor: '', bgRadius: 0, bgPadding: 6, align: 'center', letterSpacing: 2, rotation: 0
      },
      {
        id: builderUid('slot'), type: 'slot',
        x: 48, y: 138, w: 480, h: 260, pose: 1,
        radius: 8, borderWidth: 4, borderColor: '#000000', rotation: 0
      },
      {
        id: builderUid('slot'), type: 'slot',
        x: 48, y: 418, w: 480, h: 260, pose: 2,
        radius: 8, borderWidth: 4, borderColor: '#000000', rotation: 0
      },
      {
        id: builderUid('slot'), type: 'slot',
        x: 48, y: 698, w: 480, h: 260, pose: 3,
        radius: 8, borderWidth: 4, borderColor: '#000000', rotation: 0
      },
      {
        id: builderUid('txt'), type: 'text',
        text: '{note}',
        x: 38, y: 974, w: 500, h: 48,
        fontFamily: "'Courier Prime', monospace", fontSize: 20, fontWeight: '700',
        italic: false, uppercase: false, color: '#000000',
        bgColor: '', bgRadius: 0, bgPadding: 6, align: 'center', letterSpacing: 0, rotation: 0
      },
      {
        id: builderUid('stk'), type: 'sticker',
        kind: 'vector', stickerKey: 'barcode', x: 168, y: 1020, w: 240, h: 64,
        color: '#000000', opacity: 1, rotation: 0
      }
    ];
  }

  if (mode === '2x6') {
    const slots = [];
    for (let s = 0; s < 2; s++) {
      const ox = s * 600;
      for (let i = 0; i < 3; i++) {
        slots.push({
          id: builderUid('slot'),
          type: 'slot',
          x: ox + 46,
          y: 60 + i * 440,
          w: 508,
          h: 410,
          pose: i + 1,
          radius: 12,
          borderWidth: 8,
          borderColor: '#ffffff',
          rotation: 0
        });
      }
      slots.push({
        id: builderUid('txt'),
        type: 'text',
        text: '{eventName}',
        x: ox + 40,
        y: 1410,
        w: 520,
        h: 90,
        fontFamily: "'Playfair Display', serif",
        fontSize: 44,
        fontWeight: '700',
        italic: false,
        uppercase: true,
        color: '#111111',
        bgColor: '',
        bgRadius: 16,
        bgPadding: 14,
        align: 'center',
        letterSpacing: 2,
        rotation: 0
      });
      slots.push({
        id: builderUid('txt'),
        type: 'text',
        text: '{date}',
        x: ox + 40,
        y: 1500,
        w: 520,
        h: 56,
        fontFamily: "'Space Grotesk', sans-serif",
        fontSize: 24,
        fontWeight: '600',
        italic: false,
        uppercase: true,
        color: '#6b665a',
        bgColor: '',
        bgRadius: 12,
        bgPadding: 10,
        align: 'center',
        letterSpacing: 3,
        rotation: 0
      });
    }
    return slots;
  }

  if (mode === '4x6l') {
    return [
      {
        id: builderUid('slot'), type: 'slot',
        x: 60, y: 60, w: 1080, h: 1080, pose: 1,
        radius: 20, borderWidth: 12, borderColor: '#ffffff', rotation: 0
      },
      {
        id: builderUid('txt'), type: 'text',
        text: '{eventName}',
        x: 1180, y: 420, w: 560, h: 140,
        fontFamily: "'Playfair Display', serif", fontSize: 56, fontWeight: '700',
        italic: false, uppercase: false, color: '#111111',
        bgColor: '', bgRadius: 16, bgPadding: 16, align: 'center', letterSpacing: 0, rotation: 0
      },
      {
        id: builderUid('txt'), type: 'text',
        text: '{date}',
        x: 1180, y: 560, w: 560, h: 70,
        fontFamily: "'Space Grotesk', sans-serif", fontSize: 28, fontWeight: '600',
        italic: false, uppercase: true, color: '#6b665a',
        bgColor: '', bgRadius: 12, bgPadding: 10, align: 'center', letterSpacing: 2, rotation: 0
      },
      {
        id: builderUid('stk'), type: 'sticker',
        kind: 'vector', stickerKey: 'sparkle', x: 1410, y: 260, w: 110, h: 110,
        color: '#ffc400', opacity: 1, rotation: 0
      }
    ];
  }

  return [
    {
      id: builderUid('slot'), type: 'slot',
      x: 90, y: 90, w: 1020, h: 720, pose: 1,
      radius: 18, borderWidth: 12, borderColor: '#ffffff', rotation: 0
    },
    {
      id: builderUid('slot'), type: 'slot',
      x: 90, y: 840, w: 495, h: 520, pose: 2,
      radius: 18, borderWidth: 12, borderColor: '#ffffff', rotation: 0
    },
    {
      id: builderUid('slot'), type: 'slot',
      x: 615, y: 840, w: 495, h: 520, pose: 3,
      radius: 18, borderWidth: 12, borderColor: '#ffffff', rotation: 0
    },
    {
      id: builderUid('txt'), type: 'text',
      text: '{eventName}',
      x: 120, y: 1430, w: 960, h: 110,
      fontFamily: "'Playfair Display', serif", fontSize: 64, fontWeight: '700',
      italic: false, uppercase: false, color: '#111111',
      bgColor: '', bgRadius: 16, bgPadding: 16, align: 'center', letterSpacing: 0, rotation: 0
    },
    {
      id: builderUid('txt'), type: 'text',
      text: '{date}',
      x: 120, y: 1545, w: 960, h: 64,
      fontFamily: "'Space Grotesk', sans-serif", fontSize: 28, fontWeight: '600',
      italic: false, uppercase: true, color: '#6b665a',
      bgColor: '', bgRadius: 12, bgPadding: 10, align: 'center', letterSpacing: 3, rotation: 0
    },
    {
      id: builderUid('stk'), type: 'sticker',
      kind: 'vector', stickerKey: 'heart', x: 1020, y: 1435, w: 90, h: 90,
      color: '#ff4f8b', opacity: 1, rotation: 10
    }
  ];
}

function initLayoutBuilder() {
  if (!Array.isArray(config.customLayouts4R)) config.customLayouts4R = [];
  if (!Array.isArray(config.customReceiptLayouts)) config.customReceiptLayouts = [];
  if (!config.customStickerImages4R || typeof config.customStickerImages4R !== 'object') config.customStickerImages4R = {};
  preloadCustomStickers();
  builderBuildStickerTray();
  builderRenderSavedList();
  if (!builderDraft) {
    if (config.customLayouts4R.length) {
      builderLoadLayout(config.customLayouts4R[0].id);
    } else if (config.customReceiptLayouts.length) {
      builderLoadLayout(config.customReceiptLayouts[0].id);
    } else {
      builderNewLayout('4x6');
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

function builderNewLayout(mode) {
  builderResetHistory();
  const isReceipt = mode === 'receipt';
  const isDouble = mode === '2x6';
  const size = isReceipt ? 'receipt' : (mode === '4x6l' ? '4x6l' : '4x6');
  const code = builderNextCode(isReceipt);
  builderDraft = {
    id: builderUid(isReceipt ? 'custom_rcpt' : 'custom'),
    name: isReceipt ? 'Custom Receipt' : (isDouble ? 'Custom 2×6 Strip' : (mode === '4x6l' ? 'Custom Landscape' : 'Custom Layout')),
    code,
    size,
    doubleStrip: isDouble,
    cutLine: isDouble,
    bgColor: isReceipt ? '#ffffff' : '#fffdf6',
    bgImageData: '',
    items: builderStarterItems(mode)
  };
  builderSelectedId = builderDraft.items[0] ? builderDraft.items[0].id : null;
  builderSyncBgCache();
  builderSyncMetaInputs();
  builderRenderSavedList();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderLoadLayout(id) {
  builderResetHistory();
  const found = (config.customLayouts4R || []).find(l => l.id === id)
    || (config.customReceiptLayouts || []).find(l => l.id === id);
  if (!found) return;
  builderDraft = builderClone(found);
  builderDraft.bgImageData = (config.layoutDesigns4R && config.layoutDesigns4R[id]) || '';
  builderSelectedId = builderDraft.items[0] ? builderDraft.items[0].id : null;
  builderSyncBgCache();
  builderSyncMetaInputs();
  builderRenderSavedList();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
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

function builderSyncMetaInputs() {
  if (!builderDraft) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  set('builder-name', builderDraft.name || '');
  set('builder-code', builderDraft.code || builderNextCode(builderDraft.size === 'receipt'));
  set('builder-paper-width', String(config.paperWidth || 576));
  set('builder-size', builderDraft.size === 'receipt' ? 'receipt' : (builderDraft.doubleStrip ? '2x6' : (builderDraft.size || '4x6')));
  set('builder-bg-color', builderDraft.bgColor || '#fffdf6');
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
  if (delBtn) delBtn.hidden = !exists;
  if (dupBtn) dupBtn.hidden = !exists;
}

function builderUpdateMeta() {
  if (!builderDraft) return;
  const nameEl = document.getElementById('builder-name');
  const codeEl = document.getElementById('builder-code');
  const bgEl = document.getElementById('builder-bg-color');
  if (nameEl) builderDraft.name = nameEl.value;
  if (codeEl) builderDraft.code = codeEl.value.trim() || builderNextCode(builderDraft.size === 'receipt');
  if (bgEl) builderDraft.bgColor = bgEl.value;
  renderBuilderCanvas();
}

function builderChangeSize(val) {
  if (!builderDraft) return;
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
      it.w = Math.max(24, Math.round(it.w * sx));
      it.h = Math.max(24, Math.round(it.h * sy));
      if (it.type === 'text' && it.fontSize) {
        it.fontSize = Math.max(12, Math.round(it.fontSize * Math.min(sx, sy)));
      }
      if (it.type === 'slot' && it.borderWidth) {
        it.borderWidth = Math.max(0, Math.round(it.borderWidth * Math.min(sx, sy)));
      }
    });
  }
  builderSyncMetaInputs();
  renderBuilderCanvas();
  builderRenderInspector();
}

async function builderUploadBg(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file || !builderDraft) return;
  try {
    const dims = builderPageDims(builderDraft);
    const isPng = file.type === 'image/png';
    const data = await loadImageFile(file, dims.w, dims.h, isPng ? 'image/png' : 'image/jpeg', 0.88);
    builderDraft.bgImageData = data;
    builderSyncBgCache();
    builderSyncMetaInputs();
    renderBuilderCanvas();
    showToast('Background image added to layout.');
  } catch (e) {
    showToast('Could not read that background image.');
  }
}

function builderClearBg() {
  if (!builderDraft) return;
  builderDraft.bgImageData = '';
  builderSyncBgCache();
  builderSyncMetaInputs();
  renderBuilderCanvas();
}

function builderSelectedItem() {
  if (!builderDraft || !builderSelectedId) return null;
  return (builderDraft.items || []).find(it => it.id === builderSelectedId) || null;
}

function builderSelect(id) {
  builderSelectedId = id || null;
  builderRenderOverlay();
  builderRenderInspector();
  builderRenderLayers();
}

function builderAddSlot() {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const existingPoses = builderDraft.items.filter(i => i.type === 'slot').map(i => parseInt(i.pose, 10) || 1);
  const nextPose = Math.min(8, existingPoses.length ? Math.max(...existingPoses) + 1 : 1);
  const isReceipt = builderDraft.size === 'receipt';
  const w = Math.round(dims.w * (isReceipt ? 0.80 : 0.42));
  const h = Math.round(w * (isReceipt ? 0.56 : 0.85));
  const offset = (existingPoses.length % 5) * (isReceipt ? 24 : 36);
  const item = {
    id: builderUid('slot'),
    type: 'slot',
    x: Math.round((dims.w - w) / 2 + offset - (isReceipt ? 20 : 60)),
    y: Math.round((dims.h - h) / 2 + offset - 60),
    w, h,
    pose: nextPose,
    radius: isReceipt ? 8 : 16,
    borderWidth: isReceipt ? 4 : 10,
    borderColor: isReceipt ? '#000000' : '#ffffff',
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSelectedId = item.id;
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderAddText() {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const isReceipt = builderDraft.size === 'receipt';
  const item = {
    id: builderUid('txt'),
    type: 'text',
    text: 'Your Event Title',
    x: Math.round(dims.w * 0.1),
    y: Math.round(dims.h * 0.78),
    w: Math.round(dims.w * 0.8),
    h: isReceipt ? 70 : 110,
    fontFamily: "'Playfair Display', serif",
    fontSize: isReceipt ? 34 : 56,
    fontWeight: '700',
    italic: false,
    uppercase: false,
    color: '#111111',
    bgColor: '',
    bgRadius: 20,
    bgPadding: 16,
    align: 'center',
    letterSpacing: 0,
    rotation: 0
  };
  builderDraft.items.push(item);
  builderSelectedId = item.id;
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderAddSticker(def) {
  if (!builderDraft) return;
  const dims = builderPageDims(builderDraft);
  const count = builderDraft.items.filter(i => i.type === 'sticker').length;
  const size = Math.round(Math.min(dims.w, dims.h) * 0.14);
  const item = {
    id: builderUid('stk'),
    type: 'sticker',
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
  builderSelectedId = item.id;
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderToggleStickers() {
  const tray = document.getElementById('builder-sticker-tray');
  if (!tray) return;
  tray.hidden = !tray.hidden;
  const btn = document.getElementById('builder-sticker-toggle');
  if (btn) btn.classList.toggle('active', !tray.hidden);
}

function builderBuildStickerTray() {
  const grid = document.getElementById('builder-sticker-grid');
  if (!grid) return;
  grid.innerHTML = '';

  BUILDER_STICKERS.forEach(def => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'builder-sticker-btn';
    btn.title = 'Add ' + def.label;
    btn.onclick = () => builderAddSticker(def);

    if (def.kind === 'emoji') {
      const em = document.createElement('div');
      em.className = 'st-emoji';
      em.textContent = def.emoji;
      btn.appendChild(em);
    } else {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      drawVectorSticker(c.getContext('2d'), def.key, 64, 64, def.defaultColor);
      btn.appendChild(c);
    }
    const lbl = document.createElement('span');
    lbl.textContent = def.label;
    btn.appendChild(lbl);
    grid.appendChild(btn);
  });

  // Uploaded custom PNG stickers
  const customMap = (config && config.customStickerImages4R) || {};
  Object.keys(customMap).forEach(key => {
    const src = customMap[key];
    if (!src) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'builder-sticker-btn';
    btn.title = 'Add custom PNG sticker';
    btn.onclick = () => builderAddSticker({ kind: 'image', key, label: 'Custom PNG' });
    const img = document.createElement('img');
    img.src = src;
    img.alt = 'Custom sticker';
    const lbl = document.createElement('span');
    lbl.textContent = 'Custom PNG';
    btn.append(img, lbl);
    grid.appendChild(btn);
  });
}

async function builderUploadSticker(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const data = await loadImageFile(file, 600, 600, 'image/png', 0.92);
    const key = builderUid('upstk');
    if (!config.customStickerImages4R) config.customStickerImages4R = {};
    config.customStickerImages4R[key] = data;
    preloadCustomStickers();
    await persistHeavyConfig();
    builderBuildStickerTray();
    builderAddSticker({ kind: 'image', key, label: 'Custom PNG' });
    showToast('Custom sticker uploaded and added!');
  } catch (e) {
    showToast('Could not read that sticker image.');
  }
}

/* ---------- Canvas + Overlay Rendering ---------- */

let builderTrueSize = false;   // 'True size' toggle: show the layout at its printed size on screen

function builderStageMetrics() {
  const dims = builderPageDims();
  const wrap = document.getElementById('builder-stage-wrap');
  const maxW = Math.max(260, (wrap ? wrap.clientWidth - 8 : 520));
  const maxH = dims.w > dims.h ? 430 : 540;
  // CSS pixels per design pixel at real size: 96 px per inch on screen.
  // Receipt dots are 203 dpi (8 per mm); photo layouts are 300 dpi.
  const trueScale = builderDraft && builderDraft.size === 'receipt' ? 96 / 203.2 : 96 / 300;
  const scale = builderTrueSize ? trueScale : Math.min(maxW / dims.w, maxH / dims.h, 1);
  return {
    pageW: dims.w,
    pageH: dims.h,
    dispW: Math.round(dims.w * scale),
    dispH: Math.round(dims.h * scale),
    scale
  };
}

function renderBuilderCanvas() {
  if (!builderDraft) return;
  builderTrackHistory();
  updateBuilderStatus();
  const m = drawBuilderPixels();
  if (m) builderRenderOverlay(m);
}

// Redraws only the canvas pixels. Used during a drag so the overlay (and the
// element the finger is holding) is not rebuilt on every pointer move.
function drawBuilderPixels() {
  if (!builderDraft) return null;
  const canvas = document.getElementById('builder-canvas');
  const box = document.getElementById('builder-canvas-box');
  if (!canvas || !box) return null;

  const m = builderStageMetrics();
  canvas.width = m.pageW;
  canvas.height = m.pageH;
  box.style.width = m.dispW + 'px';
  box.style.height = m.dispH + 'px';

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = builderDraft.bgColor || '#fffdf6';
  ctx.fillRect(0, 0, m.pageW, m.pageH);

  if (builderBgImg && builderBgImg.complete && builderBgImg.naturalWidth) {
    drawImageCover(ctx, builderBgImg, 0, 0, m.pageW, m.pageH);
  }

  const fakeEnv = {
    ctx,
    t: photo4rTheme(),
    text: default4RText(),
    photos: [],
    W: m.pageW,
    H: m.pageH,
    design: !!(builderBgImg && builderBgImg.complete && builderBgImg.naturalWidth)
  };

  (builderDraft.items || []).forEach(item => {
    if (item.type === 'slot') drawCustomSlotItem(fakeEnv, item);
    else if (item.type === 'text') drawCustomTextItem(ctx, item, fakeEnv);
    else if (item.type === 'sticker') drawCustomStickerItem(ctx, item);
  });

  if (builderDraft.doubleStrip) {
    p4cut(fakeEnv);
  }

  const thermalPreview = builderDraft.size === 'receipt'
    && document.getElementById('builder-thermal-preview')
    && document.getElementById('builder-thermal-preview').checked;
  if (thermalPreview && typeof drawThermalPreview === 'function') {
    drawThermalPreview(canvas, canvas);
  }

  return m;
}

function builderRenderOverlay(metrics) {
  const overlay = document.getElementById('builder-overlay');
  if (!overlay || !builderDraft) return;
  const m = metrics || builderStageMetrics();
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

  (builderDraft.items || []).forEach(item => {
    const box = document.createElement('div');
    const selected = item.id === builderSelectedId;
    box.className = 'builder-hitbox' + (selected ? ' selected' : '');
    box.dataset.id = item.id;
    box.style.left = Math.round(item.x * m.scale) + 'px';
    box.style.top = Math.round(item.y * m.scale) + 'px';
    box.style.width = Math.max(16, Math.round(item.w * m.scale)) + 'px';
    box.style.height = Math.max(16, Math.round(item.h * m.scale)) + 'px';
    if (item.rotation) box.style.transform = `rotate(${item.rotation}deg)`;

    box.addEventListener('pointerdown', e => builderStartPointer(e, item.id, 'move'));

    if (selected) {
      const badge = document.createElement('div');
      badge.className = 'builder-badge';
      badge.textContent = item.type === 'slot' ? `Pose ${item.pose}` : (item.type === 'text' ? 'Text' : 'Sticker');
      box.appendChild(badge);

      ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(dir => {
        const handle = document.createElement('div');
        handle.className = 'builder-handle ' + dir;
        handle.addEventListener('pointerdown', e => builderStartPointer(e, item.id, dir));
        box.appendChild(handle);
      });
    }

    overlay.appendChild(box);
  });
}

/* ---------- Drag & Resize Pointer Interaction ---------- */

function builderStartPointer(e, id, mode) {
  e.preventDefault();
  e.stopPropagation();
  const item = (builderDraft && builderDraft.items || []).find(it => it.id === id);
  if (!item) return;

  const changedSelection = builderSelectedId !== id;
  builderSelectedId = id;
  if (changedSelection) {
    builderRenderInspector();
    builderRenderLayers();
    builderRenderOverlay();
  }

  const m = builderStageMetrics();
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
    origFontSize: item.fontSize || 48
  };

  window.addEventListener('pointermove', builderOnPointerMove);
  window.addEventListener('pointerup', builderOnPointerUp);
  window.addEventListener('pointercancel', builderOnPointerUp);
}

function builderOnPointerMove(e) {
  if (!builderDrag || !builderDraft) return;
  const item = builderDraft.items.find(it => it.id === builderDrag.id);
  if (!item) return;

  const dx = Math.round((e.clientX - builderDrag.startX) / builderDrag.scale);
  const dy = Math.round((e.clientY - builderDrag.startY) / builderDrag.scale);
  const snapOn = !!(document.getElementById('builder-snap') && document.getElementById('builder-snap').checked);
  builderSnapLines = { v: null, h: null };

  if (builderDrag.mode === 'move') {
    let nx = builderDrag.origX + dx;
    let ny = builderDrag.origY + dy;

    if (snapOn) {
      const cx = nx + item.w / 2;
      const cy = ny + item.h / 2;
      const xTargets = builderDraft.doubleStrip
        ? [builderDrag.pageW * 0.25, builderDrag.pageW * 0.5, builderDrag.pageW * 0.75]
        : [builderDrag.pageW * 0.5];
      for (const tx of xTargets) {
        if (Math.abs(cx - tx) <= 16) {
          nx = Math.round(tx - item.w / 2);
          builderSnapLines.v = tx;
          break;
        }
      }
      if (Math.abs(cy - builderDrag.pageH * 0.5) <= 16) {
        ny = Math.round(builderDrag.pageH * 0.5 - item.h / 2);
        builderSnapLines.h = builderDrag.pageH * 0.5;
      }
    }

    item.x = Math.max(-item.w + 40, Math.min(builderDrag.pageW - 40, nx));
    item.y = Math.max(-item.h + 40, Math.min(builderDrag.pageH - 40, ny));
  } else {
    const minSize = item.type === 'sticker' ? 36 : 60;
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

    // Keep stickers proportional on corner drag unless user resizes edges
    if (item.type === 'sticker' && mode.length === 2) {
      const ratio = builderDrag.origW / Math.max(1, builderDrag.origH);
      h = Math.max(minSize, Math.round(w / ratio));
    }
    if (item.type === 'text' && mode.length === 2) {
      const ratio = h / Math.max(1, builderDrag.origH);
      item.fontSize = Math.max(14, Math.min(180, Math.round(builderDrag.origFontSize * ratio)));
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

// Positions one item's hitbox directly (no overlay rebuild).
function builderPlaceHitbox(item) {
  const overlay = document.getElementById('builder-overlay');
  const scale = builderDrag ? builderDrag.scale : builderStageMetrics().scale;
  const el = overlay && overlay.querySelector('.builder-hitbox[data-id="' + item.id + '"]');
  if (!el) return;
  el.style.left = Math.round(item.x * scale) + 'px';
  el.style.top = Math.round(item.y * scale) + 'px';
  el.style.width = Math.max(16, Math.round(item.w * scale)) + 'px';
  el.style.height = Math.max(16, Math.round(item.h * scale)) + 'px';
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

/* ---------- Inspector & Layers ---------- */

function builderSyncInspectorNumbers(item) {
  if (!item) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v; };
  set('insp-x', Math.round(item.x));
  set('insp-y', Math.round(item.y));
  set('insp-w', Math.round(item.w));
  set('insp-h', Math.round(item.h));
  if (item.type === 'text') set('insp-font-size', Math.round(item.fontSize || 48));
}

function builderRenderInspector() {
  const box = document.getElementById('builder-inspector');
  if (!box) return;
  const item = builderSelectedItem();
  if (!item) {
    box.innerHTML = `
      <div class="builder-empty-inspector">
        <b>No element selected</b>
        <p>Tap a photo slot, text box, or sticker on the canvas — or add a new one above.</p>
      </div>`;
    return;
  }

  const headTitle = item.type === 'slot'
    ? `📷 Photo Slot (Pose ${item.pose})`
    : (item.type === 'text' ? '✏️ Text Layer' : '⭐ Sticker');

  let specificHtml = '';
  if (item.type === 'slot') {
    specificHtml = `
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Photo Pose #</label>
          <select id="insp-pose" onchange="builderMutate('pose', Number(this.value))">
            ${[1,2,3,4,5,6,7,8].map(p => `<option value="${p}" ${Number(item.pose) === p ? 'selected' : ''}>Pose ${p}</option>`).join('')}
          </select>
        </div>
        <div class="builder-field">
          <label>Rotation (${item.rotation || 0}°)</label>
          <input type="range" id="insp-rot" min="-45" max="45" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value), true)" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Corner Radius (${item.radius || 0}px)</label>
          <input type="range" min="0" max="120" value="${item.radius || 0}" oninput="builderMutate('radius', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Frame Border (${item.borderWidth || 0}px)</label>
          <input type="range" min="0" max="40" value="${item.borderWidth || 0}" oninput="builderMutate('borderWidth', Number(this.value))" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Frame Color</label>
          <input type="color" value="${item.borderColor || '#ffffff'}" oninput="builderMutate('borderColor', this.value)" />
        </div>
        <div class="builder-field">
          <label>Quick Ratio / Align</label>
          <div class="builder-chip-row">
            <button type="button" class="builder-mini-btn" onclick="builderAspect(4,3)">4:3</button>
            <button type="button" class="builder-mini-btn" onclick="builderAspect(3,4)">3:4</button>
            <button type="button" class="builder-mini-btn" onclick="builderAspect(1,1)">1:1</button>
            <button type="button" class="builder-mini-btn" onclick="builderCenterItem()">Center</button>
          </div>
        </div>
      </div>`;
  } else if (item.type === 'text') {
    const fontOpts = BUILDER_FONTS.map(f =>
      `<option value="${f.value.replace(/"/g, '&quot;')}" ${item.fontFamily === f.value ? 'selected' : ''}>${f.label}</option>`
    ).join('');
    specificHtml = `
      <div class="builder-field">
        <label>Text Content</label>
        <textarea id="insp-text" rows="2" oninput="builderMutate('text', this.value)">${escapeHtml(item.text || '')}</textarea>
        <div class="builder-chip-row">
          <button type="button" class="builder-mini-btn" onclick="builderAppendToken('{eventName}')">+ Event Name</button>
          <button type="button" class="builder-mini-btn" onclick="builderAppendToken('{date}')">+ Date</button>
          <button type="button" class="builder-mini-btn" onclick="builderAppendToken('{note}')">+ Note</button>
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Font Family</label>
          <select onchange="builderMutate('fontFamily', this.value)">${fontOpts}</select>
        </div>
        <div class="builder-field">
          <label>Weight</label>
          <select onchange="builderMutate('fontWeight', this.value)">
            ${['400','600','700','900'].map(w => `<option value="${w}" ${String(item.fontWeight || '700') === w ? 'selected' : ''}>${w === '400' ? 'Regular' : w === '600' ? 'Semi-bold' : w === '700' ? 'Bold' : 'Black'}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Font Size (${item.fontSize || 48}px)</label>
          <input type="range" id="insp-font-size" min="16" max="160" value="${item.fontSize || 48}" oninput="builderMutate('fontSize', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Letter Spacing (${item.letterSpacing || 0}px)</label>
          <input type="range" min="0" max="16" value="${item.letterSpacing || 0}" oninput="builderMutate('letterSpacing', Number(this.value))" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Text Color</label>
          <input type="color" value="${item.color || '#111111'}" oninput="builderMutate('color', this.value)" />
        </div>
        <div class="builder-field">
          <label>Pill / Box Color</label>
          <div style="display:flex;gap:4px;">
            <input type="color" value="${item.bgColor || '#ffffff'}" oninput="builderMutate('bgColor', this.value)" />
            <button type="button" class="builder-mini-btn" onclick="builderMutate('bgColor', '')" title="Transparent background">Clear</button>
          </div>
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Style &amp; Alignment</label>
          <div class="builder-chip-row">
            <button type="button" class="builder-mini-btn ${item.align === 'left' ? 'active' : ''}" onclick="builderMutate('align', 'left', true)">L</button>
            <button type="button" class="builder-mini-btn ${(!item.align || item.align === 'center') ? 'active' : ''}" onclick="builderMutate('align', 'center', true)">C</button>
            <button type="button" class="builder-mini-btn ${item.align === 'right' ? 'active' : ''}" onclick="builderMutate('align', 'right', true)">R</button>
            <button type="button" class="builder-mini-btn ${item.italic ? 'active' : ''}" onclick="builderMutate('italic', !builderSelectedItem().italic, true)"><i>I</i></button>
            <button type="button" class="builder-mini-btn ${item.uppercase ? 'active' : ''}" onclick="builderMutate('uppercase', !builderSelectedItem().uppercase, true)">AA</button>
          </div>
        </div>
        <div class="builder-field">
          <label>Rotation (${item.rotation || 0}°)</label>
          <input type="range" min="-45" max="45" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" />
        </div>
      </div>`;
  } else {
    specificHtml = `
      <div class="builder-row-2">
        ${item.kind === 'vector' ? `
        <div class="builder-field">
          <label>Sticker Color</label>
          <input type="color" value="${item.color || '#ff4f8b'}" oninput="builderMutate('color', this.value)" />
        </div>` : `
        <div class="builder-field">
          <label>Quick Align</label>
          <button type="button" class="builder-mini-btn" onclick="builderCenterItem()">Center on Sheet</button>
        </div>`}
        <div class="builder-field">
          <label>Opacity (${Math.round((item.opacity ?? 1) * 100)}%)</label>
          <input type="range" min="10" max="100" value="${Math.round((item.opacity ?? 1) * 100)}" oninput="builderMutate('opacity', Number(this.value) / 100)" />
        </div>
      </div>
      <div class="builder-row-2">
        <div class="builder-field">
          <label>Rotation (${item.rotation || 0}°)</label>
          <input type="range" min="-180" max="180" value="${item.rotation || 0}" oninput="builderMutate('rotation', Number(this.value))" />
        </div>
        <div class="builder-field">
          <label>Align</label>
          <button type="button" class="builder-mini-btn" onclick="builderCenterItem()">Center</button>
        </div>
      </div>`;
  }

  box.innerHTML = `
    <div class="builder-insp-head">
      <h4>${headTitle}</h4>
      <div class="builder-insp-actions">
        <button type="button" class="btn-secondary" onclick="builderMoveLayer(1)" title="Bring forward">↑</button>
        <button type="button" class="btn-secondary" onclick="builderMoveLayer(-1)" title="Send backward">↓</button>
        <button type="button" class="btn-secondary" onclick="builderDuplicateItem()" title="Duplicate">⧉</button>
        <button type="button" class="btn-danger" onclick="builderDeleteItem()" title="Delete">✕</button>
      </div>
    </div>
    ${specificHtml}
    <div class="builder-row-4">
      <div class="builder-field"><label>X</label><input id="insp-x" type="number" value="${Math.round(item.x)}" oninput="builderMutate('x', Number(this.value))" /></div>
      <div class="builder-field"><label>Y</label><input id="insp-y" type="number" value="${Math.round(item.y)}" oninput="builderMutate('y', Number(this.value))" /></div>
      <div class="builder-field"><label>W</label><input id="insp-w" type="number" min="30" value="${Math.round(item.w)}" oninput="builderMutate('w', Math.max(30, Number(this.value)))" /></div>
      <div class="builder-field"><label>H</label><input id="insp-h" type="number" min="30" value="${Math.round(item.h)}" oninput="builderMutate('h', Math.max(30, Number(this.value)))" /></div>
    </div>`;
}

function builderMutate(key, val, refreshInspector) {
  const item = builderSelectedItem();
  if (!item) return;
  item[key] = val;
  renderBuilderCanvas();
  if (key === 'pose' || key === 'text') builderRenderLayers();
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

function builderAspect(rw, rh) {
  const item = builderSelectedItem();
  if (!item) return;
  item.h = Math.max(40, Math.round(item.w * (rh / rw)));
  builderSyncInspectorNumbers(item);
  renderBuilderCanvas();
}

function builderCenterItem() {
  const item = builderSelectedItem();
  if (!item) return;
  const dims = builderPageDims();
  if (builderDraft && builderDraft.doubleStrip) {
    const halfW = dims.w / 2;
    const isRightStrip = (Number(item.x) || 0) + (Number(item.w) || 0) / 2 >= halfW;
    item.x = Math.round((isRightStrip ? halfW : 0) + (halfW - item.w) / 2);
  } else {
    item.x = Math.round((dims.w - item.w) / 2);
  }
  builderSyncInspectorNumbers(item);
  renderBuilderCanvas();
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
    mirror.id = builderUid(it.type === 'slot' ? 'slot' : (it.type === 'text' ? 'txt' : 'stk'));
    mirror.x = Math.round((Number(it.x) || 0) + shift);
    if (leftItems.length) {
      synced.push(primary, mirror);
    } else {
      synced.push(mirror, primary);
    }
  });
  builderDraft.items = synced;
  if (builderSelectedId && !synced.some(it => it.id === builderSelectedId)) {
    builderSelectedId = synced[0] ? synced[0].id : null;
  }
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  if (typeof showToast === 'function') showToast('Both 2×6 strips synced to exact equal size.');
}

function builderMoveLayer(delta) {
  if (!builderDraft || !builderSelectedId) return;
  const items = builderDraft.items;
  const idx = items.findIndex(it => it.id === builderSelectedId);
  if (idx < 0) return;
  const next = idx + delta;
  if (next < 0 || next >= items.length) return;
  const [moved] = items.splice(idx, 1);
  items.splice(next, 0, moved);
  renderBuilderCanvas();
  builderRenderLayers();
}

function builderDuplicateItem() {
  const item = builderSelectedItem();
  if (!item || !builderDraft) return;
  const copy = builderClone(item);
  copy.id = builderUid(item.type === 'slot' ? 'slot' : (item.type === 'text' ? 'txt' : 'stk'));
  copy.x += 30;
  copy.y += 30;
  builderDraft.items.push(copy);
  builderSelectedId = copy.id;
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderDeleteItem() {
  if (!builderDraft || !builderSelectedId) return;
  builderDraft.items = builderDraft.items.filter(it => it.id !== builderSelectedId);
  builderSelectedId = builderDraft.items.length ? builderDraft.items[builderDraft.items.length - 1].id : null;
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderRenderLayers() {
  const list = document.getElementById('builder-layers');
  if (!list || !builderDraft) return;
  const items = builderDraft.items || [];
  if (!items.length) {
    list.innerHTML = '<div class="hint">No elements yet. Add a photo slot, text, or sticker above.</div>';
    return;
  }
  list.innerHTML = '';
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    const row = document.createElement('div');
    row.className = 'builder-layer-item' + (it.id === builderSelectedId ? ' active' : '');
    const label = it.type === 'slot'
      ? `📷 Photo Slot · Pose ${it.pose}`
      : (it.type === 'text' ? `✏️ ${(it.text || 'Text').slice(0, 24)}` : `⭐ Sticker (${it.emoji || it.stickerKey || 'custom'})`);
    const span = document.createElement('span');
    span.textContent = label;
    row.appendChild(span);
    row.onclick = () => builderSelect(it.id);
    list.appendChild(row);
  }
}

/* ---------- Save / Duplicate / Delete Custom Layouts ---------- */

function builderRenderSavedList() {
  const container = document.getElementById('builder-saved-list');
  if (!container) return;
  const list4R = (config && Array.isArray(config.customLayouts4R)) ? config.customLayouts4R : [];
  const listRcpt = (config && Array.isArray(config.customReceiptLayouts)) ? config.customReceiptLayouts : [];
  const combined = [
    ...list4R.map((l, idx) => ({ l, prefix: '🌈', fallback: 'C' + (idx + 1) })),
    ...listRcpt.map((l, idx) => ({ l, prefix: '🧾', fallback: 'R' + (idx + 1) }))
  ];
  if (!combined.length) {
    container.innerHTML = '<span class="builder-saved-empty">None saved yet — design yours below and press Save Layout.</span>';
    return;
  }
  container.innerHTML = '';
  combined.forEach(({ l, prefix, fallback }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'builder-saved-chip' + (builderDraft && builderDraft.id === l.id ? ' active' : '');
    // paper type: receipts use the global paper width; photo layouts store their size
    const paper = prefix === '🧾'
      ? ((config.paperWidth === 384) ? '58 mm' : '80 mm')
      : (l.size === '4x6l' ? '4×6 landscape' : (l.size === '2x6' || l.doubleStrip) ? '2×6 strip' : '4×6');
    btn.textContent = `${prefix} ${l.code || fallback} · ${l.name || 'Custom'} · ${paper}`;
    btn.onclick = () => builderLoadLayout(l.id);
    container.appendChild(btn);
  });
}

function builderSyncAfterChange(savedId) {
  if (builderDraft) builderSavedSnap = JSON.stringify(builderDraft);
  updateBuilderStatus();
  Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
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
  builderSyncMetaInputs();
  if (savedId && typeof showToast === 'function') {
    showToast('Custom layout saved and added to guest gallery!');
  }
}

async function builderSaveLayout() {
  if (!builderDraft) return;
  const slots = (builderDraft.items || []).filter(i => i.type === 'slot');
  if (!slots.length) {
    showToast('Add at least one Photo Slot before saving.');
    return;
  }
  if (!Array.isArray(config.customLayouts4R)) config.customLayouts4R = [];
  if (!Array.isArray(config.customReceiptLayouts)) config.customReceiptLayouts = [];

  const isReceipt = builderDraft.size === 'receipt';
  const toSave = builderClone(builderDraft);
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
    const idx = config.customReceiptLayouts.findIndex(l => l.id === toSave.id);
    if (idx >= 0) config.customReceiptLayouts[idx] = toSave;
    else config.customReceiptLayouts.push(toSave);
    if (!config.enabledLayouts) config.enabledLayouts = {};
    if (config.enabledLayouts[toSave.id] === undefined) config.enabledLayouts[toSave.id] = true;
  } else {
    config.customReceiptLayouts = config.customReceiptLayouts.filter(l => l.id !== toSave.id);
    if (config.enabledLayouts) delete config.enabledLayouts[toSave.id];
    const idx = config.customLayouts4R.findIndex(l => l.id === toSave.id);
    if (idx >= 0) config.customLayouts4R[idx] = toSave;
    else config.customLayouts4R.push(toSave);
    if (!config.enabled4RTemplates) config.enabled4RTemplates = {};
    if (config.enabled4RTemplates[toSave.id] === undefined) config.enabled4RTemplates[toSave.id] = true;
  }

  await persistHeavyConfig();
  builderSyncAfterChange(toSave.id);
}

async function builderDuplicateLayout() {
  if (!builderDraft) return;
  const isReceipt = builderDraft.size === 'receipt';
  const copy = builderClone(builderDraft);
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
  // first tap arms the button, second tap within 3 s deletes (confirm() is not available in the iPad app)
  if (Date.now() - builderDeleteArmedAt > 3000) {
    builderDeleteArmedAt = Date.now();
    if (btn) btn.textContent = '⚠️ Tap again to delete';
    setTimeout(() => { if (btn && Date.now() - builderDeleteArmedAt >= 3000) btn.textContent = '🗑️ Delete'; }, 3100);
    return;
  }
  builderDeleteArmedAt = 0;
  if (btn) btn.textContent = '🗑️ Delete';
  const id = builderDraft.id;
  config.customLayouts4R = (config.customLayouts4R || []).filter(l => l.id !== id);
  config.customReceiptLayouts = (config.customReceiptLayouts || []).filter(l => l.id !== id);
  if (config.layoutDesigns4R) delete config.layoutDesigns4R[id];
  delete layoutDesignImages4R[id];
  if (config.enabled4RTemplates) delete config.enabled4RTemplates[id];
  if (config.enabledLayouts) delete config.enabledLayouts[id];
  if (config.photo4rStyle === id) config.photo4rStyle = 'd';
  if (typeof selectedLayout !== 'undefined' && selectedLayout === id) selectedLayout = 'receipt';

  await persistHeavyConfig();
  builderDraft = null;
  initLayoutBuilder();
  builderSyncAfterChange(null);
  showToast('Custom layout deleted.');
}

window.addEventListener('resize', () => {
  if (isAdminOpen && document.querySelector('.admin-tab[data-tab="builder"].active')) {
    renderBuilderCanvas();
  }
});

/* ---------- UNDO / REDO ---------- */
let builderUndoStack = [];
let builderRedoStack = [];
let builderLastSnap = null;
let builderLastSnapTime = 0;
let builderSavedSnap = null;   // the layout as last saved (null = not known yet)

function builderResetHistory() {
  builderUndoStack = [];
  builderRedoStack = [];
  builderLastSnap = null;
  builderLastSnapTime = 0;
  builderSavedSnap = null;
}

// Called on every canvas render. Saves the previous state when the layout changed.
// Edits made within 800 ms of each other (typing, nudging) count as one undo step.
// Drags are skipped while in progress and recorded once when the pointer is released.
function builderTrackHistory() {
  if (!builderDraft || builderDrag) return;
  const snap = JSON.stringify(builderDraft);
  if (builderLastSnap === null) {
    builderLastSnap = snap;
    if (builderSavedSnap === null) builderSavedSnap = snap;
    return;
  }
  if (snap === builderLastSnap) return;
  const now = Date.now();
  if (now - builderLastSnapTime > 800 || !builderUndoStack.length) {
    builderUndoStack.push(builderLastSnap);
    if (builderUndoStack.length > 50) builderUndoStack.shift();
  }
  builderLastSnapTime = now;
  builderRedoStack = [];
  builderLastSnap = snap;
}

function builderRestoreSnap(snap) {
  builderDraft = JSON.parse(snap);
  builderLastSnap = snap;
  builderLastSnapTime = 0;
  if (builderSelectedId && !(builderDraft.items || []).some(i => i.id === builderSelectedId)) {
    builderSelectedId = null;
  }
  builderSyncMetaInputs();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
}

function builderUndo() {
  if (!builderDraft || !builderUndoStack.length) return;
  builderRedoStack.push(JSON.stringify(builderDraft));
  builderRestoreSnap(builderUndoStack.pop());
}

function builderRedo() {
  if (!builderDraft || !builderRedoStack.length) return;
  builderUndoStack.push(JSON.stringify(builderDraft));
  builderRestoreSnap(builderRedoStack.pop());
}

document.addEventListener('keydown', (e) => {
  const canvas = document.getElementById('builder-canvas');
  if (!canvas || canvas.offsetParent === null) return;          // builder tab not visible
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
  const sel = builderSelectedItem();
  if (sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); builderDeleteItem(); return; }
  if (sel && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const d = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowLeft') sel.x -= d;
    if (e.key === 'ArrowRight') sel.x += d;
    if (e.key === 'ArrowUp') sel.y -= d;
    if (e.key === 'ArrowDown') sel.y += d;
    builderSyncInspectorNumbers(sel);
    renderBuilderCanvas();
    return;
  }
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); builderUndo(); }
  else if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); builderRedo(); }
});

/* ---------- PRINT TEST FROM THE BUILDER (receipt layouts) ---------- */
async function builderPrintTest() {
  if (!builderDraft || builderDraft.size !== 'receipt') {
    notify('Print test works for receipt layouts.');
    return;
  }
  renderBuilderCanvas();                        // make sure the canvas shows the latest design
  const canvas = document.getElementById('builder-canvas');
  notify('Sending test print…');
  const result = await printWithRecovery(canvas, (msg) => notify(msg));
  notify(result && result.ok ? 'Test print sent. Check the paper.' : ((result && result.reason) || 'The test print did not go through.'));
}

/* ---------- PAPER WIDTH (58 mm / 80 mm) ---------- */
function builderScaleLayoutX(layout, sx) {
  (layout.items || []).forEach(it => {
    it.x = Math.round(it.x * sx);
    it.w = Math.max(24, Math.round(it.w * sx));
    if (it.type === 'text' && it.fontSize) it.fontSize = Math.max(12, Math.round(it.fontSize * sx));
    if (it.type === 'slot' && it.borderWidth) it.borderWidth = Math.max(0, Math.round(it.borderWidth * sx));
  });
}

function builderChangePaperWidth(val) {
  const newW = Number(val) === 384 ? 384 : 576;     // 384 = 58 mm, 576 = 80 mm
  const oldW = config.paperWidth || 576;
  if (newW === oldW) return;
  const sx = newW / oldW;
  config.paperWidth = newW;
  // rescale saved receipt layouts and the one open in the builder so they fit the new paper
  (config.customReceiptLayouts || []).forEach(l => builderScaleLayoutX(l, sx));
  if (builderDraft && builderDraft.size === 'receipt') builderScaleLayoutX(builderDraft, sx);
  if (typeof saveConfig === 'function') saveConfig();
  builderSyncMetaInputs();
  renderBuilderCanvas();
  builderRenderInspector();
  builderRenderLayers();
  if (typeof showToast === 'function') showToast(`Receipt paper set to ${newW === 384 ? '58 mm' : '80 mm'}.`);
}

/* ---------- STATUS: printed size + unsaved changes ---------- */
function builderIsDirty() {
  if (!builderDraft) return false;
  const inConfig = [...(config.customLayouts4R || []), ...(config.customReceiptLayouts || [])]
    .some(l => l.id === builderDraft.id);
  if (!inConfig) return true;                       // brand-new layout that was never saved
  return builderSavedSnap !== null && JSON.stringify(builderDraft) !== builderSavedSnap;
}

function updateBuilderStatus() {
  const el = document.getElementById('builder-status');
  if (!el || !builderDraft) return;
  const dims = builderPageDims();
  // receipt: 8 dots per mm (203 dpi); photo layouts: 300 dpi
  const mmW = builderDraft.size === 'receipt' ? dims.w / 8 : dims.w / 300 * 25.4;
  const mmH = builderDraft.size === 'receipt' ? dims.h / 8 : dims.h / 300 * 25.4;
  el.textContent = `Printed size ${mmW.toFixed(0)} × ${mmH.toFixed(0)} mm · ${builderIsDirty() ? '● Unsaved changes' : 'Saved'}`;
  el.style.color = builderIsDirty() ? '#ff9f43' : '';
}
