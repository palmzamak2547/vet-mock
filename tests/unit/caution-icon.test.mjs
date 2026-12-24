// The warning beside a sentence is a line icon (src/components/Caution.jsx), not
// the emoji: a colour picture that differs from phone to phone and that a
// screen reader names before the sentence. 17 places had it before 5.348.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../src');
const files = ['views', 'components'].flatMap((dir) => readdirSync(path.join(root, dir), { recursive: true }).map(String)
  .filter((f) => f.endsWith('.jsx')).map((f) => path.join(root, dir, f)));

test('no view or component draws its warning with an emoji', () => {
  assert.ok(files.length > 100);
  const left = [];
  for (const file of files) {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (code.includes('\u26A0')) left.push(path.relative(root, file));
  }
  assert.deepEqual(left, []);
});
