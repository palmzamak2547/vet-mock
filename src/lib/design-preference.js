import { motionIsReduced } from './motion-preferences.js';
import { canStartViewTransition, startTransition } from './view-transition.js';

const KEY = 'vmx-design';
const CHANGE = 'vmx-design-change';
let locked = false;
let pending;
let localOnly = false;
let choice = 0;

const normalize = (value) => value === 'classic' ? 'classic' : 'glass';

export function readDesign() {
  // A render with no page (the unit tests' renderer) reads the default design.
  return normalize(globalThis.document?.documentElement.dataset.design);
}

function applyDesign(design) {
  document.documentElement.dataset.design = design;
  window.dispatchEvent(new Event(CHANGE));
}

export function subscribeDesign(callback) {
  window.addEventListener(CHANGE, callback);
  return () => window.removeEventListener(CHANGE, callback);
}

export function followDesignStorage(inPaper = false) {
  locked = inPaper;
  const reconcile = (event) => {
    if (event && event.key !== KEY && event.key !== null) return;
    // A choice storage refused stands until another tab writes; a held one still applies below.
    if (event || !localOnly) {
      try {
        const storage = window.localStorage;
        if (event && event.storageArea !== storage) return;
        pending = normalize(storage.getItem(KEY));
        localOnly = false;
      } catch { /* Storage may be unavailable in this tab. */ }
    }
    if (!locked && pending) {
      const design = pending;
      pending = undefined;
      if (design !== readDesign()) applyDesign(design);
    }
  };
  window.addEventListener('storage', reconcile);
  // A different tab can write between the boot script and this subscription.
  reconcile();
  return () => window.removeEventListener('storage', reconcile);
}

export function chooseDesign(value) {
  const design = normalize(value);
  const request = ++choice;
  let applied = false;
  const apply = (faded) => {
    if (applied || request !== choice) return;
    applied = true;
    // A choice here supersedes any change held from another tab.
    pending = undefined;
    try {
      window.localStorage.setItem(KEY, design);
      localOnly = false;
    } catch {
      localOnly = true;
    }
    // A paper that opened while the fade waited keeps its look; the choice applies when it closes.
    if (faded && locked) { pending = design; return; }
    if (design !== readDesign()) applyDesign(design);
  };
  if (locked || design === readDesign() || !canStartViewTransition() || motionIsReduced()) {
    apply(false);
    return;
  }
  startTransition(() => apply(true), true);
}
