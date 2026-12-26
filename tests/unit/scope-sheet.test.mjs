// The rules of the year and period sheet (src/lib/scope-choice.js): the paper a new year opens at, and what is said
// of each period. Dates come from the timetable alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { paperForYear, paperLine } from '../../src/lib/scope-choice.js';
import { timetableStatus, PHASES } from '../../src/lib/current-phase.js';
import { YEARS } from '../../src/data/curriculum.js';

const at = (iso) => new Date(`${iso}+07:00`);
const lines = (year, iso) => PHASES.map((p) => paperLine(p, timetableStatus(year, at(iso)), at(iso).getTime()));
const year = (id) => YEARS.find((y) => y.id === id);

test('each period says when it is, and which one is ahead', () => {
  assert.deepEqual(lines(5, '2026-11-10T10:00:00').map((l) => l.state), ['past', 'next', 'later', 'later']);
  assert.deepEqual(lines(5, '2026-11-10T10:00:00').map((l) => l.words), [
    '21 ถึง 25 ก.ย., สอบแล้ว', '23 พ.ย. ถึง 4 ธ.ค., อีก 13 วัน', 'ยังไม่มีตารางสอบ', 'ยังไม่มีตารางสอบ',
  ]);
  assert.equal(lines(5, '2026-11-22T23:59:00')[1].words, '23 พ.ย. ถึง 4 ธ.ค., อีก 1 วัน', 'counted in Bangkok days, not in 24 hours');
  assert.deepEqual(lines(5, '2026-11-25T10:00:00')[1], { state: 'now', words: '23 พ.ย. ถึง 4 ธ.ค., กำลังสอบ' });
  assert.equal(lines(5, '2026-12-23T10:00:00')[1].state, 'past');
});

test('a year without a timetable, or with a past year\'s, is given no dates', () => {
  for (const [y, iso] of [[1, '2026-11-10T10:00:00'], [3, '2026-11-10T10:00:00'], [5, '2027-08-15T10:00:00']]) {
    assert.deepEqual(lines(y, iso), PHASES.map(() => ({ state: null, words: '' })), `year ${y} on ${iso.slice(0, 10)}`);
  }
});

test('a year just chosen opens at its timetable\'s paper, and only a first visit without one is asked', () => {
  const now = at('2026-11-10T10:00:00');
  assert.deepEqual(paperForYear(year(5), now), { phase: '1-final', ask: false, why: 'ตามตารางสอบ' });
  assert.deepEqual(paperForYear(year(2), now), { phase: null, ask: true, why: '' });
  assert.deepEqual(paperForYear(year(6), now), { phase: null, ask: false, why: '' });
  assert.deepEqual(paperForYear(year(5), at('2026-12-23T10:00:00')), { phase: null, ask: true, why: '' });
});
