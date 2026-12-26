// The hour a student usually studies at, in Bangkok time. Apart from the reminder itself (study-reminder.js),
// because the app asks for it after every set and the reminder's calendars belong to one page.
import { recentSessions } from './study-record.js';

export const BANGKOK_OFFSET_MIN = 7 * 60;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const pad = (n) => String(n).padStart(2, '0');
export const bangkokParts = (ms) => {
  const d = new Date(ms + BANGKOK_OFFSET_MIN * 60 * 1000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
};

/**
 * When this student usually starts practising: the median start time of
 * their sessions in the last 14 days, rounded to the half hour, or null with
 * fewer than 3 sessions (two points are not a habit). The clock is a circle:
 * sessions at 23:30 and 00:30 are an hour apart, not eleven, so the day is cut
 * at the widest gap between sessions before taking the median.
 */
export function usualStudyTime(history, now = Date.now()) {
  const since = now - 14 * DAY_MS;
  const starts = recentSessions(history, { limit: 200 })
    .filter((s) => s.startedAt >= since && s.startedAt <= now)
    .map((s) => bangkokParts(s.startedAt).minutes)
    .sort((a, b) => a - b);
  const n = starts.length;
  if (n < 3) return null;
  let cut = 0;
  let widest = -1;
  for (let i = 0; i < n; i++) {
    const gap = (i + 1 < n ? starts[i + 1] : starts[0] + 1440) - starts[i];
    if (gap > widest) { widest = gap; cut = (i + 1) % n; }
  }
  const line = [...starts.slice(cut), ...starts.slice(0, cut).map((v) => v + 1440)];
  const mid = n % 2 ? line[(n - 1) / 2] : (line[n / 2 - 1] + line[n / 2]) / 2;
  const half = (Math.round(mid / 30) * 30) % 1440;
  return `${pad(Math.floor(half / 60))}:${pad(half % 60)}`;
}
