/* =========================================================
   MEMORY TAB — PWA OFFLINE APP SHELL & INSTALL CONTROLLER
   Manages Service Worker caching on Web/PWA browsers and
   respects bundled native iOS/Android wrappers.
   ========================================================= */

(function () {
  let deferredInstallPrompt = null;
  let swRegistration = null;
  let swActiveState = 'idle'; // 'native' | 'unsupported' | 'installing' | 'ready' | 'error'

  function isNativeWrapper() {
    const info = window.boothNativeInfo || {};
    if (info.isNative) return true;
    const host = (window.location && window.location.hostname) || '';
    if (host === 'appassets.androidplatform.net') return true;
    if (host === '127.0.0.1' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.boothNative) {
      return true;
    }
    return false;
  }

  function isStandalonePwa() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
      || (typeof navigator !== 'undefined' && navigator.standalone === true);
  }

  function isIosBrowser() {
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function updatePwaStatusUi() {
    const native = isNativeWrapper();
    const standalone = isStandalonePwa();
    const ios = isIosBrowser();
    const online = navigator.onLine !== false;

    const statusEl = document.getElementById('pwa-cache-status');
    const refreshBtn = document.getElementById('pwa-refresh-cache-btn');
    const installBtns = [
      document.getElementById('pwa-install-btn'),
      document.getElementById('pwa-admin-install-btn')
    ].filter(Boolean);

    const canShowInstall = !native && !standalone && (Boolean(deferredInstallPrompt) || ios);
    installBtns.forEach(btn => {
      btn.hidden = !canShowInstall;
    });

    if (refreshBtn) {
      refreshBtn.hidden = native || !('serviceWorker' in navigator);
    }

    if (!statusEl) return;
    if (native) {
      const platformName = (window.boothNativeInfo && window.boothNativeInfo.platform === 'android')
        ? 'Android App'
        : 'iOS / iPadOS App';
      statusEl.textContent = `${platformName} · All booth templates, fonts, and scripts are built into the app for offline use.`;
      return;
    }

    if (!('serviceWorker' in navigator)) {
      statusEl.textContent = 'Offline app caching is not supported in this browser.';
      return;
    }

    const netLabel = online ? 'Online' : 'Offline';
    if (swActiveState === 'ready') {
      statusEl.textContent = standalone
        ? `${netLabel} · Installed & cached on device for offline launch.`
        : `${netLabel} · Booth cached on device — refreshes and loads cleanly even without internet.`;
    } else if (swActiveState === 'installing') {
      statusEl.textContent = `${netLabel} · Preparing offline app cache…`;
    } else if (swActiveState === 'error') {
      statusEl.textContent = `${netLabel} · Offline app cache could not be updated right now.`;
    } else {
      statusEl.textContent = `${netLabel} · Checking offline cache…`;
    }
  }

  window.refreshPwaStatusUi = updatePwaStatusUi;

  window.triggerPwaInstall = async function () {
    if (isNativeWrapper() || isStandalonePwa()) return;
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          if (typeof showToast === 'function') showToast('Memory Tab installed for offline kiosk use.');
        }
      } catch (e) {
        console.warn('Install prompt interrupted:', e);
      }
      updatePwaStatusUi();
      return;
    }

    if (isIosBrowser()) {
      const modal = document.getElementById('ios-pwa-modal');
      if (modal) modal.classList.add('active');
    }
  };

  window.closeIosPwaModal = function () {
    const modal = document.getElementById('ios-pwa-modal');
    if (modal) modal.classList.remove('active');
  };

  window.refreshOfflineCache = async function () {
    if (isNativeWrapper()) {
      if (typeof showToast === 'function') showToast('App assets are already built into this native app.');
      return;
    }
    if (!('serviceWorker' in navigator)) return;
    if (navigator.onLine === false) {
      if (typeof showToast === 'function') showToast('Connect to internet first to download updates.');
      return;
    }

    const btn = document.getElementById('pwa-refresh-cache-btn');
    if (btn) btn.disabled = true;
    swActiveState = 'installing';
    updatePwaStatusUi();

    try {
      const reg = swRegistration || await navigator.serviceWorker.getRegistration('/sw.js') || await navigator.serviceWorker.register('/sw.js');
      swRegistration = reg;
      if (reg.active) {
        reg.active.postMessage({ type: 'REFRESH_CACHE' });
      }
      await reg.update();
      swActiveState = 'ready';
      if (typeof showToast === 'function') showToast('Offline booth cache refreshed.');
    } catch (e) {
      console.warn('Cache refresh failed:', e);
      swActiveState = 'error';
      if (typeof showToast === 'function') showToast('Could not refresh offline cache.');
    } finally {
      if (btn) btn.disabled = false;
      updatePwaStatusUi();
    }
  };

  async function initOfflineServiceWorker() {
    if (isNativeWrapper()) {
      swActiveState = 'native';
      updatePwaStatusUi();
      return;
    }
    if (!('serviceWorker' in navigator)) {
      swActiveState = 'unsupported';
      updatePwaStatusUi();
      return;
    }
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      swActiveState = 'unsupported';
      updatePwaStatusUi();
      return;
    }

    try {
      const hadController = Boolean(navigator.serviceWorker.controller);
      swActiveState = hadController ? 'ready' : 'installing';
      updatePwaStatusUi();

      let reloadedForSw = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloadedForSw) return;
        if (typeof window.builderOpenHistoryModal !== 'function' && navigator.onLine !== false) {
          reloadedForSw = true;
          window.location.reload();
        }
      });

      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
      swRegistration = reg;
      if (navigator.onLine !== false && typeof reg.update === 'function') {
        reg.update().catch(() => {});
      }
      if (reg.active) {
        swActiveState = 'ready';
      }
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        if (!next) return;
        next.addEventListener('statechange', () => {
          if (next.state === 'activated' || reg.active) {
            swActiveState = 'ready';
            updatePwaStatusUi();
          }
        });
      });
      await navigator.serviceWorker.ready;
      swActiveState = 'ready';
      updatePwaStatusUi();
    } catch (e) {
      console.warn('Service worker setup warning:', e);
      swActiveState = 'error';
      updatePwaStatusUi();
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updatePwaStatusUi();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updatePwaStatusUi();
  });

  window.addEventListener('online', updatePwaStatusUi);
  window.addEventListener('offline', updatePwaStatusUi);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initOfflineServiceWorker);
  } else {
    initOfflineServiceWorker();
  }
})();
