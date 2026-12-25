// ============================================================
// A written answer: nothing the student wrote, said or photographed is lost or doubled
// ============================================================
// Before 5.368.2 the ink of a question was gone after a move to the next one, a reload, or a set handed in with it;
// ink written in full screen was cut off on the way back; Android wrote a dictated sentence three times; and the
// microphone went on into the next question.
// ============================================================

import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule, mount, findAll, textOf } from '../helpers/fake-react.mjs';
import { LINE_GAP, drawEnd, drawPiece, paperHeight, paperRatio } from '../../src/lib/handwriting-pad.js';
import { INK_KEY, dropInk, inkDraft, inkWaiting, keepInk, keepInkSoon } from '../../src/lib/ink-drafts.js';
import { finished, hearing, oneAtATime } from '../../src/lib/dictation.js';
import { readHandwriting } from '../../src/lib/read-handwriting.js';

const before = {};
for (const k of ['sessionStorage', 'fetch', 'window', 'navigator', 'webkitSpeechRecognition']) before[k] = Object.getOwnPropertyDescriptor(globalThis, k);
const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
afterEach(() => { for (const [k, d] of Object.entries(before)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } });
function shelf() {
  const map = new Map();
  put('sessionStorage', { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) });
  return map;
}

test('the paper always reaches below the lowest ink, on any screen', () => {
  assert.equal(paperHeight([], 300), 300);
  assert.equal(paperHeight([[[10, 90, 3]]], 300), 300);
  const low = [[[10, 640, 3], [80, 655, 3]]];
  assert.equal(paperHeight(low, 300), 655 + LINE_GAP * 1.5, 'ink from full screen fell off the smaller paper');
  assert.equal(paperRatio(400, 300, 3), 3);
  const long = paperRatio(800, 9000, 3);
  assert.ok(800 * 9000 * long * long <= 12_000_001, 'a phone refuses a canvas this large and shows nothing');
});

test('a line is drawn as curves that join, and a tap is a dot', () => {
  const calls = [];
  const ctx = new Proxy({}, { get: (_t, k) => (...a) => calls.push([k, ...a]), set: () => true });
  const pts = [[0, 0, 3], [10, 0, 3], [20, 10, 3], [20, 20, 3]];
  for (let n = 2; n <= pts.length; n += 1) drawPiece(ctx, pts, n);
  drawEnd(ctx, pts);
  const joins = calls.filter(([k]) => k === 'moveTo' || k === 'lineTo' || k === 'quadraticCurveTo').map(([k, ...a]) => [k, a.slice(-2)]);
  assert.deepEqual(joins, [['moveTo', [0, 0]], ['lineTo', [5, 0]], ['moveTo', [5, 0]], ['quadraticCurveTo', [15, 5]], ['moveTo', [15, 5]], ['quadraticCurveTo', [20, 15]], ['moveTo', [20, 15]], ['lineTo', [20.1, 20.1]]]);
  calls.length = 0;
  drawEnd(ctx, [[7, 7, 3]]);
  assert.deepEqual(calls.filter(([k]) => k === 'lineTo'), [['lineTo', 7.1, 7.1]]);
});

test('ink is kept with its question until it is text, and a new set starts clean', () => {
  const map = shelf();
  keepInk('qa:1', { w: 404, strokes: [[[1.23456, 2, 3], [4, 5, 3]]] });
  keepInk('qa:2', { w: 404, strokes: [[[1, 2, 3]]] });
  assert.deepEqual(inkDraft('qa:1'), { w: 404, strokes: [[[1.2, 2, 3], [4, 5, 3]]] });
  assert.deepEqual(inkWaiting(['qa:3', 'qa:2', 'qa:1']), ['qa:2', 'qa:1']);
  keepInk('qa:1', { w: 404, strokes: [] });
  assert.equal(inkDraft('qa:1'), null, 'ink that became text is still waiting');
  map.set(INK_KEY, '{"qa:9":{"w":0,"strokes":[[["x"]]]},"qa:8":7}');
  assert.deepEqual(inkWaiting(['qa:9', 'qa:8']), [], 'a broken record opens as ink');
  // A line drawn a moment ago counts at once, before the pause that writes it.
  keepInkSoon('qa:3', { w: 404, strokes: [[[1, 2, 3]]] });
  assert.deepEqual(inkWaiting(['qa:3']), ['qa:3']);
  dropInk();
  assert.equal(map.size, 0);
  put('sessionStorage', { getItem() { throw new Error('refused'); }, setItem() { throw new Error('refused'); }, removeItem() { throw new Error('refused'); } });
  assert.doesNotThrow(() => { keepInk('qa:1', { w: 1, strokes: [[[1, 1, 1]]] }); dropInk(); });
});

const heard = (...list) => list.map(([transcript, isFinal]) => Object.assign([{ transcript }], { isFinal }));
test('a sentence that Android reports three times is written once', () => {
  assert.equal(finished(heard(['สวัสดี', true], ['สวัสดีครับ', true], ['สวัสดีครับผม', true])), 'สวัสดีครับผม');
  assert.equal(finished(heard(['the ear canal', true], [' is blocked', true])), 'the ear canal is blocked');
  assert.equal(finished(heard(['one', true], ['two', true], ['three', true]), 1), 'two three');
  assert.equal(hearing(heard(['one', true], ['tw', false])), 'tw');
  assert.equal(oneAtATime('Mozilla/5.0 (Linux; Android 14) Chrome/143'), true);
  assert.equal(oneAtATime('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), false);
});

class Ear {
  static all = [];
  constructor() { Ear.all.push(this); }
  start() { this.on = true; }
  stop() { this.on = false; this.stopped = true; }
  abort() { this.on = false; this.aborted = true; }
  say(...list) { this.onresult({ results: heard(...list), resultIndex: 0 }); }
}
async function mic(agent, props) {
  Ear.all = [];
  put('window', { webkitSpeechRecognition: Ear });
  put('navigator', { userAgent: agent, onLine: true });
  const Button = (await loadModule('src/components/VoiceInputButton.jsx')).default;
  const inst = mount(Button, props);
  const press = () => { findAll(inst.tree, (n) => n.type === 'button')[0].props.onClick(); inst.flush(); };
  return { inst, press };
}

test('on Android the microphone hears sentence after sentence, each written once', async () => {
  const got = [];
  const { inst, press } = await mic('Linux; Android 14', { onAppend: (t) => got.push(t), onHearing: () => {} });
  press();
  const first = Ear.all[0];
  assert.equal(first.continuous, false);
  first.say(['หูชั้น', true], ['หูชั้นกลาง', true]);
  first.say(['หูชั้น', true], ['หูชั้นกลาง', true], ['หูชั้นกลางอักเสบ', true]);
  first.onend();
  assert.deepEqual(got, ['หูชั้นกลางอักเสบ']);
  assert.equal(Ear.all.length, 2, 'the microphone stopped after one sentence');
  Ear.all[1].onend();
  Ear.all[2].onend();
  inst.flush();
  assert.equal(Ear.all.length, 3, 'a silent microphone starts again for ever');
  assert.match(textOf(inst.tree), /^พูด/);
  inst.unmount();
});

test('leaving the question lets the microphone go, and nothing late is written', async () => {
  const got = [];
  const { inst, press } = await mic('Macintosh', { onAppend: (t) => got.push(t), onHearing: () => {} });
  press();
  const ear = Ear.all[0];
  assert.equal(ear.continuous, true);
  ear.say(['one', true]);
  ear.say(['one', true], ['two', true]);
  inst.unmount();
  assert.equal(ear.aborted, true, 'the microphone stayed on');
  ear.say(['one', true], ['two', true], ['of the next question', true]);
  ear.onend();
  assert.deepEqual(got, ['one', 'two']);
  assert.equal(Ear.all.length, 1);
});

test('a refused reading says what to do, and the ink stays', async () => {
  const answer = async (status, body = {}) => { put('fetch', async () => ({ status, ok: status === 200, json: async () => body })); return readHandwriting('data:image/png;base64,AA'); };
  put('navigator', { onLine: true });
  assert.deepEqual(await answer(200, { text: ' หูชั้นกลาง \n' }), { text: 'หูชั้นกลาง' });
  assert.match((await answer(401)).failed, /เข้าสู่ระบบก่อน/);
  assert.match((await answer(403)).failed, /บัญชีจุฬาฯ/);
  assert.match((await answer(503, { error: 'Daily capacity reached' })).failed, /ครบโควตา/);
  assert.match((await answer(200, { text: '' })).failed, /อ่านไม่ออก/);
  put('navigator', { onLine: false });
  put('fetch', async () => { throw new Error('asked while offline'); });
  assert.match((await readHandwriting('data:image/png;base64,AA')).failed, /ลายมือยังอยู่ครบ/);
});
