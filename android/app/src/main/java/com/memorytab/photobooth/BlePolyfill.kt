package com.memorytab.photobooth

/**
 * Injected at document start before any page script runs.
 * Polyfills navigator.bluetooth using the native Android BleBridge.
 */
object BlePolyfill {
    val source: String = """
    (function () {
      if (window.__boothBlePolyfilled) return;
      window.__boothBlePolyfilled = true;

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
          try {
            window._androidBooth.postBle(JSON.stringify({
              id: id, cmd: cmd, payload: payload || {}
            }));
          } catch (err) {
            delete pending[id];
            reject(err);
          }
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
          writeValueWithResponse: function (value) {
            return this.writeValue(value);
          },
          writeValueWithoutResponse: function (value) {
            return this.writeValue(value);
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
                return (list || []).map(function (c) { return makeCharacteristic(deviceId, serviceId, c); });
              });
          },
          getCharacteristic: function (uuid) {
            var target = String(uuid || '').toLowerCase();
            return this.getCharacteristics().then(function (list) {
              return list.find(function (c) { return String(c.uuid || '').toLowerCase() === target; });
            });
          }
        };
      }

      function makeDevice(info) {
        var deviceId = info.id, listeners = {};
        var gatt = {
          connected: !!info.connected,
          connect: function () {
            return call('connect', { deviceId: deviceId }).then(function () {
              gatt.connected = true;
              return gatt;
            });
          },
          getPrimaryServices: function () {
            return call('getServices', { deviceId: deviceId }).then(function (list) {
              return (list || []).map(function (s) { return makeService(deviceId, s); });
            });
          },
          getPrimaryService: function (uuid) {
            var target = String(uuid || '').toLowerCase();
            return gatt.getPrimaryServices().then(function (list) {
              return list.find(function (s) { return String(s.uuid || '').toLowerCase() === target; });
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
          if (detail.type === 'gattserverdisconnected') gatt.connected = false;
          (listeners[detail.type] || []).forEach(function (fn) {
            fn({ target: device, type: detail.type });
          });
        });
        return device;
      }

      Object.defineProperty(navigator, 'bluetooth', {
        configurable: true,
        value: {
          scanPrinters: function () {
            return call('scanPrinters', {});
          },
          selectPrinter: function (info) {
            return Promise.resolve(makeDevice({
              id: info && info.id,
              name: info && info.name
            }));
          },
          requestDevice: function () {
            return call('requestDevice', {}).then(makeDevice);
          },
          getDevices: function () {
            return call('getDevices', {}).then(function (list) {
              return (list || []).map(makeDevice);
            });
          }
        }
      });
    })();
    """.trimIndent()
}
