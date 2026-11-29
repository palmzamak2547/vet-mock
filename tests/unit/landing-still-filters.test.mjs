// ============================================================
// landing-still-filters.test.mjs — no filter on the landing changes over time
// ============================================================
// The Lab film used to develop by animating a CSS filter (brightness and
// contrast, over 2 s). On the CI image, WebKit stopped the whole landing page,
// frames and scripts alike, near the end of that transition in about half the
// runs of the desktop nav loop: main's Smoke e2e for 5.325.0 failed on both
// attempts that way. Repeated 12 times per variant there, the page as it was
// failed 4 to 6 times, the same page with the film's filter held still or
// removed failed none of 24, and the WebGL skulls, the tour video, backdrop
// blur and the squad's bobbing changed nothing (29-30 Nov 2026). The film now
// fades in over its own black. An element may keep a filter; its value does
// not move.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../src/styles-landing.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
// Every rule's selector and body, those inside @media included.
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));
const value = (body, prop) => body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:([^;]*)`))?.[1].trim() ?? null;

test('no transition on the landing names filter or all', () => {
  const found = rules.filter(({ body }) => {
    const listed = [value(body, 'transition'), value(body, 'transition-property')].filter(Boolean).join(',');
    return /(^|[\s,(])(filter|all)\b/.test(listed);
  });
  assert.deepEqual(found.map((r) => r.selector), []);
});

test('no landing keyframes change a filter', () => {
  const found = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)]
    .filter(([, , frames]) => /(^|[;{\s])filter\s*:/.test(frames))
    .map(([, name]) => name);
  assert.deepEqual(found, []);
});
