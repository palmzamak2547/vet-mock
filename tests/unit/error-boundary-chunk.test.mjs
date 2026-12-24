import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { importFresh, isChunkLoadError } from '../../src/lib/chunk-error.js';
import { forgetLostCss } from '../../scripts/lost-css-plugin.mjs';

// Every engine words a failed lazy screen differently, and Vite adds its own
// line when a screen's stylesheet cannot load. Each one must get the card
// that offers a reload, not the generic "something broke" card.
test('recognises failed lazy screens from every engine and from Vite', () => {
  for (const message of [
    'Failed to fetch dynamically imported module: https://vetmock.com/assets/LibraryView-abc.js',
    'error loading dynamically imported module: https://vetmock.com/assets/X.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/PomodoroView-abc.css',
    'Loading chunk 12 failed.',
  ]) assert.equal(isChunkLoadError(new Error(message)), true, message);
});

test('does not mistake an ordinary render error for a failed download', () => {
  assert.equal(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'map')")), false);
  assert.equal(isChunkLoadError(null), false);
});

// Chromium keeps a failed import failed for the life of the page, so a retry
// once the connection is back asks for the module it named under a new query.
test('a failed download is fetched again under a fresh query, once', async () => {
  const origin = 'https://vetmock.com';
  const asked = [];
  const importer = async (href) => { asked.push(href); return { default: 'Sheet' }; };
  const failing = (message) => () => Promise.reject(new TypeError(message));

  const mod = await importFresh(failing('Failed to fetch dynamically imported module: https://vetmock.com/assets/TimetableSheet-abc.js'), { importer, origin });
  assert.equal(mod.default, 'Sheet');
  await importFresh(failing('error loading dynamically imported module: https://vetmock.com/assets/TimetableSheet-abc.js'), { importer, origin });
  await importFresh(failing('Failed to fetch dynamically imported module: http://localhost:4321/src/components/TimetableSheet.jsx?t=17'), { importer, origin: 'http://localhost:4321' });
  assert.equal(asked.length, 3);
  assert.match(asked[0], /^https:\/\/vetmock\.com\/assets\/TimetableSheet-abc\.js\?retry=\d+$/);
  assert.match(asked[2], /^http:\/\/localhost:4321\/src\/components\/TimetableSheet\.jsx\?retry=\d+$/);
  assert.notEqual(asked[0], asked[1], 'every retry is a new URL');

  // A load that works is not asked twice.
  assert.equal((await importFresh(async () => ({ default: 'ok' }), { importer, origin })).default, 'ok');
  assert.equal(asked.length, 3);
});

test('anything but a same-origin failed download keeps its first error', async () => {
  const origin = 'https://vetmock.com';
  let asked = 0;
  const importer = async () => { asked += 1; return {}; };
  const first = (message) => new TypeError(message);
  for (const err of [
    first('Importing a module script failed.'),
    first('Failed to fetch dynamically imported module: https://evil.example/assets/X.js'),
    first("Cannot read properties of undefined (reading 'map')"),
  ]) {
    await assert.rejects(importFresh(() => Promise.reject(err), { importer, origin }), (e) => e === err);
  }
  // The retry failing too reports the first failure, not the retry's.
  const err = first('Failed to fetch dynamically imported module: https://vetmock.com/assets/X.js');
  await assert.rejects(importFresh(() => Promise.reject(err), { importer: async () => { throw new Error('again'); }, origin }), (e) => e === err);
  assert.equal(asked, 0);
});

// The build folds a whole module into the file under a short name when other files borrow from it, and the
// page's own import() unpacks it. The file asked for by its address is still packed: React was handed
// undefined and the page read "หน้านี้ขัดข้อง" with the connection back.
test('a file fetched again is unpacked into the module the page asked for', async () => {
  const origin = 'https://vetmock.com';
  const module = (entries) => Object.freeze(Object.defineProperty({ __proto__: null, ...entries }, Symbol.toStringTag, { value: 'Module' }));
  const err = new TypeError('Failed to fetch dynamically imported module: https://vetmock.com/assets/HomeView-abc.js');
  const again = (file, options) => importFresh(() => Promise.reject(err), { importer: async () => file, origin, ...options });
  const Home = () => null;

  const home = module({ H: module({ default: Home }), d: 1, g: () => 2 });
  assert.equal((await again(home)).default, Home);
  assert.equal((await again(home, { fits: (m) => Boolean(m.default) })).default, Home);
  assert.equal((await again(module({ e: module({ createEngine: Home }), a: 1 }))).createEngine, Home);
  // A file that is the module itself stays as it came.
  assert.equal((await again(module({ default: Home, extra: module({ x: 1 }) }))).default, Home);
  assert.equal((await again(module({ EVIDENCE: 3 }))).EVIDENCE, 3);
  // Two modules in one file: the one that holds what the page picks.
  const vendor = module({ a: module({ Analytics: Home }), i: module({ SpeedInsights: again }) });
  assert.equal((await again(vendor, { fits: (m) => Boolean(m.SpeedInsights) })).SpeedInsights, again);
  // Not in there: the lost file, which has a card with a reload, never an empty part.
  await assert.rejects(again(vendor, { fits: (m) => Boolean(m.default) }), (e) => e === err);
});

// Safari's error names no file, so a lost one was never asked for again and every iPhone got the card.
test('in WebKit the lost file is read from the load, for a script and nothing else', async () => {
  const origin = 'https://vetmock.com';
  const base = 'https://vetmock.com/assets/main-abc.js';
  const asked = [];
  const importer = async (href) => { asked.push(href); return { default: 'Home' }; };
  const webkit = new TypeError('Importing a module script failed.');
  const lost = (source, err = webkit) => importFresh(() => Promise.reject(err), { importer, origin, base, source });

  assert.equal((await lost('()=>h(()=>import("./HomeView-fMJmZ2cO.js").then(e=>e.H),__vite__mapDeps([0,1]))')).default, 'Home');
  assert.match(asked[0], /^https:\/\/vetmock\.com\/assets\/HomeView-fMJmZ2cO\.js\?retry=\d+$/);
  // Two files in one load: which one was lost is not said. A stylesheet: the screen must not come back bare.
  await assert.rejects(lost('()=>Promise.all([import("./a-1.js"),import("./b-2.js")])'), (e) => e === webkit);
  const css = new Error('Unable to preload CSS for /assets/HomeView-abc.css');
  await assert.rejects(lost('()=>h(()=>import("./HomeView-fMJmZ2cO.js"),[])', css), (e) => e === css);
  assert.equal(asked.length, 1);
});

// A stylesheet lost on the way ended in the card at once, and the build's loader, which had it down as asked for,
// opened the page bare the next time.
test('a lost stylesheet has the whole load run once more', async () => {
  const css = new Error('Unable to preload CSS for /assets/HomeView-abc.css');
  let runs = 0;
  const page = { default: 'Home' };
  assert.equal(await importFresh(async () => { runs += 1; if (runs === 1) throw css; return page; }), page);
  assert.equal(runs, 2);
  runs = 0;
  await assert.rejects(importFresh(async () => { runs += 1; throw css; }), (e) => e === css);
  assert.equal(runs, 2, 'and no more than once');
});

test('the build forgets a stylesheet that failed, and stops when its loader is worded anew', () => {
  const plugin = forgetLostCss();
  const id = '\0vite/preload-helper.js';
  const helper = 'const seen = {};link.addEventListener("error", () => rej(new Error(`Unable to preload CSS for ${dep}`)));';
  assert.equal(plugin.transform(helper, id).code,
    'const seen = {};link.addEventListener("error", () => { delete seen[dep]; link.remove(); rej(new Error(`Unable to preload CSS for ${dep}`)); });');
  assert.equal(plugin.transform(helper, '/src/App.jsx'), null);
  const stop = { error: (message) => { throw new Error(message); } };
  assert.throws(() => plugin.transform.call(stop, helper.replace('rej(', 'fail('), id), /lost-css-plugin/);
});

// The specs that say "no page fell over" look for the card by its headings: a heading they do not know would make
// every one of them pass on a page that is not there.
test('the browser tests know every heading of the card in a page\'s place', () => {
  const card = fs.readFileSync(new URL('../../src/components/ErrorBoundary.jsx', import.meta.url), 'utf8');
  const fixtures = fs.readFileSync(new URL('../e2e/fixtures.js', import.meta.url), 'utf8');
  const known = new RegExp(/PAGE_CARD = \/(.+)\/;/.exec(fixtures)[1]);
  const headings = [...card.slice(card.indexOf('<h2'), card.indexOf('</h2>')).matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.equal(headings.length, 3);
  for (const heading of headings) assert.match(heading, known);
});
