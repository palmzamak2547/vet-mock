// The rules behind choosing a class year and an exam period, one for the first screens
// (views/YearSelectView.jsx) and for the sheet in the header (components/ScopeSheet.jsx).
import { SEMESTER } from '../data/semester.js';
import { decide } from './decide.js';
import { PHASE_FIRST_RUN } from './decisions/phase-first-run.js';
import { detectCurrentPhase } from './current-phase.js';

/** The paper a class year opens at when it has just been chosen: { phase, ask, why }. `ask`: the
 *  timetable has none, so a first visit asks for it. */
export function paperForYear(year, now = new Date()) {
  // ปี 6 goes by rotations: no paper to narrow by, and nothing to ask.
  if (year.id === 6) return { phase: null, ask: false, why: '' };
  const current = detectCurrentPhase(now, year.id);
  if (year.scaffold) return { phase: current, ask: false, why: '' };
  const { value, why } = decide(PHASE_FIRST_RUN, { current });
  return { ...value, why };
}

const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const DAY_MS = 86_400_000;
const bangkok = (ms) => new Date(ms + 7 * 3_600_000);
const bangkokDay = (ms) => Math.floor((ms + 7 * 3_600_000) / DAY_MS);

function dates(start, end) {
  const [a, b] = [bangkok(start), bangkok(end)];
  const last = `${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`;
  if (bangkokDay(start) === bangkokDay(end)) return last;
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()} ถึง ${last}` : `${a.getUTCDate()} ${MONTHS[a.getUTCMonth()]} ถึง ${last}`;
}

/**
 * What the timetable says of one paper of the year: { state, words }. `state` is 'past', 'now', 'next' (the one
 * ahead), 'later' or null. A year without a table, or with a past year's, has nothing to say: a date made up from
 * the calendar, or last year's, would be read as this one's.
 */
export function paperLine(phase, { status, papers, current }, now) {
  if (!papers.length || status === 'stale-year') return { state: null, words: '' };
  const own = papers.find((p) => p.id === phase.id);
  if (!own) {
    return phase.semester < Number(String(SEMESTER.id).split('-')[1])
      ? { state: 'past', words: 'เทอมที่ผ่านมา' }
      : { state: 'later', words: 'ยังไม่มีตารางสอบ' };
  }
  const when = dates(own.start, own.end);
  if (now >= own.end) return { state: 'past', words: `${when}, สอบแล้ว` };
  if (now >= own.start) return { state: 'now', words: `${when}, กำลังสอบ` };
  return { state: phase.id === current ? 'next' : 'later', words: `${when}, อีก ${bangkokDay(own.start) - bangkokDay(now)} วัน` };
}
