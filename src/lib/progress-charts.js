// ============================================================
// progress-charts.js: the numbers behind the charts of ความคืบหน้า
// ============================================================
// Pure readers of the student's own history, one per chart. Days are Bangkok's (lib/study-record.js), so the
// columns here, the strip on Home and the streak never disagree about which day an answer belongs to. A row
// with no date or a broken one is left out of every chart that needs a day; it is never given one.
// ============================================================

import { daysTrack, rowTime, shortThaiDay } from './study-record.js';
import { topicChipText } from './thai-text.js';
import { historyKey, stillWrong } from './wrong-pool.js';

/** Under this share right, a topic is one to go back to. */
export const WEAK_TOPIC_MAX_PCT = 70;
/** Fewer questions than this say nothing about a topic. */
export const WEAK_TOPIC_MIN_QUESTIONS = 3;
/** Fewer answers than this in the window draw no line for a course. */
export const TREND_MIN_ANSWERS = 5;

const DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const pct = (right, total) => (total ? Math.round((right / total) * 100) : null);
const noon = (day) => Date.parse(`${day}T12:00:00+07:00`);

/**
 * The last seven days as columns, and the seven before them as one number to stand beside:
 * { days: [{ date, name, letter, isToday, right, wrong, total, pct }], total, studied, before } or null when
 * the seven days hold no answer.
 */
export function weekColumns(history, now = Date.now()) {
  const track = daysTrack(history, 14, now);
  const days = track.slice(7).map((d) => ({
    date: d.date, name: shortThaiDay(noon(d.date)), letter: DOW[d.dow], isToday: d.isToday,
    right: d.correct, wrong: d.count - d.correct, total: d.count, pct: pct(d.correct, d.count),
  }));
  const total = days.reduce((n, d) => n + d.total, 0);
  if (!total) return null;
  return { days, total, studied: days.filter((d) => d.total > 0).length, before: track.slice(0, 7).reduce((n, d) => n + d.count, 0) };
}

/**
 * One small line per course: the share right on each day it was practised within the window, the course with
 * the most answers first. A course needs five answers and two days, because one day is a dot and not a line.
 * [{ subject, points: [{ day, date, pct, total }], total, last }]
 */
export function courseTrends(history, days = 14, now = Date.now()) {
  const bySubject = new Map();
  for (const row of Array.isArray(history) ? history : []) {
    if (!row?.subject || rowTime(row.date) == null) continue;
    if (!bySubject.has(row.subject)) bySubject.set(row.subject, []);
    bySubject.get(row.subject).push(row);
  }
  const out = [];
  for (const [subject, rows] of bySubject) {
    const points = daysTrack(rows, days, now)
      .map((d, day) => ({ day, date: d.date, pct: pct(d.correct, d.count), total: d.count }))
      .filter((p) => p.total > 0);
    const total = points.reduce((n, p) => n + p.total, 0);
    if (points.length < 2 || total < TREND_MIN_ANSWERS) continue;
    out.push({ subject, points, total, last: points[points.length - 1] });
  }
  return out.sort((a, b) => b.total - a.total);
}

/**
 * The topics to go back to, the weakest first. A topic is the curriculum's own, by the course and topic of
 * the question answered: the list used to be made of tags, so "past-paper" and "อิงแนวข้อสอบ" stood in it as
 * if they were something to read. A question counts once, by its latest answer (lib/wrong-pool.js, the rule of
 * the number beside it), so a topic that has been put right leaves the list.
 * [{ subject, topic, label, pct, right, total }]
 */
export function weakTopics(history, questions, subjects, limit = 6) {
  const rows = (Array.isArray(history) ? history : []).filter((r) => r?.subject && r.questionId != null);
  const wrong = stillWrong(rows).keys;
  const met = new Set(rows.map((r) => historyKey(r.subject, r.questionId)));
  const tally = new Map();
  for (const q of questions || []) {
    const id = q?.subject && q.topic && historyKey(q.subject, q.id);
    if (!id || !met.delete(id)) continue;
    const key = historyKey(q.subject, q.topic);
    const cell = tally.get(key) || { subject: q.subject, topic: q.topic, right: 0, total: 0 };
    cell.total += 1;
    if (!wrong.has(id)) cell.right += 1;
    tally.set(key, cell);
  }
  const named = new Map((subjects || []).map((s) => [s.id, new Map((s.topics || []).filter((t) => !t.hidden).map((t) => [t.id, topicChipText(t.label)]))]));
  return [...tally.values()]
    .filter((c) => c.total >= WEAK_TOPIC_MIN_QUESTIONS && named.get(c.subject)?.has(c.topic))
    .map((c) => ({ ...c, label: named.get(c.subject).get(c.topic), pct: pct(c.right, c.total) }))
    .filter((c) => c.pct < WEAK_TOPIC_MAX_PCT)
    .sort((a, b) => a.pct - b.pct || b.total - a.total)
    .slice(0, limit);
}
