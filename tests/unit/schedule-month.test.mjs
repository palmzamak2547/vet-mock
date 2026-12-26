import test from 'node:test';
import assert from 'node:assert/strict';
import { dayMarks, monthOf, monthTitle, monthWeeks, nearestDay, shiftMonth } from '../../src/lib/schedule-month.js';
import { ACADEMIC_MILESTONES, EXAM_SCHEDULE } from '../../src/data/schedule.js';

test('a month is laid out as a Thai wall calendar: Sunday first, every day once', () => {
  for (const [month, count, firstCol] of [['2026-11', 30, 0], ['2026-12', 31, 2], ['2027-02', 28, 1], ['2028-02', 29, 2]]) {
    const weeks = monthWeeks(month);
    assert.ok(weeks.every((week) => week.length === 7), month);
    const days = weeks.flat().filter(Boolean);
    assert.deepEqual(days.map((d) => Number(d.slice(8))), Array.from({ length: count }, (_, i) => i + 1), month);
    assert.equal(weeks[0].findIndex(Boolean), firstCol, `${month} starts on its weekday`);
    assert.equal(new Date(`${days[0]}T00:00:00Z`).getUTCDay(), firstCol);
  }
});

test('months are named in the Buddhist year and step over the new year', () => {
  assert.equal(monthTitle('2026-12'), 'ธันวาคม 2569');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(monthTitle(shiftMonth('2026-12', 1)), 'มกราคม 2570');
  assert.equal(monthTitle('2026-12', 'en'), 'December 2026');
});

test('every paper stands on its own day, two on a day that has two', () => {
  const days = dayMarks({ exams: EXAM_SCHEDULE.y5 });
  for (const exam of EXAM_SCHEDULE.y5) assert.ok(days.get(exam.date).exams.includes(exam), exam.id);
  assert.deepEqual(days.get('2026-09-21').exams.map((e) => e.subject), ['one-health', 'avian-medicine']);
});

test('a registration window marks each of its days; a payment window its last day only', () => {
  const days = dayMarks({ milestones: ACADEMIC_MILESTONES });
  const round = ACADEMIC_MILESTONES.find((m) => m.id === 's2-reg-r3');
  const held = [...days].filter(([, marks]) => marks.windows.includes(round)).map(([ymd]) => ymd).sort();
  assert.deepEqual(held, ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29']);
  const pay = ACADEMIC_MILESTONES.find((m) => m.id === 's2-payment');
  assert.deepEqual([...days].filter(([, marks]) => marks.last.includes(pay)).map(([ymd]) => ymd), ['2027-01-17']);
  assert.ok([...days.values()].every((marks) => !marks.windows.includes(pay)));
});

test('the nearest day is today when today holds something, else the next one that does', () => {
  const days = dayMarks({ exams: [{ date: '2026-12-01' }, { date: '2026-11-23' }] });
  assert.equal(nearestDay(days, '2026-11-23'), '2026-11-23');
  assert.equal(nearestDay(days, '2026-11-24'), '2026-12-01');
  assert.equal(nearestDay(days, '2026-12-02'), null);
  assert.equal(monthOf('2026-12-01'), '2026-12');
});
