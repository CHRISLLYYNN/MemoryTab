const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { GoogleGenAI, Type, ThinkingLevel } = require('@google/genai');
const {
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
  markReceiptRefUsed,
  parseReceiptTextOcr,
  validateReceiptClaims
} = require('./payments-store');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const staticDir = path.join(__dirname, 'www');

app.use('/api/layout/detect-slots', express.json({ limit: '10mb' }));
app.use(express.json({ limit: '3mb' }));

// Initialize store once on boot
loadStore();

/* =========================================================
   GATEWAY CAPABILITIES & AUTH HELPERS
   ========================================================= */

function getCapabilities() {
  const geminiReady = Boolean((process.env.GEMINI_API_KEY || '').trim());
  return { geminiReady };
}

let cachedGeminiClient = null;
let cachedGeminiKey = '';
function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
    cachedGeminiKey = apiKey;
  }
  return cachedGeminiClient;
}

function resolveActiveGateway(preferredMode) {
  if (preferredMode === 'static') return 'static';
  return 'notify';
}

function getPriceForStyle(store, styleType) {
  return styleType === 'photo4r'
    ? Number(store.settings.pricePhoto4r || 0)
    : Number(store.settings.priceReceipt || 0);
}

function getBearerToken(req) {
  const header = req.get('authorization') || '';
  if (!header.toLowerCase().startsWith('bearer ')) return '';
  return header.slice(7).trim();
}

function requireAdminAuth(req, res, next) {
  const token = getBearerToken(req);
  const payload = verifyHmacToken(token);
  if (!payload || payload.role !== 'admin') {
    return res.status(401).json({ error: 'Admin authorization required.' });
  }
  req.admin = payload;
  next();
}

function mintUnlockToken(sessionId, styleType, amountPhp, method) {
  return signHmacToken({
    role: 'unlock',
    sessionId,
    styleType,
    amountPhp,
    method,
    nonce: crypto.randomBytes(8).toString('hex'),
    exp: Date.now() + 2 * 60 * 60 * 1000 // valid 2 hours for active booth session + retakes
  });
}


function finalizePaidSession(store, session, method, voucherCode = '', receiptThumb = '') {
  if (session.status !== 'paid') {
    session.status = 'paid';
    session.paidAt = Date.now();
    session.method = method;
    session.voucherCode = voucherCode;
    session.unlockToken = mintUnlockToken(session.sessionId, session.styleType, session.amountPhp, method);
    recordTransaction(store, {
      sessionId: session.sessionId,
      method,
      styleType: session.styleType,
      amountPhp: method === 'voucher' ? 0 : session.amountPhp,
      status: method === 'voucher' ? 'redeemed' : 'paid',
      voucherCode,
      providerRef: session.gatewayRef || '',
      receiptThumb,
      createdAt: session.createdAt,
      paidAt: session.paidAt
    });
  }
  return session;
}

/* =========================================================
   PUBLIC GUEST PAYMENT ENDPOINTS
   ========================================================= */

app.get('/api/pay/capabilities', (_req, res) => {
  const store = loadStore();
  const caps = getCapabilities();
  res.json({
    geminiReady: caps.geminiReady,
    activeGateway: resolveActiveGateway(store.settings.gatewayMode),
    staffPinIsDefault: Boolean(store.staffPinIsDefault)
  });
});

app.get('/api/pay/public-config', (_req, res) => {
  const store = loadStore();
  const s = store.settings;
  const caps = getCapabilities();
  res.json({
    enabled: Boolean(s.enabled),
    pricePhoto4r: Number(s.pricePhoto4r || 0),
    priceReceipt: Number(s.priceReceipt || 0),
    qrphEnabled: Boolean(s.qrphEnabled),
    voucherEnabled: Boolean(s.voucherEnabled),
    gatewayMode: s.gatewayMode,
    activeGateway: resolveActiveGateway(s.gatewayMode),
    geminiReady: caps.geminiReady,
    cameraVerifyEnabled: s.cameraVerifyEnabled !== false,
    cameraVerifyMode: s.cameraVerifyMode || 'both',
    accountProvider: s.accountProvider || 'GCash',
    accountName: s.accountName || '',
    accountNumber: s.accountNumber || '',
    paymentNote: s.paymentNote || '',
    hasStaticQr: Boolean(s.staticQrData),
    staticQrData: s.staticQrData || ''
  });
});

app.post('/api/pay/qrph/create', async (req, res) => {
  const store = loadStore();
  const styleType = req.body?.styleType === 'photo4r' ? 'photo4r' : 'thermal';
  const sessionId = String(req.body?.sessionId || '').trim().slice(0, 64)
    || ('pay_' + crypto.randomBytes(10).toString('hex'));
  const forceStatic = Boolean(req.body?.forceStatic);

  if (!store.settings.enabled) {
    return res.json({ status: 'free', sessionId, unlockToken: mintUnlockToken(sessionId, styleType, 0, 'free') });
  }

  const amountPhp = getPriceForStyle(store, styleType);
  if (amountPhp <= 0) {
    const session = {
      sessionId,
      styleType,
      amountPhp: 0,
      gateway: 'free',
      gatewayRef: '',
      status: 'pending',
      createdAt: Date.now()
    };
    finalizePaidSession(store, session, 'free');
    store.sessions[sessionId] = session;
    await persistStore();
    return res.json({ status: 'paid', sessionId, amountPhp: 0, unlockToken: session.unlockToken });
  }

  const activeGateway = forceStatic ? 'static' : resolveActiveGateway(store.settings.gatewayMode);

  const session = {
    sessionId,
    styleType,
    amountPhp,
    gateway: activeGateway,
    gatewayRef: '',
    qrImageUrl: '',
    qrString: '',
    expiresAt: Date.now() + 30 * 60 * 1000,
    status: 'pending',
    createdAt: Date.now()
  };
  store.sessions[sessionId] = session;
  await persistStore();
  return res.json({
    sessionId,
    styleType,
    amountPhp,
    gateway: activeGateway,
    expiresAt: session.expiresAt,
    status: 'pending',
    staticQrData: store.settings.staticQrData || '',
    accountProvider: store.settings.accountProvider || 'GCash',
    accountName: store.settings.accountName || '',
    accountNumber: store.settings.accountNumber || '',
    paymentNote: store.settings.paymentNote || ''
  });
});

app.get('/api/pay/qrph/status/:sessionId', async (req, res) => {
  const store = loadStore();
  const sid = String(req.params.sessionId || '').trim();
  const session = store.sessions[sid];
  if (!session) {
    return res.status(404).json({ error: 'Payment session not found.' });
  }
  if (session.status === 'paid') {
    return res.json({
      sessionId: sid,
      status: 'paid',
      method: session.method,
      amountPhp: session.amountPhp,
      unlockToken: session.unlockToken
    });
  }
  if (session.expiresAt && Date.now() > session.expiresAt) {
    session.status = 'expired';
    await persistStore();
    return res.json({ sessionId: sid, status: 'expired' });
  }

  return res.json({ sessionId: sid, status: session.status || 'pending' });
});

// Staff PIN lockout: five wrong PINs in a row lock staff PIN checks for five minutes.
const staffVoucherGuard = { fails: 0, lockedUntil: 0 };
// Staff PIN check only (used by Reprint Last). Shares the staff-voucher lockout.
app.post('/api/pay/staff-check', async (req, res) => {
  const now = Date.now();
  if (staffVoucherGuard.lockedUntil > now) {
    return res.status(429).json({ error: 'Too many wrong PINs. Wait a few minutes and try again.' });
  }
  const store = loadStore();
  const pin = String(req.body?.pin || '').trim();
  if (!verifySecretHash(pin, store.staffPinHash)) {
    staffVoucherGuard.fails += 1;
    if (staffVoucherGuard.fails >= 5) {
      staffVoucherGuard.fails = 0;
      staffVoucherGuard.lockedUntil = now + 5 * 60 * 1000;
    }
    return res.status(403).json({ error: 'Incorrect Staff PIN.' });
  }
  staffVoucherGuard.fails = 0;
  return res.json({ ok: true });
});

app.post('/api/pay/staff-approve', async (req, res) => {
  const store = loadStore();
  const pin = String(req.body?.pin || '').trim();
  const sessionId = String(req.body?.sessionId || '').trim().slice(0, 64)
    || ('staff_' + crypto.randomBytes(8).toString('hex'));
  const styleType = req.body?.styleType === 'photo4r' ? 'photo4r' : 'thermal';

  if (!verifySecretHash(pin, store.staffPinHash)) {
    return res.status(403).json({ error: 'Incorrect Staff Override PIN.' });
  }

  let session = store.sessions[sessionId];
  if (!session) {
    session = {
      sessionId,
      styleType,
      amountPhp: getPriceForStyle(store, styleType),
      gateway: 'static',
      gatewayRef: '',
      status: 'pending',
      createdAt: Date.now()
    };
    store.sessions[sessionId] = session;
  }

  finalizePaidSession(store, session, 'staff_pin');
  await persistStore();
  return res.json({
    ok: true,
    sessionId,
    status: 'paid',
    method: 'staff_pin',
    amountPhp: session.amountPhp,
    unlockToken: session.unlockToken
  });
});

/* =========================================================
   CAMERA RECEIPT VERIFICATION (AI VISION + OFFLINE OCR)
   ========================================================= */

function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.trim().match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  return {
    mimeType: match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase(),
    data: match[2]
  };
}

async function analyzeReceiptWithGemini({ imagePart, expectedAmountPhp, accountProvider, accountName, accountNumber }) {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('AI Vision key is not configured on the server.');
    err.fallbackEligible = true;
    err.statusCode = 503;
    throw err;
  }

  const promptText = [
    'Inspect this photo of a Philippine e-wallet or bank transfer receipt shown on a phone screen (GCash, Maya, SeaBank, GoTyme, BPI, BDO, UnionBank, QRPh).',
    `Expected payment amount: PHP ${Number(expectedAmountPhp || 0).toFixed(2)}.`,
    accountProvider ? `Expected receiving bank/wallet: ${accountProvider}.` : '',
    accountName ? `Expected recipient name (may appear masked like MA**A S***S): ${accountName}.` : '',
    accountNumber ? `Expected recipient account/mobile (may appear partially masked): ${accountNumber}.` : '',
    'Extract exact facts strictly visible in the photo. Never invent a reference number or amount.',
    'Rules:',
    '- Set isPaymentReceipt=true ONLY if this is a payment/transfer confirmation screen (e.g. Successfully Sent, Express Send, Transfer Successful, Paid via QRPh).',
    '- Set status="completed" ONLY if the screen clearly shows payment succeeded/sent; otherwise "pending", "failed", or "unknown".',
    '- Return amountPhp as a number (e.g. 150 or 80).',
    '- Return referenceNo exactly as printed (e.g. "0024819392841", Ref No., Reference ID, Trace No.). Empty string if illegible.',
    '- Return recipientText as the recipient name/number visible on the receipt.',
    '- Return dateTimeText as the printed date & time string visible on the receipt.'
  ].filter(Boolean).join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        { inlineData: { mimeType: imagePart.mimeType, data: imagePart.data } },
        { text: promptText }
      ]
    },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isPaymentReceipt: { type: Type.BOOLEAN },
          status: { type: Type.STRING, description: 'completed, pending, failed, or unknown' },
          provider: { type: Type.STRING },
          amountPhp: { type: Type.NUMBER },
          referenceNo: { type: Type.STRING },
          recipientText: { type: Type.STRING },
          dateTimeText: { type: Type.STRING }
        },
        required: ['isPaymentReceipt', 'status', 'amountPhp', 'referenceNo']
      }
    }
  });

  const rawJson = (response.text || '{}').trim();
  return JSON.parse(rawJson);
}

app.post('/api/pay/verify-receipt-ai', async (req, res) => {
  const store = loadStore();
  if (store.settings.enabled && store.settings.cameraVerifyEnabled === false) {
    return res.status(403).json({ ok: false, error: 'Camera receipt verification is disabled in Admin.' });
  }
  if (store.settings.cameraVerifyMode === 'ocr') {
    return res.status(400).json({ ok: false, fallbackEligible: true, error: 'Server is set to Offline OCR mode.' });
  }

  const sessionId = String(req.body?.sessionId || '').trim();
  const session = store.sessions[sessionId];
  if (!session) {
    return res.status(404).json({ ok: false, error: 'Payment session expired. Tap Refresh QR and try again.' });
  }
  if (session.status === 'paid') {
    return res.json({
      ok: true,
      status: 'paid',
      method: session.method,
      unlockToken: session.unlockToken
    });
  }

  const imagePart = parseImageDataUrl(req.body?.imageDataUrl);
  if (!imagePart || imagePart.data.length > 3 * 1024 * 1024) {
    return res.status(400).json({ ok: false, error: 'Invalid camera snapshot image.' });
  }

  let claims;
  try {
    claims = await analyzeReceiptWithGemini({
      imagePart,
      expectedAmountPhp: session.amountPhp,
      accountProvider: store.settings.accountProvider,
      accountName: store.settings.accountName,
      accountNumber: store.settings.accountNumber
    });
  } catch (err) {
    const status = err?.statusCode || err?.status || 503;
    return res.status(status >= 400 && status < 600 ? status : 503).json({
      ok: false,
      fallbackEligible: true,
      error: err?.message || 'AI Vision service unavailable right now.'
    });
  }

  const verdict = validateReceiptClaims({
    store,
    session,
    accountName: store.settings.accountName,
    accountNumber: store.settings.accountNumber,
    claims
  });
  if (!verdict.ok) {
    // Allow OCR retry if image read by AI failed only due to missing ref/amount legibility
    const fallbackEligible = verdict.code === 'missing_ref' || verdict.code === 'missing_amount';
    return res.status(422).json({
      ok: false,
      fallbackEligible,
      code: verdict.code,
      error: verdict.reason
    });
  }

  session.gatewayRef = `${verdict.provider}:${verdict.referenceNo}`.slice(0, 64);
  markReceiptRefUsed(store, verdict.referenceNo, {
    amountPhp: session.amountPhp,
    method: 'qrph_cam_ai',
    sessionId: session.sessionId,
    provider: verdict.provider
  });
  const thumb = sanitizeReceiptThumb(req.body?.receiptThumb || '');
  finalizePaidSession(store, session, 'qrph_cam_ai', '', thumb);
  await persistStore();

  return res.json({
    ok: true,
    status: 'paid',
    method: 'qrph_cam_ai',
    provider: verdict.provider,
    referenceNo: verdict.referenceNo,
    amountPhp: session.amountPhp,
    unlockToken: session.unlockToken
  });
});

app.post('/api/pay/verify-receipt-ocr', async (req, res) => {
  const store = loadStore();
  if (store.settings.enabled && store.settings.cameraVerifyEnabled === false) {
    return res.status(403).json({ ok: false, error: 'Camera receipt verification is disabled in Admin.' });
  }
  if (store.settings.cameraVerifyMode === 'ai') {
    return res.status(400).json({ ok: false, error: 'Server is set to AI Vision mode only.' });
  }

  const sessionId = String(req.body?.sessionId || '').trim();
  const session = store.sessions[sessionId];
  if (!session) {
    return res.status(404).json({ ok: false, error: 'Payment session expired. Tap Refresh QR and try again.' });
  }
  if (session.status === 'paid') {
    return res.json({
      ok: true,
      status: 'paid',
      method: session.method,
      unlockToken: session.unlockToken
    });
  }

  const ocrText = String(req.body?.ocrText || '').trim().slice(0, 8000);
  if (!ocrText) {
    return res.status(422).json({
      ok: false,
      code: 'empty_ocr',
      error: 'Could not read any text from the receipt screen. Hold steady closer to the camera and try again.'
    });
  }

  const claims = parseReceiptTextOcr(ocrText, session.amountPhp);
  const verdict = validateReceiptClaims({
    store,
    session,
    accountName: store.settings.accountName,
    accountNumber: store.settings.accountNumber,
    claims
  });
  if (!verdict.ok) {
    return res.status(422).json({
      ok: false,
      code: verdict.code,
      error: verdict.reason
    });
  }

  session.gatewayRef = `${verdict.provider}:${verdict.referenceNo}`.slice(0, 64);
  markReceiptRefUsed(store, verdict.referenceNo, {
    amountPhp: session.amountPhp,
    method: 'qrph_cam_ocr',
    sessionId: session.sessionId,
    provider: verdict.provider
  });
  const thumb = sanitizeReceiptThumb(req.body?.receiptThumb || '');
  finalizePaidSession(store, session, 'qrph_cam_ocr', '', thumb);
  await persistStore();

  return res.json({
    ok: true,
    status: 'paid',
    method: 'qrph_cam_ocr',
    provider: verdict.provider,
    referenceNo: verdict.referenceNo,
    amountPhp: session.amountPhp,
    unlockToken: session.unlockToken
  });
});

app.post('/api/vouchers/redeem', async (req, res) => {
  const store = loadStore();
  if (store.settings.enabled && !store.settings.voucherEnabled) {
    return res.status(403).json({ error: 'Voucher redemption is currently disabled.' });
  }
  const code = normalizeVoucherCode(req.body?.code);
  const styleType = req.body?.styleType === 'photo4r' ? 'photo4r' : 'thermal';
  const sessionId = String(req.body?.sessionId || '').trim().slice(0, 64)
    || ('vch_' + crypto.randomBytes(8).toString('hex'));

  if (!code) {
    return res.status(400).json({ error: 'Please enter a voucher code.' });
  }

  const voucher = (store.vouchers || []).find(v => v.code === code);
  if (!voucher) {
    return res.status(404).json({ error: 'Voucher code not found. Please check and try again.' });
  }
  if (!voucher.active) {
    const msg = voucher.type === 'single' && voucher.uses >= 1
      ? 'This single-use voucher has already been redeemed.'
      : 'This voucher code is currently disabled.';
    return res.status(409).json({ error: msg });
  }

  if (voucher.type === 'single') {
    if (voucher.uses >= 1) {
      voucher.active = false;
      await persistStore();
      return res.status(409).json({ error: 'This single-use voucher has already been redeemed.' });
    }
    voucher.uses = 1;
    voucher.active = false;
  } else {
    const cap = Number(voucher.maxUses || 0);
    if (cap > 0 && voucher.uses >= cap) {
      voucher.active = false;
      await persistStore();
      return res.status(409).json({ error: 'This promo code has reached its redemption limit.' });
    }
    voucher.uses = (voucher.uses || 0) + 1;
    if (cap > 0 && voucher.uses >= cap) {
      voucher.active = false;
    }
  }
  voucher.lastUsedAt = Date.now();

  let session = store.sessions[sessionId];
  if (!session) {
    session = {
      sessionId,
      styleType,
      amountPhp: getPriceForStyle(store, styleType),
      gateway: 'voucher',
      gatewayRef: voucher.id,
      status: 'pending',
      createdAt: Date.now()
    };
    store.sessions[sessionId] = session;
  }

  finalizePaidSession(store, session, 'voucher', voucher.code);
  await persistStore();

  const remainingUses = voucher.type === 'single'
    ? 0
    : (voucher.maxUses > 0 ? Math.max(0, voucher.maxUses - voucher.uses) : null);

  return res.json({
    ok: true,
    sessionId,
    code: voucher.code,
    type: voucher.type,
    label: voucher.label || '',
    remainingUses,
    unlockToken: session.unlockToken
  });
});

app.post('/api/pay/verify-unlock', (req, res) => {
  const store = loadStore();
  if (!store.settings.enabled) {
    return res.json({ valid: true, mode: 'free' });
  }
  const token = String(req.body?.unlockToken || '').trim();
  const payload = verifyHmacToken(token);
  if (!payload || payload.role !== 'unlock') {
    return res.status(403).json({ valid: false, error: 'Payment verification required.' });
  }
  const session = store.sessions[payload.sessionId];
  if (session && session.unlockUsed) {
    return res.status(403).json({ valid: false, error: 'This payment pass has already been completed.' });
  }
  return res.json({
    valid: true,
    sessionId: payload.sessionId,
    styleType: payload.styleType,
    method: payload.method
  });
});

app.post('/api/pay/consume-unlock', async (req, res) => {
  const store = loadStore();
  const token = String(req.body?.unlockToken || '').trim();
  const payload = verifyHmacToken(token);
  if (!payload || payload.role !== 'unlock') {
    return res.json({ ok: true });
  }
  const session = store.sessions[payload.sessionId];
  if (session && !session.unlockUsed) {
    session.unlockUsed = true;
    await persistStore();
  }
  return res.json({ ok: true });
});

/* =========================================================
   WEBHOOK RECEIVER (PHONE NOTIFICATION AUTO-VERIFY)
   ========================================================= */

function matchAndUnlockNotifyPayment(store, { amountPhp, rawText, providerRef }) {
  const now = Date.now();
  const maxPendingAge = 30 * 60 * 1000;
  const candidates = Object.values(store.sessions || {})
    .filter(s => s && s.status === 'pending' && (!s.expiresAt || s.expiresAt > now)
      && (now - (s.createdAt || 0) <= maxPendingAge)
      && (s.gateway === 'notify' || s.gateway === 'static')
      && Math.abs(Number(s.amountPhp || 0) - amountPhp) < 0.01)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const session = candidates[0] || null;
  if (session) {
    if (providerRef) {
      session.gatewayRef = providerRef;
      markReceiptRefUsed(store, providerRef, {
        amountPhp: session.amountPhp,
        method: 'qrph_notify',
        sessionId: session.sessionId,
        provider: 'Notify'
      });
    }
    finalizePaidSession(store, session, 'qrph_notify');
  }
  store.lastNotifyAlert = {
    at: now,
    amountPhp,
    matched: Boolean(session),
    sessionId: session ? session.sessionId : '',
    rawPreview: String(rawText || '').slice(0, 140)
  };
  return session;
}

app.post('/api/pay/webhook/notify', async (req, res) => {
  const store = loadStore();
  const expectedSecret = String(store.notifyWebhookSecret || '').trim();
  const providedSecret = String(
    req.get('x-webhook-secret')
    || getBearerToken(req)
    || req.query?.secret
    || ''
  ).trim();

  if (!expectedSecret || !providedSecret) {
    return res.status(401).json({ error: 'Missing webhook secret.' });
  }
  const bufA = Buffer.from(providedSecret);
  const bufB = Buffer.from(expectedSecret);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return res.status(401).json({ error: 'Invalid webhook secret.' });
  }

  const parsed = parsePesoNotificationAmount(req.body);
  if (parsed.ignoredReason === 'outgoing_transfer') {
    return res.json({ ok: true, ignored: true, reason: 'Outgoing transfer alert ignored.' });
  }
  if (!parsed.amountPhp) {
    return res.status(400).json({ error: 'Could not detect a peso amount in notification payload.' });
  }

  const now = Date.now();
  // Prune dedupe cache cleanly
  const nextHashes = {};
  for (const [k, exp] of Object.entries(store.recentNotifyHashes || {})) {
    if (exp > now) nextHashes[k] = exp;
  }
  store.recentNotifyHashes = nextHashes;

  const refNo = extractNotificationRef(parsed.rawText);
  if (refNo) {
    const refKey = `ref:${refNo}`;
    if (store.recentNotifyHashes[refKey]) {
      return res.json({ ok: true, duplicate: true, matched: false, parsedAmount: parsed.amountPhp });
    }
    store.recentNotifyHashes[refKey] = now + 24 * 60 * 60 * 1000;
  } else {
    const textHash = crypto.createHash('sha256').update(`${parsed.amountPhp}:${parsed.rawText}`).digest('hex').slice(0, 20);
    const shortKey = `msg:${textHash}`;
    if (store.recentNotifyHashes[shortKey]) {
      return res.json({ ok: true, duplicate: true, matched: false, parsedAmount: parsed.amountPhp });
    }
    store.recentNotifyHashes[shortKey] = now + 15 * 1000; // ignore identical OS duplicate events within 15s
  }

  const matchedSession = matchAndUnlockNotifyPayment(store, {
    amountPhp: parsed.amountPhp,
    rawText: parsed.rawText,
    providerRef: refNo
  });
  await persistStore();

  return res.json({
    ok: true,
    matched: Boolean(matchedSession),
    parsedAmount: parsed.amountPhp,
    sessionId: matchedSession ? matchedSession.sessionId : ''
  });
});

/* =========================================================
   ADMIN PAYMENT & VOUCHER ENDPOINTS (AUTH REQUIRED)
   ========================================================= */

app.post('/api/pay/admin/auth', async (req, res) => {
  const store = loadStore();
  const rawPass = String(req.body?.password || '');
  const password = rawPass.trim();
  const lowerPass = password.toLowerCase();
  const envPass = (process.env.ADMIN_PANEL_PASS || '').trim();

  const isDefaultAdmin = lowerPass === 'admin';
  const matchesStored = verifySecretHash(password, store.adminPassHash) || verifySecretHash(rawPass, store.adminPassHash);
  const matchesEnv = Boolean(envPass && (
    (password.length === envPass.length && crypto.timingSafeEqual(Buffer.from(password), Buffer.from(envPass))) ||
    (rawPass.length === envPass.length && crypto.timingSafeEqual(Buffer.from(rawPass), Buffer.from(envPass)))
  ));

  const isAuthorized = isDefaultAdmin || matchesStored || matchesEnv;

  if (!isAuthorized) {
    return res.status(401).json({ error: 'Incorrect payment admin password. Default is "admin".' });
  }

  if (isDefaultAdmin && !matchesStored) {
    store.adminPassHash = hashSecret('admin');
    store.adminPassIsDefault = true;
    await persistStore();
  }

  const token = signHmacToken({
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000
  });
  return res.json({
    token,
    adminPassIsDefault: Boolean(store.adminPassIsDefault),
    staffPinIsDefault: Boolean(store.staffPinIsDefault)
  });
});

app.post('/api/pay/admin/password', requireAdminAuth, async (req, res) => {
  const nextPass = String(req.body?.newPassword || '').trim();
  if (!nextPass || nextPass.length < 3 || nextPass.length > 64) {
    return res.status(400).json({ error: 'Password must be 3 to 64 characters.' });
  }
  const store = loadStore();
  store.adminPassHash = hashSecret(nextPass);
  store.adminPassIsDefault = nextPass === 'admin';
  await persistStore();
  return res.json({ ok: true, adminPassIsDefault: store.adminPassIsDefault });
});

app.post('/api/pay/admin/staff-pin', requireAdminAuth, async (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (!/^[0-9]{4,8}$/.test(pin)) {
    return res.status(400).json({ error: 'Staff PIN must be 4 to 8 digits.' });
  }
  const store = loadStore();
  store.staffPinHash = hashSecret(pin);
  store.staffPinIsDefault = pin === '1234';
  await persistStore();
  return res.json({ ok: true, staffPinIsDefault: store.staffPinIsDefault });
});

app.get('/api/pay/admin/settings', requireAdminAuth, (_req, res) => {
  const store = loadStore();
  const caps = getCapabilities();
  res.json({
    settings: store.settings,
    capabilities: {
      geminiReady: caps.geminiReady,
      activeGateway: resolveActiveGateway(store.settings.gatewayMode)
    },
    notifyWebhookSecret: store.notifyWebhookSecret,
    lastNotifyAlert: store.lastNotifyAlert || null,
    staffPinIsDefault: Boolean(store.staffPinIsDefault),
    summary: computeLedgerSummary(store)
  });
});

app.post('/api/pay/admin/settings', requireAdminAuth, async (req, res) => {
  const store = loadStore();
  store.settings = sanitizeSettings(req.body || {}, store.settings);
  await persistStore();
  const caps = getCapabilities();
  res.json({
    ok: true,
    settings: store.settings,
    capabilities: {
      geminiReady: caps.geminiReady,
      activeGateway: resolveActiveGateway(store.settings.gatewayMode)
    },
    notifyWebhookSecret: store.notifyWebhookSecret,
    lastNotifyAlert: store.lastNotifyAlert || null
  });
});

app.post('/api/pay/admin/rotate-webhook-secret', requireAdminAuth, async (_req, res) => {
  const store = loadStore();
  store.notifyWebhookSecret = 'mt_' + crypto.randomBytes(14).toString('hex');
  await persistStore();
  res.json({ ok: true, notifyWebhookSecret: store.notifyWebhookSecret });
});

app.post('/api/pay/admin/test-notify', requireAdminAuth, async (req, res) => {
  const store = loadStore();
  const parsed = parsePesoNotificationAmount(req.body);
  const amountPhp = parsed.amountPhp || Number(store.settings.pricePhoto4r || 150);
  const matched = matchAndUnlockNotifyPayment(store, {
    amountPhp,
    rawText: parsed.rawText || `Test incoming GCash payment PHP ${amountPhp.toFixed(2)}`,
    providerRef: 'TEST-NOTIFY'
  });
  await persistStore();
  res.json({
    ok: true,
    matched: Boolean(matched),
    amountPhp,
    sessionId: matched ? matched.sessionId : '',
    lastNotifyAlert: store.lastNotifyAlert
  });
});

app.get('/api/vouchers', requireAdminAuth, (_req, res) => {
  const store = loadStore();
  res.json({ vouchers: store.vouchers || [] });
});

app.post('/api/vouchers/batch', requireAdminAuth, async (req, res) => {
  const store = loadStore();
  const type = req.body?.type === 'reusable' ? 'reusable' : 'single';
  const count = type === 'single' ? Math.min(100, Math.max(1, parseInt(req.body?.count, 10) || 1)) : 1;
  const label = String(req.body?.label || '').trim().slice(0, 60);
  const existingCodes = new Set((store.vouchers || []).map(v => v.code));
  const created = [];

  if (type === 'reusable') {
    const suppliedCode = String(req.body?.code || '').trim();
    if (suppliedCode && !/^\d{6}$/.test(suppliedCode)) {
      return res.status(400).json({ error: 'Promo codes must contain exactly 6 digits.' });
    }
    const customCode = suppliedCode ? normalizeVoucherCode(suppliedCode) : generateVoucherCode();
    if (existingCodes.has(customCode)) {
      return res.status(409).json({ error: `Code "${customCode}" already exists.` });
    }
    const maxUsesRaw = parseInt(req.body?.maxUses, 10);
    const maxUses = Number.isFinite(maxUsesRaw) && maxUsesRaw > 0 ? Math.min(100000, maxUsesRaw) : 0; // 0 = unlimited
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(10).toString('hex'),
      code: customCode,
      type: 'reusable',
      label: label || 'Event Promo',
      maxUses,
      uses: 0,
      active: true,
      createdAt: Date.now(),
      lastUsedAt: null
    };
    store.vouchers.unshift(entry);
    created.push(entry);
  } else {
    const prefix = req.body?.prefix || 'SNAP';
    const suppliedSingle = count === 1 ? String(req.body?.code || '').trim() : '';
    if (suppliedSingle && !/^\d{6}$/.test(suppliedSingle)) {
      return res.status(400).json({ error: 'Voucher codes must contain exactly 6 digits.' });
    }
    const customSingle = suppliedSingle ? normalizeVoucherCode(suppliedSingle) : '';
    for (let i = 0; i < count; i++) {
      let code = customSingle && i === 0 ? customSingle : generateVoucherCode(prefix);
      let guard = 0;
      while (existingCodes.has(code) && guard < 15) {
        code = generateVoucherCode(prefix);
        guard++;
      }
      if (existingCodes.has(code)) {
        return res.status(409).json({ error: `Code "${code}" already exists.` });
      }
      existingCodes.add(code);
      const entry = {
        id: crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(10).toString('hex'),
        code,
        type: 'single',
        label: label || 'Single-Use Pass',
        maxUses: 1,
        uses: 0,
        active: true,
        createdAt: Date.now(),
        lastUsedAt: null
      };
      store.vouchers.unshift(entry);
      created.push(entry);
    }
  }

  await persistStore();
  res.json({ ok: true, created, vouchers: store.vouchers });
});

app.patch('/api/vouchers/:id', requireAdminAuth, async (req, res) => {
  const store = loadStore();
  const voucher = (store.vouchers || []).find(v => v.id === req.params.id);
  if (!voucher) return res.status(404).json({ error: 'Voucher not found.' });

  if (typeof req.body?.active === 'boolean') {
    if (voucher.type === 'single' && voucher.uses >= 1 && req.body.active) {
      return res.status(409).json({ error: 'Single-use vouchers that were already redeemed cannot be re-enabled.' });
    }
    voucher.active = req.body.active;
  }
  await persistStore();
  res.json({ ok: true, voucher });
});

app.delete('/api/vouchers/:id', requireAdminAuth, async (req, res) => {
  const store = loadStore();
  const before = (store.vouchers || []).length;
  store.vouchers = (store.vouchers || []).filter(v => v.id !== req.params.id);
  if (store.vouchers.length === before) {
    return res.status(404).json({ error: 'Voucher not found.' });
  }
  await persistStore();
  res.json({ ok: true, vouchers: store.vouchers });
});

app.get('/api/pay/admin/ledger', requireAdminAuth, (_req, res) => {
  const store = loadStore();
  res.json({
    summary: computeLedgerSummary(store),
    transactions: (store.transactions || []).slice(0, 100)
  });
});

app.post('/api/pay/admin/ledger/reset', requireAdminAuth, async (_req, res) => {
  const store = loadStore();
  store.transactions = [];
  await persistStore();
  res.json({ ok: true, summary: computeLedgerSummary(store), transactions: [] });
});

/* =========================================================
   AI LAYOUT IMPORT & PHOTO SLOT DETECTION (GEMINI INTERACTIONS API)
   ========================================================= */

function sanitizeLayoutSlotDetection(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const x = Math.max(0, Math.min(0.98, Number(raw.x)));
  const y = Math.max(0, Math.min(0.98, Number(raw.y)));
  const w = Math.max(0.02, Math.min(1 - x, Number(raw.w)));
  const h = Math.max(0.02, Math.min(1 - y, Number(raw.h)));
  if (![x, y, w, h].every(Number.isFinite)) return null;
  const allowedShapes = new Set(['rect', 'square', 'circle', 'oval', 'arch', 'custom']);
  const shape = allowedShapes.has(String(raw.shape || '').toLowerCase())
    ? String(raw.shape).toLowerCase()
    : 'rect';
  let rotationDeg = Number(raw.rotationDeg);
  if (!Number.isFinite(rotationDeg)) rotationDeg = 0;
  rotationDeg = Math.max(-180, Math.min(180, Math.round(rotationDeg * 10) / 10));
  let cornerRadiusPct = Number(raw.cornerRadiusPct);
  if (!Number.isFinite(cornerRadiusPct)) cornerRadiusPct = 0;
  cornerRadiusPct = Math.max(0, Math.min(0.5, cornerRadiusPct));
  let confidence = Number(raw.confidence);
  if (!Number.isFinite(confidence)) confidence = 0.75;
  confidence = Math.max(0, Math.min(1, confidence));
  return {
    x,
    y,
    w,
    h,
    shape,
    rotationDeg,
    cornerRadiusPct,
    confidence,
    uncertain: Boolean(raw.uncertain) || confidence < 0.75,
    reason: String(raw.reason || '').trim().slice(0, 140)
  };
}

app.post('/api/layout/detect-slots', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      ok: false,
      fallbackEligible: true,
      code: 'no_api_key',
      error: 'AI Vision is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.'
    });
  }

  const imagePart = parseImageDataUrl(req.body?.imageDataUrl);
  if (!imagePart || imagePart.data.length > 8 * 1024 * 1024) {
    return res.status(400).json({ ok: false, error: 'Invalid or oversized layout image.' });
  }

  const srcW = Math.max(1, parseInt(req.body?.width, 10) || 1200);
  const srcH = Math.max(1, parseInt(req.body?.height, 10) || 1800);
  const hasTransparency = Boolean(req.body?.hasTransparency);
  const rawCv = Array.isArray(req.body?.cvCandidates) ? req.body.cvCandidates.slice(0, 24) : [];
  const cvSummary = rawCv.map((c, idx) => ({
    idx: idx + 1,
    x: Math.round((Number(c.x) || 0) * 1000) / 1000,
    y: Math.round((Number(c.y) || 0) * 1000) / 1000,
    w: Math.round((Number(c.w) || 0) * 1000) / 1000,
    h: Math.round((Number(c.h) || 0) * 1000) / 1000,
    shape: String(c.shape || 'rect'),
    rot: Math.round((Number(c.rotationDeg) || 0) * 10) / 10
  }));

  const systemInstruction = [
    'You are an expert computer vision analyst for photobooth print templates (4x6 cards, 2x6 photo strips, and 58mm/80mm thermal receipts).',
    'Your job is to locate every true PHOTO PLACEHOLDER / PHOTO OPENING where guest camera photos should be placed.',
    'STRICT EXCLUSION RULES:',
    '- Ignore outer page borders, decorative lines, ribbons, stickers, QR codes, barcodes, logos, date/event text banners, blank header/footer bars, and small icons.',
    '- Do NOT mistake text boxes, decorative callout boxes, or nested double-border trim lines for photo slots.',
    'COORDINATE CONVENTION:',
    '- All coordinates are normalized [0.0 .. 1.0] relative to the full uploaded image width and height.',
    '- Return (x, y, w, h) for the UNROTATED bounding box centered at (x + w/2, y + h/2), plus rotationDeg (clockwise degrees) when a photo frame is tilted (like rotated polaroids).',
    '- Detect openings regardless of fill color: solid white frames, black/dark placeholders, pastel/colored boxes, sample/demo photos inside frames, or transparent cutout holes.',
    '- Set shape to one of: rect, square, circle, oval, arch, custom.',
    '- Set uncertain=true when a boundary is low-contrast, partially occluded, ambiguous, or possibly decorative.'
  ].join('\n');

  const promptText = [
    `Analyze this ready-made photobooth layout design (${srcW}x${srcH} px, hasTransparency=${hasTransparency}).`,
    cvSummary.length
      ? `Pre-computed pixel CV candidate regions (for cross-checking boundaries — verify, refine, merge/reject false decorative boxes, and add any photo frames CV missed): ${JSON.stringify(cvSummary)}`
      : 'Locate all true photo openings directly from the image.',
    'Return detectedFormat ("4x6", "4x6l", "2x6", or "receipt"), hasTransparentSlots, notes, and the sorted list of photo slots.'
  ].join('\n');

  const responseSchema = {
    type: 'object',
    properties: {
      detectedFormat: { type: 'string', description: 'One of: 4x6, 4x6l, 2x6, receipt' },
      hasTransparentSlots: { type: 'boolean' },
      notes: { type: 'string' },
      slots: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            x: { type: 'number', description: 'Left normalized 0..1' },
            y: { type: 'number', description: 'Top normalized 0..1' },
            w: { type: 'number', description: 'Width normalized 0..1' },
            h: { type: 'number', description: 'Height normalized 0..1' },
            shape: { type: 'string', description: 'rect, square, circle, oval, arch, or custom' },
            rotationDeg: { type: 'number', description: 'Clockwise rotation in degrees (-180..180)' },
            cornerRadiusPct: { type: 'number', description: 'Corner radius as fraction of min(w,h), 0..0.5' },
            confidence: { type: 'number', description: '0..1 confidence score' },
            uncertain: { type: 'boolean' },
            reason: { type: 'string' }
          },
          required: ['x', 'y', 'w', 'h', 'shape', 'rotationDeg', 'confidence', 'uncertain']
        }
      }
    },
    required: ['detectedFormat', 'slots']
  };

  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        input: [
          { type: 'image', mime_type: imagePart.mimeType, data: imagePart.data },
          { type: 'text', text: promptText }
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: responseSchema
        }
      });

      const rawText = (interaction.output_text || '').trim();
      const parsed = JSON.parse(rawText || '{}');
      const slots = (Array.isArray(parsed.slots) ? parsed.slots : [])
        .map(sanitizeLayoutSlotDetection)
        .filter(Boolean);

      return res.json({
        ok: true,
        engine: 'gemini-4-hydrogen',
        detectedFormat: ['4x6', '4x6l', '2x6', 'receipt'].includes(parsed.detectedFormat) ? parsed.detectedFormat : '',
        hasTransparentSlots: Boolean(parsed.hasTransparentSlots),
        notes: String(parsed.notes || '').slice(0, 220),
        slots
      });
    } catch (err) {
      lastErr = err;
      const status = err?.status || err?.statusCode || 500;
      if (attempt === 0 && (status === 429 || status >= 500)) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      break;
    }
  }

  const errStatus = lastErr?.status || lastErr?.statusCode || 502;
  return res.status(errStatus >= 400 && errStatus < 600 ? errStatus : 502).json({
    ok: false,
    fallbackEligible: true,
    error: lastErr?.message || 'AI Vision slot detection request failed.'
  });
});

/* =========================================================
   STATIC KIOSK APP & LOCAL OCR / PDF WORKER ASSETS
   ========================================================= */

app.use('/vendor/tesseract', express.static(path.join(__dirname, 'node_modules/tesseract.js/dist')));
app.use('/vendor/tesseract-core', express.static(path.join(__dirname, 'node_modules/tesseract.js-core')));
app.use('/vendor/pdfjs', express.static(path.join(__dirname, 'node_modules/pdfjs-dist/legacy/build')));
app.use('/vendor/pdfjs/cmaps', express.static(path.join(__dirname, 'node_modules/pdfjs-dist/cmaps')));
app.use('/vendor/pdfjs/standard_fonts', express.static(path.join(__dirname, 'node_modules/pdfjs-dist/standard_fonts')));
app.use(express.static(staticDir, {
  setHeaders(res, filePath) {
    if (/\.(html|js|css|json)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

app.get('*', (_req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Memory Tab web server listening on http://${HOST}:${PORT}`);
});