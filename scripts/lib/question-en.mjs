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

const LETTERS = 'ABCDEFGHIJ';

/** A question as a sheet to write its English from. */
export function sheet(q) {
  const lines = [`#${q.id} ${q.type}${q.type === 'tf' ? ` ${q.answer}` : Number.isInteger(q.answer) ? ` key ${LETTERS[q.answer]}` : ''}`];
  lines.push(`@q ${q.q}`);
  // Options that hold no Thai are taken as they are: one line names them, for the sense of the question only.
  const kept = q.options?.map((o, i) => (THAI.test(o) ? null : `${LETTERS[i]} ${o}`)).filter(Boolean) || [];
  if (kept.length) lines.push(`(as they are: ${kept.join(' | ')})`);
  q.options?.forEach((o, i) => { if (THAI.test(o)) lines.push(`@${LETTERS[i]} ${o}`); });
  q.pairs?.forEach((p, i) => lines.push(`@P${i + 1} ${p.left} => ${p.right}`));
  q.distractors?.forEach((d, i) => lines.push(`@D${i + 1} ${d}`));
  if (q.keywords) lines.push(`@K ${q.keywords.join(' | ')}`);
  for (const f of ['passage_title', 'passage', 'imageAlt', 'model_answer', 'explain']) if (THAI.test(q[f] || '')) lines.push(`@${f} ${q[f]}`);
  if (THAI.test(q.flag?.note || '')) lines.push(`@flag ${q.flag.note}`);
  return lines.join('\n').replaceAll('❌ ทำไมข้ออื่นผิด', 'X');
}

/** A written sheet as { id: { field: text } }, options and pairs still by their letter or number. */
export function read(text) {
  const out = {}; let q = null; let key = null;
  for (const line of text.split('\n')) {
    const id = line.match(/^#(\S+)/); const field = line.match(/^@(\w+) ?(.*)$/);
    if (id) { q = out[id[1]] = {}; key = null; } else if (field && q) { key = field[1]; q[key] = field[2]; } else if (key) q[key] += `\n${line === 'X' ? '❌ Why the others are wrong' : line}`;
  }
  for (const w of Object.values(out)) for (const k of Object.keys(w)) w[k] = w[k].trim();
  return out;
}

/** A written sheet's fields as the version the app reads. */
export function englishFrom(q, w) {
  const en = {}; const kept = (written, own) => written ?? (THAI.test(own) ? '' : own);
  for (const f of thaiFields(q)) {
    if (f === 'options') en.options = q.options.map((o, i) => kept(w[LETTERS[i]], String(o)));
    else if (f === 'pairs') en.pairs = q.pairs.map((p, i) => { const [l, r] = (w[`P${i + 1}`] || '=>').split('=>').map((s) => s.trim()); return [kept(l || undefined, p.left), kept(r || undefined, p.right)]; });
    else if (f === 'distractors') en.distractors = q.distractors.map((d, i) => kept(w[`D${i + 1}`], d));
    else if (f === 'keywords') en.keywords = (w.K || '').split('|').map((s) => s.trim());
    else if (f === 'flag') { if (w.flag) en.flag = { ...q.flag, note: w.flag }; } else if (w[f]) en[f] = w[f];
  }
  return en;
}

/** The page's list of course files (src/lib/question-language.js) with this course in it: a file it does not name is never fetched. */
export function withCourse(source, course) {
  if (source.includes(`'../data/question-en/${course}.js'`)) return source;
  const open = source.indexOf('export const FILES = {'); const end = source.indexOf('\n};', open);
  if (open < 0 || end < 0) throw new Error('question-language.js no longer holds its list FILES');
  return `${source.slice(0, end)}\n  ${/^[a-z_]\w*$/i.test(course) ? course : `'${course}'`}: () => import('../data/question-en/${course}.js'),${source.slice(end)}`;
}

/** The questions of a course that hold Thai and have no whole English yet, by id: what src/data/question-en/waiting.json says. */
export const stillThai = (questions, en) => questions.filter((q) => thaiFields(q).length && faults(q, en[q.id]).length).map((q) => q.id).sort((a, b) => a - b);
