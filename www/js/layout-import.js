/* =========================================================
   MEMORY TAB — AI LAYOUT IMPORT & PHOTO SLOT DETECTION
   Supports PNG, JPG/JPEG, WebP, and PDF ready-made templates.
   Combines real Pixel Computer Vision + Gemini Vision API,
   interactive Detection Review & manual correction, custom
   photo masks, and direct Photobooth Studio & Print integration.
   ========================================================= */

let layoutImportState = null;
let layoutImportDrag = null;
let layoutImportPdfDoc = null;
let layoutImportSelectedSlotId = null;

function importUid(prefix) {
  return (prefix || 'imp') + '_' + Math.random().toString(36).slice(2, 9);
}

/* ---------- 1. FILE DECODING (PNG / JPG / PDF) ---------- */

async function loadPdfJsLib() {
  if (window.__memoryTabPdfJs) return window.__memoryTabPdfJs;
  const pdfjsLib = await import('/vendor/pdfjs/pdf.min.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
  window.__memoryTabPdfJs = pdfjsLib;
  return pdfjsLib;
}

async function decodeUploadedDesignFile(file, pageNumber) {
  const name = (file && file.name) || 'Imported Layout';
  const type = String((file && file.type) || '').toLowerCase();
  const isPdf = type === 'application/pdf' || /\.pdf$/i.test(name);

  if (isPdf) {
    const pdfjsLib = await loadPdfJsLib();
    const buf = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buf),
      cMapUrl: '/vendor/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/vendor/pdfjs/standard_fonts/'
    });
    const pdfDoc = await loadingTask.promise;
    layoutImportPdfDoc = pdfDoc;
    const pageIdx = Math.max(1, Math.min(pdfDoc.numPages, Number(pageNumber) || 1));
    const page = await pdfDoc.getPage(pageIdx);
    const vp1 = page.getViewport({ scale: 1 });
    const longSide = Math.max(vp1.width, vp1.height, 1);
    const targetScale = Math.max(1.5, Math.min(4.0, 2100 / longSide));
    const vp = page.getViewport({ scale: targetScale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d', { alpha: true });
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    await page.render({
      canvasContext: ctx,
      viewport: vp,
      background: 'rgba(0,0,0,0)'
    }).promise;
    return {
      canvas,
      fileName: name.replace(/\.pdf$/i, ''),
      isPdf: true,
      numPages: pdfDoc.numPages,
      pageNumber: pageIdx
    };
  }

  layoutImportPdfDoc = null;
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    el.src = dataUrl;
  });

  const maxSide = 2200;
  const sw = img.naturalWidth || img.width || 1200;
  const sh = img.naturalHeight || img.height || 1800;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext('2d', { alpha: true });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return {
    canvas,
    fileName: name.replace(/\.[a-z0-9]+$/i, ''),
    isPdf: false,
    numPages: 1,
    pageNumber: 1
  };
}

async function renderPdfPageFromLoadedDoc(pageNumber) {
  if (!layoutImportPdfDoc) return null;
  const pageIdx = Math.max(1, Math.min(layoutImportPdfDoc.numPages, Number(pageNumber) || 1));
  const page = await layoutImportPdfDoc.getPage(pageIdx);
  const vp1 = page.getViewport({ scale: 1 });
  const scale = Math.max(1.5, Math.min(4.0, 2100 / Math.max(vp1.width, vp1.height, 1)));
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(vp.width));
  canvas.height = Math.max(1, Math.round(vp.height));
  const ctx = canvas.getContext('2d', { alpha: true });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp, background: 'rgba(0,0,0,0)' }).promise;
  return { canvas, pageNumber: pageIdx };
}

/* ---------- 2. REAL PIXEL COMPUTER VISION ENGINE ---------- */

function cvRdpSimplify(points, epsilon) {
  if (!points || points.length <= 3) return points || [];
  let maxDist = 0;
  let index = 0;
  const p0 = points[0];
  const p1 = points[points.length - 1];
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const lenSq = dx * dx + dy * dy;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((p.x - p0.x) * dx + (p.y - p0.y) * dy) / lenSq)) : 0;
    const px = p0.x + t * dx;
    const py = p0.y + t * dy;
    const d = Math.hypot(p.x - px, p.y - py);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = cvRdpSimplify(points.slice(0, index + 1), epsilon);
    const right = cvRdpSimplify(points.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [p0, p1];
}

function cvExtractCustomMaskPolygon(pixels, compSet, aw, rcX, rcY, rw, rh, rotRad) {
  // Find boundary pixels of component and sort angularly into clean polygon slices
  const cos = Math.cos(-rotRad);
  const sin = Math.sin(-rotRad);
  const boundary = [];
  for (let i = 0; i < pixels.length; i++) {
    const p = pixels[i];
    const x = p % aw;
    const y = (p - x) / aw;
    if (
      !compSet.has(p - 1) ||
      !compSet.has(p + 1) ||
      !compSet.has(p - aw) ||
      !compSet.has(p + aw)
    ) {
      const dx = x - rcX;
      const dy = y - rcY;
      const u = dx * cos - dy * sin;
      const v = dx * sin + dy * cos;
      const nx = Math.max(0, Math.min(1, u / rw + 0.5));
      const ny = Math.max(0, Math.min(1, v / rh + 0.5));
      boundary.push({ x: nx, y: ny, ang: Math.atan2(ny - 0.5, nx - 0.5), r: Math.hypot(nx - 0.5, ny - 0.5) });
    }
  }
  if (boundary.length < 8) return null;

  // Bin into 48 angular sectors keeping outermost boundary per angle for clean star/heart/polygon silhouette
  const bins = 48;
  const hull = [];
  for (let b = 0; b < bins; b++) {
    const a0 = -Math.PI + (b * Math.PI * 2) / bins;
    const a1 = a0 + (Math.PI * 2) / bins;
    let best = null;
    for (let i = 0; i < boundary.length; i++) {
      const pt = boundary[i];
      if (pt.ang >= a0 && pt.ang < a1) {
        if (!best || pt.r > best.r) best = pt;
      }
    }
    if (best) hull.push({ x: best.x, y: best.y });
  }
  if (hull.length < 5) return null;
  const closed = hull.concat([hull[0]]);
  const simplified = cvRdpSimplify(closed, 0.025);
  const trimmed = simplified.length > 4 ? simplified.slice(0, -1) : hull;
  return trimmed.slice(0, 32).map(pt => ({
    x: Math.round(pt.x * 1000) / 1000,
    y: Math.round(pt.y * 1000) / 1000
  }));
}

function cvAnalyzeComponent(pixels, aw, ah, grad, alphaArr, sourceKind) {
  const totalPixels = aw * ah;
  const area = pixels.length;
  if (area < totalPixels * 0.014 || area > totalPixels * 0.80) return null;

  const compSet = new Set(pixels);
  let minX = aw, minY = ah, maxX = 0, maxY = 0;
  let sumX = 0, sumY = 0;
  for (let i = 0; i < area; i++) {
    const p = pixels[i];
    const x = p % aw;
    const y = (p - x) / aw;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    sumX += x;
    sumY += y;
  }

  const bboxW = maxX - minX + 1;
  const bboxH = maxY - minY + 1;
  if (bboxW < aw * 0.06 || bboxH < ah * 0.06) return null;
  if (bboxW > aw * 0.94 && bboxH > ah * 0.94) return null;

  const cx = sumX / area;
  const cy = sumY / area;

  // PCA moments for true orientation angle
  let mu20 = 0, mu02 = 0, mu11 = 0;
  for (let i = 0; i < area; i++) {
    const p = pixels[i];
    const x = (p % aw) - cx;
    const y = ((p - (p % aw)) / aw) - cy;
    mu20 += x * x;
    mu02 += y * y;
    mu11 += x * y;
  }
  let theta = 0.5 * Math.atan2(2 * mu11, mu20 - mu02);
  let deg = (theta * 180) / Math.PI;
  // Fold rotation cleanly into [-45, 45] so upright/landscape boxes map to clean unrotated (w, h) + small tilt
  while (deg > 45) deg -= 90;
  while (deg < -45) deg += 90;
  if (Math.abs(deg) < 1.8) deg = 0;
  const rotRad = (deg * Math.PI) / 180;
  const cos = Math.cos(-rotRad);
  const sin = Math.sin(-rotRad);

  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (let i = 0; i < area; i++) {
    const p = pixels[i];
    const x = (p % aw) - cx;
    const y = ((p - (p % aw)) / aw) - cy;
    const u = x * cos - y * sin;
    const v = x * sin + y * cos;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const rw = Math.max(4, maxU - minU + 1);
  const rh = Math.max(4, maxV - minV + 1);
  const aspect = rw / rh;
  if (aspect < 0.18 || aspect > 5.5) return null;

  const uMid = (minU + maxU) / 2;
  const vMid = (minV + maxV) / 2;
  const rcX = cx + (uMid * Math.cos(rotRad) - vMid * Math.sin(rotRad));
  const rcY = cy + (uMid * Math.sin(rotRad) + vMid * Math.cos(rotRad));

  const rectArea = rw * rh;
  const rectangularity = area / Math.max(1, rectArea);
  if (rectangularity < 0.42) return null;

  // Measure interior edge density & ellipse containment & corner rounding
  let insideEllipseCount = 0;
  let topEllipseCount = 0;
  let bottomRectCount = 0;
  let bottomPixels = 0;
  let cornerHits = 0;
  let interiorEdges = 0;
  let interiorPixels = 0;
  let perimeterGradSum = 0;
  let perimeterCount = 0;

  for (let i = 0; i < area; i++) {
    const p = pixels[i];
    const x = p % aw;
    const y = (p - x) / aw;
    const dx = x - rcX;
    const dy = y - rcY;
    const u = dx * cos - dy * sin;
    const v = dx * sin + dy * cos;
    const nu = u / (rw / 2);
    const nv = v / (rh / 2);
    const r2 = nu * nu + nv * nv;

    if (r2 <= 1.06) {
      insideEllipseCount++;
      if (nv < 0) topEllipseCount++;
    }
    if (nv >= 0) {
      bottomPixels++;
      if (Math.abs(nu) <= 1.02) bottomRectCount++;
    }
    if (Math.abs(nu) > 0.78 && Math.abs(nv) > 0.78) {
      cornerHits++;
    }

    const isBorder = !compSet.has(p - 1) || !compSet.has(p + 1) || !compSet.has(p - aw) || !compSet.has(p + aw);
    if (isBorder) {
      perimeterGradSum += grad[p] || 0;
      perimeterCount++;
    } else if (Math.abs(nu) < 0.72 && Math.abs(nv) < 0.72) {
      interiorPixels++;
      if ((grad[p] || 0) > 22) interiorEdges++;
    }
  }

  const interiorEdgeDensity = interiorPixels > 20 ? interiorEdges / interiorPixels : 0;
  if (sourceKind !== 'transparent' && interiorEdgeDensity > 0.24 && rectangularity < 0.85) {
    // Reject dense graphic/text noise unless clearly transparent cutout
    return null;
  }

  const ellipseIdealArea = Math.PI * (rw / 2) * (rh / 2);
  const ellipseCoverage = area / Math.max(1, ellipseIdealArea);
  const ellipsePurity = insideEllipseCount / Math.max(1, area);
  const cornerDensity = cornerHits / Math.max(1, area * (0.22 * 0.22 * 4));

  let shape = 'rect';
  let cornerRadiusPct = 0;
  let customMaskPath = null;

  if (ellipsePurity > 0.88 && Math.abs(ellipseCoverage - 1) < 0.16 && rectangularity < 0.845) {
    shape = Math.abs(rw - rh) / Math.max(rw, rh) < 0.08 ? 'circle' : 'oval';
  } else if (
    rectangularity >= 0.76 &&
    rectangularity < 0.91 &&
    (topEllipseCount / Math.max(1, area * 0.5)) > 0.74 &&
    (bottomPixels > 10 && bottomRectCount / bottomPixels > 0.93)
  ) {
    shape = 'arch';
  } else if (rectangularity >= 0.855) {
    shape = Math.abs(rw - rh) / Math.max(rw, rh) < 0.065 ? 'square' : 'rect';
    if (cornerDensity < 0.72 && rectangularity < 0.975) {
      const missingCornerArea = Math.max(0, rectArea - area);
      const estR = Math.sqrt(missingCornerArea / (4 - Math.PI));
      cornerRadiusPct = Math.max(0, Math.min(0.45, estR / Math.max(1, Math.min(rw, rh))));
    }
  } else {
    shape = 'custom';
    customMaskPath = cvExtractCustomMaskPolygon(pixels, compSet, aw, rcX, rcY, rw, rh, rotRad);
    if (!customMaskPath) shape = 'rect';
  }

  const avgBoundaryGrad = perimeterCount > 0 ? perimeterGradSum / perimeterCount : 0;
  let confidence = sourceKind === 'transparent' ? 0.93 : 0.78;
  const uncertainReasons = [];

  if (sourceKind !== 'transparent') {
    if (avgBoundaryGrad < 16) {
      confidence -= 0.22;
      uncertainReasons.push('Soft or low-contrast boundary');
    }
    if (interiorEdgeDensity > 0.095) {
      confidence -= 0.18;
      uncertainReasons.push('Interior detail or text — verify not decorative');
    }
    if (aspect < 0.34 || aspect > 3.0) {
      confidence -= 0.14;
      uncertainReasons.push('Unusual aspect ratio');
    }
  }
  confidence = Math.max(0.25, Math.min(0.98, Math.round(confidence * 100) / 100));

  const nx = Math.max(0, Math.min(0.96, (rcX - rw / 2) / aw));
  const ny = Math.max(0, Math.min(0.96, (rcY - rh / 2) / ah));
  const nw = Math.max(0.04, Math.min(1 - nx, rw / aw));
  const nh = Math.max(0.04, Math.min(1 - ny, rh / ah));

  return {
    x: nx,
    y: ny,
    w: nw,
    h: nh,
    shape,
    rotationDeg: Math.round(deg * 10) / 10,
    cornerRadiusPct: Math.round(cornerRadiusPct * 1000) / 1000,
    customMaskPath,
    confidence,
    uncertain: confidence < 0.75 || uncertainReasons.length > 0,
    reason: uncertainReasons[0] || (sourceKind === 'transparent' ? 'Transparent cutout opening' : 'Detected flat window'),
    source: 'cv'
  };
}

function cvBoxIoU(a, b) {
  const ax1 = a.x + a.w, ay1 = a.y + a.h;
  const bx1 = b.x + b.w, by1 = b.y + b.h;
  const ix0 = Math.max(a.x, b.x);
  const iy0 = Math.max(a.y, b.y);
  const ix1 = Math.min(ax1, bx1);
  const iy1 = Math.min(ay1, by1);
  const iw = Math.max(0, ix1 - ix0);
  const ih = Math.max(0, iy1 - iy0);
  const inter = iw * ih;
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}

function cvBoxContains(outer, inner) {
  return (
    inner.x >= outer.x - 0.025 &&
    inner.y >= outer.y - 0.025 &&
    (inner.x + inner.w) <= (outer.x + outer.w + 0.025) &&
    (inner.y + inner.h) <= (outer.y + outer.h + 0.025)
  );
}

function cvAnalyzeLayoutImage(srcCanvas) {
  const sw = srcCanvas.width || 1200;
  const sh = srcCanvas.height || 1800;
  const maxDim = 440;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const aw = Math.max(48, Math.round(sw * scale));
  const ah = Math.max(48, Math.round(sh * scale));

  const work = document.createElement('canvas');
  work.width = aw;
  work.height = ah;
  const wctx = work.getContext('2d', { alpha: true });
  wctx.clearRect(0, 0, aw, ah);
  wctx.drawImage(srcCanvas, 0, 0, aw, ah);

  const imgData = wctx.getImageData(0, 0, aw, ah).data;
  const n = aw * ah;
  const luma = new Float32Array(n);
  const alphaArr = new Uint8Array(n);
  const grad = new Float32Array(n);
  let transparentCount = 0;

  for (let i = 0, p = 0; i < imgData.length; i += 4, p++) {
    const a = imgData[i + 3];
    alphaArr[p] = a;
    if (a < 210) transparentCount++;
    luma[p] = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
  }

  // Color + luminance gradient
  for (let y = 1; y < ah - 1; y++) {
    for (let x = 1; x < aw - 1; x++) {
      const p = y * aw + x;
      const i = p * 4;
      const gxL = Math.abs(luma[p + 1] - luma[p - 1]);
      const gyL = Math.abs(luma[p + aw] - luma[p - aw]);
      const gxR = Math.abs(imgData[i + 4] - imgData[i - 4]);
      const gyR = Math.abs(imgData[i + aw * 4] - imgData[i - aw * 4]);
      const gxG = Math.abs(imgData[i + 5] - imgData[i - 3]);
      const gyG = Math.abs(imgData[i + aw * 4 + 1] - imgData[i - aw * 4 + 1]);
      const gxB = Math.abs(imgData[i + 6] - imgData[i - 2]);
      const gyB = Math.abs(imgData[i + aw * 4 + 2] - imgData[i - aw * 4 + 2]);
      const g = Math.max(gxL + gyL, (gxR + gyR) * 0.75, (gxG + gyG) * 0.75, (gxB + gyB) * 0.75);
      grad[p] = g;
    }
  }

  const hasTransparency = transparentCount / n > 0.015;
  const candidates = [];

  // BFS helper on flat Uint8Array mask
  function collectComponents(maskArr, excludePerimeterLarge, sourceKind) {
    const visited = new Uint8Array(n);
    const queue = new Int32Array(n);
    for (let start = 0; start < n; start++) {
      if (!maskArr[start] || visited[start]) continue;
      let qh = 0, qt = 0;
      queue[qt++] = start;
      visited[start] = 1;
      const pixels = [];
      let touchesEdge = false;
      while (qh < qt) {
        const p = queue[qh++];
        pixels.push(p);
        const x = p % aw;
        const y = (p - x) / aw;
        if (x <= 1 || y <= 1 || x >= aw - 2 || y >= ah - 2) touchesEdge = true;
        if (x > 0 && maskArr[p - 1] && !visited[p - 1]) { visited[p - 1] = 1; queue[qt++] = p - 1; }
        if (x + 1 < aw && maskArr[p + 1] && !visited[p + 1]) { visited[p + 1] = 1; queue[qt++] = p + 1; }
        if (y > 0 && maskArr[p - aw] && !visited[p - aw]) { visited[p - aw] = 1; queue[qt++] = p - aw; }
        if (y + 1 < ah && maskArr[p + aw] && !visited[p + aw]) { visited[p + aw] = 1; queue[qt++] = p + aw; }
      }
      if (excludePerimeterLarge && touchesEdge && pixels.length > n * 0.18) continue;
      if (touchesEdge && sourceKind === 'transparent' && pixels.length > n * 0.25) continue;
      const analyzed = cvAnalyzeComponent(pixels, aw, ah, grad, alphaArr, sourceKind);
      if (analyzed) candidates.push(analyzed);
    }
  }

  // Pass 1: Transparent slot openings
  if (hasTransparency) {
    const transMask = new Uint8Array(n);
    for (let p = 0; p < n; p++) {
      if (alphaArr[p] < 190) transMask[p] = 1;
    }
    collectComponents(transMask, true, 'transparent');
  }

  // Pass 2: Uniform / edge-bounded opaque openings (handles white, black, pastel, colored windows)
  const sortedGrad = Float32Array.from(grad).sort();
  const medianGrad = sortedGrad[Math.floor(n * 0.5)] || 0;
  const edgeBarrier = Math.max(16, Math.min(34, medianGrad + 18));

  const flatMask = new Uint8Array(n);
  for (let y = 1; y < ah - 1; y++) {
    for (let x = 1; x < aw - 1; x++) {
      const p = y * aw + x;
      if (hasTransparency && alphaArr[p] < 190) continue;
      if (grad[p] < edgeBarrier) {
        // Check 1px neighbor dilation around strong edges so thin 1px frames isolate cleanly
        if (grad[p - 1] < edgeBarrier * 1.35 && grad[p + 1] < edgeBarrier * 1.35 &&
            grad[p - aw] < edgeBarrier * 1.35 && grad[p + aw] < edgeBarrier * 1.35) {
          flatMask[p] = 1;
        }
      }
    }
  }
  collectComponents(flatMask, true, 'opaque');

  // Deduplicate overlapping/nested boxes (prefer higher confidence / transparent / inner opening)
  candidates.sort((a, b) => {
    const sa = (a.source === 'transparent' ? 2 : 1) * a.confidence;
    const sb = (b.source === 'transparent' ? 2 : 1) * b.confidence;
    return sb - sa;
  });

  const merged = [];
  for (const cand of candidates) {
    let skip = false;
    for (let i = 0; i < merged.length; i++) {
      const kept = merged[i];
      if (cvBoxIoU(cand, kept) > 0.55) {
        skip = true;
        break;
      }
      // If cand is an outer thin frame wrapping kept (> 0.65 fill), keep inner photo opening
      if (cvBoxContains(cand, kept) && (kept.w * kept.h) > 0.55 * (cand.w * cand.h)) {
        skip = true;
        break;
      }
      // If kept was an outer frame wrapping a tighter inner opening cand, replace outer with inner
      if (cvBoxContains(kept, cand) && (cand.w * cand.h) > 0.55 * (kept.w * kept.h) && cand.confidence >= kept.confidence - 0.1) {
        merged[i] = cand;
        skip = true;
        break;
      }
    }
    if (!skip) merged.push(cand);
  }

  // Sort reading order: top row -> bottom row, left -> right
  merged.sort((a, b) => {
    const ay = a.y + a.h * 0.5;
    const by = b.y + b.h * 0.5;
    if (Math.abs(ay - by) > 0.08) return ay - by;
    return (a.x + a.w * 0.5) - (b.x + b.w * 0.5);
  });

  // Sample outer edge color for transparent base sheet
  let rSum = 0, gSum = 0, bSum = 0, edgeCnt = 0;
  for (let x = 0; x < aw; x++) {
    [x, (ah - 1) * aw + x].forEach(p => {
      if (alphaArr[p] > 200) {
        rSum += imgData[p * 4];
        gSum += imgData[p * 4 + 1];
        bSum += imgData[p * 4 + 2];
        edgeCnt++;
      }
    });
  }
  const avgRgb = edgeCnt > 0
    ? [Math.round(rSum / edgeCnt), Math.round(gSum / edgeCnt), Math.round(bSum / edgeCnt)]
    : [255, 255, 255];
  const edgeHex = '#' + avgRgb.map(v => v.toString(16).padStart(2, '0')).join('');

  return {
    srcW: sw,
    srcH: sh,
    hasTransparency,
    edgeColor: hasTransparency ? '#ffffff' : edgeHex,
    slots: merged.slice(0, 12)
  };
}

/* ---------- 3. HYBRID AI VISION + CV FUSION ---------- */

function buildAnalysisDataUrl(srcCanvas) {
  const sw = srcCanvas.width || 1200;
  const sh = srcCanvas.height || 1800;
  const maxSide = 1200;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale));
  c.height = Math.max(1, Math.round(sh * scale));
  const ctx = c.getContext('2d', { alpha: true });
  ctx.drawImage(srcCanvas, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

function fuseCvAndAiSlots(cvResult, aiResult) {
  const cvSlots = (cvResult && cvResult.slots) || [];
  if (!aiResult || !aiResult.ok || !Array.isArray(aiResult.slots)) {
    return {
      slots: cvSlots,
      engineLabel: 'Pixel Computer Vision (Local)',
      aiError: (aiResult && aiResult.error) || 'AI Vision unavailable',
      detectedFormat: inferFormatFromCanvas(cvResult.srcW, cvResult.srcH)
    };
  }

  const aiSlots = aiResult.slots;
  const fused = [];
  const usedCv = new Set();

  aiSlots.forEach(aiSlot => {
    let bestIdx = -1;
    let bestIou = 0;
    cvSlots.forEach((cvSlot, idx) => {
      if (usedCv.has(idx)) return;
      const iou = cvBoxIoU(aiSlot, cvSlot);
      if (iou > bestIou) {
        bestIou = iou;
        bestIdx = idx;
      }
    });

    if (bestIdx >= 0 && bestIou >= 0.35) {
      usedCv.add(bestIdx);
      const cvSlot = cvSlots[bestIdx];
      // Use sub-pixel CV geometry when tightly aligned (> 0.65 IoU), enriched with AI shape/confidence
      const useCvBounds = bestIou >= 0.65 && cvSlot.source === 'transparent';
      fused.push({
        x: useCvBounds ? cvSlot.x : (aiSlot.x * 0.65 + cvSlot.x * 0.35),
        y: useCvBounds ? cvSlot.y : (aiSlot.y * 0.65 + cvSlot.y * 0.35),
        w: useCvBounds ? cvSlot.w : (aiSlot.w * 0.65 + cvSlot.w * 0.35),
        h: useCvBounds ? cvSlot.h : (aiSlot.h * 0.65 + cvSlot.h * 0.35),
        shape: aiSlot.shape || cvSlot.shape || 'rect',
        rotationDeg: Math.abs(aiSlot.rotationDeg || 0) >= 1.5 ? aiSlot.rotationDeg : (cvSlot.rotationDeg || 0),
        cornerRadiusPct: aiSlot.cornerRadiusPct > 0 ? aiSlot.cornerRadiusPct : (cvSlot.cornerRadiusPct || 0),
        customMaskPath: (aiSlot.shape === 'custom' || cvSlot.shape === 'custom') ? (cvSlot.customMaskPath || null) : null,
        confidence: Math.max(aiSlot.confidence || 0.8, 0.8),
        uncertain: Boolean(aiSlot.uncertain) || (aiSlot.confidence || 0) < 0.72,
        reason: aiSlot.reason || 'Confirmed by AI Vision + Pixel CV',
        source: 'hybrid'
      });
    } else {
      fused.push({
        x: aiSlot.x,
        y: aiSlot.y,
        w: aiSlot.w,
        h: aiSlot.h,
        shape: aiSlot.shape || 'rect',
        rotationDeg: aiSlot.rotationDeg || 0,
        cornerRadiusPct: aiSlot.cornerRadiusPct || 0,
        customMaskPath: null,
        confidence: aiSlot.confidence || 0.75,
        uncertain: Boolean(aiSlot.uncertain) || (aiSlot.confidence || 0) < 0.78,
        reason: aiSlot.reason || 'Detected by AI Vision',
        source: 'ai'
      });
    }
  });

  // Sort top-to-bottom, left-to-right
  fused.sort((a, b) => {
    const ay = a.y + a.h * 0.5;
    const by = b.y + b.h * 0.5;
    if (Math.abs(ay - by) > 0.08) return ay - by;
    return (a.x + a.w * 0.5) - (b.x + b.w * 0.5);
  });

  return {
    slots: fused,
    engineLabel: 'AI Vision (Gemini) + Pixel CV',
    aiError: '',
    detectedFormat: aiResult.detectedFormat || inferFormatFromCanvas(cvResult.srcW, cvResult.srcH)
  };
}

function inferFormatFromCanvas(w, h) {
  const aspect = w / Math.max(1, h);
  if (aspect < 0.48) return '2x6';
  if (aspect > 1.15) return '4x6l';
  return '4x6';
}

/* ---------- 4. FORMAT TARGETS & COORDINATE NORMALIZATION ---------- */

function importTargetDims(format, srcW, srcH) {
  if (format === 'receipt') {
    const pw = (typeof config !== 'undefined' && config.paperWidth) || 576;
    const nativeH = (typeof NATIVE_H !== 'undefined' && NATIVE_H) || 1152;
    const srcAspect = srcW / Math.max(1, srcH);
    const estH = Math.max(700, Math.min(2400, Math.round(pw / Math.max(0.22, srcAspect))));
    return { w: pw, h: estH > nativeH * 1.15 ? estH : nativeH, size: 'receipt', doubleStrip: false };
  }
  if (format === '4x6l') return { w: 1800, h: 1200, size: '4x6l', doubleStrip: false };
  if (format === '2x6') return { w: 1200, h: 1800, size: '4x6', doubleStrip: true };
  return { w: 1200, h: 1800, size: '4x6', doubleStrip: false };
}

function computeArtworkPlacementRect(srcW, srcH, targetW, targetH, doubleStrip) {
  const srcAspect = srcW / Math.max(1, srcH);
  if (doubleStrip && srcAspect < 0.48) {
    const halfW = Math.round(targetW / 2);
    const targetAspect = halfW / targetH;
    const bgFit = Math.abs(srcAspect - targetAspect) <= 0.03 ? 'cover' : 'contain';
    const scale = bgFit === 'contain' ? Math.min(halfW / srcW, targetH / srcH) : Math.max(halfW / srcW, targetH / srcH);
    const dw = srcW * scale;
    const dh = srcH * scale;
    return {
      bgFit,
      tiled2x6: true,
      artX: (halfW - dw) / 2,
      artY: (targetH - dh) / 2,
      artW: dw,
      artH: dh,
      halfW
    };
  }
  const targetAspect = targetW / targetH;
  const bgFit = Math.abs(srcAspect - targetAspect) <= 0.03 ? 'cover' : 'contain';
  const scale = bgFit === 'contain' ? Math.min(targetW / srcW, targetH / srcH) : Math.max(targetW / srcW, targetH / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  return {
    bgFit,
    tiled2x6: false,
    artX: (targetW - dw) / 2,
    artY: (targetH - dh) / 2,
    artW: dw,
    artH: dh,
    halfW: targetW
  };
}

function normalizedSlotsToReviewSlots(normSlots, srcW, srcH, targetFormat) {
  const dims = importTargetDims(targetFormat, srcW, srcH);
  const place = computeArtworkPlacementRect(srcW, srcH, dims.w, dims.h, dims.doubleStrip);
  const out = [];
  normSlots.forEach((s, idx) => {
    const x = Math.round(place.artX + s.x * place.artW);
    const y = Math.round(place.artY + s.y * place.artH);
    const w = Math.max(32, Math.round(s.w * place.artW));
    const h = Math.max(32, Math.round(s.h * place.artH));
    const radius = Math.round((s.cornerRadiusPct || 0) * Math.min(w, h));
    out.push({
      id: importUid('slot'),
      pose: idx + 1,
      x,
      y,
      w,
      h,
      shape: s.shape || 'rect',
      rotation: Number(s.rotationDeg) || 0,
      radius,
      customMaskPath: Array.isArray(s.customMaskPath) ? s.customMaskPath : null,
      confidence: Number(s.confidence) || 0.75,
      uncertain: Boolean(s.uncertain),
      reason: s.reason || ''
    });
  });
  return { dims, place, slots: out };
}

/* ---------- 5. UPLOAD ENTRY & DETECTION PIPELINE ---------- */

async function builderStartImportReadyMade(event) {
  const file = event && event.target && event.target.files && event.target.files[0];
  if (event && event.target) event.target.value = '';
  if (!file) return;

  builderOpenImportModalShell('Decoding layout artwork…');
  try {
    const decoded = await decodeUploadedDesignFile(file, 1);
    await builderRunImportDetectionOnCanvas(decoded);
  } catch (err) {
    builderCloseImportModal();
    if (typeof showToast === 'function') {
      showToast((err && err.message) || 'Could not import that file. Use PNG, JPG, or PDF.');
    }
  }
}

async function builderChangeImportPdfPage(pageNum) {
  if (!layoutImportState || !layoutImportPdfDoc) return;
  const statusEl = document.getElementById('import-review-status');
  if (statusEl) statusEl.textContent = `Rendering PDF page ${pageNum} and analyzing slots…`;
  try {
    const rendered = await renderPdfPageFromLoadedDoc(pageNum);
    if (!rendered) return;
    await builderRunImportDetectionOnCanvas({
      canvas: rendered.canvas,
      fileName: layoutImportState.baseName,
      isPdf: true,
      numPages: layoutImportState.numPages,
      pageNumber: rendered.pageNumber
    });
  } catch (err) {
    if (typeof showToast === 'function') showToast('Could not render PDF page.');
  }
}

async function builderRunImportDetectionOnCanvas(decoded) {
  const statusEl = document.getElementById('import-review-status');
  if (statusEl) statusEl.textContent = 'Running Pixel Computer Vision + AI Vision detection…';

  const cvResult = cvAnalyzeLayoutImage(decoded.canvas);
  const analysisUrl = buildAnalysisDataUrl(decoded.canvas);
  let aiResult = null;
  try {
    const resp = await fetch('/api/layout/detect-slots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: analysisUrl,
        width: cvResult.srcW,
        height: cvResult.srcH,
        hasTransparency: cvResult.hasTransparency,
        cvCandidates: cvResult.slots
      })
    });
    const data = await resp.json().catch(() => null);
    if (resp.ok && data && data.ok) {
      aiResult = data;
    } else {
      aiResult = { ok: false, error: (data && data.error) || `AI server responded (${resp.status})` };
    }
  } catch (e) {
    aiResult = { ok: false, error: 'Network error contacting AI Vision endpoint.' };
  }

  const fused = fuseCvAndAiSlots(cvResult, aiResult);
  const format = fused.detectedFormat || '4x6';
  const mapped = normalizedSlotsToReviewSlots(fused.slots, cvResult.srcW, cvResult.srcH, format);

  // Store high-resolution artwork preserving transparency (PNG when transparent, crisp JPEG/PNG otherwise)
  const artworkDataUrl = cvResult.hasTransparency
    ? decoded.canvas.toDataURL('image/png')
    : decoded.canvas.toDataURL('image/jpeg', 0.92);

  layoutImportState = {
    baseName: decoded.fileName || 'Imported Design',
    name: decoded.fileName || 'Imported Design',
    code: builderNextCode(format === 'receipt'),
    format,
    isPdf: decoded.isPdf,
    numPages: decoded.numPages || 1,
    pageNumber: decoded.pageNumber || 1,
    srcCanvas: decoded.canvas,
    srcW: cvResult.srcW,
    srcH: cvResult.srcH,
    hasTransparency: cvResult.hasTransparency,
    bgColor: cvResult.edgeColor || '#ffffff',
    artworkDataUrl,
    artworkLayer: 'backdrop',
    engineLabel: fused.engineLabel,
    aiError: fused.aiError,
    normSlots: fused.slots,
    targetW: mapped.dims.w,
    targetH: mapped.dims.h,
    doubleStrip: mapped.dims.doubleStrip,
    bgFit: mapped.place.bgFit,
    tiled2x6: mapped.place.tiled2x6,
    slots: mapped.slots
  };
  layoutImportSelectedSlotId = mapped.slots[0] ? mapped.slots[0].id : null;
  builderRenderImportReviewModal();
}

async function builderReanalyzeImportSlots() {
  if (!layoutImportState || !layoutImportState.srcCanvas) return;
  await builderRunImportDetectionOnCanvas({
    canvas: layoutImportState.srcCanvas,
    fileName: layoutImportState.baseName,
    isPdf: layoutImportState.isPdf,
    numPages: layoutImportState.numPages,
    pageNumber: layoutImportState.pageNumber
  });
}

function builderChangeImportFormat(newFormat) {
  if (!layoutImportState) return;
  const oldW = layoutImportState.targetW;
  const oldH = layoutImportState.targetH;
  const dims = importTargetDims(newFormat, layoutImportState.srcW, layoutImportState.srcH);
  const place = computeArtworkPlacementRect(layoutImportState.srcW, layoutImportState.srcH, dims.w, dims.h, dims.doubleStrip);
  layoutImportState.format = newFormat;
  layoutImportState.targetW = dims.w;
  layoutImportState.targetH = dims.h;
  layoutImportState.doubleStrip = dims.doubleStrip;
  layoutImportState.bgFit = place.bgFit;
  layoutImportState.tiled2x6 = place.tiled2x6;
  layoutImportState.code = builderNextCode(newFormat === 'receipt');

  const sx = dims.w / Math.max(1, oldW);
  const sy = dims.h / Math.max(1, oldH);
  layoutImportState.slots.forEach(s => {
    s.x = Math.round(s.x * sx);
    s.y = Math.round(s.y * sy);
    s.w = Math.max(24, Math.round(s.w * sx));
    s.h = Math.max(24, Math.round(s.h * sy));
    s.radius = Math.round((s.radius || 0) * Math.min(sx, sy));
  });
  builderRenderImportReviewModal();
}

/* ---------- 6. DETECTION REVIEW MODAL UI & DIRECT CANVAS EDITING ---------- */

function builderOpenImportModalShell(msg) {
  const modal = document.getElementById('builder-import-review-modal');
  if (!modal) return;
  modal.classList.add('active');
  const statusEl = document.getElementById('import-review-status');
  if (statusEl) statusEl.textContent = msg || 'Analyzing design…';
  const listEl = document.getElementById('import-slots-list');
  if (listEl) listEl.innerHTML = '<p class="hint">Detecting photo slots, boundaries, rotations, and masks…</p>';
  const canvas = document.getElementById('import-review-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

function builderCloseImportModal() {
  const modal = document.getElementById('builder-import-review-modal');
  if (modal) modal.classList.remove('active');
  layoutImportState = null;
  layoutImportDrag = null;
  layoutImportSelectedSlotId = null;
}

function builderImportReviewMetrics() {
  if (!layoutImportState) return null;
  const stage = document.getElementById('import-review-stage');
  const cw = layoutImportState.tiled2x6 ? Math.round(layoutImportState.targetW / 2) : layoutImportState.targetW;
  const ch = layoutImportState.targetH;
  const maxW = stage && stage.clientWidth ? Math.max(280, stage.clientWidth - 28) : 520;
  const maxH = 520;
  const scale = Math.min(maxW / cw, maxH / ch);
  return {
    cw,
    ch,
    dispW: Math.max(120, Math.round(cw * scale)),
    dispH: Math.max(120, Math.round(ch * scale)),
    scale
  };
}

function builderRenderImportReviewCanvas() {
  if (!layoutImportState) return;
  const canvas = document.getElementById('import-review-canvas');
  const box = document.getElementById('import-review-box');
  const overlay = document.getElementById('import-review-overlay');
  if (!canvas || !box || !overlay) return;

  const m = builderImportReviewMetrics();
  canvas.width = m.cw;
  canvas.height = m.ch;
  box.style.width = m.dispW + 'px';
  box.style.height = m.dispH + 'px';

  const ctx = canvas.getContext('2d');
  // Checkerboard behind transparent regions so transparent cutouts are unmistakably visible
  if (layoutImportState.hasTransparency) {
    const step = 28;
    for (let y = 0; y < m.ch; y += step) {
      for (let x = 0; x < m.cw; x += step) {
        ctx.fillStyle = ((x / step + y / step) % 2 === 0) ? '#f3efe6' : '#e4ded2';
        ctx.fillRect(x, y, step, step);
      }
    }
  } else {
    ctx.fillStyle = layoutImportState.bgColor || '#ffffff';
    ctx.fillRect(0, 0, m.cw, m.ch);
  }

  const drawFn = (layoutImportState.bgFit === 'contain' && typeof drawImageContain === 'function')
    ? drawImageContain
    : drawImageCover;
  drawFn(ctx, layoutImportState.srcCanvas, 0, 0, m.cw, m.ch);

  // Render interactive overlay boxes for detected slots
  overlay.innerHTML = '';
  layoutImportState.slots.forEach((s, idx) => {
    const el = document.createElement('div');
    const isSel = s.id === layoutImportSelectedSlotId;
    el.className = 'import-slot-box'
      + (isSel ? ' selected' : '')
      + (s.uncertain ? ' uncertain' : '');
    el.style.left = Math.round(s.x * m.scale) + 'px';
    el.style.top = Math.round(s.y * m.scale) + 'px';
    el.style.width = Math.max(18, Math.round(s.w * m.scale)) + 'px';
    el.style.height = Math.max(18, Math.round(s.h * m.scale)) + 'px';
    if (s.rotation) el.style.transform = `rotate(${s.rotation}deg)`;
    if (s.shape === 'circle' || s.shape === 'oval') el.style.borderRadius = '50%';
    else if (s.radius) el.style.borderRadius = Math.round(s.radius * m.scale) + 'px';

    el.addEventListener('pointerdown', (e) => importStartSlotPointer(e, s.id, 'move'));

    const badge = document.createElement('div');
    badge.className = 'import-slot-badge' + (s.uncertain ? ' uncertain' : '');
    badge.textContent = `#${idx + 1} · ${s.shape.toUpperCase()}${s.uncertain ? ' · REVIEW' : ''}`;
    el.appendChild(badge);

    if (isSel) {
      ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(dir => {
        const h = document.createElement('div');
        h.className = 'builder-handle ' + dir;
        h.addEventListener('pointerdown', (e) => importStartSlotPointer(e, s.id, dir));
        el.appendChild(h);
      });
      const rot = document.createElement('div');
      rot.className = 'builder-rotate-handle';
      rot.textContent = '↻';
      rot.title = 'Drag to rotate slot';
      rot.addEventListener('pointerdown', (e) => importStartSlotPointer(e, s.id, 'rotate'));
      el.appendChild(rot);
    }
    overlay.appendChild(el);
  });
}

function importStartSlotPointer(e, slotId, mode) {
  e.preventDefault();
  e.stopPropagation();
  if (!layoutImportState) return;
  const slot = layoutImportState.slots.find(s => s.id === slotId);
  if (!slot) return;
  layoutImportSelectedSlotId = slotId;
  const m = builderImportReviewMetrics();
  const overlay = document.getElementById('import-review-overlay');
  const rect = overlay ? overlay.getBoundingClientRect() : { left: 0, top: 0 };
  const cx = slot.x + slot.w / 2;
  const cy = slot.y + slot.h / 2;
  const startPx = (e.clientX - rect.left) / m.scale;
  const startPy = (e.clientY - rect.top) / m.scale;
  layoutImportDrag = {
    slotId,
    mode,
    startX: e.clientX,
    startY: e.clientY,
    scale: m.scale,
    cw: m.cw,
    ch: m.ch,
    orig: { ...slot },
    cx,
    cy,
    startAngle: Math.atan2(startPy - cy, startPx - cx) * 180 / Math.PI
  };
  builderRenderImportReviewModal();
}

document.addEventListener('pointerdown', (e) => {
  const overlay = document.getElementById('import-review-overlay');
  if (!overlay || e.target !== overlay || !layoutImportState) return;
  const m = builderImportReviewMetrics();
  const rect = overlay.getBoundingClientRect();
  const sx = (e.clientX - rect.left) / m.scale;
  const sy = (e.clientY - rect.top) / m.scale;
  const drawBox = document.createElement('div');
  drawBox.className = 'builder-marquee';
  drawBox.style.left = Math.round(sx * m.scale) + 'px';
  drawBox.style.top = Math.round(sy * m.scale) + 'px';
  overlay.appendChild(drawBox);

  const onMove = (ev) => {
    const cx = (ev.clientX - rect.left) / m.scale;
    const cy = (ev.clientY - rect.top) / m.scale;
    drawBox.style.left = Math.round(Math.min(sx, cx) * m.scale) + 'px';
    drawBox.style.top = Math.round(Math.min(sy, cy) * m.scale) + 'px';
    drawBox.style.width = Math.round(Math.abs(cx - sx) * m.scale) + 'px';
    drawBox.style.height = Math.round(Math.abs(cy - sy) * m.scale) + 'px';
  };
  const onUp = (ev) => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    drawBox.remove();
    const cx = (ev.clientX - rect.left) / m.scale;
    const cy = (ev.clientY - rect.top) / m.scale;
    const nw = Math.abs(cx - sx);
    const nh = Math.abs(cy - sy);
    if (nw >= 24 && nh >= 24) {
      const nextPose = layoutImportState.slots.length + 1;
      const added = {
        id: importUid('slot'),
        pose: nextPose,
        x: Math.round(Math.max(0, Math.min(sx, cx))),
        y: Math.round(Math.max(0, Math.min(sy, cy))),
        w: Math.round(nw),
        h: Math.round(nh),
        shape: 'rect',
        rotation: 0,
        radius: 0,
        customMaskPath: null,
        confidence: 1,
        uncertain: false,
        reason: 'Manually drawn slot'
      };
      layoutImportState.slots.push(added);
      layoutImportSelectedSlotId = added.id;
      builderRenderImportReviewModal();
    }
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
});

window.addEventListener('pointermove', (e) => {
  if (!layoutImportDrag || !layoutImportState) return;
  const s = layoutImportState.slots.find(x => x.id === layoutImportDrag.slotId);
  if (!s) return;
  const d = layoutImportDrag;
  const dx = (e.clientX - d.startX) / d.scale;
  const dy = (e.clientY - d.startY) / d.scale;

  if (d.mode === 'move') {
    s.x = Math.round(Math.max(-s.w * 0.3, Math.min(d.cw - s.w * 0.3, d.orig.x + dx)));
    s.y = Math.round(Math.max(-s.h * 0.3, Math.min(d.ch - s.h * 0.3, d.orig.y + dy)));
  } else if (d.mode === 'rotate') {
    const overlay = document.getElementById('import-review-overlay');
    const rect = overlay ? overlay.getBoundingClientRect() : { left: 0, top: 0 };
    const px = (e.clientX - rect.left) / d.scale;
    const py = (e.clientY - rect.top) / d.scale;
    const ang = Math.atan2(py - d.cy, px - d.cx) * 180 / Math.PI;
    let rot = Math.round(d.orig.rotation + (ang - d.startAngle));
    while (rot > 180) rot -= 360;
    while (rot < -180) rot += 360;
    s.rotation = Math.abs(rot) < 3 ? 0 : rot;
  } else {
    let x = d.orig.x, y = d.orig.y, w = d.orig.w, h = d.orig.h;
    if (d.mode.includes('e')) w = Math.max(24, Math.round(d.orig.w + dx));
    if (d.mode.includes('s')) h = Math.max(24, Math.round(d.orig.h + dy));
    if (d.mode.includes('w')) {
      w = Math.max(24, Math.round(d.orig.w - dx));
      x = Math.round(d.orig.x + (d.orig.w - w));
    }
    if (d.mode.includes('n')) {
      h = Math.max(24, Math.round(d.orig.h - dy));
      y = Math.round(d.orig.y + (d.orig.h - h));
    }
    s.x = x; s.y = y; s.w = w; s.h = h;
  }
  builderRenderImportReviewCanvas();
  builderUpdateImportSlotReadouts();
});

window.addEventListener('pointerup', () => {
  if (layoutImportDrag) {
    layoutImportDrag = null;
    builderRenderImportReviewModal();
  }
});

function builderAddManualImportSlot() {
  if (!layoutImportState) return;
  const cw = layoutImportState.tiled2x6 ? Math.round(layoutImportState.targetW / 2) : layoutImportState.targetW;
  const ch = layoutImportState.targetH;
  const n = layoutImportState.slots.length;
  const w = Math.round(cw * 0.42);
  const h = Math.round(w * 0.75);
  const added = {
    id: importUid('slot'),
    pose: n + 1,
    x: Math.round((cw - w) / 2 + (n % 3) * 24),
    y: Math.round(ch * 0.14 + (n % 4) * (h * 0.25)),
    w,
    h,
    shape: 'rect',
    rotation: 0,
    radius: 0,
    customMaskPath: null,
    confidence: 1,
    uncertain: false,
    reason: 'Added manually'
  };
  layoutImportState.slots.push(added);
  layoutImportSelectedSlotId = added.id;
  builderRenderImportReviewModal();
}

function builderMutateImportSlot(slotId, key, val) {
  if (!layoutImportState) return;
  const s = layoutImportState.slots.find(x => x.id === slotId);
  if (!s) return;
  s[key] = val;
  if (key === 'shape' && (val === 'square' || val === 'circle')) {
    const side = Math.round((s.w + s.h) / 2);
    s.w = side;
    s.h = side;
  }
  s.uncertain = false;
  builderRenderImportReviewModal();
}

function builderAcceptImportSlot(slotId) {
  if (!layoutImportState) return;
  const s = layoutImportState.slots.find(x => x.id === slotId);
  if (!s) return;
  s.uncertain = false;
  s.confidence = 1;
  s.reason = 'Confirmed by user';
  builderRenderImportReviewModal();
}

function builderDeleteImportSlot(slotId) {
  if (!layoutImportState) return;
  layoutImportState.slots = layoutImportState.slots.filter(x => x.id !== slotId);
  layoutImportState.slots.forEach((s, i) => { s.pose = i + 1; });
  if (layoutImportSelectedSlotId === slotId) {
    layoutImportSelectedSlotId = layoutImportState.slots[0] ? layoutImportState.slots[0].id : null;
  }
  builderRenderImportReviewModal();
}

function builderClearUncertainImportSlots() {
  if (!layoutImportState) return;
  layoutImportState.slots = layoutImportState.slots.filter(s => !s.uncertain);
  layoutImportState.slots.forEach((s, i) => { s.pose = i + 1; });
  builderRenderImportReviewModal();
}

function builderUpdateImportSlotReadouts() {
  if (!layoutImportState) return;
  layoutImportState.slots.forEach(s => {
    const dimEl = document.getElementById('import-dim-' + s.id);
    if (dimEl) {
      dimEl.textContent = `X:${s.x} Y:${s.y} · ${s.w}×${s.h}px · ${s.rotation || 0}°`;
    }
  });
}

function builderRenderImportReviewModal() {
  if (!layoutImportState) return;
  const st = layoutImportState;

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal('import-layout-name', st.name);
  setVal('import-layout-code', st.code);
  setVal('import-layout-format', st.format);
  setVal('import-bg-color', st.bgColor || '#ffffff');
  setVal('import-artwork-layer', st.artworkLayer || 'backdrop');

  const pdfWrap = document.getElementById('import-pdf-page-wrap');
  const pdfSel = document.getElementById('import-pdf-page');
  if (pdfWrap && pdfSel) {
    pdfWrap.hidden = !(st.isPdf && st.numPages > 1);
    if (!pdfWrap.hidden) {
      pdfSel.innerHTML = Array.from({ length: st.numPages }, (_, i) =>
        `<option value="${i + 1}" ${st.pageNumber === i + 1 ? 'selected' : ''}>Page ${i + 1} of ${st.numPages}</option>`
      ).join('');
    }
  }

  const uncertainCount = st.slots.filter(s => s.uncertain).length;
  const statusEl = document.getElementById('import-review-status');
  if (statusEl) {
    const aiNote = st.aiError ? ` · AI notice: ${st.aiError}` : '';
    const uncNote = uncertainCount ? ` · ${uncertainCount} uncertain (review highlighted amber)` : ' · Ready to confirm';
    statusEl.textContent = `${st.engineLabel} · ${st.srcW}×${st.srcH}px → ${st.targetW}×${st.targetH}px · ${st.slots.length} slot(s)${uncNote}${aiNote}`;
  }

  const warnEl = document.getElementById('import-uncertain-banner');
  if (warnEl) {
    warnEl.hidden = uncertainCount === 0 && st.slots.length > 0;
    if (st.slots.length === 0) {
      warnEl.hidden = false;
      warnEl.innerHTML = '<span>No photo slots detected automatically. Drag directly on the preview image or click <strong>+ Add Slot</strong> to place slots.</span>';
    } else if (uncertainCount > 0) {
      warnEl.innerHTML = `<span><strong>${uncertainCount} uncertain region(s)</strong> flagged in amber — verify, resize, accept, or remove before saving.</span>
        <button type="button" class="btn-secondary studio-btn-sm" onclick="builderClearUncertainImportSlots()">Remove Uncertain</button>`;
    }
  }

  builderRenderImportReviewCanvas();

  const listEl = document.getElementById('import-slots-list');
  if (!listEl) return;
  if (!st.slots.length) {
    listEl.innerHTML = '<p class="hint">No slots yet. Drag a rectangle over any photo opening on the left, or press + Add Slot.</p>';
    return;
  }

  const safeEsc = typeof escapeHtml === 'function' ? escapeHtml : (v => String(v || ''));
  listEl.innerHTML = st.slots.map((s, idx) => {
    const isSel = s.id === layoutImportSelectedSlotId;
    const ratio = (s.w / Math.max(1, s.h)).toFixed(2);
    return `
      <div class="import-slot-card ${isSel ? 'selected' : ''} ${s.uncertain ? 'uncertain' : ''}" onclick="layoutImportSelectedSlotId='${s.id}'; builderRenderImportReviewModal();">
        <div class="import-slot-card-head">
          <strong>Pose ${idx + 1} ${s.uncertain ? '<span class="import-uncertain-pill">Uncertain</span>' : '<span class="import-ok-pill">Ready</span>'}</strong>
          <div class="studio-chip-actions" onclick="event.stopPropagation()">
            ${s.uncertain ? `<button type="button" class="btn-secondary studio-btn-sm" onclick="builderAcceptImportSlot('${s.id}')">Accept</button>` : ''}
            <button type="button" class="btn-danger studio-btn-sm" onclick="builderDeleteImportSlot('${s.id}')">Delete</button>
          </div>
        </div>
        <div class="hint" id="import-dim-${s.id}" style="margin:2px 0 6px;">X:${s.x} Y:${s.y} · ${s.w}×${s.h}px · Ratio ${ratio} · ${s.rotation || 0}°</div>
        ${s.reason ? `<div class="hint" style="margin:0 0 6px; font-size:11px;">${safeEsc(s.reason)}</div>` : ''}
        <div class="import-slot-grid" onclick="event.stopPropagation()">
          <label>Pose #<select onchange="builderMutateImportSlot('${s.id}','pose',Number(this.value))">
            ${[1,2,3,4,5,6,7,8].map(p => `<option value="${p}" ${Number(s.pose) === p ? 'selected' : ''}>Pose ${p}</option>`).join('')}
          </select></label>
          <label>Shape<select onchange="builderMutateImportSlot('${s.id}','shape',this.value)">
            ${[['rect','Rectangle'],['square','Square'],['circle','Circle'],['oval','Oval'],['arch','Arch'],['custom','Custom Mask']].map(([v,l]) =>
              `<option value="${v}" ${s.shape === v ? 'selected' : ''}>${l}</option>`
            ).join('')}
          </select></label>
          <label>X<input type="number" value="${s.x}" onchange="builderMutateImportSlot('${s.id}','x',Number(this.value))" /></label>
          <label>Y<input type="number" value="${s.y}" onchange="builderMutateImportSlot('${s.id}','y',Number(this.value))" /></label>
          <label>W<input type="number" min="20" value="${s.w}" onchange="builderMutateImportSlot('${s.id}','w',Number(this.value))" /></label>
          <label>H<input type="number" min="20" value="${s.h}" onchange="builderMutateImportSlot('${s.id}','h',Number(this.value))" /></label>
          <label>Rot (°)<input type="number" min="-180" max="180" value="${s.rotation || 0}" onchange="builderMutateImportSlot('${s.id}','rotation',Number(this.value))" /></label>
          <label>Radius<input type="number" min="0" max="240" value="${s.radius || 0}" onchange="builderMutateImportSlot('${s.id}','radius',Number(this.value))" /></label>
        </div>
      </div>`;
  }).join('');
}

/* ---------- 7. CONFIRM & SAVE INTO MEMORY TAB LAYOUT SYSTEM ---------- */

async function builderConfirmImportLayout() {
  if (!layoutImportState) return;
  const st = layoutImportState;
  if (!st.slots.length) {
    if (typeof showToast === 'function') showToast('Add or confirm at least 1 photo slot before saving.');
    return;
  }

  const nameEl = document.getElementById('import-layout-name');
  const codeEl = document.getElementById('import-layout-code');
  const bgEl = document.getElementById('import-bg-color');
  const layerEl = document.getElementById('import-artwork-layer');
  st.name = ((nameEl && nameEl.value) || st.name || 'Imported Layout').trim();
  st.code = ((codeEl && codeEl.value) || st.code || builderNextCode(st.format === 'receipt')).trim();
  st.bgColor = (bgEl && bgEl.value) || st.bgColor || '#ffffff';
  st.artworkLayer = (layerEl && layerEl.value === 'overlay') ? 'overlay' : 'backdrop';

  const isReceipt = st.format === 'receipt';
  const id = builderUid(isReceipt ? 'custom_rcpt' : 'custom');

  // Build independent editable photo slot items above the background artwork
  const items = [];
  st.slots.forEach((s, idx) => {
    const slotItem = {
      id: builderUid('slot'),
      type: 'slot',
      name: `Photo ${s.pose || idx + 1}`,
      pose: Math.max(1, parseInt(s.pose, 10) || (idx + 1)),
      x: Math.round(s.x),
      y: Math.round(s.y),
      w: Math.max(24, Math.round(s.w)),
      h: Math.max(24, Math.round(s.h)),
      radius: Math.max(0, Math.round(s.radius || 0)),
      maskShape: s.shape || 'rect',
      customMaskPath: Array.isArray(s.customMaskPath) ? s.customMaskPath : null,
      lockAspect: s.shape === 'square' || s.shape === 'circle',
      borderWidth: 0,
      borderColor: '#ffffff',
      fitMode: 'cover',
      cropZoom: 1,
      cropX: 0,
      cropY: 0,
      slotFilter: 'none',
      brightness: 100,
      contrast: 100,
      frameStyle: 'none',
      rotation: Number(s.rotation) || 0,
      opacity: 1
    };
    items.push(slotItem);

    // If single 2x6 strip was uploaded for 2x6 x2 sheet, mirror matching synced right-side slot
    if (st.tiled2x6) {
      const halfW = Math.round(st.targetW / 2);
      items.push({
        ...builderClone(slotItem),
        id: builderUid('slot'),
        name: `Photo ${slotItem.pose} (Right)`,
        x: slotItem.x + halfW
      });
    }
  });

  if (typeof builderEnsureStudioDefaults === 'function') builderEnsureStudioDefaults();
  if (!config.layoutDesigns4R) config.layoutDesigns4R = {};
  if (!config.layoutDesignSettings) config.layoutDesignSettings = {};
  config.layoutDesigns4R[id] = st.artworkDataUrl;
  config.layoutDesignSettings[id] = { presetId: 'none', color: st.bgColor, layer: st.artworkLayer };

  const newLayout = {
    id,
    name: st.name,
    code: st.code,
    size: isReceipt ? 'receipt' : (st.format === '4x6l' ? '4x6l' : '4x6'),
    doubleStrip: st.format === '2x6',
    cutLine: st.format === '2x6',
    canvasH: isReceipt ? st.targetH : undefined,
    bgType: 'solid',
    bgColor: st.bgColor || '#ffffff',
    bgColor2: '#EAE5DA',
    bgGradientAngle: 135,
    textureType: 'none',
    textureOpacity: 0.35,
    bgFit: st.bgFit || 'cover',
    bgTransparent: !!st.hasTransparency,
    importedFromReadyMade: true,
    items
  };

  if (isReceipt) {
    config.customReceiptLayouts.push(newLayout);
    if (!config.enabledLayouts) config.enabledLayouts = {};
    config.enabledLayouts[id] = true;
  } else {
    config.customLayouts4R.push(newLayout);
    if (!config.enabled4RTemplates) config.enabled4RTemplates = {};
    config.enabled4RTemplates[id] = true;
  }

  if (typeof preload4RDesigns === 'function') preload4RDesigns();
  await persistHeavyConfig();
  builderCloseImportModal();

  // Open directly in Layout Studio for immediate further editing & sync guest gallery
  builderLoadLayout(id, true);
  builderRecordVersionSnapshot('Imported · ' + newLayout.name);
  builderSyncAfterChange(id);
  if (typeof showToast === 'function') {
    showToast(`Imported "${newLayout.name}" with ${items.length} photo slot(s).`);
  }
}
