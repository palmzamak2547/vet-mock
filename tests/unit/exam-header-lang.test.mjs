// The exam header with main's language toggle (5.223.0), after a walk of the live site
// and the review of pull request 247:
// - with English chosen, the line that says Thai is shown once a set, not under every stem;
// - the ไทย/EN switch is a real 44 px target, on the card since 5.349.0, one press for the whole site since 5.351.0;
// - the live score keeps its place before the first answer, so the card does not jump
//   down when that answer lands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { englishNoteFor, NO_ENGLISH_ITEM, NO_ENGLISH_SET, ENGLISH_LOST } from '../../src/lib/question-language.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const q = (id) => ({ id });
const has = (x) => x.id === 1 || x.id === 3;
const notes = (set, more = {}) => set.map((_, i) => englishNoteFor(set, i, { has, ...more }));

test('a mixed set says it once, on its first question with no English', () => {
  const set = [q(1), q(2), q(3), q(4)];
  assert.deepEqual(notes(set), [null, NO_ENGLISH_ITEM, null, null]);
});

test('a set with no English at all says it once, at the start', () => {
  const set = [q(7), q(8), q(9)];
  assert.deepEqual(notes(set), [NO_ENGLISH_SET, null, null]);
});

test('asked for in the middle of a set, the line stands under the question it was asked on', () => {
  assert.deepEqual(notes([q(7), q(8), q(9)], { askedAt: 2 }), [NO_ENGLISH_SET, null, NO_ENGLISH_SET]);
  assert.deepEqual(notes([q(1), q(2), q(3), q(4)], { askedAt: 3 }), [null, NO_ENGLISH_ITEM, null, NO_ENGLISH_ITEM]);
});

test('a set that is whole in English says nothing', () => {
  assert.deepEqual(notes([q(1), q(3)]), [null, null]);
});

test('English that was lost on the way says so on every question', () => {
  assert.deepEqual(notes([q(4), q(5), q(6)], { lost: true }), [ENGLISH_LOST, ENGLISH_LOST, ENGLISH_LOST]);
});

test('the lines are plain Thai with no dash, and the card prints only what the session hands it', () => {
  for (const line of [NO_ENGLISH_ITEM, NO_ENGLISH_SET, ENGLISH_LOST]) assert.doesNotMatch(line, /[—–·]/);
  const card = read('src/components/Question.jsx');
  assert.match(card, /\{englishNote && <p className="vmx-en-missing">\{englishNote\}<\/p>\}/);
  assert.match(read('src/views/ExamView.jsx'), /englishNote=\{english && settled \? englishNoteFor\(questions, currentIdx, \{ lost, askedAt \}\) : null\}/);
});

test('the ไทย/EN switch is a real 44 px target, with no pseudo-element hit area', () => {
  const css = read('src/styles.css');
  const at = css.indexOf('\n.vmx-lang-switch {');
  const rule = css.slice(at, css.indexOf('}', at));
  assert.match(rule, /min-width: 76px;/);
  assert.match(rule, /min-height: 44px;/);
  assert.doesNotMatch(css, /\.vmx-lang-switch::(before|after)/);
});

test('the language of the question stands on its card, not in the header beside the clock', () => {
  const exam = read('src/views/ExamView.jsx');
  const header = exam.slice(exam.indexOf('className="vmx-exam-top"'), exam.indexOf('className="vmx-progress-bar"'));
  assert.ok(header.length > 200);
  assert.doesNotMatch(header, /LangSwitch/);
  assert.match(exam, /langToggle=\{setUiLang && \(\s*<LangSwitch /);
  assert.match(read('src/components/Question.jsx'), /<div className="vmx-q-head">[\s\S]{0,900}\{langToggle\}\s*<div className="vmx-q-toolbar">/);
});

test('the live score holds its place before the first answer', () => {
  const exam = read('src/views/ExamView.jsx');
  assert.match(exam, /if \(!graded\.length\) return <div className="vmx-live-score is-empty" aria-hidden="true">/);
  const css = read('src/styles.css');
  assert.match(css, /\.vmx-live-score\.is-empty \{ visibility: hidden; \}/);
  assert.match(css, /\.vmx-live-score \{[^}]*min-width: 7ch;/);
});
