// A sheet at the foot of a phone goes down with the finger: spread `grip` on its head, give `ref` the sheet
// itself. Let go past a quarter of its height, or with a flick, and it closes; short of that it goes back.
import { useRef } from 'react';

const FLICK = 0.5; // px per ms
const HELD = 80; // ms without a move: the finger stopped, and how fast it once went says nothing
const LEAVE = 160; // ms

export function useSheetDrag(ref, onClose, { enabled = () => matchMedia('(max-width: 599px)').matches } = {}) {
  const drag = useRef(null);
  const move = (y) => {
    const sheet = ref.current;
    if (!sheet) return;
    sheet.style.transition = 'none';
    sheet.style.transform = y > 0 ? `translateY(${y}px)` : '';
  };
  const end = (event, cancelled) => {
    const d = drag.current;
    drag.current = null;
    const sheet = ref.current;
    if (!d || !sheet) return;
    const y = event.clientY - d.from;
    const speed = event.timeStamp - d.last.at > HELD ? 0 : d.speed;
    if (cancelled || y <= 8 || (y <= sheet.offsetHeight / 4 && speed <= FLICK)) {
      sheet.style.transition = '';
      sheet.style.transform = '';
      return;
    }
    // It leaves the way it was going, then it is gone.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { onClose(); return; }
    sheet.style.transition = `transform ${LEAVE}ms var(--ease-out)`;
    sheet.style.transform = 'translateY(100%)';
    setTimeout(onClose, LEAVE);
  };
  return {
    onPointerDown: (event) => {
      // A button in the head keeps its tap.
      if (event.button || !enabled() || event.target.closest('button, a, input')) return;
      drag.current = { from: event.clientY, last: { y: event.clientY, at: event.timeStamp }, speed: 0 };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove: (event) => {
      const d = drag.current;
      if (!d) return;
      const dt = event.timeStamp - d.last.at;
      if (dt > 0) { d.speed = (event.clientY - d.last.y) / dt; d.last = { y: event.clientY, at: event.timeStamp }; }
      move(event.clientY - d.from);
    },
    onPointerUp: (event) => end(event, false),
    onPointerCancel: (event) => end(event, true),
  };
}
