// ============================================================
// hand-file.js: a file made in the page, handed to another app
// ============================================================
// On a phone the share sheet puts the file straight into the app it is for
// (Anki, Calendar, GoodNotes, Files); on a computer it is a download. An
// app's own browser (LINE, Instagram) that cannot do either is told apart, so
// the page can offer the way out instead of a tap that does nothing.
// ============================================================

/** Save bytes under a name through the browser's own download. */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Safari asks before it saves; the link must outlive a slow answer.
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
}

const onTouch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

function canShareFile(file) {
  try { return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }); } catch { return false; }
}

/**
 * Hand a file over.
 * @param {File} file
 * @param {{ inApp?: boolean }} [o] inApp: the page is open inside another app's browser
 * @returns {Promise<'shared'|'closed'|'saved'|'tap'|'leave'>}
 *   closed: the student closed the share sheet. tap: the file took longer to make than the browser lets
 *   one tap last, so it asks for another. leave: nothing here can hand over a file.
 */
export async function handFile(file, { inApp = false } = {}) {
  if ((onTouch() || inApp) && canShareFile(file)) {
    if (navigator.userActivation && !navigator.userActivation.isActive) return 'tap';
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'closed';
      // Chrome shares only the kinds of file on its list; a deck is not one, so it is saved instead.
    }
  }
  if (inApp) return 'leave';
  saveBlob(file, file.name);
  return 'saved';
}
