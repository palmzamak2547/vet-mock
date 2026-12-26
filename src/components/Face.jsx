// ============================================================
// Face: a member's picture, the same at every place that shows one
// ============================================================
// Their own upload where they have one, else the ready-made picture they chose. The disc keeps its place and
// shows the ready-made picture until the upload has arrived and is decoded, then the upload fades in over it:
// nothing moves, and nothing pops. The student's own picture comes from their device (lib/own-face.js), so it
// is there in the first frame; a classmate's is asked for when their row is near the screen, many rows in one
// request (wantPicture in lib/profile-picture.js), and only by a signed-in member.
//
//   <Face id={row.user_id} emoji={row.profiles?.avatar_emoji} size={32} />
//
// A list that already holds the pictures (a group's members, the admin's table) passes them as `picture`.
// ============================================================
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { shownPicture } from '../lib/public-display.js';
import { viewerId } from '../lib/own-face.js';
import { facePhoto, useOwnFace } from '../hooks/useOwnFace.js';

let near = null;
const seen = new WeakMap();
/** Calls fn once, when the row comes within a screen of being looked at. */
function whenNear(el, fn) {
  if (typeof IntersectionObserver === 'undefined') { fn(); return () => {}; }
  near ||= new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { near.unobserve(e.target); seen.get(e.target)?.(); }
  }, { rootMargin: '400px' });
  seen.set(el, fn);
  near.observe(el);
  return () => { near.unobserve(el); seen.delete(el); };
}

let lib = null; // lib/profile-picture.js, once a classmate's picture was wanted
const waiting = new Set();
const subscribe = (fn) => {
  if (lib) return lib.onPicturesChanged(fn);
  waiting.add(fn);
  return () => { waiting.delete(fn); };
};
const load = () => import('../lib/profile-picture.js').then((m) => {
  if (!lib) { lib = m; m.onPicturesChanged(() => waiting.forEach((fn) => fn())); }
  return m;
});

/** A classmate's picture as it is known now; asked for when `ref` comes near the screen. */
function useOthersPicture(id, ref) {
  const url = useSyncExternalStore(subscribe, () => {
    const row = id && lib?.pictureNow(id);
    return row && row.state === 'shown' && row.url ? row.url : '';
  }, () => '');
  useEffect(() => {
    if (!id || !ref.current) return undefined;
    return whenNear(ref.current, () => { load().then((m) => m.wantPicture(id), () => {}); });
  }, [id, ref]);
  return url;
}

/** The upload to draw for an account, '' for none: the student's own from the device, a classmate's once asked for. */
export function useFaceSrc(id, ref, { on = true, ask = '' } = {}) {
  const mine = Boolean(id) && id === viewerId();
  const own = useOwnFace(on && mine ? id : null, on && mine ? ask : '');
  const theirs = useOthersPicture(on && !mine && id && viewerId() ? id : null, ref);
  return mine ? facePhoto(own) : theirs;
}

export default function Face({ id = null, emoji = null, size = 32, className = '', ask = '', photo = null, onBroken = null }) {
  const ref = useRef(null);
  const known = useFaceSrc(id, ref, { on: photo === null, ask });
  const src = photo === null ? known : photo;
  const [bad, setBad] = useState('');
  const [ready, setReady] = useState('');
  const draw = Boolean(src) && src !== bad;
  // The student's own picture is on the device: it is drawn at once, with nothing under it to fade from.
  const atOnce = draw && src.startsWith('data:');
  const failed = () => {
    setBad(src);
    if (!atOnce) lib?.forgetPictureUrl(src);
    onBroken?.(src);
  };
  return (
    <span
      ref={ref}
      className={`vmx-face${className ? ` ${className}` : ''}`}
      style={{ '--face': typeof size === 'number' ? `${size}px` : size }}
      aria-hidden="true"
      data-photo={draw ? (atOnce || ready === src ? 'in' : 'coming') : undefined}
    >
      {!atOnce && <span className="vmx-face-ready">{shownPicture(emoji)}</span>}
      {draw && (
        <img
          key={src}
          src={src}
          alt=""
          decoding={atOnce ? 'sync' : 'async'}
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={() => setReady(src)}
          onError={failed}
          data-testid="profile-photo"
        />
      )}
    </span>
  );
}
