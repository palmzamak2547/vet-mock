import Mochi from '../components/Mochi.jsx';
import { displayStem } from '../lib/match-stem.js';
import '../styles-review.css';
import DecideLines from '../components/DecideLines.jsx';
import { DueWeek, PackToday } from '../components/ReviewPack.jsx';
import { MotionEnter, MotionButton } from '../components/MotionFeedback.jsx';
import { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import { createQuestionTiming, createReviewEvent, newStudySessionId } from '../lib/study-events.js';
import { alertDialog } from '../lib/dialog.js';
import { QB, SUBJECTS, loadQB, loadQBForYear, isQBYearLoaded, isQBFullyLoaded } from '../data/questions.js';
import { yearForSubject } from '../data/curriculum.js';
import { initCard } from '../hooks/sm2.js';
import {
  algorithmFor, dueAt, gradeCard, getCardStats, getDueCards, previewIntervals,
  readSchedulerPreference, saveSchedulerPreference, subscribeSchedulerPreference,
  SCHEDULER_CHOICES, SCHEDULER_LABELS,
} from '../lib/sr-scheduler.js';
import { isFlashcardCompatible, reviewQuestionsInContext } from '../hooks/sr-filter.js';
import { dueWeek, isMetCard } from '../lib/review-week.js';
import { EXAM_SCOPE_LABEL, scopeForPhase } from '../lib/exam-scope.js';
import { fmtDate } from '../hooks/utils.js';
import { safeImageUrl } from '../lib/safe-url.js';
import { useLocalStorage } from '../hooks/useStorage.js';
import { RichText, stripRichText } from '../lib/richtext.jsx';
import RichBlocks, { StemText } from '../components/RichBlocks.jsx';
import WikiLinkForQuestion from '../components/WikiLinkForQuestion.jsx';
import EvidenceSlot, { useEvidenceWarmup } from '../components/EvidenceSlot.jsx';
import ZoomableImage from '../components/ZoomableImage.jsx';
import CaseSlot from '../components/case/CaseSlot.jsx';
import FlagChip from '../components/FlagChip.jsx';
import { useReadAloud, ListenButton } from '../components/ReadAloudListen.jsx';
import { wholeExplain, wholeStem } from '../lib/rich-blocks.js';
import { fillKeyLine, fillStemNumbered, tfcKeyLine } from '../lib/fill-stem.js';
import { loadUserFlashcards, srCardFor } from '../lib/user-flashcards.js';
// Wave-4 card types — each lib produces Q-shaped objects with a
// distinct `type` so the renderer below can dispatch to the right
// React component. Storage + ID ranges are owned by the libs (cloze
// piggybacks on user-flashcards; image-occlusion has its own deck
// store). Both surface as flashcard-compatible (sr-filter.js passes
// any non-mcq/match/short/essay/fill type by default).
import { loadOcclusionCards } from '../lib/image-occlusion.js';
import ImageOcclusionCard from '../components/ImageOcclusionCard.jsx';
import ClozeCard from '../components/ClozeCard.jsx';
import { loadEnglish, matchLabel, thaiNoteFor, useQuestionLanguage } from '../lib/question-language.js';
import LangSwitch from '../components/LangSwitch.jsx';
import { langOf } from '../lib/content-lang.js';
import { isQuestionDeliverable } from '../data/question-delivery.generated.js';
import { stillWrong } from '../lib/wrong-pool.js';
import { adjustOpen, decide, forget, setAdjustOpen } from '../lib/decide.js';
import { SR_KEYS, SR_SETUP, SR_SIZES } from '../lib/decisions/sr-setup.js';
import { Way } from '../components/NavIcon.jsx';

// ============================================================
// SRSessionView — Spaced Repetition flashcard session
//
// Starts with a planning step: pick session size + subject filter
// so a backlog of 400+ cards isn't dumped on the user in one sitting.
// Selections persist via localStorage so the last preset comes back
// next time.
//
// The planning step decides for the student (src/lib/decide.js, sr.setup):
// one line of what today's session is and why, the start button, and the
// rows behind one disclosure, ปรับเอง. The rows keep their own keys; a row
// set away from its default is the student's, and กลับไปใช้ค่าที่จัดให้
// puts every row back.
//
// Eligibility filter (isFlashcardCompatible) lives in hooks/sr-filter.js
// so the Home dashboard badge and this view always agree.
// ============================================================

// The front of a fill-in card: its gaps numbered, as the key under it numbers them.
const frontStem = (q) => (q.type === 'fill' && Array.isArray(q.blanks) && q.blanks.length > 1
  ? fillStemNumbered(displayStem(q), q.blanks.length, (n) => `(${n}) ____`)
  : displayStem(q));
const SIZE_PRESETS = SR_SIZES.filter((n) => n !== 'all');
// Written by HomeView's launchSR (the daily plan), read once here.
const SR_PLAN_SIZE_KEY = 'vmx-sr-plan-size';

export default function SRSessionView({ srCards, setSrCards, goHome, customQuestions = [], selectedYear = 4, selectedPhase, qbReady = true, qbRevision = 0, loadAllYears = null, onOpenWiki = null, ownerId = null, history = [], startExam = null, onSessionActiveChange = null, setUiLang = null }) {
  // Merge in user-authored flashcards (from "Highlight → Flashcard"
  // in SummaryModal). They live in localStorage and don't trigger
  // React updates by themselves — we read on mount and let the
  // session refresh on the next planning step.
  const readQuestions = () => [
      ...QB.filter(isQuestionDeliverable),
      ...customQuestions,
      ...loadUserFlashcards(),       // 'flashcard' + 'cloze' (mixed)
      ...loadOcclusionCards(),       // 'image-occlusion' (one per mask)
    ];
  const allQuestions = useMemo(
    readQuestions,
    // qbReady matters: QB is lazy-loaded and mutated IN PLACE, so without it
    // this memo keeps the empty snapshot for the whole mount and the view
    // reports "ไม่มีใบที่ต้องทบทวน" for a user who does have cards due.
    // qbRevision too: App bumps it each time more banks merge in (a year
    // switched on Home, every year for 'ทุกปี'), which qbReady never does.
    [customQuestions, qbReady, qbRevision, QB.length],
  );

  // Persist last-used preferences
  const [savedSize, setSavedSize] = useLocalStorage('vmx-sr-session-size', 25);
  // Home's daily plan asks for its own count for one session (read once from
  // sessionStorage, dropped after commit). It used to overwrite the saved
  // size, so every later session served the plan's few cards.
  const [planSize, setPlanSize] = useState(() => {
    try {
      const n = Number(window.sessionStorage.getItem(SR_PLAN_SIZE_KEY));
      return Number.isInteger(n) && n > 0 ? n : null;
    } catch { return null; }
  });
  useEffect(() => {
    try { window.sessionStorage.removeItem(SR_PLAN_SIZE_KEY); } catch { /* nothing to drop */ }
  }, []);
  // Only a size the planner offers is a size: a count Home's plan once wrote
  // into this key (before 5.192.1), or a broken value, reads as the default and
  // is written back as it (sr.setup).
  const ownSize = SR_SIZES.includes(savedSize) ? savedSize : 25;
  useEffect(() => {
    if (!SR_SIZES.includes(savedSize)) setSavedSize(25);
  }, [savedSize, setSavedSize]);
  const sessionSize = planSize ?? ownSize;
  const pickSize = (n) => { setPlanSize(null); setSavedSize(n); };
  const [subjectFilter, setSubjectFilter] = useLocalStorage('vmx-sr-subject-filter', 'all');
  const reviewYear = subjectFilter === 'all' ? selectedYear : (yearForSubject(subjectFilter) ?? selectedYear);
  const [phaseScope, setPhaseScope] = useLocalStorage('vmx-sr-phase-scope', 'current');
  const selectedPaper = scopeForPhase(selectedPhase);

  const [sessionCards, setSessionCards] = useState(null);  // null = planning step
  const [adjusting, setAdjusting] = useState(() => adjustOpen('sr'));
  const startButtonRef = useRef(null);
  const toggleAdjust = () => setAdjusting((open) => { setAdjustOpen('sr', !open); return !open; });
  const [currentIdx, setCurrentIdx] = useState(0);
  // Device preference, mirrored on motion-preferences: SM-2 stays the default,
  // FSRS is opt-in. The subscription re-renders the counts and the interval
  // labels the moment the scheduler is switched (or changed in another tab).
  const [scheduler, setSchedulerState] = useState(readSchedulerPreference());
  useEffect(() => subscribeSchedulerPreference(() => setSchedulerState(readSchedulerPreference())), []);
  const [showAnswer, setShowAnswer] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [reviewSessionId, setReviewSessionId] = useState(newStudySessionId);
  const timingRef = useRef(null);
  if (!timingRef.current) timingRef.current = createQuestionTiming();
  const gradedRef = useRef(null);
  const activeQuestion = sessionCards?.[currentIdx]?.questionId;
  // Space turns the card over, as its button says: "แสดงคำตอบ (Space)" named a
  // key that did nothing. Only from the page itself. A focused control keeps
  // its own Space (the button is one, and a passage's frame scrolls with it),
  // a dialog over the card (the zoomed figure) takes the keys, and the cloze
  // and occlusion cards reveal by their own controls.
  const plainCardType = sessionCards?.[currentIdx]?.question?.type;
  const spaceFlips = Boolean(plainCardType) && plainCardType !== 'cloze' && plainCardType !== 'image-occlusion' && !showAnswer;
  useEffect(() => {
    if (!spaceFlips) return undefined;
    const onKey = (e) => {
      if (e.key !== ' ' || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target instanceof Element && target.closest('input, textarea, select, button, a, summary, [contenteditable="true"], [role="button"], [role="tab"], .vmx-qtable-wrap')) return;
      if (document.querySelector('.vmx-modal-overlay, [data-vmx-modal="true"]')) return;
      e.preventDefault();
      setShowAnswer(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [spaceFlips]);
  useEffect(() => {
    timingRef.current.enter(activeQuestion, document.visibilityState !== 'hidden');
    const onVisibility = () => timingRef.current.visibility(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => { timingRef.current.stop(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [activeQuestion, reviewSessionId, currentIdx]);


  // Build filtered pool of due cards (most overdue first — getDueCards already sorts)
  // Also track how many questions were excluded for transparency.
  //
  // Split "true due" (already reviewed, time to see again) from "new"
  // (never reviewed). Both go into the session pool — SR sessions need
  // new cards to grow the deck — but the planning UI labels them
  // separately so a fresh user doesn't see misleading "Due 1842 ใบ"
  // when in reality every card is unseen. Mirrors the cardStats fix in
  // sm2.js + HomeView SR mode-card (2026-05-16).
  // Year-scope toggle: ON by default — surface only cards from the
  // year the user is currently studying so Y5 surprises don't leak
  // into a Y4 review session. User can toggle OFF when they want
  // cross-year ("ทุกปี").
  const [yearScope, setYearScope] = useLocalStorage('vmx-sr-year-scope', 'current');
  // 'ทุกปี' needs every year's banks, and a cold visit has loaded only the
  // selected year's: the chip used to lift the year filter over what happened
  // to be loaded and say nothing. Load the rest here, whether the chip was
  // just tapped or remembered from last time. A running session is never
  // re-dealt: sessionCards is set once, by startSession.
  const [allYearsLoad, setAllYearsLoad] = useState('idle'); // 'idle' | 'loading' | 'failed'
  const [allYearsTry, setAllYearsTry] = useState(0);
  useEffect(() => {
    if (yearScope !== 'all' || !loadAllYears || isQBFullyLoaded()) return;
    setAllYearsLoad('loading');
    loadAllYears().then(
      () => setAllYearsLoad('idle'),
      () => setAllYearsLoad('failed'),
    );
  }, [yearScope, loadAllYears, allYearsTry]);

  const reviewPool = (questions) => {
    const inSubject = reviewQuestionsInContext(questions, {
      selectedYear, selectedPhase, subjectFilter, yearScope, phaseScope,
    });
    const eligible = inSubject.filter(isFlashcardCompatible);
    const pool = {};
    // Attach `subject` to each card runtime so the currentQ lookup below
    // can disambiguate dupe IDs across subjects. localStorage shape stays
    // bare-id keyed (no migration); the runtime annotation is enough to
    // pick the right Q for display.
    eligible.forEach((q) => {
      const card = srCardFor(srCards, q) || initCard(q.id);
      // Keep the question that the queue was built from: parent QB props can
      // still be awaiting their render when a foreground bank load finishes.
      pool[q.id] = { ...card, subject: q.subject, question: q };
    });
    const due = getDueCards(pool, 0, scheduler);
    return {
      duePool: due,
      // An auto-promoted card is not new: the app promoted it because the
      // student already met that question and missed it twice. sm2.js counts
      // it as due for exactly that reason, so counting it as new here made
      // Home say "ทบทวน 1" while this screen said 0 due and 1 new — the same
      // card, described two ways, one screen apart.
      dueReviewedCount: due.filter(isMetCard).length,
      newCount: due.filter((c) => !isMetCard(c)).length,
      excludedCount: inSubject.length - eligible.length,
      eligibleCount: eligible.length,
    };
  };
  const { duePool, dueReviewedCount, newCount, excludedCount, eligibleCount } = useMemo(
    () => reviewPool(allQuestions),
    [allQuestions, srCards, subjectFilter, yearScope, selectedYear, selectedPhase, phaseScope, scheduler],
  );

  // Stats only for cards belonging to SR-eligible questions in the
  // current subject filter — keeps Total/Mastered consistent with what
  // the user can actually see in SR.
  const hasStillWrong = useMemo(() => stillWrong(history).keys.size > 0, [history]);
  const stats = useMemo(() => {
    const eligible = new Map();
    const inSubject = reviewQuestionsInContext(allQuestions, {
      selectedYear, selectedPhase, subjectFilter, yearScope, phaseScope,
    });
    inSubject.filter(isFlashcardCompatible).forEach((q) => { if (!eligible.has(q.id)) eligible.set(q.id, q); });
    const filtered = {};
    for (const [id, q] of eligible) { const card = srCardFor(srCards, q); if (card) filtered[id] = card; }
    return { ...getCardStats(filtered, scheduler), week: dueWeek(Object.values(filtered), scheduler) };
  }, [srCards, allQuestions, subjectFilter, yearScope, selectedYear, selectedPhase, phaseScope, scheduler]);

  // Subjects that actually have at least one card in the bank
  const subjectsWithCards = useMemo(() => {
    const s = new Set();
    allQuestions.forEach((q) => s.add(q.subject));
    return SUBJECTS.filter((s2) => s2.id === 'all' || s.has(s2.id));
  }, [allQuestions]);

  const [starting, setStarting] = useState(false);
  const [bankError, setBankError] = useState(false);
  const [partialReview, setPartialReview] = useState(false);
  const startRequestRef = useRef(null);
  const startIntent = JSON.stringify([ownerId, selectedYear, selectedPhase, subjectFilter, yearScope, phaseScope, sessionSize]);
  const latestStartRef = useRef(null);
  latestStartRef.current = { intent: startIntent, queue: () => reviewPool(readQuestions()).duePool };
  // Before the new row is painted: a tap on เริ่มทบทวน made between the paint and a passive effect was withdrawn by it.
  useLayoutEffect(() => {
    startRequestRef.current = null;
    setStarting(false);
    setBankError(false);
    return () => { startRequestRef.current = null; };
  }, [startIntent]);

  // Each card starts at its top, as each question of a set does (ExamView). A long answer read to its grades left
  // the page scrolled, and the next card arrived with its position, or its first lines, under the bar.
  useLayoutEffect(() => {
    if (sessionCards) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a relearn copy added to the round is not a new card
  }, [reviewSessionId, currentIdx, Boolean(sessionCards)]);

  const startSession = async (allowPartial = false) => {
    if (startRequestRef.current) return;
    const ticket = { intent: startIntent };
    startRequestRef.current = ticket;
    const current = () => startRequestRef.current === ticket && latestStartRef.current.intent === ticket.intent;
    setStarting(true);
    setBankError(false);
    try {
      if (!allowPartial) await (yearScope === 'all' ? loadQB() : loadQBForYear(reviewYear));
      if (!current()) return;
      const queue = latestStartRef.current.queue();
      if (!queue.length) return;
      timingRef.current.reset();
      setReviewSessionId(newStudySessionId());
      gradedRef.current = null;
      const cap = sessionSize === 'all' ? queue.length : Math.min(sessionSize, queue.length);
      setSessionCards(queue.slice(0, cap));
      setPartialReview(allowPartial);
      setCurrentIdx(0);
      setShowAnswer(false);
      setReviewedCount(0);
      setCorrectCount(0);
    } catch {
      if (current()) setBankError(true);
    } finally {
      if (current()) { startRequestRef.current = null; setStarting(false); }
    }
  };
  // Read-aloud for the card on screen: its front, and its เหตุผล once turned
  // over. A new card (or leaving) stops the reading of the last one.
  const currentCard = sessionCards?.[currentIdx];
  // Drawn in the language on screen; what is graded and kept names the bank's own question.
  const bankQ = currentCard?.question || null;
  const roundQs = useMemo(() => (sessionCards || []).map((c) => c.question).filter(Boolean), [sessionCards]);
  const { english, show, settled, lost, hold } = useQuestionLanguage(roundQs, currentIdx);
  const currentQ = bankQ && show(bankQ);
  useEvidenceWarmup(bankQ?.subject);
  const thaiNote = english && settled ? thaiNoteFor(currentQ, lost).card : null;
  const sessionActive = Boolean(currentQ);
  useLayoutEffect(() => {
    if (!sessionActive) return;
    onSessionActiveChange?.(true);
    return () => onSessionActiveChange?.(false);
  }, [sessionActive, onSessionActiveChange]);
  const readPrefix = `sr:${currentQ?.subject || ''}:${currentQ?.id ?? ''}:${currentQ?.original ? 'en:' : ''}`;
  const voice = useReadAloud(readPrefix);
  const frontRef = useRef(null);
  const backTextRef = useRef(null);
  const srJob = (q, what) => ({
    id: `${readPrefix}${what}`,
    what,
    title: what === 'q' ? 'อ่านคำถาม' : 'อ่านเหตุผล',
    album: SUBJECTS.find((s) => s.id === q.subject)?.name || '',
    subject: q.subject,
    // The sentence the practice card reads, so its stored clips play here too.
    stem: wholeStem(q),
    options: [],
    explain: wholeExplain(q),
    container: (kind) => (kind !== 'stem' ? null
      // A fill-in front numbers its gaps, so it is not the text the voice reads.
      : what === 'q' ? (wholeStem(q) === frontStem(q) ? frontRef.current : null)
        : (wholeExplain(q) === q.explain ? backTextRef.current : null)),
    block: () => (what === 'q' ? frontRef.current : backTextRef.current),
  });
  const partialNotice = partialReview && (
    <div className="vmx-config-availability" role="status">รอบนี้ทบทวนเฉพาะการ์ดที่โหลดแล้ว คลังข้อสอบยังไม่ครบ</div>
  );

  // ─── Planning step (before session starts) ──────────────────────
  if (!sessionCards) {
    const dueCount = duePool.length;
    const scopeReady = yearScope === 'all' ? isQBFullyLoaded() : isQBYearLoaded(reviewYear);
    // What today's session is, in one line, and why (decide.js, sr.setup).
    // The rows as they are on screen now, not as storage has them: useLocalStorage
    // writes in an effect, a render after the tap, and the line must not lag.
    const rowsIO = {
      get: (k) => JSON.stringify(k === SR_KEYS.size ? ownSize : k === SR_KEYS.subject ? subjectFilter
        : k === SR_KEYS.yearScope ? yearScope : k === SR_KEYS.phaseScope ? phaseScope : null),
      set() {}, remove() {},
    };
    const counting = !scopeReady || (yearScope === 'all' && allYearsLoad === 'loading');
    // While counting, the line is drawn hidden with the words the count most
    // likely brings, so the block already has their height (DecideLines): a
    // card due, and the bank's unseen cards, which are new and number in the
    // thousands for a year.
    const lineReviewed = counting ? Math.max(1, dueReviewedCount) : dueReviewedCount;
    const lineNew = counting ? Math.max(1000, newCount) : newCount;
    const signals = { planSize, dueReviewed: lineReviewed, newCount: lineNew };
    const decision = decide(SR_SETUP, signals, rowsIO);
    const lineDue = counting ? lineReviewed + lineNew : dueCount;
    const todayCount = sessionSize === 'all' ? lineDue : Math.min(sessionSize, lineDue);
    // What this round holds, so 25 unseen cards are never announced as 25 due. The queue is in the order the cards
    // came due. Until 5.387.0 the line gave the whole bank in the round's brackets: "25 ใบ (ค้างทบทวน 1, ใหม่ 4,617)".
    const packDue = counting ? Math.min(lineReviewed, todayCount) : duePool.slice(0, todayCount).filter(isMetCard).length;
    const subjectName = subjectFilter === 'all' ? 'ทุกวิชา' : (SUBJECTS.find((x) => x.id === subjectFilter)?.name || 'วิชาที่เลือกไว้');
    const sessionLine = [
      `${todayCount.toLocaleString()} ใบ`,
      subjectFilter === 'all' ? (yearScope === 'all' ? 'ทุกปี' : `ปี ${selectedYear}`) : null,
      subjectName,
      selectedPaper ? (phaseScope === 'all' ? 'ทุกช่วงสอบ' : EXAM_SCOPE_LABEL[selectedPaper]) : null,
      scheduler === 'fsrs' ? 'จัดรอบแบบ FSRS' : null,
    ].filter(Boolean).join(', ');
    // Every row back to the planner's default (the scheduler is a device
    // preference and stays), the saved size included: a plan's size still runs
    // this one session, and a size tapped afterwards is saved as before.
    const restoreChosen = () => {
      forget(SR_SETUP);
      setYearScope('current');
      setSubjectFilter('all');
      setPhaseScope('current');
      setSavedSize(25);
      globalThis.requestAnimationFrame?.(() => startButtonRef.current?.focus());
    };
    const decidedLine = <><strong>{decision.by === 'you' ? 'ตั้งไว้แล้ว' : 'จัดให้แล้ว'}:</strong> {sessionLine}</>;
    const whyLine = (decision.why || decision.by === 'you') ? (
      <>
        {decision.why}
        {decision.by === 'you' && (
          <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm vmx-decide-reset" onClick={restoreChosen}>
            กลับไปใช้ค่าที่จัดให้
          </button>
        )}
      </>
    ) : null;
    const startRow = (
      <div className="vmx-btn-row">
        <button className="vmx-btn vmx-btn-ghost" onClick={goHome}><Way to="back" /> กลับ</button>
        <button
          ref={startButtonRef}
          className="vmx-btn vmx-btn-primary"
          onClick={() => startSession()}
          disabled={starting || (dueCount === 0 && scopeReady)}
        >
          {starting ? 'กำลังโหลดคลังข้อสอบ…' : bankError ? 'ลองโหลดคลังอีกครั้ง' : dueCount === 0 && scopeReady ? 'ไม่มีใบที่ต้องทบทวน' : 'เริ่มทบทวน'}
        </button>
      </div>
    );
    return (
      <>
        <div className="vmx-hero">
          <Mochi state="read" size={56} slot="review-intro" className="vmx-hero-mochi" />
          <h1>ทบทวน<em>ตามรอบ</em></h1>
        </div>

        <section className="vmx-decide" aria-label="รอบทบทวนวันนี้">
          {/* Nothing is claimed before the bank that holds the cards is in: a
              cold visit counted 0 and said nothing was due. */}
          {counting ? <DecideLines id="vmx-srs-summary" pending="กำลังนับใบที่ถึงรอบ…" what={decidedLine} why={whyLine} />
            : dueCount === 0 ? <DecideLines id="vmx-srs-summary" what="วันนี้ไม่มีใบถึงรอบ" />
              : <DecideLines id="vmx-srs-summary" what={decidedLine} why={whyLine} />}
          <PackToday key={counting ? 'counting' : todayCount} due={packDue} fresh={todayCount - packDue} hidden={counting} />
          {yearScope === 'all' && allYearsLoad === 'failed' && (
            <div className="vmx-config-availability" role="status">
              ยังโหลดทุกปีไม่ครบ ตอนนี้มีเฉพาะปีที่โหลดแล้ว{' '}
              <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setAllYearsTry((n) => n + 1)}>
                ลองใหม่
              </button>
            </div>
          )}
          {bankError && (
            <div className="vmx-config-availability" role="alert">
              ยังโหลดคลังข้อสอบไม่ครบ ตรวจการเชื่อมต่อแล้วลองโหลดอีกครั้ง
              {dueCount > 0 && (
                <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => startSession(true)} disabled={starting}>
                  ทบทวนเฉพาะการ์ดที่โหลดแล้ว ({dueCount} ใบ)
                </button>
              )}
            </div>
          )}
          {dueCount === 0 && scopeReady && selectedPaper && phaseScope !== 'all' && (
            <div className="vmx-config-availability" role="status">
              ไม่มีการ์ดถึงรอบในขอบเขตนี้ เลือก “ทุกช่วง” ใน “ปรับเอง” เพื่อดูเนื้อหาช่วงอื่น
            </div>
          )}
          {startRow}
        </section>

        {/* A first miss is not a card yet (a question joins the queue when it is
            missed twice, App.jsx findAutoPromoteCandidates), so after a first set
            this page said 0 cards while Home offered the missed questions. Point
            to the same pool Home uses instead of leaving the student at 0. Not while
            counting: 0 is then only what has loaded, and the note came and went. */}
        {!counting && stats.total === 0 && startExam && hasStillWrong && (
          <div className="vmx-config-availability" role="note" style={{ marginBottom: 12 }}>
            ข้อที่ตอบผิดครั้งแรกยังไม่เป็นการ์ด จะเข้ามาเมื่อพลาดข้อเดิมอีกครั้ง ทวนข้อที่ยังตอบผิดตอนนี้ได้เลย
            <button
              type="button"
              className="vmx-btn vmx-btn-ghost"
              style={{ display: 'flex', marginTop: 8, minHeight: 44 }}
              onClick={() => startExam({ mode: 'quick', practiceMode: 'wrong', subject: 'all', topic: null, questionCategory: 'all', numQuestions: 50, useTimer: false })}
            >
              ทวนข้อที่ยังตอบผิด
            </button>
          </div>
        )}

        <button
          type="button"
          className="vmx-decide-toggle"
          aria-expanded={adjusting}
          aria-controls="vmx-srs-adjust"
          onClick={toggleAdjust}
        >
          ปรับเอง
        </button>
        <div id="vmx-srs-adjust" role="region" aria-label="ปรับเอง" hidden={!adjusting} className="vmx-decide-region">
        <div className="vmx-config-panel">
          {/* Year scope toggle — default to current year so cross-year
              cards don't leak into focused review sessions */}
          {subjectFilter === 'all' && (
            <div className="vmx-config-row" role="group" aria-labelledby="vmx-srs-year-label">
              <div id="vmx-srs-year-label" className="vmx-label">ขอบเขตปี</div>
              <div className="vmx-chip-row">
                <button
                  className={`vmx-chip ${yearScope === 'current' ? 'active' : ''}`}
                  aria-pressed={yearScope === 'current'}
                  onClick={() => setYearScope('current')}
                >
                  ปี {selectedYear} เท่านั้น
                </button>
                <button
                  className={`vmx-chip ${yearScope === 'all' ? 'active' : ''}`}
                  aria-pressed={yearScope === 'all'}
                  onClick={() => setYearScope('all')}
                >
                  ทุกปี
                </button>
              </div>
              {yearScope === 'all' && allYearsLoad === 'loading' && (
                <div className="vmx-config-availability" role="status">กำลังโหลดทุกปี…</div>
              )}
            </div>
          )}

          {/* Subject filter */}
          {(subjectsWithCards.length > 2 || subjectFilter !== 'all') && (
            <div className="vmx-config-row vmx-form-group">
              <label htmlFor="vmx-srs-subject" className="vmx-label">วิชา</label>
              <select id="vmx-srs-subject" value={subjectFilter}
                onChange={(event) => setSubjectFilter(event.target.value)}
                style={{ minHeight: 'var(--touch-min)', maxWidth: '100%' }}>
                {!subjectsWithCards.some((s) => s.id === subjectFilter) && (
                  <option value={subjectFilter}>วิชาที่เลือกไว้ก่อนหน้า</option>
                )}
                {subjectsWithCards.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {!subjectsWithCards.some((s) => s.id === subjectFilter) && (
                <div className="vmx-config-availability" role="status">
                  วิชาที่เลือกไว้ไม่อยู่ในรายชื่อ เลือก “รวมทุกวิชา” หรือวิชาอื่นได้
                </div>
              )}
            </div>
          )}

          {selectedPaper && (
            <div className="vmx-config-row" role="group" aria-labelledby="vmx-srs-paper-label">
              <div id="vmx-srs-paper-label" className="vmx-label">ขอบเขตข้อสอบ</div>
              <div className="vmx-chip-row">
                <button className={`vmx-chip ${phaseScope !== 'all' ? 'active' : ''}`}
                  aria-pressed={phaseScope !== 'all'} onClick={() => setPhaseScope('current')}>
                  {EXAM_SCOPE_LABEL[selectedPaper]}
                </button>
                <button className={`vmx-chip ${phaseScope === 'all' ? 'active' : ''}`}
                  aria-pressed={phaseScope === 'all'} onClick={() => setPhaseScope('all')}>
                  ทุกช่วง
                </button>
              </div>
              <div className="vmx-config-availability">
                {phaseScope === 'all'
                  ? 'รวมทุกช่วงสอบและเนื้อหาที่ไม่มีสอบแยก'
                  : 'ไม่รวมเนื้อหาอีกช่วงสอบ ยังแสดงข้อที่ไม่ระบุช่วงและการ์ดที่สร้างเอง'}
              </div>
            </div>
          )}

          {/* Session size */}
          <div className="vmx-config-row" role="group" aria-labelledby="vmx-srs-size-label">
            <div id="vmx-srs-size-label" className="vmx-label">จำนวนวันนี้</div>
            <div className="vmx-chip-row">
              {planSize != null && (
                <button type="button" className="vmx-chip active" aria-pressed="true">
                  ตามแผนวันนี้ {planSize} ใบ
                </button>
              )}
              {SIZE_PRESETS.map((n) => (
                <button
                  key={n}
                  className={`vmx-chip ${planSize == null && ownSize === n ? 'active' : ''}`}
                  aria-pressed={planSize == null && ownSize === n}
                  onClick={() => pickSize(n)}
                  disabled={n > dueCount && dueCount > 0}
                  title={n > dueCount ? `มี due แค่ ${dueCount}` : ''}
                >
                  {n} ใบ
                </button>
              ))}
              <button
                className={`vmx-chip ${planSize == null && ownSize === 'all' ? 'active' : ''}`}
                aria-pressed={planSize == null && ownSize === 'all'}
                onClick={() => pickSize('all')}
              >
                ทั้งหมด ({dueCount})
              </button>
            </div>
          </div>

          {/* Scheduler — device preference, SM-2 default, FSRS opt-in.
              Both schedules advance on every grade, so switching never
              discards history in either direction. */}
          <div className="vmx-config-row" role="group" aria-labelledby="vmx-srs-scheduler-label">
            <div id="vmx-srs-scheduler-label" className="vmx-label">ระบบจัดตารางทบทวน</div>
            <div className="vmx-chip-row">
              {SCHEDULER_CHOICES.map((s) => (
                <button
                  key={s}
                  className={`vmx-chip ${scheduler === s ? 'active' : ''}`}
                  aria-pressed={scheduler === s}
                  onClick={() => saveSchedulerPreference(s)}
                >
                  {s === 'fsrs' ? 'FSRS' : 'SM-2'}
                </button>
              ))}
            </div>
            <div className="vmx-config-availability">
              {scheduler === 'fsrs'
                ? 'FSRS จัดตารางจากประวัติการตอบของคุณเอง ให้ทบทวนน้อยลงแต่จำได้นานขึ้น'
                : 'SM-2 ระบบเดิม กด FSRS เพื่อเปลี่ยนได้ทุกเมื่อ ประวัติการทบทวนไม่หาย'}
            </div>
          </div>

          {/* Status — separate "Due" (reviewed before, time to revisit)
              from "New" (unseen). Fresh user sees Due 0 + New 1842
              instead of misleading "Due 1842". Both feed the session. */}
          <div className="vmx-srs-status">
            <div className="vmx-srs-status-group">
              <div>
                <div className="vmx-srs-status-label">Due ทบทวน</div>
                <div className={`vmx-srs-status-num${dueReviewedCount > 100 ? ' is-over' : ''}`}>
                  {dueReviewedCount}
                  <span className="vmx-srs-status-unit">ใบ</span>
                </div>
              </div>
              {newCount > 0 && (
                <div>
                  <div className="vmx-srs-status-label">ใหม่</div>
                  <div className="vmx-srs-status-num is-new">
                    {newCount}
                    <span className="vmx-srs-status-unit">ใบ</span>
                  </div>
                </div>
              )}
            </div>
            <div className="vmx-srs-status-today">
              <div className="vmx-srs-status-label">จะทำวันนี้</div>
              <div className="vmx-srs-status-num is-today">
                {sessionSize === 'all' ? dueCount : Math.min(sessionSize, dueCount)}
              </div>
            </div>
          </div>

          {dueReviewedCount > 100 && sessionSize !== 'all' && (
            <div className="vmx-srs-note is-gold">
              <strong>มีใบค้างทบทวน {dueReviewedCount} ใบ</strong>
              <span>
                ระบบหยิบใบที่ค้างนานที่สุดก่อน ทำ {sessionSize} ใบวันนี้ แล้วทำต่อพรุ่งนี้ จะจำได้ดีกว่าทำรวดเดียว
              </span>
            </div>
          )}
          {stats.total === 0 && newCount > 0 && (
            <div className="vmx-srs-note is-sage">
              <strong>มี {newCount} ใบใหม่รอเปิด</strong>
              <span>
                ทำ {Math.min(sessionSize === 'all' ? 25 : sessionSize, 25)} ใบวันนี้ก่อน พรุ่งนี้กลับมาทวนใบเดิมและเปิดใบใหม่เพิ่ม
              </span>
            </div>
          )}

          {excludedCount > 0 && (
            <div style={{ marginTop: 10, fontSize: 14, color: 'var(--clr-ink-soft)', fontStyle: 'italic', lineHeight: 1.5 }}>
              ในรอบทบทวนมี <strong>{eligibleCount}</strong> ข้อ ไม่รวม <strong>{excludedCount}</strong> ข้อที่ทบทวนแบบการ์ดไม่ได้ คือข้อที่ต้องเห็นตัวเลือกก่อนถึงจะตอบได้ (ข้อ "ข้อใดถูก" และข้อจับคู่) และข้อเขียน
            </div>
          )}


          {/* Mini stats */}
          <div className="vmx-stat-grid vmx-srs-stats">
            <div className="vmx-stat-card">
              <div className="vmx-stat-num">{stats.total}</div>
              <div className="vmx-stat-lbl">การ์ดทั้งหมด</div>
            </div>
            <div className="vmx-stat-card">
              <div className="vmx-stat-num">{stats.mastered}</div>
              <div className="vmx-stat-lbl">จำได้แล้ว</div>
            </div>
            <div className="vmx-stat-card">
              <div className="vmx-stat-num">{stats.dueTomorrow}</div>
              <div className="vmx-stat-lbl">ถึงรอบพรุ่งนี้</div>
            </div>
          </div>
        </div>

        </div>
        {!counting && <DueWeek days={stats.week} />}
      </>
    );
  }

  // ─── Active session ─────────────────────────────────────────────
  // Pressing Again is the one moment the app has proof of a gap. Hiding the
  // card for 24 hours at exactly that moment is backwards — every other SRS
  // shows it again before the session ends. The long-term schedule is still
  // written by updateCard, so this only changes what happens in the next few
  // minutes; the card is re-queued at most RELEARN_CAP times so a student who
  // keeps pressing Again can always finish.
  const RELEARN_CAP = 2;

  // A re-queued relearn copy is the PRE-Again snapshot; the grade already
  // reads the live record, the interval previews on the buttons did not.
  const liveRecord = currentCard ? srCardFor(srCards, { ...bankQ, id: currentCard.questionId }) : undefined;
  const liveCard = liveRecord ? { ...liveRecord } : currentCard;

  const handleGrade = (quality) => {
    const token = `${reviewSessionId}:${currentIdx}`;
    if (gradedRef.current === token) return;
    let event;
    const result = setSrCards(current => {
      const { _relearn: _runtime, ...before } = srCardFor(current, { ...bankQ, id: currentCard.questionId }) || initCard(currentCard.questionId);
      // Both schedulers advance on every grade (dual-write), so switching the
      // preference never restarts a schedule from a stale snapshot.
      const updated = gradeCard(before, quality, { scheduler });
      event = createReviewEvent({ question: bankQ, quality, before, after: updated,
        sessionId: reviewSessionId, elapsedMs: timingRef.current.snapshot()[currentQ.id] || 0,
        algorithm: algorithmFor(scheduler) });
      return { ...current, [currentCard.questionId]: updated };
    });
    if (result?.accepted === false) { alertDialog('บันทึกการทบทวนไม่สำเร็จ กรุณาลองใหม่ก่อนข้ามไปข้อถัดไป'); return; }
    gradedRef.current = token;
    // XP and the SR daily quests listen for this at App level; nothing ever
    // dispatched it. Once per card per session — a relearn copy earns no
    // second credit.
    if (!currentCard._relearn) {
      try { window.dispatchEvent(new CustomEvent('vmx-sr-card-graded', { detail: { quality } })); } catch { /* no-op */ }
    }
    if (event) import('../lib/study-event-log.js').then(async ({ appendStudyEvents }) => {
      const saved = await appendStudyEvents(ownerId, [event]);
      if (!saved.ok) alertDialog('บันทึกตารางทบทวนแล้ว แต่รายละเอียดรอบนี้ยังเก็บถาวรไม่ได้');
      else if (ownerId) (await import('../lib/study-event-sync.js')).syncStudyEvents(ownerId);
    }).catch(() => alertDialog('บันทึกตารางทบทวนแล้ว แต่รายละเอียดรอบนี้ยังเก็บถาวรไม่ได้'));
    if (quality >= 1) setCorrectCount(correctCount + 1);
    setReviewedCount(reviewedCount + 1);
    setShowAnswer(false);

    const relearned = (currentCard._relearn || 0);
    if (quality === 0 && relearned < RELEARN_CAP) {
      setSessionCards([...sessionCards, { ...currentCard, _relearn: relearned + 1 }]);
    }

    if (currentIdx < sessionCards.length - 1) setCurrentIdx(currentIdx + 1);
    else setCurrentIdx(sessionCards.length);
  };

  const relearnLeft = RELEARN_CAP - (currentCard?._relearn || 0);
  // Each grade button labels itself from the selected scheduler's own
  // arithmetic — SM-2 previewInterval or the FSRS equivalent.

  // Session complete
  if (!currentQ) {
    // duePool is live — every graded card has already left it, so subtracting
    // the session count again went negative and hid the continue button
    // while cards were still due.
    const remaining = duePool.length;
    return (
      <>
        {partialNotice}
        <div className="vmx-hero">
          <h1>ทบทวน<em>เสร็จแล้ว</em></h1>
        </div>
        <div className="vmx-results-hero">
          <Mochi state={reviewedCount > 0 ? 'happy' : 'idle'} size={80} animate slot="review-complete" className="vmx-result-mochi" />
          <div className="vmx-score-big pass">{reviewedCount}</div>
          <div className="vmx-score-label">ทบทวนไปแล้ว</div>
          <div className="vmx-score-frac">{correctCount} ได้, {reviewedCount - correctCount} ต้องทบทวน</div>
        </div>
        <div className="vmx-stat-grid">
          <div className="vmx-stat-card"><div className="vmx-stat-num">{stats.total}</div><div className="vmx-stat-lbl">การ์ดทั้งหมด</div></div>
          <div className="vmx-stat-card"><div className="vmx-stat-num" style={{ color: 'var(--clr-sage-text)' }}>{stats.mastered}</div><div className="vmx-stat-lbl">จำได้แล้ว</div></div>
          <div className="vmx-stat-card"><div className="vmx-stat-num" style={{ color: 'var(--clr-gold-text)' }}>{remaining > 0 ? remaining : stats.dueTomorrow}</div><div className="vmx-stat-lbl">{remaining > 0 ? 'ค้างอีก' : 'ถึงรอบพรุ่งนี้'}</div></div>
        </div>
        <div className="vmx-btn-row">
          <button className="vmx-btn vmx-btn-ghost" onClick={goHome}><Way to="back" /> กลับหน้าแรก</button>
          {remaining > 0 && (
            <button className="vmx-btn vmx-btn-primary" onClick={() => { setSessionCards(null); }}>
              ทำต่ออีกรอบ
            </button>
          )}
        </div>
      </>
    );
  }

  const intervalPreviews = previewIntervals(liveCard, scheduler);

  // Show question as flashcard
  // (Match type is excluded by isFlashcardCompatible — branch kept for safety)
  let answerText = '';
  let answerNode = null;
  if (currentQ.type === 'mcq') {
    const opt = currentQ.options?.[currentQ.answer];
    answerText = opt
      ? `${String.fromCharCode(65 + currentQ.answer)}. ${stripRichText(opt)}`
      : 'คำตอบของข้อนี้ผิดรูปแบบ — แจ้งให้ทีมแก้';
  } else if (currentQ.type === 'tf') {
    // The key of a true/false card: the statement's value, said in words, in a
    // neutral pill (red here read as "you were wrong").
    answerNode = (
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: 8,
        padding: '6px 16px', borderRadius: 999,
        background: 'var(--clr-surface-2)',
        color: 'var(--clr-ink)',
        border: '1px solid var(--clr-border)',
        fontWeight: 700,
        fontSize: 18,
      }}>
        {currentQ.answer ? '✓ TRUE' : '✗ FALSE'}
      </span>
    );
    answerText = currentQ.answer ? 'True' : 'False';
  } else if (currentQ.type === 'tfc') {
    // The key the printed paper uses, then the corrected sentence.
    answerText = [tfcKeyLine(currentQ, stripRichText), currentQ.answer === false && currentQ.fix?.sentence ? stripRichText(currentQ.fix.sentence) : ''].filter(Boolean).join('\n');
  } else if (currentQ.type === 'fill') {
    // The numbered key the printed paper and the Anki card use: "(1) a (2) b", and where the order is free it says so.
    answerText = fillKeyLine(currentQ, stripRichText);
  } else if (currentQ.type === 'match') {
    answerText = currentQ.pairs.map((p) => `${stripRichText(p.left)} → ${stripRichText(matchLabel(currentQ, p.right))}`).join('\n');
  } else if (currentQ.type === 'flashcard') {
    // User-authored card from "Highlight → Flashcard" — back side
    // is plain text the user typed; fall back to `answer` for any
    // legacy/imported shape that uses the generic field name.
    answerText = stripRichText(currentQ.back || currentQ.answer || '');
  }

  // Friendly Thai label for the question type — shows up in the SR badge
  const typeLabel = {
    mcq: 'ปรนัย',
    tf: 'ถูก-ผิด',
    fill: 'เติมคำ',
    match: 'จับคู่',
    flashcard: 'Flashcard',
    cloze: 'Cloze',
    'image-occlusion': 'ปิดภาพ',
  }[currentQ.type] || currentQ.type;

  // Where the round stands and when this card came due, over every kind of card.
  const cardHead = (
    <>
      <div className="vmx-sr-top">
        <div className="vmx-progress">
          <Mochi state={showAnswer ? 'read' : 'think'} size={32} slot="review-card" className="vmx-status-mochi" />
          <span className="vmx-progress-case">ใบที่</span>
          <strong>{currentIdx + 1}</strong> / {sessionCards.length}
        </div>
        <div className="vmx-sr-due">ถึงรอบ {fmtDate(dueAt(currentCard, scheduler))}</div>
      </div>
      <div className="vmx-progress-bar">
        <div className="vmx-progress-fill" style={{ '--p': (currentIdx + 1) / sessionCards.length }}></div>
      </div>
    </>
  );

  // Wave-4 dispatch: Image Occlusion + Cloze cards have rich
  // front/back renderings that don't fit the linear "stem + answer
  // text" layout below. Hand them off to their own components which
  // own the grading buttons too. The main SR shell still owns
  // progress/next-review/type badge above; the component returns
  // null when not its turn so React can re-mount cleanly.
  if (currentQ.type === 'image-occlusion') {
    return (
      <>
        {partialNotice}
        {cardHead}
        <ImageOcclusionCard q={currentQ} showAnswer={showAnswer} onReveal={() => setShowAnswer(true)} />
        {showAnswer && (
          <div className="vmx-grade-row">
            <button className="vmx-btn vmx-btn-rose" onClick={() => handleGrade(0)}>0, Again</button>
            <button className="vmx-btn vmx-btn-gold" onClick={() => handleGrade(1)}>1, Hard</button>
            <button className="vmx-btn vmx-btn-sage" onClick={() => handleGrade(2)}>2, Good</button>
            <button className="vmx-btn vmx-btn-primary" onClick={() => handleGrade(3)}>3, Easy</button>
          </div>
        )}
      </>
    );
  }

  if (currentQ.type === 'cloze') {
    return (
      <>
        {partialNotice}
        {cardHead}
        <ClozeCard q={currentQ} showAnswer={showAnswer} onReveal={() => setShowAnswer(true)} />
        {showAnswer && (
          <div className="vmx-grade-row">
            <button className="vmx-btn vmx-btn-rose" onClick={() => handleGrade(0)}>0, Again</button>
            <button className="vmx-btn vmx-btn-gold" onClick={() => handleGrade(1)}>1, Hard</button>
            <button className="vmx-btn vmx-btn-sage" onClick={() => handleGrade(2)}>2, Good</button>
            <button className="vmx-btn vmx-btn-primary" onClick={() => handleGrade(3)}>3, Easy</button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {partialNotice}
      {cardHead}

      <div key={currentQ.id} className={`vmx-flashcard vmx-card-in${hold ? ' vmx-q-hold' : ''}`}>
        <div className="front">
          <div className="vmx-sr-card-head">
            <div className="vmx-qtype-badge">
              {SUBJECTS.find((s) => s.id === currentQ.subject)?.name || currentQ.subject}
              {', '}{typeLabel}
            </div>
            {setUiLang && <LangSwitch prepare={() => loadEnglish(roundQs)} onChoose={setUiLang} />}
          </div>
          {thaiNote && <p className="vmx-thai-note">{thaiNote}</p>}
          {currentQ.passage && (
            <div style={{ textAlign: 'left' }}>
              <CaseSlot text={currentQ.passage} title={currentQ.passage_title} subject={currentQ.subject} ownerId={ownerId} ask={currentQ.q || ''} questionKey={`${currentQ.subject}:${currentQ.id}`} />
            </div>
          )}
          {/* The figure as the practice card shows it (Question.jsx): one figure
              from image or imagePath, above the stem, with the question's own
              alt, its caption and its credit. The card used to announce
              "Question 822 image, com3/…" for one field and a stock phrase for
              the other, and showed neither caption nor credit. */}
          {safeImageUrl(currentQ.image || currentQ.imagePath) && (
            <ZoomableImage
              src={safeImageUrl(currentQ.image || currentQ.imagePath)}
              alt={currentQ.imageAlt || `ภาพประกอบข้อ ${currentQ.id} วิชา ${currentQ.subject || ''}`.trim()}
              caption={currentQ.imageCaption}
              credit={currentQ.imageCredit}
              sourceUrl={currentQ.imageSourceUrl}
              // Capped by the screen (styles.css, .vmx-flashcard): the button
              // that turns the card over stays in view under the picture.
              maxHeight="var(--vmx-sr-figure-max, 320px)"
            />
          )}
          <div className="vmx-read-row">
            <div ref={frontRef} className={`vmx-read-grow${voice.readingId === `${readPrefix}q` ? ' is-reading' : ''}`}>
              <StemText text={frontStem(currentQ)} ask={(content) => <div style={{ fontSize: 18 }}>{content}</div>} />
            </div>
            <ListenButton what="q" on={voice.readingId === `${readPrefix}q`} onClick={() => voice.speak(srJob(currentQ, 'q'))} onPointerDown={voice.preload} />
          </div>
          {voice.note && <p className="vmx-tts-note" role="status">{voice.note.text}</p>}
        </div>
        {showAnswer && (
          <MotionEnter effect="flip" className="back">
            <div className="answer">
              {answerNode || <span lang={langOf(answerText)}>{answerText}</span>}
            </div>
            {/* A disputed key (major flag) carries its caution here too: all
                15 can enter spaced repetition, and the card shows the key. */}
            {/* Keyed by the card: FlagChip keeps whether it is open, and one opened on a
                disputed card opened already expanded on the next. */}
            <FlagChip key={`flag:${currentQ.subject}:${currentQ.id}`} flag={currentQ.flag} revealed />
            {currentQ.explain && (
              <div className="vmx-read-row">
                <div ref={backTextRef} className={`vmx-read-grow vmx-sr-explain${voice.readingId === `${readPrefix}explain` ? ' is-reading' : ''}`}><RichBlocks text={currentQ.explain} /></div>
                <ListenButton what="explain" on={voice.readingId === `${readPrefix}explain`} onClick={() => voice.speak(srJob(currentQ, 'explain'))} onPointerDown={voice.preload} />
              </div>
            )}
            {safeImageUrl(currentQ.explainImage) && (
              <ZoomableImage
                src={safeImageUrl(currentQ.explainImage)}
                alt={currentQ.explainImageAlt || `ภาพประกอบเฉลยข้อ ${currentQ.id}`}
                caption={currentQ.explainImageCaption}
                credit={currentQ.explainImageCredit}
                sourceUrl={currentQ.explainImageSourceUrl}
                maxHeight={420}
              />
            )}
            {/* The slide the answer rests on and the real picture of what it names, as in practice. */}
            <EvidenceSlot key={bankQ.id} q={currentQ} />
            {/* The moment a card is revealed is the moment to offer the
                checked summary — same judged mapping ReviewView uses, so
                past-paper cards resolve to a real article too. Shown for
                every reveal: the student explicitly asked to see this
                answer, right or wrong. */}
            <WikiLinkForQuestion q={currentQ} onOpenWiki={onOpenWiki} onlyWhenWrong={false} />
          </MotionEnter>
        )}
      </div>

      {!showAnswer ? (
        <div className="vmx-btn-row is-center">
          <MotionButton className="vmx-btn vmx-btn-primary" onClick={() => setShowAnswer(true)} style={{ minWidth: 240 }} aria-label="แสดงคำตอบ (Space)">
            แสดงคำตอบ<span className="vmx-key-hint"> (Space)</span>
          </MotionButton>
        </div>
      ) : (
        // Every sublabel is computed by the scheduler itself. They used to be
        // written by hand and had drifted: Again promised "< 1 min" while
        // hiding the card for a full day, Easy multiplied by a hardcoded 2.5
        // instead of the card's own ease, and Good showed a range.
        <div className="vmx-sr-grade">
          <button className="vmx-sr-btn again" onClick={() => handleGrade(0)}>
            <div className="label">Again</div>
            <div className="sub">{relearnLeft > 0 ? 'ท้ายรอบนี้' : `${intervalPreviews[0]} วัน`}</div>
          </button>
          <button className="vmx-sr-btn hard" onClick={() => handleGrade(1)}>
            <div className="label">Hard</div>
            <div className="sub">{intervalPreviews[1]} วัน</div>
          </button>
          <button className="vmx-sr-btn good" onClick={() => handleGrade(2)}>
            <div className="label">Good</div>
            <div className="sub">{intervalPreviews[2]} วัน</div>
          </button>
          <button className="vmx-sr-btn easy" onClick={() => handleGrade(3)}>
            <div className="label">Easy</div>
            <div className="sub">{intervalPreviews[3]} วัน</div>
          </button>
        </div>
      )}

      {voice.bar}
      <div className="vmx-btn-row" style={{ marginTop: 16 }}>
        <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setSessionCards(null)}><Way to="back" /> เปลี่ยนการตั้งค่า</button>
        <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={goHome}>หยุดและออก</button>
      </div>
    </>
  );
}
