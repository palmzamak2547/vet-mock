// The reading half of web-vitals.js, for DashboardView: every page loads the
// recorder first, and only this one screen reads what it kept.
import { readStoredJson } from './stored-json.js';
import { STORAGE_KEY } from './web-vitals.js';

/** The last samples, oldest first. */
export const getWebVitalsSamples = () => readStoredJson(STORAGE_KEY, [], { accept: Array.isArray });

// Compute simple aggregate stats (median, p75) for a metric
export function summarize(samples, key) {
  const values = samples
    .map((s) => s[key])
    .filter((v) => typeof v === 'number')
    .sort((a, b) => a - b);
  if (!values.length) return null;
  const median = values[Math.floor(values.length / 2)];
  const p75 = values[Math.floor(values.length * 0.75)];
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return { median, p75, mean: Math.round(mean), count: values.length };
}
