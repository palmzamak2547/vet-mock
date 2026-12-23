// ============================================================
// subject-cover-small.test.mjs — phones get the 320 px cover
// ============================================================
// Every subject cover was one 512 px WebP (about 70 KB) drawn at 80 px on a
// phone, so a first look at Home or the subject list downloaded several
// times the picture a phone can show. Each /subject-art/ cover now has a
// 320 px copy in public/subject-art/sm/ and SubjectCover offers both through
// srcset, with sizes set to the width the engraving is actually drawn at.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { SUBJECT_COVERS } from '../../src/data/subject-covers.js';
import { COVER_SIZES, COVER_SMALL_PX, coverSmallSrc, coverSrcSet } from '../../src/lib/subject-cover-src.js';

const ROOT = new URL('../../', import.meta.url);
const file = (url) => new URL(`public${url}`, ROOT);

test('a subject-art cover maps to its copy; a borrowed Panic drawing keeps one file', () => {
  assert.equal(coverSmallSrc('/subject-art/vet-path-2.webp'), '/subject-art/sm/vet-path-2.webp');
  assert.equal(coverSrcSet('/subject-art/vet-path-2.webp'), '/subject-art/sm/vet-path-2.webp 320w, /subject-art/vet-path-2.webp 512w');
  assert.equal(coverSmallSrc('/panic-art/one-health.webp'), null);
  assert.equal(coverSrcSet('/panic-art/one-health.webp'), null);
  assert.equal(coverSmallSrc(undefined), null);
});

test('every subject-art cover ships a 320 px WebP copy that is smaller than it', () => {
  let covers = 0;
  let full = 0;
  let small = 0;
  for (const { src } of Object.values(SUBJECT_COVERS)) {
    const copy = coverSmallSrc(src);
    if (!copy) continue;
    covers += 1;
    assert.ok(existsSync(file(copy)), `${src} has no copy at ${copy}`);
    const buf = readFileSync(file(copy));
    assert.equal(buf.subarray(0, 4).toString('ascii') + buf.subarray(8, 12).toString('ascii'), 'RIFFWEBP', `${copy} is a WebP`);
    const chunk = buf.subarray(12, 16).toString('ascii');
    const width = chunk === 'VP8X' ? 1 + buf.readUIntLE(24, 3) : chunk === 'VP8 ' ? buf.readUInt16LE(26) & 0x3fff : 1 + (buf.readUInt16LE(21) & 0x3fff);
    assert.equal(width, COVER_SMALL_PX, `${copy} width`);
    full += statSync(file(src)).size;
    small += buf.length;
  }
  assert.ok(covers >= 70, `covers with a copy: ${covers}`);
  assert.ok(small < full * 0.6, `copies ${small} B against ${full} B for the full covers`);
});

test('sizes is the drawn width: each plate height in the stylesheet less its 8 px padding top and bottom', () => {
  const css = readFileSync(new URL('src/styles.css', ROOT), 'utf8');
  const height = (re) => Number(css.match(re)?.[1]);
  const desktop = height(/\.vmx-subject-card--illustrated \{\s*--subject-card-inset: var\(--space-4\);\s*--subject-cover-height: (\d+)px;/);
  const mid = height(/@media \(max-width: 700px\) \{\s*\.vmx-subject-card--illustrated \{[^}]*--subject-cover-height: (\d+)px;/);
  const phone = height(/@media \(max-width: 640px\) \{\s*\.vmx-subject-card--illustrated \{ --subject-cover-height: (\d+)px; \}/);
  assert.match(css, /\.vmx-subject-cover img \{[^}]*padding: var\(--space-2\);/);
  assert.match(css, /--space-2: 8px;/);
  assert.deepEqual([phone, mid, desktop], [96, 116, 148], 'the plate heights this sizes was written for');
  assert.equal(COVER_SIZES, `(max-width: 640px) ${phone - 16}px, (max-width: 700px) ${mid - 16}px, ${desktop - 16}px`);
  // At 3x a phone plate needs 240-300 px, under the copy; only a wide screen
  // at 3x reaches for the full file.
  assert.ok((mid - 16) * 3 <= COVER_SMALL_PX);
});

test('the cover image offers both files, with sizes and srcset written before src', () => {
  const jsx = readFileSync(new URL('src/components/SubjectCover.jsx', ROOT), 'utf8');
  const img = jsx.slice(jsx.indexOf('<img'), jsx.indexOf('/>', jsx.indexOf('<img')));
  const at = (attr) => img.indexOf(`${attr}=`);
  assert.ok(at('sizes') > 0 && at('srcSet') > at('sizes') && at('src') > at('srcSet'), img);
  assert.match(img, /sizes=\{srcSet \? COVER_SIZES : undefined\}/);
  assert.match(img, /loading="lazy"/);
});
