// The place a page is left at, one per history entry (src/lib/entry-place.js). Until 23 Dec 2026 Back put every
// page at its top. The browser half is in tests/e2e/back-place.spec.js.
import assert from 'node:assert/strict';
import test from 'node:test';

function fakePage() {
  const store = new Map();
  const heard = new Map();
  const w = {
    scrollY: 0,
    innerHeight: 600,
    history: { state: null, replaceState(state) { this.state = state; } },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    addEventListener(name, fn) { heard.set(name, [...(heard.get(name) || []), fn]); },
    removeEventListener(name, fn) { heard.set(name, (heard.get(name) || []).filter((f) => f !== fn)); },
    scrollTo({ top }) { w.scrollY = Math.max(0, Math.min(top, doc.scrollHeight - w.innerHeight)); },
  };
  const doc = { scrollHeight: 600, style: {} };
  let sized = null;
  globalThis.window = w;
  globalThis.document = { documentElement: doc, body: {}, addEventListener: w.addEventListener, removeEventListener: w.removeEventListener };
  globalThis.ResizeObserver = class { constructor(fn) { this.fn = fn; } observe() { sized = this.fn; } disconnect() { if (sized === this.fn) sized = null; } };
  return {
    w, store, doc,
    grow(height) { doc.scrollHeight = height; sized?.(); },
    fire(name) { for (const fn of heard.get(name) || []) fn(); },
    waiting: () => sized !== null,
  };
}
const fresh = (n) => import(`../../src/lib/entry-place.js?n=${n}`);

test('each step of the history keeps its own place, for the view it showed', async () => {
  const { w } = fakePage();
  const { keepPlace, keptTop, watchPlaces } = await fresh(1);
  let view = 'library';
  const stop = watchPlaces(() => view);
  w.history.state = { view: 'library', open: 1 };
  w.scrollY = 1200.4;
  keepPlace();
  const library = w.history.state;
  assert.equal(library.open, 1, 'what the entry held stays');
  assert.equal(keptTop('library'), 1200);
  assert.equal(keptTop('home'), null, 'the entry now draws another view');
  view = 'videos';
  w.history.state = { view: 'videos' };
  assert.equal(keptTop('videos'), null, 'a new entry has no place yet');
  w.scrollY = 300;
  keepPlace();
  assert.notEqual(w.history.state.vmxKey, library.vmxKey);
  w.history.state = library;
  assert.equal(keptTop('library'), 1200);
  stop();
});

test('a scroll waiting to be kept is dropped when the student steps back', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { w, fire } = fakePage();
  const { keptTop, watchPlaces } = await fresh(2);
  const stop = watchPlaces(() => 'library');
  w.history.state = { view: 'library' };
  w.scrollY = 500;
  fire('scroll');
  t.mock.timers.tick(200);
  assert.equal(keptTop('library'), 500);
  w.scrollY = 0;
  fire('scroll');
  fire('popstate');
  t.mock.timers.tick(200);
  assert.equal(keptTop('library'), 500, 'the 0 belonged to the page just left');
  stop();
});

test('the place outlives a reload, and an unreadable store is an empty one', async () => {
  const { w, fire, store } = fakePage();
  const first = await fresh(3);
  const stop = first.watchPlaces(() => 'faculty');
  w.history.state = { view: 'faculty' };
  w.scrollY = 4000;
  first.keepPlace();
  fire('pagehide');
  stop();
  assert.equal((await fresh(4)).keptTop('faculty'), 4000);
  store.set('vmx-entry-places', '[["a",');
  assert.equal((await fresh(5)).keptTop('faculty'), null);
});

test('a page still short waits for its height, then goes to the place', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { w, grow, waiting } = fakePage();
  const { returnTo } = await fresh(6);
  w.scrollY = 90;
  returnTo(1500);
  assert.equal(w.scrollY, 0, 'not at the place of the page just left');
  grow(1000);
  assert.equal(w.scrollY, 0);
  grow(5000);
  assert.equal(w.scrollY, 1500);
  t.mock.timers.tick(4000);
  assert.equal(waiting(), false, 'later growth is not its business');
});

test('a page whose files take nine seconds still opens at the place, and the browser holds nothing meanwhile', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { w, doc, grow, waiting } = fakePage();
  const { returnTo } = await fresh(9);
  returnTo(1500);
  assert.equal(doc.style.overflowAnchor, 'none');
  t.mock.timers.tick(9000);
  grow(5000);
  assert.equal(w.scrollY, 1500);
  t.mock.timers.tick(4000);
  assert.equal(waiting(), false);
  assert.equal(doc.style.overflowAnchor, '', "the browser's own holding is back");
});

test('a page that stays shorter than the place shows its end', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { w, grow } = fakePage();
  const { returnTo } = await fresh(7);
  returnTo(1500);
  grow(1000);
  t.mock.timers.tick(700);
  assert.equal(w.scrollY, 400);
});

test("the student's own hand, and a view that scrolls itself, end the return", async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const move of ['touchstart', 'wheel', 'keydown', 'pointerdown', 'itself', 'another page']) {
    const { w, grow, fire, waiting } = fakePage();
    const { returnTo, stopReturn } = await fresh(`8-${move}`);
    returnTo(1500);
    grow(1800);
    if (move === 'itself') w.scrollY = 200;
    else if (move === 'another page') stopReturn();
    else fire(move);
    const at = w.scrollY;
    grow(6000);
    assert.equal(w.scrollY, at, move);
    assert.equal(waiting(), false, move);
  }
});
