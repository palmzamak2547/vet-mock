// One picture over the whole screen, brought closer with the fingers: a question's figure, the slide behind an answer, a
// slide of the recap. Loaded on its own, so a page with a picture on it does not carry it.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { wholePage } from '../lib/zoom/page.js';
import NavIcon from './NavIcon.jsx';
import { OverPage } from './OverPage.jsx';
import PictureStage from './PictureStage.jsx';

/** `picture`, `over` and `start` as in PictureStage; `foot` is said under the picture. */
export default function BigPicture({ picture, label = 'ภาพขยาย', closeLabel = 'ปิดภาพขยาย', over, start, foot, onClose, returnFocusRef }) {
  const close = useRef(null), bar = useRef(null);
  const frame = useModalFocus({ onClose, initialFocusRef: close, returnFocusRef });
  useLayoutEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);
  // A page that two fingers had already made larger would show only a part of this one.
  useEffect(() => wholePage(), []);
  // At rest the picture stands clear of the button and the words; brought closer it has the whole screen.
  const pad = () => {
    const side = 16, top = (close.current?.offsetTop || side) + (close.current?.offsetHeight || 44) + 8;
    return { left: side, right: side, top, bottom: Math.max(side, (bar.current?.offsetHeight || 0) + 8) };
  };
  return (
    <OverPage>
      <div ref={frame} className="vmx-big" role="dialog" aria-modal="true" aria-label={label} data-vmx-modal="true" tabIndex={-1}>
        <PictureStage picture={picture} label={label} over={over} start={start} pad={pad} onLeave={onClose} onBeside={onClose}>
          {foot && <div ref={bar} className="vmx-big-foot">{foot}</div>}
        </PictureStage>
        <button ref={close} type="button" className="vmx-big-close" aria-label={closeLabel} onClick={onClose}><NavIcon name="close" size={22} /></button>
      </div>
    </OverPage>
  );
}
