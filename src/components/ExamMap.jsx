import { memo, useEffect, useRef } from 'react';
import NavIcon from './NavIcon.jsx';
import CloseButton from './CloseButton.jsx';
import { OverPage } from './OverPage.jsx';
import { useModalFocus } from '../hooks/useModalFocus.js';
import '../styles-exam-map.css';

// The set as an answer sheet, ten to a row on a wide screen and five on a phone: which questions are answered, which were right, and the way to any of
// them. On a wide screen it stands beside the question (ExamMap); on a phone the position pill opens it (ExamMapDialog).
// `marks`, one per question: { state: 'answered' | 'part' | 'open', verdict: 'correct' | 'wrong' | null, star }.
// The colours and signs are those of the result's own sheet (SetSeen.jsx).
const SAID = { answered: 'ตอบแล้ว', part: 'เติมไม่ครบ', open: 'ยังไม่ตอบ' };
const VERDICT = { correct: { icon: 'check', word: 'ถูก' }, wrong: { icon: 'close', word: 'ผิด' } };

const Cell = memo(function Cell({ n, state, verdict, star, now }) {
  const told = VERDICT[verdict];
  return (
    <button
      type="button"
      className={`vmx-res-cell is-${now ? 'now' : verdict || state}`}
      data-n={n}
      data-state={state}
      aria-current={now ? 'step' : undefined}
      aria-label={`ข้อ ${n}${now ? ', ข้อปัจจุบัน' : ''}, ${told ? told.word : SAID[state]}${star ? ', บันทึกไว้' : ''}`}
    >
      {told && <NavIcon name={told.icon} size={14} />}
      <span>{n}</span>
      {star && <span className="star"><NavIcon name="star" size={12} filled /></span>}
    </button>
  );
});

function Cells({ marks, currentIdx, onJump, className }) {
  const box = useRef(null);
  // The question the student is on stands in the middle, however long the set. Beside the question the map scrolls its
  // own box and the page stays where it is; in the dialog the sheet scrolls.
  useEffect(() => {
    const cell = box.current?.children[currentIdx];
    if (!cell) return;
    if (box.current.closest('.vmx-modal')) cell.scrollIntoView({ block: 'center' });
    else box.current.scrollTop = cell.offsetTop - (box.current.clientHeight - cell.offsetHeight) / 2;
  }, [currentIdx]);
  return (
    // One listener for all: a press redraws the set, and five hundred cells with a handler each would all be drawn again.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div ref={box} className={`vmx-set-map ${className}`} onClick={(e) => { const n = Number(e.target.closest('[data-n]')?.dataset.n); if (n) onJump(n - 1); }}>
      {marks.map((mark, i) => <Cell key={i} n={i + 1} {...mark} now={i === currentIdx} />)}
    </div>
  );
}

const answeredOf = (marks) => `ตอบแล้ว ${marks.filter((m) => m.state === 'answered').length} จาก ${marks.length} ข้อ`;
const PartKey = () => <span><i className="is-part" /> เติมไม่ครบ</span>;

export function ExamMap({ marks, currentIdx, onJump, onSwap }) {
  return (
    <nav aria-label="แผนผังข้อสอบ">
      <div className="vmx-set-head">
        <p className="vmx-set-count">{answeredOf(marks)}</p>
        <button type="button" className="vmx-set-swap" onClick={onSwap} title="ย้ายตัวเลือกและปุ่มข้อถัดไปไปอีกฝั่ง ตามมือที่ถนัด">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4 3 8l4 4M3 8h17M17 12l4 4-4 4M21 16H4" /></svg>
          สลับฝั่ง
        </button>
      </div>
      <Cells marks={marks} currentIdx={currentIdx} onJump={onJump} className="is-beside" />
      {marks.some((m) => m.state === 'part') && <div className="vmx-nav-key"><PartKey /></div>}
    </nav>
  );
}

export function ExamMapDialog({ marks, currentIdx, onJump, onClose }) {
  const dialogRef = useModalFocus({ onClose });
  const has = (test) => marks.some(test);
  return (
    <OverPage>
    <div className="vmx-modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="vmx-modal has-head"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 480 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vmx-nav-grid-title"
        tabIndex={-1}
        data-vmx-modal="true"
      >
        <div className="vmx-modal-head">
          <div style={{ flex: 1 }}>
            <h2 id="vmx-nav-grid-title" style={{ margin: 0, fontSize: 18 }}>แผนผังข้อสอบ</h2>
            <p className="vmx-set-count">{answeredOf(marks)}</p>
          </div>
          <CloseButton onClick={onClose} />
        </div>
        <div className="vmx-modal-body">
          <Cells marks={marks} currentIdx={currentIdx} onJump={onJump} className="vmx-nav-grid" />
          <div className="vmx-nav-key">
            <span><i className="is-now" /> ข้อปัจจุบัน</span>
            {has((m) => m.state === 'answered' && !m.verdict) && <span><i className="is-answered" /> ตอบแล้ว</span>}
            <span><i /> ยังไม่ตอบ</span>
            {has((m) => m.state === 'part') && <PartKey />}
            {has((m) => m.star) && <span><NavIcon name="star" size={14} filled /> บันทึกไว้</span>}
          </div>
        </div>
      </div>
    </div>
    </OverPage>
  );
}
