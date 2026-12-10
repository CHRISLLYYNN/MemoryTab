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

// Capture raw body for PayMongo webhook HMAC verification
app.use(express.json({
  limit: '3mb',
  verify: (req, _res, buf) => {
    req.rawBody = buf.toString('utf8');
  }
}));

// Initialize store once on boot
loadStore();

/* =========================================================
   GATEWAY CAPABILITIES & AUTH HELPERS
   ========================================================= */

function getCapabilities() {
  const paymongoReady = Boolean((process.env.PAYMONGO_SECRET_KEY || '').trim());
  const xenditReady = Boolean((process.env.XENDIT_SECRET_KEY || '').trim());
  const geminiReady = Boolean((process.env.GEMINI_API_KEY || '').trim());
  return { paymongoReady, xenditReady, geminiReady };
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
  const { paymongoReady, xenditReady } = getCapabilities();
  if (preferredMode === 'static') return 'static';
  if (preferredMode === 'notify') return 'notify';
  if (preferredMode === 'paymongo') return paymongoReady ? 'paymongo' : 'notify';
  if (preferredMode === 'xendit') return xenditReady ? 'xendit' : 'notify';
  if (paymongoReady) return 'paymongo';
  if (xenditReady) return 'xendit';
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

/* =========================================================
   PAYMONGO & XENDIT QRPH HELPERS (SERVER-SIDE ONLY)
   ========================================================= */

function basicAuthHeader(secretKey) {
  return 'Basic ' + Buffer.from(`${secretKey}:`).toString('base64');
}

async function createPayMongoQrph({ amountPhp, styleType, sessionId }) {
  const secretKey = (process.env.PAYMONGO_SECRET_KEY || '').trim();
  if (!secretKey) throw new Error('PayMongo secret key is not configured on the server.');
  const centavos = Math.round(Number(amountPhp) * 100);
  if (centavos < 2000) {
    throw new Error('PayMongo QRPh requires a minimum charge of ₱20.00.');
  }
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: basicAuthHeader(secretKey)
  };

  // 1. Create QRPh PaymentMethod
  const pmRes = await fetch('https://api.paymongo.com/v1/payment_methods', {
    method: 'POST',
    headers,
    body: JSON.stringify({ data: { attributes: { type: 'qrph' } } })
  });
  const pmJson = await pmRes.json();
  if (!pmRes.ok || !pmJson?.data?.id) {
    const detail = pmJson?.errors?.[0]?.detail || 'Failed to create PayMongo QRPh method.';
    throw new Error(detail);
  }
  const pmId = pmJson.data.id;

  // 2. Create PaymentIntent
  const desc = styleType === 'photo4r' ? 'Memory Tab 4R Photo Print' : 'Memory Tab Receipt Strip';
  const piRes = await fetch('https://api.paymongo.com/v1/payment_intents', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      data: {
        attributes: {
          amount: centavos,
          payment_method_allowed: ['qrph'],
          currency: 'PHP',
          capture_type: 'automatic',
          description: desc,
          metadata: { sessionId, styleType }
        }
      }
    })
  });
  const piJson = await piRes.json();
  if (!piRes.ok || !piJson?.data?.id) {
    const detail = piJson?.errors?.[0]?.detail || 'Failed to create PayMongo PaymentIntent.';
    throw new Error(detail);
  }
  const intentId = piJson.data.id;

  // 3. Attach PaymentMethod to Intent
  const attachRes = await fetch(`https://api.paymongo.com/v1/payment_intents/${encodeURIComponent(intentId)}/attach`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ data: { attributes: { payment_method: pmId } } })
  });
  const attachJson = await attachRes.json();
  if (!attachRes.ok) {
    const detail = attachJson?.errors?.[0]?.detail || 'Failed to generate PayMongo QRPh code.';
    throw new Error(detail);
  }

  const code = attachJson?.data?.attributes?.next_action?.code || {};
  const imageUrl = code.image_url || '';
  if (!imageUrl) {
    throw new Error('PayMongo did not return a QRPh image.');
  }

  return {
    gateway: 'paymongo',
    gatewayRef: intentId,
    qrImageUrl: imageUrl,
    qrString: '',
    expiresAt: Date.now() + 25 * 60 * 1000
  };
}

async function checkPayMongoStatus(intentId) {
  const secretKey = (process.env.PAYMONGO_SECRET_KEY || '').trim();
  if (!secretKey || !intentId) return 'pending';
  const res = await fetch(`https://api.paymongo.com/v1/payment_intents/${encodeURIComponent(intentId)}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: basicAuthHeader(secretKey)
    }
  });
  if (!res.ok) return 'pending';
  const json = await res.json();
  const status = json?.data?.attributes?.status;
  if (status === 'succeeded') return 'paid';
  if (status === 'awaiting_payment_method' || status === 'cancelled') return 'failed';
  return 'pending';
}

async function createXenditQrph({ amountPhp, sessionId }) {
  const secretKey = (process.env.XENDIT_SECRET_KEY || '').trim();
  if (!secretKey) throw new Error('Xendit secret key is not configured on the server.');
  const amount = Math.round(Number(amountPhp) * 100) / 100;
  if (amount < 1) {
    throw new Error('Xendit QRPh requires an amount of at least ₱1.00.');
  }
  const expiresIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const res = await fetch('https://api.xendit.co/qr_codes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-version': '2022-07-31',
      Authorization: basicAuthHeader(secretKey)
    },
    body: JSON.stringify({
      reference_id: sessionId,
      type: 'DYNAMIC',
      currency: 'PHP',
      amount,
      channel_code: 'QRPH',
      expires_at: expiresIso
    })
  });
  const json = await res.json();
  if (!res.ok || !json?.qr_string) {
    const detail = json?.message || 'Failed to generate Xendit QRPh code.';
    throw new Error(detail);
  }
  return {
    gateway: 'xendit',
    gatewayRef: json.id || sessionId,
    qrImageUrl: '',
    qrString: json.qr_string,
    expiresAt: json.expires_at ? new Date(json.expires_at).getTime() : (Date.now() + 15 * 60 * 1000)
  };
}

async function checkXenditStatus(gatewayRef) {
  const secretKey = (process.env.XENDIT_SECRET_KEY || '').trim();
  if (!secretKey || !gatewayRef) return 'pending';
  const res = await fetch(`https://api.xendit.co/qr_codes/${encodeURIComponent(gatewayRef)}`, {
    method: 'GET',
    headers: {
      'api-version': '2022-07-31',
      Authorization: basicAuthHeader(secretKey)
    }
  });
  if (!res.ok) return 'pending';
  const json = await res.json();
  const st = String(json?.status || '').toUpperCase();
  if (st === 'SUCCEEDED' || st === 'COMPLETED' || st === 'PAID') return 'paid';
  if (st === 'INACTIVE' || st === 'EXPIRED') return 'expired';
  return 'pending';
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
    paymongoReady: caps.paymongoReady,
    xenditReady: caps.xenditReady,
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
    paymongoReady: caps.paymongoReady,
    xenditReady: caps.xenditReady,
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

  if (activeGateway === 'static' || activeGateway === 'notify') {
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
  }

  try {
    const created = activeGateway === 'paymongo'
      ? await createPayMongoQrph({ amountPhp, styleType, sessionId })
      : await createXenditQrph({ amountPhp, sessionId });

    const session = {
      sessionId,
      styleType,
      amountPhp,
      gateway: created.gateway,
      gatewayRef: created.gatewayRef,
      qrImageUrl: created.qrImageUrl,
      qrString: created.qrString,
      expiresAt: created.expiresAt,
      status: 'pending',
      createdAt: Date.now()
    };
    store.sessions[sessionId] = session;
    await persistStore();
    return res.json({
      sessionId,
      styleType,
      amountPhp,
      gateway: session.gateway,
      status: 'pending',
      qrImageUrl: session.qrImageUrl,
      qrString: session.qrString,
      expiresAt: session.expiresAt
    });
  } catch (err) {
    // Provide clean fallback metadata when live gateway call fails
    const session = {
      sessionId,
      styleType,
      amountPhp,
      gateway: 'static',
      gatewayRef: '',
      expiresAt: Date.now() + 30 * 60 * 1000,
      status: 'pending',
      createdAt: Date.now()
    };
    store.sessions[sessionId] = session;
    await persistStore();
    return res.status(200).json({
      sessionId,
      styleType,
      amountPhp,
      gateway: 'static',
      fallbackFrom: activeGateway,
      gatewayError: err.message || 'Gateway unavailable; switched to static QR.',
      status: 'pending',
      staticQrData: store.settings.staticQrData || '',
      accountProvider: store.settings.accountProvider || 'GCash',
      accountName: store.settings.accountName || '',
      accountNumber: store.settings.accountNumber || '',
      paymentNote: store.settings.paymentNote || ''
    });
  }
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

  if (session.gateway === 'paymongo' && session.gatewayRef) {
    const liveStatus = await checkPayMongoStatus(session.gatewayRef);
    if (liveStatus === 'paid') {
      finalizePaidSession(store, session, 'qrph_paymongo');
      await persistStore();
      return res.json({
        sessionId: sid,
        status: 'paid',
        method: session.method,
        amountPhp: session.amountPhp,
        unlockToken: session.unlockToken
      });
    }
    if (liveStatus === 'failed') {
      session.status = 'failed';
      await persistStore();
      return res.json({ sessionId: sid, status: 'failed' });
    }
  } else if (session.gateway === 'xendit' && session.gatewayRef) {
    const liveStatus = await checkXenditStatus(session.gatewayRef);
    if (liveStatus === 'paid') {
      finalizePaidSession(store, session, 'qrph_xendit');
      await persistStore();
      return res.json({
        sessionId: sid,
        status: 'paid',
        method: session.method,
        amountPhp: session.amountPhp,
        unlockToken: session.unlockToken
      });
    }
    if (liveStatus === 'expired') {
      session.status = 'expired';
      await persistStore();
      return res.json({ sessionId: sid, status: 'expired' });
    }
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
   WEBHOOK RECEIVERS (PAYMONGO & XENDIT)
   ========================================================= */

app.post('/api/pay/webhook/paymongo', async (req, res) => {
  const webhookSecret = (process.env.PAYMONGO_WEBHOOK_SECRET || '').trim();
  if (webhookSecret) {
    const sigHeader = req.get('paymongo-signature') || '';
    const parts = {};
    sigHeader.split(',').forEach(part => {
      const [k, v] = part.split('=');
      if (k && v) parts[k.trim()] = v.trim();
    });
    const ts = parts.t;
    const isTest = (process.env.PAYMONGO_SECRET_KEY || '').startsWith('sk_test_');
    const candidateSig = isTest ? (parts.te || parts.li) : (parts.li || parts.te);
    if (!ts || !candidateSig) {
      return res.status(401).json({ error: 'Invalid PayMongo signature header.' });
    }
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${ts}.${req.rawBody || ''}`)
      .digest('hex');
    const bufA = Buffer.from(candidateSig);
    const bufB = Buffer.from(expected);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return res.status(401).json({ error: 'PayMongo signature mismatch.' });
    }
  }

  const eventType = req.body?.data?.attributes?.type || '';
  const dataObj = req.body?.data?.attributes?.data || {};
  const intentId = dataObj?.attributes?.payment_intent_id || dataObj?.id || '';
  if ((eventType === 'payment.paid' || eventType === 'payment_intent.succeeded') && intentId) {
    const store = loadStore();
    const session = Object.values(store.sessions || {}).find(s => s.gatewayRef === intentId);
    if (session && session.status !== 'paid') {
      finalizePaidSession(store, session, 'qrph_paymongo');
      await persistStore();
    }
  }
  return res.json({ received: true });
});

app.post('/api/pay/webhook/xendit', async (req, res) => {
  const expectedToken = (process.env.XENDIT_CALLBACK_TOKEN || '').trim();
  if (expectedToken) {
    const incoming = req.get('x-callback-token') || '';
    const bufA = Buffer.from(incoming);
    const bufB = Buffer.from(expectedToken);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return res.status(401).json({ error: 'Invalid Xendit callback token.' });
    }
  }

  const body = req.body || {};
  const status = String(body.status || body.data?.status || '').toUpperCase();
  const refId = body.reference_id || body.data?.reference_id || '';
  const qrId = body.qr_id || body.id || body.data?.id || '';
  if (status === 'SUCCEEDED' || status === 'COMPLETED' || status === 'PAID') {
    const store = loadStore();
    const session = Object.values(store.sessions || {}).find(
      s => (refId && s.sessionId === refId) || (qrId && s.gatewayRef === qrId)
    );
    if (session && session.status !== 'paid') {
      finalizePaidSession(store, session, 'qrph_xendit');
      await persistStore();
    }
  }
  return res.json({ received: true });
});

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
      paymongoReady: caps.paymongoReady,
      xenditReady: caps.xenditReady,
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
      paymongoReady: caps.paymongoReady,
      xenditReady: caps.xenditReady,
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
   STATIC KIOSK APP & LOCAL OCR WORKER ASSETS
   ========================================================= */

app.use('/vendor/tesseract', express.static(path.join(__dirname, 'node_modules/tesseract.js/dist')));
app.use('/vendor/tesseract-core', express.static(path.join(__dirname, 'node_modules/tesseract.js-core')));
app.use(express.static(staticDir));

app.get('*', (_req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Memory Tab web server listening on http://${HOST}:${PORT}`);
});