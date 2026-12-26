// The rules that put a real picture under an answer (src/lib/question-pictures.js), held against the whole bank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pictureFor, PICTURED_ROWS } from '../../src/lib/question-pictures.js';
import { ROWS } from '../../src/lib/tissues.js';
import { QB, loadQB } from '../../src/data/questions.js';

await loadQB();
const of = (id) => { const q = QB.find((one) => one.id === id); assert.ok(q, `question ${id}`); return pictureFor(q); };

test('every rule leads to a row of the library, and to one rule only', () => {
  const rows = new Set(ROWS.map(({ id }) => id));
  assert.deepEqual(PICTURED_ROWS.filter((id) => !rows.has(id)), []);
  assert.equal(new Set(PICTURED_ROWS).size, PICTURED_ROWS.length);
});

test('a question gets the picture of what it names', () => {
  assert.equal(of(8234), 'tuberculosis');
  assert.equal(of(216005), 'pythiosis');
  assert.equal(of(106643), 'purkinje-fiber');
  assert.equal(of(692043), 'plasma-cell');
  assert.equal(of(693035), 'rabies-brain', 'the right answer is read before the stem');
});

test('no picture where it would say nothing or something else', () => {
  assert.equal(of(531), null, 'a vaccine');
  assert.equal(of(510), null, 'the drug of choice');
  assert.equal(of(94515), null, "Johne's disease is not tuberculosis");
  assert.equal(of(6220), null, 'tuberculosis of birds looks different');
  assert.equal(of(6852), null, 'C. pseudotuberculosis');
  assert.equal(of(105221), null, "a horse's melanoma beside a picture of a dog's");
  assert.equal(of(106074), null, 'rickettsialpox is not a pox virus');
  assert.equal(of(105648), null, 'nerves named in passing');
  assert.equal(pictureFor(null), null);
  assert.equal(pictureFor({ q: '', options: [] }), null);
});

test('the tissues are read in histology only, and a few hundred answers have a picture', () => {
  const histology = PICTURED_ROWS.slice(PICTURED_ROWS.indexOf('bird-bursa'));
  const seen = QB.map((q) => [q, pictureFor(q)]).filter(([, row]) => row);
  assert.deepEqual(seen.filter(([q, row]) => q.subject !== 'vet-histo' && histology.includes(row)).map(([q]) => q.id), []);
  assert.ok(seen.length > 300, `${seen.length} answers`);
});
