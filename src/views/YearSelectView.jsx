import { Fragment } from 'react';
import Mochi from '../components/Mochi.jsx';
import NavIcon, { Way } from '../components/NavIcon.jsx';
import '../styles-pages.css';
import { YEARS, SUBJECTS_BY_YEAR } from '../data/curriculum.js';
// Use precomputed counts (Phase 2 perf) — this view never reads Q
// content, only renders "ปี 4 · 2,012 ข้อ" style labels. The lightweight
// q-counts.js (~1 KB) replaces a static QB import that would have
// dragged every per-subject Q chunk into this view's load graph.
import { Q_VISIBLE_COUNTS_BY_SUBJECT, Q_VISIBLE_COUNTS_BY_YEAR } from '../data/q-counts.js';
import { paperForYear } from '../lib/scope-choice.js';
import { takeFrontDoorReturn } from '../lib/phase-return.js';
import { leaveWhy, takeWhy } from '../lib/decide.js';

// The first screen a new student meets. Years come from the curriculum, counts from the generated file, and what a
// year holds is said with the names of its own courses, never in copy that has to be kept in step.

/** What a year holds: its questions, and the courses with the most of them. */
export function yearHolds(yearId) {
  const ready = (SUBJECTS_BY_YEAR[yearId] || []).filter((s) => Q_VISIBLE_COUNTS_BY_SUBJECT[s.id] > 0)
    .sort((a, b) => Q_VISIBLE_COUNTS_BY_SUBJECT[b.id] - Q_VISIBLE_COUNTS_BY_SUBJECT[a.id]);
  return { questions: Q_VISIBLE_COUNTS_BY_YEAR[yearId] || 0, courses: ready.length, names: ready.slice(0, 3).map((s) => s.name) };
}

export default function YearSelectView({ goHome, selectedYear, setSelectedYear, setSelectedPhase, setView, firstTime = false, now = () => new Date() }) {
  const goToYear = (y) => {
    setSelectedYear(y.id);
    // The timetable already knows the paper (lib/scope-choice.js), so the
    // student is not stopped to confirm it: Home names it with เปลี่ยน beside
    // it. Only when the timetable has no paper to offer (none for the year,
    // the term over, a past year's) is the phase screen shown. Without one,
    // the page a shared link named (lib/phase-return.js) opens from here.
    const { phase, ask, why } = paperForYear(y, now());
    if (setSelectedPhase) setSelectedPhase(phase, { forYear: y.id });
    if (ask) { setView('phase-select'); return; }
    const next = takeFrontDoorReturn() || 'home';
    if (!y.scaffold) {
      // Only Home shows the reason, and only on the visit that follows.
      if (next === 'home') leaveWhy('home', why); else takeWhy('home');
    }
    setView(next);
  };

  return (
    <>
      <div className="vmx-hero">
        <Mochi state="wave" size={56} animate slot="welcome" className="vmx-hero-mochi" />
        <h1>{firstTime ? 'เลือก' : 'เปลี่ยน'}<em>ชั้นปี</em></h1>
        <p>{firstTime ? 'เลือกครั้งเดียว ครั้งต่อไปเข้าหน้าแรกได้เลย เปลี่ยนภายหลังได้ที่แถบบน' : 'คะแนนและรายการทบทวนของทุกปียังอยู่ครบ'}</p>
      </div>

      <ol className="vmx-rows vmx-years">
        {YEARS.map((y) => {
          const { questions, courses, names } = yearHolds(y.id);
          const rest = courses - names.length;
          const here = selectedYear === y.id && !firstTime;
          return (
            <li key={y.id}>
              <button type="button" aria-current={here || undefined} onClick={() => goToYear(y)}>
                <span className="vmx-year-mark"><small>ปี </small><b>{y.id}</b></span>
                <span className="vmx-year-words">
                  <strong>{questions > 0 ? `${questions.toLocaleString('en-US')} ข้อ ใน ${courses} วิชา` : 'กำลังเตรียมเนื้อหา'}</strong>
                  <span>
                    {/* Each name on its own, so the English page finds it in its list. */}
                    {names.map((name, i) => <Fragment key={name}>{i > 0 && ', '}<span>{name}</span></Fragment>)}
                    {rest > 0 && <span>{` และอีก ${rest} วิชา`}</span>}
                    {names.length === 0 && 'เรียนตามรอบฝึกงาน'}
                  </span>
                </span>
                <span className={`vmx-year-go${here ? '' : ' is-on'}`} aria-hidden="true"><NavIcon name={here ? 'check' : 'back'} size={20} /></span>
              </button>
            </li>
          );
        })}
      </ol>

      {!firstTime && (
        <div className="vmx-btn-row">
          <button className="vmx-btn vmx-btn-ghost" onClick={goHome}><Way to="back" /> หน้าแรก</button>
        </div>
      )}
    </>
  );
}
