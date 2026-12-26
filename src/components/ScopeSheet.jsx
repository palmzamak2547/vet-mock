// ============================================================
// ScopeSheet — the class year and the exam period, changed in place
// ============================================================
// Opened from the pill in the header ("ปี 5 ทม.1 ปลาย") and from Home's เปลี่ยน. Until 23 Dec 2026 each half
// of the pill left the page for one of its own, and a pick there always ended on Home. Here a period is one
// tap and the page under the sheet is narrowed where it stands; a year is one tap and shows its own periods.
//
// The rules are the pages' own (views/YearSelectView.jsx, PhaseSelectView.jsx, still the first screens a new
// student sees and what the classic design uses): a tapped period is the student's and stays until they
// change it, "ตามตารางสอบ" follows the timetable, a new year opens at its timetable's paper
// (lib/scope-choice.js). Back closes the sheet (hooks/useBackCloses.js). Dates come from the timetable alone: a period without one says so.
// ============================================================
import { useLayoutEffect, useRef, useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { useSheetDrag } from '../hooks/useSheetDrag.js';
import { YEARS, SUBJECTS_BY_YEAR } from '../data/curriculum.js';
import { Q_VISIBLE_COUNTS_BY_SUBJECT, Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE, Q_VISIBLE_COUNTS_BY_YEAR } from '../data/q-counts.js';
import { PHASES, timetableStatus, unsplitNotice } from '../lib/current-phase.js';
import { paperForYear, paperLine } from '../lib/scope-choice.js';
import { takeWhy } from '../lib/decide.js';
import NavIcon from './NavIcon.jsx';
import '../styles-scope.css';
import { OverPage } from './OverPage.jsx';

export default function ScopeSheet({ view, setView, selectedYear, setSelectedYear, selectedPhase, setSelectedPhase, phaseStatus, onClose, under, now = () => Date.now() }) {
  const close = () => onClose();
  const sheetRef = useModalFocus({ onClose: close, ownBack: true });
  const grip = useSheetDrag(sheetRef, close);
  const overlay = useRef(null);
  const [opened] = useState(now);
  // A wide screen has it hang from the pill it was opened with; a phone has it at the foot, in reach.
  useLayoutEffect(() => {
    const pill = document.querySelector('.vmx-header .vmx-context-group')?.getBoundingClientRect();
    if (!pill?.width) return;
    overlay.current?.style.setProperty('--scope-x', `${Math.round(pill.left)}px`);
    overlay.current?.style.setProperty('--scope-y', `${Math.round(pill.bottom + 4)}px`);
  }, []);

  const year = YEARS.find((y) => y.id === selectedYear) || YEARS[0];
  const subjects = SUBJECTS_BY_YEAR[year.id] || [];
  const ready = subjects.filter((s) => Q_VISIBLE_COUNTS_BY_SUBJECT[s.id] > 0).length;
  const total = Q_VISIBLE_COUNTS_BY_YEAR[year.id] || 0;
  const timetable = timetableStatus(year.id, new Date(opened));
  const notice = unsplitNotice(phaseStatus);
  const follows = timetable.current && !phaseStatus?.anchor?.manual && selectedPhase === timetable.current;

  const pickYear = (y) => {
    if (y.id === selectedYear) return;
    takeWhy('home');
    // What is open belongs to the year left behind (a subject, a set): Home has the new one's, as before.
    if (view !== 'home') under((replace) => setView('home', replace ? { replace } : null));
    setSelectedYear(y.id);
    setSelectedPhase(paperForYear(y, new Date(opened)).phase, { forYear: y.id });
  };
  const pickPhase = (phase, manual = true) => {
    takeWhy('home');
    setSelectedPhase(phase, { manual });
    // A review under way was drawn from the old scope: it starts again from Home, as before.
    onClose(view === 'sr-session' ? () => setView('home') : undefined);
  };

  return (
    <OverPage>
    <div ref={overlay} className="vmx-modal-overlay vmx-sheet-overlay vmx-scope-overlay" onClick={close}>
      <div
        ref={sheetRef}
        className="vmx-modal vmx-scope"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vmx-scope-title"
        tabIndex={-1}
        data-vmx-modal="true"
      >
        <div className="vmx-scope-head" {...grip}>
          <h2 id="vmx-scope-title">ชั้นปีและช่วงสอบ</h2>
          <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={close}>ปิด</button>
        </div>
        <div className="vmx-scope-years" role="group" aria-label="ชั้นปี">
          {YEARS.map((y) => (
            <button key={y.id} type="button" aria-pressed={y.id === year.id} aria-label={y.label} onClick={() => pickYear(y)}>
              <span>ปี</span>
              <strong>{y.id}</strong>
            </button>
          ))}
        </div>
        <p className="vmx-scope-about" role="status">
          {total > 0 ? `${total.toLocaleString('en-US')} ข้อ, มีชุดฝึก ${ready}/${subjects.length} วิชา` : `${subjects.length} วิชา, กำลังเตรียมเนื้อหา`}
        </p>
        {year.scaffold ? (
          <p className="vmx-scope-note">ปี 6 เรียนตามรอบฝึกงาน</p>
        ) : (
          <>
            <div className="vmx-scope-whole">
              {timetable.current && (
                <button type="button" aria-pressed={Boolean(follows)} onClick={() => pickPhase(timetable.current, false)}>ตามตารางสอบ</button>
              )}
              <button type="button" aria-pressed={!selectedPhase} onClick={() => pickPhase(null)}>ทุกช่วงสอบ</button>
            </div>
            <ol className="vmx-scope-papers">
              {PHASES.map((phase) => {
                const scoped = Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE[phase.id];
                const count = subjects.filter((s) => s.semester === phase.semester && scoped?.[s.id] > 0).length;
                const { state, words } = paperLine(phase, timetable, opened);
                return (
                  <li key={phase.id} data-state={state || undefined}>
                    <button type="button" aria-pressed={phase.id === selectedPhase} onClick={() => pickPhase(phase.id)}>
                      <span className="vmx-scope-dot" aria-hidden="true" />
                      <span className="vmx-scope-paper">
                        <strong>{phase.label}</strong>
                        {words && <span>{words}</span>}
                      </span>
                      <span className="vmx-scope-count">{count > 0 ? `${count} วิชา` : 'ยังไม่มีชุดฝึก'}</span>
                      <span className="vmx-scope-check" aria-hidden="true">{phase.id === selectedPhase && <NavIcon name="check" size={18} />}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {notice && <p className="vmx-scope-note">{notice}</p>}
          </>
        )}
      </div>
    </div>
    </OverPage>
  );
}
