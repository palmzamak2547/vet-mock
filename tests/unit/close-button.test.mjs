// Every way out of a dialog, a sheet or a card draws the same line icon at the same size
// (src/components/CloseButton.jsx). Before 5.346.0 there were three: a "✕" in a box, a larger "×" from another
// font, and the word. A sign of the font also changed its weight and height from one phone to the next.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));

test('no button is closed with a letter that looks like a cross', () => {
  const found = [];
  for (const file of readdirSync(SRC, { recursive: true })) {
    if (!/\.jsx$/.test(file)) continue;
    const code = readFileSync(SRC + file, 'utf8')
      .replace(/\{?\/\*[\s\S]*?\*\/\}?/g, (m) => m.replace(/[^\n]/g, ' '))
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    for (const [button] of code.matchAll(/<button\b(?:(?!<\/button>)[\s\S])*<\/button>/g)) {
      if (/[✕✖❌]|(?:>|^)\s*×\s*(?:<|$)/m.test(button)) found.push(`${file}:${code.slice(0, code.indexOf(button)).split('\n').length}`);
    }
  }
  assert.deepEqual(found, [], 'use CloseButton, or NavIcon name="close"');
});
