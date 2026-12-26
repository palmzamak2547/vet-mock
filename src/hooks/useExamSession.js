// ============================================================
// useExamSession — exam runtime state + timer + navigation
// ============================================================
// Pulled out of App.jsx 2026-05-27 to slim the monolith. Owns the
// FIVE pieces of exam-runtime state and the keyboard-free navigation
// callbacks. App.jsx still owns startExam/finishExam (they touch
// many other concerns: streak, XP, quests, Supabase save, year
// resolution) but they now call session.startNewSession() /
// session.resetSession() instead of mutating raw setters.
//
// What this hook owns:
//   • State:    questions · currentIdx · answers · questionDeadline · examStartTime
//   • Derived:  currentQ · currentAnswer
//   • Actions:  answerCurrent · nextQ · prevQ · jumpToQ · replayQuestions
//   • Lifecycle helpers (called BY App.jsx, not internal):
//                startNewSession(picked, firstTime)
//                primeFromSaved(saved)
//                resetSession()
//   • Effects:  shadow-start clock + timer tick
//
// What stays in App.jsx (intentional — these are NOT exam runtime):
//   • mode/subject/topic/practiceMode (navigation state)
//   • numQuestions/useTimer/timePerQ/questionCategory (config — read
//     by startExam, lives outside session)
//   • bookmarks/notes/history/srCards/streakData (user data, persist
//     independently of any single exam session)
//   • startExam — builds the pool; calls session.startNewSession at end
//   • finishExam — writes history/XP/quests/Supabase; reads session
//                  state via the same closure pattern as before
//   • Keyboard handlers (App-level UI; call session actions via closure)
//
// Circular-dep solution: finishExam reads session.* but session.tick
// effect needs to call finishExam when timer runs out on the last Q.
// Solved with a ref: App.jsx stashes finishExam in a ref and passes
// `() => finishExamRef.current?.()` as the `onFinish` callback. The
// hook never imports finishExam directly.
// ============================================================

import { useState, useCallback, useEffect, useRef } from 'react';
import { timeForQuestion, isWritingType, isAnswered } from './utils.js';
import { confirmDialog } from '../lib/dialog.js';
import { inflightExamKey, isOwnedExam } from '../lib/exam-recovery.js';
import { dropInk, inkWaiting } from '../lib/ink-drafts.js';
import { secondsUntilDeadline, examNow } from '../lib/exam-clock.js';
import { resumedDeadline, unsavedResult } from '../lib/app-flow.js';
import { createQuestionTiming, newStudySessionId, validSessionId } from '../lib/study-events.js';
import { playUiSound } from '../lib/ui-sound-loader.js';

// The shortest time between two moves of the set (see the move hold below).
const MOVE_FLOOR_MS = 120;
// The longest a move holds the next one when no frame has released it: a safety value a
// render never reaches. A handler left over from the previous question is refused by
// position instead (nextQ, prevQ), so this limit no longer has to be short.
const MOVE_HOLD_MAX_MS = 1000;

/**
 * @param {object} params
 * @param {string} params.view             — current app view (gates timer)
 * @param {boolean} params.useTimer        — timer enabled (from config)
 * @param {number} params.timePerQ         — base seconds per Q (from config)
 * @param {boolean} [params.instantFeedback] — show a choice verdict on answer
 * @param {boolean} params.sessionBudget   — one clock for the whole set
 *                                            instead of a per-question one.
 *                                            Exam mode passes true: an exam
 *                                            hall gives you an hour for the
 *                                            paper, not a minute per question
 *                                            that refills every time you look
 *                                            back. Practice passes false,
 *                                            where a per-question pace is the
 *                                            point of the drill.
 * @param {() => void} params.onFinish     — called when timer expires on
 *                                            the LAST question OR when
 *                                            nextQ is called on the last
 *                                            question. App.jsx wraps its
 *                                            real finishExam via ref.
 */
export function useExamSession({ view, useTimer, timePerQ, onFinish, ownerId = null, sessionBudget = false, instantFeedback = false }) {
  // ── State (with localStorage hydration for in-flight resume) ────────
  const [initialSaved] = useState(null);
  const [sessionId, setSessionId] = useState(() => validSessionId(initialSaved?.sessionId) ? initialSaved.sessionId : newStudySessionId());
  const [sessionOwner, setSessionOwner] = useState(ownerId);
  const [scope, setScope] = useState(null);
  const [completedAt, setCompletedAt] = useState(null);
  // The question whose own clock ran out and moved the set on, so the exam can say so.
  const [timedOutIdx, setTimedOutIdx] = useState(null);
  const timingRef = useRef(null);
  if (!timingRef.current) timingRef.current = createQuestionTiming(initialSaved?.questionTimes);
  const getQuestionTimes = useCallback(() => timingRef.current.snapshot(), []);
  const [questions, setQuestions] = useState(() => initialSaved?.questions || []);
  const [answers, setAnswers] = useState(() => initialSaved?.answers || {});
  const [currentIdx, setCurrentIdx] = useState(() => (
    Number.isInteger(initialSaved?.currentIdx)
      && initialSaved.currentIdx >= 0 && initialSaved.currentIdx < initialSaved.questions.length
      ? initialSaved.currentIdx : 0
  ));
  // The clock is a deadline, not a count of seconds left. The countdown a
  // student watches ticks inside ExamClock; this hook only needs to know
  // whether the deadline has passed, so App renders once when time is up
  // rather than once a second. It starts true, as a clock of 0 did: nothing
  // is timed until a set primes it.
  const [timeUp, setTimeUp] = useState(true);
  const [questionDeadline, setQuestionDeadline] = useState(null);
  const [examStartTime, setExamStartTime] = useState(null);
  const setTimeLeft = useCallback((seconds) => {
    const duration = Math.max(0, Number(seconds) || 0);
    setQuestionDeadline(examNow() + duration * 1000);
    setTimeUp(duration <= 0);
  }, []);
  // Whether THIS session runs on one clock for the whole set. Held in a ref,
  // not read from the prop, so a session that started under the per-question
  // clock finishes under it: a student mid-exam when a new version deploys
  // must not have the rules changed underneath them.
  const sessionClockRef = useRef(sessionBudget);
  /** Total budget for a set: the same per-question allowances, added up. */
  const budgetFor = useCallback((qs, perQ = timePerQ) => (
    (qs || []).reduce((total, q) => total + timeForQuestion(q, perQ), 0)
  ), [timePerQ]);
  const positionRef = useRef(null);
  positionRef.current = { questions, currentIdx, view };

  // One move at a time. A double tap on ข้อถัดไป took the set from question 1
  // to question 3: the second tap landed on the next button of a question the
  // student never saw. A move is held from the tap until the frame after the
  // one that paints the question it shows, so a second tap, key press, swipe
  // or map jump in that window is refused. Held only for a move that changes
  // the question, so nothing is left holding it. A painted frame is not yet a
  // question seen: the next key pressed twice by the test runner landed after
  // the paint and still skipped one. So a second move also waits until
  // MOVE_FLOOR_MS have passed since the first, less than the quickest reaction
  // to a new question (about 150 to 200 ms), so moving on deliberately, however
  // fast, is never refused.
  const moveHeldRef = useRef(false);
  const lastMoveAtRef = useRef(-Infinity);
  const moveClock = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());
  // The frames release the hold when the question changes. A handler from the
  // previous question (the second tap of a double tap that waited behind a slow
  // render, or a stale handler after the clock moved the set on) is refused by
  // position in nextQ and prevQ, whatever the time: the 250 ms lapse used to let
  // it through on a phone whose render took longer than that. The hold still
  // lapses after MOVE_HOLD_MAX_MS, so a hold no frame released never sticks.
  const moveRefused = () => {
    const since = moveClock() - lastMoveAtRef.current;
    return since < MOVE_FLOOR_MS || (moveHeldRef.current && since < MOVE_HOLD_MAX_MS);
  };
  // An answer given on the question now on screen since the last move: that question was seen, so
  // the press that asks for the next one goes through even inside the hold (nextQ only; a step back
  // or a map jump still waits for it).
  const answeredSinceMoveRef = useRef(false);
  const holdMove = () => {
    moveHeldRef.current = true;
    lastMoveAtRef.current = moveClock();
    answeredSinceMoveRef.current = false;
  };
  const takeMove = (seen = false) => {
    if (!seen && moveRefused()) return false;
    holdMove();
    return true;
  };
  // A handler made for another question than the one now on screen.
  const staleHandler = (idx) => positionRef.current?.currentIdx !== idx;
  useEffect(() => {
    if (!moveHeldRef.current) return undefined;
    if (typeof requestAnimationFrame !== 'function') { moveHeldRef.current = false; return undefined; }
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => { moveHeldRef.current = false; }); });
    // No release here: the cleanup runs on the very move that took the hold,
    // before this effect sees it. A later move re-arms the release.
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [currentIdx]);

  const timedQuestionId = view === 'exam' ? questions[currentIdx]?.id : null;
  useEffect(() => {
    const timer = timingRef.current;
    timer.enter(timedQuestionId, document.visibilityState !== 'hidden');
    const onVisibility = () => timer.visibility(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => { timer.stop(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [timedQuestionId, sessionId]);

  // ── Shadow-start clock ──────────────────────────────────────────────
  // When entering view='exam' via a share-link (?qset=) the normal
  // startExam() never ran, so the deadline + examStartTime stay at their
  // defaults. Without this priming effect, the deadline watch below would
  // immediately see time up and auto-fire onFinish on single-Q quizzes.
  useEffect(() => {
    if (view !== 'exam') return;
    if (questions.length === 0) return;
    if (examStartTime !== null) return;
    setSessionOwner(ownerId);
    setExamStartTime(Date.now());
    sessionClockRef.current = sessionBudget;
    setTimeLeft(sessionBudget ? budgetFor(questions) : timeForQuestion(questions[currentIdx], timePerQ));
  }, [view, questions, currentIdx, timePerQ, examStartTime, ownerId, sessionBudget, budgetFor]);

  // ── Deadline watch ──────────────────────────────────────────────────
  // Reconciles with wall time. On time-up: advance to next Q
  // (with its own per-Q time budget) or fire onFinish if on the last Q.
  useEffect(() => {
    if (view !== 'exam' || !useTimer) return;
    // Guard against 0-length question set — happens when a shared
    // ?qset= URL references Q ids that no longer exist in QB.
    if (questions.length === 0) return;
    // Don't auto-tick until the shadow-start effect above has primed
    // the clock. Otherwise the very first render sees the unprimed clock
    // as time up and immediately fires onFinish on single-Q exams.
    if (examStartTime === null) return;
    if (timeUp) {
      // One clock for the set: time up ends the paper wherever they are, the
      // same as an invigilator calling time. The per-question clock instead
      // carries them to the next question with a fresh budget.
      if (sessionClockRef.current) { onFinish?.(); return; }
      if (currentIdx < questions.length - 1) {
        const next = questions[currentIdx + 1];
        setTimedOutIdx(currentIdx);
        // The clock's own move holds the next one too: a tap already on its way
        // to ข้อถัดไป would otherwise land on the new question unseen.
        holdMove();
        setCurrentIdx((i) => i + 1);
        setTimeLeft(timeForQuestion(next, timePerQ));
      } else onFinish?.();
      return;
    }
    // Watch the deadline without touching state until it passes. The check
    // reads the wall clock at least once a second, and at once when the tab
    // comes back or the page is restored from the back-forward cache, the
    // same cadence as the per-second tick it replaces. That cadence is the
    // point: one timeout armed for the deadline runs on the clock that stands
    // still while a device sleeps, and would end the paper minutes late.
    let t = null;
    const check = () => {
      clearTimeout(t);
      if (secondsUntilDeadline(questionDeadline) <= 0) { setTimeUp(true); return; }
      t = setTimeout(check, Math.min(1000, questionDeadline - examNow()));
    };
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onFinish stable via ref pattern in caller
  }, [timeUp, questionDeadline, view, useTimer, currentIdx, questions, timePerQ, examStartTime]);

  // ── Navigation callbacks ────────────────────────────────────────────
  // Read through a ref, so the handler keeps its identity from one answer to the next.
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const answerCurrent = useCallback((val) => {
    const picking = questions[currentIdx];
    setAnswers((p) => ({ ...p, [picking.id]: val }));
    // An answer on the question now on screen shows it was seen: the hold (and its floor)
    // is for a second press that lands before that, so a student who answers and presses
    // ข้อถัดไป at once moves on (see answeredSinceMoveRef). A handler left from another
    // question answers nothing new.
    if (!staleHandler(currentIdx)) {
      answeredSinceMoveRef.current = true;
      if (view === 'exam') {
        const previousAnswer = answersRef.current[picking?.id];
        const type = picking?.type;
        const choice = (type === 'mcq' || type === 'tf') && val !== previousAnswer;
        const tfcChoice = type === 'tfc' && val?.[0] !== previousAnswer?.[0];
        const pair = type === 'match' && val && Object.keys(val).some((key) => val[key] && val[key] !== previousAnswer?.[key]);
        if (choice || tfcChoice || pair) {
          answersRef.current = { ...answersRef.current, [picking.id]: val };
          playUiSound('select');
        }
        if (choice && instantFeedback && !sessionBudget && !isAnswered(previousAnswer) && isAnswered(val)) {
          playUiSound(val === picking.answer ? 'correct' : 'wrong');
        }
      }
    }
  }, [questions, currentIdx, view, instantFeedback, sessionBudget]);

  const nextQ = useCallback(async () => {
    const cur = questions[currentIdx];
    const isLast = currentIdx === questions.length - 1;
    // A handler from the question before this one (see staleHandler) moves nothing.
    if (staleHandler(currentIdx)) return;
    // The hold is for moves between questions only. On the last question this
    // call is the submit dialog's confirm, often within the floor of the key
    // press that opened it; refusing it would close the dialog unsubmitted.
    const seen = answeredSinceMoveRef.current;
    if (!isLast && !seen && moveRefused()) return;
    // Confirm before skipping a blank short/essay — these take real
    // effort so accidental "Next →" clicks shouldn't lose them. Not on the
    // last question: the only way here is ExamView's submit dialog, which
    // already counts the blanks, so asking again would make a student who
    // just pressed ส่งข้อสอบ confirm the same thing twice.
    if (cur && !isLast && isWritingType(cur)) {
      const ua = answers[cur.id];
      const isBlank = !ua || (typeof ua === 'string' && !ua.trim());
      if (isBlank) {
        // Async on purpose: nothing reads nextQ's return value, so the
        // advance simply happens a microtask later once they answer.
        const go = await confirmDialog({
          ...(inkWaiting([`${cur.subject}:${cur.id}`]).length
            ? { title: 'ลายมือยังไม่ได้แปลงเป็นข้อความ', body: 'ลายมือเก็บไว้ที่ข้อนี้ กลับมาแปลงทีหลังได้ คะแนนคิดจากข้อความเท่านั้น' }
            : { title: 'ยังไม่ได้เขียนคำตอบ', body: 'ข้ามไปก่อนได้ กลับมาเขียนทีหลังได้จากแผนผังข้อสอบ' }),
          confirmLabel: 'ข้ามไปข้อถัดไป',
        });
        if (!go) return;
        // The timer or navigation may have moved on while the dialog was open.
        const live = positionRef.current;
        if (live.view !== 'exam' || live.questions !== questions || live.currentIdx !== currentIdx) return;
      }
    }
    if (currentIdx < questions.length - 1) {
      if (!takeMove(seen)) return;
      const next = questions[currentIdx + 1];
      // The "หมดเวลา" note is for the clock's own move only, never a tap.
      setTimedOutIdx(null);
      setCurrentIdx(currentIdx + 1);
      // One clock for the set keeps running across the move; refilling it here
      // is what let a student hold the paper open indefinitely by stepping
      // back and forth.
      if (!sessionClockRef.current) setTimeLeft(timeForQuestion(next, timePerQ));
    } else onFinish?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onFinish stable via ref
  }, [currentIdx, questions, timePerQ, answers]);

  const prevQ = useCallback(() => {
    // Use timeForQuestion so jumping back to an essay restores its
    // 25-min budget instead of shrinking it to the MCQ default.
    if (staleHandler(currentIdx)) return;
    if (currentIdx > 0) {
      if (!takeMove()) return;
      const prev = questions[currentIdx - 1];
      setTimedOutIdx(null);
      setCurrentIdx(currentIdx - 1);
      if (!sessionClockRef.current) setTimeLeft(timeForQuestion(prev, timePerQ));
    }
  }, [currentIdx, questions, timePerQ]);

  const jumpToQ = useCallback((idx) => {
    if (idx >= 0 && idx < questions.length) {
      if (idx === positionRef.current?.currentIdx || !takeMove()) return;
      setTimedOutIdx(null);
      setCurrentIdx(idx);
      if (!sessionClockRef.current) setTimeLeft(timeForQuestion(questions[idx], timePerQ));
    }
  }, [questions, timePerQ]);

  // Replay an arbitrary slice of questions as a fresh exam round.
  // Used by ResultsView "redo wrong" — passes the wrong-only subset
  // back into the session without going through startExam's pool
  // assembly. Mirrors the post-startExam state shape (answers={},
  // idx=0, timer cleared). Caller (App.jsx replayQuestions) handles
  // view transition + disabling useTimer for the redo round.
  const replayQuestions = useCallback((qs, scope = null) => {
    if (!Array.isArray(qs) || qs.length === 0) return;
    timingRef.current.reset();
    setSessionOwner(ownerId);
    setScope(scope);
    setCompletedAt(null);
    setSessionId(newStudySessionId());
    // Same hygiene as resetSession — drop in-flight marker so reload
    // behaves predictably during the replay round. Not when that marker is
    // a submitted set whose result never reached the local store: it is the
    // only copy of that result, and App's guard (protectUnsavedResult) is
    // what decides whether it may go. Once the student has agreed, the new
    // round's autosave replaces it on its own.
    try {
      const key = inflightExamKey(ownerId);
      const stored = JSON.parse(window.localStorage?.getItem(key) || 'null');
      if (!unsavedResult(stored)) window.localStorage?.removeItem(key);
    } catch {}
    setQuestions(qs);
    setAnswers({});
    setCurrentIdx(0);
    setTimedOutIdx(null);
    setExamStartTime(Date.now());
    // A replay round is not a timed paper — the caller turns the timer off.
    sessionClockRef.current = false;
    setTimeLeft(0);
  }, [ownerId]);

  // ── Lifecycle helpers (App.jsx calls these from startExam/goHome) ───

  /** Called by App.startExam after the pool is built + picked. */
  // `opts.sessionBudget` names the clock explicitly. The prop is derived from
  // App's `mode` STATE, and a Panic session started from the exam-mode config
  // screen (setMode('quick') then startExam in one handler) rendered with the
  // old mode still in this closure: 25 questions on one paper clock, saved
  // as per-question.
  const startNewSession = useCallback((picked, firstTime, opts = {}) => {
    timingRef.current.reset();
    setSessionOwner(ownerId);
    setScope(opts.scope ?? null);
    setCompletedAt(null);
    setSessionId(newStudySessionId());
    setQuestions(picked);
    setAnswers({});
    dropInk();
    setCurrentIdx(0);
    setTimedOutIdx(null);
    // firstTime is the caller's per-question allowance. Under one clock the
    // set gets every question's allowance at once, so the total time on offer
    // is unchanged — only the freedom to spend it where it is needed.
    const oneClock = typeof opts.sessionBudget === 'boolean' ? opts.sessionBudget : sessionBudget;
    sessionClockRef.current = oneClock;
    // opts.timePerQ is the allowance the caller started with. App stores it as the setting in
    // the same handler, so this closure still holds the setting from the render before: the
    // exam rung at 60 seconds a question got half its time under a 30-second setting.
    const perQ = Number.isFinite(opts.timePerQ) ? opts.timePerQ : timePerQ;
    // A launcher that knows its paper's length names it (a predicted paper's 90 minutes): no whole
    // number of seconds a question adds 70 questions and 2 written ones up to it (89:56 or 91:12).
    const paper = Number.isFinite(opts.budget) && opts.budget > 0 ? opts.budget : budgetFor(picked, perQ);
    setTimeLeft(oneClock && firstTime > 0 ? paper : firstTime);
    setExamStartTime(Date.now());
  }, [ownerId, sessionBudget, budgetFor, timePerQ]);

  /** Called by App.resumePendingExam to rehydrate from localStorage. */
  const primeFromSaved = useCallback((saved, scope = null) => {
    if (!isOwnedExam(saved, ownerId)) return false;
    if (!Array.isArray(saved?.questions) || !saved.questions.length) return false;
    if (saved.questions.some((q) => !q || q.id == null || typeof q.q !== 'string')) return false;
    setSessionOwner(ownerId);
    setScope(scope);
    setCompletedAt(saved.submitted && Number.isFinite(saved.submittedAt) ? saved.submittedAt : null);
    timingRef.current.reset(saved.questionTimes);
    setSessionId(validSessionId(saved.sessionId) ? saved.sessionId : newStudySessionId());
    const index = Number.isInteger(saved.currentIdx) && saved.currentIdx >= 0
      && saved.currentIdx < saved.questions.length ? saved.currentIdx : 0;
    setQuestions(saved.questions);
    setAnswers(saved.answers || {});
    setCurrentIdx(index);
    setTimedOutIdx(null);
    setExamStartTime(Number.isFinite(saved.examStartTime) ? saved.examStartTime : Date.now());
    // A saved exam carries the clock it was started under. Records written
    // before the session clock existed have no `clock` field, and those resume
    // per-question: their deadline IS a per-question one, and treating it as a
    // whole-paper deadline would end someone's exam the moment they reopened it.
    sessionClockRef.current = saved.clock === 'session';
    // The clock stood still while the set was parked. A wall-clock deadline
    // ran on through it, so an exam paper left for an hour was submitted, with
    // every blank marked, the moment ทำต่อ opened it; the exit dialog had
    // promised the student would come back to the same question.
    const deadline = resumedDeadline(saved, examNow());
    if (deadline !== null) {
      setQuestionDeadline(deadline);
      setTimeUp(secondsUntilDeadline(deadline) <= 0);
    } else if (sessionClockRef.current) {
      setTimeLeft(budgetFor(saved.questions, saved.timePerQ ?? timePerQ));
    } else {
      setTimeLeft(timeForQuestion(saved.questions[index], saved.timePerQ ?? timePerQ));
    }
    return true;
  }, [setTimeLeft, timePerQ, ownerId, budgetFor]);

  /** Called by App.goHome / App.dismissPendingExam to clear runtime state. */
  const resetSession = useCallback(() => {
    timingRef.current.reset();
    setSessionOwner(ownerId);
    setScope(null);
    setCompletedAt(null);
    setSessionId(newStudySessionId());
    setQuestions([]);
    setAnswers({});
    setCurrentIdx(0);
    setTimedOutIdx(null);
    setExamStartTime(null);
    setTimeLeft(0);
  }, [ownerId]);

  // ── Derived ─────────────────────────────────────────────────────────
  const currentQ = questions[currentIdx];
  const currentAnswer = currentQ ? answers[currentQ.id] : null;

  return {
    // State
    questions, setQuestions,
    answers, setAnswers,
    currentIdx, setCurrentIdx,
    setTimeLeft,
    // What the clock on screen counts down to (ExamClock).
    questionDeadline, timedOutIdx,
    examStartTime, setExamStartTime,
    sessionId, getQuestionTimes, sessionOwner, completedAt, scope,
    // Derived
    currentQ, currentAnswer,
    // Actions
    answerCurrent, nextQ, prevQ, jumpToQ, replayQuestions,
    // Lifecycle helpers
    startNewSession, primeFromSaved, resetSession,
    // Which clock this session is actually on, for the in-flight record.
    clockKind: () => (sessionClockRef.current ? 'session' : 'per-question'),
  };
}
