// ============================================================
// ExamClock — the countdown on a timed set
// ============================================================
// It ticks on its own, so a second passing re-renders these few characters
// and nothing else. The session hook watches the same deadline and ends or
// advances the set when it passes; it no longer holds the seconds in App
// state, which re-rendered the app, ExamView and the question card once a
// second while a student was typing an essay.
//
// What it shows is always the deadline minus the wall clock, read at render,
// so a new deadline (the next question on a per-question clock) shows its
// full allowance at once, and a tab that was throttled, hidden or restored
// from the back-forward cache shows the right time the moment it is looked
// at. The tick lands when the shown second changes, not a second after the
// clock was mounted.
// ============================================================

import { useEffect, useReducer } from 'react';
import { fmtTime } from '../hooks/utils.js';
import { secondsUntilDeadline, examNow, clockWarning } from '../lib/exam-clock.js';

// A screen reader hears the clock only when it is told. The warning tint
// (`warn`) is the one moment the countdown changes what a student should do,
// so it is also said once, through a polite live region. Its words stay the
// same for the whole warning, so a ticking second never repeats it; a new
// question's clock starts quiet and warns again. Only the clock in the exam
// header announces (`announce`): the case sheet shows a second copy of the
// same deadline, and two live regions would say everything twice.
export default function ExamClock({ deadline, writing = false, announce = false }) {
  const [, tick] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    let timer = null;
    const arm = () => {
      clearTimeout(timer);
      const left = deadline - examNow();
      // Seconds are shown rounded up, so 0:59 holds from 59.000 s down to
      // 58.001 s and the next change is `left % 1000` ms away.
      if (left > 0) timer = setTimeout(update, left % 1000 || 1000);
    };
    const update = () => { tick(); arm(); };
    arm();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pageshow', update);
    };
  }, [deadline]);

  const timeLeft = secondsUntilDeadline(deadline);
  const warning = clockWarning(timeLeft, writing);
  const warn = timeLeft === 0 || Boolean(warning);
  const clock = (
    <div className={`vmx-timer ${warn ? 'warn' : ''}`}>
      {fmtTime(timeLeft)}
    </div>
  );
  if (!announce) return clock;
  return (
    <>
      {clock}
      <span className="vmx-sr-only" role="status">{warning}</span>
    </>
  );
}
