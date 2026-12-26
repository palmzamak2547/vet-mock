// A screen whose code or stylesheet could not be downloaded: a weak signal, or a deploy that replaced the files.
// Shared by the sites. A page whose first files are lost, before any of this can run, is boot-guard.js's.
const KEY = 'vmx-boot-again'; // boot-guard.js counts its own reload under the same name: one in a minute, whoever asks
const AGAIN_MS = 60_000;

/** Engines word it differently; Vite throws its own "Unable to preload CSS" when only the stylesheet failed. */
export function isLostFile(error) {
  const msg = error?.message || (error ? String(error) : '');
  return /dynamically imported module|module script|loading chunk|ChunkLoadError|Importing a module script failed|Unable to preload CSS/i.test(msg);
}

/**
 * Loads the page again when `error` is a lost file: React keeps a lazy() that failed failed, so a button that
 * only draws the screen again changes nothing. By itself (`asked` false) at most once in a minute and never
 * offline, so a file that is really gone cannot loop. Returns whether the page is on its way.
 */
export function reloadLost(error, { asked = false, win = window, now = Date.now() } = {}) {
  if (!isLostFile(error)) return false;
  if (!asked) {
    if (win.navigator?.onLine === false) return false;
    try {
      if (now - (Number(win.sessionStorage.getItem(KEY)) || 0) < AGAIN_MS) return false;
      win.sessionStorage.setItem(KEY, String(now));
    } catch { return false; /* storage refused: no way to count, so no reload */ }
  }
  win.location.reload();
  return true;
}
