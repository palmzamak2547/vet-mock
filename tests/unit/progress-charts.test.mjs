import test from 'node:test';
import assert from 'node:assert/strict';
import { courseTrends, weakTopics, weekColumns } from '../../src/lib/progress-charts.js';

// Thursday 24 December 2026, 10:00 in Bangkok.
const NOW = Date.parse('2026-12-24T10:00:00+07:00');
const DAY = 86_400_000;
const rows = (daysAgo, right, wrong, subject = 'one') => Array.from({ length: right + wrong }, (_, i) => ({
  questionId: `${daysAgo}-${i}`, subject, date: NOW - daysAgo * DAY, correct: i < right,
}));

test('the week is seven Bangkok days, today last, with right and wrong apart and the week before as one number', () => {
  const week = weekColumns([...rows(0, 3, 1), ...rows(2, 1, 0), ...rows(8, 4, 0), ...rows(20, 9, 0)], NOW);
  assert.deepEqual(week.days.map((d) => d.date), ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24']);
  assert.deepEqual(week.days.map((d) => d.letter), ['ศ', 'ส', 'อา', 'จ', 'อ', 'พ', 'พฤ']);
  assert.deepEqual(week.days.map((d) => [d.right, d.wrong]), [[0, 0], [0, 0], [0, 0], [0, 0], [1, 0], [0, 0], [3, 1]]);
  assert.equal(week.days[6].pct, 75);
  assert.equal(week.days[5].pct, null, 'a day with no answer has no share, not 0%');
  assert.equal(week.days[6].isToday, true);
  assert.equal(week.total, 5);
  assert.equal(week.studied, 2);
  assert.equal(week.before, 4, 'days 7 to 13 only');
});

test('an answer after midnight in Bangkok is on the new day, whatever the clock of the machine says', () => {
  const week = weekColumns([{ questionId: 1, subject: 'one', correct: true, date: '2026-12-22T17:30:00.000Z' }], NOW);
  assert.equal(week.days.find((d) => d.total).date, '2026-12-23');
});

test('no answer in the seven days draws no week', () => {
  assert.equal(weekColumns(rows(9, 2, 2), NOW), null);
  assert.equal(weekColumns([{ questionId: 1, subject: 'one', correct: true }], NOW), null, 'a row with no date is given none');
  assert.equal(weekColumns(null, NOW), null);
});

test('a course gets a line from two days and five answers on, the most practised first', () => {
  const lines = courseTrends([
    ...rows(0, 1, 3), ...rows(3, 4, 0), // 8 over two days
    ...rows(1, 9, 0, 'one day'), ...rows(0, 1, 1, 'too few'), ...rows(5, 1, 1, 'too few'),
    ...rows(2, 5, 0, 'more'), ...rows(4, 5, 5, 'more'),
  ], 14, NOW);
  assert.deepEqual(lines.map((l) => l.subject), ['more', 'one']);
  assert.deepEqual(lines[1].points.map((p) => [p.day, p.pct, p.total]), [[10, 100, 4], [13, 25, 4]]);
  assert.equal(lines[1].last.pct, 25);
  assert.equal(courseTrends(rows(20, 5, 5), 14, NOW).length, 0, 'outside the window');
});

const subjects = [{ id: 'one', topics: [{ id: 'a', label: 'Rabies, 2 ชม.' }, { id: 'b', label: 'Anthrax' }, { id: 'c', label: 'Old', hidden: true }] }];
const bank = [
  ...['a', 'b', 'c'].flatMap((topic) => [1, 2, 3, 4].map((n) => ({ id: `${topic}${n}`, subject: 'one', topic, tags: ['past-paper', 'อิงแนวข้อสอบ'] }))),
  { id: 'a1', subject: 'two', topic: 'a', tags: ['past-paper'] },
];
const answer = (id, correct, date = NOW) => ({ questionId: id, subject: 'one', correct, date });

test('a weak topic is a topic of the curriculum, never a tag that says where a question came from', () => {
  const weak = weakTopics(['a1', 'a2', 'a3', 'c1', 'c2', 'c3'].map((id) => answer(id, false)), bank, subjects);
  assert.deepEqual(weak.map((t) => [t.topic, t.right, t.total, t.pct]), [['a', 0, 3, 0]]);
  assert.doesNotMatch(weak[0].label, /past-paper|อิงแนวข้อสอบ/);
});

test('a question counts once and by its latest answer: a topic that was put right leaves the list', () => {
  const first = ['b1', 'b2', 'b3', 'b4'].map((id) => answer(id, false, NOW - DAY));
  assert.deepEqual(weakTopics(first, bank, subjects).map((t) => t.pct), [0]);
  // The newer answers come first in the array, as they do after a sync.
  assert.deepEqual(weakTopics([...['b1', 'b2', 'b3'].map((id) => answer(id, true)), ...first], bank, subjects), []);
  assert.deepEqual(weakTopics([answer('b1', true), ...first], bank, subjects).map((t) => [t.right, t.total]), [[1, 4]]);
});

test('two questions of a topic say nothing about it, and another course with the same question number is not mixed in', () => {
  assert.deepEqual(weakTopics([answer('a1', false), answer('a2', false), { ...answer('a1', false), subject: 'two' }], bank, subjects), []);
});
