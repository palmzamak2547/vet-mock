import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useEntryState } from '../hooks/useEntryState.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { shownName, shownPicture } from '../lib/public-display.js';
import { isAutoName } from '../lib/identity-gate.js';
import { subjectText, streakShown, bangkokDayNumber } from '../hooks/utils.js';
import { QB, isQBYearLoaded, onQBMerged } from '../data/questions.js';
import { planWaiting as planWaitingNow, welcomeShown } from '../lib/home-plan-wait.js';
// Phase 2 perf: lightweight precomputed Q counts for header/total
// displays — keeps "1,612 ข้อ" labels cheap and doesn't require the
// full QB to be scanned on every re-render.
import { Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE } from '../data/q-counts.js';
import { QB_TOTAL, Q_CURRENT_SCOPE_COUNTS, Q_HIGH_PREDICTION_COUNTS, Q_VISIBLE_COUNTS_BY_SUBJECT, Q_VISIBLE_COUNTS_BY_YEAR } from '../data/q-counts.js';
import { hasSupabase } from '../lib/supabase.js';
import { useBuddyPanel } from '../hooks/useStudyBuddies.js';
import { getUpcomingExams, SEMESTER, EXAM_SCHEDULE, getNextExam, fmtThaiDate, calendarDay, shortCountdown, getNextClass, getCurrentClass, getHomeMilestone, getUpcomingEvents } from '../data/schedule.js';
import { SUBJECTS, SUBJECTS_BY_YEAR, YEARS, CURRENT_YEAR, visibleQuestionCount, yearForSubject, hiddenTopicIdsFor } from '../data/curriculum.js';
import { hasNotes } from '../data/notes-registry.generated.js';
import { librarySubjectCounts } from '../lib/library.js';
import { LATEST_CHANGELOG, RECENT_CHANGELOG, SCOPE_LABELS } from '../data/latest-changelog.generated.js';
import { loadSeen, markSeen, saveSeen, unseenReleases, isNews, chipDue, loadChipDay, saveChipDay, localDay } from '../lib/changelog-seen.js';
import { useLocalStorage } from '../hooks/useStorage.js';
import { seasonalMochiKey } from '../lib/seasonal-mochi.js';
import { SEASONAL_MOCHI } from '../data/art.js';
import { useBuddy } from '../hooks/useBuddy.js';
import { homeCompanion } from '../lib/buddy.js';
import { pickTodaysQ, readTodaysQStatus, dailyQStreak, fetchTodaysClassPulse, todayKey } from '../lib/daily-q.js';
// Phase Wrapped banner — surfaces a Spotify-Wrapped-style recap once
// a phase ends. Cheap helpers; the heavy canvas + card UI is lazy.
import { getCompletedPhase, hasPhaseActivity, isWrappedDismissed, markWrappedDismissed } from '../lib/phase-wrapped.js';
import { isTopicRead } from '../lib/study-progress.js';
import { isQuestionDeliverable } from '../data/question-delivery.generated.js';
import { buildExamPool, stillWrongInYear, wrongChip } from '../lib/exam-pool.js';
import { initCard } from '../hooks/sm2.js';
import { getCardStats, readSchedulerPreference, subscribeSchedulerPreference } from '../lib/sr-scheduler.js';
import { isFlashcardCompatible, reviewQuestionsInContext } from '../hooks/sr-filter.js';
import { loadUserFlashcards, srCardFor } from '../lib/user-flashcards.js';
import { loadOcclusionCards } from '../lib/image-occlusion.js';
import { alertDialog } from '../lib/dialog.js';
import { computeSubjectProgress } from '../lib/subject-progress.js';
import SubjectCover from '../components/SubjectCover.jsx';
// HomeQuickGrid — the rail's learn group as an icon grid, for screens that
// have no rail (CSS-gated below 1024px; the feature menu hides its own learn
// group there, so each destination has one tile).
import HomeQuickGrid from '../components/HomeQuickGrid.jsx';
// The student's own record, computed once for Home and the profile hub so
// the two surfaces cannot disagree about a week, a class or a day.
import { weekTrack, classRowLabel, shortThaiDay } from '../lib/study-record.js';

// DailyGoalCard is lazy-loaded — it only renders if there's history,
// and most users will see it after some interaction. Keeps HomeView's
// shell as small as possible.
const DailyGoalCard = lazyWithRetry(() => import('../components/DailyGoalCard.jsx'));
// StudyBuddiesPanel — Supabase presence-driven, only meaningful when
// other users are online too. Lazy so its lookup table doesn't bloat
// the cold home render.
const StudyBuddiesPanel = lazyWithRetry(() => import('../components/StudyBuddiesPanel.jsx'));
// A2HS prompt chip — lazy because most users will dismiss or already
// have it installed; no need to ship the iOS-tip modal HTML eagerly.
const PWAInstallChip = lazyWithRetry(() => import('../components/PWAInstallChip.jsx'));
// Daily Q modal — single MCQ habit loop, deterministic per-date pick.
const TodaysQModal = lazyWithRetry(() => import('../components/TodaysQModal.jsx'));
// NextActionCard — "study coach" surface (one primary action card with
// up to 3 personalised picks: exam-soon · SR due · wrong streak · weak
// subject · random fallback). Replaces the "menu of tools" feel called
// out in Palm's friend's review.
import NextActionCard from '../components/NextActionCard.jsx';
import ExamCountdown from '../components/ExamCountdown.jsx';
import { wrapUpFor, wrapUpStillAhead } from '../data/exam-wrapups.js';
import { examWindowFor, examEndMs, subjectExamState, examStartTime } from '../lib/exam-countdown.js';
import { scopeForPhase, topicOnPaper } from '../lib/exam-scope.js';
import { contentPhase, movedNotice, paperInTimetable, termYearLabel, unsplitNotice } from '../lib/current-phase.js';
// FeatureMenu — categorized feature grid (practice/learn/progress/tools)
// derived from the shared feature registry. Replaces the old scattered
// "เครื่องมือปีX" + "Multiplayer" grids + bottom text-link strip.
import FeatureMenu from '../components/FeatureMenu.jsx';
import Mochi from '../components/Mochi.jsx';
import { useMotionPreferences } from '../hooks/useMotionPreferences.js';
import { artImgFallback } from '../lib/art-fallback.js';
import NavIcon from '../components/NavIcon.jsx';
import { truncateThai } from '../lib/thai-text.js';
import { practicePreset } from '../lib/app-flow.js';
import { EXAM_SCOPE_LABELS, examScopeForPhase } from '../lib/question-prediction.js';
import { adjustOpen, decide, peekWhy, setAdjustOpen, takeWhy } from '../lib/decide.js';
import { HOME_MODE } from '../lib/decisions/home-mode.js';
// QuestsPanel — Duolingo-style daily quests. Lazy because most users
// won't need it on first paint, and it pulls in quests + xp libs
// (~15KB combined). Mounted under the streak chip row.
const QuestsPanel = lazyWithRetry(() => import('../components/QuestsPanel.jsx'));
const ChristmasHeroBanner = lazyWithRetry(() => import('../components/christmas/ChristmasHeroBanner.jsx'));

// onlineCount/onlineStatus are now passed as props (hook lives in App
// so the WebSocket presence survives view changes — see App.jsx).
// Phase metadata for label rendering. Mirrors PhaseSelectView's PHASES.
const PHASE_LABELS = {
  '1-mid':   { thai: 'เทอม 1 กลางภาค', short: 'เทอม 1 กลาง',  semester: 1 },
  '1-final': { thai: 'เทอม 1 ปลายภาค', short: 'เทอม 1 ปลาย',  semester: 1 },
  '2-mid':   { thai: 'เทอม 2 กลางภาค', short: 'เทอม 2 กลาง',  semester: 2 },
  '2-final': { thai: 'เทอม 2 ปลายภาค', short: 'เทอม 2 ปลาย',  semester: 2 },
};

// Shared empty list so a year without subjects does not mint a fresh array
// (and a fresh memo dependency) on every render.
const NO_SUBJECTS = Object.freeze([]);
const courseNamed = (c) => {
  const name = c && [...SUBJECTS, ...Object.values(SUBJECTS_BY_YEAR).flat()].find((s) => s.id === c.subject)?.name;
  return name ? { ...c, title: name } : null;
};
// Same idea for list props that may arrive undefined: a fresh [] per render
// would hand every memo below a new dependency each time.
const NO_ITEMS = Object.freeze([]);
// "21 ก.ย." for a subject card; fmtThaiDate's full weekday form is too long
// for the one line the card can spare. The day is the calendar day the date
// names (calendarDay), so a phone set west of UTC no longer shows it a day early.
const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const shortThaiDate = (dateStr) => {
  const d = calendarDay(dateStr);
  return Number.isNaN(d.getTime()) ? '' : `${d.getUTCDate()} ${TH_MONTHS[d.getUTCMonth()]}`;
};

export default function HomeView({ onOpenWrapUp = null, setView, openScope = null, setMode, setSubject, setTopic, setPracticeMode, setNumQuestions, setUseTimer, setTimePerQ, startExam, replayQuestions, onStartPanic, onStartSubjectPanic = null, srCards, bookmarks, customQuestions, user, profile, readingChecklist = {}, onlineCount = 0, onlineStatus = 'disabled', selectedYear = CURRENT_YEAR, setSelectedYear, selectedPhase, setSelectedPhase, phaseStatus = null, pendingResume, resumePendingExam, dismissPendingExam, history = [], streakData = null, setFeedbackPrefill, onSketch, onVoiceSettings, onOpenTour, isAdmin = false, accountUnread = false, accountReading = false, season = 'default', setSeasonPref = null }) {
  // Compute the Home badge here, in its lazy view, from the same context as
  // the review planner. Returning from a personal-card editor rereads it too.
  // Due counts follow the device's scheduler preference; the subscription
  // recomputes when it is switched (here or in the SR planner, any tab).
  const [srScheduler, setSrSchedulerState] = useState(readSchedulerPreference());
  useEffect(() => subscribeSchedulerPreference(() => setSrSchedulerState(readSchedulerPreference())), []);
  const cardStats = useMemo(() => {
    const questions = [...QB.filter(isQuestionDeliverable), ...(customQuestions || []), ...loadUserFlashcards(), ...loadOcclusionCards()];
    const pool = {};
    for (const q of reviewQuestionsInContext(questions, { selectedYear, selectedPhase }).filter(isFlashcardCompatible)) {
      // A renumbered card of the student's keeps its history under its old id.
      pool[q.id] = srCardFor(srCards, q) || initCard(q.id);
    }
    return getCardStats(pool, srScheduler);
  }, [srCards, customQuestions, selectedYear, selectedPhase, QB.length, srScheduler]);

  const practiceCounts = useMemo(() => {
    const pool = buildExamPool({ questions: [...QB, ...(customQuestions || [])], practiceMode: 'all',
      subject: 'all', questionCategory: 'all', selectedYear, selectedPhase });
    const counts = { all: pool.length };
    for (const q of pool) counts[q.subject] = (counts[q.subject] || 0) + 1;
    return counts;
  }, [customQuestions, selectedYear, selectedPhase, QB.length]);

  const launchSR = (count) => {
    // A scoped recommendation must not inherit a filter from an old session.
    try {
      window.localStorage.setItem('vmx-sr-subject-filter', JSON.stringify('all'));
      window.localStorage.setItem('vmx-sr-year-scope', JSON.stringify('current'));
      window.localStorage.setItem('vmx-sr-phase-scope', JSON.stringify('current'));
      // The plan's count is for this one session (SRSessionView reads
      // vmx-sr-plan-size once); the student's own saved size stays theirs.
      if (Number.isInteger(count) && count > 0) window.sessionStorage.setItem('vmx-sr-plan-size', String(count));
      else window.sessionStorage.removeItem('vmx-sr-plan-size');
    } catch {
      void alertDialog('ตั้งแผนทบทวนตามหน้าแรกไม่ได้ โปรดตรวจวิชา ช่วงสอบ และจำนวนการ์ดก่อนเริ่ม');
    }
    setMode?.('sr');
    setView('sr-session');
  };
  // Year context — determines hero copy + reading checklist scope.
  // Years 4 and 5 both carry exam schedules (ภาคต้น 2569); scaffold years
  // carry none, so the countdown banner hides itself when getNextExam
  // returns null rather than being special-cased per year.
  const yearMeta = YEARS.find((y) => y.id === selectedYear) || YEARS.find((y) => y.current) || YEARS[0];
  const isScaffoldYear = !!yearMeta?.scaffold;
  const nextExam = getNextExam(`y${selectedYear}`);
  // The exam period as a whole — null for a year with no timetable, which
  // is the only gate the hero countdown needs. Recomputed on the tick below.
  const examWindow = isScaffoldYear ? null : examWindowFor(`y${selectedYear}`);
  // The last paper of the year's timetable: after it the seasonal Mochi
  // celebrates for three days, then the holiday picture takes over.
  const lastExamDate = (EXAM_SCHEDULE[`y${selectedYear}`] || []).map((e) => e.date).filter(Boolean).sort().at(-1) || null;
  // Today's timetable + the registrar's deadlines, surfaced as chips so the
  // published schedule is one tap away instead of buried in a PDF.
  // After the last class of the day this is tomorrow's first (dayOffset 1),
  // so the chip does not go dark every evening.
  // A class row prints the course's own name in the app, never the
  // registrar's capitals cut mid-word with a room code (5.226); a class whose
  // course the app does not know shows no row.
  const nextClassToday = courseNamed(getNextClass(selectedYear));
  const currentClassNow = getCurrentClass(selectedYear);
  const topMilestone = getHomeMilestone();
  // Faculty/สโมสร announcements with a real date+room (e.g. the stethoscope
  // fitting sessions) — only while they're still ahead, and only for the
  // years they were announced to.
  const nextEvent = getUpcomingEvents(selectedYear, 21)[0] || null;
  const phaseMeta = selectedPhase ? PHASE_LABELS[selectedPhase] : null;
  // A pick the timetable cannot back narrows nothing; the line below says so.
  const unsplit = unsplitNotice(phaseStatus);
  const moved = phaseMeta ? movedNotice(phaseStatus) : null;
  // The first run chose the timetable's paper without a stop at the phase
  // screen (decide.js, phase.firstRun); Home says so once, inside the scope
  // row beside เปลี่ยน, so the subject grid does not move down for it.
  const [firstRunWhy] = useState(() => peekWhy('home'));
  useEffect(() => { takeWhy('home'); }, []);
  // โหมดอื่น: the practice modes the engine did not put first (home.mode).
  const [moreModes, setMoreModes] = useState(() => adjustOpen('home-modes'));
  const toggleMoreModes = () => setMoreModes((open) => { setAdjustOpen('home-modes', !open); return !open; });
  const [extrasOpen, setExtrasOpen] = useEntryState('homeExtras', false);
  // Filter SUBJECTS_BY_YEAR[selectedYear] to phase scope. If no phase
  // selected (e.g. Y6 block-based), show all subjects.
  // Special case: semester === 0 means cross-semester (e.g. VCA license
  // exam prep) — always show regardless of selected phase.
  // Stable identity matters here: quickStats, accBySubject and the practice
  // presets all memoise on `yearSubjects`. A bare filter() minted a new array
  // on every render whenever a phase was selected — the normal case — so
  // every one of those memos silently recomputed on each presence sync and
  // countdown tick. The inputs are a module-level table and a constant
  // phase record, so the list only changes when the year or phase does.
  const allYearSubjects = SUBJECTS_BY_YEAR[selectedYear] || NO_SUBJECTS;
  const yearSubjects = useMemo(() => (phaseMeta
    ? allYearSubjects.filter((s) => s.semester === phaseMeta.semester || s.semester === 0)
    : allYearSubjects), [allYearSubjects, phaseMeta]);
  // Subjects with a one-page wrap-up for the paper in scope (exam-wrapups.js),
  // minus the ones already sat. Deliberately NOT memoised: the tick below
  // re-renders Home every minute or five, and that is what makes the strip
  // disappear on its own when a paper ends. The list is a handful of items.
  // The paper is the one whose content the pages show (the kept pick when
  // nothing is narrowed), and another year's wrap-up carries its year.
  const paperPhase = contentPhase(phaseStatus) ?? selectedPhase;
  const wrapSubjects = yearSubjects
    .map((s) => ({ ...s, wrapUp: wrapUpFor(s.id, selectedYear, paperPhase) }))
    .filter((s) => s.wrapUp
      && wrapUpStillAhead(s.id, getUpcomingExams(`y${selectedYear}`), examEndMs, Date.now(), scopeForPhase(paperPhase)));
  // The current-term sets follow the phase picked at the top of the page —
  // the one control the app already had, the same one the subject grid and
  // the exam countdown obey. No phase = the whole semester. A course with
  // no paper in that phase (POA has none at all) contributes nothing to a
  // phase count; the numbers only ever describe an exam that exists.
  const phaseScope = examScopeForPhase(selectedPhase);
  const scopeLabel = phaseScope ? EXAM_SCOPE_LABELS[phaseScope] : 'ทั้งเทอม';
  const { currentScopeCount, highPredictionCount, nextExamCurrentCount, examByPhase } = useMemo(() => {
    const sumFor = (table, scope) => {
      const bySubject = table[SEMESTER.id]?.[scope] || {};
      return yearSubjects.reduce((total, item) => total + (bySubject[item.id] || 0), 0);
    };
    const nextExamScope = nextExam?.term === 'midterm' || nextExam?.term === 'final'
      ? nextExam.term
      : null;
    // Which subjects sit a paper in the chosen phase, straight from the
    // faculty exam timetable in schedule.js. Absent here = no exam that phase.
    // schedule.js holds the faculty timetable for the years it has been
     // given — y4 and y5 today. For any other year the map would come back
     // empty, and an empty map is indistinguishable from "none of these
     // subjects sits a paper". A year-3 student was shown "ไม่มีสอบกลางภาค"
     // on all nine cards, พยาธิวิทยา and เภสัชวิทยา included, which is simply
     // untrue. Absent data must render as nothing, never as a claim.
    // ...and only for a paper this term's timetable holds: picking เทอม 2
    // กลางภาค under term 1's table matched term 1's midterm rows and told every
    // term-2 card ไม่มีสอบกลางภาค.
    const yearExams = EXAM_SCHEDULE[`y${selectedYear}`] || [];
    const hasTimetable = yearExams.length > 0 && paperInTimetable(selectedYear, selectedPhase);
    const byPhase = new Map();
    if (phaseScope && hasTimetable) {
      for (const exam of yearExams) {
        if (exam.term === phaseScope && exam.subject) byPhase.set(exam.subject, exam);
      }
    }
    return {
      currentScopeCount: sumFor(Q_CURRENT_SCOPE_COUNTS, phaseScope || 'all'),
      highPredictionCount: sumFor(Q_HIGH_PREDICTION_COUNTS, phaseScope || 'all'),
      nextExamCurrentCount: nextExamScope
        ? (Q_CURRENT_SCOPE_COUNTS[SEMESTER.id]?.[nextExamScope]?.[nextExam?.subject] || 0)
        : 0,
      examByPhase: hasTimetable ? byPhase : null,
    };
  }, [nextExam?.subject, nextExam?.term, phaseScope, selectedYear, yearSubjects]);

  // Question count — must match what YearSelectView shows for the same year:
  // Note: hero stat `totalQ` (year + vca + custom) was removed in
  // Round 2 retention overhaul (2026-05-18). Now `allQuestionsPool`
  // (defined below) handles the year-scoped count for the random-Q
  // chip — that's the only surface that still wants a top-level "X ข้อ
  // ในปีนี้" number. Subject grid uses Q_VISIBLE_COUNTS_BY_SUBJECT
  // directly (per-subject) so no aggregate needed there.


  // Changelog announcement: every recent release this device has not seen
  // (lib/changelog-seen.js). It used to keep only the last version closed and
  // announce only the highest one, so a release that merged after a higher
  // number was never announced. The note lists what is unseen, newest first
  // by version, and closing it marks all of them seen.
  const [seenChangelog, setSeenChangelog] = useState(() => loadSeen(RECENT_CHANGELOG));
  useEffect(() => { saveSeen(seenChangelog); }, [seenChangelog]);
  const unseenChangelog = useMemo(() => unseenReleases(RECENT_CHANGELOG, seenChangelog), [seenChangelog]);
  // Release details start OPEN, not collapsed. The old false default hid
  // what was new behind a second tap, so the banner read as a headline
  // with nothing behind it — "ไม่บอกว่ามีอะไรใหม่ กดเข้าไปเช็คไม่ได้".
  // One tap (the chip that opens the banner) now yields the whole list.
  const [expanded, setExpanded] = useState(true);
  const showAnnouncement = unseenChangelog.length > 0;
  // What the note lists: the unseen releases, else (reopened from the bottom
  // strip with nothing unread) the newest one.
  const noteReleases = showAnnouncement ? unseenChangelog : (LATEST_CHANGELOG ? [LATEST_CHANGELOG] : []);
  // Opening the note marks what it shows as seen at that moment (5.226), so
  // the chip does not come back for those releases however the student
  // leaves (back gesture, a tap elsewhere, no ✕). The list is kept as it was
  // opened, so marking it seen does not change the note under the reader.
  const [openedReleases, setOpenedReleases] = useState(null);
  const shownReleases = openedReleases || noteReleases;
  const noteChangeCount = shownReleases.reduce((n, release) => n + release.changes.length, 0);
  // The chip: news only, no count, one Home visit a day (lib/changelog-seen.js).
  // Decided once per visit, so it does not vanish under the reader when the
  // day is recorded.
  const [chipToday] = useState(() => chipDue(unseenChangelog, loadChipDay(), localDay()));
  const newestNews = unseenChangelog.find(isNews);
  useEffect(() => { if (chipToday) saveChipDay(localDay()); }, [chipToday]);

  // Onboarding tour — opt-in via a friendly banner.
  //
  // Old design: auto-modal on first visit. Problem — new users landed
  // on the page, hit a blocker, had to read 4 slides before they could
  // even SEE the home screen. Conversion-killer.
  // New design: a small dismissible banner ("👋 มาทัวร์ก่อนไหม?") with
  // a "ลองทัวร์" CTA that opens the tour modal on demand. First impression
  // is now the actual home page; tour is opt-in.
  // The tour itself now lives at App level (OnboardingTour component) so
  // it can be re-opened from anywhere — the hero "วิธีใช้" button below
  // outlives this banner, which only shows before the first exam attempt.
  const [welcomeDismissed, setWelcomeDismissed] = useLocalStorage('vmx-welcome-dismissed', false);
  // Legacy flag — once true, hide the welcome banner too (users who
  // already saw + dismissed the old auto-modal don't need the banner).
  const [legacyOnboardingSeen] = useLocalStorage('vmx-onboarding-seen', false);
  // An account that could not be read is not a first visit: the header's sync line says so.
  // Nor is an account still being read: the banner would show for a moment
  // and then make way for the tour button, moving the whole page.
  // The day's plan is built from the account's history and this year's
  // questions. Until both are here it holds its place instead of drawing a
  // first plan that changes, and grows, a second later; at most 6 s (a bank
  // that cannot load offline must not hold it for good).
  // The same cap holds the welcome banner (lib/home-plan-wait.js), and a plan
  // once drawn on this visit is never replaced by the placeholder.
  const [planHold, setPlanHold] = useState(true);
  useEffect(() => { const t = setTimeout(() => setPlanHold(false), 6000); return () => clearTimeout(t); }, []);
  const planShown = useRef(false);
  // Read as a store: Home draws the plan the moment the year's bank lands,
  // whether or not anything above it renders again.
  const bankLoaded = useSyncExternalStore(onQBMerged, () => isQBYearLoaded(selectedYear), () => false);
  const planWaiting = planWaitingNow({ capped: !planHold, shown: planShown.current, pendingResume: Boolean(pendingResume), accountReading, historyLength: history.length, bankLoaded });
  if (!planWaiting) planShown.current = true;
  const showWelcome = welcomeShown({ historyLength: history.length, accountUnread, accountReading, capped: !planHold, dismissed: welcomeDismissed, legacySeen: legacyOnboardingSeen });

  // Email-verify banner dismiss — session-only state. We don't persist
  // because we WANT a gentle re-nag if they ignore it across sessions
  // until they actually verify. Once verified, the banner disappears
  // permanently because user.email_confirmed_at flips truthy.
  const [verifyDismissed, setVerifyDismissed] = useState(false);

  // Streak-freeze toast: when updateStreak in App.jsx consumes the
  // one-time freeze (user missed a day but kept streak ≥5), it fires
  // a 'vmx-streak-freeze-used' window event with the new streak as
  // detail. We surface a small banner so the user understands why
  // their streak survived — without it the save is silent and the
  // user might assume the streak system is broken.
  const [freezeNotice, setFreezeNotice] = useState(null);
  useEffect(() => {
    const onFreeze = (e) => {
      setFreezeNotice({ streak: e.detail || 0, ts: Date.now() });
      // Auto-dismiss after 12s. Persistent enough to read but doesn't
      // linger across views.
      setTimeout(() => setFreezeNotice(null), 12_000);
    };
    window.addEventListener('vmx-streak-freeze-used', onFreeze);
    return () => window.removeEventListener('vmx-streak-freeze-used', onFreeze);
  }, []);

  // (Removed dedicated IG banner from HomeView — Palm flagged the
  // home page had too many announcements. IG launch already lives in:
  //   1. Footer (every page)
  //   2. Changelog announcement (the v5.16.0 entry has the launch line)
  //   3. AboutView IG card (full QR + handle + tagline)
  // The single dismiss flag stays in localStorage in case we re-enable
  // it later for a future "follow us" push without losing prior opt-outs.)

  // Tick to keep the countdown banner fresh.
  //
  // Two cadences:
  //   • 1 min when an imminent countdown is shown (banner reads
  //     "อีก N นาที" / "อีก N ชม. M นาที" — needs minute granularity)
  //   • 5 min otherwise — keeps "X days left" accurate across day
  //     rollovers AND, more importantly, lets getNextExam roll forward
  //     when an exam finishes during the day (filtered out by exam-end
  //     time in schedule.js getNextExam, but only re-evaluated on
  //     re-render — without this tick, the banner would show a finished
  //     exam until the user did something else that re-rendered the
  //     home page).
  const [, setTick] = useState(0);
  const countdown = nextExam ? shortCountdown(nextExam) : null;
  useEffect(() => {
    const intervalMs = countdown ? 60_000 : 5 * 60_000;
    const id = setInterval(() => setTick((n) => n + 1), intervalMs);
    return () => clearInterval(id);
  }, [nextExam, countdown]);

  const companionMochi = useMemo(() => {
    const key = seasonalMochiKey({ daysLeft: nextExam?.daysLeft ?? null, lastExamDate });
    return key ? SEASONAL_MOCHI[key] || null : null;
  }, [nextExam?.daysLeft, lastExamDate]);
  // The buddy the student picked (Pomodoro or the Mochi page) sits here too;
  // without a pick it is the season's Mochi picture.
  const { picked: pickedBuddy, buddy: pickedBuddyArt } = useBuddy();
  const companion = useMemo(() => homeCompanion(companionMochi, pickedBuddy), [companionMochi, pickedBuddy]);
  const companionImg = companion.src;
  const companionAlt = companion.alt;
  const { preferences } = useMotionPreferences();
  const companionOn = preferences.companion && preferences.mode !== 'off';

  // ─── Quick stats: study streak + today count + wrong Q pool ────
  // Computed from history (date + correct flag). Streak counts
  // consecutive days ending today (or yesterday if user hasn't
  // studied yet today). Wrong pool = Q IDs the user answered wrong,
  // grouped by frequency.
  //
  // Memoised on `history` — without this, the 60s tick interval
  // re-ran the entire scan + Map build + sort on every tick.
  // For a power user with 1000+ history rows that was ~5-20ms of
  // synchronous work every minute, plus the same cost on every
  // unrelated re-render (subject swap, modal open, etc.).
  const quickStats = useMemo(() => {
    if (!Array.isArray(history) || history.length === 0) {
      return { streak: streakShown(streakData), todayCount: 0, wrongCount: 0, wrongIds: [] };
    }
    // Bangkok days, as the strip below and the streak count them.
    const ymd = (d) => bangkokDayNumber(d);
    const todayKey = ymd(Date.now());
    let todayCount = 0;
    // Year scoping — Palm directive 2026-05-19 data-layer audit round 3.
    //   • streak  → CROSS-YEAR (habit counter, intentional, all years count)
    //   • todayCount → year-scoped (only counts current-year Qs · so user
    //                  in Y5 doesn't see "วันนี้ 5 ข้อ" if those 5 were Y4)
    //   • wrongCount/wrongIds → year-scoped · feeds chip "🎯 ทบทวนข้อผิด N"
    //                  + NextActionCard Priority 3. Mismatch with the
    //                  actual pool that startExam would assemble (which
    //                  year-filters via yearScope()) created UI/behavior
    //                  divergence: chip promised 50 but only 30 in pool.
    // The year, not the period: the pool the chip opens ('wrong' is a curated
    // mode) keeps every question of the year, both terms. Reading the subject
    // through the period's subject list dropped the other term's misses from
    // the count while the set still served them.
    const inYear = (h) => {
      // Prefer explicit year tag if entry has it (data-layer audit
      // backfilled this), else fall back to the subject's year.
      if (typeof h?.year === 'number') return h.year === selectedYear;
      const subjectYear = yearForSubject(h?.subject);
      return subjectYear == null || subjectYear === selectedYear;
    };
    for (const h of history) {
      if (!h?.date) continue;
      // todayCount is year-scoped per the rule above.
      if (ymd(h.date) === todayKey && inYear(h)) todayCount++;
    }
    // The saved streak is the authority, because it is the only one that
    // knows about the freeze. Walking back over days that have answers stops
    // dead at a frozen day, so the toast could say "your 8-day streak was
    // saved" while the card directly beneath it read 1. Both numbers advance
    // on the same event (a graded set), so this is not a staleness trade.
    // The walk stays, inside streakShown, for a history restored from the
    // cloud before the streak record catches up. Read as of today: a run that
    // ended reads 0, not its old length. Any year's answer counts for a day.
    const streak = streakShown(streakData, Date.now(), history);
    // The pool's own verdict rule (latest attempt by date, not array order —
    // two synced devices interleave rows), year-scoped like the pool the chip
    // opens, so the number on the button is the number of questions it serves.
    // Counted by the rule the set is served by (stillWrongInYear): the year's
    // misses in both terms, and never a blocked question, which made the chip
    // say 1 and open none.
    const { keys: wrongKeys, counts: wrongCounts } = stillWrongInYear(history, selectedYear);
    const wrongIds = [...wrongKeys].sort((a, b) => (wrongCounts.get(b) || 0) - (wrongCounts.get(a) || 0));
    return { streak, todayCount, wrongCount: wrongIds.length, wrongIds };
  }, [history, yearSubjects, selectedYear, streakData]);

  // The last seven days, for the phone's streak row. Same helper the rhythm
  // console and the profile hub read, so the three never show three weeks.
  const weekDots = useMemo(() => weekTrack(history), [history]);

  // Quick action: random 1 Q from full QB. Goes STRAIGHT into ExamView
  // via startExam({overrides}) — bypasses ConfigView so the user gets
  // the question in 1 click instead of 2. Bug fixed 2026-05-16: was
  // routing to 'config' with setSubject(null), which made startExam see
  // subject=null → pool filter `q.subject === null` returned empty →
  // "ไม่มีข้อสอบในหมวดนี้" alert. Now uses startExam overrides so
  // there's no async state-batching gap.
  // Year-scoped pool size — Palm directive 2026-05-19 data-layer audit
  // round 2. Was `QB_TOTAL` (cross-year 2,650) → user in Y4 saw 2,650
  // ข้อ but only 2,095 were actually their year. Same bug nudged
  // "🎲 ฝึก 1 ข้อด่วน" into the cross-year fallback path in App.startExam.
  // Custom Qs filtered by `q.year === selectedYear` (auto-tagged via
  // QuestionManagerView.save). Subjects without year (legacy custom Qs
  // pre-data-layer-audit) fall through `yearForSubject` lookup.
  const allQuestionsPool = useMemo(() => {
    // Visible, not raw — the random-Q chip must agree with the subject
    // cards rendered right under it.
    const yearQ = Q_VISIBLE_COUNTS_BY_YEAR[selectedYear] || 0;
    const customForYear = (customQuestions || []).filter((q) => {
      // Prefer explicit year tag (custom Qs created after data-layer audit).
      if (typeof q?.year === 'number') return q.year === selectedYear;
      // Legacy custom Q without year tag → derive from subject via
      // shared utility. Conservative — under-include rather than leak.
      return yearForSubject(q?.subject) === selectedYear;
    }).length;
    return yearQ + customForYear;
  }, [selectedYear, customQuestions]);
  // Round 2B 2026-05-18: transient "กำลังเตรียมข้อแรก..." copy when
  // user clicks the random-Q chip but ExamView hasn't mounted yet.
  // Cleared by component unmount + a safety timeout.
  const [quickActionPending, setQuickActionPending] = useState(false);

  // Shelf doc counts — same session-cached catalog every other consumer
  // uses. A subject with no questions and no notes but REAL documents
  // must open its shelf, not a request-content form (SubjectSelectView
  // already behaved this way; the home grid did not).
  const [shelfCounts, setShelfCounts] = useState(null);
  useEffect(() => {
    let alive = true;
    librarySubjectCounts().then((m) => { if (alive) setShelfCounts(m); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!quickActionPending) return;
    const t = setTimeout(() => setQuickActionPending(false), 1500);
    return () => clearTimeout(t);
  }, [quickActionPending]);
  const launchRandomQ = () => {
    if (allQuestionsPool === 0) return;
    setQuickActionPending(true);
    // Round 2B 2026-05-18: prefer the pre-cached Q if available —
    // bypasses startExam's pool assembly (which awaits loadQB on cold
    // start). replayQuestions sets state in one shot, view='exam', no
    // batching gap. Side-effect: still call setMode/setSubject/etc.
    // so downstream resume + analytics see consistent state.
    const cachedQ = prefetchedRandomQRef.current;
    if (cachedQ && typeof replayQuestions === 'function') {
      if (setMode) setMode('quick');
      if (setSubject) setSubject('all');
      if (setTopic) setTopic(null);
      if (setPracticeMode) setPracticeMode('all');
      if (setNumQuestions) setNumQuestions(1);
      if (setUseTimer) setUseTimer(false);
      prefetchedRandomQRef.current = null; // consume; next idle re-pick
      replayQuestions([cachedQ]);
      return;
    }
    // Fallback: original startExam pool-assembly path.
    if (startExam) {
      startExam({
        mode: 'quick',
        practiceMode: 'all',
        subject: 'all',
        topic: null,
        questionCategory: 'all',
        numQuestions: 1,
        useTimer: false,
      });
    }
  };

  // Subject accuracy in the last 90 days — used by NextActionCard
  // to pick the weakest subject + by SubjectGrid card chips. Lifted
  // here so we only iterate `history` once. ≥5 attempts gating handled
  // by consumers (avoids "100% (1/1)" misleading display).
  //
  // Year-scoping — Palm directive 2026-05-18 Q3=C: weakness signal is
  // computed from lifetime history (long-term pattern) BUT restricted
  // to subjects in the user's current year. Prevents a Y5 user from
  // being told to "ลุย com3" (a Y4 subject they already finished).
  const accBySubject = useMemo(() => {
    const acc = {};
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    if (!Array.isArray(history)) return acc;
    const yearSubjectIdSet = new Set((yearSubjects || []).map((s) => s.id));
    for (const h of history) {
      if (!h?.subject || h.date == null) continue;
      // Q3=C: drop entries whose subject isn't in current year's pool.
      if (yearSubjectIdSet.size > 0 && !yearSubjectIdSet.has(h.subject)) continue;
      const ts = new Date(h.date).getTime();
      if (ts < cutoff) continue;
      if (!acc[h.subject]) acc[h.subject] = { total: 0, correct: 0 };
      acc[h.subject].total++;
      if (h.correct) acc[h.subject].correct++;
    }
    return acc;
  }, [history, yearSubjects]);

  // ─── Practice presets (โหมดซ้อม): weakest topic + last session ──
  // This used to be computed inline in the render body: an index over the
  // ENTIRE question bank (4,500+ entries), a full history scan and a
  // localStorage read on EVERY HomeView render — and HomeView re-renders on
  // every presence sync, countdown tick and quick-chip state change.
  // Memoised on the inputs it actually reads. Topic-granular because it
  // gives a more actionable signal than subject-level: min 10 attempts,
  // < 70%, scoped to the phase-filtered subjects so a sem-1 weak topic is
  // not suggested while the student is in sem 2.
  const practicePresets = useMemo(() => {
    const yearSubjectIds = new Set(yearSubjects.map((s) => s.id));
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    // Index Q→topic for history lookups (history doesn't store topic).
    // Compound key (subject + ':' + id) because Q IDs collide across
    // subjects historically (e.g. com4 ↔ engprof both use 1100-1160).
    const qIndex = new Map();
    for (const q of QB) if (isQuestionDeliverable(q)) qIndex.set(q.subject + ':' + q.id, q);
    const topicAcc = {};
    for (const h of (history || [])) {
      if (!h?.subject || !yearSubjectIds.has(h.subject)) continue;
      if (h.date && h.date < cutoff) continue;
      const q = qIndex.get(h.subject + ':' + h.questionId);
      const topic = q?.topic;
      if (!topic) continue;
      const key = `${h.subject}::${topic}`;
      if (!topicAcc[key]) topicAcc[key] = { subject: h.subject, topic, total: 0, correct: 0 };
      topicAcc[key].total++;
      if (h.correct) topicAcc[key].correct++;
    }
    let weakSubj = null, weakTopic = null, weakPct = 100;
    for (const { subject: sid, topic, total, correct } of Object.values(topicAcc)) {
      if (total < 10) continue;
      const pct = Math.round((correct / total) * 100);
      if (pct < weakPct && pct < 70) {
        weakPct = pct; weakSubj = sid; weakTopic = topic;
      }
    }
    // Structured last-session-config first (full restore); fall back to a
    // history scan for users who took exams before the snapshot existed.
    let lastSession = null;
    try {
      const raw = window.localStorage?.getItem('vmx-last-session-config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.subject && yearSubjectIds.has(parsed.subject)) lastSession = parsed;
      }
    } catch {}
    let lastSubj = lastSession?.subject || null;
    if (!lastSubj) {
      let lastTs = 0;
      for (const h of (history || [])) {
        if (!h?.subject || !yearSubjectIds.has(h.subject)) continue;
        if ((h.date || 0) > lastTs) { lastTs = h.date || 0; lastSubj = h.subject; }
      }
    }
    const lastSubjMeta = lastSubj ? SUBJECTS.find((s) => s.id === lastSubj) : null;
    const weakSubjMeta = weakSubj ? SUBJECTS.find((s) => s.id === weakSubj) : null;
    const weakTopicMeta = (weakSubjMeta?.topics || []).find((t) => t.id === weakTopic);
    return { weakSubj, weakTopic, weakPct, weakSubjMeta, weakTopicMeta, lastSession, lastSubj, lastSubjMeta };
    // QB is populated in place by the lazy loader; its length is the signal
    // that the index must be rebuilt (same pattern as DailyQRow below).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history, yearSubjects, QB.length]);
  const { weakSubj, weakTopic, weakPct, weakSubjMeta, weakTopicMeta, lastSession, lastSubj, lastSubjMeta } = practicePresets;

  // Quick action: review questions answered wrong (cross-subject).
  // Uses the same pattern as bookmarks practiceMode — just a different
  // pool source. Sorted by wrong-frequency so the user sees their
  // most-confused Qs first. Goes 1-click direct to ExamView via
  // startExam overrides (matches the random-Q fix 2026-05-16).
  const launchWrongReview = (requestedCount) => {
    if (quickStats.wrongCount === 0) return;
    // The chip serves what its badge says (wrongChip): every question still
    // wrong up to WEAK_POOL_CAP, and "150 จาก 320" when it caps. A silent cap
    // of 50 served 50 under a badge of 120. A plan step asks for its own count.
    const { serve } = wrongChip(quickStats.wrongCount);
    const n = Number.isInteger(requestedCount) ? Math.min(serve, requestedCount) : serve;
    if (startExam) {
      startExam({
        mode: 'quick',
        practiceMode: 'wrong',
        subject: 'all',
        topic: null,
        questionCategory: 'all',
        numQuestions: n,
        useTimer: false,
      });
    }
  };

  // One launcher for both current-term sets. The set is whatever the phase
  // at the top of the page says it is; nothing here chooses a phase.
  const launchScoped = (mode, count) => {
    if (count === 0 || quickActionPending) return;
    setQuickActionPending(true);
    const n = Math.min(count, 50);
    if (startExam) {
      startExam({
        mode: 'quick',
        practiceMode: mode,
        subject: 'all',
        topic: null,
        questionCategory: 'all',
        numQuestions: n,
        useTimer: false,
      });
    }
  };

  // ─── Phase Wrapped banner state ───────────────────────────
  // `getCompletedPhase` returns the most recently completed phase
  // (and reads its dismissed-state via localStorage internally).
  // We re-read on `wrappedTick` so dismissing the banner removes
  // it without a full page reload. Hidden on scaffold years.
  const [wrappedTick, setWrappedTick] = useState(0);
  const completedPhase = useMemo(() => {
    if (isScaffoldYear) return null;
    // The chosen year's papers: without the year this read year 4's timetable
    // for every student.
    try { return getCompletedPhase(new Date(), `y${selectedYear}`); } catch { return null; }
    // wrappedTick is read implicitly via the dismiss-state check —
    // include it as a dep so the memo invalidates when the user
    // clicks "ปิด" below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isScaffoldYear, selectedYear, wrappedTick]);
  // A recap needs something to recap: a student who answered nothing in that
  // phase keeps the welcome card (tour, Mochi) instead of an empty summary.
  const showWrappedBanner = completedPhase && !isWrappedDismissed(completedPhase.id)
    && hasPhaseActivity(completedPhase, history);

  // ─── Banner priority winner — Phase 1 (2026-05-18) ─────────────
  // Palm spec: "Banner priority rule — แสดงได้ครั้งละ 1 banner เท่านั้น".
  // Priority: pendingResume > wrapped > welcome > verify-email. Product
  // updates stay a compact chip so release notes never push study choices
  // below the fold.
  // The exam countdown now lives inside NextActionCard, so one focus surface
  // owns both the recommended action and its deadline context.
  // NextActionCard renders regardless of bannerWinner; it's the always-on
  // coach surface, not a "banner".
  // pendingResume now lives INSIDE NextActionCard (priority 0) per
  // Palm round-2 spec — the dedicated banner is removed. NextActionCard
  // always renders, so resume always wins when it exists. The banner
  // priority list is for "secondary cards" that need 1 of 5 slots.
  const _emailUnverified = user && !user.email_confirmed_at && !verifyDismissed;
  const bannerWinner = showWrappedBanner
    ? 'wrapped'
    : showWelcome
      ? 'welcome'
      : _emailUnverified
        ? 'verify'
        : null;
  // Compact changelog chip shown whenever an update is unread. Click expands
  // the full details without making release notes a primary Home card.
  const [forceChangelogOpen, setForceChangelogOpen] = useState(false);
  // Once the full banner is open, the chip that opened it must go — two
  // changelog affordances on screen at once read as a glitch.
  const showChangelogChip = chipToday && Boolean(newestNews) && !forceChangelogOpen;
  // The bottom-strip link opens the note itself. The note renders at the top
  // of Home and the link sits at the very bottom, so the note has to be
  // scrolled to and handed focus, or on a phone the tap looks like nothing
  // happened. It runs after the frame so the note exists when it is asked to
  // move, and a second tap while it is already open still brings it back.
  const changelogNoticeRef = useRef(null);
  // Opening the note means SHOWING it: the chip in the วันนี้ panel sits two
  // screens below the note on a phone, so a tap that only mounted the note
  // looked like nothing happened ("กดเข้าไปเช็คไม่ได้"). Every opener now
  // scrolls to the note and hands it focus; the bottom strip additionally
  // clears the read mark so a closed note can be opened again.
  const revealChangelogNote = () => {
    // A second tap while the note is open keeps the list it opened with.
    const shown = forceChangelogOpen && openedReleases ? openedReleases : noteReleases;
    setOpenedReleases(shown);
    setSeenChangelog((seen) => markSeen(seen, shown.map((r) => r.version)));
    setForceChangelogOpen(true);
    requestAnimationFrame(() => {
      const note = changelogNoticeRef.current;
      if (!note) return;
      note.scrollIntoView({ block: 'start' });
      note.focus({ preventScroll: true });
    });
  };
  // The foot link opens the unread releases, else the newest one; either way
  // what it shows is seen from then on.
  const openChangelogNote = () => revealChangelogNote();

  // Whether the vitals rail's chip row has anything to show.
  // ⚠️ This MUST list every child of the rail's chip row. The condition
  // used to live inline at the render site, 400 lines below the chips it
  // gated, and drifted: the schedule chips were added later and never got
  // added here, so a student with no history saw today's class and the
  // tuition deadline only while the changelog chip happened to be showing —
  // dismiss the changelog and all of it vanished at once.
  const hasQuickChips = Boolean(
    freezeNotice
    || quickStats.streak > 0
    || (allQuestionsPool > 0 && history.length > 0)
    || quickStats.wrongCount > 0
    || nextClassToday
    || nextEvent
    || topMilestone
    || showChangelogChip
    || (history.length === 0 && quickActionPending),
  );

  // ─── Phase 6 (2026-05-18) — eager-prefetch downstream chunks ────
  // ExamView, ResultsView, ReviewView are lazy-loaded. On first click
  // of "ฝึก 1 ข้อด่วน" we hit a chunk-fetch round trip (~50-500ms cold).
  // Prefetching on idle after HomeView mounts puts the chunks in the
  // browser cache so click → mount feels instant. Cheap (browser can
  // throttle), safe (catch errors), zero UX cost.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    const prefetch = () => {
      // Offline, a prefetch only records a failed import (WebKit then failed
      // the exam view itself after the network returned, 5.144.4 review).
      if (cancelled || navigator.onLine === false) return;
      import('./ExamView.jsx').catch(() => {});
      import('./ResultsView.jsx').catch(() => {});
      import('./ReviewView.jsx').catch(() => {});
      // Finishing a set or a review card writes its answers through this
      // module. Never loaded before, a set finished offline could not save
      // them and asked the student to back the set up (offline audit, 15 Nov).
      import('../lib/study-event-log.js').catch(() => {});
    };
    const idle = window.requestIdleCallback
      || ((cb) => setTimeout(cb, 1500));
    const id = idle(prefetch, { timeout: 3000 });
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback && typeof id === 'number') {
        try { window.cancelIdleCallback(id); } catch {}
      }
    };
  }, []);

  // ─── Round 2B (2026-05-18) — random-Q MEMORY prefetch ───────────
  // Different from the chunk prefetch above: this picks one random Q
  // from QB on idle and caches it in a ref so the click → ExamView
  // path doesn't have to await pool assembly on first tap. The Q is
  // year-scoped (only from yearSubjects + customQuestions). After a
  // click consumes the cached Q, we re-pick the next one in the
  // background so the cache is always ready for the NEXT click.
  const prefetchedRandomQRef = useRef(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    const pickRandom = () => {
      if (cancelled) return;
      try {
        const yearIds = new Set((yearSubjects || []).map((s) => s.id));
        // Combine QB (lazy-loaded, mutates in place) + customQuestions.
        // QB.length === 0 until loadQB() resolves; in that case we just
        // skip — the next idle tick will catch it.
        // Hidden topics are excluded from every advertised count
        // (visibleQuestionCount does this), so serving one here handed the
        // student a question the app says does not exist — including the
        // "uncertain scope" items that are hidden precisely because nobody
        // has verified they belong to this year's syllabus yet.
        const hiddenBySubject = new Map();
        const isHidden = (q) => {
          if (!q?.subject) return false;
          if (!hiddenBySubject.has(q.subject)) hiddenBySubject.set(q.subject, hiddenTopicIdsFor(q.subject));
          return hiddenBySubject.get(q.subject).has(q.topic);
        };
        const pool = [];
        for (const q of QB) if (yearIds.has(q.subject) && isQuestionDeliverable(q) && !isHidden(q)) pool.push(q);
        for (const q of (customQuestions || [])) if (yearIds.has(q.subject) && !isHidden(q)) pool.push(q);
        if (pool.length === 0) return;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        prefetchedRandomQRef.current = pick;
      } catch {}
    };
    const idle = window.requestIdleCallback
      || ((cb) => setTimeout(cb, 1800));
    const id = idle(pickRandom, { timeout: 3500 });
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback && typeof id === 'number') {
        try { window.cancelIdleCallback(id); } catch {}
      }
    };
    // Re-pick when year changes (different pool) or customQuestions add
    // — pickRandom is cheap so don't worry about churn.
  }, [yearSubjects, customQuestions]);

  // ─── Phase 4 (2026-05-18) — QuestsPanel inline action routing ───
  // QuestsPanel passes back an { kind, subject? } action when user
  // clicks "▶️ ลุย" on an incomplete quest. Map to existing handlers
  // so quests are 1-tap actionable instead of just progress bars.
  // Registry 'practice' invoke → set up a config flow (same as the primary
  // mode cards). Lands on ConfigView so count/timer can be tweaked before
  // starting. Mirrors App.startExam's overrides path. The topic is cleared:
  // Home can be reached with one still set from a subject's topic screen,
  // and it scoped the "รวมทุกวิชา" set to it. One handler for the feature
  // menu and the quick grid, so a preset means the same thing from either.
  const launchPracticePreset = (inv) => {
    const p = practicePreset(inv);
    setMode?.(p.mode);
    setSubject?.(p.subject);
    setTopic?.(p.topic);
    setPracticeMode?.(p.practiceMode);
    if (p.numQuestions != null) setNumQuestions?.(p.numQuestions);
    if (p.useTimer != null) setUseTimer?.(p.useTimer);
    if (p.timePerQ != null) setTimePerQ?.(p.timePerQ);
    setView('config');
  };

  const handleQuestStart = (action /*, quest */) => {
    if (!action) return;
    if (action.kind === 'random') {
      launchRandomQ();
      return;
    }
    if (action.kind === 'sr') {
      launchSR();
      return;
    }
    if (action.kind === 'subject' && action.subject) {
      setSubject && setSubject(action.subject);
      setView('topic-select');
      return;
    }
    if (action.kind === 'subject-select') {
      setView('subject-select');
      return;
    }
  };

  return (
    <>
      <div className="vmx-hero vmx-home-hero">
        <h1>
          {user
            ? <>สวัสดีคุณ <em>{isAutoName(profile?.username, user?.email, user) ? 'นิสิต' : shownName(profile.username)}</em></>
            : <>พร้อมฝึกสำหรับ <em>{phaseMeta?.short || yearMeta?.label || 'วันนี้'}</em></>}
        </h1>
        {isScaffoldYear ? (
          <p><strong>{yearMeta.label}</strong> — อยู่ระหว่างจัดเตรียมข้อสอบและเนื้อหา</p>
        ) : null}
        {/* No "ลองทำ 1 ข้อแรก" line here (5.226): the plan card under it says
            the same thing with its button (NextActionCard). */}
        {/* Permanent tutorial entry — unlike the first-visit banner below,
            this survives exam attempts and dismissal so mid-term newcomers
            (and anyone who wants a refresher) can always reach the tour.
            Hidden while the banner itself is showing: two tour buttons on
            one screen is redundant, and stacking both pushes the first
            subject card below the mobile fold. */}
        {typeof onOpenTour === 'function' && bannerWinner !== 'welcome' && (
          <button
            type="button"
            className="vmx-btn vmx-btn-ghost vmx-btn-sm vmx-home-tour"
            onClick={(e) => onOpenTour(e.currentTarget)}
            aria-label="เปิดทัวร์วิธีใช้งาน"
          >
            <Mochi state="wave" size={24} animate slot="guide" fallback="📖" /> วิธีใช้
          </button>
        )}
      </div>

      {season === 'christmas' && (
        <Suspense fallback={<div className="vmx-xmas-hero-slot" style={{ minHeight: 220, marginBottom: 'var(--space-4)' }} aria-hidden="true" />}>
          <ChristmasHeroBanner
            lang="th"
            variant="home"
            onSwitchDefault={setSeasonPref ? () => setSeasonPref('off') : null}
          />
        </Suspense>
      )}

      {bannerWinner === 'wrapped' && (
        <div
          style={{
            marginBottom: 18,
            padding: '14px 16px',
            borderRadius: 12,
            background: 'var(--clr-surface)',
            border: '1px solid var(--clr-border)',
            display: 'flex',
            gap: 14,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontWeight: 600 }}>
              สรุปผลการเรียนประจำเทอม
            </div>
            <div style={{ fontWeight: 600, fontSize: 16, marginTop: 2, lineHeight: 1.4 }}>
              {completedPhase.label} สิ้นสุดแล้ว ดูสรุปผลการทำโจทย์ของคุณ
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="vmx-btn vmx-btn-primary"
              style={{ minHeight: 40, fontSize: 14 }}
              onClick={() => setView('phase-wrapped')}
              aria-label="ดูสรุปการเรียนของเทอมที่จบ"
            >
              ดูสรุปผล
            </button>
            <button
              type="button"
              className="vmx-btn vmx-btn-ghost"
              style={{ fontSize: 14 }}
              onClick={() => {
                markWrappedDismissed(completedPhase.id);
                setWrappedTick((n) => n + 1);
              }}
              aria-label="ปิดประกาศสรุปผลการเรียนประจำเทอม"
            >
              ปิด
            </button>
          </div>
        </div>
      )}

      {bannerWinner === 'welcome' && (
        <div className="vmx-welcome-banner" style={{
          marginBottom: 16,
          padding: '12px 14px',
          borderRadius: 'var(--g-plate-radius, 12px)',
          background: 'var(--g-plate-bg, var(--clr-surface))',
          border: '1px solid var(--g-hair, var(--clr-border))',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}>
          <div className="vmx-welcome-copy" style={{ flex: 1, minWidth: 180, fontSize: 14, lineHeight: 1.5 }}>
            <Mochi state="wave" size={32} animate slot="welcome" className="vmx-welcome-mochi" />
            <strong>ใช้ VetMock ครั้งแรก?</strong>
            <span className="vmx-welcome-copy-detail"> แนะนำตำแหน่งและเมนูสำคัญใน 1 นาที</span>
          </div>
          <button
            type="button"
            className="vmx-btn vmx-btn-ghost vmx-btn-sm vmx-welcome-tour"
            onClick={(e) => onOpenTour(e.currentTarget)}
          >
            {/* The width hides one span with display:none, which also takes it
                out of the accessible name: the button is called what it shows. */}
            <span className="vmx-welcome-tour-desktop">คำแนะนำการใช้งาน</span>
            <span className="vmx-welcome-tour-mobile">ดูวิธีใช้</span>
          </button>
          <button
            type="button"
            className="vmx-icon-close"
            aria-label="ปิดข้อความต้อนรับ"
            onClick={() => setWelcomeDismissed(true)}
            style={{
              appearance: 'none',
              border: 'none',
              margin: 0,
              padding: 0,
              background: 'transparent',
              cursor: 'pointer',
              color: 'var(--clr-ink-soft)',
            }}
            title="ข้าม"
          >
            <NavIcon name="close" size={16} />
          </button>
        </div>
      )}

      {bannerWinner === 'verify' && (
        <div style={{
          padding: 12,
          borderRadius: 12,
          marginBottom: 16,
          background: 'var(--clr-surface)',
          border: '1px solid var(--clr-border)',
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          flexWrap: 'wrap',
          fontSize: 14,
        }}>
          <span style={{ flex: 1, minWidth: 200, lineHeight: 1.5 }}>
            <strong>กรุณายืนยันอีเมล</strong>ที่ <code style={{ fontSize: 12 }}>{user.email}</code> เพื่อเริ่มใช้งานเต็มรูปแบบ
          </span>
          <button
            type="button"
            className="vmx-link-btn vmx-tap"
            onClick={() => setVerifyDismissed(true)}
            style={{ all: 'unset', cursor: 'pointer', fontSize: 14, color: 'var(--clr-ink-soft)', padding: '4px 8px' }}
            title="ปิดประกาศ"
            aria-label="ปิดประกาศยืนยันอีเมล"
          >
            ปิด
          </button>
        </div>
      )}
      {/* bannerWinner can never be 'announcement' (see its ternary) — the
          banner opens only from the chip. */}
      {forceChangelogOpen && shownReleases.length > 0 && (
        <div
          ref={changelogNoticeRef}
          tabIndex={-1}
          role="region"
          aria-label="อัปเดตล่าสุด"
          className={`vmx-changelog-notice${forceChangelogOpen ? ' is-forced' : ''}`}
          style={{ position: 'relative' }}
        >
          {/* One block per unseen release, newest first; the first carries
              the ✕, which marks every listed release seen. */}
          {shownReleases.map((release, index) => (
            <div
              key={release.version}
              style={index ? { marginTop: 14, paddingTop: 12, borderTop: '1px dashed var(--clr-border)' } : undefined}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="vmx-changelog-kicker">
                    อัปเดตใหม่, {fmtThaiDate(release.date)}
                  </div>
                  {/* A release note is written per release, in Thai, and keeps its language in English. */}
                  <div className="vmx-changelog-title" lang="th">
                    {release.headline}
                  </div>
                </div>
                {index === 0 && (
                  <button
                    type="button"
                    className="vmx-icon-close vmx-tap"
                    onClick={() => {
                      setSeenChangelog((seen) => markSeen(seen, shownReleases.map((r) => r.version)));
                      setForceChangelogOpen(false);
                      setOpenedReleases(null);
                    }}
                    aria-label="ปิดประกาศ"
                    title="ปิดประกาศ"
                    style={{
                      appearance: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: 'var(--clr-ink-soft)',
                      background: 'var(--clr-bg)',
                      border: '1px solid var(--clr-border)',
                      flexShrink: 0,
                    }}
                  >
                    <NavIcon name="close" size={16} />
                  </button>
                )}
              </div>

              {expanded && (
                <ul style={{ margin: '12px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {release.changes.map((c, i) => (
                    <li
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '6px 10px',
                        borderRadius: 8,
                        background: 'var(--clr-bg)',
                        border: '1px solid var(--clr-border)',
                        fontSize: 14,
                        lineHeight: 1.4,
                      }}
                    >
                      <span style={{ flex: 1, minWidth: 0 }}>
                        {c.fromFeedback && <FeedbackChip />}
                        <strong style={{ color: 'var(--clr-ink)' }} lang="th">{c.title}</strong>
                      </span>
                      <KindPill kind={c.kind} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          {noteChangeCount > 0 && (
            <button
              type="button"
              className="vmx-tap"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              style={{
                all: 'unset',
                cursor: 'pointer',
                marginTop: 8,
                fontSize: 14,
                color: 'var(--clr-ink-soft)',
                textDecoration: 'underline',
              }}
            >
              {expanded
                ? 'ซ่อนรายละเอียด'
                : `ดูรายละเอียด (${noteChangeCount} รายการ)`}
            </button>
          )}
        </div>
      )}
      {/* Search (in the header) → this grid → the day's plan: the order a
          phone home is read in. Hidden where the rail already lists these. */}
      <HomeQuickGrid
        setView={setView}
        onPractice={launchPracticePreset}
        signedIn={!!user}
        scaffold={isScaffoldYear}
        hasSupabase={hasSupabase}
        selectedYear={selectedYear}
        isAdmin={isAdmin}
      />
      <div className="vmx-command-center">
        {!isScaffoldYear && (
          <div className="vmx-command-bridge">
            <div className="vmx-command-bridge-left">
              {examWindow ? (
                <ExamCountdown
                  window={examWindow}
                  subjects={yearSubjects}
                  onOpenSchedule={() => setView('schedule')}
                />
              ) : (
                <StudyRhythmConsole
                  quickStats={quickStats}
                  streakData={streakData}
                  history={history}
                  onOpenSchedule={() => setView('schedule')}
                />
              )}
            </div>
            <div className="vmx-command-bridge-divider" aria-hidden="true" />
            <div className="vmx-command-bridge-right">
              <NextActionCard
                nextExam={nextExam}
                lastExamDate={lastExamDate}
                examContext={false}
                quickStats={quickStats}
                cardStats={cardStats}
                accBySubject={accBySubject}
                subjects={yearSubjects}
                practiceCounts={practiceCounts}
                history={history}
                pendingResume={pendingResume}
                countdown={countdown}
                waiting={planWaiting}
                onPickResume={() => resumePendingExam && resumePendingExam()}
                onDismissResume={dismissPendingExam ? () => dismissPendingExam() : null}
                onPickExamPrep={(exam) => {
                  if (exam?.subject) {
                    setSubject && setSubject(exam.subject);
                    setView('topic-select');
                  } else {
                    setView('schedule');
                  }
                }}
                onPickPanic={onStartPanic}
                onPickSubjectPanic={onStartSubjectPanic}
                onPickSR={launchSR}
                onPickPlannedPractice={(subjectId, count) => startExam?.({ mode: 'quick', subject: subjectId,
                  topic: null, practiceMode: 'all', questionCategory: 'all', numQuestions: count, useTimer: false })}
                onPickWrong={launchWrongReview}
                onPickRandom={launchRandomQ}
                onOpenSchedule={() => setView('schedule')}
              />
            </div>
          </div>
        )}

        {examWindow && onOpenWrapUp && wrapSubjects.length > 0 && (
          <div className="vmx-wrap-strip" role="group" aria-label="Wrap-up ก่อนสอบ">
            <span className="vmx-wrap-strip-label">Wrap-up ก่อนสอบ</span>
            {wrapSubjects.map((s) => (
              <button key={s.id} type="button" className="vmx-wrap-strip-btn" onClick={() => onOpenWrapUp(s.id, s.name)}>
                {s.name}{s.wrapUp.own ? '' : ` (${termYearLabel(s.wrapUp.term)})`}
              </button>
            ))}
          </div>
        )}

        <div className="vmx-command-center-layout">
          {/* ZONE 1: Active Duty Stream (Next Actions -> Subjects -> Mode Grid) */}
          <div className="vmx-duty-stream">

      {/* Gamification + community block (QuestsPanel + DailyGoal + Daily Q
          + Race + StudyBuddies + PWA install) — Phase 1 (2026-05-18):
          moved BELOW the Subject Grid + Practice modes so the core
          "วิชาใน[ปี X]" + smart presets get the prime mobile real-estate.
          Per Palm: "Subject list ต้องโผล่ในจอแรกหรือเกือบจอแรก". */}

      {/* PRIMARY: Subject Grid — natural mental model is "I want to study X subject".
          Filtered to current phase (e.g. only sem 2 subjects when phase is '2-final').
          Section label uses the confident binary-frame copy pattern from
          Airtable/ElevenLabs ref study (see DESIGN-NOTES.md): when a phase
          is active, lead with the action ("ลุยได้เลย —") not the inventory. */}
      <div className="vmx-section-label vmx-subject-section-head">
        <span>เลือกวิชา</span>
        <span className="vmx-subject-scope">
          {yearMeta?.label || 'ปี 4'}{phaseMeta ? ` ${phaseMeta.short}` : ''}
          {phaseMeta && firstRunWhy && !moved && !unsplit && phaseStatus?.reason === 'timetable' && (
            <span className="vmx-subject-scope-why" role="status">{firstRunWhy}</span>
          )}
        {!isScaffoldYear && setSelectedPhase && (
          <button
            type="button"
            className="vmx-inline-action vmx-subject-scope-action"
            onClick={() => (openScope ? openScope('phase-select') : setView('phase-select'))}
            aria-label="เปลี่ยนช่วงสอบ"
          >
            เปลี่ยน
          </button>
        )}
        </span>
      </div>
      {/* What the paper filter is doing, when it is not what the student last
          saw: the saved pick named a paper that is over and moved to the
          current one, or the timetable has no paper to back it, so nothing is
          narrowed (lib/current-phase.js). It says so and asks nothing:
          เปลี่ยน above is there for a student who wants another. */}
      {(moved || unsplit) && (
        <p className="vmx-phase-moved" role="status">{moved || unsplit}</p>
      )}
      <SubjectGrid
        subjects={yearSubjects}
        // Phase 2/3 perf: SubjectGrid uses precomputed visible counts
        // (Q_VISIBLE_COUNTS_BY_SUBJECT) for the per-card badge instead of
        // scanning the full QB. Only customQuestions need to be passed
        // through since those are user-local and never end up in
        // q-counts.js. The component computes
        //   count = Q_VISIBLE_COUNTS_BY_SUBJECT[s.id] + customQs.filter(...)
        customQuestions={customQuestions || NO_ITEMS}
        readingChecklist={readingChecklist}
        bookmarks={bookmarks}
        history={history}
        accBySubject={accBySubject}
        shelfCounts={shelfCounts}
        examByPhase={examByPhase}
        phaseScope={phaseScope}
        selectedPhase={selectedPhase}
        onPick={(s) => {
          // Routing precedence:
          //   1. has_notes (scaffold or empty-LIVE but Notes available) →
          //      topic-select. Notes button works; Exam/SR buttons disabled.
          //   2. otherwise scaffold/empty → feedback (request content).
          //   3. has_questions → topic-select normally.
          // Once a paper is picked the card must print what tapping it opens:
          // phase-blind it said 338 for เวชปฏิบัติม้า and served 57.
          const scopedTable = Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE[selectedPhase];
          const totalQ = (scopedTable ? (scopedTable[s.id] || 0) : (Q_VISIBLE_COUNTS_BY_SUBJECT[s.id] || 0))
            + (customQuestions || []).filter((q) => q.subject === s.id).length;
          const hasUsableContent = totalQ > 0 || hasNotes(s.id);
          if (!hasUsableContent) {
            // Real documents beat a request form — same shelf hand-off the
            // subject-select grid and the AI search's course card use.
            const shelfDocs = shelfCounts?.get(s.id) || 0;
            if (shelfDocs > 0) {
              // Exact id, not the name-as-search-text: a text query matched
              // OTHER subjects' docs too, so the card promised N files and
              // the shelf answered with a different N.
              try { sessionStorage.setItem('vmx-library-subject', s.id || ''); } catch { /* nicety */ }
              setView('library');
              return;
            }
            if (setFeedbackPrefill) {
              const reason = s.scaffold
                ? 'อยากให้เพิ่มเนื้อหา'
                : 'วิชานี้ยังไม่มีโจทย์ฝึก — มี slide/notes/โน้ตทบทวนส่งมาช่วยได้ไหม';
              setFeedbackPrefill({
                type: 'Content',
                subject: `ขอเนื้อหา, ${s.name}${s.code ? ` (${s.code})` : ''}, ปี ${selectedYear}`,
                message: `${reason}\n\nวิชา: "${s.name}" (${s.name_en || ''}), ปี ${selectedYear}\n\nรายละเอียด:\n- (แนบลิงก์ Google Drive หรือบรรยายตรงนี้ได้เลย)`,
              });
            }
            setView('feedback');
            return;
          }
          setSubject && setSubject(s.id);
          // Palm bug 2026-05-20: practiceMode is sticky across views.
          // If user previously hit "ทบทวนข้อที่ตอบผิด" (sets mode='wrong')
          // then clicked a subject card, startExam would still filter to
          // wrong-history pool ignoring the subject pick → looked like
          // "no questions in this category". Reset to 'all' explicitly
          // whenever a fresh subject pick starts.
          setPracticeMode && setPracticeMode('all');
          if (setTopic) setTopic(null);
          setView('topic-select');
        }}
      />

      {/* SECONDARY: Practice modes — cross-subject within selected year.
          Smart presets ('ใกล้สอบ' / 'จุดอ่อน' / 'ทำซ้ำ') surface only when
          their data preconditions are met, jumping straight to ConfigView
          to skip subject/topic drill-down. */}
      {!isScaffoldYear && (
        <>
          <div className="vmx-section-label" style={{ marginTop: 28 }}>โหมดซ้อม</div>
          {(() => {
            // One mode first (decide.js, home.mode): near a paper the exam-prep
            // card, else the weakest topic, else this term's checked slides,
            // else free practice. The rest wait behind โหมดอื่น, unchanged.
            const modeCards = [
            (currentScopeCount > 0) && { id: 'current-scope', node: (
              <button
                key="current-scope"
                className="vmx-mode-card"
                onClick={() => launchScoped('current-scope', currentScopeCount)}
                disabled={quickActionPending}
                aria-label={`ฝึกตามสไลด์ปัจจุบัน ${scopeLabel} ${currentScopeCount} ข้อ`}
                title={phaseScope
                  ? `เฉพาะข้อของ${scopeLabel} สลับช่วงสอบได้ที่ปุ่ม "เปลี่ยน" ด้านบน`
                  : 'เลือกช่วงสอบด้านบนเพื่อแยกกลางภาคกับปลายภาค'}
                style={{ borderColor: 'var(--clr-sage)' }}
              >
                <div className="icon"><NavIcon name="practice" size={20} /></div>
                <div className="title">ตามสไลด์ปัจจุบัน</div>
                <div className="sub">{scopeLabel} {currentScopeCount} ข้อ, เฉลยตรวจแล้ว ตรงกับสไลด์เทอมนี้</div>
                <div className="badge" style={{ '--badge-accent': 'var(--clr-sage)' }}>{phaseScope ? scopeLabel : 'ตรวจแล้ว'}</div>
              </button>
            ) },

            (highPredictionCount > 0) && { id: 'predicted', node: (
              <button
                key="predicted"
                className="vmx-mode-card"
                onClick={() => launchScoped('predicted', highPredictionCount)}
                disabled={quickActionPending}
                aria-label={`ฝึกชุดหลักฐานตรงกัน ${scopeLabel} ${highPredictionCount} ข้อ`}
                title="อิงสไลด์ปัจจุบัน พร้อมหลักฐานสนับสนุนอย่างน้อย 2 ทาง"
                style={{ borderColor: 'var(--clr-gold)' }}
              >
                <div className="icon"><NavIcon name="exam" size={20} /></div>
                <div className="title">ชุดหลักฐานตรงกัน</div>
                <div className="sub">{scopeLabel} {highPredictionCount} ข้อ ตรงกับสไลด์ปัจจุบันและมีหลักฐานอย่างน้อย 2 ทาง</div>
                <div className="badge" style={{ '--badge-accent': 'var(--clr-gold)' }}>หลายหลักฐาน</div>
              </button>
            ) },

            /* Smart: ซ้อมใกล้สอบ — when nextExam exists in current year */
            (nextExam && nextExam.subject && nextExam.daysLeft >= 0 && nextExam.daysLeft <= 30) && { id: 'near-exam', node: (
              <button
                key="near-exam"
                className="vmx-mode-card"
                onClick={() => {
                  setMode('quick');
                  setSubject && setSubject(nextExam.subject);
                  setTopic && setTopic(null);
                  if (nextExamCurrentCount > 0) {
                    const semester = SEMESTER.id.split('-').at(-1);
                    setSelectedPhase && setSelectedPhase(`${semester}-${nextExam.term === 'midterm' ? 'mid' : 'final'}`);
                    setPracticeMode && setPracticeMode('current-scope');
                  } else {
                    setPracticeMode && setPracticeMode('all');
                  }
                  setView('config');
                }}
                style={{ borderColor: 'var(--clr-rose)' }}
              >
                <div className="icon"><NavIcon name="exam" size={20} /></div>
                <div className="title">ซ้อมใกล้สอบ</div>
                <div className="sub">
                  {(() => {
                    const subjMeta = SUBJECTS.find((s) => s.id === nextExam.subject);
                    const label = subjMeta?.name || nextExam.subject;
                    const scoped = nextExamCurrentCount > 0 ? `, ${nextExamCurrentCount} ข้อตรงขอบเขต` : '';
                    // The hero counts hours to 08:30; a second day-count here disagreed
                    // with it every morning, so this names the date instead.
                    return `${label}${scoped}, สอบ ${shortThaiDate(nextExam.date)}`;
                  })()}
                </div>
                <div className="badge" style={{ '--badge-accent': 'var(--clr-rose)' }}>แนะนำ</div>
              </button>
            ) },

            /* Smart: จุดอ่อน — topic-granular when ≥10 attempts + <70%.
                Sets subject + topic so ConfigView opens already filtered. */
            (weakSubj && weakSubjMeta) && { id: 'weak', node: (
              <button
                key="weak"
                className="vmx-mode-card"
                onClick={() => {
                  setMode('quick');
                  setSubject && setSubject(weakSubj);
                  // Topic-granular: set the weakest specific topic if found,
                  // else fall back to subject-level (ConfigView reads null).
                  if (setTopic) setTopic(weakTopic || null);
                  setPracticeMode && setPracticeMode('all');
                  setView('config');
                }}
                style={{ borderColor: 'var(--clr-gold)' }}
                title={
                  weakTopicMeta
                    ? `จุดอ่อนสุด: ${weakTopicMeta.label} (ตอบถูก ${weakPct}%)`
                    : `90 วันล่าสุด ตอบถูก ${weakPct}% — ซ้อมเสริม`
                }
              >
                <div className="icon"><NavIcon name="progress" size={20} /></div>
                <div className="title">จุดอ่อน</div>
                <div className="sub">
                  {weakTopicMeta ? (() => {
                    const cleaned = weakTopicMeta.label.replace(/^[\d\s.·\-]+/, '').trim();
                    const label = truncateThai(cleaned, 24);
                    return `${weakSubjMeta.name}, ${label}`;
                  })() : `${weakSubjMeta.name}, ${weakPct}% ถูก`}
                </div>
                <div className="badge" style={{ '--badge-accent': 'var(--clr-gold)' }}>แนะนำ</div>
              </button>
            ) },

            /* Smart: ทำซ้ำ — full restore from vmx-last-session-config when
                available (mode + subject + topic + numQuestions + timer).
                Falls back to history-derived subject-only mode for users
                who took exams before the snapshot existed. */
            (lastSubj && lastSubjMeta && lastSubj !== nextExam?.subject && lastSubj !== weakSubj) && { id: 'repeat', node: (
              <button
                key="repeat"
                className="vmx-mode-card"
                onClick={() => {
                  if (lastSession) {
                    if (setSelectedYear && Number.isFinite(lastSession.selectedYear)) setSelectedYear(lastSession.selectedYear);
                    if (setSelectedPhase && lastSession.selectedPhase) setSelectedPhase(lastSession.selectedPhase);
                    if (setMode) setMode(lastSession.mode || 'quick');
                    if (setSubject) setSubject(lastSession.subject);
                    if (setTopic) setTopic(lastSession.topic || null);
                    if (setPracticeMode) setPracticeMode(lastSession.practiceMode || 'all');
                    if (setNumQuestions && lastSession.numQuestions) setNumQuestions(lastSession.numQuestions);
                    if (setUseTimer && typeof lastSession.useTimer === 'boolean') setUseTimer(lastSession.useTimer);
                    if (setTimePerQ && lastSession.timePerQ) setTimePerQ(lastSession.timePerQ);
                  } else {
                    setMode('quick');
                    setSubject && setSubject(lastSubj);
                    if (setTopic) setTopic(null);
                    setPracticeMode && setPracticeMode('all');
                  }
                  setView('config');
                }}
                style={{ borderColor: 'var(--clr-ocean)' }}
                title={
                  lastSession?.score
                    ? `ครั้งที่แล้วตอบถูก ${lastSession.score.pct}% (${lastSession.score.correct}/${lastSession.score.total})`
                    : 'ทำซ้ำวิชาที่ซ้อมล่าสุด'
                }
              >
                <div className="icon"><NavIcon name="repeat" size={20} /></div>
                <div className="title">ทำซ้ำ</div>
                <div className="sub">
                  {lastSubjMeta.name}
                  {lastSession?.score && `, ${lastSession.score.pct}% ครั้งก่อน`}
                </div>
                <div className="badge" style={{ '--badge-accent': 'var(--clr-ocean)' }}>แนะนำ</div>
              </button>
            ) },

            { id: 'pick-count', node: (<button key="pick-count" className="vmx-mode-card" onClick={() => {
              setMode('quick');
              setSubject && setSubject('all');
              setPracticeMode && setPracticeMode('all');
              setView('config');
            }}>
              <div className="icon"><NavIcon name="practice" size={20} /></div>
              <div className="title">ฝึกแบบเลือกจำนวน</div>
              <div className="sub">สุ่มข้อทุกวิชา, 5-50 ข้อ</div>
            </button>) },

            { id: 'mock-exam', node: (<button key="mock-exam" className="vmx-mode-card" onClick={() => {
              setMode('exam');
              setSubject && setSubject('all');
              setPracticeMode && setPracticeMode('all');
              if (setNumQuestions) setNumQuestions(50);
              if (setUseTimer) setUseTimer(true);
              if (setTimePerQ) setTimePerQ(60);
              setView('config');
            }}>
              <div className="icon"><NavIcon name="exam" size={20} /></div>
              <div className="title">จำลองสนามสอบ</div>
              {/* One clock for the whole paper since 5.88.0 — it no longer
                  refills on back/jump, so 50 questions really is 50 minutes
                  and this line must say the total, not a per-question figure
                  the engine stopped enforcing. */}
              <div className="sub">50 ข้อ, จับเวลารวม 50 นาที</div>
            </button>) },

            { id: 'sr', node: (<button key="sr" className="vmx-mode-card" onClick={() => launchSR()}>
              <div className="icon"><NavIcon name="repeat" size={20} /></div>
              <div className="title">ทบทวนตามรอบ</div>
              <div className="sub">
                {/* `cardStats.due` is now reviewed-only (sm2.js fix on
                    2026-05-13) so fresh users see "0 ข้อค้าง" instead
                    of the entire QB. SR is rapid — most users finish a
                    card in ~15 sec, so 4 cards/min budget, suggestion
                    capped at 30 min/day so users feel they can hit it. */}
                {cardStats.due > 0
                  ? `${cardStats.due} ข้อค้างทบทวน, แนะนำวันละ ~${Math.min(30, Math.max(5, Math.ceil(cardStats.due / 4 / 5) * 5))} นาที`
                  : 'ข้อที่ผิดหรือลังเลจะกลับมาตามรอบที่เหมาะสม'}
              </div>
              {cardStats.due > 0 && <div className="badge">{cardStats.due}</div>}
            </button>) },

            ].filter(Boolean);
            const paperSubject = nextExam?.subject ? (SUBJECTS.find((s) => s.id === nextExam.subject)?.name || null) : null;
            const modePick = decide(HOME_MODE, {
              cards: modeCards.map((c) => c.id), daysToPaper: nextExam?.daysLeft ?? null, paperSubject,
              wrongCount: quickStats.wrongCount, weakPct,
            });
            const featured = modeCards.find((c) => c.id === modePick.value) || modeCards[0];
            // Cards due for review keep their card in view: it is Home's only
            // count of them, and it never waits behind โหมดอื่น.
            const srDue = cardStats.due > 0 ? modeCards.find((c) => c.id === 'sr' && c !== featured) : null;
            const shown = [featured, srDue].filter(Boolean);
            const others = modeCards.filter((c) => !shown.includes(c));
            return (
              <>
                <div className="vmx-mode-grid vmx-mode-first" data-mode-first={featured.id} data-count={shown.length}>{shown.map((c) => c.node)}</div>
                {modePick.why && <p className="vmx-decide-why vmx-mode-why">{modePick.why}</p>}
                {others.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="vmx-decide-toggle"
                      aria-expanded={moreModes}
                      aria-controls="vmx-home-modes"
                      onClick={toggleMoreModes}
                    >
                      โหมดอื่น
                    </button>
                    <div id="vmx-home-modes" role="region" aria-label="โหมดอื่น" hidden={!moreModes} className="vmx-decide-region">
                      <div className="vmx-mode-grid">{others.map((c) => c.node)}</div>
                    </div>
                  </>
                )}
              </>
            );
          })()}
        </>
      )}
          </div>{/* /vmx-duty-stream */}

          {/* ZONE 2: Clinical Vitals Rail (Mochi Companion, Vitals & Quick Context, Extras, Buddies) */}
          <aside className="vmx-vitals-rail" aria-label="สถานะและเพื่อนร่วมติว">
            {/* Mochi Clinical Companion Card — the single companion
                preference hides this card with the mascot on it. */}
            {companionOn && (
            <div className="vmx-companion-card">
              <div className="vmx-mochi-seal">
                <img
                  key={companionImg}
                  src={companionImg}
                  alt={companionAlt}
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  data-mochi-slot="companion"
                  onError={artImgFallback}
                />
              </div>
              <div className="vmx-companion-card-info">
                <span className="vmx-companion-card-kicker">คู่หูติว</span>
                <strong className="vmx-companion-card-name">{companion.name}</strong>
                <span className="vmx-companion-card-status">
                  {/* shortCountdown already says อีก…, or กำลังสอบอยู่ while the
                      paper runs; "สอบใน" in front read สอบใน อีก 3 ชม. and
                      สอบใน กำลังสอบอยู่. */}
                  {countdown?.text
                    ? (countdown.kind === 'now' ? `เป้าหมาย: ${countdown.text}` : `เป้าหมาย: สอบ${countdown.text}`)
                    : 'พร้อมช่วยติวและทบทวน'}
                </span>
              </div>
            </div>
            )}

            {/* Vitals Panel */}
            {hasQuickChips && (
              <div className="vmx-vitals-panel">
                {/* "วันนี้" with today's date: the old head said "Vitals &
                    Schedule" in English over a Thai panel, with a 10px
                    "รอบวันนี้" beside it. The date is real and useful; the
                    tick above keeps it fresh across midnight. */}
                <div className="vmx-vitals-panel-head">
                  <span>
                    {/* On a phone the companion card above is folded away, so
                        Mochi keeps a small seat here instead (CSS shows it only
                        there); the same preference that hides the card hides this. */}
                    {companionOn && (pickedBuddy && pickedBuddy !== 'mochi'
                      ? <img src={pickedBuddyArt.src} alt="" width={26} height={26} className="vmx-vitals-mochi" onError={artImgFallback} />
                      : <Mochi size={26} slot="companion" className="vmx-vitals-mochi" />)}
                    วันนี้
                  </span>
                  <span className="vmx-vitals-panel-date">{shortThaiDay(Date.now())}</span>
                </div>
                {freezeNotice && (
                  <div
                    className="vmx-pop-in"
                    role="status"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 12px',
                      borderRadius: 999,
                      background: 'var(--clr-surface-2)',
                      border: '1px solid var(--clr-border)',
                      fontSize: 14,
                      color: 'var(--clr-ink-soft)',
                    }}
                  >
                    เว้นไป 1 วัน แต่ยังนับต่อเนื่องให้ {freezeNotice.streak} วัน
                  </div>
                )}
                {/* Phone twin of the streak card below (CSS shows one or the
                    other): one line, the real last seven days as dots, and a
                    tap opens the profile hub where the full record lives.
                    During an exam window the countdown owns the hero and the
                    header hides its streak chip on a phone, so without this
                    row a student's streak was invisible on the phone Home
                    for the whole exam season. */}
                {quickStats.streak > 0 && (
                  <button
                    type="button"
                    className={`vmx-streak-mini${quickStats.streak >= 7 ? ' is-hot' : quickStats.streak >= 3 ? ' is-warm' : ''}`}
                    onClick={() => setView('profile')}
                    aria-label={`ทำข้อสอบติดต่อกัน ${quickStats.streak} วัน เปิดโปรไฟล์`}
                  >
                    <span className="vmx-streak-mini-fire" aria-hidden="true"><NavIcon name="flame" size={18} /></span>
                    <span className="vmx-streak-mini-text">
                      <strong>{quickStats.streak}</strong> วันต่อเนื่อง{quickStats.todayCount > 0 ? `, วันนี้ ${quickStats.todayCount} ข้อ` : ''}
                    </span>
                    <span className="vmx-streak-mini-week" aria-hidden="true">
                      {weekDots.map((c) => (
                        <span key={c.date} className={`vmx-streak-mini-dot${c.studied ? ' is-on' : ''}${c.isToday ? ' is-today' : ''}`} />
                      ))}
                    </span>
                  </button>
                )}
                {quickStats.streak > 0 && (
                  <div
                    className={`vmx-pop-in vmx-streak-card-home ${quickStats.streak >= 7 ? 'vmx-streak-hot' : quickStats.streak >= 3 ? 'vmx-streak-warm' : ''}`}
                    title={`ทำข้อสอบติดต่อกัน ${quickStats.streak} วัน`}
                  >
                    <span className="vmx-streak-fire" aria-hidden="true"><NavIcon name="flame" size={22} /></span>
                    <div className="vmx-streak-info">
                      <span className="vmx-streak-num">{quickStats.streak}</span>
                      <span className="vmx-streak-unit">วันต่อเนื่อง</span>
                    </div>
                    <div className="vmx-streak-week">
                      {[...Array(7)].map((_, i) => (
                        <span key={i} className={`vmx-streak-dot ${i < Math.min(quickStats.streak, 7) ? 'vmx-streak-dot-active' : ''}`} />
                      ))}
                    </div>
                    {quickStats.streak >= 7 && (
                      <span className="vmx-streak-milestone">
                        {quickStats.streak >= 30 ? 'เทพ!' : quickStats.streak >= 14 ? 'แข็งแกร่ง!' : 'สุดยอด!'}
                      </span>
                    )}
                    {quickStats.todayCount > 0 && (
                      <span className="vmx-streak-today-count">+{quickStats.todayCount} วันนี้</span>
                    )}
                  </div>
                )}
                {history.length === 0 && quickActionPending && (
                  <div
                    className="vmx-vitals-row"
                    title="โหลดคลังโจทย์ครั้งแรก, ครั้งต่อไปจะเร็วขึ้น"
                    role="status"
                    aria-live="polite"
                  >
                    <span>ดาวน์โหลดโจทย์ครั้งแรก</span>
                    <span className="vmx-vitals-row-meta">โหลดคลังโจทย์</span>
                  </div>
                )}
                {quickStats.wrongCount > 0 && (
                  <button
                    type="button"
                    className="vmx-vitals-row"
                    onClick={launchWrongReview}
                    title="ทบทวนข้อที่เคยตอบผิด — เรียงตามความถี่ (ผิดบ่อยขึ้นก่อน)"
                    style={{ color: 'var(--clr-rose-text)', border: '1px solid var(--clr-rose)' }}
                  >
                    <span>ทบทวนข้อที่ตอบผิด</span>
                    <span className="vmx-badge" style={{ background: 'var(--clr-rose)', color: 'var(--clr-surface)', borderRadius: 'var(--r-pill)', padding: '2px 8px', fontSize: 14, fontWeight: 700 }}>{wrongChip(quickStats.wrongCount).label}</span>
                  </button>
                )}
                {nextClassToday && (
                  <button
                    type="button"
                    onClick={() => setView('schedule')}
                    className="vmx-vitals-row"
                    title={`${nextClassToday.title}, ${nextClassToday.room}, ${nextClassToday.start}-${nextClassToday.end}`}
                  >
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {classRowLabel(nextClassToday, currentClassNow, (s) => truncateThai(s, 32))}
                    </span>
                    <span className="vmx-vitals-row-meta">{nextClassToday.room}</span>
                  </button>
                )}
                {nextEvent && (
                  <button
                    type="button"
                    onClick={() => setView('schedule')}
                    className="vmx-vitals-row"
                    title={`${nextEvent.titleTh}, ${nextEvent.start}-${nextEvent.end} น., ${nextEvent.location}`}
                  >
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {truncateThai(nextEvent.titleTh.replace(/^บริษัทนำ /, ''), 22)}
                    </span>
                    <span className="vmx-vitals-row-meta" style={{ color: 'var(--clr-gold-text)' }}>
                      {nextEvent.daysLeft === 0 ? 'วันนี้' : nextEvent.daysLeft === 1 ? 'พรุ่งนี้' : `อีก ${nextEvent.daysLeft} วัน`}
                    </span>
                  </button>
                )}
                {topMilestone && (
                  <button
                    type="button"
                    onClick={() => setView('schedule')}
                    className="vmx-vitals-row"
                    title={`${topMilestone.titleTh}${topMilestone.endTimeTh ? `, ${topMilestone.endTimeTh}` : ''}`}
                  >
                    {/* The window's short name (schedule.js shortTh): the full
                        title spent half the chip on "ภาคปลาย: ". The cap is the
                        longest short name, so only a narrow rail cuts one. */}
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {truncateThai(topMilestone.shortTh || topMilestone.titleTh, 28)}
                    </span>
                    <span className="vmx-vitals-row-meta" style={{ color: 'var(--clr-rose-text)' }}>
                      {topMilestone.active
                        ? (topMilestone.daysLeftToEnd === 0 ? 'วันสุดท้าย' : `เหลือ ${topMilestone.daysLeftToEnd} วัน`)
                        : `อีก ${topMilestone.daysLeft} วัน`}
                    </span>
                  </button>
                )}
                {showChangelogChip && (
                  /* The label used to be "อัปเดตระบบ" — that names a system,
                     not a change, so the row could not say what was new and
                     nobody tapped it. The newest unseen release's own
                     headline is the label, and the count covers every
                     unseen release the note lists; truncateThai keeps the
                     Thai cut clean and the ellipsis styles keep the chip
                     inside the rail exactly like the class rows above it.
                     The untruncated headline plus the date stay on the
                     tooltip. */
                  <button
                    type="button"
                    onClick={revealChangelogNote}
                    className="vmx-vitals-row"
                  >
                    <span
                      lang="th"
                      title={`${newestNews.headline}, ${fmtThaiDate(newestNews.date)}`}
                      style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {truncateThai(newestNews.headline, 30)}
                    </span>
                    <span className="vmx-vitals-row-meta" style={{ color: 'var(--clr-gold-text)' }}>
                      ใหม่
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Quests + daily goal, behind ONE disclosure */}
            {(!isScaffoldYear || history.length > 0) && (
              <details className="vmx-home-extras" open={extrasOpen} onToggle={(e) => { if (e.currentTarget.open !== extrasOpen) setExtrasOpen(e.currentTarget.open); }}>
                <summary>เป้าหมายและภารกิจวันนี้</summary>
                {!isScaffoldYear && (
                  <OptionalFeature>
                    <div style={{ marginTop: 14 }}>
                      <QuestsPanel onStart={handleQuestStart} year={selectedYear} />
                    </div>
                  </OptionalFeature>
                )}
                {history.length > 0 && (
                  <OptionalFeature>
                    <div style={{ marginBottom: 18 }}>
                      <DailyGoalCard history={history} selectedYear={selectedYear} />
                    </div>
                  </OptionalFeature>
                )}
              </details>
            )}

            {/* Study buddies — Supabase presence list */}
            {user && (
              <StudyBuddiesSection
                selfUserId={user.id}
                onJumpToSubject={(subjectId) => {
                  setSubject?.(subjectId);
                  setMode?.('quick');
                  setView('subject-select');
                }}
              />
            )}

            {/* Daily Q + Race + PWA install */}
            <DailyQRow user={user} setView={setView} selectedYear={selectedYear} yearHasNone={isScaffoldYear} />
            <div style={{ marginBottom: 18, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              {user && (
                <button
                  type="button"
                  onClick={() => setView('race')}
                  className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                >
                  แข่งกับเพื่อน (Race mode)
                </button>
              )}
              <OptionalFeature>
                <PWAInstallChip />
              </OptionalFeature>
            </div>

            {/* Group preview */}
            {!user && hasSupabase && (
              <div
                className="vmx-group-preview"
                style={{
                  marginBottom: 22,
                  padding: '14px 16px',
                  borderRadius: 14,
                  background: 'var(--clr-surface)',
                  border: '1px dashed var(--clr-sage)',
                  display: 'flex',
                  gap: 14,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <div className="vmx-group-preview-icon" aria-hidden="true"><NavIcon name="users" size={24} /></div>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <div className="vmx-kicker" style={{ color: 'var(--clr-sage-text)' }}>
                    สร้างกลุ่มกับเพื่อน
                  </div>
                  <div style={{
                    fontFamily: 'inherit',
                    fontWeight: 600,
                    fontSize: 15,
                    marginTop: 2,
                    lineHeight: 1.4,
                    color: 'var(--clr-ink)',
                  }}>
                    ดูอันดับคะแนนในกลุ่ม แชร์โจทย์ และโจทย์ท้าทายรายวัน
                  </div>
                  <div style={{
                    fontSize: 14,
                    color: 'var(--clr-ink-soft)',
                    marginTop: 4,
                    lineHeight: 1.45,
                  }}>
                    เข้าสู่ระบบเพื่อสร้างกลุ่มติวและแชร์โจทย์กับเพื่อน
                  </div>
                </div>
                <button
                  type="button"
                  className="vmx-btn vmx-btn-primary vmx-btn-sm"
                  onClick={() => setView('auth')}
                  style={{ minHeight: 40, flexShrink: 0 }}
                >
                  เข้าสู่ระบบ
                </button>
              </div>
            )}
          </aside>
        </div>{/* /vmx-command-center-layout */}

      {/* Categorized feature menu — practice / learn / progress / tools,
          all derived from the shared feature registry (lib/feature-registry.js).
          Replaces what used to be 3 scattered sections (a "เครื่องมือปีX" grid,
          a "Multiplayer" grid, and a bottom text-link strip). One registry →
          this grid AND the ⌘K palette, so they can't drift. Auth-only features
          (groups/leaderboard/race/review-queue/account) hide when signed out;
          year-scoped ones (schedule/reading/scores) hide on scaffold years.
          The signed-out value-prop for groups already lives in the group-
          preview card above, so dropping the old "Login / Sign Up" tile here
          is not a regression. */}
      <FeatureMenu
        setView={setView}
        signedIn={!!user}
        isAdmin={isAdmin}
        scaffold={isScaffoldYear}
        hasSupabase={hasSupabase}
        selectedYear={selectedYear}
        onSketch={onSketch}
        onVoiceSettings={onVoiceSettings}
        onPractice={launchPracticePreset}
        onPanic={onStartPanic}
      />
      </div>{/* /vmx-command-center */}

      {/* Tips footer — only for first-time users (pre-welcome-dismiss).
          Returning users have absorbed these already; hiding declutters
          the home view. The welcome tour covers the same shortcuts. */}
      {showWelcome && (
        <div style={{ marginTop: 30, padding: 16, borderRadius: 12, background: 'var(--clr-surface-2)', fontSize: 14, color: 'var(--clr-ink-soft)', lineHeight: 1.7 }}>
          ใช้การทบทวนตามรอบทุกวัน วันละ 15-30 นาที จะได้ผลดีที่สุด<br/>
          กด <span className="vmx-kbd">1-5</span> เพื่อเลือก MCQ, <span className="vmx-kbd">T/F</span>, <span className="vmx-kbd">Space</span> ข้อถัดไป<br/>
          สลับโหมดมืด/สว่างที่ปุ่มขวาบน
        </div>
      )}

      {/* Bottom strip — the changelog re-open lives here. The old
          about / feedback / Q-manager / contribute / review-queue links are
          now first-class cards in the FeatureMenu (🛠 Tools + Practice),
          so this strip shrank to the one action the registry doesn't model:
          re-surfacing the latest changelog announcement.

          This is also the escape hatch for the banner's own ✕: that button
          marks every listed release seen, which makes showAnnouncement
          false, and this link then sits below the fold-out menu waiting to be
          tapped. The link opens the note itself (openChangelogNote shows the unread releases, else the
          newest, marks them seen, opens the banner,
          scrolls to it and hands it focus) with the details open, since
          `expanded` now starts true. Bringing back only the chip is not
          enough: on a phone it sits far above this link, so the tap would
          look like nothing happened.

          It renders whenever there is a release, on every screen size. The
          chip itself sits in the vitals rail next to the countdown and the
          class rows, a container no viewport hides — so this strip is a
          second, permanent way back to the note rather than the only route
          on a phone. While a release is still unread (showAnnouncement)
          the label says so and names the newest unread one, which also keeps
          a re-open of an old note from looking like new news. */}
      {LATEST_CHANGELOG && (
        <div style={{
          marginTop: 28,
          paddingTop: 16,
          borderTop: '1px dashed var(--clr-border)',
          display: 'flex',
          justifyContent: 'center',
          fontSize: 14,
          color: 'var(--clr-ink-soft)',
        }}>
          <button type="button" className="vmx-link-btn" onClick={openChangelogNote} style={linkStyle}>
            {showAnnouncement ? 'มีอะไรใหม่' : 'อัปเดตล่าสุด'}
          </button>
        </div>
      )}
    </>
  );
}

// Compact link style — used in the bottom strip for utility actions
// (about, feedback, Q manager, changelog re-open). Not a button visually,
// but still keyboard-focusable + click-target sized.
const linkStyle = {
  background: 'transparent',
  border: 'none',
  cursor: 'pointer',
  fontSize: 'inherit',
  fontFamily: 'inherit',
  color: 'var(--clr-ink-soft)',
  padding: '4px 8px',
  borderRadius: 6,
};

// ── Scope chip (วิชา / ระบบ) — inline, before the title ─────────
function ScopeChip({ scope }) {
  const meta = SCOPE_LABELS[scope];
  if (!meta) return null;
  return (
    <span
      title={`อัปเดตในส่วน: ${meta.label}`}
      style={{
        display: 'inline-block',
        padding: '1px 7px',
        marginRight: 6,
        marginBottom: 2,
        borderRadius: 999,
        background: meta.bg,
        color: subjectText(meta.color),
        fontSize: 14,
        fontWeight: 600,
        verticalAlign: 'middle',
        whiteSpace: 'nowrap',
      }}
    >
      {meta.icon} {meta.label}
    </span>
  );
}

// ── "จาก feedback" chip ─────────────────────────────────────────
// Marks changelog entries that came from a user's feedback form or
// email so the rest of the cohort sees their submissions actually
// shipped. Keep this entry-level (not version-level) — sometimes a
// release contains both feedback fixes and unrelated changes.
function FeedbackChip() {
  return (
    <span
      title="แก้จาก feedback ที่ส่งมา"
      style={{
        display: 'inline-block',
        padding: '1px 7px',
        marginRight: 6,
        marginBottom: 2,
        borderRadius: 999,
        background: 'rgba(184, 137, 64, 0.15)',
        color: 'var(--clr-gold-text)',
        fontSize: 14,
        fontWeight: 600,
        verticalAlign: 'middle',
        whiteSpace: 'nowrap',
      }}
    >
      จาก feedback
    </span>
  );
}

// ── Study buddies ─────────────────────────────────────────────
// Reads the presence store itself, so a classmate joining, leaving or
// switching subject renders this section and nothing above it, and a
// classmate moving to the next question renders nothing at all. Shown when
// more than one student is present, as before.
function StudyBuddiesSection({ selfUserId, onJumpToSubject }) {
  const buddies = useBuddyPanel();
  if (Object.keys(buddies).length <= 1) return null;
  return (
    <OptionalFeature>
      <StudyBuddiesPanel buddies={buddies} selfUserId={selfUserId} onJumpToSubject={onJumpToSubject} />
    </OptionalFeature>
  );
}

// ── Study Rhythm Console ──────────────────────────────────────
// Left Zone of the Unified Command Bridge when out of exam season.
// Displays streak, today's questions, and an interactive 7-day rhythm strip.
function StudyRhythmConsole({ quickStats, streakData, history = [], onOpenSchedule }) {
  const streak = streakShown(streakData, Date.now(), history);
  const todayCount = quickStats?.todayCount || 0;

  // One week helper for Home and the profile hub (lib/study-record.js).
  const daysTrack = useMemo(() => weekTrack(history), [history]);

  return (
    <section className="vmx-rhythm-console" aria-label={`จังหวะการเรียน ความต่อเนื่อง ${streak} วัน`}>
      <div className="vmx-countdown-lead">
        <span className="vmx-countdown-eyebrow">
          จังหวะการเรียนรู้ <span>{streak > 0 ? `ต่อเนื่อง ${streak} วัน` : 'เริ่มสะสมจังหวะ'}</span>
        </span>
        <span className="vmx-countdown-num" aria-hidden="true">
          {streak > 0 ? streak : (todayCount > 0 ? todayCount : 1)}
          <span className="vmx-countdown-unit">
            {streak > 0 ? 'วันต่อเนื่อง' : (todayCount > 0 ? 'ข้อวันนี้' : 'ข้อแรก')}
          </span>
        </span>
        <span className="vmx-countdown-caption" aria-hidden="true">
          {todayCount > 0
            ? `วันนี้ฝึกสำเร็จแล้ว ${todayCount} ข้อ รักษาความต่อเนื่องไว้`
            : streak > 0
              ? `รักษาจังหวะต่อเนื่อง ${streak} วัน ทำโจทย์วันนี้เพื่อไม่ให้ขาดช่วง`
              : 'เริ่มทำโจทย์ 1 ข้อวันนี้เพื่อเริ่มบันทึกสถิติความต่อเนื่อง'}
        </span>
      </div>

      <div className="vmx-countdown-strip vmx-rhythm-strip" role="group" aria-label="สถิติ 7 วันล่าสุด">
        {daysTrack.map((c) => (
          <span
            key={c.date}
            className={`vmx-countdown-day${c.studied ? ' is-exam is-done' : ''}${c.isToday ? ' is-today' : ''}`}
            title={`${c.dowLabel} ที่ ${c.day}: ${c.studied ? 'ฝึกแล้ว' : (c.isToday ? 'วันนี้' : 'ยังไม่ได้ฝึก')}`}
          >
            <span className="vmx-countdown-dow">{c.dowLabel}</span>
            <span className="vmx-countdown-daynum">{c.day}</span>
            {c.studied ? (
              <span className="vmx-countdown-pill" style={{ '--exam-color': 'var(--clr-sage)' }}>
                ✓
              </span>
            ) : (
              <span className="vmx-countdown-dot" />
            )}
          </span>
        ))}
      </div>
    </section>
  );
}

// ── Subject Grid ──────────────────────────────────────────────
// Primary content of HomeView (across all years). Each card represents
// a subject in the current year, with LIVE state (counts, exam format)
// or PREVIEW state (faculty count from vault_lecturers, course code).
// LIVE cards link to TopicSelectView (= subject detail). PREVIEW cards
// are visually distinct + non-interactive (subjects without Qs yet).
function SubjectGrid({ subjects, customQuestions = NO_ITEMS, readingChecklist = {}, bookmarks = NO_ITEMS, history = [], accBySubject = {}, shelfCounts = null, examByPhase = null, phaseScope = null, selectedPhase = null, onPick }) {
  // Per-subject coverage — "เรียนวิชานี้ไปกี่ %". One memoised pass over
  // history + bank, shared by every card below. Same memo reasoning as
  // bookmarksBySubject: Home re-renders constantly (countdowns, sync,
  // chip toggles) and this must not recompute per render.
  const progressBySubject = useMemo(
    () => computeSubjectProgress({ history, allQuestions: QB, customQuestions }),
    [history, customQuestions, QB.length],
  );

  // Bookmarks-per-subject index. Bookmark ids are a flat array with no
  // subject on them, so counting per subject means one pass over the bank
  // (plus the user's own questions). Memoised: that pass runs when the
  // bookmarks or the bank change, not on every Home render — presence
  // syncs, countdown ticks and chip toggles all re-render this grid. The
  // hook sits ahead of the empty-year early return so it runs on every path.
  const bookmarksBySubject = useMemo(() => {
    const counts = {};
    if (!Array.isArray(bookmarks) || bookmarks.length === 0) return counts;
    const qById = new Map();
    for (const q of QB) if (isQuestionDeliverable(q)) qById.set(q.id, q);
    for (const q of customQuestions) qById.set(q.id, q);
    for (const qId of bookmarks) {
      const q = qById.get(qId);
      if (q?.subject) counts[q.subject] = (counts[q.subject] || 0) + 1;
    }
    return counts;
  }, [bookmarks, customQuestions, QB.length]);

  if (!subjects?.length) {
    return (
      <div style={{
        padding: 20,
        borderRadius: 12,
        background: 'var(--clr-surface-2)',
        fontSize: 14,
        color: 'var(--clr-ink-soft)',
        textAlign: 'center',
      }}>
        ยังไม่มีวิชาในปีนี้ — กลับไปเลือกปีอื่นได้
      </div>
    );
  }

  // accBySubject computed at parent (HomeView) level — passed in via
  // props so NextActionCard + SubjectGrid share one iteration.

  return (
    <div className="vmx-subject-grid">
      {subjects.map((s) => {
        // Use precomputed visible counts + custom-Q overlay so this
        // render path never iterates the full QB. Saves ~5 ms per
        // HomeView re-render with the year's typical 8 subjects.
        // The number on the card is the paper the student picked, because the
        // handler that opens the card already works that way and said so:
        // "phase-blind it said 338 for เวชปฏิบัติม้า and served 57". That fix
        // landed on the routing and never reached the line that prints the
        // number, so the card kept announcing the whole subject. Under
        // ปลายภาค the Milk Hygiene card offered 457 questions and the final
        // paper has none; under กลางภาค Epidemiology offered 100 and the
        // midterm has none.
        const scopedSubjectCounts = Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE[selectedPhase] || null;
        const builtInCount = scopedSubjectCounts
          ? (scopedSubjectCounts[s.id] || 0)
          : (Q_VISIBLE_COUNTS_BY_SUBJECT[s.id] || 0);
        const customCount = customQuestions.filter((q) => q.subject === s.id).length;
        const count = builtInCount + customCount;
        // Zero for the picked paper is not "no questions": the course has
        // them, just not on this paper (SubjectSelectView says the same).
        // ...and only when the paper holds none of the course: one with topics
        // on this paper and no questions for them yet is not out of the period
        // (vet juris under กลางภาค printed ไม่อยู่ในช่วงสอบนี้ above its own
        // สอบกลางภาค date). Same predicate as the topic screen.
        const outOfPhase = Boolean(scopedSubjectCounts) && count === 0 && (Q_VISIBLE_COUNTS_BY_SUBJECT[s.id] || 0) > 0
          && !(s.topics || []).some((t) => !t.hidden && topicOnPaper(s.id, t.id, selectedPhase));
        // `scaffold: true` is an explicit flag for placeholder subjects.
        const isScaffold = !!s.scaffold;
        const isEmpty = count === 0 && !isScaffold;
        // Scaffold subjects that have notes available are still useful —
        // user can read 📖 Notes even though Q bank is empty. Render
        // them at normal opacity so they don't look "abandoned".
        const hasUsableContent = count > 0 || hasNotes(s.id);

        // A card with no questions/notes but real shelf documents opens
        // the shelf — it must read as a live destination, not a dead card.
        const shelfDocs = (!hasUsableContent && shelfCounts) ? (shelfCounts.get(s.id) || 0) : 0;

        // Per-subject progress (Phase 3) — readingChecklist + bookmarks
        // are local-storage backed and cheap to compute.
        //
        // Counted over the same topics the reading list counts. That list now
        // follows the paper the student picked, so a whole-subject denominator
        // here would put two different percentages for the same reading on two
        // screens — the card saying 40% while the list says 78%. Same
        // predicate as the list and the topic screen (topicOnPaper), which
        // also reads a topic's subject and timetable when it names no paper.
        const topics = Array.isArray(s.topics)
          ? s.topics.filter((t) => !t.hidden && topicOnPaper(s.id, t.id, selectedPhase))
          : [];
        const readDone = topics.filter((t) => isTopicRead(readingChecklist, s.id, t.id)).length;
        // O(1) lookup using bookmarksBySubject precomputed above
        const bookmarkCount = isScaffold ? 0 : (bookmarksBySubject[s.id] || 0);
        const readPct = topics.length > 0 ? Math.round((readDone / topics.length) * 100) : 0;
        const cov = progressBySubject[s.id];
        const completionPct = Math.max(cov?.pct || 0, readPct || 0);

        return (
          <button
            key={s.id}
            // A card with nothing usable yet says so structurally (dashed
            // edge, quieter icon and accent) rather than by dimming the
            // whole card, which pushed its subtitle and count below the
            // 4.5:1 contrast floor.
            className={`vmx-subject-card vmx-subject-card--illustrated${hasUsableContent || shelfDocs > 0 ? '' : ' is-quiet'}`}
            data-subject={s.id}
            onClick={() => onPick && onPick(s)}
            style={{ cursor: 'pointer', '--subject-accent': s.color }}
            title={
              outOfPhase ? 'วิชานี้ไม่อยู่ในช่วงสอบที่เลือก สลับช่วงสอบที่หน้าแรกเพื่อฝึก'
              : hasNotes(s.id) && count === 0 ? 'มีสรุปให้อ่าน ข้อสอบยังไม่มี'
              : shelfDocs > 0 ? `เปิดชั้นเอกสารจริงของวิชานี้ (${shelfDocs} ไฟล์)`
              : isScaffold ? 'คลิกเพื่อช่วยเติมเนื้อหา (ส่ง slide/notes/past paper)'
              : isEmpty ? 'ยังไม่มีข้อสอบ — คลิกเพื่อขอเพิ่มเนื้อหา'
              : ''
            }
          >
            <SubjectCover subjectId={s.id} />
            <div className="title">{s.name}</div>
            {/* Only show English subtitle when it adds info beyond the
                Thai title. Avoids "COM III / C ANI CLI SCI III, Companion
                Animal" double-line on small cards. */}
            {s.name_en && s.name_en.toLowerCase() !== s.name.toLowerCase() && (
              <div className="sub">{s.name_en}</div>
            )}
            {/* Registry, not the hand-set curriculum flag: the flag existed on
                only 4 of 86 subjects, so the six biggest ปี 2 note files
                rendered as rose "ยังไม่มีชุดข้อสอบ" while SubjectSelect said
                "มีสรุปให้อ่าน" one tap away. */}
            <div className="count" style={{ color: count > 0 ? 'var(--clr-ink-soft)' : (hasNotes(s.id) || shelfDocs > 0 ? 'var(--clr-sage-text)' : 'var(--clr-rose-text)') }}>
              {count > 0
                ? `${count.toLocaleString()} ข้อ`
                : hasNotes(s.id)
                  ? 'มีสรุปให้อ่าน'
                  : shelfDocs > 0
                    ? `เอกสารจริง ${shelfDocs} ไฟล์`
                    : outOfPhase
                      ? 'ไม่อยู่ในช่วงสอบนี้'
                      : 'ยังไม่มีชุดข้อสอบ'}
            </div>
            {/* With a phase chosen, every card says whether this subject sits
                a paper in it — read off the faculty exam timetable, so a
                subject with no midterm (Epidemiology, POA) says so instead
                of standing in the midterm grid as if it had one. */}
            {phaseScope && examByPhase && s.semester !== 0 && (() => {
              // semester 0 = cross-semester collections (the VCA past-paper
              // set), not courses that sit a paper.
              const exam = examByPhase?.get(s.id);
              const label = EXAM_SCOPE_LABELS[phaseScope];
              if (!exam) return <div className="vmx-subject-exam is-none">ไม่มีสอบ{label}</div>;
              // A paper already sat must not read like one still ahead, and
              // today's must stand out from the rest of the week. Read on
              // Bangkok's clock; the Home tick re-renders this every few
              // minutes, so a card turns to done soon after its paper ends.
              const title = `${exam.title}${exam.time ? ` ${exam.time}` : ''}${exam.location ? ` ${exam.location}` : ''}`;
              const state = subjectExamState(exam, new Date());
              if (state === 'done') return <div className="vmx-subject-exam is-done" title={title}>สอบ{label}แล้ว {shortThaiDate(exam.date)}</div>;
              if (state === 'today') return <div className="vmx-subject-exam is-today" title={title}>สอบวันนี้{examStartTime(exam) ? ` ${examStartTime(exam)}` : ''}</div>;
              return <div className="vmx-subject-exam" title={title}>สอบ{label} {shortThaiDate(exam.date)}</div>;
            })()}

            {/* Per-subject progress chips — clean text badges */}
            {!isScaffold && !isEmpty && (() => {
              const acc = accBySubject[s.id];
              const hasAccData = acc && acc.total >= 5;
              const accPct = hasAccData ? Math.round((acc.correct / acc.total) * 100) : 0;
              const accColor = hasAccData
                ? (accPct < 60 ? 'var(--clr-rose-text)' : (accPct < 80 ? 'var(--clr-part-text)' : 'var(--clr-right-text)'))
                : 'var(--clr-ink-soft)';
              const cov = progressBySubject[s.id];
              const hasCoverage = cov && cov.covered > 0 && cov.total > 0;
              const showAny = readDone > 0 || bookmarkCount > 0 || hasAccData || hasCoverage;
              if (!showAny) return null;
              return (
                <div style={{
                  marginTop: 6,
                  display: 'flex',
                  gap: 6,
                  flexWrap: 'wrap',
                  fontSize: 14,
                  color: 'var(--clr-ink-soft)',
                }}>
                  {hasCoverage && (
                    <span
                      title={`ทำไปแล้ว ${cov.covered}/${cov.total} ข้อที่พร้อมฝึกในวิชานี้`}
                      style={{ fontWeight: 600, color: cov.pct >= 80 ? 'var(--clr-sage-text)' : 'var(--clr-gold-text)' }}
                    >
                      เรียนไป {cov.pct}%
                    </span>
                  )}
                  {hasAccData && (
                    <span title={`ตอบถูก ${acc.correct}/${acc.total} ใน 90 วันล่าสุด`} style={{ color: accColor, fontWeight: 600 }}>
                      ถูกต้อง {accPct}%
                    </span>
                  )}
                  {readDone > 0 && (
                    <span title={`อ่านแล้ว ${readDone}/${topics.length} หัวข้อ`}>
                      อ่านแล้ว {readPct}%
                    </span>
                  )}
                  {bookmarkCount > 0 && (
                    <span title={`มีบันทึก ${bookmarkCount} ข้อในวิชานี้`}>
                      บันทึก {bookmarkCount}
                    </span>
                  )}
                </div>
              );
            })()}

            {s.examFormat?.choiceCount && !isScaffold && (
              <div style={{
                marginTop: 6,
                padding: '3px 8px',
                borderRadius: 999,
                background: 'var(--clr-surface-2)',
                fontSize: 14,
                color: 'var(--clr-ink-soft)',
                display: 'inline-block',
              }}>
                {s.examFormat.choiceCount} ตัวเลือก
              </div>
            )}
            {completionPct > 0 && (
              <div className="vmx-subject-progress-bar" aria-hidden="true">
                <div
                  className="vmx-subject-progress-fill"
                  style={{ '--p': Math.min(100, completionPct) / 100, background: s.color }}
                />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Onboarding Tour ─────────────────────────────────────────────
// First-visit walkthrough — 3 steps explaining the layout. Dismissible
// at any step (saves to localStorage so it never shows again on this
// browser). Modal overlay; doesn't block JS but visually blocks clicks
// behind it via backdrop.
// DailyQRow — chip on the home screen that opens today's deterministic
// Q in a modal. Shows ✓ once done; streak counter motivates daily return.
function DailyQRow({ user, setView, selectedYear, yearHasNone }) {
  // The question the modal shows and the day it belongs to, fixed when it
  // opens: an answer given after midnight is filed under the day its question
  // was shown on.
  const [opened, setOpened] = useState(null);
  // The day the row is for. Home can stay open overnight (an installed app
  // brought back from the background): the row kept yesterday's question and
  // its ✓, and an answer to it was filed under the new day. The day moves on
  // with a minute tick and when the page comes back into view; render never
  // reads the clock.
  const [day, setDay] = useState(() => todayKey());
  useEffect(() => {
    const sync = () => setDay(todayKey());
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    document.addEventListener('visibilitychange', onVisible);
    const id = window.setInterval(sync, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(id);
    };
  }, []);
  // QB is lazy-loaded and mutated IN PLACE, so an empty dep array snapshots the
  // empty bank on every cold load — pickTodaysQ returned nothing and the whole
  // "ข้อวันนี้" chip silently never appeared. Keying on the bank size re-runs
  // this once the load lands (HomeView re-renders when App flips qbReady).
  // Wait for the year's banks to be in before picking. Picking from a
  // half-loaded bank shows one question and then swaps it for another the
  // moment the rest arrives — and the answer the student already recorded
  // under today's date stays attached to the question that vanished.
  const todaysQ = useMemo(
    () => (isQBYearLoaded(selectedYear)
      ? pickTodaysQ(QB.filter(isQuestionDeliverable), day, { year: selectedYear })
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [QB.length, selectedYear, day],
  );
  // The status of THIS question, not of the day: the pick is per year, so a
  // student who switches year meets a second question the same day, and the
  // ✓ must follow the question that was answered (OV-tools-41). The tick
  // re-reads the record after the modal records an answer.
  const [statusTick, setStatusTick] = useState(0);
  const status = useMemo(
    () => (todaysQ ? readTodaysQStatus(day, todaysQ) : { completed: false }),
    [todaysQ, statusTick, day],
  );
  const streak = useMemo(() => dailyQStreak(), [day, statusTick]);
  // Class pulse — Round 3 (2026-05-18). Fetches the public aggregate
  // (anonymous read · pure count, no PII) so HomeView can show "X คน
  // ทำ Daily Q วันนี้ · Y% ตอบถูก". Re-fetches after user completes
  // their own Daily Q so the count reflects them immediately. Silent
  // null when offline / not configured — chip just hides.
  const [pulse, setPulse] = useState(null);
  useEffect(() => {
    let cancelled = false;
    fetchTodaysClassPulse().then((p) => { if (!cancelled) setPulse(p); });
    return () => { cancelled = true; };
  }, [day]);
  // The row keeps its place while the year's questions are on their way: everything under it moved down 72 px on
  // each visit when they came. A year without questions keeps none.
  if (!todaysQ) {
    if (yearHasNone || isQBYearLoaded(selectedYear)) return null;
    return (
      <div aria-hidden="true" style={{ marginBottom: 12, visibility: 'hidden' }}>
        <button type="button" tabIndex={-1} disabled className="vmx-btn vmx-btn-primary vmx-btn-sm">ข้อวันนี้</button>
      </div>
    );
  }
  const subj = SUBJECTS.find((s) => s.id === todaysQ.subject);
  return (
    <div style={{ marginBottom: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <button
        type="button"
        onClick={() => setOpened({ q: todaysQ, day })}
        className="vmx-btn vmx-btn-primary vmx-btn-sm"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
      >
        ข้อวันนี้{status.completed ? ' ✓' : ''}, {subj?.icon || ''} {subj?.name || todaysQ.subject}
      </button>
      {streak >= 2 && (
        <span style={{ fontSize: 14, color: 'var(--clr-gold-text, #b88940)' }}>
          ตอบข้อวันนี้ติดกัน {streak} วัน
        </span>
      )}
      {pulse && pulse.total >= 3 && (
        <span
          title={`${pulse.correct}/${pulse.total} ตอบถูกในข้อวันนี้`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '4px 10px',
            borderRadius: 999,
            background: 'rgba(93, 180, 211, 0.10)',
            border: '1px solid rgba(93, 180, 211, 0.5)',
            fontSize: 14,
            color: 'var(--clr-ocean-text)',
          }}
        >
          <NavIcon name="users" size={13} /> {pulse.total} คนทำแล้ว, {pulse.pct}% ถูก
        </span>
      )}
      {opened && (
        <OptionalFeature>
          <TodaysQModal
            q={opened.q}
            dateStr={opened.day}
            onClose={() => setOpened(null)}
            onDone={() => {
              setStatusTick((n) => n + 1);
              // After the user records, the RPC fires inside
              // recordTodaysQAnswer. Re-fetch the pulse so the chip
              // reflects the post-attempt count without a reload.
              fetchTodaysClassPulse().then(setPulse).catch(() => {});
            }}
          />
        </OptionalFeature>
      )}
    </div>
  );
}

// ── Small kind pill (เขียว/ทอง/กลาง) ────────────────────────────
function KindPill({ kind }) {
  const styles = {
    feature: { bg: 'rgba(74, 107, 74, 0.15)', color: 'var(--clr-sage-text)', label: 'ใหม่' },
    fix: { bg: 'rgba(184, 137, 64, 0.15)', color: 'var(--clr-gold-text)', label: 'แก้บั๊ก' },
    content: { bg: 'var(--clr-surface-2)', color: 'var(--clr-ink-soft)', label: 'เพิ่มเนื้อหา' },
  };
  const s = styles[kind] || styles.content;
  return (
    <span
      className="vmx-kicker" style={{ marginLeft: 'auto', padding: '2px 8px', borderRadius: 999, background: s.bg, color: s.color, flexShrink: 0, alignSelf: 'flex-start' }}
    >
      {s.label}
    </span>
  );
}
