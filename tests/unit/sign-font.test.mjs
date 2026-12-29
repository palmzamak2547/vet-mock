// ============================================================
// The signs of the site's own type (scripts/sign-font.py)
// ============================================================
// Until 28 Dec 2026 public/fonts/sarabun-*.woff2 held Thai, Latin and four
// arrows. The signs of a question (CO₂, ≥, μ, 10⁶, ✓, ✗, ◐, ↔) came from the
// device: a half-filled ◐ was a sliver on one machine, and iPhones draw ↔ and
// ♀ as coloured emoji. Two small files carry them now, on all four sites.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { BANK_REGISTRY } from '../../src/data/bank-registry.generated.js';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const fontverter = createRequire(import.meta.url)('fontverter');

/** The characters a woff2 file draws, read from its cmap (format 4 or 12). */
async function charactersOf(path) {
  const font = await fontverter.convert(readFileSync(new URL(path, root)), 'sfnt');
  const u16 = (at) => font.readUInt16BE(at);
  let cmap = 0;
  for (let i = 0; i < u16(4); i++) if (font.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') cmap = font.readUInt32BE(20 + i * 16);
  const found = new Set();
  for (let i = 0; i < u16(cmap + 2); i++) {
    const sub = cmap + font.readUInt32BE(cmap + 8 + i * 8);
    if (u16(sub) === 12) {
      for (let g = 0; g < font.readUInt32BE(sub + 12); g++) for (let c = font.readUInt32BE(sub + 16 + g * 12); c <= font.readUInt32BE(sub + 20 + g * 12); c++) found.add(c);
    } else if (u16(sub) === 4) {
      const double = u16(sub + 6);
      for (let s = 0; s < double; s += 2) for (let c = u16(sub + 16 + double + s); c <= u16(sub + 14 + s) && c < 0xffff; c++) found.add(c);
    }
  }
  return found;
}

const sorted = (set) => [...set].sort((a, b) => a - b).map((c) => String.fromCodePoint(c)).join('');
const FACE = /@font-face\s*\{[^}]*sarabun-signs-(400|600)\.woff2[^}]*\}/g;
const signsOf = (range) => new Set(range.split(',').flatMap((part) => {
  const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-').map((x) => parseInt(x, 16));
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}));

test('every stylesheet asks for the signs the two files hold, no more and no fewer', async () => {
  const held = await charactersOf('public/fonts/sarabun-signs-400.woff2');
  assert.ok(held.size >= 80, `${held.size} signs in the file`);
  assert.equal(sorted(await charactersOf('public/fonts/sarabun-signs-600.woff2')), sorted(held));
  for (const [sheet, faces] of [['src/styles.css', 6], ['research/src/styles/base.css', 4], ['vca/src/styles/tokens.css', 2], ['ai/src/styles/base.css', 2]]) {
    const rules = read(sheet).match(FACE) || [];
    assert.equal(rules.length, faces, `${sheet} names the files in ${rules.length} rules`);
    for (const rule of rules) assert.equal(sorted(signsOf(/unicode-range:\s*([^;]+);/.exec(rule)[1])), sorted(held), `${sheet}: the range and the file differ`);
  }
  // A site whose own faces are Inter and Anuphan names the family in its stack.
  assert.match(read('vca/src/styles/tokens.css'), /--sans: Inter, Anuphan, Signs, /);
  assert.match(read('ai/src/styles/base.css'), /--font-ui: 'Anuphan', 'Inter', 'Signs', /);
  // Files this small are written into the stylesheet as data: unless the build is told not to, and the live
  // sites' font-src 'self' refuses those.
  assert.match(read('vca/vite.config.js'), /assetsInlineLimit: \(file\) => \(\/\\\.woff2\$\/\.test\(file\) \? false : undefined\)/);
  assert.match(read('ai/vite.config.js'), /assetsInlineLimit: 0,/);
});

test('the signs the questions type are drawn by the site, not by the device', async () => {
  const own = new Set([...await charactersOf('public/fonts/sarabun-400.woff2'), ...await charactersOf('public/fonts/sarabun-signs-400.woff2')]);
  const missing = new Map();
  for (const entry of BANK_REGISTRY) {
    for (const q of await entry.load()) {
      const text = [q.q, q.explain, ...(q.options || []), ...(q.blanks || []), JSON.stringify(q.pairs || '')].join(' ');
      // Mathematical signs, small figures, arrows, the marks of a verdict and of a sex.
      for (const [sign] of text.matchAll(/[\p{Sm}\p{No}←-⇿✓✔✗✘◐♀♂]/gu)) if (!own.has(sign.codePointAt(0))) missing.set(sign, `${q.subject}:${q.id}`);
    }
  }
  assert.deepEqual([...missing], [], 'add the sign to KEEP or drawn() in scripts/sign-font.py and run it');
});
