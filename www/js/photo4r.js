/* =========================================================
   4R PHOTO MODE  -  editable full-colour 2x6 / 4x6 templates
   Rendered at 300 DPI. Layouts A/B and the ticket strips L–S draw two
   2x6 strips side by side on a 1200x1800 4R sheet, with a cut line
   down the middle.
   ========================================================= */

const PHOTO4R_W = 1200;
const PHOTO4R_H = 1800;
const P4_X = 60, P4_Y = 232, P4_W = 1080, P4_H = 1382, P4_GAP = 20;

function p4Hex(c, fallback) {
  const s = String(c || '').trim();
  const m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return fallback || '#28231F';
  if (m[1].length === 3) return '#' + m[1].split('').map(ch => ch + ch).join('');
  return '#' + m[1];
}

function p4Luma(hex) {
  const h = p4Hex(hex, '#ffffff').slice(1);
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function p4Mix(a, b, t) {
  const ha = p4Hex(a, '#ffffff'), hb = p4Hex(b, '#000000');
  if (typeof mixHex === 'function') return mixHex(ha, hb, t);
  const pa = parseInt(ha.slice(1), 16), pb = parseInt(hb.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return '#' + [r, g, bl].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

function p4Rgba(hex, alpha) {
  const h = p4Hex(hex, '#000000').slice(1);
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function p4InkFor(bgHex, lightPref, darkPref) {
  return p4Luma(bgHex) > 0.54 ? (darkPref || '#1c1815') : (lightPref || '#faf7f0');
}

function p4EnsureContrast(fgHex, bgHex) {
  const fg = p4Hex(fgHex, '#28231F');
  const bgL = p4Luma(bgHex);
  const fgL = p4Luma(fg);
  if (Math.abs(bgL - fgL) >= 0.34) return fg;
  return bgL > 0.54 ? p4Mix(fg, '#141210', 0.72) : p4Mix(fg, '#FAF7F0', 0.78);
}

function p4Brand() {
  return (typeof mtStudioBrand === 'function') ? mtStudioBrand() : 'Memory Tab';
}

function p4Handle(prefixAt) {
  return (typeof mtStudioHandle === 'function') ? mtStudioHandle(prefixAt) : (prefixAt ? '@memory.tab' : 'memory.tab');
}

// theme colours, with an optional admin override
function photo4rTheme() {
  const cs = getComputedStyle(document.documentElement);
  const get = (name, fallback) => (cs.getPropertyValue(name).trim() || fallback);
  const preset = (typeof config !== 'undefined' && typeof THEMES !== 'undefined' && THEMES[config.themePreset])
    ? THEMES[config.themePreset]
    : (typeof THEMES !== 'undefined' ? THEMES.memorytab : null);
  const fallbackBg = (preset && preset.bg) || '#F5F2EB';
  const fallbackPanel = (preset && preset.panel) || '#EAE5DA';
  const fallbackPaper = (preset && preset.card) || '#FFFFFF';
  const fallbackAccent = (preset && preset.accent) || '#28231F';
  const fallbackAlt = (preset && preset.alt) || '#33312E';
  const fallbackInk = (preset && preset.text) || '#28231F';
  const fallbackMuted = (preset && preset.muted) || '#8C8275';
  const fallbackBorder = (preset && preset.border) || '#D8D1C5';
  const fallbackOnAccent = (preset && preset.onAccent) || '#F5F2EB';

  const t = {
    bg:       p4Hex(get('--bg-color', fallbackBg), fallbackBg),
    panel:    p4Hex(get('--panel-bg', fallbackPanel), fallbackPanel),
    accent:   p4Hex(get('--accent-color', fallbackAccent), fallbackAccent),
    alt:      p4Hex(get('--accent-alt', fallbackAlt), fallbackAlt),
    paper:    p4Hex(get('--card-bg', fallbackPaper), fallbackPaper),
    muted:    p4Hex(get('--text-muted', fallbackMuted), fallbackMuted),
    ink:      p4Hex(get('--text-main', fallbackInk), fallbackInk),
    border:   get('--border-color', fallbackBorder) || fallbackBorder,
    onAccent: p4Hex(get('--on-accent', fallbackOnAccent), fallbackOnAccent)
  };
  if (typeof config !== 'undefined' && config.photo4rUseTheme === false) {
    if (config.photo4rAccent) t.accent = p4Hex(config.photo4rAccent, t.accent);
    if (config.photo4rPaper) t.paper = p4Hex(config.photo4rPaper, t.paper);
    const paperIsDark = p4Luma(t.paper) < 0.48;
    t.bg = t.paper;
    t.panel = paperIsDark ? p4Mix(t.paper, '#ffffff', 0.08) : p4Mix(t.paper, t.accent, 0.09);
    t.ink = paperIsDark ? '#f8f5ef' : p4EnsureContrast(t.accent, t.paper);
    t.muted = p4Mix(t.ink, t.paper, 0.42);
    t.alt = p4Mix(t.accent, t.paper, 0.25);
    t.border = p4Rgba(t.ink, 0.16);
    t.onAccent = p4InkFor(t.accent, '#FAF7F0', '#181512');
  }
  return t;
}

function p4Palette(e) {
  const t = (e && e.t) || photo4rTheme();
  const bg = p4Hex(t.bg, '#F5F2EB');
  const paper = p4Hex(t.paper, '#FFFFFF');
  const panel = p4Hex(t.panel, '#EAE5DA');
  const accent = p4Hex(t.accent, '#28231F');
  const alt = p4Hex(t.alt, '#33312E');
  const isDarkTheme = p4Luma(bg) < 0.45;

  const sheet = isDarkTheme ? p4Mix(paper, bg, 0.35) : bg;
  const card = isDarkTheme ? paper : p4Mix(paper, bg, 0.15);
  const soft = isDarkTheme ? panel : p4Mix(panel, bg, 0.35);
  const warmCream = isDarkTheme ? panel : p4Mix(bg, panel, 0.45);
  const cleanPaper = isDarkTheme ? paper : '#FFFFFF';
  const inkOnSheet = p4InkFor(sheet, '#FAF7F0', p4EnsureContrast(t.ink, sheet));
  const inkOnCard = p4InkFor(card, '#FAF7F0', p4EnsureContrast(t.ink, card));
  const inkOnSoft = p4InkFor(soft, '#FAF7F0', p4EnsureContrast(t.ink, soft));
  const mutedOnSheet = p4Mix(inkOnSheet, sheet, 0.38);
  const mutedOnCard = p4Mix(inkOnCard, card, 0.38);
  const strongAccent = p4EnsureContrast(accent, sheet);
  const onAccent = p4InkFor(accent, '#FAF7F0', '#181512');
  const deepFrame = isDarkTheme ? p4Mix(bg, '#000000', 0.35) : p4EnsureContrast(accent, '#FFFFFF');
  const inkOnDeep = p4InkFor(deepFrame, '#FAF7F0', '#181512');
  const borderCol = p4Rgba(inkOnSheet, 0.22);

  const darkSurface = isDarkTheme ? p4Mix(bg, '#050507', 0.45) : p4Mix('#141210', accent, 0.22);
  const darkCard = p4Mix(darkSurface, alt, 0.28);
  const darkInk = '#FAF7F0';
  const darkMuted = p4Mix('#FAF7F0', darkSurface, 0.32);

  return {
    t, bg, paper, panel, accent, alt, isDarkTheme,
    sheet, card, soft, warmCream, cleanPaper,
    inkOnSheet, inkOnCard, inkOnSoft, mutedOnSheet, mutedOnCard,
    strongAccent, onAccent, deepFrame, inkOnDeep, borderCol,
    darkSurface, darkCard, darkInk, darkMuted
  };
}

// fixed words baked into the templates (defined in config.js, editable in Admin → Branding → Template Words)
function tplTextWord(e, key, fallback, guestField) {
  if (guestField && e && e.text && e.text['_custom_' + guestField] && e.text[guestField]) {
    return e.text[guestField];
  }
  return word4r(key, fallback);
}

/* ---------- built-in 4R background presets & custom image layer ---------- */
const BUILTIN_4R_BACKGROUNDS = [
  { id: 'none',           name: 'Template Default', swatch: '#f6f2ea', dark: false },
  { id: 'linen',          name: 'Warm Linen',       swatch: 'linear-gradient(135deg,#f8f3e8,#ebe1ce)', dark: false },
  { id: 'blush-floral',   name: 'Blush Floral',     swatch: 'linear-gradient(135deg,#fff0f3,#f7d6e0)', dark: false },
  { id: 'sage-botanical', name: 'Sage Botanical',   swatch: 'linear-gradient(135deg,#eef4ec,#d5e3d0)', dark: false },
  { id: 'champagne',      name: 'Champagne Glow',   swatch: 'linear-gradient(135deg,#fbf6ea,#ead9b8)', dark: false },
  { id: 'midnight-stars', name: 'Midnight Stars',   swatch: 'linear-gradient(135deg,#131b32,#1e2b4a)', dark: true },
  { id: 'sunset-pastel',  name: 'Sunset Pastel',    swatch: 'linear-gradient(135deg,#ffe2cf,#ffd1dc)', dark: false },
  { id: 'lavender-mist',  name: 'Lavender Mist',    swatch: 'linear-gradient(135deg,#f2ecff,#e2d8fc)', dark: false },
  { id: 'retro-checker',  name: 'Retro Checker',    swatch: 'repeating-conic-gradient(#1b1b1b 0 25%,#f4efe6 0 50%) 50% / 14px 14px', dark: false },
  { id: 'soft-picnic',    name: 'Soft Picnic Trim', swatch: 'linear-gradient(180deg,rgba(216,156,166,0.42) 0 18%,#fffdf7 18% 82%,rgba(122,148,119,0.34) 82% 100%)', dark: false },
  { id: 'editorial-bw',   name: 'Editorial B&W',    swatch: 'linear-gradient(135deg,#ffffff 0%,#f2f2f0 52%,#161616 100%)', dark: false },
  { id: 'custom-color',   name: 'Solid Color',      swatch: '#f5ebe0', dark: false }
];

function get4RDesignSettings(id) {
  const map = (typeof config !== 'undefined' && config.layoutDesignSettings4R) || {};
  const entry = map[id] || {};
  const hasExplicitPreset = !!(entry.presetId && entry.presetId !== 'none');
  const eventFallback = (!hasExplicitPreset && typeof config !== 'undefined' && config.eventCollectionBg4R)
    ? String(config.eventCollectionBg4R)
    : '';
  return {
    presetId: hasExplicitPreset ? entry.presetId : (eventFallback || 'none'),
    color: entry.color || '#f5ebe0',
    layer: entry.layer === 'overlay' ? 'overlay' : 'backdrop'
  };
}

function isHexColorDark(hex) {
  const m = String(hex || '').trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 128;
}

function drawFloralSprig(c, x, y, scale, rot, petalCol, leafCol) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(scale, scale);
  // subtle leaves
  c.fillStyle = leafCol;
  [-0.7, 0.7, -1.35, 1.35].forEach((ang, idx) => {
    c.save();
    c.rotate(ang);
    c.beginPath();
    c.ellipse(0, -44 - idx * 4, 13, 28, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  });
  // rose/petal cluster
  c.fillStyle = petalCol;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    c.beginPath();
    c.ellipse(Math.cos(a) * 18, Math.sin(a) * 18, 18, 13, a, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#fff8e7';
  c.beginPath();
  c.arc(0, 0, 10, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawBotanicalVine(c, x, y, scale, rot, leafA, leafB) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(scale, scale);
  c.strokeStyle = leafA;
  c.lineWidth = 3.5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(36, -90, 14, -185);
  c.stroke();
  const pts = [
    [-22, -40, -0.6], [28, -58, 0.55],
    [-16, -96, -0.5], [34, -118, 0.5],
    [-8, -148, -0.4], [24, -165, 0.45]
  ];
  pts.forEach((p, idx) => {
    c.save();
    c.translate(p[0], p[1]);
    c.rotate(p[2]);
    c.fillStyle = idx % 2 === 0 ? leafA : leafB;
    c.beginPath();
    c.ellipse(0, 0, 14, 28, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  });
  c.restore();
}

function drawBuiltin4RBackground(ctx, presetId, customColor, w, h, doubleStrip) {
  if (!presetId || presetId === 'none') return false;
  const halves = doubleStrip ? [{ x: 0, w: Math.round(w / 2) }, { x: Math.round(w / 2), w: w - Math.round(w / 2) }] : [{ x: 0, w }];
  const paintRegion = (rx, rw) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, 0, rw, h);
    ctx.clip();

    if (presetId === 'custom-color') {
      ctx.fillStyle = customColor || '#f5ebe0';
      ctx.fillRect(rx, 0, rw, h);
    } else if (presetId === 'linen') {
      const g = ctx.createLinearGradient(rx, 0, rx + rw, h);
      g.addColorStop(0, '#faf6ee');
      g.addColorStop(1, '#ede3d1');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, rw, h);
      ctx.strokeStyle = 'rgba(130, 110, 82, 0.07)';
      ctx.lineWidth = 1.5;
      for (let y = 12; y < h; y += 18) {
        ctx.beginPath(); ctx.moveTo(rx, y); ctx.lineTo(rx + rw, y); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(160, 138, 108, 0.28)';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx + 22, 22, rw - 44, h - 44);
    } else if (presetId === 'blush-floral') {
      const g = ctx.createLinearGradient(rx, 0, rx + rw, h);
      g.addColorStop(0, '#fff4f6');
      g.addColorStop(1, '#fce4ec');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, rw, h);
      const sc = Math.min(rw, h) / 760;
      drawFloralSprig(ctx, rx + 58 * sc, 64 * sc, sc * 1.1, 0.4, '#f4a9bd', '#b7cbb4');
      drawFloralSprig(ctx, rx + rw - 54 * sc, 82 * sc, sc * 0.95, -0.5, '#f7bfd0', '#b7cbb4');
      drawFloralSprig(ctx, rx + 54 * sc, h - 76 * sc, sc * 0.95, 2.3, '#f7bfd0', '#b7cbb4');
      drawFloralSprig(ctx, rx + rw - 58 * sc, h - 64 * sc, sc * 1.15, -2.5, '#f29cb5', '#a9c1a6');
    } else if (presetId === 'sage-botanical') {
      const g = ctx.createLinearGradient(rx, 0, rx + rw, h);
      g.addColorStop(0, '#f3f7f0');
      g.addColorStop(1, '#dde9d8');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, rw, h);
      const sc = Math.min(rw, h) / 700;
      drawBotanicalVine(ctx, rx + 24, 210 * sc, sc * 0.9, 0.35, 'rgba(107, 142, 104, 0.55)', 'rgba(148, 178, 142, 0.55)');
      drawBotanicalVine(ctx, rx + rw - 24, 210 * sc, sc * 0.9, -0.35, 'rgba(107, 142, 104, 0.55)', 'rgba(148, 178, 142, 0.55)');
      drawBotanicalVine(ctx, rx + 26, h - 18, sc * 0.95, 0.45, 'rgba(107, 142, 104, 0.58)', 'rgba(148, 178, 142, 0.58)');
      drawBotanicalVine(ctx, rx + rw - 26, h - 18, sc * 0.95, -0.45, 'rgba(107, 142, 104, 0.58)', 'rgba(148, 178, 142, 0.58)');
    } else if (presetId === 'champagne') {
      const g = ctx.createLinearGradient(rx, 0, rx + rw, h);
      g.addColorStop(0, '#fdfaf2');
      g.addColorStop(0.5, '#f7ebd2');
      g.addColorStop(1, '#eddcb7');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, rw, h);
      for (let i = 0; i < 42; i++) {
        const px = rx + ((i * 197 + 43) % Math.max(40, rw - 24)) + 12;
        const py = ((i * 271 + 89) % Math.max(40, h - 24)) + 12;
        const r = 6 + (i % 5) * 4.5;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(212, 175, 55, 0.26)' : 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(196, 158, 68, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx + 20, 20, rw - 40, h - 40);
    } else if (presetId === 'midnight-stars') {
      const g = ctx.createLinearGradient(rx, 0, rx + rw, h);
      g.addColorStop(0, '#0f172a');
      g.addColorStop(1, '#1e2949');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, rw, h);
      for (let i = 0; i < 65; i++) {
        const sx = rx + ((i * 163 + 29) % Math.max(40, rw - 20)) + 10;
        const sy = ((i * 257 + 47) % Math.max(40, h - 20)) + 10;
        ctx.fillStyle = i % 4 === 0 ? '#f6d887' : 'rgba(255,255,255,0.75)';
        if (i % 7 === 0) {
          const sr = 10 + (i % 3) * 4;
          ctx.beginPath();
          ctx.moveTo(sx, sy - sr); ctx.quadraticCurveTo(sx, sy, sx + sr, sy);
          ctx.quadraticCurveTo(sx, sy, sx, sy + sr); ctx.quadraticCurveTo(sx, sy, sx - sr, sy);
          ctx.quadraticCurveTo(sx, sy, sx, sy - sr);
          ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(sx, sy, 2 + (i % 3) * 1.4, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (presetId === 'sunset-pastel') {
      const g = ctx.createLinearGradient(rx, 0, rx + rw, h);
      g.addColorStop(0, '#ffe3cf');
      g.addColorStop(0.5, '#ffd7e2');
      g.addColorStop(1, '#f3d9fa');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, rw, h);
    } else if (presetId === 'lavender-mist') {
      const g = ctx.createLinearGradient(rx, 0, rx + rw, h);
      g.addColorStop(0, '#f5f0ff');
      g.addColorStop(1, '#e3d7fb');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, rw, h);
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(rx + 24, 24, rw - 48, h - 48);
    } else if (presetId === 'retro-checker') {
      const cell = Math.max(36, Math.round(Math.min(rw, h) / 14));
      const cols = Math.ceil(rw / cell);
      const rows = Math.ceil(h / cell);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#18181b' : '#f7f2e7';
          ctx.fillRect(rx + c * cell, r * cell, cell + 1, cell + 1);
        }
      }
    } else if (presetId === 'soft-picnic') {
      // Warm ivory picnic card with gingham border ribbons (never a full-canvas gingham wallpaper)
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(rx, 0, rw, h);
      const trimH = Math.max(28, Math.round(h * 0.048));
      const stripe = Math.max(18, Math.round(Math.min(rw, h) / 34));
      const drawTrimBand = (by, bh, tint) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, by, rw, bh);
        ctx.clip();
        ctx.fillStyle = tint;
        for (let y = by; y < by + bh; y += stripe * 2) ctx.fillRect(rx, y, rw, stripe);
        for (let x = 0; x < rw; x += stripe * 2) ctx.fillRect(rx + x, by, stripe, bh);
        ctx.restore();
      };
      drawTrimBand(0, trimH, 'rgba(216, 156, 166, 0.24)');
      drawTrimBand(h - trimH, trimH, 'rgba(158, 143, 178, 0.22)');
      const insetX = Math.max(18, Math.round(rw * 0.025));
      const insetY = trimH + Math.max(14, Math.round(h * 0.015));
      ctx.strokeStyle = 'rgba(122, 148, 119, 0.36)';
      ctx.lineWidth = Math.max(2, Math.round(Math.min(rw, h) / 420));
      ctx.strokeRect(rx + insetX, insetY, rw - insetX * 2, h - insetY * 2);
      const sc = Math.min(rw, h) / 920;
      drawFloralSprig(ctx, rx + insetX + 34 * sc, insetY + 34 * sc, sc * 0.55, 0.35, '#d89ca6', '#7a9477');
      drawFloralSprig(ctx, rx + rw - insetX - 34 * sc, h - insetY - 34 * sc, sc * 0.55, -2.7, '#9e8fb2', '#7a9477');
    } else if (presetId === 'editorial-bw') {
      // Crisp monochrome gallery mat with double hairline border and corner registration ticks
      ctx.fillStyle = '#fcfcfb';
      ctx.fillRect(rx, 0, rw, h);
      const pad = Math.max(20, Math.round(Math.min(rw, h) * 0.025));
      const innerPad = pad + Math.max(8, Math.round(pad * 0.4));
      ctx.strokeStyle = '#181818';
      ctx.lineWidth = Math.max(2, Math.round(Math.min(rw, h) / 380));
      ctx.strokeRect(rx + pad, pad, rw - pad * 2, h - pad * 2);
      ctx.strokeStyle = 'rgba(24, 24, 24, 0.38)';
      ctx.lineWidth = Math.max(1, Math.round(Math.min(rw, h) / 760));
      ctx.strokeRect(rx + innerPad, innerPad, rw - innerPad * 2, h - innerPad * 2);
      const tick = Math.max(18, Math.round(pad * 0.9));
      ctx.strokeStyle = '#181818';
      ctx.lineWidth = Math.max(2, Math.round(Math.min(rw, h) / 420));
      ctx.beginPath();
      ctx.moveTo(rx + pad - 6, pad + tick); ctx.lineTo(rx + pad - 6, pad - 6); ctx.lineTo(rx + pad + tick, pad - 6);
      ctx.moveTo(rx + rw - pad - tick, pad - 6); ctx.lineTo(rx + rw - pad + 6, pad - 6); ctx.lineTo(rx + rw - pad + 6, pad + tick);
      ctx.moveTo(rx + pad - 6, h - pad - tick); ctx.lineTo(rx + pad - 6, h - pad + 6); ctx.lineTo(rx + pad + tick, h - pad + 6);
      ctx.moveTo(rx + rw - pad - tick, h - pad + 6); ctx.lineTo(rx + rw - pad + 6, h - pad + 6); ctx.lineTo(rx + rw - pad + 6, h - pad - tick);
      ctx.stroke();
    }

    ctx.restore();
  };

  halves.forEach(part => paintRegion(part.x, part.w));
  return true;
}

const layoutDesignImages4R = {};

function preload4RDesigns() {
  const designs = config.layoutDesigns4R || {};
  Object.keys(designs).forEach(id => {
    const src = designs[id];
    if (!src) return;
    const cached = layoutDesignImages4R[id];
    if (cached && cached.src === src) return;
    const img = new Image();
    img.onload = () => {
      // the artwork just became available: rebuild every cached preview
      Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
      if (typeof refreshDesignPreviews === 'function') refreshDesignPreviews();
      if (typeof buildLayoutTiles === 'function' && currentStep === 'layout') buildLayoutTiles();
    };
    img.src = src;
    layoutDesignImages4R[id] = img;
  });
}

function draw4RDesign(ctx, id, w, h, targetLayer, doubleStrip, fitMode) {
  const img = layoutDesignImages4R[id];
  if (!img || !img.complete || !img.naturalWidth) return false;
  const layer = get4RDesignSettings(id).layer;
  if (targetLayer && layer !== targetLayer) return false;
  const rw = w || PHOTO4R_W;
  const rh = h || PHOTO4R_H;
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawFn = fitMode === 'contain' ? drawImageContain : drawImageCover;
  // If a narrow single 2x6 strip design is uploaded for a 2x6 x2 template, tile it equally onto both halves.
  if (doubleStrip && imgAspect < 0.48) {
    const halfW = Math.round(rw / 2);
    drawFn(ctx, img, 0, 0, halfW, rh);
    drawFn(ctx, img, halfW, 0, rw - halfW, rh);
    return true;
  }
  drawFn(ctx, img, 0, 0, rw, rh);
  return true;
}

function drawImageContain(ctx, img, x, y, w, h) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return;
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

// defaults for the three guest-editable text slots
function default4RText() {
  return {
    title: evName(),
    sub:   evDateText(evDateObj().toLocaleDateString()),
    note:  (config.printMessage || '').trim() || (config.receiptFooterText || '').trim()
  };
}

function fitFont(ctx, text, baseSize, maxWidth, family, weight) {
  let size = baseSize;
  ctx.font = `${weight || 800} ${size}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && size > 20) {
    size -= 2;
    ctx.font = `${weight || 800} ${size}px ${family}`;
  }
  return size;
}

function photoShot(e, i) {
  const n = Math.max(1, e.photos.length);
  return e.photos[i % n] || null;
}

// when set, frame() records its rectangle so a Canva blank can mark the slots
let captureSlotsInto = null;

// one photo in a clean white frame
function frame(e, img, x, y, w, h, number, opt) {
  opt = opt || {};
  if (captureSlotsInto) captureSlotsInto.push({ x, y, w, h });
  const c = e.ctx;
  c.save();
  if (opt.bg !== null) {
    c.fillStyle = opt.bg || '#ffffff';
    c.fillRect(x - 7, y - 7, w + 14, h + 14);
  }
  drawImageCover(c, img, x, y, w, h);
  if (opt.stroke !== false) {
    c.strokeStyle = opt.stroke || 'rgba(0,0,0,0.14)';
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
  }
  if (number) {
    c.fillStyle = e.t.accent;
    c.beginPath(); c.arc(x + 27, y + 27, 29, 0, Math.PI * 2); c.fill();
    c.fillStyle = e.t.onAccent;
    c.font = "700 24px 'Space Grotesk', sans-serif";
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(number), x + 27, y + 28);
  }
  c.restore();
}

// angled polaroid-style print (used by the polaroid template)
function angledFrame(e, img, cx, cy, w, h, angle, caption) {
  const c = e.ctx;
  c.save();
  c.translate(cx, cy); c.rotate(angle);
  c.shadowColor = 'rgba(0,0,0,0.22)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = '#ffffff';
  c.fillRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 74);
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  drawImageCover(c, img, -w / 2, -h / 2, w, h);
  if (caption) {
    c.fillStyle = '#2b2b2b'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.font = "italic 30px 'Caveat', cursive";
    c.fillText(caption, 0, h / 2 + 46);
  }
  c.restore();
}

/* =========================================================
   TEMPLATES  (A - L)
   ========================================================= */

function tplClassicStrip(e) {
  const h = (P4_H - P4_GAP * 2) / 3;
  for (let i = 0; i < 3; i++) frame(e, photoShot(e, i), P4_X, P4_Y + i * (h + P4_GAP), P4_W, h, i + 1);
}

function tplBigSmall(e) {
  const bigH = P4_H * 0.56 - P4_GAP / 2;
  const sw = (P4_W - P4_GAP) / 2, sh = P4_H - bigH - P4_GAP;
  frame(e, photoShot(e, 0), P4_X, P4_Y, P4_W, bigH, 1);
  frame(e, photoShot(e, 1), P4_X, P4_Y + bigH + P4_GAP, sw, sh, 2);
  frame(e, photoShot(e, 2), P4_X + sw + P4_GAP, P4_Y + bigH + P4_GAP, sw, sh, 3);
}

function tplGrid(e) {
  const w = (P4_W - P4_GAP) / 2, h = (P4_H - P4_GAP) / 2;
  for (let i = 0; i < 4; i++) {
    frame(e, photoShot(e, i), P4_X + (i % 2) * (w + P4_GAP), P4_Y + Math.floor(i / 2) * (h + P4_GAP), w, h, i + 1);
  }
}

function tplDuoSide(e) {
  const w = (P4_W - P4_GAP) / 2;
  frame(e, photoShot(e, 0), P4_X, P4_Y, w, P4_H, 1);
  frame(e, photoShot(e, 1), P4_X + w + P4_GAP, P4_Y, w, P4_H, 2);
}

function tplDuoStack(e) {
  const h = (P4_H - P4_GAP) / 2;
  frame(e, photoShot(e, 0), P4_X, P4_Y, P4_W, h, 1);
  frame(e, photoShot(e, 1), P4_X, P4_Y + h + P4_GAP, P4_W, h, 2);
}

function tplHero(e) {
  frame(e, photoShot(e, 0), P4_X, P4_Y, P4_W, P4_H, 0, { bg: null, stroke: false });
  const c = e.ctx;
  const g = c.createLinearGradient(0, P4_Y + P4_H - 300, 0, P4_Y + P4_H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.68)');
  c.fillStyle = g; c.fillRect(P4_X, P4_Y + P4_H - 300, P4_W, 300);
  c.fillStyle = '#ffffff'; c.textAlign = 'left';
  fitFont(c, e.text.title, 64, P4_W - 100, "'Playfair Display', serif", 900);
  c.fillText(e.text.title.toUpperCase(), P4_X + 40, P4_Y + P4_H - 90);
  c.font = "500 28px 'Space Grotesk', sans-serif";
  c.fillText(e.text.sub.toUpperCase(), P4_X + 40, P4_Y + P4_H - 48);
}

function tplStrip6(e) {
  const w = (P4_W - P4_GAP) / 2, h = (P4_H - P4_GAP * 2) / 3;
  for (let i = 0; i < 6; i++) {
    frame(e, photoShot(e, i), P4_X + (i % 2) * (w + P4_GAP), P4_Y + Math.floor(i / 2) * (h + P4_GAP), w, h, i + 1);
  }
}

function tplFilm(e) {
  const c = e.ctx;
  if (!e.design) { c.fillStyle = '#151515'; c.fillRect(P4_X - 14, P4_Y - 14, P4_W + 28, P4_H + 28); }
  const h = (P4_H - P4_GAP * 3) / 4;
  for (let i = 0; i < 4; i++) {
    frame(e, photoShot(e, i), P4_X + 30, P4_Y + i * (h + P4_GAP), P4_W - 60, h, 0, { bg: '#ffffff' });
  }
  c.fillStyle = '#f5f1e6';
  for (let y = P4_Y + 10; y < P4_Y + P4_H - 10; y += 68) {
    for (const x of [P4_X - 2, P4_X + P4_W - 16]) {
      c.beginPath(); c.roundRect(x, y, 14, 34, 3); c.fill();
    }
  }
}

function tplPolaroid(e) {
  const c = e.ctx;
  if (!e.design) { c.fillStyle = '#f6efe1'; c.fillRect(P4_X - 12, P4_Y - 12, P4_W + 24, P4_H + 24); }
  angledFrame(e, photoShot(e, 0), 340, P4_Y + 400, 500, 400, -0.07, word4r('polaroid1', 'our favourite'));
  angledFrame(e, photoShot(e, 1), 780, P4_Y + 760, 490, 390, 0.06, word4r('polaroid2', 'better together'));
  angledFrame(e, photoShot(e, 2), 380, P4_Y + 1120, 490, 390, -0.04, word4r('polaroid3', 'one more time'));
}

function tplPostcard(e) {
  const c = e.ctx;
  const photoH = P4_H * 0.66;
  frame(e, photoShot(e, 0), P4_X, P4_Y, P4_W, photoH, 0, { bg: null, stroke: false });
  const y0 = P4_Y + photoH + 26;
  if (!e.design) { c.fillStyle = e.t.paper; c.fillRect(P4_X, y0, P4_W, P4_H - photoH - 26); }
  // airmail stripes
  const stripe = ['#e34b3c', '#ffffff', '#2f6fbd', '#ffffff', '#e34b3c'];
  for (let i = 0; i < 5; i++) { c.fillStyle = stripe[i]; c.fillRect(P4_X, y0 + i * 9, P4_W, 9); }
  c.fillStyle = e.t.ink; c.textAlign = 'left';
  c.font = "italic 42px 'Caveat', cursive";
  c.fillText(e.text.note || word4r('postcard', 'Wish you were here!'), P4_X + 40, y0 + 120);
  c.strokeStyle = e.t.border; c.lineWidth = 2;
  for (let y = y0 + 160; y < P4_Y + P4_H - 30; y += 56) {
    c.beginPath(); c.moveTo(P4_X + 40, y); c.lineTo(P4_X + P4_W - 40, y); c.stroke();
  }
}

function tplMagazine(e) {
  const c = e.ctx;
  frame(e, photoShot(e, 0), P4_X, P4_Y, P4_W, P4_H, 0, { bg: null, stroke: false });
  c.fillStyle = e.t.accent; c.fillRect(P4_X, P4_Y, P4_W, 150);
  c.fillStyle = e.t.onAccent; c.textAlign = 'center';
  fitFont(c, e.text.title, 70, P4_W - 80, "'Playfair Display', serif", 900);
  c.fillText(e.text.title.toUpperCase(), P4_X + P4_W / 2, P4_Y + 100);
  c.fillStyle = '#ffffff'; c.textAlign = 'left';
  const famous = word4r('magazine', 'SMILE, YOU ARE FAMOUS!');
  fitFont(c, famous, 62, P4_W - 90, "'Abril Fatface', serif", 400);
  c.fillText(famous, P4_X + 45, P4_Y + P4_H - 120);
  c.font = "600 30px 'Space Grotesk', sans-serif";
  c.fillText(e.text.sub.toUpperCase(), P4_X + 45, P4_Y + P4_H - 70);
}

function tplMosaic(e) {
  const bigW = P4_W * 0.58, smallW = P4_W - bigW - P4_GAP;
  frame(e, photoShot(e, 0), P4_X, P4_Y, bigW, P4_H, 1);
  const sh = (P4_H - P4_GAP * 3) / 4;
  for (let i = 0; i < 4; i++) {
    frame(e, photoShot(e, i + 1), P4_X + bigW + P4_GAP, P4_Y + i * (sh + P4_GAP), smallW, sh, i + 2);
  }
}

/* ---------- cut marks ----------
   Cuts run down the page so every piece is a tall portrait strip, not a
   wide landscape rectangle. */
function cutLineV(e, x, label) {
  const c = e.ctx;
  c.save();
  c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.setLineDash([20, 14]);
  c.beginPath(); c.moveTo(x, 0); c.lineTo(x, PHOTO4R_H); c.stroke();
  c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.70)';
  c.beginPath(); c.moveTo(x, 0); c.lineTo(x, PHOTO4R_H); c.stroke();
  c.setLineDash([]);
  for (const y of [46, PHOTO4R_H - 46]) {
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(x, y, 23, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(x, y); c.rotate(Math.PI / 2);
    c.fillStyle = '#111111'; c.font = '24px sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('✂', 0, 1);
    c.restore();
  }
  if (label) {
    c.save(); c.translate(x, PHOTO4R_H / 2); c.rotate(-Math.PI / 2);
    c.font = "700 19px 'Space Grotesk', sans-serif";
    const w = c.measureText(label).width + 30;
    c.fillStyle = '#ffffff';
    c.beginPath(); c.roundRect(-w / 2, -17, w, 34, 17); c.fill();
    c.fillStyle = '#111111'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(label, 0, 1);
    c.restore();
  }
  c.restore();
}

/* Every cut strip holds THREE stacked photos, never one.  The cuts stay
   vertical so the finished piece is a tall portrait strip. */
function stripGeom(n, topOffset, bottomOffset) {
  const sw = P4_W / n;
  const pad = Math.min(20, sw * 0.07);
  // two-column strips get a slightly narrower photo so each of the three
  // photos stays taller than it is wide
  const photoW = n <= 2 ? Math.min(sw - pad * 2, 340) : sw - pad * 2;
  const photoTop = P4_Y + (topOffset == null ? 34 : topOffset);
  const photoBottom = P4_Y + P4_H - (bottomOffset == null ? 110 : bottomOffset);
  const gap = 18;
  return {
    sw, pad, photoW, photoTop, photoBottom, gap,
    photoH: (photoBottom - photoTop - gap * 2) / 3,
    photoX: x => x + (sw - photoW) / 2
  };
}

function stackStrip(e, start, x, g, numbered, opt) {
  const px = g.photoX(x);
  for (let j = 0; j < 3; j++) {
    frame(e, photoShot(e, start + j), px, g.photoTop + j * (g.photoH + g.gap),
      g.photoW, g.photoH, numbered ? start + j + 1 : 0, opt);
  }
}

function stripCap(e, txt, x, sw, y, size, family, weight, color) {
  const c = e.ctx;
  const s = String(txt || '').toUpperCase();
  c.fillStyle = color || e.t.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  fitFont(c, s, size, sw - 28, family || "'Space Grotesk', sans-serif", weight || 700);
  c.fillText(s, x + sw / 2, y);
}

/* =========================================================
   CUTTABLE TICKET STRIPS (L–S)
   Each sheet is two 600 px strips. The reference designs are all
   ticket / pass / playlist novelties printed at 300 DPI, so the
   artwork is measured in the same 1200 × 1800 space.
   ========================================================= */

function p4rr(c, x, y, w, h, r) {
  c.beginPath();
  if (r && c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
}

function p4fillR(c, x, y, w, h, r, color) {
  c.fillStyle = color; p4rr(c, x, y, w, h, r); c.fill();
}

function p4strokeR(c, x, y, w, h, r, color, lw) {
  c.strokeStyle = color; c.lineWidth = lw || 2;
  p4rr(c, x, y, w, h, r); c.stroke();
}

// a real photo in a slot, with an optional printed frame
function p4slot(e, i, x, y, w, h, rad, border, lw) {
  designSlot(e, photoShot(e, i), x, y, w, h, rad, blankMode ? 'PHOTO ' + (i + 1) : null);
  if (border && !blankMode) {
    const c = e.ctx;
    c.save();
    p4strokeR(c, x, y, w, h, rad || 0, border, lw || 3);
    c.restore();
  }
}

// the sheet is cut down the middle after printing
function p4cut(e) {
  const c = e.ctx;
  const mid = e.W / 2, bottom = e.H;
  c.save();
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 9;
  c.setLineDash([24, 18]);
  c.beginPath(); c.moveTo(mid, 0); c.lineTo(mid, bottom); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.42)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(mid, 0); c.lineTo(mid, bottom); c.stroke();
  c.setLineDash([]);
  c.font = "24px 'Space Grotesk', sans-serif";
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const scissor = (y) => {
    c.save(); c.translate(mid, y); c.rotate(Math.PI / 2);
    c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.strokeText('✂', 0, 0);
    c.fillStyle = 'rgba(0,0,0,0.72)'; c.fillText('✂', 0, 0);
    c.restore();
  };
  scissor(34); scissor(bottom - 34);
  c.restore();
}

function p4perf(c, x1, x2, y, color, r) {
  c.save();
  c.fillStyle = color;
  for (let x = x1; x <= x2; x += 16) {
    c.beginPath(); c.arc(x, y, r || 3, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

function p4star(c, cx, cy, r, color) {
  c.save();
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? r * 0.44 : r;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i) c.lineTo(x, y); else c.moveTo(x, y);
  }
  c.closePath(); c.fill(); c.restore();
}

function p4heart(c, cx, cy, r, color) {
  c.save();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(cx, cy + r * 0.85);
  c.bezierCurveTo(cx - r * 1.7, cy - r * 0.35, cx - r * 0.65, cy - r * 1.5, cx, cy - r * 0.45);
  c.bezierCurveTo(cx + r * 0.65, cy - r * 1.5, cx + r * 1.7, cy - r * 0.35, cx, cy + r * 0.85);
  c.closePath(); c.fill(); c.restore();
}

function p4plane(c, cx, cy, r, color) {
  c.save();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(cx + r, cy);
  c.lineTo(cx - r * 0.85, cy - r * 0.55);
  c.lineTo(cx - r * 0.45, cy);
  c.lineTo(cx - r * 0.85, cy + r * 0.55);
  c.closePath(); c.fill();
  c.restore();
}

function p4sun(c, cx, cy, r, color) {
  c.save();
  c.strokeStyle = color; c.lineWidth = 5; c.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * (r + 10), cy + Math.sin(a) * (r + 10));
    c.lineTo(cx + Math.cos(a) * (r + 30), cy + Math.sin(a) * (r + 30));
    c.stroke();
  }
  c.fillStyle = color;
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

function p4label(c, txt, x, y, size, color, family, weight, align) {
  c.fillStyle = color;
  c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
  c.font = `${weight || 700} ${size}px ${family || "'Space Grotesk', sans-serif"}`;
  c.fillText(txt, x, y);
}

/* ---------- rich vector helpers for reference ticket strips ---------- */
function p4concaveTicket(c, x, y, w, h, nr, fill, stroke, lw) {
  c.save();
  c.beginPath();
  c.moveTo(x + nr, y);
  c.lineTo(x + w - nr, y);
  c.arc(x + w, y, nr, Math.PI, Math.PI / 2, true);
  c.lineTo(x + w, y + h - nr);
  c.arc(x + w, y + h, nr, -Math.PI / 2, Math.PI, true);
  c.lineTo(x + nr, y + h);
  c.arc(x, y + h, nr, 0, -Math.PI / 2, true);
  c.lineTo(x, y + nr);
  c.arc(x, y, nr, Math.PI / 2, 0, true);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2.5; c.stroke(); }
  c.restore();
}

function p4drawProjector(c, cx, cy, scale, color) {
  c.save();
  c.translate(cx, cy);
  c.scale(scale, scale);
  c.fillStyle = color;
  c.strokeStyle = color;
  // two film reels
  c.beginPath(); c.arc(-20, -24, 15, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(14, -22, 13, 0, Math.PI * 2); c.fill();
  // body
  c.beginPath(); c.roundRect(-24, -10, 44, 28, 4); c.fill();
  // lens cone pointing right
  c.beginPath(); c.moveTo(18, -6); c.lineTo(36, -14); c.lineTo(36, 14); c.lineTo(18, 6); c.closePath(); c.fill();
  // tripod legs
  c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-2, 16); c.lineTo(-18, 44); c.moveTo(-2, 16); c.lineTo(14, 44); c.stroke();
  c.restore();
}

function p4verticalBarcode(c, x, y, w, h, seed) {
  c.save();
  let cy = y, k = 0;
  while (cy < y + h) {
    const bh = 2 + Math.floor(prand(seed + k) * 5);
    c.fillRect(x, cy, w, Math.min(bh, y + h - cy));
    cy += bh + 2 + Math.floor(prand(seed + k + 73) * 4);
    k++;
  }
  c.restore();
}

function p4painterlyHeart(c, cx, cy, r, rot, color) {
  c.save();
  c.translate(cx, cy);
  c.rotate(rot || 0);
  const drawLayer = (dx, dy, scale, alpha) => {
    c.save();
    c.translate(dx, dy);
    c.scale(scale, scale);
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, r * 0.9);
    c.bezierCurveTo(-r * 1.65, -r * 0.25, -r * 0.75, -r * 1.45, 0, -r * 0.42);
    c.bezierCurveTo(r * 0.75, -r * 1.45, r * 1.65, -r * 0.25, 0, r * 0.9);
    c.closePath();
    c.fill();
    c.restore();
  };
  drawLayer(2, 2, 1.05, 0.32);
  drawLayer(-1, -1, 0.96, 0.85);
  drawLayer(0, 0, 0.82, 0.55);
  c.restore();
}

function p4cameraSticker(c, cx, cy, scale, rot, bodyCol, accentCol) {
  c.save();
  c.translate(cx, cy);
  c.rotate(rot || 0);
  c.scale(scale, scale);

  // tiny floating hearts above camera
  p4heart(c, -28, -50, 10, '#f47b8c');
  p4heart(c, 10, -56, 7, '#f7a1ad');
  p4heart(c, 34, -44, 6, bodyCol);

  // shutter bump & viewfinder
  c.fillStyle = bodyCol;
  c.beginPath(); c.roundRect(-24, -36, 36, 14, 4); c.fill();
  c.beginPath(); c.roundRect(-42, -33, 14, 7, 2); c.fill();
  // camera body
  c.beginPath(); c.roundRect(-56, -26, 112, 74, 12); c.fill();
  // grip strip + lens rings
  c.strokeStyle = '#ffffff'; c.lineWidth = 3;
  c.beginPath(); c.arc(4, 12, 23, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(4, 12, 15, 0, Math.PI * 2); c.fill();
  c.fillStyle = bodyCol;
  c.beginPath(); c.arc(4, 12, 9, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(-40, -10, 5, 0, Math.PI * 2); c.fill();
  c.fillStyle = accentCol || '#f7a1ad';
  c.beginPath(); c.arc(42, -10, 4, 0, Math.PI * 2); c.fill();
  c.restore();
}

function p4postmarkStamp(c, cx, cy, r, color) {
  c.save();
  c.translate(cx, cy);
  c.strokeStyle = color;
  c.fillStyle = color;
  c.globalAlpha = 0.72;
  c.lineWidth = 2.2;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  c.setLineDash([4, 4]);
  c.lineWidth = 1.6;
  c.beginPath(); c.arc(0, 0, r - 9, 0, Math.PI * 2); c.stroke();
  c.setLineDash([]);
  c.beginPath(); c.arc(0, 0, r - 28, 0, Math.PI * 2); c.stroke();

  const words = 'STAMP · STAMP · STAMP · ';
  c.font = "700 10px 'Courier Prime', monospace";
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < words.length; i++) {
    const a = (i / words.length) * Math.PI * 2 - Math.PI / 2;
    c.save();
    c.rotate(a);
    c.translate(0, -(r - 18));
    c.fillText(words[i], 0, 0);
    c.restore();
  }
  // tiny center flower icon
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    c.beginPath(); c.arc(Math.cos(a) * 10, Math.sin(a) * 10, 5, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fill();
  c.restore();
}

function p4serratedSlot(e, i, x, y, w, h) {
  const c = e.ctx;
  const img = photoShot(e, i);
  if (captureSlotsInto) captureSlotsInto.push({ x, y, w, h });
  const pitch = 18;
  const amp = 9;
  c.save();
  c.beginPath();
  c.moveTo(x, y);
  for (let px = x; px < x + w; px += pitch) {
    const mid = Math.min(x + w, px + pitch / 2);
    const end = Math.min(x + w, px + pitch);
    c.lineTo(mid, y + amp);
    c.lineTo(end, y);
  }
  c.lineTo(x + w, y + h);
  for (let px = x + w; px > x; px -= pitch) {
    const mid = Math.max(x, px - pitch / 2);
    const end = Math.max(x, px - pitch);
    c.lineTo(mid, y + h - amp);
    c.lineTo(end, y + h);
  }
  c.closePath();
  c.clip();
  drawImageCover(c, img, x, y, w, h);
  c.restore();
}

function p4mediaIcon(c, kind, cx, cy, size, color, innerCol) {
  c.save();
  c.translate(cx, cy);
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const s = size;
  if (kind === 'play') {
    c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill();
    c.fillStyle = innerCol || '#ffffff';
    c.beginPath();
    c.moveTo(-s * 0.24, -s * 0.36);
    c.lineTo(s * 0.38, 0);
    c.lineTo(-s * 0.24, s * 0.36);
    c.closePath();
    c.fill();
  } else if (kind === 'prev') {
    c.fillRect(-s * 0.56, -s * 0.45, s * 0.16, s * 0.9);
    c.beginPath();
    c.moveTo(s * 0.44, -s * 0.48);
    c.lineTo(-s * 0.34, 0);
    c.lineTo(s * 0.44, s * 0.48);
    c.closePath();
    c.fill();
  } else if (kind === 'next') {
    c.fillRect(s * 0.4, -s * 0.45, s * 0.16, s * 0.9);
    c.beginPath();
    c.moveTo(-s * 0.44, -s * 0.48);
    c.lineTo(s * 0.34, 0);
    c.lineTo(-s * 0.44, s * 0.48);
    c.closePath();
    c.fill();
  } else if (kind === 'shuffle') {
    c.lineWidth = Math.max(3, s * 0.15);
    c.beginPath();
    c.moveTo(-s * 0.6, -s * 0.35);
    c.bezierCurveTo(-s * 0.1, -s * 0.35, s * 0.1, s * 0.35, s * 0.55, s * 0.35);
    c.moveTo(-s * 0.6, s * 0.35);
    c.bezierCurveTo(-s * 0.1, s * 0.35, s * 0.1, -s * 0.35, s * 0.55, -s * 0.35);
    c.stroke();
    c.beginPath(); c.moveTo(s * 0.38, -s * 0.52); c.lineTo(s * 0.62, -s * 0.35); c.lineTo(s * 0.38, -s * 0.18); c.stroke();
    c.beginPath(); c.moveTo(s * 0.38, s * 0.18); c.lineTo(s * 0.62, s * 0.35); c.lineTo(s * 0.38, s * 0.52); c.stroke();
  } else if (kind === 'repeat') {
    c.lineWidth = Math.max(3, s * 0.15);
    c.beginPath();
    c.roundRect(-s * 0.55, -s * 0.38, s * 1.1, s * 0.76, s * 0.25);
    c.stroke();
    c.beginPath(); c.moveTo(s * 0.14, -s * 0.56); c.lineTo(s * 0.34, -s * 0.38); c.lineTo(s * 0.14, -s * 0.2); c.stroke();
  }
  c.restore();
}

/* ---------- L: cinema ticket (3 photos) ---------- */
function tplCinema(e) {
  const c = e.ctx;
  const cream = '#F4EFE4', stubCream = '#FBF8F1';
  const brown = '#5B4033';
  const ink = '#2D221B';
  const burgundy = '#7E2B2A';
  const miniInk = '#2B221D';
  const miniAccent = '#6E4C3B';
  const miniSubInk = '#7A5949';
  const title1 = tplTextWord(e, 'cinemaTitle', 'CINEMA');
  const title2 = tplTextWord(e, 'cinemaTicket', 'TICKET');
  const admit = word4r('cinemaAdmit', 'ADMIT ONE');
  const stubNo = word4r('cinemaStubNo', '45612389');
  const dateStr = tplTextWord(e, 'cinemaDate', '2026', 'sub');
  const miniNo = word4r('cinemaMiniNo', '9891102');
  const brand = tplTextWord(e, 'cinemaBrand', p4Brand(), 'title');

  if (!e.design) {
    c.fillStyle = cream; c.fillRect(0, 0, 1200, 1800);
    // faint theme-tinted paper speckles
    c.fillStyle = p4Rgba(brown, 0.14);
    for (let i = 0; i < 220; i++) {
      c.beginPath();
      c.arc(prand(i * 13 + 7) * 1200, prand(i * 29 + 11) * 1800, 1.5 + prand(i) * 2, 0, Math.PI * 2);
      c.fill();
    }

    // Center curved edge notches along y=30..250
    c.strokeStyle = p4Rgba(brown, 0.35);
    c.lineWidth = 1.6;
    for (let yy = 52; yy <= 246; yy += 38) {
      c.beginPath(); c.arc(600, yy, 14, Math.PI / 2, Math.PI * 1.5); c.stroke();
      c.beginPath(); c.arc(600, yy, 14, -Math.PI / 2, Math.PI / 2); c.stroke();
    }

    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      const tx = x + 52, ty = 24, tw = 496, th = 236;
      p4concaveTicket(c, tx, ty, tw, th, 26, null, brown, 3);
      p4concaveTicket(c, tx + 9, ty + 9, tw - 18, th - 18, 22, null, brown, 1.5);

      // Left & right stub divider lines + vertical rotated ticket number
      c.save();
      c.strokeStyle = brown; c.lineWidth = 1.5; c.setLineDash([4, 6]);
      c.beginPath();
      c.moveTo(tx + 72, ty + 14); c.lineTo(tx + 72, ty + th - 14);
      c.moveTo(tx + tw - 72, ty + 14); c.lineTo(tx + tw - 72, ty + th - 14);
      c.stroke();
      c.restore();

      const drawWingNum = (wx) => {
        c.save();
        c.translate(wx, ty + th / 2);
        c.rotate(-Math.PI / 2);
        c.fillStyle = brown;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = "600 28px 'Space Grotesk', sans-serif";
        c.fillText(stubNo, 0, 0);
        c.restore();
      };
      drawWingNum(tx + 40);
      drawWingNum(tx + tw - 40);

      // 3 curved flanking stars on each side
      p4star(c, tx + 114, ty + 84, 13, brown);
      p4star(c, tx + 104, ty + 118, 13, brown);
      p4star(c, tx + 114, ty + 152, 13, brown);
      p4star(c, tx + tw - 114, ty + 84, 13, brown);
      p4star(c, tx + tw - 104, ty + 118, 13, brown);
      p4star(c, tx + tw - 114, ty + 152, 13, brown);

      // Main CINEMA / TICKET + ADMIT ONE
      c.fillStyle = brown;
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, title1.toUpperCase(), 76, 260, "'Space Grotesk', sans-serif", 800);
      c.fillText(title1.toUpperCase(), x + 300, 112);
      fitFont(c, title2.toUpperCase(), 76, 260, "'Space Grotesk', sans-serif", 800);
      c.fillText(title2.toUpperCase(), x + 300, 184);

      c.fillStyle = brown;
      c.fillRect(tx + 96, 198, tw - 192, 2.5);
      c.font = "600 24px 'Space Grotesk', sans-serif";
      c.fillText(admit.toUpperCase(), x + 300, 238);
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) p4slot(e, j, x + 46, 294 + j * 366, 508, 342, 0, null, 0);
  }

  if (!e.design) {
    const drawMiniTicket = (cx, cy, rot) => {
      c.save();
      c.translate(cx, cy);
      c.rotate(rot);
      const mw = 356, mh = 188, lx = -mw / 2, ly = -mh / 2;
      c.shadowColor = 'rgba(0,0,0,0.14)'; c.shadowBlur = 12; c.shadowOffsetY = 4;
      p4concaveTicket(c, lx, ly, mw, mh, 18, stubCream, p4Rgba(miniAccent, 0.45), 1.5);
      c.shadowColor = 'transparent';
      p4concaveTicket(c, lx + 7, ly + 7, mw - 14, mh - 14, 15, null, p4Rgba(miniAccent, 0.4), 1.2);

      // Left & right stub wings
      c.save();
      c.strokeStyle = p4Rgba(miniAccent, 0.45); c.lineWidth = 1.2; c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(lx + 42, ly + 10); c.lineTo(lx + 42, ly + mh - 10);
      c.moveTo(lx + mw - 42, ly + 10); c.lineTo(lx + mw - 42, ly + mh - 10);
      c.stroke();
      c.restore();

      const drawMiniNo = (mx, rAngle) => {
        c.save();
        c.translate(mx, 0); c.rotate(rAngle);
        c.fillStyle = miniInk; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = "500 18px 'Space Grotesk', sans-serif";
        c.fillText(miniNo, 0, 0);
        c.restore();
      };
      drawMiniNo(lx + 24, Math.PI / 2);
      drawMiniNo(lx + mw - 24, Math.PI / 2);

      // Projector graphic on left + CINEMA TICKET on right
      p4drawProjector(c, lx + 92, 0, 0.9, miniSubInk);
      c.fillStyle = miniAccent; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.font = "800 32px 'Space Grotesk', sans-serif";
      c.fillText(title1.toUpperCase(), 44, -22);
      c.fillText(title2.toUpperCase(), 44, 14);
      for (let k = 0; k < 6; k++) p4star(c, -22 + k * 24, 30, 6, miniSubInk);
      c.font = "600 14px 'Space Grotesk', sans-serif";
      c.fillText(admit.toUpperCase(), 44, 54);
      c.restore();
    };

    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.font = "500 22px 'Space Grotesk', sans-serif";
      c.fillText(dateStr, x + 44, 1446);

      // Vertical rotated barcode bottom-left
      c.fillStyle = ink;
      p4verticalBarcode(c, x + 22, 1554, 102, 206, 31 + s * 7);

      // Dotted corner rectangle bottom-right
      c.save();
      c.strokeStyle = p4Rgba(ink, 0.72); c.lineWidth = 2; c.setLineDash([7, 7]);
      c.beginPath();
      c.moveTo(x + 158, 1730); c.lineTo(x + 158, 1782);
      c.lineTo(x + 580, 1782); c.lineTo(x + 580, 1522);
      c.stroke();
      c.restore();

      // Overlapping angled back + upright front tickets
      drawMiniTicket(x + 318, 1632, 0.35);
      drawMiniTicket(x + 392, 1482, 0.0);

      // Handwritten signature over bottom
      c.fillStyle = burgundy;
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, brand, 46, 340, "'Dancing Script', cursive", 700);
      c.fillText(brand, x + 310, 1712);
    }
  }
  p4cut(e);
}

/* ---------- M: movie ticket (4 photos) ---------- */
function tplMovie(e) {
  const c = e.ctx;
  const darkBg = '#1C1615';
  const cream = '#F7F1E3';
  const maroon = '#6F1D27';
  const tickerInk = '#2D221D';
  const movieTitle = tplTextWord(e, 'movieTitle', 'Movie');
  const dayText = tplTextWord(e, 'movieDay', 'Now Showing', 'sub');
  const timeText = word4r('movieTime', '19:30');
  const rowLbl = word4r('movieRowLabel', 'Row');
  const rowNum = word4r('movieRow', '01');
  const seatLbl = word4r('movieSeatLabel', 'Seat');
  const seatNum = word4r('movieSeat', '23');
  const tickerWord = word4r('movieTicker', p4Brand().toUpperCase());
  const admitWord = tplTextWord(e, 'movieAdmit', 'ADMIT MORE', 'title');

  if (!e.design) {
    c.fillStyle = darkBg; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const sx = s * 600 + 26, sw = 548, sy = 14, sh = 1772;
      c.fillStyle = cream;
      c.fillRect(sx, sy, sw, sh);

      // Scalloped semicircular perforation edges on left & right of strip
      c.fillStyle = darkBg;
      for (let py = 36; py < 1780; py += 46) {
        c.beginPath(); c.arc(sx, py, 13, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(sx + sw, py, 13, 0, Math.PI * 2); c.fill();
      }

      // Thin double frame border inside ticket
      const bx = sx + 22, by = 38, bw = sw - 44, bh = 1724;
      c.strokeStyle = maroon;
      c.lineWidth = 2.5; c.strokeRect(bx, by, bw, bh);
      c.lineWidth = 1.2; c.strokeRect(bx + 5, by + 5, bw - 10, bh - 10);

      const cx = sx + sw / 2;
      // Cursive "Movie" title + 5 stars
      c.fillStyle = maroon;
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, movieTitle, 88, bw - 60, "'Dancing Script', cursive", 700);
      c.fillText(movieTitle, cx, 132);
      for (let k = 0; k < 5; k++) p4star(c, cx - 80 + k * 40, 168, 14, maroon);

      // 3-column metadata table (Date/Time | Row | Seat)
      const ty = 194, th = 102;
      const col1W = Math.round(bw * 0.46);
      const col2W = Math.round(bw * 0.27);
      c.strokeStyle = maroon; c.lineWidth = 2;
      c.strokeRect(bx, ty, bw, th);
      c.beginPath();
      c.moveTo(bx + col1W, ty); c.lineTo(bx + col1W, ty + th);
      c.moveTo(bx + col1W + col2W, ty); c.lineTo(bx + col1W + col2W, ty + th);
      c.moveTo(bx, ty + 48); c.lineTo(bx + col1W, ty + 48);
      c.stroke();

      c.fillStyle = maroon; c.textAlign = 'center';
      fitFont(c, dayText, 19, col1W - 18, "'Playfair Display', serif", 600);
      c.fillText(dayText, bx + col1W / 2, ty + 31);
      c.font = "800 26px 'Playfair Display', serif";
      c.fillText(timeText, bx + col1W / 2, ty + 84);

      c.font = "600 18px 'Playfair Display', serif";
      c.fillText(rowLbl, bx + col1W + col2W / 2, ty + 30);
      c.fillText(seatLbl, bx + col1W + col2W + (bw - col1W - col2W) / 2, ty + 30);
      c.font = "900 42px 'Abril Fatface', serif";
      c.fillText(rowNum, bx + col1W + col2W / 2, ty + 84);
      c.fillText(seatNum, bx + col1W + col2W + (bw - col1W - col2W) / 2, ty + 84);
    }
  }

  for (let s = 0; s < 2; s++) {
    const sx = s * 600 + 26, sw = 548, bw = sw - 44, bx = sx + 22;
    for (let j = 0; j < 4; j++) p4slot(e, j, bx + 14, 310 + j * 318, bw - 28, 306, 0, maroon, 1.5);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const sx = s * 600 + 26, sw = 548, cx = sx + sw / 2, bx = sx + 22, bw = sw - 44;
      // Micro repeated ticker text line
      c.save();
      c.beginPath(); c.rect(bx + 12, 1580, bw - 24, 30); c.clip();
      c.fillStyle = tickerInk; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = "700 10.5px 'Space Grotesk', sans-serif";
      const unit = tickerWord.toUpperCase();
      const line = Array(10).fill(unit).join(' - ');
      c.fillText(line, cx, 1595);
      c.restore();

      // ★ ADMIT MORE ★
      c.fillStyle = maroon; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, admitWord.toUpperCase(), 44, bw - 90, "'Playfair Display', serif", 900);
      const tw = c.measureText(admitWord.toUpperCase()).width;
      c.fillText(admitWord.toUpperCase(), cx, 1682);
      p4star(c, cx - tw / 2 - 22, 1668, 9, maroon);
      p4star(c, cx + tw / 2 + 22, 1668, 9, maroon);
    }
  }
  p4cut(e);
}

/* ---------- N: day pass / western ticket (3 photos) ---------- */
function tplDayPass(e) {
  const c = e.ctx;
  const paperBg = '#FAF4E8';
  const topBar = '#C83E2B';
  const onTopBar = '#FAF4E8';
  const stubFill = '#F1DFC6';
  const ink = '#231D1A';
  const stubInk = '#231D1A';
  const red = '#C83E2B';
  const onRed = '#FAF4E8';
  const stubRed = '#B83222';
  const brandUpper = p4Brand().toUpperCase();
  const spacedBrand = brandUpper.length <= 16 ? brandUpper.split('').join(' ') : brandUpper;

  if (!e.design) {
    c.fillStyle = paperBg; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      c.fillStyle = topBar; c.fillRect(x, 0, 600, 74);
      c.fillStyle = onTopBar; c.textAlign = 'center'; c.textBaseline = 'middle';
      fitFont(c, spacedBrand, 28, 520, "'Bebas Neue', sans-serif", 700);
      c.fillText(spacedBrand, x + 300, 40);

      p4sun(c, x + 94, 190, 38, red);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      p4label(c, 'ADMIT ONE  ·  ' + String(e.text.sub || '').toUpperCase(), x + 166, 158, 15, ink);
      c.fillStyle = red;
      fitFont(c, String(e.text.title || '').toUpperCase(), 56, 390, "'Abril Fatface', serif", 400);
      c.fillText(String(e.text.title || '').toUpperCase(), x + 166, 230);
      c.fillStyle = ink;
      c.font = "500 18px 'Courier Prime', monospace";
      c.fillText('No. 001044   ·   VALID ALL DAY', x + 40, 270);
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) p4slot(e, j, x + 55, 300 + j * 375, 490, 300, 0, p4Rgba(ink, 0.35), 2);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      c.fillStyle = stubFill; c.fillRect(x + 16, 1400, 568, 384);
      p4perf(c, x + 40, x + 560, 1400, stubRed, 4);

      c.fillStyle = stubRed; c.fillRect(x + 34, 1556, 112, 56);
      c.fillStyle = p4InkFor(stubRed); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = "700 28px 'Bebas Neue', sans-serif";
      c.fillText('TICKET', x + 90, 1586);

      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      p4label(c, brandUpper, x + 178, 1452, 16, stubInk);
      c.fillStyle = stubRed;
      c.font = "700 58px 'Bebas Neue', sans-serif";
      c.fillText(word4r('dayPass', 'DAY PASS'), x + 178, 1608);
      c.fillStyle = stubInk; c.font = "500 18px 'Courier Prime', monospace";
      c.fillText('No. 001044', x + 178, 1650);

      c.fillStyle = stubInk;
      drawBarcodeBars(c, x + 34, 1676, 520, 44, 51 + s * 9);
      c.textAlign = 'center'; c.font = "500 14px 'Courier Prime', monospace";
      c.fillText('0 0 1 0 4 4', x + 300, 1746);
      c.fillStyle = red; c.fillRect(x, 1772, 600, 28);
      void onRed;
    }
  }
  p4cut(e);
}

/* ---------- O: pixelbooth western (3 photos) ---------- */
function tplPixelbooth(e) {
  const c = e.ctx;
  const paper = '#FCF8F0';
  const burgundy = '#5F1622';
  const onBurgundy = '#FCF8F0';
  const frameEdge = '#E5D3C0';
  const camAccent = '#C85342';
  const brand = word4r('pixelBrand', p4Brand().toUpperCase());
  const script1 = tplTextWord(e, 'pixelScript1', 'Special', 'title');
  const script2 = word4r('pixelScript2', 'Day');

  const drawStripScript = (cx, cy, scale) => {
    const sc = scale || 1;
    c.save();
    c.translate(cx, cy);
    if (sc !== 1) c.scale(sc, sc);
    c.rotate(-0.08);
    c.fillStyle = burgundy;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fitFont(c, script1, 78, 260, "'Dancing Script', cursive", 700);
    c.fillText(script1, -18, 0);
    fitFont(c, script2, 78, 220, "'Dancing Script', cursive", 700);
    c.fillText(script2, 36, 56);
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = burgundy; c.fillRect(0, 0, 1200, 1800);
    // Top pixel brand over left strip, bottom pixel brand under right strip
    c.fillStyle = onBurgundy; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "700 16px 'Space Grotesk', sans-serif";
    if ('letterSpacing' in c) c.letterSpacing = '6px';
    c.fillText(brand.toUpperCase(), 300, 30);
    c.fillText(brand.toUpperCase(), 900, 1779);
    if ('letterSpacing' in c) c.letterSpacing = '0px';

    // Both strips use identical ticket card bounds (556x1704 at y=54) and matching divider lines
    for (let s = 0; s < 2; s++) {
      const sx = s * 600 + 22;
      p4fillR(c, sx, 54, 556, 1704, 22, paper);
      c.fillStyle = burgundy;
      [
        [s * 600 + 300, 54, 24], [s * 600 + 300, 1758, 24],
        [sx, 260, 22], [sx + 556, 260, 22],
        [sx, 1490, 22], [sx + 556, 1490, 22]
      ].forEach(([nx, ny, nr]) => {
        c.beginPath(); c.arc(nx, ny, nr, 0, Math.PI * 2); c.fill();
      });
      c.strokeStyle = burgundy; c.lineWidth = 6; c.setLineDash([20, 14]);
      c.beginPath();
      c.moveTo(sx + 30, 260); c.lineTo(sx + 526, 260);
      c.moveTo(sx + 30, 1490); c.lineTo(sx + 526, 1490);
      c.stroke();
      c.setLineDash([]);
    }

    // Barcode at top of Strip 0 and bottom of Strip 1
    c.fillStyle = '#241819';
    drawBarcodeBars(c, 58, 88, 484, 124, 61);
    drawBarcodeBars(c, 658, 1546, 484, 152, 73);
  }

  // Equal photo rows across both strips (484x368 each, aligned at y=290+j*392)
  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) p4slot(e, j, x + 58, 290 + j * 392, 484, 368, 0, frameEdge, 5);
  }

  if (!e.design) {
    drawStripScript(324, 1582, 1);
    p4cameraSticker(c, 128, 1676, 1.05, -0.14, burgundy, camAccent);

    drawStripScript(818, 146, 0.80);
    p4cameraSticker(c, 1084, 158, 0.90, 0.14, burgundy, camAccent);
  }
  p4cut(e);
}

/* ---------- P: airline boarding pass (3 photos) ---------- */
function tplBoarding(e) {
  const c = e.ctx;
  const cream = '#F4ECD8';
  const white = '#FFFFFF';
  const ink0 = '#231E1A';
  const ink1 = '#1D1D1F';
  const spine0 = '#6A1E29';
  const spine1 = '#214A6B';
  const msgCol = '#7A2531';

  const title = word4r('boardingTitle', 'BOARDING PASS');
  const airline1 = word4r('boardingAirline', 'MEMORY');
  const airline2 = word4r('boardingAirlineSub', 'Tab');
  const lany = word4r('boardingLany', p4Brand());
  const airTicket = word4r('boardingAirTicket', 'AIRTICKET');
  const passenger = tplTextWord(e, 'boardingPassenger', 'MT-01', 'title');
  const travelClass = word4r('boardingClass', 'STUDIO');
  const flight = word4r('boardingFlight', 'MT-0424');
  const gate = word4r('boardingGate', '08');
  const seat = word4r('boardingSeat', '20');
  const dateVal = tplTextWord(e, 'boardingDate', 'BOARDING NOW', 'sub');
  const msgLabel = word4r('boardingMsgLabel', 'MESSAGE:');
  const msgBody = tplTextWord(e, 'boardingMsg', 'Capturing every\nsmile and candid\nmoment together', 'note');

  const drawSpine = (sx, bgCol) => {
    c.fillStyle = bgCol;
    c.fillRect(sx, 0, 100, 1800);
    c.save();
    c.fillStyle = p4InkFor(bgCol);
    c.textBaseline = 'middle'; c.textAlign = 'center';

    const drawVText = (txt, cy, font) => {
      c.save();
      c.translate(sx + 50, cy);
      c.rotate(Math.PI / 2);
      c.font = font;
      c.fillText(txt, 0, 0);
      c.restore();
    };
    drawVText(title.toUpperCase(), 240, "700 44px 'Playfair Display', serif");

    // Multi-style airline mark
    c.save();
    c.translate(sx + 50, 675);
    c.rotate(Math.PI / 2);
    c.font = "700 32px 'Playfair Display', serif";
    c.fillText(airline1.toUpperCase(), -18, -4);
    c.font = "italic 600 22px 'Dancing Script', cursive";
    c.fillText(airline2, 34, 8);
    c.restore();

    // Studio signature + sparkles
    c.save();
    c.translate(sx + 50, 1085);
    c.rotate(Math.PI / 2);
    fitFont(c, '✦  ' + lany + '  ✦', 34, 240, "'Dancing Script', cursive", 'italic 600');
    c.fillText('✦  ' + lany + '  ✦', 0, 0);
    c.restore();

    drawVText(airTicket.toUpperCase(), 1530, "700 44px 'Playfair Display', serif");
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = cream; c.fillRect(0, 0, 600, 1800);
    c.fillStyle = white; c.fillRect(600, 0, 600, 1800);
    drawSpine(500, spine0);
    drawSpine(1100, spine1);
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) p4serratedSlot(e, j, x + 42, 70 + j * 398, 434, 366);
  }

  if (!e.design) {
    // Circular stamps overlapping photo 3 & spine
    p4postmarkStamp(c, 498, 1228, 64, spine0);
    p4postmarkStamp(c, 1098, 1228, 64, spine1);

    // Left Strip Bottom: Rotated vertical metadata + vertical personal message + barcode
    c.save();
    c.translate(0, 1280);
    // Vertical personal message column on left edge
    c.save();
    c.translate(92, 240);
    c.rotate(Math.PI / 2);
    c.fillStyle = ink0; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = "600 18px 'Space Grotesk', sans-serif";
    c.fillText(msgLabel, -170, -40);
    c.fillStyle = msgCol;
    c.font = "italic 700 22px 'Space Grotesk', sans-serif";
    String(msgBody).split(/\r?\n/).slice(0, 3).forEach((ln, idx) => {
      c.fillText(ln, -170, -10 + idx * 25);
    });
    c.restore();

    // Rotated boarding pass ticket table in right section of Strip 0 footer
    c.save();
    c.translate(320, 250);
    c.rotate(Math.PI / 2);
    c.fillStyle = ink0; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = "600 18px 'Space Grotesk', sans-serif";
    c.fillText('PASSENGER :', -180, -120);
    c.font = "700 18px 'Space Grotesk', sans-serif";
    c.fillText(passenger.toUpperCase(), -180, -96);

    c.font = "600 18px 'Space Grotesk', sans-serif";
    c.fillText('CLASS :', 30, -120);
    c.font = "700 18px 'Space Grotesk', sans-serif";
    c.fillText(travelClass.toUpperCase(), 30, -96);

    c.fillRect(-180, -76, 130, 5);
    p4plane(c, 0, -74, 18, ink0);
    c.fillRect(30, -76, 130, 5);

    const drawColItem = (lbl, val, cx, cy) => {
      c.font = "600 14px 'Space Grotesk', sans-serif"; c.fillText(lbl, cx, cy);
      c.font = "700 15px 'Space Grotesk', sans-serif"; c.fillText(String(val || '').toUpperCase(), cx, cy + 20);
    };
    drawColItem('FLIGHT', flight, -180, -42);
    drawColItem('GATE', gate, -180, 12);
    drawColItem('SEAT', seat, -180, 66);
    drawColItem('DATE', dateVal, 30, -42);
    drawColItem('BOARDING TIME', dateVal, 30, 12);
    drawBarcodeBars(c, 30, 54, 145, 58, 71);
    c.restore();
    c.restore();

    // Right Strip Bottom: Clean upright horizontal boarding pass stub
    const rx = 640;
    c.fillStyle = ink1; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = "500 20px 'Space Grotesk', sans-serif";
    c.fillText('PASSENGER :', rx, 1318);
    c.font = "700 20px 'Space Grotesk', sans-serif";
    c.fillText(passenger.toUpperCase(), rx, 1344);

    c.font = "500 20px 'Space Grotesk', sans-serif";
    c.fillText('CLASS :', rx + 260, 1318);
    c.font = "700 20px 'Space Grotesk', sans-serif";
    c.fillText(travelClass.toUpperCase(), rx + 260, 1344);

    c.fillRect(rx, 1384, 155, 6);
    p4plane(c, rx + 218, 1387, 20, ink1);
    c.fillRect(rx + 280, 1384, 156, 6);

    const drawMeta = (lbl, val, mx, my) => {
      c.font = "500 17px 'Space Grotesk', sans-serif"; c.fillText(lbl, mx, my);
      c.font = "700 18px 'Space Grotesk', sans-serif"; c.fillText(String(val || '').toUpperCase(), mx, my + 24);
    };
    drawMeta('FLIGHT', flight, rx, 1446);
    drawMeta('GATE', gate, rx, 1514);
    drawMeta('SEAT', seat, rx, 1582);

    drawMeta('DATE', dateVal, rx + 260, 1446);
    drawMeta('BOARDING TIME', dateVal, rx + 260, 1514);
    drawBarcodeBars(c, rx + 190, 1566, 246, 74, 79);
  }
  p4cut(e);
}

/* ---------- Q: music player / playlist (3 photos, light + dark) ---------- */
function tplPlaylist(e) {
  const c = e.ctx;
  const themes = [
    {
      bg: '#F4EFE4',
      card: '#18181A',
      titleInk: '#1E1B18',
      line: '#1E1B18',
      ink: '#FFFFFF',
      muted: '#B3B3B3',
      trackBg: 'rgba(255,255,255,0.28)',
      playBtn: '#FFFFFF',
      playTri: '#18181A'
    },
    {
      bg: '#1F3A32',
      card: '#FFFFFF',
      titleInk: '#F7F5EE',
      line: '#F7F5EE',
      ink: '#18181A',
      muted: '#6B6B6E',
      trackBg: 'rgba(24,24,26,0.20)',
      playBtn: '#1DB954',
      playTri: '#FFFFFF'
    }
  ];
  const playlist = tplTextWord(e, 'playlist', p4Brand() + ' Playlist', 'title');
  const songs = [
    { title: word4r('song1', 'GOLDEN HOUR'), artist: word4r('artist1', p4Brand()) },
    { title: word4r('song2', 'BEST MEMORIES'), artist: word4r('artist2', 'Studio Sessions') }
  ];

  for (let s = 0; s < 2; s++) {
    const x = s * 600, th = themes[s];
    if (!e.design) {
      c.fillStyle = th.bg; c.fillRect(x, 0, 600, 1800);

      // Header text + horizontal hairline to right edge
      c.fillStyle = th.titleInk;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      fitFont(c, playlist, 32, 330, "'Playfair Display', serif", 700);
      c.fillText(playlist, x + 52, 86);
      const pw = c.measureText(playlist).width;
      const lineStart = Math.min(x + 430, x + 52 + pw + 22);
      c.fillStyle = th.line;
      c.fillRect(lineStart, 75, x + 548 - lineStart, 3.5);

      // Phone pill container with gentle drop shadow
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.18)'; c.shadowBlur = 24; c.shadowOffsetY = 12;
      p4fillR(c, x + 48, 128, 504, 1580, 56, th.card);
      c.restore();
    }

    for (let j = 0; j < 3; j++) p4slot(e, j, x + 92, 182 + j * 432, 416, 412, 0, null, 0);

    if (!e.design) {
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillStyle = th.ink;
      fitFont(c, songs[s].title.toUpperCase(), 21, 412, "'Space Grotesk', sans-serif", 500);
      c.fillText(songs[s].title.toUpperCase(), x + 94, 1492);
      c.fillStyle = th.muted;
      c.font = "500 18px 'Space Grotesk', sans-serif";
      c.fillText(songs[s].artist, x + 94, 1522);

      // Progress line + active dot
      const px = x + 94, py = 1564, pw = 412;
      c.fillStyle = th.trackBg;
      c.fillRect(px, py, pw, 3);
      c.fillStyle = th.ink;
      c.fillRect(px, py, pw * 0.25, 3);
      c.beginPath(); c.arc(px + pw * 0.25, py + 1.5, 9, 0, Math.PI * 2); c.fill();

      // 5 clean vector icons (Shuffle | Prev | Big Play Circle | Next | Repeat)
      const cy = 1638;
      p4mediaIcon(c, 'shuffle', x + 120, cy, 24, th.ink);
      p4mediaIcon(c, 'prev',    x + 206, cy, 24, th.ink);
      p4mediaIcon(c, 'play',    x + 300, cy, 38, th.playBtn, th.playTri);
      p4mediaIcon(c, 'next',    x + 394, cy, 24, th.ink);
      p4mediaIcon(c, 'repeat',  x + 480, cy, 24, th.ink);
    }
  }
  p4cut(e);
}

/* ---------- R: memory tab news (4 photos, double strip) ---------- */
function tplNews(e) {
  const c = e.ctx;
  const paper = '#F4F1EA', ink = '#171717';
  const mast = tplTextWord(e, 'newsTitle', p4Brand() + ' News', 'title');
  const lead = word4r('newsLead', 'Moments in every frame');
  const headline = word4r('newsHeadline', p4Brand().toUpperCase());
  const footer = word4r('newsFooter', p4Brand());

  if (!e.design) {
    c.fillStyle = paper; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 28, rw = 544;
      c.fillStyle = ink;
      // Top double rule
      c.fillRect(lx, 26, rw, 4);
      c.fillRect(lx, 34, rw, 1.5);

      // Editorial serif masthead
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, mast, 44, rw - 10, "'Playfair Display', serif", 900);
      c.fillText(mast, x + 300, 82);

      c.fillRect(lx, 96, rw, 1.8);

      // Script lead-in + uppercase serif headline
      fitFont(c, lead, 54, rw - 16, "'Alex Brush', cursive", 400);
      c.fillText(lead, x + 300, 152);
      fitFont(c, headline.toUpperCase(), 62, rw - 10, "'Playfair Display', serif", 800);
      c.fillText(headline.toUpperCase(), x + 300, 214);

      c.fillRect(lx, 232, rw, 1.8);
      c.fillRect(lx, 240, rw, 3);
    }
  }

  // 4 stacked crisp photos
  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 4; j++) p4slot(e, j, x + 28, 258 + j * 362, 544, 344, 0, null, 0);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 28, rw = 544;
      c.fillStyle = ink;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const foot = `✦ ${footer} ✦`;
      c.font = "400 32px 'Alex Brush', cursive";
      const fw = c.measureText(foot).width;
      c.fillText(foot, x + 300, 1732);

      c.fillRect(lx, 1732, Math.max(20, (rw - fw) / 2 - 14), 1.8);
      c.fillRect(x + 300 + fw / 2 + 14, 1732, Math.max(20, (rw - fw) / 2 - 14), 1.8);
      c.fillRect(lx, 1758, rw, 1.5);
      c.fillRect(lx, 1764, rw, 3);
    }
  }
  p4cut(e);
}

/* ---------- S: catch yours (3 angled polaroids + ticket) ---------- */
function tplCatchYours(e) {
  const c = e.ctx;
  const outerBg = '#9E2A3B';
  const cream = '#FBF4E8';
  const heartCol = '#D64550';
  const ticketFill = '#F6DCD5';
  const ink = '#2B1F1D';
  const ticketInk = '#3D2224';
  const cardBg = '#FFFFFF';
  const cardInk = '#2B1F1D';

  const catch1 = tplTextWord(e, 'catchTitle', 'Catch', 'title');
  const catch2 = word4r('catchTitle2', 'Yours');
  const note = tplTextWord(e, 'catchNote', 'Chilling out', 'note');
  const pBrand = word4r('catchPhotoBrand', p4Brand().toUpperCase().replace(/\s+/, '\n'));
  const tTitle = word4r('catchSub', 'PHOTO\nTICKET');
  const dayPass = word4r('dayPass', 'DAY PASS');
  const passNo = word4r('catchPassNo', 'No. 001064');
  const col1 = word4r('catchColDay', 'Day');
  const col2 = word4r('catchColMonth', 'Month');
  const col3 = word4r('catchColYear', 'Year');
  const col4 = word4r('catchColDest', 'Destination');

  if (!e.design) {
    c.fillStyle = outerBg; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      c.fillStyle = cream;
      c.fillRect(x + 22, 26, 556, 1748);

      // Stacked slanted "Catch / Yours" + flanking painterly hearts
      c.save();
      c.translate(x + 300, 122);
      c.rotate(-0.06);
      c.fillStyle = heartCol;
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, catch1, 88, 340, "'Dancing Script', cursive", 700);
      c.fillText(catch1, 0, -10);
      fitFont(c, catch2, 86, 340, "'Dancing Script', cursive", 700);
      c.fillText(catch2, 0, 62);
      c.restore();

      p4painterlyHeart(c, x + 78, 176, 18, -0.25, heartCol);
      p4painterlyHeart(c, x + 516, 86, 26, 0.25, heartCol);
    }
  }

  const polaroids = [
    { cx: 300, cy: 438, rot: -0.025, type: 'hearts' },
    { cx: 305, cy: 850, rot: 0.026,  type: 'note' },
    { cx: 298, cy: 1262, rot: -0.015, type: 'brand' }
  ];

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    polaroids.forEach((p, idx) => {
      const w = 434, h = 304;
      c.save();
      c.translate(x + p.cx, p.cy);
      c.rotate(p.rot);
      if (!e.design) {
        c.shadowColor = 'rgba(0,0,0,0.18)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
        c.fillStyle = cardBg;
        c.fillRect(-w / 2 - 26, -h / 2 - 22, w + 52, h + 92);
        c.shadowColor = 'transparent';
      }
      designSlot(e, photoShot(e, idx), -w / 2, -h / 2, w, h, 0, blankMode ? 'PHOTO ' + (idx + 1) : null);

      if (!e.design && !blankMode) {
        if (p.type === 'note') {
          c.fillStyle = cardInk; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
          fitFont(c, note, 34, 340, "'Alex Brush', cursive", 400);
          c.fillText(note, -w / 2, h / 2 + 48);
        } else if (p.type === 'brand') {
          c.fillStyle = cardInk; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
          const lines = String(pBrand).split(/\r?\n/);
          c.font = "800 22px 'Space Grotesk', sans-serif";
          c.fillText((lines[0] || 'MEMORY').toUpperCase(), w / 2 - 36, h / 2 + 28);
          if (lines[1]) c.fillText(lines[1].toUpperCase(), w / 2 - 36, h / 2 + 52);
        }
      }
      c.restore();

      if (!e.design && p.type === 'hearts') {
        p4painterlyHeart(c, x + 448, p.cy + 148, 12, -0.1, heartCol);
        p4painterlyHeart(c, x + 516, p.cy + 178, 28, 0.16, heartCol);
      }
    });
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      // Tilted ticket stub at bottom
      c.save();
      c.translate(x + 252, 1638);
      c.rotate(-0.025);
      const tw = 424, th = 166, lx = -tw / 2, ly = -th / 2;
      c.shadowColor = 'rgba(0,0,0,0.16)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
      c.fillStyle = ticketFill; c.fillRect(lx, ly, tw, th);
      c.shadowColor = 'transparent';

      // Inner hairline + perforated stub cut line
      c.strokeStyle = p4Rgba(ticketInk, 0.48); c.lineWidth = 1.5;
      c.strokeRect(lx + 10, ly + 10, tw - 20, th - 20);
      c.save();
      c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(lx + 292, ly); c.lineTo(lx + 292, ly + th); c.stroke();
      c.restore();

      // Main ticket section
      c.fillStyle = ticketInk; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      const tLines = String(tTitle).split(/\r?\n/);
      c.font = "800 29px 'Playfair Display', serif";
      c.fillText((tLines[0] || 'PHOTO').toUpperCase(), lx + 150, ly + 48);
      if (tLines[1]) c.fillText(tLines[1].toUpperCase(), lx + 150, ly + 78);

      // Day | Month | Year | Destination mini form table
      const tx = lx + 30, ty = ly + 92, colXs = [0, 40, 90, 134, 232];
      c.strokeStyle = p4Rgba(ticketInk, 0.55); c.lineWidth = 1;
      c.beginPath();
      c.moveTo(tx, ty + 14); c.lineTo(tx + 232, ty + 14);
      colXs.slice(1, 4).forEach(ox => { c.moveTo(tx + ox, ty); c.lineTo(tx + ox, ty + 32); });
      c.stroke();

      c.font = "600 9px 'Space Grotesk', sans-serif";
      c.fillText(col1, tx + 20, ty + 10);
      c.fillText(col2, tx + 65, ty + 10);
      c.fillText(col3, tx + 112, ty + 10);
      c.fillText(col4, tx + 183, ty + 10);

      c.textAlign = 'left';
      c.font = "500 10px 'Space Grotesk', sans-serif";
      c.fillText(passNo, lx + 30, ly + th - 18);

      // Right stub section
      c.fillText(passNo, lx + 302, ly + 26);
      c.textAlign = 'center';
      const dpParts = String(dayPass).split(/\s+/);
      c.font = "600 20px 'Space Grotesk', sans-serif";
      c.fillText((dpParts[0] || 'DAY').toUpperCase(), lx + 354, ly + 72);
      if (dpParts[1]) c.fillText(dpParts.slice(1).join(' ').toUpperCase(), lx + 354, ly + 96);
      c.font = "500 8px 'Space Grotesk', sans-serif";
      c.fillText(`${col1}  ${col2}  ${col3}`, lx + 354, ly + 118);
      c.restore();

      // Flanking bottom-right hearts
      p4painterlyHeart(c, x + 520, 1624, 24, 0.14, heartCol);
      p4painterlyHeart(c, x + 530, 1684, 13, 0.18, heartCol);
      void ink;
    }
  }
  p4cut(e);
}

/* ---------- T: a tiny archive (3 photos, torn parchment + vintage camera) ---------- */
function p4tornParchmentCard(c, x, y, w, h, seed) {
  c.save();
  const buildPath = (pad) => {
    c.beginPath();
    const x0 = x - pad, y0 = y - pad, ww = w + pad * 2, hh = h + pad * 2;
    const step = 12;
    c.moveTo(x0, y0);
    for (let px = x0 + step; px <= x0 + ww; px += step) {
      const jit = (prand(seed + px * 0.37) - 0.5) * 9 - (px > x0 + ww * 0.45 && px < x0 + ww * 0.8 ? 5 : 0);
      c.lineTo(px, y0 + jit);
    }
    for (let py = y0 + step; py <= y0 + hh; py += step) {
      const jit = (prand(seed + py * 0.53 + 111) - 0.5) * 8;
      c.lineTo(x0 + ww + jit, py);
    }
    for (let px = x0 + ww - step; px >= x0; px -= step) {
      const jit = (prand(seed + px * 0.41 + 222) - 0.5) * 10;
      c.lineTo(px, y0 + hh + jit);
    }
    for (let py = y0 + hh - step; py >= y0; py -= step) {
      const jit = (prand(seed + py * 0.47 + 333) - 0.5) * 8;
      c.lineTo(x0 + jit, py);
    }
    c.closePath();
  };

  // soft lift shadow + parchment paper fill
  c.shadowColor = 'rgba(0,0,0,0.34)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
  buildPath(0);
  const grad = c.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#F3E7CC');
  grad.addColorStop(0.5, '#E9D8B4');
  grad.addColorStop(1, '#DFCAA0');
  c.fillStyle = grad;
  c.fill();
  c.shadowColor = 'transparent';

  // clipped aging spots & subtle curled edge highlight
  buildPath(0);
  c.clip();
  c.fillStyle = 'rgba(138, 102, 56, 0.08)';
  for (let i = 0; i < 42; i++) {
    c.beginPath();
    c.arc(x + prand(seed + i * 7) * w, y + prand(seed + i * 13) * h, 6 + prand(seed + i * 19) * 18, 0, Math.PI * 2);
    c.fill();
  }
  // torn light edge bevel along top/bottom
  c.strokeStyle = 'rgba(255,250,240,0.65)'; c.lineWidth = 4;
  c.stroke();
  c.restore();
}

function p4vintageRangefinderCamera(c, cx, bottomY, w) {
  c.save();
  const topY = bottomY - 192;
  const x = cx - w / 2;

  // shutter button + left rewind knob + right film wind dial
  const metalGrad = c.createLinearGradient(x, topY, x + w, topY);
  metalGrad.addColorStop(0, '#D4D6D9');
  metalGrad.addColorStop(0.25, '#F3F4F6');
  metalGrad.addColorStop(0.5, '#B7BAC0');
  metalGrad.addColorStop(0.75, '#EFF1F3');
  metalGrad.addColorStop(1, '#AEB2B7');

  // Rewind knob (left)
  c.fillStyle = '#9EA2A8';
  c.fillRect(x + 28, topY - 22, 62, 22);
  c.fillStyle = metalGrad;
  p4fillR(c, x + 22, topY - 28, 74, 14, 4, metalGrad);
  // Knurl vertical ribs on dials
  c.strokeStyle = 'rgba(40,42,46,0.38)'; c.lineWidth = 2;
  for (let kx = x + 26; kx < x + 94; kx += 6) {
    c.beginPath(); c.moveTo(kx, topY - 28); c.lineTo(kx, topY - 14); c.stroke();
  }

  // Right advance dial
  c.fillStyle = '#8C9096';
  p4fillR(c, x + w - 102, topY - 18, 72, 18, 4, '#A9ADB3');
  for (let kx = x + w - 98; kx < x + w - 34; kx += 6) {
    c.beginPath(); c.moveTo(kx, topY - 18); c.lineTo(kx, topY); c.stroke();
  }

  // Main chrome top deck
  c.fillStyle = metalGrad;
  p4fillR(c, x, topY, w, 92, 14, metalGrad);
  c.strokeStyle = '#5F6368'; c.lineWidth = 2; c.stroke();

  // Horizontal chrome trim ribs
  c.strokeStyle = 'rgba(80,84,90,0.45)'; c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(x + 6, topY + 14); c.lineTo(x + w - 6, topY + 14);
  c.moveTo(x + 6, topY + 86); c.lineTo(x + w - 6, topY + 86);
  c.stroke();

  // Left viewfinder window
  p4fillR(c, x + 46, topY + 26, 62, 46, 5, '#25272A');
  p4strokeR(c, x + 46, topY + 26, 62, 46, 5, '#EEF0F2', 3);
  p4fillR(c, x + 56, topY + 34, 42, 30, 3, '#101214');

  // Right rangefinder + flash sync windows
  p4fillR(c, x + w - 122, topY + 22, 82, 54, 4, '#232528');
  p4strokeR(c, x + w - 122, topY + 22, 82, 54, 4, '#E8EAED', 3);
  p4fillR(c, x + w - 110, topY + 30, 58, 38, 3, '#121518');

  // Black textured leatherette lower body
  const bodyY = topY + 92;
  c.fillStyle = '#18181A';
  c.fillRect(x + 2, bodyY, w - 4, bottomY - bodyY);
  c.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 180; i++) {
    c.fillRect(x + 8 + prand(i * 11) * (w - 16), bodyY + 4 + prand(i * 19) * (bottomY - bodyY - 8), 2.5, 2.5);
  }

  // Self-timer lever & small port
  c.fillStyle = '#CFD3D7';
  c.beginPath(); c.arc(x + w - 90, bodyY + 48, 13, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1D1E20';
  c.beginPath(); c.arc(x + w - 90, bodyY + 48, 6, 0, Math.PI * 2); c.fill();

  // Top center chrome lens ring protruding from bottom center
  const lx = cx, ly = bottomY + 34, lr = 112;
  c.fillStyle = '#D7DADF';
  c.beginPath(); c.arc(lx, ly, lr, Math.PI, 0); c.fill();
  c.strokeStyle = '#6A6E74'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#202224';
  c.beginPath(); c.arc(lx, ly, lr - 16, Math.PI, 0); c.fill();
  c.strokeStyle = '#9EA2A8'; c.lineWidth = 4;
  c.beginPath(); c.arc(lx, ly, lr - 26, Math.PI, 0); c.stroke();
  c.fillStyle = '#0B0D10';
  c.beginPath(); c.arc(lx, ly, lr - 36, Math.PI, 0); c.fill();
  c.restore();
}

function tplTinyArchive(e) {
  const c = e.ctx;
  const burgundy = '#5C1823';
  const cream = '#F4E8D1';
  const caption = tplTextWord(e, 'tinyArchiveCaption', 'A tiny archive', 'note');

  const frames = [
    { px: 128, py: 98,  pw: 344, ph: 256, cx: 92, cy: 52,  cw: 416, ch: 356, seed: 11 },
    { px: 128, py: 536, pw: 344, ph: 434, cx: 92, cy: 484, cw: 416, ch: 534, seed: 47 },
    { px: 128, py: 1130, pw: 344, ph: 252, cx: 92, cy: 1084, cw: 416, ch: 352, seed: 89 }
  ];

  if (!e.design) {
    c.fillStyle = burgundy; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      frames.forEach(f => p4tornParchmentCard(c, x + f.cx, f.cy, f.cw, f.ch, f.seed + s * 17));
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    frames.forEach((f, j) => p4slot(e, j, x + f.px, f.py, f.pw, f.ph, 0, null, 0));
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      c.fillStyle = cream;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      fitFont(c, caption, 40, 420, "'Playfair Display', serif", 'italic 400');
      c.fillText(caption, x + 86, 1556);
      p4vintageRangefinderCamera(c, x + 300, 1800, 560);
    }
  }
  p4cut(e);
}

/* ---------- U: breaking news editorial (4 photos, 2x6x2) ---------- */
function tplBreakingNews(e) {
  const c = e.ctx;
  const paper = '#F3EFE4', ink = '#181818';
  const bName = p4Brand();
  const title = tplTextWord(e, 'bnTitle', 'BREAKING NEWS', 'title');
  const dateStr = tplTextWord(e, 'bnDate', 'EDITION 01', 'sub');
  const brand = word4r('bnBrand', bName);
  const location = word4r('bnLocation', 'Studio Edition');
  const headline = word4r('bnHeadline', 'FRAMED BEYOND\nTHE ORDINARY');
  const col1Body = word4r('bnCol1Body', 'Filled with stylish outfits and confident poses, the crew set a new standard for what playful snapshots should look like. Friends stepped into the booth, framed their best angles, and walked away with keepsakes worth keeping.');
  const kicker = word4r('bnKicker', 'SOMEONE HAS\nBEEN SNAPPED\nIN A COOL\nPHOTO BOOTH\nAT ' + bName.toUpperCase());
  const dropChar = word4r('bnCol2Drop', 'A');
  const col2Body = word4r('bnCol2Body', 't the corner studio, friends gathered to freeze a fleeting afternoon into crisp newsprint keepsakes. With every flash of the shutter, candid laughter turned into front-page memories stamped in style.');
  const footer = word4r('bnFooter', bName.toUpperCase() + ' STUDIO');

  if (!e.design) {
    c.fillStyle = paper; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 34, rw = 532;
      // 4 corner registration squares
      c.fillStyle = ink;
      c.fillRect(x + 28, 22, 16, 16);
      c.fillRect(x + 600 - 44, 22, 16, 16);
      c.fillRect(x + 28, 1762, 16, 16);
      c.fillRect(x + 600 - 44, 1762, 16, 16);

      // Masthead
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, title.toUpperCase(), 66, rw, "'Playfair Display', serif", 900);
      c.fillText(title.toUpperCase(), x + 300, 142);

      // Thin rules + subbar
      c.fillRect(lx, 164, rw, 2);
      c.font = "500 17px 'Playfair Display', serif";
      c.textAlign = 'left';
      c.fillText(dateStr, lx, 194);
      c.textAlign = 'right';
      c.fillText(location, lx + rw, 194);

      // Center bullets + diamond crest + brand
      c.textAlign = 'center';
      c.beginPath(); c.arc(x + 178, 188, 2.5, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(x + 422, 188, 2.5, 0, Math.PI * 2); c.fill();
      c.font = "800 20px 'Space Grotesk', sans-serif";
      c.fillText('❖ ' + brand, x + 300, 195);

      c.fillRect(lx, 214, rw, 2);
    }
  }

  // Asymmetric 2x2 photo layout (4 poses)
  for (let s = 0; s < 2; s++) {
    const x = s * 600, lx = x + 34, colW = 258, rx = lx + colW + 16;
    p4slot(e, 0, lx, 238, colW, 404, 0, null, 0);
    p4slot(e, 1, rx, 238, colW, 444, 0, null, 0);
    p4slot(e, 2, lx, 840, colW, 456, 0, null, 0);
    p4slot(e, 3, rx, 858, colW, 434, 0, null, 0);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 34, colW = 258, rx = lx + colW + 16;
      c.fillStyle = ink;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';

      // Middle-left uppercase headline under photo 1
      String(headline).split(/\r?\n/).slice(0, 3).forEach((ln, idx) => {
        fitFont(c, ln.toUpperCase(), 29, colW, "'Playfair Display', serif", 600);
        c.fillText(ln.toUpperCase(), lx, 686 + idx * 34);
      });

      // Middle-right tiny editorial paragraph under photo 2
      c.font = "400 10px 'Playfair Display', serif";
      const midLines = typeof wrapTextLines === 'function' ? wrapTextLines(c, col1Body, colW) : [col1Body];
      midLines.slice(0, 9).forEach((ln, idx) => {
        c.fillText(ln, rx, 706 + idx * 14);
      });

      // Bottom-left stacked bold kicker under photo 3
      String(kicker).split(/\r?\n/).slice(0, 6).forEach((ln, idx) => {
        fitFont(c, ln.toUpperCase(), 26, colW, "'Playfair Display', serif", 700);
        c.fillText(ln.toUpperCase(), lx, 1344 + idx * 32);
      });

      // Bottom-right drop-cap article under photo 4
      c.font = "700 50px 'Playfair Display', serif";
      const dropStr = (dropChar || 'A').slice(0, 1).toUpperCase();
      c.fillText(dropStr, rx, 1352);
      const dw = Math.ceil(c.measureText(dropStr).width) + 8;

      c.font = "400 10.5px 'Playfair Display', serif";
      const words = String(col2Body || '').trim().split(/\s+/);
      let cur = '', lineIdx = 0;
      const lines = [];
      for (let wi = 0; wi < words.length; wi++) {
        const avail = lineIdx < 3 ? (colW - dw) : colW;
        const test = cur ? cur + ' ' + words[wi] : words[wi];
        if (c.measureText(test).width > avail && cur) {
          lines.push({ text: cur, indent: lineIdx < 3 ? dw : 0 });
          cur = words[wi];
          lineIdx++;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push({ text: cur, indent: lineIdx < 3 ? dw : 0 });
      lines.slice(0, 14).forEach((item, idx) => {
        c.fillText(item.text, rx + item.indent, 1318 + idx * 15);
      });

      // Bottom credit centered
      c.textAlign = 'center';
      c.font = "700 13px 'Space Grotesk', sans-serif";
      c.fillText(footer.toUpperCase(), x + 300, 1756);
    }
  }
  p4cut(e);
}

/* ---------- V: retro social feed (3 photos, 2x6x2) ---------- */
function tplFriendster(e) {
  const c = e.ctx;
  const bName = p4Brand();
  const outerBg = '#E5ECF4';
  const white = '#FFFFFF';
  const ink = '#1C2430';
  const border = '#B8C7D9';
  const navBlue = '#4A77B5';
  const onNav = '#FFFFFF';
  const linkBlue = '#2B5B9E';
  const cmtHeadBg = '#D8E3F0';
  const cmtRowBg = '#F4F7FB';

  const tab1 = word4r('frTab1', 'Home');
  const tab2 = word4r('frTab2', bName);
  const tab3 = word4r('frTab3', 'Social');
  const banner = word4r('frBanner', 'Posts');
  const prof = word4r('frProfile', 'Profile');
  const profSub = word4r('frProfileSub', 'you');
  const editLbl = word4r('frEditProfile', 'Edit Profile');
  const caption = tplTextWord(e, 'frCaption', 'Nostalgia hits hard with this one\nBEST DAY EVER', 'note');
  const cmtHead = word4r('frCommentsHead', 'Comments');
  const c1u = word4r('frComment1User', bName);
  const c1t = word4r('frComment1Text', "IT'S NICE :)");
  const c2u = word4r('frComment2User', 'Bestie');
  const c2t = word4r('frComment2Text', 'frame this forever!');

  if (!e.design) {
    c.fillStyle = outerBg; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600, bx = x + 24, bw = 552, by = 60, bh = 1712;

      // Outer card background
      c.fillStyle = white;
      c.fillRect(bx, by, bw, bh);

      // Top browser tabs above Posts header
      const tabs = [
        { tx: x + 98,  tw: 122, label: tab1 },
        { tx: x + 226, tw: 210, label: tab2 },
        { tx: x + 442, tw: 134, label: tab3 }
      ];
      tabs.forEach(tb => {
        c.fillStyle = white;
        c.strokeStyle = border; c.lineWidth = 2;
        c.fillRect(tb.tx, 6, tb.tw, 54);
        c.strokeRect(tb.tx, 6, tb.tw, 54);
        c.fillStyle = linkBlue;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        fitFont(c, tb.label, 25, tb.tw - 14, "'Playfair Display', serif", 700);
        c.fillText(tb.label, tb.tx + tb.tw / 2, 34);
      });

      // Outer card frame + Posts header
      c.strokeStyle = border; c.lineWidth = 2;
      c.strokeRect(bx, by, bw, bh);
      c.fillStyle = navBlue;
      c.fillRect(bx, by, bw, 56);
      c.fillStyle = onNav; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.font = "500 30px 'Playfair Display', serif";
      c.fillText(banner, bx + 18, by + 29);

      // Profile row
      c.fillStyle = cmtHeadBg;
      c.fillRect(bx + 26, 152, 54, 54);
      c.fillStyle = ink; c.textBaseline = 'alphabetic';
      c.font = "700 25px 'Playfair Display', serif";
      c.fillText(prof, bx + 92, 178);
      c.fillStyle = '#5B697A';
      c.font = "500 18px 'Playfair Display', serif";
      c.fillText(profSub, bx + 92, 200);
      c.fillStyle = ink; c.textAlign = 'right';
      c.font = "700 20px 'Playfair Display', serif";
      c.fillText(editLbl, bx + bw - 26, 198);
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600, bx = x + 24, bw = 552;
    for (let j = 0; j < 3; j++) p4slot(e, j, bx + 26, 212 + j * 360, bw - 52, 336, 0, null, 0);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, bx = x + 24, bw = 552;
      c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      String(caption).split(/\r?\n/).slice(0, 2).forEach((ln, idx) => {
        fitFont(c, ln, 25, bw - 56, "'Playfair Display', serif", 500);
        c.fillText(ln, bx + 26, 1348 + idx * 32);
      });

      // Comments box at bottom
      const cy = 1430;
      c.fillStyle = cmtHeadBg;
      c.fillRect(bx + 2, cy, bw - 4, 62);
      c.strokeStyle = border; c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(bx, cy); c.lineTo(bx + bw, cy);
      c.moveTo(bx, cy + 62); c.lineTo(bx + bw, cy + 62);
      c.stroke();
      c.fillStyle = '#243B5C';
      c.font = "700 28px 'Playfair Display', serif";
      c.fillText(cmtHead, bx + 26, cy + 41);

      const avWords = String(c1u || 'Memory Tab').trim().split(/\s+/).slice(0, 2);
      const drawCommentRow = (ry, avatarCol, user, msg, isPhotoBadge) => {
        c.fillStyle = cmtRowBg;
        c.fillRect(bx + 2, ry, bw - 4, 78);
        c.strokeStyle = border; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(bx, ry + 78); c.lineTo(bx + bw, ry + 78); c.stroke();
        c.fillStyle = avatarCol;
        c.fillRect(bx + 26, ry + 18, 42, 42);
        if (isPhotoBadge) {
          c.fillStyle = '#D8E3F0'; c.fillRect(bx + 32, ry + 26, 30, 18);
        } else {
          c.fillStyle = p4InkFor(avatarCol);
          c.textAlign = 'center';
          c.font = "700 8px 'Space Grotesk', sans-serif";
          c.fillText((avWords[0] || 'M').slice(0, 7), bx + 47, avWords[1] ? ry + 36 : ry + 42);
          if (avWords[1]) c.fillText(avWords[1].slice(0, 7), bx + 47, ry + 47);
          c.textAlign = 'left';
        }
        c.fillStyle = ink;
        c.font = "700 18px 'Playfair Display', serif";
        c.fillText(user, bx + 84, ry + 34);
        c.font = "400 17px 'Playfair Display', serif";
        c.fillText(msg, bx + 84, ry + 58);
      };
      drawCommentRow(cy + 62, '#4A77B5', c1u, c1t, false);
      drawCommentRow(cy + 140, '#E06B53', c2u, c2t, true);
    }
  }
  p4cut(e);
}

/* ---------- W: boothy call (3 photos, cream big dots / crimson circle dots) ---------- */
function tplBoothyCall(e) {
  const c = e.ctx;
  const cream = '#F7EFE2';
  const crimson = '#B82534';
  const dotOnCrimson = '#F7EFE2';
  const green = '#2D8A56';
  const badgeText = '#FFFFFF';
  const white = '#FFFFFF';
  const word1 = tplTextWord(e, 'bcBadge1', 'Memory', 'title');
  const word2 = word4r('bcBadge2', 'Call');

  const drawHeartBadge = (cx, cy) => {
    c.save();
    c.translate(cx, cy);
    const traceHeart = (sc) => {
      c.beginPath();
      const r = 64 * sc;
      c.moveTo(0, r * 0.92);
      c.bezierCurveTo(-r * 1.55, r * 0.05, -r * 1.15, -r * 1.25, 0, -r * 0.42);
      c.bezierCurveTo(r * 1.15, -r * 1.25, r * 1.55, r * 0.05, 0, r * 0.92);
      c.closePath();
    };
    c.fillStyle = white; traceHeart(1.1); c.fill();
    c.fillStyle = green; traceHeart(1.0); c.fill();
    c.strokeStyle = badgeText; c.lineWidth = 2.5; traceHeart(0.92); c.stroke();

    // Retro telephone handset silhouette on left
    c.save();
    c.translate(-34, 8);
    c.rotate(-0.32);
    c.strokeStyle = badgeText; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, 18, Math.PI * 0.65, Math.PI * 1.35);
    c.stroke();
    c.fillStyle = badgeText;
    c.beginPath(); c.arc(-14, -12, 6, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(-14, 12, 6, 0, Math.PI * 2); c.fill();
    c.restore();

    // Script shadowed label
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const shCol = p4Rgba('#000000', 0.45);
    fitFont(c, word1, 33, 94, "'Playfair Display', serif", 'italic 700');
    c.fillStyle = shCol;
    c.fillText(word1, 4, -2);
    c.fillStyle = badgeText;
    c.fillText(word1, 1, -5);
    fitFont(c, word2, 33, 90, "'Playfair Display', serif", 'italic 700');
    c.fillStyle = shCol;
    c.fillText(word2, 16, 30);
    c.fillStyle = badgeText;
    c.fillText(word2, 13, 27);
    c.restore();
  };

  if (!e.design) {
    // Strip 0: light paper with scattered oversized accent polka dots
    c.save();
    c.beginPath(); c.rect(0, 0, 600, 1800); c.clip();
    c.fillStyle = cream; c.fillRect(0, 0, 600, 1800);
    c.fillStyle = crimson;
    [
      [564, 48, 86], [202, 198, 72], [504, 278, 82], [22, 376, 62],
      [568, 668, 66], [190, 742, 74], [38, 922, 60], [546, 1146, 62],
      [224, 1230, 70], [44, 1456, 64], [550, 1612, 62], [202, 1742, 74]
    ].forEach(([dx, dy, dr]) => {
      c.beginPath(); c.arc(dx, dy, dr, 0, Math.PI * 2); c.fill();
    });
    c.restore();

    // Strip 1: deep accent with regular staggered small polka dots
    c.save();
    c.beginPath(); c.rect(600, 0, 600, 1800); c.clip();
    c.fillStyle = crimson; c.fillRect(600, 0, 600, 1800);
    c.fillStyle = dotOnCrimson;
    for (let row = 0; row * 56 < 1840; row++) {
      const y = row * 56 + 18;
      const offset = (row % 2) * 32;
      for (let col = -1; col * 64 < 640; col++) {
        const x = 600 + col * 64 + offset;
        c.beginPath(); c.arc(x, y, 11.5, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
  }

  // Strip 0 & Strip 1: matching 464x464 slots (68px left/right margins, identical row spacing)
  for (let j = 0; j < 3; j++) p4slot(e, j, 68, 248 + j * 484, 464, 464, 0, null, 0);

  // Strip 1: 3 circular photos of exact matching diameter (464px, r = 232)
  for (let j = 0; j < 3; j++) {
    const cx = 900, cy = 480 + j * 484, r = 232;
    p4slot(e, j, cx - r, cy - r, r * 2, r * 2, r, null, 0);
  }

  if (!e.design) {
    drawHeartBadge(484, 134);
    drawHeartBadge(1084, 134);
  }
  p4cut(e);
}

/* ---------- X: lyric player dark UI (3 photos, 2x6x2) ---------- */
function tplPictopia(e) {
  const c = e.ctx;
  const bg = '#1A1419', card = '#7A283B', white = '#FFFFFF', muted = 'rgba(255,255,255,0.72)';
  const bName = p4Brand();
  const brand = word4r('picBrand', bName.toUpperCase());
  const sub = word4r('picSub', 'the\nPhoto Studio');
  const song = tplTextWord(e, 'picSong', 'Golden Hour', 'title');
  const artist = tplTextWord(e, 'picArtist', bName, 'sub');
  const tStart = word4r('picTimeStart', '0:08');
  const tEnd = word4r('picTimeEnd', '-2:55');
  const lyrTitle = word4r('picLyricsTitle', 'Lyrics');
  const lyrBody = tplTextWord(e, 'picLyricsBody', 'Here together\nevery frame glows warm\nLaughing in the booth\nkeeps the moment alive', 'note');

  if (!e.design) {
    c.fillStyle = bg; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600, cx = x + 300;
      c.fillStyle = white; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.save();
      c.transform(1, 0, -0.14, 1, cx, 58);
      fitFont(c, brand, 36, 440, "'Bebas Neue', sans-serif", 900);
      c.fillText(brand, 0, 0);
      c.restore();

      const subLines = String(sub).split(/\r?\n/);
      if (subLines.length > 1) {
        c.font = "600 13px 'Playfair Display', serif";
        c.fillText(subLines[0], x + 228, 86);
        fitFont(c, subLines.slice(1).join(' '), 34, 420, "'Playfair Display', serif", 700);
        c.fillText(subLines.slice(1).join(' '), cx, 114);
      } else {
        fitFont(c, sub, 32, 420, "'Playfair Display', serif", 700);
        c.fillText(sub, cx, 110);
      }
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) p4slot(e, j, x + 38, 146 + j * 354, 524, 342, 0, null, 0);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 52, rw = 496;
      // Track title + artist + (+) circle icon
      c.fillStyle = white; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      fitFont(c, song, 24, 410, "'Space Grotesk', sans-serif", 700);
      c.fillText(song, lx, 1254);
      c.fillStyle = muted;
      c.font = "500 16px 'Space Grotesk', sans-serif";
      c.fillText(artist, lx, 1278);

      c.strokeStyle = white; c.lineWidth = 2.5;
      c.beginPath(); c.arc(lx + rw - 16, 1258, 14, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(lx + rw - 23, 1258); c.lineTo(lx + rw - 9, 1258);
      c.moveTo(lx + rw - 16, 1251); c.lineTo(lx + rw - 16, 1265);
      c.stroke();

      // Progress scrubber
      const sy = 1304;
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.fillRect(lx, sy, rw, 4);
      c.fillStyle = white;
      c.fillRect(lx, sy, rw * 0.08, 4);
      c.beginPath(); c.arc(lx + rw * 0.08, sy + 2, 7, 0, Math.PI * 2); c.fill();
      c.fillStyle = muted; c.font = "500 11px 'Space Grotesk', sans-serif";
      c.fillText(tStart, lx, sy + 20);
      c.textAlign = 'right';
      c.fillText(tEnd, lx + rw, sy + 20);

      // Media icons + bottom tiny icons
      const my = 1368;
      p4mediaIcon(c, 'shuffle', lx + 12, my, 20, muted);
      p4mediaIcon(c, 'prev', lx + 122, my, 22, white);
      p4mediaIcon(c, 'pause', x + 300, my, 36, white, bg);
      p4mediaIcon(c, 'next', lx + rw - 122, my, 22, white);
      p4mediaIcon(c, 'repeat', lx + rw - 12, my, 20, muted);

      // Tiny share & queue glyphs below
      c.strokeStyle = muted; c.lineWidth = 1.8;
      c.strokeRect(lx + rw - 62, 1418, 12, 12);
      c.beginPath();
      c.moveTo(lx + rw - 56, 1423); c.lineTo(lx + rw - 56, 1412);
      c.moveTo(lx + rw - 26, 1416); c.lineTo(lx + rw - 10, 1416);
      c.moveTo(lx + rw - 26, 1422); c.lineTo(lx + rw - 10, 1422);
      c.moveTo(lx + rw - 26, 1428); c.lineTo(lx + rw - 10, 1428);
      c.stroke();

      // Theme-tinted rounded Lyrics Card
      p4fillR(c, x + 36, 1456, 528, 344, 28, card);
      c.fillStyle = white; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.font = "700 15px 'Space Grotesk', sans-serif";
      c.fillText(lyrTitle, x + 64, 1496);
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.beginPath(); c.arc(x + 494, 1490, 14, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(x + 532, 1490, 14, 0, Math.PI * 2); c.fill();

      c.fillStyle = white;
      String(lyrBody).split(/\r?\n/).slice(0, 5).forEach((ln, idx) => {
        fitFont(c, ln, 28, 470, "'Space Grotesk', sans-serif", 700);
        c.fillText(ln, x + 64, 1554 + idx * 44);
      });
    }
  }
  p4cut(e);
}

/* ---------- Y: certificate of status (4 photos, pastel blue & pink post, 2x6x2) ---------- */
function tplCertificate(e) {
  const c = e.ctx;
  const bg0 = '#DCEAF7';
  const bg1 = '#F7DCE5';
  const ink = '#232833';
  const redStamp = '#C93832';
  const postBlue = '#2C5C99';
  const strips = [
    { bg: bg0, no: word4r('certNo1', 'NO. 001') },
    { bg: bg1, no: word4r('certNo2', 'NO. 002') }
  ];
  const stampWord = word4r('certStamp', 'APPROVED');
  const title = tplTextWord(e, 'certTitle', 'CERTIFICATE OF STATUS', 'title');
  const nameLbl = word4r('certNameLabel', 'Name');
  const dateLbl = tplTextWord(e, 'certDateLabel', 'Date Issued', 'sub');
  const statHead = word4r('certStatusHeading', 'Status Options (Circle One)');
  const opt1 = word4r('certOpt1', 'Active');
  const opt2 = word4r('certOpt2', 'Ongoing');
  const opt3 = word4r('certOpt3', 'Timeless');
  const postBox = word4r('certPostBox', 'POST BOX');

  const drawWavyPost = (cx, cy, col, rot) => {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot || 0);
    c.strokeStyle = col; c.lineWidth = 1.8;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      for (let xx = -46; xx <= 46; xx += 4) {
        const yy = i * 7 + Math.sin(xx * 0.14) * 3.5;
        if (xx === -46) c.moveTo(xx, yy); else c.lineTo(xx, yy);
      }
      c.stroke();
    }
    c.restore();
  };

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      c.fillStyle = strips[s].bg;
      c.fillRect(x, 0, 600, 1800);
      // subtle crumpled paper lines
      c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2;
      for (let k = 0; k < 14; k++) {
        c.beginPath();
        c.moveTo(x + prand(k * 17) * 200, prand(k * 31) * 1800);
        c.lineTo(x + 380 + prand(k * 43) * 220, prand(k * 59) * 1800);
        c.stroke();
      }
      // Small star border around perimeter
      for (let sx = 24; sx <= 576; sx += 30) {
        p4star(c, x + sx, 22, 6, ink);
        p4star(c, x + sx, 1778, 6, ink);
      }
      for (let sy = 52; sy <= 1748; sy += 34) {
        p4star(c, x + 24, sy, 6, ink);
        p4star(c, x + 576, sy, 6, ink);
      }
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    p4slot(e, 0, x + 46, 52,   508, 344, 0, null, 0);
    p4slot(e, 1, x + 46, 412,  508, 344, 0, null, 0);
    p4slot(e, 2, x + 46, 1024, 508, 344, 0, null, 0);
    p4slot(e, 3, x + 46, 1384, 508, 344, 0, null, 0);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 48, rw = 504;
      // Middle certificate section (y = 782..1000)
      c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      fitFont(c, title.toUpperCase(), 21, 340, "'Playfair Display', serif", 700);
      c.fillText(title.toUpperCase(), lx, 822);
      c.textAlign = 'right';
      c.font = "700 21px 'Playfair Display', serif";
      c.fillText(strips[s].no.toUpperCase(), lx + rw, 822);

      c.textAlign = 'left';
      c.font = "700 15px 'Playfair Display', serif";
      c.fillText(nameLbl, lx, 862);
      c.fillText(':', lx + 92, 862);
      c.fillText(dateLbl, lx, 886);
      c.fillText(':', lx + 92, 886);

      c.save();
      c.strokeStyle = ink; c.lineWidth = 1.5; c.setLineDash([2, 4]);
      c.beginPath();
      c.moveTo(lx + 102, 862); c.lineTo(lx + rw, 862);
      c.moveTo(lx + 102, 886); c.lineTo(lx + rw, 886);
      c.stroke();
      c.restore();

      c.font = "700 15px 'Playfair Display', serif";
      c.fillText(statHead, lx, 928);
      c.font = "600 16px 'Playfair Display', serif";
      const opts = [opt1, opt2, opt3];
      opts.forEach((op, idx) => {
        const ox = lx + idx * 96;
        c.strokeStyle = ink; c.lineWidth = 1.4;
        c.strokeRect(ox, 940, 14, 14);
        c.fillText(op, ox + 19, 953);
      });

      // Postal cancellation hatched pattern + POST BOX
      c.save();
      c.strokeStyle = p4Rgba(postBlue, 0.45); c.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) {
        c.beginPath();
        c.moveTo(lx + 372 + i * 11, 938);
        c.lineTo(lx + 422 + i * 11, 908);
        c.stroke();
      }
      c.fillStyle = postBlue; c.textAlign = 'right';
      c.font = "600 16px 'Playfair Display', serif";
      c.fillText(postBox.toUpperCase(), lx + rw, 956);
      c.restore();

      // Top-left stamp over photo corner
      c.save();
      c.translate(x + 124, 72);
      c.rotate(-0.18);
      c.fillStyle = 'rgba(255,255,255,0.65)';
      c.fillRect(-74, -22, 148, 44);
      c.strokeStyle = redStamp; c.lineWidth = 3;
      c.strokeRect(-74, -22, 148, 44);
      c.fillStyle = redStamp; c.textAlign = 'center'; c.textBaseline = 'middle';
      fitFont(c, stampWord.toUpperCase(), 24, 134, "'Space Grotesk', sans-serif", 800);
      c.fillText(stampWord.toUpperCase(), 0, 1);
      drawWavyPost(c, 92, 0, redStamp, 0);
      c.restore();
    }

    drawWavyPost(c, 1118, 1364, 'rgba(255,255,255,0.85)', -0.05);
    c.save();
    c.translate(718, 1736); c.rotate(0.14);
    c.strokeStyle = p4Rgba(ink, 0.65); c.lineWidth = 2;
    c.strokeRect(-62, -20, 124, 40);
    c.fillStyle = p4Rgba(ink, 0.65); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "700 14px 'Courier Prime', monospace";
    c.fillText('A1  34-1', 0, 0);
    c.restore();
  }
  p4cut(e);
}

/* ---------- Z: receipt cut strip (3 photos, 2x6x2) ---------- */
function tplReceiptCut(e) {
  const c = e.ctx;
  const cream = '#F7F4EC', ink = '#171717', onInk = '#FFFFFF';
  const heading = tplTextWord(e, 'rcHeading', 'RECEIPT', 'title');
  const subhead = word4r('rcSubheading', 'great memories captured here');
  const colHead = word4r('rcColHead', 'No.  Item Unit    price    Qty.  Price');
  const lines = [
    word4r('rcLine1', '1 LITTLE MOMENT, BIG MEMORY'),
    word4r('rcLine2', '2 HEARTS BEATING AS 1'),
    word4r('rcLine3', "4 EVER WOULDN'T BE LONG ENOUGH")
  ];
  const footer = tplTextWord(e, 'rcFooter', 'Have A Nice Day :)', 'note');
  const bNum = word4r('rcBarcodeNum', '0 35545 62336 78 1');
  const handle = tplTextWord(e, 'rcHandle', p4Handle(true), 'sub');

  if (!e.design) {
    c.fillStyle = cream; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600, cx = x + 300, lx = x + 38, rw = 524;
      c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, heading.toUpperCase(), 62, 460, "'Space Grotesk', sans-serif", 900);
      c.fillText(heading.toUpperCase(), cx, 108);

      c.font = "700 18px 'Courier Prime', monospace";
      c.fillText(subhead, cx, 134);

      c.save();
      c.strokeStyle = ink; c.lineWidth = 2.5; c.setLineDash([3, 4]);
      c.beginPath();
      c.moveTo(lx, 166); c.lineTo(lx + rw, 166);
      c.moveTo(lx, 204); c.lineTo(lx + rw, 204);
      c.stroke();
      c.restore();

      c.font = "700 18px 'Courier Prime', monospace";
      c.fillText(colHead, cx, 191);

      c.textAlign = 'left';
      c.font = "400 21px 'Courier Prime', monospace";
      lines.forEach((ln, idx) => c.fillText(ln.toUpperCase(), lx + 26, 236 + idx * 28));
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) p4slot(e, j, x + 58, 326 + j * 400, 484, 378, 24, ink, 3.5);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, cx = x + 300;
      c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, `******* ${footer} *******`, 22, 540, "'Courier Prime', monospace", 700);
      c.fillText(`******* ${footer} *******`, cx, 1564);

      drawBarcodeBars(c, x + 128, 1600, 344, 88, 91 + s * 13);
      c.fillStyle = cream;
      c.fillRect(cx - 88, 1672, 176, 20);
      c.fillStyle = ink;
      c.font = "600 13px 'Space Grotesk', sans-serif";
      c.fillText(bNum, cx, 1686);

      // Pill badge
      c.fillStyle = ink;
      c.fillRect(cx - 110, 1704, 220, 34);
      c.fillStyle = onInk;
      c.font = "700 18px 'Courier Prime', monospace";
      c.fillText(handle, cx, 1726);
    }
  }
  p4cut(e);
}

/* ---------- AA: love story stars player (3 photos, 2x6x2) ---------- */
function tplLoveStory(e) {
  const c = e.ctx;
  const peach = '#F6D3C1';
  const espresso = '#36211A';
  const starCol = '#36211A';
  const white = '#FAF4EE';
  const soft = '#D8C2B5';
  const song = tplTextWord(e, 'lsSong', 'Love Story', 'title');
  const artist = tplTextWord(e, 'lsArtist', p4Brand(), 'sub');

  const drawOutlineStar = (cx, cy, r, rot) => {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot || 0);
    c.strokeStyle = starCol; c.lineWidth = 6;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r * 0.44 : r;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i) c.lineTo(px, py); else c.moveTo(px, py);
    }
    c.closePath(); c.stroke();
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = peach; c.fillRect(0, 0, 1200, 1800);
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      c.save();
      c.beginPath(); c.rect(x, 0, 600, 1800); c.clip();
      // Decorative filled & outline stars around border edges
      p4star(c, x + 104, 86, 118, starCol);
      drawOutlineStar(x + 298, 42, 46, 0.2);
      p4star(c, x + 566, 668, 84, starCol);
      p4star(c, x + 34, 1138, 86, starCol);
      drawOutlineStar(x + 362, 1756, 48, 0.35);
      p4star(c, x + 538, 1742, 116, starCol);
      c.restore();

      // Main centered rounded dark card
      p4fillR(c, x + 76, 80, 448, 1640, 34, espresso);
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) p4slot(e, j, x + 104, 114 + j * 432, 392, 412, 26, null, 0);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 114, rw = 372;
      c.fillStyle = white; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      fitFont(c, song, 38, rw, "'Space Grotesk', sans-serif", 600);
      c.fillText(song, lx, 1492);
      c.fillStyle = soft;
      c.font = "400 18px 'Space Grotesk', sans-serif";
      c.fillText(artist, lx, 1524);

      const py = 1564;
      c.fillStyle = p4Rgba(white, 0.34);
      c.fillRect(lx, py, rw, 3);
      c.fillStyle = white;
      c.fillRect(lx, py, rw * 0.36, 3);
      c.beginPath(); c.arc(lx + rw * 0.36, py + 1.5, 8, 0, Math.PI * 2); c.fill();

      const my = 1642;
      p4mediaIcon(c, 'prev',  lx + 86, my, 26, white);
      p4mediaIcon(c, 'pause', x + 300, my, 36, white, espresso);
      p4mediaIcon(c, 'next',  lx + rw - 86, my, 26, white);
    }
  }
  p4cut(e);
}

/* ---------- AB: leopard print polaroids (3 photos, 2x6x2) ---------- */
function tplLeopard(e) {
  const c = e.ctx;
  const tan = '#E6D5BE';
  const spotCore = '#9A6338';
  const darkInk = '#2B1B12';
  const cardBg = '#FFFDF9';
  const capCol = '#231A14';
  const cardBorder = 'rgba(43,27,18,0.16)';
  const captions = [
    { cap: tplTextWord(e, 'leoCap1', 'a day to remember', 'title'),  dt: tplTextWord(e, 'leoDate1', '02.03.2026', 'sub') },
    { cap: word4r('leoCap2', 'double the trouble'), dt: word4r('leoDate2', '15.03.2026') },
    { cap: tplTextWord(e, 'leoCap3', 'memories with you', 'note'),   dt: word4r('leoDate3', '27.03.2026') }
  ];

  const drawLeopardBg = () => {
    c.fillStyle = tan;
    c.fillRect(0, 0, 1200, 1800);
    // Subtle woven linen crosshatch
    c.strokeStyle = p4Rgba(spotCore, 0.14); c.lineWidth = 2;
    for (let x = 0; x < 1200; x += 10) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 1800); c.stroke();
    }
    for (let y = 0; y < 1800; y += 10) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(1200, y); c.stroke();
    }

    // Painterly organic leopard spots
    for (let i = 0; i < 115; i++) {
      const sx = prand(i * 19 + 5) * 1200;
      const sy = prand(i * 37 + 13) * 1800;
      const rx = 26 + prand(i * 41) * 44;
      const ry = 20 + prand(i * 53) * 34;
      const rot = prand(i * 61) * Math.PI;
      c.save();
      c.translate(sx, sy);
      c.rotate(rot);
      c.fillStyle = spotCore;
      c.beginPath();
      c.ellipse(0, 0, rx * 0.72, ry * 0.68, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = darkInk;
      if (i % 3 === 0) {
        c.beginPath(); c.ellipse(0, 0, rx * 0.56, ry * 0.48, 0, 0, Math.PI * 2); c.fill();
      } else {
        c.lineWidth = 10 + prand(i * 71) * 6;
        c.strokeStyle = darkInk;
        c.lineCap = 'round';
        c.beginPath(); c.arc(0, 0, rx * 0.68, 0.4, Math.PI * 1.45); c.stroke();
        c.beginPath(); c.arc(0, 0, rx * 0.68, Math.PI * 1.68, Math.PI * 2.22); c.stroke();
      }
      c.restore();
    }
  };

  if (!e.design) {
    drawLeopardBg();
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      for (let j = 0; j < 3; j++) {
        const py = 58 + j * 572;
        c.save();
        c.shadowColor = 'rgba(0,0,0,0.28)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
        c.fillStyle = cardBg;
        c.fillRect(x + 82, py, 436, 540);
        c.shadowColor = 'transparent';
        c.strokeStyle = cardBorder; c.lineWidth = 2;
        c.strokeRect(x + 82, py, 436, 540);
        c.restore();
      }
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) p4slot(e, j, x + 108, 86 + j * 572, 384, 404, 0, null, 0);
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      captions.forEach((item, j) => {
        const py = 58 + j * 572;
        c.fillStyle = capCol; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        fitFont(c, item.cap, 24, 376, "'Playfair Display', serif", 700);
        c.fillText(item.cap, x + 108, py + 474);
        c.font = "italic 500 18px 'Playfair Display', serif";
        c.fillText(item.dt, x + 108, py + 506);
      });
    }
  }
  p4cut(e);
}

/* ---------- AC: film negative (4 photos, 4x6) ---------- */
function tplFilmNegative(e) {
  const c = e.ctx;
  const cream = '#F4EFE3', navy = '#1F314D', ink = '#1C222D', spineInk = '#4E5869';
  const bandInk = 'rgba(244,239,227,0.24)';
  const brand = tplTextWord(e, 'fnBrand', p4Brand().toUpperCase() + ' FILM', 'title');
  const nums = [
    word4r('fnNum1', '13'),
    word4r('fnNum2', '13 A'),
    word4r('fnNum3', '14'),
    word4r('fnNum4', '14 A')
  ];

  const drawDenimBand = (by, bh) => {
    c.save();
    c.fillStyle = navy;
    c.fillRect(0, by, 1200, bh);
    for (let i = 0; i < 2400; i++) {
      const px = prand(by * 17 + i * 13 + 3) * 1200;
      const py = by + prand(by * 31 + i * 19 + 7) * bh;
      c.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.14)' : (i % 2 === 0 ? 'rgba(0,0,0,0.32)' : 'rgba(74,112,168,0.22)');
      c.fillRect(px, py, 2 + (i % 3), 2);
    }
    c.strokeStyle = bandInk;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, by === 0 ? bh - 1 : by + 1);
    c.lineTo(1200, by === 0 ? bh - 1 : by + 1);
    c.stroke();
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = cream;
    c.fillRect(0, 0, 1200, 1800);
    drawDenimBand(0, 124);
    drawDenimBand(1676, 124);

    c.save();
    c.strokeStyle = p4Rgba(ink, 0.35);
    c.lineWidth = 1.6;
    c.setLineDash([4, 5]);
    c.beginPath(); c.moveTo(548, 124); c.lineTo(548, 1676); c.stroke();
    c.restore();
  }

  const slots = [
    { x: 0,   y: 166, w: 492, h: 716 },
    { x: 576, y: 166, w: 576, h: 716 },
    { x: 0,   y: 912, w: 492, h: 716 },
    { x: 576, y: 912, w: 576, h: 716 }
  ];
  slots.forEach((s, idx) => p4slot(e, idx, s.x, s.y, s.w, s.h, 0, null, 0));

  if (!e.design) {
    const drawVertLabel = (txt, x, y, angle, font, col) => {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = col;
      c.font = font;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(txt, 0, 0);
      c.restore();
    };

    const marginLabel = String(brand || (p4Brand() + ' FILM')).toUpperCase();
    [328, 756, 1074, 1502].forEach(yy => {
      drawVertLabel(marginLabel, 514, yy, -Math.PI / 2, "700 18px 'Space Grotesk', sans-serif", ink);
      drawVertLabel(marginLabel, 1178, yy, -Math.PI / 2, "700 18px 'Space Grotesk', sans-serif", ink);
    });

    const arrowYs = [310, 686, 1068, 1446];
    arrowYs.forEach((ay, idx) => {
      drawVertLabel('→  ' + nums[idx], 561, ay, Math.PI / 2, "600 17px 'Space Grotesk', sans-serif", spineInk);
    });
  }
}

/* ---------- AD: viewfinder (4 photos, 4x6) ---------- */
function tplViewfinder(e) {
  const c = e.ctx;
  const bg = '#111214', white = '#F7F8FA', muted = '#9CA3AF', recCol = '#E53935';
  const prompt = tplTextWord(e, 'vfPrompt', 'photo? take here', 'note');
  const tc = word4r('vfTimecode', '01:04:10:06');
  const dt = tplTextWord(e, 'vfDate', p4Brand().toUpperCase(), 'sub');

  if (!e.design) {
    c.fillStyle = bg;
    c.fillRect(0, 0, 1200, 1800);

    // Top camera HUD toolbar icons (grid off, timer off, flash A, 4:3, +/-)
    const iy = 92;
    c.save();
    c.strokeStyle = white; c.fillStyle = white; c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round';

    // 1) 3x3 Grid + diagonal slash (x = 342)
    {
      const gx = 323, gy = iy - 19, gs = 38;
      c.strokeRect(gx, gy, gs, gs);
      for (let k = 1; k < 3; k++) {
        c.beginPath();
        c.moveTo(gx + (gs / 3) * k, gy); c.lineTo(gx + (gs / 3) * k, gy + gs);
        c.moveTo(gx, gy + (gs / 3) * k); c.lineTo(gx + gs, gy + (gs / 3) * k);
        c.stroke();
      }
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(gx - 5, gy - 5); c.lineTo(gx + gs + 5, gy + gs + 5); c.stroke();
    }

    // 2) Timer off (x = 472)
    {
      const tx = 472, ty = iy + 2, tr = 18;
      c.lineWidth = 3;
      c.beginPath(); c.arc(tx, ty, tr, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(tx - 6, ty - tr - 5); c.lineTo(tx + 6, ty - tr - 5); c.stroke();
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + 8, ty - 8); c.stroke();
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(tx - 24, ty - 24); c.lineTo(tx + 24, ty + 24); c.stroke();
    }

    // 3) Flash + Auto (x = 600)
    {
      const fx = 598, fy = iy;
      c.beginPath();
      c.moveTo(fx + 5, fy - 24);
      c.lineTo(fx - 13, fy + 2);
      c.lineTo(fx - 1, fy + 2);
      c.lineTo(fx - 8, fy + 25);
      c.lineTo(fx + 14, fy - 3);
      c.lineTo(fx + 2, fy - 3);
      c.closePath();
      c.fill();
      c.font = "700 13px 'Space Grotesk', sans-serif";
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillText('A', fx + 12, fy + 24);
    }

    // 4) [4:3] frame icon (x = 728)
    {
      const ax = 708, ay = iy - 19, aw = 40, ah = 38;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(ax, ay + 9); c.lineTo(ax, ay); c.lineTo(ax + aw, ay); c.lineTo(ax + aw, ay + 9);
      c.moveTo(ax, ay + ah - 9); c.lineTo(ax, ay + ah); c.lineTo(ax + aw, ay + ah); c.lineTo(ax + aw, ay + ah - 9);
      c.stroke();
      c.font = "700 17px 'Space Grotesk', sans-serif";
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('4:3', ax + aw / 2, iy + 1);
    }

    // 5) +/- Exposure square (x = 858)
    {
      const ex = 839, ey = iy - 19, es = 38;
      c.lineWidth = 2.6;
      c.strokeRect(ex, ey, es, es);
      c.beginPath();
      c.moveTo(ex, ey + es); c.lineTo(ex + es, ey + es); c.lineTo(ex + es, ey);
      c.closePath();
      c.fill();
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(ex + 6, ey + 10); c.lineTo(ex + 14, ey + 10);
      c.moveTo(ex + 10, ey + 6); c.lineTo(ex + 10, ey + 14);
      c.stroke();
      c.strokeStyle = bg;
      c.beginPath();
      c.moveTo(ex + 23, ey + 28); c.lineTo(ex + 32, ey + 28);
      c.stroke();
    }
    c.restore();
  }

  // 2x2 photo slots
  const cols = [26, 609], rows = [176, 900], pw = 565, ph = 706;
  for (let i = 0; i < 4; i++) {
    const sx = cols[i % 2], sy = rows[Math.floor(i / 2)];
    p4slot(e, i, sx, sy, pw, ph, 0, null, 0);

    // Camera viewfinder overlays on Slot 1 and Slot 4 (only on real photos / preview)
    if (!e.design && !blankMode) {
      if (i === 0) {
        c.save();
        // Dark translucent L-brackets inside corners
        const pad = 22, len = 42;
        c.strokeStyle = 'rgba(20,20,20,0.68)';
        c.lineWidth = 4;
        c.beginPath();
        // TL
        c.moveTo(sx + pad, sy + pad + len); c.lineTo(sx + pad, sy + pad); c.lineTo(sx + pad + len, sy + pad);
        // TR
        c.moveTo(sx + pw - pad - len, sy + pad); c.lineTo(sx + pw - pad, sy + pad); c.lineTo(sx + pw - pad, sy + pad + len);
        // BL
        c.moveTo(sx + pad, sy + ph - pad - len); c.lineTo(sx + pad, sy + ph - pad); c.lineTo(sx + pad + len, sy + ph - pad);
        // BR
        c.moveTo(sx + pw - pad - len, sy + ph - pad); c.lineTo(sx + pw - pad, sy + ph - pad); c.lineTo(sx + pw - pad, sy + ph - pad - len);
        c.stroke();

        // Red REC dot + REC
        c.fillStyle = recCol;
        c.beginPath(); c.arc(sx + 46, sy + 52, 6, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(28,28,28,0.75)';
        c.font = "700 16px 'Space Grotesk', sans-serif";
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText('REC', sx + 59, sy + 53);

        // Battery icon top-right
        const bx = sx + pw - 74, by = sy + 41;
        c.strokeStyle = 'rgba(28,28,28,0.72)'; c.lineWidth = 2.4;
        c.strokeRect(bx, by, 34, 19);
        c.fillStyle = 'rgba(28,28,28,0.72)';
        c.fillRect(bx + 34, by + 5, 4, 9);
        for (let b = 0; b < 3; b++) c.fillRect(bx + 4 + b * 9, by + 4, 6, 11);

        // Bottom timecode
        c.fillStyle = 'rgba(18,18,18,0.78)';
        c.font = "600 18px 'Space Grotesk', sans-serif";
        c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.fillText(tc, sx + pw / 2, sy + ph - 24);
        c.restore();
      } else if (i === 3) {
        c.save();
        c.strokeStyle = 'rgba(255,255,255,0.42)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(sx + pw / 3, sy); c.lineTo(sx + pw / 3, sy + ph);
        c.moveTo(sx + (pw * 2) / 3, sy); c.lineTo(sx + (pw * 2) / 3, sy + ph);
        c.moveTo(sx, sy + ph / 3); c.lineTo(sx + pw, sy + ph / 3);
        c.moveTo(sx, sy + (ph * 2) / 3); c.lineTo(sx + pw, sy + (ph * 2) / 3);
        c.stroke();
        c.restore();
      }
    }
  }

  if (!e.design) {
    // Bottom bar controls
    c.save();
    c.fillStyle = white;
    c.font = "400 22px 'Space Grotesk', sans-serif";
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(prompt, 52, 1704);

    // Flip camera icon
    const fx = 416, fy = 1704;
    c.strokeStyle = white; c.lineWidth = 2.6;
    c.beginPath(); c.arc(fx, fy, 17, 0.35, Math.PI - 0.35); c.stroke();
    c.beginPath(); c.arc(fx, fy, 17, Math.PI + 0.35, Math.PI * 2 - 0.35); c.stroke();
    c.fillStyle = white;
    c.beginPath(); c.arc(fx, fy, 4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(fx + 13, fy + 8); c.lineTo(fx + 20, fy + 4); c.lineTo(fx + 17, fy + 13); c.fill();
    c.beginPath(); c.moveTo(fx - 13, fy - 8); c.lineTo(fx - 20, fy - 4); c.lineTo(fx - 17, fy - 13); c.fill();

    // Center white shutter button
    c.strokeStyle = white; c.lineWidth = 3.5;
    c.beginPath(); c.arc(600, 1704, 48, 0, Math.PI * 2); c.stroke();
    c.fillStyle = white;
    c.beginPath(); c.arc(600, 1704, 39, 0, Math.PI * 2); c.fill();

    // Date bottom right
    c.fillStyle = muted;
    c.font = "400 24px 'Space Grotesk', sans-serif";
    c.textAlign = 'right'; c.textBaseline = 'alphabetic';
    c.fillText(dt, 1148, 1762);
    c.restore();
  }
}

/* ---------- AE: do / do not (9 photos, 4x6) ---------- */
function tplDoDoNot(e) {
  const c = e.ctx;
  const bg = '#F5F2EB', ink = '#18181A', muted = '#5C5C62';
  const cardBg = '#FFFFFF', cardInk = '#18181A', cardLine = 'rgba(24,24,26,0.22)';
  const markCol = '#D93B30';
  const title = tplTextWord(e, 'ddTitle', 'Do / Do not', 'title');
  const dt = tplTextWord(e, 'ddDate', '2026', 'sub');
  const sub = tplTextWord(e, 'ddSub', "We're the chorus of our youth. Sing it, shout it, save it\nthis is how our story gets written", 'note');
  const caps = [
    word4r('ddCap1', "That's Right"),
    word4r('ddCap2', "Too close"),
    word4r('ddCap3', "Too cool ?"),
    word4r('ddCap4', "No duck face"),
    word4r('ddCap5', "No headset"),
    word4r('ddCap6', "No side face"),
    word4r('ddCap7', "Stop hiding !"),
    word4r('ddCap8', "No messy hair"),
    word4r('ddCap9', "No wink")
  ];
  const fBrand = word4r('ddFootBrand', p4Brand().toUpperCase());
  const fCopy = word4r('ddFootCopy', "Press play on our youth. A smile, a moment, a memory in motion.\nWe collect the laughter, the flash, and the joy of today");
  const badgeTop = word4r('ddBadgeTop', "LET'S ENJOY OUR YOUTH");
  const badgeBot = word4r('ddBadgeBot', "LOVE YOUTH FOREVER");

  if (!e.design) {
    c.fillStyle = bg;
    c.fillRect(0, 0, 1200, 1800);

    // Subtle circular watermark seal behind grid
    c.save();
    c.translate(600, 960);
    c.strokeStyle = p4Rgba(ink, 0.08);
    c.lineWidth = 42;
    c.beginPath(); c.arc(0, 0, 448, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 392, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(0, 0, 492, 0, Math.PI * 2); c.stroke();
    c.restore();

    // Header
    c.fillStyle = ink;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    fitFont(c, title, 108, 760, "'Playfair Display', serif", 800);
    c.fillText(title, 92, 180);

    c.textAlign = 'right';
    c.font = "400 26px 'Space Grotesk', sans-serif";
    c.fillText(dt, 1110, 180);

    c.textAlign = 'left';
    c.font = "700 20px 'Space Grotesk', sans-serif";
    String(sub).split(/\r?\n/).slice(0, 2).forEach((ln, idx) => {
      c.fillText(ln, 92, 232 + idx * 28);
    });
  }

  // 3x3 Polaroid-style cards
  const x0 = 136, y0 = 336, cw = 286, ch = 390, colGap = 35, rowGap = 24, footH = 62;
  for (let i = 0; i < 9; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    const cx = x0 + col * (cw + colGap);
    const cy = y0 + row * (ch + rowGap);

    if (!e.design) {
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.08)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
      c.fillStyle = cardBg;
      c.fillRect(cx, cy, cw, ch);
      c.shadowColor = 'transparent';
      c.strokeStyle = cardLine;
      c.lineWidth = 2;
      c.strokeRect(cx, cy, cw, ch);
      c.restore();
    }

    p4slot(e, i, cx + 1, cy + 1, cw - 2, ch - footH - 1, 0, null, 0);

    if (!e.design && !blankMode) {
      c.strokeStyle = p4Rgba(cardInk, 0.16); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(cx, cy + ch - footH); c.lineTo(cx + cw, cy + ch - footH); c.stroke();

      const markSize = footH;
      c.beginPath(); c.moveTo(cx + markSize, cy + ch - footH); c.lineTo(cx + markSize, cy + ch); c.stroke();

      const mx = cx + markSize / 2, my = cy + ch - footH / 2;
      c.save();
      c.strokeStyle = markCol;
      c.lineWidth = 7.5;
      c.lineCap = 'round';
      if (i === 0) {
        c.beginPath(); c.arc(mx, my, 16, 0, Math.PI * 2); c.stroke();
      } else {
        c.beginPath();
        c.moveTo(mx - 14, my - 14); c.lineTo(mx + 14, my + 14);
        c.moveTo(mx + 14, my - 14); c.lineTo(mx - 14, my + 14);
        c.stroke();
      }
      c.restore();

      c.fillStyle = cardInk;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      fitFont(c, caps[i], 21, cw - markSize - 16, "'Space Grotesk', sans-serif", 700);
      c.fillText(caps[i], cx + markSize + (cw - markSize) / 2, my + 1);
    }
  }

  if (!e.design) {
    c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = "700 20px 'Space Grotesk', sans-serif";
    c.fillText(fBrand, 76, 1662);

    c.fillStyle = muted;
    c.font = "400 17px 'Space Grotesk', sans-serif";
    String(fCopy).split(/\r?\n/).slice(0, 2).forEach((ln, idx) => {
      c.fillText(ln, 76, 1694 + idx * 24);
    });

    const bx = 796, by = 1672;
    c.save();
    c.strokeStyle = ink; c.lineWidth = 1.6;
    c.strokeRect(bx, by, 212, 42);
    c.strokeRect(bx + 224, by, 100, 42);
    c.beginPath(); c.moveTo(bx + 62, by); c.lineTo(bx + 62, by + 42); c.stroke();
    c.beginPath(); c.moveTo(bx + 62, by + 21); c.lineTo(bx + 212, by + 21); c.stroke();

    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "800 26px 'Playfair Display', serif";
    c.fillText('MT', bx + 31, by + 22);

    c.font = "700 10px 'Space Grotesk', sans-serif";
    c.fillText(badgeTop, bx + 137, by + 11);
    c.fillText(badgeBot, bx + 137, by + 32);

    c.font = "700 20px 'Playfair Display', serif";
    c.fillText('♪ 9 :', bx + 274, by + 22);
    c.restore();
  }
}

/* ---------- AF: daily report (6 photos, 4x6) ---------- */
function tplDailyReport(e) {
  const c = e.ctx;
  const paper = '#ECE7DC', cardPaper = '#FAF7F0', ink = '#1D1C1A', muted = '#59554E';
  const cardInk = '#1D1C1A';
  const insertFrame = '#262422', peekPaper = '#F4EFE4', peekInk = '#1D1C1A';
  const brand = p4Brand();
  const edition = word4r('drEdition', 'SPECIAL\nEDITION');
  const mast = tplTextWord(e, 'drMasthead', brand, 'title');
  const rightTag = word4r('drRightTag', 'DAILY\nREPORT');
  const subLeft = word4r('drSubLeft', brand.toUpperCase() + ' STUDIO');
  const subMid = word4r('drSubMid', 'MEMORIES IN EVERY FRAME');
  const subDate = tplTextWord(e, 'drSubDate', 'EDITION 01', 'sub');
  const headline = word4r('drHeadline', 'ALL ABOUT US');
  const cYear = word4r('drCardYear', '2026');
  const cScript = word4r('drCardScript', brand);
  const cTag = word4r('drCardTag', brand.split(/\s+/)[0].toUpperCase() || 'MEMORY');
  const cCity = word4r('drCardCity', 'STUDIO EDITION');
  const cQuote = tplTextWord(e, 'drCardQuote', "It isn't just about the pose—it's about the people smiling beside you.", 'note');

  if (!e.design) {
    c.fillStyle = paper;
    c.fillRect(0, 0, 1200, 1800);

    // Top newspaper header
    c.fillStyle = ink;
    c.textBaseline = 'alphabetic';
    c.font = "400 28px 'Playfair Display', serif";
    c.textAlign = 'left';
    String(edition).split(/\r?\n/).slice(0, 2).forEach((ln, i) => c.fillText(ln, 38, 66 + i * 36));
    c.textAlign = 'right';
    String(rightTag).split(/\r?\n/).slice(0, 2).forEach((ln, i) => c.fillText(ln, 1162, 66 + i * 36));

    // Heavy playful serif masthead
    c.save();
    c.translate(600, 92);
    c.rotate(-0.02);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, mast, 98, 660, "'Abril Fatface', serif", 400);
    c.fillText(mast, 0, 0);
    c.restore();

    // Horizontal rules + metadata bar
    c.fillStyle = ink;
    c.fillRect(0, 152, 1200, 3);
    c.fillRect(0, 214, 1200, 3);
    c.fillRect(0, 396, 1200, 2);

    c.font = "600 22px 'Playfair Display', serif";
    c.textAlign = 'left';  c.fillText(subLeft, 24, 192);
    c.textAlign = 'center'; c.fillText(subMid, 574, 192);
    c.textAlign = 'right'; c.fillText(subDate, 1176, 192);

    // Big serif headline
    c.textAlign = 'center';
    fitFont(c, headline.toUpperCase(), 148, 1100, "'Playfair Display', serif", 600);
    c.fillText(headline.toUpperCase(), 600, 354);

    // Background monochrome news columns left/right & clipped insert sheet
    c.save();
    c.fillStyle = '#DED7C8';
    c.fillRect(102, 434, 996, 510);
    c.fillStyle = insertFrame;
    c.fillRect(126, 458, 948, 462);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(410, 458, 10, 462);
    c.fillRect(780, 458, 10, 462);
    c.restore();

    // Faint editorial article columns visible around bottom
    c.save();
    c.fillStyle = muted;
    c.font = "400 22px 'Space Grotesk', sans-serif";
    c.textAlign = 'left';
    const leftLines = [
      'flash', 'smile', 'hold', 'the pose', 'together.', 'Keep every',
      'candid grin', 'forever'
    ];
    leftLines.forEach((ln, i) => c.fillText(ln, 12, 1340 + i * 44));
    const rightLines = [
      'best night', 'favorite crew', 'good times', 'printed live',
      'inside the', 'booth', 'today', 'with friends'
    ];
    rightLines.forEach((ln, i) => c.fillText(ln, 1020, 1250 + i * 44));

    c.font = "400 24px 'Space Grotesk', sans-serif";
    c.fillText('moments captured in warm', 408, 1656);
    c.fillText('light & crisp newsprint.', 408, 1694);
    c.fillText('Edition keepsake from', 814, 1648);
    c.fillText(brand + ' Studio.', 814, 1688);
    c.restore();

    // Tilted vintage black-and-white newspaper sheet peeking at bottom-left
    c.save();
    c.translate(216, 896);
    c.rotate(0.035);
    c.shadowColor = 'rgba(0,0,0,0.22)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
    c.fillStyle = peekPaper;
    c.fillRect(-190, -470, 460, 880);
    c.shadowColor = 'transparent';
    c.fillStyle = peekInk;
    c.font = "700 22px 'Space Grotesk', sans-serif";
    c.fillText('MEMORIES IN EVERY FRAME', -140, -424);
    c.fillStyle = p4Mix(peekInk, peekPaper, 0.55);
    c.fillRect(-140, -400, 390, 460);
    c.fillStyle = peekInk;
    c.font = "800 30px 'Space Grotesk', sans-serif";
    c.fillText(brand.toUpperCase(), -132, 110);
    c.font = "700 15px 'Space Grotesk', sans-serif";
    const chapters = ['1. ARRIVAL & LAUGHTER', '2. GOLDEN FLASH', '3. SILLY FACES', '4. BESTIE PORTRAITS', '5. CANDID FRAMES', '6. STUDIO KEEPSAKE', '7. PRINTED FRESH', '8. TIME CAPSULE', '9. ALL ABOUT US'];
    chapters.forEach((tr, idx) => c.fillText(tr, -132, 146 + idx * 24));
    c.restore();
  }

  // Foreground tilted strip card (2x3 = 6 photo slots)
  const cw = 824, ch = 1170;
  c.save();
  c.translate(604, 1054);
  c.rotate(-0.044);

  if (!e.design) {
    c.shadowColor = 'rgba(0,0,0,0.28)'; c.shadowBlur = 24; c.shadowOffsetY = 10;
    c.fillStyle = cardPaper;
    c.fillRect(-cw / 2, -ch / 2, cw, ch);
    c.shadowColor = 'transparent';
    c.strokeStyle = p4Rgba(cardInk, 0.16); c.lineWidth = 2;
    c.strokeRect(-cw / 2, -ch / 2, cw, ch);

    // Split top strip header inside card
    const hx = -cw / 2 + 24, hy = -ch / 2, halfW = (cw - 48) / 2;
    c.fillStyle = cardInk;
    c.textBaseline = 'alphabetic';
    for (let s = 0; s < 2; s++) {
      const sx = hx + s * halfW;
      c.font = "700 14px 'Bebas Neue', sans-serif";
      c.textAlign = 'left';  c.fillText(cYear, sx + 10, hy + 68);
      c.textAlign = 'right'; c.fillText(cTag, sx + halfW - 10, hy + 68);
      c.textAlign = 'center';
      fitFont(c, cScript, 32, halfW - 120, "'Dancing Script', cursive", 700);
      c.fillText(cScript, sx + halfW / 2, hy + 72);

      c.fillRect(sx + 6, hy + 92, halfW - 12, 2);
      fitFont(c, cCity.toUpperCase(), 30, halfW - 22, "'Cinzel', serif", 900);
      c.fillText(cCity.toUpperCase(), sx + halfW / 2, hy + 138);
      c.fillRect(sx + 6, hy + 162, halfW - 12, 4);
    }
  }

  // 2 cols x 3 rows photos
  const padX = 24, topOff = 186, botOff = 112, colGap = 18, rowGap = 16;
  const sw = (cw - padX * 2 - colGap) / 2;
  const sh = (ch - topOff - botOff - rowGap * 2) / 3;
  for (let i = 0; i < 6; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    p4slot(e, i, -cw / 2 + padX + col * (sw + colGap), -ch / 2 + topOff + row * (sh + rowGap), sw, sh, 0, null, 0);
  }

  if (!e.design && !blankMode) {
    c.fillStyle = cardInk;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, cQuote, 18, cw - 60, "'Space Grotesk', sans-serif", 400);
    c.fillText(cQuote, 0, ch / 2 - 48);
  }
  c.restore();

  // Bottom-left retro camera sticker overlapping card corner
  if (!e.design && !blankMode) {
    c.save();
    c.translate(164, 1482);
    c.rotate(-0.42);
    c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = 14; c.shadowOffsetY = 5;
    p4fillR(c, -96, -56, 192, 112, 10, '#C8CACE');
    c.shadowColor = 'transparent';
    c.fillStyle = '#18181A';
    c.fillRect(-94, -18, 188, 68);
    c.fillStyle = '#E6E7EA';
    c.fillRect(-84, -46, 36, 20);
    c.fillStyle = '#202224';
    c.beginPath(); c.arc(8, 14, 42, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#EAECEF'; c.lineWidth = 4;
    c.beginPath(); c.arc(8, 14, 34, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#0D0E10';
    c.beginPath(); c.arc(8, 14, 22, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.arc(0, 6, 6, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

/* ---------- AG: breaking edition (4 photos, 4x6) ---------- */
function tplBreakingEdition(e) {
  const c = e.ctx;
  const paper = '#F5F1E6', ink = '#161616';
  const topHandle = word4r('beHandleTop', p4Handle(true));
  const headline = tplTextWord(e, 'beHeadline', 'BREAKING NEWS', 'title');
  const botHandle = word4r('beHandleBot', p4Handle(false));
  const dt = tplTextWord(e, 'beDate', p4Brand() + '\nStudio Edition', 'sub');

  if (!e.design) {
    c.fillStyle = paper;
    c.fillRect(0, 0, 1200, 1800);

    c.fillStyle = ink;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fitFont(c, topHandle, 42, 600, "'Pacifico', cursive", 400);
    c.fillText(topHandle, 600, 88);

    // Bold newspaper rules
    c.fillRect(46, 124, 1108, 16);
    c.fillRect(46, 166, 1108, 3);

    fitFont(c, headline.toUpperCase(), 126, 1104, "'Playfair Display', serif", 900);
    c.fillText(headline.toUpperCase(), 600, 304);

    c.fillRect(46, 352, 1108, 3);
  }

  // 2x2 photo grid
  const cw = 540, ch = 468, gap = 20, x0 = 50, y0 = 434;
  for (let i = 0; i < 4; i++) {
    p4slot(e, i, x0 + (i % 2) * (cw + gap), y0 + Math.floor(i / 2) * (ch + gap), cw, ch, 0, null, 0);
  }

  if (!e.design) {
    c.fillStyle = ink;
    c.fillRect(46, 1564, 1108, 4);

    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = "600 32px 'Playfair Display', serif";
    c.fillText(botHandle, 54, 1656);

    c.textAlign = 'right';
    c.font = "600 30px 'Playfair Display', serif";
    String(dt).split(/\r?\n/).slice(0, 2).forEach((ln, idx) => {
      c.fillText(ln, 1146, 1636 + idx * 42);
    });
  }
}

/* ---------- AH: mart receipt (3 photos, 2x6x2) ---------- */
function tplMartReceipt(e) {
  const c = e.ctx;
  const paper = '#F8F7F3', ink = '#18181A';
  const store = tplTextWord(e, 'mrStore', p4Brand().toUpperCase() + ' MART', 'title');
  const addr = word4r('mrAddr', 'Studio Counter · Booth 01');
  const tel = word4r('mrTel', 'Tel. (00) 0424-0001');
  const dt = tplTextWord(e, 'mrDate', 'TODAY', 'sub');
  const tm = word4r('mrTime', 'SESSION LIVE');
  const inv = word4r('mrInvoice', 'Invoice No. 0424');
  const item1 = word4r('mrItem1', '1  X  PHOTO STRIP 2X6');
  const price1 = word4r('mrPrice1', 'INCLUDED');
  const item2 = word4r('mrItem2', '(+)     EXTRA CUTE');
  const price2 = word4r('mrPrice2', '$ 0.00');
  const item3 = word4r('mrItem3', 'EXTRA SMILE');
  const price3 = word4r('mrPrice3', '$ 0.00');
  const totalPrice = word4r('mrTotalPrice', 'PRICELESS');
  const thank = tplTextWord(e, 'mrThank', '* THANK YOU *', 'note');
  const handle = word4r('mrHandle', p4Handle(true));

  const dashLine = (x1, x2, y) => {
    c.save();
    c.strokeStyle = ink; c.lineWidth = 2; c.setLineDash([7, 5]);
    c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke();
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = paper;
    c.fillRect(0, 0, 1200, 1800);
    // Faint speckled paper texture
    for (let i = 0; i < 2400; i++) {
      c.fillStyle = i % 2 === 0 ? p4Rgba(ink, 0.035) : p4Rgba(ink, 0.025);
      c.fillRect(prand(i * 17 + 1) * 1200, prand(i * 29 + 7) * 1800, 2, 2);
    }

    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 36, rx = x + 564, cx = x + 300;
      c.fillStyle = ink;
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      fitFont(c, store.toUpperCase(), 44, 520, "'Space Grotesk', sans-serif", 700);
      c.fillText(store.toUpperCase(), cx, 72);

      c.font = "400 24px 'Courier Prime', monospace";
      c.fillText(addr, cx, 114);
      c.fillText(tel, cx, 150);

      dashLine(lx, rx, 170);

      c.font = "400 20px 'Courier Prime', monospace";
      c.textAlign = 'left';  c.fillText(dt, lx, 198);
      c.textAlign = 'right'; c.fillText(tm, rx, 198);
      c.textAlign = 'left';  c.fillText(inv, lx, 226);

      dashLine(lx, rx, 240);
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) {
      p4slot(e, j, x + 38, 254 + j * 370, 524, 356, 0, null, 0);
    }
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 36, rx = x + 564, cx = x + 300;
      c.fillStyle = ink;
      c.font = "400 21px 'Courier Prime', monospace";
      c.textAlign = 'left';  c.fillText(item1, lx, 1412);
      c.textAlign = 'right'; c.fillText(price1, rx, 1412);

      c.textAlign = 'left';  c.fillText(item2, lx + 40, 1442);
      c.textAlign = 'right'; c.fillText(price2, rx, 1442);

      c.textAlign = 'left';  c.fillText(item3, lx + 126, 1472);
      c.textAlign = 'right'; c.fillText(price3, rx, 1472);

      c.font = "700 22px 'Courier Prime', monospace";
      c.textAlign = 'left';  c.fillText('TOTAL', lx + 250, 1506);
      c.textAlign = 'right'; c.fillText(totalPrice, rx, 1506);

      dashLine(lx, rx, 1528);

      c.textAlign = 'center';
      c.font = "700 28px 'Space Grotesk', sans-serif";
      c.fillText(thank, cx, 1588);

      c.fillStyle = ink;
      drawBarcodeBars(c, lx + 4, 1604, 520, 74, 412 + s * 17);

      dashLine(lx, rx, 1696);
      c.font = "400 18px 'Courier Prime', monospace";
      c.fillText(handle, cx, 1724);
    }
  }
  p4cut(e);
}

/* ---------- AI: insta collage (4 photos, 4x6) ---------- */
function tplInstaCollage(e) {
  const c = e.ctx;
  const bg = '#F4F4F4', ink = '#18181A';
  const cardBg = '#FFFFFF', cardInk = '#18181A';
  const heartRed = '#E1306C';
  const brand = p4Brand();
  const user = tplTextWord(e, 'icUser', p4Handle(false), 'sub');
  const wMain = word4r('icStudioMain', 'Memory');
  const wDrop = word4r('icStudioDrop', 'T');
  const wTop = word4r('icStudioTop', 'ab');
  const wBot = word4r('icStudioBot', 'booth');

  const drawCharcoalBand = (rx, ry, rw, rh, seed) => {
    c.save();
    c.beginPath(); c.rect(rx, ry, rw, rh); c.clip();
    for (let i = 0; i < 4200; i++) {
      const px = rx + prand(seed + i * 17 + 3) * rw;
      const py = ry + prand(seed + i * 29 + 9) * rh;
      const sz = 1.4 + prand(seed + i * 37) * 3.4;
      c.fillStyle = i % 3 === 0 ? p4Rgba(ink, 0.34) : p4Rgba(ink, 0.18);
      c.fillRect(px, py, sz, sz);
    }
    c.restore();
  };

  const drawWordmark = (cx, cy) => {
    c.save();
    c.translate(cx, cy);
    c.fillStyle = ink;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'right';
    c.font = "400 50px 'Montserrat', sans-serif";
    c.fillText(wMain, -46, -12);

    c.textAlign = 'center';
    c.font = "400 128px 'Comfortaa', sans-serif";
    c.fillText(wDrop, -10, 42);

    c.textAlign = 'left';
    c.font = "400 48px 'Montserrat', sans-serif";
    c.fillText(wTop, 28, -14);
    c.fillText(wBot, 28, 36);
    c.restore();
  };

  const drawIgCardChrome = (x, y, w, h, liked) => {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.14)'; c.shadowBlur = 14; c.shadowOffsetY = 5;
    c.fillStyle = cardBg;
    c.fillRect(x, y, w, h);
    c.shadowColor = 'transparent';
    c.strokeStyle = p4Rgba(cardInk, 0.25); c.lineWidth = 2;
    c.strokeRect(x, y, w, h);

    // Top bar: avatar ring + username + 3 dots
    const avX = x + 36, avY = y + 31;
    const grad = c.createLinearGradient(avX - 18, avY - 18, avX + 18, avY + 18);
    grad.addColorStop(0, '#F58529'); grad.addColorStop(0.5, '#DD2A7B'); grad.addColorStop(1, '#8134AF');
    c.strokeStyle = grad; c.lineWidth = 2.5;
    c.beginPath(); c.arc(avX, avY, 17, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#E8EAEE';
    c.beginPath(); c.arc(avX, avY, 13, 0, Math.PI * 2); c.fill();
    c.fillStyle = p4Mix(cardInk, cardBg, 0.45);
    c.beginPath(); c.arc(avX, avY - 3, 4.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(avX, avY + 8, 7.5, Math.PI, Math.PI * 2); c.fill();

    c.fillStyle = cardInk; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = "600 22px 'Space Grotesk', sans-serif";
    c.fillText(user, x + 64, avY + 1);

    for (let d = -1; d <= 1; d++) {
      c.beginPath(); c.arc(x + w - 28, avY + d * 8, 2.6, 0, Math.PI * 2); c.fill();
    }

    const ay = y + h - 40;
    c.save();
    c.translate(x + 36, ay);
    c.beginPath();
    c.moveTo(0, 13);
    c.bezierCurveTo(-22, -2, -11, -18, 0, -6);
    c.bezierCurveTo(11, -18, 22, -2, 0, 13);
    c.closePath();
    if (liked) {
      c.fillStyle = heartRed; c.fill();
    } else {
      c.strokeStyle = cardInk; c.lineWidth = 2.6; c.stroke();
    }
    c.restore();

    c.save();
    c.translate(x + 86, ay);
    c.strokeStyle = cardInk; c.lineWidth = 2.5;
    c.beginPath(); c.arc(0, 0, 14, 0.75, Math.PI * 2 + 0.15);
    c.lineTo(13, 14); c.lineTo(4, 11); c.stroke();
    c.restore();

    c.save();
    c.translate(x + 136, ay);
    c.strokeStyle = cardInk; c.lineWidth = 2.4; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-14, -10); c.lineTo(15, -10); c.lineTo(-2, 13); c.lineTo(-4, 0); c.closePath();
    c.moveTo(-4, 0); c.lineTo(15, -10);
    c.stroke();
    c.restore();

    c.save();
    c.translate(x + w - 34, ay);
    c.strokeStyle = cardInk; c.lineWidth = 2.5; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-11, -13); c.lineTo(11, -13); c.lineTo(11, 14);
    c.lineTo(0, 5); c.lineTo(-11, 14); c.closePath();
    c.stroke();
    c.restore();
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = bg;
    c.fillRect(0, 0, 1200, 1800);
    // Expressive charcoal stipple bands behind cards
    drawCharcoalBand(28, 36, 420, 1720, 101);
    drawCharcoalBand(680, 100, 490, 1660, 203);
    drawWordmark(264, 126);
    drawWordmark(904, 1648);
  }

  const cards = [
    { x: 28,  y: 222, w: 536, h: 686, liked: true },
    { x: 634, y: 58,  w: 536, h: 686, liked: false },
    { x: 28,  y: 958, w: 536, h: 686, liked: false },
    { x: 634, y: 788, w: 536, h: 686, liked: true }
  ];

  cards.forEach((cd, idx) => {
    if (!e.design) drawIgCardChrome(cd.x, cd.y, cd.w, cd.h, cd.liked);
    p4slot(e, idx, cd.x + 2, cd.y + 62, cd.w - 4, cd.h - 144, 0, null, 0);
  });
}

/* ---------- AJ: studio cinema (4 photos, 4x6) ---------- */
function tplCaramelCinema(e) {
  const c = e.ctx;
  const woodDark = '#3B2318', cream = '#F7EFE0', ink = '#281B14', redAccent = '#B82E2E';
  const brand = p4Brand();
  const title = tplTextWord(e, 'ccTitle', brand.toUpperCase() + ' CINEMA', 'title');
  const film = word4r('ccFilm', 'FILM: LOVE IN A SNAPSHOT');
  const loc = word4r('ccLoc', 'Location: ' + brand);
  const room = word4r('ccRoom', 'Room: 3');
  const seat = word4r('ccSeat', 'Seat: H7, H8');
  const cls = word4r('ccClass', 'Studio Gold Class');
  const sBrand = word4r('ccStubBrand', brand);
  const sSub = word4r('ccStubSub', 'PHOTOBOOTH');
  const quote = tplTextWord(e, 'ccQuote', '"Wishing you a wonderful time at ' + brand + '!"', 'note');
  const bowNote = word4r('ccBowNote', 'the\ncutiest !');

  const drawScallopedTicket = (x, y, w, h, fill) => {
    c.save();
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    c.fillStyle = woodDark;
    const step = 38, r = 11;
    for (let px = x + step; px < x + w - 10; px += step) {
      c.beginPath(); c.arc(px, y, r, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(px, y + h, r, 0, Math.PI * 2); c.fill();
    }
    for (let py = y + step; py < y + h - 10; py += step) {
      c.beginPath(); c.arc(x, py, r, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(x + w, py, r, 0, Math.PI * 2); c.fill();
    }
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([cx, cy]) => {
      c.beginPath(); c.arc(cx, cy, r + 4, 0, Math.PI * 2); c.fill();
    });
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = woodDark;
    c.fillRect(0, 0, 1200, 1800);
    for (let i = 0; i < 160; i++) {
      c.fillStyle = i % 2 === 0 ? 'rgba(10,6,4,0.22)' : 'rgba(255,244,225,0.08)';
      c.fillRect(prand(i * 19 + 3) * 1200, 0, 2 + (i % 5), 1800);
    }

    const borderStars = [
      [368, 42, 24], [818, 44, 24], [978, 36, 26], [1166, 94, 26],
      [28, 224, 26], [1174, 262, 24], [34, 672, 26], [28, 1344, 26],
      [1168, 1296, 26], [30, 1696, 26], [336, 1768, 24], [898, 1756, 28]
    ];
    borderStars.forEach(([sx, sy, sr]) => p4star(c, sx, sy, sr, cream));

    drawScallopedTicket(72, 72, 1056, 1656, cream);

    c.fillStyle = ink;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fitFont(c, title.toUpperCase(), 54, 710, "'Cinzel', serif", 700);
    c.fillText(title.toUpperCase(), 474, 162);

    fitFont(c, film.toUpperCase(), 30, 710, "'Cinzel', serif", 600);
    c.fillText(film.toUpperCase(), 474, 232);

    c.save();
    c.strokeStyle = ink; c.lineWidth = 2.5; c.setLineDash([12, 12]);
    c.beginPath(); c.moveTo(186, 264); c.lineTo(754, 264); c.stroke();
    c.restore();

    c.font = "400 26px 'Space Grotesk', sans-serif";
    c.textAlign = 'left';
    c.fillText(loc, 156, 314);
    c.fillText(room, 156, 356);
    c.fillText(seat, 586, 314);
    c.fillText(cls, 586, 356);

    c.save();
    for (let yy = 104; yy <= 394; yy += 16) {
      if (yy > 236 && yy < 332) continue;
      c.fillStyle = woodDark;
      c.beginPath(); c.arc(868, yy, 5, 0, Math.PI * 2); c.fill();
    }
    p4fillR(c, 846, 224, 44, 128, 22, woodDark);
    p4star(c, 868, 304, 28, cream);
    c.restore();

    c.save();
    const rx = 1004;
    const emblemCol = redAccent;
    p4fillR(c, rx - 30, 134, 60, 42, 7, emblemCol);
    c.fillStyle = emblemCol;
    c.fillRect(rx - 14, 125, 28, 10);
    c.fillStyle = cream;
    c.beginPath(); c.arc(rx, 155, 13, 0, Math.PI * 2); c.fill();
    c.fillStyle = emblemCol;
    c.beginPath(); c.arc(rx, 155, 7, 0, Math.PI * 2); c.fill();

    c.fillStyle = ink;
    c.textAlign = 'center';
    fitFont(c, sBrand, 22, 190, "'Space Grotesk', sans-serif", 700);
    c.fillText(sBrand, rx, 206);
    c.font = "600 13px 'Space Grotesk', sans-serif";
    c.fillText(sSub, rx, 226);

    c.fillStyle = ink;
    drawBarcodeBars(c, 906, 290, 198, 66, 777);
    c.font = "600 11px 'Space Grotesk', sans-serif";
    c.fillText('0 35545 62336 78 1', rx, 372);
    c.restore();

    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fitFont(c, quote, 20, 740, "'Playfair Display', serif", 'italic 400');
    c.fillText(quote, 520, 430);
  }

  const cols = [110, 610], rows = [446, 1054], pw = 478, ph = 590;
  for (let i = 0; i < 4; i++) {
    p4slot(e, i, cols[i % 2], rows[Math.floor(i / 2)], pw, ph, 0, null, 0);
  }

  if (!e.design && !blankMode) {
    c.save();
    c.translate(124, 494);
    c.rotate(-0.18);
    c.shadowColor = 'rgba(0,0,0,0.22)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = '#FAF6EE';
    c.beginPath(); c.ellipse(0, 0, 106, 54, 0, 0, Math.PI * 2); c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = p4Mix('#FAF6EE', ink, 0.22); c.lineWidth = 3; c.setLineDash([4, 5]);
    c.beginPath(); c.ellipse(0, 0, 94, 44, 0, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.strokeStyle = '#222222'; c.lineWidth = 2.8;
    c.beginPath();
    c.moveTo(0, -52); c.bezierCurveTo(-46, -86, -54, -40, 0, -48);
    c.moveTo(0, -52); c.bezierCurveTo(46, -86, 54, -40, 0, -48);
    c.moveTo(0, -48); c.quadraticCurveTo(-18, -16, -24, 16);
    c.moveTo(0, -48); c.quadraticCurveTo(18, -16, 24, 16);
    c.stroke();
    c.fillStyle = redAccent;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "700 32px 'Dancing Script', cursive";
    const bl = String(bowNote).split(/\r?\n/);
    c.fillText(bl[0] || 'the', 0, -14);
    if (bl[1]) c.fillText(bl[1], 0, 16);
    c.restore();

    c.save();
    c.translate(1072, 574);
    c.rotate(0.12);
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 14; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-4, -36); c.lineTo(4, 12); c.stroke();
    c.beginPath(); c.arc(0, 34, 11, 0, Math.PI * 2); c.fillStyle = '#FFFFFF'; c.fill();
    c.strokeStyle = redAccent; c.lineWidth = 7;
    c.beginPath(); c.moveTo(-4, -36); c.lineTo(4, 12); c.stroke();
    c.fillStyle = redAccent;
    c.beginPath(); c.arc(0, 34, 6, 0, Math.PI * 2); c.fill();
    c.restore();

    const drawPuffyStar = (sx, sy, sr, rot) => {
      c.save();
      c.translate(sx, sy); c.rotate(rot);
      c.shadowColor = 'rgba(0,0,0,0.28)'; c.shadowBlur = 10; c.shadowOffsetY = 5;
      p4star(c, 0, 0, sr, cream);
      c.shadowColor = 'transparent';
      p4star(c, -2, -2, sr * 0.72, '#FFFFFF');
      c.restore();
    };
    drawPuffyStar(1072, 1054, 48, 0.25);
    drawPuffyStar(1148, 1018, 28, -0.2);

    c.save();
    c.translate(602, 1212);
    c.strokeStyle = '#181818'; c.lineWidth = 4; c.fillStyle = '#FFFFFF';
    [-0.55, -0.18, 0.18, 0.55].forEach(ang => {
      c.save(); c.rotate(ang);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-9, -36); c.lineTo(9, -36); c.closePath();
      c.fill(); c.stroke();
      c.restore();
    });
    c.restore();

    c.save();
    c.translate(1038, 1666);
    c.shadowColor = 'rgba(0,0,0,0.22)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.save();
    c.translate(30, -14); c.rotate(0.18);
    p4fillR(c, -42, -22, 84, 54, 5, woodDark);
    c.fillStyle = cream;
    for (let k = -36; k < 36; k += 18) c.fillRect(k, -20, 8, 10);
    c.restore();
    c.fillStyle = redAccent;
    c.beginPath(); c.arc(-26, -12, 40, 0, Math.PI * 2); c.fill();
    c.fillStyle = cream;
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5;
      c.beginPath(); c.arc(-26 + Math.cos(a) * 20, -12 + Math.sin(a) * 20, 8, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = woodDark; c.lineWidth = 14;
    c.beginPath(); c.moveTo(-66, 20); c.bezierCurveTo(-18, 50, 28, 10, 74, 42); c.stroke();
    c.strokeStyle = cream; c.lineWidth = 4; c.setLineDash([4, 6]);
    c.beginPath(); c.moveTo(-66, 20); c.bezierCurveTo(-18, 50, 28, 10, 74, 42); c.stroke();
    c.restore();
  }
}

/* ---------- AK: glass player (3 photos, 2x6x2) ---------- */
function tplGlassPlayer(e) {
  const c = e.ctx;
  const white = '#FAF7F0', soft = '#C7C3BD';
  const brand = p4Brand();
  const app = word4r('gpApp', brand);
  const title = tplTextWord(e, 'gpTitle', 'Snap First, Smile Forever', 'title');
  const artist = tplTextWord(e, 'gpArtist', brand, 'sub');
  const tStart = word4r('gpTimeStart', '0.15');
  const tEnd = word4r('gpTimeEnd', '-4.20');

  const glow1 = '#237656';
  const glow2 = '#842E38';
  const glow3 = '#1E9A60';

  if (!e.design) {
    const baseG = c.createLinearGradient(0, 0, 1200, 1800);
    baseG.addColorStop(0, '#262629');
    baseG.addColorStop(0.25, '#161618');
    baseG.addColorStop(0.65, '#29191D');
    baseG.addColorStop(1, '#222124');
    c.fillStyle = baseG;
    c.fillRect(0, 0, 1200, 1800);

    for (let s = 0; s < 2; s++) {
      const x = s * 600;
      const gGreen = c.createRadialGradient(x + 260, 320, 40, x + 260, 320, 460);
      gGreen.addColorStop(0, p4Rgba(glow1, 0.65));
      gGreen.addColorStop(1, p4Rgba(glow1, 0));
      c.fillStyle = gGreen; c.fillRect(x, 0, 600, 1800);

      const gBurg = c.createRadialGradient(x + 420, 1340, 40, x + 420, 1340, 420);
      gBurg.addColorStop(0, p4Rgba(glow2, 0.70));
      gBurg.addColorStop(1, p4Rgba(glow2, 0));
      c.fillStyle = gBurg; c.fillRect(x, 0, 600, 1800);

      const gMint = c.createRadialGradient(x + 170, 1480, 30, x + 170, 1480, 340);
      gMint.addColorStop(0, p4Rgba(glow3, 0.62));
      gMint.addColorStop(1, p4Rgba(glow3, 0));
      c.fillStyle = gMint; c.fillRect(x, 0, 600, 1800);

      c.save();
      c.shadowColor = 'rgba(0,0,0,0.42)'; c.shadowBlur = 32; c.shadowOffsetY = 12;
      const cg = c.createLinearGradient(x + 30, 86, x + 570, 1640);
      cg.addColorStop(0, 'rgba(36,34,38,0.72)');
      cg.addColorStop(0.55, 'rgba(22,22,24,0.66)');
      cg.addColorStop(1, 'rgba(36,34,38,0.70)');
      p4fillR(c, x + 30, 86, 540, 1554, 34, cg);
      c.shadowColor = 'transparent';
      p4strokeR(c, x + 30, 86, 540, 1554, 34, 'rgba(255,255,255,0.16)', 1.5);
      c.restore();
    }
  }

  for (let s = 0; s < 2; s++) {
    const x = s * 600;
    for (let j = 0; j < 3; j++) {
      p4slot(e, j, x + 58, 128 + j * 358, 484, 328, 22, null, 0);
    }
  }

  if (!e.design) {
    for (let s = 0; s < 2; s++) {
      const x = s * 600, lx = x + 64, rx = x + 536, rw = rx - lx, cx = x + 300;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';

      c.fillStyle = soft;
      c.font = "400 17px 'Space Grotesk', sans-serif";
      c.fillText(app, lx, 1228);

      c.fillStyle = white;
      fitFont(c, title, 28, rw - 44, "'Space Grotesk', sans-serif", 700);
      c.fillText(title, lx, 1266);

      c.fillStyle = soft;
      c.font = "400 22px 'Space Grotesk', sans-serif";
      c.fillText(artist, lx, 1298);

      // Tiny animated waveform bars on right
      const heights = [6, 12, 18, 10, 16, 8];
      heights.forEach((hh, idx) => {
        p4fillR(c, rx - 30 + idx * 5, 1290 - hh / 2, 3, hh, 1.5, 'rgba(255,255,255,0.55)');
      });

      // Timestamps & scrubber bar
      c.fillStyle = soft;
      c.font = "400 15px 'Space Grotesk', sans-serif";
      c.textAlign = 'left';  c.fillText(tStart, lx, 1344);
      c.textAlign = 'right'; c.fillText(tEnd, rx, 1344);

      p4fillR(c, lx, 1356, rw, 8, 4, 'rgba(255,255,255,0.22)');
      p4fillR(c, lx, 1356, rw * 0.24, 8, 4, 'rgba(255,255,255,0.88)');

      // Media playback controls: <<  ||  >>  and AirPlay
      const my = 1432;
      c.fillStyle = white;
      // double left triangle
      for (let t = 0; t < 2; t++) {
        const tx = cx - 96 - t * 22;
        c.beginPath(); c.moveTo(tx, my - 15); c.lineTo(tx - 24, my); c.lineTo(tx, my + 15); c.closePath(); c.fill();
      }
      // Pause bars
      p4fillR(c, cx - 18, my - 24, 13, 48, 3, white);
      p4fillR(c, cx + 6, my - 24, 13, 48, 3, white);
      // double right triangle
      for (let t = 0; t < 2; t++) {
        const tx = cx + 96 + t * 22;
        c.beginPath(); c.moveTo(tx, my - 15); c.lineTo(tx + 24, my); c.lineTo(tx, my + 15); c.closePath(); c.fill();
      }
      // AirPlay emblem right
      c.save();
      c.strokeStyle = 'rgba(255,255,255,0.48)'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(rx - 18, my, 18, Math.PI * 0.72, Math.PI * 2.28); c.stroke();
      c.beginPath(); c.arc(rx - 18, my, 11, Math.PI * 0.72, Math.PI * 2.28); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.58)';
      c.beginPath(); c.moveTo(rx - 18, my + 4); c.lineTo(rx - 28, my + 18); c.lineTo(rx - 8, my + 18); c.closePath(); c.fill();
      c.restore();

      // Volume slider bar + speaker icons
      const vy = 1518;
      c.fillStyle = soft;
      c.beginPath(); c.moveTo(lx + 4, vy - 5); c.lineTo(lx + 14, vy - 11); c.lineTo(lx + 14, vy + 11); c.lineTo(lx + 4, vy + 5); c.closePath(); c.fill();
      p4fillR(c, lx + 30, vy - 4, rw - 68, 8, 4, 'rgba(255,255,255,0.22)');
      p4fillR(c, lx + 30, vy - 4, (rw - 68) * 0.27, 8, 4, 'rgba(255,255,255,0.88)');
      c.beginPath(); c.moveTo(rx - 26, vy - 5); c.lineTo(rx - 16, vy - 11); c.lineTo(rx - 16, vy + 11); c.lineTo(rx - 26, vy + 5); c.closePath(); c.fill();
      c.strokeStyle = soft; c.lineWidth = 2;
      c.beginPath(); c.arc(rx - 13, vy, 6, -0.8, 0.8); c.stroke();
      c.beginPath(); c.arc(rx - 11, vy, 11, -0.8, 0.8); c.stroke();

      // Bottom iOS home indicator pill
      p4fillR(c, cx - 94, 1756, 188, 6, 3, 'rgba(255,255,255,0.82)');
    }
  }
  p4cut(e);
}

/* ---------- AL: calendar 2027 (3 photos, 4x6) ---------- */
function tplCalendar2027(e) {
  const c = e.ctx;
  const paper = '#F7F3EA', ink = '#1A1816', barBg = '#1A1816', barInk = '#F7F3EA';
  const brandName = p4Brand();
  const brand = word4r('calBrand', brandName);
  const tagL = word4r('calTagLeft', '365 Days of Memories');
  const tagR = word4r('calTagRight', brandName.toUpperCase() + ' EDITION');
  const title = tplTextWord(e, 'calTitle', brandName + ' Calendar', 'title');
  const yrStr = tplTextWord(e, 'calYear', '2027', 'sub');
  const yearNum = /^\d{4}$/.test(String(yrStr).trim()) ? parseInt(String(yrStr).trim(), 10) : 2027;

  const drawSparkle = (cx, cy, r) => {
    c.save();
    c.translate(cx, cy);
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(0, -r); c.quadraticCurveTo(0, 0, r, 0);
    c.quadraticCurveTo(0, 0, 0, r); c.quadraticCurveTo(0, 0, -r, 0);
    c.quadraticCurveTo(0, 0, 0, -r);
    c.fill();
    c.restore();
  };

  const drawMonthGrid = (mIdx, bx, by, colW) => {
    const months = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    const daysHdr = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const firstDay = new Date(yearNum, mIdx, 1).getDay();
    const totalDays = new Date(yearNum, mIdx + 1, 0).getDate();
    const cellW = colW / 7;

    c.fillStyle = ink;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.font = "700 20px 'Space Grotesk', sans-serif";
    c.fillText(months[mIdx], bx + colW / 2, by);

    c.font = "700 15px 'Space Grotesk', sans-serif";
    daysHdr.forEach((d, di) => {
      c.fillText(d, bx + di * cellW + cellW / 2, by + 28);
    });

    c.font = "400 15px 'Space Grotesk', sans-serif";
    for (let d = 1; d <= totalDays; d++) {
      const slot = firstDay + (d - 1);
      const col = slot % 7, row = Math.floor(slot / 7);
      c.fillText(String(d), bx + col * cellW + cellW / 2, by + 56 + row * 28);
    }
  };

  if (!e.design) {
    c.fillStyle = paper;
    c.fillRect(0, 0, 1200, 1800);

    c.fillStyle = ink;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fitFont(c, brand, 40, 420, "'Dancing Script', cursive", 700);
    c.fillText(brand, 600, 74);
    const bw = Math.min(420, c.measureText(brand).width);
    drawSparkle(600 - bw / 2 - 22, 64, 14);
    drawSparkle(600 + bw / 2 + 20, 52, 14);
    drawSparkle(600 + bw / 2 + 12, 74, 8);

    c.fillStyle = barBg;
    c.fillRect(38, 102, 1124, 60);
    c.fillStyle = barInk;
    c.font = "700 30px 'Playfair Display', serif";
    c.textAlign = 'left';  c.fillText(tagL, 58, 143);
    c.textAlign = 'right'; c.fillText(tagR, 1142, 143);

    c.fillStyle = ink;
    c.fillRect(38, 170, 1124, 4);

    // Bold blackletter-style display headline + rules + 2027
    c.textAlign = 'center';
    fitFont(c, title, 86, 1080, "'Abril Fatface', serif", 400);
    c.fillText(title, 600, 260);

    c.fillRect(38, 286, 1124, 4);

    c.font = "900 72px 'Playfair Display', serif";
    c.fillText(String(yrStr), 600, 360);

    c.fillRect(38, 378, 1124, 4);

    // Left 6 months (Jan-Jun) & Right 6 months (Jul-Dec)
    for (let m = 0; m < 6; m++) {
      drawMonthGrid(m, 38, 434 + m * 224, 276);
      drawMonthGrid(m + 6, 886, 434 + m * 224, 276);
    }
  }

  // Center column: 3 stacked crisp photos
  for (let i = 0; i < 3; i++) {
    p4slot(e, i, 336, 406 + i * 448, 528, 428, 0, null, 0);
  }
}

/* ---------- AM: memory receipt (5 photos, 4x6) ---------- */
function tplLyfeReceipt(e) {
  const c = e.ctx;
  const paper = '#F8F7F4', ink = '#141414';
  const brand = word4r('lyBrand', p4Brand().toUpperCase());
  const title = tplTextWord(e, 'lyTitle', 'RECEIPT', 'title');
  const items = word4r('lyItems', '99 ×|INSIDE JOKES\n1 ×|QUALITY TIME\n∞ ×|HAPPINESS');
  const nextFrame = tplTextWord(e, 'lyNextFrame', 'SEE YOU IN THE NEXT FRAME!', 'note');
  const subVal = word4r('lySubtotal', 'PRICELESS');
  const discVal = word4r('lyDiscount', '100% (GOOD VIBES)');
  const totVal = word4r('lyTotal', 'THANK YOU ♡');
  const polHead = word4r('lyPolicyHead', 'RETURN POLICY');
  const polBody = word4r('lyPolicyBody', 'MOMENTS ARE NON-REFUNDABLE.\nPLEASE KEEP THIS RECEIPT FOREVER.');

  const drawDotBrand = (cx, y) => {
    c.save();
    c.fillStyle = ink;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, brand, 36, 420, "'Space Grotesk', sans-serif", 800);
    c.fillText(brand, cx, y);
    const half = Math.ceil(Math.min(420, c.measureText(brand).width) / 2) + 8;
    c.fillStyle = paper;
    for (let sx = cx - half; sx <= cx + half; sx += 11) {
      c.fillRect(sx, y - 16, 2, 32);
    }
    c.restore();
  };

  const dash = (x1, x2, y) => {
    c.save();
    c.strokeStyle = ink; c.lineWidth = 3; c.setLineDash([12, 10]);
    c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke();
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = paper;
    c.fillRect(0, 0, 1200, 1800);

    // Left column receipt header
    drawDotBrand(296, 66);
    p4heart(c, 98, 154, 18, ink);
    p4heart(c, 488, 154, 18, ink);
    c.fillStyle = ink;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fitFont(c, title.toUpperCase(), 92, 320, "'Bebas Neue', sans-serif", 400);
    c.fillText(title.toUpperCase(), 296, 190);

    dash(36, 556, 224);
    c.font = "600 22px 'Space Grotesk', sans-serif";
    c.textAlign = 'left';
    c.fillText('QTY', 36, 266);
    c.fillText('ITEMS', 154, 266);
    dash(36, 556, 286);

    c.font = "400 22px 'Space Grotesk', sans-serif";
    String(items).split(/\r?\n/).slice(0, 3).forEach((ln, idx) => {
      const parts = ln.split('|');
      const qty = (parts[0] || '').trim(), nm = (parts[1] || ln).trim();
      c.fillText(qty, 36, 330 + idx * 36);
      c.fillText(nm, 154, 330 + idx * 36);
    });
    dash(36, 556, 426);

    // Right column top dashed border
    dash(640, 1160, 44);
  }

  // Left 3 rounded photos
  for (let i = 0; i < 3; i++) {
    p4slot(e, i, 36, 448 + i * 362, 520, 344, 24, ink, 3);
  }
  // Right 2 tall rounded photos
  for (let j = 0; j < 2; j++) {
    p4slot(e, 3 + j, 640, 68 + j * 646, 520, 626, 28, ink, 3);
  }

  if (!e.design) {
    // Left footer: next frame + tall barcode
    dash(36, 556, 1548);
    c.fillStyle = ink;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fitFont(c, '•••• ' + nextFrame.toUpperCase() + ' ••••', 24, 520, "'Space Grotesk', sans-serif", 700);
    c.fillText('•••• ' + nextFrame.toUpperCase() + ' ••••', 296, 1592);
    c.fillStyle = ink;
    drawBarcodeBars(c, 36, 1608, 520, 146, 901);

    // Right footer: totals + return policy + LYFE mark
    dash(640, 1160, 1384);
    c.fillStyle = ink; c.textAlign = 'left';
    c.font = "400 27px 'Space Grotesk', sans-serif";
    const rows = [
      ['SUBTOTAL', subVal],
      ['DISCOUNT', discVal],
      ['TOTAL', totVal]
    ];
    rows.forEach(([k, v], idx) => {
      c.fillText(k, 646, 1442 + idx * 44);
      c.fillText(': ' + v, 812, 1442 + idx * 44);
    });

    dash(640, 1160, 1564);
    c.font = "700 26px 'Space Grotesk', sans-serif";
    c.fillText(polHead, 646, 1618);
    c.font = "400 23px 'Space Grotesk', sans-serif";
    String(polBody).split(/\r?\n/).slice(0, 2).forEach((ln, idx) => {
      c.fillText(ln, 646, 1662 + idx * 40);
    });

    drawDotBrand(900, 1742);
  }
}

/* ---------- AN: flight pass (4 photos, 4x6) ---------- */
function tplFlightPass(e) {
  const c = e.ctx;
  const maroon = '#7A1C28', onBanner = '#FFFFFF', paper = '#FBF9F5';
  const ink = '#1D1D1F', muted = '#6E6B66', softRed = '#B8293D', lineMute = 'rgba(29,29,31,0.20)';
  const brand = p4Brand();
  const shortAir = brand.split(/\s+/)[0].toUpperCase() || 'MEMORY';
  const airline = tplTextWord(e, 'fpAirline', shortAir + ' AIR', 'title');
  const fromC = word4r('fpFrom', 'MT');
  const toC = word4r('fpTo', '4EV');
  const flight = word4r('fpFlight', 'MT 0424');
  const gate = word4r('fpGate', '15');
  const seat = word4r('fpSeat', '18A');
  const depDate = tplTextWord(e, 'fpDepDate', 'TODAY', 'sub');
  const depTime = word4r('fpDepTime', 'BOARDING');
  const marginTxt = word4r('fpMargin', brand.toUpperCase());
  const destVal = word4r('fpDestVal', 'FOREVER');
  const footDate = word4r('fpFootDate', 'STUDIO EDITION');
  const boothVal = tplTextWord(e, 'fpBoothVal', brand.toUpperCase(), 'note');

  const drawPlaneUp = (cx, cy, r, col) => {
    c.save();
    c.translate(cx, cy);
    c.rotate(-0.42);
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(r, 0);
    c.lineTo(r * 0.2, -r * 0.2);
    c.lineTo(-r * 0.25, -r * 0.95);
    c.lineTo(-r * 0.45, -r * 0.95);
    c.lineTo(-r * 0.2, -r * 0.2);
    c.lineTo(-r * 0.72, -r * 0.16);
    c.lineTo(-r * 0.95, -r * 0.48);
    c.lineTo(-r * 1.05, -r * 0.48);
    c.lineTo(-r * 0.92, 0);
    c.lineTo(-r * 1.05, r * 0.48);
    c.lineTo(-r * 0.95, r * 0.48);
    c.lineTo(-r * 0.72, r * 0.16);
    c.lineTo(-r * 0.2, r * 0.2);
    c.lineTo(-r * 0.45, r * 0.95);
    c.lineTo(-r * 0.25, r * 0.95);
    c.lineTo(r * 0.2, r * 0.2);
    c.closePath();
    c.fill();
    c.restore();
  };

  const drawMiniQR = (qx, qy, size) => {
    c.save();
    const n = 15, cs = size / n;
    c.fillStyle = ink;
    const drawFinder = (fx, fy) => {
      c.fillRect(qx + fx * cs, qy + fy * cs, 5 * cs, 5 * cs);
      c.fillStyle = paper; c.fillRect(qx + (fx + 1) * cs, qy + (fy + 1) * cs, 3 * cs, 3 * cs);
      c.fillStyle = ink; c.fillRect(qx + (fx + 2) * cs, qy + (fy + 2) * cs, cs, cs);
    };
    drawFinder(0, 0); drawFinder(n - 5, 0); drawFinder(0, n - 5);
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        const inF = (r < 6 && col < 6) || (r < 6 && col >= n - 6) || (r >= n - 6 && col < 6);
        if (!inF && prand(r * 31 + col * 17 + 7) > 0.46) {
          c.fillRect(qx + col * cs, qy + r * cs, cs, cs);
        }
      }
    }
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = paper;
    c.fillRect(0, 0, 1200, 1800);

    // Top banner
    c.fillStyle = maroon;
    c.fillRect(0, 0, 1200, 118);

    c.fillStyle = onBanner;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, airline.toUpperCase(), 54, 480, "'Space Grotesk', sans-serif", 700);
    c.fillText(airline.toUpperCase(), 414, 62);
    drawPlaneUp(610, 62, 34, onBanner);

    fitFont(c, `${fromC}   ${toC}`, 50, 290, "'Space Grotesk', sans-serif", 700);
    c.fillText(`${fromC}   ${toC}`, 1024, 62);
    drawPlaneUp(1018, 62, 19, onBanner);

    c.save();
    c.strokeStyle = p4Rgba(onBanner, 0.45); c.lineWidth = 2; c.setLineDash([7, 7]);
    c.beginPath(); c.moveTo(852, 0); c.lineTo(852, 118); c.stroke();
    c.strokeStyle = p4Rgba(ink, 0.35);
    c.beginPath(); c.moveTo(852, 118); c.lineTo(852, 642); c.stroke();
    c.restore();

    c.fillStyle = ink;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = "400 156px 'Space Grotesk', sans-serif";
    c.fillText(fromC, 54, 374);
    drawPlaneUp(492, 316, 48, muted);
    c.textAlign = 'right';
    c.fillText(toC, 796, 374);

    c.fillStyle = lineMute;
    c.fillRect(46, 456, 780, 2);

    c.fillStyle = ink;
    drawBarcodeBars(c, 58, 504, 214, 72, 615);

    const cols = [
      { x: 308, lbl: 'NAME', v1: '', v2: '' },
      { x: 436, lbl: 'FLIGHT', v1: flight, v2: '' },
      { x: 562, lbl: 'GATE', v1: gate, v2: '' },
      { x: 644, lbl: 'SEAT', v1: seat, v2: '' },
      { x: 746, lbl: 'DEPARTURE', v1: depDate, v2: depTime, red: true }
    ];
    cols.forEach((cl, idx) => {
      if (idx > 0) {
        c.fillStyle = lineMute;
        c.fillRect(cl.x - 8, 502, 1.5, 116);
      }
      c.textAlign = 'left';
      c.fillStyle = muted;
      c.font = "400 18px 'Space Grotesk', sans-serif";
      c.fillText(cl.lbl, cl.x, 522);
      c.fillStyle = cl.red ? softRed : ink;
      c.font = "700 21px 'Space Grotesk', sans-serif";
      if (cl.v1) c.fillText(cl.v1, cl.x, 566);
      if (cl.v2) c.fillText(cl.v2, cl.x, 594);
    });

    const sx = 884;
    c.textAlign = 'left';
    c.fillStyle = muted; c.font = "400 18px 'Space Grotesk', sans-serif";
    c.fillText('NAME', sx, 168);
    c.fillStyle = lineMute; c.fillRect(sx, 206, 178, 2);

    c.fillStyle = muted; c.font = "400 18px 'Space Grotesk', sans-serif";
    c.fillText('FLIGHT', sx, 250);
    c.fillStyle = ink; c.font = "700 22px 'Space Grotesk', sans-serif";
    c.fillText(flight, sx, 286);

    c.fillStyle = muted; c.font = "400 18px 'Space Grotesk', sans-serif";
    c.fillText('GATE', sx, 344);
    c.fillText('SEAT', sx + 88, 344);
    c.fillStyle = ink; c.font = "700 28px 'Space Grotesk', sans-serif";
    c.fillText(gate, sx, 386);
    c.fillText(seat, sx + 88, 386);

    c.fillStyle = muted; c.font = "400 18px 'Space Grotesk', sans-serif";
    c.fillText('DEPARTURE', sx, 444);
    c.fillStyle = ink; c.font = "400 24px 'Space Grotesk', sans-serif";
    c.fillText(depTime, sx, 480);

    drawMiniQR(sx, 502, 108);

    c.fillStyle = ink;
    p4verticalBarcode(c, 1094, 150, 62, 424, 818);
  }

  const colsP = [60, 616], rowsP = [664, 1172], pw = 524, ph = 486;
  for (let i = 0; i < 4; i++) {
    p4slot(e, i, colsP[i % 2], rowsP[Math.floor(i / 2)], pw, ph, 0, null, 0);
  }

  if (!e.design) {
    c.save();
    c.translate(32, 1510);
    c.rotate(-Math.PI / 2);
    c.fillStyle = ink;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, marginTxt, 26, 260, "'Space Grotesk', sans-serif", 700);
    c.fillText(marginTxt, 0, 0);
    const mw = c.measureText(marginTxt).width;
    c.fillRect(mw / 2 + 18, -1.5, Math.max(40, 180 - mw / 2), 3);
    c.restore();

    c.fillStyle = maroon;
    c.fillRect(0, 1692, 1200, 108);

    c.save();
    c.strokeStyle = p4Rgba(onBanner, 0.65); c.lineWidth = 3; c.setLineDash([7, 7]);
    c.beginPath();
    c.moveTo(368, 1712); c.lineTo(368, 1780);
    c.moveTo(774, 1712); c.lineTo(774, 1780);
    c.stroke();
    c.restore();

    c.save();
    c.strokeStyle = onBanner; c.lineWidth = 2.2;
    const gx = 84, gy = 1746;
    c.beginPath(); c.arc(gx, gy, 24, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.ellipse(gx, gy, 11, 24, 0, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(gx - 24, gy); c.lineTo(gx + 24, gy); c.stroke();
    c.beginPath(); c.moveTo(gx - 20, gy - 11); c.lineTo(gx + 20, gy - 11); c.stroke();
    c.beginPath(); c.moveTo(gx - 20, gy + 11); c.lineTo(gx + 20, gy + 11); c.stroke();
    c.restore();

    c.fillStyle = p4Rgba(onBanner, 0.78); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = "400 18px 'Space Grotesk', sans-serif";
    c.fillText('DESTINATION', 124, 1736);
    c.fillStyle = onBanner; c.font = "600 24px 'Space Grotesk', sans-serif";
    c.fillText(destVal, 124, 1768);

    drawPlaneUp(492, 1746, 30, onBanner);
    c.fillStyle = p4Rgba(onBanner, 0.78);
    c.font = "400 18px 'Space Grotesk', sans-serif";
    c.fillText('DATE', 536, 1736);
    c.fillStyle = onBanner; c.font = "600 24px 'Space Grotesk', sans-serif";
    c.fillText(footDate, 536, 1768);

    c.save();
    const cx3 = 898, cy3 = 1748;
    p4strokeR(c, cx3 - 32, cy3 - 20, 64, 42, 7, onBanner, 3.2);
    c.fillStyle = onBanner;
    c.fillRect(cx3 - 14, cy3 - 26, 28, 7);
    c.beginPath(); c.arc(cx3, cy3 + 1, 13, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx3 + 20, cy3 - 10, 3, 0, Math.PI * 2); c.fill();
    c.restore();

    c.fillStyle = p4Rgba(onBanner, 0.78);
    c.font = "400 18px 'Space Grotesk', sans-serif";
    c.fillText('PHOTOBOOTH', 954, 1736);
    c.fillStyle = onBanner;
    fitFont(c, boothVal, 24, 224, "'Space Grotesk', sans-serif", 600);
    c.fillText(boothVal, 954, 1768);
  }
}

/* ---------- AO: memory gram (4 photos, 4x6) ---------- */
function tplMemoryGram(e) {
  const c = e.ctx;
  const cream = '#FAF7F2', avatarBg = '#EAE3D8', ink = '#1C1917';
  const bodyInk = '#3D3732', muted = '#7A7269', divider = 'rgba(28,25,23,0.16)';
  const pillBg = '#231F1D', pillInk = '#FAF7F2';
  const brand = p4Brand(), slug = p4Handle(false);

  const name = tplTextWord(e, 'mgName', brand, 'title');
  const handle = word4r('mgHandle', slug);
  const pill = word4r('mgPill', 'Book your booth');
  const posts = word4r('mgPosts', '128');
  const followers = word4r('mgFollowers', '4,820');
  const following = word4r('mgFollowing', '212');
  const bio1 = word4r('mgBio1', 'Receipt & colour photobooth');
  const bio2 = word4r('mgBio2', 'Four frames, one moment.');
  const likes = word4r('mgLikes', '1,204 likes');
  const caption = tplTextWord(e, 'mgCaption', 'Four frames, one moment. Colour strips printed while you wait.', 'note');
  const tags = word4r('mgTags', '#' + slug.replace(/[^a-z0-9]/gi, '') + ' #photobooth #colourstrip');
  const timeTxt = tplTextWord(e, 'mgTime', 'JUST NOW', 'sub');
  const footLeft = word4r('mgFootLeft', 'RECEIPT & COLOUR PHOTOBOOTH');
  const footRight = word4r('mgFootRight', 'SESSION 0424');

  const drawLsText = (txt, x, y, tracking, align) => {
    c.save();
    if ('letterSpacing' in c) {
      c.letterSpacing = tracking + 'px';
      c.textAlign = align || 'left';
      c.fillText(txt, x, y);
      c.letterSpacing = '0px';
      c.restore();
      return;
    }
    const chars = Array.from(String(txt || ''));
    const widths = chars.map(ch => c.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * tracking;
    let cx = x;
    if (align === 'right') cx = x - total;
    else if (align === 'center') cx = x - total / 2;
    c.textAlign = 'left';
    chars.forEach((ch, idx) => {
      c.fillText(ch, cx, y);
      cx += widths[idx] + tracking;
    });
    c.restore();
  };

  if (!e.design) {
    c.fillStyle = cream;
    c.fillRect(0, 0, 1200, 1800);

    // Circular profile avatar with vertical strip booth emblem
    const cx = 163.5, cy = 214.5, r = 83.5;
    c.save();
    c.fillStyle = avatarBg;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.save();
    c.beginPath(); c.arc(cx, cy, r - 1.5, 0, Math.PI * 2); c.clip();

    const bx = cx - 28, by = cy - 72, bw = 56, bh = 144;
    c.fillStyle = '#FFFFFF';
    c.fillRect(bx, by, bw, bh);
    c.strokeStyle = ink;
    c.lineWidth = 2.2;
    c.strokeRect(bx, by, bw, bh);
    c.fillStyle = '#EAE3D8';
    c.beginPath();
    c.moveTo(bx - 6, by + 10);
    c.lineTo(bx + bw + 6, by + 10);
    c.lineTo(bx + bw + 3, by + 20);
    c.lineTo(bx - 3, by + 20);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = cream;
    for (let f = 0; f < 3; f++) {
      const fy = by + 26 + f * 33;
      c.fillRect(bx + 9, fy, bw - 18, 25);
      c.strokeStyle = muted;
      c.lineWidth = 1.6;
      c.strokeRect(bx + 9, fy, bw - 18, 25);
    }
    c.strokeStyle = muted;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(bx + 10, by + 132);
    c.quadraticCurveTo(cx, by + 123, bx + bw - 10, by + 132);
    c.stroke();
    c.restore();

    c.strokeStyle = ink;
    c.lineWidth = 2.5;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    c.restore();

    // Profile Header (right of avatar at x = 292)
    const hx = 292;
    c.fillStyle = ink;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    fitFont(c, name, 54, 820, "'Playfair Display', serif", 600);
    c.fillText(name, hx, 128);

    c.font = "600 25px 'Space Grotesk', sans-serif";
    c.fillStyle = bodyInk;
    c.fillText(handle, hx, 176);
    const handleW = c.measureText(handle).width;
    const pillX = Math.max(460, Math.round(hx + handleW + 28));
    const pillY = 146, pillW = 224, pillH = 44;
    p4fillR(c, pillX, pillY, pillW, pillH, 22, pillBg);
    c.fillStyle = pillInk;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, pill, 19, pillW - 32, "'Montserrat', sans-serif", 600);
    c.fillText(pill, pillX + pillW / 2, pillY + pillH / 2 + 1);

    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const statCols = [
      { x: hx, num: posts, lbl: 'posts' },
      { x: hx + 92, num: followers, lbl: 'followers' },
      { x: hx + 212, num: following, lbl: 'following' }
    ];
    statCols.forEach(st => {
      c.fillStyle = ink;
      c.font = "700 27px 'Space Grotesk', sans-serif";
      c.fillText(st.num, st.x, 236);
      c.fillStyle = muted;
      c.font = "400 17px 'Montserrat', sans-serif";
      c.fillText(st.lbl, st.x, 261);
    });

    c.fillStyle = bodyInk;
    c.font = "400 21.5px 'Montserrat', sans-serif";
    c.fillText(bio1, hx, 303);
    c.fillText(bio2, hx, 334);
  }

  const cols = [80, 612], rows = [370, 902];
  for (let i = 0; i < 4; i++) {
    p4slot(e, i, cols[i % 2], rows[Math.floor(i / 2)], 508, 508, 0, null, 0);
  }

  if (!e.design) {
    const iy = 1470;
    c.save();
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.lineJoin = 'round';

    const hx0 = 99;
    c.beginPath();
    c.moveTo(hx0, iy + 15);
    c.bezierCurveTo(hx0 - 21, iy + 2, hx0 - 23, iy - 17, hx0 - 9, iy - 17);
    c.bezierCurveTo(hx0 - 3, iy - 17, hx0, iy - 11, hx0, iy - 10);
    c.bezierCurveTo(hx0, iy - 11, hx0 + 3, iy - 17, hx0 + 9, iy - 17);
    c.bezierCurveTo(hx0 + 23, iy - 17, hx0 + 21, iy + 2, hx0, iy + 15);
    c.closePath();
    c.stroke();

    const cx0 = 170;
    c.beginPath();
    c.arc(cx0, iy - 1, 16, Math.PI * 0.72, Math.PI * 2.52, false);
    c.lineTo(cx0 - 15, iy + 15);
    c.closePath();
    c.stroke();

    const px0 = 224;
    c.beginPath();
    c.moveTo(px0, iy - 7);
    c.lineTo(px0 + 33, iy - 15);
    c.lineTo(px0 + 16, iy + 16);
    c.lineTo(px0 + 11, iy + 2);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(px0 + 11, iy + 2);
    c.lineTo(px0 + 33, iy - 15);
    c.stroke();

    const bx0 = 1106;
    c.beginPath();
    c.moveTo(bx0 - 13, iy - 17);
    c.lineTo(bx0 + 13, iy - 17);
    c.lineTo(bx0 + 13, iy + 16);
    c.lineTo(bx0, iy + 6);
    c.lineTo(bx0 - 13, iy + 16);
    c.closePath();
    c.stroke();
    c.restore();

    c.fillStyle = ink;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = "700 22px 'Space Grotesk', sans-serif";
    c.fillText(likes, 80, 1542);

    c.font = "700 22px 'Space Grotesk', sans-serif";
    const capHandle = handle + '  ';
    c.fillText(capHandle, 80, 1585);
    const capStart = 80 + c.measureText(capHandle).width;

    c.fillStyle = bodyInk;
    c.font = "400 21.5px 'Montserrat', sans-serif";
    const capWords = String(caption || '').trim().split(/\s+/);
    let line1 = '', line2 = '';
    const line1Max = Math.max(200, 1120 - capStart);
    capWords.forEach(w => {
      const test = line1 ? line1 + ' ' + w : w;
      if (!line2 && c.measureText(test).width <= line1Max) line1 = test;
      else line2 = line2 ? line2 + ' ' + w : w;
    });
    c.fillText(line1, capStart, 1585);
    let nextY = 1621;
    if (line2) {
      c.fillText(line2, 80, nextY, 1040);
      nextY += 32;
    }

    c.fillStyle = bodyInk;
    c.font = "400 21.5px 'Montserrat', sans-serif";
    c.fillText(tags, 80, nextY, 1040);

    c.fillStyle = muted;
    c.font = "600 15px 'Space Grotesk', sans-serif";
    drawLsText(String(timeTxt || '').toUpperCase(), 80, Math.min(1660, nextY + 36), 2.2, 'left');

    c.fillStyle = divider;
    c.fillRect(80, 1683, 1040, 1.6);

    c.fillStyle = ink;
    c.font = "700 16px 'Space Grotesk', sans-serif";
    drawLsText(String(footLeft || '').toUpperCase(), 80, 1718, 2.4, 'left');
    drawLsText(String(footRight || '').toUpperCase(), 1120, 1718, 2.4, 'right');
  }
}

/* =========================================================
   CUSTOM-DESIGN LAYOUTS — Layout A to K
   Matches the reference sheet exactly:
     A  2x6  3 pose  three windows + tall design block (doubled on 4x6)
     B  2x6  4 pose  four windows + slim design band   (doubled on 4x6)
     C  4x6  4 pose  2x2 windows + design band
     D  4x6  1 pose  one large window + design band
     E  4x6  2 pose  two stacked windows + design band
     F  4x6L 1 pose  one wide window + design band
     G  4x6L 2 pose  two windows side by side + design band
     H  4x6L 4 pose  window + design block on top, three windows below
     I  4x6L 3 pose  2x2 grid, top-right is design
     J  4x6L 3 pose  2x2 grid, bottom-right is design
     K  4x6L 2 pose  two windows on the left, design block on the right
   Every layout is full-bleed: an admin-uploaded design becomes the whole
   page background, and the guest photos print in the white windows.
   ========================================================= */

let blankMode = false;          // true while building the Canva blank
let designActive = false;       // true while an uploaded backdrop image is active
let presetBgActive = false;     // true while a procedural background preset is active

// print pages: 2x6 strip, 4x6 portrait, 4x6 landscape
const PHOTO4R_PAGES = {
  '2x6':  { w: 600,  h: 1800, pageW: 50.8,  pageH: 152.4, cls: 'mode-2x6' },
  '4x6':  { w: 1200, h: 1800, pageW: 101.6, pageH: 152.4, cls: 'mode-4r' },
  '4x6l': { w: 1800, h: 1200, pageW: 152.4, pageH: 101.6, cls: 'mode-4r-land' }
};

function photo4rPage(style) {
  const list = typeof all4RTemplates === 'function' ? all4RTemplates() : PHOTO4R_TEMPLATES;
  const t = list.find(x => x.id === photo4rPickStyle(style));
  return PHOTO4R_PAGES[(t && t.size) || '4x6'];
}

const PAGE_PAD = 42, PAGE_GAP = 24;

// the layout body: themed editorial surface (skipped when a design/preset is active)
function pageBody(e) {
  if (designActive || presetBgActive || blankMode) return;
  const c = e.ctx;
  const pal = p4Palette(e);
  c.fillStyle = pal.sheet;
  c.fillRect(0, 0, e.W, e.H);
}

// a white photo window
function photoWindow(e, i, x, y, w, h) {
  designSlot(e, photoShot(e, i), x, y, w, h, 0, blankMode ? 'PHOTO ' + (i + 1) : null);
}

// design area: free artwork space, with the names/date styled in the active theme by default
function designArea(e, x, y, w, h) {
  const c = e.ctx;
  if (blankMode) {
    c.save();
    c.strokeStyle = '#c7c7c7'; c.lineWidth = 3; c.setLineDash([16, 12]);
    c.strokeRect(x, y, w, h);
    c.setLineDash([]);
    c.fillStyle = '#9a9a9a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "700 30px 'Space Grotesk', sans-serif";
    c.fillText('DESIGN AREA', x + w / 2, y + h / 2);
    c.restore();
    return;
  }
  if (designActive) return;   // the uploaded artwork supplies this area

  const pal = p4Palette(e);
  c.save();
  if (e.presetId === 'retro-checker') {
    const padX = Math.min(28, w * 0.06);
    const padY = Math.min(18, h * 0.08);
    c.fillStyle = 'rgba(255, 253, 246, 0.94)';
    c.strokeStyle = '#18181b';
    c.lineWidth = 3;
    c.beginPath();
    if (c.roundRect) c.roundRect(x + padX, y + padY, w - padX * 2, h - padY * 2, 16);
    else c.rect(x + padX, y + padY, w - padX * 2, h - padY * 2);
    c.fill();
    c.stroke();
  }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const cx = x + w / 2, cy = y + h / 2;
  const maxW = w - Math.min(w, h) * 0.18;
  const big = Math.max(18, Math.min(h * 0.30, w * 0.13, 78));
  const showSub = h >= Math.max(150, big * 3.4);
  const usePresetLight = e.presetIsLight || e.presetId === 'retro-checker';
  const usePresetDark = presetBgActive && !e.presetIsLight && e.presetId !== 'retro-checker';
  c.fillStyle = usePresetLight ? '#18181b' : (usePresetDark ? '#f5efe4' : pal.inkOnSheet);
  fitFont(c, e.text.title, Math.round(big), maxW, "'Playfair Display', serif", 700);
  c.fillText(e.text.title, cx, showSub ? cy - big * 0.34 : cy);
  if (showSub) {
    c.fillStyle = usePresetLight ? '#52525b' : (usePresetDark ? '#c3bbab' : pal.mutedOnSheet);
    c.font = `500 ${Math.round(Math.max(18, big * 0.38))}px 'Space Grotesk', sans-serif`;
    c.fillText(String(e.text.sub || '').toUpperCase(), cx, cy + big * 0.58);
  }
  c.restore();
}

// a photo slot: the real photo, or a white window with a placeholder
function designSlot(e, img, x, y, w, h, rad, label) {
  const c = e.ctx;
  const r = rad || 0;
  if (captureSlotsInto) captureSlotsInto.push({ x, y, w, h });
  c.save();
  c.beginPath();
  if (r && c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
  c.clip();
  if (img) {
    drawImageCover(c, img, x, y, w, h);
  } else {
    c.fillStyle = '#ffffff';
    c.fillRect(x, y, w, h);
    if (!blankMode) {
      c.fillStyle = 'rgba(0,0,0,0.30)';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const fs = Math.max(16, Math.min(w, h) * 0.16);
      c.font = `600 ${Math.round(fs)}px 'Space Grotesk', sans-serif`;
      c.fillText('Photo', x + w / 2, y + h / 2);
    }
  }
  c.restore();

  if (blankMode) {
    c.save();
    c.strokeStyle = '#7fa6d4'; c.lineWidth = 4; c.setLineDash([18, 12]);
    c.strokeRect(x, y, w, h);
    c.setLineDash([]);
    if (label) {
      c.fillStyle = '#41628c'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = "800 30px 'Space Grotesk', sans-serif";
      c.fillText(label, x + w / 2, y + h / 2);
    }
    c.restore();
  }
}

/* ---------- Layout A: 2x6 · 3 pose ---------- */
function tplA(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP, bandH = 470;
  pageBody(e);
  const w = W - P * 2;
  const h = (H - P * 2 - bandH - g * 3) / 3;
  for (let i = 0; i < 3; i++) photoWindow(e, i, P, P + i * (h + g), w, h);
  designArea(e, P, P + 3 * (h + g), w, bandH);
}

/* ---------- Layout B: 2x6 · 4 pose ---------- */
function tplB(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP, bandH = 84;
  pageBody(e);
  const w = W - P * 2;
  const h = (H - P * 2 - bandH - g * 4) / 4;
  for (let i = 0; i < 4; i++) photoWindow(e, i, P, P + i * (h + g), w, h);
  designArea(e, P, P + 4 * (h + g), w, bandH);
}

/* ---------- Layouts A/B: two identical 2x6 strips on one 4x6 sheet ---------- */
function drawCutLine(ctx, x, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(128,128,128,0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, h);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(128,128,128,0.75)';
  ctx.font = "600 18px 'Space Grotesk', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✂ CUT HERE', x, 30);
  ctx.restore();
}

function drawDoubledStrip(e, drawHalf) {
  const halfW = e.W / 2;
  const ctx = e.ctx;
  for (let copy = 0; copy < 2; copy++) {
    const offset = copy * halfW;
    ctx.save();
    ctx.translate(offset, 0);
    ctx.beginPath();
    ctx.rect(0, 0, halfW, e.H);
    ctx.clip();
    const halfE = Object.assign({}, e, { W: halfW, H: e.H });
    const firstSlot = captureSlotsInto ? captureSlotsInto.length : 0;
    drawHalf(halfE);
    if (captureSlotsInto) {
      for (let i = firstSlot; i < captureSlotsInto.length; i++) captureSlotsInto[i].x += offset;
    }
    ctx.restore();
  }
  drawCutLine(ctx, halfW, e.H);
}

function tplA4R(e) { drawDoubledStrip(e, tplA); }
function tplB4R(e) { drawDoubledStrip(e, tplB); }

/* ---------- Layout C: 4x6 · 4 pose ---------- */
function tplC(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP, bandH = 420;
  pageBody(e);
  const topH = H - P * 2 - bandH - g;
  const cw = (W - P * 2 - g) / 2;
  const ch = (topH - g) / 2;
  for (let i = 0; i < 4; i++) {
    photoWindow(e, i, P + (i % 2) * (cw + g), P + Math.floor(i / 2) * (ch + g), cw, ch);
  }
  designArea(e, P, H - P - bandH, W - P * 2, bandH);
}

/* ---------- Layout D: 4x6 · 1 pose ---------- */
function tplD(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP, bandH = 420;
  pageBody(e);
  const ph = H - P * 2 - bandH - g;
  photoWindow(e, 0, P, P, W - P * 2, ph);
  designArea(e, P, H - P - bandH, W - P * 2, bandH);
}

/* ---------- Layout E: 4x6 · 2 pose ---------- */
function tplE(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP, bandH = 420;
  pageBody(e);
  const ph = (H - P * 2 - bandH - g * 2) / 2;
  for (let i = 0; i < 2; i++) photoWindow(e, i, P, P + i * (ph + g), W - P * 2, ph);
  designArea(e, P, H - P - bandH, W - P * 2, bandH);
}

/* ---------- Layout F: 4x6 landscape · 1 pose ---------- */
function tplF(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP, bandH = 300;
  pageBody(e);
  const ph = H - P * 2 - bandH - g;
  photoWindow(e, 0, P, P, W - P * 2, ph);
  designArea(e, P, H - P - bandH, W - P * 2, bandH);
}

/* ---------- Layout G: 4x6 landscape · 2 pose ---------- */
function tplG(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP, bandH = 340;
  pageBody(e);
  const ph = H - P * 2 - bandH - g;
  const w = (W - P * 2 - g) / 2;
  for (let i = 0; i < 2; i++) photoWindow(e, i, P + i * (w + g), P, w, ph);
  designArea(e, P, H - P - bandH, W - P * 2, bandH);
}

/* ---------- Layout H: 4x6 landscape · 4 pose ---------- */
function tplH(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP;
  pageBody(e);
  const innerW = W - P * 2, innerH = H - P * 2;
  const topH = 520, topW = 940;
  photoWindow(e, 0, P, P, topW, topH);
  designArea(e, P + topW + g, P, innerW - topW - g, topH);
  const by = P + topH + g, bh = innerH - topH - g;
  const bw = (innerW - g * 2) / 3;
  for (let i = 0; i < 3; i++) photoWindow(e, i + 1, P + i * (bw + g), by, bw, bh);
}

/* ---------- Layout I: 4x6 landscape · 3 pose ---------- */
function tplI(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP;
  pageBody(e);
  const innerW = W - P * 2, innerH = H - P * 2;
  const w = (innerW - g) / 2, h = (innerH - g) / 2;
  photoWindow(e, 0, P, P, w, h);
  designArea(e, P + w + g, P, w, h);
  photoWindow(e, 1, P, P + h + g, w, h);
  photoWindow(e, 2, P + w + g, P + h + g, w, h);
}

/* ---------- Layout J: 4x6 landscape · 3 pose ---------- */
function tplJ(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP;
  pageBody(e);
  const innerW = W - P * 2, innerH = H - P * 2;
  const w = (innerW - g) / 2, h = (innerH - g) / 2;
  photoWindow(e, 0, P, P, w, h);
  photoWindow(e, 1, P + w + g, P, w, h);
  photoWindow(e, 2, P, P + h + g, w, h);
  designArea(e, P + w + g, P + h + g, w, h);
}

/* ---------- Layout K: 4x6 landscape · 2 pose ---------- */
function tplK(e) {
  const W = e.W, H = e.H, P = PAGE_PAD, g = PAGE_GAP;
  pageBody(e);
  const innerW = W - P * 2, innerH = H - P * 2;
  const leftW = 940;
  const h = (innerH - g) / 2;
  for (let i = 0; i < 2; i++) photoWindow(e, i, P, P + i * (h + g), leftW, h);
  designArea(e, P + leftW + g, P, innerW - leftW - g, innerH);
}

const PHOTO4R_TEMPLATES = [
  { id: 'a', code: 'A', name: '2x6 ×2 · 3 Pose', poses: 3, size: '4x6', doubleStrip: true, draw: tplA4R, fullBleed: true },
  { id: 'b', code: 'B', name: '2x6 ×2 · 4 Pose', poses: 4, size: '4x6', doubleStrip: true, draw: tplB4R, fullBleed: true },
  { id: 'c', code: 'C', name: '4x6 · 4 Pose',   poses: 4, size: '4x6',  draw: tplC, fullBleed: true },
  { id: 'd', code: 'D', name: '4x6 · 1 Pose',   poses: 1, size: '4x6',  draw: tplD, fullBleed: true },
  { id: 'e', code: 'E', name: '4x6 · 2 Pose',   poses: 2, size: '4x6',  draw: tplE, fullBleed: true },
  { id: 'f', code: 'F', name: '4x6L · 1 Pose',  poses: 1, size: '4x6l', draw: tplF, fullBleed: true },
  { id: 'g', code: 'G', name: '4x6L · 2 Pose',  poses: 2, size: '4x6l', draw: tplG, fullBleed: true },
  { id: 'h', code: 'H', name: '4x6L · 4 Pose',  poses: 4, size: '4x6l', draw: tplH, fullBleed: true },
  { id: 'i', code: 'I', name: '4x6L · 3 Pose',  poses: 3, size: '4x6l', draw: tplI, fullBleed: true },
  { id: 'j', code: 'J', name: '4x6L · 3 Pose B',poses: 3, size: '4x6l', draw: tplJ, fullBleed: true },
  { id: 'k', code: 'K', name: '4x6L · 2 Pose B',poses: 2, size: '4x6l', draw: tplK, fullBleed: true },
  { id: 'cinema',     code: 'L', name: 'Cinema Ticket', poses: 3, size: '4x6', doubleStrip: true, draw: tplCinema,     fullBleed: true },
  { id: 'movie',      code: 'M', name: 'Movie Ticket',  poses: 4, size: '4x6', doubleStrip: true, draw: tplMovie,      fullBleed: true },
  { id: 'daypass',    code: 'N', name: 'Day Pass',      poses: 3, size: '4x6', doubleStrip: true, draw: tplDayPass,    fullBleed: true },
  { id: 'pixelbooth', code: 'O', name: 'Pixel Booth',   poses: 3, size: '4x6', doubleStrip: true, draw: tplPixelbooth, fullBleed: true },
  { id: 'boarding',   code: 'P', name: 'Boarding Pass', poses: 3, size: '4x6', doubleStrip: true, draw: tplBoarding,   fullBleed: true },
  { id: 'playlist',   code: 'Q', name: 'Playlist',      poses: 3, size: '4x6', doubleStrip: true, draw: tplPlaylist,   fullBleed: true },
  { id: 'news',         code: 'R',  name: 'Memory News',   poses: 4, size: '4x6', doubleStrip: true, draw: tplNews,         fullBleed: true },
  { id: 'catchyours',   code: 'S',  name: 'Catch Yours',   poses: 3, size: '4x6', doubleStrip: true, draw: tplCatchYours,   fullBleed: true },
  { id: 'tinyarchive',  code: 'T',  name: 'Tiny Archive',  poses: 3, size: '4x6', doubleStrip: true, draw: tplTinyArchive,  fullBleed: true },
  { id: 'breakingnews', code: 'U',  name: 'Breaking News', poses: 4, size: '4x6', doubleStrip: true, draw: tplBreakingNews, fullBleed: true },
  { id: 'friendster',   code: 'V',  name: 'Retro Social',  poses: 3, size: '4x6', doubleStrip: true, draw: tplFriendster,   fullBleed: true },
  { id: 'boothycall',   code: 'W',  name: 'Memory Call',   poses: 3, size: '4x6', doubleStrip: true, draw: tplBoothyCall,   fullBleed: true },
  { id: 'pictopia',     code: 'X',  name: 'Lyric Player',  poses: 3, size: '4x6', doubleStrip: true, draw: tplPictopia,     fullBleed: true },
  { id: 'certificate',  code: 'Y',  name: 'Certificate',   poses: 4, size: '4x6', doubleStrip: true, draw: tplCertificate,  fullBleed: true },
  { id: 'receiptcut',   code: 'Z',  name: 'Receipt Strip', poses: 3, size: '4x6', doubleStrip: true, draw: tplReceiptCut,   fullBleed: true },
  { id: 'lovestory',       code: 'AA', name: 'Love Story',       poses: 3, size: '4x6', doubleStrip: true, draw: tplLoveStory,       fullBleed: true },
  { id: 'leopard',         code: 'AB', name: 'Leopard Print',    poses: 3, size: '4x6', doubleStrip: true, draw: tplLeopard,         fullBleed: true },
  { id: 'filmnegative',    code: 'AC', name: 'Film Negative',    poses: 4, size: '4x6',                    draw: tplFilmNegative,    fullBleed: true },
  { id: 'viewfinder',      code: 'AD', name: 'Viewfinder',       poses: 4, size: '4x6',                    draw: tplViewfinder,      fullBleed: true },
  { id: 'dodonot',         code: 'AE', name: 'Do / Do Not',      poses: 9, size: '4x6',                    draw: tplDoDoNot,         fullBleed: true },
  { id: 'dailyreport',     code: 'AF', name: 'Daily Report',     poses: 6, size: '4x6',                    draw: tplDailyReport,     fullBleed: true },
  { id: 'breakingedition', code: 'AG', name: 'Breaking Edition', poses: 4, size: '4x6',                    draw: tplBreakingEdition, fullBleed: true },
  { id: 'martreceipt',     code: 'AH', name: 'Mart Receipt',     poses: 3, size: '4x6', doubleStrip: true, draw: tplMartReceipt,     fullBleed: true },
  { id: 'instacollage',    code: 'AI', name: 'Insta Collage',    poses: 4, size: '4x6',                    draw: tplInstaCollage,    fullBleed: true },
  { id: 'caramelcinema',   code: 'AJ', name: 'Studio Cinema',    poses: 4, size: '4x6',                    draw: tplCaramelCinema,   fullBleed: true },
  { id: 'glassplayer',     code: 'AK', name: 'Glass Player',     poses: 3, size: '4x6', doubleStrip: true, draw: tplGlassPlayer,     fullBleed: true },
  { id: 'calendar2027',    code: 'AL', name: 'Calendar 2027',    poses: 3, size: '4x6',                    draw: tplCalendar2027,    fullBleed: true },
  { id: 'lyfereceipt',     code: 'AM', name: 'Memory Receipt',   poses: 5, size: '4x6',                    draw: tplLyfeReceipt,     fullBleed: true },
  { id: 'flightpass',      code: 'AN', name: 'Flight Pass',      poses: 4, size: '4x6',                    draw: tplFlightPass,      fullBleed: true },
  { id: 'memorygram',      code: 'AO', name: 'Memory Gram',      poses: 4, size: '4x6',                    draw: tplMemoryGram,      fullBleed: true }
];

const LEGACY_4R_IDS = {
  auto: 'd', strip: 'a', collage: 'c', grid: 'c', single: 'd',
  u: 'a', m: 'a', n: 'a', o: 'a', p: 'a', q: 'a', r: 'a', s: 'a', t: 'a', l: 'a',
  c1: 'a', c2: 'b', c3: 'c', c4: 'd', c5: 'f', c6: 'e', c7: 'k',
  calendar2026: 'calendar2027'
};


/* =========================================================
   CUSTOM ADMIN-CREATED LAYOUTS (Photo Slots, Text, Stickers)
   ========================================================= */

const BUILDER_FONTS = [
  { label: 'Space Grotesk',    value: "'Space Grotesk', sans-serif" },
  { label: 'Playfair Display', value: "'Playfair Display', serif" },
  { label: 'Cormorant Garamond', value: "'Cormorant Garamond', serif" },
  { label: 'Bodoni Moda',      value: "'Bodoni Moda', serif" },
  { label: 'Libre Baskerville',value: "'Libre Baskerville', serif" },
  { label: 'Montserrat',       value: "'Montserrat', sans-serif" },
  { label: 'DM Sans',          value: "'DM Sans', sans-serif" },
  { label: 'Poppins',          value: "'Poppins', sans-serif" },
  { label: 'Noto Sans',        value: "'Noto Sans', sans-serif" },
  { label: 'Baloo 2',          value: "'Baloo 2', sans-serif" },
  { label: 'Fredoka',          value: "'Fredoka', sans-serif" },
  { label: 'Pacifico',         value: "'Pacifico', cursive" },
  { label: 'Dancing Script',   value: "'Dancing Script', cursive" },
  { label: 'Alex Brush',       value: "'Alex Brush', cursive" },
  { label: 'Caveat',           value: "'Caveat', cursive" },
  { label: 'Cinzel',           value: "'Cinzel', serif" },
  { label: 'Comfortaa',        value: "'Comfortaa', sans-serif" },
  { label: 'Abril Fatface',    value: "'Abril Fatface', serif" },
  { label: 'Bebas Neue',       value: "'Bebas Neue', sans-serif" },
  { label: 'Righteous',        value: "'Righteous', sans-serif" },
  { label: 'Courier Prime',    value: "'Courier Prime', monospace" },
  { label: 'Press Start 2P',   value: "'Press Start 2P', monospace" },
  { label: 'VT323',            value: "'VT323', monospace" },
  { label: 'Barcode 128',      value: "'Libre Barcode 128', cursive" }
];

const loadedCustomFontKeys = new Set();

function extractPrimaryFontName(fontFamily) {
  const raw = String(fontFamily || '').split(',')[0] || '';
  return raw.replace(/['"]/g, '').trim();
}

function isCustomFontFamilyAvailable(familyName) {
  if (!familyName) return false;
  const inCfg = typeof config !== 'undefined' && Array.isArray(config.customFonts4R)
    && config.customFonts4R.some(f => f && f.family === familyName);
  if (inCfg) return true;
  try {
    if (typeof document !== 'undefined' && document.fonts) {
      for (const ff of document.fonts) {
        if (ff && ff.family && ff.family.replace(/['"]/g, '') === familyName && ff.status === 'loaded') {
          return true;
        }
      }
    }
  } catch (err) {}
  return false;
}

function resolveCustomTextFont(item) {
  const rawFamily = (item && item.fontFamily) || "'Playfair Display', serif";
  const primary = extractPrimaryFontName(rawFamily);
  const fallback = (item && item.fontFallback) || (rawFamily.includes('serif') && !rawFamily.includes('sans-serif') ? "'Playfair Display', Georgia, serif" : "'Space Grotesk', sans-serif");
  if (primary && primary.startsWith('MTCustom_') && !isCustomFontFamilyAvailable(primary)) {
    return fallback;
  }
  if (!rawFamily.includes(',')) {
    return `${rawFamily}, ${fallback}`;
  }
  return rawFamily;
}

function getAllBuilderFonts() {
  const custom = (typeof config !== 'undefined' && Array.isArray(config.customFonts4R))
    ? config.customFonts4R.map(f => ({
        label: f.label || f.family || 'Custom Font',
        value: `'${String(f.family || f.label || 'CustomFont').replace(/'/g, '')}', 'Space Grotesk', sans-serif`,
        family: String(f.family || '').replace(/'/g, ''),
        isCustom: true,
        id: f.id
      }))
    : [];
  return BUILDER_FONTS.concat(custom);
}

async function loadCustomUploadedFonts() {
  if (typeof config === 'undefined' || !Array.isArray(config.customFonts4R) || typeof FontFace === 'undefined') return;
  const tasks = config.customFonts4R.map(async (f) => {
    if (!f || !f.dataUrl || !f.family) return;
    const key = f.id + ':' + f.family;
    if (loadedCustomFontKeys.has(key)) return;
    try {
      const ff = new FontFace(f.family, `url(${f.dataUrl})`);
      const loaded = await ff.load();
      document.fonts.add(loaded);
      loadedCustomFontKeys.add(key);
    } catch (err) {
      console.warn('Could not load custom font:', f.label || f.family, err);
    }
  });
  await Promise.all(tasks);
  if (typeof thumb4RCache === 'object') Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
  if (typeof renderBuilderCanvas === 'function') renderBuilderCanvas();
}

const BUILDER_STICKERS = [
  // Vector shapes & ribbons/stamps/icons (tintable with any color)
  { key: 'heart',         kind: 'vector', category: 'icons',   label: 'Heart',        defaultColor: '#ff4f8b', tags: 'love valentine romantic' },
  { key: 'star',          kind: 'vector', category: 'icons',   label: 'Star',         defaultColor: '#ffc400', tags: 'spark rating favorite' },
  { key: 'sparkle',       kind: 'vector', category: 'icons',   label: 'Sparkle',      defaultColor: '#ffd166', tags: 'twinkle shine magic editorial' },
  { key: 'crown',         kind: 'vector', category: 'icons',   label: 'Crown',        defaultColor: '#f59e0b', tags: 'birthday princess king' },
  { key: 'bow',           kind: 'vector', category: 'ribbons', label: 'Ribbon Bow',   defaultColor: '#f0589f', tags: 'coquette bow tie gift' },
  { key: 'flower',        kind: 'vector', category: 'icons',   label: 'Daisy Flower', defaultColor: '#fb7185', tags: 'floral spring botanical' },
  { key: 'tape',          kind: 'vector', category: 'ribbons', label: 'Washi Tape',   defaultColor: '#e9dcc2', tags: 'scrapbook paper tape mask' },
  { key: 'banner-ribbon', kind: 'vector', category: 'ribbons', label: 'Banner Ribbon',defaultColor: '#28231F', tags: 'banner title ribbon label' },
  { key: 'camera',        kind: 'vector', category: 'icons',   label: 'Camera',       defaultColor: '#111111', tags: 'photo booth shutter' },
  { key: 'film-strip',    kind: 'vector', category: 'icons',   label: 'Film Strip',   defaultColor: '#28231F', tags: '35mm analog cinema' },
  { key: 'burst',         kind: 'vector', category: 'ribbons', label: 'Starburst',    defaultColor: '#e8341c', tags: 'badge seal promo pop' },
  { key: 'stamp',         kind: 'vector', category: 'ribbons', label: 'Round Stamp',  defaultColor: '#2f80ed', tags: 'memories seal passport' },
  { key: 'postage',       kind: 'vector', category: 'ribbons', label: 'Postmark',     defaultColor: '#28231F', tags: 'postcard airmail stamp' },
  { key: 'wax-seal',      kind: 'vector', category: 'ribbons', label: 'Wax Seal',     defaultColor: '#8B3A3A', tags: 'wedding envelope crest' },
  { key: 'approved',      kind: 'vector', category: 'ribbons', label: 'Approved Stamp',defaultColor: '#C24D3A', tags: 'badge certified archive' },
  { key: 'barcode',       kind: 'vector', category: 'ribbons', label: 'Barcode',      defaultColor: '#111111', tags: 'receipt code mart ticket' },
  { key: 'frame',         kind: 'vector', category: 'icons',   label: 'Doodle Frame', defaultColor: '#111111', tags: 'outline box sketch' },
  { key: 'butterfly',     kind: 'vector', category: 'icons',   label: 'Butterfly',    defaultColor: '#A855F7', tags: 'wing nature y2k' },
  { key: 'moon',          kind: 'vector', category: 'icons',   label: 'Crescent Moon',defaultColor: '#C2A676', tags: 'night space celestial' },
  { key: 'sunburst',      kind: 'vector', category: 'icons',   label: 'Sunburst',     defaultColor: '#D97706', tags: 'rays editorial summer' },
  { key: 'leaves',        kind: 'vector', category: 'icons',   label: 'Botanical Sprig',defaultColor: '#3B523F', tags: 'leaf branch minimalist' },
  { key: 'olive-branch',  kind: 'vector', category: 'icons',   label: 'Olive Branch',   defaultColor: '#5F7460', tags: 'sage botanical wedding leaf' },
  { key: 'wildflower',    kind: 'vector', category: 'icons',   label: 'Wildflower Stem',defaultColor: '#D89CA6', tags: 'picnic floral meadow' },
  { key: 'picnic-ribbon', kind: 'vector', category: 'ribbons', label: 'Delicate Ribbon',defaultColor: '#9E8FB2', tags: 'bow ribbon picnic soft' },
  { key: 'wedding-crest', kind: 'vector', category: 'ribbons', label: 'Wedding Crest',  defaultColor: '#B6965D', tags: 'champagne wreath monogram' },
  { key: 'floral-divider',kind: 'vector', category: 'ribbons', label: 'Floral Divider', defaultColor: '#B6965D', tags: 'divider ornament line wedding' },
  { key: 'seoul-badge',   kind: 'vector', category: 'ribbons', label: 'Seoul 4-Cut Mark',defaultColor: '#1A1A1A', tags: 'korean seoul four cut studio' },
  { key: 'film-sprocket-bar', kind: 'vector', category: 'ribbons', label: '35mm Sprocket Bar', defaultColor: '#1A1917', tags: '35mm film analog perforation' },
  { key: 'disco',         kind: 'vector', category: 'icons',   label: 'Disco Mirror', defaultColor: '#64748B', tags: 'party mirrorball dance' },
  // Emoji stickers
  { key: 'em-spark', kind: 'emoji', category: 'stickers', emoji: '✨', label: 'Sparkles', tags: 'emoji twinkle' },
  { key: 'em-heart', kind: 'emoji', category: 'stickers', emoji: '💖', label: 'Heart',    tags: 'emoji love' },
  { key: 'em-kiss',  kind: 'emoji', category: 'stickers', emoji: '💋', label: 'Kiss',     tags: 'emoji lips' },
  { key: 'em-cam',   kind: 'emoji', category: 'stickers', emoji: '📸', label: 'Camera',   tags: 'emoji photo' },
  { key: 'em-film',  kind: 'emoji', category: 'stickers', emoji: '🎞️', label: 'Film',     tags: 'emoji analog' },
  { key: 'em-party', kind: 'emoji', category: 'stickers', emoji: '🥳', label: 'Party',    tags: 'emoji birthday' },
  { key: 'em-conf',  kind: 'emoji', category: 'stickers', emoji: '🎉', label: 'Confetti', tags: 'emoji celebration' },
  { key: 'em-cool',  kind: 'emoji', category: 'stickers', emoji: '🕶️', label: 'Shades',   tags: 'emoji cool' },
  { key: 'em-cherry',kind: 'emoji', category: 'stickers', emoji: '🍒', label: 'Cherry',   tags: 'emoji fruit' },
  { key: 'em-butter',kind: 'emoji', category: 'stickers', emoji: '🦋', label: 'Butterfly',tags: 'emoji nature' },
  { key: 'em-daisy', kind: 'emoji', category: 'stickers', emoji: '🌸', label: 'Blossom',  tags: 'emoji sakura flower' },
  { key: 'em-fire',  kind: 'emoji', category: 'stickers', emoji: '🔥', label: 'Fire',     tags: 'emoji hot' },
  { key: 'em-crown', kind: 'emoji', category: 'stickers', emoji: '👑', label: 'Crown',    tags: 'emoji royal' },
  { key: 'em-ribbon',kind: 'emoji', category: 'stickers', emoji: '🎀', label: 'Bow',      tags: 'emoji ribbon' },
  { key: 'em-disco', kind: 'emoji', category: 'stickers', emoji: '🪩', label: 'Disco',    tags: 'emoji party' },
  { key: 'em-clover',kind: 'emoji', category: 'stickers', emoji: '🍀', label: 'Lucky',    tags: 'emoji leaf' }
];

const ELEMENT_LIBRARY_ITEMS = [
  // Shapes
  { id: 'shp-rect',     itemType: 'shape', key: 'rect',     category: 'shapes', label: 'Rectangle',     tags: 'box card square container' },
  { id: 'shp-pill',     itemType: 'shape', key: 'pill',     category: 'shapes', label: 'Rounded Pill',  tags: 'capsule tag button badge' },
  { id: 'shp-circle',   itemType: 'shape', key: 'circle',   category: 'shapes', label: 'Circle / Oval', tags: 'dot round ellipse' },
  { id: 'shp-arch',     itemType: 'shape', key: 'arch',     category: 'shapes', label: 'Editorial Arch',tags: 'window dome doorway minimal' },
  { id: 'shp-diamond',  itemType: 'shape', key: 'diamond',  category: 'shapes', label: 'Diamond',       tags: 'rhombus gem facet' },
  { id: 'shp-hexagon',  itemType: 'shape', key: 'hexagon',  category: 'shapes', label: 'Hexagon',       tags: 'polygon six sides' },
  { id: 'shp-star',     itemType: 'shape', key: 'star',     category: 'shapes', label: 'Star Shape',    tags: '5-point polygon' },
  { id: 'shp-heart',    itemType: 'shape', key: 'heart',    category: 'shapes', label: 'Heart Shape',   tags: 'love silhouette fill stroke' },
  { id: 'shp-scallop',  itemType: 'shape', key: 'scallop',  category: 'shapes', label: 'Scallop Badge', tags: 'wave seal crest label' },
  // Lines & Arrows
  { id: 'lin-solid',    itemType: 'shape', key: 'line',         category: 'lines', label: 'Hairline Rule',   tags: 'line divider separator' },
  { id: 'lin-dashed',   itemType: 'shape', key: 'dashed-line',  category: 'lines', label: 'Dashed Rule',     tags: 'tear cut coupon line' },
  { id: 'lin-double',   itemType: 'shape', key: 'double-line',  category: 'lines', label: 'Double Rule',     tags: 'editorial header line' },
  { id: 'lin-divider',  itemType: 'shape', key: 'divider',      category: 'lines', label: 'Diamond Divider', tags: 'ornament centerpiece rule' },
  { id: 'lin-arrow',    itemType: 'shape', key: 'arrow-right',  category: 'lines', label: 'Arrow',           tags: 'pointer direction straight' },
  { id: 'lin-darrow',   itemType: 'shape', key: 'arrow-double', category: 'lines', label: 'Double Arrow',    tags: 'two-way width pointer' },
  { id: 'lin-carrow',   itemType: 'shape', key: 'curved-arrow', category: 'lines', label: 'Curved Arrow',    tags: 'doodle annotation bend' },
  { id: 'lin-swash',    itemType: 'shape', key: 'swash',        category: 'lines', label: 'Curve Flourish',  tags: 'wave underline swash' },
  // Ribbons, Stamps, Icons, Stickers from BUILDER_STICKERS
  ...BUILDER_STICKERS.map(st => ({
    id: 'stk-' + st.key,
    itemType: 'sticker',
    key: st.key,
    kind: st.kind,
    emoji: st.emoji || '',
    defaultColor: st.defaultColor || '#28231F',
    category: st.category || 'stickers',
    label: st.label,
    tags: st.tags || ''
  })),
  // Frames & Borders
  { id: 'frm-double',   itemType: 'frame', key: 'double-hairline',  category: 'frames', label: 'Double Hairline', tags: 'border thin minimal' },
  { id: 'frm-brackets', itemType: 'frame', key: 'corner-brackets',  category: 'frames', label: 'Corner Brackets', tags: 'viewfinder crop frame' },
  { id: 'frm-mat',      itemType: 'frame', key: 'editorial-mat',    category: 'frames', label: 'Gallery Mat',     tags: 'museum border passepartout' },
  { id: 'frm-film',     itemType: 'frame', key: 'film-border',      category: 'frames', label: '35mm Film Border',tags: 'sprockets analog cinema' },
  { id: 'frm-stamp',    itemType: 'frame', key: 'stamp-edge',       category: 'frames', label: 'Postage Stamp',   tags: 'perforated ticket edge' },
  { id: 'frm-botanical',itemType: 'frame', key: 'botanical-border', category: 'frames', label: 'Botanical Vine',  tags: 'leaf corner wedding' },
  { id: 'frm-tick',     itemType: 'frame', key: 'tick-border',      category: 'frames', label: 'Ruler Ticks',     tags: 'swiss precision border' },
  { id: 'frm-polaroid', itemType: 'frame', key: 'polaroid',         category: 'frames', label: 'Polaroid Frame',  tags: 'classic instant card' },
  { id: 'frm-scallop',  itemType: 'frame', key: 'scallop-lace',     category: 'frames', label: 'Scallop Lace',    tags: 'picnic soft wavy border' },
  { id: 'frm-filmh',    itemType: 'frame', key: 'film-sprocket-h',  category: 'frames', label: '35mm Strip Horizontal', tags: '35mm landscape analog' },
  // Patterns
  { id: 'pat-polka',    itemType: 'pattern', key: 'polka',            category: 'patterns', label: 'Polka Dots',       tags: 'dots texture background' },
  { id: 'pat-checker',  itemType: 'pattern', key: 'checker',          category: 'patterns', label: 'Checkerboard',     tags: 'chess check retro' },
  { id: 'pat-stripes',  itemType: 'pattern', key: 'diagonal-stripes', category: 'patterns', label: 'Diagonal Stripes', tags: 'lines minimal accent' },
  { id: 'pat-confetti', itemType: 'pattern', key: 'confetti',         category: 'patterns', label: 'Confetti Scatter', tags: 'party celebration dots' },
  { id: 'pat-sparkle',  itemType: 'pattern', key: 'sparkle-field',    category: 'patterns', label: 'Starlight Field',  tags: 'stars twinkle sparkles' },
  { id: 'pat-terrazzo', itemType: 'pattern', key: 'terrazzo',         category: 'patterns', label: 'Terrazzo Flecks',  tags: 'stone organic chips' },
  { id: 'pat-gingham',  itemType: 'pattern', key: 'gingham',          category: 'patterns', label: 'Soft Gingham',     tags: 'woven picnic grid' },
  { id: 'pat-cross',    itemType: 'pattern', key: 'crosshatch',       category: 'patterns', label: 'Crosshatch Grid',  tags: 'architectural mesh lines' }
];

const customStickerImageCache = {};
const customLayoutAssetCache = {};

function preloadCustomStickers() {
  const map = (typeof config !== 'undefined' && config.customStickerImages4R) || {};
  Object.keys(map).forEach(id => {
    const src = map[id];
    if (!src) return;
    const cached = customStickerImageCache[id];
    if (cached && cached.src === src) return;
    const img = new Image();
    img.onload = () => {
      Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
      if (typeof renderBuilderCanvas === 'function') renderBuilderCanvas();
      if (typeof refreshDesignPreviews === 'function') refreshDesignPreviews();
      if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') buildLayoutTiles();
      if (typeof renderCanvas === 'function' && typeof currentStep !== 'undefined' && currentStep === 'print') renderCanvas();
    };
    img.src = src;
    customStickerImageCache[id] = img;
  });
}

function preloadCustomLayoutAssets() {
  const map = (typeof config !== 'undefined' && config.customLayoutAssets) || {};
  const kit = (typeof config !== 'undefined' && config.brandKit) || {};
  const registerSrc = (id, src) => {
    if (!id || !src) return;
    const cached = customLayoutAssetCache[id];
    if (cached && cached.src === src) return;
    const img = new Image();
    img.onload = () => {
      Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
      if (typeof renderBuilderCanvas === 'function') renderBuilderCanvas();
      if (typeof refreshDesignPreviews === 'function') refreshDesignPreviews();
      if (typeof buildLayoutTiles === 'function' && typeof currentStep !== 'undefined' && currentStep === 'layout') buildLayoutTiles();
      if (typeof renderCanvas === 'function' && typeof currentStep !== 'undefined' && currentStep === 'print') renderCanvas();
    };
    img.src = src;
    customLayoutAssetCache[id] = img;
  };
  Object.keys(map).forEach(id => registerSrc(id, map[id]));
  if (Array.isArray(kit.logos)) kit.logos.forEach(l => l && registerSrc(l.id, l.dataUrl));
  if (Array.isArray(kit.assets)) kit.assets.forEach(a => a && registerSrc(a.id, a.dataUrl));
}

function getCustomAssetImage(key) {
  if (!key) return null;
  if (customLayoutAssetCache[key]) return customLayoutAssetCache[key];
  if (customStickerImageCache[key]) return customStickerImageCache[key];
  const src = (typeof config !== 'undefined' && config.customLayoutAssets && config.customLayoutAssets[key])
    || (typeof config !== 'undefined' && config.customStickerImages4R && config.customStickerImages4R[key]);
  if (src) {
    const img = new Image();
    img.src = src;
    customLayoutAssetCache[key] = img;
    return img;
  }
  return null;
}

const builderTextureTileCache = {};
function getBuilderTexturePattern(ctx, type, isDark) {
  if (!type || type === 'none') return null;
  const cacheKey = type + ':' + (isDark ? 'd' : 'l');
  if (!builderTextureTileCache[cacheKey]) {
    const tile = document.createElement('canvas');
    const ink = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(40,35,31,0.16)';
    const soft = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(40,35,31,0.08)';
    if (type === 'grain') {
      tile.width = 96; tile.height = 96;
      const tctx = tile.getContext('2d');
      for (let i = 0; i < 420; i++) {
        const px = Math.floor(prand(i * 19 + 3) * 96);
        const py = Math.floor(prand(i * 37 + 11) * 96);
        tctx.fillStyle = i % 2 === 0 ? ink : soft;
        tctx.fillRect(px, py, 1.5, 1.5);
      }
    } else if (type === 'paper') {
      tile.width = 120; tile.height = 120;
      const tctx = tile.getContext('2d');
      tctx.strokeStyle = soft;
      tctx.lineWidth = 1;
      for (let i = 0; i < 42; i++) {
        const px = prand(i * 23 + 5) * 120;
        const py = prand(i * 41 + 9) * 120;
        const len = 4 + prand(i * 13) * 9;
        const ang = prand(i * 31) * Math.PI;
        tctx.beginPath();
        tctx.moveTo(px, py);
        tctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
        tctx.stroke();
      }
    } else if (type === 'linen') {
      tile.width = 24; tile.height = 24;
      const tctx = tile.getContext('2d');
      tctx.strokeStyle = soft;
      tctx.lineWidth = 1;
      for (let p = 0; p < 24; p += 6) {
        tctx.beginPath(); tctx.moveTo(0, p + 0.5); tctx.lineTo(24, p + 0.5); tctx.stroke();
        tctx.beginPath(); tctx.moveTo(p + 0.5, 0); tctx.lineTo(p + 0.5, 24); tctx.stroke();
      }
    } else if (type === 'dots') {
      tile.width = 28; tile.height = 28;
      const tctx = tile.getContext('2d');
      tctx.fillStyle = ink;
      tctx.beginPath(); tctx.arc(7, 7, 1.8, 0, Math.PI * 2); tctx.fill();
      tctx.beginPath(); tctx.arc(21, 21, 1.8, 0, Math.PI * 2); tctx.fill();
    } else if (type === 'grid-fine') {
      tile.width = 40; tile.height = 40;
      const tctx = tile.getContext('2d');
      tctx.strokeStyle = soft;
      tctx.lineWidth = 1;
      tctx.beginPath();
      tctx.moveTo(0, 0.5); tctx.lineTo(40, 0.5);
      tctx.moveTo(0.5, 0); tctx.lineTo(0.5, 40);
      tctx.stroke();
    } else {
      return null;
    }
    builderTextureTileCache[cacheKey] = tile;
  }
  return ctx.createPattern(builderTextureTileCache[cacheKey], 'repeat');
}

function drawCustomLayoutBackdrop(ctx, layout, W, H, opts) {
  const o = opts || {};
  const baseColor = (layout && layout.bgColor) || (o.isReceipt ? '#ffffff' : '#fffdf6');
  ctx.save();
  if (layout && layout.bgType === 'gradient' && layout.bgColor2) {
    const ang = ((Number(layout.bgGradientAngle) || 135) * Math.PI) / 180;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const half = Math.hypot(W, H) * 0.5;
    const cx = W / 2, cy = H / 2;
    const g = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
    g.addColorStop(0, baseColor);
    g.addColorStop(1, layout.bgColor2);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = baseColor;
  }
  ctx.fillRect(0, 0, W, H);

  if (layout && layout.textureType && layout.textureType !== 'none') {
    const isDark = isHexColorDark(baseColor);
    const pat = getBuilderTexturePattern(ctx, layout.textureType, isDark);
    if (pat) {
      const op = layout.textureOpacity !== undefined ? Number(layout.textureOpacity) : 0.35;
      ctx.globalAlpha = Math.max(0.05, Math.min(1, op));
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
  }
  ctx.restore();
}

function drawVectorSticker(c, key, w, h, color) {
  const col = color || '#ff4f8b';
  c.save();
  c.fillStyle = col;
  c.strokeStyle = col;
  const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2;

  if (key === 'heart') {
    c.beginPath();
    c.moveTo(cx, h * 0.86);
    c.bezierCurveTo(w * 0.05, h * 0.56, w * 0.04, h * 0.14, cx, h * 0.30);
    c.bezierCurveTo(w * 0.96, h * 0.14, w * 0.95, h * 0.56, cx, h * 0.86);
    c.closePath();
    c.fill();
  } else if (key === 'star') {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 0.92 : r * 0.40;
      const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  } else if (key === 'sparkle') {
    const drawFourPoint = (sx, sy, sr) => {
      c.beginPath();
      c.moveTo(sx, sy - sr);
      c.quadraticCurveTo(sx, sy, sx + sr, sy);
      c.quadraticCurveTo(sx, sy, sx, sy + sr);
      c.quadraticCurveTo(sx, sy, sx - sr, sy);
      c.quadraticCurveTo(sx, sy, sx, sy - sr);
      c.fill();
    };
    drawFourPoint(cx * 0.92, cy * 0.95, r * 0.78);
    drawFourPoint(w * 0.78, h * 0.24, r * 0.26);
    drawFourPoint(w * 0.22, h * 0.76, r * 0.20);
  } else if (key === 'crown') {
    c.beginPath();
    c.moveTo(w * 0.10, h * 0.78);
    c.lineTo(w * 0.14, h * 0.28);
    c.lineTo(w * 0.34, h * 0.52);
    c.lineTo(w * 0.50, h * 0.18);
    c.lineTo(w * 0.66, h * 0.52);
    c.lineTo(w * 0.86, h * 0.28);
    c.lineTo(w * 0.90, h * 0.78);
    c.closePath();
    c.fill();
    c.fillRect(w * 0.10, h * 0.82, w * 0.80, h * 0.08);
  } else if (key === 'bow') {
    c.beginPath();
    c.moveTo(cx, cy);
    c.bezierCurveTo(w * 0.10, h * 0.12, w * 0.08, h * 0.72, cx, cy);
    c.bezierCurveTo(w * 0.92, h * 0.72, w * 0.90, h * 0.12, cx, cy);
    c.fill();
    c.lineWidth = Math.max(4, r * 0.12);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(cx, cy); c.quadraticCurveTo(w * 0.34, h * 0.72, w * 0.22, h * 0.90);
    c.moveTo(cx, cy); c.quadraticCurveTo(w * 0.66, h * 0.72, w * 0.78, h * 0.90);
    c.stroke();
    c.beginPath(); c.arc(cx, cy, r * 0.18, 0, Math.PI * 2); c.fill();
  } else if (key === 'banner-ribbon') {
    const bh = h * 0.46, by = (h - bh) / 2;
    c.fillRect(w * 0.16, by, w * 0.68, bh);
    c.beginPath();
    c.moveTo(w * 0.04, by + bh * 0.28);
    c.lineTo(w * 0.18, by + bh * 0.28);
    c.lineTo(w * 0.18, by + bh * 1.16);
    c.lineTo(w * 0.04, by + bh * 1.16);
    c.lineTo(w * 0.11, by + bh * 0.72);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(w * 0.96, by + bh * 0.28);
    c.lineTo(w * 0.82, by + bh * 0.28);
    c.lineTo(w * 0.82, by + bh * 1.16);
    c.lineTo(w * 0.96, by + bh * 1.16);
    c.lineTo(w * 0.89, by + bh * 0.72);
    c.closePath();
    c.fill();
  } else if (key === 'flower') {
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      c.beginPath();
      c.ellipse(cx + Math.cos(ang) * r * 0.45, cy + Math.sin(ang) * r * 0.45, r * 0.34, r * 0.24, ang, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#fff5b8';
    c.beginPath(); c.arc(cx, cy, r * 0.28, 0, Math.PI * 2); c.fill();
  } else if (key === 'tape') {
    c.globalAlpha *= 0.82;
    c.fillRect(w * 0.06, h * 0.22, w * 0.88, h * 0.56);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let x = w * 0.12; x < w * 0.88; x += w * 0.14) {
      c.fillRect(x, h * 0.25, w * 0.04, h * 0.50);
    }
  } else if (key === 'camera') {
    const rw = w * 0.84, rh = h * 0.60, rx = w * 0.08, ry = h * 0.26;
    c.beginPath();
    if (c.roundRect) c.roundRect(rx, ry, rw, rh, r * 0.18); else c.rect(rx, ry, rw, rh);
    c.fill();
    c.fillRect(w * 0.32, h * 0.14, w * 0.36, h * 0.14);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(cx, ry + rh * 0.52, r * 0.32, 0, Math.PI * 2); c.fill();
    c.fillStyle = col;
    c.beginPath(); c.arc(cx, ry + rh * 0.52, r * 0.18, 0, Math.PI * 2); c.fill();
  } else if (key === 'film-strip') {
    c.fillRect(w * 0.10, h * 0.18, w * 0.80, h * 0.64);
    c.fillStyle = '#ffffff';
    for (let px = w * 0.16; px < w * 0.86; px += w * 0.14) {
      c.fillRect(px, h * 0.23, w * 0.07, h * 0.09);
      c.fillRect(px, h * 0.68, w * 0.07, h * 0.09);
    }
    c.fillRect(w * 0.18, h * 0.37, w * 0.28, h * 0.26);
    c.fillRect(w * 0.54, h * 0.37, w * 0.28, h * 0.26);
  } else if (key === 'burst') {
    c.beginPath();
    const pts = 24;
    for (let i = 0; i < pts; i++) {
      const ang = (i * Math.PI * 2) / pts;
      const rad = i % 2 === 0 ? r * 0.94 : r * 0.66;
      const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  } else if (key === 'stamp') {
    c.lineWidth = Math.max(4, r * 0.10);
    c.beginPath(); c.arc(cx, cy, r * 0.84, 0, Math.PI * 2); c.stroke();
    c.setLineDash([8, 8]);
    c.beginPath(); c.arc(cx, cy, r * 0.66, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${Math.max(11, Math.round(r * 0.29))}px 'Space Grotesk', sans-serif`;
    c.fillText('MEMORIES', cx, cy);
  } else if (key === 'postage') {
    c.lineWidth = Math.max(2, r * 0.07);
    c.beginPath(); c.arc(w * 0.34, cy, r * 0.54, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(w * 0.34, cy, r * 0.36, 0, Math.PI * 2); c.stroke();
    for (let y = h * 0.28; y <= h * 0.72; y += h * 0.14) {
      c.beginPath();
      c.moveTo(w * 0.52, y);
      c.quadraticCurveTo(w * 0.68, y - h * 0.07, w * 0.94, y);
      c.stroke();
    }
  } else if (key === 'wax-seal') {
    c.beginPath();
    for (let i = 0; i < 20; i++) {
      const ang = (i * Math.PI * 2) / 20;
      const rad = r * (0.86 + (i % 2 === 0 ? 0.08 : -0.04));
      const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = Math.max(2, r * 0.07);
    c.beginPath(); c.arc(cx, cy, r * 0.62, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `italic 700 ${Math.max(14, Math.round(r * 0.56))}px 'Playfair Display', serif`;
    c.fillText('M', cx, cy + r * 0.04);
  } else if (key === 'approved') {
    c.lineWidth = Math.max(3, r * 0.09);
    const rw = w * 0.88, rh = h * 0.44;
    c.strokeRect((w - rw) / 2, (h - rh) / 2, rw, rh);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${Math.max(10, Math.round(r * 0.28))}px 'Space Grotesk', sans-serif`;
    c.fillText('APPROVED', cx, cy);
  } else if (key === 'barcode') {
    const bars = [3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 2, 1, 2, 3];
    const total = bars.reduce((a, b) => a + b, 0) + bars.length;
    const unit = (w * 0.88) / total;
    let bx = w * 0.06;
    bars.forEach(bw => {
      c.fillRect(bx, h * 0.14, bw * unit, h * 0.72);
      bx += (bw + 1) * unit;
    });
  } else if (key === 'frame') {
    c.lineWidth = Math.max(4, Math.min(w, h) * 0.04);
    const pad = c.lineWidth;
    c.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  } else if (key === 'butterfly') {
    c.beginPath();
    c.ellipse(w * 0.31, h * 0.38, w * 0.24, h * 0.22, -0.45, 0, Math.PI * 2);
    c.ellipse(w * 0.69, h * 0.38, w * 0.24, h * 0.22, 0.45, 0, Math.PI * 2);
    c.ellipse(w * 0.34, h * 0.66, w * 0.18, h * 0.16, 0.4, 0, Math.PI * 2);
    c.ellipse(w * 0.66, h * 0.66, w * 0.18, h * 0.16, -0.4, 0, Math.PI * 2);
    c.fill();
    c.fillRect(cx - w * 0.035, h * 0.26, w * 0.07, h * 0.50);
  } else if (key === 'moon') {
    c.beginPath();
    c.arc(cx, cy, r * 0.80, 0.45 * Math.PI, 1.85 * Math.PI);
    c.arc(cx + r * 0.34, cy - r * 0.18, r * 0.62, 1.75 * Math.PI, 0.55 * Math.PI, true);
    c.closePath();
    c.fill();
  } else if (key === 'sunburst') {
    c.beginPath(); c.arc(cx, cy, r * 0.42, 0, Math.PI * 2); c.fill();
    c.lineWidth = Math.max(2, r * 0.09);
    c.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI * 2) / 12;
      c.beginPath();
      c.moveTo(cx + Math.cos(ang) * r * 0.56, cy + Math.sin(ang) * r * 0.56);
      c.lineTo(cx + Math.cos(ang) * r * 0.90, cy + Math.sin(ang) * r * 0.90);
      c.stroke();
    }
  } else if (key === 'leaves') {
    c.lineWidth = Math.max(2, r * 0.08);
    c.beginPath();
    c.moveTo(w * 0.20, h * 0.86);
    c.quadraticCurveTo(w * 0.42, h * 0.50, w * 0.82, h * 0.14);
    c.stroke();
    [[0.34, 0.66, -0.7], [0.54, 0.48, -0.6], [0.46, 0.66, 0.8], [0.66, 0.44, 0.7], [0.76, 0.22, -0.3]].forEach(([lx, ly, rot]) => {
      c.beginPath();
      c.ellipse(w * lx, h * ly, r * 0.24, r * 0.11, rot, 0, Math.PI * 2);
      c.fill();
    });
  } else if (key === 'disco') {
    c.beginPath(); c.arc(cx, cy, r * 0.84, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = Math.max(1.5, r * 0.05);
    c.beginPath();
    for (let y = -r * 0.55; y <= r * 0.55; y += r * 0.36) {
      const hw = Math.sqrt(Math.max(0, (r * 0.82) ** 2 - y * y));
      c.moveTo(cx - hw, cy + y); c.lineTo(cx + hw, cy + y);
    }
    c.moveTo(cx, cy - r * 0.82); c.lineTo(cx, cy + r * 0.82);
    c.moveTo(cx - r * 0.42, cy - r * 0.70); c.quadraticCurveTo(cx - r * 0.22, cy, cx - r * 0.42, cy + r * 0.70);
    c.moveTo(cx + r * 0.42, cy - r * 0.70); c.quadraticCurveTo(cx + r * 0.22, cy, cx + r * 0.42, cy + r * 0.70);
    c.stroke();
  } else if (key === 'olive-branch') {
    c.lineWidth = Math.max(2, Math.min(w, h) * 0.028);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(w * 0.14, h * 0.88);
    c.bezierCurveTo(w * 0.34, h * 0.60, w * 0.62, h * 0.38, w * 0.88, h * 0.12);
    c.stroke();
    const pairs = [
      [0.27, 0.72, -0.85, 0.15], [0.36, 0.77, 0.45, 0.14],
      [0.43, 0.54, -0.82, 0.17], [0.54, 0.60, 0.42, 0.16],
      [0.60, 0.36, -0.78, 0.15], [0.71, 0.42, 0.40, 0.14],
      [0.77, 0.21, -0.70, 0.13], [0.85, 0.23, 0.35, 0.12]
    ];
    pairs.forEach(([lx, ly, ang, sz]) => {
      c.save();
      c.translate(w * lx, h * ly);
      c.rotate(ang);
      c.beginPath();
      c.ellipse(0, 0, Math.min(w, h) * sz, Math.min(w, h) * sz * 0.42, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });
  } else if (key === 'wildflower') {
    c.lineWidth = Math.max(2, Math.min(w, h) * 0.026);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(cx, h * 0.90);
    c.quadraticCurveTo(w * 0.44, h * 0.62, cx, h * 0.36);
    c.stroke();
    c.beginPath();
    c.ellipse(w * 0.38, h * 0.68, r * 0.22, r * 0.09, -0.55, 0, Math.PI * 2);
    c.ellipse(w * 0.62, h * 0.60, r * 0.20, r * 0.09, 0.55, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      c.beginPath();
      c.ellipse(cx + Math.cos(a) * r * 0.28, h * 0.30 + Math.sin(a) * r * 0.28, r * 0.22, r * 0.14, a, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#FAF3D4';
    c.beginPath();
    c.arc(cx, h * 0.30, r * 0.15, 0, Math.PI * 2);
    c.fill();
  } else if (key === 'picnic-ribbon') {
    c.lineWidth = Math.max(2, Math.min(w, h) * 0.045);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(cx, h * 0.42);
    c.bezierCurveTo(w * 0.12, h * 0.14, w * 0.14, h * 0.62, cx, h * 0.42);
    c.bezierCurveTo(w * 0.86, h * 0.62, w * 0.88, h * 0.14, cx, h * 0.42);
    c.stroke();
    c.beginPath();
    c.moveTo(cx, h * 0.42); c.quadraticCurveTo(w * 0.36, h * 0.66, w * 0.26, h * 0.88);
    c.moveTo(cx, h * 0.42); c.quadraticCurveTo(w * 0.64, h * 0.66, w * 0.74, h * 0.88);
    c.stroke();
    c.beginPath();
    c.arc(cx, h * 0.42, Math.max(3, r * 0.10), 0, Math.PI * 2);
    c.fill();
  } else if (key === 'wedding-crest') {
    c.lineWidth = Math.max(1.5, Math.min(w, h) * 0.025);
    c.beginPath();
    c.arc(cx, cy, r * 0.74, 0.25 * Math.PI, 0.80 * Math.PI);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, r * 0.74, 0.20 * Math.PI, -0.75 * Math.PI, true);
    c.stroke();
    for (let i = 0; i < 10; i++) {
      const side = i < 5 ? -1 : 1;
      const idx = i % 5;
      const ang = (Math.PI * 0.65) + side * (idx * 0.28 + 0.22);
      const px = cx + Math.cos(ang + Math.PI * 0.5) * r * 0.74;
      const py = cy + Math.sin(ang + Math.PI * 0.5) * r * 0.74;
      c.save();
      c.translate(px, py);
      c.rotate(ang);
      c.beginPath();
      c.ellipse(0, 0, r * 0.14, r * 0.055, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.beginPath();
    c.arc(cx, cy + r * 0.74, r * 0.06, 0, Math.PI * 2);
    c.fill();
  } else if (key === 'floral-divider') {
    c.lineWidth = Math.max(1.5, h * 0.08);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(w * 0.06, cy);
    c.lineTo(w * 0.42, cy);
    c.moveTo(w * 0.58, cy);
    c.lineTo(w * 0.94, cy);
    c.stroke();
    c.save();
    c.translate(cx, cy);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      c.beginPath();
      c.ellipse(Math.cos(a) * h * 0.24, Math.sin(a) * h * 0.24, h * 0.22, h * 0.10, a, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.arc(0, 0, Math.max(2, h * 0.12), 0, Math.PI * 2);
    c.fill();
    c.restore();
  } else if (key === 'seoul-badge') {
    const bw = w * 0.88, bh = h * 0.78, bx = (w - bw) / 2, by = (h - bh) / 2;
    c.lineWidth = Math.max(2, Math.min(w, h) * 0.05);
    c.strokeRect(bx, by, bw, bh);
    const cellW = (bw - bw * 0.22) / 4;
    const cellH = bh * 0.56;
    for (let i = 0; i < 4; i++) {
      c.fillRect(bx + bw * 0.06 + i * (cellW + bw * 0.03), by + bh * 0.22, cellW, cellH);
    }
  } else if (key === 'film-sprocket-bar') {
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#F7F5EE';
    const holeH = h * 0.48;
    const holeY = (h - holeH) / 2;
    const holeW = Math.max(8, h * 0.55);
    const pitch = holeW * 2.15;
    for (let px = pitch * 0.4; px < w - holeW * 0.8; px += pitch) {
      c.beginPath();
      if (c.roundRect) c.roundRect(px, holeY, holeW, holeH, Math.max(2, holeW * 0.18));
      else c.rect(px, holeY, holeW, holeH);
      c.fill();
    }
  }
  c.restore();
}

function drawCustomStickerItem(c, item) {
  if (item.hidden) return;
  const w = Math.max(20, Number(item.w) || 140);
  const h = Math.max(20, Number(item.h) || 140);
  const cx = (Number(item.x) || 0) + w / 2;
  const cy = (Number(item.y) || 0) + h / 2;
  const rot = (Number(item.rotation) || 0) * Math.PI / 180;
  const alpha = item.opacity !== undefined ? Math.max(0.02, Math.min(1, Number(item.opacity))) : 1;

  c.save();
  c.globalAlpha *= alpha;
  c.translate(cx, cy);
  if (rot) c.rotate(rot);
  c.translate(-w / 2, -h / 2);

  if (item.kind === 'image') {
    const img = customStickerImageCache[item.stickerKey] || getCustomAssetImage(item.stickerKey);
    if (img && img.complete && img.naturalWidth) {
      const ratio = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * ratio;
      const dh = img.naturalHeight * ratio;
      c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      c.strokeStyle = 'rgba(0,0,0,0.25)';
      c.setLineDash([8, 6]);
      c.strokeRect(0, 0, w, h);
    }
  } else if (item.kind === 'emoji') {
    const size = Math.round(Math.min(w, h) * 0.82);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    c.fillText(item.emoji || '✨', w / 2, h / 2 + size * 0.04);
  } else {
    drawVectorSticker(c, item.stickerKey || 'heart', w, h, item.color || '#ff4f8b');
  }

  c.restore();
}

function drawPolygonPath(c, pts) {
  c.beginPath();
  pts.forEach(([px, py], idx) => {
    if (idx === 0) c.moveTo(px, py); else c.lineTo(px, py);
  });
  c.closePath();
}

function drawCustomShapeItem(c, item) {
  if (item.hidden) return;
  const w = Math.max(8, Number(item.w) || 200);
  const h = Math.max(8, Number(item.h) || 200);
  const cx = (Number(item.x) || 0) + w / 2;
  const cy = (Number(item.y) || 0) + h / 2;
  const rot = (Number(item.rotation) || 0) * Math.PI / 180;
  const alpha = item.opacity !== undefined ? Math.max(0.02, Math.min(1, Number(item.opacity))) : 1;
  const kind = item.shapeType || 'rect';
  const fill = item.fillColor !== undefined ? item.fillColor : '#EAE5DA';
  const stroke = item.strokeColor || '';
  const sw = Math.max(0, Number(item.strokeWidth) || 0);
  const rad = Math.max(0, Number(item.radius) || 0);

  c.save();
  c.globalAlpha *= alpha;
  c.translate(cx, cy);
  if (rot) c.rotate(rot);

  const applyDash = (widthPx) => {
    if (item.strokeStyle === 'dashed') c.setLineDash([widthPx * 3, widthPx * 2]);
    else if (item.strokeStyle === 'dotted') c.setLineDash([widthPx, widthPx * 2]);
    else c.setLineDash([]);
  };

  if (kind === 'line' || kind === 'dashed-line' || kind === 'double-line' || kind === 'divider'
    || kind === 'arrow-right' || kind === 'arrow-double' || kind === 'curved-arrow' || kind === 'swash') {
    const col = stroke || fill || '#28231F';
    const lw = Math.max(2, sw || Math.min(h, 8));
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = lw;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (kind === 'dashed-line') c.setLineDash([lw * 3, lw * 2]);
    else applyDash(lw);

    if (kind === 'double-line') {
      const gap = Math.max(4, lw * 1.4);
      c.beginPath();
      c.moveTo(-w / 2, -gap / 2); c.lineTo(w / 2, -gap / 2);
      c.moveTo(-w / 2, gap / 2); c.lineTo(w / 2, gap / 2);
      c.stroke();
    } else if (kind === 'divider') {
      const ds = Math.min(h * 0.44, lw * 2.4, 14);
      c.beginPath();
      c.moveTo(-w / 2, 0); c.lineTo(-ds * 1.8, 0);
      c.moveTo(ds * 1.8, 0); c.lineTo(w / 2, 0);
      c.stroke();
      c.setLineDash([]);
      drawPolygonPath(c, [[0, -ds], [ds, 0], [0, ds], [-ds, 0]]);
      c.fill();
    } else if (kind === 'arrow-right' || kind === 'arrow-double') {
      const head = Math.min(w * 0.25, Math.max(12, lw * 3.5));
      const startX = kind === 'arrow-double' ? -w / 2 + head * 0.6 : -w / 2;
      c.beginPath();
      c.moveTo(startX, 0);
      c.lineTo(w / 2 - head * 0.6, 0);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(w / 2 - head, -head * 0.65);
      c.lineTo(w / 2, 0);
      c.lineTo(w / 2 - head, head * 0.65);
      c.stroke();
      if (kind === 'arrow-double') {
        c.beginPath();
        c.moveTo(-w / 2 + head, -head * 0.65);
        c.lineTo(-w / 2, 0);
        c.lineTo(-w / 2 + head, head * 0.65);
        c.stroke();
      }
    } else if (kind === 'curved-arrow') {
      const head = Math.min(w * 0.22, Math.max(12, lw * 3.2));
      c.beginPath();
      c.moveTo(-w / 2 + lw, h * 0.28);
      c.quadraticCurveTo(0, -h * 0.45, w / 2 - lw * 2, h * 0.08);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(w / 2 - head, -head * 0.35);
      c.lineTo(w / 2 - lw, h * 0.12);
      c.lineTo(w / 2 - head * 0.9, h * 0.38);
      c.stroke();
    } else if (kind === 'swash') {
      c.beginPath();
      c.moveTo(-w / 2, 0);
      c.bezierCurveTo(-w * 0.18, -h * 0.45, w * 0.18, h * 0.45, w / 2, 0);
      c.stroke();
    } else {
      c.beginPath();
      c.moveTo(-w / 2, 0);
      c.lineTo(w / 2, 0);
      c.stroke();
    }
    c.restore();
    return;
  }

  c.beginPath();
  if (kind === 'circle') {
    c.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (kind === 'arch') {
    const r = Math.min(w / 2, h);
    c.moveTo(-w / 2, h / 2);
    c.lineTo(-w / 2, -h / 2 + r);
    c.ellipse(0, -h / 2 + r, w / 2, r, 0, Math.PI, 0, false);
    c.lineTo(w / 2, h / 2);
    c.closePath();
  } else if (kind === 'pill') {
    const r = Math.min(w, h) / 2;
    if (c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, r);
    else c.rect(-w / 2, -h / 2, w, h);
  } else if (kind === 'diamond') {
    drawPolygonPath(c, [[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]]);
  } else if (kind === 'hexagon') {
    const rx = w / 2, ry = h / 2;
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 3;
      pts.push([Math.cos(ang) * rx, Math.sin(ang) * ry]);
    }
    drawPolygonPath(c, pts);
  } else if (kind === 'star') {
    const rx = w / 2, ry = h / 2;
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const mul = i % 2 === 0 ? 1 : 0.42;
      pts.push([Math.cos(ang) * rx * mul, Math.sin(ang) * ry * mul]);
    }
    drawPolygonPath(c, pts);
  } else if (kind === 'heart') {
    c.moveTo(0, h * 0.42);
    c.bezierCurveTo(-w * 0.56, h * 0.08, -w * 0.52, -h * 0.44, 0, -h * 0.22);
    c.bezierCurveTo(w * 0.52, -h * 0.44, w * 0.56, h * 0.08, 0, h * 0.42);
    c.closePath();
  } else if (kind === 'scallop') {
    const rx = w / 2, ry = h / 2;
    const pts = 32;
    for (let i = 0; i < pts; i++) {
      const ang = (i * Math.PI * 2) / pts;
      const wave = i % 2 === 0 ? 1 : 0.87;
      const px = Math.cos(ang) * rx * wave, py = Math.sin(ang) * ry * wave;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  } else {
    if (rad && c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, Math.min(rad, w / 2, h / 2));
    else c.rect(-w / 2, -h / 2, w, h);
  }

  if (fill) {
    c.save();
    if (item.fillOpacity !== undefined) c.globalAlpha *= Math.max(0, Math.min(1, Number(item.fillOpacity)));
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }
  if (stroke && sw > 0) {
    c.strokeStyle = stroke;
    c.lineWidth = sw;
    applyDash(sw);
    c.stroke();
  }
  c.restore();
}

function drawCustomPatternItem(c, item) {
  if (item.hidden) return;
  const w = Math.max(24, Number(item.w) || 320);
  const h = Math.max(24, Number(item.h) || 320);
  const cx = (Number(item.x) || 0) + w / 2;
  const cy = (Number(item.y) || 0) + h / 2;
  const rot = (Number(item.rotation) || 0) * Math.PI / 180;
  const alpha = item.opacity !== undefined ? Math.max(0.02, Math.min(1, Number(item.opacity))) : 0.85;
  const style = item.patternStyle || 'polka';
  const col = item.color || '#28231F';
  const sec = item.secondaryColor || '#C2A676';
  const cell = Math.max(14, Math.min(160, Number(item.patternScale) || 44));
  const rad = Math.max(0, Number(item.radius) || 0);

  c.save();
  c.globalAlpha *= alpha;
  c.translate(cx, cy);
  if (rot) c.rotate(rot);

  c.beginPath();
  if (rad > 0 && c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, Math.min(rad, w / 2, h / 2));
  else c.rect(-w / 2, -h / 2, w, h);
  c.clip();

  if (item.bgColor) {
    c.fillStyle = item.bgColor;
    c.fillRect(-w / 2, -h / 2, w, h);
  }

  const x0 = -w / 2, y0 = -h / 2;
  if (style === 'polka') {
    c.fillStyle = col;
    const r = Math.max(2.5, cell * 0.16);
    let row = 0;
    for (let py = y0 + cell * 0.5; py < y0 + h + cell; py += cell * 0.85, row++) {
      const off = (row % 2) * (cell * 0.5);
      for (let px = x0 - cell + off; px < x0 + w + cell; px += cell) {
        c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
      }
    }
  } else if (style === 'checker') {
    let row = 0;
    for (let py = y0; py < y0 + h; py += cell, row++) {
      let colIdx = 0;
      for (let px = x0; px < x0 + w; px += cell, colIdx++) {
        c.fillStyle = (row + colIdx) % 2 === 0 ? col : sec;
        c.fillRect(px, py, cell + 0.5, cell + 0.5);
      }
    }
  } else if (style === 'diagonal-stripes') {
    c.strokeStyle = col;
    c.lineWidth = Math.max(3, cell * 0.28);
    const span = w + h;
    for (let d = -span; d < span; d += cell) {
      c.beginPath();
      c.moveTo(x0 + d, y0 - 10);
      c.lineTo(x0 + d - h, y0 + h + 10);
      c.stroke();
    }
  } else if (style === 'gingham') {
    c.fillStyle = col;
    c.globalAlpha *= 0.25;
    for (let px = x0; px < x0 + w; px += cell * 2) c.fillRect(px, y0, cell, h);
    for (let py = y0; py < y0 + h; py += cell * 2) c.fillRect(x0, py, w, cell);
  } else if (style === 'crosshatch') {
    c.strokeStyle = col;
    c.lineWidth = Math.max(1, cell * 0.04);
    for (let px = x0; px <= x0 + w; px += cell) {
      c.beginPath(); c.moveTo(px, y0); c.lineTo(px, y0 + h); c.stroke();
    }
    for (let py = y0; py <= y0 + h; py += cell) {
      c.beginPath(); c.moveTo(x0, py); c.lineTo(x0 + w, py); c.stroke();
    }
  } else if (style === 'confetti') {
    const palette = [col, sec, '#E0658F', '#4CC3AE'];
    const count = Math.max(18, Math.min(260, Math.round((w * h) / (cell * cell * 0.8))));
    for (let i = 0; i < count; i++) {
      const px = x0 + prand(i * 29 + 7) * w;
      const py = y0 + prand(i * 53 + 13) * h;
      const ang = prand(i * 17) * Math.PI;
      c.save();
      c.translate(px, py);
      c.rotate(ang);
      c.fillStyle = palette[i % palette.length];
      if (i % 3 === 0) {
        c.beginPath(); c.arc(0, 0, Math.max(2, cell * 0.1), 0, Math.PI * 2); c.fill();
      } else {
        c.fillRect(-cell * 0.14, -cell * 0.05, cell * 0.28, cell * 0.10);
      }
      c.restore();
    }
  } else if (style === 'sparkle-field') {
    const count = Math.max(12, Math.min(180, Math.round((w * h) / (cell * cell * 1.1))));
    for (let i = 0; i < count; i++) {
      const px = x0 + prand(i * 31 + 3) * w;
      const py = y0 + prand(i * 61 + 19) * h;
      const sr = Math.max(4, cell * (0.14 + prand(i * 11) * 0.16));
      c.fillStyle = i % 2 === 0 ? col : sec;
      c.beginPath();
      c.moveTo(px, py - sr);
      c.quadraticCurveTo(px, py, px + sr, py);
      c.quadraticCurveTo(px, py, px, py + sr);
      c.quadraticCurveTo(px, py, px - sr, py);
      c.quadraticCurveTo(px, py, px, py - sr);
      c.fill();
    }
  } else if (style === 'terrazzo') {
    const palette = [col, sec, '#C8B8A4', '#7A766E'];
    const count = Math.max(16, Math.min(200, Math.round((w * h) / (cell * cell * 0.9))));
    for (let i = 0; i < count; i++) {
      const px = x0 + prand(i * 41 + 5) * w;
      const py = y0 + prand(i * 73 + 9) * h;
      const sz = Math.max(5, cell * (0.18 + prand(i * 19) * 0.22));
      c.save();
      c.translate(px, py);
      c.rotate(prand(i * 23) * Math.PI * 2);
      c.fillStyle = palette[i % palette.length];
      drawPolygonPath(c, [[-sz * 0.5, -sz * 0.3], [sz * 0.4, -sz * 0.45], [sz * 0.5, sz * 0.35], [-sz * 0.2, sz * 0.5]]);
      c.fill();
      c.restore();
    }
  }
  c.restore();
}

function drawCustomImageItem(c, item) {
  if (item.hidden) return;
  const w = Math.max(20, Number(item.w) || 240);
  const h = Math.max(20, Number(item.h) || 240);
  const cx = (Number(item.x) || 0) + w / 2;
  const cy = (Number(item.y) || 0) + h / 2;
  const rot = (Number(item.rotation) || 0) * Math.PI / 180;
  const alpha = item.opacity !== undefined ? Math.max(0.02, Math.min(1, Number(item.opacity))) : 1;
  const rad = Math.max(0, Number(item.radius) || 0);
  const bw = Math.max(0, Number(item.borderWidth) || 0);
  const bColor = item.borderColor || '#ffffff';
  const img = getCustomAssetImage(item.assetKey);

  c.save();
  c.globalAlpha *= alpha;
  c.translate(cx, cy);
  if (rot) c.rotate(rot);

  if (bw > 0) {
    c.fillStyle = bColor;
    c.beginPath();
    if ((rad || bw) && c.roundRect) c.roundRect(-w / 2 - bw, -h / 2 - bw, w + bw * 2, h + bw * 2, rad + bw * 0.4);
    else c.rect(-w / 2 - bw, -h / 2 - bw, w + bw * 2, h + bw * 2);
    c.fill();
  }

  c.beginPath();
  if (rad && c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, rad);
  else c.rect(-w / 2, -h / 2, w, h);
  c.clip();

  if (img && img.complete && img.naturalWidth) {
    drawImageWithCropAndFit(c, img, -w / 2, -h / 2, w, h, item.fitMode || 'contain', item.cropZoom, item.cropX, item.cropY);
  } else {
    c.fillStyle = 'rgba(40,35,31,0.06)';
    c.fillRect(-w / 2, -h / 2, w, h);
    c.strokeStyle = 'rgba(40,35,31,0.28)';
    c.lineWidth = 2;
    c.setLineDash([8, 6]);
    c.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
  }
  c.restore();
}

function drawDecorativeFrameBox(c, w, h, style, color, secondary, sw, rad) {
  const col = color || '#28231F';
  const sec = secondary || '#C2A676';
  const lw = Math.max(1.5, Number(sw) || 3);
  const r = Math.max(0, Number(rad) || 0);
  c.save();
  c.strokeStyle = col;
  c.fillStyle = col;

  if (style === 'double-hairline') {
    c.lineWidth = lw;
    c.beginPath();
    if (r && c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, r); else c.rect(-w / 2, -h / 2, w, h);
    c.stroke();
    const gap = Math.max(8, lw * 3);
    c.strokeStyle = sec;
    c.lineWidth = Math.max(1, lw * 0.55);
    c.beginPath();
    if (r && c.roundRect) c.roundRect(-w / 2 + gap, -h / 2 + gap, w - gap * 2, h - gap * 2, Math.max(0, r - gap * 0.5));
    else c.rect(-w / 2 + gap, -h / 2 + gap, w - gap * 2, h - gap * 2);
    c.stroke();
  } else if (style === 'corner-brackets') {
    const leg = Math.min(w, h) * 0.16;
    c.lineWidth = lw * 1.4;
    c.lineCap = 'square';
    const x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
    c.beginPath();
    c.moveTo(x0, y0 + leg); c.lineTo(x0, y0); c.lineTo(x0 + leg, y0);
    c.moveTo(x1 - leg, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + leg);
    c.moveTo(x0, y1 - leg); c.lineTo(x0, y1); c.lineTo(x0 + leg, y1);
    c.moveTo(x1 - leg, y1); c.lineTo(x1, y1); c.lineTo(x1, y1 - leg);
    c.stroke();
    c.strokeStyle = sec;
    c.lineWidth = Math.max(1, lw * 0.5);
    c.strokeRect(x0 + lw * 2, y0 + lw * 2, w - lw * 4, h - lw * 4);
  } else if (style === 'film-border') {
    const band = Math.max(18, Math.min(w, h) * 0.08);
    c.fillStyle = col;
    c.fillRect(-w / 2 - band, -h / 2, band, h);
    c.fillRect(w / 2, -h / 2, band, h);
    c.fillRect(-w / 2 - band, -h / 2 - 4, w + band * 2, 4);
    c.fillRect(-w / 2 - band, h / 2, w + band * 2, 4);
    c.fillStyle = sec === '#C2A676' ? '#F5F2EB' : sec;
    const step = Math.max(24, band * 1.35);
    const holeW = band * 0.52, holeH = step * 0.52;
    for (let y = -h / 2 + step * 0.25; y < h / 2 - holeH; y += step) {
      c.beginPath();
      if (c.roundRect) c.roundRect(-w / 2 - band * 0.76, y, holeW, holeH, 3);
      else c.rect(-w / 2 - band * 0.76, y, holeW, holeH);
      if (c.roundRect) c.roundRect(w / 2 + band * 0.24, y, holeW, holeH, 3);
      else c.rect(w / 2 + band * 0.24, y, holeW, holeH);
      c.fill();
    }
  } else if (style === 'scallop-frame' || style === 'stamp-edge') {
    c.lineWidth = lw;
    c.setLineDash([Math.max(6, lw * 2.2), Math.max(5, lw * 1.8)]);
    c.beginPath();
    if (r && c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, r); else c.rect(-w / 2, -h / 2, w, h);
    c.stroke();
    c.setLineDash([]);
    const holeR = Math.max(4, lw * 1.8);
    const pitch = holeR * 3.2;
    c.fillStyle = sec;
    for (let px = -w / 2 + pitch / 2; px <= w / 2 - pitch / 2; px += pitch) {
      c.beginPath(); c.arc(px, -h / 2, holeR * 0.55, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(px, h / 2, holeR * 0.55, 0, Math.PI * 2); c.fill();
    }
  } else if (style === 'editorial-mat') {
    const pad = Math.max(12, Math.min(w, h) * 0.055);
    c.lineWidth = lw;
    c.strokeStyle = col;
    c.strokeRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2);
    c.lineWidth = Math.max(1, lw * 0.5);
    c.strokeStyle = sec;
    c.strokeRect(-w / 2 - pad * 0.45, -h / 2 - pad * 0.45, w + pad * 0.9, h + pad * 0.9);
  } else if (style === 'botanical-border') {
    c.lineWidth = lw;
    c.strokeRect(-w / 2, -h / 2, w, h);
    const sc = Math.max(0.25, Math.min(w, h) / 700);
    drawBotanicalVine(c, -w / 2 + 12 * sc, -h / 2 + 120 * sc, sc * 0.65, 0.45, col, sec);
    drawBotanicalVine(c, w / 2 - 12 * sc, h / 2 - 12 * sc, sc * 0.65, -2.65, col, sec);
  } else if (style === 'tick-border') {
    c.lineWidth = Math.max(1.5, lw * 0.65);
    c.strokeRect(-w / 2, -h / 2, w, h);
    const step = Math.max(18, Math.min(w, h) * 0.06);
    const tick = Math.max(6, lw * 2);
    c.strokeStyle = sec;
    c.beginPath();
    for (let x = -w / 2 + step; x < w / 2 - step * 0.5; x += step) {
      c.moveTo(x, -h / 2); c.lineTo(x, -h / 2 + tick);
      c.moveTo(x, h / 2); c.lineTo(x, h / 2 - tick);
    }
    for (let y = -h / 2 + step; y < h / 2 - step * 0.5; y += step) {
      c.moveTo(-w / 2, y); c.lineTo(-w / 2 + tick, y);
      c.moveTo(w / 2, y); c.lineTo(w / 2 - tick, y);
    }
    c.stroke();
  } else if (style === 'minimal-card') {
    const pad = Math.max(6, lw * 2);
    c.lineWidth = lw;
    c.beginPath();
    if (c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, Math.max(6, r));
    else c.rect(-w / 2, -h / 2, w, h);
    c.stroke();
    c.strokeStyle = sec;
    c.lineWidth = Math.max(1, lw * 0.5);
    c.beginPath();
    c.moveTo(-w / 2 + pad, h / 2 - pad * 2.5);
    c.lineTo(w / 2 - pad, h / 2 - pad * 2.5);
    c.stroke();
  } else if (style === 'polaroid') {
    const side = Math.max(10, Math.min(w, h) * 0.04);
    const bot = Math.max(28, Math.min(w, h) * 0.14);
    c.fillStyle = col === '#28231F' ? '#ffffff' : col;
    c.fillRect(-w / 2 - side, -h / 2 - side, w + side * 2, h + side + bot);
    c.strokeStyle = 'rgba(0,0,0,0.12)';
    c.lineWidth = 1.5;
    c.strokeRect(-w / 2 - side, -h / 2 - side, w + side * 2, h + side + bot);
  } else if (style === 'scallop-lace') {
    c.lineWidth = lw;
    c.strokeStyle = col;
    const step = Math.max(22, Math.min(w, h) * 0.055);
    const drawEdgeScallops = (x1, y1, x2, y2, nx, ny) => {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const count = Math.max(4, Math.round(dist / step));
      const rad = dist / count / 2;
      for (let i = 0; i < count; i++) {
        const cxm = x1 + ((x2 - x1) * (i + 0.5)) / count;
        const cym = y1 + ((y2 - y1) * (i + 0.5)) / count;
        const baseAngle = Math.atan2(ny, nx);
        c.beginPath();
        c.arc(cxm, cym, rad, baseAngle - Math.PI / 2, baseAngle + Math.PI / 2);
        c.stroke();
      }
    };
    drawEdgeScallops(-w / 2, -h / 2, w / 2, -h / 2, 0, -1);
    drawEdgeScallops(w / 2, -h / 2, w / 2, h / 2, 1, 0);
    drawEdgeScallops(w / 2, h / 2, -w / 2, h / 2, 0, 1);
    drawEdgeScallops(-w / 2, h / 2, -w / 2, -h / 2, -1, 0);
    c.strokeStyle = sec;
    c.lineWidth = Math.max(1, lw * 0.55);
    c.strokeRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20);
  } else if (style === 'film-sprocket-h') {
    const band = Math.max(18, Math.min(w, h) * 0.08);
    c.fillStyle = col;
    c.fillRect(-w / 2, -h / 2 - band, w, band);
    c.fillRect(-w / 2, h / 2, w, band);
    c.fillRect(-w / 2 - 4, -h / 2 - band, 4, h + band * 2);
    c.fillRect(w / 2, -h / 2 - band, 4, h + band * 2);
    c.fillStyle = sec === '#C2A676' ? '#F5F2EB' : sec;
    const step = Math.max(24, band * 1.35);
    const holeH = band * 0.52, holeW = step * 0.52;
    for (let x = -w / 2 + step * 0.25; x < w / 2 - holeW; x += step) {
      c.beginPath();
      if (c.roundRect) c.roundRect(x, -h / 2 - band * 0.76, holeW, holeH, 3);
      else c.rect(x, -h / 2 - band * 0.76, holeW, holeH);
      if (c.roundRect) c.roundRect(x, h / 2 + band * 0.24, holeW, holeH, 3);
      else c.rect(x, h / 2 + band * 0.24, holeW, holeH);
      c.fill();
    }
  }
  c.restore();
}

function drawCustomFrameItem(c, item) {
  if (item.hidden) return;
  const w = Math.max(24, Number(item.w) || 400);
  const h = Math.max(24, Number(item.h) || 500);
  const cx = (Number(item.x) || 0) + w / 2;
  const cy = (Number(item.y) || 0) + h / 2;
  const rot = (Number(item.rotation) || 0) * Math.PI / 180;
  const alpha = item.opacity !== undefined ? Math.max(0.02, Math.min(1, Number(item.opacity))) : 1;

  c.save();
  c.globalAlpha *= alpha;
  c.translate(cx, cy);
  if (rot) c.rotate(rot);
  drawDecorativeFrameBox(
    c,
    w,
    h,
    item.frameStyle || 'double-hairline',
    item.color || '#28231F',
    item.secondaryColor || '#C2A676',
    item.strokeWidth || 4,
    item.radius || 0
  );
  c.restore();
}

function drawImageWithCropAndFit(ctx, img, x, y, w, h, fitMode, cropZoom, cropX, cropY) {
  if (!img) {
    if (typeof thumbMode !== 'undefined' && thumbMode && typeof drawThumbSlot === 'function') {
      drawThumbSlot(ctx, x, y, w, h);
      return;
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x, y, w, h);
    return;
  }
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const zoom = Math.max(1, Math.min(3, Number(cropZoom) || 1));
  const panX = Math.max(-100, Math.min(100, Number(cropX) || 0)) / 100;
  const panY = Math.max(-100, Math.min(100, Number(cropY) || 0)) / 100;

  if (fitMode === 'contain') {
    const baseScale = Math.min(w / iw, h / ih) * zoom;
    const dw = iw * baseScale;
    const dh = ih * baseScale;
    const maxOffsetX = Math.abs(w - dw) * 0.5;
    const maxOffsetY = Math.abs(h - dh) * 0.5;
    const dx = x + (w - dw) / 2 + panX * maxOffsetX;
    const dy = y + (h - dh) / 2 + panY * maxOffsetY;
    ctx.drawImage(img, 0, 0, iw, ih, dx, dy, dw, dh);
    return;
  }

  // Cover (Fill) mode with independent non-destructive pan & zoom crop
  const targetAspect = w / h;
  const imgAspect = iw / ih;
  let baseSW = iw, baseSH = ih;
  if (imgAspect > targetAspect) {
    baseSW = ih * targetAspect;
  } else {
    baseSH = iw / targetAspect;
  }
  const sWidth = baseSW / zoom;
  const sHeight = baseSH / zoom;
  const availX = Math.max(0, iw - sWidth);
  const availY = Math.max(0, ih - sHeight);
  const sx = Math.max(0, Math.min(availX, availX * 0.5 - panX * availX * 0.5));
  const sy = Math.max(0, Math.min(availY, availY * 0.5 - panY * availY * 0.5));
  ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
}

function buildSlotCanvasFilterString(item) {
  const parts = [];
  const bright = item && item.brightness !== undefined ? Number(item.brightness) : 100;
  const contrast = item && item.contrast !== undefined ? Number(item.contrast) : 100;
  const sat = item && item.saturation !== undefined ? Number(item.saturation) : 100;
  const gray = item && item.grayscale !== undefined ? Number(item.grayscale) : 0;
  if (bright !== 100) parts.push(`brightness(${bright}%)`);
  if (contrast !== 100) parts.push(`contrast(${contrast}%)`);
  if (sat !== 100) parts.push(`saturate(${sat}%)`);
  if (gray > 0) parts.push(`grayscale(${gray}%)`);
  const f = (item && item.slotFilter) || 'none';
  if (f === 'warm') parts.push('sepia(24%) saturate(118%)');
  else if (f === 'cool') parts.push('hue-rotate(12deg) saturate(92%) brightness(102%)');
  else if (f === 'mono') parts.push('grayscale(100%) contrast(108%)');
  else if (f === 'vintage') parts.push('sepia(45%) contrast(94%) brightness(98%)');
  else if (f === 'softglow') parts.push('brightness(106%) contrast(92%) saturate(108%)');
  return parts.join(' ');
}

function drawFilteredSlotImage(c, img, x, y, w, h, item) {
  const filterStr = buildSlotCanvasFilterString(item);
  if (!filterStr) {
    drawImageWithCropAndFit(c, img, x, y, w, h, item.fitMode || 'cover', item.cropZoom, item.cropX, item.cropY);
    return;
  }
  const supportsFilter = typeof c.filter === 'string';
  if (supportsFilter) {
    c.save();
    c.filter = filterStr;
    drawImageWithCropAndFit(c, img, x, y, w, h, item.fitMode || 'cover', item.cropZoom, item.cropX, item.cropY);
    c.restore();
    return;
  }
  // Pixel fallback for WebKit without CanvasRenderingContext2D.filter
  const tmp = document.createElement('canvas');
  tmp.width = Math.max(1, Math.round(w));
  tmp.height = Math.max(1, Math.round(h));
  const tctx = tmp.getContext('2d');
  drawImageWithCropAndFit(tctx, img, 0, 0, tmp.width, tmp.height, item.fitMode || 'cover', item.cropZoom, item.cropX, item.cropY);
  const idata = tctx.getImageData(0, 0, tmp.width, tmp.height);
  const d = idata.data;
  const bMult = (item.brightness !== undefined ? Number(item.brightness) : 100) / 100;
  const cMult = (item.contrast !== undefined ? Number(item.contrast) : 100) / 100;
  const sMult = (item.saturation !== undefined ? Number(item.saturation) : 100) / 100;
  const gMix = Math.max(0, Math.min(1, (item.grayscale !== undefined ? Number(item.grayscale) : 0) / 100));
  const flt = item.slotFilter || 'none';
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    if (flt === 'mono') {
      const m = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = m;
    } else if (flt === 'warm') {
      r = Math.min(255, r * 1.08); b = b * 0.9;
    } else if (flt === 'cool') {
      r = r * 0.92; b = Math.min(255, b * 1.08);
    } else if (flt === 'vintage') {
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = r * 0.55 + sr * 0.45; g = g * 0.55 + sg * 0.45; b = b * 0.55 + sb * 0.45;
    }
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (sMult !== 1) {
      r = lum + (r - lum) * sMult;
      g = lum + (g - lum) * sMult;
      b = lum + (b - lum) * sMult;
    }
    if (gMix > 0) {
      const lm = 0.299 * r + 0.587 * g + 0.114 * b;
      r = r * (1 - gMix) + lm * gMix;
      g = g * (1 - gMix) + lm * gMix;
      b = b * (1 - gMix) + lm * gMix;
    }
    r = ((r * bMult - 128) * cMult) + 128;
    g = ((g * bMult - 128) * cMult) + 128;
    b = ((b * bMult - 128) * cMult) + 128;
    d[i] = Math.max(0, Math.min(255, r));
    d[i + 1] = Math.max(0, Math.min(255, g));
    d[i + 2] = Math.max(0, Math.min(255, b));
  }
  tctx.putImageData(idata, 0, 0);
  c.drawImage(tmp, x, y, w, h);
}

function resolveCustomLayoutText(raw, e) {
  const textObj = (e && e.text) || {};
  const activePreset = (typeof getActiveEventPreset === 'function') ? getActiveEventPreset() : null;
  let fallbackTitle = 'MEMORY TAB';
  if (activePreset && activePreset.name && !/^encantar$/i.test(activePreset.name)) {
    fallbackTitle = activePreset.name;
  } else if (typeof config !== 'undefined' && config.studioName && !/^encantar$/i.test(config.studioName)) {
    fallbackTitle = config.studioName;
  }
  let resolvedEventName = textObj.title || fallbackTitle;
  if (!activePreset && /^encantar$/i.test(resolvedEventName)) {
    resolvedEventName = (typeof config !== 'undefined' && config.studioName && !/^encantar$/i.test(config.studioName)) ? config.studioName : 'MEMORY TAB';
  }
  const studioName = (typeof config !== 'undefined' && (config.receiptHeaderTitle || config.eventTitle)) || 'MEMORY TAB STUDIO';
  const cleanStudio = /^encantar/i.test(studioName) ? 'MEMORY TAB STUDIO' : studioName;
  return String(raw == null ? '' : raw)
    .replace(/\{eventName\}/gi, resolvedEventName)
    .replace(/\{studio\}/gi, cleanStudio)
    .replace(/\{date\}/gi, textObj.sub || '')
    .replace(/\{note\}/gi, textObj.note || '');
}

function drawTextLineWithSpacing(c, line, x, y, align, spacing, maxWidth, hasStroke) {
  const chars = Array.from(String(line || ''));
  if (!chars.length) return;
  if (!spacing) {
    if (hasStroke) c.strokeText(line, x, y, maxWidth);
    else c.fillText(line, x, y, maxWidth);
    return;
  }
  const widths = chars.map(ch => c.measureText(ch).width);
  const rawTotal = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
  const scale = maxWidth && rawTotal > maxWidth ? (maxWidth / rawTotal) : 1;
  let cursor = x;
  if (align === 'center') cursor = x - (rawTotal * scale) / 2;
  else if (align === 'right') cursor = x - rawTotal * scale;

  c.save();
  c.textAlign = 'left';
  if (scale < 1) {
    c.translate(cursor, y);
    c.scale(scale, 1);
    let lx = 0;
    for (let i = 0; i < chars.length; i++) {
      if (hasStroke) c.strokeText(chars[i], lx, 0);
      else c.fillText(chars[i], lx, 0);
      lx += widths[i] + spacing;
    }
  } else {
    for (let i = 0; i < chars.length; i++) {
      if (hasStroke) c.strokeText(chars[i], cursor, y);
      else c.fillText(chars[i], cursor, y);
      cursor += widths[i] + spacing;
    }
  }
  c.restore();
}

function drawCustomTextItem(c, item, e) {
  if (item.hidden) return;
  const w = Math.max(40, Number(item.w) || 400);
  const h = Math.max(24, Number(item.h) || 80);
  const cx = (Number(item.x) || 0) + w / 2;
  const cy = (Number(item.y) || 0) + h / 2;
  const rot = (Number(item.rotation) || 0) * Math.PI / 180;
  const alpha = item.opacity !== undefined ? Math.max(0.02, Math.min(1, Number(item.opacity))) : 1;
  let txt = resolveCustomLayoutText(item.text || 'Your Text', e);
  if (item.uppercase) txt = txt.toUpperCase();

  c.save();
  c.globalAlpha *= alpha;
  c.translate(cx, cy);
  if (rot) c.rotate(rot);

  if (item.bgColor) {
    c.save();
    const bgAlpha = item.bgOpacity !== undefined ? Math.max(0, Math.min(1, Number(item.bgOpacity))) : 1;
    c.globalAlpha *= bgAlpha;
    c.fillStyle = item.bgColor;
    const rad = Math.max(0, Number(item.bgRadius) || 0);
    c.beginPath();
    if (rad && c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, Math.min(rad, w / 2, h / 2));
    else c.rect(-w / 2, -h / 2, w, h);
    c.fill();
    c.restore();
  }

  const fontSize = Math.max(10, Number(item.fontSize) || 48);
  const weight = item.fontWeight || '700';
  const stylePrefix = item.italic ? 'italic ' : '';
  const family = resolveCustomTextFont(item);
  c.font = `${stylePrefix}${weight} ${fontSize}px ${family}`;
  c.fillStyle = item.color || '#111111';
  c.textBaseline = 'middle';

  const align = item.align || 'center';
  const pad = Math.max(4, Number(item.bgPadding) ?? 14);
  const spacing = Number(item.letterSpacing) || 0;
  const lhRatio = Math.max(0.75, Math.min(2.6, Number(item.lineHeight) || 1.18));
  const textMode = item.textMode || 'horizontal';

  if (item.shadowBlur > 0 || item.shadowOffsetX || item.shadowOffsetY) {
    c.shadowColor = item.shadowColor || 'rgba(0,0,0,0.35)';
    c.shadowBlur = Math.max(0, Number(item.shadowBlur) || 0);
    c.shadowOffsetX = Number(item.shadowOffsetX) || 0;
    c.shadowOffsetY = Number(item.shadowOffsetY) || 0;
  }

  const outlineW = Math.max(0, Number(item.strokeWidth) || 0);
  const hasStroke = outlineW > 0 && !!item.strokeColor;
  if (hasStroke) {
    c.lineJoin = 'round';
    c.lineWidth = outlineW * 2;
    c.strokeStyle = item.strokeColor;
  }

  const lines = txt.split(/\r?\n/);

  if (textMode === 'vertical') {
    const stepY = fontSize * lhRatio + spacing * 0.6;
    const colGap = fontSize * 1.25;
    const totalColsW = (lines.length - 1) * colGap;
    let startColX = -totalColsW / 2;
    if (align === 'left') startColX = -w / 2 + pad + fontSize * 0.5;
    else if (align === 'right') startColX = w / 2 - pad - fontSize * 0.5 - totalColsW;
    c.textAlign = 'center';

    lines.forEach((line, cIdx) => {
      const colChars = Array.from(line || '');
      const colTotalH = Math.max(0, (colChars.length - 1) * stepY);
      const startY = -colTotalH / 2;
      const colX = startColX + cIdx * colGap;
      colChars.forEach((ch, rIdx) => {
        const py = startY + rIdx * stepY;
        if (hasStroke) c.strokeText(ch, colX, py);
        c.fillText(ch, colX, py);
      });
    });
  } else if (textMode === 'curved') {
    const fullLine = lines.join(' ');
    const chars = Array.from(fullLine || '');
    const radius = Math.max(80, Math.min(1200, Number(item.curveRadius) || Math.round(w * 0.55)));
    const curveDown = item.curveDirection === 'down';
    const widths = chars.map(ch => c.measureText(ch).width + spacing);
    const arcLen = Math.max(1, widths.reduce((a, b) => a + b, 0) - spacing);
    const totalAngle = Math.min(Math.PI * 1.65, arcLen / radius);
    const scaleAng = arcLen / radius > totalAngle ? (totalAngle / (arcLen / radius)) : 1;
    const cyCenter = curveDown ? -radius + (h * 0.14) : radius - (h * 0.14);

    c.textAlign = 'center';
    let acc = 0;
    for (let i = 0; i < chars.length; i++) {
      const adv = widths[i];
      const midArc = acc + Math.max(2, c.measureText(chars[i]).width) * 0.5;
      const norm = arcLen > 0 ? (midArc / arcLen) - 0.5 : 0;
      const theta = norm * totalAngle;
      c.save();
      if (curveDown) {
        c.translate(0, cyCenter);
        c.rotate(-theta);
        c.translate(0, radius);
      } else {
        c.translate(0, cyCenter);
        c.rotate(theta);
        c.translate(0, -radius);
      }
      if (scaleAng < 1) c.scale(scaleAng, 1);
      if (hasStroke) c.strokeText(chars[i], 0, 0);
      c.fillText(chars[i], 0, 0);
      c.restore();
      acc += adv;
    }
  } else {
    const lineHeight = fontSize * lhRatio;
    const startY = -((lines.length - 1) * lineHeight) / 2;
    let tx = 0;
    if (align === 'left') { c.textAlign = 'left'; tx = -w / 2 + pad; }
    else if (align === 'right') { c.textAlign = 'right'; tx = w / 2 - pad; }
    else { c.textAlign = 'center'; tx = 0; }
    const maxTextW = Math.max(20, w - pad * 2);

    if (hasStroke) {
      lines.forEach((line, idx) => {
        drawTextLineWithSpacing(c, line, tx, startY + idx * lineHeight, align, spacing, maxTextW, true);
      });
    }
    lines.forEach((line, idx) => {
      drawTextLineWithSpacing(c, line, tx, startY + idx * lineHeight, align, spacing, maxTextW, false);
    });
  }

  c.restore();
}

function drawSlotMaskPath(c, w, h, item, expandPx) {
  const ex = Number(expandPx) || 0;
  const mw = Math.max(8, w + ex * 2);
  const mh = Math.max(8, h + ex * 2);
  const shape = String((item && item.maskShape) || 'rect').toLowerCase();
  let rad = Math.max(0, Number(item && item.radius) || 0);
  if (shape === 'rounded' && rad <= 0) {
    rad = Math.round(Math.min(mw, mh) * 0.16);
  } else if (ex > 0 && rad > 0) {
    rad += ex * 0.4;
  }

  c.beginPath();
  if (shape === 'circle' || shape === 'oval') {
    c.ellipse(0, 0, mw / 2, mh / 2, 0, 0, Math.PI * 2);
  } else if (shape === 'arch') {
    const r = Math.min(mw / 2, mh * 0.55);
    c.moveTo(-mw / 2, mh / 2);
    c.lineTo(-mw / 2, -mh / 2 + r);
    c.ellipse(0, -mh / 2 + r, mw / 2, r, 0, Math.PI, 0, false);
    c.lineTo(mw / 2, mh / 2);
    c.closePath();
  } else if (shape === 'heart') {
    c.moveTo(0, mh * 0.44);
    c.bezierCurveTo(-mw * 0.56, mh * 0.08, -mw * 0.54, -mh * 0.45, 0, -mh * 0.22);
    c.bezierCurveTo(mw * 0.54, -mh * 0.45, mw * 0.56, mh * 0.08, 0, mh * 0.44);
    c.closePath();
  } else if (shape === 'star') {
    const rx = mw / 2, ry = mh / 2;
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const mul = i % 2 === 0 ? 1 : 0.45;
      const px = Math.cos(ang) * rx * mul, py = Math.sin(ang) * ry * mul;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  } else if (shape === 'hexagon') {
    const rx = mw / 2, ry = mh / 2;
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 3;
      const px = Math.cos(ang) * rx, py = Math.sin(ang) * ry;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  } else if (shape === 'diamond') {
    c.moveTo(0, -mh / 2);
    c.lineTo(mw / 2, 0);
    c.lineTo(0, mh / 2);
    c.lineTo(-mw / 2, 0);
    c.closePath();
  } else if (shape === 'scallop') {
    const rx = mw / 2, ry = mh / 2;
    const pts = 32;
    for (let i = 0; i < pts; i++) {
      const ang = (i * Math.PI * 2) / pts;
      const wave = i % 2 === 0 ? 1 : 0.89;
      const px = Math.cos(ang) * rx * wave, py = Math.sin(ang) * ry * wave;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  } else if (shape === 'custom' && item && Array.isArray(item.customMaskPath) && item.customMaskPath.length >= 3) {
    item.customMaskPath.forEach((pt, idx) => {
      const px = ((Number(pt.x) || 0) - 0.5) * mw;
      const py = ((Number(pt.y) || 0) - 0.5) * mh;
      if (idx === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    });
    c.closePath();
  } else {
    if (rad > 0 && c.roundRect) c.roundRect(-mw / 2, -mh / 2, mw, mh, Math.min(rad, mw / 2, mh / 2));
    else c.rect(-mw / 2, -mh / 2, mw, mh);
  }
}

function drawCustomSlotItem(e, item) {
  if (item.hidden) return;
  const c = e.ctx;
  const x = Number(item.x) || 0;
  const y = Number(item.y) || 0;
  const w = Math.max(24, Number(item.w) || 300);
  const h = Math.max(24, Number(item.h) || 300);
  const pose = Math.max(1, parseInt(item.pose, 10) || 1);
  const rad = Math.max(0, Number(item.radius) || 0);
  const bw = Math.max(0, Number(item.borderWidth) || 0);
  const bColor = item.borderColor || '#ffffff';
  const rot = (Number(item.rotation) || 0) * Math.PI / 180;
  const alpha = item.opacity !== undefined ? Math.max(0.05, Math.min(1, Number(item.opacity))) : 1;
  const img = photoShot(e, pose - 1);

  if (captureSlotsInto) captureSlotsInto.push({ x, y, w, h });

  c.save();
  c.globalAlpha *= alpha;
  c.translate(x + w / 2, y + h / 2);
  if (rot) c.rotate(rot);

  if (item.frameStyle && item.frameStyle !== 'none' && !blankMode) {
    drawDecorativeFrameBox(
      c,
      w,
      h,
      item.frameStyle,
      item.frameColor || bColor || '#28231F',
      item.frameSecondaryColor || '#C2A676',
      Math.max(2, bw || 3),
      rad
    );
  }

  if (bw > 0) {
    c.fillStyle = bColor;
    drawSlotMaskPath(c, w, h, item, bw);
    c.fill();
  }

  drawSlotMaskPath(c, w, h, item, 0);
  c.clip();

  if (img || (typeof thumbMode !== 'undefined' && thumbMode && item.fitMode !== 'contain')) {
    if (!img && item.fitMode === 'contain') {
      c.fillStyle = blankMode ? '#ffffff' : '#f1ede4';
      c.fillRect(-w / 2, -h / 2, w, h);
    } else if (img) {
      if (item.fitMode === 'contain') {
        c.fillStyle = item.matColor || '#FAF7F0';
        c.fillRect(-w / 2, -h / 2, w, h);
      }
      drawFilteredSlotImage(c, img, -w / 2, -h / 2, w, h, item);
    } else {
      drawImageCover(c, null, -w / 2, -h / 2, w, h);
    }
  } else {
    c.fillStyle = blankMode ? '#ffffff' : '#f1ede4';
    c.fillRect(-w / 2, -h / 2, w, h);
    if (!blankMode) {
      c.fillStyle = 'rgba(0,0,0,0.34)';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const fs = Math.max(14, Math.round(Math.min(w, h) * 0.16));
      c.font = `700 ${fs}px 'Space Grotesk', sans-serif`;
      c.fillText('POSE ' + pose, 0, 0);
    }
  }
  c.restore();

  if (blankMode) {
    c.save();
    c.translate(x + w / 2, y + h / 2);
    if (rot) c.rotate(rot);
    c.strokeStyle = '#7fa6d4'; c.lineWidth = 4; c.setLineDash([18, 12]);
    drawSlotMaskPath(c, w, h, item, 0);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#41628c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "800 30px 'Space Grotesk', sans-serif";
    c.fillText('PHOTO ' + pose, 0, 0);
    c.restore();
  }
}

function customLayoutPoseCount(layout) {
  let maxPose = 1;
  ((layout && layout.items) || []).forEach(it => {
    if (it && it.type === 'slot') {
      const p = parseInt(it.pose, 10) || 1;
      if (p > maxPose) maxPose = p;
    }
  });
  return maxPose;
}

function normalizeLayoutItem(item) {
  if (!item || typeof item !== 'object') return item;
  if (item.opacity === undefined) item.opacity = 1;
  if (item.rotation === undefined) item.rotation = 0;
  if (item.type === 'slot') {
    item.pose = Math.max(1, parseInt(item.pose, 10) || 1);
    if (!item.maskShape) item.maskShape = 'rect';
    if (!item.fitMode) item.fitMode = 'cover';
    if (item.cropZoom === undefined) item.cropZoom = 1;
    if (item.cropX === undefined) item.cropX = 0;
    if (item.cropY === undefined) item.cropY = 0;
    if (!item.slotFilter) item.slotFilter = 'none';
    if (item.brightness === undefined) item.brightness = 100;
    if (item.contrast === undefined) item.contrast = 100;
    if (item.saturation === undefined) item.saturation = 100;
    if (item.grayscale === undefined) item.grayscale = 0;
    if (!item.frameStyle) item.frameStyle = 'none';
    if (item.radius === undefined) item.radius = 0;
    if (item.borderWidth === undefined) item.borderWidth = 0;
    if (!item.borderColor) item.borderColor = '#ffffff';
  } else if (item.type === 'text') {
    if (!item.textMode) item.textMode = 'horizontal';
    if (item.lineHeight === undefined) item.lineHeight = 1.18;
    if (item.letterSpacing === undefined) item.letterSpacing = 0;
    if (!item.align) item.align = 'center';
    if (item.curveRadius === undefined) item.curveRadius = 220;
    if (!item.curveDirection) item.curveDirection = 'up';
    if (item.strokeWidth === undefined) item.strokeWidth = 0;
    if (!item.strokeColor) item.strokeColor = '#FFFFFF';
    if (item.shadowBlur === undefined) item.shadowBlur = 0;
    if (item.shadowOffsetX === undefined) item.shadowOffsetX = 0;
    if (item.shadowOffsetY === undefined) item.shadowOffsetY = 0;
    if (!item.shadowColor) item.shadowColor = 'rgba(0,0,0,0.3)';
    if (item.bgRadius === undefined) item.bgRadius = 16;
    if (item.bgPadding === undefined) item.bgPadding = 14;
    if (item.bgOpacity === undefined) item.bgOpacity = 1;
  } else if (item.type === 'pattern') {
    if (!item.patternStyle) item.patternStyle = 'polka';
    if (item.patternScale === undefined) item.patternScale = 44;
    if (!item.color) item.color = '#28231F';
    if (!item.secondaryColor) item.secondaryColor = '#C2A676';
  }
  return item;
}

function normalizeCustomLayout(layout) {
  if (!layout || typeof layout !== 'object') return layout;
  if (!layout.bgType) layout.bgType = 'solid';
  if (!layout.bgColor) layout.bgColor = layout.size === 'receipt' ? '#ffffff' : '#fffdf6';
  if (!layout.bgColor2) layout.bgColor2 = '#EAE5DA';
  if (layout.bgGradientAngle === undefined) layout.bgGradientAngle = 135;
  if (!layout.textureType) layout.textureType = 'none';
  if (layout.textureOpacity === undefined) layout.textureOpacity = 0.35;
  if (!Array.isArray(layout.items)) layout.items = [];
  layout.items.forEach(normalizeLayoutItem);
  if (!layout.photoVariation) {
    layout.photoVariation = customLayoutPoseCount(layout);
  }
  if (!layout.schemaVersion || layout.schemaVersion < 3) layout.schemaVersion = 3;
  return layout;
}

function normalizeAllCustomLayouts() {
  if (typeof config === 'undefined') return;
  if (Array.isArray(config.customLayouts4R)) {
    config.customLayouts4R.forEach(normalizeCustomLayout);
  }
  if (Array.isArray(config.customReceiptLayouts)) {
    config.customReceiptLayouts.forEach(normalizeCustomLayout);
  }
  if (config.eventCustomLayouts && typeof config.eventCustomLayouts === 'object') {
    Object.values(config.eventCustomLayouts).forEach(normalizeCustomLayout);
  }
}

function drawCustomLayoutItems(e, items) {
  const c = e.ctx;
  (items || []).forEach(item => {
    if (!item || item.hidden) return;
    if (item.type === 'slot') {
      drawCustomSlotItem(e, item);
    } else if (!blankMode) {
      if (item.type === 'text') drawCustomTextItem(c, item, e);
      else if (item.type === 'sticker') drawCustomStickerItem(c, item);
      else if (item.type === 'shape') drawCustomShapeItem(c, item);
      else if (item.type === 'image') drawCustomImageItem(c, item);
      else if (item.type === 'frame') drawCustomFrameItem(c, item);
      else if (item.type === 'pattern') drawCustomPatternItem(c, item);
    }
  });
}

function drawCustomLayout4R(e, layout) {
  if (!e.backdropDrawn && !e.design && !blankMode) {
    drawCustomLayoutBackdrop(e.ctx, layout, e.W, e.H, { isReceipt: false });
  }
  drawCustomLayoutItems(e, layout.items || []);
  if (layout.doubleStrip && layout.cutLine !== false) {
    p4cut(e);
  }
}

function resolveHybridClassicText(e, layout) {
  const baseText = Object.assign(default4RText(), (e && e.text) || {});
  const ct = (layout && layout.classicTexts) || {};
  if (typeof ct.title === 'string' && ct.title.trim()) {
    baseText.title = resolveCustomLayoutText(ct.title, { text: baseText });
  }
  if (typeof ct.sub === 'string' && ct.sub.trim()) {
    baseText.sub = resolveCustomLayoutText(ct.sub, { text: baseText });
  }
  if (typeof ct.note === 'string' && ct.note.trim()) {
    baseText.note = resolveCustomLayoutText(ct.note, { text: baseText });
  }
  return baseText;
}

function drawHybridClassic4R(e, layout) {
  const ctx = e.ctx;
  const orig = layout && layout.originClassicId
    ? PHOTO4R_TEMPLATES.find(t => t.id === layout.originClassicId)
    : null;
  const page = { w: e.W, h: e.H };
  const t = Object.assign({}, e.t || photo4rTheme());
  const text = resolveHybridClassicText(e, layout);

  if (!e.backdropDrawn && !e.design && !blankMode) {
    drawCustomLayoutBackdrop(ctx, layout, e.W, e.H, { isReceipt: false });
  }

  const hideSharedHF = !!(layout && layout.classicHideHeaderFooter);
  if (orig && !orig.fullBleed && !hideSharedHF) {
    ctx.fillStyle = t.accent;
    ctx.fillRect(0, 0, page.w, 18);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = t.muted;
    ctx.font = "700 22px 'Space Grotesk', sans-serif";
    ctx.fillText(word4r('header', 'P H O T O B O O T H   M E M O R I E S'), page.w / 2, 72);
    ctx.fillStyle = t.accent;
    fitFont(ctx, text.title.toUpperCase(), 66, page.w - 140, "'Playfair Display', serif", 900);
    ctx.fillText(text.title.toUpperCase(), page.w / 2, 152);
    ctx.fillStyle = t.muted;
    ctx.font = "500 24px 'Space Grotesk', sans-serif";
    ctx.fillText(text.sub.toUpperCase(), page.w / 2, 194);
    ctx.strokeStyle = t.border; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(60, 214); ctx.lineTo(page.w - 60, 214); ctx.stroke();
  }

  if (orig && typeof orig.draw === 'function') {
    const classicEnv = Object.assign({}, e, {
      t,
      text,
      backdropDrawn: true
    });
    orig.draw(classicEnv);
  }

  if (orig && !orig.fullBleed && !hideSharedHF) {
    const footerLineY = page.h - 170;
    const footerTextY = page.h - 100;
    ctx.strokeStyle = t.border;
    ctx.beginPath(); ctx.moveTo(60, footerLineY); ctx.lineTo(page.w - 60, footerLineY); ctx.stroke();
    if (text.note) {
      ctx.fillStyle = t.muted; ctx.textAlign = 'center';
      fitFont(ctx, text.note, 36, page.w - 140, "'Caveat', cursive", 400);
      ctx.fillText(text.note, page.w / 2, footerTextY);
    }
    ctx.fillStyle = t.accent;
    ctx.fillRect(0, page.h - 18, page.w, 18);
  }

  // Canva overlay layers stack seamlessly above the classic layout
  drawCustomLayoutItems(e, (layout && layout.items) || []);
  if (layout && layout.doubleStrip && layout.cutLine !== false) {
    p4cut(e);
  }
}

function eventCustom4RAsTemplate(layout) {
  if (!layout || layout.size === 'receipt') return null;
  normalizeCustomLayout(layout);
  const orig = layout.originClassicId
    ? PHOTO4R_TEMPLATES.find(t => t.id === layout.originClassicId)
    : null;
  const poseCount = orig
    ? orig.poses
    : (Number(layout.photoVariation) || customLayoutPoseCount(layout));
  return {
    id: layout.id,
    code: layout.code || (orig && orig.code) || 'EV',
    name: layout.name || (orig && orig.name) || 'Event Design',
    poses: Math.max(1, poseCount || 1),
    size: layout.size === '4x6l' ? '4x6l' : '4x6',
    doubleStrip: !!(layout.doubleStrip || (orig && orig.doubleStrip)),
    collection: layout.collection || (orig && orig.collection) || '',
    fullBleed: true,
    isCustom: true,
    isEventCustom: true,
    originClassicId: layout.originClassicId || '',
    customLayout: layout,
    draw: (e) => layout.originClassicId ? drawHybridClassic4R(e, layout) : drawCustomLayout4R(e, layout)
  };
}

function customTemplatesAs4R() {
  const list = (typeof config !== 'undefined' && Array.isArray(config.customLayouts4R))
    ? config.customLayouts4R
    : [];
  return list.map((layout, idx) => {
    normalizeCustomLayout(layout);
    return {
      id: layout.id,
      code: layout.code || ('C' + (idx + 1)),
      name: layout.name || ('Custom ' + (idx + 1)),
      poses: customLayoutPoseCount(layout),
      size: layout.size === '4x6l' ? '4x6l' : '4x6',
      doubleStrip: !!layout.doubleStrip,
      collection: layout.collection || '',
      fullBleed: true,
      isCustom: true,
      customLayout: layout,
      draw: (e) => drawCustomLayout4R(e, layout)
    };
  });
}

function all4RTemplates() {
  const sig4R = (typeof getSignature4RTemplates === 'function') ? getSignature4RTemplates() : [];
  const raw = PHOTO4R_TEMPLATES.concat(sig4R, customTemplatesAs4R());
  const savedOrder = (typeof config !== 'undefined' && Array.isArray(config.order4RTemplates))
    ? config.order4RTemplates
    : [];
  if (!savedOrder.length) return raw;
  const byId = new Map();
  raw.forEach(t => byId.set(t.id, t));
  const ordered = [];
  savedOrder.forEach(id => {
    const tpl = byId.get(id);
    if (tpl) {
      ordered.push(tpl);
      byId.delete(id);
    }
  });
  raw.forEach(t => {
    if (byId.has(t.id)) ordered.push(t);
  });
  return ordered;
}

function resolveGuest4RTemplate(id) {
  if (!id) return null;
  if (typeof config !== 'undefined' && config.eventCustomLayouts && config.eventCustomLayouts[id]) {
    return eventCustom4RAsTemplate(config.eventCustomLayouts[id]);
  }
  const activePreset = (typeof getActiveEventPreset === 'function') ? getActiveEventPreset() : null;
  if (activePreset && activePreset.settings && Array.isArray(activePreset.settings.eventLayouts)) {
    const match = activePreset.settings.eventLayouts.find(el =>
      el && el.format !== 'receipt' && (el.customLayoutId === id || el.sourceId === id) && el.customLayoutId && config.eventCustomLayouts && config.eventCustomLayouts[el.customLayoutId]
    );
    if (match) return eventCustom4RAsTemplate(config.eventCustomLayouts[match.customLayoutId]);
  }
  return all4RTemplates().find(x => x.id === id) || null;
}

function photo4rPickStyle(requested) {
  if (LEGACY_4R_IDS[requested]) return LEGACY_4R_IDS[requested];
  if (requested && typeof config !== 'undefined' && config.eventCustomLayouts && config.eventCustomLayouts[requested]) {
    if (config.eventCustomLayouts[requested].size !== 'receipt') return requested;
  }
  const list = all4RTemplates();
  return list.some(t => t.id === requested) ? requested : 'd';
}

function photo4rChoiceCount(style) {
  const t = resolveGuest4RTemplate(photo4rPickStyle(style));
  return t ? t.poses : 3;
}

function photo4rTemplateName(style) {
  const t = resolveGuest4RTemplate(photo4rPickStyle(style));
  return t ? `${t.code} · ${t.name}` : 'Colour Photo';
}

function photo4rIsDoubled(style) {
  const t = resolveGuest4RTemplate(photo4rPickStyle(style));
  return !!(t && t.doubleStrip);
}

/* =========================================================
   MAIN RENDER
   ========================================================= */
function render4RPhoto(canvas, photos, style, colorMode, texts) {
  if (!canvas) return;
  const id = photo4rPickStyle(style);
  const list = all4RTemplates();
  const template = resolveGuest4RTemplate(id) || list.find(x => x.id === id) || list[0];
  const page = PHOTO4R_PAGES[template.size] || PHOTO4R_PAGES['4x6'];
  canvas.width = page.w;
  canvas.height = page.h;
  const ctx = canvas.getContext('2d');
  const t = Object.assign({}, photo4rTheme());
  const text = Object.assign(default4RText(), texts || {});
  const designMeta = get4RDesignSettings(id);
  const presetMeta = BUILTIN_4R_BACKGROUNDS.find(p => p.id === designMeta.presetId);
  const isDarkPreset = !blankMode && designMeta.presetId !== 'none' && (
    (designMeta.presetId === 'custom-color' && isHexColorDark(designMeta.color)) ||
    (presetMeta && presetMeta.dark)
  );
  if (isDarkPreset && !template.fullBleed) {
    t.accent = '#f8fafc';
    t.ink = '#f8fafc';
    t.muted = '#cbd5e1';
    t.border = 'rgba(248, 250, 252, 0.28)';
  }
  const e = { ctx, t, text, photos: photos || [], W: page.w, H: page.h, backdropDrawn: false };

  // paper (white for a Canva blank), then built-in preset or backdrop image
  ctx.fillStyle = blankMode ? '#ffffff' : t.paper;
  ctx.fillRect(0, 0, page.w, page.h);

  if (template.isCustom && template.customLayout && !blankMode) {
    drawCustomLayoutBackdrop(ctx, template.customLayout, page.w, page.h, { isReceipt: false });
    e.backdropDrawn = true;
  }

  presetBgActive = !blankMode && drawBuiltin4RBackground(ctx, designMeta.presetId, designMeta.color, page.w, page.h, !!template.doubleStrip);
  e.presetIsLight = presetBgActive && !isDarkPreset;
  e.presetId = presetBgActive ? designMeta.presetId : 'none';
  const customFit = (template.customLayout && template.customLayout.bgFit) || 'cover';
  e.design = !blankMode && draw4RDesign(ctx, id, page.w, page.h, 'backdrop', !!template.doubleStrip, customFit);
  designActive = !!e.design;

  if (!template.fullBleed) {
    // shared header
    ctx.fillStyle = t.accent;
    ctx.fillRect(0, 0, page.w, 18);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = t.muted;
    ctx.font = "700 22px 'Space Grotesk', sans-serif";
    ctx.fillText(word4r('header', 'P H O T O B O O T H   M E M O R I E S'), page.w / 2, 72);
    ctx.fillStyle = t.accent;
    fitFont(ctx, text.title.toUpperCase(), 66, page.w - 140, "'Playfair Display', serif", 900);
    ctx.fillText(text.title.toUpperCase(), page.w / 2, 152);
    ctx.fillStyle = t.muted;
    ctx.font = "500 24px 'Space Grotesk', sans-serif";
    ctx.fillText(text.sub.toUpperCase(), page.w / 2, 194);
    ctx.strokeStyle = t.border; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(60, 214); ctx.lineTo(page.w - 60, 214); ctx.stroke();
  }

  // the selected gallery template
  template.draw(e);
  designActive = false;
  presetBgActive = false;

  if (!template.fullBleed) {
    // shared footer note
    const footerLineY = page.h - 170;
    const footerTextY = page.h - 100;
    ctx.strokeStyle = t.border;
    ctx.beginPath(); ctx.moveTo(60, footerLineY); ctx.lineTo(page.w - 60, footerLineY); ctx.stroke();
    if (text.note) {
      ctx.fillStyle = t.muted; ctx.textAlign = 'center';
      fitFont(ctx, text.note, 36, page.w - 140, "'Caveat', cursive", 400);
      ctx.fillText(text.note, page.w / 2, footerTextY);
    }
    ctx.fillStyle = t.accent;
    ctx.fillRect(0, page.h - 18, page.w, 18);
  }

  // Transparent PNG foreground overlay sits cleanly over photo frames
  if (!blankMode) {
    draw4RDesign(ctx, id, page.w, page.h, 'overlay', !!template.doubleStrip, customFit);
  }

  if (!blankMode && typeof drawSmartBrand4R === 'function') {
    drawSmartBrand4R(ctx, canvas, template, t);
  }

  if (!blankMode && !thumbMode && typeof drawGuestStickersOnCanvas === 'function') {
    drawGuestStickersOnCanvas(canvas);
  }

  if (colorMode === 'bw') grayscaleCanvas(canvas);
}

// Convert the finished photo to true greyscale for the B & W option.
function grayscaleCanvas(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const frameData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = frameData.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(frameData, 0, 0);
}

// cached thumbnails for the guest gallery
const thumb4RCache = {};
function clear4RThumbCache() {
  Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
}
function make4RThumb(style) {
  const id = photo4rPickStyle(style);
  const resolved = resolveGuest4RTemplate(id);
  const cacheKey = (resolved && resolved.id && resolved.id !== id) ? `${id}::${resolved.id}` : id;
  if (thumb4RCache[cacheKey]) return thumb4RCache[cacheKey];
  const prev = thumbMode;
  thumbMode = true;
  try {
    const full = document.createElement('canvas');
    render4RPhoto(full, [], id, 'color');
    const small = document.createElement('canvas');
    const w = 420;
    small.width = w;
    small.height = Math.round(full.height * (w / full.width));
    const s = small.getContext('2d');
    s.imageSmoothingQuality = 'high';
    s.drawImage(full, 0, 0, small.width, small.height);
    const dataUrl = small.toDataURL('image/png');
    thumb4RCache[cacheKey] = dataUrl;
    if (cacheKey === id) thumb4RCache[id] = dataUrl;
    return dataUrl;
  } finally {
    thumbMode = prev;
  }
}

/* ---------- Canva-ready blank export ----------
   Produces a PNG at the layout's print size with the photo slots clearly marked, so an
   admin can drop it into Canva, design artwork around the boxes, export the
   image, and upload it back through Admin → Layout Designs. */
function buildCanvaBlank(id) {
  const list = all4RTemplates();
  const tpl = list.find(x => x.id === id) || list[0];
  const page = PHOTO4R_PAGES[tpl.size] || PHOTO4R_PAGES['4x6'];
  const prevThumb = thumbMode;
  thumbMode = false;
  blankMode = true;
  const c = document.createElement('canvas');
  c.width = page.w; c.height = page.h;
  try {
    const cx = c.getContext('2d');
    cx.fillStyle = '#ffffff';
    cx.fillRect(0, 0, page.w, page.h);
    const saveDesign = layoutDesignImages4R[id];
    delete layoutDesignImages4R[id]; // a blank must never bake in an uploaded design
    render4RPhoto(c, [], tpl.id, 'color', { title: 'YOUR NAMES', sub: 'DATE', note: '' });
    if (saveDesign && saveDesign.src) layoutDesignImages4R[id] = saveDesign;
  } finally {
    blankMode = false;
    thumbMode = prevThumb;
  }

  // small usage note in the margin
  const x = c.getContext('2d');
  const fs = page.w < 900 ? 15 : 20;
  x.fillStyle = 'rgba(0,0,0,0.45)';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `600 ${fs}px 'Space Grotesk', sans-serif`;
  x.fillText(`CANVA BLANK · ${tpl.code} ${tpl.name} · ${page.w} × ${page.h} px`, page.w / 2, page.h - fs - 6);
  return c;
}

function downloadCanvaBlank(id) {
  const list = all4RTemplates();
  const tpl = list.find(x => x.id === id) || list[0];
  const canvas = buildCanvaBlank(id);
  const link = document.createElement('a');
  link.download = 'canva-blank-' + tpl.id + '-' + tpl.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.png';
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (typeof showToast === 'function') showToast('Canva blank downloaded for ' + photo4rTemplateName(id));
}
