// ============================================================
// video-phone-shelf — the clip shelf on a phone starts at the reader's year
// ============================================================
// At 390px the page was 35 chips and 55 cards, the same course up to three
// times, 5,838 px at 480 wide. A card is a course now and holds a button per
// set; the reader's year stands first and every other year folds behind one
// control. A custom clip's edit and delete buttons say what they do.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModule, mount, settle, findAll, textOf } from '../helpers/fake-react.mjs';
import { SUBJECTS, yearForSubject } from '../../src/data/curriculum.js';
import { VIDEO_LIBRARY } from '../../src/data/videos.js';

const { default: VideoView, setNames, titleOf, yearsOfClips } = await loadModule('src/views/VideoView.jsx', { stubs: [
  { match: '\\.css$', contents: '' },
  { match: 'Mochi\\.jsx$', contents: 'export default () => null;' },
  { match: '/components/(BackBar|FeatureTip|SummaryModal|VideoNotePanel)\\.jsx$', contents: 'export default () => null;' },
] });

function browser(t, { href = 'https://vetmock.com/app/videos' } = {}) {
  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  globalThis.localStorage = mem();
  globalThis.sessionStorage = mem();
  globalThis.window = {
    localStorage, sessionStorage, location: new URL(href),
    matchMedia: () => ({ matches: false }),
    history: { state: null, replaceState(state, _t, url) { this.state = state; window.location = new URL(url, window.location.href); } },
    addEventListener() {}, removeEventListener() {},
  };
  globalThis.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
  t.after(() => { for (const k of ['window', 'localStorage', 'sessionStorage', 'IntersectionObserver']) delete globalThis[k]; });
}
const otherToggle = (v) => findAll(v.tree, (n) => n.type === 'button' && n.props.className === 'vmx-video-other-toggle')[0];
const cardTitles = (v) => findAll(v.tree, (n) => n.props?.className === 'vmx-video-card-title').map(textOf);

test("the reader's year stands first, a card per course, and the other years fold behind one control", async (t) => {
  browser(t);
  const v = mount(VideoView, { goHome() {}, selectedYear: 5 });
  await settle(v);
  const own = [...new Set(VIDEO_LIBRARY.map((clip) => clip.subject))].filter((id) => yearForSubject(id) === 5);
  assert.deepEqual([...cardTitles(v)].sort(), own.map((id) => SUBJECTS.find((s) => s.id === id).name).sort(), 'each course of the year once, and no other');
  const toggle = otherToggle(v);
  assert.equal(toggle.props['aria-expanded'], false);
  assert.match(textOf(toggle), /วิชาปีอื่น \d+ วิชา/);
  assert.equal(findAll(v.tree, (n) => n.props?.id === 'vmx-video-other-years')[0].props.hidden, true);
  toggle.props.onClick();
  v.flush();
  assert.equal(otherToggle(v).props['aria-expanded'], true);
  assert.equal(cardTitles(v).length, new Set(VIDEO_LIBRARY.map((clip) => clip.subject)).size);
  v.unmount();
});

test('custom clip actions are named, 44px controls', () => {
  const src = readFileSync(new URL('../../src/views/VideoView.jsx', import.meta.url), 'utf8');
  assert.match(src, /aria-label=\{`แก้ไขคลิป \$\{video\.topic\}`\}/);
  assert.match(src, /aria-label=\{`ลบคลิป \$\{video\.topic\}`\}/);
  const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.vmx-video-card-action \{[^}]*width: var\(--touch-min\); height: var\(--touch-min\)/);
});

test('every set of the library is on the shelf once, and the sets of a course are told apart', () => {
  const courses = yearsOfClips().flatMap((year) => year.courses);
  assert.deepEqual(courses.flatMap((c) => c.sets.map((s) => s.video.url)).sort(), VIDEO_LIBRARY.map((v) => v.url).sort());
  for (const { name, sets } of courses) {
    assert.equal(new Set(sets.map((s) => s.name)).size, sets.length, name);
    for (const set of sets) assert.match(set.name, /^(Vet \d\d|Dai|ปี \d)$/, `${name}: ${set.video.topic}`);
    const vets = sets.map((s) => Number(s.name.match(/^Vet (\d\d)$/)?.[1] || 0));
    assert.deepEqual(vets, [...vets].sort((a, b) => b - a), `${name}: the newest class first`);
  }
});

test('the player says the course and the set, and a clip of the student keeps its own words', () => {
  const clip = VIDEO_LIBRARY.find((v) => v.subject === 'epidemiology' && /86/.test(v.author));
  assert.equal(titleOf(clip), 'ระบาดวิทยา, Vet 86');
  assert.equal(titleOf({ subject: 'com1', topic: 'COM I — DekDokVet85', url: 'https://youtu.be/dQw4w9WgXcQ', author: 'DekDokVet85', custom: true }), 'COM I — DekDokVet85');
  assert.equal(titleOf({ subject: 'com1', topic: 'หัวใจ', url: 'https://youtu.be/dQw4w9WgXcQ' }), 'หัวใจ');
  assert.equal(setNames([clip]).get(clip), 'Vet 86');
});
