// A to Z as a skyline: a column for each letter, as high as it has words. A finger drawn along it turns the letters,
// like the edge of a dictionary; the arrow keys, Home and End do the same.
import { useRef } from 'react';
import { LETTERS } from '../lib/words.js';

export default function LetterSkyline({ counts, at, onPick, label }) {
  const box = useRef(null);
  const most = Math.max(1, ...counts), now = LETTERS.indexOf(at);
  // The nearest letter that has words, so that the finger never rests on an empty one.
  const near = (index) => LETTERS.map((_, i) => i).filter((i) => counts[i]).sort((a, b) => Math.abs(a - index) - Math.abs(b - index))[0];
  const pick = (index) => { const next = near(index); if (next !== undefined && next !== now) onPick(LETTERS[next]); };
  const under = (event) => {
    const { left, width } = box.current.getBoundingClientRect();
    pick(Math.min(25, Math.max(0, Math.floor(((event.clientX - left) / width) * 26))));
  };
  const step = (by) => { for (let i = now + by; i >= 0 && i < 26; i += by) if (counts[i]) { onPick(LETTERS[i]); return; } };
  const onKeyDown = (event) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (by) step(by); else if (event.key === 'Home') pick(0); else if (event.key === 'End') pick(25); else return;
    event.preventDefault();
  };
  return (
    <div
      ref={box} className="vmx-word-sky" role="slider" tabIndex={0} aria-label={label} aria-valuemin={1} aria-valuemax={26} aria-valuenow={now + 1}
      aria-valuetext={`ตัว ${at} มี ${counts[now] || 0} คำ`} onKeyDown={onKeyDown}
      onPointerDown={(event) => { if (event.button) return; event.currentTarget.setPointerCapture?.(event.pointerId); under(event); }}
      onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture?.(event.pointerId)) under(event); }}
    >
      {LETTERS.map((letter, i) => (
        <span key={letter} className={letter === at ? 'is-now' : counts[i] ? undefined : 'is-none'} aria-hidden="true">
          <i style={{ '--tall': counts[i] / most }} />{letter}
        </span>
      ))}
    </div>
  );
}
