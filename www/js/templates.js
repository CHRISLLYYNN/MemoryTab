/* =========================================================
   LAYOUTS  (28 options) - everything is drawn on one canvas
   ========================================================= */

const FRAME_STYLES = {
  polaroid: "Polaroid Classic",
  rounded: "Rounded Soft",
  double: "Double Line",
  jagged: "Receipt Jagged",
  shadow: "Drop Shadow",
  stamp: "Postal Stamp",
  vintage: "Vintage Sepia",
  dark: "Dark Moody",
  film: "Film Sprocket",
  none: "Borderless"
};

let thumbMode = false;           // true while drawing the small tile previews
// soft, photo-like placeholder for the layout previews (warm sand with a faint person)
function drawThumbSlot(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, "#ece7df");
  g.addColorStop(0.55, "#dfd8cc");
  g.addColorStop(1, "#ccc3b4");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);

  if (w >= 36 && h >= 36) {
    // subtle warm bokeh backdrop circles
    ctx.fillStyle = "rgba(255, 250, 240, 0.45)";
    const s = Math.min(w, h);
    ctx.beginPath(); ctx.arc(x + w * 0.22, y + h * 0.24, s * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.78, y + h * 0.20, s * 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.84, y + h * 0.50, s * 0.06, 0, Math.PI * 2); ctx.fill();

    // person 1 (left, slightly taller)
    ctx.fillStyle = "#9d927f";
    ctx.beginPath(); ctx.arc(x + w * 0.38, y + h * 0.44, s * 0.145, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + w * 0.37, y + h * 0.96, s * 0.27, s * 0.29, 0, Math.PI, 0); ctx.fill();

    // person 2 (right, slightly closer/warmer tone)
    ctx.fillStyle = "#877c69";
    ctx.beginPath(); ctx.arc(x + w * 0.63, y + h * 0.49, s * 0.135, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + w * 0.64, y + h * 0.98, s * 0.25, s * 0.27, 0, Math.PI, 0); ctx.fill();
  }
  ctx.restore();
}

/* ---------- client details (event name / date) + branding band ---------- */

// name shown on prints: the client's event name if set, otherwise the studio title
function evName() {
  return ((config.printEventName || '').trim()) || config.eventTitle;
}
// the event date as a Date (typed date if it can be understood, otherwise today)
function evDateObj() {
  const typed = (config.printEventDate || '').trim();
  if (typed) {
    const d = new Date(typed);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}
// text spots show the date exactly as the client typed it
function evDateText(fallback) {
  const typed = (config.printEventDate || '').trim();
  return typed ? typed : fallback;
}

let brandLogoImg = null;
function loadBrandLogo(onReady) {
  if (!config.printLogoData) { brandLogoImg = null; return; }
  const img = new Image();
  img.onload = () => { brandLogoImg = img; if (onReady) onReady(); };
  img.src = config.printLogoData;
}

const THERMAL_CREST_LAYOUTS = new Set([
  'classic', 'grid', 'scrapbook', 'polaroid', 'heart', 'diary', 'stamps', 'memory'
]);

const THERMAL_CORNER_ANCHORS = {
  receipt:     { dx: 64, dy: 145 },
  spotify:     { dx: 64, dy: 136 },
  mixtape:     { dx: 64, dy: 142 },
  y2k:         { dx: 66, dy: 152 },
  photocard:   { dx: 66, dy: 186 },
  film:        { dx: 64, dy: 72 },
  ticket:      { dx: 66, dy: 82 },
  comic:       { dx: 64, dy: 68 },
  news:        { dx: 64, dy: 80 },
  cashreceipt: { dx: 64, dy: 140 },
  admitone:    { dx: 64, dy: 96 },
  oneway:      { dx: 64, dy: 84 },
  digicam:     { dx: 64, dy: 94 },
  wanted:      { dx: 64, dy: 112 },
  frontpage:   { dx: 64, dy: 86 },
  boarding:    { dx: 64, dy: 112 },
  postcard:    { dx: 66, dy: 92 },
  magazine:    { dx: 64, dy: 78 },
  arcade:      { dx: 64, dy: 86 },
  insta:       { dx: 64, dy: 96 }
};

function resolveBrandPlacement(layoutId, mode) {
  const pref = (typeof config !== 'undefined' && config.brandLogoPlacement) || 'auto';
  if (pref === 'crest' || pref === 'corner' || pref === 'bottom') return pref;
  if (mode === '4r') return 'corner';
  return THERMAL_CREST_LAYOUTS.has(layoutId) ? 'crest' : 'corner';
}

function drawLogoContain(ctx, img, cx, cy, maxW, maxH) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const s = Math.min(maxW / iw, maxH / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
}

function drawLogoMedallion(ctx, img, cx, cy, radius, opts) {
  if (!img) return;
  opts = opts || {};
  const paper = opts.paper || '#ffffff';
  const ring = opts.ring || '#111111';
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const ratio = iw / ih;
  const isWide = ratio > 1.65;
  const bw = isWide ? Math.round(radius * 2.55) : radius * 2;
  const bh = isWide ? Math.round(radius * 1.5) : radius * 2;
  const br = isWide ? Math.round(bh / 2) : radius;

  ctx.save();
  if (opts.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
    ctx.shadowBlur = Math.max(8, Math.round(radius * 0.24));
    ctx.shadowOffsetY = Math.max(2, Math.round(radius * 0.08));
  }
  ctx.fillStyle = paper;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, br);
  else ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = ring;
  ctx.lineWidth = opts.lineWidth || Math.max(2, Math.round(radius * 0.055));
  ctx.stroke();

  // Inner faint double ring for crisp studio seal look
  const inset = Math.max(4, Math.round(radius * 0.11));
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = Math.max(1, Math.round(radius * 0.025));
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cx - bw / 2 + inset, cy - bh / 2 + inset, bw - inset * 2, bh - inset * 2, Math.max(4, br - inset));
  else ctx.arc(cx, cy, radius - inset, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cx - bw / 2 + inset + 2, cy - bh / 2 + inset + 2, bw - (inset + 2) * 2, bh - (inset + 2) * 2, Math.max(2, br - inset - 2));
  else ctx.arc(cx, cy, radius - inset - 2, 0, Math.PI * 2);
  ctx.clip();
  drawLogoContain(ctx, img, cx, cy, bw - (inset + 4) * 2, bh - (inset + 4) * 2);
  ctx.restore();
  ctx.restore();
}

function crestBandHeight(layoutId) {
  if (!config.brandEnabled || !brandLogoImg) return 0;
  return resolveBrandPlacement(layoutId, 'thermal') === 'crest' ? 84 : 0;
}

function drawTopCrestBand(ctx, width, crestH, bg, ink) {
  if (!crestH || !brandLogoImg) return;
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, crestH);

  const cy = Math.round(crestH * 0.52);
  const iw = brandLogoImg.naturalWidth || brandLogoImg.width || 1;
  const ih = brandLogoImg.naturalHeight || brandLogoImg.height || 1;
  const maxW = 200;
  const maxH = crestH - 20;
  const s = Math.min(1, maxW / iw, maxH / ih);
  const lw = iw * s;
  const lh = ih * s;

  // Flanking editorial hairlines framing the crest logo
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 1.5;
  const gap = 16;
  const lineEndL = Math.max(48, Math.round(width / 2 - lw / 2 - gap));
  const lineStartR = Math.min(width - 48, Math.round(width / 2 + lw / 2 + gap));
  if (lineEndL > 38) {
    ctx.beginPath();
    ctx.moveTo(34, cy);
    ctx.lineTo(lineEndL, cy);
    ctx.stroke();
  }
  if (width - 34 > lineStartR) {
    ctx.beginPath();
    ctx.moveTo(lineStartR, cy);
    ctx.lineTo(width - 34, cy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(brandLogoImg, width / 2 - lw / 2, cy - lh / 2, lw, lh);
  ctx.restore();
}

function drawCornerSeal(ctx, width, yOffset, baseH, layoutId, bg, ink) {
  if (!config.brandEnabled || !brandLogoImg) return;
  if (resolveBrandPlacement(layoutId, 'thermal') !== 'corner') return;
  const anchor = THERMAL_CORNER_ANCHORS[layoutId] || { dx: 64, dy: 72 };
  const radius = 38;
  const cx = width - anchor.dx;
  const cy = yOffset + baseH - anchor.dy;
  drawLogoMedallion(ctx, brandLogoImg, cx, cy, radius, {
    paper: bg === '#1e293b' ? '#f8fafc' : '#ffffff',
    ring: '#111111',
    lineWidth: 2.2,
    shadow: false
  });
}

// Compact bottom tagline strip (never duplicates Event Name or Event Date—those live inside layouts)
function brandBandInfo(layoutId) {
  if (!config.brandEnabled) return { height: 0 };
  const msg = (config.printMessage || '').trim();
  const logoAtBottom = !!brandLogoImg && resolveBrandPlacement(layoutId, 'thermal') === 'bottom';
  if (!logoAtBottom && !msg) return { height: 0 };

  let h = 14;
  let logoW = 0, logoH = 0;
  if (logoAtBottom) {
    const scale = Math.max(30, Math.min(300, Number(config.brandLogoScale) || 100)) / 100;
    // never wider than the paper (576 dots for 80 mm, 384 for 58 mm), so cap width at 540
    const s = Math.min(240 * scale / brandLogoImg.width, 48 * scale / brandLogoImg.height, 540 / brandLogoImg.width);
    logoW = brandLogoImg.width * s;
    logoH = brandLogoImg.height * s;
    h += logoH + (msg ? 10 : 8);
  }
  if (msg) h += 30;
  h += 10;
  return { height: Math.ceil(h), logoW, logoH, logoAtBottom, msg };
}

function drawBrandBand(ctx, width, y0, band, bg, ink) {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, y0, width, band.height);
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(40, y0 + 6);
  ctx.lineTo(width - 40, y0 + 6);
  ctx.stroke();
  ctx.globalAlpha = 1;

  let y = y0 + 16;
  if (brandLogoImg && band.logoAtBottom && band.logoW) {
    ctx.drawImage(brandLogoImg, (width - band.logoW) / 2, y, band.logoW, band.logoH);
    y += band.logoH + 10;
  }
  if (band.msg) {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    let size = 18;
    ctx.font = `italic 400 ${size}px 'Playfair Display', serif`;
    while (ctx.measureText(band.msg).width > width - 64 && size > 12) {
      size -= 1;
      ctx.font = `italic 400 ${size}px 'Playfair Display', serif`;
    }
    ctx.fillText(band.msg, width / 2, y + 18);
  }
  ctx.restore();
}

function drawSmartBrand4R(ctx, canvas, template, t) {
  if (!config.brandEnabled) return;
  const W = canvas.width;
  const H = canvas.height;
  const hasLogo = !!brandLogoImg;
  const msg = (config.printMessage || '').trim();
  const placement = resolveBrandPlacement(template && template.id, '4r');
  const ringCol = (t && t.accent) || '#111111';
  const paperCol = (t && t.paper && t.paper !== '#0a0a0a' && t.paper !== '#141414') ? '#ffffff' : '#fffdf6';

  if (hasLogo) {
    if (template && template.doubleStrip) {
      const halfW = Math.round(W / 2);
      if (placement === 'crest') {
        drawLogoMedallion(ctx, brandLogoImg, halfW / 2, 74, 46, { paper: paperCol, ring: ringCol, lineWidth: 3, shadow: true });
        drawLogoMedallion(ctx, brandLogoImg, halfW + halfW / 2, 74, 46, { paper: paperCol, ring: ringCol, lineWidth: 3, shadow: true });
      } else if (placement === 'bottom') {
        drawLogoMedallion(ctx, brandLogoImg, halfW / 2, H - 74, 44, { paper: paperCol, ring: ringCol, lineWidth: 3, shadow: true });
        drawLogoMedallion(ctx, brandLogoImg, halfW + halfW / 2, H - 74, 44, { paper: paperCol, ring: ringCol, lineWidth: 3, shadow: true });
      } else {
        drawLogoMedallion(ctx, brandLogoImg, halfW - 72, H - 76, 46, { paper: paperCol, ring: ringCol, lineWidth: 3, shadow: true });
        drawLogoMedallion(ctx, brandLogoImg, W - 72, H - 76, 46, { paper: paperCol, ring: ringCol, lineWidth: 3, shadow: true });
      }
    } else if (placement === 'crest') {
      const r = W > H ? 58 : 64;
      drawLogoMedallion(ctx, brandLogoImg, W / 2, r + 24, r, { paper: paperCol, ring: ringCol, lineWidth: 3.5, shadow: true });
    } else if (placement === 'bottom') {
      const r = W > H ? 54 : 58;
      drawLogoMedallion(ctx, brandLogoImg, W / 2, H - r - 26, r, { paper: paperCol, ring: ringCol, lineWidth: 3.5, shadow: true });
    } else {
      const r = W > H ? 62 : 68;
      drawLogoMedallion(ctx, brandLogoImg, W - r - 38, H - r - 34, r, { paper: paperCol, ring: ringCol, lineWidth: 3.5, shadow: true });
    }
  }

  // Non-fullBleed templates (a..g) already render text.note natively at y=1700; only render for fullBleed when msg is set
  if (msg && template && template.fullBleed && !template.doubleStrip) {
    ctx.save();
    let size = 30;
    ctx.font = `italic 600 ${size}px 'Playfair Display', serif`;
    const maxW = (hasLogo && placement === 'bottom') ? W - 360 : (hasLogo && placement === 'corner' ? W - 260 : W - 140);
    while (ctx.measureText(msg).width > maxW && size > 18) {
      size -= 1;
      ctx.font = `italic 600 ${size}px 'Playfair Display', serif`;
    }
    const textW = ctx.measureText(msg).width;
    const xPos = (hasLogo && placement === 'corner') ? Math.max(textW / 2 + 48, (W - 180) / 2) : W / 2;
    const yPos = H - 38;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(xPos - textW / 2 - 22, yPos - size - 4, textW + 44, size + 16, 18);
    else ctx.rect(xPos - textW / 2 - 22, yPos - size - 4, textW + 44, size + 16);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(msg, xPos, yPos);
    ctx.restore();
  }
}

/* ---------- shared drawing helpers ---------- */

function drawImageCover(ctx, img, x, y, w, h) {
  if (!img) {
    if (thumbMode) {
      drawThumbSlot(ctx, x, y, w, h);
      return;
    }
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#64748b";
    ctx.font = "14px 'Space Grotesk', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("[ PHOTO ]", x + w / 2, y + h / 2);
    return;
  }

  const imgWidth = img.naturalWidth || img.width;
  const imgHeight = img.naturalHeight || img.height;
  const targetAspect = w / h;
  const imgAspect = imgWidth / imgHeight;

  let sWidth = imgWidth;
  let sHeight = imgHeight;
  let sx = 0;
  let sy = 0;

  if (imgAspect > targetAspect) {
    sWidth = imgHeight * targetAspect;
    sx = (imgWidth - sWidth) / 2;
  } else {
    sHeight = imgWidth / targetAspect;
    sy = (imgHeight - sHeight) / 2;
  }

  ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
}

function drawPhotoWithFrame(ctx, img, x, y, w, h) {
  ctx.save();
  if (frameBorderStyle === 'polaroid') {
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,0.15)";
    ctx.shadowBlur = 8;
    ctx.fillRect(x - 8, y - 8, w + 16, h + 24);
    ctx.shadowBlur = 0;
  } else if (frameBorderStyle === 'rounded') {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 6, w + 12, h + 12, 10);
    ctx.fill();
  } else if (frameBorderStyle === 'double') {
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 6, y - 6, w + 12, h + 12);
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
  } else if (frameBorderStyle === 'jagged') {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
  } else if (frameBorderStyle === 'shadow') {
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(x - 4, y - 2, w + 12, h + 12);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
  } else if (frameBorderStyle === 'stamp') {
    ctx.strokeStyle = "#000000";
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(x - 6, y - 6, w + 12, h + 12);
    ctx.setLineDash([]);
  } else if (frameBorderStyle === 'vintage') {
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(x - 8, y - 8, w + 16, h + 24);
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 8, y - 8, w + 16, h + 24);
  } else if (frameBorderStyle === 'dark') {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
  } else if (frameBorderStyle === 'film') {
    ctx.fillStyle = "#000000";
    ctx.fillRect(x - 12, y - 8, w + 24, h + 16);
    ctx.fillStyle = "#ffffff";
    for (let fy = y; fy < y + h; fy += 16) {
      ctx.fillRect(x - 9, fy, 4, 8);
      ctx.fillRect(x + w + 5, fy, 4, 8);
    }
  }

  drawImageCover(ctx, img, x, y, w, h);
  ctx.restore();
}

function sparkle(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 === 0 ? r : r * 0.28;
    const a = -Math.PI / 2 + i * Math.PI / 4;
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function heartShape(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.35);
  ctx.bezierCurveTo(cx - s * 0.9, cy - s * 0.2, cx - s * 0.45, cy - s * 0.85, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.45, cy - s * 0.85, cx + s * 0.9, cy - s * 0.2, cx, cy + s * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function starburstPath(ctx, cx, cy, outer, inner, points, rot) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (Math.PI * i) / points;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function squiggle(ctx, x, y, w, amp, color, lw) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  const step = 16;
  for (let i = 0; i * step < w; i++) {
    const sx = x + i * step;
    ctx.quadraticCurveTo(sx + step / 2, y + (i % 2 === 0 ? -amp : amp), sx + step, y);
  }
  ctx.stroke();
  ctx.restore();
}

function washiTape(ctx, cx, cy, w, h, angle, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = "#ffffff";
  for (let i = -w / 2 + 6; i < w / 2; i += 14) ctx.fillRect(i, -h / 2, 5, h);
  ctx.restore();
}

// Elegant cursive title that auto-shrinks to fit and is thickened a touch so the
// thin strokes survive thermal printing
function cursiveTitle(ctx, text, cx, baseline, size, maxWidth) {
  ctx.save();
  let s = size;
  ctx.font = `${s}px 'Alex Brush', cursive`;
  while (ctx.measureText(text).width > maxWidth && s > 28) {
    s -= 2;
    ctx.font = `${s}px 'Alex Brush', cursive`;
  }
  ctx.textAlign = "center";
  ctx.fillText(text, cx, baseline);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.2, s / 45);
  ctx.strokeText(text, cx, baseline);
  ctx.restore();
}

/* ---------- receipt header / footer (shared by Receiptify) ---------- */

function renderReceiptHeaderFooter(ctx, width) {
  const baseline = 76;
  cursiveTitle(ctx, config.receiptHeaderTitle, width / 2, baseline, Math.round(config.customHeaderSize * 2.5), width - 80);

  let y = baseline + 30;
  ctx.textAlign = "center";
  ctx.font = `14px 'Courier Prime', monospace`;
  ctx.fillText(config.receiptHeaderSub, width / 2, y);
  y += 20;
  ctx.fillText(evDateText(evDateObj().toDateString()).toUpperCase(), width / 2, y);

  y += 22;
  ctx.beginPath();
  ctx.setLineDash([6, 6]);
  ctx.moveTo(30, y);
  ctx.lineTo(width - 30, y);
  ctx.stroke();
  ctx.setLineDash([]);
  return y + 28;
}

function renderReceiptFooter(ctx, width, startY) {
  let y = startY + 15;
  ctx.font = `${config.customFooterSize}px 'Courier Prime', monospace`;
  ctx.textAlign = "center";
  const lines = config.receiptFooterText.split('\n');
  lines.forEach(line => {
    ctx.fillText(line, width / 2, y);
    y += 20;
  });

  y += 30;
  ctx.font = "52px 'Libre Barcode 128', cursive";
  ctx.fillText("1234567890", width / 2, y);
}

/* ---------- 1. Receiptify (2 photos) ---------- */
function renderReceiptTemplate(ctx, width) {
  let y = renderReceiptHeaderFooter(ctx, width);
  const pWidth = width - 80;
  const pHeight = 370;

  for (let i = 0; i < 2; i++) {
    drawPhotoWithFrame(ctx, capturedPhotos[i], 40, y, pWidth, pHeight);
    y += pHeight + 45;
  }
  renderReceiptFooter(ctx, width, y - 25);
}

/* ---------- 2. Newspaper — Photoplace News (3 photos) ---------- */
function wrapTextLines(ctx, text, maxW) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const test = cur ? cur + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = words[i];
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function renderNewspaperTemplate(ctx, width) {
  const paper = '#EFECE7', ink = '#242321', boxGray = '#6E6E6E';
  const serif = "'Playfair Display', serif";
  const sans = "'Space Grotesk', sans-serif";
  const L = 28, R = width - 28, innerW = R - L;
  const wText = (k, fb) => (typeof word4r === 'function' ? word4r(k, fb) : fb);

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, 1100);
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;

  // Top double rule
  ctx.fillRect(L, 24, innerW, 4);
  ctx.fillRect(L, 32, innerW, 1.5);

  // Banner title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let mast = String(wText('rNewsMasthead', 'MEMORY TAB NEWS') || 'MEMORY TAB NEWS').toUpperCase();
  let ms = 48;
  ctx.font = `900 ${ms}px ${serif}`;
  while (ctx.measureText(mast).width > innerW && ms > 24) { ms -= 2; ctx.font = `900 ${ms}px ${serif}`; }
  ctx.fillText(mast, width / 2, 82);

  // Sub-header bar with flanking asterisks
  ctx.fillRect(L, 96, innerW, 1.5);
  ctx.font = `600 11.5px ${serif}`;
  ctx.textAlign = 'left';
  ctx.fillText(String(wText('rNewsEdition', 'NEWSPAPER EDITION') || '').toUpperCase(), L + 4, 118);
  ctx.textAlign = 'center';
  ctx.fillText('✳', L + innerW * 0.30, 120);
  ctx.fillText(String(wText('rNewsPublisher', 'MEMORY TAB STUDIO') || '').toUpperCase(), width / 2, 118);
  ctx.fillText('✳', L + innerW * 0.72, 120);
  ctx.textAlign = 'right';
  ctx.fillText(String(wText('rNewsYear', '2026') || '').toUpperCase(), R - 4, 118);
  ctx.fillRect(L, 130, innerW, 2);

  // Photo grid: 1 tall portrait left + 2 horizontal stacked right
  const gridY = 148, gridH = 428, gap = 12;
  const leftW = Math.round(innerW * 0.505);
  const rightW = innerW - leftW - gap;
  const rightH = Math.round((gridH - gap) / 2);
  const useOverride = (typeof config !== 'undefined' && config.frameOverride && config.frameOverride !== 'auto');

  const drawSlot = (img, x, y, w, h) => {
    if (useOverride) {
      drawPhotoWithFrame(ctx, img, x, y, w, h);
    } else {
      drawImageCover(ctx, img, x, y, w, h);
    }
  };
  drawSlot(capturedPhotos[0], L, gridY, leftW, gridH);
  drawSlot(capturedPhotos[1], L + leftW + gap, gridY, rightW, rightH);
  drawSlot(capturedPhotos[2], L + leftW + gap, gridY + rightH + gap, rightW, gridH - rightH - gap);

  // Bold headline + right-aligned subhead
  const headY = gridY + gridH + 58;
  const headline = String(wText('rNewsHeadline', 'BY THE BESTIES') || '').toUpperCase();
  let hs = 54;
  ctx.font = `900 ${hs}px ${serif}`;
  while (ctx.measureText(headline).width > innerW && hs > 26) { hs -= 2; ctx.font = `900 ${hs}px ${serif}`; }
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.fillText(headline, width / 2, headY);

  ctx.textAlign = 'right';
  ctx.font = `700 17px ${serif}`;
  ctx.fillText(String(wText('rNewsSubhead', 'UNFILTERED EDITION') || '').toUpperCase(), R, headY + 26);

  // Double horizontal divider
  ctx.fillRect(L, headY + 40, innerW, 2.5);
  ctx.fillRect(L, headY + 47, innerW, 1.5);

  // 2-Column Editorial Bottom: Left story paragraph + Right gray quote callout
  const bodyY = headY + 74;
  const colGap = 20;
  const colLeftW = Math.round(innerW * 0.49);
  const colRightX = L + colLeftW + colGap;
  const colRightW = innerW - colLeftW - colGap;

  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  ctx.font = `400 15.5px ${serif}`;
  const storyLines = wrapTextLines(ctx, wText('rNewsStory', DEFAULT_4R_WORDS.rNewsStory), colLeftW);
  storyLines.slice(0, 11).forEach((ln, idx) => {
    ctx.fillText(ln, L, bodyY + idx * 23);
  });

  // Gray quote box on right
  const boxTop = bodyY - 10;
  const boxH = 228;
  ctx.fillStyle = boxGray;
  ctx.fillRect(colRightX, boxTop, colRightW, boxH);

  ctx.fillStyle = '#ffffff';
  const quoteLines = String(wText('rNewsQuote', DEFAULT_4R_WORDS.rNewsQuote) || '').split(/\r?\n/);
  let qy = boxTop + 34;
  quoteLines.forEach((rawLine, idx) => {
    ctx.font = idx === 0 ? `500 15px ${serif}` : `400 14.5px ${serif}`;
    const wrapped = wrapTextLines(ctx, rawLine, colRightW - 28);
    wrapped.forEach(wl => {
      if (qy < boxTop + boxH - 12) {
        ctx.fillText(wl, colRightX + 14, qy);
        qy += 22;
      }
    });
    if (idx === 0) qy += 10;
  });

  // Bottom double rule + footer
  ctx.fillStyle = ink;
  ctx.fillRect(L, 1026, innerW, 4);
  ctx.fillRect(L, 1034, innerW, 1.5);
  ctx.font = `700 12.5px ${sans}`;
  ctx.textAlign = 'left';
  ctx.fillText(String(wText('rNewsPublisher', 'MEMORY TAB STUDIO') || '').toUpperCase(), L, 1064);
  ctx.textAlign = 'right';
  ctx.fillText(String(wText('rNewsPage', 'PAGE 01') || '').toUpperCase(), R, 1064);
}

/* ---------- 3. Life in Grid (6 photos) ---------- */
function renderGridTemplate(ctx, width) {
  const paper = '#F3F3F3', ink = '#191919';
  const sans = "'Montserrat', 'Space Grotesk', sans-serif";
  const wText = (k, fb) => (typeof word4r === 'function' ? word4r(k, fb) : fb);

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, 1100);
  ctx.fillStyle = ink;

  // Header: "Life in" (clean sans) + "grid" (slanted Alex Brush script)
  const lead = String(wText('gridLead', 'Life in') || '');
  const script = String(wText('gridScript', 'grid') || '');
  const yHead = 84;
  ctx.font = `400 34px ${sans}`;
  const leadW = lead ? ctx.measureText(lead + ' ').width : 0;
  ctx.font = `400 62px 'Alex Brush', cursive`;
  const scriptW = ctx.measureText(script).width;
  const startX = (width - (leadW + scriptW)) / 2;

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  if (lead) {
    ctx.font = `400 34px ${sans}`;
    ctx.fillText(lead, startX, yHead);
  }
  ctx.font = `400 62px 'Alex Brush', cursive`;
  ctx.fillText(script, startX + leadW, yHead + 2);

  // 2x3 grid with crisp thin dashed edges matching reference
  const startY = 132;
  const gW = 220, gH = 256, gapX = 24, gapY = 26;
  const marginX = Math.round((width - (gW * 2 + gapX)) / 2);
  const useOverride = (typeof config !== 'undefined' && config.frameOverride && config.frameOverride !== 'auto');

  for (let i = 0; i < 6; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2;
    const px = marginX + col * (gW + gapX);
    const py = startY + row * (gH + gapY);
    if (useOverride) {
      drawPhotoWithFrame(ctx, capturedPhotos[i], px, py, gW, gH);
    } else {
      drawImageCover(ctx, capturedPhotos[i], px, py, gW, gH);
      ctx.save();
      ctx.strokeStyle = '#2A2A2A';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      // Crisp dashed borders along top, left, and bottom edges
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + gW, py);
      ctx.moveTo(px, py);
      ctx.lineTo(px, py + gH);
      ctx.moveTo(px, py + gH);
      ctx.lineTo(px + gW, py + gH);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Footer
  ctx.fillStyle = ink;
  ctx.font = `600 17px ${sans}`;
  ctx.textAlign = 'left';
  ctx.fillText(String(wText('gridBrand', 'MEMORY TAB') || '').toUpperCase(), marginX, 1052);
  ctx.textAlign = 'right';
  const dateStr = String(wText('gridDate', '2026') || '').trim() || evDateText(evDateObj().toLocaleDateString());
  ctx.fillText(dateStr.toUpperCase(), width - marginX, 1052);
}

/* ---------- 4. Classic Booth (4 photos) ---------- */
function renderClassicTemplate(ctx, width) {
  let y = 52;
  ctx.textAlign = "center";
  ctx.font = "bold 34px 'Courier Prime', monospace";
  ctx.fillText("PHOTO BOOTH", width / 2, y);
  y += 22;
  ctx.font = "14px 'Courier Prime', monospace";
  ctx.fillText(`${evDateText(evDateObj().toDateString()).toUpperCase()}  •  ${evName()}`, width / 2, y);
  y += 28;

  const pW = width - 80, pH = 215;
  for (let i = 0; i < 4; i++) {
    drawPhotoWithFrame(ctx, capturedPhotos[i], 40, y, pW, pH);
    y += pH + 22;
  }
  y += 14;
  ctx.font = "28px 'Pacifico', cursive";
  ctx.fillText("smile, you're on camera!", width / 2, y + 10);
}

/* ---------- 5. Film Roll (4 photos) ---------- */
function renderFilmTemplate(ctx, width) {
  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.font = "bold 28px 'Courier Prime', monospace";
  ctx.fillText("★ ROLL NO. 24 ★", width / 2, 52);
  ctx.font = "13px 'Courier Prime', monospace";
  ctx.fillText(`${evName()}  •  ${evDateText(evDateObj().toLocaleDateString())}`, width / 2, 76);

  const fW = 300, fH = 200;
  const bandW = fW + 64;
  const bx = (width - bandW) / 2;
  let y = 120;

  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(bx, y - 14, bandW, fH + 28);

    ctx.fillStyle = "#ffffff";
    for (let hy = y - 8; hy < y + fH + 6; hy += 26) {
      ctx.beginPath();
      ctx.roundRect(bx + 9, hy, 14, 18, 3);
      ctx.roundRect(bx + bandW - 23, hy, 14, 18, 3);
      ctx.fill();
    }

    drawImageCover(ctx, capturedPhotos[i], bx + 32, y, fW, fH);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px 'Courier Prime', monospace";
    ctx.textAlign = "left";
    ctx.fillText(`▶ ${i + 1}A`, bx + 34, y + fH + 11);
    ctx.textAlign = "right";
    ctx.fillText("400", bx + bandW - 34, y + fH + 11);

    y += fH + 36;
  }

  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.font = "16px 'Courier Prime', monospace";
  ctx.fillText("DEVELOPED WITH LOVE", width / 2, 1074);
}

/* ---------- 6. Scrapbook (3 photos) ---------- */
function renderScrapbookTemplate(ctx, width) {
  ctx.fillStyle = "#f3d9c6";
  for (let y = 18; y < 1100; y += 28) {
    for (let x = ((y / 28) % 2) * 14 + 10; x < width; x += 28) {
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.fillStyle = "#3b2a3f";
  ctx.textAlign = "center";
  ctx.font = "44px 'Pacifico', cursive";
  ctx.fillText("our little memories", width / 2, 72);
  squiggle(ctx, width / 2 - 140, 94, 280, 5, "#ff7a9a", 4);

  const cards = [
    { cx: 250, cy: 285, a: -0.07, tape: "#ff9eb8", cap: "us ♥" },
    { cx: 326, cy: 590, a: 0.06, tape: "#8fd9b6", cap: "best day" },
    { cx: 250, cy: 895, a: -0.045, tape: "#ffd166", cap: "forever" }
  ];

  cards.forEach((c, i) => {
    ctx.save();
    ctx.translate(c.cx, c.cy);
    ctx.rotate(c.a);
    ctx.shadowColor = "rgba(60,40,30,0.28)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-159, -142, 318, 284);
    ctx.shadowColor = "transparent";
    drawImageCover(ctx, capturedPhotos[i], -145, -128, 290, 218);
    ctx.fillStyle = "#3b2a3f";
    ctx.font = "30px 'Pacifico', cursive";
    ctx.textAlign = "center";
    ctx.fillText(c.cap, 0, 124);
    ctx.restore();
    washiTape(ctx, c.cx + (i % 2 ? 40 : -40), c.cy - 143, 110, 30, c.a + (i % 2 ? 0.25 : -0.25), c.tape);
  });

  heartShape(ctx, 505, 215, 34, "#ff7a9a");
  sparkle(ctx, 70, 180, 22, "#ffd166");
  sparkle(ctx, 70, 440, 18, "#8fd9b6");
  heartShape(ctx, 508, 455, 28, "#ffb3c7");
  heartShape(ctx, 508, 765, 30, "#ffb3c7");
  sparkle(ctx, 70, 760, 20, "#ff9eb8");
  sparkle(ctx, 505, 1020, 22, "#ffd166");

  ctx.fillStyle = "#3b2a3f";
  ctx.textAlign = "center";
  ctx.font = "bold 14px 'Courier Prime', monospace";
  ctx.fillText(`${evName()}  •  ${evDateText(evDateObj().toLocaleDateString())}`, width / 2, 1078);
}

/* ---------- 7. Postage Stamps (4 photos) ---------- */
function drawStampPaper(ctx, x, y, w, h, bg) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = bg;
  const nx = Math.round(w / 20), ny = Math.round(h / 20);
  for (let i = 0; i < nx; i++) {
    const cx = x + (w / nx) * (i + 0.5);
    ctx.beginPath(); ctx.arc(cx, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, y + h, 7, 0, Math.PI * 2); ctx.fill();
  }
  for (let j = 0; j < ny; j++) {
    const cy = y + (h / ny) * (j + 0.5);
    ctx.beginPath(); ctx.arc(x, cy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w, cy, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function airmailBorder(ctx, width, height) {
  const t = 14;
  for (let x = -20, i = 0; x < width + 20; x += 34, i++) {
    ctx.fillStyle = i % 2 ? "#e8341c" : "#2d4a9a";
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 12, t); ctx.lineTo(x - 12, t);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, height - t); ctx.lineTo(x + 24, height - t); ctx.lineTo(x + 12, height); ctx.lineTo(x - 12, height);
    ctx.closePath(); ctx.fill();
  }
  for (let y = -20, i = 0; y < height + 20; y += 34, i++) {
    ctx.fillStyle = i % 2 ? "#e8341c" : "#2d4a9a";
    ctx.beginPath();
    ctx.moveTo(0, y); ctx.lineTo(t, y + 12); ctx.lineTo(t, y + 36); ctx.lineTo(0, y + 24);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(width - t, y + 12); ctx.lineTo(width, y); ctx.lineTo(width, y + 24); ctx.lineTo(width - t, y + 36);
    ctx.closePath(); ctx.fill();
  }
}

function renderStampsTemplate(ctx, width) {
  const bg = "#fff4dc";
  airmailBorder(ctx, width, 1100);

  ctx.textAlign = "center";
  ctx.fillStyle = "#2d4a9a";
  ctx.font = "800 44px 'Baloo 2', sans-serif";
  ctx.fillText("POSTCARD", width / 2, 78);
  ctx.fillStyle = "#e8341c";
  ctx.font = "24px 'Pacifico', cursive";
  ctx.fillText("greetings from " + evName().toLowerCase(), width / 2, 108);

  const sw = 240, sh = 360;
  const xs = [36, 300];
  const ys = [132, 516];

  for (let i = 0; i < 4; i++) {
    const x = xs[i % 2], y = ys[Math.floor(i / 2)];
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.18)";
    ctx.shadowBlur = 8;
    drawStampPaper(ctx, x, y, sw, sh, bg);
    ctx.restore();
    drawStampPaper(ctx, x, y, sw, sh, bg);

    ctx.strokeStyle = "#cbbf9f";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 12, y + 12, sw - 24, sh - 24);
    drawImageCover(ctx, capturedPhotos[i], x + 18, y + 18, sw - 36, sh - 90);

    ctx.fillStyle = "#2d4a9a";
    ctx.textAlign = "center";
    ctx.font = "800 24px 'Baloo 2', sans-serif";
    ctx.fillText("SMILE", x + sw / 2, y + sh - 40);
    ctx.fillStyle = "#e8341c";
    ctx.font = "bold 11px 'Courier Prime', monospace";
    ctx.fillText(`NO. ${i + 1}  •  1ST CLASS`, x + sw / 2, y + sh - 22);
  }

  const pmx = xs[1] + sw - 30, pmy = ys[0] + 34;
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = "#1a1a1a";
  ctx.fillStyle = "#1a1a1a";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(pmx, pmy, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(pmx, pmy, 38, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "bold 13px 'Courier Prime', monospace";
  const d = evDateObj();
  ctx.fillText(d.toLocaleString('en', { month: 'short' }).toUpperCase() + " " + d.getDate(), pmx, pmy - 2);
  ctx.fillText(String(d.getFullYear()), pmx, pmy + 14);
  ctx.restore();

  ctx.fillStyle = "#2d4a9a";
  ctx.textAlign = "center";
  ctx.font = "30px 'Pacifico', cursive";
  ctx.fillText("wish you were here!", width / 2, 962);
  ctx.fillStyle = "#e8341c";
  ctx.font = "bold 13px 'Courier Prime', monospace";
  ctx.fillText("VIA AIR MAIL  ✈", width / 2, 996);
}

/* ---------- 8. Movie Ticket (2 photos) ---------- */
function renderTicketTemplate(ctx, width) {
  const H = 1100, m = 18, bg = "#efe4d2";
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(m, m, width - 2 * m, H - 2 * m, 22);
  ctx.fill();
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.font = "800 62px 'Baloo 2', sans-serif";
  ctx.fillText("ADMIT TWO", width / 2, 108);
  ctx.font = "bold 15px 'Courier Prime', monospace";
  ctx.fillText(`★ ${evName()} CINEMA ★`, width / 2, 138);
  sparkle(ctx, 78, 92, 20, "#e8341c");
  sparkle(ctx, width - 78, 92, 20, "#e8341c");

  ctx.setLineDash([3, 7]);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(44, 162); ctx.lineTo(width - 44, 162); ctx.stroke();
  ctx.setLineDash([]);

  const pW = width - 88, pH = 305;
  let y = 190;
  for (let i = 0; i < 2; i++) {
    drawImageCover(ctx, capturedPhotos[i], 44, y, pW, pH);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#000000";
    ctx.strokeRect(44, y, pW, pH);
    ctx.fillStyle = "#e8341c";
    ctx.beginPath(); ctx.roundRect(54, y + 10, 92, 28, 6); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px 'Courier Prime', monospace";
    ctx.textAlign = "center";
    ctx.fillText(`SCENE ${i + 1}`, 100, y + 29);
    y += pH + 28;
  }

  const perfY = 868;
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#000000";
  ctx.beginPath(); ctx.moveTo(m + 24, perfY); ctx.lineTo(width - m - 24, perfY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(m, perfY, 22, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(width - m, perfY, 22, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(m, perfY, 22, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(width - m, perfY, 22, Math.PI / 2, Math.PI * 1.5); ctx.stroke();

  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.font = "800 30px 'Baloo 2', sans-serif";
  ctx.fillText("ROW 7  ·  SEAT 12", width / 2, 928);
  ctx.font = "bold 14px 'Courier Prime', monospace";
  ctx.fillText(`NOW SHOWING: YOU & ME  •  ${evDateText(evDateObj().toLocaleDateString())}`, width / 2, 956);
  ctx.font = "56px 'Libre Barcode 128', cursive";
  ctx.fillText("0000123456", width / 2, 1034);
}

/* ---------- 9. Comic Strip (3 photos) ---------- */
function comicPanel(ctx, img, x, y, w, h) {
  ctx.fillStyle = "#000000";
  ctx.fillRect(x + 7, y + 7, w, h);
  drawImageCover(ctx, img, x, y, w, h);
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 6;
  ctx.strokeRect(x, y, w, h);
}

function comicBurst(ctx, cx, cy, text, color) {
  starburstPath(ctx, cx, cy, 66, 44, 12, 0.2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#000000";
  ctx.stroke();
  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.font = "800 28px 'Baloo 2', sans-serif";
  ctx.fillText(text, cx, cy + 10);
}

function renderComicTemplate(ctx, width) {
  const H = 1100;
  ctx.fillStyle = "#ffc9bd";
  for (let row = 0, y = 8; y < H; y += 16, row++) {
    for (let x = (row % 2) * 8; x < width; x += 16) {
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.fillStyle = "#000000";
  ctx.beginPath(); ctx.roundRect(36, 32, 516, 86, 12); ctx.fill();
  ctx.fillStyle = "#ffd93d";
  ctx.beginPath(); ctx.roundRect(30, 26, 516, 86, 12); ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#000000";
  ctx.stroke();
  ctx.fillStyle = "#e8341c";
  ctx.textAlign = "center";
  ctx.font = "800 34px 'Baloo 2', sans-serif";
  ctx.fillText("AMAZING PHOTO STORY!", width / 2, 84);

  comicPanel(ctx, capturedPhotos[0], 30, 146, 370, 275);
  comicPanel(ctx, capturedPhotos[1], 176, 452, 370, 275);
  comicPanel(ctx, capturedPhotos[2], 30, 758, 516, 285);

  comicBurst(ctx, 396, 160, "POW!", "#ffd93d");
  comicBurst(ctx, 196, 468, "WOW!", "#8fe3c0");

  const bx = 56, by = 780, bw = 220, bh = 64;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 22); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bx + 40, by + bh - 2); ctx.lineTo(bx + 30, by + bh + 26); ctx.lineTo(bx + 76, by + bh - 2);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#000000";
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 22); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx + 40, by + bh); ctx.lineTo(bx + 30, by + bh + 26); ctx.lineTo(bx + 76, by + bh);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(bx + 41, by + bh - 4, 34, 8);
  ctx.fillStyle = "#000000";
  ctx.font = "800 24px 'Baloo 2', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Best day ever!", bx + bw / 2, by + 42);

  ctx.fillStyle = "#000000";
  ctx.textAlign = "right";
  ctx.font = "bold italic 17px 'Courier Prime', monospace";
  ctx.fillText("TO BE CONTINUED...", width - 34, 1078);
  ctx.textAlign = "left";
  ctx.font = "bold 13px 'Courier Prime', monospace";
  ctx.fillText(evName().toUpperCase(), 34, 1078);
}

/* ---------- 10. Memory Note (1 photo + handwriting lines) ---------- */
function dashedRule(ctx, x1, x2, y) {
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function renderMemoryNoteTemplate(ctx, width) {
  cursiveTitle(ctx, "Memory Tab", width / 2, 120, 96, width - 100);

  const px = 40, pw = width - 80;
  drawImageCover(ctx, capturedPhotos[0], px, 168, pw, pw);

  const labelFont = "bold 21px 'Space Grotesk', sans-serif";
  ctx.textAlign = "left";
  ctx.font = labelFont;
  if ('letterSpacing' in ctx) ctx.letterSpacing = "3px";

  dashedRule(ctx, px, width - px, 722);
  ctx.fillText("DATE:", px, 784);
  ctx.fillText("LOCATION:", px, 856);
  dashedRule(ctx, px, width - px, 900);
  ctx.fillText("WITH:", px, 962);

  if ('letterSpacing' in ctx) ctx.letterSpacing = "0px";
  ctx.textAlign = "center";
  ctx.font = "14px 'Courier Prime', monospace";
  ctx.fillText("Keep the receipt. Hold the memory.", width / 2, 1050);
}

/* ---------- 11. Cash Receipt (1 photo, torn paper, line items) ---------- */
function prand(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function dottedRow(ctx, x1, x2, y) {
  for (let x = x1; x <= x2; x += 15) {
    ctx.beginPath();
    ctx.arc(x, y, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function tornEdge(ctx, width, y, seed) {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x <= width; x += 7) {
    ctx.lineTo(x, y + (prand(x + seed) - 0.5) * 7);
  }
  ctx.stroke();
  ctx.restore();
}

function renderCashReceiptTemplate(ctx, width) {
  const serif = "'Playfair Display', serif";
  const H = 1100, L = 46, R = width - 46;
  tornEdge(ctx, width, 16, 1);
  tornEdge(ctx, width, H - 16, 7);

  // header with a struck-through word:  ~~LOST~~ & FOUND
  ctx.textAlign = "left";
  ctx.font = `600 46px ${serif}`;
  const w1 = ctx.measureText("LOST").width;
  const w2 = ctx.measureText(" & FOUND").width;
  const sx = (width - (w1 + w2)) / 2, by = 96;
  ctx.fillText("LOST", sx, by);
  ctx.fillText(" & FOUND", sx + w1, by);
  ctx.fillRect(sx - 4, by - 17, w1 + 8, 4);

  dottedRow(ctx, L, R, 126);
  ctx.textAlign = "center";
  ctx.font = `500 22px ${serif}`;
  ctx.fillText("MEMORY RECEIPT", width / 2, 166);
  dottedRow(ctx, L, R, 194);

  drawImageCover(ctx, capturedPhotos[0], L, 214, R - L, 470);

  dottedRow(ctx, L, R, 712);
  ctx.font = `500 18px ${serif}`;
  ctx.textAlign = "left";  ctx.fillText("Description", L, 748);
  ctx.textAlign = "right"; ctx.fillText("Price", R, 748);
  ctx.textAlign = "left";  ctx.fillText("Our best moment", L, 774);
  ctx.textAlign = "right"; ctx.fillText("$0", R, 774);
  dottedRow(ctx, L, R, 800);

  ctx.textAlign = "left";  ctx.fillText("Total", L, 836);
  ctx.textAlign = "right"; ctx.fillText("$0.00", R, 836);
  ctx.textAlign = "left";  ctx.fillText("Cash", L, 862);
  ctx.textAlign = "right"; ctx.fillText("$0", R, 862);
  ctx.textAlign = "left";  ctx.fillText("Change", L, 888);
  ctx.textAlign = "right"; ctx.fillText("$0", R, 888);
  dottedRow(ctx, L, R, 916);

  ctx.textAlign = "center";
  ctx.font = `400 22px ${serif}`;
  ctx.fillText("Made with love,", width / 2, 958);
  ctx.fillText("just for you ♡", width / 2, 986);

  ctx.font = "54px 'Libre Barcode 128', cursive";
  const d = evDateObj();
  ctx.fillText(String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + "042", width / 2, 1038);
  ctx.font = "13px 'Courier Prime', monospace";
  ctx.fillText(evName().toUpperCase(), width / 2, 1066);
}

/* ---------- 12. Admit One (1 photo, bold minimalist ticket) ---------- */
function ticketPerforation(ctx, x1, x2, y) {
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1 + 24, y);
  ctx.lineTo(x2 - 24, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x1, y, 20, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x2, y, 20, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x1, y, 20, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x2, y, 20, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
}

function drawBarcodeBars(ctx, x, y, w, h, seed) {
  let cx = x, k = 0;
  while (cx < x + w) {
    const bw = 2 + Math.floor(prand(seed + k) * 5);
    ctx.fillRect(cx, y, Math.min(bw, x + w - cx), h);
    cx += bw + 2 + Math.floor(prand(seed + k + 99) * 4);
    k++;
  }
}

function renderAdmitOneTemplate(ctx, width) {
  const m = 22, H = 1100, L = 52;
  const sans = "'Space Grotesk', sans-serif";

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(m, m, width - 2 * m, H - 2 * m, 18);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = `700 50px ${sans}`;
  ctx.fillText("admit one", L, 104);
  ctx.fillRect(L, 114, ctx.measureText("admit one").width, 5);
  ctx.font = `700 40px ${sans}`;
  ctx.fillText("general", L, 168);
  ctx.fillText("admission", L, 208);
  ctx.font = `500 18px ${sans}`;
  ctx.fillText("photo booth session  •  no. 01", L, 258);

  ticketPerforation(ctx, m, width - m, 292);

  ctx.font = `700 104px ${sans}`;
  ctx.fillText("say", L - 4, 392);
  ctx.fillText("cheese", L - 4, 486);

  drawImageCover(ctx, capturedPhotos[0], L, 512, width - 2 * L, 354);

  ticketPerforation(ctx, m, width - m, 894);

  drawBarcodeBars(ctx, L, 918, width - 2 * L, 88, 5);
  ctx.textAlign = "center";
  ctx.font = "500 16px 'Courier Prime', monospace";
  ctx.fillText("0 4 8 1 7 2 0 2 6 5", width / 2, 1034);
  ctx.font = "500 13px 'Courier Prime', monospace";
  ctx.fillText(`NO. 000123  •  ${evDateText(evDateObj().toLocaleDateString())}`, width / 2, 1058);
}

/* ---------- 13. One Way Ticket (3 photos, three stacked tickets) ---------- */
function renderOneWayTemplate(ctx, width) {
  const tw = 516, th = 300, x0 = 30;
  const ys = [44, 380, 716];
  const tilt = [-0.012, 0.01, -0.008];
  const sans = "'Space Grotesk', sans-serif";
  const serif = "'Playfair Display', serif";
  const d = evDateObj();
  const day = d.toLocaleDateString('en', { weekday: 'long' }).toUpperCase();
  const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' }).replace(/\//g, '/');

  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(x0 + tw / 2, ys[i] + th / 2);
    ctx.rotate(tilt[i]);
    ctx.translate(-tw / 2, -th / 2);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, tw, th);
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(0, 0, tw, th);
    ctx.fillStyle = "#000000";

    ctx.textAlign = "left";
    ctx.font = `600 21px ${sans}`;
    ctx.fillText("ONE WAY TICKET", 14, 32);
    drawImageCover(ctx, capturedPhotos[i], 14, 46, 228, 240);

    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(254, 0); ctx.lineTo(254, th); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(448, 0); ctx.lineTo(448, th); ctx.stroke();

    ctx.font = `italic 400 28px ${serif}`;
    ctx.fillText("back", 268, 50);
    ctx.textAlign = "right";
    ctx.fillText("to the", 436, 44);
    ctx.fillText("good times", 436, 76);

    const rows = [
      ["ADMISSION", "$ 0", 214],
      [day, date, 242],
      ["PHOTO", `${i + 1} OF 3`, 270]
    ];
    ctx.font = `500 14px ${sans}`;
    rows.forEach(([a, b, ry]) => {
      ctx.textAlign = "left";
      ctx.fillText(a, 268, ry);
      ctx.textAlign = "right";
      ctx.fillText(b, 436, ry);
      const aw = ctx.measureText(a).width, bw = ctx.measureText(b).width;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(268 + aw + 8, ry - 3);
      ctx.lineTo(436 - bw - 8, ry - 3);
      ctx.stroke();
    });

    ctx.save();
    ctx.translate(456, 14);
    ctx.rotate(Math.PI / 2);
    ctx.textAlign = "left";
    ctx.font = `500 14px ${sans}`;
    ctx.fillText("9324891000034", 0, 0);
    ctx.restore();

    let by = 12, k = 0;
    while (by < 286) {
      const bh = 1 + Math.floor(prand(i * 100 + k) * 5);
      ctx.fillRect(474, by, 32, bh);
      by += bh + 1 + Math.floor(prand(i * 100 + k + 50) * 4);
      k++;
    }
    ctx.restore();
  }

  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.font = "bold 13px 'Courier Prime', monospace";
  ctx.fillText(`ONE WAY  •  ${evName().toUpperCase()}`, width / 2, 1066);
}

/* ---------- 14. Digicam (1 photo on a compact camera's screen, bear on top) ---------- */
function drawBear(ctx, bx, by) {
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#000000";
  const body = "#d4d4d4", light = "#f4f4f4";
  const ell = (cx, cy, rx, ry, rot, fill) => {
    ctx.fillStyle = fill || body;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  ell(bx - 27, by - 8, 20, 14);              // feet
  ell(bx + 27, by - 8, 20, 14);
  ell(bx, by - 44, 36, 36);                  // body
  ell(bx, by - 40, 20, 22, 0, light);        // belly
  ell(bx - 40, by - 54, 12, 21, -0.5);       // arms
  ell(bx + 40, by - 54, 12, 21, 0.5);
  ell(bx - 30, by - 124, 14, 14);            // ears
  ell(bx + 30, by - 124, 14, 14);
  ell(bx - 30, by - 124, 7, 7, 0, light);
  ell(bx + 30, by - 124, 7, 7, 0, light);
  ell(bx, by - 98, 37, 33);                  // head
  ell(bx, by - 88, 16, 12, 0, light);        // muzzle
  ctx.fillStyle = "#000000";
  ctx.beginPath(); ctx.ellipse(bx, by - 93, 6, 4, 0, 0, Math.PI * 2); ctx.fill();            // nose
  ctx.beginPath(); ctx.arc(bx - 14, by - 105, 3.6, 0, Math.PI * 2); ctx.fill();               // eyes
  ctx.beginPath(); ctx.arc(bx + 14, by - 105, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(bx, by - 86, 6, 0.25, Math.PI - 0.25); ctx.stroke();               // smile
  ctx.restore();
}

function renderDigicamTemplate(ctx, width) {
  ctx.textAlign = "left";
  ctx.font = "bold 15px 'Space Grotesk', sans-serif";
  ctx.fillText((config.receiptHeaderTitle || '').toUpperCase(), 40, 40);
  ctx.font = "12px 'Space Grotesk', sans-serif";
  ctx.fillText("RECEIPT PHOTOBOOTH", 40, 58);
  ctx.textAlign = "right";
  ctx.font = "14px 'Courier Prime', monospace";
  ctx.fillText(evDateText(evDateObj().toLocaleDateString()), width - 40, 40);

  const cx = 60, cy = 200, cw = 456, ch = 820;

  // camera body
  ctx.fillStyle = "#f1f1f1";
  ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 44); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = "#000000"; ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(cx + 10, cy + 10, cw - 20, ch - 20, 36); ctx.stroke();

  // top controls: zoom slider, shutter button, mode dial
  ctx.lineWidth = 3;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.roundRect(cx + 40, cy + 46, 112, 28, 14); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(cx + 60 + i * 16, cy + 54); ctx.lineTo(cx + 60 + i * 16, cy + 66); ctx.stroke(); }
  ctx.lineWidth = 3;
  ctx.fillStyle = "#dcdcdc";
  ctx.beginPath(); ctx.arc(cx + 236, cy + 60, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const dx = cx + cw - 84, dy = cy + 62;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(dx, dy, 40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(dx, dy, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#000000";
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    ctx.beginPath(); ctx.arc(dx + Math.cos(a) * 32, dy + Math.sin(a) * 32, 3.2, 0, Math.PI * 2); ctx.fill();
  }

  // screen: dark bezel + the guest's photo (portrait crop)
  ctx.fillStyle = "#1a1a1a";
  ctx.beginPath(); ctx.roundRect(cx + 30, cy + 112, 396, 512, 16); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx + 44, cy + 126, 368, 484, 6); ctx.clip();
  drawImageCover(ctx, capturedPhotos[0], cx + 44, cy + 126, 368, 484);
  ctx.restore();

  // buttons + speaker dots
  ctx.strokeStyle = "#000000";
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(cx + 34, cy + 664, 70, 36, 10); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(cx + 34, cy + 736, 70, 36, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.font = "bold 12px 'Space Grotesk', sans-serif";
  ctx.fillText("MENU", cx + 69, cy + 718);
  ctx.fillText("DISP", cx + 69, cy + 790);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    ctx.beginPath(); ctx.arc(cx + 150 + c * 16, cy + 676 + r * 16, 3, 0, Math.PI * 2); ctx.fill();
  }

  // d-pad
  const px = cx + cw - 112, py = cy + 724;
  ctx.fillStyle = "#fafafa";
  ctx.beginPath(); ctx.arc(px, py, 66, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(px, py, 36, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#000000";
  [[0, -52], [52, 0], [0, 52], [-52, 0]].forEach(([ax, ay]) => {
    ctx.save(); ctx.translate(px + ax, py + ay); ctx.rotate(Math.atan2(ay, ax) + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, 6); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  });

  drawBear(ctx, cx + 176, cy);

  ctx.textAlign = "center";
  ctx.font = "14px 'Courier Prime', monospace";
  ctx.fillText("Keep the receipt. Hold the memory.", width / 2, 1064);
}

/* ---------- 15. Wanted Poster (1 photo, Wild West style) ---------- */
function renderWantedTemplate(ctx, width) {
  const H = 1100, serif = "'Playfair Display', serif", slab = "'Abril Fatface', serif";
  const fit = (text, family, size, maxW, min) => {
    let s = size;
    ctx.font = `${s}px ${family}`;
    while (ctx.measureText(text).width > maxW && s > (min || 24)) { s -= 2; ctx.font = `${s}px ${family}`; }
    return s;
  };

  // frame with corner studs
  ctx.lineWidth = 6; ctx.strokeRect(18, 18, width - 36, H - 36);
  ctx.lineWidth = 1.5; ctx.strokeRect(30, 30, width - 60, H - 60);
  [[44, 44], [width - 44, 44], [44, H - 44], [width - 44, H - 44]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  });

  // headline
  ctx.textAlign = "center";
  fit("WANTED", slab, 170, width - 90, 60);
  ctx.fillText("WANTED", width / 2, 190);
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(52, 208); ctx.lineTo(width - 52, 208); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(52, 215); ctx.lineTo(width - 52, 215); ctx.stroke();

  // photo
  const px = 54, py = 238, pw = width - 108, ph = 400;
  drawImageCover(ctx, capturedPhotos[0], px, py, pw, ph);
  ctx.lineWidth = 6; ctx.strokeRect(px - 3, py - 3, pw + 6, ph + 6);
  ctx.lineWidth = 1.5; ctx.strokeRect(px - 11, py - 11, pw + 22, ph + 22);

  // flourishes either side of the text block
  const swirl = (x, dir) => {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, 690);
    ctx.bezierCurveTo(x - 20 * dir, 710, x + 20 * dir, 730, x, 748);
    ctx.bezierCurveTo(x - 20 * dir, 766, x + 20 * dir, 784, x, 802);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 8 * dir, 690, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 8 * dir, 802, 4, 0, Math.PI * 2); ctx.fill();
  };
  swirl(60, 1);
  swirl(width - 60, -1);

  // text block
  ctx.font = `700 34px ${serif}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = "6px";
  ctx.fillText("DEAD OR ALIVE", width / 2 + 3, 700);
  if ('letterSpacing' in ctx) ctx.letterSpacing = "0px";

  fit("THE ONE & ONLY", slab, 52, 400, 28);
  ctx.fillText("THE ONE & ONLY", width / 2, 766);
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(110, 782); ctx.lineTo(width - 110, 782); ctx.stroke();

  ctx.font = `700 20px ${serif}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = "5px";
  ctx.fillText("REWARD", width / 2 + 2, 822);
  if ('letterSpacing' in ctx) ctx.letterSpacing = "0px";
  fit("$1,000,000", slab, 84, 400, 40);
  ctx.fillText("$1,000,000", width / 2, 900);
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(110, 914); ctx.lineTo(width - 110, 914); ctx.stroke();

  // fine print
  for (let i = 0; i < 3; i++) {
    const w = (width - 190) * (i === 2 ? 0.55 : 0.95 + prand(i + 3) * 0.05);
    ctx.fillRect((width - w) / 2, 930 + i * 16, w, 3);
  }
  ctx.font = `italic 400 20px ${serif}`;
  ctx.fillText("for stealing every heart in the room", width / 2, 1004);
  ctx.font = "bold 13px 'Courier Prime', monospace";
  ctx.fillText(`BY ORDER OF ${evName().toUpperCase()}`, width / 2, 1040);
}

/* ---------- 16. Front Page (3 photos, newspaper front page) ---------- */
function renderFrontPageTemplate(ctx, width) {
  const serif = "'Playfair Display', serif";
  const L = 30, R = width - 30;
  const rule = (y, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke(); };

  rule(30, 2);
  ctx.font = "bold 12px 'Courier Prime', monospace";
  ctx.textAlign = "left";   ctx.fillText("LOCAL NEWS", L, 52);
  ctx.textAlign = "center"; ctx.fillText("PHOTOBOOTH EDITION", width / 2, 52);
  ctx.textAlign = "right";  ctx.fillText(evDateText(evDateObj().toDateString()).toUpperCase(), R, 52);
  rule(64, 1.5);

  // masthead
  let s = 66;
  ctx.font = `900 ${s}px ${serif}`;
  while (ctx.measureText("THE DAILY MEMORY").width > R - L && s > 30) { s -= 2; ctx.font = `900 ${s}px ${serif}`; }
  ctx.textAlign = "center";
  ctx.fillText("THE DAILY MEMORY", width / 2, 128);
  rule(142, 3);
  rule(148, 1);

  // lead photo + two smaller
  const frame = (img, x, y, w, h) => {
    drawImageCover(ctx, img, x, y, w, h);
    ctx.lineWidth = 2.5; ctx.strokeRect(x, y, w, h);
  };
  frame(capturedPhotos[0], L, 168, R - L, 388);
  const sw = 250, sh = 188, sy = 576;
  frame(capturedPhotos[1], L, sy, sw, sh);
  frame(capturedPhotos[2], R - sw, sy, sw, sh);

  // captions + article lines
  const heads = ["Smile Of The Day", "Candid Corner"];
  [L, R - sw].forEach((x, i) => {
    ctx.textAlign = "left";
    ctx.font = `800 18px ${serif}`;
    ctx.fillText(heads[i], x, sy + sh + 28);
    for (let k = 0; k < 5; k++) {
      const r = prand(i * 40 + k + 11);
      ctx.fillRect(x, sy + sh + 42 + k * 15, k === 4 ? sw * 0.5 : sw * (0.9 + r * 0.1), 3);
    }
  });

  // black breaking-news box
  ctx.fillRect(L, 906, R - L, 108);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "bold 13px 'Courier Prime', monospace";
  ctx.fillText("BREAKING NEWS", width / 2, 936);
  ctx.font = `italic 800 26px ${serif}`;
  ctx.fillText("Everyone looked amazing tonight", width / 2, 976);
  ctx.fillStyle = "#000000";

  rule(1036, 2);
  ctx.font = "12px 'Courier Prime', monospace";
  ctx.fillText(`THE DAILY MEMORY  •  ${evName().toUpperCase()}`, width / 2, 1060);
  rule(1074, 1);
}

/* ---------- 17. Boarding Pass (2 photos, vertical boarding pass) ---------- */
function drawPlane(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();                       // fuselage
  ctx.moveTo(-40, -4); ctx.lineTo(30, -4); ctx.quadraticCurveTo(50, 0, 30, 4); ctx.lineTo(-40, 4);
  ctx.closePath(); ctx.fill();
  [-1, 1].forEach(d => {
    ctx.beginPath();                     // wing
    ctx.moveTo(-4, 4 * d); ctx.lineTo(-24, 32 * d); ctx.lineTo(-11, 32 * d); ctx.lineTo(16, 4 * d);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();                     // tail fin
    ctx.moveTo(-38, 4 * d); ctx.lineTo(-48, 17 * d); ctx.lineTo(-38, 17 * d); ctx.lineTo(-24, 4 * d);
    ctx.closePath(); ctx.fill();
  });
  ctx.restore();
}

function renderBoardingPassTemplate(ctx, width) {
  const m = 22, L = 52, R = width - 52, H = 1100;
  const sans = "'Space Grotesk', sans-serif", mono = "'Courier Prime', monospace";
  const fit = (text, family, size, maxW) => {
    let s = size;
    ctx.font = `700 ${s}px ${family}`;
    while (ctx.measureText(text).width > maxW && s > 12) { s -= 1; ctx.font = `700 ${s}px ${family}`; }
  };

  // outline + black header band
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(m, m, width - 2 * m, H - 2 * m, 18); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(m, m, width - 2 * m, 100, [18, 18, 0, 0]); ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = `700 38px ${sans}`;
  ctx.fillText("BOARDING PASS", L, 76);
  ctx.font = `bold 13px ${mono}`;
  ctx.fillText((typeof mtStudioBrand === 'function' ? mtStudioBrand() : 'Memory Tab').toUpperCase() + " AIR", L, 102);
  drawPlane(ctx, R - 30, 72, 0.85, "#ffffff");
  ctx.fillStyle = "#000000";

  // route: from -> to
  ctx.textAlign = "left";
  ctx.font = `700 92px ${sans}`;
  ctx.fillText("TDY", L - 2, 236);
  ctx.textAlign = "right";
  ctx.fillText("4EV", R + 2, 236);
  ctx.font = `bold 14px ${mono}`;
  ctx.textAlign = "left";  ctx.fillText("TODAY", L, 262);
  ctx.textAlign = "right"; ctx.fillText("FOREVER", R, 262);
  ctx.save();
  ctx.setLineDash([6, 8]); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(228, 196); ctx.lineTo(348, 196); ctx.stroke();
  ctx.restore();
  drawPlane(ctx, width / 2, 196, 0.8, "#000000");

  ctx.save(); ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(L, 290); ctx.lineTo(R, 290); ctx.stroke();
  ctx.restore();

  // the two passengers
  const pw = 232, ph = 290, py = 314;
  drawImageCover(ctx, capturedPhotos[0], L, py, pw, ph);
  drawImageCover(ctx, capturedPhotos[1], R - pw, py, pw, ph);
  ctx.lineWidth = 3;
  ctx.strokeRect(L, py, pw, ph);
  ctx.strokeRect(R - pw, py, pw, ph);
  ctx.textAlign = "left";
  ctx.font = `bold 13px ${mono}`;
  ctx.fillText("PASSENGER 1", L, py + ph + 24);
  ctx.textAlign = "right";
  ctx.fillText("PASSENGER 2", R, py + ph + 24);

  // flight details
  ctx.save(); ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(L, 654); ctx.lineTo(R, 654); ctx.stroke();
  ctx.restore();

  const dateStr = evDateText(evDateObj().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })).toUpperCase();
  const cols = [L, L + 170, L + 326];
  const grid = [
    [["FLIGHT", "MT 001"], ["GATE", "A1"], ["SEAT", "12A"]],
    [["DATE", dateStr], ["BOARDING", "NOW"], ["CLASS", "BESTIES"]]
  ];
  grid.forEach((row, ri) => {
    row.forEach(([label, value], ci) => {
      const y = 684 + ri * 78;
      ctx.textAlign = "left";
      ctx.font = `bold 12px ${mono}`;
      ctx.fillText(label, cols[ci], y);
      fit(value, sans, 26, ci === 0 ? 160 : 150);
      ctx.fillText(value, cols[ci], y + 32);
    });
  });
  ctx.font = `bold 13px ${mono}`;
  ctx.fillText(("OPERATED BY " + evName()).toUpperCase().slice(0, 44), L, 842);

  // tear-off stub
  ticketPerforation(ctx, m, width - m, 872);
  drawBarcodeBars(ctx, L, 900, R - L, 96, 21);
  ctx.textAlign = "center";
  ctx.font = `500 16px ${mono}`;
  const d = evDateObj();
  const num = "MT001" + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  ctx.fillText(num.split('').join(' '), width / 2, 1026);
  ctx.font = `13px ${mono}`;
  ctx.fillText("Keep the receipt. Hold the memory.", width / 2, 1054);
}

/* =========================================================
   EXTRA LAYOUTS
   ========================================================= */

/* ---------- 18. Polaroid Pile (3 photos) ---------- */
function polaroidPrint(ctx, img, cx, cy, w, h, caption, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 74);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  drawImageCover(ctx, img, -w / 2, -h / 2, w, h);
  ctx.fillStyle = "#1a1a1a";
  ctx.textAlign = "center";
  ctx.font = "italic 24px 'Caveat', cursive";
  ctx.fillText(caption, 0, h / 2 + 46);
  ctx.restore();
}

function renderPolaroidPileTemplate(ctx, width) {
  ctx.fillStyle = "#fbf3e6";
  ctx.fillRect(0, 0, width, 1100);
  ctx.fillStyle = "#e8dcc6";
  for (let x = 18; x < width; x += 26) {
    for (let y = 18; y < 1100; y += 26) ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = "#1a1a1a";
  ctx.textAlign = "center";
  ctx.font = "800 46px 'Baloo 2', sans-serif";
  ctx.fillText("OUR MOMENTS", width / 2, 90);
  squiggle(ctx, 150, 112, width - 300, 8, "#c25b4a", 4);
  ctx.font = "16px 'Courier Prime', monospace";
  ctx.fillText(evDateText(evDateObj().toLocaleDateString()).toUpperCase(), width / 2, 142);

  polaroidPrint(ctx, capturedPhotos[0], 230, 340, 300, 250, "the good old days", -0.055);
  polaroidPrint(ctx, capturedPhotos[1], 345, 620, 292, 244, "better together", 0.045);
  polaroidPrint(ctx, capturedPhotos[2], 220, 900, 296, 244, "one more time", -0.035);
}

/* ---------- 19. Postcard (1 photo) ---------- */
function renderPostcardTemplate(ctx, width) {
  const H = 1100;
  ctx.fillStyle = "#fdf6e8";
  ctx.fillRect(0, 0, width, H);
  airmailBorder(ctx, width, H);
  const L = 44, R = width - 44;

  ctx.fillStyle = "#2d4a9a";
  ctx.textAlign = "left";
  ctx.font = "800 44px 'Fredoka', sans-serif";
  ctx.fillText("POSTCARD", L, 96);
  ctx.font = "500 17px 'Space Grotesk', sans-serif";
  ctx.fillText("FROM THE BOOTH • " + evName().toUpperCase().slice(0, 26), L, 128);

  ctx.save();
  ctx.translate(width - 104, 80);
  ctx.rotate(0.06);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-44, -38, 88, 76);
  ctx.strokeStyle = "#2d4a9a";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(-44, -38, 88, 76);
  ctx.setLineDash([]);
  ctx.fillStyle = "#e8341c";
  ctx.textAlign = "center";
  ctx.font = "700 22px 'Playfair Display', serif";
  ctx.fillText("MT", 0, 2);
  ctx.font = "10px 'Courier Prime', monospace";
  ctx.fillText("AIR MAIL", 0, 24);
  ctx.restore();

  drawImageCover(ctx, capturedPhotos[0], L, 168, R - L, 470);

  ctx.fillStyle = "#1a1a1a";
  ctx.strokeStyle = "#b9b3a4";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(L, 682); ctx.lineTo(R, 682); ctx.stroke();
  const mid = L + (R - L) * 0.58;
  ctx.beginPath(); ctx.moveTo(mid, 682); ctx.lineTo(mid, 1010); ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = "italic 34px 'Caveat', cursive";
  ctx.fillText("Dear you,", L + 8, 736);
  ctx.font = "italic 25px 'Caveat', cursive";
  ctx.fillText("wish you were here", L + 8, 782);
  ctx.fillText("with us tonight!", L + 8, 822);
  squiggle(ctx, L + 8, 850, 220, 5, "#e8341c", 2.5);
  ctx.font = "600 18px 'Playfair Display', serif";
  ctx.fillText("— with love, " + evName().slice(0, 18), L + 8, 908);

  ctx.font = "700 14px 'Courier Prime', monospace";
  ctx.fillText("TO:", mid + 16, 726);
  ctx.font = "500 20px 'Caveat', cursive";
  ctx.fillText("The best person", mid + 16, 774);
  ctx.fillText("I know", mid + 16, 812);
  for (let y = 860; y <= 960; y += 34) {
    ctx.beginPath(); ctx.moveTo(mid + 16, y); ctx.lineTo(R - 12, y); ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.font = "500 14px 'Courier Prime', monospace";
  ctx.fillText(evDateText(evDateObj().toLocaleDateString()).toUpperCase(), width / 2, 1050);
}

/* ---------- 20. Magazine Cover (1 photo) ---------- */
function renderMagazineCoverTemplate(ctx, width) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, 1100);
  ctx.fillStyle = "#0d0c0b";
  ctx.textAlign = "center";
  const title = evName().toUpperCase();
  let size = 76;
  ctx.font = `900 ${size}px 'Playfair Display', serif`;
  while (ctx.measureText(title).width > width - 40 && size > 34) {
    size -= 2;
    ctx.font = `900 ${size}px 'Playfair Display', serif`;
  }
  ctx.fillText(title, width / 2, 92);
  ctx.fillRect(28, 108, width - 56, 4);

  ctx.font = "600 15px 'Space Grotesk', sans-serif";
  ctx.fillText("THE MEMORY ISSUE  •  NO. 01  •  " + evDateText(evDateObj().toLocaleDateString()).toUpperCase(), width / 2, 140);

  drawImageCover(ctx, capturedPhotos[0], 30, 166, width - 60, 620);

  ctx.textAlign = "left";
  ctx.font = "800 34px 'Abril Fatface', serif";
  ctx.fillText("SMILE,", 42, 852);
  ctx.fillText("YOU'RE", 42, 892);
  ctx.fillText("FAMOUS!", 42, 932);

  ctx.textAlign = "right";
  ctx.font = "700 19px 'Space Grotesk', sans-serif";
  ctx.fillText("100% GOOD", width - 42, 856);
  ctx.fillText("VIBES", width - 42, 884);
  ctx.font = "500 15px 'Courier Prime', monospace";
  ctx.fillText("INSIDE:", width - 42, 926);
  ctx.fillText("the best night", width - 42, 950);
  ctx.fillText("of your life", width - 42, 974);

  ctx.fillRect(28, 1000, width - 56, 3);
  ctx.textAlign = "center";
  ctx.font = "52px 'Libre Barcode 128', cursive";
  ctx.fillText("1234567890", width / 2, 1064);
}

/* ---------- 21. Heart Frame (2 photos) ---------- */
function heartClipPath(ctx, cx, cy, s, stretchY) {
  const k = stretchY || 1;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.35 * k);
  ctx.bezierCurveTo(cx - s * 0.9, cy - s * 0.2 * k, cx - s * 0.45, cy - s * 0.85 * k, cx, cy - s * 0.35 * k);
  ctx.bezierCurveTo(cx + s * 0.45, cy - s * 0.85 * k, cx + s * 0.9, cy - s * 0.2 * k, cx, cy + s * 0.35 * k);
  ctx.closePath();
}

function renderHeartFrameTemplate(ctx, width) {
  ctx.fillStyle = "#fff5f6";
  ctx.fillRect(0, 0, width, 1100);
  ctx.fillStyle = "#2a1f22";
  cursiveTitle(ctx, "you + me", width / 2, 118, 92, width - 80);

  const s = 205, stretch = 1.25, centers = [[168, 420], [408, 420]];
  centers.forEach(([cx, cy], i) => {
    ctx.save();
    heartClipPath(ctx, cx, cy, s, stretch);
    ctx.clip();
    drawImageCover(ctx, capturedPhotos[i], cx - s * 1.45, cy - s * 0.95 * stretch, s * 2.9, s * 1.4 * stretch);
    ctx.restore();
    ctx.strokeStyle = "#2a1f22";
    ctx.lineWidth = 3;
    heartClipPath(ctx, cx, cy, s, stretch);
    ctx.stroke();
  });

  ctx.fillStyle = "#2a1f22";
  ctx.textAlign = "center";
  ctx.font = "800 40px 'Baloo 2', sans-serif";
  ctx.fillText("♥", width / 2, 452);
  dashedRule(ctx, 90, width - 90, 600);
  ctx.font = "600 30px 'Playfair Display', serif";
  ctx.fillText("FOREVER & ALWAYS", width / 2, 660);
  ctx.font = "italic 26px 'Caveat', cursive";
  ctx.fillText("today was the best day", width / 2, 724);
  ctx.fillText("with you by my side", width / 2, 768);
  ctx.font = "500 16px 'Courier Prime', monospace";
  ctx.fillText(evDateText(evDateObj().toLocaleDateString()).toUpperCase(), width / 2, 880);

  heartShape(ctx, 70, 1010, 26, "#e0658f");
  heartShape(ctx, width - 70, 1010, 26, "#e0658f");
}

/* ---------- 22. Arcade Card (2 photos) ---------- */
function renderArcadeTemplate(ctx, width) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, 1100);
  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.font = "22px 'Press Start 2P', monospace";
  ctx.fillText("PHOTO QUEST", width / 2, 80);
  ctx.font = "11px 'Press Start 2P', monospace";
  ctx.fillText("INSERT COIN - TAKE PHOTO", width / 2, 118);

  const slots = [{ y: 164, label: "PLAYER 1" }, { y: 612, label: "PLAYER 2" }];
  slots.forEach((slot, i) => {
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 8;
    ctx.strokeRect(40, slot.y, width - 80, 374);
    ctx.lineWidth = 3;
    ctx.strokeRect(54, slot.y + 14, width - 108, 346);
    drawImageCover(ctx, capturedPhotos[i], 66, slot.y + 26, width - 132, 322);
    ctx.fillStyle = "#111111";
    [[28, slot.y - 12], [width - 46, slot.y - 12], [28, slot.y + 368], [width - 46, slot.y + 368]]
      .forEach(([x, y]) => ctx.fillRect(x, y, 20, 20));
    ctx.textAlign = "left";
    ctx.font = "12px 'Press Start 2P', monospace";
    ctx.fillText(slot.label, 66, slot.y + 362);
  });

  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.font = "13px 'Press Start 2P', monospace";
  ctx.fillText("GAME OVER? NO WAY!", width / 2, 1040);
  ctx.font = "12px 'Courier Prime', monospace";
  ctx.fillText(evDateText(evDateObj().toLocaleDateString()).toUpperCase(), width / 2, 1074);
}

/* ---------- 23. Diary Page (2 photos) ---------- */
function renderDiaryTemplate(ctx, width) {
  ctx.fillStyle = "#fffdf6";
  ctx.fillRect(0, 0, width, 1100);
  ctx.strokeStyle = "#d8e4f0";
  ctx.lineWidth = 1;
  for (let y = 190; y < 1080; y += 42) {
    ctx.beginPath(); ctx.moveTo(34, y); ctx.lineTo(width - 34, y); ctx.stroke();
  }
  ctx.strokeStyle = "#e8a0a0";
  ctx.beginPath(); ctx.moveTo(76, 24); ctx.lineTo(76, 1080); ctx.stroke();

  ctx.fillStyle = "#2b2b2b";
  cursiveTitle(ctx, "Dear Diary,", 150, 116, 78, 300);
  ctx.textAlign = "right";
  ctx.font = "500 18px 'Courier Prime', monospace";
  ctx.fillText(evDateText(evDateObj().toLocaleDateString()), width - 36, 110);

  const shots = [
    { cx: 218, cy: 390, w: 300, h: 250, rot: -0.045, cap: "the best day ever", tape: -0.12 },
    { cx: 350, cy: 760, w: 300, h: 250, rot: 0.04, cap: "us, again", tape: 0.1 }
  ];
  shots.forEach((s, i) => {
    ctx.save();
    ctx.translate(s.cx, s.cy);
    ctx.rotate(s.rot);
    ctx.shadowColor = "rgba(0,0,0,0.14)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-s.w / 2 - 8, -s.h / 2 - 8, s.w + 16, s.h + 16);
    ctx.shadowColor = "transparent";
    drawImageCover(ctx, capturedPhotos[i], -s.w / 2, -s.h / 2, s.w, s.h);
    ctx.fillStyle = "#2b2b2b";
    ctx.textAlign = "center";
    ctx.font = "italic 25px 'Caveat', cursive";
    ctx.fillText(s.cap, 0, s.h / 2 + 34);
    ctx.restore();
    washiTape(ctx, s.cx - 60, s.cy - s.h / 2 - 4, 110, 34, s.tape, "#f3cfd8");
  });

  ctx.fillStyle = "#2b2b2b";
  ctx.textAlign = "center";
  ctx.font = "italic 24px 'Caveat', cursive";
  ctx.fillText("p.s. i never want to forget this", width / 2, 1046);
}

/* ---------- 24. Insta Post (1 photo) ---------- */
function renderInstaTemplate(ctx, width) {
  const ink = "#111111";
  const muted = "#6f6f6f";
  const hair = "#dcdcdc";
  const pad = 24;
  const postW = width - pad * 2;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, 1100);

  // ---- phone status bar ----
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.font = "700 15px 'Space Grotesk', sans-serif";
  ctx.fillText("9:41", 30, 34);

  for (let i = 0; i < 4; i++) {
    const h = 5 + i * 3;
    ctx.fillRect(width - 150 + i * 8, 36 - h, 5, h);
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(width - 100, 34, 10, Math.PI * 1.22, Math.PI * 1.78); ctx.stroke();
  ctx.beginPath(); ctx.arc(width - 100, 34, 5.5, Math.PI * 1.22, Math.PI * 1.78); ctx.stroke();
  ctx.beginPath(); ctx.arc(width - 100, 35, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeRect(width - 76, 24, 30, 14);
  ctx.fillRect(width - 43, 28, 3, 6);
  ctx.fillRect(width - 72, 28, 22, 6);

  // ---- post header: avatar, handle, location, menu ----
  const ax = 60, ay = 92, ar = 25;
  const ring = ctx.createLinearGradient(ax - ar, ay + ar, ax + ar, ay - ar);
  ring.addColorStop(0, "#b8a58f");
  ring.addColorStop(1, "#111111");
  ctx.strokeStyle = ring;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(ax, ay, ar - 2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ece5db";
  ctx.beginPath(); ctx.arc(ax, ay, ar - 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#9c9287";
  ctx.beginPath(); ctx.arc(ax, ay - 5, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(ax, ay + 11, 10.5, 7, 0, Math.PI, Math.PI * 2); ctx.fill();

  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.font = "700 21px 'Space Grotesk', sans-serif";
  ctx.fillText(typeof mtStudioHandle === 'function' ? mtStudioHandle(false) : "memory.tab", 100, 88);
  ctx.fillStyle = muted;
  ctx.font = "500 13px 'Space Grotesk', sans-serif";
  let sub = evName() || "Photobooth memories";
  while (ctx.measureText(sub).width > width - 210 && sub.length > 6) sub = sub.slice(0, -2);
  ctx.fillText(sub, 100, 110);

  ctx.fillStyle = ink;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(width - 58 + i * 10, 96, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // ---- main square photo ----
  const px = pad, py = 146, ps = postW;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(px, py, ps, ps, 16); ctx.clip();
  drawImageCover(ctx, capturedPhotos[0], px, py, ps, ps);
  ctx.restore();
  ctx.strokeStyle = hair;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(px + .75, py + .75, ps - 1.5, ps - 1.5, 16); ctx.stroke();

  // ---- action row: heart, comment, send, bookmark ----
  heartShape(ctx, 52, 712, 18, ink);

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.beginPath(); ctx.roundRect(102, 698, 30, 24, 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(109, 722); ctx.lineTo(105, 728); ctx.lineTo(115, 722); ctx.stroke();
  ctx.fillStyle = ink;
  [109, 117, 125].forEach(x => {
    ctx.beginPath(); ctx.arc(x, 710, 1.7, 0, Math.PI * 2); ctx.fill();
  });

  ctx.beginPath();
  ctx.moveTo(158, 699); ctx.lineTo(188, 712); ctx.lineTo(158, 725);
  ctx.lineTo(163, 712); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(163, 712); ctx.lineTo(188, 712); ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(width - 70, 698); ctx.lineTo(width - 40, 698); ctx.lineTo(width - 40, 728);
  ctx.lineTo(width - 55, 719); ctx.lineTo(width - 70, 728); ctx.closePath(); ctx.stroke();

  // ---- likes, caption, hashtags ----
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.font = "700 17px 'Space Grotesk', sans-serif";
  ctx.fillText("1,248 likes", pad, 766);

  ctx.font = "700 16px 'Space Grotesk', sans-serif";
  const handle = typeof mtStudioHandle === 'function' ? mtStudioHandle(false) : "memory.tab";
  ctx.fillText(handle, pad, 796);
  const handleW = ctx.measureText(handle).width;
  ctx.font = "400 16px 'Space Grotesk', sans-serif";
  let caption = " the best night ever, with the best people";
  while (ctx.measureText(caption).width > postW - handleW && caption.length > 4) caption = caption.slice(0, -2);
  ctx.fillText(caption, pad + handleW, 796);

  ctx.fillStyle = muted;
  ctx.font = "400 14px 'Space Grotesk', sans-serif";
  ctx.fillText("#memories  #photobooth  #goodtimes", pad, 820);
  ctx.font = "500 14px 'Space Grotesk', sans-serif";
  ctx.fillText("View all 24 comments", pad, 850);

  // ---- a couple of comments ----
  const comments = [
    ["bestie", "this is going on the fridge"],
    ["photobooth.legend", "frame it immediately"]
  ];
  let cy = 884;
  comments.forEach(([user, text]) => {
    ctx.fillStyle = "#e7ded2";
    ctx.beginPath(); ctx.arc(pad + 12, cy - 4, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#9c9287";
    ctx.beginPath(); ctx.arc(pad + 12, cy - 6, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(pad + 12, cy + 4, 6, 4, 0, Math.PI, Math.PI * 2); ctx.fill();

    ctx.fillStyle = ink;
    ctx.font = "700 14px 'Space Grotesk', sans-serif";
    ctx.fillText(user, pad + 32, cy);
    const userW = ctx.measureText(user).width;
    ctx.fillStyle = muted;
    ctx.font = "400 14px 'Space Grotesk', sans-serif";
    let line = " " + text;
    while (ctx.measureText(line).width > postW - 32 - userW && line.length > 4) line = line.slice(0, -2);
    ctx.fillText(line, pad + 32 + userW, cy);
    cy += 30;
  });

  ctx.fillStyle = "#9a9a9a";
  ctx.font = "500 12px 'Space Grotesk', sans-serif";
  ctx.fillText(evDateText(evDateObj().toLocaleDateString()).toUpperCase(), pad, 946);

  // ---- app bottom nav ----
  ctx.strokeStyle = "#cfcfcf";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, 986); ctx.lineTo(width, 986); ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(60, 1022); ctx.lineTo(60, 1006); ctx.lineTo(76, 994);
  ctx.lineTo(92, 1006); ctx.lineTo(92, 1022); ctx.closePath(); ctx.fill();

  const sx = 190, sy = 1008;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 6.5, sy + 6.5); ctx.lineTo(sx + 13, sy + 13); ctx.stroke();

  ctx.strokeRect(296, 996, 26, 26);
  ctx.beginPath(); ctx.moveTo(296, 1007); ctx.lineTo(322, 1007); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(306, 1005); ctx.lineTo(306, 1017); ctx.lineTo(316, 1011); ctx.closePath();
  ctx.fillStyle = ink; ctx.fill();

  ctx.strokeRect(404, 1000, 24, 22);
  ctx.beginPath(); ctx.arc(416, 1000, 6, Math.PI, Math.PI * 2); ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.arc(width - 66, 1012, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(width - 66, 1026, 13, 8, 0, Math.PI, Math.PI * 2); ctx.fill();

  ctx.beginPath(); ctx.roundRect(width / 2 - 80, 1072, 160, 5, 3); ctx.fill();
}

/* ---------- 25. Spotify Now Playing (2 photos) ---------- */
function renderSpotifyTemplate(ctx, width) {
  const ink = "#111111";
  const muted = "#555555";
  const pad = 54;
  const artW = width - pad * 2;
  const wText = (k, fb) => (typeof word4r === 'function' ? word4r(k, fb) : fb);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, 1100);

  // Top header bar: Spotify circular badge + wordmark + Spotify scan soundwave
  const topY = 54;
  const logoX = pad + 18;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(logoX, topY, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ffffff";
  ctx.lineCap = "round";
  [
    { dy: -3, r: 10, lw: 2.6, a1: -2.4, a2: -0.65 },
    { dy: 2,  r: 8,  lw: 2.2, a1: -2.35, a2: -0.7 },
    { dy: 6.5,r: 6,  lw: 1.9, a1: -2.3, a2: -0.75 }
  ].forEach(arc => {
    ctx.lineWidth = arc.lw;
    ctx.beginPath();
    ctx.arc(logoX - 1, topY + 6 + arc.dy, arc.r, arc.a1, arc.a2);
    ctx.stroke();
  });

  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = "700 21px 'Space Grotesk', sans-serif";
  const brand = String(wText('spotifyBrand', typeof mtStudioBrand === 'function' ? mtStudioBrand() : 'Memory Tab') || 'Memory Tab');
  ctx.fillText(brand, logoX + 22, topY + 1);

  // Scan wave bars on right side of header
  const waveHeights = [8, 14, 24, 14, 30, 36, 18, 12, 8, 22, 32, 24, 14, 28, 34, 20, 12, 22, 14, 8];
  const waveStart = pad + 182;
  const waveEnd = width - pad - 4;
  const waveStep = (waveEnd - waveStart) / waveHeights.length;
  waveHeights.forEach((bh, idx) => {
    const bx = waveStart + idx * waveStep;
    ctx.beginPath();
    ctx.roundRect(bx, topY - bh / 2, Math.max(4, waveStep * 0.56), bh, 3);
    ctx.fill();
  });

  // Two stacked rounded photos with crisp black frame
  const photoH = 336;
  const gap = 18;
  const yStart = 96;
  for (let i = 0; i < 2; i++) {
    const py = yStart + i * (photoH + gap);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad, py, artW, photoH, 22);
    ctx.clip();
    drawImageCover(ctx, capturedPhotos[i % Math.max(1, capturedPhotos.length)], pad, py, artW, photoH);
    ctx.restore();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(pad + 1, py + 1, artW - 2, photoH - 2, 22);
    ctx.stroke();
  }

  // Track title & subtitle centered below second photo
  const infoY = yStart + photoH * 2 + gap + 48;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  let songTitle = String(wText('spotifyTitle', typeof mtStudioBrand === 'function' ? mtStudioBrand() : 'Memory Tab') || 'Memory Tab');
  let tf = 28;
  ctx.font = `700 ${tf}px 'Space Grotesk', sans-serif`;
  while (ctx.measureText(songTitle).width > artW - 40 && tf > 16) {
    tf -= 1;
    ctx.font = `700 ${tf}px 'Space Grotesk', sans-serif`;
  }
  ctx.fillText(songTitle, width / 2, infoY);

  ctx.fillStyle = muted;
  ctx.font = "400 16px 'Space Grotesk', sans-serif";
  let sub = String(wText('spotifySubtitle', 'Captured in the moment') || '');
  ctx.fillText(sub, width / 2, infoY + 26);

  // Scrubber line + timestamps
  const barY = infoY + 62;
  ctx.fillStyle = "#d0d0d0";
  ctx.fillRect(pad, barY, artW, 3);
  ctx.fillStyle = ink;
  ctx.fillRect(pad, barY, artW * 0.56, 3);
  ctx.beginPath();
  ctx.arc(pad + artW * 0.56, barY + 1.5, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = "500 13px 'Space Grotesk', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(String(wText('spotifyTimeLeft', '2:30') || '2:30'), pad, barY + 22);
  ctx.textAlign = "right";
  ctx.fillText(String(wText('spotifyTimeRight', '4:20') || '4:20'), width - pad, barY + 22);

  // Controls row: Repeat | Prev | Pause Circle | Next | Music List
  const ctrlY = barY + 68;
  const cx = width / 2;

  // Pause black circle
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(cx, ctrlY, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(cx - 8, ctrlY - 10, 5, 20);
  ctx.fillRect(cx + 3, ctrlY - 10, 5, 20);

  // Prev |◀
  ctx.fillStyle = ink;
  ctx.fillRect(cx - 98, ctrlY - 11, 3.5, 22);
  ctx.beginPath();
  ctx.moveTo(cx - 72, ctrlY - 12);
  ctx.lineTo(cx - 92, ctrlY);
  ctx.lineTo(cx - 72, ctrlY + 12);
  ctx.closePath();
  ctx.fill();

  // Next ▶|
  ctx.beginPath();
  ctx.moveTo(cx + 72, ctrlY - 12);
  ctx.lineTo(cx + 92, ctrlY);
  ctx.lineTo(cx + 72, ctrlY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx + 94, ctrlY - 11, 3.5, 22);

  // Repeat icon on left
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(pad + 6, ctrlY - 9, 26, 18, 6);
  ctx.stroke();

  // Music queue + note icon on right
  ctx.beginPath();
  ctx.moveTo(width - pad - 30, ctrlY - 8); ctx.lineTo(width - pad - 12, ctrlY - 8);
  ctx.moveTo(width - pad - 30, ctrlY); ctx.lineTo(width - pad - 14, ctrlY);
  ctx.moveTo(width - pad - 30, ctrlY + 8); ctx.lineTo(width - pad - 18, ctrlY + 8);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.arc(width - pad - 9, ctrlY + 6, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(width - pad - 7, ctrlY - 6, 2.5, 12);

  // Bottom-right tiny download tray icon
  const dlx = width - pad - 14, dly = 1046;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dlx - 9, dly + 2); ctx.lineTo(dlx - 9, dly + 8);
  ctx.lineTo(dlx + 9, dly + 8); ctx.lineTo(dlx + 9, dly + 2);
  ctx.moveTo(dlx, dly - 10); ctx.lineTo(dlx, dly + 3);
  ctx.moveTo(dlx - 5, dly - 2); ctx.lineTo(dlx, dly + 3); ctx.lineTo(dlx + 5, dly - 2);
  ctx.stroke();
}

/* ---------- 26. Playlist Tracklist (3 photos) ---------- */
function renderMixtapeTemplate(ctx, width) {
  const ink = "#111111";
  const muted = "#666666";
  const pad = 28;
  const innerW = width - pad * 2;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, 1100);

  // Header band
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, width, 128);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "700 12px 'Space Grotesk', sans-serif";
  ctx.fillText("ON REPEAT · PHOTOBOOTH PLAYLIST", pad, 42);
  ctx.font = "800 32px 'Space Grotesk', sans-serif";
  let title = (evName() || "The Party Mix").slice(0, 22);
  ctx.fillText(title, pad, 84);
  ctx.fillStyle = "#cccccc";
  ctx.font = "500 14px 'Space Grotesk', sans-serif";
  ctx.fillText(`3 TRACKS · ${evDateText(evDateObj().toLocaleDateString()).toUpperCase()}`, pad, 108);

  const captions = [
    ["01", "Golden Hour Memories", "3:18"],
    ["02", "Dance Floor Encore", "2:54"],
    ["03", "Keep This Forever", "4:02"]
  ];

  // 3 track photo cards
  let y = 152;
  for (let i = 0; i < 3; i++) {
    const cardH = 264;
    ctx.strokeStyle = "#d0d0d0";
    ctx.lineWidth = 2;
    ctx.fillStyle = "#fafafa";
    ctx.beginPath();
    ctx.roundRect(pad, y, innerW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    // Photo strip inside card
    const px = pad + 12, py = y + 12, pw = innerW - 24, ph = 188;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 10);
    ctx.clip();
    drawImageCover(ctx, capturedPhotos[i], px, py, pw, ph);
    ctx.restore();

    // Track metadata row under photo
    const rowY = y + cardH - 26;
    ctx.textAlign = "left";
    ctx.fillStyle = ink;
    ctx.font = "800 18px 'Courier Prime', monospace";
    ctx.fillText(captions[i][0], pad + 14, rowY);

    ctx.font = "700 17px 'Space Grotesk', sans-serif";
    ctx.fillText(captions[i][1], pad + 52, rowY);

    ctx.textAlign = "right";
    ctx.fillStyle = muted;
    ctx.font = "600 15px 'Courier Prime', monospace";
    ctx.fillText(captions[i][2], width - pad - 16, rowY);

    y += cardH + 18;
  }

  // Mini bottom player strip
  const barY = 998;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.roundRect(pad, barY, innerW, 74, 14);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "700 16px 'Space Grotesk', sans-serif";
  ctx.fillText("Now Playing · Booth Edition", pad + 18, barY + 32);
  ctx.fillStyle = "#cccccc";
  ctx.font = "500 12px 'Space Grotesk', sans-serif";
  ctx.fillText("Tap save or scan QR for full session", pad + 18, barY + 52);

  // Equalizer bars on right of mini player
  const eq = [14, 24, 18, 28, 12];
  ctx.fillStyle = "#ffffff";
  eq.forEach((h, idx) => {
    ctx.fillRect(width - pad - 56 + idx * 8, barY + 46 - h, 5, h);
  });
}

/* ---------- 27. Y2K Camcorder (2 photos) ---------- */
function renderY2KTemplate(ctx, width) {
  const ink = "#111111";
  const muted = "#555555";
  const pad = 26;
  const innerW = width - pad * 2;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, 1100);

  // Outer pixel frame
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, width - 28, 1072);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(22, 22, width - 44, 1056);

  // Top camcorder OSD bar
  ctx.fillStyle = ink;
  ctx.fillRect(22, 22, width - 44, 62);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(48, 53, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.font = "700 22px 'Courier Prime', monospace";
  ctx.fillText("REC  00:02:04", 68, 60);

  // Battery icon on right
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(width - 96, 40, 44, 24);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(width - 52, 46, 5, 12);
  for (let b = 0; b < 3; b++) {
    ctx.fillRect(width - 91 + b * 12, 45, 9, 14);
  }

  // Event & star title banner
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = "700 26px 'Space Grotesk', sans-serif";
  let evTitle = ("✦ " + (evName() || "Y2K BOOTH") + " ✦").toUpperCase();
  while (ctx.measureText(evTitle).width > innerW && evTitle.length > 6) evTitle = evTitle.slice(0, -2);
  ctx.fillText(evTitle, width / 2, 128);

  // Two large 4:3 viewfinder frames with crosshair corners
  const fw = innerW - 24;
  const fh = Math.round(fw * 0.72);
  const ys = [156, 542];
  ys.forEach((fy, idx) => {
    const fx = (width - fw) / 2;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(fx - 4, fy - 4, fw + 8, fh + 8);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(fx - 4, fy - 4, fw + 8, fh + 8);
    drawImageCover(ctx, capturedPhotos[idx], fx, fy, fw, fh);

    // Camcorder viewfinder corner ticks inside photo
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    const m = 14, t = 22;
    // top-left
    ctx.beginPath(); ctx.moveTo(fx + m, fy + m + t); ctx.lineTo(fx + m, fy + m); ctx.lineTo(fx + m + t, fy + m); ctx.stroke();
    // top-right
    ctx.beginPath(); ctx.moveTo(fx + fw - m - t, fy + m); ctx.lineTo(fx + fw - m, fy + m); ctx.lineTo(fx + fw - m, fy + m + t); ctx.stroke();
    // bottom-left
    ctx.beginPath(); ctx.moveTo(fx + m, fy + fh - m - t); ctx.lineTo(fx + m, fy + fh - m); ctx.lineTo(fx + m + t, fy + fh - m); ctx.stroke();
    // bottom-right
    ctx.beginPath(); ctx.moveTo(fx + fw - m - t, fy + fh - m); ctx.lineTo(fx + fw - m, fy + fh - m); ctx.lineTo(fx + fw - m, fy + fh - m - t); ctx.stroke();

    // Timestamp stamped bottom-right
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(fx + fw - 170, fy + fh - 34, 156, 24);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.font = "700 14px 'Courier Prime', monospace";
    ctx.fillText("SHOT 0" + (idx + 1) + " · HQ", fx + fw - 22, fy + fh - 17);
  });

  // Bottom LCD soft-key bar
  ctx.fillStyle = muted;
  ctx.textAlign = "center";
  ctx.font = "700 15px 'Courier Prime', monospace";
  ctx.fillText(evDateText(evDateObj().toLocaleDateString()) + "  ·  SP MODE", width / 2, 956);

  ctx.fillStyle = ink;
  ctx.fillRect(22, 984, width - 44, 94);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 17px 'Courier Prime', monospace";
  ctx.textAlign = "left";
  ctx.fillText("[ MENU ]", 46, 1038);
  ctx.textAlign = "center";
  ctx.fillText("[ ★ SAVE ★ ]", width / 2, 1038);
  ctx.textAlign = "right";
  ctx.fillText("[ PRINT ]", width - 46, 1038);
}

/* ---------- 28. VIP Photocard Pass (1 photo) ---------- */
function renderPhotocardTemplate(ctx, width) {
  const ink = "#111111";
  const muted = "#666666";
  const pad = 34;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, 1100);

  // Outer rounded badge card
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(18, 18, width - 36, 1064, 28);
  ctx.stroke();

  // Lanyard punch hole at top
  ctx.fillStyle = "#e8e8e8";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(width / 2 - 54, 40, 108, 22, 11);
  ctx.fill();
  ctx.stroke();

  // Badge header
  ctx.fillStyle = ink;
  ctx.fillRect(36, 84, width - 72, 82);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "800 32px 'Space Grotesk', sans-serif";
  ctx.fillText("VIP PASS", 58, 134);
  ctx.textAlign = "right";
  ctx.font = "700 16px 'Courier Prime', monospace";
  ctx.fillText("ALL ACCESS", width - 58, 124);
  ctx.font = "400 13px 'Courier Prime', monospace";
  ctx.fillText("NO. 001", width - 58, 146);

  // Portrait photo frame
  const pw = width - pad * 2;
  const ph = 610;
  const py = 192;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, py, pw, ph, 18);
  ctx.clip();
  drawImageCover(ctx, capturedPhotos[0], pad, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(pad, py, pw, ph, 18);
  ctx.stroke();

  // Bottom details block
  const infoY = py + ph + 48;
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.font = "800 30px 'Space Grotesk', sans-serif";
  let ev = (evName() || "Memory Tab").toUpperCase();
  while (ctx.measureText(ev).width > pw - 86 && ev.length > 4) ev = ev.slice(0, -2);
  ctx.fillText(ev, pad, infoY);

  ctx.fillStyle = muted;
  ctx.font = "600 16px 'Courier Prime', monospace";
  ctx.fillText("VALID: " + evDateText(evDateObj().toLocaleDateString()).toUpperCase(), pad, infoY + 32);

  // Star seal emblem on right
  const sx = width - pad - 34, sy = infoY + 6;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(sx, sy, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = "800 26px 'Space Grotesk', sans-serif";
  ctx.fillText("★", sx, sy + 9);

  // Mini barcode footer
  const bcY = 964;
  ctx.fillStyle = ink;
  let bx = pad;
  const widths = [3, 6, 2, 4, 8, 2, 5, 3, 2, 7, 3, 4, 2, 6, 3, 2, 5, 4, 8, 2, 4, 3, 6, 2, 5, 3, 4, 7, 2, 4, 6, 2, 3, 5, 2, 6, 4, 3, 2, 5, 3];
  let draw = true;
  for (let i = 0; bx < width - pad - 8; i++) {
    const bw = widths[i % widths.length];
    if (draw) ctx.fillRect(bx, bcY, bw, 54);
    bx += bw + 3;
    draw = !draw;
  }
  ctx.textAlign = "center";
  ctx.font = "600 12px 'Courier Prime', monospace";
  ctx.fillText((typeof mtStudioBrand === 'function' ? mtStudioBrand() : 'Memory Tab').toUpperCase() + " OFFICIAL PHOTOCARD", width / 2, 1044);
}

/* =========================================================
   REGISTRY
   ========================================================= */

// Every layout is designed for the same sheet, so every print comes out the same size
const NATIVE_H = 1100;
const LAYOUTS = {
  receipt:   { name: "Receiptify",     photoCount: 2, height: NATIVE_H, frame: "polaroid", usesFrame: true, bg: "#ffffff", render: renderReceiptTemplate },
  spotify:   { name: "Spotify Player", photoCount: 2, height: NATIVE_H, bg: "#ffffff", render: renderSpotifyTemplate },
  mixtape:   { name: "Music Tracklist",photoCount: 3, height: NATIVE_H, bg: "#ffffff", render: renderMixtapeTemplate },
  y2k:       { name: "Y2K Camcorder",  photoCount: 2, height: NATIVE_H, bg: "#ffffff", render: renderY2KTemplate },
  photocard: { name: "VIP Photocard",  photoCount: 1, height: NATIVE_H, bg: "#ffffff", render: renderPhotocardTemplate },
  scrapbook: { name: "Scrapbook",      photoCount: 3, height: NATIVE_H, bg: "#fff6ec", render: renderScrapbookTemplate },
  film:      { name: "Film Roll",      photoCount: 4, height: NATIVE_H, bg: "#ffffff", render: renderFilmTemplate },
  stamps:    { name: "Postage Stamps", photoCount: 4, height: NATIVE_H, bg: "#fff4dc", render: renderStampsTemplate },
  ticket:    { name: "Movie Ticket",   photoCount: 2, height: NATIVE_H, bg: "#efe4d2", render: renderTicketTemplate },
  comic:     { name: "Comic Strip",    photoCount: 3, height: NATIVE_H, bg: "#fff0ec", render: renderComicTemplate },
  news:      { name: "Newspaper",      photoCount: 3, height: NATIVE_H, frame: "polaroid", usesFrame: true, bg: "#ffffff", render: renderNewspaperTemplate },
  classic:   { name: "Classic Booth",  photoCount: 4, height: NATIVE_H, frame: "double",   usesFrame: true, bg: "#ffffff", render: renderClassicTemplate },
  grid:      { name: "Life in Grid",   photoCount: 6, height: NATIVE_H, frame: "polaroid", usesFrame: true, bg: "#ffffff", render: renderGridTemplate },
  memory:    { name: "Memory Note",    photoCount: 1, height: NATIVE_H, bg: "#ffffff", render: renderMemoryNoteTemplate },
  cashreceipt: { name: "Cash Receipt", photoCount: 1, height: NATIVE_H, bg: "#ffffff", render: renderCashReceiptTemplate },
  admitone:  { name: "Admit One",      photoCount: 1, height: NATIVE_H, bg: "#ffffff", render: renderAdmitOneTemplate },
  oneway:    { name: "One Way Ticket", photoCount: 3, height: NATIVE_H, bg: "#ffffff", render: renderOneWayTemplate },
  digicam:   { name: "Digicam",        photoCount: 1, height: NATIVE_H, bg: "#ffffff", render: renderDigicamTemplate },
  wanted:    { name: "Wanted Poster",  photoCount: 1, height: NATIVE_H, bg: "#ffffff", render: renderWantedTemplate },
  frontpage: { name: "Front Page",     photoCount: 3, height: NATIVE_H, bg: "#ffffff", render: renderFrontPageTemplate },
  boarding:  { name: "Boarding Pass",   photoCount: 2, height: NATIVE_H, bg: "#ffffff", render: renderBoardingPassTemplate },
  polaroid:  { name: "Polaroid Pile",   photoCount: 3, height: NATIVE_H, bg: "#fbf3e6", render: renderPolaroidPileTemplate },
  postcard:  { name: "Postcard",        photoCount: 1, height: NATIVE_H, bg: "#fdf6e8", render: renderPostcardTemplate },
  magazine:  { name: "Magazine Cover",  photoCount: 1, height: NATIVE_H, bg: "#ffffff", render: renderMagazineCoverTemplate },
  heart:     { name: "Heart Frame",     photoCount: 2, height: NATIVE_H, bg: "#fff5f6", render: renderHeartFrameTemplate },
  arcade:    { name: "Arcade Card",     photoCount: 2, height: NATIVE_H, bg: "#ffffff", render: renderArcadeTemplate },
  diary:     { name: "Diary Page",      photoCount: 2, height: NATIVE_H, bg: "#fffdf6", render: renderDiaryTemplate },
  insta:     { name: "Insta Post",      photoCount: 1, height: NATIVE_H, bg: "#ffffff", render: renderInstaTemplate }
};
const LAYOUT_ORDER = ['receipt', 'spotify', 'mixtape', 'insta', 'y2k', 'photocard', 'cashreceipt', 'memory', 'digicam', 'wanted', 'frontpage', 'oneway', 'admitone', 'boarding', 'scrapbook', 'film', 'stamps', 'ticket', 'comic', 'news', 'classic', 'grid', 'polaroid', 'postcard', 'magazine', 'heart', 'arcade', 'diary'];

function customReceiptPoseCount(layout) {
  let maxPose = 1;
  ((layout && layout.items) || []).forEach(it => {
    if (it.type === 'slot') {
      const p = parseInt(it.pose, 10) || 1;
      if (p > maxPose) maxPose = p;
    }
  });
  return maxPose;
}

function renderCustomReceiptLayout(ctx, width, layout) {
  const height = NATIVE_H;
  ctx.save();
  ctx.fillStyle = layout.bgColor || '#ffffff';
  ctx.fillRect(0, 0, width, height);
  if (typeof draw4RDesign === 'function') {
    draw4RDesign(ctx, layout.id, width, height);
  }

  const fakeEnv = {
    ctx,
    text: {
      title: evName(),
      sub: evDateText(evDateObj().toLocaleDateString()),
      note: (config.printMessage || config.receiptFooterText || '').trim()
    }
  };

  (layout.items || []).forEach(item => {
    if (item.type === 'slot') {
      const x = Number(item.x) || 0;
      const y = Number(item.y) || 0;
      const w = Math.max(24, Number(item.w) || 200);
      const h = Math.max(24, Number(item.h) || 200);
      const pose = Math.max(1, parseInt(item.pose, 10) || 1);
      const rad = Math.max(0, Number(item.radius) || 0);
      const bw = Math.max(0, Number(item.borderWidth) || 0);
      const bColor = item.borderColor || '#000000';
      const rot = (Number(item.rotation) || 0) * Math.PI / 180;
      const n = Math.max(1, capturedPhotos.length);
      const img = capturedPhotos.length ? capturedPhotos[(pose - 1) % n] : null;

      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      if (rot) ctx.rotate(rot);

      if (bw > 0) {
        ctx.fillStyle = bColor;
        ctx.beginPath();
        if ((rad || bw) && ctx.roundRect) ctx.roundRect(-w / 2 - bw, -h / 2 - bw, w + bw * 2, h + bw * 2, rad + bw * 0.4);
        else ctx.rect(-w / 2 - bw, -h / 2 - bw, w + bw * 2, h + bw * 2);
        ctx.fill();
      }

      ctx.beginPath();
      if (rad && ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, rad);
      else ctx.rect(-w / 2, -h / 2, w, h);
      ctx.clip();

      if (img || thumbMode) {
        drawImageCover(ctx, img, -w / 2, -h / 2, w, h);
      } else {
        ctx.fillStyle = '#f1ede4';
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fs = Math.max(14, Math.round(Math.min(w, h) * 0.16));
        ctx.font = `700 ${fs}px 'Space Grotesk', sans-serif`;
        ctx.fillText('POSE ' + pose, 0, 0);
      }
      ctx.restore();
    } else if (item.type === 'text' && typeof drawCustomTextItem === 'function') {
      drawCustomTextItem(ctx, item, fakeEnv);
    } else if (item.type === 'sticker' && typeof drawCustomStickerItem === 'function') {
      drawCustomStickerItem(ctx, item);
    }
  });
  ctx.restore();
}

function allReceiptLayoutsMap() {
  const map = Object.assign({}, LAYOUTS);
  const custom = (typeof config !== 'undefined' && Array.isArray(config.customReceiptLayouts))
    ? config.customReceiptLayouts
    : [];
  custom.forEach((layout, idx) => {
    if (!layout || !layout.id) return;
    map[layout.id] = {
      name: layout.name || ('Custom Receipt ' + (idx + 1)),
      code: layout.code || ('R' + (idx + 1)),
      photoCount: customReceiptPoseCount(layout),
      height: NATIVE_H,
      bg: layout.bgColor || '#ffffff',
      isCustom: true,
      render: (ctx, width) => renderCustomReceiptLayout(ctx, width, layout)
    };
  });
  return map;
}

function allReceiptLayoutOrder() {
  const custom = (typeof config !== 'undefined' && Array.isArray(config.customReceiptLayouts))
    ? config.customReceiptLayouts.map(l => l.id).filter(Boolean)
    : [];
  return LAYOUT_ORDER.concat(custom);
}

// Draw one layout at its designed size onto ctx
function drawLayoutContent(ctx, L, width, height, bg, ink) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  ctx.textBaseline = 'alphabetic';
  L.render(ctx, width);
}

function paintLayout(canvas, id, photos, thumb) {
  const L = allReceiptLayoutsMap()[id];
  if (!L) return;
  const width = config.paperWidth;
  const totalH = config.paperHeight || NATIVE_H;   // target total paper height (same for all layouts)
  const crestH = crestBandHeight(id);
  const band = brandBandInfo(id);
  const baseH = Math.max(200, totalH - crestH - band.height); // keep total print within paper height
  const paperH = crestH + baseH + band.height;
  canvas.width = width;
  canvas.height = paperH;
  const ctx = canvas.getContext('2d');

  const prev = { photos: capturedPhotos, frame: frameBorderStyle, thumb: thumbMode };
  capturedPhotos = photos;
  thumbMode = !!thumb;
  const override = config.frameOverride;
  frameBorderStyle = (override && override !== 'auto' && FRAME_STYLES[override]) ? override : (L.frame || 'polaroid');

  try {
    let bg = L.bg || '#ffffff';
    let ink = '#000000';
    if (L.usesFrame) {
      if (frameBorderStyle === 'vintage') bg = '#fef3c7';
      else if (frameBorderStyle === 'dark') { bg = '#1e293b'; ink = '#f8fafc'; }
    }

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, paperH);

    if (crestH) drawTopCrestBand(ctx, width, crestH, bg, ink);

    ctx.save();
    if (crestH) ctx.translate(0, crestH);
    if (baseH === L.height) {
      drawLayoutContent(ctx, L, width, baseH, bg, ink);
    } else {
      // paper length was changed in config: fit the designed sheet into it (shrink only, centred)
      const tmp = document.createElement('canvas');
      tmp.width = width;
      tmp.height = L.height;
      drawLayoutContent(tmp.getContext('2d'), L, width, L.height, bg, ink);
      const s = Math.min(1, baseH / L.height);
      const dw = width * s, dh = L.height * s;
      ctx.drawImage(tmp, (width - dw) / 2, (baseH - dh) / 2, dw, dh);
    }
    ctx.restore();

    drawCornerSeal(ctx, width, crestH, baseH, id, bg, ink);
    if (band.height) drawBrandBand(ctx, width, crestH + baseH, band, bg, ink);
    if (!thumb && typeof drawGuestStickersOnCanvas === 'function') {
      drawGuestStickersOnCanvas(canvas);
    }
  } finally {
    capturedPhotos = prev.photos;
    frameBorderStyle = prev.frame;
    thumbMode = prev.thumb;
  }
}

function renderCanvas() {
  const canvasBooth = document.getElementById('booth-strip-canvas');
  if (!canvasBooth) return;
  const photos = typeof getFilteredPhotos === 'function' ? getFilteredPhotos(capturedPhotos) : capturedPhotos;
  if (typeof isPhoto4RMode === 'function' && isPhoto4RMode()) {
    render4RPhoto(canvasBooth, photos, config.photo4rStyle, selectedColorMode, guest4RText);
  } else {
    paintLayout(canvasBooth, selectedLayout, photos, false);
  }
}

function makeLayoutThumb(id) {
  const full = document.createElement('canvas');
  paintLayout(full, id, [], true);
  const small = document.createElement('canvas');
  const w = 420;
  small.width = w;
  small.height = Math.round(full.height * (w / full.width));
  const sctx = small.getContext('2d');
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(full, 0, 0, small.width, small.height);
  return small.toDataURL('image/png');
}

// Make sure the web fonts used on the canvas are really loaded before drawing
function preloadCanvasFonts() {
  const list = [
    "800 40px 'Baloo 2'", "44px 'Pacifico'", "bold 20px 'Courier Prime'",
    "42px 'Alex Brush'", "700 40px 'Dancing Script'", "400 24px 'Montserrat'",
    "700 38px 'Playfair Display'", "italic 500 24px 'Playfair Display'", "900 38px 'Playfair Display'",
    "700 36px 'Bebas Neue'", "52px 'Libre Barcode 128'",
    "500 20px 'Space Grotesk'", "700 20px 'Space Grotesk'", "900 40px 'Space Grotesk'", "48px 'Abril Fatface'",
    `bold 20px '${config.customFont}'`, "italic 30px 'Caveat'", "24px 'Press Start 2P'",
    "44px 'Fredoka'", "30px 'Righteous'"
  ];
  const loads = Promise.all(list.map(f => document.fonts.load(f).catch(() => {})));
  const timeout = new Promise(r => setTimeout(r, 4000));
  return Promise.race([loads, timeout]);
}
