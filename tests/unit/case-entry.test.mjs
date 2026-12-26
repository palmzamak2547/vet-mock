// The case sheet's own history entry (src/lib/case-entry.js). What a student could lose if it were
// wrong: a Back that seems to do nothing, a results page left behind the student's back, or the
// leave-the-set dialog in the middle of a timed paper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { pushEntry, leaveEntry, ownPop, dropEntry, openSheet, enterPage, leaveFor } from '../../src/lib/case-entry.js';

// A window with a history stack whose Back fires popstate a task later, as a browser's does, and an
// app listener in the bubble phase that counts what it hears (App.jsx reads Back in a paper there).
function fakeWindow(state = { vmxView: 'exam' }) {
  const entries = [state];
  const places = ['auto']; // each entry's own scrollRestoration, as in a browser: a new one takes the last one's
  let at = 0;
  const capture = new Set();
  const app = [];
  const backs = [];
  const landed = []; // what the entry a Back landed on said about its scroll at that moment
  const win = {
    history: {
      get state() { return entries[at]; },
      get length() { return entries.length; },
      get scrollRestoration() { return places[at]; },
      set scrollRestoration(mode) { places[at] = mode; },
      pushState(s) { entries.splice(at + 1); entries.push(s); places.splice(at + 1); places.push(places[at]); at += 1; },
      replaceState(s) { entries[at] = s; },
      back() { win.history.go(-1); },
      go(by) {
        backs.push(at);
        setTimeout(() => {
          if (at + by < 0) return;
          at += by;
          landed.push(places[at]);
          let stopped = false;
          const e = { state: entries[at], stopImmediatePropagation() { stopped = true; } };
          for (const fn of [...capture]) { fn(e); if (stopped) return; }
          app.push(entries[at]);
        }, 0);
      },
    },
    location: { href: 'https://vetmock.com/' },
    addEventListener(type, fn, cap) { if (type === 'popstate' && cap) capture.add(fn); },
    removeEventListener(type, fn, cap) { if (type === 'popstate' && cap) capture.delete(fn); },
  };
  return { win, app, backs, landed, here: () => at, entries };
}
// Timers of the same length run in the order they were set, so a fixed number of turns settles every chain,
// however busy the machine is.
const turn = () => new Promise((r) => setTimeout(r, 0));
const tick = async () => { for (let i = 0; i < 12; i += 1) await turn(); };

test('the page keeps its own place while a sheet closes, and the browser keeps it again after', async () => {
  const { win, landed, here } = fakeWindow({ vmxView: 'exam' });
  globalThis.window = win;
  // Closed by a choice in it (question 3 on the exam map), then by the student's Back.
  for (const close of [(gone) => gone(), () => win.history.back()]) {
    let gone = null;
    gone = openSheet(() => gone());
    assert.equal(here(), 1);
    close(gone);
    await tick();
    assert.equal(here(), 0);
    assert.equal(landed.at(-1), 'manual', 'the browser does not put the old scroll back');
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(win.history.scrollRestoration, 'auto');
  }
  // A page opened from the sheet takes the entry, and is an ordinary page.
  const gone = openSheet(() => {});
  enterPage({ vmxView: 'library' }, '/library');
  gone();
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(here(), 1);
  assert.equal(win.history.scrollRestoration, 'auto');
});

test('a sheet that is slow to go after Back gets no new entry; one that stays gets one', async () => {
  const { win, here, entries } = fakeWindow({ vmxView: 'landing' });
  globalThis.window = win;
  const pushes = () => entries.length - 1;
  // The app draws the closing 40 ms later, as a busy phone does, and the next sheet opens in the meantime.
  let gone = null;
  gone = openSheet(() => setTimeout(() => gone(), 40));
  win.history.back();
  await tick();
  assert.equal(here(), 0, 'nothing is put under a sheet on its way out');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(here(), 0);
  const next = openSheet(() => {});
  assert.equal(here(), 1);
  // This one does not close on Back (it asks something first): it has an entry again.
  win.history.back();
  await tick();
  assert.equal(here(), 0);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(here(), 1);
  assert.equal(pushes(), 1);
  next();
  await tick();
  assert.equal(here(), 0);
});

test('a sheet opened as another closes keeps the entry, and a Back in the same moment closes it alone', async () => {
  const { win, here, backs } = fakeWindow({ vmxView: 'landing' });
  globalThis.window = win;
  const menu = openSheet(() => {});
  let closed = 0;
  let box = null;
  // The Back was sent before the turn that clears up after the menu, and lands in front of it.
  win.history.back();
  menu();
  box = openSheet(() => { closed += 1; box(); });
  await tick();
  assert.equal(closed, 1);
  assert.equal(here(), 0);
  assert.equal(backs.length, 1, 'one Back, not one more of the page\'s own');
});

test('a sheet closed by the card takes its entry back, and the app never hears it', async () => {
  const { win, app, backs, here } = fakeWindow();
  globalThis.window = win;
  const e = pushEntry();
  assert.equal(e.on, true);
  assert.equal(win.history.state.vmxCaseSheet, 1);
  let after = 0;
  e.then = () => { after += 1; };
  dropEntry(e);
  await tick();
  assert.equal(backs.length, 1);
  assert.equal(here(), 0);
  assert.deepEqual(app, [], 'no popstate reached the app');
  assert.equal(after, 1, 'what follows the close runs once the page stands where it stood');
});

test('a paper that ends with the sheet open leaves the results where they are', async () => {
  // App replaces the paper's entry with the results, spreading its state (vmxCaseSheet with it).
  const { win, backs } = fakeWindow();
  globalThis.window = win;
  const e = pushEntry();
  win.history.replaceState({ ...win.history.state, vmxView: 'results' });
  dropEntry(e);
  await tick();
  assert.deepEqual(backs, [], 'no Back behind the results page');
  assert.equal(win.history.state.vmxView, 'results');
});

test('a close on its way back when the card closes the sheet goes back once, and the app hears nothing', async () => {
  const { win, app, backs, here } = fakeWindow();
  globalThis.window = win;
  const e = pushEntry();
  // The sheet's own close: Back through its entry ...
  assert.equal(leaveEntry(e), true);
  // ... and before its popstate arrives, the question's time runs out and the sheet unmounts.
  dropEntry(e);
  await tick();
  await tick();
  assert.equal(backs.length, 1, 'one Back, not two');
  assert.equal(here(), 0);
  assert.deepEqual(app, [], 'the app heard no Back, so no leave-the-set dialog');
});

test('Back on the sheet is its own popstate once, and a later one is the app\'s', () => {
  const { win } = fakeWindow();
  globalThis.window = win;
  const e = pushEntry();
  assert.equal(ownPop(e), true);
  assert.equal(ownPop(e), false);
  assert.equal(leaveEntry(e), false, 'no entry left to go back through');
});

// The clinical calculator: a sheet, and a page of its own inside it. Back from the page closed the whole sheet.
test('a page inside a sheet has its own entry: Back leaves the page and the sheet stays', () => {
  const { win } = fakeWindow({ vmxView: 'home' });
  globalThis.window = win;
  const sheet = pushEntry();
  const inside = pushEntry();
  assert.equal(win.history.state.vmxCaseSheet, 2);
  const onSheet = { vmxView: 'home', vmxCaseSheet: 1 };
  assert.equal(ownPop(sheet, onSheet), false);
  assert.equal(ownPop(inside, onSheet), true);
  assert.equal(ownPop(sheet, { vmxView: 'home' }), true);
});

test('an open that failed takes its entry back, so the next Back is the page\'s own', async () => {
  const { win, app, here } = fakeWindow({ vmxView: 'practice' });
  globalThis.window = win;
  const e = pushEntry();
  dropEntry(e);
  await tick();
  assert.equal(here(), 0);
  assert.equal(win.history.state.vmxCaseSheet, undefined);
  assert.deepEqual(app, []);
});

// The guard: one entry for every other sheet, dialog and enlarged picture (hooks/useModalFocus.js).
const views = (entries) => entries.map((s) => `${s.vmxView}${s.vmxCaseSheet ? `+${s.vmxCaseSheet}` : ''}`);

test('Back closes the dialog that lies on top, one at a time, and the app hears nothing until none is left', async () => {
  const { win, app, here } = fakeWindow({ vmxView: 'home' });
  globalThis.window = win;
  win.history.pushState({ vmxView: 'library' });
  const closed = [];
  const release = {};
  const show = (name) => { release[name] = openSheet(() => { closed.push(name); release[name](); }); };
  show('sheet'); show('dialog');
  assert.equal(here(), 2, 'they share one entry');
  win.history.back(); await tick();
  assert.deepEqual(closed, ['dialog']);
  assert.equal(here(), 2, 'the sheet under it has a guard again');
  win.history.back(); await tick();
  assert.deepEqual(closed, ['dialog', 'sheet']);
  assert.deepEqual([here(), app.length], [1, 0], 'still on the page');
  win.history.back(); await tick();
  assert.deepEqual(views(app), ['home'], 'and now Back is the page\'s');
});

test('a dialog closed by its own button leaves no entry behind, and what the page wrote meanwhile is kept', async () => {
  const { win, app, here } = fakeWindow({ vmxView: 'library' });
  globalThis.window = win;
  const gone = openSheet(() => {});
  win.history.replaceState({ ...win.history.state, vmxOpen: { year: 5 } });
  gone(); await tick();
  assert.deepEqual([here(), app.length], [0, 0]);
  const { vmxKey, ...kept } = win.history.state;
  assert.deepEqual(kept, { vmxView: 'library', vmxOpen: { year: 5 }, vmxCaseSheet: null });
  assert.ok(vmxKey);
});

test('the place on the page is kept for the page as a sheet opens, and not for the sheet\'s entry alone', async () => {
  const { win, entries } = fakeWindow({ vmxView: 'tissues' });
  globalThis.window = win;
  win.scrollY = 700; // scrolled a moment ago: the timer that keeps the place has not run
  const gone = openSheet(() => {});
  assert.ok(entries[0].vmxKey, 'a page opened from the sheet takes the sheet\'s entry, and Back looks here');
  assert.equal(entries[1].vmxKey, entries[0].vmxKey);
  gone(); await tick();
});

test('one dialog after another keeps the same entry', async () => {
  const { win, backs, here } = fakeWindow({ vmxView: 'home' });
  globalThis.window = win;
  const first = openSheet(() => {});
  first();
  const second = openSheet(() => {});
  await tick();
  assert.deepEqual([here(), backs.length], [1, 0]);
  second(); await tick();
  assert.equal(here(), 0);
});

test('a page opened from a sheet takes its place: one Back leads to the page the sheet lay on', async () => {
  const { win, entries, app } = fakeWindow({ vmxView: 'home' });
  globalThis.window = win;
  const gone = openSheet(() => {});
  enterPage({ vmxView: 'atlas' }, '/app/atlas');
  gone(); await tick();
  assert.deepEqual(views(entries), ['home', 'atlas']);
  win.history.back(); await tick();
  assert.deepEqual(views(app), ['home']);
});

test('leaving a paper by its dialog: the next page stands where the paper stood', async () => {
  const { win, entries, app, here } = fakeWindow({ vmxView: 'home' });
  globalThis.window = win;
  win.history.pushState({ vmxView: 'exam' });
  const gone = openSheet(() => {});
  enterPage({ vmxView: 'results' }, undefined, true);
  gone(); await tick();
  assert.deepEqual(views(entries.slice(0, here() + 1)), ['home', 'results']);
  assert.equal(app.length, 0);
  // A page change while the page is still on its way back waits for the landing.
  const again = openSheet(() => {});
  again(); await new Promise((r) => setTimeout(r, 0));
  enterPage({ vmxView: 'review' });
  await tick();
  assert.deepEqual(views(entries), ['home', 'results', 'review']);
});

test('leaving for another site from the search box: the box\'s entry goes first, and the trip is not called off', async () => {
  const { win, app, backs, here } = fakeWindow({ vmxView: 'tissues' });
  const trips = [];
  win.location.assign = (url) => trips.push({ url, at: here() });
  globalThis.window = win;
  let gone = null;
  gone = openSheet(() => gone());
  gone(); // the box closes in the tap that picks the site
  leaveFor('https://vca.vetmock.com/');
  await tick();
  assert.deepEqual(trips, [{ url: 'https://vca.vetmock.com/', at: 0 }]);
  assert.equal(backs.length, 1, 'no step back after the trip began');
  assert.deepEqual(app, []);
  // With nothing open it leaves at once.
  leaveFor('https://ai.vetmock.com/');
  assert.equal(trips.length, 2);
  // "Load the page again?" answered with yes: the box closes, and the page is loaded once it stands alone.
  let loaded = 0;
  gone = openSheet(() => gone());
  gone();
  leaveFor(() => { loaded += here() === 0 ? 1 : 10; });
  await tick();
  assert.equal(loaded, 1);
});

test('every page and piece leaves the document through leaveFor', () => {
  const src = new URL('../../src/', import.meta.url);
  const files = ['App.jsx', ...['components', 'views'].flatMap((dir) => readdirSync(new URL(`${dir}/`, src), { recursive: true }).map((name) => `${dir}/${name}`))]
    .filter((name) => /\.jsx?$/.test(name) && !name.endsWith('/ErrorBoundary.jsx')); // it stands in the page's place, over nothing
  const raw = files.flatMap((name) => readFileSync(new URL(name, src), 'utf8').split('\n')
    .filter((line) => /location\.(reload|assign)\(/.test(line.replace(/leaveFor\(\(\) => window\.location\.reload\(\)\)/g, '')))
    .map((line) => `${name}: ${line.trim()}`));
  assert.deepEqual(raw, []);
});

test('a dialog over a sheet that has an entry of its own: both go in one step', async () => {
  const { win, here, app } = fakeWindow({ vmxView: 'exam' });
  globalThis.window = win;
  const sheet = pushEntry();
  const dialog = openSheet(() => {});
  assert.equal(here(), 2);
  dialog(); dropEntry(sheet);
  await tick(); await tick();
  assert.deepEqual([here(), app.length], [0, 0]);
});

test('a page nobody has touched gets no guard, and a Back that passes over the page is the app\'s', async () => {
  const quiet = fakeWindow({ vmxView: 'home' });
  globalThis.window = { ...quiet.win, navigator: { userActivation: { hasBeenActive: false } } };
  openSheet(() => {})();
  assert.equal(quiet.here(), 0);
  await tick();
  const { win, app } = fakeWindow({ vmxView: 'home' });
  globalThis.window = win;
  win.history.pushState({ vmxView: 'library' });
  let closed = 0;
  const gone = openSheet(() => { closed += 1; });
  win.history.go(-2); await tick();
  assert.deepEqual([views(app), closed], [['home'], 0]);
  gone();
});
