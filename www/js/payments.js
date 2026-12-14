/* =========================================================
   QRPH PAYMENT GATE, VOUCHER MANAGER & RECEIVING ACCOUNT
   ========================================================= */

let payPublicConfig = {
  enabled: false,
  pricePhoto4r: 150,
  priceReceipt: 80,
  qrphEnabled: true,
  voucherEnabled: true,
  gatewayMode: 'auto',
  activeGateway: 'static',
  paymongoReady: false,
  xenditReady: false,
  geminiReady: false,
  cameraVerifyEnabled: true,
  cameraVerifyMode: 'both',
  accountProvider: 'GCash',
  accountName: '',
  accountNumber: '',
  paymentNote: 'Scan with GCash, Maya, or any QRPh bank app to pay.',
  hasStaticQr: false,
  staticQrData: ''
};

let paySessionState = {
  sessionId: '',
  styleType: 'thermal',
  amountPhp: 0,
  gateway: 'static',
  expiresAt: 0,
  unlockToken: '',
  unlockStyle: ''
};

let payPollTimer = null;
let payExpiryTimer = null;
let payAdminToken = '';
let payAdminVouchers = [];
let payAdminTransactions = [];
let payAdminSummary = null;
let payVoucherFilter = 'all';
const LOCAL_VOUCHERS_KEY = 'memorytab_local_vouchers_v1';
const LOCAL_STAFF_PIN_KEY = 'memorytab_local_staff_pin_sha256';
async function hashLocalStaffPin(pin) {
  if (!window.crypto || !window.crypto.subtle) throw new Error('Secure PIN storage is unavailable in this app build. Please update the app.');
  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(pin)));
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function verifyLocalStaffPin(pin) {
  let saved = '';
  try { saved = localStorage.getItem(LOCAL_STAFF_PIN_KEY) || ''; } catch {}
  if (!saved) saved = await hashLocalStaffPin('1234');
  return saved === await hashLocalStaffPin(pin);
}

function loadLocalVouchers() {
  try { const v = JSON.parse(localStorage.getItem(LOCAL_VOUCHERS_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function saveLocalVouchers() {
  try { localStorage.setItem(LOCAL_VOUCHERS_KEY, JSON.stringify(payAdminVouchers)); return true; }
  catch { if (typeof showToast === 'function') showToast('Could not save vouchers on this device. Storage may be full.'); return false; }
}
function makeLocalVoucherCode() {
  let code = '';
  for (let i = 0; i < 6; i++) code += Math.floor(Math.random() * 10);
  return code;
}
function createLocalSingleVouchers(prefix, count, label, customCode) {
  const existing = new Set(payAdminVouchers.map(v => String(v.code || '').toUpperCase()));
  if (customCode && count !== 1) throw new Error('Custom Code can only be used when Quantity is 1.');
  const created = [];
  for (let i = 0; i < count; i++) {
    const code = (i === 0 && customCode ? customCode : makeLocalVoucherCode()).replace(/\s+/g, '');
    if (!/^\d{6}$/.test(code)) throw new Error('Voucher codes must contain exactly 6 digits.');
    if (existing.has(code)) throw new Error('Voucher code already exists: ' + code);
    existing.add(code);
    created.push({ id: 'local_' + Date.now().toString(36) + '_' + i + '_' + Math.random().toString(36).slice(2, 7), code, type: 'single', label, uses: 0, maxUses: 1, active: true, createdAt: Date.now(), localOnly: true });
  }
  payAdminVouchers = created.concat(payAdminVouchers);
  return created;
}
function createLocalReusableVoucher(codeInput, maxUses, label) {
  const code = String(codeInput || '').trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(code)) throw new Error('Promo codes must contain exactly 6 digits.');
  if (payAdminVouchers.some(v => String(v.code).toUpperCase() === code)) throw new Error('That voucher code already exists.');
  const voucher = { id: 'local_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8), code, type: 'reusable', label, uses: 0, maxUses: Math.max(0, Number(maxUses) || 0), active: true, createdAt: Date.now(), localOnly: true };
  payAdminVouchers.unshift(voucher); return voucher;
}
function redeemLocalVoucher(code) {
  const v = payAdminVouchers.find(x => String(x.code || '').toUpperCase() === String(code || '').toUpperCase());
  if (!v) return { ok: false, error: 'Voucher code not found. Please check and try again.' };
  if (!v.active) return { ok: false, error: v.type === 'single' && v.uses >= 1 ? 'This single-use voucher has already been redeemed.' : 'This voucher code is currently disabled.' };
  if (v.type === 'single') { if ((v.uses || 0) >= 1) return { ok: false, error: 'This single-use voucher has already been redeemed.' }; v.uses = 1; v.active = false; }
  else { if (v.maxUses > 0 && (v.uses || 0) >= v.maxUses) { v.active = false; saveLocalVouchers(); return { ok: false, error: 'This promo code has reached its redemption limit.' }; } v.uses = (v.uses || 0) + 1; if (v.maxUses > 0 && v.uses >= v.maxUses) v.active = false; }
  v.lastUsedAt = Date.now(); saveLocalVouchers(); return { ok: true, label: v.label || '', unlockToken: 'local-voucher-' + v.id };
}


function formatPhp(amount) {
  const n = Number(amount) || 0;
  return '₱' + n.toLocaleString('en-PH', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
}

function isPaymentGateActive() {
  return !!(payPublicConfig.enabled || config.paymentEnabled);
}

function currentStylePrice(mode) {
  const styleType = (mode || (typeof isPhoto4RMode === 'function' && isPhoto4RMode() ? 'photo4r' : 'thermal'));
  if (styleType === 'photo4r') {
    const val = Number(payPublicConfig.pricePhoto4r);
    return Number.isFinite(val) ? val : Number(config.paymentPricePhoto4r || 150);
  }
  const val = Number(payPublicConfig.priceReceipt);
  return Number.isFinite(val) ? val : Number(config.paymentPriceReceipt || 80);
}

function updatePaymentStepperVisibility() {
  const payStep = document.getElementById('stepper-pay');
  const active = isPaymentGateActive();
  if (payStep) payStep.hidden = !active;
  const steps = Array.from(document.querySelectorAll('#stepper .step')).filter(el => !el.hidden);
  steps.forEach((el, idx) => {
    const numSpan = el.querySelector('span');
    if (numSpan) numSpan.textContent = String(idx + 1);
  });
}

function clearPaymentTimers() {
  if (payPollTimer) { clearInterval(payPollTimer); payPollTimer = null; }
  if (payExpiryTimer) { clearInterval(payExpiryTimer); payExpiryTimer = null; }
  if (typeof closeReceiptCameraModal === 'function') {
    closeReceiptCameraModal();
  }
  if (typeof closeVoucherScanner === 'function') {
    closeVoucherScanner();
  }
  if (typeof closeStaffPinModal === 'function') {
    closeStaffPinModal();
  }
}

function resetPaymentSession() {
  clearPaymentTimers();
  paySessionState = {
    sessionId: '',
    styleType: 'thermal',
    amountPhp: 0,
    gateway: 'static',
    expiresAt: 0,
    unlockToken: '',
    unlockStyle: ''
  };
}

function hasValidPaymentUnlockForStyle(styleType) {
  if (!isPaymentGateActive()) return true;
  if (currentStylePrice(styleType) <= 0) return true;
  return Boolean(paySessionState.unlockToken && paySessionState.unlockStyle === styleType);
}

async function syncPublicPaymentConfig() {
  try {
    const res = await fetch('/api/pay/public-config', { cache: 'no-store' });
    if (!res.ok) return payPublicConfig;
    const data = await res.json();
    payPublicConfig = Object.assign({}, payPublicConfig, data);
    // Keep client config mirrored for offline awareness & stepper visibility
    config.paymentEnabled = Boolean(data.enabled);
    config.paymentPricePhoto4r = Number(data.pricePhoto4r ?? config.paymentPricePhoto4r);
    config.paymentPriceReceipt = Number(data.priceReceipt ?? config.paymentPriceReceipt);
    config.paymentQrphEnabled = data.qrphEnabled !== false;
    config.paymentVoucherEnabled = data.voucherEnabled !== false;
    config.paymentGatewayMode = data.gatewayMode || 'auto';
    config.paymentAccountProvider = data.accountProvider || 'GCash';
    config.paymentAccountName = data.accountName || '';
    config.paymentAccountNumber = data.accountNumber || '';
    config.paymentNote = data.paymentNote || '';
    if (data.staticQrData !== undefined) config.paymentStaticQrData = data.staticQrData;
    updatePaymentStepperVisibility();
    updateStyleCardPrices();
    return payPublicConfig;
  } catch {
    // Offline fallback uses local saved config
    payPublicConfig.enabled = Boolean(config.paymentEnabled);
    payPublicConfig.pricePhoto4r = Number(config.paymentPricePhoto4r ?? 150);
    payPublicConfig.priceReceipt = Number(config.paymentPriceReceipt ?? 80);
    payPublicConfig.qrphEnabled = config.paymentQrphEnabled !== false;
    payPublicConfig.voucherEnabled = config.paymentVoucherEnabled !== false;
    payPublicConfig.accountProvider = config.paymentAccountProvider || 'GCash';
    payPublicConfig.accountName = config.paymentAccountName || '';
    payPublicConfig.accountNumber = config.paymentAccountNumber || '';
    payPublicConfig.paymentNote = config.paymentNote || '';
    payPublicConfig.staticQrData = config.paymentStaticQrData || '';
    updatePaymentStepperVisibility();
    updateStyleCardPrices();
    return payPublicConfig;
  }
}

function updateStyleCardPrices() {
  const active = isPaymentGateActive();
  document.querySelectorAll('.style-choice').forEach(btn => {
    let badge = btn.querySelector('.style-price-pill');
    if (!active) {
      if (badge) badge.hidden = true;
      return;
    }
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'style-price-pill';
      const title = btn.querySelector('.style-choice-title');
      if (title && title.nextSibling) {
        (title.parentNode || btn).insertBefore(badge, title.nextSibling);
      } else if (title && title.parentNode) {
        title.parentNode.appendChild(badge);
      } else {
        btn.appendChild(badge);
      }
    }
    const mode = btn.dataset.mode === 'photo4r' ? 'photo4r' : 'thermal';
    const price = currentStylePrice(mode);
    badge.hidden = false;
    badge.textContent = price > 0 ? formatPhp(price) : 'FREE';
  });
}

/* =========================================================
   GUEST CHECKOUT FLOW (page-pay)
   ========================================================= */

async function openPaymentGatePage() {
  await syncPublicPaymentConfig();
  const styleType = (typeof isPhoto4RMode === 'function' && isPhoto4RMode()) ? 'photo4r' : 'thermal';
  const amountPhp = currentStylePrice(styleType);

  if (!isPaymentGateActive() || amountPhp <= 0 || hasValidPaymentUnlockForStyle(styleType)) {
    goToCapturePage();
    return;
  }

  clearPaymentTimers();
  const sessionId = 'pay_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  paySessionState = {
    sessionId,
    styleType,
    amountPhp,
    gateway: 'static',
    expiresAt: 0,
    unlockToken: '',
    unlockStyle: ''
  };

  // Populate summary bar
  const formatEl = document.getElementById('pay-summary-format');
  const layoutEl = document.getElementById('pay-summary-layout');
  const priceEl = document.getElementById('pay-summary-amount');
  if (formatEl) {
    formatEl.textContent = styleType === 'photo4r'
      ? (typeof t === 'function' ? t('style.photo') : '4R Colour Photo')
      : (typeof t === 'function' ? t('style.receipt') : 'Receipt Strip');
  }
  if (layoutEl && typeof selectedStyleName === 'function') {
    layoutEl.textContent = selectedStyleName();
  }
  if (priceEl) priceEl.textContent = formatPhp(amountPhp);

  // Panel visibility
  const qrPanel = document.getElementById('pay-qr-panel');
  const voucherPanel = document.getElementById('pay-voucher-panel');
  const grid = document.getElementById('pay-checkout-grid');
  const qrOn = payPublicConfig.qrphEnabled !== false;
  const vchOn = payPublicConfig.voucherEnabled !== false;
  if (qrPanel) qrPanel.hidden = !qrOn;
  if (voucherPanel) voucherPanel.hidden = !vchOn;
  if (grid) grid.classList.toggle('single-panel', !qrOn || !vchOn);

  // Cash at the counter: guest sees the option, attendant unlocks with Staff Verify
  renderCashQr();

  // Camera receipt verify button visibility
  const camBtn = document.getElementById('pay-cam-verify-btn');
  if (camBtn) camBtn.hidden = payPublicConfig.cameraVerifyEnabled === false;

  // Reset voucher form
  const vInput = document.getElementById('pay-voucher-input');
  const vMsg = document.getElementById('pay-voucher-msg');
  if (vInput) vInput.value = '';
  if (vMsg) { vMsg.textContent = ''; vMsg.className = 'pay-msg'; }

  showStep('pay');
  updatePaymentStepperVisibility();

  if (qrOn) {
    await initiateQrphPayment(false);
  }
}

async function initiateQrphPayment(forceStatic) {
  clearPaymentTimers();
  const qrCanvasHost = document.getElementById('pay-qr-canvas-host');
  const staticImg = document.getElementById('pay-static-qr-img');
  const noQrBox = document.getElementById('pay-no-qr-box');
  const statusPill = document.getElementById('pay-status-pill');
  const timerEl = document.getElementById('pay-expiry-timer');
  const modeNote = document.getElementById('pay-mode-note');
  const fallbackBtn = document.getElementById('pay-use-static-btn');
  const staffBtn = document.getElementById('pay-staff-approve-btn');

  if (qrCanvasHost) qrCanvasHost.innerHTML = '';
  if (staticImg) { staticImg.hidden = true; staticImg.src = ''; }
  if (noQrBox) noQrBox.hidden = true;
  if (statusPill) {
    statusPill.className = 'pay-status-pill pending';
    statusPill.textContent = typeof t === 'function' ? t('pay.generatingQr') : 'Generating QRPh code…';
  }
  if (timerEl) timerEl.textContent = '';

  if (!payAdminToken) {
    const qrData = config.paymentStaticQrData || payPublicConfig.staticQrData || '';
    renderRecipientInfo(payPublicConfig.accountProvider || config.paymentAccountProvider || 'QRPh', payPublicConfig.accountName || config.paymentAccountName || '', payPublicConfig.accountNumber || config.paymentAccountNumber || '', payPublicConfig.paymentNote || config.paymentNote || 'Scan using a QRPh-supported banking or wallet app.');
    if (qrData && staticImg) { staticImg.src = qrData; staticImg.hidden = false; }
    else if (noQrBox) noQrBox.hidden = false;
    if (fallbackBtn) fallbackBtn.hidden = true;
    if (staffBtn) staffBtn.hidden = false;
    if (modeNote) modeNote.textContent = 'Static QR mode: after the guest pays, the attendant must check the payment receipt and approve with Staff PIN. Payment is not automatically verified.';
    if (statusPill) { statusPill.className = 'pay-status-pill static'; statusPill.textContent = qrData ? 'Scan QR and ask staff to verify payment' : 'No QR image saved — ask staff'; }
    return;
  }

  try {
    const res = await fetch('/api/pay/qrph/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: paySessionState.sessionId,
        styleType: paySessionState.styleType,
        forceStatic: Boolean(forceStatic)
      })
    });
    const data = await res.json();

    if (data.status === 'paid' || data.status === 'free') {
      completePaymentUnlock(data.unlockToken, paySessionState.styleType);
      return;
    }

    paySessionState.gateway = data.gateway || 'static';
    paySessionState.expiresAt = data.expiresAt || (Date.now() + 20 * 60 * 1000);
    renderRecipientInfo(
      data.accountProvider || payPublicConfig.accountProvider,
      data.accountName !== undefined ? data.accountName : payPublicConfig.accountName,
      data.accountNumber !== undefined ? data.accountNumber : payPublicConfig.accountNumber,
      data.paymentNote !== undefined ? data.paymentNote : payPublicConfig.paymentNote
    );

    if (data.gateway === 'paymongo' && data.qrImageUrl) {
      const img = document.createElement('img');
      img.src = data.qrImageUrl;
      img.alt = 'QRPh Payment Code';
      img.className = 'pay-qr-rendered-img';
      if (qrCanvasHost) qrCanvasHost.appendChild(img);
      if (modeNote) modeNote.textContent = typeof t === 'function' ? t('pay.autoVerifyNote') : 'Camera unlocks automatically once payment clears.';
      if (statusPill) {
        statusPill.className = 'pay-status-pill waiting';
        statusPill.textContent = typeof t === 'function' ? t('pay.waitingAuto') : 'Waiting for QRPh payment…';
      }
      if (fallbackBtn) fallbackBtn.hidden = false;
      if (staffBtn) staffBtn.hidden = false;
      startQrphPolling();
      startQrExpiryCountdown();
    } else if (data.gateway === 'xendit' && data.qrString) {
      if (qrCanvasHost && typeof QRCode !== 'undefined') {
        new QRCode(qrCanvasHost, {
          text: data.qrString,
          width: 224,
          height: 224,
          colorDark: '#0d0c0b',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.M
        });
      }
      if (modeNote) modeNote.textContent = typeof t === 'function' ? t('pay.autoVerifyNote') : 'Camera unlocks automatically once payment clears.';
      if (statusPill) {
        statusPill.className = 'pay-status-pill waiting';
        statusPill.textContent = typeof t === 'function' ? t('pay.waitingAuto') : 'Waiting for QRPh payment…';
      }
      if (fallbackBtn) fallbackBtn.hidden = false;
      if (staffBtn) staffBtn.hidden = false;
      startQrphPolling();
      startQrExpiryCountdown();
    } else {
      // Static QR (with optional Phone Notification Auto-Verify polling)
      const qrData = data.staticQrData || payPublicConfig.staticQrData || config.paymentStaticQrData || '';
      if (qrData && staticImg) {
        staticImg.src = qrData;
        staticImg.hidden = false;
      } else if (noQrBox) {
        noQrBox.hidden = false;
      }
      if (fallbackBtn) fallbackBtn.hidden = true;
      if (staffBtn) staffBtn.hidden = false;

      if (data.gateway === 'notify') {
        if (modeNote) {
          modeNote.textContent = data.gatewayError
            ? `${data.gatewayError} Auto-listening for payment notification or ask staff.`
            : (typeof t === 'function' ? t('pay.notifyNote') : 'Scan with GCash, Maya, or any bank app. Camera unlocks automatically once paid.');
        }
        if (statusPill) {
          statusPill.className = 'pay-status-pill waiting';
          statusPill.textContent = typeof t === 'function' ? t('pay.waitingNotify') : 'Waiting for payment confirmation…';
        }
        startQrphPolling();
        startQrExpiryCountdown();
      } else {
        if (modeNote) {
          modeNote.textContent = data.gatewayError
            ? `${data.gatewayError} Show your payment receipt to the attendant.`
            : (typeof t === 'function' ? t('pay.staticNote') : 'Scan with GCash, Maya, or any bank app, then tap Staff Verify.');
        }
        if (statusPill) {
          statusPill.className = 'pay-status-pill static';
          statusPill.textContent = typeof t === 'function' ? t('pay.waitingStaff') : 'Scan & verify with attendant';
        }
      }
    }
  } catch (err) {
    if (noQrBox) noQrBox.hidden = false;
    if (statusPill) {
      statusPill.className = 'pay-status-pill error';
      statusPill.textContent = err.message || 'Could not reach payment server.';
    }
    if (staffBtn) staffBtn.hidden = false;
  }
}

function renderRecipientInfo(provider, name, number, note) {
  const box = document.getElementById('pay-recipient-box');
  const provEl = document.getElementById('pay-rec-provider');
  const nameEl = document.getElementById('pay-rec-name');
  const numEl = document.getElementById('pay-rec-number');
  const noteEl = document.getElementById('pay-rec-note');

  const hasInfo = Boolean((name || '').trim() || (number || '').trim() || (provider || '').trim());
  if (box) box.hidden = !hasInfo;
  if (provEl) provEl.textContent = provider || 'GCash / QRPh';
  if (nameEl) {
    nameEl.textContent = name || '';
    nameEl.hidden = !name;
  }
  if (numEl) {
    numEl.textContent = number || '';
    numEl.hidden = !number;
  }
  if (noteEl) {
    noteEl.textContent = note || '';
    noteEl.hidden = !note;
  }
}

function startQrExpiryCountdown() {
  const timerEl = document.getElementById('pay-expiry-timer');
  if (!timerEl || !paySessionState.expiresAt) return;
  const tick = () => {
    const secs = Math.max(0, Math.floor((paySessionState.expiresAt - Date.now()) / 1000));
    if (secs <= 0) {
      timerEl.textContent = 'QR expired — tap Refresh QR';
      clearInterval(payExpiryTimer);
      payExpiryTimer = null;
      return;
    }
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    timerEl.textContent = `Expires in ${mm}:${ss}`;
  };
  tick();
  payExpiryTimer = setInterval(tick, 1000);
}

function startQrphPolling() {
  if (payPollTimer) clearInterval(payPollTimer);
  payPollTimer = setInterval(async () => {
    if (currentStep !== 'pay' || !paySessionState.sessionId) {
      clearPaymentTimers();
      return;
    }
    try {
      const res = await fetch(`/api/pay/qrph/status/${encodeURIComponent(paySessionState.sessionId)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.status === 'paid' && data.unlockToken) {
        completePaymentUnlock(data.unlockToken, paySessionState.styleType, typeof t === 'function' ? t('pay.confirmedAuto') : 'Payment Confirmed! Opening camera…');
      } else if (data.status === 'expired' || data.status === 'failed') {
        clearPaymentTimers();
        const statusPill = document.getElementById('pay-status-pill');
        if (statusPill) {
          statusPill.className = 'pay-status-pill error';
          statusPill.textContent = data.status === 'expired' ? 'QR expired — tap Refresh QR' : 'Payment failed — try again';
        }
      }
    } catch {
      // Transient network hiccup: keep polling silently
    }
  }, 2500);
}

function completePaymentUnlock(unlockToken, styleType, message) {
  clearPaymentTimers();
  paySessionState.unlockToken = unlockToken || 'free';
  paySessionState.unlockStyle = styleType;
  const statusPill = document.getElementById('pay-status-pill');
  if (statusPill) {
    statusPill.className = 'pay-status-pill paid';
    statusPill.textContent = message || 'Unlocked! Opening camera…';
  }
  closeStaffPinModal();
  closeReceiptCameraModal();
  if (typeof playShutterSound === 'function') {
    try { playShutterSound(); } catch {}
  }
  setTimeout(() => {
    if (currentStep === 'pay') {
      goToCapturePage();
    }
  }, 650);
}

async function redeemGuestVoucher() {
  const input = document.getElementById('pay-voucher-input');
  const msgEl = document.getElementById('pay-voucher-msg');
  const btn = document.getElementById('pay-voucher-btn');
  if (!input) return;
  const code = input.value.trim().toUpperCase();
  if (!code) {
    if (msgEl) {
      msgEl.className = 'pay-msg error';
      msgEl.textContent = typeof t === 'function' ? t('pay.enterVoucher') : 'Please enter a voucher code.';
    }
    input.focus();
    return;
  }

  if (btn) btn.disabled = true;
  if (msgEl) { msgEl.className = 'pay-msg'; msgEl.textContent = 'Checking voucher…'; }

  if (!payAdminToken) {
    const result = redeemLocalVoucher(code);
    if (!result.ok) {
      if (msgEl) { msgEl.className = 'pay-msg error'; msgEl.textContent = result.error; }
      if (btn) btn.disabled = false;
      return;
    }
    if (msgEl) { msgEl.className = 'pay-msg ok'; msgEl.textContent = result.label ? `Accepted (${result.label})! Unlocking camera…` : 'Voucher accepted! Unlocking camera…'; }
    completePaymentUnlock(result.unlockToken, paySessionState.styleType, 'Voucher Accepted! (This device)');
    if (btn) btn.disabled = false;
    return;
  }
  try {
    const res = await fetch('/api/vouchers/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        sessionId: paySessionState.sessionId,
        styleType: paySessionState.styleType
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (msgEl) {
        msgEl.className = 'pay-msg error';
        msgEl.textContent = data.error || 'Invalid voucher code.';
      }
      return;
    }
    if (msgEl) {
      msgEl.className = 'pay-msg ok';
      msgEl.textContent = data.label
        ? `Accepted (${data.label})! Unlocking camera…`
        : 'Voucher accepted! Unlocking camera…';
    }
    completePaymentUnlock(data.unlockToken, paySessionState.styleType, 'Voucher Accepted!');
  } catch {
    if (msgEl) {
      msgEl.className = 'pay-msg error';
      msgEl.textContent = 'Could not verify voucher right now.';
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

function openStaffPinModal() {
  const modal = document.getElementById('staff-pin-modal');
  const input = document.getElementById('staff-pin-input');
  const errEl = document.getElementById('staff-pin-error');
  if (!modal) return;
  if (input) input.value = '';
  if (errEl) errEl.textContent = '';
  modal.classList.add('active');
  setTimeout(() => { if (input) input.focus(); }, 60);
}

function closeStaffPinModal() {
  const modal = document.getElementById('staff-pin-modal');
  if (modal) modal.classList.remove('active');
}

async function submitStaffPinUnlock() {
  const input = document.getElementById('staff-pin-input');
  const errEl = document.getElementById('staff-pin-error');
  const pin = (input ? input.value : '').trim();
  if (!pin) {
    if (errEl) errEl.textContent = 'Enter the Staff Override PIN.';
    return;
  }
  if (!payAdminToken) {
    try {
      if (!(await verifyLocalStaffPin(pin))) { if (errEl) errEl.textContent = 'Incorrect Staff PIN.'; return; }
      completePaymentUnlock('local-staff-' + Date.now(), paySessionState.styleType, 'Approved by Staff on this device.');
      return;
    } catch (err) { if (errEl) errEl.textContent = err.message || 'Could not verify Staff PIN on this device.'; return; }
  }
  try {
    const res = await fetch('/api/pay/staff-approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pin,
        sessionId: paySessionState.sessionId,
        styleType: paySessionState.styleType
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (errEl) errEl.textContent = data.error || 'Incorrect Staff PIN.';
      return;
    }
    completePaymentUnlock(data.unlockToken, paySessionState.styleType, 'Approved by Staff!');
  } catch {
    if (errEl) errEl.textContent = 'Server error while verifying PIN.';
  }
}

/* ---------- Camera Receipt Scanner (AI Vision + Offline OCR) ---------- */

let receiptCamStream = null;
let receiptCamFacing = 'user';
let receiptOcrWorker = null;
let receiptScanBusy = false;

function stopReceiptCameraStream() {
  if (receiptCamStream) {
    receiptCamStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
    receiptCamStream = null;
  }
  const video = document.getElementById('receipt-cam-video');
  if (video) video.srcObject = null;
}

async function startReceiptCameraStream() {
  stopReceiptCameraStream();
  const video = document.getElementById('receipt-cam-video');
  const statusEl = document.getElementById('receipt-cam-status');
  if (!video) return;

  if (window.booth && window.booth.startCamera) {
    try { await window.booth.startCamera(); } catch {}
  }
  const attempts = [
    { video: { facingMode: receiptCamFacing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false },
    { video: { facingMode: receiptCamFacing }, audio: false },
    { video: true, audio: false }
  ];
  let stream = null;
  let lastErr = null;
  for (const constraints of attempts) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!stream) {
    if (statusEl) {
      statusEl.className = 'pay-msg error';
      statusEl.textContent = (lastErr && lastErr.message) ? `Camera error: ${lastErr.message}` : 'Camera could not be opened.';
    }
    return;
  }
  receiptCamStream = stream;
  video.srcObject = stream;
  video.classList.toggle('mirrored', receiptCamFacing === 'user');
  try { await video.play(); } catch {}
}

function updateReceiptEngineBadge() {
  const pill = document.getElementById('receipt-cam-engine-pill');
  if (!pill) return;
  const mode = payPublicConfig.cameraVerifyMode || 'both';
  if (mode === 'ocr') pill.textContent = 'Offline OCR (₱0)';
  else if (mode === 'ai') pill.textContent = 'AI Vision';
  else pill.textContent = 'AI Vision + Offline OCR';
}

async function openReceiptCameraModal() {
  const modal = document.getElementById('receipt-cam-modal');
  const statusEl = document.getElementById('receipt-cam-status');
  const busyEl = document.getElementById('receipt-cam-busy');
  if (!modal) return;
  receiptScanBusy = false;
  if (busyEl) busyEl.hidden = true;
  if (statusEl) {
    statusEl.className = 'pay-msg';
    statusEl.textContent = '';
  }
  updateReceiptEngineBadge();
  modal.classList.add('active');
  await startReceiptCameraStream();
}

function closeReceiptCameraModal() {
  receiptScanBusy = false;
  stopReceiptCameraStream();
  const modal = document.getElementById('receipt-cam-modal');
  if (modal) modal.classList.remove('active');
}

async function flipReceiptCamera() {
  if (receiptScanBusy) return;
  receiptCamFacing = receiptCamFacing === 'user' ? 'environment' : 'user';
  await startReceiptCameraStream();
}

function setReceiptScanBusy(isBusy, labelText) {
  receiptScanBusy = isBusy;
  const busyEl = document.getElementById('receipt-cam-busy');
  const busyTxt = document.getElementById('receipt-cam-busy-text');
  const snapBtn = document.getElementById('receipt-cam-snap-btn');
  const flipBtn = document.getElementById('receipt-cam-flip-btn');
  if (busyEl) busyEl.hidden = !isBusy;
  if (busyTxt && labelText) busyTxt.textContent = labelText;
  if (snapBtn) snapBtn.disabled = isBusy;
  if (flipBtn) flipBtn.disabled = isBusy;
}

function captureVideoFrameForReceipt() {
  const video = document.getElementById('receipt-cam-video');
  if (!video || !video.videoWidth || !video.videoHeight) return null;

  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.max(1, Math.round(video.videoWidth * scale));
  const h = Math.max(1, Math.round(video.videoHeight * scale));
  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = w;
  fullCanvas.height = h;
  const ctx = fullCanvas.getContext('2d');
  // Draw raw (un-mirrored) camera feed so receipt text reads cleanly left-to-right
  ctx.drawImage(video, 0, 0, w, h);
  const imageDataUrl = fullCanvas.toDataURL('image/jpeg', 0.86);

  // Small thumbnail for Admin ledger audit
  const thumbMax = 360;
  const tScale = Math.min(1, thumbMax / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * tScale));
  const th = Math.max(1, Math.round(h * tScale));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = tw;
  thumbCanvas.height = th;
  thumbCanvas.getContext('2d').drawImage(fullCanvas, 0, 0, tw, th);
  const receiptThumb = thumbCanvas.toDataURL('image/jpeg', 0.55);

  return { fullCanvas, imageDataUrl, receiptThumb };
}

async function getOfflineOcrWorker() {
  if (receiptOcrWorker) return receiptOcrWorker;
  if (typeof window.Tesseract === 'undefined' || !window.Tesseract.createWorker) {
    throw new Error('Offline OCR engine is still loading — please wait 2 seconds and try again.');
  }
  const worker = await window.Tesseract.createWorker('eng', 1, {
    workerPath: '/vendor/tesseract/worker.min.js',
    corePath: '/vendor/tesseract-core'
  });
  receiptOcrWorker = worker;
  return receiptOcrWorker;
}

async function runOfflineReceiptOcrAndVerify(frame) {
  setReceiptScanBusy(true, typeof t === 'function' ? t('pay.readingOcr') : 'Reading receipt with Offline OCR…');
  const worker = await getOfflineOcrWorker();
  const result = await worker.recognize(frame.fullCanvas);
  const ocrText = (result && result.data && result.data.text) ? result.data.text : '';
  const res = await fetch('/api/pay/verify-receipt-ocr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: paySessionState.sessionId,
      ocrText,
      receiptThumb: frame.receiptThumb
    })
  });
  const data = await res.json();
  return { ok: res.ok && data.ok, data };
}

async function captureAndVerifyReceipt() {
  if (receiptScanBusy) return;
  const statusEl = document.getElementById('receipt-cam-status');
  const setStatus = (cls, msg) => {
    if (statusEl) {
      statusEl.className = cls;
      statusEl.textContent = msg;
    }
  };

  const frame = captureVideoFrameForReceipt();
  if (!frame) {
    setStatus('pay-msg error', 'Camera is still warming up — wait a moment and tap Verify Receipt.');
    return;
  }

  const mode = payPublicConfig.cameraVerifyMode || 'both';
  setStatus('pay-msg', '');

  try {
    let verifiedData = null;
    let lastErrorMsg = '';

    if (mode === 'ai' || mode === 'both') {
      setReceiptScanBusy(true, typeof t === 'function' ? t('pay.readingAi') : 'Checking receipt with AI Vision…');
      let aiOk = false;
      let canFallback = (mode === 'both');
      try {
        const res = await fetch('/api/pay/verify-receipt-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: paySessionState.sessionId,
            imageDataUrl: frame.imageDataUrl,
            receiptThumb: frame.receiptThumb
          })
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          aiOk = true;
          verifiedData = data;
        } else {
          lastErrorMsg = data.error || 'Could not verify receipt.';
          canFallback = (mode === 'both') && Boolean(data.fallbackEligible);
        }
      } catch {
        lastErrorMsg = 'Could not reach AI Vision right now.';
        canFallback = (mode === 'both');
      }

      if (!aiOk && canFallback) {
        setStatus('pay-msg', 'Switching to Offline OCR scanner…');
        const ocrResult = await runOfflineReceiptOcrAndVerify(frame);
        if (ocrResult.ok) {
          verifiedData = ocrResult.data;
        } else {
          lastErrorMsg = (ocrResult.data && ocrResult.data.error) || lastErrorMsg;
        }
      }
    } else {
      const ocrResult = await runOfflineReceiptOcrAndVerify(frame);
      if (ocrResult.ok) {
        verifiedData = ocrResult.data;
      } else {
        lastErrorMsg = (ocrResult.data && ocrResult.data.error) || 'Could not verify receipt with Offline OCR.';
      }
    }

    if (verifiedData && verifiedData.unlockToken) {
      setReceiptScanBusy(false);
      const via = verifiedData.method === 'qrph_cam_ai' ? 'AI Vision' : 'Offline OCR';
      setStatus('pay-msg ok', `Receipt verified (${via})! Opening camera…`);
      completePaymentUnlock(
        verifiedData.unlockToken,
        paySessionState.styleType,
        `Receipt Verified (${via})! Opening camera…`
      );
      return;
    }

    setReceiptScanBusy(false);
    setStatus('pay-msg error', lastErrorMsg || 'Could not verify receipt. Hold steady inside frame and try again.');
  } catch (err) {
    setReceiptScanBusy(false);
    setStatus('pay-msg error', err?.message || 'Receipt check failed — hold phone steady and retry.');
  }
}

async function consumeActiveUnlockToken() {
  const token = paySessionState.unlockToken;
  if (!token || token === 'free') return;
  paySessionState.unlockToken = '';
  paySessionState.unlockStyle = '';
  try {
    await fetch('/api/pay/consume-unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unlockToken: token })
    });
  } catch {}
}

/* =========================================================
   ADMIN PAYMENTS & VOUCHERS CONSOLE
   ========================================================= */

async function ensurePayAdminAuth(explicitPassword) {
  const candidates = [];
  if (explicitPassword !== undefined && String(explicitPassword).trim()) {
    candidates.push(String(explicitPassword).trim());
  }
  if (typeof config !== 'undefined' && config.adminPass && !candidates.includes(String(config.adminPass).trim())) {
    candidates.push(String(config.adminPass).trim());
  }
  if (!candidates.map(c => c.toLowerCase()).includes('admin')) {
    candidates.push('admin');
  }

  for (const pass of candidates) {
    try {
      const res = await fetch('/api/pay/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pass })
      });
      const data = await res.json();
      if (res.ok && data.token) {
        payAdminToken = data.token;
        const lockBox = document.getElementById('pay-admin-auth-box');
        const contentBox = document.getElementById('pay-admin-unlocked');
        const errEl = document.getElementById('pay-admin-sync-err');
        if (errEl) errEl.textContent = '';
        if (lockBox) lockBox.hidden = true;
        if (contentBox) {
          contentBox.hidden = false;
          contentBox.querySelectorAll('.admin-card').forEach(c => { c.hidden = false; });
        }
        return true;
      }
    } catch {}
  }

  payAdminToken = '';
  // Keep the legacy server-login card hidden. The Payments tab falls back
  // to locally stored settings when this device has no payment API.
  const lockBox = document.getElementById('pay-admin-auth-box');
  const contentBox = document.getElementById('pay-admin-unlocked');
  if (lockBox) lockBox.hidden = true;
  if (contentBox) contentBox.hidden = false;
  return false;
}

async function unlockPayAdminManually() {
  const input = document.getElementById('pay-admin-sync-pass');
  const errEl = document.getElementById('pay-admin-sync-err');
  const pass = (input ? input.value : '').trim();
  const ok = await ensurePayAdminAuth(pass || 'admin');
  if (!ok) {
    if (errEl) errEl.textContent = 'Incorrect password. Default is "admin".';
    return;
  }
  if (errEl) errEl.textContent = '';
  if (input) input.value = '';
  await loadPayAdminTab();
}

async function unlockPayAdminWithDefault() {
  const input = document.getElementById('pay-admin-sync-pass');
  if (input) input.value = 'admin';
  await unlockPayAdminManually();
}

async function syncAdminPasswordToPayServer(newPassword) {
  if (!payAdminToken) {
    await ensurePayAdminAuth();
  }
  if (!payAdminToken) return;
  try {
    await fetch('/api/pay/admin/password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + payAdminToken
      },
      body: JSON.stringify({ newPassword })
    });
  } catch {}
}

function payAuthHeaders(extra) {
  return Object.assign({
    'Content-Type': 'application/json',
    Authorization: 'Bearer ' + payAdminToken
  }, extra || {});
}

async function loadPayAdminTab() {
  if (!payAdminToken) {
    const ok = await ensurePayAdminAuth();
    if (!ok) {
      const localSettings = {
        enabled: Boolean(config.paymentEnabled),
        pricePhoto4r: Number(config.paymentPricePhoto4r ?? 150),
        priceReceipt: Number(config.paymentPriceReceipt ?? 80),
        qrphEnabled: config.paymentQrphEnabled !== false,
        voucherEnabled: config.paymentVoucherEnabled !== false,
        gatewayMode: config.paymentGatewayMode || 'static',
        accountProvider: config.paymentAccountProvider || 'GCash',
        accountName: config.paymentAccountName || '',
        accountNumber: config.paymentAccountNumber || '',
        paymentNote: config.paymentNote || '',
        staticQrData: config.paymentStaticQrData || '',
        cameraVerifyEnabled: config.paymentCameraVerifyEnabled !== false,
        cameraVerifyMode: config.paymentCameraVerifyMode || 'both'
      };
      applyServerSettingsToAdminForm(localSettings, null, undefined, '', null);
      payAdminVouchers = loadLocalVouchers();
      renderVoucherAdminList();
      const badge = document.getElementById('pay-gateway-status-badge');
      if (badge) badge.textContent = 'Local settings mode — payment server not connected';
      const warning = document.getElementById('pay-admin-local-warning');
      if (warning) warning.hidden = false;
      return;
    }
  }
  const warning = document.getElementById('pay-admin-local-warning');
  if (warning) warning.hidden = true;
  try {
    const [settingsRes, vouchersRes, ledgerRes] = await Promise.all([
      fetch('/api/pay/admin/settings', { headers: { Authorization: 'Bearer ' + payAdminToken }, cache: 'no-store' }),
      fetch('/api/vouchers', { headers: { Authorization: 'Bearer ' + payAdminToken }, cache: 'no-store' }),
      fetch('/api/pay/admin/ledger', { headers: { Authorization: 'Bearer ' + payAdminToken }, cache: 'no-store' })
    ]);

    if (settingsRes.status === 401) {
      payAdminToken = '';
      await ensurePayAdminAuth();
      return;
    }

    const sData = await settingsRes.json();
    const vData = await vouchersRes.json();
    const lData = await ledgerRes.json();

    if (sData.settings) {
      applyServerSettingsToAdminForm(sData.settings, sData.capabilities, sData.staffPinIsDefault, sData.notifyWebhookSecret, sData.lastNotifyAlert);
    }
    payAdminVouchers = Array.isArray(vData.vouchers) ? vData.vouchers : [];
    payAdminTransactions = Array.isArray(lData.transactions) ? lData.transactions : [];
    payAdminSummary = lData.summary || sData.summary || null;

    renderVoucherAdminList();
    renderPayLedgerAdmin();
  } catch (err) {
    console.warn('Could not load payment admin data:', err);
  }
}

function applyServerSettingsToAdminForm(settings, caps, staffPinIsDefault, notifySecret, lastAlert) {
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };

  setChk('cfg-pay-enabled', settings.enabled);
  setVal('cfg-pay-price-4r', settings.pricePhoto4r ?? 150);
  setVal('cfg-pay-price-receipt', settings.priceReceipt ?? 80);
  setChk('cfg-pay-qrph-enabled', settings.qrphEnabled !== false);
  setChk('cfg-pay-voucher-enabled', settings.voucherEnabled !== false);
  setVal('cfg-pay-gateway', settings.gatewayMode || 'auto');
  setVal('cfg-pay-provider', settings.accountProvider || 'GCash');
  setVal('cfg-pay-acc-name', settings.accountName || '');
  setVal('cfg-pay-acc-number', settings.accountNumber || '');
  setVal('cfg-pay-note', settings.paymentNote || '');
  setChk('cfg-pay-cam-verify', settings.cameraVerifyEnabled !== false);
  setVal('cfg-pay-cam-mode', settings.cameraVerifyMode || 'both');

  // Keep client config mirrored
  config.paymentEnabled = Boolean(settings.enabled);
  config.paymentPricePhoto4r = Number(settings.pricePhoto4r ?? 150);
  config.paymentPriceReceipt = Number(settings.priceReceipt ?? 80);
  config.paymentQrphEnabled = settings.qrphEnabled !== false;
  config.paymentVoucherEnabled = settings.voucherEnabled !== false;
  config.paymentGatewayMode = settings.gatewayMode || 'auto';
  config.paymentAccountProvider = settings.accountProvider || 'GCash';
  config.paymentAccountName = settings.accountName || '';
  config.paymentAccountNumber = settings.accountNumber || '';
  config.paymentNote = settings.paymentNote || '';
  if (settings.staticQrData !== undefined) config.paymentStaticQrData = settings.staticQrData;

  updateStaticQrPreviewUI(config.paymentStaticQrData || '');

  const urlInput = document.getElementById('pay-notify-webhook-url');
  if (urlInput && typeof window !== 'undefined') {
    urlInput.value = window.location.origin + '/api/pay/webhook/notify';
  }
  if (notifySecret) {
    setVal('pay-notify-secret', notifySecret);
  }
  updateLastNotifyAlertUI(lastAlert);

  const badge = document.getElementById('pay-gateway-status-badge');
  if (badge && caps) {
    const activeLabel = caps.activeGateway === 'paymongo'
      ? 'Active: PayMongo Auto-Verify'
      : caps.activeGateway === 'xendit'
        ? 'Active: Xendit Auto-Verify'
        : caps.activeGateway === 'notify'
          ? 'Active: Direct QR + Phone Auto-Verify (₱0 Fee)'
          : 'Active: Static QR + Staff PIN Only (₱0 Fee)';
    badge.textContent = activeLabel;
  }

  const camBadge = document.getElementById('pay-cam-engine-badge');
  if (camBadge && caps) {
    camBadge.textContent = caps.geminiReady
      ? 'Ready: AI Vision (Gemini) + Offline OCR both available.'
      : 'Offline OCR ready (add GEMINI_API_KEY in server Secrets/env to enable AI Vision too).';
  }

  const pinWarn = document.getElementById('pay-staff-pin-warning');
  if (pinWarn && staffPinIsDefault !== undefined) pinWarn.hidden = !staffPinIsDefault;
}

function updateLastNotifyAlertUI(alert) {
  const el = document.getElementById('pay-notify-last-alert');
  if (!el) return;
  if (!alert || !alert.at) {
    el.textContent = 'No notification alerts received yet.';
    return;
  }
  const timeStr = new Date(alert.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const outcome = alert.matched ? 'unlocked session' : 'no waiting guest for this amount';
  el.textContent = `Last alert: ${formatPhp(alert.amountPhp)} at ${timeStr} (${outcome})`;
}

async function copyNotifyField(inputId, label) {
  const el = document.getElementById(inputId);
  if (!el || !el.value) return;
  try {
    await navigator.clipboard.writeText(el.value);
    if (typeof showToast === 'function') showToast(`${label} copied!`);
  } catch {
    el.select();
    document.execCommand('copy');
    if (typeof showToast === 'function') showToast(`${label} copied!`);
  }
}

function toggleNotifySecretVisibility() {
  const input = document.getElementById('pay-notify-secret');
  const btn = document.getElementById('pay-notify-toggle-btn');
  if (!input || !btn) return;
  const hidden = input.type === 'password';
  input.type = hidden ? 'text' : 'password';
  btn.textContent = hidden ? 'Hide' : 'Show';
}

async function rotateNotifySecretAdmin() {
  if (!confirm('Generate a new Webhook Secret? Your Android MacroDroid app will need the new secret to continue sending alerts.')) return;
  if (!payAdminToken && !(await ensurePayAdminAuth())) return;
  try {
    const res = await fetch('/api/pay/admin/rotate-webhook-secret', {
      method: 'POST',
      headers: payAuthHeaders()
    });
    const data = await res.json();
    if (res.ok && data.notifyWebhookSecret) {
      const el = document.getElementById('pay-notify-secret');
      if (el) el.value = data.notifyWebhookSecret;
      if (typeof showToast === 'function') showToast('New Webhook Secret generated!');
    }
  } catch {}
}

async function testNotifyWebhookAdmin() {
  if (!payAdminToken && !(await ensurePayAdminAuth())) return;
  const price = Number(document.getElementById('cfg-pay-price-4r')?.value || 150);
  try {
    const res = await fetch('/api/pay/admin/test-notify', {
      method: 'POST',
      headers: payAuthHeaders(),
      body: JSON.stringify({ text: `You have received PHP ${price.toFixed(2)} from Test Guest.` })
    });
    const data = await res.json();
    if (res.ok) {
      updateLastNotifyAlertUI(data.lastNotifyAlert);
      if (typeof showToast === 'function') {
        showToast(data.matched
          ? `Test alert ${formatPhp(data.amountPhp)} matched & unlocked a waiting session!`
          : `Test alert ${formatPhp(data.amountPhp)} parsed OK (no guest waiting at checkout right now).`);
      }
    }
  } catch {}
}

function updateStaticQrPreviewUI(dataUrl) {
  const img = document.getElementById('pay-static-qr-preview');
  const empty = document.getElementById('pay-static-qr-empty');
  if (img && empty) {
    if (dataUrl) {
      img.src = dataUrl;
      img.hidden = false;
      empty.hidden = true;
    } else {
      img.src = '';
      img.hidden = true;
      empty.hidden = false;
    }
  }
}

function handleStaticQrUpload(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      // Resize cleanly to <= 900px square so QR modules stay razor sharp yet lightweight
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = c.toDataURL('image/png');
      config.paymentStaticQrData = dataUrl;
      updateStaticQrPreviewUI(dataUrl);
      if (typeof showToast === 'function') showToast('QR image loaded — tap Save Payment Settings to apply.');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function clearStaticQrImage() {
  config.paymentStaticQrData = '';
  updateStaticQrPreviewUI('');
}

async function savePaymentAdminSettings() {
  const getVal = (id, fb) => { const el = document.getElementById(id); return el ? el.value : fb; };
  const getChk = (id) => { const el = document.getElementById(id); return el ? el.checked : false; };

  const enabled = getChk('cfg-pay-enabled');
  const qrphEnabled = getChk('cfg-pay-qrph-enabled');
  const voucherEnabled = getChk('cfg-pay-voucher-enabled');

  if (enabled && !qrphEnabled && !voucherEnabled) {
    if (typeof showToast === 'function') showToast('Keep at least QRPh or Vouchers enabled when Payment Gate is on.');
    return;
  }

  const payload = {
    enabled,
    pricePhoto4r: Math.max(0, Number(getVal('cfg-pay-price-4r', 150)) || 0),
    priceReceipt: Math.max(0, Number(getVal('cfg-pay-price-receipt', 80)) || 0),
    qrphEnabled,
    voucherEnabled,
    gatewayMode: getVal('cfg-pay-gateway', 'auto'),
    accountProvider: getVal('cfg-pay-provider', 'GCash'),
    accountName: String(getVal('cfg-pay-acc-name', '')).trim(),
    accountNumber: String(getVal('cfg-pay-acc-number', '')).trim(),
    paymentNote: String(getVal('cfg-pay-note', '')).trim(),
    staticQrData: config.paymentStaticQrData || '',
    cameraVerifyEnabled: getChk('cfg-pay-cam-verify'),
    cameraVerifyMode: getVal('cfg-pay-cam-mode', 'both')
  };

  if (!payAdminToken) {
    config.paymentEnabled = payload.enabled;
    config.paymentPricePhoto4r = payload.pricePhoto4r;
    config.paymentPriceReceipt = payload.priceReceipt;
    config.paymentQrphEnabled = payload.qrphEnabled;
    config.paymentVoucherEnabled = payload.voucherEnabled;
    config.paymentGatewayMode = payload.gatewayMode;
    config.paymentAccountProvider = payload.accountProvider;
    config.paymentAccountName = payload.accountName;
    config.paymentAccountNumber = payload.accountNumber;
    config.paymentNote = payload.paymentNote;
    config.paymentStaticQrData = payload.staticQrData;
    config.paymentCameraVerifyEnabled = payload.cameraVerifyEnabled;
    config.paymentCameraVerifyMode = payload.cameraVerifyMode;
    if (typeof saveConfig === 'function') saveConfig();
    payPublicConfig = Object.assign({}, payPublicConfig, payload);
    updatePaymentStepperVisibility();
    updateStyleCardPrices();
    if (typeof showToast === 'function') showToast('Payment settings and QR saved on this device. Static QR payments must be checked by staff; online verification and cross-device sync need a payment server.');
    return;
  }

  try {
    const res = await fetch('/api/pay/admin/settings', {
      method: 'POST',
      headers: payAuthHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (typeof showToast === 'function') showToast(data.error || 'Could not save payment settings.');
      return;
    }
    applyServerSettingsToAdminForm(data.settings, data.capabilities, undefined, data.notifyWebhookSecret, data.lastNotifyAlert);
    if (typeof saveConfig === 'function') saveConfig();
    await syncPublicPaymentConfig();
    if (typeof showToast === 'function') showToast('Payment & receiving account settings saved!');
  } catch {
    if (typeof showToast === 'function') showToast('Could not reach payment server.');
  }
}

async function updateStaffPinAdmin() {
  if (!payAdminToken) {
    const ok = await ensurePayAdminAuth();
    if (!ok) return;
  }
  const input = document.getElementById('cfg-pay-staff-pin');
  const pin = (input ? input.value : '').trim();
  if (!/^[0-9]{4,8}$/.test(pin)) {
    if (typeof showToast === 'function') showToast('Staff PIN must be 4 to 8 numbers (e.g. 4820).');
    return;
  }
  if (!payAdminToken) {
    try {
      localStorage.setItem(LOCAL_STAFF_PIN_KEY, await hashLocalStaffPin(pin));
      if (input) input.value = '';
      const pinWarn = document.getElementById('pay-staff-pin-warning');
      if (pinWarn) pinWarn.hidden = true;
      if (typeof showToast === 'function') showToast('Staff Override PIN saved on this device.');
    } catch (err) { if (typeof showToast === 'function') showToast(err.message || 'Could not save Staff PIN.'); }
    return;
  }
  try {
    const res = await fetch('/api/pay/admin/staff-pin', {
      method: 'POST',
      headers: payAuthHeaders(),
      body: JSON.stringify({ pin })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (typeof showToast === 'function') showToast(data.error || 'Could not update Staff PIN.');
      return;
    }
    if (input) input.value = '';
    const pinWarn = document.getElementById('pay-staff-pin-warning');
    if (pinWarn) pinWarn.hidden = !data.staffPinIsDefault;
    if (typeof showToast === 'function') showToast('Staff Override PIN updated!');
  } catch {
    if (typeof showToast === 'function') showToast('Server error updating Staff PIN.');
  }
}

/* ---------- Voucher Management ---------- */

async function createSingleVoucherBatch() {
  if (!payAdminToken) await ensurePayAdminAuth();
  const prefix = '';
  const count = Math.min(100, Math.max(1, parseInt(document.getElementById('vch-single-count')?.value, 10) || 1));
  const label = (document.getElementById('vch-single-label')?.value || '').trim();
  const customCode = (document.getElementById('vch-single-custom')?.value || '').trim();
  if (!payAdminToken) {
    try {
      const created = createLocalSingleVouchers(prefix, count, label, customCode);
      if (!saveLocalVouchers()) return;
      const customInput = document.getElementById('vch-single-custom'); if (customInput) customInput.value = '';
      renderVoucherAdminList();
      if (typeof showToast === 'function') showToast(`Created ${created.length} single-use code${created.length > 1 ? 's' : ''} on this device.`);
    } catch (err) { if (typeof showToast === 'function') showToast(err.message || 'Could not create voucher.'); }
    return;
  }
  try {
    const res = await fetch('/api/vouchers/batch', {
      method: 'POST',
      headers: payAuthHeaders(),
      body: JSON.stringify({ type: 'single', prefix, count, label, code: customCode })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (typeof showToast === 'function') showToast(data.error || 'Could not create voucher.');
      return;
    }
    payAdminVouchers = data.vouchers || [];
    const customInput = document.getElementById('vch-single-custom');
    if (customInput) customInput.value = '';
    renderVoucherAdminList();
    if (typeof showToast === 'function') showToast(`Created ${data.created.length} single-use code${data.created.length > 1 ? 's' : ''}!`);
  } catch {
    if (typeof showToast === 'function') showToast('Could not create single-use voucher.');
  }
}

async function createReusableVoucher() {
  if (!payAdminToken) await ensurePayAdminAuth();
  const code = (document.getElementById('vch-reuse-code')?.value || '').trim();
  const maxUses = parseInt(document.getElementById('vch-reuse-max')?.value, 10) || 0;
  const label = (document.getElementById('vch-reuse-label')?.value || '').trim();
  if (!code) { if (typeof showToast === 'function') showToast('Enter a promo code name (e.g. WEDDINGVIP).'); return; }
  if (!payAdminToken) {
    try {
      const created = createLocalReusableVoucher(code, maxUses, label);
      if (!saveLocalVouchers()) return;
      const codeInput = document.getElementById('vch-reuse-code'); if (codeInput) codeInput.value = '';
      renderVoucherAdminList();
      if (typeof showToast === 'function') showToast(`Reusable code ${created.code} created on this device.`);
    } catch (err) { if (typeof showToast === 'function') showToast(err.message || 'Could not create reusable code.'); }
    return;
  }
  try {
    const res = await fetch('/api/vouchers/batch', {
      method: 'POST',
      headers: payAuthHeaders(),
      body: JSON.stringify({ type: 'reusable', code, maxUses, label })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (typeof showToast === 'function') showToast(data.error || 'Could not create reusable code.');
      return;
    }
    payAdminVouchers = data.vouchers || [];
    const codeInput = document.getElementById('vch-reuse-code');
    if (codeInput) codeInput.value = '';
    renderVoucherAdminList();
    if (typeof showToast === 'function') showToast(`Reusable code ${data.created[0].code} created!`);
  } catch {
    if (typeof showToast === 'function') showToast('Could not create reusable voucher.');
  }
}

async function toggleVoucherActive(id, nextActive) {
  if (!payAdminToken) await ensurePayAdminAuth();
  if (!payAdminToken) {
    const v = payAdminVouchers.find(x => x.id === id);
    if (v) { v.active = Boolean(nextActive); saveLocalVouchers(); renderVoucherAdminList(); }
    return;
  }
  try {
    const res = await fetch(`/api/vouchers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: payAuthHeaders(),
      body: JSON.stringify({ active: nextActive })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (typeof showToast === 'function') showToast(data.error || 'Could not update voucher.');
      return;
    }
    const idx = payAdminVouchers.findIndex(v => v.id === id);
    if (idx >= 0) payAdminVouchers[idx] = data.voucher;
    renderVoucherAdminList();
  } catch {}
}

async function deleteVoucherById(id) {
  if (!payAdminToken) await ensurePayAdminAuth();
  if (!payAdminToken) {
    payAdminVouchers = payAdminVouchers.filter(v => v.id !== id);
    saveLocalVouchers(); renderVoucherAdminList(); return;
  }
  try {
    const res = await fetch(`/api/vouchers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + payAdminToken }
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      payAdminVouchers = data.vouchers || [];
      renderVoucherAdminList();
    }
  } catch {}
}

function setVoucherFilter(filter) {
  payVoucherFilter = filter || 'all';
  document.querySelectorAll('.vch-filter-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.vfilter === payVoucherFilter);
  });
  renderVoucherAdminList();
}

function renderVoucherAdminList() {
  const tbody = document.getElementById('voucher-list-body');
  const countEl = document.getElementById('voucher-count-label');
  if (!tbody) return;
  tbody.innerHTML = '';

  const filtered = payAdminVouchers.filter(v => {
    if (payVoucherFilter === 'single') return v.type === 'single';
    if (payVoucherFilter === 'reusable') return v.type === 'reusable';
    if (payVoucherFilter === 'available') return v.active;
    if (payVoucherFilter === 'redeemed') return v.type === 'single' ? v.uses >= 1 : !v.active;
    return true;
  });

  if (countEl) countEl.textContent = `${filtered.length} of ${payAdminVouchers.length} codes`;

  if (!filtered.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'vch-empty-cell';
    td.textContent = 'No voucher codes match this filter yet. Generate one above.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  filtered.forEach(v => {
    const tr = document.createElement('tr');

    const tdCode = document.createElement('td');
    const codeBadge = document.createElement('code');
    codeBadge.className = 'vch-code-chip';
    codeBadge.textContent = v.code;
    tdCode.appendChild(codeBadge);
    if (v.label) {
      const lbl = document.createElement('div');
      lbl.className = 'vch-sub-label';
      lbl.textContent = v.label;
      tdCode.appendChild(lbl);
    }

    const tdType = document.createElement('td');
    tdType.textContent = v.type === 'reusable' ? 'Reusable' : 'Single-Use';

    const tdUses = document.createElement('td');
    tdUses.className = 'tabular-num';
    tdUses.textContent = v.type === 'single'
      ? `${v.uses || 0} / 1`
      : (v.maxUses > 0 ? `${v.uses || 0} / ${v.maxUses}` : `${v.uses || 0} / ∞`);

    const tdStatus = document.createElement('td');
    const stSpan = document.createElement('span');
    let stText = 'Available';
    let stCls = 'vch-status ok';
    if (v.type === 'single' && v.uses >= 1) {
      stText = 'Redeemed';
      stCls = 'vch-status used';
    } else if (!v.active) {
      stText = 'Paused';
      stCls = 'vch-status off';
    }
    stSpan.className = stCls;
    stSpan.textContent = stText;
    tdStatus.appendChild(stSpan);

    const tdAct = document.createElement('td');
    tdAct.className = 'vch-actions-cell';

    if (!(v.type === 'single' && v.uses >= 1)) {
      const tBtn = document.createElement('button');
      tBtn.type = 'button';
      tBtn.className = 'btn-secondary vch-mini-btn';
      tBtn.textContent = v.active ? 'Pause' : 'Enable';
      tBtn.onclick = () => toggleVoucherActive(v.id, !v.active);
      tdAct.appendChild(tBtn);
    }

    const dBtn = document.createElement('button');
    dBtn.type = 'button';
    dBtn.className = 'btn-danger vch-mini-btn';
    dBtn.textContent = '✕';
    dBtn.title = 'Delete code';
    dBtn.onclick = () => deleteVoucherById(v.id);
    tdAct.appendChild(dBtn);

    tr.append(tdCode, tdType, tdUses, tdStatus, tdAct);
    tbody.appendChild(tr);
  });
}

function exportVouchersCsv() {
  if (!payAdminVouchers.length) {
    if (typeof showToast === 'function') showToast('No vouchers to export yet.');
    return;
  }
  const rows = [['Code', 'Type', 'Label', 'Uses', 'Max Uses', 'Active', 'Created']];
  payAdminVouchers.forEach(v => {
    rows.push([
      v.code,
      v.type,
      v.label || '',
      v.uses || 0,
      v.maxUses || (v.type === 'single' ? 1 : 'Unlimited'),
      v.active ? 'Yes' : 'No',
      v.createdAt ? new Date(v.createdAt).toISOString() : ''
    ]);
  });
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  if (typeof downloadBlob === 'function') {
    downloadBlob(new Blob([csv], { type: 'text/csv' }), `vouchers-${Date.now()}.csv`);
  }
}

/* ---------- Ledger & Revenue Summary ---------- */

function renderPayLedgerAdmin() {
  const s = payAdminSummary || { totalRevenue: 0, qrphCount: 0, voucherCount: 0, staffCount: 0, count4r: 0, countReceipt: 0 };
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText('pay-stat-revenue', formatPhp(s.totalRevenue || 0));
  setText('pay-stat-qrph', String(s.qrphCount || 0));
  setText('pay-stat-voucher', String(s.voucherCount || 0));
  setText('pay-stat-staff', String(s.staffCount || 0));
  setText('pay-stat-split', `4R Colour: ${s.count4r || 0} sessions · Receipt Strip: ${s.countReceipt || 0} sessions`);

  const tbody = document.getElementById('pay-ledger-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  if (!payAdminTransactions.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 4;
    td.className = 'vch-empty-cell';
    td.textContent = 'No unlocked payment or voucher sessions logged yet.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }
  payAdminTransactions.slice(0, 30).forEach(tx => {
    const tr = document.createElement('tr');
    const tdTime = document.createElement('td');
    tdTime.textContent = tx.paidAt ? new Date(tx.paidAt).toLocaleString() : '—';

    const tdStyle = document.createElement('td');
    tdStyle.textContent = tx.styleType === 'photo4r' ? '4R Colour' : 'Receipt Strip';

    const tdMethod = document.createElement('td');
    if (tx.method === 'voucher') tdMethod.textContent = `Voucher (${tx.voucherCode || 'Code'})`;
    else if (tx.method === 'staff_pin') tdMethod.textContent = 'Staff PIN Unlock';
    else if (tx.method === 'qrph_cam_ai') tdMethod.textContent = `Camera Receipt AI${tx.providerRef ? ' · ' + tx.providerRef : ''}`;
    else if (tx.method === 'qrph_cam_ocr') tdMethod.textContent = `Camera Receipt OCR${tx.providerRef ? ' · ' + tx.providerRef : ''}`;
    else if (tx.method === 'qrph_notify') tdMethod.textContent = 'Phone Auto-Verify (₱0)';
    else if (tx.method === 'qrph_paymongo') tdMethod.textContent = 'QRPh (PayMongo)';
    else if (tx.method === 'qrph_xendit') tdMethod.textContent = 'QRPh (Xendit)';
    else tdMethod.textContent = tx.method || 'Free';

    if (tx.receiptThumb && /^data:image\//i.test(tx.receiptThumb)) {
      const thumbImg = document.createElement('img');
      thumbImg.src = tx.receiptThumb;
      thumbImg.alt = 'Scanned receipt audit preview';
      thumbImg.className = 'pay-ledger-thumb';
      tdMethod.appendChild(document.createElement('br'));
      tdMethod.appendChild(thumbImg);
    }

    const tdAmt = document.createElement('td');
    tdAmt.className = 'tabular-num';
    tdAmt.textContent = tx.method === 'voucher' ? '₱0 (Voucher)' : formatPhp(tx.amountPhp || 0);

    tr.append(tdTime, tdStyle, tdMethod, tdAmt);
    tbody.appendChild(tr);
  });
}

function exportPayLedgerCsv() {
  if (!payAdminTransactions.length) {
    if (typeof showToast === 'function') showToast('No payment transactions to export yet.');
    return;
  }
  const rows = [['Time', 'Format', 'Method', 'Voucher Code', 'Amount PHP', 'Status']];
  payAdminTransactions.forEach(tx => {
    rows.push([
      tx.paidAt ? new Date(tx.paidAt).toISOString() : '',
      tx.styleType === 'photo4r' ? '4R Colour' : 'Receipt Strip',
      tx.method,
      tx.voucherCode || '',
      tx.amountPhp || 0,
      tx.status || 'paid'
    ]);
  });
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  if (typeof downloadBlob === 'function') {
    downloadBlob(new Blob([csv], { type: 'text/csv' }), `payment-ledger-${Date.now()}.csv`);
  }
}

async function resetPayLedger() {
  if (!confirm('Clear the payment transaction ledger? Voucher codes and prices will be kept.')) return;
  if (!payAdminToken && !(await ensurePayAdminAuth())) return;
  try {
    const res = await fetch('/api/pay/admin/ledger/reset', {
      method: 'POST',
      headers: payAuthHeaders()
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      payAdminTransactions = [];
      payAdminSummary = data.summary;
      renderPayLedgerAdmin();
      if (typeof showToast === 'function') showToast('Payment ledger cleared.');
    }
  } catch {}
}

/* ---------- Guest side: scan a voucher QR with the booth camera ---------- */
let voucherScanState = null;

function setVoucherScanStatus(msg) {
  const el = document.getElementById('voucher-scan-status');
  if (el) el.textContent = msg || '';
}

async function openVoucherScanner() {
  const modal = document.getElementById('voucher-scan-modal');
  if (!modal || typeof jsQR !== 'function') return;
  modal.classList.add('active');
  setVoucherScanStatus('Hold the voucher QR up to the camera.');
  let stream;
  try {
    stream = (await openCameraStream(1)).stream;
  } catch (err) {
    setVoucherScanStatus('Camera unavailable. Type the code instead.');
    return;
  }
  if (!modal.classList.contains('active')) {   // closed while the camera was opening
    stream.getTracks().forEach(t => t.stop());
    return;
  }
  const video = document.getElementById('voucher-scan-cam');
  const canvas = document.getElementById('voucher-scan-canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  video.srcObject = stream;
  await video.play().catch(() => {});

  const state = { stream, raf: 0, active: true, lastText: '' };
  voucherScanState = state;
  const tick = () => {
    if (!state.active) return;
    if (video.readyState >= 2) {
      const w = 360;
      const h = Math.round(w * (video.videoHeight || 480) / (video.videoWidth || 640));
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(video, 0, 0, w, h);
      const frame = ctx.getImageData(0, 0, w, h);
      const hit = jsQR(frame.data, w, h, { inversionAttempts: 'dontInvert' });
      if (hit && hit.data) {
        const text = String(hit.data).trim().toUpperCase();
        if (/^[A-Z0-9-]{4,32}$/.test(text)) {
          onVoucherScanned(text);
          return;
        }
        if (text !== state.lastText) {
          state.lastText = text;
          setVoucherScanStatus('That QR is not a voucher code.');
        }
      }
    }
    state.raf = requestAnimationFrame(tick);
  };
  state.raf = requestAnimationFrame(tick);
}

function stopVoucherScanner(closeModal) {
  if (voucherScanState) {
    voucherScanState.active = false;
    cancelAnimationFrame(voucherScanState.raf);
    voucherScanState.stream.getTracks().forEach(t => t.stop());
    voucherScanState = null;
  }
  const video = document.getElementById('voucher-scan-cam');
  if (video) video.srcObject = null;
  if (closeModal) {
    const modal = document.getElementById('voucher-scan-modal');
    if (modal) modal.classList.remove('active');
  }
}

function closeVoucherScanner() {
  stopVoucherScanner(true);
}

function onVoucherScanned(code) {
  stopVoucherScanner(true);
  const input = document.getElementById('pay-voucher-input');
  if (input) input.value = code;
  redeemGuestVoucher();
}

/* ---------- Cash at the counter (Admin toggle, stored on this booth) ---------- */
function setCashPayments(on) {
  config.paymentCashEnabled = !!on;
  if (typeof saveConfig === 'function') saveConfig();
  renderCashQr();
}

/* ---------- Reusable Cash QR (Payment Settings) ----------
   One 6-digit reusable voucher, unlimited uses, no expiry. It stays the same
   until someone removes it, so Save and Print always give the same code. */
function setCashQrError(msg) {
  const el = document.getElementById('cash-qr-error');
  if (el) el.textContent = msg || '';
}

function renderCashQr() {
  const code = config.cashQrCode || '';
  const codeEl = document.getElementById('cash-qr-code');
  if (codeEl) codeEl.textContent = code || 'No Cash QR yet.';
  const preview = document.getElementById('cash-qr-preview');
  if (preview) {
    preview.innerHTML = '';
    if (code && typeof qrcode === 'function') {
      const qr = qrcode(0, 'M');
      qr.addData(code);
      qr.make();
      preview.innerHTML = qr.createImgTag(4, 2);
    }
  }
  document.querySelectorAll('.cash-qr-create').forEach(b => { b.hidden = !!code; });
  document.querySelectorAll('.cash-qr-needs-code').forEach(b => { b.disabled = !code; });
}

async function createCashQr() {
  if (config.cashQrCode) return renderCashQr();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  setCashQrError('');
  try {
    if (!payAdminToken) {
      createLocalReusableVoucher(code, 0, 'Cash QR');
      if (!saveLocalVouchers()) throw new Error('Could not save the Cash QR on this device.');
    } else {
      const res = await fetch('/api/vouchers/batch', {
        method: 'POST',
        headers: payAuthHeaders(),
        body: JSON.stringify({ type: 'reusable', code, maxUses: 0, label: 'Cash QR' })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'Could not create the Cash QR.');
    }
    config.cashQrCode = code;
    if (typeof saveConfig === 'function') saveConfig();
  } catch (err) {
    setCashQrError(err.message || 'Could not create the Cash QR.');
  }
  renderCashQr();
}

// Thermal-width (80mm = 576 dots) label with the QR and its code.
async function buildCashQrCanvas(code) {
  const qr = qrcode(0, 'M');
  qr.addData(code);
  qr.make();
  const img = new Image();
  img.src = qr.createDataURL(10, 4);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 576;
  c.height = 720;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('CASH QR', 288, 70);
  ctx.font = '28px sans-serif';
  ctx.fillText('Scan at the payment screen', 288, 115);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 48, 150, 480, 480);
  ctx.font = 'bold 56px monospace';
  ctx.fillText(code, 288, 690);
  return c;
}

async function saveCashQr() {
  if (!config.cashQrCode) return;
  const canvas = await buildCashQrCanvas(config.cashQrCode);
  downloadDataUrl(canvas.toDataURL('image/png'), 'cash-qr.png');
}

async function printCashQr() {
  if (!config.cashQrCode) return;
  const canvas = await buildCashQrCanvas(config.cashQrCode);
  if (printerExpected()) {
    const r = await printWithRecovery(canvas, msg => showToast(msg), () => {});
    if (!r || !r.ok) setCashQrError('The thermal printer did not respond. Check it is on and paired.');
  } else {
    await browserPrint(canvas, false);
  }
}
