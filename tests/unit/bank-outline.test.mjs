// The outline of the bank counts exactly what the bank counts (scripts/regen-bank-outline.mjs, src/lib/bank-outline.js).
// Home, the review page and the progress page show its numbers before the questions are here, and the sets they open
// are dealt from the banks: one question more or less in the outline is a number that lies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';

import { QB, loadQB } from '../../src/data/questions.js';
import { SUBJECTS } from '../../src/data/curriculum.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';
import { isFlashcardCompatible, reviewQuestionsInContext } from '../../src/hooks/sr-filter.js';
import { timeForQuestion } from '../../src/hooks/utils.js';
import { buildExamPool } from '../../src/lib/exam-pool.js';
import { computeSubjectProgress } from '../../src/lib/subject-progress.js';
import { weakTopics } from '../../src/lib/progress-charts.js';
import { OUTLINE_YEARS, readOutline } from '../../src/lib/bank-outline.js';
import { outlineRows } from '../../scripts/regen-bank-outline.mjs';

await loadQB();
const outline = new Map(OUTLINE_YEARS.map((year) => [year, readOutline(outlineRows(QB.filter((q) => q.year === year)), year)]));
const keys = (rows) => rows.map((q) => `${q.subject}:${q.id}`).sort();
const PHASES = [null, '1-mid', '1-final', '2-mid', '2-final'];

test('every question of the bank has one row, and no row stands for nothing', () => {
  assert.deepEqual(keys([...outline.values()].flat()), keys(QB));
});

test('the review round counted from the outline is the round the bank deals, in every year and period', () => {
  for (const [year, rows] of outline) {
    for (const selectedPhase of PHASES) {
      const round = (questions) => keys(reviewQuestionsInContext(questions.filter(isQuestionDeliverable), { selectedYear: year, selectedPhase }).filter(isFlashcardCompatible));
      assert.deepEqual(round(rows), round(QB), `year ${year}, ${selectedPhase}`);
    }
  }
});

test('the practice sets offered are the same, for the year and for each of its courses', () => {
  for (const [year, rows] of outline) {
    for (const selectedPhase of PHASES) {
      const pool = (questions, subject) => keys(buildExamPool({ questions, practiceMode: 'all', subject, questionCategory: 'all', selectedYear: year, selectedPhase }));
      for (const subject of ['all', ...new Set(rows.map((q) => q.subject))]) {
        assert.deepEqual(pool(rows, subject), pool(QB, subject), `year ${year}, ${selectedPhase}, ${subject}`);
      }
    }
  }
});

test('a set is given the same time, whichever of the two the set-up page counts from', () => {
  const bank = new Map(QB.map((q) => [`${q.subject}:${q.id}`, q]));
  const all = [...outline.values()].flat();
  assert.ok(all.some((row) => row.type === 'match' && row.steps) && all.some((row) => row.type === 'fill' && row.steps));
  const other = all.filter((row) => timeForQuestion(row, 60) !== timeForQuestion(bank.get(`${row.subject}:${row.id}`), 60));
  assert.deepEqual(keys(other), []);
});

test('a student\'s progress reads the same: still weak, covered, and the topics to go back to', () => {
  const rows = outline.get(5);
  const now = Date.parse('2026-12-28T12:00:00Z');
  // A tenth of the year's bank answered, a third of it wrong, spread over every course.
  const history = rows.filter((_, i) => i % 10 === 0).map((q, i) => ({ subject: q.subject, questionId: q.id, correct: i % 3 !== 0, year: 5, date: now - i * 60_000 }));
  const weak = (questions) => buildExamPool({ questions, practiceMode: 'weak', selectedYear: 5, history }).length;
  assert.ok(weak(rows) > 0);
  assert.equal(weak(rows), weak(QB));
  const covered = (questions) => computeSubjectProgress({ history, allQuestions: questions });
  const byBank = covered(QB);
  for (const [subject, stat] of Object.entries(covered(rows))) assert.deepEqual(stat, byBank[subject], subject);
  const topics = (questions) => weakTopics(history, questions, SUBJECTS, 1000).map((t) => `${t.subject}:${t.topic} ${t.right}/${t.total}`).sort();
  assert.ok(topics(rows).length > 0);
  assert.deepEqual(topics(rows), topics(QB));
});

test('a year of it stays a small file', () => {
  for (const year of OUTLINE_YEARS) {
    const size = brotliCompressSync(readFileSync(new URL(`../../src/data/bank-outline/bank-outline-${year}.js`, import.meta.url))).length;
    assert.ok(size < 15_000, `year ${year} is ${size} bytes on the way to the phone`);
  }
});

test('the pages that only count do not wait for the banks', () => {
  for (const view of ['HomeView', 'DashboardView', 'SRSessionView']) {
    const source = readFileSync(new URL(`../../src/views/${view}.jsx`, import.meta.url), 'utf8');
    assert.match(source, /useSyncExternalStore\(onOutline,/, view);
    assert.doesNotMatch(source, /QB\.length\]\)/, `${view} counts from the banks again`);
  }
});
