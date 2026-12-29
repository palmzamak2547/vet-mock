// A question's own words in English (src/data/question-en/, src/lib/question-language.js).
// - each version says all that its Thai says (scripts/lib/question-en.mjs), and still belongs to the Thai in the
//   bank: a corrected Thai question turns this red until its English is written again;
// - only the words change: the key, the order of the options, what is saved and what is scored do not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { QB, loadQB } from '../../src/data/questions.js';
import { FILES, coursesWithEnglish, englishOf, loadEnglish, matchLabel } from '../../src/lib/question-language.js';
import { getShuffledOptions } from '../../src/lib/option-shuffle.js';
import { otherOptionsFold } from '../../src/lib/explain-fold.js';
import { readableSource } from '../../src/lib/source-line.js';
import { thaiSourceLines } from '../../scripts/lib/question-en-sources.mjs';
import { THAI, faults, sourceHash, stillThai, thaiFields } from '../../scripts/lib/question-en.mjs';

/** The Thai of these came out of a scanned paper as broken letters, so there is nothing to write their English from. */
const UNREADABLE = new Set([8044, 8049]);

await loadQB();
const folder = new URL('../../src/data/question-en/', import.meta.url);
const courses = readdirSync(folder).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
const sources = JSON.parse(readFileSync(new URL('sources.json', folder), 'utf8'));
/** A course on its way: the questions still in Thai alone, by id, written by scripts/question-en.mjs when it saves. */
const waiting = JSON.parse(readFileSync(new URL('waiting.json', folder), 'utf8'));
const english = Object.fromEntries(await Promise.all(courses.map(async (c) => [c, (await import(new URL(`${c}.js`, folder))).default])));
const bank = (course) => QB.filter((q) => q.subject === course);
await loadEnglish(courses.map((subject) => ({ subject })));

test('every file of English questions is one the app can fetch, and no other is named', () => {
  assert.deepEqual(Object.keys(FILES).sort(), courses);
  assert.deepEqual(Object.keys(FILES).sort(), courses);
  assert.deepEqual(coursesWithEnglish(QB).sort(), courses);
});

test('a question waits for its English only while it has none', () => {
  for (const [course, ids] of Object.entries(waiting)) {
    assert.ok(courses.includes(course), `${course}: no such course`);
    assert.deepEqual(ids, stillThai(bank(course), english[course]), `${course}: node scripts/question-en.mjs writes this list when it saves`);
  }
});

for (const course of courses) {
  test(`${course}: every question that holds Thai has all of it in English`, () => {
    const thai = bank(course).filter((q) => thaiFields(q).length && !UNREADABLE.has(q.id) && !waiting[course]?.includes(q.id));
    assert.ok(thai.length + (waiting[course]?.length || 0) > 0);
    const wrong = thai.flatMap((q) => faults(q, english[course][q.id]).map((f) => `${q.id} ${f}`));
    assert.deepEqual(wrong, []);
    const there = new Set(bank(course).filter((q) => thaiFields(q).length).map((q) => String(q.id)));
    assert.deepEqual(Object.keys(english[course]).filter((id) => !there.has(id)), [], 'an English version of a question that is not there');
  });

  test(`${course}: the English was written from the Thai that is in the bank today`, () => {
    const old = bank(course).filter((q) => english[course][q.id] && !waiting[course]?.includes(q.id) && sources[course][q.id] !== sourceHash(q)).map((q) => q.id);
    assert.deepEqual(old, [], 'the Thai of these changed: write their English again (node scripts/question-en.mjs)');
  });

  test(`${course}: the section on the other options folds in English where it folds in Thai`, () => {
    const differ = bank(course).filter((q) => q.explain && Boolean(otherOptionsFold(q.explain)) !== Boolean(otherOptionsFold(englishOf(q)?.explain ?? q.explain))).map((q) => q.id);
    assert.deepEqual(differ, []);
  });

  test(`${course}: where a question comes from reads in English too`, () => {
    const read = bank(course).filter((q) => !waiting[course]?.includes(q.id));
    assert.deepEqual(thaiSourceLines(read), [], 'give these their English in src/data/ui-en.js');
  });
}

test('only the words change: the key, the letters and what is scored are the bank\'s', () => {
  let seen = 0;
  for (const course of courses) {
    for (const q of bank(course)) {
      const shown = englishOf(q);
      if (!shown) continue;
      seen += 1;
      assert.equal(shown.original, q);
      for (const key of ['id', 'type', 'subject', 'topic', 'answer', 'examOrigin', 'source']) assert.deepEqual(shown[key], q[key], `${q.id} ${key}`);
      if (q.type === 'mcq') assert.deepEqual(getShuffledOptions(shown).displayToOriginal, getShuffledOptions(q).displayToOriginal, `${q.id}: a letter moved with the language`);
      if (q.type === 'match') {
        assert.deepEqual(shown.pairs.map((p) => p.right), q.pairs.map((p) => p.right), `${q.id}: a match is scored by the bank's words`);
        for (const p of q.pairs) assert.ok(!THAI.test(matchLabel(shown, p.right)), `${q.id}: ${p.right}`);
      }
    }
  }
  assert.ok(seen > 600, `${seen} questions in English`);
});

test('a question with no English is the bank\'s own', () => {
  assert.equal(englishOf({ id: 1, subject: 'one-health' }), null);
  assert.equal(englishOf({ id: 202275, subject: 'nowhere' }), null);
  assert.equal(englishOf(null), null);
});

test('"น.2" after the name of a file is written as its page, and an hour keeps its word', () => {
  assert.equal(readableSource('OneHealth final น.15 และ น.16'), 'OneHealth final หน้า 15 และ หน้า 16');
  for (const hour of ['เวลา 13.00 น. 5 ข้อ', 'เวลา 10.30 น.2']) assert.equal(readableSource(hour), hour);
});
