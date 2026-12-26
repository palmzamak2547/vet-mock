// Thai headings (5.350.0). Up to 5.349.0 the new design set line-height 1.2 on every h1-h6, over the number each
// heading had chosen, and the tone marks of a second line stood in the vowels of the first. The screens themselves
// are read by tests/e2e/explanation-page.spec.js and by the detector "two lines of Thai" (tests/e2e/lib/defects.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const files = (dir, ext) => readdirSync(path.join(ROOT, dir), { recursive: true }).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f));
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const plain = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));

test('no space stands inside a Thai heading before its accent', () => {
  // "กลุ่ม <em>ติว</em>" was written for an English heading: read, it is "กลุ่ม ติว", two words.
  const split = files('src', '.jsx').flatMap((f) => [...read(f).matchAll(/[ก-๙] ?(?:\{' '\})?\s*<em>[ก-๙]/g)].filter((m) => /\s/.test(m[0])).map((m) => `${f}: ${m[0]}`));
  assert.deepEqual(split, []);
});

test('the lines of a heading are one number, 1.4 or more, in the main app, Research and VCA', () => {
  assert.ok(Number(read('src/styles.css').match(/--lh-heading:\s*([\d.]+)/)[1]) >= 1.4);
  assert.ok(Number(read('research/src/styles/tokens.css').match(/--rs-lh-heading:\s*([\d.]+)/)[1]) >= 1.4);
  // Noto Serif Thai is lower: its marks and the vowels over them need 1.35.
  assert.ok(Number(read('vca/src/styles/tokens.css').match(/--lh-heading:\s*([\d.]+)/)[1]) >= 1.35);
});

test('no rule for h1-h6 brings back lines nearer than that', () => {
  const near = [];
  for (const f of [...files('src', '.css'), ...files('research/src', '.css')]) {
    // The landing page draws its Latin display lines with their own numbers, and paper is set by print.
    if (/landing|print/.test(f)) continue;
    const css = plain(read(f));
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const own = m[1].split(',').some((s) => /(?:^|[\s>(:])h[1-6](?![\w-])[^\s>]*\s*$/.test(s.trim())) || /:(?:is|where)\([^)]*h[1-6]/.test(m[1]);
      const lh = m[2].match(/(?:^|[;\s])line-height:\s*([\d.]+)\s*(?:;|$)/)?.[1];
      if (own && lh && Number(lh) < 1.4) near.push(`${f}:${css.slice(0, m.index).split('\n').length} ${m[1].trim().slice(0, 60)} ${lh}`);
    }
  }
  assert.deepEqual(near, []);
});
