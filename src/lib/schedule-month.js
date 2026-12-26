// What a month's page of the timetable shows, worked out from plain days ('YYYY-MM-DD', as Bangkok counts them).
// No clock and no data of its own: views/ScheduleView.jsx hands both in.
const utc = (ymd) => new Date(`${ymd}T00:00:00Z`);
const ymdOf = (date) => date.toISOString().slice(0, 10);

export const monthOf = (ymd) => ymd.slice(0, 7);
/** '2026-11' as a wall calendar heads it: "พฤศจิกายน 2569", in English "November 2026". */
export const monthTitle = (month, lang = 'th') => utc(`${month}-01`)
  .toLocaleDateString(lang === 'en' ? 'en-US' : 'th-TH-u-ca-buddhist', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  .replace('พ.ศ. ', '');
export function shiftMonth(month, by) {
  const at = utc(`${month}-01`);
  at.setUTCMonth(at.getUTCMonth() + by);
  return monthOf(ymdOf(at));
}

/** The weeks of a month, Sunday first as Thai calendars are, seven places each: a day, or null outside the month. */
export function monthWeeks(month) {
  const first = utc(`${month}-01`);
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const places = [
    ...Array(first.getUTCDay()).fill(null),
    ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
  ];
  while (places.length % 7) places.push(null);
  return Array.from({ length: places.length / 7 }, (_, i) => places.slice(i * 7, i * 7 + 7));
}

/**
 * Everything that stands on a day: papers, announced events, the windows open that day, and what ends for good on it.
 * A payment window stays open for months, so it marks its last day only: a bar under every day of a term says nothing.
 */
export function dayMarks({ exams = [], milestones = [], events = [] }) {
  const days = new Map();
  const at = (ymd) => {
    if (!days.has(ymd)) days.set(ymd, { exams: [], events: [], windows: [], last: [] });
    return days.get(ymd);
  };
  for (const exam of exams) at(exam.date).exams.push(exam);
  for (const event of events) at(event.date).events.push(event);
  for (const m of milestones) {
    if (m.kind === 'payment' || m.kind === 'deadline') { at(m.end).last.push(m); continue; }
    for (let day = utc(m.start); ymdOf(day) <= m.end; day.setUTCDate(day.getUTCDate() + 1)) at(ymdOf(day)).windows.push(m);
  }
  return days;
}

/** The day to open on: today when something stands on it, else the nearest one ahead, else none. */
export function nearestDay(days, today) {
  return [...days.keys()].filter((ymd) => ymd >= today).sort()[0] || null;
}
