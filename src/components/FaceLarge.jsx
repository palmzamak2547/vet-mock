// FaceLarge: a classmate's picture opened from a row (MemberFace.jsx), with the way to report it.
import { createPortal } from 'react-dom';
import { useModalFocus } from '../hooks/useModalFocus.js';
import CloseButton from './CloseButton.jsx';
import Face from './Face.jsx';
import ReportPicture from './ReportPicture.jsx';
import '../styles-photo.css';

export default function FaceLarge({ id, name, emoji, src, onClose }) {
  const box = useModalFocus({ onClose });
  return createPortal(
    <div className="vmx-modal-overlay" onClick={onClose}>
      <div ref={box} className="vmx-modal vmx-face-large" role="dialog" aria-modal="true" aria-label={`รูปของ ${name}`} tabIndex={-1} data-vmx-modal="true" onClick={(event) => event.stopPropagation()}>
        <CloseButton onClick={onClose} />
        <Face photo={src} emoji={emoji} size={224} />
        <strong translate="no">{name}</strong>
        <ReportPicture ownerId={id} name={name} />
      </div>
    </div>,
    document.body,
  );
}
