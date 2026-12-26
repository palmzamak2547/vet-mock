// Thai words that lost a mark on the way out of a PDF: "เชื อ" for เชื้อ, "ถ่ าย" for ถ่าย. Five VCA questions, one
// of them "เกิดจากเชื ออะไร", stood so until 5.375.4. A sara uee never ends a word, and a mark or vowel never begins one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const BROKEN = /ื [ก-ฮ]|ั [ก-ฮ]|เ[ก-ฮ]{1,3}ี ย|[่-๋] [ะาำิ-ู]|[ก-ฮ] ำ|[ก-ฮ]ิ [งนม](?=[ ,."])/g;

test('no question holds a Thai word broken in two', () => {
  const dir = new URL('../../src/data/', import.meta.url);
  const found = [];
  for (const file of readdirSync(dir).filter((name) => /^questions.*\.js$/.test(name))) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    for (const m of text.matchAll(BROKEN)) found.push(`${file}: …${text.slice(Math.max(0, m.index - 12), m.index + 12).replace(/\s+/g, ' ')}…`);
  }
  assert.deepEqual(found, []);
});
