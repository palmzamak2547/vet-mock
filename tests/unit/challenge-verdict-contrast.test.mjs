// ============================================================
// challenge-verdict-contrast.test.mjs — the challenge kicker reads in both themes
// ============================================================
// B43 (bug hunt 2026-09-26). The challenge box on Results painted its 12 px
// bold kicker "ผลการท้า จาก …" in fixed hex verdict colours (#4a6b4a,
// #a73d4a, #b88940) over a 12% tint of the same colour: 2.7:1 in dark mode
// for win and lose, 2.5:1 in light mode for a tie. Text that size needs
// 4.5:1. The rest of Results already uses the --clr-*-text tokens.
//
// The test reads the colours out of styles.css, resolves them and measures.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('../../src/styles.css');
const results = read('../../src/views/ResultsView.jsx');

const cssBlock = (selector) => {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `styles.css no longer has ${selector}`);
  return css.slice(at, css.indexOf('\n}', at));
};
const tokensOf = (text) => Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const LIGHT = tokensOf(cssBlock(':root, [data-theme="light"]'));
const DARK = { ...LIGHT, ...tokensOf(cssBlock('[data-theme="dark"]')) };

const hexRgb = (h) => {
  let s = h.slice(1);
  if (s.length === 3) s = [...s].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
};
function rgbOf(value, tokens) {
  const v = value.trim();
  if (v.startsWith('#')) return hexRgb(v);
  const m = v.match(/^var\((--[\w-]+)(?:,\s*(.+))?\)$/);
  if (m) return tokens[m[1]] != null ? rgbOf(tokens[m[1]], tokens) : rgbOf(m[2], tokens);
  throw new Error(`cannot resolve colour ${v}`);
}
const luminance = (rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
// 5.367.0: the box is a plain card with two bars, and only its heading takes the colour of the verdict.
const headingColour = (verdict) => css.match(new RegExp(`\\.vmx-res-duel\\.is-${verdict} h3 \\{ color: ([^;]+); \\}`))?.[1];

test('B43: the challenge heading reads at 4.5:1 for every verdict, in light and dark', () => {
  assert.match(results, /<section className=\{`vmx-res-duel is-\$\{verdict\}`\}/);
  assert.match(css, /\.vmx-res-duel \{[^}]*background: var\(--clr-surface\);/);
  for (const verdict of ['win', 'lose', 'tie']) {
    const text = headingColour(verdict);
    assert.match(String(text), /^var\(--clr-[\w-]+-text\)$/, `${verdict}: a theme token, not a fixed hex`);
    for (const [theme, tokens] of [['light', LIGHT], ['dark', DARK]]) {
      const r = ratio(rgbOf(text, tokens), rgbOf('var(--clr-surface)', tokens));
      assert.ok(r >= 4.5, `${verdict} ${theme}: ${text} is ${r.toFixed(2)}:1`);
    }
  }
});

test('every cell of the map reads at 4.5:1 on its own ground, in light and dark', () => {
  for (const kind of ['correct', 'wrong', 'self']) {
    const [, ground, text] = css.match(new RegExp(`\\.vmx-res-cell\\.is-${kind} \\{ background: ([^;]+); color: ([^;]+); \\}`)) || [];
    for (const [theme, tokens] of [['light', LIGHT], ['dark', DARK]]) {
      const r = ratio(rgbOf(text, tokens), rgbOf(ground, tokens));
      assert.ok(r >= 4.5, `${kind} ${theme}: ${text} on ${ground} is ${r.toFixed(2)}:1`);
    }
  }
});
