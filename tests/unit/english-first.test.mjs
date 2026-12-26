// The English of the interface in two halves (scripts/english-first-plugin.mjs): nothing lost, nothing twice, and the
// half an English visit waits for stays small.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import UI_EN from '../../src/data/ui-en.js';
import { firstText, splitEnglish } from '../../scripts/english-first-plugin.mjs';
import { compileDictionary, translateString } from '../../src/lib/ui-translate.js';
import { opensOnFirstPage } from '../../src/lib/view-route.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { first, rest } = splitEnglish(UI_EN, firstText(root));

test('every entry is in one half, as it was', () => {
  assert.equal(Object.keys(first).length + Object.keys(rest).length, Object.keys(UI_EN).length);
  assert.deepEqual({ ...first, ...rest }, UI_EN);
});

test('an entry with a value in it goes by all its pieces', () => {
  const words = { 'ข้อ {a} จาก {b}': 'Question {a} of {b}', 'ข้อ {a} ของหน้าอื่น': 'x', 'กลับ': 'Back' };
  const halves = splitEnglish(words, '<b>ข้อ {n} จาก {all}</b>');
  assert.deepEqual(Object.keys(halves.first), ['ข้อ {a} จาก {b}']);
  assert.deepEqual(Object.keys(halves.rest), ['ข้อ {a} ของหน้าอื่น', 'กลับ']);
});

test('the first half is what a first page needs, under 70 KB on the wire', () => {
  const size = gzipSync(JSON.stringify(first)).length;
  assert.ok(size < 70_000, `${size} B: something large is now read by Home, the landing page or main.jsx`);
});

test('read in two steps, the dictionary answers as one that was read whole', () => {
  const whole = compileDictionary(UI_EN);
  const steps = compileDictionary(first);
  const late = Object.keys(rest).find((k) => !k.includes('{') && k.length > 20 && translateString(k, steps) === null);
  assert.ok(late, 'a string of the rest that the first half cannot read');
  compileDictionary(rest, steps); // the answer kept for that string was given without these entries
  const say = (dict) => Object.keys(UI_EN).filter((_, i) => i % 9 === 0).map((k) => translateString(k.replace(/\{\w+\}/g, '12'), dict));
  assert.equal(translateString(late, steps), translateString(late, whole));
  assert.deepEqual(say(steps), say(whole));
});

test('only a visit that must open on Home or the landing page goes by the first half', () => {
  const at = (address, stored = {}, type = 'navigate') => opensOnFirstPage({
    location: new URL(address, 'https://vetmock.com'), performance: { getEntriesByType: () => [{ type }] },
    localStorage: { getItem: (key) => stored[key] ?? null },
  });
  const picked = { 'vmx-selected-year': '"5"', 'vmx-seen-landing': '1' };
  assert.equal(at('/'), true, 'the landing page');
  assert.equal(at('/', picked), true, 'Home');
  assert.equal(at('/', { 'vmx-seen-landing': '1' }), false, 'the year is asked for');
  assert.equal(at('/#lab', picked), false);
  assert.equal(at('/?qset=x', picked), false);
  assert.equal(at('/?auth=reset'), false);
  assert.equal(at('/app/study', picked), false);
  assert.equal(at('/', picked, 'reload'), false, 'a page without an address, reloaded in place');
});
