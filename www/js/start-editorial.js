/* Editorial start layout: live camera preview + animated receipt strip.
   Only active when body.layout-editorial is set (Admin > Start Screen Layout).
   The camera runs only while the start page is showing, and is released when
   the guest leaves it, so the booth camera is free for the capture step. */
(function () {
  const page = document.getElementById('page-start');
  const src = document.getElementById('start-cam-src');
  const ph = document.getElementById('start-cam-ph');
  const strip = document.getElementById('ed-strip');
  if (!page || !src || !strip) return;

  let stream = null;
  let starting = false;
  let previewSeq = 0;
  let hwZoom = 1;

  function startSoftZoom() {
    const target = (typeof config !== 'undefined' && config.cameraZoom) ? config.cameraZoom : 1;
    return Math.max(1, target / (hwZoom || 1));
  }

  // Build the receipt strip: 8 cells, repeated once so the -50% loop is seamless.
  function buildStrip() {
    const frag = document.createDocumentFragment();
    for (let rep = 0; rep < 2; rep++) {
      for (let i = 0; i < 8; i++) {
        const cell = document.createElement('div');
        const idx = (i % 4) + 1;
        cell.className = 'ed-cell ed-cell-' + idx + (i < 4 ? ' ed-bw' : ' ed-color');
        cell.dataset.frame = '0' + idx;
        cell.dataset.kind = i < 4 ? 'BW' : '4R';
        frag.appendChild(cell);
      }
    }
    strip.appendChild(frag);
    // Perforation line across the feed: used by the thermal strip's tear loop.
    const tear = document.createElement('div');
    tear.className = 'ed-tear';
    tear.setAttribute('aria-hidden', 'true');
    strip.parentElement.appendChild(tear);
  }

  function isEditorial() {
    return document.body.classList.contains('layout-editorial');
  }

  function isStripOnly() {
    return document.body.classList.contains('layout-strip');
  }

  function onStartPage() {
    return page.classList.contains('active');
  }

  // Fill the rest of the screen below the header, so the layout never scrolls.
  function sizeToViewport() {
    const top = page.getBoundingClientRect().top;
    const h = Math.max(320, window.innerHeight - top);
    document.documentElement.style.setProperty('--ed-h', h + 'px');
  }

  function waitForFirstFrame(videoEl, seq) {
    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) return Promise.resolve();
    return new Promise(function (resolve) {
      let done = false;
      function finish() {
        if (done) return;
        done = true;
        videoEl.removeEventListener('loadeddata', onReady);
        videoEl.removeEventListener('playing', onReady);
        resolve();
      }
      function onReady() {
        if (seq !== previewSeq || videoEl.readyState >= 2) finish();
      }
      videoEl.addEventListener('loadeddata', onReady);
      videoEl.addEventListener('playing', onReady);
      setTimeout(finish, 800);
    });
  }

  function startPreview() {
    if (stream || starting) return;
    starting = true;
    const seq = ++previewSeq;
    const zoom = (typeof config !== 'undefined' && config.cameraZoom) ? config.cameraZoom : 1;
    openCameraStream(zoom)
      .then(function (result) {
        if (seq !== previewSeq || !isEditorial() || isStripOnly() || !onStartPage()) {
          if (result && result.stream) {
            result.stream.getTracks().forEach(function (t) { t.stop(); });
          }
          return null;
        }
        stream = result.stream;
        hwZoom = (result && result.hw) || 1;
        src.srcObject = stream;
        return src.play().catch(function () {});
      })
      .then(function () {
        if (seq !== previewSeq || !stream) return null;
        startCameraPreview('start', src, 'start-cam-preview', startSoftZoom);
        return waitForFirstFrame(src, seq);
      })
      .then(function () {
        if (seq !== previewSeq || !stream) return;
        if (ph) ph.hidden = true;
      })
      .catch(function (err) {
        if (seq !== previewSeq) return;
        console.warn('Start camera preview unavailable:', err);
        if (ph) ph.hidden = false;
      })
      .finally(function () {
        if (seq === previewSeq) starting = false;
      });
  }

  function stopPreview() {
    previewSeq++;
    starting = false;
    hwZoom = 1;
    stopCameraPreview('start');
    if (stream) {
      stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null;
    }
    src.srcObject = null;
    const cv = document.getElementById('start-cam-preview');
    if (cv) {
      const ctx = cv.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
    }
    if (ph) ph.hidden = false;
  }

  function sync() {
    if (isEditorial() && onStartPage()) {
      sizeToViewport();
      if (isStripOnly()) {
        stopPreview();
      } else {
        startPreview();
      }
    } else {
      stopPreview();
    }
  }

  const SHOWCASE_LAYOUTS = ['editorial-reveal', 'photo-strip-unfold', 'colorful-shape-play'];

  window.isShowcaseStartLayout = function (v) {
    return SHOWCASE_LAYOUTS.indexOf(v) !== -1;
  };

  window.applyStartLayoutClasses = function (v) {
    const val = v || 'classic';
    const isEd = val === 'editorial' || val === 'strip';
    const isShowcase = SHOWCASE_LAYOUTS.indexOf(val) !== -1;
    document.body.classList.toggle('layout-editorial', isEd);
    document.body.classList.toggle('layout-strip', val === 'strip');
    document.body.classList.toggle('layout-showcase', isShowcase);
    SHOWCASE_LAYOUTS.forEach(function (id) {
      document.body.classList.toggle('layout-' + id, val === id);
    });
  };

  // Admin dropdown preview: flip the layout class and sync camera/showcase immediately.
  window.previewStartLayout = function () {
    const sel = document.getElementById('cfg-start-layout');
    const v = sel ? sel.value : 'classic';
    window.applyStartLayoutClasses(v);
    if (typeof syncStartShowcase === 'function') syncStartShowcase(v, true);
    sync();
    if (typeof renderWelcomePreviewStage === 'function') renderWelcomePreviewStage();
  };

  buildStrip();

  new MutationObserver(sync).observe(page, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', function () { if (isEditorial() && onStartPage()) sizeToViewport(); });
  window.addEventListener('orientationchange', function () { if (isEditorial() && onStartPage()) sizeToViewport(); });
  sync();
})();
