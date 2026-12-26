// The exam feed students subscribe to: valid iCalendar, Bangkok times as UTC
// instants, folded lines that never split a Thai character.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { examCalendar, CALENDAR_YEARS, followLinks, googlePaperUrl, papersAhead, paperTimes } from '../../src/lib/exam-calendar.js';
import { EXAM_SCHEDULE } from '../../src/data/schedule.js';

test('each year with a timetable gets a feed with one event per dated paper', () => {
  assert.ok(CALENDAR_YEARS.length > 0);
  for (const year of CALENDAR_YEARS) {
    const ics = examCalendar(year, { now: 0 });
    const dated = EXAM_SCHEDULE[`y${year}`].filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date || ''));
    assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, dated.length, `year ${year}`);
    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
    const utf8 = new TextEncoder();
    for (const line of ics.split('\r\n')) assert.ok(utf8.encode(line).length <= 75, line);
    assert.ok(!/\uFFFD/.test(ics.split('\r\n ').join('')), 'unfolding restores every character');
  }
  assert.equal(examCalendar(1), null);
});

test('a 08:30 paper in Bangkok starts at 01:30 UTC and runs its duration', () => {
  const year = CALENDAR_YEARS.at(-1);
  const exam = EXAM_SCHEDULE[`y${year}`].find((e) => /^08:30/.test(e.time || '') && e.duration_min);
  const ics = examCalendar(year, { now: 0 }).split('\r\n ').join('');
  const block = ics.slice(ics.indexOf(`UID:${exam.id}@`));
  const day = exam.date.replace(/-/g, '');
  assert.match(block, new RegExp(`DTSTART:${day}T013000Z`));
  const end = new Date(Date.UTC(+exam.date.slice(0, 4), +exam.date.slice(5, 7) - 1, +exam.date.slice(8), 1, 30) + exam.duration_min * 60000);
  assert.match(block, new RegExp(`DTEND:${end.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`));
});

test('the papers ahead: over ones gone, the nearest first, one being sat still there', () => {
  const year = CALENDAR_YEARS.at(-1);
  const papers = EXAM_SCHEDULE[`y${year}`].filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date || ''));
  assert.deepEqual(papersAhead(year, 0).map((e) => e.id).sort(), papers.map((e) => e.id).sort());
  const all = papersAhead(year, 0).map((e) => paperTimes(e).from);
  assert.deepEqual(all, [...all].sort((a, b) => a - b));
  const last = papersAhead(year, 0).at(-1);
  assert.ok(papersAhead(year, paperTimes(last).from + 60_000).some((e) => e.id === last.id), 'one minute into the paper');
  assert.deepEqual(papersAhead(year, paperTimes(last).to), []);
  assert.deepEqual(papersAhead(1, 0), []);
});

test('Google\'s own new event is filled in with the paper, at the hour the feed gives it', () => {
  const year = CALENDAR_YEARS.at(-1);
  const feed = examCalendar(year, { now: 0 }).split('\r\n ').join('');
  for (const exam of papersAhead(year, 0)) {
    const url = new URL(googlePaperUrl(exam));
    assert.equal(url.origin + url.pathname, 'https://calendar.google.com/calendar/render');
    assert.equal(url.searchParams.get('action'), 'TEMPLATE');
    const block = feed.slice(feed.indexOf(`UID:${exam.id}@`));
    const [, from, to] = /DTSTART:(\S+)\r\nDTEND:(\S+)/.exec(block);
    assert.equal(url.searchParams.get('dates'), `${from}/${to}`);
    assert.match(url.searchParams.get('text'), /^สอบ \S/);
    assert.equal(url.searchParams.get('location'), exam.location || null);
  }
});

test('each calendar follows the feed by its own address', () => {
  const links = followLinks(5);
  assert.equal(links.feed, 'https://vetmock.com/api/calendar?year=5');
  assert.equal(links.apple, 'webcal://vetmock.com/api/calendar?year=5');
  assert.equal(new URL(links.google).searchParams.get('cid'), links.apple);
  assert.equal(new URL(links.outlook).searchParams.get('url'), links.feed);
});
