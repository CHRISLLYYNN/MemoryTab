/* =========================================================
   Small dependency-free GIF89a encoder.

   Frames are plain canvases (or {data,width,height} objects).
   A single 256-colour palette is built from all frames with
   median cut, so the animation does not flicker between frames.
   Output is a Uint8Array ready for a Blob / base64 data URL.
   ========================================================= */
(function (global) {
  'use strict';

  function readFrame(frame) {
    if (frame.canvas) {
      const c = frame.canvas;
      return {
        data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data,
        width: c.width,
        height: c.height
      };
    }
    return { data: frame.data, width: frame.width, height: frame.height };
  }

  function makeBox(points) {
    const min = [255, 255, 255];
    const max = [0, 0, 0];
    const sum = [0, 0, 0];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      for (let c = 0; c < 3; c++) {
        if (p[c] < min[c]) min[c] = p[c];
        if (p[c] > max[c]) max[c] = p[c];
        sum[c] += p[c];
      }
    }
    const n = Math.max(1, points.length);
    const avg = [Math.round(sum[0] / n), Math.round(sum[1] / n), Math.round(sum[2] / n)];
    return {
      points: points,
      min: min,
      max: max,
      range: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
      avg: avg
    };
  }

  // Median-cut palette from a sample of every frame.
  function buildPalette(frames, maxColors) {
    const samples = [];
    frames.forEach(f => {
      const img = readFrame(f);
      const total = img.width * img.height;
      const step = Math.max(1, Math.floor(total / 1800));
      for (let i = 0; i < total; i += step) {
        const p = i * 4;
        if (img.data[p + 3] < 128) continue;
        samples.push([img.data[p], img.data[p + 1], img.data[p + 2]]);
      }
    });
    if (!samples.length) samples.push([0, 0, 0]);

    const boxes = [makeBox(samples)];
    while (boxes.length < maxColors) {
      let bestIndex = -1;
      let bestScore = -1;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.points.length < 2) continue;
        const score = Math.max(b.range[0], b.range[1], b.range[2]) * Math.log2(b.points.length + 1);
        if (score > bestScore) { bestScore = score; bestIndex = i; }
      }
      if (bestIndex < 0) break;

      const box = boxes[bestIndex];
      let channel = 0;
      if (box.range[1] > box.range[channel]) channel = 1;
      if (box.range[2] > box.range[channel]) channel = 2;
      box.points.sort((a, b) => a[channel] - b[channel]);
      const mid = box.points.length >> 1;
      const first = makeBox(box.points.slice(0, mid));
      const second = makeBox(box.points.slice(mid));
      boxes.splice(bestIndex, 1, first, second);
    }

    const palette = boxes.map(b => b.avg);
    while (palette.length < maxColors) palette.push([0, 0, 0]);
    return palette.slice(0, maxColors);
  }

  function nearestIndexSorted(r, g, b, palR, palG, palB, palL, len) {
    const l = 0.30 * r + 0.59 * g + 0.11 * b;
    let lo = 0;
    let hi = len - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (palL[mid] < l) lo = mid + 1;
      else hi = mid;
    }
    let best = lo;
    let dr = r - palR[lo], dg = g - palG[lo], db = b - palB[lo];
    let bestDist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    for (let i = lo + 1; i < len; i++) {
      const dl = palL[i] - l;
      if (dl * dl >= bestDist) break;
      dr = r - palR[i]; dg = g - palG[i]; db = b - palB[i];
      const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
      if (d < bestDist) { bestDist = d; best = i; }
    }
    for (let i = lo - 1; i >= 0; i--) {
      const dl = l - palL[i];
      if (dl * dl >= bestDist) break;
      dr = r - palR[i]; dg = g - palG[i]; db = b - palB[i];
      const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
      if (d < bestDist) { bestDist = d; best = i; }
    }
    return best;
  }

  function quantize(frame, palR, palG, palB, palL, palLen, qKeys, qVals) {
    const img = readFrame(frame);
    const data = img.data;
    const count = img.width * img.height;
    const out = new Uint8Array(count);
    for (let p = 0, i = 0; p < count; p++, i += 4) {
      if (data[i + 3] < 128) { out[p] = 0; continue; }
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = (r << 16) | (g << 8) | b;
      const slot = ((key * 2654435761) >>> 16) & 65535;
      let index;
      if (qKeys[slot] === key) {
        index = qVals[slot];
      } else {
        index = nearestIndexSorted(r, g, b, palR, palG, palB, palL, palLen);
        qKeys[slot] = key;
        qVals[slot] = index;
      }
      out[p] = index;
    }
    return out;
  }

  const LZW_HASH_SIZE = 16384;
  const LZW_HASH_MASK = LZW_HASH_SIZE - 1;
  const lzwKeys = new Int32Array(LZW_HASH_SIZE);
  const lzwVals = new Uint16Array(LZW_HASH_SIZE);

  // GIF's LZW: variable-width codes, little-endian bit packing.
  function lzwEncode(minCodeSize, pixels) {
    const clearCode = 1 << minCodeSize;
    const endCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let codeMask = (1 << codeSize) - 1;
    let nextCode = endCode + 1;
    lzwKeys.fill(-1);
    const bytes = [];
    let current = 0;
    let bitCount = 0;

    function write(code) {
      current |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        bytes.push(current & 255);
        current >>= 8;
        bitCount -= 8;
      }
    }

    function reset() {
      lzwKeys.fill(-1);
      nextCode = endCode + 1;
      codeSize = minCodeSize + 1;
      codeMask = (1 << codeSize) - 1;
    }

    write(clearCode);
    if (pixels.length) {
      let prefix = pixels[0];
      for (let i = 1; i < pixels.length; i++) {
        const k = pixels[i];
        const key = (prefix << 8) | k;
        let idx = ((key * 2654435761) >>> 18) & LZW_HASH_MASK;
        let existingKey = lzwKeys[idx];
        while (existingKey !== -1 && existingKey !== key) {
          idx = (idx + 1) & LZW_HASH_MASK;
          existingKey = lzwKeys[idx];
        }
        if (existingKey === key) {
          prefix = lzwVals[idx];
          continue;
        }
        write(prefix);
        if (nextCode < 4096) {
          lzwKeys[idx] = key;
          lzwVals[idx] = nextCode++;
          if (nextCode - 1 > codeMask && codeSize < 12) {
            codeSize++;
            codeMask = (1 << codeSize) - 1;
          }
        } else {
          write(clearCode);
          reset();
        }
        prefix = k;
      }
      write(prefix);
    }
    write(endCode);
    if (bitCount > 0) bytes.push(current & 255);
    return bytes;
  }

  function pushString(out, s) {
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
  }

  function push16(out, value) {
    out.push(value & 255, (value >> 8) & 255);
  }

  function pushSubBlocks(out, bytes) {
    const len = bytes.length;
    for (let i = 0; i < len; i += 255) {
      const end = Math.min(len, i + 255);
      out.push(end - i);
      for (let j = i; j < end; j++) out.push(bytes[j]);
    }
    out.push(0);
  }

  function encodeGIF(frames, options) {
    const opts = options || {};
    if (!frames || !frames.length) throw new Error('No GIF frames supplied');
    const maxColors = opts.colors || 256;
    const palette = buildPalette(frames, maxColors)
      .slice()
      .sort((a, b) => (0.30 * a[0] + 0.59 * a[1] + 0.11 * a[2]) - (0.30 * b[0] + 0.59 * b[1] + 0.11 * b[2]));
    const bits = 8; // palette is padded to 256 entries
    const first = readFrame(frames[0]);
    const width = first.width;
    const height = first.height;

    const out = [];
    pushString(out, 'GIF89a');
    push16(out, width);
    push16(out, height);
    out.push(0x80 | ((bits - 1) << 4) | (bits - 1)); // global colour table, 256 entries
    out.push(0, 0); // background index, pixel aspect ratio
    palette.forEach(c => out.push(c[0], c[1], c[2]));

    // Loop forever (Netscape application extension).
    out.push(0x21, 0xFF, 0x0B);
    pushString(out, 'NETSCAPE2.0');
    out.push(0x03, 0x01, 0x00, 0x00, 0x00);

    const palLen = palette.length;
    const palR = new Uint8Array(palLen);
    const palG = new Uint8Array(palLen);
    const palB = new Uint8Array(palLen);
    const palL = new Array(palLen);
    for (let i = 0; i < palLen; i++) {
      palR[i] = palette[i][0];
      palG[i] = palette[i][1];
      palB[i] = palette[i][2];
      palL[i] = 0.30 * palR[i] + 0.59 * palG[i] + 0.11 * palB[i];
    }
    const qKeys = new Int32Array(65536);
    qKeys.fill(-1);
    const qVals = new Uint8Array(65536);

    frames.forEach(frame => {
      const delay = Math.max(2, Math.round((frame.delay || 100) / 10));
      out.push(0x21, 0xF9, 0x04, 0x04); // disposal = 1 (leave frame in place)
      push16(out, delay);
      out.push(0, 0); // no transparent colour

      out.push(0x2C);
      push16(out, 0); push16(out, 0);
      push16(out, width); push16(out, height);
      out.push(0); // no local table, no interlace

      const pixels = quantize(frame, palR, palG, palB, palL, palLen, qKeys, qVals);
      out.push(bits);
      pushSubBlocks(out, lzwEncode(bits, pixels));
    });

    out.push(0x3B);
    return new Uint8Array(out);
  }

  global.encodeGIF = encodeGIF;
})(window);
