// คลังศัพท์ (src/lib/words.js): every word the site explains, from three files, in one list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entryKey, GLOSSARY } from '../../src/data/glossary.js';
import { VETWIKI_GLOSSARY_ZOONOSES } from '../../src/data/vetwiki-glossary-zoonoses.js';
import { ROWS, SHELVES, shelfOf } from '../../src/lib/tissues.js';
import { findWords, KINDS, LETTERS, ofKind, skyline, thaiOf, wordOf, WORDS } from '../../src/lib/words.js';

const chapter = Object.values(VETWIKI_GLOSSARY_ZOONOSES).flat();
const sources = [...GLOSSARY, ...chapter];

test('every word has an address of its own, a letter, a kind and something said of it', () => {
  assert.ok(WORDS.length > 400);
  assert.equal(new Set(WORDS.map(({ id }) => id)).size, WORDS.length);
  for (const word of WORDS) {
    assert.match(word.id, /^[a-z0-9][a-z0-9-]*$/, word.term);
    assert.equal(wordOf(word.id), word);
    assert.ok(LETTERS.includes(word.letter), word.term);
    assert.ok(word.kinds.length && word.kinds.every((kind) => KINDS.some(({ id }) => id === kind)), word.term);
    assert.ok(word.meanings.length && word.meanings.every((m) => (m.short || (m.see?.th && m.see?.en))), word.term);
  }
  // Two meanings of one spelling say whose word each is.
  for (const word of WORDS.filter(({ meanings }) => meanings.filter(({ from }) => from === 'card').length > 1)) {
    assert.ok(word.meanings.every(({ from, field }) => from !== 'card' || field), word.term);
  }
});

test('nothing of the three files is left out, and nothing stands twice', () => {
  const keys = WORDS.flatMap(({ meanings }) => meanings.map(({ from, key }) => `${from} ${key}`));
  assert.equal(new Set(keys).size, keys.length);
  for (const entry of GLOSSARY) assert.ok(keys.includes(`card ${entryKey(entry)}`), entry.term);
  for (const [topic, rows] of Object.entries(VETWIKI_GLOSSARY_ZOONOSES)) for (const { term } of rows) assert.ok(keys.includes(`chapter ${topic}|${term}`), term);
  const shown = new Set(WORDS.flatMap(({ rows }) => rows.map(({ id }) => id)));
  const named = SHELVES.filter(({ id }) => id !== 'specimens').flatMap(({ rows }) => rows);
  assert.ok(named.length > 200);
  for (const row of named) assert.ok(shown.has(row.id), row.id);
});

test('a picture that a word names is a row of the library, and stands with that word', () => {
  const pictured = sources.filter(({ pictures }) => pictures);
  assert.ok(pictured.length > 15);
  for (const { term, pictures } of pictured) {
    assert.ok(Array.isArray(pictures) && pictures.length, term);
    const word = WORDS.find(({ term: one }) => one.toLowerCase() === term.replace(/\s*\([^)]*\)/g, '').toLowerCase()) || WORDS.find(({ term: one }) => one.toLowerCase() === term.toLowerCase());
    assert.ok(word, term);
    for (const id of pictures) {
      assert.ok(ROWS.some((row) => row.id === id), `${term}: ${id}`);
      assert.ok(word.rows.some((row) => row.id === id), `${term}: ${id}`);
    }
  }
});

test('the letters count every word once, whatever the kind', () => {
  for (const kind of ['all', ...KINDS.map(({ id }) => id)]) {
    const words = ofKind(kind);
    assert.ok(words.length > 5, kind);
    assert.equal(skyline(words).reduce((sum, n) => sum + n, 0), words.length, kind);
  }
});

test('a word is found by its English, its Thai, its short form and by what it means', () => {
  const first = (typed) => findWords(typed)[0]?.term;
  assert.equal(first('azot'), 'Azotemia');
  assert.equal(first('feline infectious'), 'FIP');
  const bursa = WORDS.find(({ term }) => term === 'Bursa of Fabricius');
  assert.ok(findWords(thaiOf(bursa).split(/[ /(]/)[0]).includes(bursa));
  assert.equal(findWords('gyrovirus').some(({ term }) => /chicken infectious an/i.test(term)), true);
  assert.deepEqual(findWords('zzzz'), []);
  assert.equal(findWords('  ').length, WORDS.length);
});

test('a picture of one species stands only beside a meaning that names that species', () => {
  // "Anaplasma marginale" is a species; "Giardia cysts" and "Negri body" are a thing seen.
  const SEEN = new Set(['body', 'colonies', 'oocysts', 'cysts', 'tachyzoites', 'tissue', 'amastigotes', 'fungus']);
  const rows = new Map(ROWS.map((row) => [row.id, row]));
  let species = 0;
  const wrong = sources.filter(({ pictures }) => pictures).flatMap((word) => word.pictures.filter((id) => {
    const [, genus, second] = /^([A-Z][a-z]+) ([a-z]+)/.exec(rows.get(id).en) || [];
    if (!genus || SEEN.has(second) || shelfOf(id).id !== 'microbes') return false;
    species += 1;
    return !`${word.term} ${(word.aliases || []).join(' ')} ${word.defShort || ''} ${word.defLong || ''} ${word.meaning || ''}`.includes(second);
  }).map((id) => `${word.term}: ${rows.get(id).en}`));
  assert.ok(species > 0, 'no species was looked at');
  assert.deepEqual(wrong, []);
});
