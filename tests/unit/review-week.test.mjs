// The start of a review says what this round holds, and how many cards come due on each day of the week to come.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dueWeek, isMetCard } from '../../src/lib/review-week.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
// Friday 25 September 2026, 23:30 in Bangkok, which is still 16:30 in UTC.
const NOW = Date.parse('2026-09-25T23:30:00+07:00');
const card = (nextReview, extra = {}) => ({ totalReviews: 2, nextReview, ...extra });

test('a card is met when it was reviewed, or when the app made it from a question missed twice', () => {
  assert.equal(isMetCard({ totalReviews: 1 }), true);
  assert.equal(isMetCard({ totalReviews: 0, autoPromoted: true }), true);
  assert.equal(isMetCard({ totalReviews: 0 }), false);
});

test("seven days by Bangkok's calendar, today first", () => {
  const days = dueWeek([], 'sm2', NOW);
  assert.deepEqual(days.map((d) => d.label), ['วันนี้', 'ส', 'อา', 'จ', 'อ', 'พ', 'พฤ']);
  assert.ok(days.every((d) => d.count === 0 && d.now === 0));
});

test('what waits from before stands in today, and an hour later is already tomorrow at half past eleven', () => {
  const days = dueWeek([card(NOW - 9 * DAY), card(NOW), card(NOW + HOUR / 4), card(NOW + HOUR), card(NOW + 6 * DAY), card(NOW + 7 * DAY)], 'sm2', NOW);
  assert.deepEqual(days.map((d) => d.count), [3, 1, 0, 0, 0, 0, 1]);
  assert.equal(days[0].now, 2, 'the card of a quarter to twelve is not due yet');
});

test('a card nobody has met has no day', () => {
  assert.equal(dueWeek([card(NOW - DAY, { totalReviews: 0 })], 'sm2', NOW)[0].count, 0);
});
