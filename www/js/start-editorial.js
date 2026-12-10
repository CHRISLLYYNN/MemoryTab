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

  // Build the receipt strip: 8 cells, repeated once so the -50% loop is seamless.
  function buildStrip() {
    const frag = document.createDocumentFragment();
    for (let rep = 0; rep < 2; rep++) {
      for (let i = 0; i < 8; i++) {
        const cell = document.createElement('div');
        cell.className = 'ed-cell ed-cell-' + ((i % 4) + 1) + (i < 4 ? ' ed-bw' : ' ed-color');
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

  function onStartPage() {
    return page.classList.contains('active');
  }

  // Fill the rest of the screen below the header, so the layout never scrolls.
  function sizeToViewport() {
    const top = page.getBoundingClientRect().top;
    const h = Math.max(320, window.innerHeight - top);
    document.documentElement.style.setProperty('--ed-h', h + 'px');
  }

  function startPreview() {
    if (stream || starting) return;
    starting = true;
    openCameraStream(config.cameraZoom || 1)
      .then(function (result) {
        stream = result.stream;
        src.srcObject = stream;
        return src.play().catch(function () {});
      })
      .then(function () {
        ph.hidden = true;
        startCameraPreview('start', src, 'start-cam-preview', softZoom);
      })
      .catch(function (err) {
        console.warn('Start camera preview unavailable:', err);
        ph.hidden = false;
      })
      .finally(function () { starting = false; });
  }

  function stopPreview() {
    stopCameraPreview('start');
    if (stream) {
      stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null;
    }
    src.srcObject = null;
    ph.hidden = false;
  }

  function sync() {
    if (isEditorial() && onStartPage()) {
      sizeToViewport();
      stopPreview();   // no live camera on the start screen; the silhouette shows instead
    } else {
      stopPreview();
    }
  }

  // Admin dropdown preview: flip the layout class and sync camera immediately.
  window.previewStartLayout = function () {
    const sel = document.getElementById('cfg-start-layout');
    const v = sel ? sel.value : 'classic';
    document.body.classList.toggle('layout-editorial', v === 'editorial' || v === 'strip');
    document.body.classList.toggle('layout-strip', v === 'strip');
    sync();
  };

  buildStrip();

  new MutationObserver(sync).observe(page, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', function () { if (isEditorial() && onStartPage()) sizeToViewport(); });
  window.addEventListener('orientationchange', function () { if (isEditorial() && onStartPage()) sizeToViewport(); });
  sync();
})();
