/* =========================================================
   VOZY G80 PRINTER  -  connection, status, auto-reconnect, print quality
   ========================================================= */

let bluetoothDevice = null;
let bluetoothCharacteristic = null;
let printerState = 'disconnected';     // disconnected | connecting | connected | reconnecting
let manualDisconnect = false;
let reconnectLoopRunning = false;
let gattConnectPromise = null;

const PRINTER_SERVICES = [
  '00001101-0000-1000-8000-00805f9b34fb',
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455'
];

// Shows a short toast message. alert() is unreliable inside the iPad/Android app webview.
function notify(message) {
  if (typeof showToast === 'function') showToast(message);
  else console.log(message);
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function printerIsConnected() {
  return !!(bluetoothDevice && bluetoothDevice.gatt && bluetoothDevice.gatt.connected && bluetoothCharacteristic);
}

// true when this booth is set up to print through the Bluetooth printer
function printerExpected() {
  return !!(bluetoothDevice || config.printerName);
}

/* ---------- status pill (header) + admin status ---------- */

function setPrinterState(state) {
  printerState = state;
  updatePrinterPill();
  refreshAdminPrinterStatus();
}

function updatePrinterPill() {
  const pill = document.getElementById('printer-pill');
  const text = document.getElementById('printer-pill-text');
  if (!pill || !text) return;

  let cls = 'state-off', label = 'Printer not connected';
  if (printerState === 'connected') {
    cls = 'state-ok'; label = 'Printer ready';
  } else if (printerState === 'connecting' || printerState === 'reconnecting') {
    cls = 'state-busy'; label = printerState === 'connecting' ? 'Connecting printer…' : 'Reconnecting printer…';
  } else if (printerExpected()) {
    cls = 'state-bad'; label = 'Printer disconnected';
  } else if (config.enableColorPhoto !== false && config.enableReceiptStrip === false) {
    // 4R-only booth: show the Android Print Service or iOS AirPrint path instead of thermal Bluetooth status.
    const isAndroid4R = !!(
      (typeof window !== 'undefined' && window.boothNativeInfo && window.boothNativeInfo.platform === 'android') ||
      (typeof window !== 'undefined' && window.booth && typeof window.booth.discoverPhoto4RPrinters === 'function')
    );
    cls = 'state-busy'; label = isAndroid4R ? '4×6 Printer Ready' : 'AirPrint (Wi-Fi)';
  }

  // estimated paper (the printer cannot report this itself)
  if (typeof paperStatus === 'function' && printerState === 'connected') {
    const p = paperStatus();
    if (p.level === 'empty') { cls = 'state-bad'; label = 'Paper may be empty'; }
    else if (p.level === 'low') { cls = 'state-warn'; label = `Paper low (~${p.printsLeft} prints)`; }
  }

  pill.className = 'printer-pill ' + cls;
  text.innerText = label;
}

function refreshAdminPrinterStatus() {
  const st = document.getElementById('admin-bt-status');
  const nm = document.getElementById('admin-bt-device-name');
  if (!st || !nm) return;
  const map = {
    connected:    ['Connected & Ready', '#2ed573'],
    connecting:   ['Connecting...', '#4facfe'],
    reconnecting: ['Reconnecting...', '#ffa502'],
    disconnected: [printerExpected() ? 'Disconnected (will auto-reconnect)' : 'Disconnected', '#ff4757']
  };
  const [label, color] = map[printerState] || map.disconnected;
  st.innerText = label;
  st.style.color = color;
  const topName = document.getElementById('printer-top-name');
  const topStatus = document.getElementById('printer-top-status');
  if (topName) topName.innerText = bluetoothDevice?.name || config.printerName || 'No printer selected';
  if (topStatus) { topStatus.innerText = label; topStatus.style.color = color; }
  nm.innerText = bluetoothDevice
    ? `${printerState === 'connected' ? 'Connected to' : 'Paired with'}: ${bluetoothDevice.name || config.printerName || 'Vozy G80'}`
    : (config.printerName ? `Remembered printer: ${config.printerName}` : 'No device paired');
}

function onPrinterPillTap() {
  // tapping while disconnected retries the known printer (no pairing popup for guests)
  if (!printerIsConnected() && bluetoothDevice && printerState !== 'connecting') {
    ensurePrinterReady();
  }
}

/* ---------- connect / reconnect ---------- */

async function connectGatt(device) {
  if (gattConnectPromise) return gattConnectPromise;   // never run two connects at once
  gattConnectPromise = (async () => {
    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();
    let found = null;
    for (const service of services) {
      const characteristics = await service.getCharacteristics();
      for (const c of characteristics) {
        if (c.properties.write || c.properties.writeWithoutResponse) { found = c; break; }
      }
      if (found) break;
    }
    if (!found) throw new Error("Could not find a writable Bluetooth characteristic on this device.");
    bluetoothCharacteristic = found;
  })();
  try { await gattConnectPromise; } finally { gattConnectPromise = null; }
}

function bindDisconnectHandler(device) {
  if (device.__encantarBound) return;
  device.__encantarBound = true;
  device.addEventListener('gattserverdisconnected', onPrinterDisconnected);
}

// Admin: list every nearby Bluetooth printer and let the operator pick one.
async function findBluetoothPrinters() {
  const list = document.getElementById('admin-printer-list');
  if (!list) return;
  if (!navigator.bluetooth || !navigator.bluetooth.scanPrinters) {
    list.innerHTML = '<p class="hint">Printer search is only available in the booth app.</p>';
    return;
  }
  list.innerHTML = '<p class="hint">Searching for printers… make sure the printer is on.</p>';
  try {
    const found = await navigator.bluetooth.scanPrinters();
    if (!found || !found.length) {
      list.innerHTML = '<p class="hint">No printers found. Turn the printer on, move it close, and try again.</p>';
      return;
    }
    list.innerHTML = '';
    found.forEach(info => {
      const btn = document.createElement('button');
      btn.className = 'btn-bt';
      btn.style.cssText = 'width:100%; padding:10px; margin-top:6px;';
      btn.textContent = '🖨️ ' + info.name;
      btn.onclick = () => selectBluetoothPrinter(info);
      list.appendChild(btn);
    });
  } catch (error) {
    console.error(error);
    list.innerHTML = '<p class="hint">Search failed: ' + (error.message || 'Bluetooth error') + '</p>';
  }
}

// Admin: connect to the printer the operator picked and remember it.
async function selectBluetoothPrinter(info) {
  try {
    manualDisconnect = false;
    setPrinterState('connecting');
    bluetoothDevice = await navigator.bluetooth.selectPrinter(info);
    bindDisconnectHandler(bluetoothDevice);
    await connectGatt(bluetoothDevice);
    config.printerName = info.name || 'Printer';
    if (typeof saveConfig === 'function') saveConfig();
    setPrinterState('connected');
    notify(`Connected to ${config.printerName}!`);
  } catch (error) {
    console.error(error);
    setPrinterState('disconnected');
    notify('Could not connect to that printer: ' + (error.message || 'unknown error'));
  }
}

async function connectBluetoothPrinter() {
  if (!navigator.bluetooth) {
    notify("Web Bluetooth is not supported. Please open this app inside the Bluefy Browser app on iOS, or in Chrome on Android.");
    return;
  }
  try {
    manualDisconnect = false;
    setPrinterState('connecting');
    bluetoothDevice = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: PRINTER_SERVICES
    });
    bindDisconnectHandler(bluetoothDevice);
    await connectGatt(bluetoothDevice);

    config.printerName = bluetoothDevice.name || 'Vozy G80';
    if (typeof saveConfig === 'function') saveConfig();
    setPrinterState('connected');
    notify(`Connected to ${config.printerName}!`);
  } catch (error) {
    console.error(error);
    setPrinterState('disconnected');
    const nm = document.getElementById('admin-bt-device-name');
    if (nm) nm.innerText = error.message || "Failed to pair device";
    const st = document.getElementById('admin-bt-status');
    if (st) { st.innerText = "Connection Failed"; st.style.color = "#ff4757"; }
  }
}

function disconnectBluetoothPrinter() {
  manualDisconnect = true;
  if (bluetoothDevice && bluetoothDevice.gatt && bluetoothDevice.gatt.connected) {
    bluetoothDevice.gatt.disconnect();
  }
  bluetoothDevice = null;
  bluetoothCharacteristic = null;
  config.printerName = '';
  if (typeof saveConfig === 'function') saveConfig();
  setPrinterState('disconnected');
  notify("Printer disconnected. Guests will use the normal print dialog until you connect it again.");
}

function onPrinterDisconnected() {
  bluetoothCharacteristic = null;
  setPrinterState('disconnected');
  if (!manualDisconnect && bluetoothDevice) autoReconnectLoop();
}

// keeps trying quietly in the background after an unexpected drop
async function autoReconnectLoop() {
  if (reconnectLoopRunning) return;
  reconnectLoopRunning = true;
  const delays = [1500, 3000, 5000, 8000, 12000, 20000];
  for (const d of delays) {
    if (manualDisconnect || !bluetoothDevice || printerIsConnected()) break;
    setPrinterState('reconnecting');
    try {
      await connectGatt(bluetoothDevice);
      setPrinterState('connected');
      break;
    } catch (e) {
      setPrinterState('disconnected');
      await sleep(d);
    }
  }
  reconnectLoopRunning = false;
}

// returns true when the printer is ready; tries to reconnect first if it dropped
async function ensurePrinterReady(onStatus) {
  if (printerIsConnected()) return true;
  if (!bluetoothDevice) await tryRestorePairedPrinter();
  if (!bluetoothDevice) return false;

  for (let i = 0; i < 2; i++) {
    if (onStatus) onStatus('Reconnecting to the printer…');
    setPrinterState('reconnecting');
    try {
      await connectGatt(bluetoothDevice);
      setPrinterState('connected');
      return true;
    } catch (e) {
      setPrinterState('disconnected');
      await sleep(1500 * (i + 1));
    }
  }
  return false;
}

// after a page reload: quietly reconnect to a printer the browser already remembers (where supported)
async function tryRestorePairedPrinter() {
  if (!navigator.bluetooth || !navigator.bluetooth.getDevices || !config.printerName) return false;
  try {
    const devices = await navigator.bluetooth.getDevices();
    const dev = devices.find(d => d.name === config.printerName) || devices[0];
    if (!dev) return false;
    bluetoothDevice = dev;
    bindDisconnectHandler(dev);
    manualDisconnect = false;
    setPrinterState('reconnecting');
    try {
      await connectGatt(dev);
      setPrinterState('connected');
      return true;
    } catch (e) {
      setPrinterState('disconnected');
      return false;
    }
  } catch (e) {
    return false;
  }
}

/* =========================================================
   PRINT QUALITY: brightness / contrast / sharpen / dithering  ->  1-bit
   ========================================================= */

const BAYER8 = [
  [0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]
];

// Saves every admin section at once (general settings and payment settings).
async function saveAllSettings() {
  try {
    if (typeof saveAdminSettings === 'function') await saveAdminSettings();
    if (typeof savePaymentAdminSettings === 'function') await savePaymentAdminSettings();
    notify('All settings saved.');
  } catch (e) {
    console.error(e);
    notify('Some settings could not be saved: ' + (e.message || 'unknown error'));
  }
}

// Quick presets for the print quality sliders. Sets the controls, saves to config, and refreshes the preview.
const PRINT_PRESETS = {
  photo: { brightness: 14, contrast: 115, dither: 'atkinson',  sharpen: false },
  text:  { brightness: 0,  contrast: 150, dither: 'threshold', sharpen: true },
  dark:  { brightness: 26, contrast: 105, dither: 'atkinson',  sharpen: false }
};

function applyPrintPreset(name) {
  const p = PRINT_PRESETS[name];
  if (!p) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  set('cfg-print-brightness', p.brightness);
  set('cfg-print-contrast', p.contrast);
  set('cfg-print-dither', p.dither);
  const sharpen = document.getElementById('cfg-print-sharpen');
  if (sharpen) sharpen.checked = p.sharpen;
  const lblB = document.getElementById('lbl-print-brightness');
  const lblC = document.getElementById('lbl-print-contrast');
  if (lblB) lblB.innerText = (p.brightness > 0 ? '+' : '') + p.brightness;
  if (lblC) lblC.innerText = p.contrast;
  if (typeof config !== 'undefined') {
    config.printBrightness = p.brightness;
    config.printContrast = p.contrast;
    config.printDither = p.dither;
    config.printSharpen = p.sharpen;
    if (typeof saveConfig === 'function') saveConfig();
  }
  if (typeof updateDitherPreview === 'function') updateDitherPreview();
  notify('Preset applied and saved. Tap Test Print to check it.');
}

function currentPrintSettings() {
  return {
    brightness: config.printBrightness,
    contrast: config.printContrast,
    method: config.printDither,
    sharpen: config.printSharpen
  };
}

// canvas -> Uint8Array of width*height, 1 = black dot
function canvasToThermalMask(canvas, settings) {
  const s = settings || currentPrintSettings();
  const width = canvas.width, height = canvas.height;
  const src = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  const n = width * height;
  let luma = new Float32Array(n);

  const contrast = (s.contrast || 100) / 100;
  const bright = (s.brightness || 0) * 2.55;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    let v = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
    v = (v - 128) * contrast + 128 + bright;
    luma[p] = v < 0 ? 0 : (v > 255 ? 255 : v);
  }

  if (s.sharpen) {
    const out = new Float32Array(n);
    const amt = 0.6;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) { out[p] = luma[p]; continue; }
        const blur = (luma[p - 1] + luma[p + 1] + luma[p - width] + luma[p + width]) / 4;
        const v = luma[p] + (luma[p] - blur) * amt * 2;
        out[p] = v < 0 ? 0 : (v > 255 ? 255 : v);
      }
    }
    luma = out;
  }

  const mask = new Uint8Array(n);

  if (s.method === 'threshold') {
    for (let p = 0; p < n; p++) mask[p] = luma[p] < 140 ? 1 : 0;

  } else if (s.method === 'ordered') {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const th = (BAYER8[y & 7][x & 7] + 0.5) / 64 * 255;
        mask[y * width + x] = luma[y * width + x] < th ? 1 : 0;
      }
    }

  } else if (s.method === 'atkinson') {
    // spreads only 6/8 of the error: crisper, keeps highlights clean (good for faces)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const old = luma[p];
        const nv = old < 128 ? 0 : 255;
        mask[p] = nv === 0 ? 1 : 0;
        const e = (old - nv) / 8;
        if (x + 1 < width) luma[p + 1] += e;
        if (x + 2 < width) luma[p + 2] += e;
        if (y + 1 < height) {
          if (x > 0) luma[p + width - 1] += e;
          luma[p + width] += e;
          if (x + 1 < width) luma[p + width + 1] += e;
        }
        if (y + 2 < height) luma[p + 2 * width] += e;
      }
    }

  } else {
    // Floyd-Steinberg (smooth gradients)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const old = luma[p];
        const nv = old < 128 ? 0 : 255;
        mask[p] = nv === 0 ? 1 : 0;
        const e = old - nv;
        if (x + 1 < width) luma[p + 1] += e * 7 / 16;
        if (y + 1 < height) {
          if (x > 0) luma[p + width - 1] += e * 3 / 16;
          luma[p + width] += e * 5 / 16;
          if (x + 1 < width) luma[p + width + 1] += e * 1 / 16;
        }
      }
    }
  }
  return mask;
}

// shows the 1-bit result on a normal canvas (used by the admin preview)
function drawThermalPreview(sourceCanvas, targetCanvas, settings) {
  const mask = canvasToThermalMask(sourceCanvas, settings);
  const w = sourceCanvas.width, h = sourceCanvas.height;
  targetCanvas.width = w;
  targetCanvas.height = h;
  const ctx = targetCanvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    const v = mask[p] ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/* =========================================================
   PRINTING
   ========================================================= */

function classifyPrinterError(e) {
  const m = ((e && e.message) || '').toLowerCase();
  if (e && (e.name === 'NetworkError' || m.includes('disconnected') || m.includes('gatt') ||
            m.includes('no longer in range') || m.includes('not connected') || m.includes('bluetooth device'))) {
    return 'disconnected';
  }
  return 'write';
}

// sends one canvas to the printer; throws an Error with .code = 'disconnected' | 'write'
async function printCanvasOnPrinter(canvas, opts) {
  const o = opts || {};
  if (!printerIsConnected()) {
    const err = new Error('Printer is not connected');
    err.code = 'disconnected';
    throw err;
  }

  const mask = canvasToThermalMask(canvas, o.settings);
  const width = canvas.width, height = canvas.height;
  const bytesPerLine = Math.ceil(width / 8);

  // ESC @ (init) + ESC 3 0 (line spacing 0)
  const header = [0x1B, 0x40, 0x1B, 0x33, 0x00];
  // ESC 2 (restore default line spacing) + feed lines (safer than cutter on printers without a cutter)
  // ESC 2 (restore default line spacing) + feed lines, then GS V 0 (full cut) so the strip is cut off after printing.
  const footer = [0x1B, 0x32, 0x0A, 0x0A, 0x0A, 0x0A, 0x1D, 0x56, 0x00];

  // Send as banded raster blocks. Per-row GS v 0 blocks can truncate on some thermal printers (e.g. Vozy G80),
  // and a single huge block can also be problematic, so we use moderate bands.
  const maxBandRows = 128;
  const bands = [];
  for (let y = 0; y < height; y += maxBandRows) {
    const bandH = Math.min(maxBandRows, height - y);
    const rowCmd = [0x1D, 0x76, 0x30, 0x00, bytesPerLine & 0xFF, (bytesPerLine >> 8) & 0xFF, bandH & 0xFF, (bandH >> 8) & 0xFF];
    const block = new Uint8Array(rowCmd.length + bandH * bytesPerLine);
    block.set(rowCmd, 0);
    let pos = rowCmd.length;
    for (let row = 0; row < bandH; row++) {
      const base = (y + row) * width;
      for (let bx = 0; bx < bytesPerLine; bx++) {
        let byte = 0;
        for (let k = 0; k < 8; k++) {
          const x = bx * 8 + k;
          if (x < width && mask[base + x]) byte |= (1 << (7 - k));
        }
        block[pos++] = byte;
      }
    }
    bands.push(block);
  }

  const totalLen = header.length + bands.reduce((s, b) => s + b.length, 0) + footer.length;
  const data = new Uint8Array(totalLen);
  let off = 0;
  data.set(header, off); off += header.length;
  for (const b of bands) { data.set(b, off); off += b.length; }
  data.set(footer, off);

  const chunkSize = 256;
  try {
    for (let i = 0; i < data.length; i += chunkSize) {
      const chunk = data.slice(i, i + chunkSize);
      // Prefer writeValue (widely supported); fall back to writeValueWithoutResponse.
      if (typeof bluetoothCharacteristic.writeValue === 'function') {
        await bluetoothCharacteristic.writeValue(chunk);
      } else if (typeof bluetoothCharacteristic.writeValueWithoutResponse === 'function') {
        await bluetoothCharacteristic.writeValueWithoutResponse(chunk);
      } else {
        throw new Error('Printer characteristic does not support write');
      }
      if (o.onProgress && (Math.floor(i / chunkSize) % 8 === 0)) o.onProgress(Math.min(99, Math.round(i / data.length * 100)));
      // small pacing helps some BLE thermal printers keep up
      if ((Math.floor(i / chunkSize) % 6) === 0) await sleep(8);
    }
  } catch (e) {
    const err = new Error(e && e.message ? e.message : 'Printer write failed');
    err.code = classifyPrinterError(e);
    throw err;
  }
  if (o.onProgress) o.onProgress(100);
}

// kept for older callers: prints the booth canvas
async function printVozyG80() {
  await printCanvasOnPrinter(document.getElementById('booth-strip-canvas'));
}

// print with automatic reconnect + retries. Returns { ok:true } or { ok:false, reason }
async function printWithRecovery(canvas, onStatus, onProgress) {
  const tries = 2;
  for (let attempt = 1; attempt <= tries; attempt++) {
    const ready = await ensurePrinterReady(onStatus);
    if (!ready) {
      if (attempt === tries) return { ok: false, reason: 'disconnected' };
      await sleep(2000);
      continue;
    }
    try {
      await printCanvasOnPrinter(canvas, { onProgress });
      return { ok: true };
    } catch (e) {
      console.error('Print attempt failed:', e);
      if (e.code === 'disconnected') {
        if (onStatus) onStatus('The printer lost connection - reconnecting…');
        setPrinterState('disconnected');
        if (attempt === tries) return { ok: false, reason: 'disconnected' };
        await sleep(2000);
      } else {
        return { ok: false, reason: 'write', error: e };
      }
    }
  }
  return { ok: false, reason: 'disconnected' };
}

/* =========================================================
   TEST CHART (preview + test print use the same picture)
   ========================================================= */

function buildTestChart(settings) {
  const s = settings || currentPrintSettings();
  const W = config.paperWidth, H = 800;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');

  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#000000';
  x.textAlign = 'center';
  x.font = "bold 34px 'Space Grotesk', sans-serif";
  x.fillText('PRINT TEST', W / 2, 50);
  x.font = "14px 'Courier Prime', monospace";
  const names = { floyd: 'Floyd-Steinberg', atkinson: 'Atkinson', ordered: 'Ordered', threshold: 'Threshold' };
  x.fillText(`Brightness ${s.brightness >= 0 ? '+' : ''}${s.brightness}  |  Contrast ${s.contrast}%  |  ${names[s.method] || s.method}${s.sharpen ? '  |  Sharp' : ''}`, W / 2, 74);

  // grey ramp
  for (let i = 0; i < 16; i++) {
    const v = Math.round(255 - (i / 15) * 255);
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(40 + i * 31, 96, 31, 54);
  }
  // smooth gradient
  const g = x.createLinearGradient(40, 0, W - 40, 0);
  g.addColorStop(0, '#fff'); g.addColorStop(1, '#000');
  x.fillStyle = g; x.fillRect(40, 162, W - 80, 36);

  // portrait-like shading (skin tones are the hard part for thermal printing)
  const px = 40, py = 216, pw = 300, ph = 300;
  const bgG = x.createLinearGradient(px, py, px + pw, py + ph);
  bgG.addColorStop(0, '#d9e6f2'); bgG.addColorStop(1, '#6f86a0');
  x.fillStyle = bgG; x.fillRect(px, py, pw, ph);
  x.fillStyle = '#2a1a14';
  x.beginPath(); x.ellipse(px + 150, py + 128, 96, 100, 0, 0, Math.PI * 2); x.fill();     // hair
  const face = x.createRadialGradient(px + 130, py + 150, 20, px + 150, py + 165, 105);
  face.addColorStop(0, '#f1d3b8'); face.addColorStop(0.7, '#c99772'); face.addColorStop(1, '#8c5a3b');
  x.fillStyle = face;
  x.beginPath(); x.ellipse(px + 150, py + 170, 78, 96, 0, 0, Math.PI * 2); x.fill();      // face
  x.fillStyle = '#3a2418';
  x.beginPath(); x.ellipse(px + 122, py + 150, 11, 7, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(px + 178, py + 150, 11, 7, 0, 0, Math.PI * 2); x.fill();       // eyes
  x.strokeStyle = '#7a4a30'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(px + 150, py + 160); x.lineTo(px + 146, py + 190); x.stroke();  // nose
  x.strokeStyle = '#8a3b36'; x.lineWidth = 5;
  x.beginPath(); x.arc(px + 150, py + 205, 24, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); // smile
  x.fillStyle = '#f4f4f4';
  x.fillRect(px, py + 262, pw, 38);                                                        // shirt

  // flat grey patches + line patterns
  const patches = [0.15, 0.35, 0.55, 0.75];
  patches.forEach((p, i) => {
    const v = Math.round(255 * (1 - p));
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(366, 216 + i * 56, 80, 50);
    x.fillStyle = '#000'; x.font = "12px 'Courier Prime', monospace"; x.textAlign = 'left';
    x.fillText(Math.round(p * 100) + '%', 454, 246 + i * 56);
  });
  x.fillStyle = '#000';
  for (let i = 0; i < 9; i++) x.fillRect(366, 448 + i * 8, 170, 1 + (i % 3));

  // text samples
  x.textAlign = 'left';
  x.font = "12px 'Courier Prime', monospace";
  x.fillText('The quick brown fox jumps over the lazy dog - 12px', 40, 560);
  x.font = "16px 'Space Grotesk', sans-serif";
  x.fillText('The quick brown fox jumps over the lazy dog', 40, 590);
  x.font = "bold 24px 'Space Grotesk', sans-serif";
  x.fillText('Memory Tab  0123456789', 40, 626);
  x.font = "44px 'Alex Brush', cursive";
  x.fillText('Keep the memory', 40, 684);
  x.font = "54px 'Libre Barcode 128', cursive";
  x.fillText('PRINT-TEST-01', 40, 760);
  return c;
}

async function testPrint() {
  if (!printerIsConnected()) {
    const ok = await ensurePrinterReady();
    if (!ok) {
      notify("The printer isn't connected. Press 'Connect' first, and make sure it's switched on and nearby.");
      return;
    }
  }
  const settings = typeof getAdminPrintSettings === 'function' ? getAdminPrintSettings() : currentPrintSettings();
  const chart = buildTestChart(settings);
  try {
    await printCanvasOnPrinter(chart, { settings });
    if (typeof recordPaperOnly === 'function') recordPaperOnly(chart.height);
    notify("Test strip sent. If faces look too dark or too washed out, adjust the sliders and test again.");
  } catch (e) {
    notify(e.code === 'disconnected'
      ? "The printer lost connection while printing. Check that it is on and nearby, then try again."
      : "The printer didn't accept the test print: " + e.message);
  }
}
