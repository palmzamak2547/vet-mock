// The exam header with main's language toggle (5.223.0), after a walk of the live site
// and the review of pull request 247:
// - with English chosen, a question still in Thai says so in a few words on its card, and one that reads in English says nothing;
// - the ไทย/EN switch is a real 44 px target, on the card since 5.349.0, one press for the whole site since 5.351.0;
// - the live score keeps its place before the first answer, so the card does not jump
//   down when that answer lands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { thaiNoteFor, withThai, THAI_ONLY, ENGLISH_LOST } from '../../src/lib/question-language.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const quiet = { card: null, reason: null };
const mcq = (more = {}) => ({ id: 1, subject: 'vca', q: 'Which one?', options: ['A', 'B'], explain: 'Because.', ...more });

test('a question with Thai on its card says so on the card, wherever the Thai stands', () => {
  for (const more of [{ q: 'ข้อใดถูก' }, { options: ['ถูก', 'B'] }, { passage: 'สุนัขอายุ 3 ปี' }, { pairs: [{ left: 'ตับ', right: 'x' }] }, { pairs: [{ left: 'x', right: 'ตับ' }] }, { bank: ['ตับ'] }]) {
    assert.deepEqual(thaiNoteFor(mcq(more)), { card: THAI_ONLY, reason: null }, JSON.stringify(more));
  }
});

// 260 questions of the bank are asked in English: the line about a missing English version stood under them too.
test('a question the bank holds in English says nothing, with an English file or without', () => {
  assert.deepEqual(thaiNoteFor(mcq()), quiet);
  assert.deepEqual(thaiNoteFor(null), quiet);
  assert.deepEqual(thaiNoteFor(mcq({ q: 'What does the sign “ห้ามเข้า” mean?' })), quiet);
});

test('a match in English is read by its labels, not by the Thai it is scored with', () => {
  const match = mcq({ q: 'Match', options: undefined, pairs: [{ left: 'Liver', right: 'ตับ' }], distractors: ['ไต'], bank: ['ตับ'] });
  assert.equal(thaiNoteFor(match).card, THAI_ONLY);
  assert.deepEqual(thaiNoteFor({ ...match, labels: { ตับ: 'The liver', ไต: 'The kidney' } }), quiet);
});

test('a question whose explanation alone is in Thai says so beside the explanation', () => {
  assert.deepEqual(thaiNoteFor(mcq({ explain: 'เพราะ' })), { card: null, reason: THAI_ONLY });
});

test('English that was lost on the way is told from English that was never written', () => {
  assert.equal(thaiNoteFor(mcq({ subject: 'one-health', q: 'ข้อใดถูก' }), true).card, ENGLISH_LOST);
  assert.equal(thaiNoteFor(mcq({ subject: 'vca', q: 'ข้อใดถูก' }), true).card, THAI_ONLY);
});

test('the page of answers counts the questions that still have Thai to read', () => {
  assert.equal(withThai([mcq(), mcq({ q: 'ข้อใดถูก' }), mcq({ explain: 'เพราะ' })]), 2);
});

test('the words are plain Thai with no dash, and each card prints what the session hands it', () => {
  for (const line of [THAI_ONLY, ENGLISH_LOST]) assert.doesNotMatch(line, /[—–·]/);
  const card = read('src/components/Question.jsx');
  assert.match(card, /thaiNote\?\.card && <p className="vmx-thai-note">/);
  assert.match(card, /thaiNote\?\.reason && <span className="vmx-thai-note">/);
  assert.match(read('src/views/ExamView.jsx'), /thaiNote=\{english && settled \? thaiNoteFor\(show\(currentQ\), lost\) : null\}/);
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
  assert.match(exam, /revealAnswer && \(told\.length \? \([\s\S]{0,420}\) : <div className="vmx-live-score is-empty" aria-hidden="true">/);
  const css = read('src/styles.css');
  assert.match(css, /\.vmx-live-score\.is-empty \{ visibility: hidden; \}/);
  assert.match(css, /\.vmx-live-score \{[^}]*min-width: 7ch;/);
});
