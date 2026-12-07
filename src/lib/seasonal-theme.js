// ============================================================
// seasonal-theme.js — which seasonal theme is active today
// ============================================================
// Pure date and preference helpers kept separate from React views so
// the Christmas theme auto-activates during Dec 1–26 (Asia/Bangkok)
// and lets students switch back to the main theme anytime.
// ============================================================

export const SEASON_STORAGE_KEY = 'vmx-season-pref';
export const SEASON_PREF_AUTO = 'auto';
export const SEASON_CHRISTMAS = 'christmas';
export const SEASON_OFF = 'off';

export const XMAS_WELCOME_KEY = 'vmx-xmas-welcome-2026';
export const XMAS_BANNER_HIDE_KEY = 'vmx-xmas-banner-hidden';

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Returns { year, month, day } in Asia/Bangkok (month 1..12, day 1..31).
 */
export function bangkokDateParts(now = Date.now()) {
  const t = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(t)) return { year: 2026, month: 1, day: 1 };
  const shifted = new Date(t + BANGKOK_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/**
 * Christmas theme runs automatically from Dec 1 through Dec 26 (Asia/Bangkok).
 */
export function isChristmasWindow(now = Date.now()) {
  const { month, day } = bangkokDateParts(now);
  return month === 12 && day >= 1 && day <= 26;
}

/**
 * Optional preview query (?season=christmas or ?season=off).
 */
export function readSeasonQuery(search) {
  const qStr = typeof search === 'string'
    ? search
    : (typeof window !== 'undefined' ? window.location.search : '');
  if (!qStr) return null;
  try {
    const val = new URLSearchParams(qStr).get('season');
    if (val === SEASON_CHRISTMAS || val === SEASON_OFF) return val;
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolves the effective seasonal theme ('christmas' | 'default').
 */
export function effectiveSeason(pref = SEASON_PREF_AUTO, { now = Date.now(), queryOverride = null } = {}) {
  if (queryOverride === SEASON_CHRISTMAS) return SEASON_CHRISTMAS;
  if (queryOverride === SEASON_OFF) return 'default';
  if (pref === SEASON_CHRISTMAS) return SEASON_CHRISTMAS;
  if (pref === SEASON_OFF) return 'default';
  return isChristmasWindow(now) ? SEASON_CHRISTMAS : 'default';
}
