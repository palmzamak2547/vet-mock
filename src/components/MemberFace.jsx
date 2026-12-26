// ============================================================
// MemberFace: a classmate's picture in a row, which opens large
// ============================================================
// A ready-made picture is only a picture. An upload opens on a tap: large, with the name under it and the way
// to report it, so a picture can be reported wherever it is seen.
// ============================================================
import { Suspense, useRef, useState } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import { viewerId } from '../lib/own-face.js';
import { shownName } from '../lib/public-display.js';
import Face, { useFaceSrc } from './Face.jsx';

const FaceLarge = lazyWithRetry(() => import('./FaceLarge.jsx'));

export default function MemberFace({ id, name, emoji, size = 32 }) {
  const ref = useRef(null);
  const src = useFaceSrc(id, ref);
  const [open, setOpen] = useState(false);
  const face = <Face photo={src} emoji={emoji} size={size} />;
  if (!src || id === viewerId()) return <span ref={ref} className="vmx-member-face">{face}</span>;
  return (
    <>
      <button type="button" className="vmx-member-face" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`ดูรูปของ ${shownName(name)}`}>{face}</button>
      {open && <Suspense fallback={null}><FaceLarge id={id} name={shownName(name)} emoji={emoji} src={src} onClose={() => setOpen(false)} /></Suspense>}
    </>
  );
}
