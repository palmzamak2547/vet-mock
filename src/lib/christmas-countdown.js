// ============================================================
// christmas-countdown.js — live countdown to Dec 25 (Bangkok)
// ============================================================
import { bangkokDateParts } from './seasonal-theme.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_MIN_MS = 60 * 1000;

/**
 * Countdown to Dec 25 00:00:00+07:00 of the active Bangkok calendar year.
 */
export function christmasCountdown(now = Date.now()) {
  const t = now instanceof Date ? now.getTime() : Number(now);
  const { year, month, day } = bangkokDateParts(t);
  if (month === 12 && day === 25) {
    return { state: 'christmas-day', days: 0, hours: 0, minutes: 0, seconds: 0, year };
  }
  if (month === 12 && day > 25) {
    return { state: 'after', days: 0, hours: 0, minutes: 0, seconds: 0, year };
  }
  const targetMs = Date.UTC(year, 11, 24, 17, 0, 0);
  const diff = Math.max(0, targetMs - t);
  const days = Math.floor(diff / ONE_DAY_MS);
  const hours = Math.floor((diff % ONE_DAY_MS) / ONE_HOUR_MS);
  const minutes = Math.floor((diff % ONE_HOUR_MS) / ONE_MIN_MS);
  const seconds = Math.floor((diff % ONE_MIN_MS) / 1000);
  return { state: 'upcoming', days, hours, minutes, seconds, year };
}
