import { examScopeLabel } from '../lib/question-prediction.js';
import { scopeOfQuestion } from '../lib/exam-scope.js';
import { Fragment, useRef, useState, useEffect, useMemo, useSyncExternalStore } from 'react';
import { subjectText, isAnswered, isCorrect, fillBlankReport, fillFilledCount, fillUnorderedGroups, fillBlankNumeric, fillBlankDecimal, fillFilled, tfcOutcome, TYPED_MAX_CHARS } from '../hooks/utils.js';
import TfcControls, { tfcText } from './TfcControls.jsx';
import { TfcKey } from './TypedReview.jsx';
import { fillStemParts, fillHead } from '../lib/fill-stem.js';
import { SUBJECTS } from '../data/questions.js';
import { RichText } from '../lib/richtext.jsx';
import WikiLinkForQuestion from './WikiLinkForQuestion.jsx';
import { getShuffledOptions } from '../lib/option-shuffle.js';
import TermLinkedRichText from './TermLinkedRichText.jsx';
import RichBlocks, { SplitStem } from './RichBlocks.jsx';
import { hasTable, splitStem, wholeExplain, wholeStem } from '../lib/rich-blocks.js';
import { displayStem } from '../lib/match-stem.js';
import { otherOptionsFold } from '../lib/explain-fold.js';
import { metaLineCut } from '../lib/meta-line.js';
import FlagChip from './FlagChip.jsx';
import { safeImageUrl } from '../lib/safe-url.js';
import CaseSlot from './case/CaseSlot.jsx';
import NavIcon from './NavIcon.jsx';
import ZoomableImage from './ZoomableImage.jsx';
import EvidenceSlot, { useEvidenceWarmup } from './EvidenceSlot.jsx';
import VoiceInputButton from './VoiceInputButton.jsx';
import HandwritingInput from './HandwritingInput.jsx';
import { useRevealTiming, RevealTimingToggle, REVEAL_ROW, REVEAL_LABELS, WrittenReveal } from './AnswerReveal.jsx';
import { unlockAudio } from '../lib/audio-unlock.js';
import { canWarmQuestion, readAloud, primePlayer, reserveReadAloud } from '../lib/read-aloud-store.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from './OptionalFeature.jsx';
// The read-aloud bar loads when the card opens, not inside the card's own
// chunk: Home fetches that chunk ahead on a first visit, and the bar is shared
// with the other screens that read aloud (ReadAloudListen.jsx), so kept static
// it became one more request on Home (perf-budget.spec.js).
const ReadAloudBar = lazyWithRetry(() => import('./ReadAloudBar.jsx'));
import QSourceChip from './QSourceChip.jsx';
import { followsExamPattern, holdsTopicChip, topicChipText, TOPIC_CHIP_WAIT, cautionChipShown } from '../lib/source-line.js';
import PinButton from './PinButton.jsx';
import { promptDialog, alertDialog } from '../lib/dialog.js';
import { sendFeedback } from '../lib/feedback-client.js';
import MatchDragDrop from './MatchDragDrop.jsx';
import MissCoach from './MissCoach.jsx';
import { MotionEnter, useMotionFeedback } from './MotionFeedback.jsx';
import { feedbackReaction, COMBO_MIN } from '../lib/mochi-reactions.js';
import { haptic } from '../lib/haptics.js';
import { playUiSound } from '../lib/ui-sound-loader.js';
import { useMotionPreferences } from '../hooks/useMotionPreferences.js';
import { motionIsReduced } from '../lib/motion-preferences.js';

// Q-flag persistence — stored in localStorage as { 'subject:id': { reason, ts } }.
// Cross-machine sync needs Supabase schema; deferred to a future session.
const FLAGS_KEY = 'vmx-q-flags';
// ─── Per-question stable option shuffle ────────────────────────────
// Palm lint audit 2026-05-20: `npm run lint:questions` flagged 17 topic
// groups with severe position bias (e.g. comp-repro-pregnancy 100% at
// index 0). Rather than rewrite every Q manually, we shuffle option
// order at render time so the correct-answer position is randomized.
//
// Requirements:
//  • Stable per Q — same shuffle every render so the user doesn't see
//    options jump after re-render / re-mount.
//  • Stable across navigation — answer index is mapped through the
//    permutation so `answers[q.id]` still stores the ORIGINAL index
//    (compatible with isCorrect / ResultsView / ReviewView untouched).
//  • Pure of q.id — same Q always gets same display order for a given
//    page-load (no jitter), but DIFFERENT users on DIFFERENT loads see
//    different orders (mulberry32 seeded by `(q.id ^ session-seed)`).
//
// Session seed = once per page-load in module scope, so a user revisiting
// the same Q within a session sees the same order; a new tab reseeds.
function readFlags() {
  try { return JSON.parse(window.localStorage.getItem(FLAGS_KEY) || '{}'); } catch { return {}; }
}
function writeFlags(map) {
  try { window.localStorage.setItem(FLAGS_KEY, JSON.stringify(map)); } catch {}
}

// The question type as the exam card's meta row names it.
const TYPE_LABEL = {
  mcq: 'ปรนัย',
  tf: 'ถูก-ผิด',
  fill: 'เติมคำ',
  tfc: 'ถูก-ผิด เขียนแก้',
  match: 'จับคู่',
  short: 'ตอบสั้น',
  essay: 'เขียนบรรยาย',
};

// Fill-in and tfc items checked with ตรวจคำตอบ in practice, by attempt and
// subject:id, for this page load. Outside the component because one instance
// serves the whole set (ExamView renders the card without a key) and a set may
// be revisited. The attempt is in the key: a check in one set does not reveal
// or lock the same question in another set, even one that opens answered.
const FILL_CHECKED = new Set();
const checkKeyOf = (sessionId, q) => `${sessionId || ''}|${q?.subject || '?'}:${q?.id}`;
/** Whether a fill-in or tfc item was checked in this attempt: the live tally counts a typed item only then. */
export const typedChecked = (q, sessionId = null) => FILL_CHECKED.has(checkKeyOf(sessionId, q));

export default function QuestionComponent({ promptRef, currentQ, currentAnswer, answerCurrent, isBookmarked, toggleBookmark, note, onNoteChange, showNote, setShowNote, revealAnswer, onOpenWiki, answerRun = 0, english = null, englishNote = null, ownerId = null, clock = null, timed = false, onTypedCheck = null, sessionId = null }) {
  // A verdict is fresh when this visit to the question began unanswered: the
  // student answered it just now. Coming back to a question answered earlier
  // shows its verdict again, but Mochi does not react and the phone stays
  // still. A new question id starts a new visit (this component is not
  // remounted between questions); recording it during render is idempotent.
  const visit = useRef({ id: null, startedAnswered: false });
  if (visit.current.id !== currentQ?.id) visit.current = { id: currentQ?.id, startedAnswered: isAnswered(currentAnswer) };
  const freshVerdict = !visit.current.startedAnswered && isAnswered(currentAnswer);
  // Count presses, not the value. This component is not remounted between
  // questions, so keying the "saved" bounce to isBookmarked replayed it on
  // plain navigation onto (or off) an already-bookmarked question — a save
  // confirmation for something the student never pressed.
  const [bookmarkPresses, setBookmarkPresses] = useState(0);
  const bookmarkMotion = useMotionFeedback('bookmark', bookmarkPresses);
  const compoundId = (currentQ?.subject || '?') + ':' + currentQ?.id;
  const figureSrc = safeImageUrl(currentQ?.image || currentQ?.imagePath);
  const figureAlt = currentQ?.imageAlt
    || `ภาพประกอบข้อ ${currentQ?.id || ''} วิชา ${currentQ?.subject || ''}`.trim();
  // A figure that would give the answer away belongs to the explanation: it
  // shows only after the answer is revealed, never above the options.
  const explainFigureSrc = safeImageUrl(currentQ?.explainImage);
  const explainFigure = explainFigureSrc ? (
    <ZoomableImage
      src={explainFigureSrc}
      alt={currentQ.explainImageAlt || `ภาพประกอบเฉลยข้อ ${currentQ?.id || ''}`.trim()}
      maxHeight={320}
    />
  ) : null;
  // The slide this answer rests on (docs/ANSWER-EVIDENCE.md). Its index and its
  // view load while the question is read, so it paints with the explanation.
  useEvidenceWarmup(currentQ?.subject);
  const evidence = <EvidenceSlot key={compoundId} q={currentQ} />;
  // The read-aloud (lib/read-aloud.js, loaded on the first tap) reads the
  // question, 'q', or its เหตุผล, 'explain'. Its state lives in a store small
  // enough to load with this card, so the buttons, the highlight and the bar
  // render before the engine arrives. Job ids carry the question's id.
  const jobPrefix = `${compoundId}:`;
  const reading = useSyncExternalStore(readAloud.subscribe, () => {
    const s = readAloud.get();
    return s.job?.id.startsWith(jobPrefix) ? `${s.job.what}|${s.kind || ''}|${s.option}` : '';
  }, () => '');
  const [readWhat = '', readKind = '', readOpt = '-1'] = reading.split('|');
  const readOption = readWhat === 'q' && readKind !== 'stem' ? Number(readOpt) : -1;
  const isSpeaking = readWhat === 'q';
  const engineRef = useRef(null);
  const loadingVoice = useRef(null);
  const [engine, setEngine] = useState(null);
  const stemRef = useRef(null);
  const explainRef = useRef(null);
  // Why the read-aloud could not start at all (its code did not load), { what, text }.
  const [ttsNote, setTtsNote] = useState(null);
  const [flagState, setFlagState] = useState(() => readFlags()[compoundId] || null);
  // The header line unfolds on a tap, for this question only.
  const [metaOpenFor, setMetaOpenFor] = useState(null);
  const metaOpen = metaOpenFor === compoundId;
  // The line is a button only while it is cut off (or open, so it can close). Where it
  // fits, on a phone where it wraps whole or on a wide card, a tap changed nothing on
  // screen and a screen reader heard "button, collapsed" on every question.
  const metaRef = useRef(null);
  const [metaCut, setMetaCut] = useState(false);
  const MetaLine = metaCut || metaOpen ? 'button' : 'div';
  const metaProps = MetaLine === 'button'
    ? { type: 'button', 'aria-expanded': metaOpen, onClick: () => setMetaOpenFor(metaOpen ? null : compoundId) }
    : {};
  useEffect(() => {
    const el = metaRef.current;
    if (!el) return undefined;
    const check = () => { if (!el.hasAttribute('data-open')) setMetaCut(metaLineCut(el)); };
    check();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [compoundId, MetaLine]);

  // Reset flag display when navigating to a new Q
  useEffect(() => { setFlagState(readFlags()[compoundId] || null); }, [compoundId]);

  // Leaving the question stops its read-aloud; where it stopped is kept for
  // the session, so coming back and pressing play resumes there.
  useEffect(() => () => {
    loadingVoice.current?.();
    loadingVoice.current = null;
    if (readAloud.get().job?.id.startsWith(jobPrefix)) engineRef.current?.stop();
    setTtsNote(null);
  }, [jobPrefix]);

  const loadEngine = () => (engineRef.current
    ? Promise.resolve(engineRef.current)
    : import('../lib/read-aloud.js').then((m) => { engineRef.current = m; setEngine(m); return m; }));
  const usedReadAloud = () => {
    try { return window.localStorage.getItem('vmx-tts-used') === '1'; } catch { return false; }
  };
  // The voice reads `say`: the stem together with the numbers that sit in the passage's table.
  const saysTable = wholeStem(currentQ) !== (currentQ?.q || '');
  // A matching stem shows without its old drag instruction (lib/match-stem.js); the voice
  // still reads the whole stem, so no phrase is marked in one that was shortened.
  const shownStem = displayStem(currentQ);
  const stemShortened = shownStem !== (currentQ?.q || '');
  // A long stem that ends on its question: the body above, the ask alone as the heading (rich-blocks.js splitStem).
  const stemShown = english?.q || shownStem;
  const stemSplit = useMemo(() => splitStem(stemShown), [stemShown]);
  // Main's English version (5.223.0) shows instead of the Thai text; the voice still reads Thai.
  const shownEnglishStem = Boolean(english?.q);
  const shownEnglishOptions = Array.isArray(english?.options);
  // Likewise an explanation laid out as steps: the voice reads the paragraph it was written as.
  const saysParagraph = wholeExplain(currentQ) !== (currentQ?.explain || '');
  // What a job reads: options in the order the student sees them, so
  // "ตัวเลือก B" is the row with the B chip.
  const jobFor = (what) => ({
    id: `${jobPrefix}${what}`,
    what,
    title: what === 'q' ? 'อ่านคำถาม' : 'อ่านเหตุผล',
    album: SUBJECTS.find((s) => s.id === currentQ.subject)?.name || '',
    subject: currentQ.subject,
    stem: wholeStem(currentQ),
    options: Array.isArray(currentQ.options) ? getShuffledOptions(currentQ).displayOptions.map(String) : [],
    explain: wholeExplain(currentQ),
    stemLabel: saysTable ? 'โจทย์และตาราง' : undefined,
    // The element a piece is read from, for the phrase highlight. An option's row for its label too.
    // A stem read from `say`, or an explanation read from `explainSay`, is not the text on screen, so no
    // phrase is marked in it.
    // The voice reads Thai: with the English stem or options on screen it marks no phrase in them.
    container: (kind, option = -1) => (kind === 'stem'
      // A fill-in stem holds its gap chips, so its text is not the text the voice reads.
      ? (what === 'q' ? (saysTable || stemShortened || shownEnglishStem || fillParts ? null : stemRef.current) : (saysParagraph ? null : explainRef.current))
      : (shownEnglishOptions ? null : stemRef.current?.closest('.vmx-question-card')?.querySelectorAll('.vmx-option')[option] || null)),
    // The element kept above the bar while a piece is read: the table, while the voice says its numbers.
    block: (kind, option = -1) => (kind === 'stem' && what === 'q' && saysTable ? passageRef.current : null)
      || (kind === 'stem' ? (what === 'q' ? stemRef.current : explainRef.current)
        : stemRef.current?.closest('.vmx-question-card')?.querySelectorAll('.vmx-option')[option] || null),
  });

  // A student who has used read-aloud before gets this question's first clip
  // fetched ahead (its เหตุผล's once the panel shows), so a tap starts at once.
  // Everyone else gets only the connection to the clip host opened (DNS, TCP
  // and TLS are three round trips on a phone network).
  useEffect(() => {
    if (!currentQ?.subject) return;
    if (canWarmQuestion()) {
      const pending = new AbortController();
      loadEngine().then((m) => m.warm(jobFor('q'), { clip: true, signal: pending.signal })).catch(() => {});
      return () => pending.abort();
    }
    try {
      if (!document.querySelector('link[rel="preconnect"][href="https://tts.vetmock.com"]')) {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = 'https://tts.vetmock.com';
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
      }
    } catch { /* a hint only */ }
    return undefined;
  }, [compoundId]); // eslint-disable-line react-hooks/exhaustive-deps -- once per question
  const warmExplain = () => {
    if (!usedReadAloud()) return;
    let clip = false;
    try { clip = window.localStorage.getItem('vmx-explain-listened') === '1'; } catch { /* private mode */ }
    loadEngine().then((m) => m.warm(jobFor('explain'), { clip })).catch(() => {});
  };
  // The question this card shows now: a tap's job starts only if the card
  // still shows it once the engine has loaded.
  const prefixNow = useRef(jobPrefix);
  prefixNow.current = jobPrefix;

  // The read-aloud code loads on the first press; start it on pointer-down
  // so the tap's own delay overlaps the download.
  const preloadTts = () => { loadEngine().catch(() => {}); };

  // A tap on the control that is reading stops it; on the other control of
  // the same question it switches (the engine stops the first).
  const speak = async (what) => {
    // CRITICAL: iOS lets audio start only inside the tap. Prime the
    // read-aloud's own element, and the live voices', before any await.
    if (readAloud.get().job?.id === `${jobPrefix}${what}`) { engineRef.current?.stop(); return; }
    loadingVoice.current?.();
    const release = loadingVoice.current = reserveReadAloud();
    primePlayer();
    unlockAudio();
    setTtsNote(null);
    if (what === 'explain') { try { window.localStorage.setItem('vmx-explain-listened', '1'); } catch { /* private mode */ } }
    const job = jobFor(what);
    try {
      const m = await loadEngine();
      // A student who moved on while the engine loaded hears nothing late.
      if (loadingVoice.current !== release || prefixNow.current !== jobPrefix) return;
      m.start(job);
    } catch {
      if (loadingVoice.current === release) setTtsNote({ what, text: 'อ่านออกเสียงไม่ได้ตอนนี้ ต่ออินเทอร์เน็ตแล้วลองกดอีกครั้ง' });
    } finally {
      if (loadingVoice.current === release) loadingVoice.current = null;
      release();
    }
  };

  // The เหตุผล row's read-aloud: a 44 px button drawn as a 32 px circle,
  // there from the panel's first paint, so nothing moves.
  const explainOn = readWhat === 'explain';
  const explainListen = currentQ?.explain ? (
    <button
      type="button"
      aria-label={explainOn ? 'หยุดอ่านออกเสียง' : 'อ่านเหตุผลออกเสียง'}
      aria-pressed={explainOn}
      className={`vmx-listen-btn${explainOn ? ' is-on' : ''}`}
      onClick={() => speak('explain')}
      onPointerDown={preloadTts}
      title={explainOn ? 'หยุดอ่าน' : 'อ่านออกเสียง'}
    >
      <span className="vmx-listen-dot"><NavIcon name={explainOn ? 'speaker-off' : 'speaker'} size={16} /></span>
    </button>
  ) : null;
  const explainNote = ttsNote?.what === 'explain' ? ttsNote.text : null;

  const toggleFlag = async () => {
    const map = readFlags();
    if (map[compoundId]) {
      delete map[compoundId];
      writeFlags(map);
      setFlagState(null);
    } else {
      const reason = await promptDialog({
        title: 'แจ้งปัญหาข้อนี้',
        body: 'กรอกรายละเอียดสั้นๆ เช่น เฉลยผิด, ภาษางง, ตัวเลือกซ้ำ',
        placeholder: 'อธิบายสั้นๆ',
        maxLength: 200,
        multiline: true,
        confirmLabel: 'แจ้งปัญหา',
      });
      if (!reason || !reason.trim()) return;
      const entry = { reason: reason.trim().slice(0, 200), ts: Date.now() };
      map[compoundId] = entry;
      writeFlags(map);
      setFlagState(entry);
      // Whether the mark landed: a full or blocked localStorage drops the
      // write silently, and then its absence after the send means nothing.
      const stored = readFlags()[compoundId]?.ts === entry.ts;
      // The report must actually REACH someone — for a long time this only
      // wrote localStorage, so students typed out real complaints about
      // wrong answer keys and nobody was ever told. The local flag above stays
      // as the student's own marker either way.
      //
      // Check that it actually ARRIVED. Fire-and-forget marked the question
      // as reported whatever happened, so a rate limit, an outage or simply
      // being offline left the student believing the team had been told when
      // nobody had — the same silence this button exists to end, one level
      // quieter. The client names the cause in the same sentence the feedback
      // page and the VetWiki concern box use: at the daily cap that is
      // "tomorrow, or email", never "try again later".
      const sent = await sendFeedback({
        type: 'content',
        subject: `แจ้งปัญหาข้อสอบ ${compoundId}`,
        message: `${entry.reason}\n\nข้อ: ${compoundId}\nโจทย์: ${String(currentQ?.q || '').slice(0, 300)}`,
      });
      if (!sent.ok) {
        console.warn('[flag] report not delivered:', sent.status, sent.reason);
        // Read the flags again: the student may have flagged another question
        // or withdrawn this one while the request was out, and the copy read
        // before it would write that back over them.
        const latest = readFlags();
        if (latest[compoundId]?.ts === entry.ts) {
          latest[compoundId] = { ...entry, delivered: false };
          writeFlags(latest);
        } else if (stored) {
          // Withdrawn meanwhile (and perhaps raised again, which sends its
          // own report): nothing of this one is left to warn about.
          return;
        }
        alertDialog({
          title: 'ส่งรายงานไม่สำเร็จ',
          body: `เครื่องหมายบนข้อนี้บันทึกไว้ในเครื่องแล้ว แต่ยังส่งถึงทีมงานไม่ได้ ${sent.messageTh}`,
        });
      }
    }
  };

  // Passage panel (a case, or a reading passage) — handled by CasePane
  // (./case/CasePane.jsx). It owns its open state, the account's marks on the
  // case and the full-screen reading sheet.
  // We just hold a ref so the mobile FAB can scroll the passage into
  // view when the user taps "📄 Passage".
  const passageRef = useRef(null);

  // A written answer's เฉลย inside the session (AnswerReveal): when the
  // student has chosen "เฉลยได้ทันที", a button under the box opens the
  // keyword checklist and the model answer for this question; otherwise
  // nothing shows until the review, as before. ExamView never passes
  // revealAnswer, so a timed paper is untouched. Scoring is unchanged.
  const [writtenTiming, setWrittenTiming] = useRevealTiming();
  const [writtenRevealed, setWrittenRevealed] = useState(false);
  useEffect(() => { setWrittenRevealed(false); }, [currentQ.id]);
  const writtenReveal = Boolean(revealAnswer) && (currentQ.type === 'short' || currentQ.type === 'essay');
  const writtenRevealBar = writtenReveal ? (
    <div className="vmx-written-reveal-bar">
      <RevealTimingToggle mode={writtenTiming} onChange={setWrittenTiming} rowLabel={REVEAL_LABELS.writtenRow} endLabel={REVEAL_LABELS.end} />
      {writtenTiming === REVEAL_ROW && !writtenRevealed && (
        <button type="button" className="vmx-written-reveal-btn" onClick={() => setWrittenRevealed(true)}>ดูเฉลยข้อนี้</button>
      )}
    </div>
  ) : null;
  // The caution chip: a key in dispute (severity major) and nothing else, with
  // the key and never before it, in whichever reveal the question type has. A
  // minor flag is a note in the source panel.
  const cautionChip = cautionChipShown(currentQ.flag)
    ? <FlagChip key={`flag:${compoundId}`} flag={currentQ.flag} revealed />
    : null;
  const writtenRevealPanel = writtenReveal && writtenTiming === REVEAL_ROW && writtenRevealed
    ? <>{cautionChip}<WrittenReveal q={currentQ} answer={currentAnswer} subject={currentQ.subject} evidence={evidence} /></>
    : null;

  // Word count for essay-type writing questions
  const essayText = (currentQ.type === 'essay' && typeof currentAnswer === 'string') ? currentAnswer : '';
  const essayWords = essayText.trim() ? essayText.trim().split(/\s+/).length : 0;
  const target = currentQ.target_words || 150;
  const softMax = currentQ.soft_max_words || 180;
  const hardMax = currentQ.hard_max_words || 200;

  // ─── Instant feedback (โหมดฝึก) ────────────────────────────────
  // When `revealAnswer` is on (practice modes only — ExamView never
  // sets it in exam mode), choice questions reveal their verdict the
  // moment they are answered: correct option glows green, a wrong pick
  // glows red and locks, and q.explain shows inline. A fill-in item waits
  // for its ตรวจคำตอบ press (revealing while half-typing a blank would
  // flash misleading ✗ marks); match and the written kinds have their own
  // timing (AnswerReveal.jsx).
  const mcqRevealed = Boolean(revealAnswer)
    && currentQ.type === 'mcq'
    && typeof currentAnswer === 'number';
  const tfRevealed = Boolean(revealAnswer)
    && currentQ.type === 'tf'
    && (currentAnswer === true || currentAnswer === false);
  const tfOk = tfRevealed && currentAnswer === currentQ.answer;
  const mcqOk = mcqRevealed && currentAnswer === currentQ.answer;
  // Whether this question's key is on screen: a choice question's verdict, a
  // matching set with every row filled (MatchDragDrop's own rule), or a
  // written answer's เฉลย opened under its box. Until then the source line
  // names only the kind of source, because the full one can give the key
  // away. When the key waits for the end of the set (a timed paper, or
  // practice with instant answers off) nothing reveals here; Review shows
  // the full source.
  const matchFilled = currentQ.type === 'match' && Array.isArray(currentQ.pairs) && currentQ.pairs.length > 0
    && currentAnswer && typeof currentAnswer === 'object'
    && Object.values(currentAnswer).filter(Boolean).length === currentQ.pairs.length;
  // A fill-in item is typed, so it is answered when the student says so:
  // ตรวจคำตอบ, once every blank holds text, in practice only. The check is
  // kept for this page load (FILL_CHECKED) and locks the blanks, or the key
  // just read could be typed in and scored as the student's own. Emptied
  // blanks are a fresh start of the same question (a new set).
  const fillComplete = currentQ.type === 'fill' && Array.isArray(currentQ.blanks) && currentQ.blanks.length > 0
    && Array.isArray(currentAnswer) && currentQ.blanks.every((_, i) => String(currentAnswer[i] ?? '').trim().length > 0);
  const checkKey = checkKeyOf(sessionId, currentQ);
  if (currentQ.type === 'fill' && !isAnswered(currentAnswer)) FILL_CHECKED.delete(checkKey);
  const [fillCheckedNow, setFillCheckedNow] = useState(null);
  // Fill follows the written answers' timing: with เฉลยหลังส่งทั้งชุด it waits for the review.
  // An item already checked stays checked and locked when the timing is switched on another card,
  // or the key just read could be typed in.
  const fillRow = Boolean(revealAnswer) && writtenTiming === REVEAL_ROW;
  const fillRevealed = Boolean(revealAnswer) && fillComplete && FILL_CHECKED.has(checkKey);
  const fillOk = fillRevealed && isCorrect(currentQ, currentAnswer);
  const fillReport = fillRevealed ? fillBlankReport(currentQ, currentAnswer) : [];
  const fillRight = fillReport.filter((b) => b.ok).length;
  const fillCount = currentQ.type === 'fill' && Array.isArray(currentQ.blanks) ? currentQ.blanks.length : 0;
  const fillDone = fillCount ? fillFilledCount(currentQ, currentAnswer) : 0;
  // The stem cut at its gaps, so each gap is a numbered place that shows what
  // was typed for it. A stem whose gaps do not match its blanks keeps its
  // underscores and the fields are named by number alone.
  const fillParts = useMemo(
    () => (fillCount ? fillStemParts(stemShown, fillCount) : null),
    [stemShown, fillCount],
  );
  // Blanks that may swap places, group by group: a swap is marked right only inside its group.
  const fillGroups = useMemo(() => fillUnorderedGroups(currentQ).filter((g) => g.length > 1), [currentQ]);
  const fillInputId = (i) => `vmx-fill-${currentQ.subject}-${currentQ.id}-${i}`;
  const fillTyped = (i) => String((Array.isArray(currentAnswer) && currentAnswer[i]) || '');
  // The first blank still empty, looking from the one after `from` and around.
  const fillNextEmpty = (from) => {
    for (let step = 1; step <= fillCount; step++) {
      const i = (from + step) % fillCount;
      if (!fillTyped(i).trim()) return i;
    }
    return -1;
  };
  const focusFill = (i) => { try { document.getElementById(fillInputId(i))?.focus(); } catch { /* no document */ } };
  const checkFill = () => {
    if (!fillRow || FILL_CHECKED.has(checkKey)) return;
    // Pressed with a blank still empty: go to that blank. The count under the
    // fields already says how many are left.
    if (!fillComplete) { focusFill(fillNextEmpty(-1)); return; }
    FILL_CHECKED.add(checkKey);
    setFillCheckedNow(compoundId);
    onTypedCheck?.();
    const report = fillBlankReport(currentQ, currentAnswer);
    if (isCorrect(currentQ, currentAnswer)) playUiSound('correct');
    else if (!report.some((blank) => blank.ok)) playUiSound('wrong');
  };
  // Enter goes to the next empty blank. With none left it checks (practice),
  // and in a timed paper it only puts the keyboard away.
  const fillEnter = (e, i) => {
    if (e.key !== 'Enter' || e.nativeEvent?.isComposing) return;
    e.preventDefault();
    if (fillRevealed) return;
    const next = fillTyped(i).trim() ? fillNextEmpty(i) : -1;
    if (next !== -1 && next !== i) { focusFill(next); return; }
    if (!fillTyped(i).trim()) return;
    if (fillRow) checkFill(); else e.currentTarget.blur?.();
  };
  // True or false with a written correction waits for ตรวจคำตอบ as fill does: the verdict must
  // not show before the correction is typed. Same check record, same lock once checked.
  const isTfc = currentQ.type === 'tfc';
  const tfcComplete = isTfc && fillFilled(currentQ, currentAnswer);
  if (isTfc && !isAnswered(currentAnswer)) FILL_CHECKED.delete(checkKey);
  const tfcRevealed = isTfc && Boolean(revealAnswer) && tfcComplete && FILL_CHECKED.has(checkKey);
  const tfcOut = tfcRevealed ? tfcOutcome(currentQ, currentAnswer) : null;
  const tfcFieldId = `vmx-tfc-${currentQ.subject}-${currentQ.id}`;
  const checkTfc = () => {
    if (!fillRow || FILL_CHECKED.has(checkKey)) return;
    // ผิด with nothing written: go to the field. Nothing picked: the buttons are right above.
    if (!tfcComplete) { try { document.getElementById(tfcFieldId)?.focus(); } catch { /* no document */ } return; }
    FILL_CHECKED.add(checkKey);
    setFillCheckedNow(compoundId);
    onTypedCheck?.();
    const outcome = tfcOutcome(currentQ, currentAnswer);
    if (outcome.correct) playUiSound('correct');
    else if (!outcome.verdict) playUiSound('wrong');
  };
  const tfcHeadline = !tfcOut || tfcOut.correct ? null
    : tfcOut.verdict ? '◐ ตัดสินถูก แต่คำที่แก้ยังไม่ตรง'
      : currentQ.answer === true ? '✗ ข้อความนี้ถูกอยู่แล้ว' : '✗ ข้อความนี้ผิด';
  const keyShown = mcqRevealed || tfRevealed || fillRevealed || tfcRevealed || Boolean(revealAnswer && matchFilled) || Boolean(writtenRevealPanel);
  // The header line in words, for the hover title: a held topic stays out
  // until the key is shown, as on the line itself.
  const metaTitle = (() => {
    const subj = SUBJECTS.find((x) => x.id === currentQ.subject);
    const topic = currentQ.topic && subj?.topics?.find((t) => t.id === currentQ.topic);
    return [
      TYPE_LABEL[currentQ.type], subj?.name || currentQ.subject,
      topic && (keyShown || !holdsTopicChip(currentQ)) ? topicChipText(topic.label) : null,
      examScopeLabel(scopeOfQuestion(currentQ)), followsExamPattern(currentQ) ? 'อิงแนวเดิม' : null,
    ].filter(Boolean).join(', ');
  })();
  const essayBarColor =
    essayWords === 0 ? 'var(--clr-border)' :
    essayWords > hardMax ? 'var(--clr-rose)' :
    essayWords > softMax ? 'var(--clr-gold)' :
    'var(--clr-sage)';
  // Fill tokens belong to the progress bar; the number needs text contrast.
  const essayTextColor =
    essayWords === 0 ? 'var(--clr-ink-soft)' :
    essayWords > hardMax ? 'var(--clr-rose-text)' :
    essayWords > softMax ? 'var(--clr-gold-text)' :
    'var(--clr-sage-text)';

  // FAB action — smooth scroll passage into view, and open it if the
  // student had hidden it: a button that brings back a closed box brings back nothing.
  const [passageNudge, setPassageNudge] = useState(0);
  // The way back to the passage shows only while the passage is off screen: floating over the
  // table it names, it covered the table's last cells. (The bottom 140 px belong to the action row.)
  const [passageInView, setPassageInView] = useState(true);
  const hasPassage = Boolean(currentQ.passage);
  useEffect(() => {
    const el = passageRef.current;
    if (!hasPassage || !el || typeof IntersectionObserver === 'undefined') { setPassageInView(false); return undefined; }
    setPassageInView(true);
    const seen = new IntersectionObserver(([entry]) => setPassageInView(entry.isIntersecting), { rootMargin: '0px 0px -140px 0px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, [compoundId, hasPassage]);
  const focusPassage = () => {
    setPassageNudge((n) => n + 1);
    // CasePane opens in this same render (see its openSignal), so by the next frame the table is
    // on the page and the scroll measures where it really is. A student who turned motion down gets
    // a jump: an explicit 'smooth' would override the page's own setting.
    requestAnimationFrame(() => {
      try {
        passageRef.current?.scrollIntoView({ behavior: motionIsReduced() ? 'auto' : 'smooth', block: 'start' });
      } catch {
        passageRef.current?.scrollIntoView();
      }
    });
  };

  // Header (bookmark + note + badge + image) renders at top regardless
  // of layout. Below it, when a passage exists, the passage and the
  // question content split into a 2-column grid on wide screens (CSS
  // class `vmx-q-with-passage` does the responsive switch — see
  // styles.js). On narrow screens they stack as before, plus a FAB
  // appears for one-tap "back to passage" access.
  const passageBlock = currentQ.passage && (
    <div ref={passageRef} className={`vmx-q-passage-pane${saysTable && readWhat === 'q' && readKind === 'stem' ? ' is-reading' : ''}`}>
      <CaseSlot
        text={currentQ.passage}
        title={currentQ.passage_title}
        subject={currentQ.subject}
        ownerId={ownerId}
        questionKey={compoundId}
        defaultOpen={true}
        openSignal={passageNudge}
        ask={stemSplit ? stemSplit.askText : stemShown}
        stemBody={stemSplit ? stemSplit.bodyText : ''}
        figure={figureSrc ? { src: figureSrc, alt: figureAlt, caption: currentQ.imageCaption } : null}
        clock={clock}
      />
    </div>
  );

  const contentBlock = (
    <div className="vmx-q-content-pane" ref={promptRef} tabIndex={-1}>
      {fillParts ? (
        // A fill-in stem: each gap is a numbered place, and shows the words typed for it.
        <h2 ref={stemRef} className={`vmx-qtext vmx-fill-stem${readWhat === 'q' && readKind === 'stem' ? ' is-reading' : ''}`}>
          {fillParts.texts.map((t, i) => (
            <Fragment key={i}>
              {t ? <TermLinkedRichText text={t} subject={currentQ.subject} /> : null}
              {i < fillCount && (() => {
                const typed = fillTyped(i).trim();
                const mark = fillRevealed ? (fillReport[i]?.ok ? ' is-ok' : ' is-no') : '';
                return (
                  <span className={`vmx-fill-gap${typed ? ' is-typed' : ''}${mark}`}>
                    <span className="vmx-sr-only">{`ช่องที่ ${i + 1}${typed ? ': ' : ' ยังว่าง'}`}</span>
                    <span className="n" aria-hidden="true">{i + 1}</span>
                    {typed ? <span className="t">{typed}</span> : null}
                  </span>
                );
              })()}
            </Fragment>
          ))}
        </h2>
      ) : stemSplit ? (
        <SplitStem
          text={stemShown}
          split={stemSplit}
          stemRef={stemRef}
          className={readWhat === 'q' && readKind === 'stem' ? 'is-reading' : ''}
          renderText={(t) => <TermLinkedRichText text={t} subject={currentQ.subject} />}
          ask={(content) => <h2 className="vmx-qtext">{content}</h2>}
        />
      ) : (
        <h2 ref={stemRef} className={`vmx-qtext${readWhat === 'q' && readKind === 'stem' ? ' is-reading' : ''}`}><TermLinkedRichText text={stemShown} subject={currentQ.subject} /></h2>
      )}
      {englishNote && !english && <p className="vmx-en-missing">{englishNote}</p>}

      {showNote && (
        <div className="vmx-note-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <div style={{ fontSize: 12, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-mono)' }}>NOTE</div>
            <VoiceInputButton
              size={26}
              onAppend={(text) => {
                const cur = note || '';
                const sep = cur && !cur.endsWith(' ') && !cur.endsWith('\n') ? ' ' : '';
                onNoteChange((cur + sep + text).slice(0, 5000));
              }}
            />
          </div>
          <textarea className="vmx-note-textarea" aria-label="บันทึกส่วนตัวสำหรับข้อนี้" value={note || ''} onChange={(e) => onNoteChange(e.target.value.slice(0, 5000))} placeholder="จดโน้ตที่นี่..." maxLength={5000} />
        </div>
      )}

      {currentQ.type === 'mcq' && (
        <>
          <MCQOptions
            currentQ={currentQ}
            currentAnswer={currentAnswer}
            answerCurrent={answerCurrent}
            revealed={mcqRevealed}
            readingOption={readOption}
            english={english}
          />
          {mcqRevealed && (
            <InstantFeedback
              // One panel per question: moving between two answered
              // questions used to keep the first one's panel, and with it
              // "answered just now".
              key={compoundId}
              ok={mcqOk}
              run={answerRun}
              fresh={freshVerdict}
              correctNode={Array.isArray(currentQ.options) && <RichText text={(english && english.options && english.options[currentQ.answer]) || currentQ.options[currentQ.answer]} />}
              explain={currentQ.explain} listen={explainListen} listenNote={explainNote} explainRef={explainRef} reading={explainOn} onShown={warmExplain}
              figure={explainFigure}
              evidence={evidence}
              subject={currentQ.subject}
              foldOtherOptions
              caution={cautionChip}
              coach={!mcqOk && <MissCoach key={currentQ.id} q={currentQ} chosen={currentAnswer} />}
              wikiLink={onOpenWiki && <WikiLinkForQuestion q={currentQ} onOpenWiki={onOpenWiki} correct={mcqOk} />}
            />
          )}
        </>
      )}

      {currentQ.type === 'tf' && (() => {
        // Reveal classes mirror MCQOptions: the correct button glows
        // green, a wrong PICK glows red (an unpicked incorrect option
        // stays neutral); both lock once revealed.
        const tfClass = (isAnswer) => {
          if (!tfRevealed) return '';
          if (currentQ.answer === isAnswer) return 'reveal-correct';
          return currentAnswer === isAnswer ? 'reveal-wrong' : '';
        };
        // The words carry the choice: no tick or cross in the labels. "✓ True"
        // and "✗ False" put a tick on the red button and a cross on the green
        // one whenever the key was False and the pick True, and for a
        // protanope, or in forced colours, the two fills read the same. After
        // the key each button says in words what it is, with the marks an MCQ
        // row gets: ✓ on the key, ✗ on a wrong pick.
        const tfMark = (value) => {
          if (!tfRevealed) return null;
          const isKey = currentQ.answer === value;
          const picked = currentAnswer === value;
          if (isKey) return picked ? { mark: '✓ เฉลย, คุณตอบ', said: 'เฉลย และคุณตอบข้อนี้' } : { mark: '✓ เฉลย', said: 'เฉลย' };
          return picked ? { mark: '✗ คุณตอบ', said: 'คุณตอบข้อนี้ ไม่ใช่เฉลย' } : null;
        };
        const correctIsTrue = currentQ.answer === true;
        return (
          <>
            <div className="vmx-tf-row" role="group" aria-label="เลือกคำตอบ True หรือ False">
              {[true, false].map((value) => {
                const mark = tfMark(value);
                return (
                  <button
                    key={value ? 'true' : 'false'}
                    type="button"
                    aria-pressed={currentAnswer === value}
                    aria-disabled={tfRevealed || undefined}
                    // Read as a sentence, not "True✓ เฉลย".
                    aria-label={mark ? `${value ? 'True' : 'False'}, ${mark.said}` : undefined}
                    className={`vmx-tf-btn ${currentAnswer === value ? (value ? 'selected-true' : 'selected-false') : ''} ${tfClass(value)}`}
                    onClick={() => { if (tfRevealed) return; answerCurrent(value); }}
                  >
                    {value ? 'True' : 'False'}
                    {mark && <> <span className="vmx-tf-mark">{mark.mark}</span></>}
                  </button>
                );
              })}
            </div>
            {tfRevealed && (
              <InstantFeedback
                key={compoundId}
                ok={tfOk}
                run={answerRun}
                fresh={freshVerdict}
                correctNode={<>{correctIsTrue ? 'True' : 'False'}</>}
                caution={cautionChip}
                // Say what the statement was even when the student got it
                // right: on a true/false question "คุณตอบถูก" and "ข้อความนี้ผิด"
                // are both true at once, and only one of them was on screen.
                alwaysShowCorrect
                explain={currentQ.explain} listen={explainListen} listenNote={explainNote} explainRef={explainRef} reading={explainOn} onShown={warmExplain}
                figure={explainFigure}
                evidence={evidence}
                subject={currentQ.subject}
                wikiLink={onOpenWiki && <WikiLinkForQuestion q={currentQ} onOpenWiki={onOpenWiki} correct={tfOk} />}
              />
            )}
          </>
        );
      })()}

      {currentQ.type === 'fill' && (
        <div className="vmx-fill-row">
          {fillGroups.length > 0 && (
            <p className="vmx-fill-order">
              {fillGroups.length === 1 && fillGroups[0].length === fillCount
                ? 'ตอบสลับลำดับได้'
                : fillGroups.map((g) => `ช่อง ${g.map((i) => i + 1).join(', ')} ตอบสลับลำดับได้`).join(' ')}
            </p>
          )}
          <div className="vmx-fill-fields">
            {currentQ.blanks.map((_, i) => {
              const head = fillParts && fillCount > 1 ? fillHead(fillParts.heads[i]) : null;
              const report = fillRevealed ? fillReport[i] : null;
              const wrong = report && !report.ok;
              const keyId = `${fillInputId(i)}-key`;
              const typed = fillTyped(i);
              const more = !typed.trim() ? fillNextEmpty(i) !== i && fillNextEmpty(i) !== -1 : fillNextEmpty(i) !== -1;
              return (
                <div key={i} className={`vmx-fill-field${fillBlankNumeric(currentQ, i) ? ' is-num' : ''}${report ? (report.ok ? ' is-ok' : ' is-no') : ''}`}>
                  <label className="vmx-fill-label" htmlFor={fillInputId(i)}>
                    {fillCount > 1 ? <span className="n" aria-hidden="true">{i + 1}</span> : null}
                    <span className="w">
                      {fillCount === 1 ? 'คำตอบ' : head?.label || `ช่องที่ ${i + 1}`}
                    </span>
                  </label>
                  <div className="vmx-fill-input-wrap">
                    <input id={fillInputId(i)} type="text" className="vmx-fill-input" value={typed}
                      aria-label={fillCount > 1 ? `ช่องที่ ${i + 1} จาก ${fillCount}${head?.said ? `, ${head.said}` : ''}` : undefined}
                      readOnly={fillRevealed}
                      aria-invalid={wrong ? true : undefined}
                      aria-describedby={report && (wrong || report.alt) ? keyId : undefined}
                      autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off"
                      inputMode={fillBlankDecimal(currentQ, i) ? 'decimal' : undefined}
                      maxLength={TYPED_MAX_CHARS}
                      enterKeyHint={more ? 'next' : 'done'}
                      onChange={(e) => { if (fillRevealed) return; const arr = Array.isArray(currentAnswer) ? [...currentAnswer] : []; arr[i] = e.target.value; answerCurrent(arr); }}
                      onKeyDown={(e) => fillEnter(e, i)} />
                    {/* The mark sits inside the field's own right edge, kept free from the start, so nothing narrows on the check. */}
                    {report && (
                      <span className={`vmx-fill-mark ${report.ok ? 'is-ok' : 'is-no'}`}>{report.ok ? '✓ ถูก' : '✗ ผิด'}</span>
                    )}
                  </div>
                  {wrong && <p id={keyId} className="vmx-fill-keyline"><span className="k">เฉลย:</span> <RichText text={report.key} /></p>}
                  {report && report.ok && report.alt && <p id={keyId} className="vmx-fill-altline">เฉลยเขียนว่า <RichText text={report.key} /></p>}
                </div>
              );
            })}
          </div>
          {!fillRevealed && fillCount > 1 && (
            <p id={`${fillInputId(0)}-count`} className="vmx-fill-count" role="status">เติมแล้ว {fillDone} จาก {fillCount} ช่อง</p>
          )}
          {revealAnswer && !fillRevealed && (
            <div className="vmx-fill-actions">
              {fillRow && (
                // Never a dead button: with a blank still empty it is drawn quiet, and a press goes to that blank.
                <button type="button" className={fillComplete ? 'vmx-fill-check' : 'vmx-fill-check is-waiting'} aria-describedby={!fillComplete && fillCount > 1 ? `${fillInputId(0)}-count` : undefined} onClick={checkFill}>ตรวจคำตอบ</button>
              )}
              <RevealTimingToggle mode={writtenTiming} onChange={setWrittenTiming} rowLabel={REVEAL_LABELS.writtenRow} endLabel={REVEAL_LABELS.end} />
            </div>
          )}
          {fillRevealed && (
            <InstantFeedback
              key={compoundId}
              ok={fillOk}
              // Partly right has its own mark and colour, as Review draws it (◐ 2/3): a cross read as all wrong.
              // Each wrong blank has its key right under it, so the panel does not print the key again.
              headline={fillOk ? null : fillRight > 0 ? `◐ ถูก ${fillRight} จาก ${fillCount} ช่อง` : '✗ ยังไม่ถูก'}
              partial={!fillOk && fillRight > 0}
              focusOnShow
              caution={cautionChip}
              run={answerRun}
              fresh={fillCheckedNow === compoundId}
              correctNode={null}
              explain={currentQ.explain} listen={explainListen} listenNote={explainNote} explainRef={explainRef} reading={explainOn} onShown={warmExplain}
              figure={explainFigure}
              evidence={evidence}
              subject={currentQ.subject}
              wikiLink={onOpenWiki && <WikiLinkForQuestion q={currentQ} onOpenWiki={onOpenWiki} correct={fillOk} />}
            />
          )}
        </div>
      )}

      {isTfc && (
        <div className="vmx-fill-row">
          <TfcControls
            q={currentQ} answer={currentAnswer} answerCurrent={answerCurrent} revealed={tfcRevealed} outcome={tfcOut} fieldId={tfcFieldId} draftKey={checkKey}
            onEnter={(e) => { if (fillRow) checkTfc(); else if (tfcText(currentAnswer).trim()) e.currentTarget.blur?.(); }}
          />
          {revealAnswer && !tfcRevealed && (
            <div className="vmx-fill-actions">
              {fillRow && (
                <button type="button" className={tfcComplete ? 'vmx-fill-check' : 'vmx-fill-check is-waiting'} onClick={checkTfc}>ตรวจคำตอบ</button>
              )}
              <RevealTimingToggle mode={writtenTiming} onChange={setWrittenTiming} rowLabel={REVEAL_LABELS.writtenRow} endLabel={REVEAL_LABELS.end} />
            </div>
          )}
          {tfcRevealed && (
            <InstantFeedback
              key={compoundId}
              ok={tfcOut.correct}
              headline={tfcHeadline}
              partial={!tfcOut.correct && tfcOut.verdict}
              focusOnShow
              caution={cautionChip}
              run={answerRun}
              fresh={fillCheckedNow === compoundId}
              // A false statement always shows its corrected sentence, a right answer included.
              alwaysShowCorrect={currentQ.answer === false}
              correctNode={<TfcKey q={currentQ} />}
              explain={currentQ.explain} listen={explainListen} listenNote={explainNote} explainRef={explainRef} reading={explainOn} onShown={warmExplain}
              figure={explainFigure}
              evidence={evidence}
              subject={currentQ.subject}
              wikiLink={onOpenWiki && <WikiLinkForQuestion q={currentQ} onOpenWiki={onOpenWiki} correct={tfcOut.correct} />}
            />
          )}
        </div>
      )}

      {currentQ.type === 'match' && (
        <MatchDragDrop
          currentQ={currentQ}
          currentAnswer={currentAnswer}
          answerCurrent={answerCurrent}
          revealAnswer={revealAnswer}
          caution={revealAnswer ? cautionChip : null}
        />
      )}

      {revealAnswer && matchFilled && evidence}

      {/* Short answer — free-form text input. Auto-grade does loose
          keyword matching against q.keywords; user can also self-grade
          or self-grade in Review since open-text grading is fuzzy. */}
      {currentQ.type === 'short' && (
        <div className="vmx-fill-row">
          <div className="vmx-fill-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <label htmlFor={`vmx-short-${currentQ.subject}-${currentQ.id}`}>คำตอบของคุณ (พิมพ์ตอบสั้นๆ)</label>
            <VoiceInputButton
              size={28}
              onAppend={(text) => {
                const cur = typeof currentAnswer === 'string' ? currentAnswer : '';
                const sep = cur && !cur.endsWith(' ') ? ' ' : '';
                answerCurrent((cur + sep + text).slice(0, 1000));
              }}
            />
          </div>
          <textarea
            id={`vmx-short-${currentQ.subject}-${currentQ.id}`}
            className="vmx-fill-input"
            value={typeof currentAnswer === 'string' ? currentAnswer : ''}
            onChange={(e) => answerCurrent(e.target.value.slice(0, 1000))}
            placeholder="เขียนคำตอบสั้น ๆ 1 ถึง 3 ประโยค หรือกดไมค์เพื่อพูด"
            rows={3}
            style={{ minHeight: 70, fontFamily: 'inherit', resize: 'vertical', width: '100%', boxSizing: 'border-box', padding: 10 }}
            maxLength={1000}
          />
          <div style={{ marginTop: 4, fontSize: 14, color: 'var(--clr-ink-soft)', fontVariantNumeric: 'tabular-nums' }}>
            {(typeof currentAnswer === 'string' ? currentAnswer.length : 0).toLocaleString('th-TH')} / 1,000 ตัวอักษร
          </div>
          {/* Optional third way in: handwriting, transcribed into the same
              box so the student edits it before it is graded. */}
          <HandwritingInput
            key={compoundId}
            maxChars={1000}
            onText={(text) => {
              const cur = typeof currentAnswer === 'string' ? currentAnswer : '';
              const sep = cur && !cur.endsWith('\n') ? '\n' : '';
              answerCurrent((cur + sep + text).slice(0, 1000));
            }}
          />
          {writtenRevealBar}
          {writtenRevealPanel}
        </div>
      )}

      {/* Essay / Summary — full writing question with live word counter.
          target_words / soft_max_words / hard_max_words drive the bar
          color (sage → gold → rose) so the user self-regulates length
          against the Final's penalty zones. */}
      {currentQ.type === 'essay' && (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
            <div className="vmx-fill-label" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <label htmlFor={`vmx-essay-${currentQ.subject}-${currentQ.id}`}>Your summary</label>
              <VoiceInputButton
                size={28}
                lang={(currentQ.passage_lang === 'en' || currentQ.lang === 'en') ? 'en-US' : 'th-TH'}
                onAppend={(text) => {
                  const cur = essayText || '';
                  const sep = cur && !cur.endsWith(' ') ? ' ' : '';
                  answerCurrent((cur + sep + text).slice(0, 5000));
                }}
              />
            </div>
            <div style={{ fontVariantNumeric: 'tabular-nums', fontSize: 14, color: 'var(--clr-ink-soft)' }}>
              <strong style={{ color: essayTextColor }}>{essayWords}</strong>
              <span> / target {target} words</span>
              {essayWords > hardMax && <span style={{ color: 'var(--clr-rose-text)' }}>, −2 pts (เกิน {hardMax})</span>}
              {essayWords > softMax && essayWords <= hardMax && <span style={{ color: 'var(--clr-gold-text)' }}>, −1 pt (เกิน {softMax})</span>}
            </div>
          </div>
          <textarea
            id={`vmx-essay-${currentQ.subject}-${currentQ.id}`}
            value={essayText}
            onChange={(e) => answerCurrent(e.target.value.slice(0, 5000))}
            placeholder={`เขียน summary ~${target} คำ — ใช้ paraphrasing techniques (เปลี่ยน synonyms, structure, ฯลฯ), จับ main idea + key supporting details, ห้ามใส่ opinion`}
            rows={12}
            maxLength={5000}
            style={{
              width: '100%', boxSizing: 'border-box',
              minHeight: 240, padding: 12, fontFamily: 'inherit', fontSize: 16, lineHeight: 1.6,
              border: '1px solid var(--clr-border)', borderRadius: 10, background: 'var(--clr-bg)', color: 'var(--clr-ink)',
              resize: 'vertical',
            }}
          />
          <HandwritingInput
            key={compoundId}
            maxChars={5000}
            onText={(text) => {
              const cur = essayText || '';
              const sep = cur && !cur.endsWith('\n') ? '\n' : '';
              answerCurrent((cur + sep + text).slice(0, 5000));
            }}
          />
          {writtenRevealBar}
          {writtenRevealPanel}
          {/* Word-count bar (visual) */}
          <div style={{ marginTop: 8, height: 4, background: 'var(--clr-surface-2)', borderRadius: 999, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${Math.min(100, (essayWords / hardMax) * 100)}%`,
                background: essayBarColor,
                transition: 'width 0.2s, background 0.2s',
              }}
            />
          </div>
          <div style={{ marginTop: 6, fontSize: 14, color: 'var(--clr-ink-soft)', lineHeight: 1.5 }}>
            Target: <strong>{target}</strong> words, Soft cap: <strong>{softMax}</strong> (penalty −1), Hard cap: <strong>{hardMax}</strong> (penalty −2)
          </div>
        </div>
      )}

      {/* Trust layer — source / verified / examOrigin / flag.
          Collapsed by default to keep the card clean; tap to expand once the
          key is on screen. Keyed per question: an open panel on one question
          used to stay open on the next. */}
      <QSourceChip key={`source:${compoundId}`} q={currentQ} revealed={keyShown} />
    </div>
  );

  return (
    <div className="vmx-question-card">
      {/* The header is one row (audit item 7, 11 Nov 2026): the type,
          subject, topic and paper on one truncating line at the left, the
          five 44px controls at the right where the thumb finds them. A
          screen too narrow for both puts the line under the controls, never
          over them. The controls come first in the DOM, so focus reaches them
          before the line, as the eye does on a phone. */}
      <div className="vmx-q-head">
        {/* One flex row instead of five independently absolute-positioned
            buttons. The old layout hard-coded right: 20 / 64 / 108 / 152 / 196 —
            a 44px pitch — while the 44px WCAG floor made each button 44px wide,
            so they touched on desktop; and the ≤640px rules moved only the first
            two to a 40px pitch, leaving the last three overlapping and out of
            line. Spacing now comes from `gap`, so size and spacing cannot
            disagree again. */}
        <div className="vmx-q-toolbar">
          <button ref={bookmarkMotion} data-motion-feedback="bookmark" type="button" aria-label="บันทึกข้อนี้" aria-pressed={isBookmarked} className={`vmx-bookmark-btn ${isBookmarked ? 'active' : ''}`} onClick={() => { setBookmarkPresses((n) => n + 1); toggleBookmark(currentQ.id); }} title="บันทึกข้อนี้ (B)">
            <NavIcon name="star" size={18} filled={isBookmarked} />
          </button>
          <button type="button" aria-label="เปิดโน้ตของข้อนี้" aria-expanded={showNote} className={`vmx-note-btn ${note ? 'has-note' : ''}`} onClick={() => setShowNote(!showNote)} title="โน้ตของข้อนี้">
            <NavIcon name="note" size={18} filled={Boolean(note)} />
          </button>
          {/* Voice TTS — reads Q + options aloud (Web Speech API, no lib).
              Click again while speaking to stop. */}
          <button
            type="button"
            aria-label={isSpeaking ? 'หยุดอ่านออกเสียง' : 'อ่านคำถามออกเสียง'}
            aria-pressed={isSpeaking}
            className={`vmx-note-btn ${isSpeaking ? 'has-note' : ''}`}
            onClick={() => speak('q')}
            onPointerDown={preloadTts}
            title={isSpeaking ? 'หยุดอ่าน' : 'อ่านออกเสียง'}
          >
            <NavIcon name={isSpeaking ? 'speaker-off' : 'speaker'} size={18} />
          </button>
          {/* Q quality flag — local-only for now (Supabase schema TBD). */}
          <button
            type="button"
            aria-label={flagState ? `ยกเลิกการแจ้งปัญหา: ${flagState.reason}` : 'แจ้งปัญหาข้อนี้'}
            aria-pressed={Boolean(flagState)}
            className={`vmx-note-btn ${flagState ? 'has-note' : ''}`}
            onClick={toggleFlag}
            title={flagState ? `ยกเลิกการแจ้งปัญหา: ${flagState.reason}` : 'แจ้งปัญหาข้อนี้'}
          >
            <NavIcon name="flag" size={18} filled={Boolean(flagState)} />
          </button>
          {/* Pin → adds this Q to the personal Pinboard. */}
          {/* Not `compact`: its 36px inline size sat next to four 44px controls,
              so the row read as uneven — and 44px is the touch floor anyway.
              The toolbar's circle class owns its shape, like its four neighbours. */}
          <PinButton
            className="vmx-note-btn vmx-pin-btn"
            type="question"
            payload={{ subject: currentQ?.subject, id: currentQ?.id, stem: (currentQ?.q || '').slice(0, 80) }}
            label={(currentQ?.q || '').slice(0, 60)}
          />
        </div>
        {/* The type, subject, topic and paper as separate parts of one quiet
            row — Thai, like the rest of the card, and never uppercased. The
            hairline between parts is CSS (.vmx-q-meta), so no separator is
            written into the copy, and the topic's emoji stays on the topic
            screen where it is the topic's identity, not chrome. */}
        {/* One line that truncates. The full words stay in the tree for a
            screen reader, in the title on hover, and on the line itself
            after a tap, which unfolds it. */}
        <MetaLine ref={metaRef} className="vmx-qtype-badge vmx-q-meta" data-open={metaOpen || undefined} title={metaTitle} {...metaProps}>
          {(() => {
            const typeLabel = TYPE_LABEL[currentQ.type];
            const subj = SUBJECTS.find((s) => s.id === currentQ.subject);
            const topic = currentQ.topic && subj?.topics?.find((t) => t.id === currentQ.topic);
            // Only questions that carry exam-scope metadata say which paper
            // they belong to; a legacy question says nothing rather than guessing.
            const paper = examScopeLabel(scopeOfQuestion(currentQ));
            return (
              <>
                {typeLabel && <span>{typeLabel}</span>}
                <span>{subj?.name || currentQ.subject}</span>
                {topic && !holdsTopicChip(currentQ) && <span style={{ color: subjectText(subj?.color) }}>{topicChipText(topic.label)}</span>}
                {/* A label that would name the key waits for it (lib/source-line.js).
                    It and the line standing in for it share one grid cell, so the
                    row keeps the size the label needs and nothing moves when it
                    appears; the hidden one is neither seen nor read aloud. */}
                {topic && holdsTopicChip(currentQ) && (
                  <span className="vmx-q-topic-hold" style={{ color: subjectText(subj?.color) }}>
                    <span aria-hidden={keyShown ? undefined : true}>{topicChipText(topic.label)}</span>
                    <span className="vmx-q-topic-wait" aria-hidden={keyShown ? true : undefined}>{TOPIC_CHIP_WAIT}</span>
                  </span>
                )}
                {paper && <span className="vmx-scope-chip">{paper}</span>}
              </>
            );
          })()}
          {/* Only where the source line agrees: a sat paper, a marked exam
              point or a mock, never a row written from a lecture or a summary. */}
          {followsExamPattern(currentQ) && (
            <span className="vmx-origin-chip" title="คำถามนี้อิงตามแนวที่เคยพบในการสอบประเภทเดียวกัน">
              อิงแนวเดิม
            </span>
          )}
        </MetaLine>

      </div>
      {ttsNote?.what === 'q' && <p className="vmx-tts-note" role="status">{ttsNote.text}</p>}
      <OptionalFeature label="เสียงอ่าน"><ReadAloudBar jobPrefix={jobPrefix} engine={engine} timed={timed} /></OptionalFeature>

      {figureSrc && (
        <ZoomableImage
          src={figureSrc}
          alt={figureAlt}
          caption={currentQ.imageCaption}
          credit={currentQ.imageCredit}
          sourceUrl={currentQ.imageSourceUrl}
          maxHeight={420}
        />
      )}

      {/* Layout switch: with-passage = grid on wide / stacked on narrow */}
      {currentQ.passage ? (
        <div className={hasTable(currentQ.passage) ? "vmx-q-with-passage is-data" : "vmx-q-with-passage"}>
          {passageBlock}
          {contentBlock}
        </div>
      ) : (
        <>{contentBlock}</>
      )}

      {/* Mobile/tablet only — pinned bottom-right. CSS hides it on
          desktop because the side-by-side grid already keeps the
          passage in view. Tap → expand+scroll the passage block. */}
      {currentQ.passage && !passageInView && (
        <button
          type="button"
          className="vmx-passage-fab"
          onClick={focusPassage}
          aria-label={hasTable(currentQ.passage) ? 'กลับไปดูตาราง' : 'ดู passage'}
          title={hasTable(currentQ.passage) ? 'กลับไปดูตาราง' : 'ดู passage'}
        >
          <NavIcon name="book" size={16} /> {hasTable(currentQ.passage) ? 'ดูตาราง' : 'Passage'}
        </button>
      )}
    </div>
  );
}

// FlagChip lives in its own file so the spaced-repetition card and Review
// draw the same chip; re-exported here for the leak tests.
export { FlagChip };

// ─── MCQ option renderer with stable per-Q shuffle ─────────────────
function MCQOptions({ currentQ, currentAnswer, answerCurrent, revealed, readingOption = -1, english = null }) {
  // Recompute permutation only when the question id changes — `useMemo`
  // keeps option order stable across re-renders triggered by note
  // typing, bookmark toggles, timer ticks, etc.
  const { displayOptions, displayToOriginal, originalToDisplay } = useMemo(
    () => getShuffledOptions(currentQ),
    [currentQ?.id, currentQ?.subject, currentQ?.options]
  );
  if (!displayOptions.length) {
    return <div className="vmx-empty">ข้อนี้ไม่มี options — ข้อมูลผิดรูปแบบ</div>;
  }
  // `currentAnswer` is the ORIGINAL index (the source-of-truth stored
  // in `answers[q.id]`). Map to display index for "selected" styling.
  const selectedDisplayIdx = typeof currentAnswer === 'number'
    ? originalToDisplay[currentAnswer]
    : undefined;
  // Instant feedback: once revealed with an answer on record, options
  // lock (first instinct counts) and the correct one + a wrong pick
  // get verdict colors. The letter chip swaps to ✓ / ✗ accordingly.
  const locked = Boolean(revealed) && typeof currentAnswer === 'number';
  return (
    <div className="vmx-options" role="group" aria-label="ตัวเลือกคำตอบ">
      {displayOptions.map((opt, displayIdx) => {
        const originalIdx = displayToOriginal[displayIdx];
        const isSelected = selectedDisplayIdx === displayIdx;
        const isAnswer = originalIdx === currentQ.answer;
        // ฉบับ EN จับคู่กลับไปยังลำดับเดิมของคลัง (displayToOriginal) —
        // สลับข้อความได้โดยคง chip และคำตอบที่ถูกเดิมทุกปุ่ม
        const enText = english && Array.isArray(english.options) ? english.options[originalIdx] : undefined;
        let stateClass = '';
        let chip = String.fromCharCode(65 + displayIdx);
        if (locked) {
          if (isAnswer) {
            stateClass = 'is-correct';
            chip = '✓';
          } else if (isSelected) {
            stateClass = 'is-wrong';
            chip = '✗';
          }
        }
        return (
          <button
            type="button"
            key={originalIdx}
            className={`vmx-option ${isSelected ? 'selected' : ''} ${stateClass}${readingOption === displayIdx ? ' is-reading' : ''}`}
            aria-pressed={isSelected}
            // aria-disabled, NOT disabled: a real `disabled` drops keyboard
            // focus to <body> the instant the options lock, so a student
            // answering by Enter loses their place on every question. This
            // keeps the button focusable and inert instead.
            aria-disabled={locked || undefined}
            onClick={() => { if (locked) return; answerCurrent(originalIdx); }}
          >
            <div className="vmx-option-indicator">
              <div className="vmx-option-letter">{chip}</div>
            </div>
            <div className="vmx-option-text"><RichText text={enText || opt} /></div>
          </button>
        );
      })}
    </div>
  );
}

// ─── InstantFeedback — inline verdict panel for practice mode ──────
// Shows ✓/✗ headline, the correct answer when missed, and q.explain.
// Mirrors ReviewView's answer rows so the visual language carries over
// when the student later opens full review.
// Exported for the fold tests.
export function InstantFeedback({ ok, partial = false, headline = null, focusOnShow = false, run = 0, fresh = false, correctNode, explain, listen = null, listenNote = null, explainRef = null, reading = false, onShown, figure = null, evidence = null, coach, wikiLink, subject, alwaysShowCorrect = false, foldOtherOptions = false, caution = null }) {
  // The panel mounts once per revealed answer; whether that answer was given
  // just now is fixed at mount, so a later re-render cannot replay anything.
  const [isFresh] = useState(fresh);
  const reaction = feedbackReaction({ ok, run });
  const { preferences } = useMotionPreferences();
  // A verdict given just now paints on its own first, and the explanation,
  // figure, coach and wiki link follow one frame later. Laying out that Thai
  // text was most of the tap (79 of 192 ms on a 4x-slowed phone, 22 Oct
  // baseline), and it sat between the tap and the ✓/✗ appearing. An answer
  // revisited later shows everything at once.
  const [rest, setRest] = useState(!isFresh);
  // A verdict opened by a button that is gone once it opens takes focus itself.
  const headRef = useRef(null);
  useEffect(() => { if (focusOnShow && isFresh) headRef.current?.focus?.({ preventScroll: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, at the verdict
  useEffect(() => {
    if (isFresh) haptic(reaction.haptic, preferences);
    if (rest) { onShown?.(); return undefined; }
    let timer = 0;
    // After the next paint: rAF runs just before it, the timeout just after.
    const frame = requestAnimationFrame(() => { timer = setTimeout(() => { setRest(true); onShown?.(); }, 0); });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once per revealed answer
  const combo = ok && run >= COMBO_MIN;
  const linked = (t) => <TermLinkedRichText text={t} subject={subject} />;
  // Only a correct answer folds the other options' reasons; a miss, or a
  // reveal without an answer, reads them open as before (lib/explain-fold.js).
  const fold = ok && foldOtherOptions ? otherOptionsFold(explain) : null;
  // Read-aloud speaks the whole explanation and marks the words it is on, so
  // the fold opens when that reading starts; the student closes it again.
  const foldRef = useRef(null);
  useEffect(() => { if (reading && foldRef.current) foldRef.current.open = true; }, [reading]);
  return (
    <MotionEnter effect="reveal" className={`vmx-instant-feedback ${ok ? 'is-ok' : partial ? 'is-part' : 'is-no'}`} role="status">
      <div className="vmx-feedback-header">
        <div className="vmx-feedback-headline">
          {/* The verdict is the headline itself; the mono English kicker that
              sat above it said the same thing a second time in a language the
              card does not otherwise speak. */}
          <div className="v" ref={headRef} tabIndex={focusOnShow ? -1 : undefined} style={focusOnShow ? { outline: 'none' } : undefined}>{headline || (ok ? '✓ คุณตอบถูก' : '✗ ยังไม่ใช่ ดูเฉลยด้านล่าง')}</div>
          {/* How many correct in a row ends here, counted from the set's own
              verdicts (lib/mochi-reactions.js correctRun). */}
          {combo && <span className={`vmx-combo-chip${isFresh ? ' is-fresh' : ''}`}>ถูกติดกัน {run} ข้อ</span>}
        </div>
        {/* No Mochi stamp beside the verdict (Palm, 1 Nov 2026: "ดูแปลกตา"):
            the headline has the row to itself. */}
      </div>
      {/* "คุณตอบถูก", not "ถูกต้อง". On a true/false question the
          second reads as a verdict on the STATEMENT, and it sat directly above
          an explanation opening with "ไม่ถูกต้อง" — which is about the statement.
          Two lines, opposite words, neither saying whose.
          A miss points at the เฉลย row below rather than at a ✓: a false
          true/false statement's answer is "✗ False". */}
      {(alwaysShowCorrect || !ok) && correctNode != null && (
        <div className="a"><span className="k">เฉลย</span><div className="vmx-feedback-correct-val">{correctNode}</div></div>
      )}
      {caution}
      {rest && explain && (
        <div className={`w${reading ? ' is-reading' : ''}`}>
          <div className="vmx-feedback-explain-head"><span className="k">เหตุผล</span>{listen}</div>
          <div className="vmx-feedback-explain-body" ref={explainRef}>
            {fold ? (
              <>
                <RichBlocks text={fold.before.trimEnd()} renderText={linked} />
                {/* Answered correctly: the other options' reasons wait behind
                    one row. Native details, so the text stays in the page
                    (read-aloud marks it, find-in-page reaches it). */}
                <details className="vmx-other-options" ref={foldRef}>
                  {/* Its own words, no cross: after a correct answer the heading's ❌ read as a verdict. */}
                  <summary>ดูว่าทำไมข้ออื่นผิด</summary>
                  <RichBlocks text={fold.body} renderText={linked} />
                </details>
                {/* Trimmed both sides: the blank lines that set the section apart in
                    the text stood as an empty paragraph above and below the row. */}
                {fold.after.trim() && <RichBlocks text={fold.after.trimStart()} renderText={linked} />}
              </>
            ) : (
              <RichBlocks text={explain} renderText={linked} />
            )}
          </div>
          {listenNote && <p className="vmx-tts-note" role="status">{listenNote}</p>}
        </div>
      )}
      {rest && figure}
      {rest && evidence}
      {rest && coach}
      {rest && wikiLink}
    </MotionEnter>
  );
}
