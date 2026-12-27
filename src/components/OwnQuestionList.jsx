// The student's own questions, course by course. A row is the question itself and opens it; a course is one tap from
// practice. While questions are being picked, the same rows are what is picked.
import { useMemo } from 'react';
import CourseMark from './CourseMark.jsx';
import NavIcon, { CloseButton, Way } from './NavIcon.jsx';
import { OverPage } from './OverPage.jsx';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { useEntryMap } from '../hooks/useEntryState.js';
import { subjectShelves } from '../lib/subject-shelves.js';
import { truncateThai } from '../lib/thai-text.js';
import { PAPER_FORMS } from './QuestionPaper.jsx';

export const TYPE_NAME = { mcq: 'ปรนัย', tf: 'ถูก-ผิด', fill: 'เติมคำ', match: 'จับคู่', short: 'ตอบสั้น', essay: 'อัตนัย' };

// Line icons this page alone uses, drawn as NavIcon.jsx draws its own; that file is in the first download of every page.
const LINES = {
  add: 'M12 5v14M5 12h14',
  bring: 'M12 4v10M8 10l4 4 4-4M5 19.5h14',
  take: 'M12 14.5v-10M8 8l4-4 4 4M5 19.5h14',
  print: 'M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z',
  pick: 'M6 4.5h12A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5ZM8.5 12l2.5 2.5 4.5-5',
  tag: 'M4 4.5h7l9 9-6.5 6.5-9.5-9.5zM8.2 8.2h.01',
  move: 'M4 18.5V6h5.5l2 2H20v10.5zM9 13.3h6M12.8 11l2.4 2.3-2.4 2.3',
};
function Line({ name, size = 22 }) {
  if (!LINES[name]) return <NavIcon name={name} size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={LINES[name]} />
    </svg>
  );
}

/** A tool of this page: its icon over one word, `name` for the whole of what it does. A `file` tool opens a file. */
export function Tool({ icon, label, name, file, ...rest }) {
  const face = <><Line name={icon} />{label}</>;
  if (file) return <label className="vmx-own-tool" title={name}>{face}<input type="file" accept=".json" className="vmx-sr-only" aria-label={name} onChange={file} /></label>;
  return <button type="button" className="vmx-own-tool" aria-label={name} title={name} {...rest}>{face}</button>;
}

/** Questions of a course on the page before "ดูอีก". */
const FIRST = 12;

export function ownCourses(questions, nameOf) {
  const byCourse = new Map();
  for (const q of questions) {
    if (!byCourse.has(q.subject)) byCourse.set(q.subject, { id: q.subject, name: nameOf(q.subject), items: [] });
    byCourse.get(q.subject).items.push(q);
  }
  return [...byCourse.values()];
}

function Row({ q, picking, picked, onPick, onOpen, isNew }) {
  const words = (
    <span className="vmx-own-words">
      <span className="vmx-own-text" lang="th">{truncateThai(q.q, 160)}</span>
      <span className="vmx-own-meta">
        <span>{TYPE_NAME[q.type] || q.type}</span>
        {q.image && <NavIcon name="image" size={16} />}
        {(q.tags || []).map((tag) => <span key={tag} className="vmx-own-tag" translate="no">#{tag}</span>)}
      </span>
    </span>
  );
  if (!picking) return <button type="button" className={`vmx-own-q${isNew ? ' is-new' : ''}`} onClick={() => onOpen(q)}>{words}<Way /></button>;
  return (
    <label className={`vmx-own-q${picked ? ' is-picked' : ''}`}>
      <input type="checkbox" checked={picked} onChange={(e) => onPick(q.id, e.nativeEvent.shiftKey)} />
      {words}
    </label>
  );
}

export default function OwnQuestionList({ courses, picking, picked, onPick, onPickCourse, onOpen, onPractice, added, listRef }) {
  const [whole, setWhole] = useEntryMap('own');
  return (
    <div ref={listRef} className={`vmx-own-list${picking ? ' is-picking' : ''}`}>
      {courses.map(({ id, name, items }) => {
        const shown = whole.get(id) || items.slice(FIRST).some((q) => q.id === added) ? items : items.slice(0, FIRST);
        const all = picking && items.every((q) => picked.has(q.id));
        return (
          <section key={id} className="vmx-own-course" aria-labelledby={`own-${id}`}>
            <div className="vmx-own-head">
              <CourseMark subjectId={id} />
              <div>
                <h2 id={`own-${id}`}>{name}</h2>
                <p>{items.length} ข้อ</p>
              </div>
              {picking
                ? <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => onPickCourse(items, !all)}>{all ? 'ไม่เลือกวิชานี้' : 'เลือกทั้งวิชา'}</button>
                : courses.length > 1 && <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => onPractice(items)}><NavIcon name="play" size={16} />ฝึก</button>}
            </div>
            <div className="vmx-own-rows">
              {shown.map((q) => <Row key={q.id} q={q} picking={picking} picked={picked.has(q.id)} onPick={onPick} onOpen={onOpen} isNew={q.id === added} />)}
            </div>
            {shown.length < items.length && (
              <button type="button" className="vmx-btn vmx-btn-ghost vmx-own-more" onClick={() => setWhole(id, true)}>ดูอีก {items.length - shown.length} ข้อ</button>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** What can be done with the picked questions, above the bottom bar for as long as questions are being picked. */
export function PickBar({ count, onClose, actions }) {
  return (
    <OverPage>
      <div className="vmx-own-bar" role="group" aria-label="ข้อที่เลือก">
        <div className="vmx-own-bar-top">
          <strong role="status">{count ? `เลือกแล้ว ${count} ข้อ` : 'แตะข้อที่ต้องการ'}</strong>
          <small>กด Shift ค้างไว้เพื่อเลือกเป็นช่วง</small>
          <CloseButton onClick={onClose} label="เลิกเลือก" />
        </div>
        <div className="vmx-own-tools">
          {actions.map((action) => <Tool key={action.label} disabled={!count} {...action} />)}
        </div>
      </div>
    </OverPage>
  );
}

function Sheet({ title, onClose, children }) {
  const ref = useModalFocus({ onClose });
  return (
    <OverPage>
      <div className="vmx-modal-overlay vmx-sheet-overlay" onClick={onClose}>
        <div ref={ref} className="vmx-modal vmx-send-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} data-vmx-modal="true" onClick={(e) => e.stopPropagation()}>
          <div className="vmx-share-head"><h2>{title}</h2><CloseButton onClick={onClose} /></div>
          {children}
        </div>
      </div>
    </OverPage>
  );
}

export function PaperSheet({ count, form, onForm, onPrint, onClose }) {
  return (
    <Sheet title={`พิมพ์ ${count} ข้อ`} onClose={onClose}>
      <div className="vmx-own-forms" role="radiogroup" aria-label="รูปแบบข้อสอบ">
        {PAPER_FORMS.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={form === f.id} className="vmx-own-form" onClick={() => onForm(f.id)}>
            <PaperIcon form={f.id} />{f.label}
          </button>
        ))}
      </div>
      <button type="button" className="vmx-btn vmx-btn-primary" onClick={onPrint}>พิมพ์</button>
      <p className="vmx-send-lead">อยากได้เป็นไฟล์ เลือกบันทึกเป็น PDF ในหน้าพิมพ์</p>
    </Sheet>
  );
}

/** The sheet of paper each form gives: questions alone, answers on the last lines, answers under each question. */
function PaperIcon({ form }) {
  return (
    <svg viewBox="0 0 48 60" width="48" height="60" aria-hidden="true">
      <rect x="1" y="1" width="46" height="58" rx="4" className="is-paper" />
      {[10, 26, 42].map((y, i) => (
        <g key={y}>
          <path d={`M8 ${y}h32M8 ${y + 5}h${22 - i * 4}`} />
          {form === 'reasons' && <path d={`M8 ${y + 10}h26`} className="is-key" />}
        </g>
      ))}
      {form === 'key' && <path d="M8 54h32" className="is-key" />}
    </svg>
  );
}

export function CourseSheet({ count, selectedYear, onChoose, onClose }) {
  const shelves = useMemo(() => subjectShelves(selectedYear), [selectedYear]);
  return (
    <Sheet title={`ย้าย ${count} ข้อไปวิชา`} onClose={onClose}>
      <div className="vmx-own-shelves">
        {shelves.map((shelf) => (
          <section key={shelf.year}>
            <h3>{shelf.label}</h3>
            <div className="vmx-own-rows">
              {shelf.items.map((s) => (
                <button key={s.id} type="button" className="vmx-own-q" onClick={() => onChoose(s.id)}><CourseMark subjectId={s.id} size={36} /><span className="vmx-own-words">{s.name}</span></button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
