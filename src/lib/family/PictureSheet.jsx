// One picture over the whole screen of a sister site, brought closer with the fingers as on vetmock.com
// (components/BigPicture.jsx there; the hand is lib/zoom/hand.js for all of them). Back closes it. Load it when a
// picture is there to be opened, with `lazy`, so a page without one does not carry it.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useZoom } from '../../hooks/useZoom.js';
import CrispCopy from '../crisp/CrispCopy.jsx';
import { holdsOf } from '../zoom/view.js';
import { wholePage } from '../zoom/page.js';
import { useBackCloses } from './back.js';
import { takeLauncher } from './launcher.js';
import './picture-sheet.css';

const SIGNS = {
  close: 'm6 6 12 12M18 6 6 18',
  back: 'm14.5 6.5-5.5 5.5 5.5 5.5',
  on: 'm9.5 6.5 5.5 5.5-5.5 5.5',
  whole: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
};
const Sign = ({ name }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SIGNS[name]} /></svg>
);

function Stage({ picture, pad, came, turns, onTurn, onClose, act }) {
  const stage = useRef(null), layer = useRef(null), shown = useRef(null);
  const [state, setState] = useState('');
  const [own, setOwn] = useState(null);
  const [near, setNear] = useState(false);
  const size = picture.width && picture.height ? picture : own;
  const film = size && { width: size.width, height: size.height, holds: holdsOf(picture.src, own?.width) };
  act.current = useZoom({
    stage, layer, film, pad, turns, onTurn, onLeave: onClose, onBeside: onClose,
    // Once the screen asks for more points than the file has, it is made crisp (lib/crisp).
    onLook: own && !near ? () => { if (asksMore()) setNear(true); } : undefined,
  });
  const asksMore = () => act.current.now && act.current.now.k * film.width * (window.devicePixelRatio || 1) > own.width * 1.2;
  useEffect(() => { if (own && asksMore()) setNear(true); }, [own]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div ref={stage} className="pic-sheet-stage" role="application" aria-label={picture.alt || 'ภาพขยาย'} tabIndex={0} data-came={came || undefined}>
        <div ref={layer} className="pic-sheet-layer" style={film ? { width: film.width, height: film.height } : undefined}>
          {picture.thumb && state !== 'ready' && <img src={picture.thumb} alt="" draggable="false" data-ready="" />}
          {picture.src && (
            <img ref={shown} src={picture.src} alt={picture.alt || ''} draggable="false" data-ready={state === 'ready' ? '' : undefined}
              onLoad={({ target }) => { setOwn({ width: target.naturalWidth || 1000, height: target.naturalHeight || 750 }); setState('ready'); }}
              onError={() => setState('lost')} />
          )}
          {near && <CrispCopy of={shown} />}
        </div>
      </div>
      {state === 'lost' && <p className="pic-sheet-lost" role="status">ภาพนี้ยังไม่มา ลองเปิดใหม่อีกครั้ง</p>}
      <button type="button" className="pic-sheet-key is-whole" onClick={() => act.current.fit()} aria-label="ดูทั้งภาพ"><Sign name="whole" /></button>
    </>
  );
}

/**
 * `picture`: { src, thumb, width, height, alt }; without a size it waits for the file's own, and `thumb` stands in its
 * place until it is there. `foot` is said under it. In a row of pictures `index`, `count` and `onTurn(1 | -1)` say
 * where one is and turn to the next.
 */
export default function PictureSheet({ picture, foot, index = 0, count = 1, onTurn, onClose }) {
  const frame = useRef(null), close = useRef(null), bar = useRef(null), act = useRef(null);
  const [came, setCame] = useState(0);
  const turns = { back: index > 0, on: index < count - 1 };
  const turn = (by) => { if (by > 0 ? !turns.on : !turns.back) return; setCame(by); onTurn(by); };
  useBackCloses(true, onClose);

  // The page behind has keys of its own (a set of questions is answered with 1 to 5): it hears none while this is open.
  const heard = useRef(null);
  heard.current = (event) => {
    event.stopPropagation();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const near = frame.current.querySelector('[data-near]'), by = 60;
    const arrow = (dx, dy) => (near ? act.current.move(dx, dy) : turn(-Math.sign(dx)));
    const keys = {
      Escape: onClose, '+': () => act.current.zoom(1.5), '=': () => act.current.zoom(1.5), '-': () => act.current.zoom(1 / 1.5), 0: () => act.current.fit(),
      ArrowLeft: () => arrow(by, 0), ArrowRight: () => arrow(-by, 0), ArrowUp: () => near && act.current.move(0, by), ArrowDown: () => near && act.current.move(0, -by),
      Tab: () => {
        const all = [...frame.current.querySelectorAll('button, [tabindex="0"], a[href]')].filter((el) => getComputedStyle(el).visibility !== 'hidden');
        all[(all.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
      },
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    keys[event.key]();
  };
  useLayoutEffect(() => {
    const onKey = (event) => heard.current(event);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  useEffect(() => {
    const was = takeLauncher() || document.activeElement, page = document.documentElement.style, { overflow } = page;
    close.current?.focus({ preventScroll: true });
    page.overflow = 'hidden';
    const back = wholePage();
    return () => { back?.(); page.overflow = overflow; if (document.contains(was)) was.focus?.({ preventScroll: true }); };
  }, []);
  const pad = () => {
    const side = 16, top = (close.current?.offsetTop || side) + (close.current?.offsetHeight || 44) + 8;
    return { left: side, right: side, top, bottom: Math.max(side, (bar.current?.offsetHeight || 0) + 8) };
  };
  return createPortal(
    <div ref={frame} className="pic-sheet" role="dialog" aria-modal="true" aria-label={count > 1 ? `รูป ${index + 1} จาก ${count}` : 'ภาพขยาย'}>
      <Stage key={index} picture={picture} pad={pad} came={came} turns={turns} onTurn={turn} onClose={onClose} act={act} />
      {foot && <div ref={bar} className="pic-sheet-foot">{foot}</div>}
      {turns.back && <button type="button" className="pic-sheet-key is-back" onClick={() => turn(-1)} aria-label="รูปก่อนหน้า"><Sign name="back" /></button>}
      {turns.on && <button type="button" className="pic-sheet-key is-on" onClick={() => turn(1)} aria-label="รูปถัดไป"><Sign name="on" /></button>}
      {count > 1 && <span className="pic-sheet-count" aria-hidden="true">{index + 1} / {count}</span>}
      <button ref={close} type="button" className="pic-sheet-key is-close" onClick={onClose} aria-label="ปิด"><Sign name="close" /></button>
    </div>,
    document.body,
  );
}
