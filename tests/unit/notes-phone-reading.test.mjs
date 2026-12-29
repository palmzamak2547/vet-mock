// ============================================================
// notes-phone-reading — the topic is the first thing on a phone, and the
// end of a topic leads to the next one
// ============================================================
// Up to 880px the topic sidebar used to stack above the article, so the topic
// the student had just chosen started a screen and a half down (owner review
// 2026-10-12). Then a heading, a hint, two pickers, a boxed summary and a second
// box of tools stood there: the first section began 1,085 px down a phone 480
// wide (28 Dec 2026). Now the pickers are one row, the topic's name is the
// page's heading, the tools are one row under it, and the end of a topic offers
// the next. tests/e2e/notes-first-screen.spec.js measures it.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModule, mount, findAll, textOf, settle } from '../helpers/fake-react.mjs';

const NOTES = {
  first: { title: 'First topic', icon: '', sections: [{ heading: 'One', body: ['Body one'] }] },
  second: { title: 'Second topic', icon: '', lecturer: 'Aj. Example', sections: [{ heading: 'Two', body: ['Body two'] }] },
  third: { title: 'Third topic', icon: '', sections: [{ heading: 'Three', body: ['Body three'] }] },
};
globalThis.__notesFixture = NOTES;

const { default: NotesView } = await loadModule('src/views/NotesView.jsx', { stubs: [
  { match: '\\.css$', contents: '' },
  { match: '/data/note-corpus\\.js$', contents: `
    export const NOTE_SUBJECT_IDS = ['fixture-a', 'fixture-b'];
    export const clearNotesSubjectCache = () => {};
    export const getCachedNotesSubject = () => globalThis.__notesFixture;
    export const loadNotesSubject = async () => globalThis.__notesFixture;
    export const preloadNotesSubject = () => {};` },
  { match: '/data/curriculum\\.js$', contents: `
    export const SUBJECTS = [
      { id: 'fixture-a', name: 'Fixture A', icon: '', semester: 1, topics: [{ id: 'first' }, { id: 'second' }, { id: 'third' }] },
      { id: 'fixture-b', name: 'Fixture B', icon: '', semester: 2, topics: [] },
    ];
    export const YEARS = [{ id: 5, label: 'ปี 5' }];
    export const yearForSubject = () => 5;` },
  { match: '/components/ReadingEffects\\.jsx$', contents: `const React = globalThis.__fakeReact;
    export const ReadTool = ({ icon, label, ...rest }) => React.createElement('button', { type: 'button', ...rest }, label);
    export const ReadPicker = ({ icon, label, children, ...rest }) => React.createElement('label', null, label, React.createElement('select', rest, children));
    export default (p) => React.createElement('div', null, p.lead, p.trail, p.children);` },
  { match: '/components/(Mochi|MotionLoader|SlideFigures|ConflictNote|FeatureTip|ImageAnnotator|TemplateLibrary|BackBar|NavIcon)\\.jsx$',
    contents: 'export default (p) => p && p.children ? p.children : null; export const Way = () => null;' },
  { match: '/components/MotionFeedback\\.jsx$', contents: 'export const MotionEnter = (p) => p.children;' },
  { match: '/lib/richtext\\.jsx$', contents: 'export const RichText = (p) => p.text; export const stripRichText = (s) => s;' },
  { match: '/lib/vetwiki/registry\\.js$', contents: 'export const hasTopic = () => false;' },
  { match: '/lib/vetwiki/corrections\\.js$', contents: 'export const correctionsFor = () => [];' },
  { match: '/lib/vetwiki/schema\\.js$', contents: 'export const sectionId = (s, t, h) => `${s}--${t}--${h}`;' },
  { match: '/lib/feature-registry\\.js$', contents: 'export const FEATURE_FLAGS = {};' },
  { match: '/lib/note-retry\\.js$', contents: 'export const saveNoteRetryTarget = () => true;' },
  { match: '/lib/quests\\.js$', contents: "export const recordQuestEvent = () => {}; export const todayKey = () => '2026-10-12';" },
] });

function view(t) {
  const prior = { window: globalThis.window, localStorage: globalThis.localStorage };
  globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  globalThis.window = { history: { state: null, replaceState() {} }, print() { view.printed = (view.printed || 0) + 1; } };
  const v = mount(NotesView, { subject: 'fixture-a', initialTopic: 'first', goHome: () => {} });
  t.after(() => { v.unmount(); globalThis.window = prior.window; globalThis.localStorage = prior.localStorage; });
  return v;
}
const heading = (v) => textOf(findAll(v.tree, n => n.type === 'h1')[0]).trim();
// The search field opens from its tool.
async function openSearch(v) {
  const field = () => findAll(v.tree, n => n.type === 'input' && n.props.type === 'search')[0];
  assert.equal(field(), undefined, 'the field waits behind its tool');
  findAll(v.tree, n => n.type === 'button' && textOf(n).trim() === 'ค้นหา')[0].props.onClick();
  await settle(v);
  return field;
}
const pickers = (v) => findAll(v.tree, n => n.type === 'select');

test('a native topic picker lists every topic in order and opens the chosen one', async t => {
  const v = view(t);
  await settle(v);
  const [subjectPicker, topicPicker] = pickers(v); // subject first: the topics depend on it
  assert.ok(topicPicker, 'the narrow layout has a topic picker');
  assert.deepEqual(findAll(topicPicker, n => n.type === 'option').map(textOf), ['1. First topic', '2. Second topic', '3. Third topic']);
  assert.equal(topicPicker.props.value, 'first');
  assert.ok(subjectPicker, 'and a subject picker grouped by year');
  assert.equal(findAll(subjectPicker, n => n.type === 'optgroup')[0].props.label, 'ปี 5');
  topicPicker.props.onChange({ target: { value: 'second' } });
  await settle(v);
  assert.equal(heading(v), 'Second topic');
  assert.match(textOf(v.tree), /หัวข้อ 2 จาก 3/, 'the picker says where in the subject this is');
  assert.match(textOf(v.tree), /ผู้สอน: Aj\. Example/, 'and the heading who teaches it');
});

test('the end of a topic offers the next and the previous one', async t => {
  const v = view(t);
  await settle(v);
  const pager = () => findAll(v.tree, n => n.type === 'nav' && n.props['aria-label'] === 'หัวข้อก่อนหน้าและถัดไป')[0];
  assert.equal(findAll(pager(), n => n.type === 'button').length, 1, 'the first topic has only a next');
  assert.match(textOf(pager()), /หัวข้อถัดไป.*Second topic/);
  findAll(pager(), n => n.type === 'button')[0].props.onClick();
  await settle(v);
  assert.equal(heading(v), 'Second topic');
  assert.match(textOf(pager()), /หัวข้อก่อนหน้า.*First topic/);
  assert.match(textOf(pager()), /หัวข้อถัดไป.*Third topic/);
});

test('printing sits with the topic, so a phone can reach it', async t => {
  const v = view(t);
  await settle(v);
  // The label stays exactly "พิมพ์": the how-to guide and the daily hint tell
  // students to press that word on this page.
  const print = findAll(v.tree, n => n.type === 'button' && textOf(n).trim() === 'พิมพ์');
  assert.equal(print.length, 1, 'one print control, not one per column');
  print[0].props.onClick();
  assert.equal(view.printed, 1);
  const search = await openSearch(v);
  assert.equal(search().props.placeholder, 'ค้นหาในหัวข้อนี้', 'plain Thai, no English word in the hint');
});

test('the pickers do not make an iPhone zoom, and none of the page\'s furniture prints', () => {
  const read = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const notes = read('styles-notes.css'), tools = read('styles-reading.css');
  assert.match(notes, /\.vmx-notes-picker-field > select \{[^}]*font-size: max\(16px, 1em\)/);
  assert.match(tools, /\.vmx-read-tool > select \{[^}]*font-size: 16px/);
  assert.match(notes, /\.vmx-notes-section-body \{[^}]*font-size: var\(--text-md\)/);
  const print = notes.slice(notes.indexOf('@media print {'));
  for (const c of ['sidebar', 'picker', 'search', 'pager']) assert.match(print, new RegExp(`\\.vmx-notes-${c}\\b[^{]*\\{ display: none !important; \\}`), c);
  assert.match(print, /\.vmx-notes-section > h3 > button \{ display: grid !important; \}/, 'a section keeps its name on paper');
  assert.match(tools.slice(tools.indexOf('@media print {')), /\.vmx-reading-tools, \.vmx-reading-effect-anchor, \.vmx-reading-focus-controls/);
});

test('a long summary is cut at a space and is whole on paper', async t => {
  const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
  NOTES.first.summary = long;
  t.after(() => { delete NOTES.first.summary; });
  const v = view(t);
  await settle(v);
  const box = () => findAll(v.tree, n => /vmx-notes-sum/.test(n.props?.className || ''))[0];
  const parts = () => findAll(box(), n => n.type === 'p').map(textOf);
  assert.match(box().props.className, /is-cut/);
  const [short, whole] = parts();
  assert.ok(short.length < 230 && long.startsWith(short.replace(/\s*(…|\.\.\.).*$/s, '')), short);
  assert.equal(whole.trim(), long, 'the print sheet shows this one');
});

test('a search that finds nothing offers one way back to the whole topic', async t => {
  const v = view(t);
  await settle(v);
  const search = await openSearch(v);
  search().props.onChange({ target: { value: 'no such words' } });
  v.flush();
  await new Promise((resolve) => setTimeout(resolve, 120));
  await settle(v);
  const clear = findAll(v.tree, n => n.type === 'button' && textOf(n).trim() === 'ล้างคำค้น')[0];
  assert.ok(clear, 'the empty result has its next step');
  clear.props.onClick();
  await settle(v);
  assert.equal(search().props.value, '');
  assert.equal(findAll(v.tree, n => n.type === 'button' && textOf(n).trim() === 'ล้างคำค้น').length, 0);
});

test('a long topic has a way back to its header, observed rather than polled', () => {
  const src = readFileSync(new URL('../../src/views/NotesView.jsx', import.meta.url), 'utf8');
  assert.match(src, /new IntersectionObserver\(/);
  assert.doesNotMatch(src, /addEventListener\('scroll'/);
  assert.match(src, /className="vmx-wiki-toc-return vmx-reading-return" onClick=\{backToTopicHead\}/);
  assert.match(src, /motionIsReduced\(\) \? 'auto' : 'smooth'/);
});

test('the "near the end" reading is cleared by a jump and by a topic change', () => {
  // The end observer reports only when its marker starts or stops touching the
  // screen, so a jump from below the marker to above it leaves the pill hidden
  // for the rest of the topic unless the reading is cleared and observed afresh.
  const src = readFileSync(new URL('../../src/views/NotesView.jsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const back = src.slice(src.indexOf('const backToTopicHead = () => {'));
  assert.match(back.slice(0, back.indexOf('};')), /setEndNear\(false\)/, 'the pill\'s own jump clears it');
  const reset = src.slice(src.indexOf('// Reset scroll + search when topic changes'));
  assert.match(reset.slice(0, reset.indexOf('}, [validTopic, subject]);')), /setEndNear\(false\)/, 'a topic change clears it');
  assert.match(src, /\}, \[notesState\.status, subject, validTopic\]\);\n  const backToTopicHead/, 'and the observers start again for the new topic');
});

test('a table\'s spoken name collapses white space and keeps every letter', () => {
  const src = readFileSync(new URL('../../src/components/ScrollFrame.jsx', import.meta.url), 'utf8');
  const collapses = src.match(/\.replace\(\/[^/]+\/g, ' '\)/g) || [];
  assert.equal(collapses.length, 2, 'the caption and the header cells are both tidied');
  for (const c of collapses) assert.equal(c, ".replace(/\\s+/g, ' ')", 'white space, not the letter s');
});
