// What was read in the film room, on this device: { <case id>: { right, at } }.
// The first reading counts; a film can be opened again as often as one likes.
import { isPlainObject, readStoredJson } from '../stored-json.js';

const KEY = 'vmx-film-read';

export const readReadings = (storage) => readStoredJson(KEY, {}, { accept: isPlainObject, storage });

/** The readings with this one in them. An answer that was only looked up counts as not right. */
export function noteReading(readings, id, right, at = Date.now()) {
  if (isPlainObject(readings[id])) return readings;
  const next = { ...readings, [id]: { right: Boolean(right), at } };
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* a full or closed storage: kept until the page is left */ }
  return next;
}

/** The film of the day: everyone sees the same one, and it changes at midnight in Bangkok. */
export function filmOfDay(cases, now = Date.now()) {
  const day = Math.floor((now + 7 * 3600e3) / 86400e3);
  return cases[day % cases.length];
}

/** The next film not yet read after this one, in the order of the wall; null when all are read. */
export function nextFilm(cases, readings, id) {
  const from = cases.findIndex((c) => c.id === id);
  for (let step = 1; step < cases.length; step += 1) {
    const c = cases[(from + step) % cases.length];
    if (!readings[c.id]) return c;
  }
  return null;
}

/** Whether a tap is on what is wrong. A fingertip is wider than some findings, so the least reach is a share of the film. */
export function onSpot(tap, spots, film) {
  const least = Math.min(film.width, film.height) * 0.045;
  return spots.some((s) => Math.hypot(tap.x - s.x, tap.y - s.y) <= Math.max(s.r * 1.15, least));
}
