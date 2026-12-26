// ============================================================
// own-face.js: the student's own name and picture, kept on this device
// ============================================================
// A student's uploaded picture stands behind a link that lives for minutes, and that link is minted by a
// signed request: drawn from the network alone it came a second or more after the page, and the header never
// asked for it. So the device keeps the last name and picture it showed for the account that is signed in,
// and every place that draws the student (the header, its menu, the profile, the cards, their own row on a
// board) reads them here, in the first frame. What the server says later replaces them (profile-picture.js).
//
// One record for one account, only the student's own: another account signing in replaces it, signing out
// removes it (useAuth.js), and a classmate's picture is never written to the device. Small: in the first load.
// ============================================================
import { readStoredJson, isPlainObject } from './stored-json.js';

export const OWN_FACE_KEY = 'vmx-own-face';
// The server keeps 256 px squares of 10 to 20 KB. A copy far above that is not one of them.
export const MAX_SRC = 120_000;

/** @typedef {{ uid: string, name?: string, emoji?: string, src?: string | null, id?: string | null, state?: string, at?: number, busy?: boolean }} OwnFace */

const IMAGE = /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const sound = (r) => isPlainObject(r) && typeof r.uid === 'string' && (r.src == null || (typeof r.src === 'string' && r.src.length <= MAX_SRC && IMAGE.test(r.src)));

/** @type {string | null | undefined} */
let viewer; // the account signed in here; undefined until the app knows
/** @type {OwnFace | null | undefined} */
let kept; // undefined: not read from the device yet
let trying = null; // a picture just chosen, on its way to the server: { uid, src }
let shown = null; // what ownFace() last gave, one object until something changes
let shownFor = null;
const listeners = new Set();

function changed() {
  shown = null;
  for (const fn of listeners) fn();
}
export function onOwnFace(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const read = () => {
  if (kept === undefined) kept = /** @type {any} */ (readStoredJson(OWN_FACE_KEY, null, { accept: sound }));
  return kept;
};
function write() {
  try {
    if (kept) localStorage.setItem(OWN_FACE_KEY, JSON.stringify(kept));
    else localStorage.removeItem(OWN_FACE_KEY);
  } catch { /* storage full or closed: the picture is still drawn while the app is open */ }
}

/** Who is signed in. null (a guest, or signed out) takes the copy off the device. */
export function setViewer(uid) {
  if (viewer === uid) return;
  viewer = uid;
  trying = null;
  if (read() && read()?.uid !== uid) { kept = null; write(); }
  changed();
}
export const viewerId = () => viewer ?? null;

/** What this device knows of the account's own name and picture, or null. @returns {OwnFace | null} */
export function ownFace(uid) {
  if (!uid) return null;
  if (shown && shownFor === uid) return shown;
  const base = read()?.uid === uid ? kept : null;
  const mine = trying?.uid === uid ? trying : null;
  if (!base && !mine) return null;
  shownFor = uid;
  shown = /** @type {OwnFace} */ (mine ? { ...base, ...mine, state: 'shown', busy: true } : base);
  return shown;
}

/** Keeps what is now known of the account; the rest of the record stays. An answer that comes after the account has left is dropped. */
export function keepOwnFace(uid, patch) {
  if (!uid || viewer !== uid) return;
  const base = read()?.uid === uid ? kept : { uid };
  const next = { ...base, ...patch, uid };
  if (!sound(next)) return;
  if (base === kept && Object.keys(patch).every((k) => Object.is(kept?.[k], patch[k]))) return;
  kept = next;
  write();
  changed();
}

/** Draws a picture that is still being sent; null goes back to the one before. */
export function tryOwnPicture(uid, src) {
  trying = src && viewer === uid ? { uid, src } : null;
  changed();
}

// The same account in another tab changed its picture, or signed out there.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== OWN_FACE_KEY && event.key !== null) return;
    kept = undefined;
    changed();
  });
}

/** For tests. */
export function resetOwnFace() { viewer = undefined; kept = undefined; trying = null; shown = null; shownFor = null; }
