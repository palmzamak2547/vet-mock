import { motionIsReduced } from './motion-preferences.js';
import { canStartViewTransition } from './view-transition.js';

const KEY = 'vmx-design';
const CHANGE = 'vmx-design-change';
let locked = false;
let pending;
let localOnly = false;
let choice = 0;

const normalize = (value) => value === 'classic' ? 'classic' : 'glass';

export function readDesign() {
  return normalize(document.documentElement.dataset.design);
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
    if (!event && localOnly) return;
    try {
      const storage = window.localStorage;
      if (event && event.storageArea !== storage) return;
      pending = normalize(storage.getItem(KEY));
      localOnly = false;
    } catch { /* Storage may be unavailable in this tab. */ }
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
  const apply = () => {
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
    if (design !== readDesign()) applyDesign(design);
  };
  if (locked || design === readDesign() || !canStartViewTransition() || motionIsReduced()) {
    apply();
    return;
  }
  try {
    const transition = document.startViewTransition(apply);
    // Both directions use the browser's cross-fade on the same short clock.
    transition.ready.then(() => {
      for (const animation of document.getAnimations()) {
        if (/^::view-transition-(old|new)\(root\)$/.test(animation.effect?.pseudoElement)) {
          animation.effect.updateTiming({ duration: 160 });
        }
      }
    }).catch(() => {});
    transition.updateCallbackDone?.catch(apply);
    transition.finished?.catch(() => {});
  } catch {
    apply();
  }
}
