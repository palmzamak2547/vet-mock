import { useRef } from 'react';
import { useEntryState } from '../hooks/useEntryState.js';
import { monthOf, monthTitle, monthWeeks, shiftMonth } from '../lib/schedule-month.js';
import { examTitle, fmtThaiDate } from '../data/schedule.js';
import { useShownLang } from '../lib/ui-lang.js';
import CourseMark from './CourseMark.jsx';
import NavIcon from './NavIcon.jsx';

const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

/** What a day holds, in words, for someone who cannot see its marks. */
function dayName(ymd, marks) {
  const what = [
    ...marks.exams.map((e) => `สอบ ${examTitle(e)}`),
    ...marks.events.map((e) => e.titleTh),
    ...marks.last.map((m) => m.shortTh),
    ...marks.windows.map((m) => m.shortTh),
  ];
  return `${fmtThaiDate(ymd)}, ${what.join(', ')}`;
}

/**
 * A month of the timetable (views/ScheduleView.jsx): a paper stands on its day as the picture of its course, a
 * registration window as a bar under its days, a last day as a dot. Only a day that holds something is a button; it
 * opens what it holds under the month (`renderDay`). `days` is dayMarks() of lib/schedule-month.js.
 */
export default function MonthCalendar({ days, today, openOn = null, startOn, isOver, renderDay }) {
  const keys = [...days.keys()].sort();
  const first = keys.length ? monthOf(keys[0]) : monthOf(today);
  const final = keys.length ? monthOf(keys[keys.length - 1]) : monthOf(today);
  const [month, setMonth] = useEntryState('sched-month', monthOf(openOn || startOn || today));
  const [picked, setPicked] = useEntryState('sched-day', openOn);
  const lang = useShownLang();
  // Which way the month came from, for the page's one small move.
  const came = useRef('');
  const go = (by) => {
    const to = shiftMonth(month, by);
    if (to < first || to > final) return;
    came.current = by > 0 ? ' is-later' : ' is-earlier';
    setMonth(to);
  };
  // A finger moves the month as it moves a photo. A tap never travels this far, so the days keep theirs.
  const touch = useRef(null);
  const onTouchStart = (e) => { touch.current = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current[0];
    const dy = e.changedTouches[0].clientY - touch.current[1];
    touch.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 2) go(dx < 0 ? 1 : -1);
  };

  const weeks = monthWeeks(month);
  const shown = weeks.flat().filter((ymd) => ymd && days.has(ymd)).map((ymd) => days.get(ymd));
  const hasBar = shown.some((marks) => marks.windows.length > 0);
  const hasLast = shown.some((marks) => marks.last.length > 0);
  const open = picked && monthOf(picked) === month && days.get(picked);

  const cell = (ymd, col) => {
    if (!ymd) return <td key={`none-${col}`} />;
    const marks = days.get(ymd);
    const number = <span className="vmx-mcal-num">{Number(ymd.slice(8))}</span>;
    const now = ymd === today ? ' is-today' : '';
    const gone = ymd < today ? 'is-gone' : '';
    if (!marks) return <td key={ymd} className={gone || undefined}><span className={`vmx-mcal-day${now}`} aria-current={now ? 'date' : undefined}>{number}</span></td>;
    const inWindow = (day) => Boolean(day && days.get(day)?.windows.some((m) => marks.windows.includes(m)));
    const week = weeks.find((w) => w.includes(ymd));
    const bar = marks.windows.length > 0
      ? ` has-bar${inWindow(week[col - 1]) ? '' : ' is-start'}${inWindow(week[col + 1]) ? '' : ' is-end'}` : '';
    const over = marks.exams.length > 0 && marks.exams.every(isOver);
    return (
      <td key={ymd} className={`${gone}${bar}`.trim() || undefined}>
        <button type="button" className={`vmx-mcal-day${now}${marks.exams.length ? ' has-exam' : ''}${over ? ' is-over' : ''}`}
          aria-label={dayName(ymd, marks)} aria-pressed={picked === ymd} aria-current={now ? 'date' : undefined}
          onClick={() => setPicked(picked === ymd ? null : ymd)}>
          {number}
          {marks.exams.length > 0 && (
            <span className="vmx-mcal-marks">{marks.exams.slice(0, 2).map((e) => <CourseMark key={e.id} subjectId={e.subject} size={28} />)}</span>
          )}
          {marks.events.length > 0 && marks.exams.length === 0 && <span className="vmx-mcal-event"><NavIcon name="users" size={18} /></span>}
          {marks.last.length > 0 && <span className="vmx-mcal-last" />}
        </button>
      </td>
    );
  };

  return (
    <section className="vmx-dash-card vmx-mcal" aria-label="ปฏิทิน" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="vmx-mcal-head">
        {/* Written in the language on show: the page's translation knows a date by its day, and this one has none. */}
        <h2 className="vmx-mcal-title" aria-live="polite" lang={lang} translate="no">{monthTitle(month, lang)}</h2>
        {month !== monthOf(today) && today.slice(0, 7) >= first && today.slice(0, 7) <= final && (
          <button type="button" className="vmx-mcal-now" onClick={() => { came.current = ''; setMonth(monthOf(today)); }}>เดือนนี้</button>
        )}
        <button type="button" className="vmx-mcal-go" aria-label="เดือนก่อน" disabled={month <= first} onClick={() => go(-1)}><NavIcon name="back" size={20} /></button>
        <button type="button" className="vmx-mcal-go is-next" aria-label="เดือนถัดไป" disabled={month >= final} onClick={() => go(1)}><NavIcon name="back" size={20} /></button>
      </div>
      <table key={month} className={`vmx-mcal-grid${came.current}`}>
        <thead><tr>{WEEKDAYS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{weeks.map((week) => <tr key={week.find(Boolean)}>{week.map(cell)}</tr>)}</tbody>
      </table>
      {(hasBar || hasLast) && (
        <p className="vmx-mcal-key">
          {hasBar && <span><i className="is-bar" aria-hidden="true" /><span>ช่วงลงทะเบียน</span></span>}
          {hasLast && <span><i className="is-last" aria-hidden="true" /><span>วันสุดท้าย</span></span>}
        </p>
      )}
      {open && <div key={picked} className="vmx-mcal-open">{renderDay(picked, open)}</div>}
    </section>
  );
}
