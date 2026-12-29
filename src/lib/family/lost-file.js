// A screen whose code or stylesheet could not be downloaded: a weak signal, or a deploy that replaced the files.
// Shared by the sites. A page whose first files are lost, before any of this can run, is boot-guard.js's.
const KEY = 'vmx-boot-again'; // boot-guard.js counts its own reload under the same name: one in a minute, whoever asks
const AGAIN_MS = 60_000;

// Safari and Firefox drop every download of a page the moment it is left for another, and say that the file is lost.
// Loading the page again then would call off the leaving and bring the reader back. Safari on the iPhone tells no
// `beforeunload`, so a tap on a link out of the page is noted as well.
const LEAVING_MS = 15_000;
let left = -Infinity;
const leaves = () => { left = Date.now(); };
if (typeof window !== 'undefined') {
  window.addEventListener?.('beforeunload', leaves);
  window.addEventListener?.('click', (event) => {
    const link = !event.defaultPrevented && event.target.closest?.('a[href]:not([target], [download])');
    if (link && link.href.split('#')[0] !== window.location.href.split('#')[0]) leaves();
  });
}

/** Engines word it differently; Vite throws its own "Unable to preload CSS" when only the stylesheet failed. */
export function isLostFile(error) {
  const msg = error?.message || (error ? String(error) : '');
  return /dynamically imported module|module script|loading chunk|ChunkLoadError|Importing a module script failed|Unable to preload CSS/i.test(msg);
}

/**
 * Loads the page again when `error` is a lost file: React keeps a lazy() that failed failed, so a button that
 * only draws the screen again changes nothing. By itself (`asked` false) at most once in a minute, so a file that is
 * really gone cannot loop, never offline, and never while the reader is on the way out of the page. Returns whether
 * the page is on its way.
 */
export function reloadLost(error, { asked = false, win = window, now = Date.now() } = {}) {
  if (!isLostFile(error)) return false;
  if (!asked) {
    if (win.navigator?.onLine === false || now - left < LEAVING_MS) return false;
    try {
      if (now - (Number(win.sessionStorage.getItem(KEY)) || 0) < AGAIN_MS) return false;
      win.sessionStorage.setItem(KEY, String(now));
    } catch { return false; /* storage refused: no way to count, so no reload */ }
  }
  win.location.reload();
  return true;
}
