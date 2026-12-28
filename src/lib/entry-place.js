// ============================================================
// entry-place: where the student stood on each step of the history
// ============================================================
// Back and Forward put a page where it was left. The browser does this for documents, but a view here is drawn
// after the browser has moved the page, and a list that downloads its rows is short at that moment. So the app
// keeps the place itself, one per history entry, and waits for the page to have its height again.
//
// An entry is known by `vmxKey` in its state, stamped the first time its place is kept. The places live in
// memory and, when the page is hidden, in sessionStorage: a phone that dropped the tab reloads it in place.
//
//   watchPlaces(() => view)     once, in App: keeps the place as the page scrolls
//   keepPlace()                 before a push leaves the entry
//   keptTop(view)               the place kept for the entry the page now stands on, or null
//   returnTo(top)               goes there; gives way to the student's own touch, and to a view that scrolls itself
//   stopReturn()                another page opens: no longer go there
// ============================================================

import { readStoredJson } from './stored-json.js';

const STORE = 'vmx-entry-places';
const MOST = 60;
/** How long the place is held while what stands above it is still arriving. */
const WAIT_MS = 4000;
/** How long a page may take to grow to the place: its files over a slow line, on a slow phone. */
const LOAD_MS = 20000;
/** A page that stopped growing short of the place is put at its end, as a browser would. */
const SHORT_MS = 600;

let places = null;
let made = 0;

function all() {
  if (places) return places;
  try { places = new Map(readStoredJson(STORE, [], { accept: Array.isArray, storage: window.sessionStorage })); } catch { places = new Map(); }
  return places;
}

function save() {
  try { window.sessionStorage.setItem(STORE, JSON.stringify([...all()].slice(-MOST))); } catch { /* memory only */ }
}

let viewNow = () => null;

export function keepPlace() {
  try {
    const { history } = window;
    let key = history.state?.vmxKey;
    if (!key) {
      made += 1;
      key = `${Date.now().toString(36)}-${made}`;
      history.replaceState({ ...history.state, vmxKey: key }, '');
    }
    const map = all();
    map.delete(key);
    map.set(key, [Math.round(window.scrollY), viewNow()]);
    if (map.size > MOST * 2) places = new Map([...map].slice(-MOST));
  } catch { /* no history: every page opens at its top */ }
}

export function keptTop(view) {
  try {
    const place = all().get(window.history.state?.vmxKey);
    return place && place[1] === view && place[0] > 0 ? place[0] : null;
  } catch { return null; }
}

export function watchPlaces(view) {
  viewNow = view;
  let timer = 0;
  const onScroll = () => {
    clearTimeout(timer);
    timer = setTimeout(keepPlace, 150);
  };
  // A step through the history: the scroll still waiting to be kept belonged to the entry just left.
  const forget = () => clearTimeout(timer);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('popstate', forget, true);
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', save);
  return () => {
    forget();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('popstate', forget, true);
    window.removeEventListener('pagehide', save);
    document.removeEventListener('visibilitychange', save);
  };
}

const OWN_HAND = ['touchstart', 'pointerdown', 'wheel', 'keydown'];

let under = null;
export function stopReturn() { under?.(); }

/** Puts the page at `top` once it is tall enough. */
export function returnTo(top) {
  stopReturn();
  let set = null;
  let short = 0;
  let end = 0;
  let there = false;
  let sizes = null;
  const doc = document.documentElement;
  const room = () => Math.max(0, doc.scrollHeight - window.innerHeight);
  const go = (y) => {
    try { window.scrollTo({ top: y, behavior: 'instant' }); } catch { window.scrollTo(0, y); }
    set = window.scrollY;
  };
  const stop = () => {
    if (under === stop) under = null;
    clearTimeout(short);
    clearTimeout(end);
    sizes?.disconnect();
    doc.style.overflowAnchor = '';
    OWN_HAND.forEach((name) => window.removeEventListener(name, stop, true));
  };
  const put = () => {
    // The view moved the page to a place of its own (a card it opens at, a section of an article).
    if (set !== null && Math.abs(window.scrollY - set) > 2 && room() >= set) { stop(); return; }
    clearTimeout(short);
    if (room() >= top - 1) {
      go(top);
      if (!there) { there = true; clearTimeout(end); end = setTimeout(stop, WAIT_MS); }
    } else short = setTimeout(() => go(Math.min(top, room())), SHORT_MS);
  };
  end = setTimeout(stop, LOAD_MS);
  OWN_HAND.forEach((name) => window.addEventListener(name, stop, { capture: true, passive: true }));
  if (typeof ResizeObserver !== 'undefined') {
    sizes = new ResizeObserver(put);
    sizes.observe(document.body);
  }
  under = stop;
  // The browser keeps what is on the screen in place as the words above it take their font and their height. Here that
  // is a page not yet as it was left: its step of a line was taken for the view's own, and the return ended there.
  doc.style.overflowAnchor = 'none';
  go(0);
  put();
}

/** Keeps `el` at the top of the screen while what stands above it is still arriving, until the student's own hand. */
export function holdAt(el) {
  stopReturn();
  let sizes = null;
  const stop = () => {
    if (under === stop) under = null;
    clearTimeout(end);
    sizes?.disconnect();
    OWN_HAND.forEach((name) => window.removeEventListener(name, stop, true));
  };
  const put = () => { if (el.isConnected) el.scrollIntoView({ block: 'start', behavior: 'instant' }); else stop(); };
  const end = setTimeout(stop, WAIT_MS);
  OWN_HAND.forEach((name) => window.addEventListener(name, stop, { capture: true, passive: true }));
  if (typeof ResizeObserver !== 'undefined') {
    sizes = new ResizeObserver(put);
    sizes.observe(document.body);
  }
  under = stop;
  put();
}
