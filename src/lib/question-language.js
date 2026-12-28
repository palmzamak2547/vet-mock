// ============================================================
// question-language.js: a question's own words, in English
// ============================================================
// The site has one language (ui-lang.js). While it is English, a question that
// has an English version is shown in it: the stem, the options, a passage, and
// the explanation after the answer. A question with none stays in Thai and says so (thaiNoteFor).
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
  com1: () => import('../data/question-en/com1.js'),
  'comp-med-clinic': () => import('../data/question-en/comp-med-clinic.js'),
  'comp-repro-clinic': () => import('../data/question-en/comp-repro-clinic.js'),
  'food-safety-y4': () => import('../data/question-en/food-safety-y4.js'),
  engprof: () => import('../data/question-en/engprof.js'),
  engprof1: () => import('../data/question-en/engprof1.js'),
  'livestock-pathology': () => import('../data/question-en/livestock-pathology.js'),
  'one-health': () => import('../data/question-en/one-health.js'),
  'rec-adv-bioscience': () => import('../data/question-en/rec-adv-bioscience.js'),
  repro: () => import('../data/question-en/repro.js'),
  'ruminant-clinical': () => import('../data/question-en/ruminant-clinical.js'),
  surg1: () => import('../data/question-en/surg1.js'),
  surg2: () => import('../data/question-en/surg2.js'),
  surg3: () => import('../data/question-en/surg3.js'),
  com2: () => import('../data/question-en/com2.js'),
  'vet-neuroanat': () => import('../data/question-en/vet-neuroanat.js'),
  'swine-herd': () => import('../data/question-en/swine-herd.js'),
  'herd-health-rum': () => import('../data/question-en/herd-health-rum.js'),
  'swine-repro': () => import('../data/question-en/swine-repro.js'),
  'vet-dev-anat': () => import('../data/question-en/vet-dev-anat.js'),
  'vet-imaging': () => import('../data/question-en/vet-imaging.js'),
  zoonoses: () => import('../data/question-en/zoonoses.js'),
  'poa-clinical': () => import('../data/question-en/poa-clinical.js'),
  'vet-pharm-2': () => import('../data/question-en/vet-pharm-2.js'),
  com5: () => import('../data/question-en/com5.js'),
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

/** Said on a question that is in Thai while the site is in English. */
export const THAI_ONLY = 'ยังมีแค่ฉบับไทย';
export const ENGLISH_LOST = 'โหลดฉบับอังกฤษไม่สำเร็จ จึงแสดงฉบับไทยไว้ก่อน';

/** Thai in these words. An English version may quote the Thai of a sign or a law, inside “ ”. */
const inThai = (...words) => /[\u0E00-\u0E7F]/.test(JSON.stringify(words).replace(/“[^”]*”/g, ''));

/** The words a question's card shows before it is answered. A match is drawn with `labels`, keyed by the bank's own Thai: only their values are on the card. */
const onCard = (q) => [q.q, q.options, q.passage_title, q.passage, q.pairs?.map((p) => p.left),
  q.labels ? Object.values(q.labels) : [q.pairs?.map((p) => p.right), q.distractors, q.bank]];

/**
 * What a question says about its language, from the words the card shows: some questions of the bank were
 * written in English and need no English version. `reason` is for a question whose explanation alone is in Thai.
 * @param {any} q as `show` gives it @param {boolean} [lost] its English did not arrive
 * @returns {{ card: string | null, reason: string | null }}
 */
export function thaiNoteFor(q, lost = false) {
  if (!q) return { card: null, reason: null };
  const card = inThai(onCard(q))
    ? (lost && FILES[q.subject] && !arrived.has(q.subject) ? ENGLISH_LOST : THAI_ONLY) : null;
  return { card, reason: !card && inThai(q.explain) ? THAI_ONLY : null };
}

/** How many of these questions, as `show` gives them, still have Thai to read. */
export const withThai = (questions) => questions.filter((q) => inThai(onCard(q), q.explain)).length;
