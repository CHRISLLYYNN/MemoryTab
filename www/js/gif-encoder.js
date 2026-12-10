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

  function nearestIndex(r, g, b, palette) {
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const c = palette[i];
      const dr = r - c[0], dg = g - c[1], db = b - c[2];
      const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
      if (d < bestDist) { bestDist = d; best = i; }
    }
    return best;
  }

  function quantize(frame, palette, cache) {
    const img = readFrame(frame);
    const count = img.width * img.height;
    const out = new Uint8Array(count);
    for (let p = 0, i = 0; p < count; p++, i += 4) {
      if (img.data[i + 3] < 128) { out[p] = 0; continue; }
      const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
      const key = (r << 16) | (g << 8) | b;
      let index = cache.get(key);
      if (index === undefined) {
        index = nearestIndex(r, g, b, palette);
        cache.set(key, index);
      }
      out[p] = index;
    }
    return out;
  }

  // GIF's LZW: variable-width codes, little-endian bit packing.
  function lzwEncode(minCodeSize, pixels) {
    const clearCode = 1 << minCodeSize;
    const endCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = endCode + 1;
    let dict = new Map();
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
      dict = new Map();
      nextCode = endCode + 1;
      codeSize = minCodeSize + 1;
    }

    write(clearCode);
    if (pixels.length) {
      let prefix = pixels[0];
      for (let i = 1; i < pixels.length; i++) {
        const k = pixels[i];
        const key = prefix * 256 + k;
        const known = dict.get(key);
        if (known !== undefined) { prefix = known; continue; }
        write(prefix);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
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
    for (let i = 0; i < bytes.length; i += 255) {
      const chunk = bytes.slice(i, i + 255);
      out.push(chunk.length);
      for (let j = 0; j < chunk.length; j++) out.push(chunk[j]);
    }
    out.push(0);
  }

  function encodeGIF(frames, options) {
    const opts = options || {};
    if (!frames || !frames.length) throw new Error('No GIF frames supplied');
    const maxColors = opts.colors || 256;
    const palette = buildPalette(frames, maxColors);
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

    const cache = new Map();
    frames.forEach(frame => {
      const delay = Math.max(2, Math.round((frame.delay || 100) / 10));
      out.push(0x21, 0xF9, 0x04, 0x04); // disposal = 1 (leave frame in place)
      push16(out, delay);
      out.push(0, 0); // no transparent colour

      out.push(0x2C);
      push16(out, 0); push16(out, 0);
      push16(out, width); push16(out, height);
      out.push(0); // no local table, no interlace

      const pixels = quantize(frame, palette, cache);
      out.push(bits);
      pushSubBlocks(out, lzwEncode(bits, pixels));
    });

    out.push(0x3B);
    return new Uint8Array(out);
  }

  global.encodeGIF = encodeGIF;
})(window);
