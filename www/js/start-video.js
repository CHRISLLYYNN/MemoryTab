/* Start screen video: uploaded in admin, kept on this device (IndexedDB), shown only on the start page. */
(function () {
  var DB_NAME = 'memorytab-media', STORE = 'files', KEY = 'startVideo';
  var currentUrl = null;

  function openDb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function dbRun(mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction(STORE, mode);
        var req = fn(tx.objectStore(STORE));
        tx.oncomplete = function () { res(req ? req.result : undefined); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function dbGet() { return dbRun('readonly', function (s) { return s.get(KEY); }); }
  function dbPut(file) { return dbRun('readwrite', function (s) { return s.put(file, KEY); }); }
  function dbDel() { return dbRun('readwrite', function (s) { return s.delete(KEY); }); }

  function setStatus(text) {
    var el = document.getElementById('start-video-status');
    if (el) el.innerText = text;
  }

  function loadStartVideo() {
    var v = document.getElementById('start-fullscreen-video');
    return dbGet().then(function (file) {
      if (!file) {
        document.body.classList.remove('has-start-video');
        if (v) { v.removeAttribute('src'); v.load(); }
        setStatus('Using the default background.');
        return;
      }
      if (currentUrl) URL.revokeObjectURL(currentUrl);
      currentUrl = URL.createObjectURL(file);
      if (v) { v.src = currentUrl; v.load(); v.play && v.play().catch(function () {}); }
      document.body.classList.add('has-start-video');
      setStatus('Custom video saved (' + (file.size / 1048576).toFixed(1) + ' MB).');
    }).catch(function (e) { console.error(e); setStatus('Could not read the saved video.'); });
  }

  window.uploadStartVideo = function (input) {
    var file = input.files && input.files[0];
    if (!file) return;
    if (file.size > 40 * 1024 * 1024) {
      if (typeof notify === 'function') notify('That video is too large. Use a clip under 40 MB.');
      input.value = '';
      return;
    }
    dbPut(file).then(function () {
      input.value = '';
      return loadStartVideo();
    }).then(function () {
      if (typeof notify === 'function') notify('Start video saved.');
    }).catch(function (e) {
      console.error(e);
      if (typeof notify === 'function') notify('Could not save the video on this device.');
    });
  };

  window.removeStartVideo = function () {
    dbDel().then(loadStartVideo).then(function () {
      if (typeof notify === 'function') notify('Start video removed.');
    });
  };

  // Show the video only while the start page is the active page.
  var page = document.getElementById('page-start');
  function syncVisibility() {
    var onStart = page && page.classList.contains('active');
    var want = !!onStart && document.body.classList.contains('has-start-video');
    if (want !== document.body.classList.contains('on-start-video')) {   // only touch the class when it changes, avoids a loop
      document.body.classList.toggle('on-start-video', want);
    }
  }
  if (page) {
    new MutationObserver(syncVisibility).observe(page, { attributes: true, attributeFilter: ['class'] });
  }
  var bodyObs = new MutationObserver(syncVisibility);
  bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  loadStartVideo().then(syncVisibility);
})();
