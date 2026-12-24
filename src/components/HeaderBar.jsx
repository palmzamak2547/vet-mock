// ============================================================
// HeaderBar — app header (way back or brand · where you are · tools)
// ============================================================
// Three zones, in reading order:
//   1. the corner — the paw on Home, the way back everywhere else
//                   (lib/header-back.js: a view's BackBar stands here)
//   2. where      — "ปี 4 | ทม.1 กลาง" as ONE control (what am I studying
//                   right now), each half switching its own axis. Once the
//                   page's title has scrolled out of sight, the title: beside
//                   it on a wide screen, in its place on a phone
//   3. tools      — level · streak · saved · search · theme · account. The
//                   account is always the last one, in the corner. A phone
//                   keeps search and the account, and Home the saved
//                   questions; the theme moves into the account's menu
//
// De-slop pass 2026-07-24: this used to carry 11 controls and 8 emoji in a
// single row. The 📖 Wiki and 📊 Analytics buttons were removed outright —
// both are now first-class destinations in the Sidebar (desktop) and the
// BottomNav (mobile), so the header was duplicating navigation. Saved
// questions stays (it is NOT in those navs) but only appears when there is
// something saved, instead of sitting there permanently disabled. Emoji are
// replaced by line icons or plain text: a header is chrome, not decoration.
//
// Presentation driven by props; its own state is only where the page is
// scrolled to, the level the chip read and the open theme panel. The header is
// hidden by the caller on full-screen views (exam/results/review/auth/
// year-select); this component assumes it's being rendered, so the
// view-gating stays in App.jsx.
// ============================================================

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from './OptionalFeature.jsx';
import { hasSupabase } from '../lib/supabase.js';
import UserMenu from './UserMenu.jsx';
import ThemePicker from './ThemePicker.jsx';
import { OPEN_APPEARANCE } from '../lib/header-events.js';
import NavIcon from './NavIcon.jsx';
import { commandShortcutLabel } from '../lib/nav.js';
import Wordmark from './Wordmark.jsx';
import { phaseLabel, unsplitNotice } from '../lib/current-phase.js';
import { streakShown } from '../hooks/utils.js';
import { useHeaderScroll } from '../hooks/useHeaderScroll.js';
import { useOwnFace } from '../hooks/useOwnFace.js';
import { NET_NOTE_SHOW } from './NetNote.jsx';
import { readBack, subscribeBack, takeBack } from '../lib/header-back.js';
import { readDesign, subscribeDesign } from '../lib/design-preference.js';

// XP chip — Lv N · XXX XP · thin progress bar. Lazy because the
// gamification isn't critical for first paint.
const XpChip = lazyWithRetry(() => import('./XpChip.jsx'));

// Text only — the phase is context, and 4 different emoji across 4 phases
// read as decoration rather than meaning.
const PHASE_PILL_LABELS = {
  '1-mid': 'ทม.1 กลาง',
  '1-final': 'ทม.1 ปลาย',
  '2-mid': 'ทม.2 กลาง',
  '2-final': 'ทม.2 ปลาย',
};

export default function HeaderBar({
  view, setView, goHome,
  selectedYear, selectedYearStored, selectedPhase, phaseStatus = null,
  // (page) => opens the sheet for the year and the period, or in the classic design that page.
  openScope, warmScope,
  setPaletteOpen,
  bookmarks, setPracticeMode, setMode,
  streakData,
  // What the level is rebuilt from (XpChip, lib/xp.js shownXp).
  history = null,
  srCards = null,
  // The sync store has this account's history (the level's carry waits for it).
  xpReady = false,
  online = true,
  // Connected, and the account does not answer.
  accountAway = false,
  // `accountReading`: this device has a session whose account is still being read.
  user, accountReading = false, profile, handleSignOut,
  theme, themePref, setTheme, palette, setPalette, season, setSeasonPref, uiLang, setUiLang,
}) {
  const showYear = selectedYearStored !== null && view !== 'year-select';
  const unsplit = unsplitNotice(phaseStatus);
  const showPhase = showYear && phaseStatus?.reason !== 'not-applicable' && view !== 'phase-select';
  const phaseText = selectedPhase ? PHASE_PILL_LABELS[selectedPhase] : (unsplit ? 'ไม่แยกช่วงสอบ' : 'ทุกช่วงสอบ');
  const savedCount = bookmarks?.length || 0;
  const streakNow = streakShown(streakData, Date.now(), history);
  const shortcutLabel = commandShortcutLabel();
  // Home on a phone opens the way a super-app home does: a full-width search
  // field right under the header, in the place a thumb already expects it
  // (CUNEX, Trip.com, Grab). It is the ⌘K pill at a width a finger can hit,
  // and it opens the same palette. CSS shows it only on screens without the
  // rail and hides the round search button there, so Home on a phone has
  // one search affordance, not two; every other screen keeps the button.
  const isHome = view === 'home';
  const face = useOwnFace(user?.id || null, 'settled');

  // The new design's bar stays on screen, so it carries the way back and, once
  // it has scrolled away, the page's title. The classic one scrolls off with
  // the page and keeps both in the page.
  const glass = useSyncExternalStore(subscribeDesign, readDesign) === 'glass';
  const frameRef = useRef(null);
  const at = useHeaderScroll(frameRef, { view, on: glass });
  const offered = useSyncExternalStore(subscribeBack, readBack);
  useLayoutEffect(() => (glass ? takeBack() : undefined), [glass]);
  // A view that is still loading has not offered its own yet: the way Home holds the place.
  const back = glass && !isHome ? offered || { label: 'หน้าแรก', onBack: goHome } : null;
  const named = Boolean(!isHome && back?.named && back.about);
  const title = named ? back.about : isHome || !at.title ? '' : back?.about || at.title;
  const toTop = () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  const [level, setLevel] = useState(null);
  // Opened from the account's menu, where a phone keeps it.
  const [themeAsked, askTheme] = useState(0);
  useEffect(() => {
    const ask = () => askTheme((n) => n + 1);
    window.addEventListener(OPEN_APPEARANCE, ask);
    return () => window.removeEventListener(OPEN_APPEARANCE, ask);
  }, []);

  return (
    <>
    <div className="vmx-header-frame" ref={frameRef} data-over={at.over || undefined}>
    <header className={`vmx-header${isHome ? ' vmx-header--home' : ''}${user || accountReading ? ' is-signed-in' : ''}${title ? ' has-title' : ''}${at.field ? '' : ' is-field-gone'}`}>
      <div className="vmx-header-context">
        {back && (
          <div className="vmx-back-bar is-in-bar">
            <button type="button" className="vmx-back-chip" onClick={back.onBack} aria-label={back.label}>
              <NavIcon name="back" size={22} />
              <span>{back.label}</span>
            </button>
          </div>
        )}
        <button
          type="button"
          className="vmx-logo vmx-logo-btn"
          onClick={goHome}
          aria-label="VetMock — หน้าแรก"
        >
          <Wordmark size={22} />
        </button>

        {/* Study context — one control, two axes. Grouping them says "this
            is where you are" instead of reading as two loose buttons. */}
        {(showYear || showPhase) && glass && (
          <button
            type="button"
            className="vmx-context-group vmx-context-pill"
            onClick={() => openScope('phase-select')}
            onPointerEnter={warmScope}
            onPointerDown={warmScope}
            onFocus={warmScope}
            aria-haspopup="dialog"
            aria-label={`${unsplit || (showPhase ? `ปี ${selectedYear} ${selectedPhase ? phaseLabel(selectedPhase) : phaseText}` : `ปี ${selectedYear}`)}, ${showPhase ? 'สลับช่วงสอบหรือชั้นปี' : 'สลับชั้นปี'}`}
          >
            <span className="vmx-context-year">{`ปี ${selectedYear}`}</span>
            {showPhase && <span className={`vmx-context-label${selectedPhase ? '' : ' is-long'}`}>{phaseText}</span>}
            {showPhase && !selectedPhase && <span className="vmx-context-label is-short">{unsplit ? 'ไม่แยกช่วง' : 'ทุกช่วง'}</span>}
            <span className="vmx-context-caret" aria-hidden="true" />
          </button>
        )}
        {(showYear || showPhase) && !glass && (
          <div className="vmx-context-group">
            {showYear && (
              <button
                type="button"
                className="vmx-context-pill is-quiet"
                onClick={() => setView('year-select')}
                aria-label={`สลับชั้นปี — ปัจจุบันปี ${selectedYear}`}
              >
                ปี {selectedYear}
              </button>
            )}
            {showYear && showPhase && <span className="vmx-context-sep" aria-hidden="true" />}
            {showPhase && (
              <button
                type="button"
                className="vmx-context-pill"
                onClick={() => setView('phase-select')}
                aria-label={unsplit ? `${unsplit}, สลับช่วงสอบ` : `สลับช่วงสอบ, ${selectedPhase ? phaseLabel(selectedPhase) : phaseText}`}
                title={unsplit || undefined}
              >
                {/* Beside a saved question and the account a phone has room for the shorter one only:
                    "ไม่แยกช่วงสอบ" ended in "…" on every screen. The button's own name says it whole. */}
                <span className={`vmx-context-label${selectedPhase ? '' : ' is-long'}`}>{phaseText}</span>
                {!selectedPhase && <span className="vmx-context-label is-short">{unsplit ? 'ไม่แยกช่วง' : 'ทุกช่วง'}</span>}
                <span className="vmx-context-caret" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {named && <div className="vmx-header-title is-name" title={title}><span>{title}</span></div>}
        {title && !named && (
          <button type="button" className="vmx-header-title" onClick={toTop} aria-label={`${title}, เลื่อนขึ้นบนสุด`}>
            <span>{title}</span>
          </button>
        )}
      </div>

      <div className="vmx-header-right">
        {/* What arrives after the first paint sits left of search: the group is
            pinned to the right edge, so a late chip grows into the empty middle
            of the row, and search, the account and the theme button never move
            under a finger. The level comes first, as it is usually the last to
            arrive (its code loads on its own): it moves nothing when it lands. */}
        {(!online || accountAway) && (
          <button type="button" className="vmx-theme-btn vmx-net-btn" onClick={() => window.dispatchEvent(new Event(NET_NOTE_SHOW))}
            title={online ? 'ยังซิงก์กับบัญชีไม่ได้' : 'ออฟไลน์อยู่'} aria-label={online ? 'ยังซิงก์กับบัญชีไม่ได้ ดูรายละเอียด' : 'ออฟไลน์อยู่ ดูรายละเอียด'}>
            <NavIcon name="offline" size={20} />
          </button>
        )}
        <OptionalFeature>
          <XpChip history={history} srCards={srCards} user={user} ready={xpReady} onLevel={setLevel} />
        </OptionalFeature>
        {/* As of today (streakShown): a run that ended weeks ago is not
            "ติดต่อกัน" any more. */}
        {streakNow > 0 && (
          <div className={`vmx-streak ${streakNow >= 3 ? 'vmx-streak-pulse' : ''}`} title={`ทำข้อสอบติดต่อกัน ${streakNow} วัน`}>
            <NavIcon name="flame" size={15} />
            {streakNow}
          </div>
        )}
        {/* Saved questions — only when there is something saved. A
            permanently-disabled button is clutter, not an affordance. */}
        {savedCount > 0 && (
          <button
            className="vmx-theme-btn vmx-saved-btn"
            onClick={() => {
              setPracticeMode('bookmarks');
              setMode('quick');
              setView('config');
            }}
            title={`ทำข้อที่บันทึกไว้ ${savedCount} ข้อ`}
            aria-label={`ข้อที่บันทึกไว้ ${savedCount} ข้อ`}
          >
            <NavIcon name="bookmark" size={20} />
            <span className="vmx-saved-count">{savedCount}</span>
          </button>
        )}
        <button
          className="vmx-cmdk-btn"
          onClick={() => setPaletteOpen(true)}
          title={`ค้นหาทุกอย่าง (${shortcutLabel})`}
          aria-label="ค้นหา"
        >
          <NavIcon name="search" size={20} />
          <span className="vmx-cmdk-text">ค้นหาวิชา ข้อสอบ สรุป คลิป</span>
          <kbd className="vmx-cmdk-kbd">{shortcutLabel}</kbd>
        </button>

        <ThemePicker theme={theme} themePref={themePref} setTheme={setTheme} palette={palette} setPalette={setPalette} season={season} setSeasonPref={setSeasonPref} uiLang={uiLang} setUiLang={setUiLang} asked={themeAsked} />
        {user && (
          <UserMenu
            level={level}
            onAppearance={() => askTheme((n) => n + 1)}
            face={face}
            // While the profile row loads: the name and picture this device last showed for the account, else
            // the stand-in; never the email's local part, which for a Chula address is the student number.
            profile={profile || { username: face?.name || 'นิสิต', avatar_emoji: face?.emoji || '🐾' }}
            onLogout={handleSignOut}
            onGroups={() => setView('groups')}
            onLeaderboard={() => setView('leaderboard-global')}
            onAccount={() => setView('account-settings')}
          />
        )}
        {/* Their place, until they are read: a signed-in student was offered "เข้าสู่ระบบ" for a moment,
            and the bar moved 39 px when the account came. */}
        {!user && accountReading && (
          <span className="vmx-usermenu" aria-hidden="true">
            <span className="vmx-usermenu-trigger is-wait"><span className="vmx-usermenu-face" /><span className="vmx-usermenu-name" /><span className="vmx-context-caret vmx-usermenu-caret" /></span>
          </span>
        )}
        {!user && !accountReading && hasSupabase && (
          <button className="vmx-btn vmx-btn-ghost vmx-btn-sm vmx-login-btn" onClick={() => setView('auth')} aria-label="เข้าสู่ระบบ">
            <NavIcon name="user" size={18} />
            <span>เข้าสู่ระบบ</span>
          </button>
        )}
      </div>
    </header>
    </div>
    {isHome && (
      <button
        type="button"
        className="vmx-home-search"
        onClick={() => setPaletteOpen(true)}
      >
        <NavIcon name="search" size={18} />
        <span className="vmx-home-search-text">ค้นหาวิชา ข้อสอบ สรุป คลิป</span>
      </button>
    )}
    </>
  );
}
