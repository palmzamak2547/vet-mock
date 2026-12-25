// ============================================================
// ProfileView — "โปรไฟล์": the student's own page
// ============================================================
// Read top to bottom, it answers in order:
//   who am I here         the identity card: the picture classmates see (a tap
//                         changes it, PhotoSheet.jsx) with the level round it,
//                         the name, edited in place with the row they will see
//   what is next          the coming papers from the timetable, the one goal
//   how far have I come   four weeks of answers as a small figure, the
//                         badges earned and the next one with how far it is
//   where do I stand      my own line on the board and a way to the board
//                         (signed in; the groups entry is hidden for now)
//   the rest              reading, review, timetable, settings, the app
//
// A student with nothing yet gets one next thing to do instead of zeros.
//
// Every number is read from data the app already keeps (history, the streak
// record, the reading checklist, SR cards, the timetable, the board) and is
// said for what it is. The level is rebuilt from the synced history and
// review cards plus the quest points the account carries (lib/xp.js shownXp),
// so it is the same on every device.
//
// It works WITHOUT an account: everything but the identity and the board is
// local study data, and the identity card becomes the invitation to sign in.
// ============================================================

import { shownName, nameWords } from '../lib/public-display.js';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import BackBar from '../components/BackBar.jsx';
import ThemePicker from '../components/ThemePicker.jsx';
import PWAInstallChip from '../components/PWAInstallChip.jsx';
import NavIcon from '../components/NavIcon.jsx';
import IdentityEditor from '../components/IdentityEditor.jsx';
import OwnPhoto, { OwnPhotoNote } from '../components/OwnPhoto.jsx';
import { useOwnFace } from '../hooks/useOwnFace.js';
import ActivityFigure from '../components/ActivityFigure.jsx';
import { storage } from '../hooks/useStorage.js';
import { SUBJECTS, SUBJECTS_BY_YEAR, CURRENT_YEAR } from '../data/curriculum.js';
import { getNextClass, getCurrentClass, getUpcomingExams, examEndMs, examTitle, fmtThaiDate, SEMESTER } from '../data/schedule.js';
import { levelFor, xpForNextLevel } from '../lib/xp.js';
import { shownXp } from '../lib/xp-account.js';
import { earnedBadges, nextBadge } from '../lib/badges.js';
import { truncateThai } from '../lib/thai-text.js';
import { NAME_NOT_KNOWN, askForNameAgain, nameState } from '../lib/identity-gate.js';
import { cohortForYear, isAutoName, showsOnBoards, boardStanding } from '../lib/public-identity.js';
import {
  dayKey, rowTime, daysTrack, recentSessions, sessionWhen, subjectsStarted, topicsRead, classRowLabel,
} from '../lib/study-record.js';
import { streakShown } from '../hooks/utils.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
// The card and its styles load when the hub draws, never with the idle warm-up
// of this screen on Home's first visit (perf-budget.spec.js counts those requests).
const MyCardTile = lazyWithRetry(() => import('../components/MyCardTile.jsx'));
import '../styles-profile.css';

// A name with no space in it that a 390 px phone would break at the full size.
const LONG_WORD = /\S{12}/;

/** Counts the hub shows. Pure, so the numbers can never disagree with the
 *  history the rest of the app renders. */
function useStats(history, streakData) {
  const rows = Array.isArray(history) ? history : [];
  const today = dayKey(Date.now());
  let todayCount = 0;
  let correctCount = 0;
  for (const row of rows) {
    if (!row) continue;
    // rowTime reads a timestamp or an ISO string, as the figure beside this
    // does; Number() alone dropped synced ISO rows the figure counted.
    const t = rowTime(row.date);
    if (t != null && dayKey(t) === today) todayCount += 1;
    if (row.correct === true) correctCount += 1;
  }
  return {
    total: rows.length,
    todayCount,
    correctCount,
    // The saved streak is the authority — it is the only number that knows
    // about a freeze. HomeView reads it the same way, so the hub cannot show
    // a streak the record does not agree with.
    // Read as of today (streakShown): a run that ended reads 0.
    streak: streakShown(streakData, Date.now(), rows),
  };
}

const subjectName = (id) => SUBJECTS.find((s) => s.id === id)?.name || id;

/** วันนี้ / พรุ่งนี้ / อีก N วัน, counted in Bangkok days by the timetable. */
const timeLeft = (days) => (days <= 0 ? 'วันนี้' : days === 1 ? 'พรุ่งนี้' : `อีก ${days} วัน`);

export default function ProfileView({
  goHome,
  setView,
  openScope = null,
  user = null,
  profile = null,
  history,
  streakData,
  readingChecklist,
  srCards,
  onVoiceSettings,
  theme = 'light',
  themePref,
  setTheme = () => {},
  palette = 'default',
  setPalette = () => {},
  uiLang = 'th',
  setUiLang,
  hasSupabase = true,
  selectedYear = null,
  onIdentitySaved = null,
  // Opens a subject's topic list; null keeps recent-activity rows as plain text.
  openSubject = null,
}) {
  const stats = useStats(history, streakData);
  const reviewCount = srCards && typeof srCards === 'object' ? Object.keys(srCards).length : 0;
  const accuracy = stats.total > 0 ? Math.round((stats.correctCount / stats.total) * 100) : null;

  // The app's one year: what App holds (vmx-selected-year), the year Home,
  // the leaderboard and the timetable use. The cohort is read from it.
  const year = Number(selectedYear ?? storage.get('vmx-selected-year', CURRENT_YEAR)) || CURRENT_YEAR;
  const cohort = cohortForYear(year, SEMESTER?.cohortNote);
  const yearSubjects = SUBJECTS_BY_YEAR[year] || [];
  const started = useMemo(() => subjectsStarted(readingChecklist, yearSubjects), [readingChecklist, yearSubjects]);
  const readCount = useMemo(() => topicsRead(readingChecklist, yearSubjects), [readingChecklist, yearSubjects]);
  const sessions = useMemo(() => recentSessions(history, { limit: 4 }), [history]);
  const month = useMemo(() => daysTrack(history, 28), [history]);
  const nextClass = getNextClass(year);
  const classNow = getCurrentClass(year);
  const classLabel = classRowLabel(nextClass, classNow, (s) => truncateThai(s, 22));

  // The coming papers, from the timetable: the next is the page's one goal.
  const papers = useMemo(() => {
    const now = Date.now();
    return getUpcomingExams(`y${year}`, new Date(now)).filter((e) => examEndMs(e) > now).slice(0, 3);
  }, [year]);
  const goal = papers[0] || null;
  const goalWeek = useMemo(() => {
    if (!goal) return 0;
    const from = Date.now() - 7 * 86400000;
    return (Array.isArray(history) ? history : []).filter((r) => r?.subject === goal.subject && (rowTime(r.date) ?? 0) >= from).length;
  }, [goal, history]);

  // One streak for the tile and the trophies: the saved streak the tile shows
  // is handed to the badge count, so the two can never disagree.
  const badges = useMemo(() => earnedBadges({ history: history || [], srCards: srCards || {}, currentStreak: stats.streak }), [history, srCards, stats.streak]);
  const upNext = useMemo(() => nextBadge({ history: history || [], srCards: srCards || {}, currentStreak: stats.streak }), [history, srCards, stats.streak]);

  // Level, the number the header chip shows too: one function of what
  // follows the account, the same on every device (lib/xp.js shownXp).
  const totalXp = shownXp({ history: history || [], srCards: srCards || {}, user });
  const level = levelFor(totalXp);
  const progress = xpForNextLevel(totalXp);
  const empty = stats.total === 0;

  return (
    <>
      <BackBar onBack={goHome || (() => setView('home'))} label="หน้าแรก" />

      <div className="vmx-hero vmx-profile-hero">
        <h1>โปรไฟล์</h1>
      </div>

      <div className="vmx-hub">
        <div className="vmx-hub-main">
          {user ? (
            <IdentityCard
              user={user}
              profile={profile}
              year={year}
              cohort={cohort}
              level={{ level, pct: progress.pct, left: progress.needed - progress.current }}
              onSaved={onIdentitySaved}
              onYear={() => (openScope ? openScope('year-select') : setView('year-select'))}
            />
          ) : (
            <section className="vmx-dash-card vmx-profile-card vmx-hub-id is-guest" aria-labelledby="hub-guest">
              <span className="vmx-hub-pic" aria-hidden="true"><NavIcon name="user" size={24} /></span>
              <div className="vmx-hub-who">
                <h2 id="hub-guest" className="vmx-hub-name">ใช้งานแบบไม่เข้าสู่ระบบ</h2>
                <p className="vmx-hub-meta">ปี {year}{cohort ? ` รุ่น ${cohort}` : ''} ข้อมูลเรียนอยู่ในเครื่องนี้</p>
                <p className="vmx-hub-meta">เข้าสู่ระบบเพื่อเก็บความคืบหน้าลงบัญชี ใช้ต่อได้ทุกเครื่อง และตั้งชื่อที่เพื่อนเห็น</p>
                {hasSupabase && (
                  <button type="button" className="vmx-btn vmx-btn-primary vmx-btn-sm vmx-profile-signin" onClick={() => setView('auth')}>
                    เข้าสู่ระบบ
                  </button>
                )}
              </div>
            </section>
          )}

          {/* ── The one goal: the next paper ──────────────────────────── */}
          {goal ? (
            <section className="vmx-dash-card vmx-profile-card vmx-hub-goal" aria-labelledby="hub-goal">
              <h2 id="hub-goal">สอบถัดไป</h2>
              <div className="vmx-hub-goal-main">
                <div className="vmx-hub-goal-left">
                  <span className="vmx-hub-goal-days">{timeLeft(goal.daysLeft)}</span>
                  <span className="vmx-hub-goal-what">{examTitle(goal)}</span>
                  <span className="vmx-hub-meta">{fmtThaiDate(goal.date)}{goal.time ? ` เวลา ${goal.time}` : ''}</span>
                </div>
              </div>
              <p className="vmx-hub-meta">
                {goalWeek > 0 ? `7 วันที่ผ่านมาทำวิชานี้ ${goalWeek} ข้อ` : 'ยังไม่ได้ทำวิชานี้ใน 7 วันที่ผ่านมา'}
              </p>
              {typeof openSubject === 'function' && SUBJECTS.some((s) => s.id === goal.subject) && (
                <button type="button" className="vmx-btn vmx-btn-primary vmx-btn-sm" onClick={() => openSubject(goal.subject)}>
                  ฝึกวิชานี้
                </button>
              )}
              {papers.length > 1 && (
                <ul className="vmx-hub-papers" aria-label="สอบถัดจากนั้น">
                  {papers.slice(1).map((p) => (
                    <li key={p.id}>
                      <span>{examTitle(p)}</span>
                      <span className="vmx-hub-num">{timeLeft(p.daysLeft)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {/* ── Progress, or the one next thing ───────────────────────── */}
          {empty ? (
            <section className="vmx-dash-card vmx-profile-card vmx-hub-empty" aria-labelledby="hub-start">
              <h2 id="hub-start">เริ่มจากข้อเดียว</h2>
              <p>ทำข้อแรกแล้วหน้านี้จะเริ่มเก็บสถิติ เหรียญ และกราฟการเรียนของคุณ</p>
              {goal && typeof openSubject === 'function' && SUBJECTS.some((s) => s.id === goal.subject) ? (
                <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => openSubject(goal.subject)}>
                  เริ่มที่ {truncateThai(examTitle(goal), 24)}
                </button>
              ) : (
                <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => setView('home')}>เลือกวิชาที่หน้าแรก</button>
              )}
            </section>
          ) : (
            <section className="vmx-dash-card vmx-profile-card" aria-labelledby="hub-progress">
              <div className="vmx-hub-head">
                <h2 id="hub-progress">ความคืบหน้า</h2>
                {/* The full page also holds the backup import. */}
                <button type="button" className="vmx-hub-more" onClick={() => setView('dashboard')}>ดูทั้งหมด <span className="vmx-turn" aria-hidden="true" /></button>
              </div>
              <ActivityFigure days={month} />
              <dl className="vmx-hub-facts">
                <div><dt>วันต่อเนื่อง</dt><dd className="vmx-hub-num">{stats.streak}</dd></div>
                <div><dt>วันนี้</dt><dd className="vmx-hub-num">{stats.todayCount}</dd></div>
                <div><dt>ทั้งหมด</dt><dd className="vmx-hub-num">{stats.total.toLocaleString()}</dd></div>
                {accuracy !== null && <div><dt>ตอบถูก</dt><dd className="vmx-hub-num">{accuracy}%</dd></div>}
              </dl>

              <h3 className="vmx-hub-sub">เหรียญ</h3>
              {badges.length > 0 && (
                <ul className="vmx-hub-badges" aria-label={`ได้แล้ว ${badges.length} เหรียญ`}>
                  {badges.map((b) => (
                    <li key={b.id} title={b.why}>
                      <img src={b.src} alt="" width="48" height="48" decoding="async" />
                      <span>{b.label}</span>
                    </li>
                  ))}
                </ul>
              )}
              {upNext ? (
                <div className="vmx-hub-next">
                  <img src={upNext.src} alt="" width="40" height="40" decoding="async" className="is-locked" />
                  <div className="vmx-hub-next-body">
                    <span>เหรียญถัดไป <strong>{upNext.label}</strong></span>
                    <span className="vmx-hub-bar" aria-hidden="true">
                      <span style={{ transform: `scaleX(${Math.min(1, upNext.have / upNext.need)})` }} />
                    </span>
                    <span className="vmx-hub-meta vmx-hub-num">{upNext.have.toLocaleString()} จาก {upNext.need.toLocaleString()} {upNext.unit}</span>
                  </div>
                </div>
              ) : badges.length === 0 ? null : <p className="vmx-hub-meta">ได้ครบทุกเหรียญที่นับจากประวัติแล้ว</p>}

              {!user && <LevelLine level={level} pct={progress.pct} left={progress.needed - progress.current} />}
            </section>
          )}

          <section className="vmx-dash-card vmx-profile-card" aria-labelledby="hub-study">
            <h2 id="hub-study">การเรียนของฉัน</h2>
            {/* Pictures and names; a line under one only where it tells something of the student's own. */}
            <div className="vmx-hub-tiles">
              <Tile icon="progress" label="ความคืบหน้า" onClick={() => setView('dashboard')} />
              <Tile icon="calendar" label="ตารางเรียน" onClick={() => setView('schedule')} />
              <Tile icon="book" label="รายการอ่าน" value={readCount > 0 ? `อ่านแล้ว ${readCount} หัวข้อ` : ''} onClick={() => setView('reading-checklist')} />
              {/* A total, said as a total: srCards holds every card ever stored, due or not, while Home counts
                  only the ones due in the chosen year and phase. */}
              <Tile icon="repeat" label="ทบทวนตามรอบ" value={reviewCount > 0 ? `ทั้งหมด ${reviewCount} ใบ` : ''} onClick={() => setView('sr-session')} />
              <Tile icon="pin" label="กระดานทบทวน" onClick={() => setView('pinboard')} />
              <Tile icon="wiki" label="VetWiki" onClick={() => setView('knowledge')} testId="profile-vetwiki-row" />
              <Tile icon="flag" label="สรุปช่วงสอบ" onClick={() => setView('phase-wrapped')} />
              {year === 4 && <Tile icon="calculator" label="สัดส่วนคะแนน" onClick={() => setView('scores')} />}
            </div>
            {classLabel && (
              <button type="button" className="vmx-hub-class" onClick={() => setView('schedule')}>
                <NavIcon name="clock" size={18} />
                <span>{classLabel}</span>
              </button>
            )}
          </section>
        </div>

        <div className="vmx-hub-side">
          {user && hasSupabase && (
            <StandingStrip user={user} year={year} setView={setView} />
          )}

          {sessions.length > 0 && (
            <section className="vmx-dash-card vmx-profile-card" aria-labelledby="hub-recent">
              <h2 id="hub-recent">กิจกรรมล่าสุด</h2>
              <ul className="vmx-activity">
                {sessions.map((s, i) => {
                  const parts = (
                    <>
                      <span className="vmx-activity-when">{sessionWhen(s.startedAt)}</span>
                      <span className="vmx-activity-what">
                        <strong>{s.subject === 'all' ? 'หลายวิชา' : subjectName(s.subject)}</strong> <span className="vmx-hub-count">{`${s.total} ข้อ ถูก ${s.correct}`}</span>
                      </span>
                    </>
                  );
                  // Only a real subject can be opened; a cross-subject set ('all')
                  // or an unknown id stays a plain line.
                  const canOpen = typeof openSubject === 'function' && SUBJECTS.some((x) => x.id === s.subject);
                  return (
                    <li key={`${s.startedAt}-${i}`} className={canOpen ? 'vmx-activity-item' : 'vmx-activity-row'}>
                      {canOpen
                        ? (
                          <button type="button" className="vmx-activity-row vmx-activity-open" onClick={() => openSubject(s.subject)}>
                            {parts}
                          </button>
                        )
                        : parts}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <Suspense fallback={null}>
            <MyCardTile {...{ user, profile, history, srCards, streakData, selectedYear: year, theme, onOpen: () => setView('card-studio') }} />
          </Suspense>

          <section className="vmx-dash-card vmx-profile-card" aria-labelledby="hub-settings">
            <h2 id="hub-settings">การตั้งค่า</h2>
            <Row icon="speaker" label="เสียงอ่าน" onClick={onVoiceSettings} />
            {/* Theme + motion: ThemePicker is the app's one owner of both, and it
                lives in the header as a popover. Mounting the same component here
                keeps them from drifting instead of growing a second copy. */}
            <div className="vmx-profile-theme">
              <NavIcon name="sun" size={20} />
              <span>ธีมและสี</span>
              <ThemePicker theme={theme} themePref={themePref} setTheme={setTheme} palette={palette} setPalette={setPalette} uiLang={uiLang} setUiLang={setUiLang} />
            </div>
            <Row icon="link" label="เชื่อมแอป" note="ปฏิทิน Anki LINE" apps={['google-calendar', 'anki', 'line']} onClick={() => setView('connect-apps')} />
            {user && (
              <Row icon="settings" label="บัญชีและข้อมูล" note="เข้าสู่ระบบ ดาวน์โหลดข้อมูล ออกจากระบบ" onClick={() => setView('account-settings')} />
            )}
          </section>

          <section className="vmx-dash-card vmx-profile-card" aria-labelledby="hub-app">
            <h2 id="hub-app">แอปของฉัน</h2>
            <div className="vmx-profile-install">
              {/* The permanent place to install: ignores Home's "don't show again"
                  and explains the manual steps when the browser offers nothing. */}
              <PWAInstallChip hub />
            </div>
            <Row icon="info" label="เกี่ยวกับ VetMock" onClick={() => setView('about')} />
            <Row icon="note" label="แจ้งปัญหาหรือเสนอฟีเจอร์" onClick={() => setView('feedback')} />
          </section>
        </div>
      </div>
    </>
  );
}

// ── The level, as a line that fills ─────────────────────────────────
function LevelLine({ level, pct, left }) {
  return (
    <div className="vmx-hub-level">
      <span className="vmx-hub-level-now">{`เลเวล ${level}`}</span>
      <span className="vmx-hub-meta vmx-hub-num">{`อีก ${left.toLocaleString()} XP`}</span>
      <span className="vmx-hub-bar" aria-hidden="true"><span style={{ transform: `scaleX(${pct / 100})` }} /></span>
    </div>
  );
}

// ── The identity card: the picture opens its sheet, the name is edited in place ──
function IdentityCard({ user, profile, year, cohort, level, onSaved, onYear }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(null); // null | 'ok' | 'partial'
  const openRef = useRef(null);
  const face = useOwnFace(user.id);
  const named = nameState(profile);
  // While the row is read, the name this device last showed for the account.
  const name = profile?.username || '';
  const auto = named === 'known' && isAutoName(name, user?.email, user);
  const held = named !== 'known' && face?.name && !isAutoName(face.name, user?.email, user) ? shownName(face.name) : '';
  const nameLine = named !== 'known' ? held || NAME_NOT_KNOWN[named] : auto ? 'ยังไม่ได้ตั้งชื่อ' : shownName(name);
  // Saved before the display rule: others now see "นิสิต" for it.
  const masked = Boolean(name) && shownName(name) === 'นิสิต' && name !== 'นิสิต';
  const shown = showsOnBoards(user);
  const headingId = 'hub-identity';

  // The confirmation stays where the change was made, then gets out of the way.
  useEffect(() => {
    if (!saved) return undefined;
    const t = setTimeout(() => setSaved(null), saved === 'ok' ? 4000 : 9000);
    return () => clearTimeout(t);
  }, [saved]);

  // Back to the card the student opened, once it is drawn again (an effect,
  // not a frame callback: WebKit dropped a focus sent before the commit).
  const refocus = useRef(false);
  useEffect(() => {
    if (editing || !refocus.current) return;
    refocus.current = false;
    openRef.current?.focus();
  }, [editing]);
  const close = (result) => {
    refocus.current = true;
    setEditing(false);
    if (result) setSaved(result);
  };
  const edit = () => { setSaved(null); if (named === 'known') setEditing(true); else if (named === 'unread') askForNameAgain(); };

  return (
    <section className={`vmx-dash-card vmx-profile-card vmx-hub-id${editing ? ' is-editing' : ''}`} aria-labelledby={headingId}>
      <h2 id={headingId} className="vmx-sr-only">ตัวตนที่เพื่อนเห็น</h2>
      {!editing ? (
        <>
          <div className="vmx-hub-me">
            <OwnPhoto user={user} profile={profile} level={level} onProfile={(next) => { onSaved?.(next); setSaved('ok'); }} />
            <div className="vmx-hub-who">
              <button
                ref={openRef}
                type="button"
                className="vmx-hub-id-open"
                aria-disabled={named === 'loading' || undefined}
                onClick={edit}
                aria-label={named === 'unread' ? 'ลองโหลดชื่ออีกครั้ง' : `แก้ชื่อที่เพื่อนเห็น ตอนนี้ ${nameLine}`}
                data-testid="hub-identity"
              >
                <span translate={held || (named === 'known' && !auto) ? nameWords(nameLine === 'นิสิต' ? '' : nameLine) : undefined} className={`vmx-hub-name${LONG_WORD.test(nameLine) ? ' is-long' : ''}`}>{nameLine}</span>
                <NavIcon name={named === 'unread' ? 'repeat' : 'pen'} size={18} />
              </button>
              <div className="vmx-hub-chips">
                <button type="button" className="vmx-hub-chip" onClick={onYear} aria-label={`ปี ${year}${cohort ? ` รุ่น ${cohort}` : ''} เปลี่ยนชั้นปี`}>
                  <span>{`ปี ${year}${cohort ? ` รุ่น ${cohort}` : ''}`}</span>
                  <span className="vmx-context-caret" aria-hidden="true" />
                </button>
                <button type="button" className={`vmx-hub-chip${shown ? ' is-on' : ''}`} onClick={edit} aria-disabled={named !== 'known' || undefined}>
                  <NavIcon name="trophy" size={16} />
                  <span>{shown ? 'แสดงบนกระดานอันดับ' : 'ไม่แสดงบนกระดานอันดับ'}</span>
                </button>
              </div>
            </div>
          </div>
          {named === 'unread' && <p className="vmx-hub-auto">ชื่อที่ตั้งไว้ยังอยู่ในบัญชี แตะที่ชื่อเพื่อลองโหลดอีกครั้ง</p>}
          {named === 'known' && !auto && masked && (
            <p className="vmx-hub-auto">เพื่อนเห็นคุณเป็น นิสิต เพราะชื่อนี้อ่านเหมือนรหัสหรืออีเมล แตะที่ชื่อเพื่อตั้งใหม่</p>
          )}
          {auto && (
            <p className="vmx-hub-auto">
              {name ? `ตอนนี้เพื่อนเห็นคุณเป็น ${name} ซึ่งระบบตั้งให้` : 'ยังไม่มีชื่อที่คุณตั้งเอง'} แตะที่ชื่อเพื่อเลือกชื่อของคุณ
            </p>
          )}
          {/* What became of a picture just sent stands where the level's words are, so nothing on the page moves. */}
          <div className="vmx-hub-foot">
            <LevelLine {...level} />
            <OwnPhotoNote uid={user.id} />
          </div>
          <p className={`vmx-hub-saved${saved ? ' is-on' : ''}`} role="status" aria-live="polite">
            {saved === 'ok' ? 'บันทึกแล้ว เพื่อนเห็นแบบนี้ตั้งแต่ตอนนี้'
              : saved === 'partial' ? 'บันทึกชื่อและรูปแล้ว แต่เรื่องกระดานอันดับยังไม่ได้บันทึก แตะที่ชื่อเพื่อลองอีกครั้ง'
                : ''}
          </p>
        </>
      ) : (
        <IdentityEditor
          user={user}
          profile={profile}
          mode="edit"
          headingId={headingId}
          onCancel={() => close(null)}
          onSaved={(next, info) => { onSaved?.(next, info); close(info?.metaSaved === false ? 'partial' : 'ok'); }}
        />
      )}
    </section>
  );
}

// ── My own line on the board ─────────────────────────────────────────
function StandingStrip({ user, year, setView }) {
  const [state, setState] = useState({ status: 'loading', standing: null });
  const optedOut = !showsOnBoards(user);
  useEffect(() => {
    if (optedOut) { setState({ status: 'ready', standing: boardStanding(user, []) }); return undefined; }
    let alive = true;
    Promise.all([import('../lib/api.js'), import('../lib/leaderboard-gate.js')])
      .then(([api, gate]) => api.getLeaderboard({ year, scoreSource: 'server' }).then((rows) => gate.aggregateLeaderboard(rows || [])))
      .then((rows) => { if (alive) setState({ status: 'ready', standing: boardStanding(user, rows) }); })
      .catch(() => { if (alive) setState({ status: 'error', standing: null }); });
    return () => { alive = false; };
  }, [user, year, optedOut]);

  const s = state.standing;
  let line = 'กำลังดูอันดับของคุณ';
  if (state.status === 'error') line = 'ดูอันดับไม่ได้ตอนนี้ เปิดกระดานเพื่อลองอีกครั้ง';
  else if (s?.kind === 'hidden') line = 'คุณเลือกไม่แสดงบนกระดาน เพื่อนจึงไม่เห็นคะแนนของคุณบนกระดาน';
  else if (s?.kind === 'ranked') line = `อันดับ ${s.rank} จาก ${s.of} คนในปี ${year}`;
  // The board lists its first 200: past them the rank is not known here, and
  // the line says so rather than "not on the board".
  else if (s?.kind === 'absent') line = s.capped
    ? `ยังไม่อยู่ใน ${s.of} อันดับแรกของปี ${year} ทำชุดที่ระบบตรวจให้ได้คะแนนสูงขึ้นเพื่อขึ้นกระดาน`
    : `ยังไม่มีชื่อบนกระดานปี ${year} ส่งชุดที่ระบบตรวจอย่างน้อย 5 ข้อเพื่อขึ้นกระดาน`;

  return (
    <section className="vmx-dash-card vmx-profile-card vmx-hub-standing" aria-labelledby="hub-standing" aria-busy={state.status === 'loading' || undefined}>
      <h2 id="hub-standing">ในรุ่นของฉัน</h2>
      <p className={`vmx-hub-standing-line${s?.kind === 'ranked' ? ' is-ranked' : ''}`} data-testid="hub-standing">
        {s?.kind === 'ranked' ? (
          <><span className="vmx-hub-rank">{s.rank}</span><span>{line}</span></>
        ) : line}
      </p>
      <div className="vmx-hub-standing-go">
        <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setView('leaderboard-global')}>กระดานอันดับ</button>
      </div>
    </section>
  );
}

// One destination row. Rows are the shape this hub is made of, so they get a
// component rather than the same eight inline styles four times over.
//
// A row is a navigation line, not a button: it carries its own class
// (`vmx-profile-row`, declared in styles.css) and nothing else, the same way
// the rail's rows carry `.vmx-nav-row` instead of `.vmx-btn`. Composing a row
// from `.vmx-btn` is what docs/DESIGN_SYSTEM.md rules out — that class sets
// justify-content:center at equal specificity but later in the file, so it
// silently won over the row's own layout and the sidebar's icons scattered
// 14px. Box, alignment, spacing, hover and keyboard focus all belong to the
// class; nothing here may re-declare them inline, or the two start competing
// on source order again. Only the copy inside the row keeps its own sizes.
function Row({ icon, label, note, apps, onClick, testId }) {
  return (
    <button
      type="button"
      className="vmx-profile-row"
      onClick={onClick}
      data-testid={testId}
    >
      <NavIcon name={icon} size={20} />
      <span className="vmx-profile-row-text">
        <span className="vmx-profile-row-label">{label}</span>
        {note && <span className={apps ? 'vmx-sr-only' : 'vmx-profile-row-note'}>{note}</span>}
      </span>
      {apps && <span className="vmx-profile-row-apps">{apps.map((a) => <img key={a} src={`/brand/${a}.svg`} alt="" width="22" height="22" decoding="async" />)}</span>}
      <span aria-hidden="true" className="vmx-turn" />
    </button>
  );
}

// A place of the student's own: its picture, its name, and what is in it when there is something to say.
function Tile({ icon, label, value = '', onClick, testId }) {
  return (
    <button type="button" className="vmx-hub-tile" onClick={onClick} data-testid={testId}>
      <span className="vmx-hub-tile-icon" aria-hidden="true"><NavIcon name={icon} size={22} /></span>
      <span>{label}</span>
      {value && <span className="vmx-hub-tile-value">{value}</span>}
    </button>
  );
}
