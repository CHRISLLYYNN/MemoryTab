const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

const indexHtml = read('www/index.html');
const swJs = read('www/sw.js');
const appJs = read('www/js/app.js');
const btJs = read('www/js/bluetooth.js');
const guestbookJs = read('www/js/guestbook.js');
const licenseJs = read('www/js/license.js');

const iosProjectYml = read('project.yml');
const iosInfoPlist = read('Encantar/Info.plist');
const iosNativeBridge = read('Encantar/NativeBridge.swift');
const iosWebViewController = read('Encantar/WebViewController.swift');
const iosBlePolyfill = read('Encantar/BlePolyfill.swift');
const iosBleBridge = read('Encantar/BleBridge.swift');
const iosLocalServer = read('Encantar/LocalServer.swift');
const iosSceneDelegate = read('Encantar/SceneDelegate.swift');

const androidGradle = read('android/app/build.gradle.kts');
const androidManifest = read('android/app/src/main/AndroidManifest.xml');
const androidNativeBridge = read('android/app/src/main/java/com/memorytab/photobooth/NativeBridge.kt');
const androidMainActivity = read('android/app/src/main/java/com/memorytab/photobooth/MainActivity.kt');
const androidBlePolyfill = read('android/app/src/main/java/com/memorytab/photobooth/BlePolyfill.kt');
const androidBleBridge = read('android/app/src/main/java/com/memorytab/photobooth/BleBridge.kt');
const androidPhoto4R = read('android/app/src/main/java/com/memorytab/photobooth/Photo4RPrinterManager.kt');

const iosWorkflow = read('.github/workflows/build.yml');
const androidWorkflow = read('.github/workflows/build-apk.yml');

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

function extractSwiftRawString(src) {
  const m = src.match(/static let source = #"""([\s\S]*?)"""#/);
  assert.ok(m, 'Could not extract Swift raw string block');
  return m[1];
}

function extractKotlinRawString(src) {
  const m = src.match(/val source:\s*String\s*=\s*"""([\s\S]*?)"""\.trimIndent\(\)/);
  assert.ok(m, 'Could not extract Kotlin raw string block');
  return m[1];
}

function runBlePolyfillScenario(polyfillCode, postName) {
  const posted = [];
  const listeners = {};
  const fakeWindow = {
    addEventListener(type, fn) {
      (listeners[type] = listeners[type] || []).push(fn);
    },
    dispatchEvent(evt) {
      (listeners[evt.type] || []).forEach(fn => fn(evt));
    }
  };
  if (postName === 'ios') {
    fakeWindow.webkit = {
      messageHandlers: {
        boothBle: {
          postMessage(msg) { posted.push(msg); }
        }
      }
    };
  } else {
    fakeWindow._androidBooth = {
      postBle(raw) { posted.push(JSON.parse(raw)); }
    };
  }
  const fakeNavigator = {};
  const ctx = vm.createContext({
    window: fakeWindow,
    navigator: fakeNavigator,
    Promise,
    Uint8Array,
    Error,
    CustomEvent: class CustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init && init.detail;
      }
    }
  });
  Object.defineProperty(ctx, 'navigator', { value: fakeNavigator, enumerable: true, configurable: true });
  vm.runInContext(polyfillCode, ctx);

  function reply(index, ok, value) {
    const req = posted[index];
    fakeWindow.dispatchEvent({
      type: 'boothBleResponse',
      detail: { id: req.id, ok, value }
    });
  }

  return { navigator: fakeNavigator, window: fakeWindow, posted, reply };
}

test('Both iOS and Android bundle the single shared root www/ directory', () => {
  assert.match(iosProjectYml, /resources:\s*\n\s*-\s*path:\s*www\b/);
  assert.match(iosProjectYml, /cp -R "\$\{SRCROOT\}\/www\/\."/);
  assert.match(androidGradle, /assets\.srcDirs\("src\/main\/assets",\s*"\.\.\/\.\.\/www"\)/);
});

test('Every script bundled in www/index.html exists on disk and is precached in www/sw.js', () => {
  const scriptMatches = [...indexHtml.matchAll(/<script\b[^>]*src="((?:js|vendor)\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(scriptMatches.length >= 20, 'Expected full modular script list in www/index.html');
  for (const rel of scriptMatches) {
    const full = path.join(root, 'www', rel);
    assert.ok(fs.existsSync(full), `Missing script on disk: www/${rel}`);
    assert.ok(swJs.includes(`'/${rel}'`), `Missing script in sw.js PRECACHE_URLS: /${rel}`);
  }
});

test('Both CI workflows verify core feature modules in packaged iOS IPA and Android APK', () => {
  const requiredModules = [
    'license.js',
    'layout-builder.js',
    'guestbook.js',
    'event-presets.js',
    'signature-collections.js',
    'photo-vault.js',
    'external-camera.js'
  ];
  for (const mod of requiredModules) {
    assert.ok(iosWorkflow.includes(mod), `iOS CI workflow must verify ${mod}`);
    assert.ok(androidWorkflow.includes(mod), `Android CI workflow must verify ${mod}`);
  }
});

test('iOS and Android versions and build numbers are aligned (1.4 / build 5)', () => {
  assert.match(iosInfoPlist, /<key>CFBundleShortVersionString<\/key>\s*<string>1\.4<\/string>/);
  assert.match(iosInfoPlist, /<key>CFBundleVersion<\/key>\s*<string>5<\/string>/);
  assert.match(androidGradle, /versionCode\s*=\s*5\b/);
  assert.match(androidGradle, /versionName\s*=\s*"1\.4"/);
  assert.match(androidMainActivity, /appVersionName:\s*String\s*=\s*"1\.4"/);
  assert.match(androidMainActivity, /appBuildNumber:\s*String\s*=\s*"5"/);
});

test('Common native bridge JS API & native command handlers match between iOS and Android', () => {
  const sharedBridgeMethods = [
    'print',
    'warmPrinter',
    'saveImage',
    'saveFile',
    'startCamera',
    'startMicrophone',
    'forgetPrinter',
    'getLicenseDeviceId',
    'getLicenseDeviceInfo',
    'saveLicenseSnapshot',
    'loadLicenseSnapshot',
    'clearLicenseSnapshot',
    'detectExternalCameras',
    'selectExternalCamera',
    'clearExternalCamera',
    'getSavedExternalCamera',
    'ccapiRequest',
    'releaseExternalCameraFile',
    'cancelCcapiRequests'
  ];
  for (const method of sharedBridgeMethods) {
    assert.ok(iosNativeBridge.includes(`window.booth.${method}`), `iOS NativeBridge missing window.booth.${method}`);
    assert.ok(androidNativeBridge.includes(`window.booth.${method}`), `Android NativeBridge missing window.booth.${method}`);
    assert.ok(iosWebViewController.includes(`case "${method}":`), `iOS WebViewController missing case "${method}"`);
    assert.ok(androidMainActivity.includes(`"${method}" ->`), `Android MainActivity missing "${method}" ->`);
  }

  // Platform-specific 4R & WebView fallback commands preserved
  for (const androidOnly of ['discoverPhoto4RPrinters', 'selectPhoto4RPrinter', 'getPhoto4RPrinterStatus', 'forgetPhoto4RPrinter']) {
    assert.ok(androidNativeBridge.includes(`window.booth.${androidOnly}`));
    assert.ok(androidMainActivity.includes(`"${androidOnly}" ->`));
  }
  assert.ok(androidNativeBridge.includes(`call('printWebView', {})`), 'Android window.print fallback must invoke printWebView');
  assert.ok(androidMainActivity.includes(`"printWebView" ->`), 'Android MainActivity must handle printWebView via PrintManager');
});

test('window.boothNativeInfo includes explicit platform identifier on both iOS and Android', () => {
  assert.match(iosWebViewController, /window\.boothNativeInfo\s*=\s*\{[^}]*platform:\s*'ios'/);
  assert.match(androidMainActivity, /\.put\("platform",\s*"android"\)/);
});

test('iOS LocalServer self-recovers on failure/cancellation and foreground wake', () => {
  assert.match(iosLocalServer, /stateUpdateHandler\s*=/);
  assert.match(iosLocalServer, /self\?\.listener\s*=\s*nil/);
  assert.match(iosSceneDelegate, /sceneWillEnterForeground[\s\S]*LocalServer\.shared\.start\(\)/);
});

test('Android MainActivity queues concurrent permissions safely, handles RECORD_AUDIO, and writes Pending Downloads', () => {
  assert.match(androidMainActivity, /permissionQueue\s*=/);
  assert.match(androidMainActivity, /pumpPermissionQueue\(\)/);
  assert.match(androidMainActivity, /Manifest\.permission\.RECORD_AUDIO/);
  assert.match(androidMainActivity, /MediaStore\.Downloads\.IS_PENDING/);
  assert.match(androidMainActivity, /inferMimeType\(/);
  assert.match(androidMainActivity, /override fun onResume\(\)[\s\S]*applyImmersiveMode\(\)/);
  assert.match(androidManifest, /android\.permission\.RECORD_AUDIO/);
  assert.match(androidManifest, /android\.permission\.CAMERA/);
  assert.match(androidManifest, /android\.permission\.BLUETOOTH_CONNECT/);
  assert.match(androidManifest, /android\.permission\.BLUETOOTH_SCAN/);
});

test('iOS and Android BLE polyfills have identical runtime behavior for UUID casing, write variants, and gatt state', async () => {
  const scenarios = [
    { name: 'ios', env: runBlePolyfillScenario(extractSwiftRawString(iosBlePolyfill), 'ios') },
    { name: 'android', env: runBlePolyfillScenario(extractKotlinRawString(androidBlePolyfill), 'android') }
  ];

  for (const { name, env } of scenarios) {
    const devPromise = env.navigator.bluetooth.getDevices();
    assert.equal(env.posted[0].cmd, 'getDevices', `${name}: first command should be getDevices`);
    env.reply(0, true, [{ id: 'DEV1', name: 'Vozy G80', connected: false }]);
    const devices = await devPromise;
    assert.equal(devices.length, 1);
    assert.equal(devices[0].gatt.connected, false, `${name}: initial connected state must reflect payload`);

    const connectP = devices[0].gatt.connect();
    env.reply(1, true, true);
    await connectP;
    assert.equal(devices[0].gatt.connected, true, `${name}: gatt.connected true after connect()`);

    // Lowercase lookup against uppercase native UUID (CoreBluetooth / Android GATT parity)
    const svcP = devices[0].gatt.getPrimaryService('000018f0-0000-1000-8000-00805f9b34fb');
    env.reply(2, true, [{ id: 'SVC1', uuid: '000018F0-0000-1000-8000-00805F9B34FB' }]);
    const svc = await svcP;
    assert.ok(svc, `${name}: case-insensitive service lookup must resolve`);

    const charP = svc.getCharacteristic('00002af1-0000-1000-8000-00805f9b34fb');
    env.reply(3, true, [{ id: 'CHR1', uuid: '00002AF1-0000-1000-8000-00805F9B34FB', properties: { write: true, writeWithoutResponse: true } }]);
    const chr = await charP;
    assert.ok(chr, `${name}: case-insensitive characteristic lookup must resolve`);
    assert.equal(typeof chr.writeValue, 'function');
    assert.equal(typeof chr.writeValueWithResponse, 'function');
    assert.equal(typeof chr.writeValueWithoutResponse, 'function');

    const wP = chr.writeValueWithoutResponse(new Uint8Array([0x1b, 0x40]).buffer);
    env.reply(4, true, true);
    await wP;
    assert.equal(env.posted[4].cmd, 'write');
    assert.deepEqual(Array.from(env.posted[4].payload.data), [0x1b, 0x40]);

    let disconnectedFired = false;
    devices[0].addEventListener('gattserverdisconnected', () => { disconnectedFired = true; });
    env.window.dispatchEvent({ type: 'boothBleEvent', detail: { deviceId: 'DEV1', type: 'gattserverdisconnected' } });
    assert.equal(disconnectedFired, true, `${name}: gattserverdisconnected listener invoked`);
    assert.equal(devices[0].gatt.connected, false, `${name}: gatt.connected reset to false on disconnect`);
  }

  assert.match(iosBleBridge, /"connected": peripheral\.state == \.connected/);
  assert.match(androidBleBridge, /\.put\("connected",\s*connectedState\[savedAddr\] == true\)/);
});

test('Guestbook flow uses shared Style Selection placement and calls native camera & microphone preflight', () => {
  const startPageChunk = indexHtml.slice(indexHtml.indexOf('<div id="page-start"'), indexHtml.indexOf('<div id="page-style"'));
  const stylePageChunk = indexHtml.slice(indexHtml.indexOf('<div id="page-style"'), indexHtml.indexOf('<div id="page-layout"'));
  assert.ok(!startPageChunk.includes('openStandaloneGuestbook'), 'Guestbook must NOT appear on Welcome/Start screen');
  assert.ok(!startPageChunk.includes('style-gb-section'), 'Guestbook section must NOT appear on Welcome/Start screen');
  assert.ok(stylePageChunk.includes('id="style-gb-section"'), 'Guestbook section must live inside Style Selection screen');
  assert.ok(stylePageChunk.includes('openStandaloneGuestbook(\'audio\')'));
  assert.ok(stylePageChunk.includes('openStandaloneGuestbook(\'video\')'));
  assert.ok(stylePageChunk.includes('Create More Memories'));
  assert.ok(guestbookJs.includes('window.booth.startCamera'));
  assert.ok(guestbookJs.includes('window.booth.startMicrophone'));
  assert.ok(!guestbookJs.includes('iPad Settings'), 'Guestbook permission error must use device-neutral phrasing');
});

test('4R photo printing stays isolated from BLE thermal receipts across iOS and Android', () => {
  assert.match(appJs, /const bluetoothMode = printerExpected\(\) && !photoMode/);
  assert.match(appJs, /if \(photoMode && window\.booth && typeof window\.booth\.print === 'function'\)/);
  assert.match(androidPhoto4R, /Never accesses Bluetooth\/BLE, Vozy G80/);
  assert.match(iosNativeBridge, /Do NOT route thermal receipts here/);
});

test('Shared UI labels and header printer status pill adapt cleanly for Android vs iOS at runtime', () => {
  for (const [platform, expectedLabel] of [
    ['android', '4×6 Printer Ready'],
    ['ios', 'AirPrint (Wi-Fi)']
  ]) {
    const pillEl = { className: '' };
    const textEl = { innerText: '' };
    const win = {
      boothNativeInfo: { platform },
      booth: platform === 'android' ? { discoverPhoto4RPrinters() {} } : {}
    };
    const sandbox = {
      window: win,
      navigator: {},
      document: {
        getElementById(id) {
          if (id === 'printer-pill') return pillEl;
          if (id === 'printer-pill-text') return textEl;
          return null;
        }
      },
      config: { enableColorPhoto: true, enableReceiptStrip: false, printerName: '' },
      console
    };
    vm.runInNewContext(btJs, sandbox);
    sandbox.updatePrinterPill();
    assert.equal(textEl.innerText, expectedLabel, `Expected ${expectedLabel} on ${platform}`);
  }
  assert.ok(appJs.includes('function isAndroidPlatform()'));
  assert.ok(licenseJs.includes("nativeMeta.platform === 'android' ? 'MemoryTab Android'"));
  assert.ok(!licenseJs.includes('Verify iPad Date & Time'));
});

(async () => {
  let passed = 0;
  for (const t of tests) {
    await t.fn();
    passed += 1;
    console.log(`PASS: ${t.name}`);
  }
  console.log(`\nAll ${passed} cross-platform parity assertions passed.`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
