// What a slide was matched to: the question's stem and its key, as text.
// scripts/evidence/build.mjs stores this hash beside each slide it files, and
// the card shows the slide only while the question still hashes the same. A
// stem or a key edited later hides its slide until it is matched again, so a
// student never sees a highlight that belongs to an older wording.
import { wholeStem } from './rich-blocks.js';

/** The correct option, verdict, model answer, or both sides of every matching pair. */
export function keyText(q) {
  if (!q) return '';
  if (q.type === 'match') {
    if (!Array.isArray(q.pairs) || !q.pairs.length || !q.pairs.every((p) => typeof p?.left === 'string' && typeof p.right === 'string' && p.left && p.right)) return '';
    return JSON.stringify(q.pairs.map(({ left, right }) => [left, right]));
  }
  if (q.type === 'tf') return typeof q.answer === 'boolean' ? (q.answer ? 'ถูก' : 'ผิด') : '';
  // tfc: the verdict, and for a false statement the word that puts it right.
  if (q.type === 'tfc') return typeof q.answer !== 'boolean' ? '' : q.answer ? 'ถูก' : `ผิด: ${String(q.fix?.right ?? '')}`;
  if (Array.isArray(q.options) && typeof q.answer === 'number') return String(q.options[q.answer] ?? '');
  return typeof q.model_answer === 'string' ? q.model_answer : '';
}

/** FNV-1a over the stem and the key, eight hex characters. The stem is the whole sentence (`say` where
 *  the numbers sit in a passage table): laying a stem out as a table does not make it another question. */
export function evidenceHash(q) {
  const text = `${String(wholeStem(q)).normalize('NFC')}\u0001${keyText(q).normalize('NFC')}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
