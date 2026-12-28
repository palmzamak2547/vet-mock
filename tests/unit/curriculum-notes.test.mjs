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
    assert.ok(!('examFormat' in s), `${s.id}: its exam format goes in curriculum-notes.js`);
    for (const t of s.topics || []) {
      assert.ok(!('lecturerNote' in t) && !('lecturerNoteTag' in t), `${s.id}:${t.id}: its note goes in curriculum-notes.js`);
    }
  }
});

// Eleven courses carried a guess of the maintainers' as their code: the library showed a student
// "TBD-comp-med-clinic" under the name of the course, and the assistant's guide said it as the code.
test('a course has the code the faculty gave it, or none', () => {
  for (const s of SUBJECTS) if ('code' in s) assert.match(s.code, /^(\d{7}|\d{4}-\d{3}|VCA-Y5)$/, s.id);
});

test('every note names a subject and a topic that exist', () => {
  for (const [id, own] of Object.entries(CURRICULUM_NOTES)) {
    assert.ok(byId.has(id), `no subject ${id}`);
    const topics = new Set((byId.get(id).topics || []).map((t) => t.id));
    for (const t of Object.keys(own.topics || {})) assert.ok(topics.has(t), `${id} has no topic ${t}`);
  }
});

test('the notes come back on the subject and on its topics, and the first is left as it was', () => {
  const com5 = byId.get('com5');
  const full = withNotes(com5);
  assert.equal(full.name, com5.name);
  assert.deepEqual(full.topics.map((t) => t.id), com5.topics.map((t) => t.id));
  assert.equal(full.topics.find((t) => t.id === 'feline-uri').lecturerNoteTag, 'เปลี่ยนผู้สอน');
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

test('what a student reads holds no word of the people who keep the files', () => {
  // "ซ่อนไว้จนกว่า Palm จะ confirm, 4 ข้อใน DB" stood on a topic's card until 5.380.0, and "Palm friend tip" was a question's source.
  const strings = (path) => read(path).split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line)).join('\n');
  const files = readdirSync(at('src/data')).filter((f) => /^(curriculum-notes|lecturer-sets|instructors-directory|questions-.*|video-summaries-.*)\.js$/.test(f)).map((f) => `src/data/${f}`);
  assert.ok(files.length > 60);
  const found = [];
  for (const file of files) {
    for (const [i, line] of strings(file).split('\n').entries()) {
      // The palm of oil, of dates and of civets is a word of the courses; `verified` is read by tools alone.
      const shown = line.replace(/\bverified: '[^']*'/g, '').replace(/(?:Date )?Palm (?:oil|kernel|civet|sap)/gi, '');
      const hit = /\bPalm\b|ข้อใน DB|hidden topic/.exec(shown);
      if (hit) found.push(`${file} (${i + 1} of its strings): ${shown.slice(Math.max(0, hit.index - 40), hit.index + 50)}`);
    }
  }
  assert.deepEqual(found, []);
});
