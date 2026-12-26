// ============================================================
// The English version of a bank question: what has to be written, and the checks it must pass
// ============================================================
// Used by scripts/question-en.mjs (to write a course) and tests/unit/question-english.test.mjs (to hold it to
// its Thai source). The English is in src/data/question-en/<course>.js, and the Thai it was written from is
// named by a hash in src/data/question-en/sources.json, so a corrected Thai question asks for its English again.
import { createHash } from 'node:crypto';

export const THAI = /[\u0E00-\u0E7F]/;
/** The fields a student reads. A question's `source`, `tags` and `verified` say where it comes from and stay as they are. */
export const FIELDS = ['q', 'options', 'explain', 'model_answer', 'keywords', 'pairs', 'distractors', 'bank', 'passage', 'passage_title', 'imageAlt', 'flag'];
const words = (q, field) => (field === 'pairs' ? q.pairs?.map((p) => [p.left, p.right]) : field === 'flag' ? q.flag?.note : q[field]);
const flat = (value) => (Array.isArray(value) ? value.flat(2) : [value]).map((v) => String(v ?? ''));

/** The fields of this question that hold Thai. */
export const thaiFields = (q) => FIELDS.filter((f) => words(q, f) != null && THAI.test(flat(words(q, f)).join(' ')));

/** Names the Thai an English version was written from. */
export const sourceHash = (q) => createHash('sha256').update(JSON.stringify(FIELDS.map((f) => words(q, f) ?? null))).digest('hex').slice(0, 10);

// What a paragraph opens with decides how it is drawn (lib/rich-blocks.js), so both versions open the same way.
const SIGN = /^(?:💡|❌|✅|⚠|⭐|📊|📋|📌|📍)/u;
const shape = (text) => String(text).split('\n').map((l) => l.trim()).filter(Boolean)
  .map((l) => (/^(?:[-•*—–]\s|\d+[.)]\s)/.test(l) ? '-' : l.match(SIGN)?.[0] || '.')).join('');

/** Digits as a set: 1,000 and 1000 are one number, and a Buddhist year may be written as its Christian one. */
const numbers = (text) => new Set((String(text).replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []).map(Number));
const missingNumbers = (th, en) => {
  const has = numbers(en);
  return [...numbers(th)].filter((n) => !has.has(n) && !(n > 2400 && n < 2600 && has.has(n - 543)) && !(n > 9 && n < 70 && has.has(n + 1957)));
};

/**
 * What is wrong with this English version, in words; none when it may be shown.
 * @param {any} q the bank's question @param {any} en
 */
export function faults(q, en) {
  if (!en) return ['no English version'];
  const out = [];
  for (const field of thaiFields(q)) {
    const th = words(q, field); const text = field === 'flag' ? en.flag?.note : en[field];
    if (text == null) { out.push(`${field}: still in Thai`); continue; }
    if (Array.isArray(th) && flat(th).length !== flat(text).length) { out.push(`${field}: ${flat(text).length} entries for ${flat(th).length}`); continue; }
    if (flat(text).some((t, i) => !t.trim() && flat(th)[i].trim())) out.push(`${field}: an empty entry`);
    if (THAI.test(flat(text).join(' ').replace(/“[^”]*”/g, ''))) out.push(`${field}: Thai left`);
    const lost = missingNumbers(flat(th).join(' '), flat(text).join(' '));
    if (lost.length) out.push(`${field}: number ${lost.join(', ')} is not in the English`);
    if (field === 'options' && new Set(flat(text).map((t) => t.trim().toLowerCase())).size < new Set(flat(th).map((t) => t.trim().toLowerCase())).size) out.push('options: two read the same');
    if ((field === 'explain' || field === 'passage') && shape(th) !== shape(text)) out.push(`${field}: laid out ${shape(text)}, the Thai ${shape(th)}`);
  }
  for (const key of Object.keys(en)) if (!FIELDS.includes(key)) out.push(`${key}: not a field that has a language`);
  return out;
}
