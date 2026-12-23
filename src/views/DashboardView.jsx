import { useMemo, useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { SUBJECTS, QB, isQBYearLoaded, onQBMerged } from '../data/questions.js';
import { buildExamPool } from '../lib/exam-pool.js';
import { yearForSubject } from '../data/curriculum.js';
import { downloadJSON, subjectText } from '../hooks/utils.js';
import {
  describeBackupFields,
  parseUserBackup,
  pendingResultsForBackup,
  userDataPatchFromBackup,
  USER_DATA_IMPORT_MAX_BYTES,
  progressResetPatch,
} from '../lib/user-data-schema.js';
import BackBar from '../components/BackBar.jsx';
import DigitRoll from '../components/DigitRoll.jsx';
import NightRankCard from '../components/NightRankCard.jsx';
import { getWebVitalsSamples, summarize } from '../lib/web-vitals-read.js';
import StreakHeatmap from '../components/StreakHeatmap.jsx';
import '../styles-heatmap.css';
import { confirmDialog, alertDialog } from '../lib/dialog.js';
import { thaiError } from '../lib/errors.js';
import { computeSubjectProgress } from '../lib/subject-progress.js';
import EmptyState from '../components/EmptyState.jsx';
import StatePanel from '../components/StatePanel.jsx';
import NavIcon from '../components/NavIcon.jsx';
import { EMPTY_ART } from '../data/art.js';

// OSCE drill is a heavier interactive modal — lazy load when launched.
const OSCEDrill = lazyWithRetry(() => import('../components/OSCEDrill.jsx'));
// Diagram label exercise — anatomy hot-spot labeling (canvas-light SVG drill).
const DiagramLabelDrill = lazyWithRetry(() => import('../components/DiagramLabelDrill.jsx'));

// Bucket history into per-subject daily accuracy over the last `daysBack`
// days. Returns { dayLabels, subjects: [{id, name, icon, color, points,
// totalN}] } or null if no usable data.
//
// Why: drives the multi-line "learning curve" — Palm wanted to see if
// each subject is improving or plateauing as the exam approaches.
// Subjects with <5 attempts in the window are skipped (noise floor).
function buildLearningCurve(history, daysBack = 14) {
  if (!history?.length) return null;
  const MS_DAY = 24 * 60 * 60 * 1000;
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const t0 = todayStart.getTime();
  const dayBuckets = [];
  for (let i = daysBack - 1; i >= 0; i--) {
    const start = t0 - i * MS_DAY;
    dayBuckets.push({ start, label: new Date(start).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) });
  }
  const startMs = dayBuckets[0].start;
  const bySubject = new Map();
  for (const h of history) {
    // Backups permit undated attempts; older synced rows can use ISO dates.
    const date = new Date(h?.date).getTime();
    if (!h?.subject || !Number.isFinite(date) || date < startMs) continue;
    const idx = Math.floor((date - startMs) / MS_DAY);
    if (idx < 0 || idx >= daysBack) continue;
    if (!bySubject.has(h.subject)) bySubject.set(h.subject, Array.from({ length: daysBack }, () => ({ total: 0, correct: 0 })));
    const arr = bySubject.get(h.subject);
    arr[idx].total += 1;
    if (h.correct) arr[idx].correct += 1;
  }
  const subjects = [];
  for (const [id, arr] of bySubject) {
    const totalN = arr.reduce((s, x) => s + x.total, 0);
    if (totalN < 5) continue;
    const meta = SUBJECTS.find((s) => s.id === id);
    if (!meta) continue;
    subjects.push({
      id,
      name: meta.name,
      icon: meta.icon,
      color: subjectText(meta.color),
      points: arr.map((b, i) => ({ day: i, pct: b.total ? (b.correct / b.total) * 100 : null, n: b.total })),
      totalN,
    });
  }
  if (subjects.length === 0) return null;
  subjects.sort((a, b) => b.totalN - a.totalN);
  return { dayLabels: dayBuckets.map((d) => d.label), subjects };
}

// Multi-line SVG chart — one line per subject. No chart lib.
// Lines skip days with no data (each subject has its own point set).
function LearningCurveChart({ data }) {
  const W = 360, H = 200, PADL = 36, PADR = 12, PADT = 14, PADB = 24;
  const innerW = W - PADL - PADR;
  const innerH = H - PADT - PADB;
  const days = data.dayLabels.length;
  const xFor = (i) => PADL + (days <= 1 ? innerW / 2 : (innerW * i) / (days - 1));
  const yFor = (pct) => PADT + innerH * (1 - pct / 100);
  const shownDays = curveDayLabels(days);

  return (
    // One width for the chart and its dates, as tall as 260 px at most, so the
    // dates stay under the days they name.
    <div style={{ maxWidth: Math.round((260 * W) / (H - PADB + 4)), margin: '0 auto' }}>
    <svg viewBox={`0 0 ${W} ${H - PADB + 4}`} style={{ width: '100%', height: 'auto', maxHeight: 260, display: 'block' }} aria-label="กราฟความแม่นยำรายวิชา">
      {[0, 50, 70, 100].map((y) => (
        <g key={y}>
          <line x1={PADL} y1={yFor(y)} x2={W - PADR} y2={yFor(y)} stroke="var(--clr-border)" strokeDasharray={y === 70 ? '0' : '2 4'} opacity={y === 70 ? 0.5 : 0.4} />
          <text x={PADL - 4} y={yFor(y) + 3} textAnchor="end" fontSize="9" fontFamily="var(--vmx-mono)" fill="var(--clr-ink-soft)">{y}%</text>
        </g>
      ))}
      {data.subjects.map((s) => {
        const valid = s.points.filter((p) => p.pct !== null);
        if (valid.length === 0) return null;
        const pathD = valid.length >= 2
          ? valid.map((p, i) => `${i === 0 ? 'M' : 'L'}${xFor(p.day).toFixed(1)},${yFor(p.pct).toFixed(1)}`).join(' ')
          : '';
        return (
          <g key={s.id}>
            {pathD && <path d={pathD} stroke={s.color} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />}
            {valid.map((p) => (
              <circle key={p.day} cx={xFor(p.day)} cy={yFor(p.pct)} r="3" fill={s.color}>
                <title>{s.icon} {s.name} — {data.dayLabels[p.day]}: {Math.round(p.pct)}% ({p.n} ข้อ)</title>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
    {/* The dates sit under the chart as page text at 14 px: inside the SVG they
        shrank with it, and the last two were printed over each other. */}
    <div className="vmx-curve-days" style={{ position: 'relative', height: 22, fontSize: 14, color: 'var(--clr-ink-soft)', whiteSpace: 'nowrap' }}>
      {shownDays.map((i) => (
        <span
          key={i}
          style={{
            position: 'absolute',
            top: 0,
            left: `${(xFor(i) / W) * 100}%`,
            transform: i === 0 ? 'translateX(-20%)' : i === days - 1 ? 'translateX(-80%)' : 'translateX(-50%)',
          }}
        >
          {data.dayLabels[i]}
        </span>
      ))}
    </div>
    </div>
  );
}

/**
 * Which days of the learning curve carry a date under it: the first, the last
 * and evenly spaced ones between, at most four, never two neighbours.
 */
export function curveDayLabels(days) {
  if (days <= 0) return [];
  if (days === 1) return [0];
  const stride = Math.max(1, Math.ceil((days - 1) / 3));
  const out = [];
  for (let i = 0; i < days - 1; i += stride) {
    if (i === 0 || days - 1 - i >= stride / 2 + 1) out.push(i);
  }
  out.push(days - 1);
  return out;
}

// Compute last-7-days bucket — returns one entry per day (oldest →
// newest) with `total` attempts + `correct` count + `pct`. Returns
// null if there's no history at all (caller hides the chart).
function build7DayTrend(history) {
  if (!history?.length) return null;
  const MS_DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  // Round to start of today in local time so day buckets align with
  // the user's calendar (not UTC).
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const t0 = todayStart.getTime();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const start = t0 - i * MS_DAY;
    const end = start + MS_DAY;
    const slice = history.filter((h) => {
      const date = new Date(h?.date).getTime();
      return date >= start && date < end;
    });
    const correct = slice.filter((h) => h.correct).length;
    const total = slice.length;
    const dateLabel = new Date(start).toLocaleDateString('th-TH', { weekday: 'short' });
    // อา จ อ พ พฤ ศ ส under the bars, as on Home: the longer names ran into each other on a narrow phone.
    const dayLetter = new Date(start).toLocaleDateString('th-TH', { weekday: 'narrow' });
    days.push({ start, total, correct, pct: total ? Math.round((correct / total) * 100) : null, label: dateLabel, dayLetter });
  }
  // If all 7 days are 0 attempts, no value in showing
  if (days.every((d) => d.total === 0)) return null;
  return days;
}

// A file name a student can read back: "vetmock-backup-2026-10-20-2130.json"
// in Bangkok time, not milliseconds since 1970.
function fileStamp(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}-${p.hour}${p.minute}`;
}

// Compact 7-day trend chart — renders as inline SVG, no chart lib.
// Bars = attempts count (heights normalized to max), thin gold line
// = accuracy % (skips days with no attempts so it doesn't dive to 0).
function TrendChart({ days }) {
  const W = 320, H = 80, PAD = 8;
  const maxAttempts = Math.max(1, ...days.map((d) => d.total));
  const barW = (W - PAD * 2) / days.length;
  // Build the accuracy polyline only across days that have data
  const linePoints = [];
  days.forEach((d, i) => {
    if (d.pct === null) return;
    const x = PAD + barW * i + barW / 2;
    const y = PAD + (H - PAD * 2) * (1 - d.pct / 100);
    linePoints.push(`${x},${y}`);
  });

  return (
    // Bars and day labels share one width: a height cap on the SVG alone
    // shrank the bars and left the labels spread under the whole card.
    <div style={{ marginTop: 8, maxWidth: (110 * W) / H }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} aria-label="กราฟการฝึก 7 วันล่าสุด">
        {/* Bars — attempt count */}
        {days.map((d, i) => {
          const h = d.total ? Math.max(2, ((H - PAD * 2) * d.total / maxAttempts)) : 0;
          const x = PAD + barW * i + 4;
          const y = H - PAD - h;
          return (
            <rect
              key={i}
              x={x} y={y} width={barW - 8} height={h}
              fill={d.pct !== null && d.pct >= 70 ? 'var(--clr-right)' : d.pct !== null && d.pct >= 50 ? 'var(--clr-part)' : d.pct !== null ? 'var(--clr-rose)' : 'var(--clr-border)'}
              rx={2}
              opacity={d.total === 0 ? 0.3 : 0.7}
            >
              <title>{d.label}, {d.total} ข้อ{d.total ? `, ${d.pct}%` : ''}</title>
            </rect>
          );
        })}
        {/* Accuracy line on top */}
        {linePoints.length >= 2 && (
          <polyline
            fill="none"
            stroke="var(--clr-ink)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={linePoints.join(' ')}
            opacity="0.55"
          />
        )}
        {/* A point on each day it joins: with two days of practice the bare line read as a scratch. */}
        {linePoints.length >= 2 && linePoints.map((p) => <circle key={p} cx={p.split(',')[0]} cy={p.split(',')[1]} r="3" fill="var(--clr-ink)" />)}
      </svg>
      <div data-week-days style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 4, padding: `0 ${(PAD / W) * 100}%` }}>
        {days.map((d, i) => (
          <span key={i} style={{ flex: 1, textAlign: 'center' }}>{d.dayLetter}</span>
        ))}
      </div>
      <div style={{ marginTop: 6, fontSize: 14, color: 'var(--clr-ink-soft)' }}>
        แท่ง = จำนวนข้อ, เส้นและสีแท่ง = ความแม่น (เขียว ≥70%, ทอง 50-69%, ชมพู &lt;50%)
      </div>
    </div>
  );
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
              <span style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--clr-ink-soft)' }}>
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
  // Numbers read off the question bank (still weak, covered) are unknown until this year's bank is in, not 0.
  const bankLoaded = useSyncExternalStore(onQBMerged, () => isQBYearLoaded(selectedYear), () => false);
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

  const trend = useMemo(() => build7DayTrend(scopedHistory), [scopedHistory]);
  const [curveDays, setCurveDays] = useState(14);
  const learningCurve = useMemo(() => buildLearningCurve(scopedHistory, curveDays), [scopedHistory, curveDays]);
  // "เรียนวิชานี้ไปกี่ %" — coverage of each subject's practice pool from
  // the same year-scoped history every card here reads, so the toggle
  // governs it too. QB lazy-loads in place; QB.length is the pool-change
  // signal (same memo contract HomeView's presets use).
  const coverageBySubject = useMemo(
    () => computeSubjectProgress({ history: scopedHistory, allQuestions: QB, customQuestions }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scopedHistory, customQuestions, QB.length],
  );
  const coverageRows = useMemo(
    () => Object.entries(coverageBySubject)
      .filter(([, r]) => r.covered > 0 && r.total > 0)
      .sort((a, b) => b[1].pct - a[1].pct)
      .slice(0, 8),
    [coverageBySubject],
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
    if (yearScope === 'all') return analytics;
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
    const weakPool = buildExamPool({ questions: [...QB, ...customQuestions], practiceMode: 'weak',
      selectedYear, history: scopedHistory, weakQuestions: analytics.weakQuestions,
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
  }, [analytics, scopedHistory, yearScope, selectedYear, customQuestions, QB.length]);
  const [osceOpen, setOsceOpen] = useState(false);
  const [diagramOpen, setDiagramOpen] = useState(false);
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
      <div className="vmx-hero">
        {/* Matches the nav label in src/lib/nav.js — the menu said
            "ความคืบหน้า" and the page it opened said "Analytics Dashboard",
            in English, on a Thai-first app. */}
        <h1>ความ<em>คืบหน้า</em></h1>
        <p>สถิติการฝึกของคุณ{analytics ? `, ฝึกต่อเนื่อง ${streak || 0} วัน` : ''}</p>
      </div>

      {/* Year-scope toggle — sets context for trend chart, heatmap,
          and learning curve. Stat cards above still show lifetime
          totals (from `analytics` which is computed cross-year). */}
      {/* A plain Thai label and two chips at the touch floor: the label used
          to be a tracked mono "ขอบเขต:" (a Latin eyebrow on a Thai page) and
          the chips were pinned to 32px under a globe emoji. */}
      <div className="vmx-dash-scope" role="group" aria-label="ดูข้อมูลของปีไหน">
        <span className="vmx-dash-scope-label">ดูข้อมูลของ</span>
        <button
          type="button"
          className={`vmx-chip ${yearScope === 'current' ? 'active' : ''}`}
          aria-pressed={yearScope === 'current'}
          onClick={() => setYearScope('current')}
        >
          ปี {selectedYear}
        </button>
        <button
          type="button"
          className={`vmx-chip ${yearScope === 'all' ? 'active' : ''}`}
          aria-pressed={yearScope === 'all'}
          onClick={() => setYearScope('all')}
        >
          ทุกปี
        </button>
        {yearScope === 'current' && history?.length > 0 && (
          <span className="vmx-dash-scope-note">
            {scopedHistory.length}/{history?.length || 0} ข้อที่ทำ
          </span>
        )}
      </div>

      {!scopedAnalytics && accountUnread ? (
        // Nothing on this device and the account could not be read: not "no progress yet".
        <StatePanel
          kind="error"
          title="ยังอ่านข้อมูลจากบัญชีไม่ได้"
          body="ข้อมูลในเครื่องยังอยู่ครบ ความคืบหน้าที่ทำจากเครื่องอื่นจะขึ้นเมื่ออ่านบัญชีได้"
          actionLabel={typeof onRetrySync === 'function' ? 'ลองอีกครั้ง' : undefined}
          onAction={typeof onRetrySync === 'function' ? onRetrySync : undefined}
        />
      ) : !scopedAnalytics && accountReading ? (
        // Not "no progress yet" either while the account is still being read.
        <StatePanel kind="loading" title="กำลังอ่านความคืบหน้าจากบัญชีของคุณ" />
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
        <>
          {/* Stat cards now reflect yearScope toggle (Palm round 3
              audit). 'current' → year-scoped totals/accuracy/weak-Q
              count. 'all' → lifetime (passed through unchanged). */}
          <div className="vmx-stat-grid">
            <div className="vmx-stat-card">
              <div className="vmx-stat-num"><DigitRoll value={scopedAnalytics.totalAttempts} /></div>
              <div className="vmx-stat-lbl">ข้อที่ทำทั้งหมด</div>
            </div>
            <div className="vmx-stat-card">
              <div className="vmx-stat-num" style={{ color: 'var(--clr-right-text)' }}><DigitRoll value={scopedAnalytics.overallPct} />%</div>
              <div className="vmx-stat-lbl">ความแม่นยำรวม</div>
            </div>
            <div className="vmx-stat-card vmx-streak-stat-card">
              <div className="vmx-stat-num" style={{ color: 'var(--clr-gold-text)' }}>{streak || 0}</div>
              <div className="vmx-stat-lbl">วันต่อเนื่อง</div>
              {streak >= 7 && (
                <div className="vmx-streak-milestone-badge">
                  {streak >= 30 ? 'เทพ!' : streak >= 14 ? 'แข็งแกร่ง!' : 'สุดยอด!'}
                </div>
              )}
            </div>
            <div className="vmx-stat-card">
              <div className="vmx-stat-num" style={{ color: 'var(--clr-rose-text)' }}>{bankLoaded ? scopedAnalytics.weakQuestions.length : '…'}</div>
              <div className="vmx-stat-lbl">ข้อที่ยังอ่อน</div>
            </div>
          </div>

          {/* Only when it has a shortcut to offer: with no weak questions and
              no bookmarks this card was a heading over nothing. */}
          {(scopedAnalytics.weakQuestions.length > 0 || bookmarks.length > 0) && (
          <div className="vmx-dash-card" style={{ marginTop: 16 }}>
            <h2>ทางลัด</h2>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
              {scopedAnalytics.weakQuestions.length > 0 && (
                <button className="vmx-btn vmx-btn-primary vmx-btn-sm" onClick={() => { setSubject('all'); setTopic(null); setPracticeMode('weak'); setMode('quick'); setView('config'); }}
                  title={yearScope === 'all' ? 'การฝึกจะใช้เฉพาะข้อของปีที่เลือกอยู่' : undefined}>
                  {/* The practice engine is year-scoped, so the number the
                      button promises must be too — in "ทุกปี" stats view the
                      count would over-promise, so it steps aside. */}
                  {yearScope === 'all' ? 'ทำข้อที่อ่อนของปีนี้' : `ทำข้อที่อ่อน (${scopedAnalytics.weakQuestions.length})`}
                </button>
              )}
              {bookmarks.length > 0 && (
                <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => { setSubject('all'); setTopic(null); setPracticeMode('bookmarks'); setMode('quick'); setView('config'); }}>
                  ทำข้อที่บันทึกไว้ ({bookmarks.length})
                </button>
              )}
            </div>
          </div>
          )}

          {trend && (
            <div className="vmx-dash-card" style={{ marginTop: 16 }}>
              <h2>7 วันล่าสุด</h2>
              <TrendChart days={trend} />
            </div>
          )}

          {/* Late-night rank — derived from history timestamps, no
              separate store. Placed next to the trend so both read as
              "study habits". Margin comes from .vmx-night-rank-card. */}
          <NightRankCard history={history} />

          <div className="vmx-dash-card" style={{ marginTop: 16 }}>
            <h2>ความหนาแน่น 12 เดือน{yearScope === 'current' ? `, ปี ${selectedYear}` : ''}</h2>
            <StreakHeatmap history={scopedHistory} />
          </div>

          {learningCurve && (
            <div className="vmx-dash-card" style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <h2 style={{ margin: 0 }}>กราฟความแม่นยำรายวิชา</h2>
                <div style={{ display: 'flex', gap: 4 }}>
                  {/* "7 วัน", not "7d": the one Thai word the page already
                      uses, at the chip's own padding so the target stays 44px. */}
                  {[7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCurveDays(d)}
                      className={`vmx-chip ${curveDays === d ? 'active' : ''}`}
                      aria-pressed={curveDays === d}
                      style={{ fontSize: 14 }}
                    >{d} วัน</button>
                  ))}
                </div>
              </div>
              <LearningCurveChart data={learningCurve} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
                {learningCurve.subjects.map((s) => (
                  <span key={s.id} className="vmx-blueprint-legend" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 'var(--legend-type, 11px)', fontFamily: 'var(--vmx-mono)', color: 'var(--clr-ink-soft)' }}>
                    <span style={{ display: 'inline-block', width: 10, height: 2, background: s.color, borderRadius: 1 }}></span>
                    {s.icon} {s.name} ({s.totalN})
                  </span>
                ))}
              </div>
              <div style={{ marginTop: 6, fontSize: 14, color: 'var(--clr-ink-soft)', fontStyle: 'italic' }}>
                เส้นแต่ละสีคือความแม่นยำต่อวันของแต่ละวิชา, เส้น 70% เป็นเกณฑ์เป้าหมาย, แตะจุดเพื่อดูจำนวนข้อ
              </div>
            </div>
          )}

          <div className="vmx-dash-grid">
            <div className="vmx-dash-card">
              {/* Says what it measures. "เรียนไปแล้ว" read as reading or
                  understanding, but this counts distinct questions attempted —
                  right or wrong — while reading progress is recorded by the
                  checklist on another screen entirely. */}
              <h2>ทำข้อสอบไปแล้วกี่ % รายวิชา</h2>
              {coverageRows.length === 0 && !bankLoaded ? (
                <div className="vmx-empty" style={{ padding: 20 }} role="status">กำลังโหลดคลังข้อสอบ</div>
              ) : coverageRows.length === 0 ? (
                <div className="vmx-empty" style={{ padding: 20 }}>ยังไม่ได้เริ่มทำข้อสอบ — กด "เริ่มฝึก" ชุดแรกแล้วความคืบหน้าของแต่ละวิชาจะขึ้นที่นี่</div>
              ) : (
                <>
                  {coverageRows.map(([id, r]) => {
                    const s = SUBJECTS.find((x) => x.id === id);
                    if (!s) return null;
                    // Same tier thresholds as accuracy, but reversed in
                    // meaning: green = the subject is nearly covered.
                    const cls = r.pct >= 80 ? '' : r.pct >= 40 ? 'mid' : 'low';
                    return (
                      <div key={id}>
                        <div className="vmx-subj-row">
                          <span>{s.icon} {s.name}</span>
                          <span className="pct">{r.pct}% ({r.covered}/{r.total})</span>
                        </div>
                        <div className="vmx-bar"><div className={`vmx-bar-fill vmx-fill-scaled ${cls}`} style={{ '--g-fill-ratio': r.pct / 100 }} /></div>
                      </div>
                    );
                  })}
                  <div className="vmx-empty" style={{ padding: '10px 0 0', fontSize: 14 }}>
                    นับเฉพาะข้อที่เคยตอบอย่างน้อยครั้งเดียว ตอบถูกหรือผิดก็นับ
                  </div>
                </>
              )}
            </div>

            <div className="vmx-dash-card">
              <h2>ความแม่นยำตามวิชา</h2>
              {SUBJECTS.filter((s) => s.id !== 'all').map((s) => {
                const stat = scopedAnalytics.bySubject[s.id];
                if (!stat || stat.total === 0) return null;
                const pct = Math.round((stat.correct / stat.total) * 100);
                const cls = pct >= 70 ? '' : pct >= 50 ? 'mid' : 'low';
                return (
                  <div key={s.id}>
                    <div className="vmx-subj-row">
                      <span>{s.icon} {s.name}</span>
                      <span className="pct">{pct}% (ถูก {stat.correct} จาก {stat.total} ครั้งที่ตอบ)</span>
                    </div>
                    <div className="vmx-bar"><div className={`vmx-bar-fill vmx-fill-scaled ${cls}`} style={{ '--g-fill-ratio': pct / 100 }} /></div>
                  </div>
                );
              })}
            </div>

            <div className="vmx-dash-card">
              <h2>หัวข้อที่อ่อน</h2>
              {analytics.weakTags.length === 0 ? (
                <div className="vmx-empty" style={{ padding: 20 }}>ยังไม่มีข้อมูลพอวิเคราะห์จุดอ่อน — ทำข้อสอบสัก 2-3 ชุดแล้วหัวข้อที่ควรเก็บจะขึ้นตรงนี้</div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                  {analytics.weakTags.map((t) => (
                    <span key={t.tag} className={`vmx-tag-pill ${t.pct < 60 ? 'weak' : ''}`}>
                      #{t.tag}, {t.pct}% ({t.total})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <div className="vmx-dash-card">
        <h2>ฝึก OSCE</h2>
        <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginBottom: 12 }}>
          ฝึก clinical-skills station แบบจับเวลา + checklist (PE, IV, intubation, suture,
          anesthesia check, CPCR). มี critical step weight เหมือนสถานีจริง.
        </div>
        <button
          type="button"
          className="vmx-btn vmx-btn-primary vmx-btn-sm"
          onClick={() => setOsceOpen(true)}
        >
          ▶️ เริ่มฝึก OSCE
        </button>
      </div>

      {osceOpen && (
        <OptionalFeature label="แบบฝึก OSCE" onClose={() => setOsceOpen(false)}>
          <OSCEDrill onClose={() => setOsceOpen(false)} />
        </OptionalFeature>
      )}

      <div className="vmx-dash-card">
        <h2>ฝึกระบุชื่อบน diagram</h2>
        <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginBottom: 12 }}>
          ฝึก label anatomy แบบ active recall — แตะจุดบน diagram → เลือก label, ตอนนี้มี 2 ชุด (Heart, Eye) เริ่มต้นไว้
        </div>
        <button
          type="button"
          className="vmx-btn vmx-btn-primary vmx-btn-sm"
          onClick={() => setDiagramOpen(true)}
        >
          ▶️ เริ่มฝึก diagram
        </button>
      </div>

      {diagramOpen && (
        <OptionalFeature label="แบบฝึก diagram" onClose={() => setDiagramOpen(false)}>
          <DiagramLabelDrill onClose={() => setDiagramOpen(false)} />
        </OptionalFeature>
      )}

      <WebVitalsPanel />

      <div className="vmx-dash-card">
        <h2>สำรองและย้ายข้อมูล</h2>
        <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginBottom: 12 }}>
          ข้อมูลหลักรวมข้อที่บันทึก ประวัติ โน้ต การ์ดทบทวน และ checklist ส่วนประวัติรายละเอียดและเครื่องมือในเครื่องมีไฟล์สำรองแยก ก่อนนำเข้าระบบจะตรวจและสรุปรายการให้ยืนยัน
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={exportData}>ส่งออกไฟล์สำรอง</button>
          <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" disabled={archiveBusy} onClick={exportDetails}>{archiveBusy ? 'กำลังอ่านประวัติ…' : 'สำรองประวัติแบบละเอียด'}</button>
          <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={exportExtras}>สำรองเครื่องมือในเครื่อง</button>
          {ownerId && recoveryArchive && <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => {
            try { downloadJSON({ ...recoveryArchive.local, syncRecovery: recoveryArchive }, `vetmock-sync-recovery-${fileStamp()}.json`); }
            catch (error) { alertDialog(thaiError(error, 'ดาวน์โหลดสำเนากู้คืนไม่สำเร็จ กรุณาลองอีกครั้ง')); }
          }}>ดาวน์โหลดสำเนาก่อนเลือกข้อมูลซิงก์</button>}
          {/* A real button: a label around a display:none input is not in the
              tab order, so the keyboard could never restore a backup. */}
          <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => importInputRef.current?.click()}>
            นำเข้าไฟล์สำรอง
          </button>
          <input ref={importInputRef} type="file" accept=".json" onChange={importData} style={{ display: 'none' }} />
        </div>
        {eventArchiveParts.length > 0 && <div style={{ marginTop: 12 }}>
          <p>ข้อมูลมีหลายรายการ แยกไฟล์เพื่อให้นำเข้ากลับได้ กรุณาเก็บทุกส่วน</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{eventArchiveParts.map((part, index) => (
            <button key={index} type="button" className="vmx-btn vmx-btn-ghost" onClick={() => downloadJSON(part, `vetmock-study-events-part-${index + 1}.json`)}>ส่วน {index + 1}, {part.events.length} รายการ</button>
          ))}</div>
        </div>}
        <p style={{ marginTop: 12, fontSize: 14, color: 'var(--clr-ink-soft)' }}>เครื่องมือในเครื่องรวมโน้ตวิดีโอ Pinboard Flashcard/Cloze และชุดปิดภาพ รอยเขียน PDF ส่งออกพร้อมไฟล์ได้จากหน้าอ่าน PDF</p>
      </div>

      <div className="vmx-btn-row" style={{ marginTop: 20 }}>
        <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={async () => {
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
      </div>

      <div className="vmx-btn-row" style={{ marginTop: 24 }}>
        <button className="vmx-btn vmx-btn-ghost" onClick={() => setView('home')}>← หน้าแรก</button>
      </div>
    </>
  );
}
