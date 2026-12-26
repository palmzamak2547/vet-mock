// ============================================================
// One streak number, and it is the one that knows about the freeze
// ============================================================
// A skipped day with a streak of 5+ is forgiven once: updateStreak keeps
// the run going. HomeView also derived a streak of its own by walking back
// over days that had answers — and a frozen day has none, so that walk
// stopped there. The result was the home screen saying "your 8-day streak
// was saved" directly above a card reading 1.
//
// This pins the freeze behaviour and the reason the walk cannot stand in
// for it. Both numbers advance on the same event (a graded set), so
// deferring to the saved one costs no freshness.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { streakRecord, streakShown, updateStreak, bangkokDayNumber } from '../../src/hooks/utils.js';

const DAY = 86400000;
// Bangkok midnights, the days updateStreak counts in, so the cases hold in any zone.
const dayStart = (ts) => bangkokDayNumber(ts) * DAY - 7 * 60 * 60 * 1000;
const today = dayStart(Date.now());

test('a single skipped day is forgiven once when the streak is long enough', () => {
  const r = updateStreak(today - 2 * DAY, 7, null);
  assert.equal(r.streak, 8, 'a 7-day streak was reset by one missed day');
  assert.ok(r.freezeJustUsed, 'the freeze fired without telling anyone');
  assert.ok(r.freezeUsedAt, 'the freeze was not recorded, so it could be spent twice');
});

test('the freeze is spent once per run, not once per gap', () => {
  const r = updateStreak(today - 2 * DAY, 9, today - 30 * DAY);
  assert.equal(r.streak, 1, 'a second skipped day still kept the streak alive');
});

test('a short streak gets no freeze', () => {
  assert.equal(updateStreak(today - 2 * DAY, 4, null).streak, 1);
});

test('walking back over days that have answers cannot see a freeze', () => {
  // The exact shape HomeView used: yesterday skipped, so the run reads as 1
  // even though updateStreak says 8. This is why the saved value wins.
  const days = new Set([today, today - 2 * DAY, today - 3 * DAY].map((t) => new Date(t).toLocaleDateString('en-CA')));
  let walked = 0;
  for (let c = new Date(today); days.has(new Date(c).toLocaleDateString('en-CA')); c = new Date(c - DAY)) walked++;
  assert.equal(walked, 1, 'the walk no longer stops at the gap — re-check the claim below');
  assert.equal(updateStreak(today - 2 * DAY, 7, null).streak, 8);
});

test('HomeView defers to the saved streak', () => {
  const SRC = readFileSync(new URL('../../src/views/HomeView.jsx', import.meta.url), 'utf8');
  assert.match(
    SRC,
    /const streak = streakShown\(streakData, Date\.now\(\), history\);/,
    'HomeView is computing its own streak again — it will contradict the freeze toast',
  );
});

// The screens count the days in the history when no record is saved (streakShown), and a finished set counted from
// nothing: "2 วันต่อเนื่อง" on Home, then "วันนี้เป็นวันที่ 1" on the results, and the two were gone.
test('with no record saved, a finished set counts on from the run the screens show', () => {
  const now = Date.parse('2026-12-23T03:00:00Z');
  const day = 86_400_000;
  const history = [now - day, now - day - 60_000, now - 2 * day].map((date, i) => ({ date, subject: 's', questionId: i }));
  const finish = (data, rows) => { const from = streakRecord(data, rows, now); return updateStreak(from.lastDate, from.streak, from.freezeUsedAt, now); };
  assert.equal(streakShown({}, now, history), 2);
  assert.equal(finish({}, history).streak, 3);
  assert.equal(streakShown(finish({}, history), now, history), 3);
  // An earlier set today already counts today, once.
  assert.equal(finish({}, [...history, { date: now - 3_600_000, subject: 's', questionId: 9 }]).streak, 3);
  // A run that ended, a first answer ever, and a saved record are as they were.
  assert.equal(finish({}, [{ date: now - 5 * day }]).streak, 1);
  assert.equal(finish(undefined, []).streak, 1);
  assert.equal(finish({ streak: 9, lastDate: now - day, freezeUsedAt: null }, history).streak, 10);
});
