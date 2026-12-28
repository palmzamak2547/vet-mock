// ============================================================
// ImageOcclusionCard: a card of the review whose question is a covered name
// ============================================================
// Front: the picture with every box shut, the one that is asked in gold.
// Back:  only that box opens, so what lies there is read where it stands; the others stay shut, because they are
//        cards of the same round. The answer the student typed stands under the picture.
//
// `q` is one element of loadOcclusionCards(); `showAnswer` belongs to SRSessionView, `onReveal` opens it.
// ============================================================
import { useId } from 'react';
import OcclusionPicture from './OcclusionPicture.jsx';

export default function ImageOcclusionCard({ q, showAnswer, onReveal }) {
  const how = useId();
  if (!q?.imageDataUrl) return <p className="vmx-occ-card is-lost">การ์ดปิดภาพใบนี้ไม่มีรูปแล้ว</p>;
  const boxes = Array.isArray(q.allMasks) ? q.allMasks : [];
  const picture = <OcclusionPicture src={q.imageDataUrl} alt={q.deckName || ''} boxes={boxes} target={q.maskId} opened={showAnswer ? new Set([q.maskId]) : undefined} numbers={false} />;
  return (
    <div className="vmx-occ-card">
      {q.deckName && <p translate="no">{q.deckName}</p>}
      {!showAnswer && onReveal
        ? <button type="button" onClick={onReveal} aria-label="เปิดเฉลยภาพ" aria-describedby={how}>{picture}</button>
        : <div>{picture}</div>}
      {showAnswer
        ? <p className="vmx-occ-answer"><strong translate="no">{q.answer || q.back}</strong>{q.label && <span translate="no">{q.label}</span>}</p>
        : <p id={how}>ใต้กล่องสีทองคืออะไร แตะรูปเพื่อดู</p>}
    </div>
  );
}
