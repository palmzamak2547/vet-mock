// ============================================================
// A course's questions put into English by a model, and nothing kept that did not pass
// ============================================================
// scripts/question-en.mjs auto drives this. The writer gets sheets (scripts/lib/question-en.mjs) and answers in
// sheets. What comes back must pass the checks a hand-written sheet passes: every digit, every paragraph, no Thai
// left. A question that fails goes back once with its faults named. Then a second reading, which did not write it,
// compares the two languages, and a question whose meaning moved is held for a person instead of being put in.
import { englishFrom, faults, read, sheet } from './question-en.mjs';

/** One call holds this much Thai at most: a long sheet gets its last questions shortened. */
export const SHEET_CHARS = 9000;
export const SHEET_QUESTIONS = 8;

export const WRITER = `You put exam questions of Thai veterinary students into English. You get sheets and answer with sheets of the same form and nothing else.
A sheet opens with #id. Then come fields, each opened by @: @q the stem, @A @B ... the options, @explain, @P1 left => right, @D1, @K a | b, @passage, @imageAlt, @model_answer, @flag. Write every field you are given, under the same name, and no other. Leave out what follows the id on its line and the line "(as they are: ...)".
- Say what the Thai says and all that it says. Add nothing, correct nothing, explain nothing. A mistake in the Thai stays in the English.
- Keep every number, unit, sign (→ = ≥ ✓ ✗ 💡 ⚠️ ×), Latin name, drug, abbreviation and English word as it stands.
- Keep every line break and the way each line opens (-, •, a number, a sign). A line that is only X stays X.
- The options must stay as long and as different from each other as they are. Never let the wording of one point to the key.
- Plain American English a student reads fast. No middle dot. No Thai letter may be left.`;

export const READER = `You compare veterinary exam questions in Thai with their English. You did not write the English. For each question say whether the English means the same: the stem asks the same thing (watch for "not", "except", "most", "least"), each option says the same, the explanation claims the same, and no fact was added, dropped or corrected. Style does not matter.
Answer with JSON: {"differs":[{"id":"...","field":"...","why":"one short sentence"}]}. Nothing differs: {"differs":[]}.`;

/** The questions in groups one call can carry, in their own order. */
export function batches(questions, { chars = SHEET_CHARS, count = SHEET_QUESTIONS } = {}) {
  const out = []; let size = 0;
  for (const q of questions) {
    const n = sheet(q).length;
    if (!out.length || out.at(-1).length >= count || size + n > chars) { out.push([]); size = 0; }
    out.at(-1).push(q); size += n;
  }
  return out;
}

const written = (q, sheets) => { const w = sheets[q.id]; const en = w ? englishFrom(q, w) : null; return { en, wrong: faults(q, en) }; };

/**
 * One group through the writer, the checks and the second reading.
 * @param {any[]} questions
 * @param {{ write: (user: string) => Promise<string>, compare: (user: string) => Promise<any> }} model
 * @returns {Promise<{ put: Record<string, any>, held: { id: string, why: string }[] }>}
 */
export async function translate(questions, { write, compare }) {
  const put = {}; const held = []; let again = [];
  const first = read(await write(questions.map(sheet).join('\n')));
  for (const q of questions) { const { en, wrong } = written(q, first); if (wrong.length) again.push({ q, wrong }); else put[q.id] = en; }
  if (again.length) {
    const second = read(await write(`${again.map(({ q }) => sheet(q)).join('\n')}\n\nYour last answer for these was refused:\n${again.map(({ q, wrong }) => `${q.id}: ${wrong.join('; ')}`).join('\n')}`));
    for (const { q } of again) { const { en, wrong } = written(q, second); if (wrong.length) held.push({ id: String(q.id), why: wrong.join('; ') }); else put[q.id] = en; }
  }
  const passed = questions.filter((q) => put[q.id]);
  if (passed.length) {
    const answer = await compare(passed.map((q) => `${sheet(q)}\n--- in English\n${JSON.stringify(put[q.id])}`).join('\n\n'));
    // No reading is not a pass: without one, none of the group goes in.
    if (!Array.isArray(answer?.differs)) { for (const q of passed) { held.push({ id: String(q.id), why: 'no second reading' }); delete put[q.id]; } }
    else for (const d of answer.differs) if (put[d.id]) { held.push({ id: String(d.id), why: `${d.field}: ${d.why}` }); delete put[d.id]; }
  }
  return { put, held };
}

/** Runs `check` at every `n`th call. Counted as a call comes in, not as one ends, so workers side by side cannot step over it. */
export function everySoOften(n, check) {
  let calls = 0;
  return async () => { calls += 1; if (calls % n === 0) await check(); };
}
