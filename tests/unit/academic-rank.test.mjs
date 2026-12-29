// A lecturer's post is written in some twenty ways in the directory; each that names a rank has its English.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rankInEnglish } from '../../src/lib/academic-rank.js';
import { INSTRUCTOR_DIRECTORY } from '../../src/data/instructors-directory.js';

test('every rank in the directory has its English, and no post hides a character nobody sees', () => {
  const posts = [...new Set(INSTRUCTOR_DIRECTORY.map((one) => one.position).filter(Boolean))];
  assert.deepEqual(posts.filter((post) => /[\u200B-\u200D\uFEFF]/.test(post)), []);
  assert.deepEqual(posts.filter((post) => /ศาสตรา|^(ศ|รศ|ผศ|อ)\.|^อาจารย์/.test(post) && !rankInEnglish(post)), []);
  assert.equal(rankInEnglish('รศ. น.สพ. ดร.'), 'Associate Professor, Dr.');
  assert.equal(rankInEnglish('ผศ.สพ.ญ.'), 'Assistant Professor');
  assert.equal(rankInEnglish('ศาสตราจารย์กิตติคุณ'), 'Professor Emeritus');
  assert.equal(rankInEnglish('ผอช.สพ.ญ.'), null);
});
