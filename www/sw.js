/* =========================================================
   MEMORY TAB — OFFLINE SERVICE WORKER (WEB / PWA)
   Caches the entire booth shell, scripts, vendor libraries,
   images, and bundled fonts so the app boots and works offline.
   ========================================================= */

const CACHE_NAME = 'memorytab-booth-v29';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/fonts.css',
  '/css/styles.css',
  '/vendor/qrcode.min.js',
  '/vendor/jsQR.js',
  '/vendor/licenseseat.min.js',
  '/js/config.js',
  '/js/theme.js',
  '/js/i18n.js',
  '/js/audio.js',
  '/js/templates.js',
  '/js/photo4r.js',
  '/js/signature-collections.js',
  '/js/layout-builder.js',
  '/js/layout-import.js',
  '/js/bluetooth.js',
  '/js/stats.js',
  '/js/gif-encoder.js',
  '/js/payments.js',
  '/js/guestbook.js',
  '/js/photo-vault.js',
  '/js/pwa.js',
  '/js/license.js',
  '/js/ccapi-simulator.js',
  '/js/external-camera.js',
  '/js/event-presets.js',
  '/js/app.js',
  '/js/start-video.js',
  '/js/start-editorial.js',
  '/assets/images/app-icon-32.png',
  '/assets/images/app-icon-64.png',
  '/assets/images/app-icon-180.png',
  '/assets/images/app-icon-192.png',
  '/assets/images/app-icon-512.png',
  '/assets/images/korean_photo_4r_editorial_1796914675635.jpg',
  '/assets/images/korean_photobooth_session_1796916829183.jpg',
  '/assets/images/korean_studio_start_hero_1796914673924.jpg',
  '/assets/images/korean_thermal_receipt_strip_1796914675152.jpg',
  '/assets/images/memorytab_booth_stage.svg',
  '/assets/images/studio_stilllife_hero_1796916577182.jpg',
  '/assets/audio/classic-dslr.mp3',
  '/assets/audio/vintage-film.mp3',
  '/assets/audio/korean-booth.mp3',
  '/assets/audio/soft-click.mp3',
  '/assets/audio/fun-party.mp3',
  '/assets/audio/countdown-tick.mp3',
  '/assets/audio/countdown-final.mp3',
  '/assets/audio/voices/voice-manifest.json',
  '/fonts/abril-fatface-400-normal-latin-ext.woff2',
  '/fonts/abril-fatface-400-normal-latin.woff2',
  '/fonts/alex-brush-400-normal-latin-ext.woff2',
  '/fonts/alex-brush-400-normal-latin.woff2',
  '/fonts/baloo-2-600-normal-latin-ext.woff2',
  '/fonts/baloo-2-600-normal-latin.woff2',
  '/fonts/baloo-2-800-normal-latin-ext.woff2',
  '/fonts/baloo-2-800-normal-latin.woff2',
  '/fonts/bebas-neue-400-normal-latin-ext.woff2',
  '/fonts/bebas-neue-400-normal-latin.woff2',
  '/fonts/caveat-700-normal-latin-ext.woff2',
  '/fonts/caveat-700-normal-latin.woff2',
  '/fonts/cinzel-600-normal-latin-ext.woff2',
  '/fonts/cinzel-600-normal-latin.woff2',
  '/fonts/cinzel-700-normal-latin-ext.woff2',
  '/fonts/cinzel-700-normal-latin.woff2',
  '/fonts/cinzel-900-normal-latin-ext.woff2',
  '/fonts/cinzel-900-normal-latin.woff2',
  '/fonts/comfortaa-500-normal-latin-ext.woff2',
  '/fonts/comfortaa-500-normal-latin.woff2',
  '/fonts/comfortaa-700-normal-latin-ext.woff2',
  '/fonts/comfortaa-700-normal-latin.woff2',
  '/fonts/courier-prime-400-italic-latin-ext.woff2',
  '/fonts/courier-prime-400-italic-latin.woff2',
  '/fonts/courier-prime-400-normal-latin-ext.woff2',
  '/fonts/courier-prime-400-normal-latin.woff2',
  '/fonts/courier-prime-700-normal-latin-ext.woff2',
  '/fonts/courier-prime-700-normal-latin.woff2',
  '/fonts/dancing-script-700-normal-latin-ext.woff2',
  '/fonts/dancing-script-700-normal-latin.woff2',
  '/fonts/fredoka-600-normal-latin-ext.woff2',
  '/fonts/fredoka-600-normal-latin.woff2',
  '/fonts/fredoka-700-normal-latin-ext.woff2',
  '/fonts/fredoka-700-normal-latin.woff2',
  '/fonts/libre-barcode-128-400-normal-latin.woff2',
  '/fonts/montserrat-400-normal-latin-ext.woff2',
  '/fonts/montserrat-400-normal-latin.woff2',
  '/fonts/montserrat-600-normal-latin-ext.woff2',
  '/fonts/montserrat-600-normal-latin.woff2',
  '/fonts/montserrat-700-normal-latin-ext.woff2',
  '/fonts/montserrat-700-normal-latin.woff2',
  '/fonts/pacifico-400-normal-latin-ext.woff2',
  '/fonts/pacifico-400-normal-latin.woff2',
  '/fonts/playfair-display-400-italic-latin-ext.woff2',
  '/fonts/playfair-display-400-italic-latin.woff2',
  '/fonts/playfair-display-600-normal-latin-ext.woff2',
  '/fonts/playfair-display-600-normal-latin.woff2',
  '/fonts/playfair-display-800-normal-latin-ext.woff2',
  '/fonts/playfair-display-800-normal-latin.woff2',
  '/fonts/playfair-display-900-normal-latin-ext.woff2',
  '/fonts/playfair-display-900-normal-latin.woff2',
  '/fonts/press-start-2p-400-normal-latin-ext.woff2',
  '/fonts/press-start-2p-400-normal-latin.woff2',
  '/fonts/righteous-400-normal-latin-ext.woff2',
  '/fonts/righteous-400-normal-latin.woff2',
  '/fonts/space-grotesk-400-normal-latin-ext.woff2',
  '/fonts/space-grotesk-400-normal-latin.woff2',
  '/fonts/space-grotesk-600-normal-latin-ext.woff2',
  '/fonts/space-grotesk-600-normal-latin.woff2',
  '/fonts/space-grotesk-700-normal-latin-ext.woff2',
  '/fonts/space-grotesk-700-normal-latin.woff2',
  '/fonts/vt323-400-normal-latin-ext.woff2',
  '/fonts/vt323-400-normal-latin.woff2',
  '/fonts/cormorant-garamond-400-italic-latin-ext.woff2',
  '/fonts/cormorant-garamond-400-italic-latin.woff2',
  '/fonts/cormorant-garamond-400-normal-latin-ext.woff2',
  '/fonts/cormorant-garamond-400-normal-latin.woff2',
  '/fonts/cormorant-garamond-600-normal-latin-ext.woff2',
  '/fonts/cormorant-garamond-600-normal-latin.woff2',
  '/fonts/cormorant-garamond-700-normal-latin-ext.woff2',
  '/fonts/cormorant-garamond-700-normal-latin.woff2',
  '/fonts/bodoni-moda-400-italic-latin-ext.woff2',
  '/fonts/bodoni-moda-400-italic-latin.woff2',
  '/fonts/bodoni-moda-400-normal-latin-ext.woff2',
  '/fonts/bodoni-moda-400-normal-latin.woff2',
  '/fonts/bodoni-moda-600-normal-latin-ext.woff2',
  '/fonts/bodoni-moda-600-normal-latin.woff2',
  '/fonts/bodoni-moda-800-normal-latin-ext.woff2',
  '/fonts/bodoni-moda-800-normal-latin.woff2',
  '/fonts/dm-sans-400-normal-latin-ext.woff2',
  '/fonts/dm-sans-400-normal-latin.woff2',
  '/fonts/dm-sans-500-normal-latin-ext.woff2',
  '/fonts/dm-sans-500-normal-latin.woff2',
  '/fonts/dm-sans-700-normal-latin-ext.woff2',
  '/fonts/dm-sans-700-normal-latin.woff2',
  '/fonts/poppins-400-normal-latin-ext.woff2',
  '/fonts/poppins-400-normal-latin.woff2',
  '/fonts/poppins-500-normal-latin-ext.woff2',
  '/fonts/poppins-500-normal-latin.woff2',
  '/fonts/poppins-600-normal-latin-ext.woff2',
  '/fonts/poppins-600-normal-latin.woff2',
  '/fonts/poppins-700-normal-latin-ext.woff2',
  '/fonts/poppins-700-normal-latin.woff2',
  '/fonts/libre-baskerville-400-italic-latin-ext.woff2',
  '/fonts/libre-baskerville-400-italic-latin.woff2',
  '/fonts/libre-baskerville-400-normal-latin-ext.woff2',
  '/fonts/libre-baskerville-400-normal-latin.woff2',
  '/fonts/libre-baskerville-700-normal-latin-ext.woff2',
  '/fonts/libre-baskerville-700-normal-latin.woff2',
  '/fonts/noto-sans-400-normal-latin-ext.woff2',
  '/fonts/noto-sans-400-normal-latin.woff2',
  '/fonts/noto-sans-500-normal-latin-ext.woff2',
  '/fonts/noto-sans-500-normal-latin.woff2',
  '/fonts/noto-sans-600-normal-latin-ext.woff2',
  '/fonts/noto-sans-600-normal-latin.woff2',
  '/fonts/noto-sans-700-normal-latin-ext.woff2',
  '/fonts/noto-sans-700-normal-latin.woff2'
];

async function populatePrecache() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(
    PRECACHE_URLS.map(async (url) => {
      try {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res && res.ok) {
          await cache.put(url, res);
        }
      } catch (_) {}
    })
  );
  // Also precache any real human voice recordings listed in voice-manifest.json
  try {
    const manifestRes = await cache.match('/assets/audio/voices/voice-manifest.json');
    if (manifestRes && manifestRes.ok) {
      const manifest = await manifestRes.json();
      const files = manifest && Array.isArray(manifest.files) ? manifest.files : [];
      await Promise.allSettled(
        files.map(async (file) => {
          if (typeof file !== 'string') return;
          const clean = file.trim().replace(/^.*[\\/]/, '');
          if (!clean || !/\.(mp3|wav)$/i.test(clean)) return;
          const voiceUrl = '/assets/audio/voices/' + clean;
          try {
            const res = await fetch(new Request(voiceUrl, { cache: 'reload' }));
            if (res && res.ok) await cache.put(voiceUrl, res);
          } catch (_) {}
        })
      );
    }
  } catch (_) {}
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    populatePrecache().then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event && event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data.type === 'REFRESH_CACHE') {
    event.waitUntil(populatePrecache());
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Only handle same-origin http/https requests; never intercept API calls or external uploads.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/__extcam_tmp/')) return;
  if (url.pathname === '/sw.js') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((networkRes) => {
        if (networkRes && networkRes.ok) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone)).catch(() => {});
        }
        return networkRes;
      }).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('/index.html'))
          || (await cache.match('/'))
          || Response.error();
      })
    );
    return;
  }

  // App code (/js/, /css/, /manifest.json) uses Network-First so updates to index.html and scripts always stay in sync online while working offline from cache.
  if (url.pathname.startsWith('/js/') || url.pathname.startsWith('/css/') || url.pathname === '/manifest.json') {
    event.respondWith(
      fetch(new Request(req, { cache: 'no-cache' })).then((networkRes) => {
        if (networkRes && networkRes.ok && (networkRes.type === 'basic' || networkRes.type === 'cors')) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, clone)).catch(() => {});
        }
        return networkRes;
      }).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(req, { ignoreSearch: false }))
          || (await cache.match(url.pathname))
          || Response.error();
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: false }).then(async (cached) => {
      if (cached) return cached;
      const cache = await caches.open(CACHE_NAME);
      const cachedByPath = await cache.match(url.pathname);
      if (cachedByPath) return cachedByPath;
      try {
        const net = await fetch(req);
        if (net && net.ok && (net.type === 'basic' || net.type === 'cors')) {
          cache.put(req, net.clone()).catch(() => {});
        }
        return net;
      } catch (err) {
        return Response.error();
      }
    })
  );
});
