// ============================================================
// still-filters.test.mjs — no CSS filter in the app changes over time
// ============================================================
// The landing's Lab film used to develop by animating a CSS filter (brightness
// and contrast, over 2 s). On the CI image, WebKit stopped the whole landing
// page, frames and scripts alike, near the end of that transition in about 40%
// of the runs of the desktop nav loop: main's Smoke e2e for 5.325.0 failed on both
// attempts that way. Repeated 12 times per variant there, the page as it was
// failed 4 to 6 times, the same page with the film's filter held still or
// removed failed none of 24, and the WebGL skulls, the tour video, backdrop
// blur and the squad's bobbing changed nothing (29-30 Nov 2026). The film now
// fades in over its own black. An element may keep a filter; its value does
// not move (STABILITY.md section 14).
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const src = new URL('../../src/', import.meta.url);
const sheets = readdirSync(src, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.css')).sort();
const read = (f) => readFileSync(new URL(f, src), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
// Every rule's selector and body, those inside @media included.
const rules = (css) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));
const value = (body, prop) => body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:([^;]*)`))?.[1].trim() ?? null;
const transitioned = (body) => [value(body, 'transition'), value(body, 'transition-property')].filter(Boolean).join(',');

test('the stylesheets are found', () => {
  assert.ok(sheets.includes('styles-landing.css') && sheets.includes('styles.css'), sheets.join(', '));
});

// The landing is held to more: `all` there would pick up a filter change unseen.
test('no transition on the landing names filter or all', () => {
  const found = rules(read('styles-landing.css')).filter(({ body }) => /(^|[\s,(])(filter|all)\b/.test(transitioned(body)));
  assert.deepEqual(found.map((r) => r.selector), []);
});

test('no transition in any stylesheet names filter', () => {
  const found = sheets.flatMap((f) => rules(read(f))
    .filter(({ body }) => /(^|[\s,(])(-webkit-)?filter\b/.test(transitioned(body)))
    .map((r) => `${f}: ${r.selector}`));
  assert.deepEqual(found, []);
});

test('no keyframes in any stylesheet change a filter', () => {
  const found = sheets.flatMap((f) => [...read(f).matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)]
    .filter(([, , frames]) => /(^|[;{\s])(-webkit-)?filter\s*:/.test(frames))
    .map(([, name]) => `${f}: ${name}`));
  assert.deepEqual(found, []);
});
