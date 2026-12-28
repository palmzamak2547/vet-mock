// A screen of its own with one bar on top, over the whole app: the drills, a picture to look into, the covered pictures.
import { useEffect } from 'react';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { wholePage } from '../lib/zoom/page.js';
import NavIcon, { CloseButton } from './NavIcon.jsx';
import { OverPage } from './OverPage.jsx';
import '../styles-drills.css';

/**
 * `at`: what is on screen; a new one starts at its top. `way`: how far the round is, 0 to 1. `ownBack`: the page opened
 * it with useBackCloses(); false lets this dialog close on Back by itself, through `onClose`.
 */
export default function DrillShell({ title, at, way, onBack, backLabel, onClose, onKeyDown, aside, ownBack = true, children }) {
  const frame = useModalFocus({ onClose, ownBack });
  useEffect(() => wholePage(), []); // laid out for a page that two fingers have not made larger
  useEffect(() => {
    const box = frame.current;
    if (box) box.querySelector?.('.vmx-drill-body')?.scrollTo?.(0, 0);
  }, [at, frame]);
  return (
    <OverPage>
      <div ref={frame} className="vmx-drill" data-vmx-modal="true" role="dialog" aria-modal="true" aria-labelledby="vmx-drill-title" tabIndex={-1} onKeyDown={onKeyDown}>
        <header className="vmx-drill-bar">
          {onBack && <button type="button" className="vmx-drill-back" onClick={onBack} aria-label={backLabel}><NavIcon name="back" size={22} /></button>}
          <h2 id="vmx-drill-title">{title}</h2>
          {aside}
          <CloseButton onClick={onClose} />
          {way != null && <i className="vmx-drill-way" style={{ '--way': way }} aria-hidden="true" />}
        </header>
        <div className="vmx-drill-body">{children}</div>
      </div>
    </OverPage>
  );
}
