// The voice reads the words that are on the card, in the language they are in.
// Until 5.351.0 it read the Thai question while the English stem was on screen, and the phrase highlight matched
// stray Latin terms ("PCV2") in the English text (review of pull request 247).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QB, loadQB } from '../../src/data/questions.js';
import { englishOf, loadEnglish } from '../../src/lib/question-language.js';
import { wholeExplain, wholeStem } from '../../src/lib/rich-blocks.js';
import { getShuffledOptions } from '../../src/lib/option-shuffle.js';
import { questionLang } from '../../src/lib/tts-text.js';

await loadQB();
const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('a question shown in English is read in English, its options and explanation too', async () => {
  const course = QB.filter((q) => q.subject === 'one-health' && /[ก-๙]/.test(`${q.q}${q.explain}`));
  assert.ok(course.length > 300);
  assert.equal(await loadEnglish(course), true);
  for (const q of course) {
    const shown = englishOf(q);
    const options = Array.isArray(shown.options) ? getShuffledOptions(shown).displayOptions.map(String) : [];
    assert.equal(questionLang(wholeStem(shown), options), 'en', `${q.id} is read in Thai`);
    assert.equal(questionLang(wholeExplain(shown)), 'en', `${q.id}: its explanation is read in Thai`);
  }
});

test('the Thai sentence written for the voice is not read over an English card', async () => {
  const q = { id: 202275, subject: 'one-health', type: 'mcq', q: 'ไทย', options: ['ก'], say: 'ประโยคไทย', explainSay: 'คำอธิบายไทย' };
  await loadEnglish([q]);
  const shown = englishOf(q);
  assert.doesNotMatch(wholeStem(shown) + wholeExplain(shown), /[ก-๙]/);
});

test('a reading belongs to the language it was started in, so changing it stops the voice', () => {
  assert.match(read('src/components/Question.jsx'), /const jobPrefix = `[^`]*\$\{currentQ\?\.original \? 'en:' : ''\}`;/);
  assert.match(read('src/views/SRSessionView.jsx'), /const readPrefix = `[^`]*\$\{currentQ\?\.original \? 'en:' : ''\}`;/);
  // The page of answers holds many questions at once, so there the prefix follows the language of the page.
  const review = read('src/views/ReviewView.jsx');
  assert.match(review, /const readPrefix = `review:\$\{english \? 'en:' : ''\}`;/);
  assert.match(review, /<ReadAloudHost prefix=\{readPrefix\}/);
  assert.equal(review.match(/`review:/g).length, 1, 'every id of a reading starts with that prefix');
});
