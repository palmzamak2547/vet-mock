import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { createElement, Suspense } from 'react';
import { lazyWithRetry } from '../../src/lib/lazy-retry.js';

const source = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');

test('view intent skips offline and data saver, then shares its import with navigation', (t) => {
  const network = { onLine: false, connection: { saveData: false } };
  t.mock.getter(globalThis, 'navigator', () => network);
  let loads = 0;
  const View = lazyWithRetry(async () => { loads++; return { default: () => null }; });

  View.prefetch();
  assert.equal(loads, 0);
  network.onLine = true;
  network.connection.saveData = true;
  View.prefetch();
  assert.equal(loads, 0);

  delete network.connection;
  View.prefetch();
  View.prefetch();
  renderToString(createElement(Suspense, { fallback: null }, createElement(View)));
  assert.equal(loads, 1);
});

test('a failed speculative import leaves navigation free to retry', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }));
  let loads = 0;
  const View = lazyWithRetry(async () => {
    if (++loads === 1) throw new Error('unavailable');
    return { default: () => null };
  });
  View.prefetch();
  await Promise.resolve();
  renderToString(createElement(Suspense, { fallback: null }, createElement(View)));
  assert.equal(loads, 2);
});

test('navigation intent covers pointer, touch and focus before the click', () => {
  assert.match(source('src/app/lazy-views.js'), /onPointerEnter: warm, onTouchStart: warm, onFocus: warm/);
  assert.match(source('src/components/BottomNav.jsx'), /intentFor\?\.\(item\.id\)/);
  assert.match(source('src/components/Sidebar.jsx'), /intentFor\?\.\(item\.id\)/);
  assert.match(source('src/components/Sidebar.jsx'), /intentFor\?\.\(f\.invoke\.view\)/);
  assert.match(source('src/views/LandingView.jsx'), /\.\.\.enterIntent/);
  assert.match(source('src/views/landing/LandingBody.jsx'), /\.\.\.p\.enterIntent/);
});

test('optional analytics waits for paint and idle in both shells', () => {
  const app = source('src/App.jsx');
  assert.match(app, /requestAnimationFrame\(\(\) => \{\s*second = requestAnimationFrame/);
  assert.match(app, /window\.requestIdleCallback\(enable, \{ timeout: 2000 \}\)/);
  assert.match(app, /timer = setTimeout\(enable, 0\)/);
  assert.match(app, /cancelAnimationFrame\(first\)[\s\S]*?cancelAnimationFrame\(second\)/);
  assert.equal([...app.matchAll(/analyticsAllowed && analyticsReady && !IS_LOCAL_HOST &&/g)].length, 2);
});

test('outside touches do not block scrolling while the tools menu is open', () => {
  assert.match(source('src/components/ToolsMenu.jsx'), /addEventListener\('touchstart', onDocPointer, \{ passive: true \}\)/);
});

test('scroll frames coalesce measurements and cancel pending work on cleanup', () => {
  const frame = source('src/components/ScrollFrame.jsx');
  assert.match(frame, /addEventListener\('scroll', onScroll, \{ passive: true \}\)/);
  assert.match(frame, /if \(pending !== null\) return;\s*pending = requestAnimationFrame/);
  assert.match(frame, /if \(pending !== null\) cancelAnimationFrame\(pending\)/);
});
