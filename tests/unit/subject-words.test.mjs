// ============================================================
// subject-words.test.mjs: a course is found by the word a student types
// ============================================================
// หมู found only "รวมทุกวิชา", วัว and ไก่ found nothing in year 4 (its courses are
// "Practice Ruminant" and "Poultry" in the catalogue), "สรีรวิทยา 2" found
// every course whose code holds a 2, and รังสี said that no such course exists,
// to a student of year 5, about a course of year 4 (5.348.0).
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { SUBJECTS } from '../../src/data/curriculum.js';
import { SUBJECT_WORDS, subjectMatches, subjectSearchEntry } from '../../src/lib/subject-words.js';

const courses = SUBJECTS.map((s) => [s.id, subjectSearchEntry(s)]);
const found = (q) => courses.filter(([, entry]) => subjectMatches(entry, q)).map(([id]) => id);

test('every list of words belongs to a course that exists', () => {
  const ids = new Set(SUBJECTS.map((s) => s.id));
  assert.deepEqual(Object.keys(SUBJECT_WORDS).filter((id) => !ids.has(id)), []);
});

test('the animal finds its courses, whatever the catalogue calls them', () => {
  assert.deepEqual(found('หมู').sort(), ['swine-clinic', 'swine-herd', 'swine-repro']);
  assert.deepEqual(found('ม้า').sort(), ['equine-medicine', 'equine-repro']);
  assert.deepEqual(found('ไก่').sort(), ['avian-medicine', 'poultry']);
  for (const id of ['practrum', 'cliapprum', 'herd-health-rum', 'ruminant-clinical']) assert.ok(found('วัว').includes(id), id);
  assert.deepEqual(found('ปลา'), ['aquatic-clinic']);
  assert.ok(found('แมว').includes('com5'));
});

test('a short word is not looked for inside a longer one', () => {
  assert.deepEqual(found('ยา'), ['vet-pharm-1', 'vet-pharm-2'], 'not every course that ends in วิทยา');
  assert.ok(!found('โค').includes('senior-project'), 'โค is not the start of โครงการ');
});

test('a digit beside a word is the number of the course, not a digit of its code', () => {
  assert.deepEqual(found('สรีรวิทยา 2').sort(), ['vet-physio-2', 'vet-physio-lab-2']);
  assert.deepEqual(found('ชีวเคมี 1'), ['biochem-1']);
  for (const q of ['com 5', 'COM5', 'com v']) assert.deepEqual(found(q), ['com5'], q);
});

test('names, English names and codes still find a course', () => {
  assert.deepEqual(found('3107507'), ['swine-clinic']);
  assert.deepEqual(found('ระบาดวิทยา'), ['epidemiology']);
  assert.ok(found('Pharmacology').includes('vet-pharm-1'));
  assert.deepEqual(found('ทุกวิชา'), ['all']);
  assert.deepEqual(found('zzz'), []);
});
