// One picture under the hand: two fingers, the wheel or a double tap bring it closer, one finger moves it
// (hooks/useFilmView.js). While it stands whole, a sideways stroke turns to the next picture. The small picture stands
// in its place until the large one has come.
import { useRef, useState } from 'react';
import { useFilmView } from '../hooks/useFilmView.js';
import NavIcon from './NavIcon.jsx';
import '../styles-pictures.css';

const STROKE = 48; // px sideways that turn the page

/** `picture`: { src, thumb, width, height }. `onTurn(1 | -1)` hears a stroke. Give it a `key` per picture. */
export default function PictureStage({ picture, label, onTurn, children }) {
  const stage = useRef(null), layer = useRef(null), marks = useRef(null), from = useRef(null);
  const [state, setState] = useState('');
  const [again, setAgain] = useState(0);
  const { act, hand } = useFilmView({ stage, layer, marks, film: picture });
  const down = (event) => {
    // A second finger is a pinch, never a stroke.
    from.current = from.current || !onTurn || stage.current.hasAttribute('data-near') ? null : { x: event.clientX, y: event.clientY, id: event.pointerId };
    hand.onPointerDown(event);
  };
  const up = (event) => {
    hand.onPointerUp(event);
    const start = from.current;
    from.current = null;
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX - start.x, y = event.clientY - start.y;
    if (Math.abs(x) > STROKE && Math.abs(x) > Math.abs(y) * 1.5) onTurn(x < 0 ? 1 : -1);
  };
  const cancel = (event) => { from.current = null; hand.onPointerCancel(event); };
  return (
    <div className="vmx-pic">
      <div ref={stage} className="vmx-pic-stage" role="application" aria-label={label} tabIndex={0} {...hand} onPointerDown={down} onPointerUp={up} onPointerCancel={cancel}>
        <div ref={layer} className="vmx-pic-layer" style={{ width: picture.width, height: picture.height }}>
          {picture.thumb && state !== 'ready' && <img src={picture.thumb} alt="" draggable="false" />}
          <img key={again} src={again ? `${picture.src}?again=${again}` : picture.src} alt="" draggable="false" data-ready={state === 'ready' || undefined} onLoad={() => setState('ready')} onError={() => setState('lost')} />
        </div>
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
