// useOwnFace(user): the student's own name and picture as this device keeps them (lib/own-face.js), the same
// object at every place that draws the student, redrawn when a picture is chosen, saved or removed anywhere
// in the app. `ask`: this place also sees to it that the copy is still the right one, once the page has
// settled ('settled', the header) or at once ('now', the profile page). The code that asks loads only then.
import { useEffect, useSyncExternalStore } from 'react';
import { onOwnFace, ownFace } from '../lib/own-face.js';

export function useOwnFace(uid, ask = '') {
  const face = useSyncExternalStore(onOwnFace, () => ownFace(uid), () => null);
  useEffect(() => {
    if (!uid || !ask) return undefined;
    const run = () => { import('../lib/profile-picture.js').then((lib) => lib.readOwnPicture(uid, { now: ask === 'now' })).catch(() => {}); };
    if (ask === 'now') { run(); return undefined; }
    // A device that has never asked for this account does so at once: until then it draws the ready-made one.
    const later = setTimeout(run, ownFace(uid)?.at ? 2500 : 0);
    return () => clearTimeout(later);
  }, [uid, ask]);
  return face;
}

/** The picture others see of the student: their own, unless it is hidden or there is none. */
export const facePhoto = (face) => (face?.src && face.state === 'shown' ? face.src : '');
