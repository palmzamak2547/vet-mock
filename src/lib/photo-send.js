// photo-send.js: a chosen picture on its way, wherever the student goes meanwhile
// ============================================================
// The sheet that frames a picture closes on "ใช้รูปนี้", and the picture stands everywhere at once
// (lib/own-face.js). What becomes of it (sent, taken, refused, or lost on a weak signal, with a way to send
// the same picture again) is kept here and said under the picture on the profile.
// ============================================================

/** @type {{ uid: string, word: string, again?: () => void } | null} */
let note = null;
const listeners = new Set();
export const photoNote = (uid) => (note?.uid === uid ? note : null);
export function onPhotoNote(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function sayPhoto(next) {
  note = next;
  for (const fn of listeners) fn();
}

let latest = null; // the last thing asked for: only that one is spoken of

// What another try can mend: no signal, or an answer that did not come.
const MENDS = new Set(['offline', 'failed']);

/** Sends the framed square; `small` is drawn meanwhile. */
export async function sendPhoto(uid, square, small) {
  const again = () => { sendPhoto(uid, square, small); };
  const mine = latest = {};
  sayPhoto({ uid, word: 'uploading' });
  let done;
  try {
    done = await (await import('./profile-picture.js')).uploadPicture(square, uid, { ready: true, small });
  } catch {
    done = { ok: false, problem: 'failed' };
  }
  if (latest !== mine) return done; // another picture was chosen meanwhile: the note is about that one
  sayPhoto(done.ok ? { uid, word: 'saved' } : { uid, word: done.problem, ...(MENDS.has(done.problem) ? { again } : {}) });
  return done;
}

export async function dropPhoto(uid) {
  const mine = latest = {};
  sayPhoto({ uid, word: 'removing' });
  let done;
  try {
    done = await (await import('./profile-picture.js')).removePicture(uid);
  } catch {
    done = { ok: false, problem: 'failed' };
  }
  if (latest === mine) sayPhoto({ uid, word: done.ok ? 'removed' : done.problem });
  return done;
}
