// ============================================================
// question-moment.js — a question's own moment of lecture, the pure part
// ============================================================
// src/data/video-question-moments.generated.js says, per question, the second
// of a recording where its answer is taught. The index is made from the bank
// as it was that day, so each entry carries a short hash of the question's words and the
// right answer: a question edited since no longer matches, its entry is
// ignored, and it falls back to its topic's stretch until the index is made
// again (scripts/video-question-moments.mjs). Nothing has to remember.
// ============================================================

const words = (v) => (typeof v === 'string' ? v
  : Array.isArray(v) ? v.map(words).filter(Boolean).join(' ')
    : v && typeof v === 'object' ? Object.values(v).map(words).filter(Boolean).join(' ') : '');

/**
 * The right answer in words, whatever the question's type keeps it in: the
 * chosen option, ถูก or ผิด, the model answer, the pairs of a matching item,
 * the blanks, the keywords. '' when the question has none.
 */
export function answerTextOf(q) {
  if (!q) return '';
  const options = Array.isArray(q.options) ? q.options : [];
  const pick = (i) => (Number.isInteger(i) && typeof options[i] === 'string' ? options[i] : '');
  if (Array.isArray(q.answer)) return q.answer.map((a) => (typeof a === 'string' ? a : pick(a))).filter(Boolean).join(' ');
  if (typeof q.answer === 'string') return q.answer;
  if (typeof q.answer === 'boolean') return q.answer ? 'ถูก' : 'ผิด';
  return pick(q.answer) || words(q.model_answer) || words(q.pairs) || words(q.blanks) || words(q.keywords);
}

/**
 * FNV-1a over what the question is made of, base 36: the stem, the right
 * answer, and the whole sentence (`say`) and passage when it has them, so an
 * edit to any of them retires its moment. A question with neither hashes the
 * stem and the answer alone, as before.
 */
export function factHash(q) {
  const context = [q?.say, q?.passage].map(words).filter(Boolean).join('\n');
  const text = `${q?.q || ''}\n${answerTextOf(q)}${context ? `\n${context}` : ''}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * The entry of `index` for this question, or null: none, or one made from
 * other words than the question has now.
 * @param {{ videos: string[], moments: Record<string, Record<string, [number, number, string, string]>> }} index
 */
export function momentOf(index, q) {
  const entry = index?.moments?.[q?.subject]?.[q?.id];
  if (!entry || entry[3] !== factHash(q)) return null;
  const videoId = index.videos[entry[0]];
  return videoId ? { videoId, seconds: entry[1], label: entry[2] || '' } : null;
}
