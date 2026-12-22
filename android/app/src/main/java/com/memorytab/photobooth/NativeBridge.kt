package com.memorytab.photobooth

/**
 * Injected native helpers for Android Print Service (Canon SELPHY CP1500),
 * saving photos/GIFs/backups to device storage, and runtime camera access.
 */
object NativeBridge {
    val source: String = """
    (function () {
      if (window.__boothNativePolyfilled) return;
      window.__boothNativePolyfilled = true;

      var seq = 0, pending = {};
      window.addEventListener('boothNativeResponse', function (e) {
        var d = e.detail || {}, p = pending[d.id];
        if (!p) return;
        delete pending[d.id];
        if (d.ok) p.resolve(d.value);
        else p.reject(new Error(d.value || 'Native command failed'));
      });

      function call(cmd, payload) {
        return new Promise(function (resolve, reject) {
          var id = 'nat' + (++seq);
          pending[id] = { resolve: resolve, reject: reject };
          try {
            window._androidBooth.postNative(JSON.stringify({
              id: id, cmd: cmd, payload: payload || {}
            }));
          } catch (err) {
            delete pending[id];
            reject(err);
          }
        });
      }

      window.booth = window.booth || {};
      window.booth.print = function (dataUrl, widthMm, heightMm) {
        return call('print', {
          dataUrl: dataUrl,
          widthMm: widthMm || 101.6,
          heightMm: heightMm || 152.4
        });
      };
      window.booth.saveImage = function (dataUrl, filename) {
        return call('saveImage', { dataUrl: dataUrl, filename: filename || 'memorytab.png' });
      };
      window.booth.saveFile = function (dataUrl, filename) {
        return call('saveFile', { dataUrl: dataUrl, filename: filename || 'memorytab-export.zip' });
      };
      window.booth.startCamera = function () { return call('startCamera', {}); };
      window.booth.startMicrophone = function () { return call('startMicrophone', {}); };
      window.booth.warmPrinter = function () { return call('warmPrinter', {}); };
      window.booth.forgetPrinter = function () { return call('forgetPrinter', {}); };
      window.booth.getLicenseDeviceId = function () { return call('getLicenseDeviceId', {}); };
      window.booth.getLicenseDeviceInfo = function () { return call('getLicenseDeviceInfo', {}); };
      window.booth.saveLicenseSnapshot = function (snapshot) {
        return call('saveLicenseSnapshot', {
          snapshot: typeof snapshot === 'string' ? snapshot : JSON.stringify(snapshot || {})
        });
      };
      window.booth.loadLicenseSnapshot = function () { return call('loadLicenseSnapshot', {}); };
      window.booth.clearLicenseSnapshot = function () { return call('clearLicenseSnapshot', {}); };
      // Dedicated 4R color photo printer management (USB & Wi-Fi only; separate from BLE receipt printing)
      window.booth.discoverPhoto4RPrinters = function () { return call('discoverPhoto4RPrinters', {}); };
      window.booth.selectPhoto4RPrinter = function (printer) { return call('selectPhoto4RPrinter', printer || {}); };
      window.booth.getPhoto4RPrinterStatus = function () { return call('getPhoto4RPrinterStatus', {}); };
      window.booth.forgetPhoto4RPrinter = function () { return call('forgetPhoto4RPrinter', {}); };
      // Independent external camera bridge (isolated from 4R printing, BLE receipts, and licensing)
      window.booth.detectExternalCameras = function () { return call('detectExternalCameras', {}); };
      window.booth.selectExternalCamera = function (camera) { return call('selectExternalCamera', camera || {}); };
      window.booth.clearExternalCamera = function () { return call('clearExternalCamera', {}); };
      window.booth.getSavedExternalCamera = function () { return call('getSavedExternalCamera', {}); };
      window.booth.ccapiRequest = function (req) { return call('ccapiRequest', req || {}); };
      window.booth.releaseExternalCameraFile = function (token) { return call('releaseExternalCameraFile', { token: token || '' }); };
      window.booth.cancelCcapiRequests = function (scope) { return call('cancelCcapiRequests', { scope: scope || '' }); };

      // Route 4R window.print() jobs through Android's native PrintHelper, and fallback web prints via PrintManager.
      window.print = function () {
        var box = document.getElementById('print-image-target');
        var img = box && box.querySelector('img');
        var photoClass = box && /(^|\s)mode-(4r|4r-land|2x6)(\s|$)/.test(box.className);
        if (!photoClass || !img || !img.src || img.src.indexOf('data:image/') !== 0 || !window.booth.print) {
          return call('printWebView', {});
        }
        var page = (typeof photo4rPage === 'function' && typeof config !== 'undefined')
          ? photo4rPage(config.photo4rStyle) : null;
        var width = page && page.pageW ? page.pageW : 101.6;
        var height = page && page.pageH ? page.pageH : 152.4;
        return window.booth.print(img.src, width, height);
      };

      // Handle data-URL and blob-URL downloads inside WebView cleanly
      var originalClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download && this.href) {
          var filename = this.download;
          if (this.href.indexOf('data:image/') === 0 && window.booth.saveImage) {
            window.booth.saveImage(this.href, filename).catch(function (err) {
              if (typeof showToast === 'function') showToast('Could not save image: ' + (err && err.message ? err.message : err));
            });
            return;
          }
          if (this.href.indexOf('blob:') === 0 && window.booth.saveFile) {
            var href = this.href;
            fetch(href).then(function (r) { return r.blob(); }).then(function (blob) {
              var reader = new FileReader();
              reader.onloadend = function () {
                if (typeof reader.result === 'string') {
                  window.booth.saveFile(reader.result, filename).catch(function (err) {
                    if (typeof showToast === 'function') showToast('Could not export file: ' + (err && err.message ? err.message : err));
                  });
                }
              };
              reader.readAsDataURL(blob);
            }).catch(function (err) {
              if (typeof showToast === 'function') showToast('Could not read export file: ' + (err && err.message ? err.message : err));
            });
            return;
          }
        }
        return originalClick.apply(this, arguments);
      };
    })();
    """.trimIndent()
}
