import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import QuestionComponent, { typedChecked } from '../components/Question.jsx';
import { hasTable } from '../lib/rich-blocks.js';
import ExamClock from '../components/ExamClock.jsx';
import NavIcon from '../components/NavIcon.jsx';
import { isCorrect, isWritingType, isAnswered, fillFilled } from '../hooks/utils.js';
import { useBuddyCountOnQ } from '../hooks/useStudyBuddies.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { motionIsReduced } from '../lib/motion-preferences.js';
import { correctRun } from '../lib/mochi-reactions.js';
import { exitSetDialog } from '../lib/exit-set.js';
import { preloadMochiRig } from '../components/MochiLive.jsx';
import { prepareUiSound } from '../lib/ui-sound-loader.js';
import { readQuestionLang, writeQuestionLang, loadQuestionTranslations, englishNoteFor } from '../lib/question-language.js';

export default function ExamView({ currentQ, currentIdx, questions, questionDeadline, timedOutIdx, useTimer, isBookmarked, toggleBookmark, currentAnswer, answerCurrent, nextQ, prevQ, notes, setNote, jumpToQ, answers, bookmarks, user, goHome, mode, instantFeedback, onOpenWiki, sessionId = null }) {
  const [showNote, setShowNote] = useState(false);
  // A check on the card changes no answer, so it re-renders the live tally itself.
  const [, setTypedChecks] = useState(0);
  const [showNav, setShowNav] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  // ภาษาของโจทย์ (ไทย/EN): ข้อที่มีฉบับแปลจึงเปลี่ยนข้อความ ข้อที่ยังไม่มี
  // คงฉบับไทยพร้อมโน้ตเงียบ ๆ · preference คงอยู่ข้ามชุด · ฉบับ EN โหลด
  // เป็น chunk แยกเฉพาะเมื่อสลับเป็น EN เสียงอ่านยังอ่านฉบับไทย
  // (คลิปอ่านออกเสียงเป็นคลังไทย) — toggle นี้สลับเฉพาะข้อความบนจอ
  const [lang, setLangState] = useState(readQuestionLang);
  const [translationsById, setTranslationsById] = useState(null); // false: asked for and lost
  const setLang = (next) => { setLangState(next); writeQuestionLang(next); };
  useEffect(() => {
    if (lang !== 'en' || translationsById) return undefined;
    let alive = true;
    const load = () => loadQuestionTranslations().then(
      (m) => { if (alive) setTranslationsById(m); },
      () => { if (alive) setTranslationsById(false); },
    );
    load();
    window.addEventListener('online', load);
    return () => { alive = false; window.removeEventListener('online', load); };
    // A file that was lost is asked for again on every question after it.
  }, [lang, translationsById, translationsById === false && currentIdx]);
  // Practice-only instant reveal: ✓/✗ + explanation right after answering.
  // Exam mode always defers feedback to the results/review flow.
  const revealAnswer = mode !== 'exam' && Boolean(instantFeedback);
  useEffect(() => {
    if (mode !== 'exam' && !useTimer) prepareUiSound();
  }, [mode, useTimer, sessionId]);
  const submitDialogRef = useModalFocus({
    active: confirmSubmit,
    onClose: () => setConfirmSubmit(false),
  });
  const isLast = currentIdx === questions.length - 1;
  // Correct answers in a row up to this question, for the verdict panel.
  const answerRun = revealAnswer ? correctRun(questions, answers, currentIdx) : 0;
  // A practice set whose every answer is already in: the last button shows
  // the result. The "ส่งข้อสอบ?" check is for a paper, or for blanks.
  const practiceDone = revealAnswer && questions.every((q) => fillFilled(q, answers[q.id]));
  const practiceDoneRef = useRef(practiceDone);
  practiceDoneRef.current = practiceDone;
  const nextQRef = useRef(nextQ);
  nextQRef.current = nextQ;
  // Mochi's reaction to the result plays on the Motion Kit rig, a small lazy
  // chunk: fetch it while the student works through the set.
  useEffect(() => {
    // Global timers: a test harness's window may not carry them.
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = idle(() => { preloadMochiRig(); }, { timeout: 2000 });
    return () => cancel(id);
  }, []);

  // Advancing a question is the single most repeated moment in the app, and it
  // used to swap with no transition at all. The card is NOT remounted to do
  // this: QuestionComponent owns passage panels, highlights and pen overlays
  // that must survive moving between two questions of the same reading
  // passage. Restarting the animation by hand keeps every bit of that state.
  const qCardRef = useRef(null);
  const promptRef = useRef(null);
  const [passageSlot, setPassageSlot] = useState(null);
  const passage = currentQ?.passage;
  const previous = useRef({ index: currentIdx, passage });
  useEffect(() => {
    const el = qCardRef.current;
    const from = previous.current;
    previous.current = { index: currentIdx, passage };
    if (!el) return;
    if (from.index !== currentIdx) {
      // Changing the question keeps the exam view mounted. Restore the reading position even with
      // motion off, and release focus from the old question's navigation.
      const samePassage = passage && passage === from.passage;
      const start = samePassage ? promptRef.current : el;
      if (!document.activeElement?.closest('[aria-modal="true"]')) {
        start?.focus({ preventScroll: true });
      }
      if (samePassage) start?.scrollIntoView({ block: 'start' });
      else window.scrollTo(0, 0);
    }
    // The new design keeps the question still; its press and progress motion carry the change.
    if (el.closest('[data-design=glass]') || motionIsReduced() || typeof el.animate !== 'function') return;
    const back = currentIdx < from.index;
    const animation = el.animate([
      { opacity: .6, transform: 'translateX(' + (back ? -8 : 8) + 'px)' },
      { opacity: 1, transform: 'translateX(0)' },
    ], { duration: 160, easing: 'ease-out' });
    return () => animation.cancel();
  }, [currentIdx, passage]);
  // Keyboard on the last Q (Space/Enter/J in App) asks to submit — surface
  // the same confirm dialog the button opens, so a keypress can't end the
  // exam without an explicit confirm.
  useEffect(() => {
    const open = () => { if (practiceDoneRef.current) nextQRef.current(); else setConfirmSubmit(true); };
    window.addEventListener('vmx-exam-submit-request', open);
    return () => window.removeEventListener('vmx-exam-submit-request', open);
  }, []);
  // Live "X buddies on this Q" count — pulls from Supabase presence
  // payload (qKey field). Hidden when 0 or no Supabase. Read straight from
  // the presence store, so this screen renders when someone enters or
  // leaves this question, not whenever any classmate moves.
  const qKey = currentQ ? `${currentQ.subject}:${currentQ.id}` : null;
  const buddiesHere = useBuddyCountOnQ(qKey, user?.id);

  // Exit-exam handler — explicit confirm so a stray tap on the X
  // doesn't lose progress. Auto-save + in-flight resume mean a refresh
  // also recovers state, but the visible escape route is what reduces
  // panic when a user mishits during a real session. Uses the app's own
  // dialog (an OS confirm mid-exam reads as a browser warning).
  const exitExam = () => {
    if (!goHome) return;
    setConfirmExit(true);
  };

  // A timed paper stands still. The mark is on the root, not found from there with :has(): that made the browser
  // style the whole page again for every node put into any page (tests/e2e/restyle-scope.spec.js).
  useLayoutEffect(() => {
    if (!useTimer) return undefined;
    document.documentElement.setAttribute('data-vmx-timed', '');
    return () => document.documentElement.removeAttribute('data-vmx-timed');
  }, [useTimer]);

  return (
    <>
      <div className="vmx-exam-top" data-long={questions.length > 99 || undefined}>
        <div className="vmx-exam-top-left">
        {goHome && (
          <button
            type="button"
            onClick={exitExam}
            title="ออกจากชุดนี้ คำตอบบันทึกไว้แล้ว"
            aria-label="ออกจากชุดนี้"
            className="vmx-btn vmx-btn-ghost vmx-btn-sm"
            style={{ padding: '4px 10px', fontSize: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            <NavIcon name="close" size={16} />
            <span className="vmx-exam-exit-word">ออก</span>
          </button>
        )}
        </div>
        {/* The position pill is also the way into the exam map: one control
            for "where am I" and "take me somewhere else", which is what a
            student reaches for the pill to find out. Plain "ข้อ", not CASE. */}
        {(() => {
          const Pill = jumpToQ ? 'button' : 'div';
          const pillProps = jumpToQ
            ? { type: 'button', onClick: () => setShowNav(true), title: 'ดูแผนผังข้อสอบทั้งหมด', 'aria-label': `ข้อ ${currentIdx + 1} จาก ${questions.length}, เปิดแผนผังข้อสอบ` }
            : {};
          return (
        <Pill className={`vmx-progress${jumpToQ ? ' is-opener' : ''}`} {...pillProps}>
          <span className="vmx-progress-case" aria-hidden="true">ข้อ</span>
          <strong style={{ minWidth: `${String(questions.length).length}ch` }}>{currentIdx + 1}</strong> / {questions.length}
          {jumpToQ && <span className="vmx-progress-map" aria-hidden="true"><NavIcon name="grid2x2" size={13} /></span>}
        </Pill>
          );
        })()}
        <div className="vmx-exam-top-right">
        {revealAnswer && (() => {
          // Running tally over auto-gradable answered questions — the
          // motivational "✓ n/m" chip. Writing types self-grade in Review,
          // so they stay out of the count entirely. A typed item (fill, tfc)
          // counts once checked: before that the tally would say whether the
          // text being typed is right.
          const graded = questions.filter((q) => !isWritingType(q) && isAnswered(answers[q.id])
            && ((q.type !== 'fill' && q.type !== 'tfc') || typedChecked(q, sessionId)));
          // Its place is kept before the first answer, so the header does not grow and the
          // card does not jump down when that answer lands.
          if (!graded.length) return <div className="vmx-live-score is-empty" aria-hidden="true">✓ 0/0</div>;
          const ok = graded.filter((q) => isCorrect(q, answers[q.id])).length;
          return (
            <div className={`vmx-live-score ${ok / graded.length >= 0.6 ? '' : 'low'}`} title="คะแนนสดของชุดนี้ (เฉพาะข้อตรวจอัตโนมัติ)">
              ✓ {ok}<span className="vmx-live-of">/{graded.length}</span>
            </div>
          );
        })()}
        {/* Last, so it keeps the right edge on every question, with a score beside it or none. */}
        {useTimer && (
          <ExamClock announce deadline={questionDeadline} writing={currentQ?.type === 'essay' || currentQ?.type === 'short'} />
        )}
        </div>
      </div>
      <div className="vmx-progress-bar">
        <div
          className="vmx-progress-fill"
          role="progressbar"
          aria-label="ความคืบหน้าของชุดข้อสอบ"
          aria-valuemin={1}
          aria-valuemax={questions.length}
          aria-valuenow={currentIdx + 1}
          style={{ '--p': (currentIdx + 1) / questions.length }}
        />
      </div>
      <div id="vmx-exam-position" className="vmx-sr-only" role="status" aria-live="polite">ข้อ {currentIdx + 1} จาก {questions.length}</div>
      {timedOutIdx != null && timedOutIdx === currentIdx - 1 && (
        // The previous question's own clock moved the set on: say so, or the
        // jump reads as a glitch.
        <div className="vmx-exam-timeout-note" role="status">
          หมดเวลาข้อ {timedOutIdx + 1} แล้ว จึงไปข้อถัดไปให้
        </div>
      )}

      {buddiesHere > 0 && (
        <div style={{
          marginTop: 8, padding: '4px 12px', borderRadius: 999,
          background: 'rgba(74, 107, 74, 0.10)', border: '1px solid var(--clr-sage)',
          fontSize: 14,
          color: 'var(--clr-sage-text)',
          display: 'inline-flex', alignItems: 'center', gap: 6,
        }}>
          <NavIcon name="users" size={14} /> {buddiesHere} คนกำลังทำข้อนี้
        </div>
      )}

      <div ref={qCardRef} tabIndex={-1} role="group" aria-labelledby="vmx-exam-position">
      <QuestionComponent
        promptRef={promptRef}
        passageSlot={passageSlot}
        currentQ={currentQ}
        currentAnswer={currentAnswer}
        answerCurrent={answerCurrent}
        isBookmarked={isBookmarked}
        toggleBookmark={toggleBookmark}
        note={notes[currentQ.id]}
        onNoteChange={(val) => setNote(currentQ.id, val)}
        showNote={showNote}
        setShowNote={setShowNote}
        revealAnswer={revealAnswer}
        onTypedCheck={() => setTypedChecks((n) => n + 1)}
        sessionId={sessionId}
        timed={Boolean(useTimer)}
        answerRun={answerRun}
        onOpenWiki={revealAnswer ? onOpenWiki : undefined}
        english={lang === 'en' && translationsById ? (translationsById[String(currentQ.id)] ?? null) : null}
        englishNote={lang === 'en' ? englishNoteFor(questions, currentIdx, translationsById) : null}
        ownerId={user?.id || null}
        // The language of the question stands on the question, beside its other tools: in the header it pushed
        // the clock down to a line of its own on a phone.
        langToggle={(
          <div className="vmx-lang-toggle" role="group" aria-label="ภาษาของโจทย์และตัวเลือก">
            <button type="button" className={`vmx-lang-btn${lang === 'th' ? ' is-on' : ''}`} aria-pressed={lang === 'th'} onClick={() => setLang('th')}>ไทย</button>
            <button type="button" className={`vmx-lang-btn${lang === 'en' ? ' is-on' : ''}`} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
          </div>
        )}
        // The clock as an element: the case sheet shows it without importing it, so the clock stays in
        // this chunk and is not split into a file of its own that Home fetches when it warms this view.
        clock={useTimer && questionDeadline ? <ExamClock deadline={questionDeadline} /> : null}
      />
      </div>

      {/* Previous and next, in one row. A phone keeps this row at the bottom
          of the screen (.vmx-exam-actions in styles.css) so the next question
          is always one thumb away, under the answer or under the explanation.
          The exam map opens from the position pill in the header. */}
      <div className={`vmx-btn-row vmx-exam-actions${passage ? ' has-passage' : ''}${passage && hasTable(passage) ? ' is-data' : ''}`}>
        <button className="vmx-btn vmx-btn-ghost vmx-exam-prev" onClick={prevQ} disabled={currentIdx === 0}><span aria-hidden="true">←</span> <span className="w">ข้อก่อนหน้า</span></button>
        {/* Between the article or the table and its question (Question.jsx draws the button here). It floated over the
            card, and hid the end of the last option. */}
        {passage && <span className="vmx-exam-jump" ref={setPassageSlot} />}
        <button
          className="vmx-btn vmx-btn-primary vmx-exam-next"
          onClick={() => { if (isLast && !practiceDone) setConfirmSubmit(true); else nextQ(); }}
        >
          {isLast ? (practiceDone ? 'ดูผลลัพธ์ →' : 'ส่งข้อสอบ →') : 'ข้อถัดไป →'}
        </button>
      </div>

      {showNav && jumpToQ && (
        <NavGrid
          questions={questions}
          answers={answers}
          bookmarks={bookmarks}
          currentIdx={currentIdx}
          onJump={(i) => { jumpToQ(i); setShowNav(false); }}
          onClose={() => setShowNav(false)}
        />
      )}

      {/* Leaving parks the current set. App.goHome resets only the active
          runtime and deliberately preserves vmx-inflight-exam until it is
          completed, explicitly discarded, or expires. */}
      <ConfirmDialog
        open={confirmExit}
        {...exitSetDialog({ questions, answers, timed: useTimer })}
        onConfirm={() => { setConfirmExit(false); goHome(); }}
        onCancel={() => setConfirmExit(false)}
      />

      {confirmSubmit && (
        <div className="vmx-modal-overlay" onClick={() => setConfirmSubmit(false)}>
          <div
            ref={submitDialogRef}
            className="vmx-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 420 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="vmx-submit-title"
            tabIndex={-1}
            data-vmx-modal="true"
          >
            {(() => {
              // Answered means answered in full: a fill-in item with a blank still
              // empty is named on its own line, not counted as done.
              const answered = questions.filter((q) => fillFilled(q, answers[q.id])).length;
              const partFilled = questions.filter((q) => isAnswered(answers[q.id]) && !fillFilled(q, answers[q.id])).length;
              const remaining = questions.length - answered - partFilled;
              return (
                <>
                  <h2 id="vmx-submit-title" style={{ margin: '0 0 8px' }}>ส่งข้อสอบ?</h2>
                  <p style={{ margin: '0 0 6px', color: 'var(--clr-ink-soft)', fontSize: 14, lineHeight: 1.6 }}>
                    ตอบแล้ว {answered} จาก {questions.length} ข้อ
                  </p>
                  {partFilled > 0 && (
                    <p role="alert" style={{ margin: '0 0 4px', color: 'var(--clr-rose-text)', fontSize: 14, fontWeight: 600, lineHeight: 1.6 }}>
                      มี {partFilled} ข้อที่ยังเติมไม่ครบทุกช่อง
                    </p>
                  )}
                  {remaining > 0 && (
                    <p role="alert" style={{ margin: '0 0 4px', color: 'var(--clr-rose-text)', fontSize: 14, fontWeight: 600, lineHeight: 1.6 }}>
                      ยังไม่ได้ตอบอีก {remaining} ข้อ — ถ้าส่งตอนนี้ ข้อที่เว้นจะไม่ได้คะแนน
                    </p>
                  )}
                  {/* Submit stays first: the dialog's focus lands on the first button, and the order is the one students know. */}
                  <div className="vmx-confirm-actions">
                    <button
                      type="button"
                      className="vmx-btn vmx-btn-primary"
                      onClick={() => { setConfirmSubmit(false); nextQ(); }}
                      // It takes focus as it opens: a key still held from the press that
                      // opened the dialog repeats onto it and must not submit the paper.
                      onKeyDown={(e) => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); }}
                      autoFocus
                    >
                      ส่งข้อสอบ
                    </button>
                    <button
                      type="button"
                      className="vmx-btn vmx-btn-ghost"
                      onClick={() => setConfirmSubmit(false)}
                    >
                      กลับไปตรวจ
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
}

function NavGrid({ questions, answers, bookmarks, currentIdx, onJump, onClose }) {
  const answered = questions.filter((q) => fillFilled(q, answers[q.id])).length;
  const remaining = questions.length - answered;
  const dialogRef = useModalFocus({ onClose });

  return (
    <div className="vmx-modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="vmx-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 720 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vmx-nav-grid-title"
        tabIndex={-1}
        data-vmx-modal="true"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 id="vmx-nav-grid-title" style={{ margin: 0, fontSize: 18 }}>แผนผังข้อสอบ (EXAM MAP)</h2>
            <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 2 }}>
              เลือกข้อที่ต้องการตรวจคำตอบหรือทำต่อ
            </div>
          </div>
          <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontVariantNumeric: 'tabular-nums' }}>
            ตอบแล้ว <strong className="vmx-exam-map-count">{answered}</strong>/{questions.length}, เหลือ {remaining}
          </div>
        </div>

        <div
          className="vmx-nav-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))',
            gap: 8,
            maxHeight: '60vh',
            overflowY: 'auto',
            padding: 4,
          }}
        >
          {questions.map((q, i) => {
            const answeredHere = fillFilled(q, answers[q.id]);
            // Typed into, with a blank still empty: neither done nor untouched.
            const partHere = !answeredHere && isAnswered(answers[q.id]);
            const isBookmarked = bookmarks?.includes(q.id);
            const isCurrent = i === currentIdx;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => onJump(i)}
                title={`ข้อ ${i + 1}${answeredHere ? ', ตอบแล้ว' : partHere ? ', เติมไม่ครบ' : ''}${isBookmarked ? ', ★' : ''}`}
                aria-label={`ข้อ ${i + 1}${isCurrent ? ', ข้อปัจจุบัน' : ''}${answeredHere ? ', ตอบแล้ว' : partHere ? ', เติมไม่ครบ' : ', ยังไม่ตอบ'}`}
                data-state={answeredHere ? 'answered' : partHere ? 'part' : 'open'}
                style={{
                  all: 'unset',
                  cursor: 'pointer',
                  textAlign: 'center',
                  padding: '10px 4px',
                  borderRadius: 8,
                  fontFamily: 'var(--vmx-mono)',
                  fontSize: 13,
                  fontWeight: isCurrent ? 700 : 500,
                  position: 'relative',
                  background: isCurrent
                    ? 'var(--clr-ink)'
                    : answeredHere
                      ? 'var(--clr-sage-soft)'
                      : 'var(--clr-surface-2)',
                  color: isCurrent ? 'var(--clr-surface)' : 'var(--clr-ink)',
                  border: isCurrent ? '2px solid var(--clr-ink)' : partHere ? '2px dashed var(--clr-part)' : '1px solid var(--clr-border)',
                  transition: 'transform 0.1s',
                  minHeight: 44,
                }}
                onMouseEnter={(e) => { if (!isCurrent) e.currentTarget.style.transform = 'translateY(-1px)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = ''; }}
              >
                {i + 1}
                {isBookmarked && (
                  <span style={{ position: 'absolute', top: 1, right: 4, fontSize: 9, color: isCurrent ? 'var(--clr-surface)' : 'var(--clr-gold-text)' }}>★</span>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 12, display: 'flex', gap: 12, fontSize: 14, color: 'var(--clr-ink-soft)', flexWrap: 'wrap' }}>
          <span><span style={{ display: 'inline-block', width: 12, height: 12, background: 'var(--clr-ink)', borderRadius: 3, verticalAlign: 'middle', marginRight: 4 }} /> ข้อปัจจุบัน</span>
          <span><span style={{ display: 'inline-block', width: 12, height: 12, background: 'var(--clr-sage-soft)', borderRadius: 3, verticalAlign: 'middle', marginRight: 4 }} /> ตอบแล้ว</span>
          <span><span style={{ display: 'inline-block', width: 12, height: 12, background: 'var(--clr-surface-2)', borderRadius: 3, border: '1px solid var(--clr-border)', verticalAlign: 'middle', marginRight: 4 }} /> ยังไม่ตอบ</span>
          {questions.some((q) => isAnswered(answers[q.id]) && !fillFilled(q, answers[q.id])) && (
            <span><span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, border: '2px dashed var(--clr-part)', verticalAlign: 'middle', marginRight: 4, boxSizing: 'border-box' }} /> เติมไม่ครบ</span>
          )}
          <span>★ Bookmark</span>
        </div>

        <div className="vmx-btn-row" style={{ marginTop: 16 }}>
          <button type="button" className="vmx-btn vmx-btn-ghost" onClick={onClose}>ปิด</button>
        </div>
      </div>
    </div>
  );
}
