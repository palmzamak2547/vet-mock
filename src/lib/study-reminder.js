// ============================================================
// A daily study reminder, kept by the student's own calendar
// ============================================================
// VetMock has no push channel, so the reminder is an event that repeats every
// day in the student's calendar: Google Calendar through its "create event"
// link, everything else through /api/calendar?study=HH:MM (one .ics). The
// calendar does the reminding, which means it cannot know whether today's set
// is already done: the copy says it reminds every day, and how to stop it.
// Times are Bangkok wall clock; Thailand has no daylight saving, so one UTC
// instant repeated daily stays on the same Bangkok time all year.
// ============================================================

import { bangkokParts, pad, BANGKOK_OFFSET_MIN, DAY_MS } from './usual-study-time.js';

export { usualStudyTime } from './usual-study-time.js';

export const REMINDER_TIMES = Object.freeze(['07:00', '12:00', '18:00', '20:00', '21:00']);
export const DEFAULT_REMINDER = '20:00';
const ORIGIN = 'https://vetmock.com';

/** "20:00" -> { hour: 20, minute: 0 }; anything else -> null. */
export function parseTime(value) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value ?? ''));
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

/**
 * The times offered, always as many: the student's usual one stands in place of the nearest. As a sixth choice it
 * came with the account, pushed the others along and put one on a second row. In its neighbour's own place, the
 * five stay in the order of the day (21:00 becomes 00:00 at the end, not at the front).
 */
export function reminderTimes(usual) {
  const at = (t) => { const p = parseTime(t); return p.hour * 60 + p.minute; };
  if (!parseTime(usual) || REMINDER_TIMES.includes(usual)) return REMINDER_TIMES;
  const away = (t) => { const d = Math.abs(at(t) - at(usual)); return Math.min(d, 1440 - d); };
  const nearest = REMINDER_TIMES.reduce((best, t) => (away(t) < away(best) ? t : best));
  return REMINDER_TIMES.map((t) => (t === nearest ? usual : t));
}

/** The first moment the reminder rings: today at that Bangkok time. */
function firstStart(time, now) {
  const { y, m, d } = bangkokParts(now);
  return Date.UTC(y, m - 1, d, time.hour, time.minute) - BANGKOK_OFFSET_MIN * 60 * 1000;
}
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

// RFC 5545 3.1: lines over 75 octets fold with CRLF + one space, never inside
// a UTF-8 character (Thai is three octets each). The same rule as
// lib/exam-calendar.js, kept here so the client bundle never pulls the
// timetable in for a reminder link.
const utf8 = new TextEncoder();
function fold(line) {
  const out = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = utf8.encode(ch).length;
    if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const TITLE = 'ทำโจทย์ VetMock';
const DETAILS = `ชุดสั้น ๆ วันละชุด ${ORIGIN}/`;

/** One repeating event, as an .ics file. null for a time that does not parse. */
export function reminderIcs(value, { now = Date.now() } = {}) {
  const time = parseTime(value);
  if (!time) return null;
  const start = firstStart(time, now);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VetMock//Study reminder//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    // One id per time of day: adding it again updates the same event.
    `UID:study-${pad(time.hour)}${pad(time.minute)}@vetmock.com`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    'DURATION:PT15M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${TITLE}`,
    `DESCRIPTION:${DETAILS}`,
    `URL:${ORIGIN}/`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${TITLE}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

/** Google Calendar's own "create event" page, filled in. */
export function googleReminderUrl(value, { now = Date.now() } = {}) {
  const time = parseTime(value);
  if (!time) return null;
  const start = firstStart(time, now);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: TITLE,
    details: DETAILS,
    dates: `${stamp(start)}/${stamp(start + 15 * 60 * 1000)}`,
    recur: 'RRULE:FREQ=DAILY',
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** The .ics for every other calendar app (Apple, Outlook, Samsung). */
export const reminderIcsUrl = (value) => (parseTime(value) ? `${ORIGIN}/api/calendar?study=${encodeURIComponent(value)}` : null);
