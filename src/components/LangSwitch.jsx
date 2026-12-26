import { useEffect, useRef, useState } from 'react';
import { prepareEnglish, useShownLang } from '../lib/ui-lang.js';

// ============================================================
// LangSwitch: ไทย | EN on a question
// ============================================================
// One press turns the whole site: the words of the screen, the question, its
// options and its explanation. English is a download the first time, so the
// button shows the choice at once and waits; then everything changes together,
// not the buttons first and the question a second later.
// ============================================================

const DICTIONARY_MS = 12_000;
const QUESTIONS_MS = 3_000;
const within = (promise, ms, late) => Promise.race([promise, new Promise((done) => { setTimeout(done, ms, late); })]);

/**
 * @param {object} p
 * @param {(lang: 'th' | 'en') => void} p.onChoose keeps the choice; the site changes with it
 * @param {() => Promise<unknown>} [p.prepare] what else this screen needs in English (its questions)
 */
export default function LangSwitch({ onChoose, prepare }) {
  const shown = useShownLang();
  const [to, setTo] = useState(null); // chosen and still on its way
  const [failed, setFailed] = useState(false);
  const turn = useRef(0);
  useEffect(() => { if (to === shown) setTo(null); }, [to, shown]);
  useEffect(() => () => { turn.current += 1; }, []);

  const choose = async (next) => {
    if (next === (to || shown)) return;
    const mine = (turn.current += 1);
    setFailed(false);
    setTo(next);
    if (next === 'en') {
      const questions = within(Promise.resolve(prepare?.()), QUESTIONS_MS);
      const ready = await within(prepareEnglish(), DICTIONARY_MS, false);
      if (ready) await questions;
      if (turn.current !== mine) return;
      if (!ready) { setTo(null); setFailed(true); return; }
    }
    onChoose(next);
  };
  const on = to || shown;
  // One target that turns over, both words always in sight: two buttons of 44 px do not fit beside the five
  // tools of a phone's card, and the one left over did not say which language was on.
  return (
    <>
      <button
        type="button" role="switch" aria-checked={on === 'en'} aria-label="ภาษาอังกฤษ"
        className="vmx-lang-switch" data-on={on} data-busy={to && to !== shown ? '' : undefined}
        onClick={() => choose(on === 'en' ? 'th' : 'en')}
      >
        <span className="vmx-lang-pill" aria-hidden="true"><span lang="th">ไทย</span><span lang="en">EN</span></span>
      </button>
      {failed && <p className="vmx-lang-failed" role="status">โหลดภาษาอังกฤษไม่สำเร็จ ลองใหม่เมื่อมีสัญญาณ</p>}
    </>
  );
}
