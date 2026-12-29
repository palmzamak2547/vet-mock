import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef, useSyncExternalStore, Suspense } from 'react';
import { lazyWithRetry } from './lib/lazy-retry.js';
import { holdAt, keepPlace, keptTop, returnTo, stopReturn, watchPlaces } from './lib/entry-place.js';
import { keepSet, setIn, pageOnReload } from './lib/set-entry.js';
import { getShuffledOptions, keepOptionSeed, optionSeed } from './lib/option-shuffle.js';
import { flushSync } from 'react-dom';
// Phase 3 perf: QB is now lazy. The static export here is the SAME
// array reference forever, but it's empty until `loadQB()` resolves.
// App.jsx kicks off loadQB() in a top-level effect (background load
// after first paint) and gates exam-start paths on the populated QB.
import { QB, loadQB, loadQBForYear, isQBLoaded, isQBYearLoaded, isQBFullyLoaded, onQBMerged } from './data/questions.js';
import { loadOutline, onOutline, outlineOf } from './lib/bank-outline.js';
import { THEME_SYSTEM, effectiveTheme, systemPrefersDark, useSystemDark } from './lib/theme-pref.js';
import { CHOSEN_ATTR, dropVisit, visitPrefs } from './lib/family/family.js';
import { SUBJECTS, YEARS, CURRENT_YEAR, yearForSubject } from './data/curriculum.js';
import { stillWrong } from './lib/wrong-pool.js';
import { GATE_PUBLIC_VIEWS } from './lib/gate-public-views.js';

const NOTES_RETURN_LABELS = new Map([
  ['tissues', 'คลังภาพแล็บ'], ['words', 'คลังศัพท์'], ['reading-checklist', 'รายการอ่าน'], ['schedule', 'ตารางเรียนและสอบ'], ['knowledge', 'บทความเดิม'],
]);
const notesReturnFrom = (state) => ({
  view: NOTES_RETURN_LABELS.has(state?.vmxNotesReturn) ? state.vmxNotesReturn : 'topic-select',
  top: Number.isFinite(state?.vmxNotesScroll) ? Math.max(0, state.vmxNotesScroll) : 0,
  path: typeof state?.vmxNotesPath === 'string' ? state.vmxNotesPath : null,
});
import { useLocalStorage } from './hooks/useStorage.js';
import { useSelectedPhase } from './hooks/useSelectedPhase.js';
import { contentPhase, phaseOrder } from './lib/current-phase.js';
import { inflightExamKey, isOwnedExam, parkedSameSet, readOwnedExam, readUnclaimedExam, claimLegacyExam, markExamDetailsSaved } from './lib/exam-recovery.js';
import { createSingleFlight, parkedStillCurrent, resumeParkedSet } from './lib/parked-resume.js';
import { useAuth } from './hooks/useAuth.js';
import { useWakeLock } from './hooks/useWakeLock.js';
import { useBackCloses } from './hooks/useBackCloses.js';
import { enterPage, leaveFor } from './lib/case-entry.js';
import { useOnlineCount } from './hooks/useOnlineCount.js';
import { useOnlineStatus } from './hooks/useOnlineStatus.js';
import { useUserDataSync } from './hooks/useUserDataSync.js';
import { appendCustomQuestions } from './lib/custom-question-ids.js';
import ThemePicker from './components/ThemePicker.jsx';
import UserMenu from './components/UserMenu.jsx';
import HeaderBar from './components/HeaderBar.jsx';
import NavIcon from './components/NavIcon.jsx';
import Sidebar from './components/Sidebar.jsx';
import Footer from './components/Footer.jsx';
import SyncStatusNotice from './components/SyncStatusNotice.jsx';
import { isAccountUnread } from './lib/account-unread.js';
import AuthRequiredState, { AuthUnavailableState } from './components/AuthRequiredState.jsx';
import { useStudyBuddies } from './hooks/useStudyBuddies.js';
import { useExamSession } from './hooks/useExamSession.js';
import { stopUiSounds } from './lib/ui-sound-loader.js';
import { useChulaWall } from './hooks/useChulaWall.js';
import { shuffle, isCorrect, downloadJSON, streakRecord, updateStreak, timeForQuestion, isWritingType } from './hooks/utils.js';
import { keyAnswerLocked, answeredCount, practicePreset, leavesReader, questionPinPayload, unfinishedWork, unsavedResult, runSubjectFor } from './lib/app-flow.js';
// Global stylesheet. 2026-05-27: converted from a JS template-literal
// export (src/styles.js, injected via <style>{STYLES}</style>) to a real
// CSS file Vite handles natively. Kills the backtick-in-comment fragility
// class (STABILITY rule 5) and removes a runtime <style> injection —
// the sheet now loads in <head> before JS runs (better FOUC behavior).
import './styles.css';
import './styles-glass-shell.css';
import './styles-glass.css';
import { followDesignStorage, readDesign } from './lib/design-preference.js';
import { canStartViewTransition, startTransition } from './lib/view-transition.js';
import { motionIsReduced } from './lib/motion-preferences.js';
import { SEASON_STORAGE_KEY, SEASON_PREF_AUTO, SEASON_CHRISTMAS, SEASON_OFF, effectiveSeason, readSeasonQuery } from './lib/seasonal-theme.js';
// The landing and back-office sheets are imported by LandingView and
// AdminView, so their lazy chunks carry them and a student's boot does not
// (tests/unit/boot-weight.test.mjs). The two app-wide rules the landing sheet
// used to hold now live in styles.css.
import { hasSupabase, signOut, signInWithGoogle, signInWithMagicLink } from './lib/supabase.js';
import { checkIsAdmin } from './lib/admin-api.js';
import { parseWikiPath, wikiPath } from './lib/vetwiki/url.js';
import { markRelatedReturn } from './lib/related-return.js';
import { useExamResultOutbox } from './hooks/useExamResultOutbox.js';
import { createAttemptEntries, answeredAttempts } from './lib/study-events.js';
import { readShareUrlFromLocation, readSenderInfoFromLocation } from './lib/share-link.js';
import { awardXp, XP_AWARDS } from './lib/xp.js';
import { recordQuestEvent } from './lib/quests.js';
import { computePromotion, stashPromotion, NIGHT_RANK_EVENT } from './lib/night-rank.js';
import { streakMoment, stashStreakMoment } from './lib/streak-moment.js';
import { weekTrack } from './lib/study-record.js';
// The streak as of today, for the dashboard (a run that ended reads 0).
import { streakShown } from './hooks/utils.js';
import { usualStudyTime } from './lib/usual-study-time.js';
import { findAutoPromoteCandidates, makeLowEaseCard } from './lib/wrong-to-sr.js';
import { migrateUniqueTopicProgress } from './lib/study-progress.js';
import { viewTitle } from './lib/nav.js';
import { appPathForView, isAppPath, isUnknownAppPath, viewForAppPath, frontDoorFor, yearGateFor, readerTarget, readerUrl } from './lib/view-route.js';
import { atFrontDoor, rememberFrontDoorReturn, rememberPhaseReturn, settleFrontDoorReturn, takeFrontDoorReturn } from './lib/phase-return.js';
import { recordViewOpen } from './lib/nav-usage.js';
import { isQuestionDeliverable } from './data/question-delivery.generated.js';
import {
  PANIC_SIZE, PANIC_SUBJECT_MAX, WEAK_POOL_CAP, USER_CURATED_MODES,
  normalizePracticeMode, categoryPickerShown, appliedCategory, buildExamPool,
  pastOnlyShown, pastPapersOf,
} from './lib/exam-pool.js';
import { panicPool } from './lib/question-metadata.js';
import { adaptiveSelect, computeAbility, keepPassageOrder } from './lib/adaptive-select.js';
import { gentlePick } from './lib/gentle-order.js';
import { questionDifficulty } from './lib/elo.js';
import { loadQuestionDifficulty } from './lib/question-difficulty.js';

// Eager — needed for first paint
import ErrorBoundary from './components/ErrorBoundary.jsx';
import OptionalFeature from './components/OptionalFeature.jsx';
// The search box shown while the palette's chunk downloads (and when it fails).
import PaletteFrame from './components/PaletteFrame.jsx';
import PaletteShell from './components/PaletteShell.jsx';
import { clearPaletteHandoff } from './lib/palette-handoff.js';

// Lazy: every screen and heavy modal loads as its own chunk. The
// declarations, and the idle prefetch of the likely next views, live in
// src/app/lazy-views.js.
import {
  HomeView, CommandPalette, InstructorProfile, VoiceSettings,
  ImageAnnotator, LabView, WrapUpView, AtlasView, TissuesView, WordsView, PinboardView,
  ContributeView, ConnectAppsView, ReviewQueueView, BenchView, AdminView, HighlightToCard,
  ShortcutSheet, OnboardingTour, SubjectSelectView, ConfigView, ExamView,
  ResultsView, ReviewView, SRSessionView, DashboardView,
  QuestionManagerView, AuthView, GroupsView, GroupDetailView,
  LeaderboardView, ScheduleView, ScoresView, VideoView, AboutView,
  FeedbackView, IgCardStudioView, StudioView, YearSelectView, LandingView,
  PhaseSelectView, TopicSelectView, NotesView, LibraryView, ChulaGateView, ChulaGateExit,
  KnowledgeView, ReadingChecklistView, FacultyView, PrivacyView,
  AccountSettingsView, ProfileView, IdentityStep, OfflineGameView, MochiView, PomodoroView,
  RaceView, PdfAnnotateView, ImageOcclusionView, PhaseWrappedView, ScopeSheet, loadScopeSheet,
  useIdlePrefetch, viewIntentProps,
} from './app/lazy-views.js';

// VetCalculator — clinical math modal (RER, fluid, drug dose, transfusion,
// DKA insulin). It used to be imported eagerly, for its button on every
// page, but the button is ToolsMenu in the header; the calculator itself,
// with the drug database it carries, is ~60 KB of source that most sessions
// never open. VetCalculatorHost below keeps it out of the entry chunk: it
// listens for that menu's open event, loads the module on the first
// request and mounts the modal already open. The load is a plain import()
// promise rather than React.lazy: a chunk that fails to arrive (offline, a
// flaky connection) is caught here and answered with a retry, instead of
// being thrown at a tree with no error boundary above this host. No idle
// warm-up on purpose: the first tap fetches a small chunk. A failed import
// offers an explicit retry without interrupting the student's current work.
const loadVetCalculator = () => import('./components/VetCalculator.jsx');
function VetCalculatorHost() {
  const [Calculator, setCalculator] = useState(null);
  const loadingRef = useRef(false);
  useEffect(() => {
    if (Calculator) return undefined;
    let alive = true;
    const load = async () => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      try {
        const mod = await loadVetCalculator();
        if (alive) setCalculator(() => mod.default);
      } catch {
        loadingRef.current = false;
        if (!alive) return;
        // A module whose fetch failed stays failed in the browser's module
        // map, so importing it again in this document cannot recover — a
        // fresh document can. Say so, and let the student choose the reload.
        const again = await confirmDialog({
          title: 'โหลดเครื่องคิดเลขไม่ได้',
          body: 'ตรวจการเชื่อมต่ออินเทอร์เน็ต แล้วกดลองใหม่เพื่อโหลดหน้านี้ใหม่',
          confirmLabel: 'ลองใหม่',
          cancelLabel: 'ปิด',
        });
        if (again && alive) leaveFor(() => window.location.reload());
        return;
      }
      loadingRef.current = false;
    };
    window.addEventListener('vmx-open-vetcalc', load);
    return () => { alive = false; window.removeEventListener('vmx-open-vetcalc', load); };
  }, [Calculator]);
  if (!Calculator) return null;
  return <Calculator initialOpen />;
}
import BottomNav from './components/BottomNav.jsx';

// XpChip + QuestsPanel are NOT imported here anymore (2026-05-27):
//   • XpChip moved into components/HeaderBar.jsx (its only consumer).
//   • QuestsPanel is owned by HomeView (renders under the streak row).
// Removing the dead App-level imports keeps the module graph honest.

// View Transitions API helper — wraps a state update so the browser
// snapshots the DOM before/after and crossfades automatically. Falls
// back to a plain call when the API isn't available (Firefox, older
// Safari). Only animates if the user hasn't asked to reduce motion.
//
// Uses flushSync inside startViewTransition so React commits the
// update synchronously before the browser captures the "new" frame.
// Without flushSync, React 18 may batch the update past the
// transition window and you'd see no animation.
function withTransition(update, appearance = false) {
  const glass = document.documentElement.dataset.design === 'glass';
  // Glass navigation keeps the live chrome on screen so its marker can travel.
  if (glass !== appearance || motionIsReduced() || !canStartViewTransition()) return update();
  startTransition(() => flushSync(update), appearance);
}

// ThemePicker + UserMenu + MenuItem extracted to ./components/ on
// 2026-05-24 to slim App.jsx (1994 → ~1800 LOC). Imports at top.
// Mobile-clipping fix history: see STABILITY.md rule 11.


import TopLoadingBar, { ViewFallback, OverlayPending } from './components/TopLoadingBar.jsx';
import { PALETTES } from './lib/share-card/palettes.js';
import { MochiProvider } from './components/MochiContext.jsx';
import DialogHost from './components/DialogHost.jsx';
import { confirmDialog, alertDialog } from './lib/dialog.js';
import { exitSetDialog } from './lib/exit-set.js';
import { deadlineOnWall } from './lib/exam-clock.js';

import { clearNoteRetryTarget, dropNoteAsked, noteAsked, readNoteRetryTarget } from './lib/note-retry.js';
import { UI_LANG_KEY, showInterfaceIn } from './lib/ui-lang.js';

// What the exam says when its own record cannot be written (storage full or blocked).
const INFLIGHT_SAVE_FAILED = 'บันทึกคำตอบลงเครื่องไม่ได้ (พื้นที่อาจเต็ม) อย่าปิดหน้านี้จนกว่าจะส่งชุด';

// Vercel Analytics + Speed Insights — lazy-loaded so the home page
// payload doesn't grow on existing users. Skipped on local hosts: `vite
// preview` serves the PRODUCTION build, so the tags would inject and the
// SPA fallback answers /_vercel/*.js with HTML — two guaranteed console
// SyntaxErrors polluting every local verification sweep.
const Analytics = lazyWithRetry(() => import('@vercel/analytics/react'), (m) => ({ default: m.Analytics }));
const SpeedInsights = lazyWithRetry(() => import('@vercel/speed-insights/react'), (m) => ({ default: m.SpeedInsights }));
const loadChristmasTheme = () => import('./themes/christmas/index.js');
// Mochi voice ships dark: only admins ask the server whether it is on, so no
// one else downloads the panel or calls the route. Flip to true (and set
// MOCHI_VOICE_OPEN=1 on the server) to open it to every signed-in student.
const MOCHI_VOICE_FOR_ALL = false;
const MochiVoice = lazyWithRetry(() => import('./components/MochiVoice.jsx'));
const IS_LOCAL_HOST = typeof window !== 'undefined'
  && /^(localhost|127\.|192\.168\.|\[::1\])/.test(window.location.hostname);

// The app shell is deliberately wider than reading/exam content so the
// persistent header does not wrap on ordinary laptop screens. Workspace and
// grid-heavy views opt into the full width; focused reading/form views keep a
// comfortable line length.
const WIDE_VIEWS = new Set([
  'home', 'subject-select', 'topic-select', 'dashboard', 'videos', 'notes',
  'reading-checklist', 'faculty', 'pinboard', 'lab', 'pdf-annotate', 'library',
  'image-occlusion', 'knowledge', 'wiki', 'atlas', 'tissues', 'words', 'mochi', 'bench', 'admin', 'exam', 'results',
]);

// Focus views intentionally remove navigation chrome. In particular, hiding
// the footer prevents keyboard/scroll users from leaving an active exam
// without going through ExamView's confirmation flow.
const FOCUS_VIEWS = new Set(['exam', 'results', 'review', 'auth', 'year-select', 'phase-select', 'config', 'atlas']);
// Marketing/ecosystem links belong on destination pages, not after every
// internal workflow. Keeping the footer off topic, notes, schedule and tool
// views shortens those tasks without removing any top-level navigation.
const FOOTER_VIEWS = new Set(['home', 'about', 'privacy']);
const AUTH_REQUIRED_VIEWS = new Set([
  'groups',
  'group-detail',
  'leaderboard-global',
  'account-settings',
  'race',
  'review-queue',
]);

function isInteractiveKeyTarget(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return true;
  // A wide table's frame takes focus so the arrow keys scroll it (RichBlocks.jsx): they must not turn the page.
  if (target.closest('.vmx-qtable-wrap')) return true;
  return Boolean(target.closest('[role="button"], [role="checkbox"], [role="radio"], [role="switch"]'));
}

// A dialog over the exam takes the keys: the nav grid and the submit confirm
// (.vmx-modal-overlay), and every dialog that marks itself with data-vmx-modal,
// which the zoomed figure and the evidence slide do without that class. Under
// the zoomed figure a digit locked an answer and Space, Enter and the arrows
// turned the page, once a click on the picture had moved focus off its close
// button.
function examDialogOpen() {
  return typeof document !== 'undefined' && Boolean(document.querySelector('.vmx-modal-overlay, [data-vmx-modal="true"]'));
}

// The question bank loads lazily, so a flaky connection can fail the very
// tap that starts an exam. Offer a retry rather than a dead end: the
// student's configuration is still in place, and the network is usually
// back before they have re-picked a subject.
function offerBankRetry() {
  return confirmDialog({
    title: 'โหลดคลังโจทย์ไม่ได้',
    body: 'ตรวจการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง',
    confirmLabel: 'ลองใหม่',
    cancelLabel: 'ปิด',
  });
}

// The rest page's two doors (see vmxRestReturn in setView).
const REST_TOOLS = new Set(['pomodoro', 'offline-game']);

// Where a view opens: at the top, or where the app puts it back (returnScrollRef
// holds a saved place, or top null for a history step without one). A shared VetWiki
// link to a section (/wiki/com5/rabies#...) scrolls itself once the article has loaded.
// A place is gone back to by lib/entry-place.js, which waits for a page still loading.
function placeView(view, entry) {
  if (entry?.top > 0) { returnTo(entry.top); return; }
  stopReturn();
  if (entry?.top == null && (view === 'wiki' || view === 'knowledge') && window.location.hash.length > 1) return;
  try { window.scrollTo({ top: 0, behavior: 'instant' }); }
  catch { window.scrollTo(0, 0); }
}

// Mount inside the view's Suspense boundary: a cold chunk must finish before
// the browser can restore a long page's scroll position.
// The view is placed before its first frame is drawn. Placed a frame later, it
// first drew at the old page's offset and then jumped, and a scroll made in
// that frame was undone (a phone spec failed 4 runs in 8 on WebKit, 8 Dec 2026).
// Suspense runs layout effects again when a boundary shows its content again:
// once per view. A history step without a place is put at the top again a frame
// later: the browser puts an entry's own scroll back after popstate's handlers,
// over what they set.
function ViewEntry({ view, returnScrollRef }) {
  const placed = useRef(null);
  useLayoutEffect(() => {
    if (placed.current === view) return;
    placed.current = view;
    placeView(view, returnScrollRef.current?.view === view ? returnScrollRef.current : null);
  }, [view, returnScrollRef]);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const entry = returnScrollRef.current?.view === view ? returnScrollRef.current : null;
      returnScrollRef.current = null;
      if (entry && !(entry.top > 0)) placeView(view, entry);
    });
    return () => cancelAnimationFrame(id);
  }, [view, returnScrollRef]);
  return null;
}

// Leaving these, Home has something new to say at its top: the set left open, the score, the account.
const HOME_AFRESH = new Set(['exam', 'results', 'review', 'sr-session', 'auth', 'year-select', 'phase-select']);

// Views that hand a shelf document to the reader and get it back on exit.
const READER_ORIGINS = new Set(['topic-select', 'wrapup', 'knowledge', 'wiki']);

export default function App() {
  const { user, profile, setProfile, loading: authLoading } = useAuth();
  // The Chula sign-in wall: until it opens, the app below renders nothing.
  const wall = useChulaWall({ user, loading: authLoading });

  // The back-office door. The database decides who is an admin (is_admin());
  // this only says whether to draw the entry in the menu and palette.
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!user?.id || !hasSupabase) { setIsAdmin(false); return undefined; }
    checkIsAdmin().then((ok) => { if (alive) setIsAdmin(ok); }).catch(() => { if (alive) setIsAdmin(false); });
    return () => { alive = false; };
  }, [user?.id]);

  const [voiceOn, setVoiceOn] = useState(false);
  useEffect(() => {
    let alive = true;
    setVoiceOn(false);
    if (!user?.id || !(isAdmin || MOCHI_VOICE_FOR_ALL)) return undefined;
    import('./lib/mochi-voice.js').then((m) => m.voiceApi('status'))
      .then((r) => { if (alive) setVoiceOn(r.ok && r.body.enabled === true); })
      .catch(() => {});
    return () => { alive = false; };
  }, [user?.id, isAdmin]);

  // Phase 3 perf: QB lazy-load tracker. `qbReady` flips true on first
  // successful loadQB() resolution; we use it to (a) trigger a single
  // re-render across the tree so closures over QB pick up the freshly-
  // populated array, and (b) gate exam-start UI to await the load if
  // the user clicks before background-load finishes.
  const [qbReady, setQbReady] = useState(isQBLoaded());
  const [qbRevision, setQbRevision] = useState(0);
  // The QB lazy-load effects that key off `selectedYear` are declared
  // AFTER `selectedYear` (line ~415) so they don't trip TDZ on the
  // const before it's initialized. See "QB year-scoped loaders" below.

  // Share-link (`?qset=`) resolution effect. A shared set can contain
  // questions from a different year than the receiver currently selected,
  // so it must await the full registry rather than the current year scope.
  // Initial render shows a ViewFallback until this materializes the set.
  // Lives at App level so it fires regardless of which view is active.
  const sharedResolvedRef = useRef(false);
  // Round 2B 2026-05-18: sender score/name parsed from URL (`?sc=...&by=...`)
  // — Palm spec wants async challenge to surface a "📨 ผู้ส่งได้ X/Y ·
  // ดูว่าคุณได้เท่าไหร่" banner so the receiver knows what to beat.
  const [challengeSender, setChallengeSender] = useState(() => readSenderInfoFromLocation());
  useEffect(() => {
    // Behind the Chula wall a shared set waits for sign-in: started as a guest it
    // could not be submitted by the account that signs in.
    if (sharedResolvedRef.current || authLoading || wall.state !== 'open') return;
    let cancelled = false;
    let hasSharedSet = false;
    try {
      const params = new URLSearchParams(window.location.search);
      hasSharedSet = Boolean(params.get('qset'));
    } catch {}
    if (!hasSharedSet) return;

    const resolveSharedSet = async () => {
      try {
        await loadQB();
        if (cancelled) return;
        setQbReady(true);
        setQbRevision((revision) => revision + 1);
      const shared = readShareUrlFromLocation();
        if (shared.length === 0) {
          sharedResolvedRef.current = true;
          // A link that decodes to nothing (or only to questions the sender
          // wrote, which never travel) used to land here in silence.
          alertDialog('ลิงก์นี้ไม่มีข้อที่เปิดได้ในคลัง');
          setView('home');
          setChallengeSender(null);
          return;
        }
      const map = new Map();
      for (const q of QB) if (isQuestionDeliverable(q)) map.set(q.subject + ':' + q.id, q);
      const matched = shared
        .map((k) => map.get(k.subject + ':' + k.id))
        .filter(Boolean);
      sharedResolvedRef.current = true;
      // The page came back with the link still in its address: a reload, or a phone that let the page go while
      // the camera was open. The set goes on where it was, with its answers.
      if (matched.length > 0 && parkedSameSet(readOwnedExam(window.localStorage, user?.id ?? null), matched)
        && (await resumePendingExam('exam')) === 'resumed') return;
      if (cancelled) return;
      if (matched.length > 0) {
        setMode('quick');
        session.startNewSession(matched, timeForQuestion(matched[0], timePerQ), {
          sessionBudget: false, scope: { year: selectedYear, phase: null },
        });
        setSessionPastOnly(false);
        setView('exam');
      } else {
        // URL referenced Q IDs that no longer exist — drop to home
        // gracefully instead of leaving the user staring at empty exam,
        // and say why, instead of a Home screen with no message.
        alertDialog('ลิงก์นี้ไม่มีข้อที่เปิดได้ในคลัง');
        setView('home');
        setChallengeSender(null);
      }
      } catch {
        if (cancelled) return;
        sharedResolvedRef.current = true;
        setView('home');
        setChallengeSender(null);
      }
    };
    resolveSharedSet();
    return () => { cancelled = true; };
    // setView/session setters are initialized later in the component but are
    // read only after this effect runs, once the full render has completed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?.id, wall.state]);

  // Realtime presence — mounted at App level so the WebSocket survives
  // every view navigation. (Was in HomeView previously, which caused
  // users to drop out of the count whenever they clicked into a topic /
  // exam, and to lose the indicator since it only rendered on home.)
  const { count: onlineCount, status: onlineStatus } = useOnlineCount();

  // navigator.onLine — separate from realtime presence count above.
  // online: false ⇒ banner suggests the offline game ✦ justChanged
  // ⇒ flash a transient "back online" toast for ~3.5s.
  const { online: networkOnline, justChanged: networkJustChanged } = useOnlineStatus();

  // Detect password-reset deep link on first render so the very first
  // view is AuthView (which then enters mode='update-password' from the
  // same query param). Without this, clicking the email link drops the
  // user on the home page and the recovery form is never shown.
  //
  // Year-select front-door (since 2026-05-08 6-year scaffold): if the
  // user has never picked a year (no `vmx-selected-year` in localStorage),
  // show YearSelectView first instead of dropping them on Y4 by default.
  // Returning users with a remembered pick land directly on HomeView for
  // their year. The pick is read SYNCHRONOUSLY here (not via the hook)
  // because useLocalStorage's useEffect hydrates the key on first mount,
  // which would erase the "absent" signal.
  // A failed Notes chunk must reload before native ESM will retry it. Consume
  // the one-shot destination saved by NotesView so that reload resumes the
  // exact subject instead of silently dropping the student on Home.
  const notesRetryTarget = typeof window !== 'undefined' ? readNoteRetryTarget() || noteAsked(window.location.search) : null;
  // A page without an address, reloaded in place (lib/set-entry.js).
  const [reloaded] = useState(pageOnReload);
  const initialView = (() => {
    if (typeof window === 'undefined') return 'home';
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('auth') === 'reset') return 'auth';
      // An email link that has expired or been opened twice comes back as
      // error=/error_description= in the hash (or query). AuthView already
      // parses exactly that and says so in Thai — but it only got the chance
      // when it happened to be mounted, and nothing routed here on an error,
      // so the usual outcome was an ordinary signed-out page that explained
      // nothing. The student cannot tell a dead link from a broken app.
      if (/[#?&]error(_code)?=/.test(window.location.hash + window.location.search)) return 'auth';
      if (notesRetryTarget) return 'notes';
      // VetWiki owns a real path namespace so its articles are shareable and
      // citable (/wiki, /wiki/<subject>/<topic>[#section]). vercel.json
      // rewrites /wiki/* to the SPA; see src/lib/vetwiki/url.js.
      if (parseWikiPath(window.location.pathname).isWiki) return 'knowledge';
      // Deliberate/shareable entry to the marketing landing, e.g. from a
      // footer link or an external share. Bypasses the first-time-only
      // gate so it works for returning visitors too.
      if (params.get('view') === 'landing') return 'landing';
      // Shareable quiz link — only jump to exam if the URL parameter
      // resolves to at least one valid Q in QB. Otherwise the user
      // would land on an instant 0/0 results screen (timer effect
      // auto-fires finishExam on length-0 questions). Falling back to
      // 'home' shows them the normal UI; the ?qset= param is harmless
      // dangling text in the URL bar.
      if (params.get('qset')) {
        const shared = readShareUrlFromLocation();
        // Phase 3: QB is lazy, so we can't synchronously validate that
        // any of the shared Q IDs still exist at this point. Trust the
        // URL has at least one ID — the in-flight effect below will
        // await loadQB() then either materialize the questions OR
        // bail to home if none resolve.
        if (shared.length > 0) return 'exam';
      }
      // VetMock Practical Imaging Lab owns the lightweight, shareable #lab
      // route. It is deliberately independent from the full Pro workstation.
      if (window.location.hash === '#lab') return 'lab';
      // Stable, self-contained app views use readable /app/* paths. Stateful
      // exam/config/topic flows remain history-only because a URL cannot
      // safely reconstruct their in-memory question set.
      // A year-scoped destination reached before the visitor ever picked a
      // year has to ask first. Without this, every canonical /app/* link the
      // app itself puts in the URL bar — and every one a student pastes into
      // the year group chat — walked straight past the picker, and Home then
      // announced "พร้อมฝึกสำหรับ ปี 5" to someone who never said so, with
      // every count, subject card and practice pool silently scoped to 5.
      // Year-agnostic surfaces (library, videos, wiki, faculty) stay open.
      const routedView = viewForAppPath(window.location.pathname);
      if (routedView) {
        const door = frontDoorFor(routedView, {
          storedYearRaw: window.localStorage.getItem('vmx-selected-year'),
          seenLanding: window.localStorage.getItem('vmx-seen-landing'),
        });
        // The page the link named opens after the year (and phase) pick.
        if (door) rememberFrontDoorReturn(routedView);
        return door || routedView;
      }
      if (isAppPath(window.location.pathname)) {
        return frontDoorFor('home', {
          storedYearRaw: window.localStorage.getItem('vmx-selected-year'),
          seenLanding: window.localStorage.getItem('vmx-seen-landing'),
        }) || 'home';
      }
    } catch {}
    try {
      // Parse the stored value — `null` is a valid serialized state
      // meaning "user hasn't picked yet". `getItem` only returns raw
      // null when the key is absent, so distinguish via JSON.parse.
      const raw = window.localStorage.getItem('vmx-selected-year');
      const parsed = raw === null ? null : JSON.parse(raw);
      if (parsed === null) {
        // Brand-new visitor who hasn't picked a year yet → show the
        // marketing landing (signed-out front door) the first time only.
        // Once they enter the app we set 'vmx-seen-landing' so returning
        // visitors go straight to year-select (no landing regression).
        const seenLanding = window.localStorage.getItem('vmx-seen-landing');
        if (!seenLanding) return 'landing';
        return 'year-select';
      }
    } catch {}
    return reloaded?.view || 'home';
  })();

  // Remove only after the initial render has consumed it. React StrictMode
  // deliberately renders twice in development; removing during render would
  // make the second pass lose the destination and fall back to Home.
  useEffect(() => {
    if (notesRetryTarget) clearNoteRetryTarget();
    dropNoteAsked();
    // Initial navigation seed only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [view, setViewRaw] = useState(initialView);
  const [srSessionActive, setSrSessionActive] = useState(false);
  const designLocked = view === 'exam' || (view === 'sr-session' && srSessionActive);
  useLayoutEffect(() => followDesignStorage(designLocked), [designLocked]);
  const [topicSection, setTopicSection] = useState('topics');
  useEffect(() => { window.dispatchEvent(new Event('vmx-view-change')); }, [view]);
  const viewRef = useRef(initialView);
  // Bumped by every popstate that lands, so a render reads the history entry
  // it now stands on (the rest page's back control is labelled from it) even
  // when the view itself did not change.
  const [, setHistoryTick] = useState(0);
  // Set while a back control's history.back() is on its way: a second tap
  // before it lands took a second step, out of VetMock (Chromium, 0 ms
  // double click). Cleared when any traversal lands.
  const restLeavingRef = useRef(false);
  // Puts back what an entry's page showed (lib/set-entry.js); written below, where its states are.
  const openSetRef = useRef(null);
  const freshFinishRef = useRef(null);
  const openedSet = initialView === reloaded?.view ? reloaded.set : null;
  const [mode, setMode] = useState(openedSet?.mode || 'quick');
  // Seed from /wiki/<subject>/<topic> so a shared article link opens directly
  // on that article instead of the wiki index.
  const _wikiEntry = typeof window !== 'undefined' ? parseWikiPath(window.location.pathname) : { subject: null, topic: null };
  const [subject, setSubject] = useState(_wikiEntry.subject || notesRetryTarget?.subject || openedSet?.subject || 'all');
  const [topic, setTopic] = useState(_wikiEntry.topic || notesRetryTarget?.topic || openedSet?.topic || null);
  const notesReturnRef = useRef(notesReturnFrom(typeof window === 'undefined' ? null : window.history?.state));
  // A reload (a phone drops a tab it needs the memory of) opens where the entry was left.
  const [openedAt] = useState(() => { const top = keptTop(initialView); return top ? { view: initialView, top } : null; });
  const returnScrollRef = useRef(openedAt);
  // Videos may be opened either globally (show every subject) or from a
  // subject page (start scoped to that subject). Keep this navigation
  // context separate from the last exam subject so global Videos never
  // inherits a stale filter.
  const [videoSubject, setVideoSubject] = useState(null);
  // The wrap-up page's subject and display name (exam-wrapups.js). Set by
  // the topic screen's card or Home's strip right before the view opens.
  const [wrapup, setWrapup] = useState({ subject: openedSet?.subject || null, name: openedSet?.wrapName || '' });
  const [practiceMode, setPracticeModeRaw] = useState(openedSet?.practiceMode || 'all');
  // Choosing a curated pool (bookmarks / weak / wrong) is a whole-library
  // intent, and those pools ignore the subject filter entirely. But a subject
  // left over from an earlier session made normalizePracticeMode strip the
  // mode straight back to 'all' — so pressing "ข้อที่บันทึกไว้" in the header,
  // "ทำข้อที่อ่อน" on the dashboard, or a pinned question on the pinboard
  // quietly served an ordinary practice set instead. Clearing the subject here
  // keeps the more recent, more specific signal (the button the student just
  // pressed) without weakening the guard that rule exists for.
  const setPracticeMode = useCallback((mode) => {
    setPracticeModeRaw(mode);
    if (USER_CURATED_MODES.has(mode)) setSubject('all');
  }, []);
  const [activeGroup, setActiveGroup] = useState(null);
  // selectedYear persists in localStorage. Fallback `null` means "user
  // hasn't picked yet" — the year-select front door above keys off this.
  // useLocalStorage will write `null` back on first mount (which serializes
  // as the string 'null'); the IIFE above parses that correctly so user
  // keeps seeing year-select until they actively pick a year.
  const [selectedYearStored, setSelectedYear] = useLocalStorage('vmx-selected-year', null);
  // Components expect a number — fall back to CURRENT_YEAR when null so
  // HomeView/etc. don't crash if the user somehow lands there pre-pick.
  const selectedYear = selectedYearStored ?? CURRENT_YEAR;

  // ── QB year-scoped loading ─────────────────────────────────────
  // CRITICAL: the loading effect below MUST live AFTER `selectedYear` is
  // declared (above): it once sat up near `qbReady` and caused a production
  // TDZ ("Cannot access 'P' before initialization" at <App>) because its
  // dep array was evaluated at render BEFORE the const existed. Build hash
  // `index-CXPDEjJ3.js` reproduced this and left the whole site blank.
  // Only the selected year's banks load (Palm audit 2026-05-20), plus the
  // cross-year ones; the first-run year picker uses precomputed counts and
  // downloads nothing until a year is chosen. The boot load and the year
  // switch were two more effects calling the same load; banksToEnsure now
  // does both, with retries, so one caller asks for each year.

  // Another year's course, opened from the search or a link (a year-5 student
  // reviewing COM V): App holds only the selected year's banks, so its topic
  // and config screens offered a set of none. Opening it loads its own year's
  // banks; the revision bump recounts the screens that read the bank.
  const openCourseYear = subject && subject !== 'all' ? yearForSubject(subject) : null;
  // isQBYearLoaded also answers yes after a full load (bookmarks, wrong
  // answers, SR's ทุกปี, a share link), which holds every year already.
  const courseYearMissing = (view === 'topic-select' || view === 'config')
    && openCourseYear != null && Number(openCourseYear) !== Number(selectedYear)
    && !isQBYearLoaded(openCourseYear);
  // Every completed load, from any caller, bumps the revision that
  // allQuestions and the config pool recount from (see onQBMerged).
  // A merge also means the bank is ready: a boot load that failed and was
  // retried here never reached the boot effect's setQbReady.
  useEffect(() => onQBMerged(() => {
    setQbReady(true);
    setQbRevision((revision) => revision + 1);
  }), []);
  // The banks the screens need: the selected year's, and an open course's
  // own year. Tried even offline (an installed app's worker cache, or the
  // browser's, often holds the chunks). A failed load is tried again: when the
  // network returns if the browser is offline, otherwise after 5, 15 and 45 s.
  // A boot load that failed was never retried, so its counts stayed checking
  // until Start (5.144.4 review). importBank in data/questions.js makes a retry
  // work in Chromium, which keeps a failed import failed.
  const banksToEnsure = [];
  if (selectedYearStored != null && !isQBYearLoaded(selectedYear)) banksToEnsure.push(selectedYear);
  if (courseYearMissing) banksToEnsure.push(openCourseYear);
  const ensureKey = banksToEnsure.join(',');
  const [bankAttempt, setBankAttempt] = useState(0);
  // Every count on a first page comes from the bank's outline (lib/bank-outline.js), so the banks wait for a quiet
  // moment instead of taking the network and the processor from the page that is being drawn. The two screens
  // that open a set ask at once; a round started sooner loads its own.
  const bankNow = view === 'topic-select' || view === 'config';
  // Asked for here, beside the page's own code: Home, the review page and the progress page read it when they come.
  useEffect(() => { if (selectedYearStored != null) loadOutline(selectedYear).catch(() => {}); }, [selectedYearStored, selectedYear]);
  const bankRetryRef = useRef({ key: '', count: 0 });
  useEffect(() => {
    // Nothing to load: the next need starts with a fresh set of retries (the
    // budget used to survive leaving the screen, so a course reopened after
    // failing got one attempt and no timed retries).
    if (!ensureKey) { bankRetryRef.current = { key: '', count: 0 }; return undefined; }
    if (bankRetryRef.current.key !== ensureKey) bankRetryRef.current = { key: ensureKey, count: 0 };
    let alive = true;
    let timer = null;
    const retry = () => { if (alive) setBankAttempt((attempt) => attempt + 1); };
    const load = () => Promise.all(ensureKey.split(',').map((year) => loadQBForYear(Number(year)))).catch(() => {
      if (!alive) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        window.addEventListener('online', retry, { once: true });
        return;
      }
      const wait = [5000, 15000, 45000][bankRetryRef.current.count++];
      if (wait) timer = setTimeout(retry, wait);
    });
    if (bankNow || bankAttempt) load();
    else timer = setTimeout(() => { if (alive) (window.requestIdleCallback || ((fn) => fn()))(() => { if (alive) load(); }, { timeout: 1500 }); }, 900);
    return () => { alive = false; clearTimeout(timer); window.removeEventListener('online', retry); };
  }, [ensureKey, bankAttempt, bankNow]);

  // Every year's banks, for a screen that offers them all (SR's 'ทุกปี').
  // A cold visit loads only the selected year, so without this that chip
  // showed this year plus the cross-year banks and nothing more. The revision
  // bump is what Home's due badge and SR both recount from. Rejects on a
  // failed load so the caller can offer a retry.
  const loadAllYears = useCallback(() => loadQB().then(() => {
    setQbReady(true);
    setQbRevision((revision) => revision + 1);
  }), []);

  // selectedPhase: '1-mid' | '1-final' | '2-mid' | '2-final' | null.
  // null means "no phase scoping" — show all subjects across both
  // semesters of the year (used as fallback for Y6 which is block-based).
  // phaseState keeps the student's explicit filter and the timetable's
  // recommendation separate. All study screens receive the effective scope.
  // phaseStatus says why, for the lines that tell the student.
  const [selectedPhase, setSelectedPhase, phaseStatus] = useSelectedPhase(selectedYear);
  // The paper whose wrap-up, lecturer set and panic card the pages show: the
  // paper narrowed to, else the kept pick when nothing can be narrowed.
  const paperPhase = contentPhase(phaseStatus);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [openInstructor, setOpenInstructor] = useState(null);
  // Voice-settings modal — triggered from CommandPalette "Voice Settings"
  // or anywhere else that wants to expose the TTS pace/pause/speed sliders.
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);
  // Sketchpad open state — opens the ImageAnnotator in 'sketch' mode
  // (blank canvas), from the header's tools or the search box.
  const [sketchOpen, setSketchOpen] = useState(false);
  // Linear-style keyboard shortcut sheet — opened by pressing '?' while
  // in exam or review. Closed by Esc / overlay click. State lives here
  // so the global keydown handler can trigger it from any view-scope.
  const [shortcutSheetOpen, setShortcutSheetOpen] = useState(false);
  // First-time tour (7 steps). State lives at App level so ANY view can
  // open it — previously it was trapped inside HomeView and reachable
  // only via a first-visit banner that disappears after one exam attempt,
  // locking mid-term newcomers out of the tour forever. Return-focus ref
  // keeps the e2e focus-restoration contract with whichever button opened it.
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const tourReturnRef = useRef(null);
  const openTour = useCallback((launcherEl) => {
    if (launcherEl instanceof HTMLElement) tourReturnRef.current = launcherEl;
    setTourStep(0);
    setTourOpen(true);
  }, []);
  // A usage hint's "ดูวิธีใช้เรื่องนี้ทั้งหมด" opens the guide at its goal
  // (lib/guide-progress.js). The attribute tells hints someone is listening,
  // so the link never renders as a control that does nothing.
  useEffect(() => {
    const onOpenGuide = (event) => openTour(event?.detail?.launcher);
    window.addEventListener('vmx-open-guide', onOpenGuide);
    document.documentElement.setAttribute('data-vmx-guide', 'ready');
    return () => {
      window.removeEventListener('vmx-open-guide', onOpenGuide);
      document.documentElement.removeAttribute('data-vmx-guide');
    };
  }, [openTour]);
  // NOT memoized on purpose. startExam is rebuilt every render (it closes over
  // session, selectedYear, selectedPhase), so an empty-dep useCallback pinned
  // this to the FIRST render's copy — whose session.startNewSession was built
  // while user was still null, because auth resolves asynchronously. It stamped
  // sessionOwner=null onto the set, and finishExam then refused to submit it
  // for every signed-in student. A fresh closure per render is what every other
  // caller of startExam already gets.
  const finishTourStart = () => {
    setTourOpen(false);
    setTourStep(0);
    // Mirror HomeView's "ฝึก 1 ข้อด่วน": a single random untimed question from
    // the whole pool — the lowest-friction first touch with the product.
    startExam({
      mode: 'quick',
      practiceMode: 'all',
      subject: 'all',
      topic: null,
      questionCategory: 'all',
      numQuestions: 1,
      useTimer: false,
    });
  };
  // Update installation belongs to app-lifecycle.js. Navigation and hiding
  // a tab never replace this document: every view may hold unsaved work.

  // SR-card graded — listen defensively at App level so XP/quest credit
  // applies no matter which surface dispatches it (SRSessionView today,
  // maybe DashboardView "quick grade" later). Idempotency: each emit is
  // one grade, so the dispatcher controls dedup. We just translate the
  // event into the existing XP + quest event vocabulary.
  //
  // Event detail shape: { quality: 0..3 } (matches sm2.js grade scale).
  useEffect(() => {
    const handler = (e) => {
      try {
        const quality = Number(e?.detail?.quality);
        const safeQ = Number.isFinite(quality) ? Math.max(0, Math.min(3, quality)) : 0;
        // Grading a card is the work, whatever the answer. "Again" used to be
        // dropped before the quest event, so a "ทบทวน N การ์ด" quest ignored
        // every card the student honestly admitted they had forgotten — the
        // reviews that matter most. Credit the review; keep XP behind the
        // guard so the reward still tracks recall rather than clicking.
        // Farming is blocked upstream: relearn copies do not dispatch, and the
        // same index cannot be graded twice.
        recordQuestEvent('sr-graded', { quality: safeQ });
        if (safeQ < 1) return; // "Again" (0) — no XP
        awardXp(XP_AWARDS.srGrade, 'sr');
      } catch {}
    };
    window.addEventListener('vmx-sr-card-graded', handler);
    return () => window.removeEventListener('vmx-sr-card-graded', handler);
  }, []);

  // Study buddies hook is called LATER in the component body, after
  // `questions` + `currentIdx` state are declared, so the qKey can read
  // them without a temporal-dead-zone error. See the actual call site
  // tagged with "// — Study buddies". Hooks may be called in any order
  // as long as it's consistent across renders.

  // Wrap navigation in View Transitions and mirror it into browser history.
  // Leaving an active exam replaces its history entry, so Back cannot revive
  // a stale/completed session; browser Back while still in an exam asks first.
  const setView = useCallback((next, navigationState = null) => {
    if (!next) return;
    examStartRequestRef.current = null;
    if (next === viewRef.current) {
      // A palette result can carry a new subject/query even when its
      // destination is already open. Deliver it without remounting the view,
      // dropping drafts, or adding a duplicate browser Back step.
      window.dispatchEvent(new CustomEvent('vmx-view-intent', { detail: { view: next, navigationState } }));
      return;
    }
    const previous = viewRef.current;
    keepPlace();
    const opener = navigationState?.back ? window.history.state?.vmxBack : null;
    const back = opener?.view === next ? opener : null;
    if (next === 'notes') {
      // Wiki loads its article body separately, so return to the heading;
      // checklist and calendar can restore the exact saved list position.
      notesReturnRef.current = notesReturnFrom({ vmxNotesReturn: previous,
        vmxNotesScroll: previous === 'knowledge' ? 0 : window.scrollY, vmxNotesPath: window.location.pathname });
    }
    if (next === 'topic-select' && previous !== 'notes') setTopicSection('topics');
    // Every navigation passes through here whatever opened it — a sidebar
    // row, the palette, a card on Home — so this is the one place the
    // sidebar's ranking can learn from without each caller remembering to.
    recordViewOpen(next);
    const enteringLab = next === 'lab';
    const nextVideoSubject = next === 'videos'
      ? navigationState?.subject || null
      : null;
    setVideoSubject(nextVideoSubject);
    if (typeof window !== 'undefined') {
      try {
        const state = {
          ...(window.history.state || {}),
          vmxView: next,
          vmxVideoSubject: nextVideoSubject,
          vmxNotesReturn: next === 'notes' ? notesReturnRef.current.view : null,
          vmxNotesScroll: next === 'notes' ? notesReturnRef.current.top : null,
          vmxNotesPath: next === 'notes' ? notesReturnRef.current.path : null,
          // The timer and the game are the rest page's doors: an entry opened
          // from it returns there (5.144.5 review: their back went Home).
          // Always written, since the state above spreads the previous entry.
          vmxRestReturn: REST_TOOLS.has(next) && previous === 'mochi' ? true : null,
          // The case sheet's marker belongs to the sheet's own entry (lib/case-entry.js), never to a page after it.
          vmxCaseSheet: null,
          // So do the place on the page (lib/entry-place.js) and what was opened there (hooks/useEntryState.js).
          vmxKey: null,
          vmxOpen: back?.open || null,
          // And what a page without an address shows, which that page writes itself (lib/set-entry.js).
          vmxSet: null,
          // The page this one was opened from, as it was left: its own back control returns there, as Back does.
          vmxBack: { view: previous, top: Math.round(window.scrollY), open: window.history.state?.vmxOpen || null },
        };
        // Wiki, Practical, and stable app destinations own canonical URLs.
        // Stateful flows return to root so refresh never reconstructs a
        // partial exam/config session from an unrelated previous route.
        const leavingWiki = next !== 'knowledge'
          && parseWikiPath(window.location.pathname).isWiki;
        const leavingLab = next !== 'lab' && window.location.hash === '#lab';
        const leavingAppPath = !appPathForView(next) && isAppPath(window.location.pathname);
        const appPath = appPathForView(next);
        // Some lazy views own a real, shareable URL. Push that URL in the
        // same event as the view state so slow chunk downloads never leave
        // the address bar pointing at the previous screen.
        const url = enteringLab
          ? '/#lab'
          : navigationState?.path
            || (next === 'knowledge' ? '/wiki' : '')
            || appPath
            || ((leavingWiki || leavingLab || leavingAppPath) ? '/' : '');
        // Assigning #lab manually already created a history entry. Stamp the
        // view state onto it rather than creating a duplicate Back step.
        const labHashAlreadyCreated = enteringLab && window.location.hash === '#lab';
        // LabView's own Back control removes the hash first. Replace that
        // just-cleaned entry so one Back click does not create two Home rows.
        const labHashAlreadyRemoved = previous === 'lab'
          && !enteringLab
          && window.location.hash !== '#lab';
        // A redirect (the year gate below) stands in for the entry it leaves.
        enterPage(state, url || undefined,
          previous === 'exam' || labHashAlreadyCreated || labHashAlreadyRemoved || Boolean(navigationState?.replace));
      } catch {}
    }
    viewRef.current = next;
    returnScrollRef.current = back ? { view: next, top: back.top } : null;
    withTransition(() => setViewRaw(next));
  }, []);

  // The class year and the exam period. The new design changes both in one sheet over the page it is opened
  // from (components/ScopeSheet.jsx); the classic one keeps a page for each, named by the caller, with the
  // screen its pick comes back to when that is not Home.
  const scope = useBackCloses();
  const showScope = scope.show;
  const openScope = useCallback((page, returnTo) => {
    if (readDesign() === 'glass') { showScope(); return; }
    rememberPhaseReturn(returnTo);
    setView(page);
  }, [setView, showScope]);
  const warmScope = useCallback(() => { loadScopeSheet().catch(() => {}); }, []);

  const returnFromNotes = () => {
    const origin = notesReturnRef.current;
    if (NOTES_RETURN_LABELS.has(origin.view) && window.history.state?.vmxView === 'notes') {
      window.history.back();
    } else setView('topic-select');
  };

  useEffect(() => {
    viewRef.current = view;
    // Focus belongs to navigation, not a later chunk download: a palette
    // that is still downloading must retain its original return target.
    const id = requestAnimationFrame(() => {
      if (document.querySelector('[data-vmx-modal="true"]')) return;
      const main = document.getElementById('main');
      // This frame can come late (a slow phone, a heavy first render), after the student has
      // already tapped a field of the new page. Everything inside main is new with the view, so
      // focus that is already in there was put there on this page and stays where it is.
      const active = document.activeElement;
      if (main && active && active !== main && main.contains(active)) return;
      try { main?.focus({ preventScroll: true }); }
      catch { main?.focus(); }
    });
    return () => cancelAnimationFrame(id);
  }, [view]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.history.replaceState(
        { ...(window.history.state || {}), vmxView: viewRef.current },
        '',
      );
    } catch {}
    const onPopState = (event) => {
      freshFinishRef.current = null;
      examStartRequestRef.current = null;
      restLeavingRef.current = false;
      // The restored URL names the article, not just the view. Reading only
      // `isWiki` to pick 'knowledge' threw the subject and topic away, so Back
      // out of an article landed on the index instead of the article — the page
      // the student had actually been reading.
      const wiki = parseWikiPath(window.location.pathname);
      const next = event.state?.vmxView
        || viewForAppPath(window.location.pathname)
        || (wiki.isWiki ? 'knowledge' : null)
        || (window.location.hash === '#lab' ? 'lab' : 'home');
      if (viewRef.current === 'notes' && next === notesReturnRef.current.view
        && window.location.pathname === notesReturnRef.current.path) {
        returnScrollRef.current = { view: next, top: keptTop(next) ?? notesReturnRef.current.top };
      } else if (next !== viewRef.current) {
        // Where the entry was left (lib/entry-place.js). Without a place ViewEntry
        // puts the view at the top again a frame later, over the entry's own
        // scroll that the browser puts back after this handler.
        returnScrollRef.current = { view: next, top: keptTop(next) };
      } else if (next === 'knowledge') {
        // VetWiki's index and its articles are steps inside one view, so no ViewEntry places them. The other
        // step inside a view is the case sheet over a question, which puts its own page where it belongs.
        const top = keptTop(next);
        if (top) requestAnimationFrame(() => returnTo(top));
      }
      if (next === 'notes') {
        notesReturnRef.current = notesReturnFrom(event.state);
        if (typeof event.state?.vmxNotesSubject === 'string') {
          setSubject(event.state.vmxNotesSubject);
          setTopic(typeof event.state.vmxNotesTopic === 'string' ? event.state.vmxNotesTopic : null);
        }
      }
      // Wiki paths only: `subject` doubles as the exam scope, so writing it on
      // every popstate would silently re-scope the practice flow.
      if (wiki.isWiki && wiki.subject && wiki.topic) {
        setSubject(wiki.subject);
        setTopic(wiki.topic);
      }
      const nextVideoSubject = next === 'videos'
        ? event.state?.vmxVideoSubject || null
        : null;
      if (next === 'topic-select' && viewRef.current !== 'notes') setTopicSection('topics');
      // An exam entry whose set is gone (finished, or cleared by Home) has
      // nothing to show: drawn as it was, it was a loading screen with no end
      // and no navigation, since the exam hides the bars.
      // So has the entry of a paper already handed in: the results can stand one entry past it (they replace
      // the case sheet's entry when the paper ended under the sheet), and drawn live again it took answers and
      // wrote the paper back as not submitted.
      if (next === 'exam' && viewRef.current !== 'exam'
        && (!sessionRef.current?.questions?.length || finishingRef.current || completedAtRef.current != null)) {
        try { window.history.replaceState({ ...(window.history.state || {}), vmxView: 'home' }, '', '/'); } catch {}
        viewRef.current = 'home';
        returnScrollRef.current = { view: 'home', top: null };
        withTransition(() => setViewRaw('home'));
        return;
      }
      const set = setIn(event.state, next);
      if (viewRef.current === 'exam' && next !== 'exam') {
        // The app's own dialog is async, and popstate can't be un-fired, so
        // put the exam entry back straight away and only navigate once they
        // say yes. Staying put then needs no further history work. What was
        // opened on the page behind (vmxOpen) stays in it: that page is drawn
        // while this entry is still the current one, and reads it here.
        try {
          window.history.pushState(
            { ...(window.history.state || {}), vmxView: 'exam', vmxKey: null, vmxSet: null },
            '',
          );
        } catch {}
        // The X button's dialog, word for word (lib/exit-set.js).
        confirmDialog({
          ...exitSetDialog({ questions: sessionRef.current?.questions, answers: sessionRef.current?.answers, timed: useTimerRef.current }),
          scope: 'exam',
        }).then((leave) => {
          if (!leave) return;
          // Park the set as it stands, as goHome does: the autosave is
          // throttled, and its savedAt is what a resumed clock counts from.
          if (!writeInflightRef.current?.()) return;
          setVideoSubject(nextVideoSubject);
          viewRef.current = next;
          withTransition(() => { openSetRef.current?.(set); setViewRaw(next); });
          // Drop the guard entry pushed above. Left in place it carried the
          // exam's state under this screen, so the next Back did nothing.
          try { window.history.back(); } catch {}
        });
        return;
      }
      setVideoSubject(nextVideoSubject);
      viewRef.current = next;
      withTransition(() => { openSetRef.current?.(set); setViewRaw(next); });
      setHistoryTick((n) => n + 1);
    };
    window.addEventListener('popstate', onPopState);
    const stopPlaces = watchPlaces(() => viewRef.current);
    const onPageShow = () => { restLeavingRef.current = false; };
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('popstate', onPopState);
      stopPlaces();
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  // Deep components (e.g. the per-question source panel) open the library
  // without prop-drilling setView through the exam tree — same event-bus
  // pattern the VetCalculator uses.
  useEffect(() => {
    // `detail` names another shelf, such as one tissue of the picture library.
    const onOpenLibrary = ({ detail }) => setView(detail?.view || 'library', detail?.path ? { path: detail.path } : undefined);
    window.addEventListener('vmx-open-library', onOpenLibrary);
    return () => window.removeEventListener('vmx-open-library', onOpenLibrary);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A glossary card's "ข้อที่เกี่ยวข้อง N ข้อ" hands up the ids it counted.
  // Without this listener the button dispatched into nothing: it looked
  // like a working control and did not move the app at all.
  //
  // Through a ref refreshed every render. The listener is registered once,
  // and a direct startExam here was the FIRST render's copy, built while auth
  // was still resolving: it stamped sessionOwner=null on the set, and a
  // signed-in student could answer every question and never submit it.
  const startExamRef = useRef(null);
  useEffect(() => {
    const onOpenRelated = (e) => {
      const ids = e?.detail?.ids;
      if (!Array.isArray(ids) || ids.length === 0) return;
      startExamRef.current?.({ onlyIds: ids, mode: 'quick', useTimer: false, practiceMode: 'all', subject: 'all', topic: null });
    };
    window.addEventListener('vmx:open-related-qs', onOpenRelated);
    return () => window.removeEventListener('vmx:open-related-qs', onOpenRelated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The student typed or followed an address that names no screen: Home opens,
  // and says why (read once, before the effect below repairs the address bar).
  const [unknownRoute, setUnknownRoute] = useState(() => {
    try { return typeof window !== 'undefined' && isUnknownAppPath(window.location.pathname); } catch { return false; }
  });
  useEffect(() => {
    // Any move off Home or its front doors ends the notice for good.
    if (unknownRoute && view !== 'home' && view !== 'landing' && view !== 'year-select') setUnknownRoute(false);
  }, [view, unknownRoute]);

  // One title per screen ("<ชื่อหน้า> | VetMock"), from the same labels the
  // menus use. Home restores the title index.html shipped; VetWiki and the
  // atlas own theirs (viewTitle returns null for them) and are left alone.
  // A cold load on a /wiki page ships that article's title, which is not
  // Home's, so only a non-wiki first title is kept as the base.
  const baseTitleRef = useRef(
    typeof document !== 'undefined' && !parseWikiPath(window.location.pathname).isWiki ? document.title : 'VetMock',
  );
  const titleSetRef = useRef(false);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    // Behind the Chula wall the gate is on screen, whatever view is stored.
    if (wall.state !== 'open' && !GATE_PUBLIC_VIEWS.has(view)) {
      document.title = 'เข้าสู่ระบบ | VetMock';
      titleSetRef.current = true;
      return;
    }
    const name = viewTitle(view);
    if (name) {
      document.title = `${name} | VetMock`;
      titleSetRef.current = true;
    } else if (view === 'home' || view === 'landing' || titleSetRef.current) {
      // Views that own their title (wiki, atlas) never get a stale one of ours.
      // KnowledgeView titles the index and each article itself.
      if (view !== 'atlas' && view !== 'knowledge' && view !== 'wiki') document.title = baseTitleRef.current;
      titleSetRef.current = false;
    }
  }, [view, wall.state]);

  // Unknown /app/* paths must not revive an unrelated stored screen. Repair
  // the address bar to Home once, while known app routes keep their URL.
  useEffect(() => {
    try {
      if (isAppPath(window.location.pathname) && !viewForAppPath(window.location.pathname)) {
        window.history.replaceState({ vmxView: 'home' }, '', '/');
      }
    } catch {}
  }, []);

  // Keep the Practical Lab's shareable hash and React view in lockstep.
  // Covers pasted hashes in an already-open tab and users who manually
  // remove #lab from the address bar.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHash = () => {
      examStartRequestRef.current = null;
      if (window.location.hash === '#lab') {
        setView('lab');
        return;
      }
      if (viewRef.current !== 'lab') return;
      const next = 'home';
      try {
        window.history.replaceState(
          { ...(window.history.state || {}), vmxView: next, vmxVideoSubject: null },
          '',
          window.location.pathname + window.location.search,
        );
      } catch {}
      setVideoSubject(null);
      viewRef.current = next;
      withTransition(() => setViewRaw(next));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [setView]);

  // The front door covers a visitor who ARRIVES on a year-scoped path. They
  // can also walk to one from a year-agnostic page (the shared library, a
  // VetWiki article): every BackBar's "กลับหน้าแรก" goes Home, and the bar and
  // the rail open ฝึกข้อสอบ, ทบทวน and ความคืบหน้า. Those pages read
  // `selectedYear`, which falls back to CURRENT_YEAR, so without this they
  // announced a year the visitor never chose, and the subject grid waited
  // forever for banks nobody had asked to load. The picker takes the page's
  // place in history, so Back from it returns to where the visitor was, and the
  // page they asked for opens after the picks (lib/phase-return.js). Picking a
  // year is the only way out, and YearSelectView always sets the year before
  // it navigates, so this cannot bounce a student in a loop. Every other page
  // ends a link's wait once the visitor is past the front door, and the set a
  // button parked for after the picks (goLanding, navMockExam) opens at Home
  // or not at all, so backing out of the picker does not start it later.
  useEffect(() => {
    const door = yearGateFor(view, selectedYearStored);
    if (!door) {
      settleFrontDoorReturn(view);
      if (view !== 'home' && !atFrontDoor(view)) landingIntentRef.current = null;
      return;
    }
    rememberFrontDoorReturn(view);
    setView(door, { replace: true });
  }, [view, selectedYearStored, setView]);

  // Once the page is idle, warm the views a student most likely opens next.
  // The list and its reasons are in src/app/lazy-views.js.
  useIdlePrefetch();

  // Keep the screen on while an exam is in progress (Web Wake Lock
  // API). Auto-releases when leaving exam view or component unmount.
  useWakeLock(view === 'exam');

  // The view, for code outside React that must keep off the exam screen (origin-move.js holds its
  // give-up notice while a session is on screen, as SyncStatusNotice is held on view 'exam').
  useEffect(() => {
    window.__vmxView = view;
    try { window.dispatchEvent(new CustomEvent('vmx-view', { detail: view })); } catch {
      // an old browser without CustomEvent
    }
  }, [view]);

  // Pre-warm the post-exam chunks (ResultsView + ReviewView) the
  // moment the exam starts. Reason: those views are lazy-loaded, so
  // their chunks (e.g. ResultsView-XXXXXXXX.js) are fetched only
  // when setView('results') runs. If we ship a deploy mid-exam,
  // Vercel atomically swaps to a new bundle and the OLD chunk hash
  // becomes a 404. The submit button would then strand the user on
  // a blank screen — exactly the regression Palm hit on 2026-05-08.
  // Importing here puts the chunk in the browser's module cache; if
  // a deploy happens later, the in-memory module survives even if
  // the URL stops resolving. Errors are swallowed because a network
  // hiccup at exam start shouldn't fail the exam itself — the
  // dynamic import inside Suspense will still try again at submit.
  useEffect(() => {
    if (view === 'exam') {
      import('./views/ResultsView.jsx').catch(() => {});
      import('./views/ReviewView.jsx').catch(() => {});
      // ReviewView lazy-loads two more chunks of its own, so warming only
      // ReviewView left the answer screen one 404 away from a deploy: the
      // student submits (Results is warm), opens the answers (Review is warm),
      // reaches a question carrying an image or taps the comments, and THAT
      // chunk is the one whose hash no longer exists. Same failure as 05-08,
      // one screen further in. A lazy import anywhere on the exam path has to
      // be warmed before the exam starts, and
      // tests/unit/exam-path-prewarm.test.mjs fails if a new one is added
      // without being added here.
      import('./components/ImageAnnotator.jsx').catch(() => {});
      import('./components/QComments.jsx').catch(() => {});
      import('./components/ReminderPicker.jsx').catch(() => {});
      import('./lib/share-card/score-card.js').catch(() => {});
      import('./components/ShareSetSheet.jsx').catch(() => {});
      import('./components/MissedAnswers.jsx').catch(() => {});
      // Review's read-aloud and its Anki button (loaded once the answers open, never on Home).
      import('./components/ReadAloudListen.jsx').catch(() => {});
      import('./components/AnkiButton.jsx').catch(() => {});
      // The 3D mascot viewer is the one exception: it carries all of three.js,
      // loads only on a tap and sits behind its own ErrorBoundary in Results.
      // Confetti is cosmetic, but its import is a bare .then() in ResultsView,
      // so a 404 there is an unhandled rejection on the score screen.
      import('./lib/confetti.js').catch(() => {});
      import('./components/christmas/ChristmasResultGreeting.jsx').catch(() => {});
    }
  }, [view]);

  // Exam config (read by startExam to assemble the pool + timer budget).
  // Moved ABOVE useExamSession hook 2026-05-27 because the hook reads
  // useTimer + timePerQ at construction time.
  const [numQuestions, setNumQuestions] = useState(openedSet?.numQuestions || 10);
  const [useTimer, setUseTimer] = useState(openedSet?.useTimer ?? true);
  // For the Back guard's exit dialog, which lives in a listener set up once.
  const useTimerRef = useRef(useTimer);
  useTimerRef.current = useTimer;
  const [timePerQ, setTimePerQ] = useState(openedSet?.timePerQ || 60);
  // 'all' (default) | 'mcq' (auto-graded only) | 'writing' (essay+short only)
  const [questionCategory, setQuestionCategory] = useState(openedSet?.questionCategory || 'all');
  // Practice-mode instant feedback: reveal ✓/✗ + q.explain right after
  // answering instead of waiting for submit. Exam mode ignores this.
  // Remembered across sessions since 5.126.2: the lecturer block offers the
  // same switch, and a student who chose "เฉลยหลังทำครบ" there expects the
  // next paper to open the same way.
  const [instantFeedback, setInstantFeedback] = useState(() => {
    try { return localStorage.getItem('vmx-instant-feedback') !== 'off'; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem('vmx-instant-feedback', instantFeedback ? 'on' : 'off'); } catch {}
  }, [instantFeedback]);

  // In-flight exam runtime — extracted to src/hooks/useExamSession.js
  // 2026-05-27. The hook owns: questions · currentIdx · answers ·
  // the deadline · examStartTime + the 5 navigation callbacks
  // (answerCurrent · nextQ · prevQ · jumpToQ · replayQuestions) + the
  // 2 timer effects (shadow-start + deadline watch). The seconds on screen
  // tick inside ExamClock, so App does not re-render once a second.
  // localStorage hydration of in-flight exam ('vmx-inflight-exam') also
  // lives in the hook.
  //
  // startExam / finishExam stay in App.jsx because they touch many
  // OTHER concerns (streak, XP, quests, Supabase save, year resolution).
  // They call session.startNewSession() / session.resetSession() etc.
  // instead of mutating raw setters.
  //
  // Circular dep: session's timer-tick must call finishExam on time-up.
  // Solved by stashing finishExam in a ref (declared below the hook
  // call, populated after finishExam is declared further down). The
  // hook only sees `() => finishExamRef.current?.()` as `onFinish`.
  const finishExamRef = useRef(null);
  // Re-entry latch: the timer-tick onFinish and a user submit on the last
  // question can race — this stops finishExam running twice (which would
  // double-append history + double-write the leaderboard). Reset when a new
  // exam starts or the user goes home.
  const finishingRef = useRef(false);
  const session = useExamSession({
    ownerId: user?.id ?? null,
    view, useTimer, timePerQ,
    instantFeedback,
    // Exam mode gets one clock for the paper; practice keeps a per-question
    // pace, which is the point of a drill.
    sessionBudget: mode === 'exam',
    onFinish: useCallback(() => finishExamRef.current?.(), []),
  });
  // `session` is a NEW object every render, and the callbacks on it are bound
  // to that render's ownerId. Anything memoised with an empty dep array that
  // reaches for `session` therefore holds the FIRST render's copy — built
  // while auth was still resolving and ownerId was null. Callers that go
  // through this ref get the current binding instead. See replayQuestions.
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const {
    questions, setQuestions,
    answers, setAnswers,
    currentIdx, setCurrentIdx,
    setTimeLeft, questionDeadline, timedOutIdx,
    examStartTime, setExamStartTime,
    sessionId: examSessionId, getQuestionTimes,
    currentQ, currentAnswer,
    answerCurrent, nextQ, prevQ, jumpToQ,
  } = session;
  // The current study filter may advance while a set is already open.
  const sessionYear = session.scope?.year ?? selectedYear;
  const sessionPhase = session.scope ? session.scope.phase : selectedPhase;
  // The hook primes deadlines even when the countdown is disabled.
  const paperActive = view === 'exam' && Boolean(currentQ) && (mode === 'exam' || useTimer);
  useLayoutEffect(() => {
    if (view !== 'results') freshFinishRef.current = null;
    if (paperActive || view === 'videos') stopUiSounds();
  }, [paperActive, view]);

  // Stateful result/review history entries cannot be reconstructed after
  // goHome intentionally clears the session. Browser Back used to revive an
  // empty 0/0 Results screen. Repair that stale entry in place instead.
  useEffect(() => {
    if ((view !== 'results' && view !== 'review') || questions.length > 0) return;
    try {
      window.history.replaceState(
        { ...(window.history.state || {}), vmxView: 'home' },
        '',
        '/',
      );
    } catch {}
    viewRef.current = 'home';
    withTransition(() => setViewRaw('home'));
  }, [view, questions.length]);

  // — Study buddies — Supabase Realtime presence for "who's online +
  // what subject + which Q they're on". Placed here (not at top of
  // component) because qKey depends on `questions` + `currentIdx`
  // which were declared just above. App only owns the channel: the
  // presence map lives in a store that the Home panel and ExamView's
  // "X buddies on this Q" chip read directly, so a classmate moving
  // between questions never re-renders App.
  const _qOnExam = (view === 'exam' || view === 'sr-session') ? questions[currentIdx] : null;
  useStudyBuddies({
    user,
    profile,
    subject: subject === 'all' ? null : subject,
    view,
    qKey: _qOnExam ? `${_qOnExam.subject}:${_qOnExam.id}` : null,
  });
  // Resume banner state — populated on boot if a stale in-flight exam
  // was detected. Lives in App so HomeView (and any future entry points)
  // can read + handle resume/dismiss without re-querying localStorage.
  const [pendingResume, setPendingResume] = useState(null);
  // The first-run identity sheet, once closed, stays closed for this page.
  const [identityClosed, setIdentityClosed] = useState(false);
  // The first-run step, once on screen, stays until it closes itself (IdentityStep.jsx).
  const [identityShown, setIdentityShown] = useState(null);
  // 'redo' for a round of the questions whose key the results page just
  // showed. It is review, not a run: no leaderboard row, no personal best.
  const [sessionKind, setSessionKind] = useState('normal');
  // Whether the set on screen was drawn from past papers only (the topic
  // screen's ข้อสอบเก่า switch or the config screen's ข้อที่ใช้ row). The
  // results page continues a set the way it was drawn, so its ทำอีก 5 ข้อ and
  // the next rung keep it; the in-flight record keeps it for a resumed set.
  const [sessionPastOnly, setSessionPastOnly] = useState(false);
  // Feedback prefill — populated when a contextual entry (e.g. scaffold
  // subject card) routes to feedback. FeedbackView reads it on mount,
  // then clears so a manual revisit isn't pre-stuffed with old context.
  const [feedbackPrefill, setFeedbackPrefill] = useState(null);

  // The student's pick ('light', 'dark' or 'system'); a new device follows the
  // phone, live, as index.html paints it first (lib/theme-pref.js).
  const [themePref, setThemePref] = useLocalStorage('vmx-theme', THEME_SYSTEM);
  const systemDark = useSystemDark();
  // A theme or language that arrived from another VetMock site shows for this visit only and
  // never touches the saved choice; a pick made here replaces it (lib/family/family.js).
  const [visit, setVisit] = useState(visitPrefs);
  const visitRef = useRef(visit);
  visitRef.current = visit;
  const theme = visit.theme || effectiveTheme(themePref, systemDark);
  // A function receives the theme on screen, so a toggle flips what the
  // student sees even while the setting is 'system'.
  const setTheme = useCallback((next) => withTransition(() => {
    const shown = visitRef.current.theme;
    if (shown) { dropVisit('theme'); setVisit((v) => ({ ...v, theme: null })); }
    setThemePref((prev) => (
      typeof next === 'function' ? next(shown || effectiveTheme(prev, systemPrefersDark())) : next
    ));
  }, true), [setThemePref]);
  // The language of the whole site, Thai by default: the audience is Thai veterinary students.
  // The landing page's EN/ไทย and the app's own switch (ThemePicker) set the same choice. The landing
  // page has its own dictionary; in the app the interface is translated on the page
  // (lib/ui-translate.js) and content keeps its own language. Cookie consent below gates the
  // optional analytics mount — 'ask' | 'all' | 'essential' | 'custom'.
  const [savedLandingLang, saveLandingLang] = useLocalStorage(UI_LANG_KEY, 'th');
  const landingLang = visit.lang || savedLandingLang;
  const setLandingLang = useCallback((l) => {
    if (visitRef.current.lang) { dropVisit('lang'); setVisit((v) => ({ ...v, lang: null })); }
    saveLandingLang(l);
  }, [saveLandingLang]);
  // main.jsx already showed the saved language before the first paint; a later switch cross-fades,
  // except on the landing page, which runs its own transition.
  const langShown = useRef(false);
  const langAsked = useRef(landingLang);
  langAsked.current = landingLang;
  useEffect(() => {
    const asked = landingLang;
    showInterfaceIn(asked, { animate: langShown.current && view !== 'landing' }).then((shown) => {
      // English could not be fetched (offline on a first visit): this visit shows Thai and the menu
      // says so. The saved choice stays, so the next visit, or pressing English again, tries again.
      if (shown !== asked && langAsked.current === asked) setVisit((v) => ({ ...v, lang: shown }));
    });
    langShown.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the view only decides the animation
  }, [landingLang]);
  const [consent, setConsent] = useLocalStorage('vmx-consent', 'ask');
  const [consentPrefs, setConsentPrefs] = useLocalStorage('vmx-consent-prefs', { analytics: true, personal: true });
  const analyticsAllowed = consent === 'all' || (consent === 'custom' && !!consentPrefs.analytics);
  const diagnosticView = useRef(view);
  diagnosticView.current = view;
  // Failure counts are not analytics: no identity, the message scrubbed, so
  // they run for every visitor (log, do not prompt). A failure nobody records
  // is one nobody fixes.
  useEffect(() => {
    if (IS_LOCAL_HOST) return;
    let active = true, stop;
    import('./lib/client-diagnostics.js').then(({ installClientDiagnostics }) => {
      if (active) stop = installClientDiagnostics({ getView: () => diagnosticView.current });
      // A catch with nothing in it on purpose: the module itself failed to
      // load, so nothing is left to report with.
    }).catch(() => {});
    return () => { active = false; stop?.(); };
  }, []);
  // Color palette — overlays on top of theme to recolor accent vars
  // (sage / gold). 'default' uses the original sage+gold; alternatives:
  // ocean / plum / cherry / mono / forest. Stored in localStorage so
  // preference is per-device.
  const [palette, setPalettePref] = useLocalStorage('vmx-palette', 'default');
  const setPalette = useCallback((next) => withTransition(() => setPalettePref(next), true), [setPalettePref]);
  // The light follows a mouse, so it loads when a mouse first moves: the first paint never waits on its script and
  // stylesheet (two of Home's first-visit requests, perf-budget.spec.js), and a visit that never moves one never fetches it.
  useEffect(() => {
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return undefined;
    const load = (event) => {
      if (event.pointerType !== 'mouse') return;
      window.removeEventListener('pointermove', load);
      import('./lib/motion/glass-light.js').catch(() => {});
    };
    window.addEventListener('pointermove', load, { passive: true });
    return () => window.removeEventListener('pointermove', load);
  }, []);
  const [seasonPref, setSeasonPref] = useLocalStorage(SEASON_STORAGE_KEY, SEASON_PREF_AUTO);
  const [seasonQuery] = useState(() => readSeasonQuery());
  const season = effectiveSeason(seasonPref, { queryOverride: seasonQuery });
  const [analyticsReady, setAnalyticsReady] = useState(false);
  useEffect(() => {
    if (!analyticsAllowed || analyticsReady || IS_LOCAL_HOST) return;
    let first, second, idle, timer;
    const enable = () => setAnalyticsReady(true);
    const queue = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idle = window.requestIdleCallback(enable, { timeout: 2000 });
      } else {
        timer = setTimeout(enable, 0);
      }
    };
    // Let the shell paint before downloading the consented analytics chunks.
    if (typeof requestAnimationFrame === 'function') {
      first = requestAnimationFrame(() => {
        second = requestAnimationFrame(queue);
      });
    } else {
      queue();
    }
    return () => {
      if (first !== undefined) cancelAnimationFrame(first);
      if (second !== undefined) cancelAnimationFrame(second);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      clearTimeout(timer);
    };
  }, [analyticsAllowed, analyticsReady]);
  const {
    data: {
      bookmarks,
      history,
      notes,
      srCards,
      customQuestions,
      streakData,
      readingChecklist,
      pendingExamResults,
    },
    set: {
      bookmarks: setBookmarks,
      history: setHistory,
      notes: setNotes,
      srCards: setSrCards,
      customQuestions: setCustomQuestions,
      streakData: setStreakData,
      readingChecklist: setReadingChecklist,
      pendingExamResults: setPendingExamResults,
    },
    sync: userDataSync,
    change: changeUserData,
  } = useUserDataSync(user?.id ?? null);
  // The account's own answers are on their way: an empty history is not "nothing yet" while this holds.
  const accountUnread = isAccountUnread(Boolean(user), userDataSync);
  const accountReading = Boolean(user) && !accountUnread && !userDataSync.lastSyncedAt && !userDataSync.recovery;
  const examResultSync = useExamResultOutbox(user?.id ?? null, pendingExamResults, setPendingExamResults);
  const [examSaveError, setExamSaveError] = useState(null);
  const [detailSaveError, setDetailSaveError] = useState(null);
  const [detailsSaved, setDetailsSaved] = useState(false);
  const eventContextRef = useRef(null);
  eventContextRef.current = { owner: user?.id ?? null, sessionId: examSessionId, studyScope: { year: selectedYear, phase: selectedPhase } };
  const finishedEntriesRef = useRef(null);
  const completedAtRef = useRef(null);
  const localSaveFailedRef = useRef(false);
  // protectUnsavedResult, reachable from the memoised replayQuestions callback.
  const unsavedGuardRef = useRef(async () => true);
  useEffect(() => {
    setExamSaveError(null);
    setDetailSaveError(null);
    setDetailsSaved(false);
    finishedEntriesRef.current = null;
    completedAtRef.current = session.completedAt;
    localSaveFailedRef.current = false;
  }, [examSessionId, session.completedAt]);
  useEffect(() => {
    const owner = user?.id;
    if (!owner) return undefined;
    const sync = async (pull = false) => {
      if (navigator.onLine !== false) (await import('./lib/study-event-sync.js')).syncStudyEvents(owner, { pull });
    };
    sync(true).catch(() => {});
    const retry = () => sync().catch(() => {});
    const timer = setInterval(retry, 30_000);
    window.addEventListener('online', retry);
    return () => { clearInterval(timer); window.removeEventListener('online', retry); };
  }, [user?.id]);


  const priorExamOwnerRef = useRef(user?.id ?? null);
  useEffect(() => {
    const owner = user?.id ?? null;
    if (authLoading) return;
    if (priorExamOwnerRef.current !== owner && questions.length) {
      writeInflight();
      session.resetSession();
      setView('home');
    }
    priorExamOwnerRef.current = owner;
  }, [user?.id, authLoading]);

  // Legacy reading progress used bare topic ids, which collide across
  // subjects (for example `nutrition`). Safely promote only globally unique
  // ids; ambiguous keys remain readable until the learner makes an explicit
  // subject-scoped choice.
  useEffect(() => {
    const migrated = migrateUniqueTopicProgress(readingChecklist, SUBJECTS);
    if (migrated !== readingChecklist) setReadingChecklist(migrated);
  }, [readingChecklist, setReadingChecklist]);

  // Google Fonts moved to index.html with media=print + onload swap so
  // they download in parallel with the HTML and don't block first paint.
  // Previously injected from a useEffect here, which fired AFTER first
  // paint and caused a brief unstyled flash on cold load.

  useLayoutEffect(() => {
    const d = document.documentElement;
    d.setAttribute('data-theme', theme);
    // Only a theme the student chose (or arrived with) travels to another VetMock site.
    const chosen = visit.theme || (themePref === 'light' || themePref === 'dark' ? themePref : null);
    if (chosen) d.setAttribute(CHOSEN_ATTR, chosen); else d.removeAttribute(CHOSEN_ATTR);
    // Keep the html-level base bg + color-scheme in sync with the toggle
    // (the anti-FOUC inline script in index.html sets them for first paint;
    // this keeps the overscroll/landing area correct after a theme switch).
    d.style.colorScheme = theme;
    if (season === SEASON_CHRISTMAS) {
      d.setAttribute('data-season', SEASON_CHRISTMAS);
      d.style.background = 'var(--clr-bg)';
      loadChristmasTheme().catch(() => {});
    } else {
      d.removeAttribute('data-season');
      d.style.background = PALETTES[theme === 'dark' ? 'dark' : 'light'].bg;
    }
  }, [theme, visit.theme, themePref, season]);
  useLayoutEffect(() => {
    if (palette && palette !== 'default') {
      document.documentElement.setAttribute('data-palette', palette);
    } else {
      document.documentElement.removeAttribute('data-palette');
    }
  }, [palette]);

  // ── Year/phase backfill for legacy history entries ─────────────
  // Data-layer audit 2026-05-18: history entries written before this
  // commit lack `year` + `phase` fields. Without them, NextActionCard
  // weak-subject + DashboardView year filter fall back to subject→
  // curriculum lookup on every read (slow + fragile).
  // One-time enrich on mount: scan history, derive year from subject
  // via yearForSubject(), write back. Idempotent — entries that
  // already have year are no-ops.
  useEffect(() => {
    if (!Array.isArray(history) || history.length === 0) return;
    const needsBackfill = history.some((h) => h && typeof h.year === 'undefined');
    if (!needsBackfill) return;
    const enriched = history.map((h) => {
      if (!h || typeof h.year !== 'undefined') return h;
      const y = yearForSubject(h.subject);
      // selectedYear is the user's current context — for entries with
      // unknown subject (e.g. legacy "all" mode), fall back to the
      // user's chosen year (better than null for filter purposes).
      return { ...h, year: y ?? selectedYear ?? null, phase: h.phase ?? null };
    });
    setHistory(enriched);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run-once on mount

  // QB is mutated in place when loadQB() resolves, so the same reference
  // grows from [] → 2,227 entries. Depend on `qbReady` so the memo
  // re-runs after the populate completes — without this, every consumer
  // closing over allQuestions would see the stale empty snapshot.
  const allQuestions = useMemo(() => [...QB, ...customQuestions], [customQuestions, qbReady, qbRevision]);

  // Auto-save in-flight exam state to localStorage. Runs on every
  // answer/navigation so accidental tab-close during a 25-minute
  // essay doesn't lose work. Skipped when there's no active exam.
  // Debounced 500ms so a fast-typing essay (with answers state
  // updating per keystroke) doesn't cause a localStorage write
  // every 30ms — that throttles down to ≤2/sec, which is plenty
  // safe for crash recovery and far easier on slow phones.
  // One writer, three triggers. The old effect was a resetting debounce with
  // no flush: every change cancelled the pending write and armed a fresh
  // 500 ms timer, so a student typing an essay steadily never wrote at all,
  // and when the tab was backgrounded or closed the pending timer was simply
  // discarded — while ExamView promised "คำตอบยังถูกเก็บไว้ผ่าน auto-save".
  // The notes draft in this same file already commits on pagehide and
  // visibilitychange; the exam now does too, and a 3-second ceiling turns the
  // debounce into the throttle its comment always claimed it was.
  const inflightRef = useRef(null);
  const inflightWrittenAtRef = useRef(0);
  const writeInflightRef = useRef(null);
  const [inflightSaveFailed, setInflightSaveFailed] = useState(false);
  const writeInflight = useCallback(() => {
    const snap = inflightRef.current;
    if (!snap) return true;
    try {
      // The deadline is kept in the exam's own time (lib/exam-clock.js); the
      // record stores it on the wall clock, beside savedAt, so a resumed set
      // gets back exactly what it had left.
      window.localStorage.setItem(inflightExamKey(snap.ownerId), JSON.stringify({ ...snap, questionDeadline: deadlineOnWall(snap.questionDeadline), questionTimes: getQuestionTimes(), savedAt: Date.now() }));
      inflightWrittenAtRef.current = Date.now();
      setInflightSaveFailed(false);
      return true;
    } catch {
      // A full or blocked store keeps the latest answers in memory only.
      // Keep the notice visible until a write succeeds.
      setInflightSaveFailed(true);
      return false;
    }
  }, [getQuestionTimes]);
  writeInflightRef.current = writeInflight;
  useEffect(() => {
    if (view !== 'exam' || questions.length === 0) { inflightRef.current = null; return undefined; }
    inflightRef.current = {
      questions, answers, currentIdx, questionDeadline, examStartTime, sessionId: examSessionId, ownerId: session.sessionOwner,
          // The settings that decide how this set is GRADED and SHOWN, not
          // just what is in it. Without them a resumed mock came back as
          // whatever mode happened to be after a reload — `mode` resets to
          // 'quick', and ExamView reveals the key whenever mode !== 'exam'
          // and instant feedback is on. A student reopened their mock exam
          // to find the answers already showing and the options they had
          // answered locked. The timer settings went the same way, so a
          // timed mock came back untimed.
      mode, practiceMode, useTimer, timePerQ, selectedYear: sessionYear, selectedPhase: sessionPhase,
      // Which clock this session started under. A record without it predates
      // the session clock and resumes per-question, so nobody mid-exam has the
      // rules changed by a deploy.
      clock: session.clockKind(),
      sessionKind,
      optionSeed: optionSeed(),
      pastOnly: sessionPastOnly,
    };
    // Never inside the tap: React runs this effect before the browser paints
    // the answer, and the snapshot is the whole set, stringified. When a write
    // is due it goes just after that paint (rAF runs before it, the timeout
    // after); otherwise half a second later, as before. pagehide and
    // visibilitychange still flush at once.
    // In a timed exam every tap is written, not one write in three seconds: a
    // tab the phone killed half a second after an answer lost that answer
    // (pagehide never fires on a kill). A typed answer (short, essay, fill)
    // keeps the throttle, so an essay is not written on every keystroke. A tfc
    // item is typed only once its correction holds text: its ถูก/ผิด is a tap.
    const onScreen = questions[currentIdx];
    const typing = ['short', 'essay', 'fill'].includes(onScreen?.type)
      || (onScreen?.type === 'tfc' && Boolean(answers[onScreen.id]?.[1]));
    if ((mode === 'exam' && !typing) || Date.now() - inflightWrittenAtRef.current >= 3000) {
      let soon = 0;
      const frame = requestAnimationFrame(() => { soon = setTimeout(writeInflight, 0); });
      return () => { cancelAnimationFrame(frame); clearTimeout(soon); };
    }
    const timer = setTimeout(writeInflight, 500);
    return () => clearTimeout(timer);
  }, [view, questions, answers, currentIdx, questionDeadline, examStartTime, examSessionId, mode, practiceMode, useTimer, timePerQ, sessionYear, sessionPhase, sessionKind, sessionPastOnly, writeInflight]);
  useEffect(() => {
    const onHide = () => writeInflight();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [writeInflight]);

  // Detect a previous in-flight exam at boot and surface as a non-modal
  // banner on HomeView (replaces the old window.confirm prompt — that
  // was jarring + couldn't be dismissed without committing). Stale state
  // (>6h old) is auto-cleared so the banner doesn't lure users into
  // resuming an exam they conceptually moved on from.
  useEffect(() => {
    // Bug (found by live-testing 2026-07-24): this used to bail on
    // `questions.length > 0`, but useExamSession hydrates `questions` from
    // this very same localStorage key at init — so whenever there WAS
    // something to resume, the guard fired and the resume card never
    // appeared for anyone. Gate on the view instead: skip only when we
    // booted straight into an exam (e.g. a ?qset= share link).
    setPendingResume(null);
    if (view === 'exam' || authLoading) return;
    let saved;
    try {
      saved = readOwnedExam(window.localStorage, user?.id ?? null);
      if (!saved) {
        if (readUnclaimedExam(window.localStorage)) setPendingResume({ legacy: true });
        return;
      }
    } catch { return; }
    // A submitted set is kept only so a failed ResultsView chunk load stays
    // recoverable (see finishExam). It is finished work, so never offer it back
    // as something to resume.
    if (saved.submitted && saved.localSaved && saved.detailsSaved) return;
    const ageMs = Date.now() - (saved.savedAt || 0);
    if (!saved.submitted && ageMs > 6 * 60 * 60 * 1000) {
      try { window.localStorage?.removeItem(inflightExamKey(user?.id ?? null)); } catch {}
      return;
    }
    setPendingResume({
      submitted: !!saved.submitted,
      qCount: saved.questions.length,
      // Answers that say something. A blank the student typed into and then
      // cleared is still a key in the record; the exit and submit dialogs
      // never counted it, so the card must not either.
      answered: answeredCount(saved.answers),
      // The timestamp, not a precomputed age: this is read once when the
      // effect runs, so a stored "5 นาทีที่แล้ว" stayed 5 no matter how long
      // the home screen was left open. The card works it out at render.
      savedAt: saved.savedAt || (Date.now() - ageMs),
      ageMin: Math.round(ageMs / 60000),
      // Look up the first question to derive the subject for display
      subjectId: saved.questions[0]?.subject || null,
    });
    // Re-runs when the view changes, not only at boot. Both exit paths promise
    // the set is "เก็บไว้ที่หน้าแรก", but the card is driven by pendingResume —
    // computed once on mount — so a student who left an exam without reloading
    // reached a Home screen with no resume card at all, and the promise was
    // only kept on their NEXT visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, user?.id, authLoading]);

  // Handler triggered by the resume banner on HomeView. One resume runs at a time and the card shows
  // it as busy; after the wait for the banks it carries on only if the student is still on Home with
  // the same parked record (src/lib/parked-resume.js).
  const resumeFlightRef = useRef(null);
  if (!resumeFlightRef.current) resumeFlightRef.current = createSingleFlight();
  const [resumeBusy, setResumeBusy] = useState(false);
  const resumePendingExam = useCallback((from) => resumeFlightRef.current(async () => {
    const on = from === 'exam' ? 'exam' : 'home';
    const owner = user?.id ?? null;
    const outcome = await resumeParkedSet({
      read: async () => {
        try {
          let saved = readOwnedExam(window.localStorage, owner);
          if (!saved && readUnclaimedExam(window.localStorage)) {
            if (!(await confirmDialog({ title: 'ชุดที่ค้างไว้นี้เป็นของคุณหรือไม่?',
              body: 'ชุดที่ค้างจากเวอร์ชันก่อนยังไม่ระบุเจ้าของ กู้คืนเฉพาะเมื่อเป็นคำตอบของคุณ ข้อมูลจะผูกกับบัญชีหรือโหมดผู้เยี่ยมชมที่เปิดอยู่นี้',
              confirmLabel: 'เป็นของฉัน กู้คืน', cancelLabel: 'ยังไม่กู้คืน' }))) return null;
            if (eventContextRef.current.owner !== owner) return null;
            saved = claimLegacyExam(window.localStorage, owner);
          }
          if (!saved) setPendingResume(null);
          return saved;
        } catch { alertDialog('ยังเก็บการกู้คืนไม่ได้ กรุณาลองใหม่'); return null; }
      },
      loadYear: (year) => loadQBForYear(year),
      bank: () => QB,
      // On the exam screen the record is saved again while the banks load, so there the set itself is compared.
      stillCurrent: (saved) => eventContextRef.current.owner === owner && viewRef.current === on
        && (on === 'home' ? parkedStillCurrent(window.localStorage, owner, saved)
          : readOwnedExam(window.localStorage, owner)?.sessionId === saved.sessionId),
      prime: (saved) => {
        const { year, phase } = eventContextRef.current.studyScope;
        keepOptionSeed(saved.optionSeed);
        return !authLoading && session.primeFromSaved(saved, {
          year: Number.isFinite(saved.selectedYear) ? saved.selectedYear : year,
          phase: saved.selectedPhase === undefined ? phase : (phaseOrder(saved.selectedPhase) >= 0 ? saved.selectedPhase : null),
        });
      },
      apply: (saved) => {
        // Untimed sets also prime a deadline. A legacy deadline alone does not
        // identify a running countdown.
        const timed = typeof saved.useTimer === 'boolean' ? saved.useTimer : (saved.clock === 'session'
          && Number.isFinite(saved.questionDeadline) && saved.questionDeadline > (saved.savedAt ?? 0));
        // A record from before modes were saved resumes as practice: a timer alone does not make it
        // an exam, and the sounds' paper flag already follows a running countdown.
        if (saved.mode) setMode(saved.mode);
        else setMode('quick');
        setUseTimer(timed);
        if (saved.practiceMode) setPracticeModeRaw(saved.practiceMode);
        // Within the same year the browser's current filter stays in place.
        // A parked set already carries its own period in the session.
        if (Number.isFinite(saved.selectedYear) && saved.selectedYear !== eventContextRef.current.studyScope.year) {
          setSelectedYear(saved.selectedYear);
          if (saved.selectedPhase) setSelectedPhase(saved.selectedPhase);
        }
        if (Number.isFinite(saved.timePerQ)) setTimePerQ(saved.timePerQ);
        setSessionKind(saved.sessionKind === 'redo' ? 'redo' : 'normal');
        setSessionPastOnly(saved.pastOnly === true);
        setPendingResume(null);
        finishingRef.current = false; // arm the finish latch for the resumed session
        setView(saved.submitted ? 'results' : 'exam');
      },
      onBusy: setResumeBusy,
    });
    if (outcome === 'refused') setPendingResume(null);
    return outcome;
  }), [user?.id, authLoading, session.primeFromSaved]);

  const dismissPendingExam = useCallback(() => {
    try { window.localStorage?.removeItem(inflightExamKey(user?.id ?? null)); } catch {}
    session.resetSession();
    setPendingResume(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- session is stable across renders
  }, [user?.id, session.resetSession]);

  // Shadow-start + timer-tick effects moved into useExamSession 2026-05-27.
  // Previously these lived inline here (~30 LOC of clock priming + tick
  // countdown + finishExam-on-time-up). They now live in the hook; the
  // hook calls our finishExam via the `onFinish` callback (which reads
  // finishExamRef.current to break the circular dep — see finishExamRef
  // declaration above the session hook).

  // Global ⌘K / Ctrl+K — open Command Palette anywhere in the app.
  // Mounted as its own effect so it stays active across all views
  // (including 'exam') without conflicting with exam-only shortcuts.
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        // Keep an active exam in a distraction-free, guarded surface.
        if (view === 'exam') return;
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [view]);
  // A frame closed by any path (Ctrl+K again, a view change) leaves no
  // typed text for the next open.
  useEffect(() => { if (!paletteOpen) clearPaletteHandoff(); }, [paletteOpen]);

  useEffect(() => {
    const handleKey = (e) => {
      if (view !== 'exam') return;
      if (isInteractiveKeyTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Don't fire exam shortcuts while command palette is open
      if (paletteOpen) return;
      // ...or while a modal (nav grid / submit-confirm / the zoomed figure) is
      // open — let its focused control receive Enter/Space natively instead of
      // us eating it.
      if (examDialogOpen()) return;
      const q = questions[currentIdx];
      if (!q) return;
      // Practice with instant feedback shows the key the moment a choice is
      // made, and the click path then refuses a second pick. The keys must
      // refuse it too: pressing the correct row's digit after seeing it
      // replaced a wrong answer, flipped the card to correct and scored it so.
      const locked = keyAnswerLocked(q, answers[q.id], { mode, instantFeedback });
      // One digit per visible row, bounded below by how many rows this
      // question has. 1,427 questions in the bank carry five options, and
      // the old '1'..'4' list left their fifth row unreachable by keyboard.
      if (q.type === 'mcq' && /^[1-9]$/.test(e.key)) {
        // The digit is a VISUAL position; answers are keyed by the option's
        // SOURCE index. Options are permuted for every MCQ, so passing the
        // digit through recorded a different option than the one at that
        // row — and the highlight then jumped elsewhere, because the
        // selected style maps the stored index back through the same table.
        // Same permutation as the click path: one module, one session seed.
        const { displayToOriginal } = getShuffledOptions(q);
        const displayIdx = parseInt(e.key, 10) - 1;
        // A 3-option question has no row 4. Storing 3 there used to count as
        // answered while matching no option at all.
        if (!locked && displayIdx < displayToOriginal.length) answerCurrent(displayToOriginal[displayIdx]);
      }
      // tfc has no T/F keys: its answer is not complete on the key press, and it has a text field.
      else if (q.type === 'tf' && !locked) {
        if (e.key === 't' || e.key === 'T') answerCurrent(true);
        if (e.key === 'f' || e.key === 'F') answerCurrent(false);
      }
      // Decouple keypress from terminal submit: on the LAST question,
      // Space/Enter surface the styled submit-confirm instead of instantly
      // finishing the exam (a stray keypress must not end a session).
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        // A held key repeats: it moved on, opened the submit dialog and then
        // confirmed it. Only a fresh press moves on or submits.
        if (e.repeat) return;
        if (currentIdx < questions.length - 1) nextQ();
        else window.dispatchEvent(new CustomEvent('vmx-exam-submit-request'));
      }
      if (e.key === 'ArrowLeft') prevQ();
      if (e.key === 'ArrowRight' && !e.repeat) { if (currentIdx < questions.length - 1) nextQ(); }
      if (e.key === 'b' || e.key === 'B') toggleBookmark(q.id);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // NOTE: do NOT add answerCurrent/nextQ/prevQ/toggleBookmark to the
    // dep array — those `const`s are declared LATER in this component,
    // so referencing them here triggers a Temporal Dead Zone
    // ReferenceError at render → blank white screen for the whole app.
    // The handler reads them through closure at fire time, which is OK
    // because React already re-runs this effect on currentIdx/questions
    // changes (and those callbacks read from current state via setState
    // updaters / memo-stable identities).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, currentIdx, questions, paletteOpen, answers, mode, instantFeedback]);

  // Power-user shortcuts for the exam screen: J/K to move, P to pin, ? for the
  // sheet that lists them. Skipped on INPUT/TEXTAREA/CONTENTEDITABLE targets
  // so a student typing an answer does not navigate, and yields to the
  // command palette and the sheet itself ('?' closes the sheet).
  //
  // Exam only. In review the question on screen is not questions[currentIdx]
  // (ReviewView lists the whole set and currentIdx is where the student
  // submitted), so B there bookmarked a question they were not looking at,
  // and J/K/P/F dispatched events nothing listened for. F is the True/False
  // "False" key in an exam and B lives in the handler above.
  useEffect(() => {
    const handleKey = (e) => {
      if (view !== 'exam') return;
      if (paletteOpen || shortcutSheetOpen) {
        // Allow '?' to act as a toggle even when sheet is open — closes it
        if (shortcutSheetOpen && e.key === '?') {
          e.preventDefault();
          setShortcutSheetOpen(false);
        }
        return;
      }
      const t = e.target;
      if (!t) return;
      // Skip when user is typing — INPUT, TEXTAREA, or contenteditable.
      // Reuse the same guard pattern as the existing exam handler.
      if (isInteractiveKeyTarget(t)) return;
      // A dialog over the exam (the zoomed figure) takes the keys, as above.
      if (examDialogOpen()) return;
      // Modifier keys → let the OS / palette handle them
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key;
      const q = questions[currentIdx];

      if (k === '?' || (e.shiftKey && k === '/')) {
        e.preventDefault();
        setShortcutSheetOpen((v) => !v);
        return;
      }
      if (k === 'j' || k === 'J') {
        e.preventDefault();
        if (e.repeat) return; // a held key must not move on, then submit
        if (currentIdx < questions.length - 1) nextQ(); else window.dispatchEvent(new CustomEvent('vmx-exam-submit-request'));
        return;
      }
      if (k === 'k' || k === 'K') {
        e.preventDefault();
        prevQ();
        return;
      }
      if ((k === 'p' || k === 'P') && q?.id != null) {
        // The pinboard itself, with the payload the card's own pin writes:
        // every PinButton for this question hears the change and redraws.
        // It used to dispatch an event no component listened for.
        e.preventDefault();
        const pin = questionPinPayload(q);
        import('./lib/pinboard.js').then(({ addPin, removePinByKey, isPinned, payloadKey, PINBOARD_MAX }) => {
          const key = payloadKey(pin.type, pin.payload);
          const saved = isPinned(pin.type, key) ? removePinByKey(pin.type, key) : addPin(pin);
          if (!saved) { alertDialog('บันทึก Pinboard ไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม กรุณาลองใหม่'); return; }
          if (saved.evicted?.length) {
            const dropped = saved.evicted[0]?.label;
            alertDialog(dropped
              ? `กระดานเต็ม ${PINBOARD_MAX} รายการแล้ว จึงเอารายการที่เก่าสุดออก: ${dropped}`
              : `กระดานเต็ม ${PINBOARD_MAX} รายการแล้ว จึงเอารายการที่เก่าสุดออกให้`);
          }
        }).catch(() => {});
        return;
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // Same TDZ caveat as the exam handler above — nextQ/prevQ are declared
    // later in this component. Closure read at fire time is OK.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, currentIdx, questions, paletteOpen, shortcutSheetOpen]);

  const analytics = useMemo(() => {
    if (!history.length) return null;
    const bySubject = {};
    const questionStats = new Map();
    const scoredHistory = [];
    SUBJECTS.forEach((s) => { if (s.id !== 'all') bySubject[s.id] = { correct: 0, total: 0 }; });
    let totalCorrect = 0;
    // Entries whose question resolved in the currently-loaded bank. The
    // numerator below only counts these, so the denominator must too —
    // dividing by the full history understated accuracy for anyone whose
    // history spans questions outside the loaded year scope.
    let totalScored = 0;
    // Q ID collisions exist across subjects (com4↔engprof, com3↔exotic etc).
    // Use compound (subject:id) lookup to avoid stat leakage. Pre-build a
    // map once per pass instead of O(n) Array.find per history entry.
    const qByCompound = new Map();
    // Same pass, second index: bare id -> FIRST question carrying it, which is
    // exactly what the old `allQuestions.find` returned. The find ran once per
    // history row that misses the compound key — every row a student earned
    // while the app served them another year's bank — and each miss scanned
    // the whole loaded bank. Measured: 2,000 out-of-scope rows cost 52 ms on
    // desktop V8 at the moment the app becomes usable, for lookups that all
    // came back undefined.
    const qById = new Map();
    for (const q of allQuestions) {
      qByCompound.set(q.subject + ':' + q.id, q);
      if (!qById.has(q.id)) qById.set(q.id, q);
    }
    history.forEach((h) => {
      const q = h.subject
        ? qByCompound.get(h.subject + ':' + h.questionId)
        : qById.get(h.questionId); // only legacy rows without a subject may fall back
      if (!q) return;
      scoredHistory.push({ ...h, subject: q.subject });
      totalScored++;
      if (!bySubject[q.subject]) bySubject[q.subject] = { correct: 0, total: 0 };
      bySubject[q.subject].total++;
      if (h.correct) { bySubject[q.subject].correct++; totalCorrect++; }
      const key = q.subject + ':' + q.id;
      if (!questionStats.has(key)) questionStats.set(key, { questionId: q.id, correct: 0, total: 0, wrong: 0 });
      const stats = questionStats.get(key);
      stats.total++;
      if (h.correct) stats.correct++;
      else stats.wrong++;
    });
    // Same rule as the 'wrong' pool: a question the student has since got
    // right is not a weak question any more. Keep each question's original ID
    // type: imported custom questions may use strings rather than numbers.
    const stillWrongKeys = stillWrong(scoredHistory).keys;
    const weakEntries = [...questionStats].filter(([key, s]) => s.wrong >= 1 && stillWrongKeys.has(key))
      .sort((a, b) => b[1].wrong - a[1].wrong).slice(0, WEAK_POOL_CAP);
    const weakQuestions = weakEntries.map(([, stats]) => stats.questionId);
    const weakQuestionKeys = weakEntries.map(([key]) => key);
    const overallPct = totalScored ? Math.round((totalCorrect / totalScored) * 100) : 0;
    return { bySubject, weakQuestions, weakQuestionKeys, totalAttempts: history.length, totalScored, overallPct };
  }, [history, allQuestions]);

  // Panic sends the student through the ordinary config screen, so the
  // pool it asks for has to survive that trip: ConfigView starts the set
  // with only a count and a per-question time, and everything else comes
  // from here.
  //
  // State rather than a ref because the config screen has to COUNT that pool,
  // not just build it later. Panic narrows to the questions closest to a paper
  // and the screen was counting the whole subject: the card offered 158 and
  // the next screen said 302, then served at most 158. It is cleared on
  // leaving the config screen by any route, so an ordinary practice run that
  // follows can never inherit the panic ranking.
  const [panicPending, setPanicPending] = useState(openedSet?.panicPending || false);
  // The config screen's ข้อที่ใช้ row: past papers only, for this visit. The
  // topic screen's ข้อสอบเก่า switch arms it with a topic tap, as a Panic card
  // arms panicPending, and it is cleared the same way: a Home card, an exam or
  // the sidebar's โหมดสอบ opened afterwards starts from every question. Like
  // the type picker, it applies only where its row is on screen
  // (pastOnlyShown), so it can never narrow a curated pool unseen.
  const [pastOnly, setPastOnly] = useState(openedSet?.pastOnly || false);
  // Cleared on leaving the config screen by ANY route — back, home, a card on
  // the home screen that opens config for something else — rather than only
  // when a set starts. startExam reads it before the view changes, so a panic
  // run still gets its pool; nothing that follows does.
  useEffect(() => {
    if (view !== 'config') { setPanicPending(false); setPastOnly(false); }
  }, [view]);
  // The subject's page and the set-up page have no address, so their history entry keeps what they show
  // (lib/set-entry.js). Another page changes the subject for itself, and Back must not open that one's.
  useEffect(() => {
    keepSet(view, {
      subject: view === 'wrapup' ? wrapup.subject : subject, topic, practiceMode, mode, numQuestions, useTimer, timePerQ,
      questionCategory, instantFeedback, pastOnly, panicPending, ...(view === 'wrapup' ? { wrapName: wrapup.name } : {}),
    });
  }, [view, subject, topic, practiceMode, mode, numQuestions, useTimer, timePerQ, questionCategory, instantFeedback, pastOnly, panicPending, wrapup]);
  openSetRef.current = (set) => {
    if (!set) return;
    setSubject(set.subject); setTopic(set.topic);
    setPracticeModeRaw(set.practiceMode || 'all'); setMode(set.mode || 'quick');
    setNumQuestions(set.numQuestions || 10); setUseTimer(set.useTimer ?? true); setTimePerQ(set.timePerQ || 60);
    setQuestionCategory(set.questionCategory || 'all'); setInstantFeedback(set.instantFeedback ?? true);
    setPastOnly(Boolean(set.pastOnly)); setPanicPending(Boolean(set.panicPending));
    if (set.wrapName != null) setWrapup({ subject: set.subject, name: set.wrapName });
  };

  const configPracticeMode = normalizePracticeMode(practiceMode, subject, false);
  // The ข้อที่ใช้ row is drawn for the plain pools only, and the choice counts
  // only where it is drawn (pastOnlyShown).
  const configPastShown = pastOnlyShown(configPracticeMode);
  const configPastOnly = pastOnly && configPastShown;
  // The set the config screen describes. Its size is the count on screen, and
  // ConfigView reads the questions themselves for the whole-set clock, which
  // gives written and matching items more than the base time.
  // The student's own sets (saved, weak, still wrong) may name a question of any year, and nothing on this screen
  // loads every year: until 5.410.0 it counted for ever after ทำข้อที่อ่อน on the progress page. The outline of the
  // bank holds them all.
  const configCurated = USER_CURATED_MODES.has(configPracticeMode);
  const everyYear = useSyncExternalStore(onOutline, () => outlineOf('all'));
  useEffect(() => {
    if (view === 'config' && configCurated && !isQBFullyLoaded()) loadOutline('all').catch(() => loadAllYears().catch(() => {}));
  }, [view, configCurated, loadAllYears]);
  const configServedPool = useMemo(() => {
    const scopeReady = configCurated
      ? isQBFullyLoaded() || everyYear
      : isQBYearLoaded(selectedYear) && !courseYearMissing;
    if (!scopeReady) return null;
    const pool = buildExamPool({
      questions: configCurated && !isQBFullyLoaded() ? [...everyYear, ...customQuestions] : allQuestions,
      practiceMode: configPracticeMode,
      subject,
      topic,
      questionCategory: appliedCategory(questionCategory, subject, practiceMode),
      selectedYear,
      selectedPhase,
      onlyPastPaper: configPastOnly,
      bookmarks,
      weakQuestions: analytics?.weakQuestions || [],
      weakQuestionKeys: analytics?.weakQuestionKeys,
      history,
    });
    // Panic keeps only the questions closest to a paper, so counting the whole
    // subject here printed a number the session would never serve.
    return panicPending ? panicPool(pool) : pool;
  }, [allQuestions, everyYear, configCurated, analytics?.weakQuestions, bookmarks, configPastOnly, configPracticeMode, courseYearMissing, history, panicPending, practiceMode, questionCategory, selectedPhase, selectedYear, subject, topic]);
  const configAvailableCount = configServedPool ? configServedPool.length : null;
  // What the ข้อที่ใช้ row needs: how many past papers this set holds on its
  // paper (null while counting), which is the set its ข้อสอบเก่า chip serves.
  // Panic keeps every past paper, so the count is the same under it.
  const configPastCount = configServedPool && configPastShown
    ? pastPapersOf(configServedPool, { practiceMode: configPracticeMode, subject, selectedYear, selectedPhase }).length
    : null;

  // startExam accepts an optional `overrides` object so a caller (like the
  // 1-click "ฝึก 1 ข้อด่วน" from HomeView) can bypass React's async state
  // batching. Without overrides, the function reads from current React
  // state — preserves the original ConfigView "click เริ่มฝึก" flow.
  // Use `'key' in overrides` so callers can explicitly pass null (e.g.,
  // topic: null means "no topic filter"); `??` would default null back
  // to the state value.
  // A new set is autosaved under the same key as the set before it, so
  // starting one throws the other away. The redo round always asked first;
  // the tour's last button, the Home launchers, the palette and a glossary
  // card's related questions (from inside an exam, too) did not. Nothing
  // answered means nothing to lose, and then nobody is asked.
  const examStartRequestRef = useRef(null);
  // The fields a pending start depends on. Keys that startExam also accepts as
  // overrides use the override's name (panicPool is fed by panicPending).
  const examStartFields = { view, user: user?.id ?? null, authLoading, examSessionId,
    selectedYear, selectedPhase, subject, topic, practiceMode, questionCategory, mode,
    numQuestions, useTimer, timePerQ, panicPool: panicPending, onlyPastPaper: pastOnly };
  const examStartContextRef = useRef(examStartFields);
  // Retire on every context change, including a change away and back while
  // loading, except in a field the pending start passed explicitly ('key' in
  // overrides, recorded as ticket.pinned): its value is fixed for that start,
  // so moving the screen's copy is not a new intent. ConfigView passes the
  // count from its ref at tap time, then lowers the stored count to the pool
  // that just loaded; that clamp used to cancel an adaptive start waiting for
  // the difficulty chunk, silently. A pinned field that moves is copied into
  // the snapshot in place, so it stays current for the next start.
  const examStartPinned = examStartRequestRef.current?.pinned ?? [];
  const examStartSnapshot = examStartContextRef.current;
  const examStartMoved = Object.keys(examStartFields).some((key) => !examStartPinned.includes(key)
    && JSON.stringify(examStartFields[key]) !== JSON.stringify(examStartSnapshot[key]));
  if (examStartMoved) {
    examStartContextRef.current = examStartFields;
    examStartRequestRef.current = null;
  } else {
    Object.assign(examStartSnapshot, examStartFields);
  }
  useEffect(() => () => { examStartRequestRef.current = null; }, []);

  const confirmReplaceUnfinished = async () => {
    let work = null;
    if (viewRef.current === 'exam') {
      const live = sessionRef.current;
      work = unfinishedWork({ questions: live?.questions, answers: live?.answers });
      if (!work) return true;
      return confirmDialog({
        title: 'มีชุดที่กำลังทำอยู่',
        body: `ตอบไปแล้ว ${work.answered}/${work.total} ข้อ ถ้าเริ่มชุดใหม่ตอนนี้ ชุดที่ทำอยู่จะถูกทิ้ง`,
        confirmLabel: 'เริ่มชุดใหม่ ทิ้งชุดเดิม', cancelLabel: 'กลับไปทำชุดเดิม',
      });
    }
    if (!(await protectUnsavedResult(eventContextRef.current?.owner ?? null))) return false;
    try { work = unfinishedWork(readOwnedExam(window.localStorage, eventContextRef.current?.owner ?? null)); } catch { work = null; }
    if (!work) return true;
    return confirmDialog({
      title: 'มีชุดข้อสอบที่ทำค้างไว้',
      body: `ทำไว้ ${work.answered}/${work.total} ข้อ ถ้าเริ่มชุดใหม่ตอนนี้ ชุดนั้นจะถูกทิ้ง`,
      confirmLabel: 'เริ่มชุดใหม่ ทิ้งชุดเดิม', cancelLabel: 'ยังไม่เริ่ม',
    });
  };

  const startExam = async (overrides = {}) => {
    const ticket = { context: examStartContextRef.current, view: viewRef.current,
      owner: eventContextRef.current?.owner ?? null, sessionId: eventContextRef.current?.sessionId,
      pinned: ['selectedPhase', 'subject', 'topic', 'practiceMode', 'questionCategory', 'mode', 'numQuestions', 'useTimer', 'timePerQ', 'panicPool', 'onlyPastPaper']
        .filter((key) => key in overrides) };
    examStartRequestRef.current = ticket;
    const current = () => examStartRequestRef.current === ticket
      && examStartContextRef.current === ticket.context && viewRef.current === ticket.view
      && (eventContextRef.current?.owner ?? null) === ticket.owner
      && eventContextRef.current?.sessionId === ticket.sessionId;
    // `__guarded`: startExam's own restarts below were already confirmed once.
    if ((!overrides.__guarded && !(await confirmReplaceUnfinished())) || !current()) return;
    let _practiceMode = 'practiceMode' in overrides ? overrides.practiceMode : practiceMode;
    const _subject = 'subject' in overrides ? overrides.subject : subject;
    const _topic = 'topic' in overrides ? overrides.topic : topic;
    // A caller that names a category gets exactly it. Otherwise the pick
    // counts only where the picker shows, judged by the subject this set is
    // for, which a caller can pass while another subject is on screen.
    const _questionCategory = 'questionCategory' in overrides
      ? overrides.questionCategory
      : appliedCategory(questionCategory, _subject, _practiceMode);
    const _numQuestions = 'numQuestions' in overrides ? overrides.numQuestions : numQuestions;
    const _useTimer = 'useTimer' in overrides ? overrides.useTimer : useTimer;
    const _timePerQ = 'timePerQ' in overrides ? overrides.timePerQ : timePerQ;
    if (panicPending && !('panicPool' in overrides)) {
      overrides = { ...overrides, panicPool: true };
    }
    // The config screen's ข้อที่ใช้ row, read the same way. It counts only for
    // a pool its row is drawn for, judged after the mode is normalised below.
    if (pastOnly && !('onlyPastPaper' in overrides)) {
      overrides = { ...overrides, onlyPastPaper: true };
    }
    const _mode = 'mode' in overrides ? overrides.mode : mode;

    // Palm bug 2026-05-20: practiceMode='wrong'/'weak'/'bookmarks' gets
    // sticky from HomeView shortcuts ("ทบทวนข้อที่ตอบผิด" etc.) and
    // bleeds into the SubjectSelect → TopicSelect → ConfigView flow.
    // If the caller didn't explicitly pass `practiceMode` AND they did
    // pick a specific subject (not 'all'), the more recent + more
    // specific signal wins — force 'all' so the subject filter actually
    // applies. Without this, the user picks COM I, clicks 🚀, and gets
    // the 3 wrong-history Qs (or empty pool → alert) instead.
    const explicitMode = 'practiceMode' in overrides;
    _practiceMode = normalizePracticeMode(_practiceMode, _subject, explicitMode);

    const isUserCuratedPool = USER_CURATED_MODES.has(_practiceMode);
    // A glossary term card hands over the exact question ids it counted.
    // Those are the set; the subject/topic filters must not narrow them
    // further or the card's own number stops being true.
    const onlyIds = Array.isArray(overrides.onlyIds) && overrides.onlyIds.length
      ? new Set(overrides.onlyIds)
      : null;
    // A lecturer set names several topics at once; see startLecturerPractice.
    const _onlyTopics = Array.isArray(overrides.onlyTopics) && overrides.onlyTopics.length
      ? new Set(overrides.onlyTopics)
      : null;
    const _onlyPastPaper = overrides.onlyPastPaper === true && pastOnlyShown(_practiceMode);
    // A lecturer card or wrap-up names its own paper: its set is served on the
    // paper its count was printed from.
    const _selectedPhase = 'selectedPhase' in overrides ? overrides.selectedPhase : selectedPhase;

    // Phase 3: QB lazy. App.jsx kicks off background load on mount so
    // by the time the user clicks "Start" this usually resolves
    // instantly. The await is here as a safety net — if the user is
    // very quick OR background-load is slow (cold cache, slow network)
    // we hold here until QB is populated rather than starting an exam
    // against an empty pool.
    // A predicted paper (predict-sets.js) hands over its questions part by
    // part, in the order the paper prints them. That order is the set, and
    // its ids are its own subject's, so a same-numbered id elsewhere stays out
    // and its subject's year is all it waits for: offline the night before,
    // the other years' banks may never have been fetched.
    const keepOrder = Boolean(onlyIds) && overrides.keepOrder === true;
    // What went wrong this year needs this year's banks alone; only an answer kept without its course may lie anywhere.
    const yearHoldsIt = (_practiceMode === 'weak' || _practiceMode === 'wrong') && Boolean(selectedYear) && history.every((row) => row?.subject);
    const needsFullRegistry = (isUserCuratedPool && !yearHoldsIt) || (Boolean(onlyIds) && !keepOrder);
    // Another year's course needs its own year's banks too: started while
    // they were still loading, a VCA set from year 4 served 316 of 455.
    const subjectYear = _subject && _subject !== 'all' ? yearForSubject(_subject) : null;
    const courseYear = subjectYear != null && Number(subjectYear) !== Number(selectedYear) ? subjectYear : null;
    // A student's own questions are on the device already, whatever the banks do.
    const scopeReady = (onlyIds && [...onlyIds].every((id) => customQuestions.some((q) => q.id === id))) || (needsFullRegistry
      ? isQBFullyLoaded()
      : isQBYearLoaded(selectedYear) && (courseYear == null || isQBYearLoaded(courseYear)));
    if (!scopeReady) {
      window.dispatchEvent(new Event('vmx-loading-start'));
      try {
        if (needsFullRegistry) await loadQB();
        else {
          await loadQBForYear(selectedYear);
          if (courseYear != null) await loadQBForYear(courseYear);
        }
        if (!current()) return;
        setQbReady(true);
        setQbRevision((revision) => revision + 1);
      } catch {
        if (!current()) return;
        if (await offerBankRetry()) {
          if (!current()) return;
          return startExam({ ...overrides, __guarded: true });
        }
        return;
      } finally { window.dispatchEvent(new Event('vmx-loading-end')); }
    }

    // QB is a shared array mutated by the async loaders. Read it only after
    // the awaited scope completes; `allQuestions` belongs to the render that
    // started this async handler and can otherwise be stale on slow WebKit.
    const examQuestions = [...QB, ...customQuestions];

    const pool = onlyIds
      // A named set skips buildExamPool, so it must apply the delivery gate
      // itself: glossary cards once linked to 67 blocked questions this way.
      // A predicted paper lists bank ids: a personal question restored from a
      // backup under the same number is not one of them.
      ? (keepOrder ? QB : examQuestions).filter((q) => onlyIds.has(q.id) && isQuestionDeliverable(q) && (!keepOrder || q.subject === _subject))
      : buildExamPool({
      questions: examQuestions,
      practiceMode: _practiceMode,
      subject: _subject,
      topic: _topic,
      questionCategory: _questionCategory,
      selectedYear,
      selectedPhase: _selectedPhase,
      onlyTopics: _onlyTopics,
      onlyPastPaper: _onlyPastPaper,
      bookmarks,
      weakQuestions: analytics?.weakQuestions || [],
      weakQuestionKeys: analytics?.weakQuestionKeys,
      history,
      // "ต่ออีก 5 ข้อ" asks for MORE questions, so the ones just answered are
      // excluded. Without this a topic holding a single question re-served
      // that same question, five times over.
      excludeIds: overrides.excludeIds,
    });
    if (keepOrder) {
      const at = new Map(overrides.onlyIds.map((id, i) => [id, i]));
      pool.sort((a, b) => at.get(a.id) - at.get(b.id));
    }

    if (!pool.length) {
      // An exclusion emptied it: the student has answered everything there is
      // here, which is a different fact from "there are no questions". Loading
      // more banks cannot change it, so say so before the retry path runs.
      if (overrides.excludeIds?.size) {
        const again = await confirmDialog({
          title: _onlyPastPaper ? 'ทำข้อสอบเก่าครบทุกข้อแล้ว' : 'ทำครบทุกข้อของส่วนนี้แล้ว',
          body: _onlyPastPaper
            ? `ไม่มีข้อสอบเก่าข้อใหม่ใน${_topic ? 'หัวข้อนี้' : 'ส่วนนี้'}อีกแล้ว จะทำข้อเดิมซ้ำอีกครั้งไหม`
            : _topic
              ? 'ไม่มีข้อใหม่ในหัวข้อนี้อีกแล้ว จะทำข้อเดิมซ้ำอีกครั้งไหม'
              : 'ไม่มีข้อใหม่ในส่วนนี้อีกแล้ว จะทำข้อเดิมซ้ำอีกครั้งไหม',
          confirmLabel: 'ทำซ้ำ',
          cancelLabel: 'ไว้ก่อน',
        });
        if (!current()) return;
        if (again) {
          const { excludeIds: _drop, ...rest } = overrides;
          return startExam({ ...rest, __guarded: true });
        }
        return;
      }
      // Year-switch race: QB may already hold ANOTHER year's banks (so the
      // top-of-function "QB completely empty" guard was skipped), while the
      // picked subject's year-banks haven't merged in yet → the filtered
      // pool is empty even though the subject genuinely has questions.
      // Before dead-ending with an alert, load ALL banks and retry ONCE.
      // Only alert if the pool is STILL empty after a full load (= the
      // subject/category truly has no questions). Guarded against re-loops
      // by isQBFullyLoaded() + the __retriedFullLoad sentinel.
      if (!isQBFullyLoaded() && !overrides.__retriedFullLoad) {
        try {
          await loadQB();
          if (!current()) return;
          setQbReady(true);
          setQbRevision((revision) => revision + 1);
          return startExam({ ...overrides, __retriedFullLoad: true, __guarded: true });
        } catch {
          if (!current()) return;
          if (await offerBankRetry()) {
            if (!current()) return;
            return startExam({ ...overrides, __guarded: true });
          }
          return;
        }
      }
      if (_questionCategory === 'writing') {
        alertDialog('ยังไม่มีข้อเขียนในหมวดนี้ — ลองเปลี่ยนเป็น "ปรนัย ถูก-ผิด จับคู่" หรือ "ทุกประเภท"');
        return;
      }
      // Past papers only, and none here: the student asked for exactly that,
      // so the answer is that there are none, not a set of something else.
      if (_onlyPastPaper) {
        alertDialog('ชุดนี้ยังไม่มีข้อสอบเก่า เลือก "ทุกข้อ" เพื่อฝึกจากข้อทั้งหมด');
        return;
      }
      // A topic with no questions of its own is a dead end 33 VetWiki
      // articles can reach through "ฝึกจากหัวข้อนี้" — offer the whole
      // subject instead of just announcing the wall.
      const _subjMeta = SUBJECTS.find((s) => s.id === _subject);
      const _subjectHasQs = !!_subject && _subject !== 'all'
        && examQuestions.some((q) => q.subject === _subject);
      if (_topic && _subjectHasQs && _subjMeta) {
        const goSubject = await confirmDialog({
          title: 'หัวข้อนี้ยังไม่มีข้อสอบ',
          body: `ยังไม่มีข้อสอบของหัวข้อนี้โดยตรง — ฝึกทั้งวิชา ${_subjMeta.name} แทนเลยไหม`,
          confirmLabel: 'ฝึกทั้งวิชา',
          cancelLabel: 'ไว้ก่อน',
        });
        if (!current()) return;
        if (goSubject) return startExam({ ...overrides, topic: null, __retriedFullLoad: true, __guarded: true });
        return;
      }
      alertDialog('ไม่มีข้อสอบในหมวดนี้');
      return;
    }

    const qCount = onlyIds ? pool.length : Math.max(1, _numQuestions);
    const baseTime = _useTimer ? Math.max(5, _timePerQ) : 0;

    // A curated set keeps its order. 'weak' is built most-missed-first and
    // 'wrong' is sorted the same way below, and both screens that offer them
    // say so ("เรียงตามความถี่ (ผิดบ่อยขึ้นก่อน)"). Shuffling here threw that
    // order away, so a student who stopped after ten questions had drilled
    // ten random ones from everything they had ever missed, not their ten
    // weakest. Ordinary practice still shuffles.
    const ordered = USER_CURATED_MODES.has(_practiceMode) || keepOrder;
    // Exam mode never shows the pick-method row, so it is always a draw.
    const isAdaptive = _practiceMode === 'adaptive' && _mode !== 'exam';
    // Rung 1 of the practice ladder (lib/gentle-order.js): the config
    // screen asks for the gentle order only for an untimed practice set from a
    // plain or scope pool. Never over a curated set (most-missed-first is what
    // those screens promise) and never over a Panic set (paper-proximity is
    // the feature); the adaptive pick already ramps easy to hard on its own.
    const isGentle = overrides.gentle === true && !isAdaptive && !ordered && !overrides.panicPool;
    let picked;
    if (isGentle) {
      // Measured difficulty decides where it exists; the snapshot is a tiny
      // lazy chunk, and when it cannot load the format proxy still serves.
      let difficultyData = null;
      try { difficultyData = await loadQuestionDifficulty(); } catch { difficultyData = null; }
      if (!current()) return;
      picked = gentlePick(pool, Math.min(qCount, pool.length), { difficultyData });
    } else if (isAdaptive) {
      // The adaptive set picks where ordinary practice shuffles: from the same
      // pool, serve the questions nearest the difficulty that predicts a ~70%
      // success rate for this student, ramped easy → hard. Ability is rebuilt
      // from the synced answer history, so nothing about it needs storing.
      // Panic ranking is skipped — its paper-proximity order is a different
      // feature, and panicPending never survives leaving the config screen
      // for an ordinary run anyway.
      let difficultyData;
      try {
        difficultyData = await loadQuestionDifficulty();
      } catch {
        if (current()) alertDialog('ยังโหลดข้อมูลสำหรับชุดปรับระดับไม่สำเร็จ เลือก “สุ่มทั่วไป” เพื่อฝึกต่อ หรือโหลดหน้านี้ใหม่แล้วลองอีกครั้ง');
        return;
      }
      if (!current()) return;
      const ability = computeAbility(history, difficultyData);
      picked = adaptiveSelect(pool, {
        ability,
        difficultyOf: (q) => questionDifficulty(q, difficultyData),
        count: Math.min(qCount, pool.length),
      });
    } else {
      let ranked = ordered ? pool : shuffle(pool);
      // Panic Mode is opened the day before a paper, so it narrows to the
      // questions closest to one — a real paper first, then the ones written
      // from what a senior cohort marked — and inside each band puts what this
      // student keeps getting wrong at the top. panicPool owns both rules and
      // the fallback for a subject that holds neither kind.
      if (overrides.panicPool) {
        const { keys: missedKeys, counts: missedCounts } = stillWrong(history);
        ranked = panicPool(ranked, (q) => {
          const key = `${q.subject}:${q.id}`;
          return missedKeys.has(key) ? (missedCounts.get(key) || 1) : 0;
        });
      }
      picked = ranked.slice(0, Math.min(qCount, pool.length));
    }
    // Mock-tagged questions (examOrigin set) belong to a structured
    // exam — passage Q1 must come before Q2, etc. Re-sort by ID
    // after the random pick so passage flow is preserved while still
    // sampling randomly from the larger pool.
    //
    // Not for a Panic set. Its order IS the feature — real papers first, then
    // what the cohort marked, then what this student keeps missing — and 214
    // of the 493 questions Panic can serve carry examOrigin, so this line
    // silently re-sorted the whole cram by id and threw all of that away. It
    // was doing so for nothing: not one of those questions has a passage.
    if ((!overrides.panicPool || isAdaptive) && picked.some((q) => q.examOrigin)) {
      // Nor for a curated set, for the same reason: weak and wrong are most-
      // missed first, and most past-paper questions carry examOrigin, so the
      // re-sort put 'ทบทวนข้อที่ตอบผิด' back in id order under a screen that
      // says ผิดบ่อยขึ้นก่อน.
      // An adaptive set keeps its easy-to-hard ramp: only passage questions go back
      // into id order, inside the slots they already hold. A gentle set (rung 1 of
      // the practice ladder) keeps its ramp the same way.
      if (isAdaptive) picked = keepPassageOrder(picked);
      else if (isGentle) picked = keepPassageOrder(picked);
      else if (!ordered) picked = picked.sort((a, b) => a.id - b.id);
    }
    // Per-question time uses timeForQuestion(): essays get 25 min minimum,
    // short answers 3 min minimum, MCQ/TF stay at the user's base setting
    const firstTime = picked[0] ? timeForQuestion(picked[0], baseTime) : baseTime;

    if (!current()) return;
    examStartRequestRef.current = null;
    // Keep the current/parked set and its configuration until its replacement is ready.
    finishingRef.current = false;
    setPendingResume(null);
    setSessionKind('normal');
    setSessionPastOnly(_onlyPastPaper);
    setChallengeSender(null);
    if ('subject' in overrides) setSubject(_subject);
    if ('topic' in overrides) setTopic(_onlyTopics?.size === 1 ? [..._onlyTopics][0] : _topic);
    if ('practiceMode' in overrides) setPracticeModeRaw(_practiceMode);
    if ('numQuestions' in overrides) setNumQuestions(_numQuestions);
    if ('useTimer' in overrides) setUseTimer(_useTimer);
    if ('timePerQ' in overrides) setTimePerQ(_timePerQ);
    if ('mode' in overrides) setMode(_mode);

    // useExamSession owns the runtime state shape; this single call
    // primes questions/answers/currentIdx/timeLeft/examStartTime in
    // one synchronous batch (was 5 inline setters pre-refactor).
    session.startNewSession(picked, firstTime, {
      sessionBudget: _mode === 'exam', timePerQ: baseTime, budget: overrides.budget,
      scope: { year: selectedYear, phase: _selectedPhase },
    });
    setView('exam');
    // NOTE: the streak used to be bumped right here — i.e. for merely OPENING
    // a set, before a single answer. That inflated the header counter and made
    // it disagree with HomeView's streak, which is derived from real answer
    // history. It now happens in finishExam, where practice actually happened.
    return true;
  };
  startExamRef.current = startExam;

  const finishExam = async () => {
    if (authLoading || session.sessionOwner !== (user?.id ?? null)) {
      alertDialog('บัญชีเปลี่ยนระหว่างทำข้อสอบ กรุณากลับไปใช้บัญชีที่เริ่มชุดนี้');
      return;
    }
    if (finishingRef.current) return; // guard against timer+submit double-fire
    finishingRef.current = true;
    setDetailsSaved(false);
    // Only count auto-graded questions in history/percentage —
    // writing Qs need self-grading and shouldn't penalize the
    // correctness percentage by always being marked wrong.
    const autoQs = questions.filter((q) => !isWritingType(q));
    const correct = autoQs.filter((q) => isCorrect(q, answers[q.id])).length;
    // Year/phase scoping (data-layer audit 2026-05-18):
    //   Each history entry now carries `year` + `phase` so downstream
    //   analytics (NextActionCard weakest-subject, leaderboard filter,
    //   dashboard scopedHistory) can year-filter without going through
    //   the subject→year curriculum map on every read.
    //   Q's own `year` is preferred (set in q-bank source); falls back
    //   to selectedYear when missing (legacy Qs / custom Qs).
    const completedAt = completedAtRef.current ?? Date.now();
    completedAtRef.current = completedAt;
    const detailedEntries = createAttemptEntries({ questions: autoQs, answers, sessionId: examSessionId,
      questionTimes: getQuestionTimes(), year: sessionYear, phase: sessionPhase, mode, now: completedAt });
    // Only answered questions count as practice (history, wrong pool, XP, streak).
    // The detailed log and the leaderboard payload still carry every question.
    let newEntries = answeredAttempts(detailedEntries).map(({ date, questionId, correct, subject, year, phase }) => ({ date, questionId, correct, subject, year, phase }));
    const eventOwner = user?.id ?? null;
    finishedEntriesRef.current = { owner: eventOwner, entries: newEntries, details: detailedEntries };
    import('./lib/study-event-log.js').then(async ({ appendStudyEvents }) => {
      const result = await appendStudyEvents(eventOwner, detailedEntries);
      if (!result.ok && eventContextRef.current.owner === eventOwner && eventContextRef.current.sessionId === examSessionId) {
        setDetailSaveError('รายละเอียดคำตอบยังเก็บถาวรไม่ได้ กรุณาสำรองรายละเอียดชุดนี้ก่อนปิดหน้า');
      }
      if (result.ok) {
        markExamDetailsSaved(window.localStorage, eventOwner, examSessionId);
        if (eventContextRef.current.owner === eventOwner && eventContextRef.current.sessionId === examSessionId) setDetailsSaved(true);
        if (eventOwner) (await import('./lib/study-event-sync.js')).syncStudyEvents(eventOwner);
      }
    }).catch(() => {
      if (eventContextRef.current.owner === eventOwner && eventContextRef.current.sessionId === examSessionId) {
        setDetailSaveError('ยังบันทึกรายละเอียดคำตอบไม่ได้ กรุณาสำรองรายละเอียดชุดนี้ก่อนปิดหน้า');
      }
    });
    const years = new Set(autoQs.map(q => q.year ?? yearForSubject(q.subject) ?? sessionYear));
    // The subject of the set that was graded, not the one on screen: a resumed
    // set, a share link or a Home launcher can leave App's subject state on
    // something else. One subject names the run; a mix is 'all', as the server
    // itself decides it.
    const runSubject = runSubjectFor(autoQs);
    // A redo round answers questions whose key was on screen a moment ago.
    // Its history still counts; a leaderboard run it is not.
    const runResult = user && autoQs.length && sessionKind !== 'redo' ? {
      id: examSessionId, user_id: user.id, mode, subject: runSubject,
      total: autoQs.length, correct, pct: Math.round(correct * 100 / autoQs.length),
      duration_sec: examStartTime ? Math.max(0, Math.round((completedAt - examStartTime) / 1000)) : 0,
      year: years.size === 1 ? [...years][0] : null, phase: sessionPhase ?? null,
      question_ids: autoQs.map(q => q.id),
      answers: Object.fromEntries(autoQs.map(q => [q.id, answers[q.id] ?? null])),
      question_versions: Object.fromEntries(detailedEntries.map(entry => [entry.questionId, entry.questionVersion])),
    } : null;
    let savedStreak = null;
    let streakBefore = null;
    let historyAfter = null;
    const saved = changeUserData(current => {
      const identity = entry => `${entry.date}:${entry.subject || ''}:${entry.questionId}`;
      const known = new Set(current.history.map(identity));
      newEntries = newEntries.filter(entry => !known.has(identity(entry)));
      const patch = { history: [...current.history, ...newEntries] };
      historyAfter = patch.history;
      if (newEntries.length) {
        streakBefore = streakRecord(current.streakData, current.history);
        savedStreak = updateStreak(streakBefore.lastDate, streakBefore.streak, streakBefore.freezeUsedAt);
        patch.streakData = savedStreak;
        if (runResult && !current.pendingExamResults.some(entry => entry.id === runResult.id)) {
          patch.pendingExamResults = [...current.pendingExamResults, runResult];
        }
      }
      return patch;
    });
    localSaveFailedRef.current = !saved.accepted;
    setExamSaveError(saved.accepted ? null : 'ยังบันทึกผลชุดนี้ในเครื่องไม่ได้ กรุณาลองใหม่หรือดาวน์โหลดข้อมูลสำรองก่อนออก');
    if (!saved.accepted) newEntries = [];

    // Streak counts DAYS THE USER ACTUALLY PRACTISED, so it moves here (a
    // finished set with graded answers) rather than when a set is opened.
    if (newEntries.length > 0) {
      const newStreak = savedStreak;
      // Streak-freeze used → flash a one-time toast so the user knows
      // their streak survived a skipped day. (UI surface in HomeView.)
      if (newStreak.freezeJustUsed) {
        try { window.dispatchEvent(new CustomEvent('vmx-streak-freeze-used', { detail: newStreak.streak })); } catch {}
      }
    }
    // What this set did to the day count, for its results page (the first
    // set of a day says so there; lib/streak-moment.js). Only a saved set.
    try {
      const week = newEntries.length > 0 ? weekTrack(historyAfter, completedAt) : null;
      const moment = week ? streakMoment(streakBefore, savedStreak) : null;
      stashStreakMoment(moment && { ...moment, week, usual: usualStudyTime(historyAfter, completedAt) }, completedAt);
      // Inside the Android app: today is done (its reminder and home-screen
      // widget follow). Undefined on the web.
      if (week) window.VetMockApp?.studyDay?.({ streak: savedStreak.streak, answeredToday: week.at(-1).count, day: week.at(-1).date });
    } catch { stashStreakMoment(null, completedAt); }

    // XP + Daily Quests + Night-rank promotion + Auto-promote wrong → SR.
    // Wrapped in try/catch so a single throw can't block the
    // navigate-to-results path that follows — gamification must never
    // break the core exam loop.
    try {
      for (const entry of newEntries) {
        const xpAmount = entry.correct ? XP_AWARDS.correctAnswer : XP_AWARDS.wrongAnswer;
        awardXp(xpAmount, 'exam');
        recordQuestEvent('answered', { subject: entry.subject, correct: entry.correct });
      }
      // Late-night rank ladder — ranks derive from history timestamps,
      // so promotion is computed by comparing before/after. Only an
      // upward move fires the event (ResultsView shows the banner);
      // a lower rank (history cleared / import) stays silent.
      const promo = computePromotion(history, newEntries);
      if (promo.promoted) {
        const detail = { from: promo.before, to: promo.after };
        // ResultsView is not mounted yet at this point (the view switches
        // below), so the event alone was never heard; the stash is what
        // the results page actually reads on mount.
        stashPromotion(detail);
        window.dispatchEvent(new CustomEvent(NIGHT_RANK_EVENT, { detail }));
      }
    } catch {}

    // Auto-promote — find Qs the user has gotten wrong ≥ 2 times across
    // ALL history (including these fresh entries) and inject a low-ease
    // SR card so they resurface tomorrow. Skips Qs that already have a
    // pending review so the queue doesn't grow unboundedly.
    try {
      const combinedHistory = [...history, ...newEntries];
      const candidates = findAutoPromoteCandidates({ history: combinedHistory, srCards, threshold: 2 });
      if (candidates.length > 0) {
        setSrCards((prev) => {
          const next = { ...prev };
          for (const cand of candidates) {
            // Don't clobber a card the user has already reviewed once —
            // findAutoPromoteCandidates already filtered pending ones,
            // but the totalReviews>0 guard catches edge cases.
            const existing = next[cand.questionId];
            if (existing && (existing.totalReviews || 0) > 0) continue;
            next[cand.questionId] = makeLowEaseCard(cand.questionId, { ease: 1.5 });
          }
          return next;
        });
      }
    } catch {}

    // Snapshot the session config so the '🔁 ทำซ้ำ' preset on HomeView
    // can replay the exact same exam shape (mode + subject + topic +
    // numQuestions + timer settings). Per-Q history alone doesn't carry
    // these — only auto-graded session settings need preservation.
    try {
      window.localStorage?.setItem('vmx-last-session-config', JSON.stringify({
        mode, subject: runSubjectFor(questions), topic, practiceMode, selectedYear: sessionYear, selectedPhase: sessionPhase,
        numQuestions, useTimer, timePerQ, questionCategory,
        savedAt: Date.now(),
        score: { correct, total: autoQs.length, pct: autoQs.length ? Math.round((correct * 100) / autoQs.length) : 0 },
      }));
    } catch {}

    // We used to clear `vmx-inflight-exam` here, but that left
    // submitted exams unrecoverable if the ResultsView chunk failed
    // to load (deploy mid-session 404, slow network, etc). Now we
    // tag the in-flight state as 'submitted' first; the user can
    // reload and ReviewView will replay the answers. ResultsView
    // does its own clear once it has actually mounted with score in
    // hand (see ResultsView's `useEffect` cleanup).
    try {
      window.localStorage?.setItem(inflightExamKey(eventOwner), JSON.stringify({
        questions, answers, currentIdx, questionDeadline: deadlineOnWall(questionDeadline), examStartTime, sessionId: examSessionId,
        ownerId: eventOwner, questionTimes: getQuestionTimes(), mode, practiceMode, useTimer, timePerQ,
        selectedYear: sessionYear, selectedPhase: sessionPhase, submitted: true, submittedAt: completedAt, pastOnly: sessionPastOnly,
        optionSeed: optionSeed(),
        localSaved: saved.accepted, detailsSaved: false, savedAt: Date.now(),
      }));
      inflightRef.current = null;
    } catch {}
    if (view === 'exam' && session.completedAt === null) {
      freshFinishRef.current = { sessionId: examSessionId, completedAt };
    }
    setView('results');
  };

  // Wire the finishExam ref so useExamSession's timer-tick effect can
  // call our finishExam on time-up. Must run AFTER finishExam is
  // declared. Reassigned on every render — that's fine, the ref is
  // stable; only its `.current` changes. The hook reads via callback
  // closure at fire time, so it always sees the latest finishExam.
  finishExamRef.current = finishExam;
  useEffect(() => {
    if (view === 'results' && session.completedAt && !finishedEntriesRef.current && !authLoading
      && session.sessionOwner === (user?.id ?? null)) {
      finishingRef.current = false;
      finishExamRef.current?.();
    }
  }, [view, session.completedAt, examSessionId, authLoading, user?.id]);
  const retryFinishedSave = () => {
    if (!localSaveFailedRef.current || finishedEntriesRef.current?.owner !== (user?.id ?? null)) return;
    finishingRef.current = false;
    finishExam();
  };
  const exportFinishedRecovery = async () => {
    const finished = finishedEntriesRef.current;
    if (!finished || finished.owner !== (user?.id ?? null)) return;
    const identity = entry => `${entry.date}:${entry.subject || ''}:${entry.questionId}`;
    const entries = new Map(history.map(entry => [identity(entry), entry]));
    for (const entry of finished.entries) entries.set(identity(entry), entry);
    downloadJSON({ version: '5.2', exportDate: new Date().toISOString(), bookmarks, history: [...entries.values()],
      notes, srCards, streakData, customQuestions, readingChecklist }, `vetmock-recovery-${Date.now()}.json`);
  };
  // A finished set whose result never reached the local store (changeUserData
  // refused: localSaved false on the in-flight record) has exactly one copy,
  // that record, and every path that starts another set under the same key
  // used to overwrite it without a word: แก้ข้อที่ผิด, ทำต่ออีก 5 ข้อ, a new
  // set from Home. Before any of those, offer another try at saving (while the
  // finished entries are still in memory) or a backup, and discard only on an
  // explicit second confirmation. Resolves true when the start may go ahead.
  const protectUnsavedResult = async (owner) => {
    let record = null;
    try { record = readOwnedExam(window.localStorage, owner); } catch { record = null; }
    const unsaved = unsavedResult(record);
    if (!unsaved) return true;
    const canRetry = localSaveFailedRef.current && finishedEntriesRef.current?.owner === owner;
    const first = await confirmDialog({
      title: 'ผลชุดก่อนยังไม่ได้บันทึก',
      body: `ชุดที่แล้ว ${unsaved.answered}/${unsaved.total} ข้อ ยังบันทึกในเครื่องไม่สำเร็จ และนี่คือสำเนาเดียว ถ้าเริ่มชุดใหม่ตอนนี้ ผลชุดนั้นจะหายไป`,
      confirmLabel: canRetry ? 'ลองบันทึกอีกครั้ง' : 'ดาวน์โหลดข้อมูลสำรอง',
      cancelLabel: canRetry ? 'ดาวน์โหลดข้อมูลสำรอง' : 'ยังไม่เริ่ม',
    });
    if ((eventContextRef.current?.owner ?? null) !== owner) return false;
    if (canRetry && first) {
      retryFinishedSave();
      let again = null;
      try { again = readOwnedExam(window.localStorage, owner); } catch { again = null; }
      if (!unsavedResult(again)) return true;
      await alertDialog('ยังบันทึกไม่ได้ ผลชุดนั้นยังเก็บไว้ในเครื่อง กลับไปหน้าผลเพื่อลองใหม่หรือดาวน์โหลดข้อมูลสำรอง');
      return false;
    }
    if (!canRetry && !first) return false;
    // The backup: the recovery export while the finished entries are still in
    // memory, else the record itself, which holds every answer.
    if (finishedEntriesRef.current?.owner === owner) await exportFinishedRecovery();
    else downloadJSON({ format: 'vetmock-unsaved-result-v1', exportDate: new Date().toISOString(), record }, `vetmock-unsaved-${Date.now()}.json`);
    if ((eventContextRef.current?.owner ?? null) !== owner) return false;
    return confirmDialog({
      title: 'เริ่มชุดใหม่ ทิ้งผลที่ยังไม่บันทึก?',
      body: 'ดาวน์โหลดข้อมูลสำรองแล้ว ถ้าเริ่มชุดใหม่ตอนนี้ สำเนาในเครื่องของผลชุดก่อนจะถูกแทนที่',
      confirmLabel: 'เริ่มชุดใหม่', cancelLabel: 'ยังไม่เริ่ม',
    });
  };
  unsavedGuardRef.current = protectUnsavedResult;

  const retryDetails = async () => {
    const finished = finishedEntriesRef.current;
    if (!finished || finished.owner !== (user?.id ?? null)) return;
    try {
      const { appendStudyEvents } = await import('./lib/study-event-log.js');
      const result = await appendStudyEvents(finished.owner, finished.details);
      if (result.ok && eventContextRef.current.owner === finished.owner) {
        setDetailSaveError(null);
        setDetailsSaved(true);
        markExamDetailsSaved(window.localStorage, finished.owner, examSessionId);
        if (finished.owner) (await import('./lib/study-event-sync.js')).syncStudyEvents(finished.owner);
      }
    } catch {}
  };
  const examSaveStatus = { ...examResultSync, owner: user?.id ?? null, sessionId: examSessionId,
    committed: !!finishedEntriesRef.current && !localSaveFailedRef.current && detailsSaved, retryDetails, localError: examSaveError,
    detailError: detailSaveError, retryLocal: retryFinishedSave, exportRecovery: exportFinishedRecovery,
    exportDetails: () => {
      const finished = finishedEntriesRef.current;
      if (finished?.owner === (user?.id ?? null)) downloadJSON({ format: 'vetmock-study-events-v1', events: finished.details }, `vetmock-session-${examSessionId}.json`);
    },
  };


  const toggleBookmark = (qId) => setBookmarks((bk) => bk.includes(qId) ? bk.filter((x) => x !== qId) : [...bk, qId]);
  // Notes are the one field a user edits a character at a time, and every
  // setNotes() is a synchronous localStorage commit of the whole dataset.
  // Measured on a 4x-throttled phone with a power-user store: 17.9 ms per
  // keystroke, i.e. a dropped frame on every letter, getting worse as the
  // store grows. So the draft lives in component state (instant, and the
  // textarea was already re-rendering per keystroke anyway) and the commit
  // is debounced. Anything that could lose the draft flushes first.
  const [notesDraft, setNotesDraft] = useState(null);
  const notesView = notesDraft || notes;
  const notesTimerRef = useRef(null);
  const notesDraftRef = useRef(null);
  notesDraftRef.current = notesDraft;

  // Which note keys this typing burst actually touched. The draft is built on
  // a snapshot of `notes` taken at the first keystroke, so committing it whole
  // wrote that stale snapshot back — and a note that arrived from another
  // device mid-burst was not in it, so the commit DELETED it. Applying only
  // the touched keys, against whatever the store holds at commit time, leaves
  // everything else alone.
  const notesTouchedRef = useRef(new Set());

  const flushNotes = useCallback(() => {
    if (notesTimerRef.current) { clearTimeout(notesTimerRef.current); notesTimerRef.current = null; }
    const draft = notesDraftRef.current;
    if (!draft) return;
    const touched = notesTouchedRef.current;
    notesTouchedRef.current = new Set();
    notesDraftRef.current = null;
    setNotes((current) => {
      const merged = { ...(current || {}) };
      for (const key of touched) {
        const value = draft[key];
        if (value === undefined) delete merged[key];
        else merged[key] = value;
      }
      return merged;
    });
    setNotesDraft(null);
  }, [setNotes]);

  const setNote = (qId, text) => {
    const base = notesDraftRef.current || notes;
    let next;
    if (text.trim()) next = { ...base, [qId]: text };
    else { const { [qId]: _drop, ...rest } = base; next = rest; }
    notesTouchedRef.current.add(qId);
    notesDraftRef.current = next;
    setNotesDraft(next);
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    notesTimerRef.current = setTimeout(flushNotes, 600);
  };

  // Leaving the question, closing the tab, or backgrounding the app all end
  // the typing burst — commit before the draft can be lost.
  useEffect(() => {
    const onHide = () => flushNotes();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      flushNotes();
    };
  }, [flushNotes]);
  useEffect(() => { flushNotes(); }, [currentIdx, view, flushNotes]);

  const score = useMemo(() => {
    // Split auto-graded vs writing for honest score reporting.
    // Writing questions are open-ended → counted separately so the
    // percentage reflects only what the engine could grade. Writing
    // gets graded against its rubric in Review.
    const autoQs = questions.filter((q) => !isWritingType(q));
    const writingQs = questions.filter((q) => isWritingType(q));
    const correct = autoQs.filter((q) => isCorrect(q, answers[q.id])).length;
    const writingAttempted = writingQs.filter((q) => {
      const ua = answers[q.id];
      return typeof ua === 'string' && ua.trim().length > 0;
    }).length;
    const totalAuto = autoQs.length;
    return {
      correct,
      total: totalAuto,
      pct: totalAuto ? Math.round((correct * 100) / totalAuto) : 0,
      writingTotal: writingQs.length,
      writingAttempted,
      // Combined total still used by some legacy callers
      totalAll: questions.length,
    };
  }, [questions, answers]);

  // answerCurrent · nextQ · prevQ · jumpToQ moved into useExamSession
  // 2026-05-27. Available via the destructure at the top of this
  // component. Identical behavior; same closure rules; the only
  // change is that they read state from the hook's own setters.

  // Open a governed article, landing on an exact section when the caller knows
  // one. The repo already decides which section answers each linked question
  // (QUESTION_LINKS carries a sectionId), and that judgement used to be thrown
  // away one call from delivery — dropping the reader at the top of an article
  // averaging a dozen sections, at the exact moment they had just lost a mark.
  // Push the article path before the large lazy KnowledgeView chunk mounts.
  // Besides making the link immediately shareable, this keeps history as one
  // atomic entry instead of relying on a later effect to rewrite `/`.
  const [wikiOpenNonce, setWikiOpenNonce] = useState(0);
  const openWiki = (subj, top, sectionId) => {
    setSubject(subj);
    setTopic(top);
    // Bump a counter as well as the values. The reader moves between the index
    // and its articles without writing App state, so after leaving an article
    // App still holds that article's subject/topic — asking for the same one
    // again set state to what it already was, React bailed out, and the
    // follow-the-props effect never fired: the student picked Rabies from the
    // palette and stayed on the index, with no way to get back in but a reload.
    setWikiOpenNonce((n) => n + 1);
    setView('knowledge', { path: wikiPath(subj, top, sectionId) });
  };

  // The notes, at one section of a topic: a picture of the tissue library leads to the words about it.
  const [noteSection, setNoteSection] = useState(notesRetryTarget?.section || null);
  const openNotes = (subj, top, sectionId) => {
    setSubject(subj);
    setTopic(top);
    setNoteSection(sectionId);
    setView('notes');
  };

  // Set when the reader opens a document from the library, so PdfAnnotateView
  // knows to stream it instead of showing its drag-drop empty state. Cleared
  // on the way out (below) — a stale value would silently reopen the last
  // library document when someone later picks "เขียนบน PDF" from the tools menu.
  const [libraryDoc, setLibraryDoc] = useState(null);
  const [pdfLibraryReturnPath, setPdfLibraryReturnPath] = useState(null);
  // Where the reader's back goes: the shelf, or the topic screen when a
  // lecturer's cover opened the deck's slides.
  const [pdfReturnView, setPdfReturnView] = useState('library');
  useEffect(() => {
    // The topic screen is an origin too: a lecturer's cover hands the deck
    // to the reader, and the view flips a render later than the payload.
    if (view !== 'pdf-annotate' && view !== 'library' && !READER_ORIGINS.has(view)) {
      if (libraryDoc) setLibraryDoc(null);
      if (pdfLibraryReturnPath) setPdfLibraryReturnPath(null);
    }
  }, [view, libraryDoc, pdfLibraryReturnPath]);
  // Leaving the reader by ANY route forgets the deck and where its back went.
  // Only the reader's own back button used to: after the bottom nav, the
  // sidebar or browser Back, "เขียนบน PDF" reopened the old deck, and
  // "เปิดคลังเอกสาร" in the empty reader returned to the last topic screen.
  // Only a transition out of the reader clears, so the render where a cover
  // has handed over its deck but the view has not flipped yet is untouched.
  const readerPrevViewRef = useRef(view);
  const readerReturnRef = useRef({ target: null, historyLength: 0 });
  useEffect(() => {
    const prev = readerPrevViewRef.current;
    readerPrevViewRef.current = view;
    if (leavesReader(prev, view)) {
      setLibraryDoc(null);
      setPdfLibraryReturnPath(null);
      setPdfReturnView('library');
      readerReturnRef.current = { target: null, historyLength: 0 };
    }
  }, [view]);
  // The reader is keyed by account, so a sign-out in another tab remounted it
  // as a guest still holding the deck the previous student had open. Close
  // the shelf document when a signed-in owner changes (sign-out, or another
  // account). Guest to signed-in keeps it: that is the "ต้องเข้าสู่ระบบ" deck
  // the student just signed in to read.
  const libraryOwnerRef = useRef(user?.id ?? null);
  // The account the reader last opened a deck for (null: a guest, or none yet).
  const deckOwnerRef = useRef(null);
  useEffect(() => { if (libraryDoc) deckOwnerRef.current = user?.id ?? null; }, [libraryDoc]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const prev = libraryOwnerRef.current;
    const next = user?.id ?? null;
    libraryOwnerRef.current = next;
    if (prev !== null && prev !== next) {
      // A deck a link named, closed by a sign-out: the page the link asked for
      // (dropped from the address once honoured) goes back, so signing in
      // again lands on it.
      if (next === null && libraryDoc?.fromUrl && libraryDoc.page && viewForAppPath(window.location.pathname) === 'pdf-annotate') {
        try { window.history.replaceState(window.history.state, '', readerUrl(libraryDoc.slug, libraryDoc.page)); } catch { /* the deck still reopens, at its first page */ }
      }
      setLibraryDoc(null);
      setPdfLibraryReturnPath(null);
    }
    // The reader's address names the deck too, and would reopen it below for
    // whoever signs in next. It is cleared when another account arrives for a
    // deck that was open for someone else. A sign-out, a session the server
    // ended, or a link not opened yet keeps it, so signing in (again) lands on
    // the deck: clearing it there sent a student from a VetMock AI link
    // through the wall to an empty reader.
    const owner = deckOwnerRef.current;
    if (next !== null && owner !== null && owner !== next) {
      deckOwnerRef.current = null;
      if (viewForAppPath(window.location.pathname) === 'pdf-annotate' && readerTarget(window.location.search)) {
        try { window.history.replaceState(window.history.state, '', appPathForView('pdf-annotate')); } catch { /* the deck stays closed in state */ }
      }
    }
  }, [user?.id]);
  // A reload, browser Forward, iOS reloading a tab it killed, or a link from
  // VetMock AI names a deck in the reader's address (readerUrl). The reader
  // looks the row up itself, so its own loading panel shows at once. A page
  // asked for by a link is honoured once, and so is the open ticket a VetMock
  // AI link carries; the address then drops both, so a later reload resumes
  // where the student stopped reading. Behind the Chula wall it waits for the
  // wall to open: the address survives sign-in, and a guest's mint would only
  // be refused.
  useEffect(() => {
    if (view !== 'pdf-annotate' || libraryDoc || wall.state !== 'open') return;
    if (viewForAppPath(window.location.pathname) !== 'pdf-annotate') return;
    const target = readerTarget(window.location.search);
    if (!target) return;
    setLibraryDoc({ slug: target.slug, page: target.page, ticket: target.ticket, fromUrl: true });
    if (target.page || target.ticket) {
      try { window.history.replaceState(window.history.state, '', readerUrl(target.slug)); } catch { /* the page is still asked for once */ }
    }
  }, [view, libraryDoc, wall.state]);

  const openLibraryReader = (doc = null) => {
    // Local files and shelf documents use the same reader. Explicitly clear
    // the remote payload so opening a personal file never reopens an old deck.
    setLibraryDoc(doc);
    // The topic screen, the wrap-up and a VetWiki article open decks; the
    // reader's back returns to whichever it was.
    const origin = READER_ORIGINS.has(view) ? view : 'library';
    setPdfReturnView(origin);
    setPdfLibraryReturnPath(view === 'library' || origin !== 'library'
      ? window.location.pathname + window.location.search
      : '/app/library');
    // A "เอกสารที่เกี่ยวข้อง" row names its topic so the way back can reopen
    // that list; the history length says whether the origin is still the
    // entry right behind the reader.
    readerReturnRef.current = {
      target: doc?.returnTarget || null,
      historyLength: typeof window !== 'undefined' ? window.history.length + 1 : 0,
    };
    // The deck's own address, so a reload or Forward reopens it (readerUrl).
    const path = doc?.slug ? readerUrl(doc.slug) : appPathForView('pdf-annotate');
    // Already reading (the palette opened another deck): setView keeps this
    // history entry, so it is renamed here.
    if (view === 'pdf-annotate') {
      try { window.history.replaceState(window.history.state, '', path); } catch { /* the deck still opens */ }
    }
    setView('pdf-annotate', { path });
  };
  // The empty reader's "เปิดคลังเอกสาร" and a shelf file under ไฟล์ล่าสุด go
  // to the shelf. returnToLibrary is the way BACK, to wherever the open deck
  // came from; with no deck open, that origin is stale.
  const openLibraryFromReader = () => {
    setLibraryDoc(null);
    setPdfLibraryReturnPath(null);
    setPdfReturnView('library');
    setView('library');
  };
  const returnToLibrary = () => {
    const path = pdfLibraryReturnPath || '/app/library';
    const target = pdfReturnView;
    const { target: relatedTarget, historyLength } = readerReturnRef.current;
    if (relatedTarget) markRelatedReturn(relatedTarget);
    // The origin is the entry right behind the reader: step back to it, so
    // browser Back afterwards does not land on an emptied reader. popstate
    // restores the view (and a wiki article's subject and topic from its URL).
    if (READER_ORIGINS.has(target) && window.history.state?.vmxView === 'pdf-annotate'
      && window.history.length === historyLength) {
      window.history.back();
      return;
    }
    // Otherwise go forward to it. A VetWiki article opens from its own URL:
    // App's subject/topic may still name the article the student started on.
    const wiki = parseWikiPath(path.split('?')[0]);
    if (wiki.isWiki && wiki.subject && wiki.topic) {
      setSubject(wiki.subject);
      setTopic(wiki.topic);
    }
    setLibraryDoc(null);
    setPdfLibraryReturnPath(null);
    setPdfReturnView('library');
    setView(target, { path });
  };

  // Read from the entry, so Back, Forward and a reload keep it. Only the
  // tool's own entry counts: the exam guard re-pushes the entry it lands on,
  // copying the flag into an exam entry, and Back from there then landed on
  // the timer itself (the first tap did nothing).
  const ownRestEntry = (v) => REST_TOOLS.has(v) && typeof window !== 'undefined'
    && window.history.state?.vmxRestReturn === true && window.history.state?.vmxView === v;
  const restReturn = ownRestEntry(view);
  const leaveRestTool = () => {
    if (!ownRestEntry(viewRef.current)) { goHome(); return; }
    if (restLeavingRef.current) return;
    restLeavingRef.current = true;
    window.history.back();
  };

  const goHome = () => {
    // Park the set as it stands right now. The autosave is throttled, and its
    // savedAt is what a resumed clock counts from: without this the resumed
    // set lost up to three seconds of answers and got back time it had spent.
    if (!writeInflight()) return;
    setView('home', HOME_AFRESH.has(viewRef.current) ? null : { back: true });
    finishingRef.current = false; // clear the finish latch on leaving
    // Reset exam runtime (clears questions/answers/currentIdx + timer)
    session.resetSession();
    setPracticeMode('all'); setMode('quick'); setActiveGroup(null); setTopic(null);
    // The parked exam is deliberately LEFT ALONE here.
    //
    // This used to `removeItem('vmx-inflight-exam')` on the grounds that the
    // user "explicitly chose to leave". They did not: goHome is what the home
    // tab and every BackBar in the app call (see lib/nav.js), so tapping home
    // from a stat screen silently destroyed a half-finished mock — 31 of 50
    // answered, no prompt, no undo. Discarding the set is a real action with a
    // real confirmation, and it already exists: dismissPendingExam.
    //
    // Leaving the key costs nothing. It expires after 6 hours, ResultsView
    // clears it once a score has actually been rendered, and the resume offer
    // is opt-in.
    // Strip share-link query so a refresh from home doesn't bounce
    // back into the shared exam.
    try {
      if (
        window.location.search.includes('qset=')
        || window.location.search.includes('sc=')
        || window.location.search.includes('by=')
        || window.location.search.includes('t=')
      ) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {}
    // Round 2B: clear challenge sender info — user left the challenge.
    setChallengeSender(null);
  };

  const goBackFromConfig = () => {
    if (subject && subject !== 'all' && !USER_CURATED_MODES.has(configPracticeMode)) {
      setView('topic-select', { back: true });
      return;
    }
    goHome();
  };

  const handleSignOut = async () => {
    if (!(await confirmDialog({ title: 'ออกจากระบบ?', confirmLabel: 'ออกจากระบบ' }))) return;
    try {
      await signOut();
      goHome();
    } catch {
      alertDialog('ออกจากระบบไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่');
    }
  };

  // Safety net for the removed Mock demo-stub: if stale browser history
  // pops back to 'mock-exam'/'mock-results', bounce to home instead of a
  // dead/blank view. (New Mock Exam nav goes through 'config' → real exam.)
  useEffect(() => {
    if (['mock-exam', 'mock-results', 'domain-detail', 'wiki-public'].includes(view)) goHome();
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Mock Exam" preset — one handler shared by the desktop Sidebar and the
  // mobile BottomNav (same preset as HomeView's "Exam Mode" card): a real
  // 50-Q × 60s cross-subject timed exam through the config → engine flow.
  const startMockExam = () => {
    setMode('exam');
    setSubject('all');
    // A topic left over from browsing one subject silently scoped this
    // cross-subject set to it: the config screen said รวมทุกวิชา while the pool
    // had been filtered down to that one topic, and nothing on screen showed
    // the topic was still applied.
    setTopic(null);
    setPracticeMode('all');
    setNumQuestions(50);
    setUseTimer(true);
    setTimePerQ(60);
    setView('config');
  };
  // The bar's and the rail's โหมดสอบ. The set is drawn from the year's banks,
  // so a visitor who never picked a year is asked first and the set opens once
  // the picks reach Home, as the landing's own button does (goLanding below).
  // The landing is not marked seen: a tap inside the app never showed it.
  const navMockExam = () => {
    if (selectedYearStored != null) { startMockExam(); return; }
    landingIntentRef.current = { kind: 'mock-exam' };
    setView('year-select');
  };
  const navHandlers = { setView, goHome, setSubject, setPracticeMode, setMode, onMockExam: navMockExam };
  const navIntent = (id) => {
    const next = id === 'mock-exam' ? (selectedYearStored == null ? 'year-select' : 'config') : id;
    return next === view ? undefined : viewIntentProps(next);
  };

  // Replay an arbitrary slice of questions as a fresh exam round.
  // Used by ResultsView "redo wrong" — passes the wrong-only subset.
  // The CORE state shape (questions/answers/currentIdx/timer cleared)
  // is handled by session.replayQuestions; the App-only side effects
  // (setUseTimer false → redo rounds run untimed, setView('exam') →
  // route transition) wrap around it.
  // `redo` marks the results page's "แก้ข้อที่ผิด" round: the key to every
  // question in it was just on screen, so it runs in practice mode with
  // feedback and does not count as a run (see finishExam and ResultsView).
  // Any round drops a friend's challenge: that belonged to the set its link
  // opened, and carried over it compared an unrelated score with theirs.
  const replayQuestions = useCallback(async (qs, { redo = false } = {}) => {
    if (!Array.isArray(qs) || qs.length === 0) return;
    const requestOwner = eventContextRef.current?.owner ?? null;
    // A parked mock (the Home "ทำต่อ" card) sits under the very key this round
    // is about to autosave to. Ask before throwing it away, as goHome does.
    // Owner and view come from refs: this callback is memoised once.
    if (viewRef.current !== 'exam') {
      // The result just shown may be the only copy of itself (a refused local
      // save); the guard offers a retry or a backup before this round replaces it.
      if (!(await unsavedGuardRef.current(requestOwner))) return;
      let work = null;
      try { work = unfinishedWork(readOwnedExam(window.localStorage, requestOwner)); } catch { work = null; }
      if (work) {
        const ok = await confirmDialog({
          title: 'มีชุดข้อสอบที่ทำค้างไว้',
          body: `ทำไว้ ${work.answered}/${work.total} ข้อ ถ้าเปิดข้อนี้ตอนนี้ ชุดนั้นจะถูกทิ้ง`,
          confirmLabel: 'เปิดข้อนี้ ทิ้งชุดเดิม', cancelLabel: 'กลับไปทำชุดเดิม',
        });
        if (!ok) return;
      }
    }
    // The chosen questions belong to the owner who opened the confirmation.
    if ((eventContextRef.current?.owner ?? null) !== requestOwner) return;
    finishingRef.current = false; // arm the finish latch for the redo round
    setSessionKind(redo ? 'redo' : 'normal');
    // A redo round is the set it came from, continued; any other round (the
    // daily question, a glossary card's questions) is drawn from nothing.
    if (!redo) setSessionPastOnly(false);
    setMode('quick');
    setChallengeSender(null);
    setUseTimer(false); // redo rounds never on a clock — focused review
    // Through the ref, NOT the closure. This callback is memoised once, so a
    // direct `session.replayQuestions` was the first render's binding, whose
    // ownerId was null because auth had not resolved yet. It stamped
    // sessionOwner=null on every redo round, and finishExam then refused to
    // submit with "บัญชีเปลี่ยนระหว่างทำข้อสอบ" — so a signed-in student could
    // redo their wrong questions but never see the results page. Same fault as
    // the finishTourStart fix above, reached through a different caller.
    const scope = redo ? sessionRef.current.scope : eventContextRef.current.studyScope;
    sessionRef.current.replayQuestions(qs, scope);
    setView('exam');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setView stable; session via sessionRef
  }, []);

  // Open ONE named question as a single-question round.
  //
  // A pin, a palette hit and a question note all name a specific question, but
  // every one of them routed to a pool instead: the id was dropped and the
  // student landed in their bookmarks (or an empty set, if they had none). This
  // is the missing destination — "the thing you chose", not "the page that kind
  // of thing lives on".
  //
  // NOT memoized: it reads customQuestions and the question bank through the
  // current render, and an empty-dep useCallback here would pin the first
  // render's empty bank forever — the same trap that once stamped a null owner
  // onto a whole exam set.
  const replayWrongRound = useCallback((qs) => replayQuestions(qs, { redo: true }), [replayQuestions]);

  const openQuestionById = async (id) => {
    if (id == null || id === '') return false;
    const requestOwner = eventContextRef.current?.owner ?? null;
    // Compare as strings. Bank ids are numbers, but the callers are storage
    // keys: a note is keyed by question id in a localStorage OBJECT, so it
    // comes back as "900" and never matched the numeric 900 — every note in
    // the palette missed, downloaded the whole bank looking again, and then
    // dropped the student in the bookmarks pool. Pins have the same shape.
    const wanted = String(id);
    // The delivery gate applies here too: a pin or note from before a key was
    // held back must not open the question the exam pool refuses to serve.
    const find = () => [...QB, ...customQuestions].find((q) => String(q.id) === wanted && isQuestionDeliverable(q));
    let q = find();
    // A pin can name a question from another year, so load the rest of the
    // bank before concluding it is gone.
    if (!q && !isQBFullyLoaded()) {
      let loadFailed = false;
      try { await loadQB(); } catch { loadFailed = true; }
      // Consume an obsolete request so its caller cannot navigate the next
      // account to a not-found fallback, just as cancelling a replay does.
      if ((eventContextRef.current?.owner ?? null) !== requestOwner) return true;
      q = find();
      // The bank did not download, so the question may well still exist:
      // say that here, rather than let the caller report it removed and move
      // the student to another set.
      if (!q && loadFailed) {
        void alertDialog('โหลดคลังข้อสอบไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง');
        return true;
      }
    }
    if (!q) return false;
    replayQuestions([q]);
    return true;
  };

  // currentQ / currentAnswer destructured from useExamSession at top of
  // component (2026-05-27 refactor). Only isBookmarked stays local
  // because bookmarks is App-owned (cross-session user data).
  const isBookmarked = currentQ ? bookmarks.includes(currentQ.id) : false;

  // ── Landing → real app handlers ──────────────────────────────────
  // Marks the landing as seen (so returning visitors skip it) and drops
  // the visitor into the normal entry: year-select if they've never
  // picked a year, else home. No new flow — the real front door.
  const leaveLandingTo = (next) => {
    try { window.localStorage?.setItem('vmx-seen-landing', '1'); } catch {}
    setView(next);
  };
  const landingEntry = selectedYearStored == null ? 'year-select' : 'home';
  const landingEnterApp = () => leaveLandingTo(landingEntry);

  // ── Landing CTAs land where they promise ─────────────────────────────
  // Every landing CTA used to call onEnterApp, so "Start a Mock Exam",
  // "Enter Panic Mode" and the Lab CTA all dumped the user on the generic
  // year picker — the page advertised destinations the click never reached.
  // Now each runs its real destination. A first-time visitor still has to
  // pick a year first (the questions are year-scoped), so the intent is
  // parked and replayed once they arrive at home.
  const landingIntentRef = useRef(null);
  const runLandingIntent = (intent) => {
    if (intent?.kind === 'mock-exam') { startMockExam(); return; }
    if (intent?.kind === 'panic') { startPanicSession(intent.timeKey); return; }
    if (intent?.kind === 'lab') { setView('lab'); return; }
  };
  const goLanding = (intent) => {
    try { window.localStorage?.setItem('vmx-seen-landing', '1'); } catch {}
    // The button just pressed outranks a link opened earlier in the tab: that
    // link's page must not take the picks this button now waits for.
    takeFrontDoorReturn();
    // Practical Imaging is year-agnostic, so first-time visitors can use it
    // immediately. Question-based intents still wait for a year selection.
    if (intent?.kind === 'lab') {
      runLandingIntent(intent);
      return;
    }
    if (selectedYearStored == null) {
      landingIntentRef.current = intent;   // replayed on arrival at home
      setView('year-select');
      return;
    }
    runLandingIntent(intent);
  };
  useEffect(() => {
    if (view !== 'home' || !landingIntentRef.current) return;
    const intent = landingIntentRef.current;
    landingIntentRef.current = null;
    runLandingIntent(intent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  // Panic Mode — real, not a mock-up: a timed cram sized to the time the
  // user says they have left, drawn from their weak topics when there's
  // enough history to know them (that's the page's "prioritised for you"),
  // otherwise a cross-subject set so a first-time user isn't handed an
  // empty pool.
  const startPanicSession = (timeKey = '30') => {
    const n = PANIC_SIZE[timeKey] || PANIC_SIZE['30'];
    startExam({
      mode: 'quick',
      subject: 'all',
      topic: null,
      practiceMode: 'all',
      questionCategory: 'all',
      numQuestions: n,
      useTimer: timeKey !== 'tonight',
      timePerQ: 60,
      // The size here is what the student SAID they had time for, so it
      // stays; which questions fill it is panicPool's decision.
      panicPool: true,
    });
  };
  // The same cram, scoped to ONE subject. The cross-subject Panic above is for
  // "my exam is tomorrow and I do not know where to start"; this one is for
  // "the สุขศาสตร์น้ำนม paper is tomorrow", where questions from equine repro
  // are not revision, they are noise.
  //
  // It is NOT cut to a fixed size. The card opened a 25-question set because
  // it passed no time and 30 minutes was the default — a number that appeared
  // nowhere and had nothing to do with the subject. What Panic holds for a
  // subject is a real quantity (237 for สุขศาสตร์น้ำนม, 23 for คลินิกสัตว์น้ำ),
  // the card prints it, and the session serves all of it in priority order.
  // Panic used to start the set on the spot with the count, the clock and the
  // reveal fixed, so there was no way to say "ten questions" or "show me the
  // answer after each one" — the two controls every other practice route has.
  // It now lands on the same config screen with the panic pool armed and its
  // own defaults filled in, which is one more tap and no lost choices.
  const startSubjectPanic = (subjectId) => {
    if (!subjectId) return;
    setMode('quick');
    setSubject(subjectId);
    setTopic(null);
    setPracticeMode('all');
    setQuestionCategory('all');
    setNumQuestions(PANIC_SUBJECT_MAX);
    setUseTimer(true);
    setTimePerQ(60);
    setPanicPending(true);
    setView('config');
  };
  // One lecturer's part of the paper, in that lecturer's format. The card
  // already names the topics and the format, so both go straight in as
  // overrides and the config screen is skipped: there is nothing left for it
  // to ask. A single deck keeps `topic` set so the results screen names it.
  const startLecturerPractice = ({ subjectId, topics, questionCategory: category, numQuestions: wanted, pastPaperOnly = false }) => {
    if (!subjectId || !Array.isArray(topics) || !topics.length) return;
    startExam({
      mode: 'quick',
      subject: subjectId,
      // The pool comes from onlyTopics, not the single-topic branch: a
      // session's matching set sits under one disease and names the rest
      // in `topics`, which only the onlyTopics filter reads.
      topic: null,
      practiceMode: 'all',
      questionCategory: category || 'all',
      onlyTopics: topics,
      onlyPastPaper: pastPaperOnly,
      numQuestions: wanted || PANIC_SUBJECT_MAX,
      useTimer: category !== 'writing',
      timePerQ: category === 'tf' ? 45 : 60,
      selectedPhase: paperPhase,
    });
  };
  // A predicted paper (PredictSet): its exact questions in print order. One
  // part practises like a lecturer card; the whole paper runs as an exam on
  // the paper's own clock, answers at the end.
  const startPredictSet = ({ subjectId, ids, whole = false, timePerQ: perQ = 60, budget = null, timed = true }) => {
    if (!subjectId || !Array.isArray(ids) || !ids.length) return;
    startExam({
      mode: whole ? 'exam' : 'quick',
      subject: subjectId,
      topic: null,
      practiceMode: 'all',
      onlyIds: ids,
      keepOrder: true,
      // The list is the set: a Panic or past-paper switch still armed must not re-rank or narrow it.
      panicPool: false,
      onlyPastPaper: false,
      // A written part runs untimed, like a lecturer's written set: a clock
      // would move on, or submit, in the middle of an answer.
      useTimer: whole || timed,
      // The whole paper runs on the paper's own length, a part on a per-question allowance.
      ...(whole ? { budget } : { timePerQ: perQ }),
    });
  };
  // The pre-exam wrap-up of one subject (WrapUpView). The subject is set so
  // that "ฝึกหัวข้อนี้" and the reader's way back land on that subject.
  const openWrapUp = (subjectId, name = '') => {
    if (!subjectId) return;
    setWrapup({ subject: subjectId, name });
    setSubject(subjectId);
    setView('wrapup');
  };
  // Pick a real subject from the landing → the exact sequence a subject
  // card uses in HomeView (reset practiceMode, set subject, topic-select).
  const landingPickSubject = (year, subjectId) => {
    try { window.localStorage?.setItem('vmx-seen-landing', '1'); } catch {}
    // A pick belongs to the year it was made for, so another year starts with
    // none rather than re-reading this one's (lib/current-phase.js).
    if (year != null) {
      if (Number(year) !== Number(selectedYear)) setSelectedPhase(null, { forYear: year });
      setSelectedYear(year);
    }
    setMode('quick');
    setPracticeMode('all');
    setSubject(subjectId);
    setTopic(null);
    setView('topic-select');
  };
  const landingOpenAuth = () => leaveLandingTo(hasSupabase ? 'auth' : 'year-select');
  const landingConsent = (choice, prefs) => {
    setConsent(choice);
    if (prefs) setConsentPrefs(prefs);
  };

  // Behind the wall the landing's buttons lead to sign-in first: an exam started
  // as a guest could not be submitted by the account that signs in. Its copy
  // assumes the wall until the switch answers, as the gate does ('checking'):
  // keyed on === true, a first visit read "no sign-up needed", then the Chula line.
  const landingLocked = wall.state !== 'open';
  const toWall = () => leaveLandingTo('home');
  if (view === 'landing') {
    return (
      <>
        <TopLoadingBar />
        <ErrorBoundary onReset={goHome}>
        <Suspense fallback={<ViewFallback />}>
          <LandingView
            onEnterApp={landingLocked ? toWall : landingEnterApp}
            enterIntent={landingLocked ? undefined : viewIntentProps(landingEntry)}
            onStartMockExam={landingLocked ? toWall : () => goLanding({ kind: 'mock-exam' })}
            onStartPanic={landingLocked ? toWall : (timeKey) => goLanding({ kind: 'panic', timeKey })}
            onOpenLab={landingLocked ? toWall : () => goLanding({ kind: 'lab' })}
            onPickSubject={landingLocked ? toWall : landingPickSubject}
            chulaOnly={wall.enforce !== false}
            onOpenAuth={landingOpenAuth}
            onSignIn={wall.enforce === true ? () => leaveLandingTo('home') : undefined}
            onGoogle={() => { signInWithGoogle().catch(() => landingOpenAuth()); }}
            onMagicLink={(email) => signInWithMagicLink(email)}
            hasSupabase={hasSupabase}
            theme={theme}
            onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
            season={season}
            onToggleSeason={() => setSeasonPref(season === SEASON_CHRISTMAS ? SEASON_OFF : SEASON_CHRISTMAS)}
            lang={landingLang}
            onSetLang={setLandingLang}
            consent={consent}
            onConsent={landingConsent}
          >
          </LandingView>
          <ViewEntry view={view} returnScrollRef={returnScrollRef} />
        </Suspense>
        </ErrorBoundary>
        {analyticsAllowed && analyticsReady && !IS_LOCAL_HOST && (
          <OptionalFeature>
            <Analytics />
            <SpeedInsights />
          </OptionalFeature>
        )}
      </>
    );
  }

  if (wall.state !== 'open' && !GATE_PUBLIC_VIEWS.has(view)) {
    return (
      <ErrorBoundary onReset={() => leaveFor(() => window.location.reload())}>
        <Suspense fallback={<div style={{ minHeight: '100dvh', background: 'var(--clr-bg)' }} aria-busy="true" />}>
          <ChulaGateView wall={wall} user={user} onAbout={() => setView('landing')} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <MochiProvider view={view} mode={mode}>
      {/* Global CSS now loaded via `import './styles.css'` at the top of
          this file (Vite injects it) — no more <style>{STYLES}</style>. */}
      <TopLoadingBar />
      {wall.welcome && user && (
        <Suspense fallback={null}><ChulaGateExit user={user} onDone={wall.doneWelcome} /></Suspense>
      )}
      {/* Once per account, on Home only: never over an exam, a set, a set
          waiting to resume, the wall's welcome or the tour. This is the cheap
          half of the gate, so the first load carries none of it; the step's
          own chunk applies the whole rule (lib/identity-gate.js). */}
      {((user && view === 'home' && !pendingResume && !wall.welcome && !tourOpen && !identityClosed
        && profile?.id === user.id && profile?.created_at && !user.user_metadata?.identity_intro_done)
        || (user && !identityClosed && identityShown === user.id)) && (
        <Suspense fallback={null}>
          <IdentityStep user={user} profile={profile} view={view} onSaved={(next) => setProfile(next)} onClose={() => setIdentityClosed(true)} onShown={() => setIdentityShown(user.id)} />
        </Suspense>
      )}
      {/* A pending decision belongs to the view and account that opened it. */}
      <DialogHost scope={view} owner={user?.id ?? null} />
      {/* `is-focus` = the bottom nav is not rendered for this view, so the
          space normally reserved for it is dead weight (58px of it, on every
          exam screen). See the .vmx-app padding rule in styles.css. */}
      <div className={`vmx-app${FOCUS_VIEWS.has(view) ? ' is-focus' : ''}`}>
        <div className="vmx-stage" aria-hidden="true" />
        {/* Skip-to-main link — keyboard/screen-reader only, visible on
            focus so sighted users don't see it. First in DOM order on
            purpose: rendered after the sidebar it was the thirteenth tab
            stop on desktop, with nothing left to skip. It is position:fixed,
            so moving it changes nothing visually. */}
        {/* Focus without a history entry: the #main entry carried no state, so
            the timer's back control said พักใจ and went Home. */}
        <a href="#main" className="vmx-skip-link" onClick={(event) => { event.preventDefault(); document.getElementById('main')?.focus(); }}>ข้ามไปเนื้อหาหลัก</a>
        {!FOCUS_VIEWS.has(view) && (
          <Sidebar
            view={view}
            setView={setView}
            goHome={goHome}
            setSubject={setSubject}
            setPracticeMode={setPracticeMode}
            setMode={setMode}
            onMockExam={navMockExam}
            intentFor={navIntent}
            signedIn={!!user}
            hasSupabase={hasSupabase}
            scaffold={Boolean(YEARS.find((year) => year.id === selectedYear)?.scaffold)}
            setPaletteOpen={setPaletteOpen}
            selectedYear={selectedYear}
            season={season}
          />
        )}
        <div className="vmx-container">
          {/* Network-status banner — shown when offline OR briefly after
              regaining connectivity. The "Play game" action lives on a
              dedicated button so a stray tap on the banner text doesn't
              navigate accidentally (used to be a div-wide onClick which
              hijacked any tap, including swipe-to-scroll on iOS). */}
          {view === 'exam' && inflightSaveFailed && !['LOCAL_READ_FAILED', 'LOCAL_WRITE_FAILED'].includes(userDataSync.error?.code) && (
            <SyncStatusNotice
              online={networkOnline}
              justChanged={false}
              signedIn={false}
              sync={{ error: { code: 'LOCAL_WRITE_FAILED', message: INFLIGHT_SAVE_FAILED } }}
            />
          )}
          {view !== 'offline-game' && (view !== 'exam' || ['LOCAL_READ_FAILED', 'LOCAL_WRITE_FAILED'].includes(userDataSync.error?.code)) && (
            <SyncStatusNotice
              online={networkOnline}
              justChanged={networkJustChanged}
              signedIn={Boolean(user)}
              bar={!FOCUS_VIEWS.has(view)}
              sync={userDataSync}
              onRetry={userDataSync.retry}
              onOfflineGame={() => setView('offline-game')}
            />
          )}

          {/* Header — hidden on full-screen / focus views (exam in progress,
              results, review, auth) so user isn't tempted to navigate away
              mid-session and so the result/review pages don't have nav
              chrome competing with the data presentation.
              Also hidden on year-select to avoid a confusing logo→home
              click when the user hasn't picked a year yet.
              Body extracted to components/HeaderBar.jsx 2026-05-27. */}
          {!FOCUS_VIEWS.has(view) && (
            <HeaderBar
              view={view}
              setView={setView}
              goHome={goHome}
              selectedYear={selectedYear}
              selectedYearStored={selectedYearStored}
              selectedPhase={selectedPhase}
              phaseStatus={phaseStatus}
              openScope={openScope}
              warmScope={warmScope}
              setPaletteOpen={setPaletteOpen}
              bookmarks={bookmarks}
              setPracticeMode={setPracticeMode}
              setMode={setMode}
              streakData={streakData}
              history={history}
              srCards={srCards}
              online={networkOnline}
              accountAway={Boolean(user) && ['offline', 'error'].includes(userDataSync.phase)}
              xpReady={Boolean(user) && ['synced', 'pending'].includes(userDataSync.phase)}
              user={user}
              accountReading={authLoading}
              profile={profile}
              handleSignOut={handleSignOut}
              theme={theme}
              themePref={themePref}
              setTheme={setTheme}
              palette={palette}
              setPalette={setPalette}
              season={season}
              setSeasonPref={setSeasonPref}
              uiLang={landingLang}
              setUiLang={setLandingLang}
              onSketch={() => setSketchOpen(true)}
            />
          )}

          {/* Async-challenge sender banner — Round 2B 2026-05-18.
              Visible during the set so the receiver knows what score to
              beat; the results draw the two scores beside each other.
              Cleared by goHome or a new session. */}
          {challengeSender && view === 'exam' && (
            <div
              role="status"
              style={{
                marginBottom: 12,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'var(--clr-surface)',
                border: '1px solid var(--clr-gold, #b88940)',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--clr-gold-text)' }} aria-hidden="true"><NavIcon name="users" size={20} /></span>
              <div style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--clr-ink)' }}>
                <strong translate={challengeSender.senderName ? 'no' : undefined}>{challengeSender.senderName || 'เพื่อน'}</strong>{' '}
                ท้าคุณ
                {challengeSender.senderScore
                  ? <>, ผู้ส่งได้ <strong>{challengeSender.senderScore.correct}/{challengeSender.senderScore.total}</strong>
                    {Number.isFinite(challengeSender.senderTimeSec) && challengeSender.senderTimeSec > 0
                      ? <> ใน <strong>{Math.floor(challengeSender.senderTimeSec / 60)}:{String(Math.floor(challengeSender.senderTimeSec % 60)).padStart(2, '0')}</strong></>
                      : null}
                    </>
                  : <>, ลองทำชุดเดียวกัน</>}
              </div>
            </div>
          )}
          {/* Palm a11y audit 2026-05-20: add `<main>` landmark so screen
              readers can jump past the header chrome to the active view.
              Skip-link below the header lets keyboard users do the same. */}
          <main
            id="main"
            // Which view App is showing, for tests (tests/e2e/route-sweep.spec.js).
            data-view={view}
            data-paper-active={paperActive ? '' : undefined}
            tabIndex={-1}
            className={`vmx-main${WIDE_VIEWS.has(view) ? ' vmx-main--wide' : ''}`}
            style={{ outline: 'none' }}
          >
          {unknownRoute && view === 'home' && (
            <div
              role="status"
              style={{
                marginBottom: 12, padding: '10px 14px', borderRadius: 12,
                background: 'var(--clr-surface)', border: '1px solid var(--clr-border)',
                display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
              }}
            >
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--clr-ink)' }}>
                ไม่พบหน้าที่เปิด จึงพามาหน้าแรกให้
              </span>
              <button type="button" className="vmx-btn vmx-btn-sm" style={{ minHeight: 44 }} onClick={() => setUnknownRoute(false)}>
                ปิด
              </button>
            </div>
          )}
          {/* A year-scoped page is not drawn with the default year while the
              year gate above opens the picker in its place. */}
          {authLoading || yearGateFor(view, selectedYearStored) ? <ViewFallback /> : (
            <ErrorBoundary onReset={goHome} key={view}>
            <Suspense fallback={<ViewFallback />}>
              {AUTH_REQUIRED_VIEWS.has(view) && !user && (
                <AuthRequiredState page={viewTitle(view)} onSignIn={() => setView('auth')} onHome={goHome} />
              )}
              {view === 'home' && <HomeView {...{ setView, openScope, setMode, setSubject, setTopic, setPracticeMode, setNumQuestions, setUseTimer, setTimePerQ, startExam, replayQuestions, srCards, bookmarks, customQuestions, user, profile, readingChecklist, onlineCount, onlineStatus, selectedYear, setSelectedYear, selectedPhase, setSelectedPhase, phaseStatus, pendingResume: resumeBusy && pendingResume ? { ...pendingResume, busy: true } : pendingResume, resumePendingExam, dismissPendingExam, history, streakData, setFeedbackPrefill, onSketch: () => setSketchOpen(true), onVoiceSettings: () => setVoiceSettingsOpen(true), onOpenTour: openTour, isAdmin, accountUnread, accountReading, season, setSeasonPref }} onStartPanic={startPanicSession} onStartSubjectPanic={startSubjectPanic} onOpenWrapUp={openWrapUp} />}
              {view === 'auth' && hasSupabase && <AuthView onBack={goHome} onSuccess={goHome} user={user} />}
              {view === 'auth' && !hasSupabase && <AuthUnavailableState onHome={goHome} />}
              {view === 'groups' && user && <GroupsView {...{ user, profile, goHome, setActiveGroup, setView }} />}
              {view === 'group-detail' && user && activeGroup && <GroupDetailView {...{ group: activeGroup, user, goBack: () => setView('groups'), onEditIdentity: () => setView('profile') }} />}
              {view === 'leaderboard-global' && user && <LeaderboardView {...{ user, goHome, selectedYear, setView }} />}
              {view === 'subject-select' && <SubjectSelectView {...{ setSubject, setTopic, setView, setPracticeMode, goHome, mode, customQuestions, selectedYear, selectedPhase, history }} />}
              {view === 'topic-select' && <TopicSelectView onOpenInstructor={setOpenInstructor} initialSection={topicSection} onSectionChange={setTopicSection} {...{ subject, setSubject, setTopic, setView, openScope, goHome, mode, setMode, setNumQuestions, setUseTimer, timePerQ, setTimePerQ, practiceMode, setPracticeMode, customQuestions, readingChecklist, selectedYear, selectedPhase, paperPhase, onStartPanic: startSubjectPanic, onStartLecturer: startLecturerPractice, onStartPredict: startPredictSet, onOpenDoc: openLibraryReader, instantFeedback, setInstantFeedback, onOpenWrapUp: openWrapUp, onOpenWiki: openWiki, onOpenVideos: (sourceSubject) => setView('videos', { subject: sourceSubject }), setPastOnly, history, questions: allQuestions }} hasHistory={(history?.length || 0) > 0} />}
              {/* setSubject is what makes Back correct: NotesView already calls it when the
    reader switches subject, but without the prop the call was swallowed and
    Back returned to the previous subject's topic list. */}
{view === 'wrapup' && (
                <WrapUpView
                  subject={wrapup.subject || subject}
                  subjectName={wrapup.name}
                  goBack={() => setView('topic-select', { back: true })}
                  onStartTopic={startLecturerPractice}
                  onOpenDoc={openLibraryReader}
                  onOpenQuestion={openQuestionById}
                  selectedYear={selectedYear}
                  selectedPhase={paperPhase}
                />
              )}
{view === 'notes' && <NotesView subject={subject || 'com5'} initialTopic={topic} initialSection={noteSection} onSection={(el) => { setNoteSection(null); if (el) holdAt(el); }} setSubject={setSubject} goBack={returnFromNotes} backLabel={(notesReturnRef.current.view === 'knowledge' && /^\/wiki\/?$/.test(notesReturnRef.current.path || '') ? 'สารบัญ VetWiki' : NOTES_RETURN_LABELS.get(notesReturnRef.current.view)) || 'เลือกหัวข้ออื่น'} goHome={goHome} onOpenWiki={openWiki} />}
              {(view === 'knowledge' || view === 'wiki') && <KnowledgeView {...{ subject, topic, openNonce: wikiOpenNonce, setView, setSubject, setTopic, goHome, startExam, readingChecklist, setReadingChecklist, onOpenDoc: openLibraryReader }} />}
              {view === 'config' && <ConfigView {...{ practiceMode, setPracticeMode, subject, setSubject, topic, setTopic, numQuestions, setNumQuestions, useTimer, setUseTimer, timePerQ, setTimePerQ, questionCategory, setQuestionCategory, instantFeedback, setInstantFeedback, startExam, goHome, mode, setMode, selectedYear, selectedPhase, panicPending, setPanicPending }} hasHistory={(history?.length || 0) > 0} showCategoryPicker={categoryPickerShown(subject, practiceMode)} availableCount={configAvailableCount} availablePool={configServedPool} pastOnly={configPastOnly} setPastOnly={configPastShown ? setPastOnly : null} pastCount={configPastCount} onBack={goBackFromConfig} />}
              {view === 'exam' && !currentQ && <ViewFallback />}
              {view === 'exam' && currentQ && <ExamView {...{ currentQ, currentIdx, questions, questionDeadline, timedOutIdx, useTimer, isBookmarked, toggleBookmark, currentAnswer, answerCurrent, nextQ, prevQ, jumpToQ, notes: notesView, setNote, answers, bookmarks, user, goHome, selectedYear: sessionYear, selectedPhase: sessionPhase, mode, instantFeedback, onOpenWiki: openWiki, sessionId: examSessionId, setUiLang: setLandingLang }} />}
              {view === 'results' && <ResultsView {...{ score, questions, answers, goHome, setView, mode, useTimer, selectedYear: sessionYear, selectedPhase: sessionPhase, startExam, setSubject, setTopic, setPracticeMode, setMode, setNumQuestions, setUseTimer, replayQuestions: replayWrongRound, challengeSender, sessionKind, pastOnly: sessionPastOnly, examStartTime, completedAt: session.completedAt ?? completedAtRef.current, saveStatus: examSaveStatus, sessionId: examSessionId, freshFinishRef, season }} />}
              {view === 'review' && <ReviewView {...{ questions, answers, bookmarks, toggleBookmark, goHome, setView, notes: notesView, setNote, user, selectedYear: sessionYear, selectedPhase: sessionPhase, onOpenWiki: openWiki, setUiLang: setLandingLang }} />}
              {view === 'sr-session' && <SRSessionView key={user?.id || 'guest'} ownerId={user?.id || null} onSessionActiveChange={setSrSessionActive} {...{ srCards, setSrCards, goHome, customQuestions, selectedYear, selectedPhase, qbReady, qbRevision, loadAllYears, onOpenWiki: openWiki, history, startExam, setUiLang: setLandingLang }} />}
              {view === 'dashboard' && <DashboardView key={user?.id || 'guest'} ownerId={user?.id || null} recoveryArchive={userDataSync.recoveryArchive} accountUnread={accountUnread} accountReading={accountReading} onRetrySync={userDataSync.retry} {...{ analytics, bookmarks, setHistory, setBookmarks, setSrCards, setNotes, setCustomQuestions, setStreakData, setPracticeMode, setView, setMode, setSubject, setTopic, history, notes, srCards, streak: streakShown(streakData, Date.now(), history), streakData, customQuestions, selectedYear, selectedPhase, readingChecklist, pendingExamResults, restoreUserData: changeUserData }} />}
              {view === 'question-manager' && <QuestionManagerView key={user?.id || 'guest'} ownerId={user?.id || null} appendQuestions={incoming => changeUserData((data, sync) => ({ customQuestions: appendCustomQuestions(data, incoming, sync?.takenCustomQuestionIds()) }))} {...{ customQuestions, setCustomQuestions, goHome, selectedYear }} />}
              {view === 'schedule' && <ScheduleView {...{ goHome, setSubject, setTopic, setMode, setView, setPracticeMode, selectedYear, selectedPhase, setSelectedPhase, customQuestions }} />}
              {view === 'scores' && <ScoresView {...{ goHome }} />}
              {view === 'videos' && <VideoView goHome={goHome} initialSubject={videoSubject} selectedYear={selectedYear} />}
              {view === 'privacy' && <PrivacyView {...{ goHome, setView, consent, analyticsAllowed }} onConsent={(choice, prefs) => { setConsent(choice); if (prefs) setConsentPrefs(prefs); }} />}
              {view === 'about' && <AboutView {...{ goHome, setView, onOpenTour: openTour }} />}
              {/* The hub the bottom bar's fifth tab opens. Local study data +
                  the controls a student reaches for without an account; only
                  the account row itself asks for one. */}
              {view === 'profile' && (
                <ProfileView
                  goHome={goHome}
                  setView={setView}
                  openScope={openScope}
                  user={user}
                  profile={profile}
                  history={history}
                  streakData={streakData}
                  readingChecklist={readingChecklist}
                  srCards={srCards}
                  onVoiceSettings={() => setVoiceSettingsOpen(true)}
                  theme={theme}
                  hasSupabase={hasSupabase}
                  selectedYear={selectedYear}
                  onIdentitySaved={(next) => setProfile(next)}
                  openSubject={(id) => { setSubject(id); setTopic(null); setPracticeMode('all'); setView('topic-select'); }}
                />
              )}
              {view === 'feedback' && <FeedbackView {...{ goHome, user, profile, prefill: feedbackPrefill, clearPrefill: () => setFeedbackPrefill(null) }} />}
              {view === 'ig-cards' && <IgCardStudioView {...{ goHome, selectedYear }} />}
              {view === 'card-studio' && (
                <StudioView {...{ goBack: () => setView('profile'), user, profile, history, srCards, streakData, selectedYear, theme }} />
              )}
              {view === 'year-select' && <YearSelectView {...{ goHome, selectedYear, setSelectedYear, setSelectedPhase, setView, firstTime: selectedYearStored === null }} />}
              {view === 'phase-select' && <PhaseSelectView {...{ goHome, selectedYear, selectedPhase, setSelectedPhase, setView, phaseStatus }} />}
              {view === 'reading-checklist' && <ReadingChecklistView {...{ selectedYear, selectedPhase, readingChecklist, setReadingChecklist, setSubject, setTopic, setView }} />}
              {view === 'faculty' && <FacultyView {...{ goHome, selectedYear }} />}
              {view === 'account-settings' && user && <AccountSettingsView key={user.id} coreData={{ bookmarks, history, notes, srCards, streakData, customQuestions, readingChecklist, pendingExamResults }} {...{ user, profile, goHome, setView, onSignedOut: goHome, selectedYear, onIdentitySaved: (next) => setProfile(next) }} />}
              {view === 'offline-game' && <OfflineGameView goBack={leaveRestTool} backToRest={restReturn} online={networkOnline} />}
              {view === 'mochi' && <MochiView goHome={goHome} onOpenFocus={() => setView('pomodoro')} onOpenGame={() => setView('offline-game')} />}
              {view === 'pomodoro' && <PomodoroView goHome={leaveRestTool} backToRest={restReturn} />}
              {view === 'bench' && <BenchView goHome={goHome} />}
              {view === 'admin' && <AdminView goHome={goHome} user={user} onOpenQuestion={openQuestionById} onlineCount={onlineCount} onlineStatus={onlineStatus} />}
              {view === 'race' && user && <RaceView key={user?.id ?? 'guest'} selectedYear={selectedYear} goHome={goHome} setView={setView} user={user} profile={profile} />}
              {view === 'lab' && <LabView goHome={() => setView(selectedYearStored == null ? 'landing' : 'home')} />}
              {view === 'tissues' && <TissuesView goHome={goHome} onOpenNotes={openNotes} />}
              {view === 'words' && <WordsView goHome={goHome} onOpenNotes={openNotes} />}
              {view === 'atlas' && <AtlasView goHome={() => setView(selectedYearStored == null ? 'landing' : 'home')} theme={theme} onToggleTheme={() => setTheme(current => current === 'dark' ? 'light' : 'dark')} />}
              {view === 'library' && <LibraryView goHome={goHome} selectedYear={selectedYear} user={user} onOpenDoc={openLibraryReader} onOpenLocalPdf={() => openLibraryReader()} />}
              {view === 'pdf-annotate' && (
                <PdfAnnotateView
                  key={user?.id || 'guest'}
                  ownerId={user?.id || null}
                  goHome={goHome}
                  initialDoc={libraryDoc}
                  onExit={libraryDoc || pdfLibraryReturnPath ? returnToLibrary : null}
                  exitLabel={pdfReturnView === 'topic-select' ? 'กลับหน้าหัวข้อ' : pdfReturnView === 'wrapup' ? 'กลับหน้า wrap-up' : pdfReturnView === 'knowledge' || pdfReturnView === 'wiki' ? 'กลับบทความ' : 'กลับคลังเอกสาร'}
                  onOpenLibrary={openLibraryFromReader}
                />
              )}
              {view === 'pinboard' && <PinboardView {...{ goHome, setView, setSubject, setTopic, setPracticeMode, setMode, bookmarks, onOpenQuestion: openQuestionById, notes, selectedYear, selectedPhase }} />}
              {view === 'image-occlusion' && <ImageOcclusionView {...{ goHome, setView }} />}
              {view === 'phase-wrapped' && <PhaseWrappedView {...{ goHome, setView, history, srCards, bookmarks, customQuestions, selectedYear }} />}
              {view === 'connect-apps' && <ConnectAppsView {...{ goHome, setView, user, history, selectedYear }} />}
              {view === 'contribute' && <ContributeView {...{ goHome, setView, user, selectedYear }} />}
              {view === 'review-queue' && user && <ReviewQueueView {...{ goHome, setView, user }} />}
              {(view === 'mock-exam' || view === 'mock-results') && <ViewFallback />}
              <ViewEntry view={view} returnScrollRef={returnScrollRef} />
            </Suspense>
            </ErrorBoundary>
          )}
          </main>

          {/* Footer — brand line + utility links + Vet 86 ecosystem
              cross-links. Extracted to components/Footer.jsx 2026-05-27. */}
          {FOOTER_VIEWS.has(view) && <Footer setView={setView} />}
          {/* Mobile primary nav (<1024px, CSS-gated). Same destinations as the
              desktop Sidebar (lib/nav.js); hidden mid-exam via the same gate. */}
          {!FOCUS_VIEWS.has(view) && <BottomNav view={view} handlers={navHandlers} intentFor={navIntent} />}

          {/* The calculator's host: a listener with no button of its own. The
              header's tools open it with a window event, and the modal's
              chunk loads on the first request. Not during an exam or on the
              way in. */}
          {!FOCUS_VIEWS.has(view) && <VetCalculatorHost />}

          {sketchOpen && (
            <OptionalFeature label="กระดานวาด" onClose={() => setSketchOpen(false)} pending={<OverlayPending label="กำลังเปิดกระดานวาด" />}>
              <ImageAnnotator src={null} mode="sketch" onClose={() => setSketchOpen(false)} />
            </OptionalFeature>
          )}
        </div>
      </div>

      {/* CommandPalette is mounted only on first open — Suspense
          boundary handles the dynamic import; once loaded, subsequent
          opens are instant. We keep paletteOpen prop control so that
          closing fully unmounts the modal too (cleaner than leaving
          a hidden overlay in the tree). */}
      {paletteOpen && (
        <PaletteShell onClose={() => setPaletteOpen(false)}>
        <OptionalFeature
          label="การค้นหา"
          onClose={() => setPaletteOpen(false)}
          pending={<PaletteFrame onClose={() => setPaletteOpen(false)} />}
          failed={(retry) => <PaletteFrame failed onRetry={retry} onClose={() => setPaletteOpen(false)} />}
          onRetry={CommandPalette.retry}
        >
          <CommandPalette
            open={paletteOpen}
            ownerId={user?.id || null}
            notes={notes}
            onClose={() => setPaletteOpen(false)}
            goView={setView}
            setSubject={setSubject}
            setTopic={setTopic}
            setPracticeMode={setPracticeMode}
            openInstructor={(ins) => setOpenInstructor(ins)}
            openVoiceSettings={() => setVoiceSettingsOpen(true)}
            onSketch={() => setSketchOpen(true)}
            onPanic={startPanicSession}
            onOpenWiki={openWiki}
            onOpenQuestion={openQuestionById}
            onOpenLibraryDoc={openLibraryReader}
            onPractice={(inv) => {
              // Cross-subject, so no topic: one left over from browsing kept
              // scoping the "รวมทุกวิชา" set to that topic, as startMockExam
              // already knew. The palette also opens over the config screen,
              // where a Panic set may be pending; this is not one.
              const p = practicePreset(inv);
              setMode(p.mode);
              setSubject(p.subject);
              setTopic(p.topic);
              setPanicPending(false);
              setPracticeMode(p.practiceMode);
              if (p.numQuestions != null) setNumQuestions(p.numQuestions);
              if (p.useTimer != null) setUseTimer(p.useTimer);
              if (p.timePerQ != null) setTimePerQ(p.timePerQ);
              setView('config');
            }}
            signedIn={!!user}
            scaffold={Boolean(YEARS.find((year) => year.id === selectedYear)?.scaffold)}
            hasSupabase={hasSupabase}
            selectedYear={selectedYear}
            selectedPhase={selectedPhase}
            isAdmin={isAdmin}
          />
        </OptionalFeature>
        </PaletteShell>
      )}

      {openInstructor && (
        <OptionalFeature label="ข้อมูลอาจารย์" onClose={() => setOpenInstructor(null)} pending={<OverlayPending label="กำลังเปิดข้อมูลอาจารย์" />}>
          <InstructorProfile instructor={openInstructor} onClose={() => setOpenInstructor(null)} />
        </OptionalFeature>
      )}

      {voiceSettingsOpen && (
        <OptionalFeature label="การตั้งค่าเสียง" onClose={() => setVoiceSettingsOpen(false)} pending={<OverlayPending label="กำลังเปิดการตั้งค่าเสียง" />}>
          <VoiceSettings onClose={() => setVoiceSettingsOpen(false)} />
        </OptionalFeature>
      )}

      {scope.open && (
        <OptionalFeature label="ชั้นปีและช่วงสอบ" onClose={() => scope.hide()} pending={<OverlayPending label="กำลังเปิดชั้นปีและช่วงสอบ" />}>
          <ScopeSheet {...{ view, setView, selectedYear, setSelectedYear, selectedPhase, setSelectedPhase, phaseStatus }} onClose={scope.hide} under={scope.under} />
        </OptionalFeature>
      )}

      {/* ShortcutSheet — Linear-style "?" help. Mounted only when open
          (lazy chunk loads on first '?' press from exam/review). */}
      {shortcutSheetOpen && (
        <OptionalFeature label="รายการปุ่มลัด" onClose={() => setShortcutSheetOpen(false)} pending={<OverlayPending label="กำลังเปิดรายการปุ่มลัด" />}>
          <ShortcutSheet open={shortcutSheetOpen} onClose={() => setShortcutSheetOpen(false)} />
        </OptionalFeature>
      )}

      {/* First-time tour — mounted only when open. Rendered in the outer
          fragment (outside .vmx-app) so it overlays any view, exactly like
          ShortcutSheet. */}
      {tourOpen && (
        <OptionalFeature label="วิธีใช้" onClose={() => { setTourOpen(false); setTourStep(0); }} pending={<OverlayPending label="กำลังเปิดวิธีใช้" />}>
          <OnboardingTour
            step={tourStep}
            onNext={() => setTourStep((s) => s + 1)}
            onBack={() => setTourStep((s) => Math.max(0, s - 1))}
            onDismiss={() => { setTourOpen(false); setTourStep(0); }}
            onStart={finishTourStart}
            returnFocusRef={tourReturnRef}
            navHandlers={navHandlers}
            onOpenSearch={() => setPaletteOpen(true)}
          />
        </OptionalFeature>
      )}

      {/* HighlightToCard — global listener for text selections inside
          SummaryModal (.vmx-summary-body). Self-contained state; no
          props. Mounted always so the listener catches selections
          made on any SummaryModal that opens, regardless of view. */}
      <OptionalFeature>
        <HighlightToCard />
      </OptionalFeature>

      {voiceOn && (
        <OptionalFeature label="คุยกับ Mochi">
          <MochiVoice onTypeInstead={() => setPaletteOpen(true)} />
        </OptionalFeature>
      )}

      {/* Anonymous, privacy-preserving usage signal so Palm can see
          if Imaging Lab is getting organic visits + which views people
          stay on. No PII; Vercel-side aggregation. Both no-op in dev.
          Gated on cookie consent — the landing's consent card sets
          'vmx-consent'; analytics only mounts once the visitor opts in
          (or was never asked, e.g. deep-linked past the landing, where
          we default to the prior always-on behaviour to avoid silently
          dropping the existing signal for returning users). */}
      {analyticsAllowed && analyticsReady && !IS_LOCAL_HOST && (
        <OptionalFeature>
          <Analytics />
          <SpeedInsights />
        </OptionalFeature>
      )}
    </MochiProvider>
  );
}
