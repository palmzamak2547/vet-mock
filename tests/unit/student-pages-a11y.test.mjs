// ============================================================
// student-pages-a11y.test.mjs — what a screen reader hears on the
// practice, results and topic screens
// ============================================================
// Three small gaps, each found by reading the screens a student uses on a
// phone with VoiceOver or TalkBack:
//   • the countdown on a timed set turned amber at its last seconds but said
//     nothing, so a student who cannot see the tint ran out of time unwarned;
//   • the pass-line bar on the results card carried its meaning in an
//     aria-label on a plain div, which screen readers do not read, so all
//     that came through was a bare "70%";
//   • each topic's row of study links (summary, VetWiki, clips) had its
//     label on a plain div as well, so the label was never heard.
// The live clock itself is pinned under the real React DOM in
// exam-clock.test.mjs; this file holds the words and the markup.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clockWarning } from '../../src/lib/exam-clock.js';

const src = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('the clock warning is said only in the warning window, in words that hold still', () => {
  assert.equal(clockWarning(61, true), '');
  assert.equal(clockWarning(11, false), '');
  assert.equal(clockWarning(60, true), 'เหลือเวลาไม่ถึง 1 นาที');
  assert.equal(clockWarning(60, true), clockWarning(1, true), 'one sentence for the whole last minute');
  assert.equal(clockWarning(10, false), 'เหลือเวลาไม่ถึง 10 วินาที');
  assert.equal(clockWarning(1, false), clockWarning(9, false), 'one sentence for the last ten seconds');
  assert.equal(clockWarning(0, false), '', 'nothing once the time is up: the set moves on by itself');
  assert.equal(clockWarning(Number.NaN, false), '');
});

test('only the clock in the exam header speaks, so a second copy never doubles it', () => {
  const clock = src('src/components/ExamClock.jsx');
  assert.match(clock, /const warning = clockWarning\(timeLeft, writing\);/);
  assert.match(clock, /role="status">\{warning\}/);
  assert.match(clock, /if \(!announce\) return clock;/);
  const exam = src('src/views/ExamView.jsx');
  assert.equal((exam.match(/<ExamClock announce /g) || []).length, 1, 'the header clock announces');
  assert.match(exam, /clock=\{useTimer && questionDeadline \? <ExamClock deadline=\{questionDeadline\} \/> : null\}/, 'the case sheet copy stays quiet');
});

test('a label on a plain div is given a role, so it is read out', () => {
  assert.match(src('src/views/ResultsView.jsx'), /<div className="vmx-benchmark-container" role="img" aria-label=/);
  assert.match(src('src/views/TopicSelectView.jsx'), /<div className="vmx-topic-actions" role="group" aria-label=/);
});
