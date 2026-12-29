// One picture under the hand (hooks/useZoom.js): two fingers, a double tap, the wheel or a trackpad bring it closer, one
// finger moves it. While it stands whole, a sideways stroke turns to the next picture. The small picture stands in its
// place until the large one has come.
import { useEffect, useRef, useState } from 'react';
import { useZoom } from '../hooks/useZoom.js';
import CrispCopy from '../lib/crisp/CrispCopy.jsx';
import { holdsOf } from '../lib/zoom/view.js';
import NavIcon from './NavIcon.jsx';
import '../styles-pictures.css';

/**
 * `picture`: { src, thumb, width, height, alt, finer, holds }. Without a size it waits for the file's own. `finer(signal)`
 * answers the address of a sharper copy, asked for once, when the picture is brought closer than its own pixels; `holds`:
 * how many points wide that copy is. A picture comes only as near as its sharpest file has something to show, and one
 * without a sharper file is made crisp on the device (lib/crisp).
 * `over` is drawn on the picture, placed by shares of it. `start`: { x, y, r } in the picture's pixels, where it opens.
 * `came`: 1 or -1 when a stroke brought it. The other hands are told in lib/zoom/hand.js. Give it a `key` per picture.
 */
export default function PictureStage({ picture, label, over, start, pad, came, onTurn, turns, onLeave, onBeside, onTap, onReady, children }) {
  const stage = useRef(null), layer = useRef(null), shown = useRef(null);
  const [state, setState] = useState('');
  const [again, setAgain] = useState(0);
  const [own, setOwn] = useState(null);
  const [near, setNear] = useState(false);
  const [finer, setFiner] = useState(''); // 'none': the sharper copy did not come
  const size = picture.width && picture.height ? picture : own;
  const holds = picture.holds || (picture.finer ? undefined : holdsOf(picture.src, own?.width));
  const film = size && { width: size.width, height: size.height, holds };
  const act = useZoom({
    stage, layer, film, pad, onTurn, turns, onLeave, onBeside, onTap, patient: Boolean(onTap),
    // Once the screen asks for more pixels than the file has.
    onLook: own && !near ? () => { if (asksMore()) setNear(true); } : undefined,
  });
  const asksMore = () => act.now && act.now.k * film.width * (window.devicePixelRatio || 1) > own.width * 1.2;
  // On a phone's fine screen a small file is too few already while it stands whole. A sharper one is not downloaded for that.
  useEffect(() => { if (own && !picture.finer && asksMore()) setNear(true); }, [own]); // eslint-disable-line react-hooks/exhaustive-deps
  const { finer: ask } = picture;
  useEffect(() => {
    if (!near || !ask) return undefined;
    const stop = new AbortController();
    let made;
    ask(stop.signal).then((src) => { if (stop.signal.aborted) URL.revokeObjectURL(src); else { made = src; setFiner(src); } }, () => { if (!stop.signal.aborted) setFiner('none'); });
    return () => { stop.abort(); if (made) URL.revokeObjectURL(made); };
  }, [near]); // eslint-disable-line react-hooks/exhaustive-deps
  // It is seen whole for a moment, so one knows which part of it this is.
  useEffect(() => {
    if (!start || !film) return undefined;
    const then = setTimeout(() => act.show(start, 0.94, 420), 260);
    return () => clearTimeout(then);
  }, [film?.width, film?.height]); // eslint-disable-line react-hooks/exhaustive-deps
  const src = again ? `${picture.src}${picture.src.includes('?') ? '&' : '?'}again=${again}` : picture.src;
  return (
    <div className="vmx-pic">
      <div ref={stage} className="vmx-pic-stage" role="application" aria-label={label} tabIndex={0} data-came={came}>
        <div ref={layer} className="vmx-pic-layer" style={film ? { width: film.width, height: film.height } : undefined}>
          {picture.thumb && state !== 'ready' && <img src={picture.thumb} alt="" draggable="false" />}
          <img
            key={again} ref={shown} src={src} alt={picture.alt || ''} draggable="false" data-ready={state === 'ready' || undefined}
            onLoad={({ target }) => { setOwn({ width: target.naturalWidth || 1000, height: target.naturalHeight || 750 }); setState('ready'); onReady?.(); }}
            onError={() => setState('lost')}
          />
          {near && (!ask || finer === 'none') && <CrispCopy of={shown} />}
          {finer && finer !== 'none' && <img src={finer} alt="" draggable="false" />}
          {over}
        </div>
        {!state && !picture.thumb && <p className="vmx-pic-wait">กำลังโหลดภาพ</p>}
      </div>
      {children}
      {state === 'lost' && (
        <p className="vmx-pic-lost" role="status">
          <span>ภาพนี้ยังไม่มา</span>
          <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => { setState(''); setAgain((n) => n + 1); }}>ลองใหม่</button>
        </p>
      )}
      <button type="button" className="vmx-pic-whole" aria-label="ดูทั้งภาพ" onClick={() => act.fit()}><NavIcon name="fullscreen-exit" size={22} /></button>
    </div>
  );
}
