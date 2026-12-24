// Course names stand on their own, and one mark says "this opens here".
//
// Every course and topic carried an emoji of its own, 889 of them, drawn before its name on some pages and not on
// others, in a colour picture that changed from phone to phone. The timetable kept a second copy that drifted from
// the first. A thing that opened in place was marked by ▸ ▾ ▴ ▼ typed into the text, at five sizes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { EXAM_SCHEDULE } from '../../src/data/schedule.js';
import { SUBJECTS } from '../../src/data/curriculum.js';
import { EXTERNAL_COURSES } from '../../src/data/library-courses.js';

// An arrow in a topic's name (ยา ↔ กลไก) is a sign of the text; a colour picture is not.
const EMOJI = /\p{Emoji_Presentation}|\uFE0F/u;
const words = (value) => JSON.stringify(value);

test('no course, topic or outside course carries an emoji', () => {
  assert.ok(SUBJECTS.length > 80);
  for (const s of [...SUBJECTS, ...EXTERNAL_COURSES]) assert.doesNotMatch(words(s), EMOJI, s.name);
});

test('every paper of the timetable points at a course of the curriculum, and draws no picture of its own', () => {
  const ids = new Set(SUBJECTS.map((s) => s.id));
  const papers = Object.entries(EXAM_SCHEDULE).flatMap(([year, rows]) => rows.map((exam) => [year, exam]));
  assert.ok(papers.length >= 40, `expected the full current timetable, got ${papers.length} rows`);
  for (const [year, exam] of papers) {
    assert.ok(ids.has(exam.subject), `${year}/${exam.id} points at unknown subject ${exam.subject}`);
    assert.doesNotMatch(words(exam), EMOJI, `${year}/${exam.id}`);
  }
});

const files = (dir) => readdirSync(new URL(`../../src/${dir}`, import.meta.url), { recursive: true })
  .filter((f) => /\.(jsx|css)$/.test(f)).map((f) => `${dir}/${f}`);

test('what opens in place is marked by .vmx-turn, not by a triangle typed into the text', () => {
  // The two measuring overlays of the Lab open upwards over a picture and are still to be drawn again.
  const LEFT = ['components/lab/VHSOverlay.jsx', 'components/lab/NorbergOverlay.jsx'];
  const typed = [...files('views'), ...files('components'), 'styles.css', 'styles-wiki.css', 'styles-schedule.css', 'styles-pages.css']
    .filter((f) => /[▾▸▴▼▲▿▹]/.test(readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')));
  assert.deepEqual(typed.sort(), LEFT.sort());
});
