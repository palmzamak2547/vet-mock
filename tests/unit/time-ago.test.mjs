// The time since something is said by one helper, in words the English of the site knows.
// Until 27 Dec 2026 five files said it each in its own way, and a pin's "57 ปีที่แล้ว" and "3 เดือนที่ผ่านมา" stayed Thai.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { timeAgo } from '../../src/lib/time-ago.js';
import UI_EN from '../../src/data/ui-en.js';
import { compileDictionary, translateString } from '../../src/lib/ui-translate.js';

const NOW = Date.parse('2026-12-27T10:00:00+07:00');
const MIN = 60_000;
const ago = (min) => timeAgo(NOW - min * MIN, NOW);

test('each length of time has its own words', () => {
  assert.deepEqual([0, 1, 59, 60, 1439, 1440, 10079].map(ago),
    ['เมื่อสักครู่', '1 นาทีที่แล้ว', '59 นาทีที่แล้ว', '1 ชั่วโมงที่แล้ว', '23 ชั่วโมงที่แล้ว', '1 วันที่แล้ว', '6 วันที่แล้ว']);
  assert.equal(ago(10080), '20 ธ.ค.');
  assert.equal(timeAgo('2025-12-31T23:00:00+07:00', NOW), '31 ธ.ค. 2568', 'the year is said when it is another one');
  assert.equal(timeAgo(NOW + 5000, NOW), 'เมื่อสักครู่', 'a clock a little ahead');
  for (const none of [null, undefined, '', 'x']) assert.equal(timeAgo(none, NOW), '');
});

test('and every one of them has its English', () => {
  const dict = compileDictionary(UI_EN);
  for (const min of [0, 1, 5, 60, 300, 1440, 8000, 20000, 900000]) {
    const en = translateString(ago(min), dict);
    assert.ok(en && !/[\u0e00-\u0e7f]/.test(en), `${ago(min)} reads "${en}" in English`);
  }
});

test('no other file words it by itself', () => {
  const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) {
    const path = `${dir}/${name}`;
    if (statSync(path).isDirectory()) { if (path !== 'src/data' && path !== 'src/lib/vetwiki') walk(path); }
    else if (/\.jsx?$/.test(name)) files.push(path);
  } };
  walk('src');
  // The card of an unfinished set counts from the minutes its record holds; a review card counts Bangkok's calendar days.
  const own = new Set(['src/lib/time-ago.js', 'src/components/NextActionCard.jsx', 'src/hooks/utils.js']);
  const found = files.filter((path) => !own.has(path) && /\} ?(นาที|ชั่วโมง|ชม\.|วัน) ?ที่แล้ว|RelativeTimeFormat/.test(readFileSync(path, 'utf8')));
  assert.deepEqual(found, [], 'use timeAgo from src/lib/time-ago.js');
});
