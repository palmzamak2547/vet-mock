// A note an author left for themselves is not part of an explanation or a summary. Six of them were on screen:
// "NEEDS_VERIFICATION: broken knowledge reference" stood in the explanation of question 8554 and at the top of a clip
// summary, "vault-side cross-ref" under another, "ไม่ระบุชื่อใน transcript" where the lecturer's name goes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../../src/data/', import.meta.url);
const NOTE = /NEEDS_[A-Z]+|broken knowledge|vault-side|\bvault \(|knowledge\/instructors|ใน transcript|\b(?:TODO|FIXME|XXX):/;

test('no note to self stands in the words students read', () => {
  const found = [];
  for (const file of readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.js'))) {
    readFileSync(new URL(file.replace(/\\/g, '/'), root), 'utf8').split('\n').forEach((line, i) => {
      const said = line.trim();
      if (!/^(?:\/\/|\*|\/\*)/.test(said) && NOTE.test(said.replace(/\s\/\/\s.*$/, ''))) found.push(`${file}:${i + 1} ${NOTE.exec(said)[0]}`);
    });
  }
  assert.deepEqual(found, []);
});
