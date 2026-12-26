// A number is set in the page's own face. The coding face (--vmx-mono, JetBrains Mono) draws a zero with a dot
// in it, so a score of 70 looked broken (Palm, 25 Dec 2026). It stays for keys and codes, where 0 and O must differ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const files = (ext) => readdirSync(SRC, { recursive: true }).filter((f) => ext.test(f)).map((f) => f.split(path.sep).join('/'));
const read = (f) => readFileSync(path.join(SRC, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));

// Keys on a keyboard, code in a note, identifiers of the admin pages.
const CODES_CSS = /kbd|-md-code|-md-pre|omni-go-enter|\.ad-(id|stamp|pn-src)$/;
const CODES_JSX = new Set([
  'components/ShortcutSheet.jsx', // keys
  'lib/richtext.jsx', // `code`
  'views/VideoView.jsx', // a key
  'views/RaceView.jsx', 'views/GroupsView.jsx', 'views/GroupDetailView.jsx', // the code of a room or a group
]);

test('no rule sets a number in the coding face', () => {
  const wrong = [];
  for (const file of files(/^styles[^/]*\.css$/)) {
    for (const [, selector, body] of read(file).matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
      if (!/var\(--vmx-mono\)|JetBrains/.test(body.replace(/--vmx-mono:[^;]*;/, ''))) continue;
      const sel = selector.trim().replace(/\s+/g, ' ');
      if (!CODES_CSS.test(sel)) wrong.push(`${file}: ${sel}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('no component sets a number in the coding face', () => {
  const wrong = files(/\.jsx?$/).filter((f) => /--vmx-mono|JetBrains|(font-family="|fontFamily: ')monospace/.test(read(f)) && !CODES_JSX.has(f));
  assert.deepEqual(wrong, []);
});
