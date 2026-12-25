// ============================================================
// Topic notes: a warning sign only where the note warns (UI-14)
// ============================================================
// Every topic card with a lecturerNote rendered "⚠️ " in front of it, so a
// neutral provenance line ("ตารางสอน Vet 86 3106510 (2569)", on 8 of the 23
// equine topics) read as "something is wrong with this topic", and the three
// notes whose data already began with ⚠️ rendered two of them.
//
// The icon cannot simply go: some notes are what a student uses to skip a
// topic this week — "ไม่ออกสอบ", "สอนแต่ไม่ออกข้อสอบ", a lecture the
// timetable puts "หลังสอบกลางภาค". Those carry lecturerNoteKind: 'caveat' in
// curriculum-notes.js and keep exactly one warning sign; the card draws it, the data never
// does. This file is the guard that a caveat cannot lose its mark.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SUBJECTS } from '../../src/data/curriculum.js';
import { withNotes } from '../../src/data/curriculum-notes.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// Every topic that carries a note, keyed subject:topic.
const NOTES = new Map();
for (const s of SUBJECTS.map(withNotes)) {
  for (const t of s.topics || []) {
    if (t.lecturerNote || t.lecturerNoteKind) NOTES.set(`${s.id}:${t.id}`, t);
  }
}

// A note that says the topic is not on the paper, or not on this one. "ไม่อยู่
// ในตารางบรรยาย/สอน 2569" says this year's timetable has no such lecture (the
// topic comes from a senior summary): the same skip signal, so it keeps its mark.
// "ไม่มีคาบหัวข้อนี้ในประมวลรายวิชา 2569 แต่...ยังนับเป็นเนื้อหาปลายภาค" says the
// opposite (still on the paper): it changes what to study as much, so since
// 5.226, when only a caveat stays on the card, it is one too.
const OFF_THE_PAPER = /ไม่ออก(?:ข้อ)?สอบ|หลังสอบกลางภาค|ไม่อยู่ในตาราง|ไม่มีคาบหัวข้อนี้ในประมวลรายวิชา/;

// "หลังสอบ" that does NOT describe this cohort's topic. equine-respi is the
// last lecture BEFORE Vet 86's midterm; the "(Vet 85 เรียนหลังสอบ)" is about
// the seniors' timetable. A warning sign there would tell a student the one
// thing the note says is false. Any new bare "หลังสอบ" must be decided here.
const NOT_A_CAVEAT = new Map([
  ['equine-medicine:equine-respi', 'Vet 86 sits it before the midterm; the หลังสอบ is Vet 85'],
]);

test('the walk reaches every lecturerNote in curriculum-notes.js', () => {
  // A note on a topic the exports do not reach would escape every check below.
  const inSource = (read('src/data/curriculum-notes.js').match(/lecturerNote: '/g) || []).length;
  assert.equal(NOTES.size, inSource);
});

test('UI-14: every note that says a topic is off the paper carries the caveat flag', () => {
  const missing = [...NOTES].filter(([, t]) => OFF_THE_PAPER.test(t.lecturerNote || '') && t.lecturerNoteKind !== 'caveat')
    .map(([k, t]) => `${k}: ${t.lecturerNote}`);
  assert.deepEqual(missing, []);
});

test('UI-14: every note that mentions ไม่ออกสอบ or หลังสอบ is flagged, or is a recorded exception', () => {
  const undecided = [...NOTES]
    .filter(([k, t]) => /ไม่ออก(?:ข้อ)?สอบ|หลังสอบ/.test(t.lecturerNote || '') && t.lecturerNoteKind !== 'caveat' && !NOT_A_CAVEAT.has(k))
    .map(([k, t]) => `${k}: ${t.lecturerNote}`);
  assert.deepEqual(undecided, []);
  for (const k of NOT_A_CAVEAT.keys()) {
    assert.ok(NOTES.has(k), `${k} is listed as an exception but has no note any more`);
    assert.notEqual(NOTES.get(k).lecturerNoteKind, 'caveat', `${k} is flagged after all; drop it from NOT_A_CAVEAT`);
  }
});

test('UI-14: the off-the-paper notes named in the audit keep their mark', () => {
  // The audit named seven. fiqc-aquatic and swine-trichinosis left the list in
  // 5.167.2: their "ไม่ออกสอบ" came from a 2024 handout, and Vet 86's 2569
  // timetables teach both after the midterm (28 Oct and 16 Oct 69), so they
  // are final topics now and carry no caveat.
  for (const k of [
    'epidemiology:epidem-eid-pandemic', 'epidemiology:epidem-economics',
    'aquatic-clinic:aqua-fish-diseases', 'aquatic-clinic:aqua-aquarium-vet',
    'zoonoses:zoo-mycoses',
  ]) {
    assert.ok(NOTES.has(k), `${k} lost its note`);
    assert.equal(NOTES.get(k).lecturerNoteKind, 'caveat', `${k} is not flagged`);
  }
});

test('UI-14: no note renders two warning signs, and the flag is well-formed', () => {
  for (const [k, t] of NOTES) {
    // The card draws the leading icon from the flag; the data never does.
    assert.ok(!/^\s*⚠/.test(t.lecturerNote || ''), `${k} starts with its own ⚠️`);
    if (t.lecturerNoteKind !== undefined) {
      assert.equal(t.lecturerNoteKind, 'caveat', `${k}: unknown lecturerNoteKind ${t.lecturerNoteKind}`);
      assert.ok(t.lecturerNote, `${k}: a caveat flag with no note`);
    }
  }
});

test('UI-14: the topic card draws the warning sign for a caveat only, and a neutral note plainly', () => {
  const view = read('src/views/TopicSelectView.jsx');
  assert.doesNotMatch(view, /<span className="vmx-topic-note">(?:⚠️ |<Caution>)\{t\.lecturerNote\}<\/span>/,
    'the unconditional icon is back');
  assert.match(view, /const caveat = t\.lecturerNoteKind === 'caveat'/);
  // Exactly one icon, drawn for a caveat only, and hidden from the screen
  // reader, which hears the caveat itself instead.
  assert.equal((view.match(/<Caution>\{t\.lecturerNote\}/g) || []).length, 1, 'one warning sign in the topic card markup');
  assert.match(view, /\{caveat && t\.lecturerNote && !isEmpty && \(\s*<span className="vmx-topic-note is-caveat">\s*<Caution>\{t\.lecturerNote\}<\/Caution>/);
  // The note sits inside a button whose aria-label replaces its contents, so
  // a caveat has to be in that label or a screen-reader user never hears
  // "ไม่ออกสอบ".
  assert.match(view, /const primaryLabel = `\$\{primaryLabelBase\}\$\{unscoped \? ', ยังไม่ระบุช่วงสอบ' : ''\}\$\{isRead \? ', อ่านแล้ว' : ''\}\$\{caveat && !isEmpty \? `, \$\{t\.lecturerNote\}` : ''\}`;/);
});

test('UI-14: a neutral note reads upright at 14px (the Thai floor); a caveat reads in full ink', () => {
  const css = read('src/styles-topic.css');
  const rule = css.match(/\n\.vmx-topic-note \{([^}]*)\}/)?.[1];
  assert.ok(rule, '.vmx-topic-note moved');
  assert.match(rule, /font-size: 14px;/);
  assert.doesNotMatch(rule, /font-style: italic/, 'slanted Thai at this size is harder to read');
  assert.match(css, /\.vmx-topic-note\.is-caveat \{[^}]*color: var\(--clr-ink\);/);
});

test('5.226: a schedule or provenance note leaves the card for the page\'s one folded row', () => {
  const view = read('src/views/TopicSelectView.jsx');
  // The card draws a note only for a caveat.
  assert.doesNotMatch(view, /\{t\.lecturerNote && !isEmpty && \(/, 'a neutral note is back on the card');
  // Every other note is in one closed row for the page.
  assert.match(view, /<details className="vmx-topic-prov">\s*<summary>ที่มาและตารางสอนของแต่ละหัวข้อ<\/summary>/);
  assert.match(view, /t\.lecturerNote && t\.lecturerNoteKind !== 'caveat'/);
});

test('the folded notes row carries the same open marker as the empty-topics row under it', () => {
  // A flex <summary> draws no marker of its own, so the row read as a heading while the row
  // under it had one (fold review, 15 Nov 2026).
  const css = read('src/styles.css');
  const view = read('src/views/TopicSelectView.jsx');
  assert.match(view, /<details className="vmx-topic-prov">/);
  assert.match(view, /aria-expanded=\{showEmptyTopics\}[\s\S]{0,40}<span className="vmx-turn" aria-hidden="true" \/>/, 'the empty-topics row draws the shared mark');
  assert.match(css, /\.vmx-turn, \.vmx-topic-prov > summary::before, [^{]*\{ content: "";/, 'closed: one rule draws both');
  assert.match(css, /details\[open\] > summary > \.vmx-turn, \.vmx-topic-prov\[open\] > summary::before[,\s]/, 'open: one rule turns both');
  assert.match(css, /\.vmx-topic-prov > summary::-webkit-details-marker \{ display: none; \}/, 'no second marker in Safari');
});
