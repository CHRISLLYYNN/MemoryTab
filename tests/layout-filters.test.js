const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function loadAppFilterHelpers() {
  const sigCode = fs.readFileSync(path.join(root, 'www/js/signature-collections.js'), 'utf8');
  const photo4rCode = fs.readFileSync(path.join(root, 'www/js/photo4r.js'), 'utf8');
  const appCode = fs.readFileSync(path.join(root, 'www/js/app.js'), 'utf8');

  const noop = () => {};
  const stubEl = () => ({
    style: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    appendChild: noop,
    remove: noop,
    setAttribute: noop,
    getAttribute: () => null,
    addEventListener: noop,
    querySelector: () => null,
    querySelectorAll: () => [],
    innerHTML: '',
    textContent: '',
    value: '',
    width: 0,
    height: 0,
    getContext: () => ({})
  });

  const sandbox = {
    console, Math, Date, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout, clearTimeout, devicePixelRatio: 1,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    document: {
      documentElement: {},
      body: stubEl(),
      createElement: stubEl,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: noop
    },
    window: { addEventListener: noop, location: { href: 'http://localhost:3000/' }, devicePixelRatio: 1 },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    navigator: { userAgent: 'node' },
    config: {
      eventTitle: 'Test Event',
      eventSub: '2026',
      eventNote: '',
      paperWidth: 576,
      customLayouts4R: [],
      customReceiptLayouts: [],
      order4RTemplates: [],
      selected4RTemplates: [],
      designSettings4R: {},
      enabled4RTemplates: {},
      enabledLayouts: {}
    },
    layoutDesignImages4R: {},
    layoutDesignImages: {},
    NATIVE_H: 1100,
    thumbMode: false,
    blankMode: false,
    showToast: noop,
    notify: noop
  };
  sandbox.window.document = sandbox.document;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  vm.runInContext(sigCode, sandbox, { filename: 'www/js/signature-collections.js' });
  vm.runInContext(photo4rCode, sandbox, { filename: 'www/js/photo4r.js' });

  // Extract layoutFormatLabel and layoutFilterDefs directly from app.js
  const startIdx = appCode.indexOf('function layoutFormatLabel(');
  const endIdx = appCode.indexOf('\nfunction buildLayoutFilterBar(');
  assert.ok(startIdx !== -1 && endIdx > startIdx, 'Could not locate layoutFormatLabel/layoutFilterDefs in www/js/app.js');
  vm.runInContext(appCode.slice(startIdx, endIdx), sandbox, { filename: 'www/js/app.js' });

  // Ensure buildLayoutTiles forwards doubleStrip onto gallery item objects
  const tilesStart = appCode.indexOf('function buildLayoutTiles(');
  assert.ok(tilesStart !== -1, 'Could not locate buildLayoutTiles in www/js/app.js');
  const tilesSnippet = appCode.slice(tilesStart, tilesStart + 2800);
  assert.match(tilesSnippet, /doubleStrip:\s*!!t\.doubleStrip/, 'buildLayoutTiles must pass doubleStrip: !!t.doubleStrip on item objects');

  return sandbox;
}

const ctx = loadAppFilterHelpers();
const all4R = vm.runInContext('all4RTemplates()', ctx);
const classic4R = vm.runInContext('PHOTO4R_TEMPLATES', ctx);
const sig4R = vm.runInContext('getSignature4RTemplates()', ctx);

const toGalleryItems = (templates) => templates.map(t => {
  const item = {
    id: t.id,
    name: `${t.code} · ${t.name}`,
    count: t.poses,
    size: t.size || '4x6',
    doubleStrip: !!t.doubleStrip,
    collection: t.collection || '',
    isCustom: !!t.isCustom
  };
  item.formatLabel = ctx.layoutFormatLabel(true, item);
  return item;
});

const items = toGalleryItems(all4R);
const defs = ctx.layoutFilterDefs(true, items);
const byKey = Object.fromEntries(defs.map(d => [d.key, d]));

assert.ok(byKey['2x6'], '2x6 Strips filter chip must exist');
assert.ok(byKey['4x6'], '4x6 Portrait filter chip must exist');
assert.ok(byKey['4x6l'], '4x6 Landscape filter chip must exist');

const stripItems = items.filter(byKey['2x6'].match);
const portraitItems = items.filter(byKey['4x6'].match);
const landscapeItems = items.filter(byKey['4x6l'].match);

const expectedClassicStrips = classic4R.filter(t => t.doubleStrip);
const expectedSigStrips = sig4R.filter(t => t.doubleStrip);
const expectedPortraits = all4R.filter(t => !t.doubleStrip && t.size === '4x6');
const expectedLandscapes = all4R.filter(t => !t.doubleStrip && t.size === '4x6l');

// 1. Exact counts across all three categories (mutually exclusive & collectively exhaustive)
assert.equal(expectedSigStrips.length, 24, 'Expected 24 Signature 2x6 double-strip templates');
assert.equal(stripItems.length, expectedClassicStrips.length + expectedSigStrips.length, '2x6 filter must include all classic and Signature double-strip templates');
assert.equal(portraitItems.length, expectedPortraits.length, '4x6 Portrait filter must only include non-doubleStrip 4x6 templates');
assert.equal(landscapeItems.length, expectedLandscapes.length, '4x6 Landscape filter must only include non-doubleStrip 4x6l templates');
assert.equal(stripItems.length + portraitItems.length + landscapeItems.length, items.length, 'Every 4R template must belong to exactly one format category');

// 2. Mutually exclusive checks (no double-strip leaks into Portrait or Landscape)
for (const s of stripItems) {
  assert.equal(byKey['4x6'].match(s), false, `${s.id} must NOT match 4x6 Portrait`);
  assert.equal(byKey['4x6l'].match(s), false, `${s.id} must NOT match 4x6 Landscape`);
  assert.equal(s.formatLabel, '2×6 Cut Strip (×2)', `${s.id} formatLabel must be 2×6 Cut Strip (×2)`);
}
for (const p of portraitItems) {
  assert.equal(p.doubleStrip, false, `${p.id} in 4x6 Portrait must not be doubleStrip`);
  assert.equal(byKey['2x6'].match(p), false, `${p.id} must NOT match 2x6 Strips`);
  assert.equal(byKey['4x6l'].match(p), false, `${p.id} must NOT match 4x6 Landscape`);
  assert.equal(p.formatLabel, '4×6 Portrait', `${p.id} formatLabel must be 4×6 Portrait`);
}
for (const l of landscapeItems) {
  assert.equal(l.doubleStrip, false, `${l.id} in 4x6 Landscape must not be doubleStrip`);
  assert.equal(byKey['2x6'].match(l), false, `${l.id} must NOT match 2x6 Strips`);
  assert.equal(byKey['4x6'].match(l), false, `${l.id} must NOT match 4x6 Portrait`);
  assert.equal(l.formatLabel, '4×6 Landscape', `${l.id} formatLabel must be 4×6 Landscape`);
}

// 3. Explicit edge cases: legacy size === '2x6' without doubleStrip, and doubleStrip on size === '4x6l'
const edgeItems = [
  { id: 'legacy_2x6', size: '2x6', doubleStrip: false, count: 3 },
  { id: 'custom_land_double', size: '4x6l', doubleStrip: true, count: 2 },
  { id: 'normal_4x6', size: '4x6', doubleStrip: false, count: 4 },
  { id: 'normal_4x6l', size: '4x6l', doubleStrip: false, count: 2 }
];
const edgeDefs = Object.fromEntries(ctx.layoutFilterDefs(true, edgeItems).map(d => [d.key, d]));
assert.deepEqual(edgeItems.filter(edgeDefs['2x6'].match).map(x => x.id), ['legacy_2x6', 'custom_land_double']);
assert.deepEqual(edgeItems.filter(edgeDefs['4x6'].match).map(x => x.id), ['normal_4x6']);
assert.deepEqual(edgeItems.filter(edgeDefs['4x6l'].match).map(x => x.id), ['normal_4x6l']);

// 4. Verify rendering dimensions remain unchanged (Signature 2x6 double-strip still renders on 1200x1800)
for (const s of expectedSigStrips) {
  assert.equal(s.size, '4x6', `${s.id} must remain size '4x6' for 1200x1800 double-strip printing`);
  assert.equal(s.doubleStrip, true, `${s.id} must retain doubleStrip: true`);
}

console.log(`PASS: layoutFilterDefs & layoutFormatLabel verified across ${items.length} templates`);
console.log(`  2×6 Strips: ${stripItems.length} (${expectedClassicStrips.length} classic + ${expectedSigStrips.length} Signature)`);
console.log(`  4×6 Portrait: ${portraitItems.length}`);
console.log(`  4×6 Landscape: ${landscapeItems.length}`);
console.log(`  Edge cases: 4/4 passed`);
