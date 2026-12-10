const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'payments-store.json');
const TEMP_PATH = path.resolve(DATA_DIR, 'payments-store.json.tmp');

const ALLOWED_PROVIDERS = new Set([
  'GCash',
  'Maya',
  'GoTyme Bank',
  'SeaBank',
  'BPI',
  'BDO',
  'UnionBank',
  'LandBank',
  'RCBC',
  'Metrobank',
  'Other QRPh Bank'
]);

const ALLOWED_GATEWAYS = new Set(['auto', 'notify', 'paymongo', 'xendit', 'static']);
const ALLOWED_CAMERA_VERIFY_MODES = new Set(['both', 'ai', 'ocr']);
const VOUCHER_CHARSET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_STATIC_QR_CHARS = 2 * 1024 * 1024; // 2 MB data URL guard
const MAX_RECEIPT_THUMB_CHARS = 120 * 1024; // lightweight JPEG audit preview guard

let cachedStore = null;
let writeChain = Promise.resolve();

function hashSecret(secret, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(secret), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecretHash(candidate, storedHash) {
  if (!candidate || !storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(candidate), salt, 32);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function defaultStore() {
  const initialStaffPin = (process.env.STAFF_OVERRIDE_PIN || '1234').trim() || '1234';
  const initialAdminPass = (process.env.ADMIN_PANEL_PASS || 'admin').trim() || 'admin';
  return {
    version: 1,
    tokenSecret: crypto.randomBytes(32).toString('hex'),
    notifyWebhookSecret: 'mt_' + crypto.randomBytes(14).toString('hex'),
    staffPinHash: hashSecret(initialStaffPin),
    staffPinIsDefault: initialStaffPin === '1234',
    adminPassHash: hashSecret(initialAdminPass),
    adminPassIsDefault: initialAdminPass === 'admin',
    settings: {
      enabled: false,
      pricePhoto4r: 150,
      priceReceipt: 80,
      qrphEnabled: true,
      voucherEnabled: true,
      gatewayMode: 'auto',
      accountProvider: 'GCash',
      accountName: '',
      accountNumber: '',
      paymentNote: 'Scan with GCash, Maya, or any QRPh bank app to pay.',
      staticQrData: '',
      cameraVerifyEnabled: true,
      cameraVerifyMode: 'both'
    },
    vouchers: [],
    transactions: [],
    sessions: {},
    recentNotifyHashes: {},
    usedReceiptRefs: {},
    lastNotifyAlert: null
  };
}

function normalizePrice(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(100000, Math.round(n * 100) / 100);
}

function sanitizeSettings(input, current) {
  const base = Object.assign({}, current);
  if (!input || typeof input !== 'object') return base;

  if (typeof input.enabled === 'boolean') base.enabled = input.enabled;
  if (input.pricePhoto4r !== undefined) base.pricePhoto4r = normalizePrice(input.pricePhoto4r, base.pricePhoto4r);
  if (input.priceReceipt !== undefined) base.priceReceipt = normalizePrice(input.priceReceipt, base.priceReceipt);
  if (typeof input.qrphEnabled === 'boolean') base.qrphEnabled = input.qrphEnabled;
  if (typeof input.voucherEnabled === 'boolean') base.voucherEnabled = input.voucherEnabled;
  if (typeof input.gatewayMode === 'string' && ALLOWED_GATEWAYS.has(input.gatewayMode)) {
    base.gatewayMode = input.gatewayMode;
  }
  if (typeof input.accountProvider === 'string' && ALLOWED_PROVIDERS.has(input.accountProvider.trim())) {
    base.accountProvider = input.accountProvider.trim();
  }
  if (typeof input.accountName === 'string') {
    base.accountName = input.accountName.trim().slice(0, 80);
  }
  if (typeof input.accountNumber === 'string') {
    base.accountNumber = input.accountNumber.trim().slice(0, 40);
  }
  if (typeof input.paymentNote === 'string') {
    base.paymentNote = input.paymentNote.trim().slice(0, 180);
  }
  if (typeof input.staticQrData === 'string') {
    const trimmed = input.staticQrData.trim();
    if (trimmed === '') {
      base.staticQrData = '';
    } else if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= MAX_STATIC_QR_CHARS) {
      base.staticQrData = trimmed;
    }
  }
  if (typeof input.cameraVerifyEnabled === 'boolean') {
    base.cameraVerifyEnabled = input.cameraVerifyEnabled;
  }
  if (typeof input.cameraVerifyMode === 'string' && ALLOWED_CAMERA_VERIFY_MODES.has(input.cameraVerifyMode)) {
    base.cameraVerifyMode = input.cameraVerifyMode;
  }
  return base;
}

function pruneExpiredSessions(store) {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000;
  const next = {};
  for (const [sid, s] of Object.entries(store.sessions || {})) {
    if (!s || typeof s !== 'object') continue;
    if (now - (s.createdAt || 0) < maxAge) {
      next[sid] = s;
    }
  }
  store.sessions = next;
}

function loadStore() {
  if (cachedStore) return cachedStore;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      const def = defaultStore();
      cachedStore = Object.assign({}, def, parsed);
      cachedStore.settings = sanitizeSettings(parsed.settings || {}, def.settings);
      if (!Array.isArray(cachedStore.vouchers)) cachedStore.vouchers = [];
      if (!Array.isArray(cachedStore.transactions)) cachedStore.transactions = [];
      if (!cachedStore.sessions || typeof cachedStore.sessions !== 'object') cachedStore.sessions = {};
      if (!cachedStore.notifyWebhookSecret) {
        cachedStore.notifyWebhookSecret = 'mt_' + crypto.randomBytes(14).toString('hex');
      }
      if (!cachedStore.recentNotifyHashes || typeof cachedStore.recentNotifyHashes !== 'object') {
        cachedStore.recentNotifyHashes = {};
      }
      if (!cachedStore.usedReceiptRefs || typeof cachedStore.usedReceiptRefs !== 'object') {
        cachedStore.usedReceiptRefs = {};
      }
      pruneExpiredSessions(cachedStore);
      return cachedStore;
    }
  } catch (err) {
    console.warn('Could not read payments-store.json, initializing fresh store:', err.message);
  }
  cachedStore = defaultStore();
  persistStoreSync();
  return cachedStore;
}

function persistStoreSync() {
  if (!cachedStore) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const payload = JSON.stringify(cachedStore, null, 2);
  fs.writeFileSync(TEMP_PATH, payload, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(TEMP_PATH, STORE_PATH);
}

function persistStore() {
  writeChain = writeChain
    .catch(() => {})
    .then(() => {
      persistStoreSync();
    });
  return writeChain;
}

function getSigningSecret() {
  const store = loadStore();
  return process.env.PAYMENT_TOKEN_SECRET || store.tokenSecret;
}

function signHmacToken(payloadObj) {
  const secret = getSigningSecret();
  const body = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyHmacToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const secret = getSigningSecret();
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function normalizeVoucherCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

function generateVoucherCode(_prefix) {
  let code = '';
  for (let i = 0; i < 6; i++) code += String(crypto.randomInt(0, 10));
  return code;
}

function computeLedgerSummary(store) {
  const txns = store.transactions || [];
  let qrphCount = 0;
  let qrphRevenue = 0;
  let staffCount = 0;
  let staffRevenue = 0;
  let voucherCount = 0;
  let count4r = 0;
  let countReceipt = 0;

  for (const t of txns) {
    if (t.styleType === 'photo4r') count4r++;
    else countReceipt++;

    if (t.method === 'voucher') {
      voucherCount++;
    } else if (t.method === 'staff_pin') {
      staffCount++;
      staffRevenue += Number(t.amountPhp) || 0;
    } else {
      qrphCount++;
      qrphRevenue += Number(t.amountPhp) || 0;
    }
  }

  return {
    qrphCount,
    qrphRevenue: Math.round(qrphRevenue * 100) / 100,
    staffCount,
    staffRevenue: Math.round(staffRevenue * 100) / 100,
    voucherCount,
    totalRevenue: Math.round((qrphRevenue + staffRevenue) * 100) / 100,
    count4r,
    countReceipt,
    totalUnlocked: txns.length
  };
}

function sanitizeReceiptThumb(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= MAX_RECEIPT_THUMB_CHARS) {
    return trimmed;
  }
  return '';
}

function recordTransaction(store, entry) {
  const txn = {
    id: crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(12).toString('hex'),
    sessionId: entry.sessionId,
    method: entry.method,
    styleType: entry.styleType === 'photo4r' ? 'photo4r' : 'thermal',
    amountPhp: Number(entry.amountPhp) || 0,
    status: entry.status || 'paid',
    voucherCode: entry.voucherCode || '',
    providerRef: entry.providerRef || '',
    receiptThumb: sanitizeReceiptThumb(entry.receiptThumb || ''),
    createdAt: entry.createdAt || Date.now(),
    paidAt: entry.paidAt || Date.now()
  };
  store.transactions.unshift(txn);
  if (store.transactions.length > 500) {
    store.transactions = store.transactions.slice(0, 500);
  }
  // Keep inline receipt thumbnails only on the newest 35 transactions to keep store compact
  let thumbCount = 0;
  for (const t of store.transactions) {
    if (t.receiptThumb) {
      thumbCount++;
      if (thumbCount > 35) t.receiptThumb = '';
    }
  }
  return txn;
}

function parsePesoNotificationAmount(body) {
  const obj = (body && typeof body === 'object') ? body : {};
  const parts = [obj.title, obj.text, obj.message, obj.body, obj.notification]
    .filter(Boolean)
    .map(v => String(v).trim());
  const rawText = parts.join(' ').trim();

  // Reject clearly outgoing payments/transfers so owner spending never falsely unlocks the booth
  const looksOutgoing = /\b(you sent|you have sent|you paid|transferred to|paid to|debited|deducted|cash out|withdrew|withdrawal|purchase of)\b/i.test(rawText);
  const looksIncoming = /\b(received|credited|deposited|incoming|cash-in|cash in|paid you|sent you)\b/i.test(rawText);
  if (looksOutgoing && !looksIncoming) {
    return { amountPhp: null, rawText, ignoredReason: 'outgoing_transfer' };
  }

  // Extract direct numeric amount if provided explicitly
  if (obj.amount !== undefined && obj.amount !== null && String(obj.amount).trim() !== '') {
    const direct = Number(String(obj.amount).replace(/,/g, '').trim());
    if (Number.isFinite(direct) && direct > 0 && direct <= 100000) {
      return { amountPhp: Math.round(direct * 100) / 100, rawText };
    }
  }

  // Extract currency-tagged peso amounts (GCash / Maya / SeaBank / GoTyme / BPI / UnionBank)
  const currencyRegex = /(?:PHP\.?|Php|₱|\bP)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i;
  const match = rawText.match(currencyRegex);
  if (match && match[1]) {
    const num = Number(match[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0 && num <= 100000) {
      return { amountPhp: Math.round(num * 100) / 100, rawText };
    }
  }

  return { amountPhp: null, rawText, ignoredReason: 'no_peso_amount_found' };
}

function extractNotificationRef(rawText) {
  if (!rawText) return '';
  const m = String(rawText).match(/\b(?:ref\.?\s*(?:no\.?|id|#)?|reference(?:\s*(?:no\.?|number|id))?|txn\s*id|trace\s*(?:no\.?|#)?)\s*[:.#-]*\s*([A-Z0-9][A-Z0-9\s-]{4,32})\b/i);
  if (m && m[1]) {
    // Collapse internal spaces only across short digits (e.g. GCash "0024 819 392841" -> "0024819392841")
    const cleaned = m[1].trim().split(/\r?\n/)[0].replace(/\s+/g, '');
    if (cleaned.length >= 6 && cleaned.length <= 32) return cleaned.toUpperCase();
  }
  return '';
}

function normalizeReceiptRef(ref) {
  return String(ref || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 40);
}

function isReceiptRefUsed(store, ref) {
  const key = normalizeReceiptRef(ref);
  if (!key || key.length < 6) return false;
  return Boolean(store.usedReceiptRefs && store.usedReceiptRefs[key]);
}

function markReceiptRefUsed(store, ref, meta) {
  const key = normalizeReceiptRef(ref);
  if (!key || key.length < 6) return;
  if (!store.usedReceiptRefs || typeof store.usedReceiptRefs !== 'object') {
    store.usedReceiptRefs = {};
  }
  store.usedReceiptRefs[key] = {
    amountPhp: Number(meta?.amountPhp) || 0,
    method: meta?.method || '',
    sessionId: meta?.sessionId || '',
    provider: meta?.provider || '',
    verifiedAt: Date.now()
  };
  // Prune if store grows very large
  const entries = Object.entries(store.usedReceiptRefs);
  if (entries.length > 2500) {
    entries.sort((a, b) => (b[1]?.verifiedAt || 0) - (a[1]?.verifiedAt || 0));
    store.usedReceiptRefs = Object.fromEntries(entries.slice(0, 2000));
  }
}

function parseReceiptTextOcr(ocrText, expectedAmountPhp) {
  const raw = String(ocrText || '').replace(/\r/g, '\n').trim();
  const singleLine = raw.replace(/\s+/g, ' ');
  const lower = singleLine.toLowerCase();

  const hasFailWord = /\b(failed|unsuccessful|cancelled|canceled|declined|insufficient|rejected|expired)\b/i.test(lower);
  const hasSuccessWord = /\b(successfully|sent|paid|express send|transfer successful|payment successful|completed|transaction successful|you sent|instapay|pesonet|qrph|total amount sent|total amount)\b/i.test(lower);
  const status = hasFailWord ? 'failed' : (hasSuccessWord ? 'completed' : 'unknown');

  // Detect provider
  let provider = 'E-Wallet / Bank';
  if (/gcash/i.test(lower)) provider = 'GCash';
  else if (/maya/i.test(lower)) provider = 'Maya';
  else if (/seabank/i.test(lower)) provider = 'SeaBank';
  else if (/gotyme/i.test(lower)) provider = 'GoTyme Bank';
  else if (/\bbpi\b/i.test(lower)) provider = 'BPI';
  else if (/\bbdo\b/i.test(lower)) provider = 'BDO';
  else if (/unionbank/i.test(lower)) provider = 'UnionBank';

  // Extract all peso amounts (tagged with PHP/Php/₱/P or decimal totals)
  const candidates = [];
  const taggedRegex = /(?:PHP\.?|Php|₱|\bP)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/gi;
  let m;
  while ((m = taggedRegex.exec(singleLine)) !== null) {
    const val = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0 && val <= 100000) candidates.push(val);
  }
  // Fallback: look near Amount / Total lines if currency glyph got misread by OCR (e.g. "Total Amount Sent 150.00")
  if (candidates.length === 0) {
    const lineRegex = /(?:total\s*amount(?:\s*sent)?|amount\s*(?:sent|paid|due)?|total)\s*[:₱P]?\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})|[0-9]+\.[0-9]{2})/gi;
    while ((m = lineRegex.exec(singleLine)) !== null) {
      const val = Number(m[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0 && val <= 100000) candidates.push(val);
    }
  }

  let amountPhp = null;
  if (candidates.length > 0) {
    const exactMatch = candidates.find(v => Math.abs(v - Number(expectedAmountPhp || 0)) < 0.01);
    amountPhp = exactMatch !== undefined ? exactMatch : candidates[0];
  }

  // Extract Ref No. (supports GCash spaced 13-digit Ref No. "0024 819 392841", Maya alphanumeric ID, bank trace numbers)
  let referenceNo = '';
  const refPatterns = [
    /(?:ref\.?\s*(?:no\.?|id|#)?|reference\s*(?:no\.?|number|id)?|trace\s*(?:no\.?|#)?|txn\s*id)\s*[:.#-]*\s*([A-Z0-9][A-Z0-9 \-]{4,32})/i,
    /\b([0-9]{4}\s+[0-9]{3}\s+[0-9]{6})\b/, // classic GCash 13-digit formatted ref
    /\b([0-9]{11,16})\b/ // raw long numeric receipt reference
  ];
  for (const pat of refPatterns) {
    const rm = raw.match(pat);
    if (rm && rm[1]) {
      const candidateLine = rm[1].split(/\n/)[0].replace(/[^A-Za-z0-9]/g, '');
      if (candidateLine.length >= 6 && candidateLine.length <= 36) {
        referenceNo = candidateLine.toUpperCase();
        break;
      }
    }
  }

  // Extract rough date/time snippet if present
  const dateMatch = singleLine.match(/\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}(?:\s+\d{1,2}:\d{2}(?:\s*[AP]M)?)?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/i);

  return {
    isPaymentReceipt: Boolean(hasSuccessWord || referenceNo || candidates.length > 0),
    status,
    provider,
    amountPhp,
    referenceNo,
    recipientText: singleLine.slice(0, 260),
    dateTimeText: dateMatch ? dateMatch[1] : '',
    rawText: singleLine
  };
}

function validateReceiptClaims({ store, session, accountName, accountNumber, claims }) {
  if (!claims || !claims.isPaymentReceipt) {
    return {
      ok: false,
      code: 'not_receipt',
      reason: 'Could not see a valid GCash / bank payment receipt. Hold your phone steady inside the frame.'
    };
  }
  if (claims.status === 'failed') {
    return {
      ok: false,
      code: 'failed_payment',
      reason: 'That receipt shows a failed or cancelled transfer.'
    };
  }
  if (claims.status === 'pending') {
    return {
      ok: false,
      code: 'pending_payment',
      reason: 'That transfer is still pending — wait until it shows completed/sent.'
    };
  }
  if (claims.status !== 'completed') {
    return {
      ok: false,
      code: 'unclear_status',
      reason: 'Could not confirm the receipt is completed. Show the full “Successfully Sent / Paid” screen.'
    };
  }

  const expected = Number(session.amountPhp || 0);
  const actual = Number(claims.amountPhp);
  if (!Number.isFinite(actual) || actual <= 0) {
    return {
      ok: false,
      code: 'missing_amount',
      reason: 'Could not read the paid amount clearly. Tilt slightly to reduce glare and try again.'
    };
  }
  if (Math.abs(actual - expected) > 0.01) {
    return {
      ok: false,
      code: 'amount_mismatch',
      reason: `Receipt shows ₱${actual.toFixed(2)}, but this session requires ₱${expected.toFixed(2)}.`
    };
  }

  const refNorm = normalizeReceiptRef(claims.referenceNo);
  if (!refNorm || refNorm.length < 6) {
    return {
      ok: false,
      code: 'missing_ref',
      reason: 'Could not read the Reference Number (Ref. No.). Include the bottom half of your receipt and try again.'
    };
  }
  if (isReceiptRefUsed(store, refNorm)) {
    return {
      ok: false,
      code: 'duplicate_ref',
      reason: `Receipt Ref. No. ${refNorm} was already used for a session.`
    };
  }

  // Date freshness guard (if date was legible, reject receipts clearly older than ~2 days in PH/local time)
  if (claims.dateTimeText) {
    const parsedMs = Date.parse(String(claims.dateTimeText).replace(/(\d{1,2}:\d{2}\s*[AP]M)/i, ' $1'));
    if (Number.isFinite(parsedMs)) {
      const diffMs = Math.abs(Date.now() - parsedMs);
      if (diffMs > 36 * 60 * 60 * 1000) {
        return {
          ok: false,
          code: 'expired_date',
          reason: `Receipt date (${claims.dateTimeText}) is too old for this booth session.`
        };
      }
    }
  }

  // Recipient verification: if receipt explicitly displays recipient phone/account digits and they don't match booth's last 4 digits, reject
  const cleanAccDigits = String(accountNumber || '').replace(/\D/g, '');
  const recSource = `${claims.recipientText || ''} ${claims.rawText || ''}`;
  if (cleanAccDigits.length >= 4 && claims.recipientText) {
    const last4 = cleanAccDigits.slice(-4);
    const phoneDigitGroups = String(claims.recipientText).match(/(?:\+?63\s*|0)9\d{2}[\s*-]*\d{3}[\s*-]*(\d{3,4})|[•*x]{2,}\s*(\d{3,4})\b/gi);
    if (phoneDigitGroups && phoneDigitGroups.length > 0 && !recSource.includes(last4)) {
      const hasLast3 = cleanAccDigits.slice(-3) && recSource.includes(cleanAccDigits.slice(-3));
      if (!hasLast3) {
        return {
          ok: false,
          code: 'recipient_mismatch',
          reason: 'Receipt recipient number does not match this booth’s receiving account.'
        };
      }
    }
  }

  return { ok: true, referenceNo: refNorm, amountPhp: actual, provider: claims.provider || 'QRPh' };
}

module.exports = {
  loadStore,
  persistStore,
  sanitizeSettings,
  hashSecret,
  verifySecretHash,
  signHmacToken,
  verifyHmacToken,
  normalizeVoucherCode,
  generateVoucherCode,
  computeLedgerSummary,
  recordTransaction,
  sanitizeReceiptThumb,
  parsePesoNotificationAmount,
  extractNotificationRef,
  normalizeReceiptRef,
  isReceiptRefUsed,
  markReceiptRefUsed,
  parseReceiptTextOcr,
  validateReceiptClaims
};

