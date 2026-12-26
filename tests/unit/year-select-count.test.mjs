// The year picker (src/views/YearSelectView.jsx), drawn by the real view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { transformSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const sourceRoot = new URL('../../src/', import.meta.url).href;
registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith(sourceRoot) && url.endsWith('.css')) return { format: 'module', shortCircuit: true, source: '' };
    if (url.startsWith(sourceRoot) && url.endsWith('.jsx')) {
      const { code } = transformSync(readFileSync(new URL(url), 'utf8'), { loader: 'jsx', jsx: 'automatic', format: 'esm', sourcefile: url });
      return { format: 'module', shortCircuit: true, source: code };
    }
    return nextLoad(url, context);
  },
});
const { default: YearSelectView, yearHolds } = await import('../../src/views/YearSelectView.jsx');
const { YEARS } = await import('../../src/data/curriculum.js');

test('every year is on the list with what it holds, and only the current one is marked', () => {
  const html = renderToStaticMarkup(createElement(YearSelectView, { selectedYear: 5, goHome() {}, setSelectedYear() {}, setSelectedPhase() {}, setView() {} }));
  const rows = html.split('<li>').slice(1);
  assert.equal(rows.length, YEARS.length, 'no year hides behind a switch');
  rows.forEach((row, i) => {
    const { questions, courses } = yearHolds(YEARS[i].id);
    assert.ok(row.includes(questions ? `${questions.toLocaleString('en-US')} ข้อ ใน ${courses} วิชา` : 'กำลังเตรียมเนื้อหา'), YEARS[i].label);
    assert.equal(row.includes('aria-current="true"'), YEARS[i].id === 5, YEARS[i].label);
    assert.doesNotMatch(row, /opacity/, 'a faded line falls below a readable contrast');
  });
  assert.doesNotMatch(html, /\p{Extended_Pictographic}/u, 'no emoji as an icon');
});

test('a student who has not chosen yet sees no year marked', () => {
  const html = renderToStaticMarkup(createElement(YearSelectView, { firstTime: true, selectedYear: 5, goHome() {}, setSelectedYear() {}, setSelectedPhase() {}, setView() {} }));
  assert.doesNotMatch(html, /aria-current/);
});
