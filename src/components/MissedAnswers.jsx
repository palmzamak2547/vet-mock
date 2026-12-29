// The questions a set was lost on, beside its score on a wide screen: what was asked, what was answered, what is right.
// A tap opens the whole answer (ResultsView's openReviewAt).
import { useMemo } from 'react';
import { useEntryState } from '../hooks/useEntryState.js';
import NavIcon, { Way } from './NavIcon.jsx';
import { missedOf } from '../lib/missed.js';
import { useQuestionLanguage } from '../lib/question-language.js';
import { langOf } from '../lib/content-lang.js';
import { stripRichText } from '../lib/richtext.jsx';
import { cautionChipShown, CAUTION_CHIP_TEXT } from '../lib/caution.js';
import '../styles-missed.css';

const FIRST = 5;

export default function MissedAnswers({ questions, answers, onOpen }) {
  const [all, setAll] = useEntryState('result-missed', false);
  const { show } = useQuestionLanguage(questions);
  const missed = useMemo(() => missedOf(questions, answers, stripRichText, show), [questions, answers, show]);
  if (!missed.length) return null;
  // One hidden question is a row of its own, not a button that says so.
  const cut = !all && missed.length > FIRST + 1;
  return (
    <section className="vmx-miss" aria-labelledby="vmx-miss-title">
      <h3 id="vmx-miss-title">ข้อที่พลาด</h3>
      <ol>
        {(cut ? missed.slice(0, FIRST) : missed).map(({ at, outcome, flag, asked, yours, right }) => (
          <li key={at}>
            <button type="button" onClick={() => onOpen(at)}>
              <span className={`vmx-miss-n is-${outcome}`}>{at + 1}</span>
              <span className="vmx-miss-asked" lang={langOf(asked)}>{asked}</span>
              {outcome === 'skipped' || yours ? (
                <span className="vmx-miss-yours">
                  <NavIcon name={outcome === 'skipped' ? 'skip-forward' : 'close'} size={14} />
                  {outcome === 'skipped' ? <span>ไม่ได้ตอบ</span> : <><span className="vmx-sr-only">คุณตอบ</span> <span lang={langOf(yours)}>{yours}</span></>}
                </span>
              ) : null}
              <span className="vmx-miss-right"><NavIcon name="check" size={14} /><span className="vmx-sr-only">คำตอบที่ถูก</span> <span lang={langOf(right)}>{right}</span></span>
              {cautionChipShown(flag) ? <span className="vmx-miss-flag"><NavIcon name="flag" size={14} /><span>{CAUTION_CHIP_TEXT}</span></span> : null}
              <span className="vmx-miss-go" aria-hidden="true"><Way /></span>
            </button>
          </li>
        ))}
      </ol>
      {cut && <button type="button" className="vmx-res-more" onClick={() => setAll(true)}>{`ดูอีก ${missed.length - FIRST} ข้อ`}</button>}
    </section>
  );
}
