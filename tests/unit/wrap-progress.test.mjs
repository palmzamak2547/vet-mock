// ============================================================
// Wrap-up progress strip: "5 จาก 28", from an IntersectionObserver
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { currentItem, progressLabel, readingBand } from '../../src/lib/wrap-progress.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the item being read is the first in the band, else the one read last', () => {
  assert.equal(currentItem(new Set([4, 5]), 0), 4);
  assert.equal(currentItem(new Set([7]), 2), 7);
  assert.equal(currentItem(new Set(), 6), 6, 'a gap between two items keeps the last');
  assert.equal(currentItem(new Set(), undefined), 0, 'the page\'s top starts at item 1');
  assert.equal(currentItem(new Set([NaN, -1, 3]), 0), 3, 'a stray value is never an item');
});

test('the count is from one, bounded, and says nothing for an empty page', () => {
  assert.equal(progressLabel(4, 28), '5 จาก 28');
  assert.equal(progressLabel(0, 28), '1 จาก 28');
  assert.equal(progressLabel(40, 28), '28 จาก 28');
  assert.equal(progressLabel(-3, 28), '1 จาก 28');
  assert.equal(progressLabel(0, 0), '');
});

test('the band starts under the sticky bars, so an item hidden by them is not the one being read', () => {
  const parse = (band) => /^-(\d+)px 0px (-55%|-?\d+px) 0px$/.exec(band);
  const top = (margin) => Number(parse(readingBand(margin))[1]);
  const css = read('src/styles.css');
  const margin = Number(/\.vmx-wrap-item \{[^}]*scroll-margin-top: (\d+)px/.exec(css)[1]);
  assert.equal(top(margin), 64, 'the classic index: 56 px plus 8, as before');
  // The new design pins the index under its glass header (56 + 44 + 24 px on CI, 2026-12-07): the band follows.
  assert.match(read('src/styles-wrap.css'), /:root\[data-design="glass"\] \.vmx-wrap-item \{\s*scroll-margin-top: calc\(/);
  assert.equal(top(124), 132);
  for (const bad of [NaN, -5, undefined]) assert.equal(top(bad), 64, `${bad} falls back to the classic band`);
  // A phone held upright keeps main's band, down to 45% of the screen.
  assert.equal(readingBand(56, 664), '-64px 0px -55% 0px');
  assert.equal(readingBand(124, 664), '-132px 0px -55% 0px');
  // On its side, under the new design's bars, 45% of 320 px is 144, above the 132 px top: the band keeps 48 px.
  assert.equal(readingBand(124, 320), '-132px 0px -140px 0px');
  for (const m of [56, 124]) {
    for (let h = m + 8 + 48; h <= 1400; h++) {
      const [, t, b] = parse(readingBand(m, h));
      const end = b === '-55%' ? h * 0.45 : h + parseInt(b, 10);
      assert.ok(end - Number(t) >= 48 && end <= h, `margin ${m}, screen ${h}: band ${t} to ${end}`);
    }
  }
  const view = read('src/views/WrapUpView.jsx');
  assert.match(view, /readingBand\(items\[0\] \? parseFloat\(getComputedStyle\(items\[0\]\)\.scrollMarginTop\) : NaN, window\.innerHeight\)/);
  assert.match(view, /\}, \[data, shownMode, settled, design\]\);/, 'a design change sets the band again');
  assert.match(view, /window\.addEventListener\('resize', onResize\)/, 'a turned phone sets the band again');
  assert.match(view, /useEffect\(\(\) => \{ setHere\(0\); \}, \[data, shownMode, settled\]\);/, 'only new items restart the strip');
  assert.equal(view.match(/setHere\(0\)/g).length, 1, 'a design change or a resize keeps the item being read');
});

test('the view observes items, never the scroll, and respects reduced motion per effect', () => {
  const view = read('src/views/WrapUpView.jsx');
  assert.match(view, /new IntersectionObserver\(/);
  assert.doesNotMatch(view, /addEventListener\(\s*['"]scroll/, 'a scroll listener is back');
  assert.doesNotMatch(view, /onScroll=/);
  assert.match(view, /data-n=\{n - 1\}/);
  assert.match(view, /aria-current=\{i === here \? 'location' : undefined\}/);
  assert.match(view, /<span className="vmx-wrap-where">\{progressLabel\(here, items\.length\)\}<\/span>/);
  assert.match(view, /behavior: reducedMotion\(\) \? 'auto' : 'smooth'/);
  const css = read('src/styles.css');
  assert.match(css, /\.vmx-wrap-where \{ position: sticky; left: 0;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.vmx-wrap-index a \{ transition: none; \} \}/);
});
