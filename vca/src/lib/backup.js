import { normalizeProgress } from './progress.js';
import { normalizeResults } from './session.js';
import { isDay, localDay, dayStart } from './dates.js';

const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const validDay = d => isDay(d) && localDay(dayStart(d)) === d;
const count = n => Number.isSafeInteger(n) && n > 0;

// Storage readers salvage partial data. A replacement must never silently drop it.
export function readBackup(raw) {
  const p = raw?.progress;
  if (raw?.app !== 'vetmock-vca' || raw.v !== 1 || p?.v !== 1 ||
      !record(p.q) || !record(p.days) || !Array.isArray(raw.results) ||
      (p.examDate !== null && !validDay(p.examDate))) throw new Error('shape');
  for (const [key, e] of Object.entries(p.q)) {
    if (!/^[^:]+:.+$/.test(key) || !record(e) || typeof e.d !== 'string' || !e.d ||
        !count(e.n) || !Number.isSafeInteger(e.c) || e.c < 0 || e.c > e.n ||
        ![0, 1].includes(e.l) || !Number.isFinite(e.t)) throw new Error('answer');
  }
  for (const [day, n] of Object.entries(p.days)) {
    if (!validDay(day) || !count(n)) throw new Error('day');
  }
  const results = normalizeResults(raw.results);
  if (results.length !== raw.results.length || results.some((r, i) =>
    !r.id || r.items.length !== raw.results[i].items.length ||
    raw.results[i].items.some(it => !it.key || !it.order.includes(it.answer) || new Set(it.order).size !== it.order.length ||
      !it.order.every(i => Number.isInteger(i) && i >= 0 && i < it.order.length) ||
      (it.choice != null && !it.order.includes(it.choice))))) throw new Error('result');
  return { progress: normalizeProgress(p), results };
}
