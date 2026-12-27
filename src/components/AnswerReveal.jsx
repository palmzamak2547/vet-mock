// ============================================================
// AnswerReveal — when and how a matching set or a written answer shows เฉลย
// ============================================================
// Multiple choice reveals the moment a choice is made. A matching set has
// eighteen rows and a written answer is typed over a minute, so "the
// moment" is a choice the student makes: after each row or after the
// whole set (matching); on a button press for this question or not until
// the review (written). One stored preference, read by both. Palm asked
// for the choice on 2026-09-20 — the review page had been printing an
// eighteen-row set as one run-on line.
//
// Also here: the review page's per-row table for a matching set, the
// explain of a set split into its organism paragraphs, and the written
// answer's keyword checklist, which SmartGrader shows again on that page.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react';
import { RichText } from '../lib/richtext.jsx';
import TermLinkedRichText from './TermLinkedRichText.jsx';
import RichBlocks from './RichBlocks.jsx';
import { keywordHit } from '../hooks/utils.js';
import { matchLabel } from '../lib/question-language.js';
import { langOf } from '../lib/content-lang.js';

const KEY = 'vmx-reveal-timing';
export const REVEAL_ROW = 'row';
export const REVEAL_END = 'end';

// A pick the browser would not store (storage blocked or full) still holds
// for this page, on every toggle.
let unstoredPick = null;

// Until the student picks a timing of their own, it follows instant
// feedback (on unless switched off, App.jsx), which is what the lecturer
// block's switch draws and what its hint promises: row by row for matching
// and a ดูเฉลยข้อนี้ button for written answers. A separate default of
// "after the whole set" made a first-time student's matching sets and
// written answers do the opposite of the switch they had just read.
export function readRevealTiming() {
  if (unstoredPick) return unstoredPick;
  try {
    const picked = localStorage.getItem(KEY);
    if (picked === REVEAL_ROW || picked === REVEAL_END) return picked;
    return localStorage.getItem('vmx-instant-feedback') === 'off' ? REVEAL_END : REVEAL_ROW;
  } catch { return REVEAL_ROW; } // storage blocked: instant feedback is on (App.jsx), so is this
}

// Every mounted toggle hears a pick: ExamView keeps one QuestionComponent
// for the whole set, so a written answer's toggle that only read storage
// when it mounted kept the timing a matching item had since changed.
export function writeRevealTiming(m) {
  if (m !== REVEAL_ROW && m !== REVEAL_END) return;
  try { localStorage.setItem(KEY, m); unstoredPick = null; } catch { unstoredPick = m; }
  try { window.dispatchEvent(new Event(KEY)); } catch {}
}

function onRevealTimingChange(sync) {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => {};
  // Another tab: its pick, or instant feedback, which the timing follows
  // until the student picks one (null: that tab cleared storage).
  const fromOtherTab = (e) => {
    if (!e || e.key == null || e.key === KEY || e.key === 'vmx-instant-feedback') sync();
  };
  window.addEventListener(KEY, sync);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(KEY, sync);
    window.removeEventListener('storage', fromOtherTab);
  };
}

export function useRevealTiming() {
  const [mode, set] = useState(readRevealTiming);
  useEffect(() => {
    const sync = () => set(readRevealTiming());
    sync(); // a pick made between the first render and this subscription
    return onRevealTimingChange(sync);
  }, []);
  // The toggle that was pressed follows at once, event or not.
  const setMode = (m) => {
    writeRevealTiming(m);
    set(readRevealTiming());
  };
  return [mode, setMode];
}

// What the two choices are called. It is one stored preference, but "after"
// is not the same moment everywhere: a written answer, and any set with
// instant feedback off (the lecturer block's second choice), show nothing
// until the set is submitted; a matching set in practice shows its key once
// every row is filled, before anything is sent. Each switch names what it
// will actually do. The default pair is the matching set's, the one caller
// that passes none.
export const REVEAL_LABELS = {
  row: 'เฉลยทีละข้อ',
  end: 'เฉลยหลังส่งทั้งชุด',
  matchEnd: 'เฉลยหลังทำครบ',
  // A written answer: a button opens this answer's key whenever asked.
  writtenRow: 'เฉลยได้ทันที',
};

export function RevealTimingToggle({ mode, onChange, rowLabel = REVEAL_LABELS.row, endLabel = REVEAL_LABELS.matchEnd }) {
  return (
    <div className="vmx-reveal-toggle" role="group" aria-label="เวลาที่แสดงเฉลย">
      <button type="button" className={mode === REVEAL_ROW ? 'is-on' : ''} aria-pressed={mode === REVEAL_ROW} onClick={() => onChange(REVEAL_ROW)}>{rowLabel}</button>
      <button type="button" className={mode === REVEAL_END ? 'is-on' : ''} aria-pressed={mode === REVEAL_END} onClick={() => onChange(REVEAL_END)}>{endLabel}</button>
    </div>
  );
}

const strip = (s) => String(s || '').replace(/[*_`]/g, '').trim();

/** The explain of a set, paragraph by paragraph (blank-line separated). */
export function explainParagraphs(explain) {
  return String(explain || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

/** The paragraph of a set's explain that belongs to one answer card. The
 *  printed sets and the session banks explain organism by organism, each
 *  paragraph opening with the organism's name; anything else gets null. */
export function explainParagraphFor(explain, right) {
  const name = strip(right).toLowerCase();
  if (!name) return null;
  const paras = explainParagraphs(explain);
  // A session bank's explain is the source sets' paragraphs, each covering
  // several organisms; the paragraph that names this one is still the
  // right one to read. A single-paragraph explain is not worth repeating
  // under every wrong row.
  return paras.find((p) => p.toLowerCase().startsWith(name))
    || paras.find((p) => p.slice(0, 80).toLowerCase().includes(name))
    || (paras.length > 1 ? paras.find((p) => p.toLowerCase().includes(name)) : null)
    || null;
}

/** First clause of a paragraph, for an accordion summary, cut between two words. No lookbehind:
 *  older Safari rejects the whole module at parse time. */
export function paragraphTitle(p) {
  const text = p.replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\uFE0F?\s*/u, '');
  const head = text.split(/\s(?=ข้อ\s\d)|\sเป็นคำตอบ|\sคือ\s|\. /)[0] || text;
  if (head.length <= 90) return head;
  const cut = head.lastIndexOf(' ', 88);
  return `${head.slice(0, cut > 30 ? cut : 88).replace(/[\s,:;]+$/, '')}…`;
}

/**
 * A matching question on the review page: one row per item, the student's
 * card against the answer, wrong rows first by default, and the explain as
 * one section per organism, open only where the student slipped.
 */
export function MatchReview({ q, userAns, answered }) {
  const bank = Array.isArray(q.bank) && q.bank.length ? q.bank : null;
  const letterOf = (r) => (bank ? String.fromCharCode(65 + bank.indexOf(r)) + '. ' : '');
  const rows = q.pairs.map((p, i) => {
    const ua = answered && userAns ? (Array.isArray(userAns) ? userAns[i] : userAns[i]) : '';
    return { i, left: p.left, right: matchLabel(q, p.right), ua: ua ? matchLabel(q, ua) : '', letter: letterOf(p.right), uaLetter: ua ? letterOf(ua) : '', ok: Boolean(ua) && ua === p.right };
  });
  const wrong = rows.filter((r) => !r.ok);
  const [onlyWrong, setOnlyWrong] = useState(wrong.length > 0 && wrong.length < rows.length);
  const [openRows, setOpenRows] = useState(() => new Set());
  const shown = onlyWrong ? wrong : rows;
  const paras = useMemo(() => explainParagraphs(q.explain), [q.explain]);
  const missedNames = [...new Set(wrong.map((r) => strip(r.right).toLowerCase()))];
  // The long sets read better as sections: the printed ones explain
  // organism by organism (each paragraph opens with the name), a session
  // bank paragraph by source set. A section opens by itself when it names
  // an organism the student missed. A set of a few pairs with no shared bank
  // has one short explanation, and stood folded into three headings cut from it.
  const sectioned = Boolean(bank) && paras.length > 1;
  return (
    <div className="vmx-match-review">
      <div className="vmx-match-review-head">
        <span className="vmx-match-review-score">{`ได้ ${rows.length - wrong.length} จาก ${rows.length} ข้อ`}</span>
        {wrong.length > 0 && wrong.length < rows.length && (
          <label className="vmx-match-review-filter">
            <input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} /> แสดงเฉพาะที่ผิด ({wrong.length})
          </label>
        )}
      </div>
      <ol className="vmx-match-review-rows">
        {shown.map((r) => {
          const open = openRows.has(r.i);
          return (
            <li key={r.i} className={`vmx-match-review-row ${r.ok ? 'is-ok' : (r.ua ? 'is-wrong' : 'is-blank')}`}>
              <span className="n">{r.i + 1}</span>
              <div className="body">
                <button type="button" className={`left${open ? ' is-open' : ''}`} onClick={() => setOpenRows((s) => { const n = new Set(s); n.has(r.i) ? n.delete(r.i) : n.add(r.i); return n; })} title={open ? 'ย่อโจทย์' : 'อ่านโจทย์เต็ม'}>
                  <RichText text={r.left} />
                </button>
                <div className="ans">
                  {/* The answers are the bank's words, kept as written in English; the words around them translate. */}
                  {r.ok
                    ? <span className="ok">✓ <span lang={langOf(r.right)}>{r.letter}{strip(r.right)}</span></span>
                    : (
                      <>
                        <span className="you">{r.ua ? <>คุณตอบ <span lang={langOf(r.ua)}>{r.uaLetter}{strip(r.ua)}</span></> : 'ไม่ได้ตอบ'}</span>
                        <span className="key">เฉลย <span lang={langOf(r.right)}>{r.letter}{strip(r.right)}</span></span>
                      </>
                    )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {q.explain && (sectioned ? (
        <div className="vmx-explain-acc">
          <div className="k">เหตุผล</div>
          {paras.map((p, k) => {
            const lower = p.toLowerCase();
            const name = bank ? bank.find((b) => lower.startsWith(strip(matchLabel(q, b)).toLowerCase())) : null;
            const said = name ? strip(matchLabel(q, name)) : '';
            const missed = name ? missedNames.includes(said.toLowerCase()) : missedNames.some((n) => lower.includes(n));
            return (
              <details key={k} open={missed || undefined} className={missed ? 'is-missed' : ''}>
                <summary><span lang={langOf(said || p)}>{name ? `${letterOf(name)}${said}` : paragraphTitle(p)}</span>{missed && <span className="missed">มีข้อที่พลาด</span>}<span className="vmx-turn" aria-hidden="true" /></summary>
                <RichBlocks text={p} why />
              </details>
            );
          })}
        </div>
      ) : (
        <div className="vmx-review-explain"><span className="k">เหตุผล:</span><RichBlocks text={q.explain} why /></div>
      ))}
    </div>
  );
}

/**
 * Which keywords an answer mentions, by the same rule as the short-answer
 * grade (keywordHit in hooks/utils.js): a Latin keyword from the start of a
 * word (the bank writes stems such as 'Strept'), Thai as a substring (Thai
 * runs words together), and a number never found inside a longer one. A blank
 * keyword is skipped. A question shown in English (lib/question-language.js)
 * also hands over the bank's own keywords, in the same order: either counts.
 */
export function keywordCoverage(answer, keywords, written = null) {
  if (!keywords?.length) return null;
  const found = [], missing = [];
  keywords.forEach((kw, i) => {
    if (!/[a-z0-9\u0e00-\u0e7f]/i.test(kw || '')) return;
    (keywordHit(answer, kw) || (written?.[i] && keywordHit(answer, written[i])) ? found : missing).push(kw);
  });
  return { found, missing };
}

/**
 * A written question's เฉลย inside the session: the keyword checklist
 * against what the student has written so far (live, so a missing point
 * can still be added), the model answer, the explain.
 */
export function WrittenReveal({ q, answer, subject, evidence = null }) {
  const text = typeof answer === 'string' ? answer : '';
  const cov = keywordCoverage(text, q.keywords, q.original?.keywords);
  // Not a live region as a whole: the checklist is recomputed on every
  // keystroke, and role="status" (atomic) had a screen reader read the model
  // answer again each time a keyword ticked. Only the n/m counter speaks.
  // The button that opened this panel is gone once it opens, so the panel
  // takes focus instead of letting it fall to the page.
  const rootRef = useRef(null);
  useEffect(() => { rootRef.current?.focus?.({ preventScroll: true }); }, []);
  return (
    <div className="vmx-written-reveal" ref={rootRef} tabIndex={-1} style={{ outline: 'none' }}>
      {cov && (
        <div className="vmx-written-reveal-kw">
          <div className="k">คีย์เวิร์ดที่ควรมี <span className="c" role="status">{cov.found.length}/{cov.found.length + cov.missing.length}</span></div>
          <ul className="vmx-kw-list">
            {(q.keywords || []).map((kw) => {
              const hit = cov.found.includes(kw);
              return <li key={kw} className={hit ? 'is-found' : 'is-missing'}><span aria-hidden="true">{hit ? '✓' : '○'}</span> {kw}</li>;
            })}
          </ul>
          {cov.missing.length > 0 && <div className="vmx-written-reveal-hint">ยังเขียนต่อได้ รายการจะอัปเดตตามที่พิมพ์</div>}
        </div>
      )}
      {q.model_answer && (
        <div className="vmx-written-reveal-model">
          <div className="k">คำตอบตัวอย่าง</div>
          <TermLinkedRichText text={q.model_answer} subject={subject} />
        </div>
      )}
      {q.explain && (
        <div className="vmx-written-reveal-why">
          <div className="k">เหตุผล</div>
          <RichBlocks text={q.explain} renderText={(t) => <TermLinkedRichText text={t} subject={subject} />} why />
        </div>
      )}
      {evidence}
    </div>
  );
}
