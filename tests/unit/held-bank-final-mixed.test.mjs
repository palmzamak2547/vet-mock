// ============================================================
// Questions in questions-y5-final-mixed.js held for answer-key review
// ============================================================
// An answer-key review on 12 Dec 2026 found 18 questions in this bank (11 still held after the Dec 2026 key fixes) with a
// wrong key, two correct options, or a stem too thin to answer. The delivery
// gate holds those questions only; the rest of the bank stays live, including
// questions whose key was right but whose explanation needs a fix. To release
// a question, delete it from HELD_QUESTIONS in
// scripts/regen-question-delivery.mjs and run `npm run regen:delivery`.
// ============================================================

import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBank } from '../../scripts/lib/bank-file.mjs';
import {
  isQuestionDeliverable,
  BLOCKED_QUESTIONS,
} from '../../src/data/question-delivery.generated.js';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'data');
const FILE = 'questions-y5-final-mixed.js';
const HELD = [
  'livestock-pathology:8003', 'rec-adv-bioscience:8044', 'rec-adv-bioscience:8049', 'swine-clinic:8021',
  'swine-clinic:8023', 'swine-clinic:8042', 'vca:8000', 'vca:8005',
  'vca:8006', 'vca:8008', 'vca:8047',
];

test('the questions held for key review are kept out of learner pools', async () => {
  const { questions } = await readBank(path.join(DATA, FILE));
  const keys = new Map(questions.map((q) => [`${q.subject}:${q.id}`, q]));
  for (const key of HELD) {
    assert.ok(keys.has(key), `${key} is still in the source bank`);
    assert.equal(isQuestionDeliverable(keys.get(key)), false, `${key} is held`);
  }
  const rows = BLOCKED_QUESTIONS.filter((b) => HELD.includes(b.key));
  assert.equal(rows.length, HELD.length);
  for (const b of rows) assert.equal(b.source, FILE);
});

test('the rest of the bank is not held back by the review', async () => {
  const { questions } = await readBank(path.join(DATA, FILE));
  const live = questions.filter((q) => isQuestionDeliverable(q));
  // Up to 12 more stay held by the later review rounds while faculty decide them.
  assert.ok(live.length >= questions.length - HELD.length - 12, `${live.length} of ${questions.length} live`);
  for (const subject of ['rec-adv-bioscience', 'aquatic-clinic', 'swine-clinic', 'vca']) {
    assert.ok(live.some((q) => q.subject === subject), `${subject} keeps live questions`);
  }
});
