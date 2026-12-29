// ============================================================
// TodaysQModal — single-Q daily challenge modal
// ============================================================
//
// Opens from the HomeView "🌟 ข้อวันนี้" chip. Renders ONE MCQ in a
// compact modal: stem → 4 options → answer reveal → done. Records
// the answer (correct or not) so the chip flips to ✓ once done.
//
// We deliberately don't route through the full exam flow because:
//   • Daily Q = quick habit loop (10 sec), not 50-Q grind
//   • No timer pressure, no streak penalty for wrong answer
//   • Single modal = less context switching, easier to do in waiting rooms
// ============================================================

import { useRef, useState } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from './OptionalFeature.jsx';
import { RichText } from '../lib/richtext.jsx';
import RichBlocks, { StemText } from './RichBlocks.jsx';
import { isCorrect } from '../hooks/utils.js';
import { getShuffledOptions } from '../lib/option-shuffle.js';
import { recordTodaysQAnswer } from '../lib/daily-q.js';
import { SUBJECTS } from '../data/curriculum.js';
import { buildShareUrl } from '../lib/share-link.js';
import { copyText } from '../lib/clipboard.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { wholeExplain, wholeStem } from '../lib/rich-blocks.js';
import { useQuestionLanguage } from '../lib/question-language.js';
import { useReadAloud, ListenButton } from './ReadAloudListen.jsx';
import { OverPage } from './OverPage.jsx';

// Lazy-load the share card — it pulls a 1080×1920 canvas helper and
// isn't needed until the user actually picks an answer + taps share.
// Keeps the daily-Q modal opening fast on slow networks.
const DailyQShareCard = lazyWithRetry(() => import('./DailyQShareCard.jsx'));

export default function TodaysQModal({ q: bankQ, dateStr, onClose, onDone }) {
  // The day's question in the language on screen; the pick is checked and kept by the same source index.
  const { show } = useQuestionLanguage([bankQ]);
  const q = bankQ && show(bankQ);
  const [picked, setPicked] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [todayResult, setTodayResult] = useState(null);
  const [challengeHint, setChallengeHint] = useState('');
  const dialogRef = useModalFocus({ active: Boolean(q), onClose });
  // Read-aloud: the question with its options in the order shown, and the
  // เฉลย once it shows. The bar is drawn inside this dialog, and while it is
  // up the dialog stops above it (styles-listen.css).
  const readPrefix = `daily:${q?.subject || ''}:${q?.id ?? ''}:`;
  const voice = useReadAloud(readPrefix, { hostRef: dialogRef });
  const stemRef = useRef(null);
  const explainRef = useRef(null);

  if (!q) return null;
  const correctIdx = q.answer;
  const subjectMeta = SUBJECTS.find((s) => s.id === q.subject);
  // The exam screen's order, so the author's key position does not show
  // through the letter. Picks and the reveal stay on source indices.
  const { displayOptions, displayToOriginal } = getShuffledOptions(q);
  const readJob = (what) => ({
    id: `${readPrefix}${what}`,
    what,
    title: what === 'q' ? 'อ่านคำถาม' : 'อ่านเหตุผล',
    album: subjectMeta?.name || '',
    subject: q.subject,
    stem: wholeStem(q),
    options: displayOptions.map(String),
    explain: wholeExplain(q),
    container: (kind, option = -1) => (kind === 'stem'
      ? (what === 'q' ? stemRef.current : (wholeExplain(q) === q.explain ? explainRef.current : null))
      : dialogRef.current?.querySelectorAll('.vmx-options .vmx-option')[option] || null),
  });

  function pickAnswer(idx) {
    if (revealed) return;
    setPicked(idx);
    const wasCorrect = isCorrect(q, idx);
    setRevealed(true);
    setTodayResult(wasCorrect ? 'correct' : 'wrong');
    recordTodaysQAnswer({
      qSubject: q.subject,
      qId: q.id,
      choice: idx,
      correct: wasCorrect,
      // The day this question was shown for: when the modal stays open past
      // midnight, the moment of answering is already the next day.
      dateStr,
    });
    onDone?.(wasCorrect);
  }

  return (
    <OverPage>
    <div className="vmx-modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className={`vmx-modal${voice.readingId ? ' vmx-modal-reading' : ''}`}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 580 }}
        tabIndex={-1}
        data-vmx-modal="true"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vmx-todays-q-title"
      >
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)' }}>
            ข้อวันนี้, {subjectMeta?.name || q.subject}
          </div>
          <h2 id="vmx-todays-q-title" style={{ margin: '4px 0 0', fontSize: 20 }}>1 ข้อ ใน 1 วัน</h2>
          <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--clr-ink-soft)' }}>
            ลอง 1 ข้อ — ถูกผิดไม่นับเข้า history หลัก, แค่สร้าง habit
          </p>
        </div>

        <div className="vmx-read-row" style={{ marginTop: 16, fontSize: 15, lineHeight: 1.6 }}>
          <div ref={stemRef} className={`vmx-read-grow${voice.readingId === `${readPrefix}q` ? ' is-reading' : ''}`}>
            <StemText text={wholeStem(q)} ask={(content) => <div className="vmx-qstem-ask">{content}</div>} whole={(content) => content} />
          </div>
          <ListenButton what="q" on={voice.readingId === `${readPrefix}q`} onClick={() => voice.speak(readJob('q'))} onPointerDown={voice.preload} />
        </div>
        {voice.note && <p className="vmx-tts-note" role="status">{voice.note.text}</p>}

        <div className="vmx-options" style={{ marginTop: 12 }}>
          {displayOptions.map((opt, row) => {
            const i = displayToOriginal[row];
            const isCorrectAnswer = i === correctIdx;
            const isPicked = picked === i;
            let bg = '';
            let border = '';
            if (revealed) {
              if (isCorrectAnswer) {
                bg = 'rgba(74, 107, 74, 0.15)';
                border = '2px solid var(--clr-right)';
              } else if (isPicked) {
                bg = 'rgba(192, 57, 43, 0.10)';
                border = '2px solid var(--clr-rose, #c0392b)';
              }
            }
            return (
              <button
                key={row}
                className="vmx-option"
                onClick={() => pickAnswer(i)}
                disabled={revealed}
                style={{ background: bg || undefined, border: border || undefined }}
              >
                <div className="vmx-option-letter">{String.fromCharCode(65 + row)}</div>
                <div className="vmx-option-text">
                  <RichText text={opt} />
                </div>
                {revealed && isCorrectAnswer && <span style={{ marginLeft: 'auto', color: 'var(--clr-right-text)', fontWeight: 700 }}>✓</span>}
                {revealed && isPicked && !isCorrectAnswer && <span style={{ marginLeft: 'auto', color: 'var(--clr-rose-text, #c0392b)' }}>✗</span>}
              </button>
            );
          })}
        </div>

        {revealed && q.explain && (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'rgba(74, 107, 74, 0.06)', border: '1px solid var(--clr-right)', fontSize: 14, lineHeight: 1.6 }}>
            <div className="vmx-read-head" style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-right-text)', marginBottom: 4 }}>
              เฉลย
              <ListenButton what="explain" on={voice.readingId === `${readPrefix}explain`} onClick={() => voice.speak(readJob('explain'))} onPointerDown={voice.preload} />
            </div>
            <div ref={explainRef} className={voice.readingId === `${readPrefix}explain` ? 'is-reading' : undefined}><RichBlocks text={q.explain} why /></div>
          </div>
        )}

        <div className="vmx-btn-row" style={{ marginTop: 14, flexWrap: 'wrap', gap: 8 }}>
          <button className="vmx-btn vmx-btn-ghost" onClick={onClose} type="button" style={{ minHeight: 44 }}>
            {revealed ? 'ปิด, เจอกันพรุ่งนี้' : 'ปิด'}
          </button>
          {revealed && (
            <>
              <button
                className="vmx-btn vmx-btn-primary"
                onClick={() => setShareOpen(true)}
                type="button"
                style={{ minHeight: 44 }}
                title="แชร์ history 7 วันแบบ Wordle ให้เพื่อน"
              >
                แชร์ผลลัพธ์
              </button>
              <button
                className="vmx-btn vmx-btn-ghost"
                type="button"
                style={{ minHeight: 44 }}
                title="ส่งลิงก์ให้เพื่อนลองทำข้อเดียวกัน (เปิดลิงก์แล้วเข้าข้อทันที ไม่ผ่านหน้าแรก)"
                onClick={async () => {
                  const url = buildShareUrl([q]);
                  if (!url) {
                    setChallengeHint('สร้างลิงก์ข้อนี้ไม่ได้ ใช้ปุ่มแชร์ผลลัพธ์แทน');
                    setTimeout(() => setChallengeHint(''), 3000);
                    return;
                  }
                  const text = `ลองทำข้อนี้ดิ VetMock daily Q — ตอบถูกไหม?\n${url}`;
                  try {
                    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                      await navigator.share({ title: 'VetMock challenge', text });
                      setChallengeHint('✓ ส่งให้เพื่อนแล้ว');
                      setTimeout(() => setChallengeHint(''), 3000);
                      return;
                    }
                  } catch (err) {
                    if (err?.name === 'AbortError') return;
                  }
                  const res = await copyText(text);
                  // The link was built even when the clipboard refused it (LINE and
                  // Instagram webviews), so show it, as ReviewView and ResultsView do.
                  setChallengeHint(res.ok ? '✓ คัดลอกแล้ว, วางใน LINE / IG ได้เลย' : 'คัดลอกไม่ได้ กดค้างที่ลิงก์เพื่อคัดลอกเอง: ' + url);
                  setTimeout(() => setChallengeHint(''), res.ok ? 3500 : 8000);
                }}
              >
                ท้าเพื่อนทำข้อนี้
              </button>
            </>
          )}
        </div>
        {challengeHint && (
          <div role="status" aria-live="polite" style={{
            marginTop: 8,
            fontSize: 12,
            color: 'var(--clr-sage-text, #4a6b4a)',
            fontFamily: 'var(--vmx-sans)',
            textAlign: 'center',
            overflowWrap: 'anywhere',
          }}>
            {challengeHint}
          </div>
        )}
        {/* Inside the dialog: a tap on the bar stays in the dialog, which
            keeps it from the backdrop that closes it. */}
        {voice.bar}
      </div>

      {shareOpen && (
        <OptionalFeature>
          <DailyQShareCard
            todayResult={todayResult}
            onClose={() => setShareOpen(false)}
          />
        </OptionalFeature>
      )}
    </div>
    </OverPage>
  );
}
