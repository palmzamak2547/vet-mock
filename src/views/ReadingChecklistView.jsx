import Mochi from '../components/Mochi.jsx';
import { topicLecturerLabel } from '../lib/lecturer-name.js';
import LecturerNames from '../components/LecturerNames.jsx';
import { useEffect, useRef } from 'react';
import '../styles-pages.css';
import { readEntry, useEntryMap, writeEntry } from '../hooks/useEntryState.js';
import { fireConfetti } from '../lib/confetti.js';
// ============================================================
// ReadingChecklistView — รายการอ่าน (study progress checklist)
// ============================================================
// Per request from user "pppppvet86" — เชื่อกับ pain point ของ COM
// ที่มี 14+ คาบ ลืมว่าอ่านไปถึงไหน
//
// Data shape (state owned by App.jsx): canonical subject/topic keys with a
// legacy bare-topic fallback handled by study-progress.js.
// ============================================================

import { SUBJECTS_BY_YEAR } from '../data/curriculum.js';
import { hasNoteTopic } from '../data/notes-registry.generated.js';
import NavIcon from '../components/NavIcon.jsx';
import { isTopicRead, setTopicRead, topicProgressKey } from '../lib/study-progress.js';
import { scopeForPhase, topicOnPaper, EXAM_SCOPE_LABEL } from '../lib/exam-scope.js';
import { alertDialog, confirmDialog } from '../lib/dialog.js';
import { EMPTY_ART } from '../data/art.js';
import EmptyState from '../components/EmptyState.jsx';

export default function ReadingChecklistView({
  selectedYear = 4,
  selectedPhase = null,
  readingChecklist = {},
  setReadingChecklist,
  setSubject,
  setTopic,
  setView,
}) {
  // Follow both the term and the paper. The shared resolver also knows a
  // subject's scope and its timetable; a missing topic field is not the same
  // as unknown scope. Unknown and cross-semester topics remain reachable.
  // This is a projection only: all saved marks survive a scope change.
  const paperScope = scopeForPhase(selectedPhase);
  const semester = Number(/^([12])-(?:mid|final)$/.exec(selectedPhase)?.[1]) || null;
  const subjects = (SUBJECTS_BY_YEAR[selectedYear] || [])
    .filter((s) => !semester || s.semester == null || s.semester === 0 || s.semester === semester)
    .map((s) => ({ ...s, topics: Array.isArray(s.topics) ? s.topics.filter((t) => !t.hidden
      && topicOnPaper(s.id, t.id, selectedPhase)) : [] }))
    .filter((s) => s.topics.length > 0);

  // The celebration below watches a derived count, which also moves when the
  // cloud pull lands, when another tab ticks a topic, or when the tab regains
  // focus. Only a tick made HERE should be celebrated, so the writers raise
  // this flag and the effect consumes it.
  const tickedHere = useRef(false);

  const toggle = (subjectId, topicId) => {
    tickedHere.current = true;
    const saved = setReadingChecklist((prev) => setTopicRead(prev, subjectId, topicId));
    if (saved?.accepted === false) {
      tickedHere.current = false;
      void alertDialog('บันทึกรายการอ่านไม่สำเร็จ โปรดลองใหม่');
    }
  };

  const setSubjectAll = async (subj, value) => {
    // Clearing a course throws away ticks made over weeks, and the button stands where the one that adds them stood.
    if (!value && !(await confirmDialog({ title: `ล้างรายการที่ติ๊กไว้ของ ${subj.name}?`, body: `${subj.topics.length} หัวข้อจะกลับเป็นยังไม่อ่าน`, confirmLabel: 'ล้าง', tone: 'danger' }))) return;
    tickedHere.current = true;
    const saved = setReadingChecklist((prev) => {
      let next = prev;
      const completedAt = Date.now();
      // subj.topics is already filtered (no hidden topics) — safe to iterate
      subj.topics.forEach((t) => {
        next = setTopicRead(next, subj.id, t.id, value, completedAt);
      });
      return next;
    });
    if (saved?.accepted === false) {
      tickedHere.current = false;
      void alertDialog('บันทึกรายการอ่านไม่สำเร็จ โปรดลองใหม่');
    }
  };

  // One course stands open: the one ticked last, so a student who comes back is where they stopped. Which one that is
  // is settled when the list appears, and again when the year or the paper changes: a tick must never fold the list
  // under the finger, nor while they are away in a topic's notes, so the choice is kept with the history entry.
  const scope = `${selectedYear}|${selectedPhase || ''}`;
  const open = useRef(null);
  if (!open.current) open.current = readEntry('readingOpen') || { scope: null, id: null };
  if (open.current.scope !== scope) open.current = { scope, id: courseToOpen(subjects, readingChecklist) };
  useEffect(() => { writeEntry('readingOpen', open.current); }, [scope]);
  // What the student opened or shut by hand stays so when they come back from a topic's notes.
  const [byHand, putByHand] = useEntryMap('readingCourses');

  // Overall stats (counts visible topics only — hidden already filtered above)
  const totalTopics = subjects.reduce((acc, s) => acc + s.topics.length, 0);
  const totalDone = subjects.reduce((acc, s) => acc + s.topics.filter((t) => isTopicRead(readingChecklist, s.id, t.id)).length, 0);
  const overallPct = totalTopics > 0 ? Math.round((totalDone / totalTopics) * 100) : 0;
  const previous = useRef({ year: selectedYear, phase: selectedPhase, done: totalDone });
  useEffect(() => {
    if (tickedHere.current && previous.current.year === selectedYear
      && previous.current.phase === selectedPhase && totalDone > previous.current.done) {
      fireConfetti({ count: 32, preset: 'chapter' });
    }
    tickedHere.current = false;
    previous.current = { year: selectedYear, phase: selectedPhase, done: totalDone };
  }, [selectedYear, selectedPhase, totalDone]);

  return (
    <>
      <div className="vmx-hero">
        <Mochi state="read" size={44} slot="page-intro" className="vmx-hero-mochi" />
        <h1>รายการ<em>อ่าน</em></h1>
        <p>ติ๊กหัวข้อที่อ่านจบ แล้วดูว่าเหลืออีกเท่าไร</p>
        {paperScope && (
          <p style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 4 }}>
            ไม่รวมเนื้อหา{paperScope === 'midterm' ? 'ปลายภาค' : 'กลางภาค'}{semester ? ` และวิชาเทอม ${semester === 1 ? 2 : 1}` : ''} ยังแสดงหัวข้อที่ไม่ระบุช่วงสอบ ที่ติ๊กไว้ในอีกช่วงยังอยู่ครบ สลับช่วงสอบที่หน้าแรกแล้วกลับมาดูได้
          </p>
        )}
      </div>

      {totalTopics > 0 && (
        <div className="vmx-rlist-sum">
          <p>{`อ่านแล้ว ${totalDone} จาก ${totalTopics} หัวข้อ`}</p>
          <ProgressBar pct={overallPct} />
        </div>
      )}

      {totalTopics > 0 && (
        <ul className="vmx-rows vmx-rlist">
          {subjects.map((subj) => {
            const total = subj.topics.length;
            const done = subj.topics.filter((t) => isTopicRead(readingChecklist, subj.id, t.id)).length;
            const allDone = done === total;
            const isOpen = byHand.get(subj.id) ?? open.current.id === subj.id;
            return (
              <li key={subj.id} data-subject={subj.id}>
                <details open={isOpen} onToggle={(e) => { if (e.currentTarget.open !== isOpen) putByHand(subj.id, e.currentTarget.open); }}>
                  <summary>
                    <Ring done={done} total={total} />
                    <span className="vmx-rlist-name">
                      <strong>{subj.name}</strong>
                      <span>{allDone ? `อ่านครบ ${total} หัวข้อ` : `${done}/${total} หัวข้อ`}</span>
                    </span>
                    <span className="vmx-turn" aria-hidden="true" />
                  </summary>
                  <ul className="vmx-rlist-topics">
                    {subj.topics.map((t) => {
                      const checked = isTopicRead(readingChecklist, subj.id, t.id);
                      // "TBD" is a placeholder in the data, not a person: no line at all.
                      const lecturer = topicLecturerLabel(subj.id, t.lecturer);
                      return (
                        <li key={t.id}>
                          <button type="button" className="vmx-rlist-tick" aria-pressed={checked} onClick={() => toggle(subj.id, t.id)} aria-label={`อ่านแล้ว ${t.label}`}>
                            <span className="vmx-rlist-box" aria-hidden="true"><NavIcon name="check" size={16} /></span>
                            <span className="vmx-rlist-topic">{t.label}{lecturer && <span><LecturerNames name={lecturer.name} /></span>}</span>
                          </button>
                          {/* Straight to the notes of this topic, when it has any. */}
                          {hasNoteTopic(subj.id, t.id) && (
                            <button type="button" className="vmx-rlist-note" onClick={() => { setSubject(subj.id); setTopic?.(t.id); setView('notes'); }} aria-label={`เปิดสรุป ${t.label}`} title="เปิดสรุปหัวข้อนี้">
                              <NavIcon name="wiki" size={20} />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <div className="vmx-rlist-all">
                    <button type="button" onClick={() => setSubjectAll(subj, !allDone)}>{allDone ? 'ล้างที่ติ๊กไว้ทั้งวิชา' : 'ติ๊กว่าอ่านแล้วทั้งวิชา'}</button>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}

      {totalTopics === 0 && (
        <EmptyState art={EMPTY_ART.reading} title="ยังไม่มีรายการหัวข้อให้ติ๊ก" body={paperScope
            ? `วิชาในปีนี้ยังไม่มีหัวข้อของ${EXAM_SCOPE_LABEL[paperScope]}ให้ติ๊ก สลับช่วงสอบที่หน้าแรกหรือเลือกปีอื่นดูได้`
            : "วิชาในปีนี้ยังไม่มีรายการให้ติ๊ก เลือกปีอื่นดูได้จากหน้าแรก"} />
      )}
    </>
  );
}

/** The course whose topic was ticked last and still has some to read, or the first with some to read. */
export function courseToOpen(subjects, checklist) {
  const left = subjects.filter((s) => s.topics.some((t) => !isTopicRead(checklist, s.id, t.id)));
  const last = (s) => Math.max(0, ...s.topics.map((t) => Number(checklist?.[topicProgressKey(s.id, t.id)]) || 0));
  return left.reduce((best, s) => (last(s) > last(best) ? s : best), left[0])?.id ?? null;
}

function ProgressBar({ pct }) {
  return <div className="vmx-rlist-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>;
}

const ROUND = 2 * Math.PI * 14;
/** How much of a course is read, as a ring: whole when it is done. The words beside it say the number. */
function Ring({ done, total }) {
  return (
    <svg className="vmx-rlist-ring" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="14" stroke="color-mix(in srgb, var(--clr-ink) 14%, transparent)" />
      {done > 0 && <circle cx="16" cy="16" r="14" stroke="var(--clr-sage)" strokeLinecap="round" transform="rotate(-90 16 16)" strokeDasharray={`${(done / total) * ROUND} ${ROUND}`} />}
      {done === total && <path d="m11 16.5 3.5 3.5 6.5-7.5" fill="none" stroke="var(--clr-sage-text)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
