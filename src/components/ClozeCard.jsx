// A sentence with a gap, as a card of the review: the gap is filled where it stands. `front` holds the gap as
// CLOZE_BLANK; `fullText` holds every gap of the sentence as {{cN::words}}, and `clozeIdx` says which one is asked.
import { CLOZE_BLANK } from '../lib/cloze.js';
import '../styles-occlusion.css';

const GAP = /\{\{c(\d+)::((?:[^{}]|\{(?!\{)|\}(?!\}))*)\}\}/g;

function asked(front) {
  return front.split(CLOZE_BLANK).map((part, i) => (
    <span key={i}>{i > 0 && <span className="vmx-cloze-gap" role="img" aria-label="ช่องว่างให้เติม" />}{part}</span>
  ));
}

function filled(text, target) {
  const out = [];
  let from = 0;
  for (const m of text.matchAll(GAP)) {
    out.push(text.slice(from, m.index), Number(m[1]) === target ? <mark key={m.index} className="vmx-cloze-said">{m[2]}</mark> : m[2]);
    from = m.index + m[0].length;
  }
  return [...out, text.slice(from)];
}

export default function ClozeCard({ q, showAnswer, onReveal }) {
  if (!q) return null;
  return (
    <>
      <div className="vmx-flashcard vmx-cloze"><p className="front" translate="no">{showAnswer ? filled(q.fullText || '', q.clozeIdx) : asked(q.front || '')}</p></div>
      {!showAnswer && <div className="vmx-btn-row is-center"><button type="button" className="vmx-btn vmx-btn-primary" onClick={onReveal}>แสดงคำตอบ</button></div>}
    </>
  );
}
