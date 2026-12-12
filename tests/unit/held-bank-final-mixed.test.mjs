// ============================================================
// questions-y5-final-mixed.js is held back from learners
// ============================================================
// An answer-key review on 12 Dec 2026 found problems in 16 of the 57
// questions in this bank (wrong keys, no correct option, two correct
// options). The delivery gate holds the whole file until it is rechecked.
// The questions stay in the source bank for repair. To release the bank,
// delete its entry from HELD_BANKS in scripts/regen-question-delivery.mjs,
// run `npm run regen:delivery`, and delete this test.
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

test('every question in the held bank is kept out of learner pools', async () => {
  const { questions } = await readBank(path.join(DATA, FILE));
  assert.ok(questions.length > 0, 'the held bank still has its questions');
  const delivered = questions.filter((q) => isQuestionDeliverable(q)).map((q) => `${q.subject}:${q.id}`);
  assert.deepEqual(delivered, []);
});

test('the held bank is listed against its own file in the gate', () => {
  const rows = BLOCKED_QUESTIONS.filter((b) => b.source === FILE);
  assert.ok(rows.length > 0);
  for (const b of rows) assert.ok(b.reason, `${b.key} has a reason`);
});
