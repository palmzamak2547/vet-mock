import { humanSource } from '../lib/source-label.js';
import { displayStem } from '../lib/match-stem.js';
import { followsExamPattern, readableSource, cautionChipShown, CAUTION_CHIP_TEXT, tagTopicLabels } from '../lib/source-line.js';
import { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react';
import { SUBJECTS } from '../data/curriculum.js';
import { isAnswered, reviewOutcome, matchScore, subjectText } from '../hooks/utils.js';
import WikiLinkForQuestion from '../components/WikiLinkForQuestion.jsx';
import { parseVerified, VERIFIED_STYLE } from '../data/verified.js';
import { RichText, stripRichText } from '../lib/richtext.jsx';
import RichBlocks, { StemText } from '../components/RichBlocks.jsx';
import { hasTable, wholeExplain, wholeStem } from '../lib/rich-blocks.js';
import { safeImageUrl } from '../lib/safe-url.js';
import SmartGrader from '../components/SmartGrader.jsx';
import { MatchReview } from '../components/AnswerReveal.jsx';
import { FillReview, fillScore, TfcReview, tfcScore } from '../components/TypedReview.jsx';
import { tfcKeyLine } from '../lib/fill-stem.js';
import BackBar from '../components/BackBar.jsx';
import ZoomableImage from '../components/ZoomableImage.jsx';
import EvidenceSlot from '../components/EvidenceSlot.jsx';
import NavIcon from '../components/NavIcon.jsx';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import Caution from '../components/Caution.jsx';
// Read-aloud loads once this screen is open, never with Home's fetch-ahead of it.
// A dropped request is asked for once more; if that fails too, the review
// stays whole without listen buttons.
const ReadAloudHost = lazyWithRetry(() => import('../components/ReadAloudListen.jsx'), (m) => ({ default: m.ReadAloudHost }));
const NO_VOICE = { readingId: '', note: null, speak: () => {}, preload: () => {}, Button: () => null };

// Annotator is heavy (canvas + image processing) and only mounts on
// demand — lazy so the review view stays light.
const ImageAnnotator = lazy(() => import('../components/ImageAnnotator.jsx'));

// Subject lookup map built once at module load. Replaces
// SUBJECTS.find() calls that were running ~2-3× per visible question
// on every render — for a 200-Q review with filter chip toggles, the
// .find() loop was the dominant render cost.
const SUBJECT_BY_ID = new Map(SUBJECTS.map((s) => [s.id, s]));

// QComments only mounts when the user expands the comment thread for
// a question. Comments need Supabase, so the component is gated by
// hasSupabase internally and renders a sign-in CTA otherwise.
const QComments = lazy(() => import('../components/QComments.jsx'));

// Remote grading stays outside the product. The local rubric and
// self-assessment workflow keep review dependable and require no provider
// configuration; the old server path remains dormant for compatibility.

// Phase label map — mirrors header pill in App.jsx
const PHASE_LABEL_REV = {
  '1-mid':   'ทม.1 กลาง',
  '1-final': 'ทม.1 ปลาย',
  '2-mid':   'ทม.2 กลาง',
  '2-final': 'ทม.2 ปลาย',
};

// One limit with the note box inside a set (Question.jsx): a shorter cap here cut
// a longer note the moment it was edited in review, and synced the cut.
const NOTE_MAX = 5000;

function ReviewNoteEditor({ qId, noteText, setNote }) {
  const [confirmClear, setConfirmClear] = useState(false);
  const currentText = typeof noteText === 'string' ? noteText : '';
  const textareaId = `vmx-note-input-${qId}`;

  const handleChange = (e) => {
    const val = e.target.value.slice(0, NOTE_MAX);
    if (typeof setNote === 'function') {
      setNote(qId, val);
    }
  };

  const handleClear = () => {
    if (typeof setNote === 'function') {
      setNote(qId, '');
    }
    setConfirmClear(false);
  };

  return (
    <div className="vmx-note-panel" style={{ marginTop: 14, padding: 12, borderRadius: 10, background: 'var(--clr-surface-2)', border: '1px solid var(--clr-border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
        <label htmlFor={textareaId} style={{ fontWeight: 600, fontSize: 14, color: 'var(--clr-ink)' }}>
          บันทึกส่วนตัว
        </label>
        <span style={{ fontSize: 11, fontFamily: 'var(--vmx-mono)', fontVariantNumeric: 'tabular-nums', color: 'var(--clr-ink-soft)' }} aria-live="polite">
          {currentText.length}/{NOTE_MAX}
        </span>
      </div>
      <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginBottom: 8 }}>
        บันทึกนี้เห็นได้เฉพาะคุณ และไม่กระทบคะแนนหรือเฉลย
      </div>
      <textarea
        id={textareaId}
        className="vmx-note-textarea"
        value={currentText}
        onChange={handleChange}
        placeholder="พิมพ์บันทึกสั้นๆ สำหรับทบทวน..."
        maxLength={NOTE_MAX}
        rows={3}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: 8,
          borderRadius: 6,
          border: '1px solid var(--clr-border)',
          fontFamily: 'inherit',
          fontSize: 16,
          lineHeight: 1.5,
          resize: 'vertical',
          background: 'var(--clr-bg)',
          color: 'var(--clr-ink)',
        }}
      />
      {currentText.length > 0 && (
        <div style={{ marginTop: 6, display: 'flex', justifyContent: 'flex-end' }}>
          {confirmClear ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>ยืนยันการลบโน้ต?</span>
              <button
                type="button"
                className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                onClick={handleClear}
                style={{ color: 'var(--clr-rose-text)', minHeight: 28, padding: '2px 8px', fontSize: 14 }}
              >
                ยืนยันลบ
              </button>
              <button
                type="button"
                className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                onClick={() => setConfirmClear(false)}
                style={{ minHeight: 28, padding: '2px 8px', fontSize: 14 }}
              >
                ยกเลิก
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="vmx-btn vmx-btn-ghost vmx-btn-sm"
              onClick={() => setConfirmClear(true)}
              aria-label="ลบบันทึกส่วนตัว"
              style={{ color: 'var(--clr-ink-soft)', minHeight: 28, padding: '2px 8px', fontSize: 14 }}
            >
              ลบบันทึก
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function ReviewView({ questions, answers, bookmarks, toggleBookmark, goHome, setView, notes, setNote, user, selectedYear = 4, selectedPhase, onOpenWiki }) {
  const phaseLabel = selectedPhase ? PHASE_LABEL_REV[selectedPhase] : null;
  // Read-aloud for each row (components/ReadAloudListen.jsx): the stem as it
  // shows here, and the เหตุผล where it is open. Reading changes nothing
  // about the scores or the list.
  const [voiceNow, setVoice] = useState(null);
  const voice = voiceNow || NO_VOICE;
  const ListenButton = voice.Button;
  const readJob = (q, rowKey, what) => ({
    id: `review:${rowKey}:${what}`,
    what,
    title: what === 'q' ? 'อ่านคำถาม' : 'อ่านเหตุผล',
    album: SUBJECT_BY_ID.get(q.subject)?.name || '',
    subject: q.subject,
    // The sentence the practice card reads (its `say` where the numbers sit in
    // a table), so the stored clips of that sentence play here too. Only the
    // shown options' words are on this row, so none are read.
    stem: wholeStem(q),
    options: [],
    explain: wholeExplain(q),
    container: (kind) => {
      const row = document.querySelector(`[data-read-row="${rowKey}"]`);
      if (!row || kind !== 'stem') return null;
      if (what === 'q') return wholeStem(q) === displayStem(q) ? row.querySelector('.vmx-read-stem') : null;
      return wholeExplain(q) === q.explain ? row.querySelector('.vmx-review-explain .vmx-read-text') : null;
    },
    block: () => document.querySelector(`[data-read-row="${rowKey}"] ${what === 'q' ? '.vmx-read-stem' : '.vmx-review-explain'}`),
  });
  // Filter tabs let users zoom into the slice they care about — when
  // reviewing a 200-Q exam, scrolling linearly to find the 30 wrong
  // ones is brutal. Start with wrong/skipped work when present; all-correct
  // sessions fall back to the complete list.
  const [filter, setFilter] = useState(() => {
    if (questions.some((q) => reviewOutcome(q, answers[q.id]) === 'wrong')) return 'wrong';
    if (questions.some((q) => reviewOutcome(q, answers[q.id]) === 'skipped')) return 'skipped';
    return 'all';
  });
  const [expandedCorrect, setExpandedCorrect] = useState(() => new Set());
  // Image annotator — opens for the URL we set here.
  const [annotateSrc, setAnnotateSrc] = useState(null);
  // Set of `subject:id` keys whose comment thread the user has opened.
  // We only mount QComments lazily on click to avoid 200 simultaneous
  // realtime subscriptions on a 200-Q exam review.
  const [openComments, setOpenComments] = useState(() => new Set());
  const toggleComments = (key) => setOpenComments((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const counts = useMemo(() => {
    const c = { all: questions.length, correct: 0, wrong: 0, skipped: 0, self: 0, bookmarked: 0, noted: 0 };
    for (const q of questions) {
      c[reviewOutcome(q, answers[q.id])]++;
      if (bookmarks?.includes(q.id)) c.bookmarked++;
      if (notes && notes[q.id]) c.noted++;
    }
    return c;
  }, [questions, answers, bookmarks, notes]);

  const filtered = useMemo(() => {
    if (filter === 'all') return questions;
    return questions.filter((q) => {
      const ua = answers[q.id];
      switch (filter) {
        case 'correct':
        case 'wrong':
        case 'skipped':
        case 'self':       return reviewOutcome(q, ua) === filter;
        case 'bookmarked': return bookmarks?.includes(q.id);
        case 'noted':      return notes && notes[q.id];
        default:           return true;
      }
    });
  }, [questions, answers, bookmarks, notes, filter]);

  // Incremental rendering — for 200-Q exam reviews, painting all items at
  // once causes jank on iPad. Variable-height items (images, passages,
  // model answers, rubrics) make full virtualization too complex, so we
  // use an IntersectionObserver sentinel: render N items, observe the
  // bottom of the list, append +N when it scrolls into view.
  const PAGE = 30;
  const [visibleCount, setVisibleCount] = useState(PAGE);
  const sentinelRef = useRef(null);
  // Reset on filter change so the user always sees from the top
  useEffect(() => { setVisibleCount(PAGE); }, [filter]);
  // Resetting an equal-size filter replaces the sentinel; each page must re-arm it.
  useEffect(() => {
    const node = sentinelRef.current;
    if (typeof IntersectionObserver === 'undefined') {
      // Fallback: just show everything (older browsers)
      setVisibleCount(filtered.length);
      return;
    }
    if (!node) return;
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisibleCount((c) => Math.min(c + PAGE, filtered.length));
      }
    }, { rootMargin: '600px 0px' });
    obs.observe(node);
    return () => obs.disconnect();
  }, [filtered.length, visibleCount]);
  const visible = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  // A row keeps the number it had in the set, under every filter.
  const position = useMemo(() => new Map(questions.map((q, i) => [q.id, i + 1])), [questions]);
  // The list opens on ผิด or ข้าม when there are any, so a short set with more
  // than one outcome needs the tabs too, or the rest of it cannot be reached.
  const outcomes = ['wrong', 'correct', 'self', 'skipped'].filter((id) => counts[id] > 0).length;

  const tabs = [
    { id: 'all',        label: 'ทั้งหมด',    iconName: 'practice', color: 'var(--clr-ink)' },
    { id: 'wrong',      label: 'ผิด',        iconName: 'close',    color: 'var(--clr-rose-text)' },
    { id: 'correct',    label: 'ถูก',        iconName: 'check',    color: 'var(--clr-right-text)' },
    { id: 'self',       label: 'ประเมินเอง', iconName: 'pen',      color: 'var(--clr-part-text)' },
    { id: 'skipped',    label: 'ข้าม',       iconName: 'repeat',   color: 'var(--clr-ink-soft)' },
    { id: 'bookmarked', label: 'บันทึกไว้',   iconName: 'bookmark', color: 'var(--clr-gold-text)' },
    { id: 'noted',      label: 'มีโน้ต',     iconName: 'note',     color: 'var(--clr-plum-text)' },
  ];

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" subtitle={`${questions.length} ข้อ`} />
      <div className="vmx-hero">
        <h1>เฉลย <em>ข้อสอบ</em></h1>
        <p>เปิดดูข้อที่ผิดก่อน แล้วบันทึกข้อที่อยากกลับมาทำซ้ำ</p>
        {(phaseLabel || selectedYear) && (
          <div style={{
            marginTop: 8, display: 'inline-block',
            padding: '3px 10px', borderRadius: 999,
            background: 'var(--clr-surface-2)', border: '1px solid var(--clr-border)',
            fontSize: 14, fontVariantNumeric: 'tabular-nums', color: 'var(--clr-ink-soft)',
          }}>
            ปี {selectedYear}{phaseLabel ? `, ${phaseLabel}` : ''}
          </div>
        )}
      </div>

      {/* Filter tabs — only render if there's variety to filter (>1 unique
          state). For a 5-Q practice run with all correct, tabs add noise. */}
      {(questions.length >= 5 || outcomes > 1) && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18, padding: '4px 0' }}>
          {tabs.map((t) => {
            const n = counts[t.id];
            if (t.id !== 'all' && n === 0) return null; // hide empty buckets
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                aria-pressed={active}
                style={{
                  all: 'unset',
                  cursor: 'pointer',
                  padding: '6px 14px',
                  borderRadius: 999,
                  fontSize: 14,
                  fontWeight: active ? 700 : 500,
                  fontFamily: 'inherit',
                  background: active ? t.color : 'var(--clr-surface)',
                  color: active ? 'var(--clr-bg)' : 'var(--clr-ink)',
                  border: `1px solid ${active ? t.color : 'var(--clr-border)'}`,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  minHeight: 44,
                  boxSizing: 'border-box',
                }}
              >
                <NavIcon name={t.iconName} size={13} />
                <span>{t.label}</span>
                <span style={{
                  fontSize: 11,
                  fontFamily: 'var(--vmx-mono)',
                  fontVariantNumeric: 'tabular-nums',
                  padding: '1px 6px',
                  borderRadius: 999,
                  background: active ? 'rgba(255,255,255,0.25)' : 'var(--clr-surface-2)',
                  color: active ? 'var(--clr-bg)' : 'var(--clr-ink-soft)',
                }}>{n}</span>
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 && (
        <div className="vmx-empty">ไม่มีข้อในหมวด "{tabs.find((t) => t.id === filter)?.label}" — ลองหมวดอื่น</div>
      )}

      {visible.map((q, idx) => {
        const userAns = answers[q.id];
        const answered = isAnswered(userAns);
        // One rule with the counts and tabs above: a written answer is
        // ประเมินเอง, never ✓ or ✗ from a keyword count.
        const outcome = reviewOutcome(q, userAns);
        const correct = outcome === 'correct';
        // match: แสดง partial เป็น wrong แต่มีแถบส้มถ้าได้บางส่วน (ให้กำลังใจ)
        // A fill-in item is partly right the same way, by its blanks; the score stays all or nothing.
        const ms = q.type === 'match' && answered ? matchScore(q, userAns)
          : q.type === 'fill' && answered && Array.isArray(q.blanks) ? fillScore(q, userAns)
            : q.type === 'tfc' && answered ? tfcScore(q, userAns) : null;
        const isPartial = ms && ms.correct > 0 && ms.correct < ms.total;
        const cls = outcome === 'correct' ? 'correct' : (outcome === 'wrong' && !isPartial ? 'wrong' : 'skipped');

        // Build display strings (stripRichText so joined output doesn't show raw asterisks)
        // Defensive bounds check — guards against malformed answer indices
        let userDisplay = '—', correctDisplay = '';
        if (q.type === 'mcq') {
          const userOpt = answered && userAns >= 0 && userAns < (q.options?.length || 0) ? q.options[userAns] : null;
          const corrOpt = q.options?.[q.answer];
          // No letter prefix (e.g. "A.", "B.") — Palm audit 2026-05-20
          // added a per-question option shuffle in Question.jsx, so the
          // letter the user actually saw during the exam doesn't match
          // the source-order letter anymore. Showing source letters here
          // would mislead users ("I picked B but it says C"). The TEXT
          // is the authoritative pick + answer.
          // A choice, a blank and a written answer are kept as written in English: the bank's words
          // and the student's own. The words for none of them translate.
          userDisplay = userOpt ? <span lang="th">{stripRichText(userOpt)}</span> : 'ไม่ได้ตอบ';
          correctDisplay = corrOpt ? <span lang="th">{stripRichText(corrOpt)}</span> : 'คำตอบของข้อนี้ผิดรูปแบบ';
        } else if (q.type === 'tf') {
          userDisplay = answered ? (userAns ? 'True' : 'False') : 'ไม่ได้ตอบ';
          correctDisplay = q.answer ? 'True' : 'False';
        } else if (q.type === 'tfc') {
          // Answered: TfcReview draws both lines. Skipped: the key alone.
          userDisplay = 'ไม่ได้ตอบ';
          correctDisplay = tfcKeyLine(q, stripRichText, ', แก้เป็น ');
        } else if (q.type === 'fill') {
          userDisplay = answered && userAns.length ? <span lang="th">{userAns.map(stripRichText).join(' / ')}</span> : 'ไม่ได้ตอบ';
          correctDisplay = <span lang="th">{q.blanks.map(stripRichText).join(' / ')}</span>;
        } else if (q.type === 'match') {
          if (!answered) {
            userDisplay = 'ไม่ได้ตอบ';
          } else {
            const s = matchScore(q, userAns);
            const rows = q.pairs.map((p, i) => {
              const ua = userAns[i];
              const ok = ua === p.right;
              const icon = !ua ? '—' : ok ? '✓' : '✗';
              return `${stripRichText(p.left)} → ${stripRichText(ua) || '—'} ${icon}`;
            }).join('; ');
            userDisplay = `${rows}  (${s.correct}/${s.total})`;
          }
          correctDisplay = q.pairs.map((p) => `${stripRichText(p.left)} → ${stripRichText(p.right)}`).join('; ');
        } else if (q.type === 'short' || q.type === 'essay') {
          userDisplay = answered && typeof userAns === 'string' && userAns.trim() ? <span lang="th">{userAns}</span> : 'ไม่ได้เขียน';
          correctDisplay = q.model_answer || '(no model answer)';
        }

        // Resolve subject + topic once per row (was running .find()
        // twice in the JSX below — for 200 items that's 400 linear
        // scans of the 7-element SUBJECTS array per render).
        const subj = SUBJECT_BY_ID.get(q.subject);
        const topicMeta = q.topic && subj?.topics?.find((tp) => tp.id === q.topic);
        const rowKey = `${q.subject}:${q.id}`;
        const figureSrc = safeImageUrl(q.image || q.imagePath);
        const isCorrectCollapsed = correct && !expandedCorrect.has(rowKey);

        return (
          <div key={q.id} className={`vmx-review-item ${cls}`} data-read-row={rowKey}>
            <div className="vmx-review-head">
              <span>
                Q{position.get(q.id) ?? idx + 1}, {subj?.name || q.subject}
                {topicMeta ? <>, <span style={{ color: subjectText(subj?.color), fontWeight: 600 }}>{topicMeta.icon} {topicMeta.label.replace(/^คาบ\s*\d+(-\d+)?\s*,\s*/, '')}</span></> : null}
                {followsExamPattern(q) && (
                  <span className="vmx-origin-chip" title="คำถามนี้อิงตามแนวที่เคยพบในการสอบประเภทเดียวกัน">
                    อิงแนวเดิม
                  </span>
                )}
              </span>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {notes && notes[q.id] && (
                  <span
                    title="ข้อนี้มีโน้ตของคุณ — เลื่อนลงไปดู"
                    style={{
                      fontSize: 14,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: 'color-mix(in srgb, var(--clr-plum) 15%, transparent)',
                      color: 'var(--clr-plum-text)',
                      border: '1px solid var(--clr-plum)',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <NavIcon name="note" size={11} />
                    <span>มีโน้ต</span>
                  </span>
                )}
                <ListenButton what="q" on={voice.readingId === `review:${rowKey}:q`} onClick={() => voice.speak(readJob(q, rowKey, 'q'))} onPointerDown={voice.preload} />
                <button className={`vmx-bookmark-btn ${bookmarks.includes(q.id) ? 'active' : ''}`}
                  type="button"
                  style={{ position: 'static', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                  aria-label={bookmarks.includes(q.id) ? 'ยกเลิกบันทึกข้อนี้' : 'บันทึกข้อนี้ไว้ทบทวน'}
                  aria-pressed={bookmarks.includes(q.id)}
                  onClick={() => toggleBookmark(q.id)}>
                  <NavIcon name="star" size={16} filled={bookmarks.includes(q.id)} />
                </button>
                <span className={`vmx-review-result ${correct ? 'ok' : (outcome === 'self' || isPartial ? '' : 'no')}`}
                  style={outcome === 'self' ? { background: 'var(--clr-part-soft)', color: 'var(--clr-part-text)' } : isPartial ? { background: 'var(--clr-part-soft)', color: 'var(--clr-part-text)' } : undefined}>
                  {!answered ? 'ข้าม' : outcome === 'self' ? 'ประเมินเอง' : (correct ? '✓ ถูก' : (isPartial ? `◐ ${ms.correct}/${ms.total}` : '✗ ผิด'))}
                </span>
                {/* A disputed key is named beside the verdict it may have decided. */}
                {cautionChipShown(q.flag) && <span className="vmx-review-caution-badge">{CAUTION_CHIP_TEXT}</span>}
              </div>
            </div>
            <div className={`vmx-read-stem${voice.readingId === `review:${rowKey}:q` ? ' is-reading' : ''}`}>
              <StemText text={displayStem(q)} ask={(content) => <h2 className="vmx-review-q">{content}</h2>} />
            </div>
            {voice.note?.id?.startsWith(`review:${rowKey}:`) && <p className="vmx-tts-note" role="status">{voice.note.text}</p>}

            {isCorrectCollapsed ? (
              <button
                type="button"
                className="vmx-review-expand"
                onClick={() => setExpandedCorrect((previous) => {
                  const next = new Set(previous);
                  next.add(rowKey);
                  return next;
                })}
                aria-expanded="false"
              >
                ดูคำตอบและเหตุผล
              </button>
            ) : (
            <>
            {figureSrc && (
              <div>
                <ZoomableImage
                  src={figureSrc}
                  alt={q.imageAlt || `ภาพประกอบข้อ ${q.id}`}
                  caption={q.imageCaption}
                  credit={q.imageCredit}
                  sourceUrl={q.imageSourceUrl}
                  maxHeight={320}
                />
                <button
                  type="button"
                  onClick={() => setAnnotateSrc(figureSrc)}
                  className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                  aria-label="เปิดเครื่องมือวาดทับภาพ"
                >
                  ทำเครื่องหมายบนภาพ
                </button>
              </div>
            )}
            {q.passage && (
              <div style={{ margin: '8px 0 12px', padding: '10px 14px', borderRadius: 10, background: 'var(--clr-surface-2)', border: '1px solid var(--clr-border)', fontSize: 14, lineHeight: 1.65, whiteSpace: 'pre-wrap', ...(hasTable(q.passage) ? {} : { maxHeight: 220, overflowY: 'auto' }) }}>
                <div className="vmx-kicker" style={{ color: 'var(--clr-ink-soft)', marginBottom: 6, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <NavIcon name="files" size={12} /> {q.passage_title || 'Passage'}
                </div>
                <RichBlocks text={q.passage} />
              </div>
            )}
            {(q.type === 'short' || q.type === 'essay') ? (
              <>
                <div style={{ margin: '8px 0 6px', padding: 10, borderRadius: 8, background: 'var(--clr-surface-2)', border: '1px solid var(--clr-border)' }}>
                  <div className="vmx-kicker" style={{ color: 'var(--clr-ink-soft)', marginBottom: 4 }}>คำตอบของคุณ</div>
                  <div style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--clr-ink)', whiteSpace: 'pre-wrap' }}>{userDisplay}</div>
                  {q.type === 'essay' && answered && typeof userAns === 'string' && userAns.trim() && (
                    <div style={{ marginTop: 6, fontSize: 11, fontFamily: 'var(--vmx-mono)', color: 'var(--clr-ink-soft)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <NavIcon name="pen" size={11} /> {userAns.trim().split(/\s+/).length} words
                    </div>
                  )}
                </div>
                {q.model_answer && (
                  <div style={{ marginBottom: 6, padding: '10px 14px', borderRadius: 8, background: 'var(--clr-sage-soft)', border: '1px solid color-mix(in srgb, var(--clr-sage) 35%, transparent)' }}>
                    <div style={{ fontSize: 14, color: 'var(--clr-sage-text)', marginBottom: 4, fontWeight: 700 }}>คำตอบตัวอย่างจากเฉลย</div>
                    <div style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--clr-ink)', whiteSpace: 'pre-wrap' }}>
                      <RichText text={q.model_answer} />
                    </div>
                  </div>
                )}
                {q.rubric && (
                  <div style={{ marginBottom: 6, padding: '10px 14px', borderRadius: 8, background: 'var(--clr-gold-soft)', border: '1px solid color-mix(in srgb, var(--clr-gold) 35%, transparent)' }}>
                    <div style={{ fontSize: 14, color: 'var(--clr-gold-text)', marginBottom: 4, fontWeight: 700 }}>เกณฑ์ให้คะแนน</div>
                    <div style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--clr-ink)', whiteSpace: 'pre-wrap' }}>
                      <RichText text={q.rubric} />
                    </div>
                  </div>
                )}
                <SmartGrader q={q} userAnswer={userAns} />
              </>
            ) : q.type === 'match' ? (
              // One row per item and the explain organism by organism — an
              // eighteen-row set used to print as one run-on line.
              <MatchReview q={q} userAns={userAns} answered={answered} />
            ) : q.type === 'tfc' && answered ? (
              <TfcReview q={q} userAns={userAns} />
            ) : q.type === 'fill' && answered && Array.isArray(q.blanks) ? (
              // The sentence with the student's words in its gaps, the key beside each one that missed.
              <FillReview q={q} userAns={userAns} stem={displayStem(q)} />
            ) : (
              <>
                <div className={`vmx-review-ans ${correct ? 'correct-ans' : 'wrong-ans'}`}><span className="k">{correct ? 'คำตอบของคุณ (ถูกต้อง):' : 'คำตอบของคุณ:'}</span>{userDisplay}</div>
                {!correct && <div className="vmx-review-ans correct-ans"><span className="k">เฉลย:</span>{correctDisplay}</div>}
              </>
            )}
            {/* The same rule as the card (docs/releases/pending/quiet-labels.md): a
                disputed key (major) is the caution, in rose; a minor flag is a
                quiet note. Both in the card's own 14px text, sources included.
                Right under the key: a student marked wrong on a disputed key
                reads that before the reason, the note editor or the tags. */}
            {cautionChipShown(q.flag) && q.flag.note && (
              <div className="vmx-review-caution" style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: 'var(--clr-rose-soft)', border: '1px solid var(--clr-rose)', fontSize: 14, lineHeight: 1.6, color: 'var(--clr-ink)' }}>
                <strong>{CAUTION_CHIP_TEXT}:</strong> {q.flag.note}
                {q.flag.sources?.length > 0 && (
                  <div style={{ marginTop: 4, color: 'var(--clr-rose-soft-text)', overflowWrap: 'anywhere' }}>แหล่งที่มา: {q.flag.sources.join(', ')}</div>
                )}
              </div>
            )}
            {!cautionChipShown(q.flag) && typeof q.flag?.note === 'string' && q.flag.note.trim() && (
              <div className="vmx-review-note" style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6, color: 'var(--clr-ink-soft)' }}>
                หมายเหตุ: {q.flag.note}
              </div>
            )}
            {q.explain && q.type !== 'match' && (
              <div className={`vmx-review-explain${voice.readingId === `review:${rowKey}:explain` ? ' is-reading' : ''}`}>
                <div className="vmx-read-head"><span className="k">เหตุผล:</span><ListenButton what="explain" on={voice.readingId === `review:${rowKey}:explain`} onClick={() => voice.speak(readJob(q, rowKey, 'explain'))} onPointerDown={voice.preload} /></div>
                <div className="vmx-read-text"><RichBlocks text={q.explain} /></div>
              </div>
            )}
            {safeImageUrl(q.explainImage) && (
              <ZoomableImage
                src={safeImageUrl(q.explainImage)}
                alt={q.explainImageAlt || `ภาพประกอบเฉลยข้อ ${q.id}`}
                maxHeight={320}
              />
            )}
            <EvidenceSlot q={q} late />
            {/* For a missed question, offer the checked VetWiki summary — the
                highest-value moment to read the verified version. Correct
                answers don't need the nudge. */}
            <WikiLinkForQuestion q={q} onOpenWiki={onOpenWiki} correct={correct} />
            {q && q.id && (
              <ReviewNoteEditor qId={q.id} noteText={notes?.[q.id]} setNote={setNote} />
            )}
            {/* Topics by the labels the card uses; working slugs stay out. */}
            {tagTopicLabels(q).length > 0 && (
              <div style={{ marginTop: 10 }}>
                {tagTopicLabels(q).map((t) => <span key={t} className="vmx-tag-pill">{t}</span>)}
              </div>
            )}
            {q.verified && (() => {
              const items = parseVerified(q.verified);
              if (!items.length) return null;
              return (
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {items.map((it, i) => {
                    const st = VERIFIED_STYLE[it.type] || VERIFIED_STYLE.other;
                    return (
                      <div key={i} style={{ padding: '6px 10px', borderRadius: 8, background: st.bg, border: `1px solid ${st.border}`, fontSize: 14, color: st.ink }}>
                        <span style={{ marginRight: 6 }}>{st.icon}</span>
                        <strong>{it.label}</strong>
                        {it.year && <span style={{ marginLeft: 6, fontFamily: 'var(--vmx-mono)' }}>{it.year}</span>}
                        {it.by && <span style={{ marginLeft: 6, fontStyle: 'italic' }}>by {it.by}</span>}
                        <div style={{ marginTop: 3, fontSize: 11, fontFamily: 'var(--vmx-mono)', color: 'var(--clr-ink-soft)' }}>
                          {it.raw}
                        </div>
                        {it.note && (
                          <div style={{ marginTop: 3, fontSize: 14, fontStyle: 'italic', color: 'var(--clr-ink-soft)' }}>
                            <Caution>{it.note}</Caution>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
            {/* The whole source, as the card's chip shows it once the key is
                on screen: the origin first, then the pointer it rests on. A
                timed paper reaches its full source only here, and Review never
                printed the origin: of 3,824 questions that carry one, 894 have
                no pointer, so they showed no source at all (2 Nov 2026). */}
            {(q.examOrigin || q.source) && (
              <div style={{ marginTop: 10, fontSize: 14, color: 'var(--clr-ink-soft)' }}>
                ที่มา: {[
                  q.examOrigin && readableSource(q.examOrigin),
                  q.source && (q.examOrigin ? `(${readableSource(humanSource(q.source))})` : readableSource(humanSource(q.source))),
                ].filter(Boolean).join(' ')}
              </div>
            )}
            {/* Comments thread — opens lazily so we don't subscribe to
                200 realtime channels on a 200-Q exam review. */}
            {(() => {
              const key = `${q.subject}:${q.id}`;
              const isOpen = openComments.has(key);
              return (
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    onClick={() => toggleComments(key)}
                    className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                    style={{ fontSize: 14, padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    aria-expanded={isOpen}
                  >
                    <NavIcon name="user" size={12} /> {isOpen ? 'ปิดความเห็น' : 'ดูความเห็น'}
                  </button>
                  {isOpen && (
                    <Suspense fallback={<div style={{ marginTop: 8, fontSize: 14, color: 'var(--clr-ink-soft)' }}>กำลังโหลด…</div>}>
                      <QComments qSubject={q.subject} qId={q.id} user={user} setView={setView} />
                    </Suspense>
                  )}
                </div>
              );
            })()}
            {correct && (
              <button
                type="button"
                className="vmx-review-expand"
                onClick={() => setExpandedCorrect((previous) => {
                  const next = new Set(previous);
                  next.delete(rowKey);
                  return next;
                })}
                aria-expanded="true"
              >
                ย่อคำตอบ
              </button>
            )}
            </>
            )}
          </div>
        );
      })}

      {/* Lazy-load sentinel — appended after the rendered slice. When it
          scrolls within 600px of viewport, useEffect above expands the
          window. Hidden when everything is already shown. */}
      {visibleCount < filtered.length && (
        <div ref={sentinelRef} style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--clr-ink-soft)', fontSize: 14 }}>
          กำลังโหลด {Math.min(filtered.length - visibleCount, PAGE)} ข้อถัดไป…
        </div>
      )}

      <div className="vmx-btn-row" style={{ marginTop: 30, flexWrap: 'wrap' }}>
        <button className="vmx-btn vmx-btn-ghost" onClick={goHome}>← หน้าแรก</button>
        <button className="vmx-btn vmx-btn-primary" onClick={() => setView('config')}>ทำชุดใหม่ →</button>
      </div>

      {annotateSrc && (
        <Suspense fallback={null}>
          <ImageAnnotator src={annotateSrc} onClose={() => setAnnotateSrc(null)} />
        </Suspense>
      )}
      <OptionalFeature><ReadAloudHost prefix="review:" onVoice={setVoice} /></OptionalFeature>
    </>
  );
}

// SelfGradeHint was replaced by SmartGrader (src/components/SmartGrader.jsx)
// which adds keyword coverage, paraphrase detection, an interactive
// rubric checklist with auto-totalled score, and a confidence-calibration
// panel that tracks how well the user predicts their own grades over time.
