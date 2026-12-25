// ============================================================
// question-language.js: a question's own words, in English
// ============================================================
// The site has one language (ui-lang.js). While it is English, a question that
// has an English version is shown in it: the stem, the options, a passage, and
// the explanation after the answer. A question with none stays in Thai and says so.
//
// One file per course under src/data/question-en/, keyed by question id, options
// in the bank's own order. It is fetched only while the site is in English.
// Only the words change. The key, the order the options are dealt in, what is
// saved and what is scored come from the bank's question (`original`).
// tests/unit/question-english.test.mjs holds each file to its Thai source.
// ============================================================
import { useEffect, useMemo, useState } from 'react';
import { importFresh } from './chunk-error.js';
import { useShownLang } from './ui-lang.js';

export const FILES = {
  'one-health': () => import('../data/question-en/one-health.js'),
  repro: () => import('../data/question-en/repro.js'),
  surg1: () => import('../data/question-en/surg1.js'),
  surg2: () => import('../data/question-en/surg2.js'),
  surg3: () => import('../data/question-en/surg3.js'),
  zoonoses: () => import('../data/question-en/zoonoses.js'),
};

/** @type {Map<string, Record<string, any>>} the files that have arrived */
const arrived = new Map();
/** @type {Map<string, Promise<boolean>>} */
const asked = new Map();

/** The courses of these questions that have an English file, each once. */
export const coursesWithEnglish = (questions) => [...new Set((questions || []).map((q) => q?.subject).filter((s) => FILES[s]))];

/** Fetches the English of these questions. Resolves to false when a file did not arrive; asking again tries again. */
export function loadEnglish(questions) {
  return Promise.all(coursesWithEnglish(questions).map((course) => {
    if (!asked.has(course)) {
      asked.set(course, importFresh(FILES[course]).then(
        (m) => { arrived.set(course, m.default); return true; },
        () => { asked.delete(course); return false; },
      ));
    }
    return asked.get(course);
  })).then((all) => all.every(Boolean));
}

const shownAs = new WeakMap();

/** The question with its English words, or null when it has none (or they have not arrived). */
export function englishOf(q) {
  const en = q && arrived.get(q.subject)?.[String(q.id)];
  if (!en) return null;
  const known = shownAs.get(q);
  if (known) return known;
  const { pairs, distractors, bank, ...words } = en;
  // `say` and `explainSay` are the Thai sentences the voice reads in place of what is on the card.
  const shown = { ...q, say: undefined, explainSay: undefined, ...words, original: q };
  if (pairs) {
    // A match is answered and scored by the bank's own words, so those stay and only what is drawn changes.
    shown.pairs = q.pairs.map((p, i) => ({ ...p, left: pairs[i][0] }));
    shown.labels = Object.fromEntries([
      ...q.pairs.map((p, i) => [p.right, pairs[i][1]]),
      ...(q.distractors || []).map((d, i) => [d, distractors?.[i] || d]),
      ...(q.bank || []).map((b, i) => [b, bank?.[i] || b]),
    ]);
  }
  shownAs.set(q, shown);
  return shown;
}

/** An answer of a match, in the words the card shows it in. */
export const matchLabel = (q, right) => q?.labels?.[right] || right;

const itself = (q) => q;
/** How long a card opened in English is held for its English, before it shows the Thai meanwhile. */
const HOLD_MS = 1200;

/**
 * The questions of a screen in the language on screen.
 * `show` turns a bank question into the one to draw, and is a new function when what it draws changes.
 * `settled` once the English of `questions` has arrived or failed; `lost` when it failed (asked for again once
 * the phone is back online); `hold` for a moment while it is on its way, so the Thai does not flash by first.
 * @param {any[]} questions @param {number} [at] where the student is: a file that was lost is asked for again on every question after it
 */
export function useQuestionLanguage(questions, at = 0) {
  const english = useShownLang() === 'en';
  const courses = english ? coursesWithEnglish(questions).join() : '';
  const [state, setState] = useState({ courses: '', lost: false });
  const [held, setHeld] = useState('');
  useEffect(() => {
    if (!courses) return undefined;
    let alive = true;
    const load = () => loadEnglish(courses.split(',').map((subject) => ({ subject })))
      .then((ok) => { if (alive) setState({ courses, lost: !ok }); });
    load();
    const timer = setTimeout(() => setHeld(courses), HOLD_MS);
    window.addEventListener('online', load);
    return () => { alive = false; clearTimeout(timer); window.removeEventListener('online', load); };
  }, [courses, state.lost && at]);
  const here = !courses || courses.split(',').every((c) => arrived.has(c));
  const settled = here || state.courses === courses;
  const show = useMemo(() => (english ? (q) => englishOf(q) || q : itself), [english, state]); // eslint-disable-line react-hooks/exhaustive-deps -- `state`: a file has arrived
  return { english, show, settled, lost: !here && settled && state.lost, hold: !settled && held !== courses };
}

/** Said under a stem that is still in Thai while the site is in English. */
export const NO_ENGLISH_ITEM = 'ข้อนี้ยังไม่มีฉบับอังกฤษ จึงแสดงฉบับไทย';
export const NO_ENGLISH_SET = 'ชุดนี้ยังไม่มีฉบับอังกฤษ จึงแสดงฉบับไทย';
export const ENGLISH_LOST = 'โหลดฉบับอังกฤษไม่สำเร็จ จึงแสดงฉบับไทยไว้ก่อน';

/**
 * That line for the question at `idx`: under the question the student was on when they asked for English
 * (`askedAt`), and once a set, so it does not stand under every stem.
 */
export function englishNoteFor(questions, idx, { lost = false, askedAt = -1, has = (q) => Boolean(englishOf(q)) } = {}) {
  const q = questions?.[idx];
  if (!q || has(q)) return null;
  if (lost) return ENGLISH_LOST;
  if (!questions.some(has)) return idx === 0 || idx === askedAt ? NO_ENGLISH_SET : null;
  return idx === askedAt || idx === questions.findIndex((x) => !has(x)) ? NO_ENGLISH_ITEM : null;
}
