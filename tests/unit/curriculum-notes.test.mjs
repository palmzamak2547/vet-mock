// The long words about a subject (what its paper looks like, the line about each topic) are read by the topic
// screen alone, and curriculum.js is in the first file every visitor downloads. They lay there until 5.339.8:
// 19 KB of its 52 KB, compressed. They are in curriculum-notes.js now, joined by subject and topic id, so a
// note that names neither would be a note nobody can read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SUBJECTS } from '../../src/data/curriculum.js';
import { CURRICULUM_NOTES, withNotes } from '../../src/data/curriculum-notes.js';

const at = (p) => new URL(`../../${p}`, import.meta.url);
const read = (p) => readFileSync(at(p), 'utf8');
const byId = new Map(SUBJECTS.map((s) => [s.id, s]));

test('curriculum.js keeps the names and ids, not the long words', () => {
  for (const s of SUBJECTS) {
    assert.deepEqual(Object.keys(s.examFormat || {}).filter((k) => k !== 'choiceCount'), [], `${s.id}: its exam format goes in curriculum-notes.js`);
    for (const t of s.topics || []) {
      assert.ok(!('lecturerNote' in t) && !('lecturerNoteKind' in t), `${s.id}:${t.id}: its note goes in curriculum-notes.js`);
    }
  }
});

test('every note names a subject and a topic that exist', () => {
  for (const [id, own] of Object.entries(CURRICULUM_NOTES)) {
    assert.ok(byId.has(id), `no subject ${id}`);
    const topics = new Set((byId.get(id).topics || []).map((t) => t.id));
    for (const t of Object.keys(own.topics || {})) assert.ok(topics.has(t), `${id} has no topic ${t}`);
  }
});

test('the number of choices on the home card is the one the subject screen prints', () => {
  for (const s of SUBJECTS) {
    assert.equal(s.examFormat?.choiceCount, CURRICULUM_NOTES[s.id]?.examFormat?.choiceCount, s.id);
  }
});

test('the notes come back on the subject and on its topics, and the first is left as it was', () => {
  const com5 = byId.get('com5');
  const full = withNotes(com5);
  assert.equal(full.name, com5.name);
  assert.deepEqual(full.topics.map((t) => t.id), com5.topics.map((t) => t.id));
  assert.equal(full.topics.find((t) => t.id === 'feline-uri').lecturerNoteKind, 'caveat');
  assert.equal(full.topics.find((t) => t.id === 'cve').lecturer, 'Punyamanee Yamkate');
  assert.ok(!('lecturerNote' in com5.topics[0]));
  assert.ok(withNotes(byId.get('com3')).examFormat.weight);
  // A subject without notes, and a catalog that found no subject.
  assert.equal(withNotes(byId.get('all')), byId.get('all'));
  assert.equal(withNotes(undefined), undefined);
});

test('only the topic screen, which is downloaded on its own, reads them', () => {
  const walk = (dir) => readdirSync(at(dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const readers = walk('src').filter((f) => /\.jsx?$/.test(f) && /from '[^']*curriculum-notes\.js'/.test(read(f)));
  assert.deepEqual(readers, ['src/views/TopicSelectView.jsx']);
});
