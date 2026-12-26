// Two small links a random walk found under 44 px. Each had the size written down and lost it: the wiki's "อ่านต่อ" to
// a later rule of the same weight that begins with `all: unset`, the drills' source links to a padding of 4 px.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the wiki\'s "อ่านต่อ" outweighs the rule that unsets it', () => {
  const css = read('../../src/styles-wiki.css');
  assert.match(css, /^\.vw-how \{\s*all: unset;/m, 'the unset is gone: this test and the doubled class can go too');
  assert.match(css, /^\.vw-how\.vw-dek-more \{[^}]*min-width: 44px;/m);
  assert.doesNotMatch(css, /^\.vw-dek-more \{[^}]*min-width/m, 'one class loses to .vw-how');
});

test('the source links under a drill are full touch targets with a gap between them', () => {
  const css = read('../../src/styles-drills.css');
  assert.match(css, /^\.vmx-drill-credit \{[^}]*column-gap: var\(--space-4\);/m);
  assert.match(css, /^\.vmx-drill-credit a \{[^}]*min-height: var\(--touch-min\);/m);
});
