// ============================================================
// The exam timetable as an iCalendar feed (RFC 5545)
// ============================================================
// /api/calendar?year=5 serves this text; Google Calendar, Apple Calendar and
// Outlook subscribe to it by URL and refresh it themselves, so a moved paper
// reaches every student's phone without anyone re-importing a file.
// Times in schedule.js are Bangkok wall-clock (UTC+7, no DST): they are
// written as UTC instants (bangkokMs), which every calendar app shows in
// the reader's own zone. A paper whose time does not parse starts at 08:00
// and one without a duration lasts 180 minutes, the same rules as the
// countdown on Home.
//
// Following the feed is one tap for Apple's calendar. Google's phone app
// cannot follow an address (its own help sends people to a computer), so a
// phone that uses Google adds the papers one by one, each filled in
// (googlePaperUrl).
// ============================================================

import { EXAM_SCHEDULE, bangkokMs, parseExamStart, examTitle } from '../data/schedule.js';

export const CALENDAR_YEARS = Object.keys(EXAM_SCHEDULE).map((k) => Number(k.slice(1))).sort();

const ORIGIN = 'https://vetmock.com';

/** Start and end of a paper, in milliseconds. */
export function paperTimes(exam) {
  const start = parseExamStart(exam.time) || { hour: 8, minute: 0 };
  const from = bangkokMs(exam.date, start.hour, start.minute);
  return { from, to: from + (exam.duration_min || 180) * 60_000 };
}

const dated = (exam) => /^\d{4}-\d{2}-\d{2}$/.test(exam.date || '');

/** The papers of a year that are not over yet, the nearest first. */
export function papersAhead(year, now = Date.now()) {
  return (EXAM_SCHEDULE[`y${year}`] || []).filter((exam) => dated(exam) && paperTimes(exam).to > now)
    .sort((a, b) => paperTimes(a).from - paperTimes(b).from);
}

const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

// RFC 5545 3.3.11: backslash, semicolon and comma are escaped, newlines become \n.
const text = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// RFC 5545 3.1: lines over 75 octets fold with CRLF + one space, never inside
// a UTF-8 character (Thai is three octets each).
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

/** The feed for one curriculum year, or null when that year has no timetable. */
export function examCalendar(year, { now = Date.now() } = {}) {
  const exams = EXAM_SCHEDULE[`y${year}`];
  if (!exams) return null;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VetMock//Exam timetable//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${text(`ตารางสอบ VetMock ปี ${year}`)}`,
    'X-WR-TIMEZONE:Asia/Bangkok',
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    'X-PUBLISHED-TTL:PT12H',
  ];
  for (const exam of exams) {
    if (!dated(exam)) continue;
    const { from, to } = paperTimes(exam);
    const notes = [exam.code && `รหัสวิชา ${exam.code}`, exam.time && `เวลา ${exam.time}`, exam.notes].filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${exam.id}@vetmock.com`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(from)}`,
      `DTEND:${stamp(to)}`,
      `SUMMARY:${text(`สอบ ${examTitle(exam)}`)}`,
      ...(exam.location ? [`LOCATION:${text(exam.location)}`] : []),
      ...(notes ? [`DESCRIPTION:${text(notes)}`] : []),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${text(`พรุ่งนี้สอบ ${examTitle(exam)}`)}`,
      'TRIGGER:-P1D',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** Where one year's timetable is followed from, app by app. */
export function followLinks(year) {
  const feed = `${ORIGIN}/api/calendar?year=${year}`;
  const webcal = feed.replace(/^https:/, 'webcal:');
  return {
    feed,
    apple: webcal,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feed)}&name=${encodeURIComponent(`ตารางสอบ VetMock ปี ${year}`)}`,
  };
}

/** Google Calendar's own "new event", filled in with one paper. */
export function googlePaperUrl(exam) {
  const { from, to } = paperTimes(exam);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `สอบ ${examTitle(exam)}`,
    dates: `${stamp(from)}/${stamp(to)}`,
    ctz: 'Asia/Bangkok',
    details: [exam.code && `รหัสวิชา ${exam.code}`, exam.notes, `${ORIGIN}/app/schedule`].filter(Boolean).join('\n'),
  });
  if (exam.location) params.set('location', exam.location);
  return `https://calendar.google.com/calendar/render?${params}`;
}
