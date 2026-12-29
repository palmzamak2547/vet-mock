import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import QuestionComponent, { twoSided, typedChecked } from '../components/Question.jsx';
import { hasTable } from '../lib/rich-blocks.js';
import ExamClock from '../components/ExamClock.jsx';
import NavIcon, { Way } from '../components/NavIcon.jsx';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { OverlayPending } from '../components/OverlayPending.jsx';
import { isCorrect, isWritingType, isAnswered, fillFilled } from '../hooks/utils.js';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import { useBuddyCountOnQ } from '../hooks/useStudyBuddies.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { motionIsReduced } from '../lib/motion-preferences.js';
import { correctRun } from '../lib/mochi-reactions.js';
import { exitSetDialog } from '../lib/exit-set.js';
import { preloadMochiRig } from '../components/MochiLive.jsx';
import { prepareUiSound } from '../lib/ui-sound-loader.js';
import LangSwitch from '../components/LangSwitch.jsx';
import { loadEnglish, thaiNoteFor, useQuestionLanguage } from '../lib/question-language.js';
import { OverPage } from '../components/OverPage.jsx';
import { inkWaiting } from '../lib/ink-drafts.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';

// The set's map: beside the question where there is room for two columns, behind the position pill everywhere.
const loadExamMap = () => import('../components/ExamMap.jsx');
const ExamMap = lazyWithRetry(loadExamMap, (m) => ({ default: m.ExamMap }));
const ExamMapDialog = lazyWithRetry(loadExamMap, (m) => ({ default: m.ExamMapDialog }));

export default function ExamView({ currentQ, currentIdx, questions, questionDeadline, timedOutIdx, useTimer, isBookmarked, toggleBookmark, currentAnswer, answerCurrent, nextQ, prevQ, notes, setNote, jumpToQ, answers, bookmarks, user, goHome, mode, instantFeedback, onOpenWiki, sessionId = null, setUiLang }) {
  const [showNote, setShowNote] = useState(false);
  // A check on the card changes no answer, so it re-renders the live tally itself.
  const [, setTypedChecks] = useState(0);
  const [showNav, setShowNav] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  // The site has one language, and the switch on the card changes it: the screen's words and the question's
  // together (lib/question-language.js). Only what is drawn changes; answers and scores stay with currentQ.
  const { english, show, settled, lost, hold } = useQuestionLanguage(questions, currentIdx);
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
  // Each question as the map and the tally show it. A verdict is told where the card has told it: a typed item once
  // checked, a matching set once every pair is in, and a written answer never (it is graded in Review).
  const marks = questions.map((q) => {
    const answer = answers[q.id];
    const full = fillFilled(q, answer);
    const told = revealAnswer && full && !isWritingType(q) && ((q.type !== 'fill' && q.type !== 'tfc') || typedChecked(q, sessionId));
    return {
      state: full ? 'answered' : isAnswered(answer) ? 'part' : 'open',
      verdict: told ? (isCorrect(q, answer) ? 'correct' : 'wrong') : null,
      star: Boolean(bookmarks?.includes(q.id)),
    };
  });
  const told = marks.filter((m) => m.verdict);
  const rightNow = told.filter((m) => m.verdict === 'correct').length;
  // Two columns from a tablet on its side: one to read (the question, its picture and its reason) and one to tap (the
  // options and the way on). Most people tap with the right hand; the student's own choice is kept on this device.
  const wide = useMediaQuery('(min-width: 1024px)');
  const [tapLeft, setTapLeft] = useState(() => { try { return localStorage.getItem('vmx-tap-side') === 'left'; } catch { return false; } });
  const swapSides = () => {
    setTapLeft(!tapLeft);
    try { localStorage.setItem('vmx-tap-side', tapLeft ? 'right' : 'left'); } catch { /* storage blocked: it holds for this set */ }
  };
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
    const id = idle(() => { preloadMochiRig(); loadExamMap().catch(() => {}); }, { timeout: 2000 });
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
        {/* The running tally of what the map marks right or wrong. Its place is kept before the first answer, so the
            header does not grow and the card does not jump down when that answer lands. */}
        {revealAnswer && (told.length ? (
          <div className={`vmx-live-score ${rightNow / told.length >= 0.6 ? '' : 'low'}`} title="คะแนนสดของชุดนี้ (เฉพาะข้อตรวจอัตโนมัติ)">
            ✓ {rightNow}<span className="vmx-live-of">/{told.length}</span>
          </div>
        ) : <div className="vmx-live-score is-empty" aria-hidden="true">✓ 0/0</div>)}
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

      <div ref={qCardRef} tabIndex={-1} role="group" aria-labelledby="vmx-exam-position" aria-busy={hold || undefined} className={hold ? 'vmx-q-hold' : undefined}>
      <QuestionComponent
        promptRef={promptRef}
        passageSlot={passageSlot}
        currentQ={show(currentQ)}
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
        thaiNote={english && settled ? thaiNoteFor(show(currentQ), lost) : null}
        ownerId={user?.id || null}
        // The language of the question stands on the question, beside its other tools: in the header it pushed
        // the clock down to a line of its own on a phone.
        langToggle={setUiLang && (
          <LangSwitch prepare={() => loadEnglish(questions)} onChoose={setUiLang} />
        )}
        // The clock as an element: the case sheet shows it without importing it, so the clock stays in
        // this chunk and is not split into a file of its own that Home fetches when it warms this view.
        clock={useTimer && questionDeadline ? <ExamClock deadline={questionDeadline} /> : null}
        beside={wide && questions.length > 1 ? (
          <OptionalFeature><ExamMap marks={marks} currentIdx={currentIdx} onJump={jumpToQ} onSwap={swapSides} /></OptionalFeature>
        ) : null}
        wide={wide} tapLeft={tapLeft}
      />
      </div>

      {/* Previous and next, in one row at the foot of the screen (.vmx-exam-actions in styles.css), so the next question
          is one thumb away under the answer and under the explanation. On a wide screen it stands under the options, on
          the side the student taps. The exam map opens from the position pill in the header. */}
      <div className={`vmx-btn-row vmx-exam-actions${twoSided(currentQ) ? ' is-sided' : ''}${passage ? ' has-passage' : ''}${passage && hasTable(passage) ? ' is-data' : ''}${tapLeft ? ' is-tap-left' : ''}`}>
        <button className="vmx-btn vmx-btn-ghost vmx-exam-prev" onClick={prevQ} disabled={currentIdx === 0}><Way to="back" /> <span className="w">ข้อก่อนหน้า</span></button>
        {/* Between the article or the table and its question (Question.jsx draws the button here). It floated over the
            card, and hid the end of the last option. */}
        {passage && <span className="vmx-exam-jump" ref={setPassageSlot} />}
        <button
          className="vmx-btn vmx-btn-primary vmx-exam-next"
          onClick={() => { if (isLast && !practiceDone) setConfirmSubmit(true); else nextQ(); }}
        >
          {isLast ? (practiceDone ? 'ดูผลลัพธ์' : 'ส่งข้อสอบ') : 'ข้อถัดไป'} <Way />
        </button>
      </div>

      {showNav && (
        <OptionalFeature label="แผนผังข้อสอบ" onClose={() => setShowNav(false)} pending={<OverlayPending label="แผนผังข้อสอบ" />}>
          <ExamMapDialog
            marks={marks}
            currentIdx={currentIdx}
            onJump={(i) => { jumpToQ(i); setShowNav(false); }}
            onClose={() => setShowNav(false)}
          />
        </OptionalFeature>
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
        <OverPage>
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
              // Handwriting counts once it is text: ink left on its paper would go in as no answer at all.
              const ids = questions.map((q) => `${q.subject}:${q.id}`);
              const inked = inkWaiting(ids).map((id) => ids.indexOf(id) + 1).join(', ');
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
                      {`ยังไม่ได้ตอบอีก ${remaining} ข้อ ข้อที่เว้นไว้จะไม่ได้คะแนน`}
                    </p>
                  )}
                  {inked && (
                    <p role="alert" style={{ margin: '0 0 4px', color: 'var(--clr-rose-text)', fontSize: 14, fontWeight: 600, lineHeight: 1.6 }}>
                      {`ข้อ ${inked} มีลายมือที่ยังไม่ได้แปลงเป็นข้อความ`}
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
        </OverPage>
      )}
    </>
  );
}
