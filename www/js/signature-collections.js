/* =========================================================
   MEMORY TAB — SIGNATURE PHOTOBOOTH LAYOUT COLLECTIONS
   6 Collections × 4 Formats (4x6, 4x6l, 2x6, receipt) × 4 Photo Counts (1-4)
   = 96 ready-to-use, fully layered, editable templates built
   on MemoryTab's native Layout Studio item schema.
   ========================================================= */

const SIGNATURE_COLLECTIONS = [
  {
    id: 'sage_botanical',
    codePrefix: 'SB',
    name: 'Sage & Botanical',
    shortName: 'Sage Botanical',
    tagline: 'Muted sage greenery, warm ivory stationery & serif elegance',
    bgPreset: 'sage-botanical',
    palette: ['#FAF7F0', '#EDE7DB', '#5F7460', '#8CA38A', '#2B362C'],
    swatch: 'linear-gradient(135deg,#FAF7F0 0%,#E1EAD9 55%,#5F7460 100%)'
  },
  {
    id: 'soft_picnic',
    codePrefix: 'SP',
    name: 'Soft Picnic',
    shortName: 'Soft Picnic',
    tagline: 'Cream linen, pastel gingham trim ribbons, scallops & wildflowers',
    bgPreset: 'soft-picnic',
    palette: ['#FFFDF7', '#F4ECE0', '#D89CA6', '#9E8FB2', '#7A9477'],
    swatch: 'linear-gradient(180deg,rgba(216,156,166,0.5) 0 22%,#FFFDF7 22% 78%,rgba(122,148,119,0.45) 78% 100%)'
  },
  {
    id: 'editorial_bw',
    codePrefix: 'EB',
    name: 'Editorial Black & White',
    shortName: 'Editorial B&W',
    tagline: 'Stark gallery minimalism, crisp serif mastheads & precision rules',
    bgPreset: 'editorial-bw',
    palette: ['#FFFFFF', '#F2F1EE', '#111111', '#6E6E6A', '#D6D4CE'],
    swatch: 'linear-gradient(135deg,#FFFFFF 0%,#ECECE8 52%,#111111 100%)'
  },
  {
    id: 'seoul_four_cut',
    codePrefix: 'SF',
    name: 'Seoul Four Cut',
    shortName: 'Seoul 4-Cut',
    tagline: 'Modern Korean self-photo studio frames, clean gutters & cut tags',
    bgPreset: '',
    palette: ['#FFFFFF', '#FAF9F6', '#1C1B19', '#8A8680', '#EAE8E3'],
    swatch: 'linear-gradient(135deg,#FFFFFF 0%,#FAF9F6 62%,#242321 100%)'
  },
  {
    id: 'champagne_wedding',
    codePrefix: 'CW',
    name: 'Champagne Wedding',
    shortName: 'Champagne Wedding',
    tagline: 'Soft champagne ivory, antique gold crests & romantic couples stationery',
    bgPreset: 'champagne',
    palette: ['#FDFBF6', '#F6EFE2', '#B6965D', '#8C7245', '#EAE0CE'],
    swatch: 'linear-gradient(135deg,#FDFBF6 0%,#F3E7D2 55%,#B6965D 100%)'
  },
  {
    id: 'film_35mm',
    codePrefix: 'FM',
    name: '35mm Film',
    shortName: '35mm Film',
    tagline: 'Analog dark film stock, sprocket perforations & amber contact tags',
    bgPreset: '',
    palette: ['#1A1917', '#262421', '#E7DFD1', '#C89B54', '#7A756D'],
    swatch: 'linear-gradient(135deg,#1A1917 0%,#2E2B27 65%,#C89B54 100%)'
  }
];

const SIGNATURE_COLLECTION_MAP = Object.fromEntries(SIGNATURE_COLLECTIONS.map(c => [c.id, c]));

const SIGNATURE_FORMAT_CODES = {
  '4x6': 'P',
  '4x6l': 'L',
  '2x6': 'S',
  receipt: 'R'
};

let cachedSignatureLayouts = null;

function sigId(colId, fmt, count) {
  return `sig_${colId}_${fmt}_${count}`;
}

function sigBadgeCode(colId, fmt, count) {
  const col = SIGNATURE_COLLECTION_MAP[colId];
  const pfx = col ? col.codePrefix : 'SG';
  const fch = SIGNATURE_FORMAT_CODES[fmt] || 'P';
  return `${pfx}${fch}${count}`;
}

function sigSlot(id, name, x, y, w, h, pose, opts) {
  const o = opts || {};
  return {
    id,
    type: 'slot',
    name: name || `Photo ${pose}`,
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(24, Math.round(w)),
    h: Math.max(24, Math.round(h)),
    pose,
    maskShape: o.maskShape || 'rect',
    fitMode: o.fitMode || 'cover',
    cropZoom: 1,
    cropX: 0,
    cropY: 0,
    slotFilter: o.slotFilter || 'none',
    brightness: 100,
    contrast: 100,
    saturation: 100,
    grayscale: 0,
    frameStyle: o.frameStyle || 'none',
    frameColor: o.frameColor || o.borderColor || '#28231F',
    frameSecondaryColor: o.frameSecondaryColor || '#C2A676',
    radius: o.radius !== undefined ? o.radius : 0,
    borderWidth: o.borderWidth !== undefined ? o.borderWidth : 0,
    borderColor: o.borderColor || '#FFFFFF',
    opacity: o.opacity !== undefined ? o.opacity : 1,
    rotation: o.rotation || 0
  };
}

function sigText(id, name, text, x, y, w, h, opts) {
  const o = opts || {};
  return {
    id,
    type: 'text',
    name: name || 'Text',
    text,
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(40, Math.round(w)),
    h: Math.max(24, Math.round(h)),
    fontFamily: o.fontFamily || "'Playfair Display', serif",
    fontFallback: o.fontFallback || "'Space Grotesk', sans-serif",
    fontSize: o.fontSize || 42,
    fontWeight: o.fontWeight || '700',
    italic: !!o.italic,
    uppercase: !!o.uppercase,
    color: o.color || '#111111',
    opacity: o.opacity !== undefined ? o.opacity : 1,
    bgColor: o.bgColor || '',
    bgOpacity: o.bgOpacity !== undefined ? o.bgOpacity : 1,
    bgRadius: o.bgRadius || 0,
    bgPadding: o.bgPadding !== undefined ? o.bgPadding : 8,
    strokeColor: o.strokeColor || '#FFFFFF',
    strokeWidth: o.strokeWidth || 0,
    shadowColor: o.shadowColor || 'rgba(0,0,0,0.2)',
    shadowBlur: o.shadowBlur || 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    align: o.align || 'center',
    letterSpacing: o.letterSpacing || 0,
    lineHeight: o.lineHeight || 1.15,
    textMode: o.textMode || 'horizontal',
    rotation: o.rotation || 0
  };
}

function sigShape(id, name, shapeType, x, y, w, h, opts) {
  const o = opts || {};
  return {
    id,
    type: 'shape',
    name: name || 'Shape',
    shapeType: shapeType || 'rect',
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(8, Math.round(w)),
    h: Math.max(8, Math.round(h)),
    fillColor: o.fillColor !== undefined ? o.fillColor : '',
    fillOpacity: o.fillOpacity !== undefined ? o.fillOpacity : 1,
    strokeColor: o.strokeColor || '#111111',
    strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 2,
    strokeStyle: o.strokeStyle || 'solid',
    radius: o.radius || 0,
    opacity: o.opacity !== undefined ? o.opacity : 1,
    rotation: o.rotation || 0
  };
}

function sigFrame(id, name, frameStyle, x, y, w, h, opts) {
  const o = opts || {};
  return {
    id,
    type: 'frame',
    name: name || 'Frame',
    frameStyle: frameStyle || 'double-hairline',
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(24, Math.round(w)),
    h: Math.max(24, Math.round(h)),
    color: o.color || '#28231F',
    secondaryColor: o.secondaryColor || '#C2A676',
    strokeWidth: o.strokeWidth || 3,
    radius: o.radius || 0,
    opacity: o.opacity !== undefined ? o.opacity : 1,
    rotation: o.rotation || 0
  };
}

function sigPattern(id, name, patternStyle, x, y, w, h, opts) {
  const o = opts || {};
  return {
    id,
    type: 'pattern',
    name: name || 'Pattern',
    patternStyle: patternStyle || 'gingham',
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(24, Math.round(w)),
    h: Math.max(24, Math.round(h)),
    color: o.color || '#D89CA6',
    secondaryColor: o.secondaryColor || '#FAF7F0',
    bgColor: o.bgColor || '',
    patternScale: o.patternScale || 28,
    radius: o.radius || 0,
    opacity: o.opacity !== undefined ? o.opacity : 0.75,
    rotation: o.rotation || 0
  };
}

function sigSticker(id, name, stickerKey, x, y, w, h, opts) {
  const o = opts || {};
  return {
    id,
    type: 'sticker',
    name: name || 'Accent',
    kind: 'vector',
    stickerKey,
    emoji: '',
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(18, Math.round(w)),
    h: Math.max(18, Math.round(h)),
    color: o.color || '#28231F',
    opacity: o.opacity !== undefined ? o.opacity : 1,
    rotation: o.rotation || 0
  };
}

/* ---------- Shared Grid Calculators per Format ---------- */

function sigCalcSlotsInArea(areaX, areaY, areaW, areaH, count, layoutStyle, slotStyleFn) {
  const out = [];
  if (count === 1) {
    out.push(slotStyleFn(areaX, areaY, areaW, areaH, 1, 0));
    return out;
  }
  if (layoutStyle === 'vstack') {
    const gap = Math.max(14, Math.round(areaH * 0.022));
    const h = (areaH - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      out.push(slotStyleFn(areaX, areaY + i * (h + gap), areaW, h, i + 1, i));
    }
    return out;
  }
  if (layoutStyle === 'hstack') {
    const gap = Math.max(16, Math.round(areaW * 0.022));
    const w = (areaW - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      out.push(slotStyleFn(areaX + i * (w + gap), areaY, w, areaH, i + 1, i));
    }
    return out;
  }
  if (count === 2) {
    const gap = Math.max(22, Math.round(Math.min(areaW, areaH) * 0.032));
    if (areaW > areaH * 1.15) {
      const w = (areaW - gap) / 2;
      out.push(slotStyleFn(areaX, areaY, w, areaH, 1, 0));
      out.push(slotStyleFn(areaX + w + gap, areaY, w, areaH, 2, 1));
    } else {
      const h = (areaH - gap) / 2;
      out.push(slotStyleFn(areaX, areaY, areaW, h, 1, 0));
      out.push(slotStyleFn(areaX, areaY + h + gap, areaW, h, 2, 1));
    }
    return out;
  }
  if (count === 3) {
    const gap = Math.max(20, Math.round(Math.min(areaW, areaH) * 0.028));
    if (areaW > areaH * 1.15) {
      // Landscape 3: 1 large feature left + 2 stacked right
      const leftW = Math.round(areaW * 0.56);
      const rightW = areaW - leftW - gap;
      const rightH = (areaH - gap) / 2;
      out.push(slotStyleFn(areaX, areaY, leftW, areaH, 1, 0));
      out.push(slotStyleFn(areaX + leftW + gap, areaY, rightW, rightH, 2, 1));
      out.push(slotStyleFn(areaX + leftW + gap, areaY + rightH + gap, rightW, rightH, 3, 2));
    } else {
      // Portrait 3: 1 wide hero top + 2 side-by-side below
      const topH = Math.round(areaH * 0.53);
      const botH = areaH - topH - gap;
      const botW = (areaW - gap) / 2;
      out.push(slotStyleFn(areaX, areaY, areaW, topH, 1, 0));
      out.push(slotStyleFn(areaX, areaY + topH + gap, botW, botH, 2, 1));
      out.push(slotStyleFn(areaX + botW + gap, areaY + topH + gap, botW, botH, 3, 2));
    }
    return out;
  }
  // count === 4 grid 2x2
  const gx = Math.max(20, Math.round(areaW * 0.028));
  const gy = Math.max(20, Math.round(areaH * 0.028));
  const cw = (areaW - gx) / 2;
  const ch = (areaH - gy) / 2;
  let p = 1;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      out.push(slotStyleFn(areaX + c * (cw + gx), areaY + r * (ch + gy), cw, ch, p, p - 1));
      p++;
    }
  }
  return out;
}

/* =========================================================
   COLLECTION 1: SAGE & BOTANICAL
   ========================================================= */

function buildSageBotanical(fmt, count) {
  const id = sigId('sage_botanical', fmt, count);
  const sage = '#5F7460';
  const sageLight = '#90A78D';
  const ivory = '#FAF7F0';
  const beige = '#EDE7DB';
  const deep = '#2A362B';
  const items = [];
  let n = 1;
  const uid = (p) => `${id}_${p}_${n++}`;

  const slotMaker = (x, y, w, h, pose, idx) => sigSlot(
    uid('slot'), `Botanical Frame ${pose}`, x, y, w, h, pose,
    {
      maskShape: (count === 1 && fmt !== 'receipt') ? 'arch' : 'rounded',
      radius: fmt === 'receipt' ? 8 : (count === 1 ? 0 : 12),
      borderWidth: fmt === 'receipt' ? 3 : 8,
      borderColor: fmt === 'receipt' ? '#111111' : '#FFFFFF',
      frameStyle: (count === 1 && fmt !== 'receipt') ? 'none' : 'double-hairline',
      frameColor: fmt === 'receipt' ? '#111111' : sage,
      frameSecondaryColor: fmt === 'receipt' ? '#555555' : sageLight
    }
  );

  if (fmt === '4x6') {
    items.push(sigShape(uid('card'), 'Botanical Mat', 'rect', 36, 36, 1128, 1728, {
      fillColor: ivory, strokeColor: sage, strokeWidth: 3, radius: 14
    }));
    items.push(sigFrame(uid('frm'), 'Sage Hairline', 'double-hairline', 56, 56, 1088, 1688, {
      color: sage, secondaryColor: '#C5D3BE', strokeWidth: 2, radius: 10
    }));
    items.push(sigSticker(uid('stk'), 'Olive Corner TL', 'olive-branch', 72, 68, 88, 88, { color: sage, opacity: 0.78, rotation: -12 }));
    items.push(sigSticker(uid('stk'), 'Olive Corner BR', 'olive-branch', 1040, 1644, 88, 88, { color: sage, opacity: 0.78, rotation: 168 }));

    items.push(sigText(uid('txt'), 'Header Kicker', 'BOTANICAL EDITION · {date}', 180, 88, 840, 42, {
      fontFamily: "'DM Sans', sans-serif", fontSize: 22, fontWeight: '600', uppercase: true, color: sage, letterSpacing: 4
    }));

    const slotArea = count === 1 ? [170, 178, 860, 1180] : [108, 172, 984, 1218];
    items.push(...sigCalcSlotsInArea(slotArea[0], slotArea[1], slotArea[2], slotArea[3], count, 'grid', slotMaker));

    items.push(sigSticker(uid('stk'), 'Floral Divider', 'floral-divider', 390, 1435, 420, 44, { color: sageLight }));
    items.push(sigText(uid('txt'), 'Couple / Event', '{eventName}', 130, 1488, 940, 96, {
      fontFamily: "'Cormorant Garamond', serif", fontSize: 74, fontWeight: '600', italic: true, color: deep, letterSpacing: 1
    }));
    items.push(sigText(uid('txt'), 'Caption Note', '{note}', 180, 1592, 840, 48, {
      fontFamily: "'DM Sans', sans-serif", fontSize: 24, fontWeight: '500', color: sage, letterSpacing: 2
    }));

    return {
      bgType: 'solid', bgColor: beige, textureType: 'paper', textureOpacity: 0.25, items
    };
  }

  if (fmt === '4x6l') {
    items.push(sigShape(uid('card'), 'Botanical Sheet', 'rect', 36, 36, 1728, 1128, {
      fillColor: ivory, strokeColor: sage, strokeWidth: 3, radius: 14
    }));
    items.push(sigFrame(uid('frm'), 'Inner Border', 'double-hairline', 54, 54, 1692, 1092, {
      color: sage, secondaryColor: '#C5D3BE', strokeWidth: 2, radius: 10
    }));

    if (count === 1) {
      items.push(...sigCalcSlotsInArea(110, 110, 930, 980, 1, 'grid', slotMaker));
      items.push(sigSticker(uid('stk'), 'Olive Sprig', 'olive-branch', 1320, 210, 150, 150, { color: sage, opacity: 0.8 }));
      items.push(sigText(uid('txt'), 'Studio Kicker', 'KEEPSAKE ARCHIVE', 1100, 400, 580, 42, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 22, fontWeight: '600', uppercase: true, color: sage, letterSpacing: 4
      }));
      items.push(sigText(uid('txt'), 'Event Title', '{eventName}', 1085, 470, 610, 130, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 70, fontWeight: '600', italic: true, color: deep
      }));
      items.push(sigSticker(uid('stk'), 'Divider', 'floral-divider', 1210, 625, 360, 40, { color: sageLight }));
      items.push(sigText(uid('txt'), 'Event Date', '{date}', 1110, 690, 560, 54, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 26, fontWeight: '500', uppercase: true, color: sage, letterSpacing: 3
      }));
      items.push(sigText(uid('txt'), 'Footer Note', '{note}', 1110, 765, 560, 64, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 34, italic: true, color: '#536454'
      }));
    } else {
      items.push(...sigCalcSlotsInArea(96, 98, 1608, 825, count, count === 3 ? 'hstack' : 'grid', slotMaker));
      items.push(sigSticker(uid('stk'), 'Olive Left', 'olive-branch', 88, 970, 110, 110, { color: sage, opacity: 0.75 }));
      items.push(sigSticker(uid('stk'), 'Olive Right', 'olive-branch', 1602, 970, 110, 110, { color: sage, opacity: 0.75, rotation: 90 }));
      items.push(sigText(uid('txt'), 'Event Title', '{eventName}', 240, 962, 1320, 76, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 60, fontWeight: '600', italic: true, color: deep
      }));
      items.push(sigText(uid('txt'), 'Date & Note', '{date}  ·  {note}', 260, 1042, 1280, 44, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 22, fontWeight: '500', uppercase: true, color: sage, letterSpacing: 3
      }));
    }
    return { bgType: 'solid', bgColor: beige, textureType: 'paper', textureOpacity: 0.25, items };
  }

  if (fmt === '2x6') {
    for (let s = 0; s < 2; s++) {
      const ox = s * 600;
      const side = s === 0 ? 'L' : 'R';
      items.push(sigShape(uid('card'), `Strip ${side} Card`, 'rect', ox + 22, 22, 556, 1756, {
        fillColor: ivory, strokeColor: sage, strokeWidth: 2, radius: 10
      }));
      items.push(sigFrame(uid('frm'), `Strip ${side} Frame`, 'double-hairline', ox + 34, 34, 532, 1732, {
        color: sage, secondaryColor: '#C5D3BE', strokeWidth: 2, radius: 8
      }));
      items.push(sigSticker(uid('stk'), `Strip ${side} Branch`, 'olive-branch', ox + 46, 44, 62, 62, { color: sage, opacity: 0.75 }));
      items.push(sigSticker(uid('stk'), `Strip ${side} Branch R`, 'olive-branch', ox + 492, 44, 62, 62, { color: sage, opacity: 0.75, rotation: 90 }));
      items.push(sigText(uid('txt'), `Strip ${side} Tag`, 'GARDEN ARCHIVE', ox + 118, 56, 364, 38, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 16, fontWeight: '600', uppercase: true, color: sage, letterSpacing: 3
      }));

      const slotTop = count === 1 ? 200 : 122;
      const slotH = count === 1 ? 1140 : 1260;
      items.push(...sigCalcSlotsInArea(ox + 58, slotTop, 484, slotH, count, 'vstack', slotMaker));

      items.push(sigSticker(uid('stk'), `Strip ${side} Div`, 'floral-divider', ox + 150, 1435, 300, 32, { color: sageLight }));
      items.push(sigText(uid('txt'), `Strip ${side} Title`, '{eventName}', ox + 44, 1480, 512, 82, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 48, fontWeight: '600', italic: true, color: deep
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Date`, '{date}', ox + 44, 1572, 512, 42, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 19, fontWeight: '600', uppercase: true, color: sage, letterSpacing: 2.5
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Note`, '{note}', ox + 44, 1622, 512, 42, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 25, italic: true, color: '#536454'
      }));
    }
    return { bgType: 'solid', bgColor: beige, textureType: 'paper', textureOpacity: 0.25, items };
  }

  // receipt (576 x 1100)
  items.push(sigFrame(uid('frm'), 'Botanical Thermal Border', 'double-hairline', 18, 18, 540, 1064, {
    color: '#111111', secondaryColor: '#555555', strokeWidth: 2, radius: 6
  }));
  items.push(sigSticker(uid('stk'), 'Olive Header', 'olive-branch', 36, 30, 58, 58, { color: '#111111' }));
  items.push(sigSticker(uid('stk'), 'Olive Header R', 'olive-branch', 482, 30, 58, 58, { color: '#111111', rotation: 90 }));
  items.push(sigText(uid('txt'), 'Title', '{eventName}', 102, 32, 372, 48, {
    fontFamily: "'Cormorant Garamond', serif", fontSize: 38, fontWeight: '700', italic: true, color: '#111111'
  }));
  items.push(sigText(uid('txt'), 'Date', '{date}', 102, 84, 372, 28, {
    fontFamily: "'DM Sans', sans-serif", fontSize: 15, fontWeight: '600', uppercase: true, color: '#333333', letterSpacing: 2
  }));

  const rSlotY = count === 1 ? 185 : 124;
  const rSlotH = count === 1 ? 660 : 776;
  items.push(...sigCalcSlotsInArea(52, rSlotY, 472, rSlotH, count, 'vstack', slotMaker));

  items.push(sigSticker(uid('stk'), 'Divider', 'floral-divider', 158, 922, 260, 28, { color: '#111111' }));
  items.push(sigText(uid('txt'), 'Note', '{note}', 44, 962, 488, 48, {
    fontFamily: "'Cormorant Garamond', serif", fontSize: 24, italic: true, color: '#111111'
  }));
  items.push(sigText(uid('txt'), 'Mark', 'BOTANICAL ARCHIVE', 80, 1020, 416, 30, {
    fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: '600', uppercase: true, color: '#444444', letterSpacing: 3
  }));
  return { bgType: 'solid', bgColor: '#FFFFFF', textureType: 'none', textureOpacity: 0.2, items };
}

/* =========================================================
   COLLECTION 2: SOFT PICNIC
   (Gingham used ONLY as refined trim bands / corner accent,
    never as a plain full-canvas gingham wallpaper!)
   ========================================================= */

function buildSoftPicnic(fmt, count) {
  const id = sigId('soft_picnic', fmt, count);
  const cream = '#FFFDF7';
  const warmBeige = '#F4ECE0';
  const dustyPink = '#D89CA6';
  const lavender = '#9E8FB2';
  const sage = '#7A9477';
  const cocoa = '#4C3B40';
  const items = [];
  let n = 1;
  const uid = (p) => `${id}_${p}_${n++}`;

  const slotMaker = (x, y, w, h, pose, idx) => sigSlot(
    uid('slot'), `Picnic Photo ${pose}`, x, y, w, h, pose,
    {
      maskShape: 'rounded',
      radius: fmt === 'receipt' ? 12 : 24,
      borderWidth: fmt === 'receipt' ? 3 : 10,
      borderColor: fmt === 'receipt' ? '#111111' : '#FFFFFF',
      frameStyle: (count === 1 && fmt !== 'receipt') ? 'scallop-lace' : 'none',
      frameColor: fmt === 'receipt' ? '#111111' : dustyPink,
      frameSecondaryColor: lavender
    }
  );

  if (fmt === '4x6') {
    // Thin top & bottom gingham ribbon bands (< 10% total area) framing clean warm ivory mat
    items.push(sigPattern(uid('pat'), 'Top Gingham Trim', 'gingham', 0, 0, 1200, 88, {
      color: dustyPink, secondaryColor: cream, bgColor: '#FAF2F4', patternScale: 28, opacity: 0.88
    }));
    items.push(sigPattern(uid('pat'), 'Bottom Gingham Trim', 'gingham', 0, 1712, 1200, 88, {
      color: lavender, secondaryColor: cream, bgColor: '#F5F2F8', patternScale: 28, opacity: 0.88
    }));
    items.push(sigShape(uid('card'), 'Cream Card Center', 'rect', 54, 62, 1092, 1676, {
      fillColor: cream, strokeColor: sage, strokeWidth: 2.5, radius: 22
    }));
    items.push(sigFrame(uid('frm'), 'Scallop Lace Trim', 'scallop-lace', 76, 84, 1048, 1632, {
      color: dustyPink, secondaryColor: '#E8DFD1', strokeWidth: 2.5
    }));
    items.push(sigSticker(uid('stk'), 'Ribbon Header', 'picnic-ribbon', 545, 96, 110, 72, { color: lavender }));

    const area = count === 1 ? [170, 210, 860, 1080] : [118, 195, 964, 1175];
    items.push(...sigCalcSlotsInArea(area[0], area[1], area[2], area[3], count, 'grid', slotMaker));

    items.push(sigSticker(uid('stk'), 'Wildflower L', 'wildflower', 112, 1445, 92, 118, { color: dustyPink, rotation: -8 }));
    items.push(sigSticker(uid('stk'), 'Wildflower R', 'wildflower', 996, 1445, 92, 118, { color: sage, rotation: 8 }));
    items.push(sigText(uid('txt'), 'Picnic Title', '{eventName}', 215, 1418, 770, 86, {
      fontFamily: "'Playfair Display', serif", fontSize: 64, fontWeight: '700', italic: true, color: cocoa
    }));
    items.push(sigText(uid('txt'), 'Handwritten Note', '{note}', 215, 1514, 770, 54, {
      fontFamily: "'Caveat', cursive", fontSize: 40, fontWeight: '700', color: sage
    }));
    items.push(sigText(uid('txt'), 'Date Line', '{date}', 240, 1580, 720, 42, {
      fontFamily: "'DM Sans', sans-serif", fontSize: 21, fontWeight: '600', uppercase: true, color: lavender, letterSpacing: 3
    }));

    return { bgType: 'solid', bgColor: warmBeige, textureType: 'linen', textureOpacity: 0.2, items };
  }

  if (fmt === '4x6l') {
    items.push(sigPattern(uid('pat'), 'Top Gingham Ribbon', 'gingham', 0, 0, 1800, 68, {
      color: dustyPink, secondaryColor: cream, bgColor: '#FAF2F4', patternScale: 26, opacity: 0.85
    }));
    items.push(sigPattern(uid('pat'), 'Bottom Gingham Ribbon', 'gingham', 0, 1132, 1800, 68, {
      color: sage, secondaryColor: cream, bgColor: '#F3F7F2', patternScale: 26, opacity: 0.85
    }));
    items.push(sigShape(uid('card'), 'Cream Card', 'rect', 54, 48, 1692, 1104, {
      fillColor: cream, strokeColor: dustyPink, strokeWidth: 2.5, radius: 22
    }));
    items.push(sigFrame(uid('frm'), 'Scallop Lace', 'scallop-lace', 74, 68, 1652, 1064, {
      color: lavender, secondaryColor: '#EAE1D5', strokeWidth: 2
    }));

    if (count === 1) {
      items.push(...sigCalcSlotsInArea(116, 118, 920, 964, 1, 'grid', slotMaker));
      // Subtle gingham bookmark pocket badge on right column (small accent, not full background)
      items.push(sigPattern(uid('pat'), 'Corner Gingham Pocket', 'gingham', 1140, 180, 510, 130, {
        color: dustyPink, secondaryColor: cream, bgColor: '#FAF1F3', patternScale: 24, radius: 18, opacity: 0.82
      }));
      items.push(sigSticker(uid('stk'), 'Ribbon Bow', 'picnic-ribbon', 1340, 212, 110, 74, { color: cocoa }));
      items.push(sigText(uid('txt'), 'Title', '{eventName}', 1100, 390, 590, 128, {
        fontFamily: "'Playfair Display', serif", fontSize: 64, fontWeight: '700', italic: true, color: cocoa
      }));
      items.push(sigText(uid('txt'), 'Handwritten Note', '{note}', 1100, 540, 590, 82, {
        fontFamily: "'Caveat', cursive", fontSize: 42, fontWeight: '700', color: sage
      }));
      items.push(sigText(uid('txt'), 'Date Stamp', '{date}', 1130, 645, 530, 48, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 22, fontWeight: '600', uppercase: true, color: lavender, letterSpacing: 3
      }));
      items.push(sigSticker(uid('stk'), 'Wildflower Accent', 'wildflower', 1350, 760, 94, 120, { color: dustyPink }));
    } else {
      items.push(...sigCalcSlotsInArea(104, 108, 1592, 795, count, count === 3 ? 'hstack' : 'grid', slotMaker));
      items.push(sigSticker(uid('stk'), 'Ribbon Left', 'picnic-ribbon', 135, 955, 98, 66, { color: lavender }));
      items.push(sigSticker(uid('stk'), 'Flower Right', 'wildflower', 1575, 932, 86, 108, { color: sage }));
      items.push(sigText(uid('txt'), 'Event Title', '{eventName}', 290, 936, 1220, 78, {
        fontFamily: "'Playfair Display', serif", fontSize: 56, fontWeight: '700', italic: true, color: cocoa
      }));
      items.push(sigText(uid('txt'), 'Script Subtitle', '{note} · {date}', 290, 1020, 1220, 48, {
        fontFamily: "'Caveat', cursive", fontSize: 34, fontWeight: '700', color: sage
      }));
    }
    return { bgType: 'solid', bgColor: warmBeige, textureType: 'linen', textureOpacity: 0.2, items };
  }

  if (fmt === '2x6') {
    for (let s = 0; s < 2; s++) {
      const ox = s * 600;
      const side = s === 0 ? 'L' : 'R';
      items.push(sigPattern(uid('pat'), `Strip ${side} Top Gingham`, 'gingham', ox + 16, 16, 568, 70, {
        color: dustyPink, secondaryColor: cream, bgColor: '#FAF2F4', patternScale: 20, radius: 10, opacity: 0.86
      }));
      items.push(sigPattern(uid('pat'), `Strip ${side} Foot Gingham`, 'gingham', ox + 16, 1714, 568, 70, {
        color: lavender, secondaryColor: cream, bgColor: '#F5F2F8', patternScale: 20, radius: 10, opacity: 0.86
      }));
      items.push(sigShape(uid('card'), `Strip ${side} Card`, 'rect', ox + 28, 62, 544, 1676, {
        fillColor: cream, strokeColor: sage, strokeWidth: 2, radius: 14
      }));
      items.push(sigSticker(uid('stk'), `Strip ${side} Bow`, 'picnic-ribbon', ox + 258, 74, 84, 56, { color: dustyPink }));

      const sy = count === 1 ? 210 : 148;
      const sh = count === 1 ? 1120 : 1235;
      items.push(...sigCalcSlotsInArea(ox + 56, sy, 488, sh, count, 'vstack', slotMaker));

      items.push(sigSticker(uid('stk'), `Strip ${side} Flower`, 'wildflower', ox + 42, 1442, 56, 72, { color: sage, rotation: -8 }));
      items.push(sigSticker(uid('stk'), `Strip ${side} Flower R`, 'wildflower', ox + 502, 1442, 56, 72, { color: dustyPink, rotation: 8 }));
      items.push(sigText(uid('txt'), `Strip ${side} Title`, '{eventName}', ox + 106, 1434, 388, 76, {
        fontFamily: "'Playfair Display', serif", fontSize: 42, fontWeight: '700', italic: true, color: cocoa
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Note`, '{note}', ox + 48, 1522, 504, 48, {
        fontFamily: "'Caveat', cursive", fontSize: 32, fontWeight: '700', color: sage
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Date`, '{date}', ox + 48, 1582, 504, 38, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 18, fontWeight: '600', uppercase: true, color: lavender, letterSpacing: 2.5
      }));
    }
    return { bgType: 'solid', bgColor: warmBeige, textureType: 'linen', textureOpacity: 0.2, items };
  }

  // receipt (576 x 1100 — clean high-contrast monochrome gingham border trims only)
  items.push(sigPattern(uid('pat'), 'Top Gingham Trim', 'gingham', 14, 14, 548, 42, {
    color: '#222222', secondaryColor: '#FFFFFF', bgColor: '#FFFFFF', patternScale: 16, opacity: 0.65
  }));
  items.push(sigPattern(uid('pat'), 'Bottom Gingham Trim', 'gingham', 14, 1044, 548, 42, {
    color: '#222222', secondaryColor: '#FFFFFF', bgColor: '#FFFFFF', patternScale: 16, opacity: 0.65
  }));
  items.push(sigFrame(uid('frm'), 'Scallop Receipt Frame', 'scallop-lace', 20, 62, 536, 974, {
    color: '#111111', secondaryColor: '#555555', strokeWidth: 2
  }));
  items.push(sigSticker(uid('stk'), 'Ribbon', 'picnic-ribbon', 248, 70, 80, 46, { color: '#111111' }));

  const ry = count === 1 ? 185 : 124;
  const rh = count === 1 ? 650 : 756;
  items.push(...sigCalcSlotsInArea(54, ry, 468, rh, count, 'vstack', slotMaker));

  items.push(sigText(uid('txt'), 'Title', '{eventName}', 44, 902, 488, 52, {
    fontFamily: "'Playfair Display', serif", fontSize: 34, fontWeight: '700', italic: true, color: '#111111'
  }));
  items.push(sigText(uid('txt'), 'Note', '{note}', 44, 956, 488, 40, {
    fontFamily: "'Caveat', cursive", fontSize: 28, fontWeight: '700', color: '#111111'
  }));
  items.push(sigText(uid('txt'), 'Date', '{date}', 44, 996, 488, 28, {
    fontFamily: "'DM Sans', sans-serif", fontSize: 15, fontWeight: '600', uppercase: true, color: '#333333', letterSpacing: 2
  }));
  return { bgType: 'solid', bgColor: '#FFFFFF', textureType: 'none', textureOpacity: 0.2, items };
}

/* =========================================================
   COLLECTION 3: EDITORIAL BLACK & WHITE
   ========================================================= */

function buildEditorialBW(fmt, count) {
  const id = sigId('editorial_bw', fmt, count);
  const black = '#111111';
  const warmGray = '#6E6E6A';
  const galleryBg = '#FFFFFF';
  const paperTint = '#F2F1EE';
  const items = [];
  let n = 1;
  const uid = (p) => `${id}_${p}_${n++}`;

  const slotMaker = (x, y, w, h, pose) => sigSlot(
    uid('slot'), `Editorial Frame ${pose}`, x, y, w, h, pose,
    {
      maskShape: 'rect',
      radius: 0,
      borderWidth: fmt === 'receipt' ? 3 : 2,
      borderColor: black,
      frameStyle: 'none'
    }
  );

  if (fmt === '4x6') {
    items.push(sigFrame(uid('frm'), 'Gallery Mat Frame', 'double-hairline', 38, 38, 1124, 1724, {
      color: black, secondaryColor: warmGray, strokeWidth: 2.5, radius: 0
    }));
    items.push(sigText(uid('txt'), 'Issue Metadata', 'ISSUE NO. 01', 72, 68, 380, 34, {
      fontFamily: "'DM Sans', sans-serif", fontSize: 20, fontWeight: '700', uppercase: true, color: black, align: 'left', letterSpacing: 3
    }));
    items.push(sigText(uid('txt'), 'Date Metadata', '{date}', 740, 68, 388, 34, {
      fontFamily: "'DM Sans', sans-serif", fontSize: 20, fontWeight: '600', uppercase: true, color: warmGray, align: 'right', letterSpacing: 2.5
    }));
    items.push(sigText(uid('txt'), 'Editorial Headline', '{eventName}', 72, 108, 1056, 112, {
      fontFamily: "'Bodoni Moda', serif", fontSize: 82, fontWeight: '800', uppercase: true, color: black, align: 'center', letterSpacing: 3
    }));
    items.push(sigShape(uid('lin'), 'Top Rule', 'line', 72, 232, 1056, 8, { strokeColor: black, strokeWidth: 2.5 }));

    const area = count === 1 ? [118, 278, 964, 1210] : [78, 268, 1044, 1275];
    items.push(...sigCalcSlotsInArea(area[0], area[1], area[2], area[3], count, count === 3 ? 'vstack' : 'grid', slotMaker));

    items.push(sigShape(uid('lin'), 'Footer Rule', 'line', 72, 1588, 1056, 8, { strokeColor: black, strokeWidth: 2 }));
    items.push(sigText(uid('txt'), 'Studio Mark', '{studio}', 72, 1618, 500, 44, {
      fontFamily: "'DM Sans', sans-serif", fontSize: 21, fontWeight: '700', uppercase: true, color: black, align: 'left', letterSpacing: 3
    }));
    items.push(sigText(uid('txt'), 'Editorial Note', '{note}', 612, 1618, 516, 44, {
      fontFamily: "'Bodoni Moda', serif", fontSize: 26, italic: true, color: warmGray, align: 'right'
    }));

    return { bgType: 'solid', bgColor: galleryBg, textureType: 'none', textureOpacity: 0.2, items };
  }

  if (fmt === '4x6l') {
    items.push(sigFrame(uid('frm'), 'Swiss Mat Frame', 'corner-brackets', 44, 44, 1712, 1112, {
      color: black, secondaryColor: '#BDBBB5', strokeWidth: 3
    }));

    if (count === 1) {
      items.push(...sigCalcSlotsInArea(96, 96, 1030, 1008, 1, 'grid', slotMaker));
      items.push(sigText(uid('txt'), 'Issue Tag', 'MONOGRAPH · 01', 1180, 130, 520, 38, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 20, fontWeight: '700', uppercase: true, color: warmGray, align: 'left', letterSpacing: 3.5
      }));
      items.push(sigShape(uid('lin'), 'Accent Rule', 'line', 1180, 185, 520, 8, { strokeColor: black, strokeWidth: 3 }));
      items.push(sigText(uid('txt'), 'Headline', '{eventName}', 1180, 340, 520, 220, {
        fontFamily: "'Bodoni Moda', serif", fontSize: 78, fontWeight: '800', uppercase: true, color: black, align: 'left', letterSpacing: 2
      }));
      items.push(sigText(uid('txt'), 'Editorial Note', '{note}', 1180, 620, 520, 96, {
        fontFamily: "'Bodoni Moda', serif", fontSize: 32, italic: true, color: warmGray, align: 'left'
      }));
      items.push(sigShape(uid('lin'), 'Bottom Rule', 'line', 1180, 960, 520, 6, { strokeColor: black, strokeWidth: 2 }));
      items.push(sigText(uid('txt'), 'Date', '{date}', 1180, 985, 520, 44, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 21, fontWeight: '700', uppercase: true, color: black, align: 'left', letterSpacing: 3
      }));
    } else {
      items.push(...sigCalcSlotsInArea(84, 160, 1632, 875, count, count === 3 ? 'hstack' : 'grid', slotMaker));
      items.push(sigText(uid('txt'), 'Top Editorial Header', '{eventName}', 84, 58, 1140, 74, {
        fontFamily: "'Bodoni Moda', serif", fontSize: 58, fontWeight: '800', uppercase: true, color: black, align: 'left', letterSpacing: 2.5
      }));
      items.push(sigText(uid('txt'), 'Issue Right', 'ARCHIVE · {date}', 1240, 74, 476, 48, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 20, fontWeight: '700', uppercase: true, color: warmGray, align: 'right', letterSpacing: 3
      }));
      items.push(sigShape(uid('lin'), 'Header Rule', 'line', 84, 140, 1632, 6, { strokeColor: black, strokeWidth: 2.5 }));
      items.push(sigShape(uid('lin'), 'Footer Rule', 'line', 84, 1062, 1632, 6, { strokeColor: black, strokeWidth: 2 }));
      items.push(sigText(uid('txt'), 'Footer Caption', '{note}', 84, 1080, 1100, 44, {
        fontFamily: "'Bodoni Moda', serif", fontSize: 26, italic: true, color: warmGray, align: 'left'
      }));
      items.push(sigText(uid('txt'), 'Studio Tag', '{studio}', 1220, 1080, 496, 44, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 19, fontWeight: '700', uppercase: true, color: black, align: 'right', letterSpacing: 3
      }));
    }
    return { bgType: 'solid', bgColor: galleryBg, textureType: 'none', textureOpacity: 0.2, items };
  }

  if (fmt === '2x6') {
    for (let s = 0; s < 2; s++) {
      const ox = s * 600;
      const side = s === 0 ? 'L' : 'R';
      items.push(sigShape(uid('card'), `Strip ${side} Mat`, 'rect', ox + 20, 20, 560, 1760, {
        fillColor: '#FFFFFF', strokeColor: black, strokeWidth: 2.5
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Top Tag`, 'EDITION NO. 01', ox + 42, 42, 240, 32, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 15, fontWeight: '700', uppercase: true, color: warmGray, align: 'left', letterSpacing: 2.5
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Date`, '{date}', ox + 312, 42, 246, 32, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 15, fontWeight: '700', uppercase: true, color: warmGray, align: 'right', letterSpacing: 2
      }));
      items.push(sigShape(uid('lin'), `Strip ${side} Rule T`, 'line', ox + 42, 82, 516, 6, { strokeColor: black, strokeWidth: 2 }));

      const sy = count === 1 ? 180 : 108;
      const sh = count === 1 ? 1170 : 1310;
      items.push(...sigCalcSlotsInArea(ox + 44, sy, 512, sh, count, 'vstack', slotMaker));

      items.push(sigShape(uid('lin'), `Strip ${side} Rule B`, 'line', ox + 42, 1456, 516, 6, { strokeColor: black, strokeWidth: 2 }));
      items.push(sigText(uid('txt'), `Strip ${side} Title`, '{eventName}', ox + 42, 1478, 516, 92, {
        fontFamily: "'Bodoni Moda', serif", fontSize: 48, fontWeight: '800', uppercase: true, color: black, letterSpacing: 2
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Note`, '{note}', ox + 42, 1582, 516, 46, {
        fontFamily: "'Bodoni Moda', serif", fontSize: 25, italic: true, color: warmGray
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Studio`, '{studio}', ox + 42, 1656, 516, 36, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 16, fontWeight: '700', uppercase: true, color: black, letterSpacing: 3
      }));
    }
    return { bgType: 'solid', bgColor: paperTint, textureType: 'none', textureOpacity: 0.2, items };
  }

  // receipt (576 x 1100)
  items.push(sigShape(uid('card'), 'Black Top Header', 'rect', 18, 18, 540, 88, { fillColor: black, strokeColor: black, strokeWidth: 0 }));
  items.push(sigText(uid('txt'), 'Masthead', '{eventName}', 30, 22, 516, 44, {
    fontFamily: "'Bodoni Moda', serif", fontSize: 36, fontWeight: '800', uppercase: true, color: '#FFFFFF', letterSpacing: 2
  }));
  items.push(sigText(uid('txt'), 'Subhead', 'EDITORIAL ARCHIVE · {date}', 30, 70, 516, 28, {
    fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: '600', uppercase: true, color: '#FFFFFF', letterSpacing: 2.5
  }));

  const ry = count === 1 ? 175 : 124;
  const rh = count === 1 ? 680 : 810;
  items.push(...sigCalcSlotsInArea(42, ry, 492, rh, count, 'vstack', slotMaker));

  items.push(sigShape(uid('lin'), 'Footer Line', 'line', 24, 954, 528, 6, { strokeColor: black, strokeWidth: 2 }));
  items.push(sigText(uid('txt'), 'Note', '{note}', 32, 970, 512, 44, {
    fontFamily: "'Bodoni Moda', serif", fontSize: 24, italic: true, color: black
  }));
  items.push(sigText(uid('txt'), 'Issue Foot', 'ISSUE 01 · {studio}', 32, 1026, 512, 34, {
    fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: '700', uppercase: true, color: '#333333', letterSpacing: 3
  }));
  return { bgType: 'solid', bgColor: '#FFFFFF', textureType: 'none', textureOpacity: 0.2, items };
}

/* =========================================================
   COLLECTION 4: SEOUL FOUR CUT (KOREAN SELF-PHOTO STUDIO)
   ========================================================= */

function buildSeoulFourCut(fmt, count) {
  const id = sigId('seoul_four_cut', fmt, count);
  const bg = '#FAF9F6';
  const ink = '#191918';
  const muted = '#807D77';
  const items = [];
  let n = 1;
  const uid = (p) => `${id}_${p}_${n++}`;

  const slotMaker = (x, y, w, h, pose) => sigSlot(
    uid('slot'), `Seoul Cut ${String(pose).padStart(2, '0')}`, x, y, w, h, pose,
    {
      maskShape: 'rect',
      radius: 4,
      borderWidth: fmt === 'receipt' ? 3 : 2,
      borderColor: '#E5E3DD',
      frameStyle: 'none'
    }
  );

  if (fmt === '4x6') {
    items.push(sigShape(uid('card'), 'Studio Mat', 'rect', 36, 36, 1128, 1728, {
      fillColor: '#FFFFFF', strokeColor: '#E2E0DA', strokeWidth: 2
    }));

    if (count === 4) {
      // Authentic Korean 4-cut left column + right studio typography sidebar
      const sx = 92, sw = 684, sh = 352, gap = 22, topY = 98;
      for (let i = 0; i < 4; i++) {
        const py = topY + i * (sh + gap);
        items.push(slotMaker(sx, py, sw, sh, i + 1));
        items.push(sigText(uid('idx'), `Cut 0${i + 1}`, `0${i + 1}`, sx + sw + 18, py + 8, 48, 36, {
          fontFamily: "'Poppins', sans-serif", fontSize: 22, fontWeight: '600', color: muted, align: 'left', letterSpacing: 1
        }));
      }
      items.push(sigSticker(uid('stk'), 'Seoul Studio Mark', 'seoul-badge', 900, 200, 180, 140, { color: ink }));
      items.push(sigText(uid('txt'), 'Korean Studio Vertical', 'SEOUL SELF STUDIO', 920, 400, 140, 480, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 24, fontWeight: '700', uppercase: true, color: muted, textMode: 'vertical', letterSpacing: 4
      }));
      items.push(sigText(uid('txt'), 'Event Title', '{eventName}', 856, 960, 268, 200, {
        fontFamily: "'Poppins', sans-serif", fontSize: 38, fontWeight: '700', uppercase: true, color: ink, align: 'center', letterSpacing: 1
      }));
      items.push(sigText(uid('txt'), 'Date', '{date}', 856, 1430, 268, 48, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 22, fontWeight: '600', uppercase: true, color: muted, letterSpacing: 2
      }));
    } else {
      items.push(sigSticker(uid('stk'), 'Seoul Badge', 'seoul-badge', 84, 72, 92, 70, { color: ink }));
      items.push(sigText(uid('txt'), 'Studio Brand', 'SEOUL FOUR CUT', 192, 82, 540, 48, {
        fontFamily: "'Poppins', sans-serif", fontSize: 26, fontWeight: '700', uppercase: true, color: ink, align: 'left', letterSpacing: 3
      }));
      items.push(sigText(uid('txt'), 'Cut Count Badge', `0${count} CUTS`, 860, 82, 250, 48, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 21, fontWeight: '700', uppercase: true, color: muted, align: 'right', letterSpacing: 3
      }));
      const area = count === 1 ? [130, 185, 940, 1210] : [88, 176, 1024, 1280];
      items.push(...sigCalcSlotsInArea(area[0], area[1], area[2], area[3], count, count === 3 ? 'vstack' : 'grid', slotMaker));
      items.push(sigText(uid('txt'), 'Event Name', '{eventName}', 90, 1500, 1020, 82, {
        fontFamily: "'Poppins', sans-serif", fontSize: 54, fontWeight: '700', uppercase: true, color: ink, letterSpacing: 2
      }));
      items.push(sigText(uid('txt'), 'Date & Note', '{date} · {note}', 90, 1592, 1020, 48, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 23, fontWeight: '500', uppercase: true, color: muted, letterSpacing: 2.5
      }));
    }
    return { bgType: 'solid', bgColor: bg, textureType: 'none', textureOpacity: 0.15, items };
  }

  if (fmt === '4x6l') {
    items.push(sigShape(uid('card'), 'Studio White Sheet', 'rect', 36, 36, 1728, 1128, {
      fillColor: '#FFFFFF', strokeColor: '#E2E0DA', strokeWidth: 2
    }));

    if (count === 4) {
      // 4 crisp Korean portrait cuts side by side
      const sx = 86, sy = 156, sw = 384, sh = 820, gap = 30;
      for (let i = 0; i < 4; i++) {
        const cx = sx + i * (sw + gap);
        items.push(slotMaker(cx, sy, sw, sh, i + 1));
        items.push(sigText(uid('idx'), `Index 0${i + 1}`, `0${i + 1}`, cx + 4, sy - 42, 80, 32, {
          fontFamily: "'DM Sans', sans-serif", fontSize: 18, fontWeight: '700', color: muted, align: 'left', letterSpacing: 2
        }));
      }
      items.push(sigSticker(uid('stk'), 'Seoul Mark', 'seoul-badge', 86, 1018, 96, 70, { color: ink }));
      items.push(sigText(uid('txt'), 'Title', '{eventName}', 204, 1012, 920, 74, {
        fontFamily: "'Poppins', sans-serif", fontSize: 48, fontWeight: '700', uppercase: true, color: ink, align: 'left', letterSpacing: 2
      }));
      items.push(sigText(uid('txt'), 'Date', '{date} · SEOUL CUT', 1140, 1028, 574, 46, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 21, fontWeight: '600', uppercase: true, color: muted, align: 'right', letterSpacing: 2.5
      }));
    } else if (count === 1) {
      items.push(...sigCalcSlotsInArea(92, 92, 1020, 1016, 1, 'grid', slotMaker));
      items.push(sigSticker(uid('stk'), 'Seoul Badge', 'seoul-badge', 1330, 210, 160, 120, { color: ink }));
      items.push(sigText(uid('txt'), 'Studio Tag', 'SEOUL SELF-PHOTO BOOTH', 1150, 360, 520, 44, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 21, fontWeight: '700', uppercase: true, color: muted, letterSpacing: 3
      }));
      items.push(sigText(uid('txt'), 'Event Title', '{eventName}', 1140, 450, 540, 140, {
        fontFamily: "'Poppins', sans-serif", fontSize: 64, fontWeight: '700', uppercase: true, color: ink, letterSpacing: 1
      }));
      items.push(sigText(uid('txt'), 'Date', '{date}', 1140, 620, 540, 52, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 24, fontWeight: '600', uppercase: true, color: muted, letterSpacing: 3
      }));
      items.push(sigText(uid('txt'), 'Note', '{note}', 1140, 700, 540, 56, {
        fontFamily: "'Poppins', sans-serif", fontSize: 26, color: muted
      }));
    } else {
      items.push(...sigCalcSlotsInArea(88, 128, 1624, 845, count, count === 3 ? 'hstack' : 'grid', slotMaker));
      items.push(sigSticker(uid('stk'), 'Seoul Badge', 'seoul-badge', 88, 1012, 92, 68, { color: ink }));
      items.push(sigText(uid('txt'), 'Title', '{eventName}', 204, 1006, 980, 74, {
        fontFamily: "'Poppins', sans-serif", fontSize: 48, fontWeight: '700', uppercase: true, color: ink, align: 'left', letterSpacing: 2
      }));
      items.push(sigText(uid('txt'), 'Date', '{date}', 1200, 1020, 512, 48, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 22, fontWeight: '600', uppercase: true, color: muted, align: 'right', letterSpacing: 2.5
      }));
    }
    return { bgType: 'solid', bgColor: bg, textureType: 'none', textureOpacity: 0.15, items };
  }

  if (fmt === '2x6') {
    for (let s = 0; s < 2; s++) {
      const ox = s * 600;
      const side = s === 0 ? 'L' : 'R';
      items.push(sigShape(uid('card'), `Strip ${side} Card`, 'rect', ox + 20, 20, 560, 1760, {
        fillColor: '#FFFFFF', strokeColor: '#E2E0DA', strokeWidth: 2
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Studio`, 'SEOUL STUDIO', ox + 46, 36, 300, 32, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 15, fontWeight: '700', uppercase: true, color: ink, align: 'left', letterSpacing: 3
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Count`, `0${count}-CUT`, ox + 360, 36, 194, 32, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 15, fontWeight: '700', uppercase: true, color: muted, align: 'right', letterSpacing: 2.5
      }));

      const sy = count === 1 ? 185 : 86;
      const sh = count === 1 ? 1190 : 1390;
      items.push(...sigCalcSlotsInArea(ox + 48, sy, 504, sh, count, 'vstack', slotMaker));

      items.push(sigSticker(uid('stk'), `Strip ${side} Mark`, 'seoul-badge', ox + 48, 1528, 76, 56, { color: ink }));
      items.push(sigText(uid('txt'), `Strip ${side} Title`, '{eventName}', ox + 136, 1520, 418, 66, {
        fontFamily: "'Poppins', sans-serif", fontSize: 38, fontWeight: '700', uppercase: true, color: ink, align: 'left', letterSpacing: 1
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Date`, '{date}', ox + 48, 1608, 504, 36, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 18, fontWeight: '600', uppercase: true, color: muted, align: 'left', letterSpacing: 2.5
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Note`, '{note}', ox + 48, 1656, 504, 36, {
        fontFamily: "'DM Sans', sans-serif", fontSize: 18, color: muted, align: 'left'
      }));
    }
    return { bgType: 'solid', bgColor: bg, textureType: 'none', textureOpacity: 0.15, items };
  }

  // receipt (576 x 1100)
  items.push(sigSticker(uid('stk'), 'Seoul Badge', 'seoul-badge', 36, 28, 68, 52, { color: '#111111' }));
  items.push(sigText(uid('txt'), 'Title', '{eventName}', 114, 26, 326, 56, {
    fontFamily: "'Poppins', sans-serif", fontSize: 30, fontWeight: '700', uppercase: true, color: '#111111', align: 'left', letterSpacing: 1
  }));
  items.push(sigText(uid('txt'), 'Cut Tag', `0${count} CUT`, 448, 34, 96, 36, {
    fontFamily: "'DM Sans', sans-serif", fontSize: 15, fontWeight: '700', uppercase: true, color: '#111111', align: 'right', letterSpacing: 1.5
  }));
  items.push(sigShape(uid('lin'), 'Header Rule', 'line', 32, 92, 512, 6, { strokeColor: '#111111', strokeWidth: 2 }));

  const ry = count === 1 ? 168 : 112;
  const rh = count === 1 ? 660 : 816;
  items.push(...sigCalcSlotsInArea(48, ry, 480, rh, count, 'vstack', slotMaker));

  items.push(sigShape(uid('lin'), 'Footer Rule', 'line', 32, 948, 512, 6, { strokeColor: '#111111', strokeWidth: 2 }));
  items.push(sigText(uid('txt'), 'Date', '{date} · SEOUL STUDIO', 36, 968, 504, 34, {
    fontFamily: "'DM Sans', sans-serif", fontSize: 16, fontWeight: '700', uppercase: true, color: '#111111', letterSpacing: 2.5
  }));
  items.push(sigText(uid('txt'), 'Note', '{note}', 36, 1006, 504, 42, {
    fontFamily: "'Poppins', sans-serif", fontSize: 20, color: '#333333'
  }));
  return { bgType: 'solid', bgColor: '#FFFFFF', textureType: 'none', textureOpacity: 0.1, items };
}

/* =========================================================
   COLLECTION 5: CHAMPAGNE WEDDING
   ========================================================= */

function buildChampagneWedding(fmt, count) {
  const id = sigId('champagne_wedding', fmt, count);
  const ivory = '#FDFBF6';
  const champagne = '#F6EFE2';
  const gold = '#B6965D';
  const deepGold = '#8C7245';
  const charcoal = '#3A3229';
  const items = [];
  let n = 1;
  const uid = (p) => `${id}_${p}_${n++}`;

  const slotMaker = (x, y, w, h, pose) => sigSlot(
    uid('slot'), `Wedding Photo ${pose}`, x, y, w, h, pose,
    {
      maskShape: (count === 1 && fmt !== 'receipt') ? 'arch' : 'rounded',
      radius: fmt === 'receipt' ? 6 : 8,
      borderWidth: fmt === 'receipt' ? 3 : ((count === 1 && fmt !== 'receipt') ? 10 : 8),
      borderColor: fmt === 'receipt' ? '#111111' : '#FFFFFF',
      frameStyle: (count === 1 && fmt !== 'receipt') ? 'none' : 'double-hairline',
      frameColor: fmt === 'receipt' ? '#111111' : gold,
      frameSecondaryColor: fmt === 'receipt' ? '#555555' : '#E5D5B8'
    }
  );

  if (fmt === '4x6') {
    items.push(sigShape(uid('card'), 'Ivory Inner Sheet', 'rect', 42, 42, 1116, 1716, {
      fillColor: ivory, strokeColor: gold, strokeWidth: 2.5, radius: 10
    }));
    items.push(sigFrame(uid('frm'), 'Champagne Hairline', 'double-hairline', 62, 62, 1076, 1676, {
      color: gold, secondaryColor: '#E5D5B8', strokeWidth: 2, radius: 6
    }));
    items.push(sigSticker(uid('stk'), 'Wedding Crest', 'wedding-crest', 540, 82, 120, 110, { color: gold }));

    const slotArea = count === 1 ? [168, 220, 864, 1090] : [112, 212, 976, 1175];
    items.push(...sigCalcSlotsInArea(slotArea[0], slotArea[1], slotArea[2], slotArea[3], count, 'grid', slotMaker));

    items.push(sigSticker(uid('stk'), 'Ornamental Divider', 'floral-divider', 380, 1425, 440, 42, { color: gold }));
    items.push(sigText(uid('txt'), 'Couple Names', '{eventName}', 110, 1476, 980, 102, {
      fontFamily: "'Cormorant Garamond', serif", fontSize: 78, fontWeight: '600', italic: true, color: charcoal, letterSpacing: 1
    }));
    items.push(sigText(uid('txt'), 'Wedding Date', '{date}', 160, 1580, 880, 46, {
      fontFamily: "'Cinzel', serif", fontSize: 23, fontWeight: '600', uppercase: true, color: deepGold, letterSpacing: 4
    }));
    items.push(sigText(uid('txt'), 'Wedding Subtitle', '{note}', 160, 1632, 880, 46, {
      fontFamily: "'Cormorant Garamond', serif", fontSize: 28, italic: true, color: '#6E5E4B'
    }));

    return { bgType: 'gradient', bgColor: champagne, bgColor2: '#EAE0CE', bgGradientAngle: 145, textureType: 'paper', textureOpacity: 0.22, items };
  }

  if (fmt === '4x6l') {
    items.push(sigShape(uid('card'), 'Ivory Inner Sheet', 'rect', 40, 40, 1720, 1120, {
      fillColor: ivory, strokeColor: gold, strokeWidth: 2.5, radius: 10
    }));
    items.push(sigFrame(uid('frm'), 'Champagne Hairline', 'double-hairline', 58, 58, 1684, 1084, {
      color: gold, secondaryColor: '#E5D5B8', strokeWidth: 2, radius: 6
    }));

    if (count === 1) {
      items.push(...sigCalcSlotsInArea(110, 110, 920, 980, 1, 'grid', slotMaker));
      items.push(sigSticker(uid('stk'), 'Wedding Crest', 'wedding-crest', 1320, 210, 140, 130, { color: gold }));
      items.push(sigText(uid('txt'), 'Kicker', 'CELEBRATING', 1100, 365, 580, 42, {
        fontFamily: "'Cinzel', serif", fontSize: 20, fontWeight: '600', uppercase: true, color: deepGold, letterSpacing: 4.5
      }));
      items.push(sigText(uid('txt'), 'Couple Names', '{eventName}', 1085, 430, 610, 148, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 74, fontWeight: '600', italic: true, color: charcoal
      }));
      items.push(sigSticker(uid('stk'), 'Divider', 'floral-divider', 1200, 600, 380, 40, { color: gold }));
      items.push(sigText(uid('txt'), 'Date', '{date}', 1100, 665, 580, 50, {
        fontFamily: "'Cinzel', serif", fontSize: 23, fontWeight: '600', uppercase: true, color: deepGold, letterSpacing: 3.5
      }));
      items.push(sigText(uid('txt'), 'Subtitle', '{note}', 1100, 735, 580, 64, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 32, italic: true, color: '#6E5E4B'
      }));
    } else {
      items.push(...sigCalcSlotsInArea(96, 98, 1608, 820, count, count === 3 ? 'hstack' : 'grid', slotMaker));
      items.push(sigSticker(uid('stk'), 'Crest L', 'wedding-crest', 130, 958, 92, 86, { color: gold }));
      items.push(sigSticker(uid('stk'), 'Crest R', 'wedding-crest', 1578, 958, 92, 86, { color: gold }));
      items.push(sigText(uid('txt'), 'Couple Names', '{eventName}', 260, 948, 1280, 80, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 64, fontWeight: '600', italic: true, color: charcoal
      }));
      items.push(sigText(uid('txt'), 'Date & Note', '{date}  ·  {note}', 260, 1034, 1280, 44, {
        fontFamily: "'Cinzel', serif", fontSize: 20, fontWeight: '600', uppercase: true, color: deepGold, letterSpacing: 3.5
      }));
    }
    return { bgType: 'gradient', bgColor: champagne, bgColor2: '#EAE0CE', bgGradientAngle: 145, textureType: 'paper', textureOpacity: 0.22, items };
  }

  if (fmt === '2x6') {
    for (let s = 0; s < 2; s++) {
      const ox = s * 600;
      const side = s === 0 ? 'L' : 'R';
      items.push(sigShape(uid('card'), `Strip ${side} Card`, 'rect', ox + 22, 22, 556, 1756, {
        fillColor: ivory, strokeColor: gold, strokeWidth: 2, radius: 8
      }));
      items.push(sigFrame(uid('frm'), `Strip ${side} Frame`, 'double-hairline', ox + 34, 34, 532, 1732, {
        color: gold, secondaryColor: '#E5D5B8', strokeWidth: 1.5, radius: 6
      }));
      items.push(sigSticker(uid('stk'), `Strip ${side} Crest`, 'wedding-crest', ox + 258, 46, 84, 76, { color: gold }));

      const sy = count === 1 ? 195 : 138;
      const sh = count === 1 ? 1135 : 1245;
      items.push(...sigCalcSlotsInArea(ox + 58, sy, 484, sh, count, 'vstack', slotMaker));

      items.push(sigSticker(uid('stk'), `Strip ${side} Div`, 'floral-divider', ox + 150, 1425, 300, 32, { color: gold }));
      items.push(sigText(uid('txt'), `Strip ${side} Couple`, '{eventName}', ox + 44, 1472, 512, 82, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 48, fontWeight: '600', italic: true, color: charcoal
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Date`, '{date}', ox + 44, 1564, 512, 40, {
        fontFamily: "'Cinzel', serif", fontSize: 18, fontWeight: '600', uppercase: true, color: deepGold, letterSpacing: 2.5
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Note`, '{note}', ox + 44, 1612, 512, 44, {
        fontFamily: "'Cormorant Garamond', serif", fontSize: 25, italic: true, color: '#6E5E4B'
      }));
    }
    return { bgType: 'gradient', bgColor: champagne, bgColor2: '#EAE0CE', bgGradientAngle: 145, textureType: 'paper', textureOpacity: 0.22, items };
  }

  // receipt (576 x 1100)
  items.push(sigFrame(uid('frm'), 'Wedding Double Rule', 'double-hairline', 18, 18, 540, 1064, {
    color: '#111111', secondaryColor: '#666666', strokeWidth: 2, radius: 4
  }));
  items.push(sigSticker(uid('stk'), 'Crest', 'wedding-crest', 256, 22, 64, 56, { color: '#111111' }));
  items.push(sigText(uid('txt'), 'Title', '{eventName}', 42, 84, 492, 46, {
    fontFamily: "'Cormorant Garamond', serif", fontSize: 34, fontWeight: '700', italic: true, color: '#111111'
  }));

  const ry = count === 1 ? 186 : 138;
  const rh = count === 1 ? 650 : 756;
  items.push(...sigCalcSlotsInArea(52, ry, 472, rh, count, 'vstack', slotMaker));

  items.push(sigSticker(uid('stk'), 'Divider', 'floral-divider', 158, 916, 260, 28, { color: '#111111' }));
  items.push(sigText(uid('txt'), 'Date', '{date}', 44, 954, 488, 36, {
    fontFamily: "'Cinzel', serif", fontSize: 16, fontWeight: '600', uppercase: true, color: '#111111', letterSpacing: 2.5
  }));
  items.push(sigText(uid('txt'), 'Note', '{note}', 44, 996, 488, 44, {
    fontFamily: "'Cormorant Garamond', serif", fontSize: 24, italic: true, color: '#222222'
  }));
  return { bgType: 'solid', bgColor: '#FFFFFF', textureType: 'none', textureOpacity: 0.1, items };
}

/* =========================================================
   COLLECTION 6: 35MM FILM
   (Dark analog film edges & sprocket rails + amber frame numbers;
    slotFilter: 'none' keeps user photos crisp!)
   ========================================================= */

function build35mmFilm(fmt, count) {
  const id = sigId('film_35mm', fmt, count);
  const darkFilm = '#1A1917';
  const railDark = '#11100F';
  const amber = '#C89B54';
  const creamInk = '#EDE5D5';
  const items = [];
  let n = 1;
  const uid = (p) => `${id}_${p}_${n++}`;

  const slotMaker = (x, y, w, h, pose, idx) => sigSlot(
    uid('slot'), `Film Frame ${pose}A`, x, y, w, h, pose,
    {
      maskShape: 'rect',
      radius: 4,
      borderWidth: fmt === 'receipt' ? 3 : 4,
      borderColor: fmt === 'receipt' ? '#111111' : '#2C2A27',
      frameStyle: 'none',
      slotFilter: 'none'
    }
  );

  if (fmt === '4x6') {
    // Vertical left & right perforated 35mm sprocket rails on 4R sheet
    items.push(sigFrame(uid('frm'), '35mm Film Sprockets', 'film-border', 112, 80, 976, 1520, {
      color: railDark, secondaryColor: creamInk, strokeWidth: 4
    }));
    items.push(sigText(uid('txt'), 'Film Stock Top', '35MM · ISO 400 · MEMORY TAB', 140, 28, 920, 42, {
      fontFamily: "'Courier Prime', monospace", fontSize: 21, fontWeight: '700', uppercase: true, color: amber, letterSpacing: 3
    }));

    const area = count === 1 ? [146, 148, 908, 1300] : [146, 128, 908, 1340];
    const slots = sigCalcSlotsInArea(area[0], area[1], area[2], area[3], count, count === 4 ? 'vstack' : (count === 3 ? 'vstack' : 'grid'), slotMaker);
    items.push(...slots);

    items.push(sigText(uid('txt'), 'Frame Stamps', Array.from({ length: count }, (_, i) => `${11 + i}A`).join('   ·   '), 140, 1495, 920, 36, {
      fontFamily: "'Courier Prime', monospace", fontSize: 20, fontWeight: '700', uppercase: true, color: amber, letterSpacing: 3
    }));
    items.push(sigText(uid('txt'), 'Event Caption', '{eventName}', 120, 1612, 960, 72, {
      fontFamily: "'Space Grotesk', sans-serif", fontSize: 48, fontWeight: '700', uppercase: true, color: creamInk, letterSpacing: 3
    }));
    items.push(sigText(uid('txt'), 'Date Stamp', "'{date}'  ·  {note}", 120, 1690, 960, 44, {
      fontFamily: "'Courier Prime', monospace", fontSize: 22, fontWeight: '700', uppercase: true, color: amber, letterSpacing: 2
    }));

    return { bgType: 'solid', bgColor: darkFilm, textureType: 'grain', textureOpacity: 0.2, items };
  }

  if (fmt === '4x6l') {
    // Horizontal sprocket bands top & bottom like genuine 35mm cinema strip
    items.push(sigSticker(uid('stk'), 'Top Sprockets', 'film-sprocket-bar', 48, 36, 1704, 62, { color: railDark }));
    items.push(sigSticker(uid('stk'), 'Bot Sprockets', 'film-sprocket-bar', 48, 1102, 1704, 62, { color: railDark }));
    items.push(sigText(uid('txt'), 'Film Code Top', '35MM COLOR NEGATIVE · 400 · {eventName}', 86, 112, 1140, 38, {
      fontFamily: "'Courier Prime', monospace", fontSize: 21, fontWeight: '700', uppercase: true, color: amber, align: 'left', letterSpacing: 2.5
    }));
    items.push(sigText(uid('txt'), 'Date Stamp', '{date}', 1240, 112, 474, 38, {
      fontFamily: "'Courier Prime', monospace", fontSize: 21, fontWeight: '700', uppercase: true, color: amber, align: 'right', letterSpacing: 2
    }));

    if (count === 4) {
      items.push(...sigCalcSlotsInArea(86, 178, 1628, 795, 4, 'hstack', slotMaker));
    } else if (count === 1) {
      items.push(...sigCalcSlotsInArea(110, 178, 1020, 795, 1, 'grid', slotMaker));
      items.push(sigText(uid('txt'), 'Title Block', '{eventName}', 1180, 410, 520, 140, {
        fontFamily: "'Space Grotesk', sans-serif", fontSize: 56, fontWeight: '700', uppercase: true, color: creamInk, align: 'left', letterSpacing: 2
      }));
      items.push(sigText(uid('txt'), 'Frame Tag', 'FRAME 01A · ISO 400', 1180, 565, 520, 44, {
        fontFamily: "'Courier Prime', monospace", fontSize: 21, fontWeight: '700', color: amber, align: 'left', letterSpacing: 2.5
      }));
      items.push(sigText(uid('txt'), 'Note Stamp', '{note}', 1180, 625, 520, 60, {
        fontFamily: "'Courier Prime', monospace", fontSize: 24, color: creamInk, align: 'left'
      }));
    } else {
      items.push(...sigCalcSlotsInArea(86, 178, 1628, 795, count, count === 3 ? 'hstack' : 'grid', slotMaker));
    }

    items.push(sigText(uid('txt'), 'Frame Numbers', Array.from({ length: count }, (_, i) => `◀ ${11 + i}A`).join('     '), 86, 1002, 1030, 42, {
      fontFamily: "'Courier Prime', monospace", fontSize: 21, fontWeight: '700', color: amber, align: 'left', letterSpacing: 3
    }));
    items.push(sigText(uid('txt'), 'Note Right', '{note}', 1150, 1002, 564, 42, {
      fontFamily: "'Courier Prime', monospace", fontSize: 20, color: creamInk, align: 'right'
    }));

    return { bgType: 'solid', bgColor: darkFilm, textureType: 'grain', textureOpacity: 0.2, items };
  }

  if (fmt === '2x6') {
    for (let s = 0; s < 2; s++) {
      const ox = s * 600;
      const side = s === 0 ? 'L' : 'R';
      items.push(sigFrame(uid('frm'), `Strip ${side} Film Rails`, 'film-border', ox + 64, 110, 472, 1340, {
        color: railDark, secondaryColor: creamInk, strokeWidth: 3
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Film Code`, '35MM · ISO 400', ox + 40, 42, 520, 42, {
        fontFamily: "'Courier Prime', monospace", fontSize: 18, fontWeight: '700', uppercase: true, color: amber, letterSpacing: 3
      }));

      const sy = count === 1 ? 195 : 124;
      const sh = count === 1 ? 1185 : 1310;
      items.push(...sigCalcSlotsInArea(ox + 82, sy, 436, sh, count, 'vstack', slotMaker));

      items.push(sigText(uid('txt'), `Strip ${side} Frames`, Array.from({ length: count }, (_, i) => `${11 + i}A`).join(' · '), ox + 40, 1468, 520, 36, {
        fontFamily: "'Courier Prime', monospace", fontSize: 17, fontWeight: '700', color: amber, letterSpacing: 2.5
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Title`, '{eventName}', ox + 40, 1520, 520, 74, {
        fontFamily: "'Space Grotesk', sans-serif", fontSize: 38, fontWeight: '700', uppercase: true, color: creamInk, letterSpacing: 2
      }));
      items.push(sigText(uid('txt'), `Strip ${side} Date`, "'{date}' · {note}", ox + 40, 1608, 520, 46, {
        fontFamily: "'Courier Prime', monospace", fontSize: 18, color: amber
      }));
    }
    return { bgType: 'solid', bgColor: darkFilm, textureType: 'grain', textureOpacity: 0.2, items };
  }

  // receipt (576 x 1100 — thermal high-contrast crisp white ground with dark 35mm sprocket side bars)
  items.push(sigSticker(uid('stk'), 'Top Sprockets', 'film-sprocket-bar', 18, 16, 540, 40, { color: '#111111' }));
  items.push(sigSticker(uid('stk'), 'Bot Sprockets', 'film-sprocket-bar', 18, 1044, 540, 40, { color: '#111111' }));
  items.push(sigText(uid('txt'), 'Header Code', '35MM · 400  |  {eventName}', 24, 68, 528, 40, {
    fontFamily: "'Courier Prime', monospace", fontSize: 19, fontWeight: '700', uppercase: true, color: '#111111', letterSpacing: 1.5
  }));

  const ry = count === 1 ? 168 : 118;
  const rh = count === 1 ? 660 : 795;
  items.push(sigFrame(uid('frm'), '35mm Thermal Rails', 'film-border', 62, ry - 6, 452, rh + 12, {
    color: '#111111', secondaryColor: '#FFFFFF', strokeWidth: 2
  }));
  items.push(...sigCalcSlotsInArea(72, ry, 432, rh, count, 'vstack', slotMaker));

  items.push(sigText(uid('txt'), 'Frame Stamps', Array.from({ length: count }, (_, i) => `▲ ${11 + i}A`).join('   '), 24, 934, 528, 32, {
    fontFamily: "'Courier Prime', monospace", fontSize: 16, fontWeight: '700', color: '#111111', letterSpacing: 2
  }));
  items.push(sigText(uid('txt'), 'Date & Note', '{date} · {note}', 24, 976, 528, 44, {
    fontFamily: "'Courier Prime', monospace", fontSize: 17, fontWeight: '700', color: '#222222'
  }));
  return { bgType: 'solid', bgColor: '#FFFFFF', textureType: 'none', textureOpacity: 0.1, items };
}

/* =========================================================
   CATALOG BUILDER & LAYOUT STUDIO DRAFT BRIDGE
   ========================================================= */

const SIGNATURE_BUILDERS = {
  sage_botanical: buildSageBotanical,
  soft_picnic: buildSoftPicnic,
  editorial_bw: buildEditorialBW,
  seoul_four_cut: buildSeoulFourCut,
  champagne_wedding: buildChampagneWedding,
  film_35mm: build35mmFilm
};

function buildAllSignatureLayouts() {
  if (cachedSignatureLayouts) return cachedSignatureLayouts;
  const formats = ['4x6', '4x6l', '2x6', 'receipt'];
  const counts = [1, 2, 3, 4];
  const all = [];

  SIGNATURE_COLLECTIONS.forEach(col => {
    const fn = SIGNATURE_BUILDERS[col.id];
    if (!fn) return;
    formats.forEach(fmt => {
      counts.forEach(count => {
        const spec = fn(fmt, count);
        const isReceipt = fmt === 'receipt';
        const isDouble = fmt === '2x6';
        const layout = {
          id: sigId(col.id, fmt, count),
          code: sigBadgeCode(col.id, fmt, count),
          name: `${col.shortName} · ${count} ${count === 1 ? 'Photo' : 'Photos'}`,
          collection: col.id,
          format: fmt,
          size: isReceipt ? 'receipt' : (fmt === '4x6l' ? '4x6l' : '4x6'),
          doubleStrip: isDouble,
          cutLine: isDouble,
          canvasH: isReceipt ? 1100 : (fmt === '4x6l' ? 1200 : 1800),
          photoVariation: count,
          variationVariant: 'classic',
          isSignaturePreset: true,
          bgType: spec.bgType || 'solid',
          bgColor: spec.bgColor || '#FFFFFF',
          bgColor2: spec.bgColor2 || '#EAE5DA',
          bgGradientAngle: spec.bgGradientAngle ?? 135,
          textureType: spec.textureType || 'none',
          textureOpacity: spec.textureOpacity ?? 0.25,
          items: spec.items || []
        };
        if (typeof normalizeCustomLayout === 'function') normalizeCustomLayout(layout);
        all.push(layout);
      });
    });
  });

  cachedSignatureLayouts = all;
  return cachedSignatureLayouts;
}

function getSignature4RTemplates() {
  return buildAllSignatureLayouts()
    .filter(l => l.size !== 'receipt')
    .map(layout => ({
      id: layout.id,
      code: layout.code,
      name: layout.name,
      poses: layout.photoVariation,
      size: layout.size,
      doubleStrip: !!layout.doubleStrip,
      collection: layout.collection,
      fullBleed: true,
      isSignaturePreset: true,
      customLayout: layout,
      draw: (e) => {
        if (!e.backdropDrawn && !e.design && !blankMode && typeof drawCustomLayoutBackdrop === 'function') {
          drawCustomLayoutBackdrop(e.ctx, layout, e.W, e.H, { isReceipt: false });
        }
        if (typeof drawCustomLayoutItems === 'function') {
          drawCustomLayoutItems(e, layout.items || []);
        }
        if (layout.doubleStrip && layout.cutLine !== false && typeof p4cut === 'function') {
          p4cut(e);
        }
      }
    }));
}

function scaleReceiptSignatureForWidth(layout, targetWidth) {
  const baseW = 576;
  if (!targetWidth || targetWidth === baseW) return layout;
  const sx = targetWidth / baseW;
  const cloned = JSON.parse(JSON.stringify(layout));
  (cloned.items || []).forEach(it => {
    it.x = Math.round((Number(it.x) || 0) * sx);
    it.w = Math.max(16, Math.round((Number(it.w) || 20) * sx));
    if (it.type === 'text' && it.fontSize) it.fontSize = Math.max(11, Math.round(it.fontSize * sx));
    if ((it.type === 'slot' || it.type === 'image') && it.borderWidth) it.borderWidth = Math.max(0, Math.round(it.borderWidth * sx));
    if ((it.type === 'shape' || it.type === 'frame') && it.strokeWidth) it.strokeWidth = Math.max(1, Math.round(it.strokeWidth * sx));
    if (it.radius) it.radius = Math.max(0, Math.round(it.radius * sx));
    if (it.type === 'pattern' && it.patternScale) it.patternScale = Number((it.patternScale * sx).toFixed(2));
  });
  return cloned;
}

function getSignatureReceiptLayouts() {
  return buildAllSignatureLayouts()
    .filter(l => l.size === 'receipt')
    .map(layout => ({
      id: layout.id,
      code: layout.code,
      name: layout.name,
      photoCount: layout.photoVariation,
      height: layout.canvasH || 1100,
      bg: layout.bgColor || '#ffffff',
      collection: layout.collection,
      isSignaturePreset: true,
      customLayout: layout,
      render: (ctx, width) => {
        if (typeof renderCustomReceiptLayout === 'function') {
          const scaled = scaleReceiptSignatureForWidth(layout, width);
          renderCustomReceiptLayout(ctx, width, scaled);
        }
      }
    }));
}

function getSignatureReceiptMap() {
  const map = {};
  getSignatureReceiptLayouts().forEach(item => {
    map[item.id] = item;
  });
  return map;
}

function getSignatureLayoutById(id) {
  return buildAllSignatureLayouts().find(l => l.id === id) || null;
}

function getSignatureLayoutDraft(id) {
  const found = getSignatureLayoutById(id);
  if (!found) return null;
  const copy = JSON.parse(JSON.stringify(found));
  const paperW = (typeof config !== 'undefined' && config.paperWidth) || 576;
  const scaled = (copy.size === 'receipt' && paperW !== 576)
    ? scaleReceiptSignatureForWidth(copy, paperW)
    : copy;
  scaled.originSignatureId = found.id;
  delete scaled.isSignaturePreset;
  if (typeof normalizeCustomLayout === 'function') normalizeCustomLayout(scaled);
  return scaled;
}
