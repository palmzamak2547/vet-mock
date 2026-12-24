import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { transformSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseUserBackup } from '../../src/lib/user-data-schema.js';
import { QB } from '../../src/data/questions.js';
import { yearForSubject } from '../../src/data/curriculum.js';

// Render the actual Dashboard and its charts. Only compile JSX; keep the real
// React hooks, imported schema and history readers (no copied chart arithmetic).
const sourceRoot = new URL('../../src/', import.meta.url).href;
registerHooks({
  load(url, context, nextLoad) {
    // Stylesheets are nothing to a test of the charts.
    if (url.startsWith(sourceRoot) && url.endsWith('.css')) return { format: 'module', shortCircuit: true, source: '' };
    if (url.startsWith(sourceRoot) && url.endsWith('.jsx')) {
      const { code } = transformSync(readFileSync(new URL(url), 'utf8'), {
        loader: 'jsx', jsx: 'automatic', format: 'esm', sourcefile: url,
      });
      return { format: 'module', shortCircuit: true, source: code };
    }
    return nextLoad(url, context);
  },
});
const { default: DashboardView } = await import('../../src/views/DashboardView.jsx');

const render = (history, t) => {
  t.mock.method(console, 'error', (message) => { throw new Error(String(message)); });
  return renderToStaticMarkup(createElement(DashboardView, {
    history, selectedYear: 5, bookmarks: [], customQuestions: [], notes: {}, srCards: {},
    analytics: { totalAttempts: history.length, overallPct: 0, bySubject: {}, weakQuestions: [] },
    setView() {},
  }));
};
/** The names the seven days give a screen reader, oldest first. */
const week = (html) => {
  const box = html.match(/<div class="vmx-week-days"[\s\S]*?<\/div>/)?.[0];
  assert.ok(box, 'the seven days must remain visible');
  assert.doesNotMatch(box, /NaN|Invalid Date/);
  return [...box.matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map((m) => m[1]);
};
const lines = (html) => [...html.matchAll(/<svg class="vmx-trend"[^>]*aria-label="([^"]*)"/g)].map((m) => m[1]);
const row = (questionId, date, correct = true) => ({ questionId, subject: 'com5', year: 5, date, correct });
const DAY = 86400000;

test('Dashboard plots equivalent numeric and legacy ISO dates in both charts', (t) => {
  const date = Date.now();
  const history = [0, 1].flatMap((ago) => Array.from({ length: 6 }, (_, i) => row(ago * 10 + i,
    i % 2 ? new Date(date - ago * DAY).toISOString() : date - ago * DAY, i < 4)));
  const original = structuredClone(history);
  const html = render(history, t);
  assert.equal(week(html).length, 7);
  for (const day of week(html).slice(5)) assert.match(day, /, 6 ข้อ, 67%$/);
  assert.equal(lines(html).length, 1);
  assert.match(lines(html)[0], /67% \(6 ข้อ\), 67% \(6 ข้อ\)$/);
  assert.deepEqual(history, original, 'chart reads must never rewrite stored history');
});

test('a schema-valid undated backup keeps Dashboard usable without inventing a study day', (t) => {
  const history = Array.from({ length: 5 }, (_, i) => row(i + 1, Date.now()));
  history.push({ questionId: 6, subject: 'com5', year: 5, correct: false });
  const parsed = parseUserBackup({ history });
  assert.equal(parsed.success, true, 'the existing backup contract explicitly permits a missing date');
  const days = week(render(parsed.data.history, t));
  assert.match(days[6], /, 5 ข้อ, 100%$/);
  assert.equal(days.filter((d) => /ไม่ได้ฝึก$/.test(d)).length, 6);
  assert.equal(parsed.data.history.length, 6, 'undated records remain available to lifetime statistics');
  assert.equal(parsed.data.history[5].date, undefined);
});

test('a cold Dashboard scopes legacy history by the curriculum before question banks load', (t) => {
  assert.equal(QB.length, 0, 'the regression needs a genuinely cold bank');
  assert.equal(yearForSubject('com5'), 4);
  assert.equal(yearForSubject('equine-medicine'), 5);
  const history = ['com5', 'equine-medicine'].flatMap((subject) =>
    Array.from({ length: 6 }, (_, i) => ({ questionId: i + 1, subject, date: Date.now() - (i % 2) * DAY, correct: true })));
  const parsed = parseUserBackup({ history });
  assert.equal(parsed.success, true, 'legacy rows without a year are valid backups');
  const html = render(parsed.data.history, t);
  assert.match(week(html)[6], /, 3 ข้อ, 100%$/);
  assert.equal(lines(html).length, 1);
  assert.doesNotMatch(html, /COM V/);
  assert.equal(history.length, 12, 'other-year history is filtered only for this view');
});

test('the charts say their numbers as text of the page: no words inside a drawing that is scaled', (t) => {
  const date = Date.now();
  const html = render(Array.from({ length: 12 }, (_, i) => row(i + 1, date - (i % 3) * DAY, i < 8)), t);
  const drawings = [...html.matchAll(/<svg class="vmx-(?:trend|ring)[\s\S]*?<\/svg>/g)].map((m) => m[0]);
  assert.ok(drawings.length >= 1);
  for (const drawing of drawings) assert.doesNotMatch(drawing, /<text/);
  assert.match(html, /<p class="vmx-week-said"[^>]*><strong>[^<]+<\/strong><span class="vmx-key is-right">ถูก \d+ ข้อ/);
});
