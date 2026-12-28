// ============================================================
// case-entry.js — the history entry the case sheet stands on
// ============================================================
// Back closes the full-screen sheet first, in practice and in a paper, and
// never leaves the set: the sheet stands on a history entry of its own,
// pushed in the tap that opens it (an entry pushed later, without the tap's
// activation, is one WebKit's Back may skip). The popstate that leaves it is
// the sheet's alone; the app, which reads Back in a paper as leaving the set,
// never hears it. The entry copies the page's state, so the app reads it as
// the view it was opened over.
//
// An entry is { on, view, depth, backing, then }: `on` while the page stands on it, `depth` how many sheets'
// entries deep it is (1, or 2 for a page inside a sheet),
// `backing` once the sheet's own close went back through it and its popstate
// is on the way, `then` what to do once the page stands where it stood
// before the sheet. Eager (the pane needs it when the sheet's code failed to
// load), and small.
// ============================================================

import { keepPlace } from './entry-place.js';

// ------------------------------------------------------------
// Who hears a popstate first
// ------------------------------------------------------------
// Chromium calls the listeners of an event sent to the window itself in the order they were added, whatever their
// `capture` says, so a sheet's listener, added when it opens, ran after the app's: the app read the sheet's own
// close as a change of page. This one is added when the module loads, before the app's, and asks the sheets.
const first = new Set();
let heard = null; // the window whose Back is listened for

const hear = (event) => {
  for (const ask of [...first].reverse()) if (ask(event)) { event.stopImmediatePropagation(); return; }
};

function listen() {
  if (typeof window === 'undefined' || heard === window) return;
  heard = window;
  window.addEventListener('popstate', hear, true);
}
listen();

/** `ask(event)` hears every popstate before the app, the last one added first; true keeps it from the rest. */
export function hearFirst(ask) {
  listen();
  first.add(ask);
  return () => first.delete(ask);
}

// Going back to the page, a browser puts its scroll of the moment the sheet opened back, over the place a choice
// in the sheet has just taken it to (question 3 on the exam map, a section of an article). It reads that wish from
// the entry it goes back to, so it is written on the page's own entry, before the sheet's is pushed, and taken off
// a moment after the landing: Chromium moves the page while it draws the next frame.
let was = null;
function settle() {
  const h = window.history;
  setTimeout(() => {
    if (was === null || h.state?.vmxCaseSheet) return;
    h.scrollRestoration = was;
    was = null;
  }, 100);
}

/** The sheet's entry, pushed in the tap itself. */
export function pushEntry() {
  const e = { on: false, view: null, depth: 1 };
  try {
    keepPlace(); // a scroll of a moment ago is still waiting to be kept, and would be kept for the sheet's entry
    const under = window.history.state;
    was ??= window.history.scrollRestoration || 'auto';
    window.history.scrollRestoration = 'manual';
    e.view = under?.vmxView ?? null;
    e.depth = (Number(under?.vmxCaseSheet) || 0) + 1;
    window.history.pushState({ ...under, vmxCaseSheet: e.depth }, '');
    e.on = true;
  } catch { /* no history: the sheet closes with its own button only */ }
  return e;
}

const TOUCHES = ['pointerup', 'keydown'];

/** Runs `go` now, or with the first touch of a page nobody has touched yet. Returns what calls it off. */
export function firstTouch(go) {
  if (window.navigator?.userActivation?.hasBeenActive !== false) { go(); return null; }
  const off = () => TOUCHES.forEach((type) => window.removeEventListener(type, touched, true));
  const touched = () => {
    if (window.navigator.userActivation.hasBeenActive === false) return; // a key that counts for nothing, such as Escape
    off();
    go();
  };
  TOUCHES.forEach((type) => window.addEventListener(type, touched, true));
  return off;
}

/** The sheet's own close (its button, Escape): back through the entry. False when there is none. */
export function leaveEntry(entry) {
  if (!entry?.on) return false;
  entry.on = false;
  entry.backing = true;
  window.history.back();
  return true;
}

/** True when a popstate is the one that leaves the sheet's entry (Back, or the sheet's own close). `state` is where
 *  the page stands now: a sheet with a page of its own on a second entry stays when Back only leaves that one. */
export function ownPop(entry, state) {
  if (!entry?.on && !entry?.backing) return false;
  if ((Number(state?.vmxCaseSheet) || 0) >= entry.depth) return false;
  entry.on = false;
  entry.backing = false;
  settle();
  return true;
}

// ------------------------------------------------------------
// Going back without the app hearing it. One at a time: a second history.back() sent while the first is on its
// way would be read against an entry the page has already left.
// ------------------------------------------------------------
let going = null; // what waits for the landing, while the page is on its way back

/** Runs `then` once the page has landed. False, and `then` is not kept, when the page stands still. */
function afterLanding(then) {
  if (!going) return false;
  going.push(then);
  return true;
}

function goBack(steps, then, { send = true, keep = false } = {}) {
  going = [];
  const left = keep ? { state: window.history.state, href: window.location.href } : null;
  const h = window.history;
  let landed = false;
  const land = (event) => {
    if (landed) return false;
    landed = true;
    deaf();
    settle();
    // What the page wrote on its entry while the sheet lay over it (a filter, an address) goes back with it.
    if (event && left) {
      try { h.replaceState({ ...left.state, vmxCaseSheet: h.state?.vmxCaseSheet ?? null }, '', left.href); } catch { /* it keeps the older one */ }
    }
    const waiting = going || [];
    going = null;
    then?.(event);
    waiting.forEach((go) => go());
    raise();
    return true;
  };
  const deaf = hearFirst(land);
  setTimeout(() => land(), 1000);
  if (send && steps === 1) h.back();
  else if (send) h.go(-steps);
}

/**
 * Takes the sheet's entry back without the app hearing the popstate, for a
 * sheet closed by the card (another question, the paper's end, a load that
 * failed). Only while the page still stands on that entry: once the app moved
 * on to a page of its own (the results replace the paper's entry, and carry
 * its state with them), going back would take the student off it. A close
 * already on its way back is not sent back a second time; its popstate is
 * still kept from the app.
 */
export function dropEntry(entry) {
  if (!entry) return;
  const pending = entry.backing;
  if (!pending && afterLanding(() => dropEntry(entry))) return;
  const state = window.history.state;
  const deep = Number(state?.vmxCaseSheet) || 0;
  const mine = entry.on && deep >= entry.depth && (state?.vmxView ?? null) === entry.view;
  entry.on = false;
  entry.backing = false;
  const done = () => entry.then?.();
  if (!pending && !mine) { done(); return; }
  // A dialog over the sheet stands on an entry above the sheet's: both go in one step.
  goBack(pending ? 1 : deep - entry.depth + 1, done, { send: !pending });
}

// ------------------------------------------------------------
// Every other sheet, dialog and enlarged picture (hooks/useModalFocus.js)
// ------------------------------------------------------------
// They share one entry, the guard, pushed when the first of them opens. Back closes the top one; one that stays,
// or another under it, gets a guard again. When the last has closed, the guard goes in the next turn of the
// loop, so a sheet that opens another keeps it, and a tap that closes a sheet and opens a page gives the page
// the guard's own place (enterPage): Back from there leads to the page the sheet lay on.
const sheets = [];
let guard = null;
let clearing = 0;

const onGuard = () => {
  if (!guard?.on) return false;
  const state = window.history.state;
  return (Number(state?.vmxCaseSheet) || 0) === guard.depth && (state?.vmxView ?? null) === guard.view;
};

function raise() {
  if (going || onGuard() || sheets.every((sheet) => sheet.closing)) return;
  // A page nobody has touched: the browser's Back would pass over it together with the guard.
  if (window.navigator?.userActivation?.hasBeenActive === false) return;
  const href = window.location.href;
  guard = { ...pushEntry(), href };
}

function clear() {
  clearing = 0;
  if (sheets.length) return;
  if (afterLanding(clear)) return;
  const standing = onGuard();
  guard = null;
  if (standing) goBack(1, null, { keep: true });
}

function onPop(event) {
  if (going || !ownPop(guard, event.state)) return false;
  const { view, href } = guard;
  guard = null;
  // The browser passed over the page under the sheet: that is a change of page, and the app hears it.
  if ((event.state?.vmxView ?? null) !== view || window.location.href !== href) return false;
  // The sheet had closed a moment before: this Back was the page's own, and is sent again.
  if (clearing) { clearTimeout(clearing); clearing = 0; window.history.back(); return true; }
  // Told to close, it is gone once the app has drawn: on a busy phone that took longer than the next turn, and a
  // guard put up for it in between was on its way out again when the next sheet opened.
  const top = sheets.at(-1);
  if (top) { top.closing = true; setTimeout(() => { top.closing = false; raise(); }, 250); top(); }
  setTimeout(raise, 0);
  return true;
}

/** A sheet has opened: Back will call `close`. Returns what to call when it is gone. */
export function openSheet(close) {
  if (typeof window === 'undefined' || !window.history?.pushState) return () => {};
  hearFirst(onPop);
  // Opened as another closed: the guard stays, and the next Back is this one's.
  clearTimeout(clearing);
  clearing = 0;
  const sheet = () => close();
  sheets.push(sheet);
  raise();
  return () => {
    const at = sheets.indexOf(sheet);
    if (at < 0) return;
    sheets.splice(at, 1);
    if (!sheets.length && !clearing) clearing = setTimeout(clear, 0);
  };
}

/**
 * A change of page, with `replace` in place of the one before it. Opened from a sheet (the search box, a dialog's
 * answer), the new page takes the guard's place, so no copy of the page before is left between the two.
 */
export function enterPage(state, url, replace = false) {
  if (afterLanding(() => enterPage(state, url, replace))) return;
  const h = window.history;
  if (!onGuard()) { h[replace ? 'replaceState' : 'pushState'](state, '', url); return; }
  guard = null;
  if (replace) goBack(1, () => h.replaceState(state, '', url));
  else { h.replaceState(state, '', url); settle(); }
}

/**
 * Leaves the document: `to` is an address, or what loads this one again. From a sheet, the guard goes first: a step
 * back still on its way when the new document was asked for called the trip off, and the tap did nothing.
 */
export function leaveFor(to) {
  if (afterLanding(() => leaveFor(to))) return;
  const go = () => {
    if (was !== null) window.history.scrollRestoration = was; // the page is gone before settle() comes round
    was = null;
    if (typeof to === 'function') to();
    else window.location.assign(to);
  };
  if (!onGuard()) { go(); return; }
  guard = null;
  sheets.forEach((sheet) => { sheet.closing = true; });
  goBack(1, (event) => setTimeout(() => { // left from within the popstate itself, Firefox's next Back did nothing
    go();
    if (event) return;
    // Nobody waits longer than a second for the step back. On a busy phone it may still land, and calls the trip off:
    // then the trip is asked for again.
    const off = hearFirst(() => { gone(); setTimeout(go, 0); return true; });
    const gone = () => { off(); window.removeEventListener('pagehide', gone); };
    window.addEventListener('pagehide', gone);
  }, 0));
}
