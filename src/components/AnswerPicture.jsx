// The real picture that belongs to a revealed answer: the organism, the lesion or the tissue the question names, out of
// the picture library. A tap opens it on the whole screen with its neighbours. Which question gets which row:
// src/lib/question-pictures.js. The library's data is a chunk of its own and is asked for here, after the answer; the
// box has its full height from the first paint, so nothing under it moves when the picture comes in.
import { Suspense, useEffect, useState } from 'react';
import { importFresh } from '../lib/chunk-error.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { useShownLang } from '../lib/ui-lang.js';
import NavIcon from './NavIcon.jsx';

const PictureRoom = lazyWithRetry(() => import('./PictureRoom.jsx'));

let library = null;
const loadLibrary = () => importFresh(() => import('../lib/tissues.js')).then((m) => { library = m; return m; });

/** `small`: only the picture, for a place that has its own words (the card of a word, TermPopup). */
export default function AnswerPicture({ row, small = false }) {
  const [names, setNames] = useState(library);
  const [asked, setAsked] = useState(0), [failed, setFailed] = useState(false);
  useEffect(() => {
    if (names) return undefined;
    let alive = true;
    loadLibrary().then((m) => { if (alive) { setFailed(false); setNames(m); } }, () => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [names, asked]);
  const room = useBackCloses(), english = useShownLang() === 'en';
  const tissue = names?.ROWS.find(({ id }) => id === row);
  const items = tissue ? tissue.pictures.map((picture) => ({ ...names.itemOf(picture), tissue })) : [];
  if (names && !tissue) return null;
  const name = tissue && (english ? <span lang="en">{tissue.en}</span> : tissue.th);
  return (
    <>
      <button type="button" className={small ? 'vmx-ansp is-small' : 'vmx-ansp'} aria-label={small && tissue ? `เปิดภาพ ${english ? tissue.en : tissue.th}` : undefined} disabled={!tissue && !failed} onClick={() => (tissue ? room.show() : setAsked((n) => n + 1))}>
        <span className="vmx-ansp-img">
          {tissue && <img src={items[0].thumb} alt="" width="112" height="88" decoding="async" loading="lazy" />}
          {tissue && <span className="vmx-ansp-n" aria-hidden="true"><NavIcon name="image" size={15} />{items.length > 1 && items.length}</span>}
        </span>
        {!small && (
          <span className="vmx-ansp-words">
            {tissue ? <b>{name}</b> : <span>{failed ? 'โหลดภาพไม่ได้ แตะเพื่อลองใหม่' : 'ภาพจริงของเรื่องนี้'}</span>}
            {tissue && !english && <span lang="en">{tissue.en}</span>}
          </span>
        )}
      </button>
      {room.open && tissue && <Suspense fallback={null}><PictureRoom items={items} onClose={() => room.hide()} /></Suspense>}
    </>
  );
}
