// The rings of the topic page: right by the latest answer, never more than the number beside the ring (5.365).
import assert from 'node:assert/strict';
import test from 'node:test';
import { topicProgress } from '../../src/lib/topic-progress.js';
import { loadModule, mount, settle, findAll, textOf } from '../helpers/fake-react.mjs';
import * as library from '../../src/lib/library.js';
import { SUBJECTS } from '../../src/data/curriculum.js';
import { Q_COUNTS_BY_TOPIC_BY_SCOPE } from '../../src/data/q-counts.js';

const q = (id, topic, subject = 's') => ({ id, topic, subject });
const row = (questionId, correct, date, subject = 's') => ({ questionId, correct, date, subject });

test('the latest answer decides, whatever order the rows come in', () => {
  const bank = [q(1, 'a'), q(2, 'a'), q(3, 'b')];
  const rows = [row(1, false, 1), row(1, true, 5), row(2, true, 2), row(2, false, 9), row(3, true, 3)];
  assert.deepEqual(topicProgress(rows, bank, 's'), { met: true, right: { a: 1, b: 1 } });
  assert.deepEqual(topicProgress([...rows].reverse(), bank, 's'), { met: true, right: { a: 1, b: 1 } });
});

test('a question counts once, only in its own course, and only when the page counts it', () => {
  const rows = [row(1, true, 1), row(1, true, 2), row(1, true, 3, 'other'), row(2, true, 1)];
  assert.deepEqual(topicProgress(rows, [q(1, 'a'), q(1, 'a'), q(2, 'a')], 's').right, { a: 2 });
  assert.deepEqual(topicProgress(rows, [q(1, 'a', 'other')], 's').right, {});
  assert.deepEqual(topicProgress(rows, [q(1, 'a'), q(2, 'a')], 's', (x) => x.id !== 2).right, { a: 1 });
});

test('whether the course was met is known before the bank is, and from this course alone', () => {
  assert.equal(topicProgress([row(1, false, 1)], [], 's').met, true);
  assert.equal(topicProgress([row(1, true, 1, 'other')], [q(1, 'a')], 's').met, false);
  for (const nothing of [null, undefined, [], [null], [{}]]) assert.deepEqual(topicProgress(nothing, null, 's'), { met: false, right: {} });
});

globalThis.__progressLibrary = { ...library, librarySubjectCounts: async () => new Map() };
const { default: TopicSelectView } = await loadModule('src/views/TopicSelectView.jsx', { stubs: [
  { match: '\\.css$', contents: '' },
  { match: '/components/Mochi\\.jsx$', contents: 'export default () => null;' },
  { match: '/hooks/useMotionPreferences\\.js$', contents: 'export const useMotionPreferences = () => ({ reduced: true });' },
  { match: '/lib/library\\.js$', contents: `export const { ${Object.keys(library).join(', ')} } = globalThis.__progressLibrary;` },
] });
const SUBJECT = 'equine-repro';
const TOPIC = 'eqrepro-exam-mare';
const label = SUBJECTS.find((s) => s.id === SUBJECT).topics.find((t) => t.id === TOPIC).label;
const total = Q_COUNTS_BY_TOPIC_BY_SCOPE['1-mid'][SUBJECT][TOPIC];

function browser(t) {
  const storage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  globalThis.sessionStorage = storage();
  globalThis.localStorage = storage();
  globalThis.window = { sessionStorage, localStorage, location: new URL('https://fixture.test/app/topics'), addEventListener() {}, removeEventListener() {} };
  t.after(() => { delete globalThis.window; delete globalThis.sessionStorage; delete globalThis.localStorage; });
}
const base = { subject: SUBJECT, selectedYear: 5, selectedPhase: '1-mid', mode: 'quick', setView() {}, setTopic() {}, setMode() {}, setSubject() {} };
const rings = (tree) => findAll(tree, (n) => String(n.props?.className || '').startsWith('vmx-ring vmx-topic-ring'));
const cardOf = (tree) => findAll(tree, (n) => n.props?.className === 'vmx-topic-card'
  && findAll(n, (m) => m.props?.className === 'title' && textOf(m) === label).length)[0];

test('a card draws the share of its own number, and a course never met draws no empty rings', async (t) => {
  browser(t);
  // Two right on this paper, one wrong; one right that no paper holds and must not fill the ring.
  const questions = [
    { id: 'x1', subject: SUBJECT, topic: TOPIC, type: 'mcq', examScope: 'midterm' }, { id: 'x2', subject: SUBJECT, topic: TOPIC, type: 'mcq', examScope: 'midterm' },
    { id: 'x3', subject: SUBJECT, topic: TOPIC, type: 'mcq', examScope: 'midterm' }, { id: 'x4', subject: SUBJECT, topic: TOPIC, type: 'mcq', examScope: 'continuous' },
  ];
  const history = ['x1', 'x2', 'x3', 'x4'].map((questionId, i) => ({ questionId, subject: SUBJECT, correct: questionId !== 'x3', date: i + 1 }));
  const view = mount(TopicSelectView, { ...base, history, questions });
  await settle(view);
  const ring = rings(cardOf(view.tree))[0];
  assert.ok(ring, 'a course that was met draws its rings');
  assert.ok(Math.abs(ring.props.style['--ring-share'] - (2 / total) * 100) < 1e-9, `${ring.props.style['--ring-share']} of ${total}`);
  // What the ring draws is said in the button's name too.
  const main = findAll(cardOf(view.tree), (n) => String(n.props?.className || '').startsWith('vmx-topic-main'))[0];
  assert.match(main.props['aria-label'], /, ตอบถูกแล้ว 2 ข้อ/);
  view.unmount();

  const fresh = mount(TopicSelectView, { ...base, history: [], questions });
  await settle(fresh);
  assert.ok(cardOf(fresh.tree));
  assert.equal(rings(fresh.tree).length, 0);
  fresh.unmount();
});
