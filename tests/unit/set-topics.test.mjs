import test from 'node:test';
import assert from 'node:assert/strict';
import { setTopics } from '../../src/lib/set-topics.js';
import { askReviewAt, reviewAskedAt, reviewKey } from '../../src/lib/review-jump.js';

const COURSES = [
  { id: 'epi', name: 'ระบาดวิทยา', topics: [{ id: 'a', label: '01. Outbreak' }, { id: 'b', label: 'Screening' }, { id: 'c', label: 'Bias' }] },
  { id: 'pox', name: 'พิษวิทยา', topics: [{ id: 'a', label: 'Lead' }] },
];
const q = (subject, topic, got) => ({ subject, topic, got });
const outcome = (x) => x.got;

test('a set of one course is counted by topic, the one with most to win back first', () => {
  const set = [q('epi', 'a', 'correct'), q('epi', 'a', 'wrong'), q('epi', 'b', 'wrong'), q('epi', 'b', 'skipped'), q('epi', 'b', 'correct'), q('epi', 'c', 'correct')];
  assert.deepEqual(setTopics(set, outcome, COURSES).map((r) => [r.name, r.right, r.total, r.topic]), [
    ['Screening', 1, 3, 'b'], ['Outbreak', 1, 2, 'a'], ['Bias', 1, 1, 'c'],
  ]);
});

test('a set of several courses is counted by course, and two courses never share a topic id', () => {
  const set = [q('epi', 'a', 'correct'), q('pox', 'a', 'wrong'), q('pox', 'a', 'wrong')];
  assert.deepEqual(setTopics(set, outcome, COURSES).map((r) => [r.name, r.right, r.total, r.subject, r.topic]), [
    ['พิษวิทยา', 0, 2, 'pox', null], ['ระบาดวิทยา', 1, 1, 'epi', null],
  ]);
});

test('one topic, or topics the curriculum does not name, make no list', () => {
  assert.deepEqual(setTopics([q('epi', 'a', 'correct'), q('epi', 'a', 'wrong')], outcome, COURSES), []);
  assert.deepEqual(setTopics([q('epi', 'x', 'correct'), q('epi', 'y', 'wrong'), q('epi', 'a', 'wrong')], outcome, COURSES), []);
});

test('the asked question outlives a first draw that React throws away', () => {
  askReviewAt(reviewKey({ subject: 'epi', id: 7 }));
  assert.equal(reviewAskedAt(), 'epi:7');
  assert.equal(reviewAskedAt(), 'epi:7');
  askReviewAt(null);
  assert.equal(reviewAskedAt(), null);
});
