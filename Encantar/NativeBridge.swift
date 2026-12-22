import Foundation

/// Injected native helpers: AirPrint to the Canon SELPHY CP1500 and saving
/// colour photos / GIFs to the iPad photo library.
enum NativeBridge {
    static let source = #"""
    (function () {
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
          window.webkit.messageHandlers.boothNative.postMessage({
            id: id, cmd: cmd, payload: payload || {}
          });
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
        return call('saveLicenseSnapshot', { snapshot: typeof snapshot === 'string' ? snapshot : JSON.stringify(snapshot || {}) });
      };
      window.booth.loadLicenseSnapshot = function () { return call('loadLicenseSnapshot', {}); };
      window.booth.clearLicenseSnapshot = function () { return call('clearLicenseSnapshot', {}); };
      // Independent external camera bridge (isolated from printing and licensing)
      window.booth.detectExternalCameras = function () { return call('detectExternalCameras', {}); };
      window.booth.selectExternalCamera = function (camera) { return call('selectExternalCamera', camera || {}); };
      window.booth.clearExternalCamera = function () { return call('clearExternalCamera', {}); };
      window.booth.getSavedExternalCamera = function () { return call('getSavedExternalCamera', {}); };
      window.booth.ccapiRequest = function (req) { return call('ccapiRequest', req || {}); };
      window.booth.releaseExternalCameraFile = function (token) { return call('releaseExternalCameraFile', { token: token || '' }); };
      window.booth.cancelCcapiRequests = function (scope) { return call('cancelCcapiRequests', { scope: scope || '' }); };

      // The web app calls window.print() for 4R jobs. Route those to AirPrint/native print.
      // Do NOT route thermal receipts here: Vozy/ESC-POS thermal printers need BLE ESC/POS bytes.
      var realPrint = window.print;
      window.print = function () {
        var box = document.getElementById('print-image-target');
        var img = box && box.querySelector('img');
        var mode = box && (box.className || '').match(/(^|\s)(mode-(?:4r-land|4r|2x6))(\s|$)/);
        var modeClass = mode ? mode[2] : '';
        if (!modeClass || !img || !img.src || img.src.indexOf('data:image/') !== 0 || !window.booth.print) {
          return realPrint ? realPrint() : undefined;
        }
        var page = (typeof photo4rPage === 'function' && typeof config !== 'undefined')
          ? photo4rPage(config.photo4rStyle) : null;
        var width = page && page.pageW ? page.pageW : 101.6;
        var height = page && page.pageH ? page.pageH : 152.4;
        return window.booth.print(img.src, width, height);
      };

      // Data-URL and Blob-URL downloads do not leave WKWebView cleanly on their own: route via native bridge.
      var originalClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download && this.href) {
          var filename = this.download;
          if (this.href.indexOf('data:image/') === 0 && window.booth.saveImage) {
            window.booth.saveImage(this.href, filename).catch(function (err) {
              if (typeof showToast === 'function') showToast('Could not save to Photos: ' + (err && err.message ? err.message : err));
            });
            return;
          }
          if (this.href.indexOf('blob:') === 0 && window.booth.saveFile) {
            fetch(this.href).then(function (r) { return r.blob(); }).then(function (blob) {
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
    """#
}
