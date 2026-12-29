// What a missed question comes down to on the results page: what was asked, what the student answered and what is right,
// each short enough for a line or two (components/MissedAnswers.jsx).
import { displayStem } from './match-stem.js';
import { fillStemNumbered, tfcKeyLine } from './fill-stem.js';
import { matchLabel } from './question-language.js';
import { truncateThai } from './thai-text.js';
import { reviewOutcome } from '../hooks/utils.js';

const TRUTH = { true: 'True', false: 'False' };
const gaps = (words) => (words.length > 1 ? words.map((word, i) => `(${i + 1}) ${word || '-'}`).join(' ') : words[0] || '');

function sides(q, given, plain) {
  if (q.type === 'tf') return { yours: TRUTH[given], right: TRUTH[q.answer] };
  if (q.type === 'tfc') return { right: tfcKeyLine(q, plain, ', แก้เป็น ') };
  if (q.type === 'fill') return { yours: gaps((Array.isArray(given) ? given : []).map(plain)), right: gaps((q.blanks || []).map(plain)) };
  if (q.type === 'match') {
    // Only the pairs that went wrong: the others are known.
    const lost = (q.pairs || []).filter((pair, i) => given?.[i] !== pair.right);
    return { right: lost.map((pair) => `${plain(pair.left)} → ${plain(matchLabel(q, pair.right))}`).join(', ') };
  }
  return { yours: plain(q.options?.[given]), right: plain(q.options?.[q.answer]) };
}

/** `[{ at, outcome, flag, asked, yours, right }]`, `at` the place in the set. `strip` takes the marks out of a text
 *  (richtext.jsx), `show` gives a question in the language on screen. A written answer is not marked here, so it is not missed. */
export function missedOf(questions, answers, strip, show = (q) => q) {
  const plain = (text) => strip(text).replace(/\s+/g, ' ').trim();
  return questions.flatMap((own, at) => {
    const outcome = reviewOutcome(own, answers[own.id]);
    if (outcome !== 'wrong' && outcome !== 'skipped') return [];
    const q = show(own);
    const { yours = '', right } = sides(q, outcome === 'wrong' ? answers[own.id] : undefined, plain);
    if (!right) return [];
    const asked = q.type === 'fill' ? fillStemNumbered(q.q, q.blanks?.length || 0) : displayStem(q);
    return [{ at, outcome, flag: own.flag, asked: truncateThai(plain(asked), 140), yours: truncateThai(yours, 90), right: truncateThai(right, 160) }];
  });
}
