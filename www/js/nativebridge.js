/* =========================================================
   ANDROID WEBVIEW BRIDGE
   Included by index.html on every platform, but only activates
   inside the Android wrapper (window.AndroidNative exists). It
   exposes the same window.booth / navigator.bluetooth contract
   that the iOS wrapper injects, routed into the Java bridges.
   ========================================================= */
(function () {
  if (!window.AndroidNative) return;   // iOS has its own injected bridge; web has none

  var ua = navigator.userAgent || '';
  var match = ua.match(/Android\s+([\d.]+)/i);
  window.boothNativeInfo = {
    systemVersion: match ? match[1] : '',
    appVersion: '1.0',
    appBuild: '1',
    isNative: true,
    platform: 'android'
  };

  window.webkit = window.webkit || {};
  window.webkit.messageHandlers = window.webkit.messageHandlers || {};
  if (!window.webkit.messageHandlers.boothNative) {
    window.webkit.messageHandlers.boothNative = {
      postMessage: function (payload) {
        if (window.AndroidNative && window.AndroidNative.post) {
          window.AndroidNative.post(JSON.stringify(payload));
        }
      }
    };
  }
  if (!window.webkit.messageHandlers.boothBle) {
    window.webkit.messageHandlers.boothBle = {
      postMessage: function (payload) {
        if (window.AndroidBle && window.AndroidBle.post) {
          window.AndroidBle.post(JSON.stringify(payload));
        }
      }
    };
  }

  /* ---------- printing + saving ---------- */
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
    window.booth.warmPrinter = function () {
      return call('warmPrinter', {});
    };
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
    window.booth.forgetPrinter = function () { return call('forgetPrinter', {}); };

    // The app calls window.print() for 4R jobs. Route those to Android's print dialog.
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

    // Data-URL and Blob-URL downloads cannot leave the WebView by themselves: save via native bridge.
    var originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download && this.href) {
        var filename = this.download;
        if (this.href.indexOf('data:image/') === 0 && window.booth.saveImage) {
          window.booth.saveImage(this.href, filename).catch(function (err) {
            if (typeof showToast === 'function') showToast('Could not save the image: ' + (err && err.message ? err.message : err));
          });
          return;
        }
        if (this.href.indexOf('blob:') === 0 && window.booth.saveFile) {
          fetch(this.href).then(function (r) { return r.blob(); }).then(function (blob) {
            var reader = new FileReader();
            reader.onloadend = function () {
              if (typeof reader.result === 'string') {
                window.booth.saveFile(reader.result, filename).catch(function () {});
              }
            };
            reader.readAsDataURL(blob);
          }).catch(function () {});
          return;
        }
      }
      return originalClick.apply(this, arguments);
    };
  })();

  /* ---------- Bluetooth ---------- */
  (function () {
    var seq = 0, pending = {};
    window.addEventListener('boothBleResponse', function (e) {
      var d = e.detail || {}, p = pending[d.id];
      if (!p) return;
      delete pending[d.id];
      if (d.ok) p.resolve(d.value);
      else p.reject(new Error(d.value || 'Bluetooth error'));
    });

    function call(cmd, payload) {
      return new Promise(function (resolve, reject) {
        var id = 'ble' + (++seq);
        pending[id] = { resolve: resolve, reject: reject };
        window.webkit.messageHandlers.boothBle.postMessage({
          id: id, cmd: cmd, payload: payload || {}
        });
      });
    }

    function makeCharacteristic(deviceId, serviceId, info) {
      return {
        uuid: info.uuid,
        properties: info.properties || {},
        writeValue: function (value) {
          var bytes = Array.prototype.slice.call(new Uint8Array(value));
          return call('write', {
            deviceId: deviceId, serviceId: serviceId, charId: info.id, data: bytes
          });
        },
        readValue: function () {
          return call('read', { deviceId: deviceId, serviceId: serviceId, charId: info.id });
        },
        startNotifications: function () { return Promise.resolve(); },
        stopNotifications: function () { return Promise.resolve(); }
      };
    }

    function makeService(deviceId, info) {
      var serviceId = info.id;
      return {
        uuid: info.uuid,
        getCharacteristics: function () {
          return call('getCharacteristics', { deviceId: deviceId, serviceId: serviceId })
            .then(function (list) {
              return list.map(function (c) { return makeCharacteristic(deviceId, serviceId, c); });
            });
        },
        getCharacteristic: function (uuid) {
          return this.getCharacteristics().then(function (list) {
            return list.find(function (c) { return c.uuid === uuid; });
          });
        }
      };
    }

    function makeDevice(info) {
      var deviceId = info.id, listeners = {};
      var gatt = {
        connected: true,
        connect: function () {
          return call('connect', { deviceId: deviceId }).then(function () {
            gatt.connected = true;
            return gatt;
          });
        },
        getPrimaryServices: function () {
          return call('getServices', { deviceId: deviceId }).then(function (list) {
            return list.map(function (s) { return makeService(deviceId, s); });
          });
        },
        getPrimaryService: function (uuid) {
          return gatt.getPrimaryServices().then(function (list) {
            return list.find(function (s) { return s.uuid === uuid; });
          });
        },
        disconnect: function () {
          gatt.connected = false;
          return call('disconnect', { deviceId: deviceId });
        }
      };

      var device = {
        id: deviceId,
        name: info.name || 'Vozy G80',
        gatt: gatt,
        addEventListener: function (type, fn) {
          (listeners[type] = listeners[type] || []).push(fn);
        },
        removeEventListener: function (type, fn) {
          listeners[type] = (listeners[type] || []).filter(function (f) { return f !== fn; });
        }
      };

      window.addEventListener('boothBleEvent', function (e) {
        var detail = e.detail || {};
        if (detail.deviceId !== deviceId) return;
        (listeners[detail.type] || []).forEach(function (fn) {
          fn({ target: device, type: detail.type });
        });
      });
      return device;
    }

    try {
      Object.defineProperty(navigator, 'bluetooth', {
        configurable: true,
        value: {
          scanPrinters: function () {
            return call('scanPrinters', {});
          },
          selectPrinter: function (info) {
            return Promise.resolve(makeDevice({ id: info.id, name: info.name }));
          },
          requestDevice: function () {
            return call('requestDevice', {}).then(makeDevice);
          },
          getDevices: function () {
            return call('getDevices', {}).then(function (list) { return list.map(makeDevice); });
          }
        }
      });
    } catch (e) {
      // Web Bluetooth is already present (e.g. a Chromium build); leave it alone.
    }
  })();
})();
