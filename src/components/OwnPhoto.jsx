// ============================================================
// OwnPhoto: the student's own picture, which opens the way to change it
// ============================================================
// The profile and the account page draw it. A tap opens PhotoSheet.jsx on a history entry of its own, so Back
// closes the sheet; the sheet's code is fetched when the picture is pointed at or the page has settled.
// OwnPhotoNote says beside it what became of a picture just sent (lib/photo-send.js), or that it is hidden.
// ============================================================
import { Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { useOwnFace } from '../hooks/useOwnFace.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import { onPhotoNote, photoNote, sayPhoto } from '../lib/photo-send.js';
import { shownPicture } from '../lib/public-display.js';
import Face from './Face.jsx';
import NavIcon from './NavIcon.jsx';

const PhotoSheet = lazyWithRetry(() => import('./PhotoSheet.jsx'));

export default function OwnPhoto({ user, profile, size = 96, level = null, onProfile }) {
  const face = useOwnFace(user.id, 'now');
  const { open, show, hide } = useBackCloses();
  useEffect(() => {
    const t = setTimeout(() => PhotoSheet.prefetch(), 1200);
    return () => clearTimeout(t);
  }, []);
  // The owner sees a hidden picture too, with the reason beside it (OwnPhotoNote).
  return (
    <>
      <button
        type="button"
        className={`vmx-own-photo${face?.busy ? ' is-busy' : ''}`}
        style={{ '--face': `${size}px`, ...(level ? { '--vmx-level': `${level.pct}%` } : {}) }}
        onPointerEnter={() => PhotoSheet.prefetch()}
        onClick={show}
        aria-haspopup="dialog"
        aria-label="เปลี่ยนรูปโปรไฟล์"
        data-testid="hub-photo"
      >
        <Face size={size} emoji={shownPicture(profile?.avatar_emoji || face?.emoji)} photo={face?.src || ''} />
        <span className="vmx-own-photo-camera" aria-hidden="true"><NavIcon name="camera" size={18} /></span>
      </button>
      {open && (
        <Suspense fallback={null}>
          <PhotoSheet user={user} profile={profile} face={face} onProfile={onProfile} onClose={hide} />
        </Suspense>
      )}
    </>
  );
}

const HIDDEN = new Set(['hidden_reports', 'hidden_admin', 'blocked']);
const GOOD = new Set(['uploading', 'saved', 'removing', 'removed']);

export function OwnPhotoNote({ uid }) {
  const note = useSyncExternalStore(onPhotoNote, () => photoNote(uid), () => null);
  const face = useOwnFace(uid);
  const word = note?.word || (HIDDEN.has(face?.state || '') ? face?.state : '');
  const [words, setWords] = useState(null);
  useEffect(() => {
    if (!word || words) return undefined;
    let alive = true;
    import('../lib/profile-picture.js').then((lib) => { if (alive) setWords(lib.PICTURE_WORDS); }, () => {});
    return () => { alive = false; };
  }, [word, words]);
  // Said, then out of the way; a problem stays until the next try.
  useEffect(() => {
    if (note?.word !== 'saved' && note?.word !== 'removed') return undefined;
    const t = setTimeout(() => sayPhoto(null), 6000);
    return () => clearTimeout(t);
  }, [note]);
  const text = word && words ? words[word] || words.failed : '';
  return (
    <div className={`vmx-photo-note${text ? ' is-on' : ''}${GOOD.has(word) ? '' : ' is-problem'}`} data-testid="profile-photo-note">
      <p role="status" aria-live="polite">{text}</p>
      {text && note?.again && <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={note.again}>ลองอีกครั้ง</button>}
    </div>
  );
}
