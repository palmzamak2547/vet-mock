// ============================================================
// NetNote: the signal gone or back, or the account out of reach, said over the page
// ============================================================
// It was a strip above the header bar: the whole page went down 43 px under
// the reader's finger when the signal dropped, up again when it came back,
// and a page scrolled away from its top showed nothing. The note now lies
// under the bar for a few seconds and moves nothing. While something is
// wrong the bar keeps a mark (HeaderBar.jsx) that opens it again; a page
// with no bar (results, review, the exam's settings) gets the same mark here,
// at the foot of the page, clear of the buttons on top and of the bar below.
// ============================================================
import { useEffect, useRef, useState } from 'react';
import Mochi from './Mochi.jsx';
import NavIcon from './NavIcon.jsx';

export const NET_NOTE_SHOW = 'vmx-net-note';
const STAYS_MS = 7000;

/** `is`: 'offline', 'trouble' (connected, and the account does not answer) or 'back'. `bar`: the header bar is on
 *  the page, and its mark with it. */
export default function NetNote({ is, message, action = null, bar = true }) {
  const [turn, setTurn] = useState(1); // 0 = put away
  const box = useRef(null);
  useEffect(() => {
    const show = () => setTurn((n) => n + 1);
    window.addEventListener(NET_NOTE_SHOW, show);
    return () => window.removeEventListener(NET_NOTE_SHOW, show);
  }, []);
  useEffect(() => { setTurn((n) => n + 1); }, [is]);
  useEffect(() => {
    if (!turn) return undefined;
    // Not from under someone who has come to its button by keyboard.
    const timer = window.setInterval(() => { if (!box.current?.querySelector(':focus-visible')) setTurn(0); }, STAYS_MS);
    return () => window.clearInterval(timer);
  }, [turn]);
  return (
    <div role="status" ref={box}>
      {turn > 0 && (
        <div className={`vmx-net-note${is === 'back' ? ' is-back' : ''}`}>
          {/* The bar's own mark: a picture not fetched yet cannot come without a signal. */}
          {is === 'back' ? <Mochi state="happy" size={28} slot="connection" /> : <NavIcon name="offline" size={24} />}
          <span>{message}</span>
          {action && <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={action.onClick} aria-label={action.name}>{action.label}</button>}
        </div>
      )}
      {turn === 0 && !bar && is !== 'back' && <NetMark online={is === 'trouble'} className="vmx-net-mark" />}
    </div>
  );
}

/** What stays while something is wrong: opens the note again. */
export function NetMark({ online, className = '' }) {
  return (
    <button type="button" className={`vmx-theme-btn vmx-net-btn ${className}`} onClick={() => window.dispatchEvent(new Event(NET_NOTE_SHOW))}
      title={online ? 'ยังซิงก์กับบัญชีไม่ได้' : 'ออฟไลน์อยู่'} aria-label={online ? 'ยังซิงก์กับบัญชีไม่ได้ ดูรายละเอียด' : 'ออฟไลน์อยู่ ดูรายละเอียด'}>
      <NavIcon name="offline" size={20} />
    </button>
  );
}
