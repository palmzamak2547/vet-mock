import { useMemo, useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { SUBJECTS, QB, isQBYearLoaded, onQBMerged } from '../data/questions.js';
import { loadOutline, onOutline, outlineOf } from '../lib/bank-outline.js';
import { buildExamPool } from '../lib/exam-pool.js';
import { yearForSubject } from '../data/curriculum.js';
import { downloadJSON } from '../hooks/utils.js';
import { useBackCloses } from '../hooks/useBackCloses.js';
import { useEntryState } from '../hooks/useEntryState.js';
import {
  describeBackupFields,
  parseUserBackup,
  pendingResultsForBackup,
  userDataPatchFromBackup,
  USER_DATA_IMPORT_MAX_BYTES,
  progressResetPatch,
} from '../lib/user-data-schema.js';
import BackBar from '../components/BackBar.jsx';
import CourseMark from '../components/CourseMark.jsx';
import DigitRoll from '../components/DigitRoll.jsx';
import RingMeter from '../components/charts/RingMeter.jsx';
import TrendLine from '../components/charts/TrendLine.jsx';
import WeekColumns from '../components/charts/WeekColumns.jsx';
import NightRankCard from '../components/NightRankCard.jsx';
import { getWebVitalsSamples, summarize } from '../lib/web-vitals-read.js';
import StreakHeatmap from '../components/StreakHeatmap.jsx';
import '../styles-charts.css';
import '../styles-heatmap.css';
import '../styles-progress.css';
import { confirmDialog, alertDialog } from '../lib/dialog.js';
import { thaiError } from '../lib/errors.js';
import { computeSubjectProgress } from '../lib/subject-progress.js';
import { courseTrends, weakTopics, weekColumns, WEAK_TOPIC_MAX_PCT } from '../lib/progress-charts.js';
import EmptyState from '../components/EmptyState.jsx';
import StatePanel from '../components/StatePanel.jsx';
import NavIcon from '../components/NavIcon.jsx';
import { EMPTY_ART } from '../data/art.js';

// OSCE drill is a heavier interactive modal — lazy load when launched.
const OSCEDrill = lazyWithRetry(() => import('../components/OSCEDrill.jsx'));
// One organ of a real specimen lit at a time, to be named.
const NamePartDrill = lazyWithRetry(() => import('../components/NamePartDrill.jsx'));

// A file name a student can read back: "vetmock-backup-2026-10-20-2130.json"
// in Bangkok time, not milliseconds since 1970.
function fileStamp(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}-${p.hour}${p.minute}`;
}

// ── Web Vitals panel ─────────────────────────────────────────────
// Read-only view of last-50 samples persisted by web-vitals.js. Tells
// Palm whether the app is still meeting Core Web Vitals thresholds
// (LCP <2.5s, CLS <0.1, INP <200ms) on his actual device, without
// any analytics service. Renders nothing if no samples yet.
// Opt-in: LCP/CLS/INP are a developer's numbers, and this panel sat on every
// student's dashboard telling them nothing they can act on. Turn it on with
// ?perf=1 (sticks for the session) or localStorage vmx-perf = '1'.
function perfPanelEnabled() {
  if (typeof window === 'undefined') return false;
  try {
    if (new URLSearchParams(window.location.search).get('perf') === '1') {
      window.localStorage.setItem('vmx-perf', '1');
      return true;
    }
    return window.localStorage.getItem('vmx-perf') === '1';
  } catch { return false; }
}

function WebVitalsPanel() {
  const [samples, setSamples] = useState([]);
  const enabled = perfPanelEnabled();
  useEffect(() => {
    if (enabled) setSamples(getWebVitalsSamples());
  }, [enabled]);
  if (!enabled || !samples.length) return null;
  const stats = {
    lcp: summarize(samples, 'lcp'),
    cls: summarize(samples, 'cls'),
    inp: summarize(samples, 'inp'),
    fcp: summarize(samples, 'fcp'),
    ttfb: summarize(samples, 'ttfb'),
  };
  const fmt = (key, v) => {
    if (v == null) return '—';
    if (key === 'cls') return v.toFixed(3);
    return Math.round(v) + 'ms';
  };
  const rate = (key, v) => {
    if (v == null) return null;
    const T = { lcp: [2500, 4000], cls: [0.1, 0.25], inp: [200, 500], fcp: [1800, 3000], ttfb: [800, 1800] }[key];
    if (!T) return null;
    return v < T[0] ? '🟢' : v < T[1] ? '🟡' : '🔴';
  };
  const labels = {
    lcp: 'LCP, biggest paint',
    cls: 'CLS, layout shift',
    inp: 'INP, tap response',
    fcp: 'FCP, first paint',
    ttfb: 'TTFB, server speed',
  };
  return (
    <div className="vmx-dash-card">
      <h2>Performance (last {samples.length} sessions)</h2>
      <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
        {(['lcp', 'cls', 'inp', 'fcp', 'ttfb']).map((key) => {
          const s = stats[key];
          if (!s) return null;
          return (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 8px', borderRadius: 8, background: 'var(--clr-bg-soft, rgba(0,0,0,0.03))' }}>
              <span style={{ fontSize: 16 }}>{rate(key, s.p75) || '⚪'}</span>
              <span style={{ flex: 1, fontSize: 14 }}>{labels[key]}</span>
              <span style={{ fontSize: 12, color: 'var(--clr-ink-soft)' }}>
                p75 {fmt(key, s.p75)}, med {fmt(key, s.median)}
              </span>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 8, fontSize: 11, color: 'var(--clr-ink-soft)', fontStyle: 'italic' }}>
        🟢 good, 🟡 needs improvement, 🔴 poor (Google Core Web Vitals thresholds)
      </div>
    </div>
  );
}

export default function DashboardView({ analytics, bookmarks, setHistory, setBookmarks, setSrCards, setNotes, setCustomQuestions, setStreakData, setPracticeMode, setView, setMode, setSubject, setTopic, history, notes, srCards, streak, streakData, customQuestions, selectedYear = 4, selectedPhase, readingChecklist = {}, pendingExamResults = [], restoreUserData, ownerId = null, recoveryArchive = null, accountUnread = false, accountReading = false, onRetrySync = null }) {
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [eventArchiveParts, setEventArchiveParts] = useState([]);
  const mountedRef = useRef(true);
  const importInputRef = useRef(null);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);
  // Year-scope toggle: 'current' restricts charts/heatmap/learning-curve
  // to the user's current year context; 'all' shows the lifetime view.
  // Persist user preference so they don't have to re-pick every visit.
  const [yearScope, setYearScope] = useState(() => {
    try { return localStorage.getItem('vmx-dash-year-scope') || 'current'; }
    catch { return 'current'; }
  });
  useEffect(() => {
    try { localStorage.setItem('vmx-dash-year-scope', yearScope); } catch { /* noop */ }
  }, [yearScope]);
  // Numbers read off the question bank (still weak, covered) are unknown until its outline is in, not 0: the year's,
  // or every year's. The banks themselves answer if the outline could not come.
  const scope = yearScope === 'all' ? 'all' : selectedYear;
  const outline = useSyncExternalStore(onOutline, () => outlineOf(scope), () => null);
  useEffect(() => { loadOutline(scope).catch(() => {}); }, [scope]);
  const bankLoaded = useSyncExternalStore(onQBMerged, () => isQBYearLoaded(selectedYear), () => false) || Boolean(outline);
  const rows = outline || QB;

  const scopedHistory = useMemo(() => {
    if (yearScope === 'all') return history;
    return (history || []).filter((h) => {
      // Prefer entry's explicit `year` field (set by App.jsx finishExam
      // post-data-layer-audit AND by the one-time backfill effect).
      if (typeof h?.year === 'number') return h.year === selectedYear;
      // Curriculum is available before lazy banks load, including other years.
      // Keep rows without subject (defensive — don't drop unknown).
      const y = yearForSubject(h?.subject);
      return y == null || y === selectedYear;
    });
  }, [history, yearScope, selectedYear]);

  const week = useMemo(() => weekColumns(scopedHistory), [scopedHistory]);
  // The window the student chose; when it holds no line yet but the longest one does, that one is shown.
  const [curveDays, setCurveDays] = useEntryState('progressDays', 14);
  const trends = useMemo(() => courseTrends(scopedHistory, curveDays), [scopedHistory, curveDays]);
  // Every small line is on the same scale: from the lowest day shown (50% at most) to 100%.
  const trendFloor = Math.floor(Math.min(50, ...trends.slice(0, 6).flatMap((t) => t.points.map((p) => p.pct))) / 10) * 10;
  const hasTrends = useMemo(() => courseTrends(scopedHistory, 30).length > 0, [scopedHistory]);
  // "เรียนวิชานี้ไปกี่ %" — coverage of each subject's practice pool from
  // the same year-scoped history every card here reads, so the toggle
  // governs it too. The bank lazy-loads in place, so its length is the
  // pool-change signal when it stands in for the outline (as in HomeView).
  const coverageBySubject = useMemo(
    () => computeSubjectProgress({ history: scopedHistory, allQuestions: rows, customQuestions }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scopedHistory, customQuestions, rows, rows.length],
  );
  // Year-scoped analytics override — data-layer audit 2026-05-19 round 3.
  // The `analytics` prop is computed cross-year in App.jsx (used by other
  // surfaces too). When DashboardView's yearScope toggle is 'current',
  // the stat cards (Total / Overall / Weak Qs count) need to reflect
  // the SCOPED history, not lifetime. We derive lightweight scoped
  // versions here so we don't have to thread the year filter through
  // App.jsx's analytics useMemo.
  const scopedAnalytics = useMemo(() => {
    if (!analytics) return null;
    let correct = 0;
    // Per-subject scoped accuracy — rebuild from scopedHistory so the
    // "ความแม่นยำตามวิชา" card respects the year toggle.
    const bySubject = {};
    for (const h of scopedHistory) {
      if (h?.correct === true) correct++;
      const sid = h?.subject;
      if (!sid) continue;
      if (!bySubject[sid]) bySubject[sid] = { correct: 0, total: 0 };
      bySubject[sid].total++;
      if (h.correct) bySubject[sid].correct++;
    }
    const total = scopedHistory.length;
    const weakPool = buildExamPool({ questions: [...rows, ...customQuestions], practiceMode: 'weak',
      selectedYear: yearScope === 'all' ? null : selectedYear, history: scopedHistory, weakQuestions: analytics.weakQuestions,
      weakQuestionKeys: analytics.weakQuestionKeys });
    return {
      ...analytics,
      totalAttempts: total,
      overallPct: total ? Math.round((correct / total) * 100) : 0,
      bySubject,
      // Count the actual launch pool: scope precedes the cap and keeps
      // same-ID questions in different subjects separate.
      weakQuestions: weakPool.map(q => q.id),
      weakQuestionKeys: weakPool.map(q => `${q.subject}:${q.id}`),
    };
  }, [analytics, scopedHistory, yearScope, selectedYear, customQuestions, rows, rows.length]);
  // One row per course: its share right and how much of its bank has been met, the most practised first.
  const courseRows = useMemo(() => Object.entries(scopedAnalytics?.bySubject || {})
    .filter(([id, stat]) => stat?.total > 0 && SUBJECTS.some((s) => s.id === id))
    .map(([id, stat]) => ({
      id, name: SUBJECTS.find((s) => s.id === id).name, total: stat.total,
      pct: Math.round((stat.correct / stat.total) * 100), coverage: coverageBySubject[id],
    }))
    .sort((a, b) => b.total - a.total), [scopedAnalytics, coverageBySubject]);
  const [allCourses, setAllCourses] = useEntryState('progressCourses', false);
  const weak = useMemo(() => weakTopics(scopedHistory, rows, SUBJECTS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scopedHistory, rows, rows.length]);
  const [backupOpen, setBackupOpen] = useEntryState('progressBackup', false);
  const openCourse = (id) => { setSubject(id); setTopic(null); setPracticeMode('all'); setView('topic-select'); };
  const practiseTopic = (t) => { setSubject(t.subject); setTopic(t.topic); setPracticeMode('all'); setMode('quick'); setView('config'); };
  const osce = useBackCloses();
  const naming = useBackCloses();
  const exportData = () => {
    const data = {
      exportDate: new Date().toISOString(),
      version: '5.2',
      bookmarks,
      history,
      notes,
      srCards,
      streak,
      // Keep the legacy number for old VetMock versions, while v5.1 restores
      // the real last-study/freeze timestamps instead of inventing "today".
      streakData: streakData || { streak, lastDate: null, freezeUsedAt: null },
      customQuestions,
      readingChecklist,
      // Finished sets not yet sent to the account; a restore sends them once. Only this account's
      // sendable ones: a record with no owner (an old build) would be skipped on the way back in.
      pendingExamResults: pendingResultsForBackup(pendingExamResults, ownerId),
    };
    downloadJSON(data, `vetmock-backup-${fileStamp()}.json`);
  };

  const exportDetails = async () => {
    setArchiveBusy(true);
    try {
      const [{ listStudyEvents }, { studyEventArchive }] = await Promise.all([
        import('../lib/study-event-log.js'), import('../lib/study-event-archive.js'),
      ]);
      const events = await listStudyEvents(ownerId);
      if (!mountedRef.current) return;
      if (!events.length) { alertDialog('ยังไม่มีประวัติแบบละเอียดในเครื่องนี้ ประวัติรุ่นเดิมยังอยู่ในไฟล์สำรองข้อมูลหลัก'); return; }
      const parts = [];
      let chunk = [], bytes = 0;
      for (const event of events) {
        const size = new TextEncoder().encode(JSON.stringify(event)).byteLength;
        if (chunk.length && (bytes + size > 10 * 1024 * 1024 || chunk.length >= 10000)) {
          parts.push(studyEventArchive(chunk)); chunk = []; bytes = 0;
        }
        chunk.push(event); bytes += size;
      }
      if (chunk.length) parts.push(studyEventArchive(chunk));
      if (parts.length === 1) downloadJSON(parts[0], `vetmock-study-events-${fileStamp()}.json`);
      else setEventArchiveParts(parts);
    } catch { alertDialog('อ่านประวัติแบบละเอียดไม่สำเร็จ กรุณาลองใหม่'); }
    finally { if (mountedRef.current) setArchiveBusy(false); }
  };

  const exportExtras = async () => {
    try {
      const { exportLocalExtras } = await import('../lib/local-extras.js');
      downloadJSON(exportLocalExtras(), `vetmock-local-tools-${fileStamp()}.json`);
    } catch { alertDialog('อ่านข้อมูลเครื่องมือไม่ครบ ยังไม่สร้างไฟล์สำรอง กรุณาลองใหม่และอย่าเพิ่งล้างข้อมูลเว็บไซต์'); }
  };

  const importData = (e) => {
    const file = e.target.files[0];
    // Cleared at once, so choosing the same file again after a cancel or a
    // refused file still fires change; the File itself stays readable.
    e.target.value = '';
    if (!file) return;
    if (file.size > USER_DATA_IMPORT_MAX_BYTES) {
      alertDialog('ไฟล์ใหญ่เกิน 20 MB กรุณาตรวจว่าเลือกไฟล์ backup ของ VetMock ถูกไฟล์');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const decoded = JSON.parse(ev.target.result);
        if (!mountedRef.current) return;
        if (decoded?.format === 'vetmock-study-events-v1') {
          const { parseStudyEventArchive } = await import('../lib/study-event-archive.js');
          if (!mountedRef.current) return;
          const parsedEvents = parseStudyEventArchive(decoded);
          if (!parsedEvents.success) { alertDialog(parsedEvents.reason); return; }
          if (!(await confirmDialog({ title: 'นำเข้าประวัติแบบละเอียด?', body: `เพิ่ม ${parsedEvents.events.length} รายการให้บัญชีที่เปิดอยู่นี้ รายการเดิมที่มีรหัสเดียวกันจะคงเดิม`, confirmLabel: 'นำเข้า' })) || !mountedRef.current) return;
          const { appendStudyEvents } = await import('../lib/study-event-log.js');
          if (!mountedRef.current) return;
          const result = await appendStudyEvents(ownerId, parsedEvents.events, { keepOnFailure: false });
          if (!mountedRef.current) return;
          alertDialog(result.ok ? 'นำเข้าประวัติแบบละเอียดแล้ว' : 'นำเข้าไม่สำเร็จ ข้อมูลเดิมยังอยู่ กรุณาลองใหม่');
          if (result.ok && ownerId) {
            const { syncStudyEvents } = await import('../lib/study-event-sync.js');
            if (mountedRef.current) syncStudyEvents(ownerId);
          }
          e.target.value = '';
          return;
        }
        if (decoded?.format === 'vetmock-local-extras-v1') {
          const { parseLocalExtras, restoreLocalExtras } = await import('../lib/local-extras.js');
          if (!mountedRef.current) return;
          const parsedExtras = parseLocalExtras(decoded);
          if (!parsedExtras.success) { alertDialog(parsedExtras.reason); return; }
          if (!(await confirmDialog({ title: 'นำเข้าข้อมูลเครื่องมือในเครื่อง?', body: `แทนที่: ${parsedExtras.labels.join(', ')} ข้อมูลส่วนนี้อยู่ในเบราว์เซอร์ ไม่ได้ย้ายตามบัญชี`, confirmLabel: 'นำเข้าและแทนที่', tone: 'danger' })) || !mountedRef.current) return;
          const result = restoreLocalExtras(decoded);
          alertDialog(result.ok ? 'นำเข้าข้อมูลเครื่องมือแล้ว' : result.reason);
          e.target.value = '';
          return;
        }
        const parsed = parseUserBackup(decoded);
        if (!parsed.success) {
          alertDialog(`ไฟล์ backup ไม่ผ่านการตรวจสอบ\n\n${parsed.reason}\n\nข้อมูลในเครื่องยังไม่ถูกเปลี่ยน`);
          e.target.value = '';
          return;
        }

        const { data, fields, skippedPending } = parsed;
        const preview = describeBackupFields(data, fields, { ownerId, skippedPending });
        const accepted = await confirmDialog({
          title: 'ตรวจรายการก่อนนำเข้า',
          body: `ข้อมูลที่จะเขียนทับ:\n${preview.map((line) => `• ${line}`).join('\n')}\n\nรายการที่ไม่มีในไฟล์จะคงเดิม`,
          confirmLabel: 'นำเข้าและทับรายการนี้',
          tone: 'danger',
        });
        if (accepted && mountedRef.current) {
          const result = restoreUserData?.((current) => userDataPatchFromBackup(data, { ownerId, current }));
          if (!result?.accepted) {
            alertDialog('นำเข้าไม่สำเร็จ ข้อมูลเดิมยังไม่ถูกเปลี่ยน พื้นที่ในเครื่องอาจเต็มหรือบัญชีมีการเปลี่ยนแปลง กรุณาลองใหม่');
            e.target.value = '';
            return;
          }
          alertDialog('นำเข้าข้อมูลเรียบร้อยแล้ว หน้านี้อัปเดตทันที');
        }
        e.target.value = '';
      } catch (error) {
        e.target.value = '';
        if (!mountedRef.current) return;
        // JSON.parse's own words ("Unexpected token < in JSON at position 0")
        // tell a student nothing; a file that is not JSON is not a backup.
        const why = error instanceof SyntaxError ? 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของ VetMock' : thaiError(error, 'กรุณาลองเลือกไฟล์อีกครั้ง');
        alertDialog(`อ่านไฟล์ backup ไม่สำเร็จ\n\n${why}\n\nข้อมูลในเครื่องยังไม่ถูกเปลี่ยน`);
      }
    };
    reader.onerror = () => {
      e.target.value = '';
      if (!mountedRef.current) return;
      alertDialog('อ่านไฟล์ไม่สำเร็จ กรุณาลองเลือกไฟล์อีกครั้ง ข้อมูลในเครื่องยังไม่ถูกเปลี่ยน');
    };
    reader.readAsText(file);
  };

  return (
    <>
      <BackBar onBack={() => setView('home')} label="หน้าแรก" />
      <div className="vmx-hero vmx-prog-head">
        {/* The nav label's own word (src/lib/nav.js), and beside it whose answers are counted. */}
        <h1>ความ<em>คืบหน้า</em></h1>
        <div className="vmx-prog-scope" role="group" aria-label="ดูข้อมูลของปีไหน">
          {['current', 'all'].map((scope) => (
            <button key={scope} type="button" className={`vmx-chip ${yearScope === scope ? 'active' : ''}`}
              aria-pressed={yearScope === scope} onClick={() => setYearScope(scope)}>
              {scope === 'all' ? 'ทุกปี' : `ปี ${selectedYear}`}
            </button>
          ))}
        </div>
      </div>

      {!scopedAnalytics && accountUnread ? (
        // Nothing on this device and the account could not be read: not "no progress yet".
        <StatePanel
          kind="error"
          art={EMPTY_ART.dashboard}
          title="ยังอ่านข้อมูลจากบัญชีไม่ได้"
          body="ข้อมูลในเครื่องยังอยู่ครบ ความคืบหน้าที่ทำจากเครื่องอื่นจะขึ้นเมื่ออ่านบัญชีได้"
          actionLabel={typeof onRetrySync === 'function' ? 'ลองอีกครั้ง' : undefined}
          onAction={typeof onRetrySync === 'function' ? onRetrySync : undefined}
        />
      ) : !scopedAnalytics && accountReading ? (
        // Not "no progress yet" either while the account is still being read.
        <StatePanel kind="loading" art={EMPTY_ART.dashboard} title="กำลังอ่านความคืบหน้าจากบัญชีของคุณ" />
      ) : !scopedAnalytics ? (
        <EmptyState
          art={EMPTY_ART.dashboard}
          icon={<NavIcon name="progress" size={44} />}
          title="ยังไม่มีความคืบหน้าให้ดู"
          body="พอทำข้อสอบไปสักชุด ตรงนี้จะเก็บให้หมดว่าถูกกี่ข้อ วิชาไหนยังไม่แน่น และทำต่อเนื่องมากี่วันแล้ว"
          ctaLabel="เริ่มทำข้อแรก"
          onCta={() => { setPracticeMode?.('all'); setMode?.('quick'); setView?.('config'); }}
        />
      ) : (
        <div className={`vmx-prog-grid${week || !courseRows.length ? '' : ' is-quiet-week'}`}>
          <section className="vmx-dash-card vmx-prog-now" aria-label="สรุปการฝึก">
            <RingMeter value={scopedAnalytics.overallPct} size={132} stroke={13}>
              <b className="vmx-prog-pct"><DigitRoll value={scopedAnalytics.overallPct} />%</b>
              <span>ตอบถูก</span>
            </RingMeter>
            <ul className="vmx-prog-facts">
              <li><NavIcon name="practice" size={22} /><b>{scopedAnalytics.totalAttempts.toLocaleString('en-US')}</b><span>ข้อที่ทำ</span></li>
              <li className="is-run"><NavIcon name="flame" size={22} /><b>{streak || 0}</b><span>วันต่อเนื่อง</span></li>
              <li className="is-weak"><NavIcon name="target" size={22} /><b>{bankLoaded ? scopedAnalytics.weakQuestions.length : '…'}</b><span>ข้อที่ยังอ่อน</span></li>
            </ul>
            {/* Only when there is something to go back to. */}
            {(!bankLoaded || scopedAnalytics.weakQuestions.length > 0 || bookmarks.length > 0) && (
              <div className="vmx-prog-go">
                {bookmarks.length > 0 && (
                  <button className="vmx-btn vmx-btn-ghost" onClick={() => { setSubject('all'); setTopic(null); setPracticeMode('bookmarks'); setMode('quick'); setView('config'); }}>
                    {`ทำข้อที่บันทึก (${bookmarks.length})`}
                  </button>
                )}
                {/* Its place is held until the questions are in. How many there are stands in the line above: said again
                    here, the number came late and sent a button to a row of its own. */}
                {(!bankLoaded || scopedAnalytics.weakQuestions.length > 0) && (
                  <button className="vmx-btn vmx-btn-primary" disabled={!bankLoaded} onClick={() => { setSubject('all'); setTopic(null); setPracticeMode('weak'); setMode('quick'); setView('config'); }}
                    title={yearScope === 'all' ? 'การฝึกจะใช้เฉพาะข้อของปีที่เลือกอยู่' : undefined}>
                    {/* Practice stays within the year; with every year counted the button says so. */}
                    {yearScope === 'all' ? 'ทำข้อที่อ่อนของปีนี้' : 'ทำข้อที่อ่อน'}
                  </button>
                )}
              </div>
            )}
          </section>

          {week && (
            <section className="vmx-dash-card vmx-prog-week">
              <div className="vmx-prog-title">
                <h2>7 วันล่าสุด</h2>
                <p>
                  <b>{`${week.total} ข้อ`}</b>
                  {week.before > 0 && <span>{`7 วันก่อนหน้า ${week.before} ข้อ`}</span>}
                </p>
              </div>
              {/* A new set changes the columns: they open on its day again. */}
              <WeekColumns key={week.total} week={week} />
            </section>
          )}

          {courseRows.length > 0 && (
            <section className="vmx-dash-card vmx-prog-courses">
              <h2>แต่ละวิชา</h2>
              <p className="vmx-prog-key" aria-hidden="true">
                <span className="is-ring">ทำไปแล้ว</span>
                <span className="is-meter">ตอบถูก</span>
                <span className="is-goal">{`${WEAK_TOPIC_MAX_PCT}%`}</span>
              </p>
              <ul className="vmx-prog-rows">
                {(allCourses ? courseRows : courseRows.slice(0, 6)).map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => openCourse(c.id)}>
                      <RingMeter value={c.coverage?.pct || 0} size={56} stroke={5}><CourseMark subjectId={c.id} size={42} /></RingMeter>
                      <span className="vmx-prog-row">
                        <span className="vmx-prog-name">{c.name}</span>
                        <span className="vmx-meter has-goal"><i style={{ '--share': c.pct }} /></span>
                        {/* The line is there before the bank is, so nothing moves when the count comes. */}
                        <span className="vmx-prog-said">{c.coverage?.total > 0 ? `ทำแล้ว ${c.coverage.covered.toLocaleString()}/${c.coverage.total.toLocaleString()} ข้อ` : '\u00a0'}</span>
                      </span>
                      <span className="vmx-prog-pair"><b>{`${c.pct}%`}</b></span>
                    </button>
                  </li>
                ))}
              </ul>
              {courseRows.length > 6 && (
                <button type="button" className="vmx-prog-more" aria-expanded={allCourses} onClick={() => setAllCourses((v) => !v)}>
                  {allCourses ? 'ย่อรายการวิชา' : `ดูอีก ${courseRows.length - 6} วิชา`}<span className="vmx-turn" aria-hidden="true" />
                </button>
              )}
            </section>
          )}

          <div className="vmx-prog-side">
            <section className="vmx-dash-card vmx-prog-weak">
              <h2>หัวข้อที่ควรเก็บก่อน</h2>
              {weak.length === 0 ? (
                <p className={`vmx-prog-none${bankLoaded ? '' : ' is-wait'}`}>{bankLoaded ? `ยังไม่มีหัวข้อที่ตอบถูกต่ำกว่า ${WEAK_TOPIC_MAX_PCT}%` : 'กำลังโหลดคลังข้อสอบ'}</p>
              ) : (
                <ol className="vmx-prog-rows">
                  {weak.map((t) => (
                    <li key={`${t.subject}:${t.topic}`}>
                      <button type="button" onClick={() => practiseTopic(t)}>
                        <CourseMark subjectId={t.subject} size={36} />
                        <span className="vmx-prog-row">
                          <span className="vmx-prog-name">{t.label}</span>
                          <span className="vmx-meter has-goal is-low"><i style={{ '--share': t.pct }} /></span>
                        </span>
                        <span className="vmx-prog-pair"><b>{`${t.pct}%`}</b><span>{`${t.right}/${t.total} ข้อ`}</span></span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <NightRankCard history={history} />
          </div>

          {hasTrends && (
            <section className="vmx-dash-card vmx-prog-wide">
              <div className="vmx-prog-title">
                <h2>ความแม่นยำขึ้นหรือลง</h2>
                {trends.length > 0 && <span className="vmx-trend-key">{`เส้น ${WEAK_TOPIC_MAX_PCT}%`}</span>}
                <div className="vmx-prog-scope" role="group" aria-label="ช่วงเวลาของกราฟ">
                  {[7, 14, 30].map((d) => (
                    <button key={d} type="button" onClick={() => setCurveDays(d)} className={`vmx-chip ${curveDays === d ? 'active' : ''}`} aria-pressed={curveDays === d}>{d} วัน</button>
                  ))}
                </div>
              </div>
              {trends.length === 0 ? <p className="vmx-prog-none">ช่วงนี้ฝึกยังไม่ถึง 2 วันต่อวิชา ลองดูช่วงที่ยาวขึ้น</p> : (
                <ul className="vmx-prog-trends">
                  {trends.slice(0, 6).map((t) => {
                    const name = SUBJECTS.find((s) => s.id === t.subject)?.name;
                    return name && (
                      <li key={t.subject}>
                        <span className="vmx-prog-name">{name}</span>
                        <TrendLine points={t.points} days={curveDays} goal={WEAK_TOPIC_MAX_PCT} floor={trendFloor}
                          label={`ความแม่นยำของ ${name}: ${t.points.map((p) => `${p.pct}% (${p.total} ข้อ)`).join(', ')}`} />
                        <span className="vmx-prog-said"><b>{`${t.last.pct}%`}</b><span>{`${t.total} ข้อ`}</span></span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          <section className="vmx-dash-card vmx-prog-wide">
            <h2>12 เดือนที่ผ่านมา</h2>
            <StreakHeatmap history={scopedHistory} />
          </section>
        </div>
      )}

      <section className="vmx-dash-card vmx-prog-drills">
        <h2>ฝึกมือ ฝึกตา</h2>
        <div>
          <button type="button" onClick={osce.show}>
            <CourseMark subjectId="rotation-small-animal" size={72} />
            <strong>ฝึก OSCE</strong><span>6 สถานี</span>
          </button>
          <button type="button" onClick={naming.show}>
            <CourseMark subjectId="vet-anat-1" size={72} />
            <strong>ชี้ชื่ออวัยวะ</strong><span>6 ภาพ</span>
          </button>
          <button type="button" onClick={() => setView('tissues')}>
            <CourseMark subjectId="vet-histo" size={72} />
            <strong>ภาพแล็บ</strong><span>625 ภาพ</span>
          </button>
        </div>
      </section>

      {osce.open && (
        <OptionalFeature label="แบบฝึก OSCE" onClose={() => osce.hide()}>
          <OSCEDrill onClose={() => osce.hide()} />
        </OptionalFeature>
      )}

      {naming.open && (
        <OptionalFeature label="แบบฝึกชี้ชื่ออวัยวะ" onClose={() => naming.hide()}>
          <NamePartDrill onClose={() => naming.hide()} />
        </OptionalFeature>
      )}

      <WebVitalsPanel />

      <details className="vmx-dash-card vmx-prog-backup" open={backupOpen} onToggle={(ev) => { if (ev.currentTarget.open !== backupOpen) setBackupOpen(ev.currentTarget.open); }}>
        <summary><NavIcon name="save" size={22} /><h2>สำรองและย้ายข้อมูล</h2><span className="vmx-turn" aria-hidden="true" /></summary>
        <ul className="vmx-prog-rows">
          {[
            ['save', 'ส่งออกไฟล์สำรอง', 'ประวัติ ข้อที่บันทึก โน้ต การ์ดทบทวน รายการอ่าน', exportData],
            ['progress', archiveBusy ? 'กำลังอ่านประวัติ…' : 'สำรองประวัติแบบละเอียด', 'ทุกคำตอบในเครื่องนี้ ทีละครั้ง', exportDetails, archiveBusy],
            ['tools', 'สำรองเครื่องมือในเครื่อง', 'โน้ตวิดีโอ คลิปที่เพิ่มเอง กระดานทบทวน การ์ดที่ทำเอง ชุดปิดภาพ', exportExtras],
            // A real button: a label around a display:none input is not in the tab order, so the keyboard could never
            // restore a backup.
            ['files', 'นำเข้าไฟล์สำรอง', 'เห็นรายการก่อนยืนยัน', () => importInputRef.current?.click()],
          ].map(([icon, name, holds, onClick, busy = false]) => (
            <li key={icon}>
              <button type="button" disabled={busy} onClick={onClick}>
                <NavIcon name={icon} size={22} />
                <span className="vmx-prog-row"><span className="vmx-prog-name">{name}</span><span className="vmx-prog-said">{holds}</span></span>
              </button>
            </li>
          ))}
        </ul>
        <input ref={importInputRef} type="file" accept=".json" onChange={importData} style={{ display: 'none' }} />
        {ownerId && recoveryArchive && <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => {
          try { downloadJSON({ ...recoveryArchive.local, syncRecovery: recoveryArchive }, `vetmock-sync-recovery-${fileStamp()}.json`); }
          catch (error) { alertDialog(thaiError(error, 'ดาวน์โหลดสำเนากู้คืนไม่สำเร็จ กรุณาลองอีกครั้ง')); }
        }}>ดาวน์โหลดสำเนาก่อนเลือกข้อมูลซิงก์</button>}
        {eventArchiveParts.length > 0 && <div style={{ marginTop: 12 }}>
          <p>ข้อมูลมีหลายรายการ แยกไฟล์เพื่อให้นำเข้ากลับได้ กรุณาเก็บทุกส่วน</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{eventArchiveParts.map((part, index) => (
            <button key={index} type="button" className="vmx-btn vmx-btn-ghost" onClick={() => downloadJSON(part, `vetmock-study-events-part-${index + 1}.json`)}>ส่วน {index + 1}, {part.events.length} รายการ</button>
          ))}</div>
        </div>}
        <p>รอยเขียนบน PDF ส่งออกได้จากหน้าอ่าน PDF</p>
        <button type="button" className="vmx-prog-clear" onClick={async () => {
          if (await confirmDialog({
            title: 'ล้างความคืบหน้าหลัก?',
            body: 'ข้อที่บันทึก ประวัติการฝึก โน้ต การ์ดทบทวน checklist และวันต่อเนื่องจะถูกล้าง ประวัติรายละเอียดและเครื่องมือในเครื่องเป็นข้อมูลแยก',
            note: 'กู้คืนไม่ได้ — ส่งออกไฟล์สำรองไว้ก่อนถ้ายังไม่แน่ใจ',
            confirmLabel: 'ล้างทั้งหมด',
            tone: 'danger',
          })) {
            const result = restoreUserData?.(progressResetPatch());
            if (!result?.accepted) alertDialog('ล้างข้อมูลไม่สำเร็จ ข้อมูลเดิมยังอยู่ กรุณาลองใหม่');
          }
        }}>ล้างความคืบหน้าหลัก</button>
      </details>
    </>
  );
}
