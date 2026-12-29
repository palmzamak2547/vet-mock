// What the results page says of a missed question (src/lib/missed.js): what was asked, what was answered, what is right.
import test from 'node:test';
import assert from 'node:assert/strict';
import { missedOf } from '../../src/lib/missed.js';

const MCQ = { id: 1, type: 'mcq', q: 'A **bold** stem', options: ['one', '*two*', 'three'], answer: 1 };
const strip = (text) => String(text ?? '').replace(/\*+/g, '');
const only = (q, given) => missedOf([q], { [q.id]: given }, strip)[0];

test('a wrong choice stands beside the right one, without the marks of the text', () => {
  const { at, asked, yours, right } = only(MCQ, 0);
  assert.deepEqual({ at, asked, yours, right }, { at: 0, asked: 'A bold stem', yours: 'one', right: 'two' });
});

test('right and written answers are not missed; a blank one is, with nothing of the student beside it', () => {
  const written = { id: 2, type: 'short', q: 'why', model_answer: 'because' };
  assert.deepEqual(missedOf([MCQ, written], { 1: 1, 2: 'words' }, strip), []);
  assert.deepEqual(missedOf([MCQ, written], {}, strip).map(({ at, outcome, yours, right }) => [at, outcome, yours, right]), [[0, 'skipped', '', 'two']]);
});

test('each kind of question says its own key', () => {
  assert.deepEqual([only({ id: 3, type: 'tf', q: 's', answer: false }, true)].map((m) => [m.yours, m.right]), [['True', 'False']]);
  const fill = only({ id: 4, type: 'fill', q: 'a ____ b ____', blanks: ['x', 'y'] }, ['x', 'z']);
  assert.equal(fill.right, '(1) x (2) y');
  assert.equal(fill.yours, '(1) x (2) z');
  assert.match(fill.asked, /\(1\) ____.*\(2\) ____/);
  // Of a matching question only the pairs that went wrong.
  const match = only({ id: 5, type: 'match', q: 'pairs', pairs: [{ left: 'a', right: '1' }, { left: 'b', right: '2' }, { left: 'c', right: '3' }] }, { 0: '1', 1: '3', 2: '2' });
  assert.equal(match.right, 'b → 2, c → 3');
});

test('the words of the language on the screen are shown, judged by the bank\'s own key', () => {
  const inEnglish = (q) => ({ ...q, q: 'In English', options: ['uno', 'dos', 'tres'] });
  const [row] = missedOf([MCQ], { 1: 2 }, strip, inEnglish);
  assert.deepEqual([row.asked, row.yours, row.right], ['In English', 'tres', 'dos']);
});

test('a long key is cut, and no Thai mark is left without its letter', () => {
  const { right } = only({ ...MCQ, options: ['x', 'ที่'.repeat(100)] }, 0);
  assert.ok(right.length <= 161 && right.endsWith('…'));
  assert.match(right, /(ที่|ที|ท)…$/);
});
