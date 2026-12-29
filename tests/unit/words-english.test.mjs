// The meaning of a word in English (src/data/words-en/, src/lib/words-english.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { faults, sealOf, THAI_WORDS } from '../../scripts/lib/words-en.mjs';
import { FILES, fileOf } from '../../src/lib/words-english.js';
import { WORDS } from '../../src/lib/words.js';

const folder = new URL('../../src/data/words-en/', import.meta.url);
const english = Object.fromEntries(await Promise.all(Object.entries(FILES).map(async ([file, load]) => [file, (await load()).default])));

test('every file of English words is one the app can fetch, and holds only words of its field', () => {
  assert.deepEqual(Object.keys(FILES).sort(), readdirSync(folder).filter((name) => name.endsWith('.js')).map((name) => name.slice(0, -3)).sort());
  const thai = new Set(THAI_WORDS.map(({ key }) => key));
  for (const [file, rows] of Object.entries(english)) {
    assert.deepEqual(Object.keys(rows).filter((key) => fileOf(key) !== file || !thai.has(key)), [], file);
  }
});

test('every word with Thai in its meaning has all of it in English: each figure, each abbreviation, no Thai left', () => {
  assert.ok(THAI_WORDS.length > 300, `${THAI_WORDS.length} words looked at`);
  assert.deepEqual(THAI_WORDS.flatMap((word) => faults(word, english[word.file][word.key]).map((fault) => `${word.key}: ${fault}`)), []);
});

test('the check sees a lost figure, a figure of its own, a lost abbreviation, Thai left over and a missing meaning', () => {
  const word = { short: 'พบใน 5 ตัว', long: 'ปี 2547 วัด ALP ได้ 1.5 เท่า' };
  assert.deepEqual(faults(word, ['in 5 animals', 'in 2004 ALP was 1.5 times']), []);
  assert.deepEqual(faults(word, ['in animals', 'in 2004 ALP was 1.6 times']), ['lost 5', 'lost 1.5', 'has 1.6 of its own']);
  assert.deepEqual(faults(word, ['in 5 animals', 'in 2004 it was 1.5 เท่า']), ['lost ALP', 'holds Thai']);
  assert.deepEqual(faults(word, ['in 5 animals']), ['a short line or a whole meaning is missing']);
  assert.deepEqual(faults(word, undefined), ['has no English']);
});

test('the English was written from the Thai that stands today', () => {
  const sealed = JSON.parse(readFileSync(new URL('sources.json', folder), 'utf8'));
  assert.deepEqual(THAI_WORDS.filter((word) => sealed[word.key] !== sealOf(word)).map(({ key }) => key), [], 'write their English again, then node --import ./tests/unit/setup-generated.mjs scripts/words-en.mjs --write');
  assert.equal(Object.keys(sealed).length, THAI_WORDS.length);
});

test('the page of words asks for its meanings by the same keys', () => {
  const asked = new Set(WORDS.flatMap(({ meanings }) => meanings.filter(({ see }) => !see).map(({ key }) => key)));
  assert.deepEqual(THAI_WORDS.filter(({ key }) => !asked.has(key)).map(({ key }) => key), []);
});
