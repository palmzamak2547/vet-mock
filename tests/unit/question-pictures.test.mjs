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
  assert.equal(of(693097), 'interstitial-pneumonia', 'PRRS');
  assert.equal(of(105627), 'fibrinous-pleuritis');
  assert.equal(of(6843), 'lumpy-skin');
  assert.equal(of(106293), 'real-heart-open');
  assert.equal(of(106294), 'real-heart-open');
  assert.equal(of(692059), 'real-eye-ciliary');
  assert.equal(of(207403), 'coagulase');
});

test('no picture where it would say nothing or something else', () => {
  assert.equal(of(531), null, 'a vaccine');
  assert.equal(of(53038), null, 'what a drug does to the ciliary body');
  assert.equal(of(1565), null, 'a disease of the valve, and the heart shown is healthy');
  assert.equal(of(694476), null, 'where to listen, not what is inside');
  assert.equal(of(694659), null, 'interstitial pneumonia of another virus than PRRS');
  assert.equal(of(8224), null, 'a match that is asked for because it is wrong');
  assert.equal(of(510), null, 'the drug of choice');
  assert.equal(of(94515), null, "Johne's disease is not tuberculosis");
  assert.equal(of(6220), null, 'tuberculosis of birds looks different');
  assert.equal(of(6852), null, 'C. pseudotuberculosis');
  assert.equal(of(105221), null, "a horse's melanoma beside a picture of a dog's");
  assert.equal(of(106074), null, 'rickettsialpox is not a pox virus');
  assert.equal(of(105648), null, 'nerves named in passing');
  assert.equal(of(694068), null, 'a test named among the finds of a case');
  assert.equal(pictureFor(null), null);
  assert.equal(pictureFor({ q: '', options: [] }), null);
});

test('the species, the stage and the animal of the picture count', () => {
  assert.equal(of(7010), 'ehrlichia-canis');
  assert.equal(of(202004), null, 'E. chaffeensis is not E. canis');
  assert.equal(of(106078), null, 'E. phagocytophila lives in neutrophils, the picture shows a monocyte');
  assert.equal(of(7012), 'haemotropic-mycoplasma');
  assert.equal(of(105599), null, "M. suis of pigs beside a picture of a cat's red cells");
  assert.equal(of(694609), 'cystoisospora');
  assert.equal(of(107320), null, "a kitten's Isospora beside a picture of C. suis");
  assert.equal(of(692003), 'balantidium');
  assert.equal(of(204016), null, "a frog's Balantidium is not B. coli");
  assert.equal(of(8055), null, "a fish's Pythium is not P. insidiosum");
  assert.equal(of(551), null, "Sporothrix is oval, the yeast of the picture is large and round");
  assert.equal(of(520), null, 'an oocyst beside a picture of tachyzoites');
  assert.equal(of(105539), 'cowdry-a');
  assert.equal(of(6212), null, "an adenovirus beside a picture of a herpesvirus's inclusion");
  assert.equal(of(8014), 'distemper-brain', 'the disease before the kind of inclusion');
  assert.equal(of(1062), null, 'pemphigus vulgaris is not foliaceus');
});

test('no picture vouches for the odd one out, or for a statement that is wrong', () => {
  assert.equal(of(8212), null, 'which one is not a fungus');
  assert.equal(of(8427), null, 'all except');
  assert.equal(of(106136), null, 'which one is wrong');
  assert.equal(of(206078), null, 'the statement is false');
  assert.equal(of(209164), null, 'a disinfectant');
});

test('the tissues are read in histology only, and a few hundred answers have a picture', () => {
  const histology = PICTURED_ROWS.slice(PICTURED_ROWS.indexOf('bird-bursa'));
  const seen = QB.map((q) => [q, pictureFor(q)]).filter(([, row]) => row);
  assert.deepEqual(seen.filter(([q, row]) => q.subject !== 'vet-histo' && histology.includes(row)).map(([q]) => q.id), []);
  assert.ok(seen.length > 250, `${seen.length} answers`);
});
