import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { lintQuestions, isCatchAllOption } = require('../../scripts/lint-questions.cjs');

const base = {
  subject: 'fixture-subject',
  topic: 'catch-all',
  year: 1,
  type: 'mcq',
  q: 'ข้อใดเป็นยาปฏิชีวนะกลุ่ม tetracycline',
  explain: 'fixture',
};

const catchAll = (lint) => lint.findings.filter((f) => f.kind === 'catch-all-option');

test('recognises Thai and English catch-all options', () => {
  for (const o of ['ถูกทุกข้อ', 'ไม่มีข้อใดถูก', 'ผิดทุกข้อ', 'ทุกข้อที่กล่าวมา', 'All of the above', 'none of the above', '**ถูกทุกข้อ**']) {
    assert.equal(isCatchAllOption(o), true, o);
  }
  for (const o of ['doxycycline', 'ถูกต้องเฉพาะในสุนัข', 'ทุกช่วงอายุ', 'above the threshold', undefined]) {
    assert.equal(isCatchAllOption(o), false, String(o));
  }
});

test('warns on a catch-all option and never fails the run', () => {
  const q = { ...base, id: 990101, options: ['doxycycline', 'amoxicillin', 'enrofloxacin', 'ถูกทุกข้อ'], answer: 0 };
  const lint = lintQuestions([q]);
  const found = catchAll(lint);
  assert.equal(found.length, 1);
  assert.equal(found[0].severity, 'warn');
  assert.equal(found[0].isKey, false);
  assert.equal(lint.errors.filter((f) => f.kind === 'catch-all-option').length, 0);
});

test('marks a catch-all key and a past-paper row', () => {
  const q = { ...base, id: 990102, options: ['doxycycline', 'oxytetracycline', 'chlortetracycline', 'all of the above'], answer: 3, examOrigin: 'fixture paper' };
  const [f] = catchAll(lintQuestions([q]));
  assert.equal(f.isKey, true);
  assert.equal(f.pastPaper, true);
});

test('leaves questions without a catch-all, and non-MCQ rows, alone', () => {
  const plain = { ...base, id: 990103, options: ['doxycycline', 'amoxicillin', 'enrofloxacin', 'ceftiofur'], answer: 0 };
  const tf = { ...base, id: 990104, type: 'tf', options: ['ถูกทุกข้อ', 'ผิด'], answer: 0 };
  assert.equal(catchAll(lintQuestions([plain, tf])).length, 0);
});
