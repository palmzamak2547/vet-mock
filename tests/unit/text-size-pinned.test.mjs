// Safari on an iPhone enlarges the text of wide blocks by itself when the phone is turned on its side, unless the
// page pins text-size-adjust. The three sister sites did; vetmock.com and the Atlas did not until 23 Dec 2026, so
// a paragraph grew there while the labels beside it stayed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const BASE = { 'vetmock.com and the Atlas': 'src/styles.css', 'vca.vetmock.com': 'vca/src/styles/base.css', 'ai.vetmock.com': 'ai/src/styles/base.css', 'research.vetmock.com': 'research/src/styles/base.css' };

for (const [site, sheet] of Object.entries(BASE)) {
  test(`${site} keeps its text sizes when an iPhone is turned`, () => {
    assert.match(read(sheet), /(?:^|[\n,])\s*(?:html|:root)[^{}]*\{[^{}]*-webkit-text-size-adjust:\s*100%/);
  });
}

test('the Atlas page loads the sheet that pins it', () => {
  assert.match(read('src/atlas-main.jsx'), /import '\.\/styles\.css'/);
});
