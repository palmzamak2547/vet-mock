// ============================================================
// osce-drill-timeout.test.mjs — an OSCE station ends at the bell
// ============================================================
// OV-critic-5. The drill header once read "⏱ 7:12 / 5:00": the timer ran until
// the student pressed stop and nothing compared it with the station time. A
// real station is graded when time is called, so the clock counts down to the
// bell, the attempt is graded with the ticks made by then, and "หมดเวลา" says so.
//
// The real component is compiled from source and mounted under react-dom.
// Date and setInterval are mocked, so the whole station runs in a moment.
// ============================================================
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';

import { OSCE_CHECKLISTS } from '../../src/data/osce-checklists.js';
import {
  bundleModule, buttonsWithText, click, findAll, installDom, mountElement, reactProps, stubModule,
} from './helpers/mini-dom.mjs';

const ATTEMPTS_KEY = 'vmx-osce-attempts';
const STATION = OSCE_CHECKLISTS[0];
const LIMIT_MS = STATION.minutes * 60_000;

let dom;
let bundle;
let mod;

before(async () => {
  dom = installDom();
  bundle = await bundleModule({
    prefix: 'osce-drill-',
    contents: "export { default as OSCEDrill } from './src/components/OSCEDrill.jsx';",
    plugins: [stubModule(/\.css$/, ''), stubModule(/useModalFocus\.js$/, "import { useRef } from 'react'; export function useModalFocus() { return useRef(null); }")],
  });
  mod = bundle.mod;
});

after(() => {
  bundle?.dispose();
  dom?.restore();
});

const textOf = (node) => node.textContent.replace(/\s+/g, ' ').trim();
const attempts = () => JSON.parse(dom.storage.getItem(ATTEMPTS_KEY) || '{}')[STATION.id] || [];
const checkboxes = (root) => findAll(root, (n) => n.tagName === 'INPUT' && n.getAttribute('type') === 'checkbox');
const stopButton = (root) => buttonsWithText(root, 'จบและให้คะแนน')[0];
const clock = (root) => {
  const timers = findAll(root, (n) => n.getAttribute?.('role') === 'timer');
  assert.ok(timers.length < 2, 'one clock at most');
  return timers.length ? textOf(timers[0]) : null;
};
const tick = (t, ms) => mod.act(async () => { t.mock.timers.tick(ms); });

// Mount the drill, choose the station, start a round with a friend and tick the first and the second step.
async function runningStation(t) {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_700_000_000_000 });
  dom.storage.clear();
  await mountElement(t, mod, dom.document, mod.createElement(mod.OSCEDrill, { onClose() {} }));
  // The dialog hangs on the body, over the page (OverPage.jsx).
  const container = dom.document.body;
  await click(mod, buttonsWithText(container, STATION.title)[0]);
  assert.equal(clock(container), null, 'the clock waits for the student');
  await click(mod, buttonsWithText(container, 'มีเพื่อนตรวจ')[0]);
  const boxes = checkboxes(container);
  assert.equal(boxes.length, STATION.items.length);
  for (const box of boxes.slice(0, 2)) await mod.act(async () => { reactProps(box).onChange({ target: { checked: true } }); });
  return container;
}

const ticked = STATION.items[0].weight + STATION.items[1].weight;
const totalWeight = STATION.items.reduce((s, it) => s + it.weight, 0);
const expectedScore = Math.round((ticked / totalWeight) * 100);

test('before the limit the clock counts down and nothing is graded', async (t) => {
  const container = await runningStation(t);
  await tick(t, 60_000);
  assert.equal(clock(container), `${STATION.minutes - 1}:00`);
  assert.ok(stopButton(container), 'the stop button is still there');
  assert.ok(!textOf(container).includes('หมดเวลา'));
  assert.equal(attempts().length, 0);
});

test('ending the round before the bell grades it with the time it took', async (t) => {
  const container = await runningStation(t);
  await tick(t, 120_000);
  await click(mod, stopButton(container));
  assert.equal(attempts().length, 1);
  assert.equal(attempts()[0].ms, 120_000);
  assert.equal(attempts()[0].score, expectedScore);
  assert.ok(!textOf(container).includes('หมดเวลา'), 'no time-up notice when the student stopped');
  assert.ok(textOf(container).includes('2:00'), 'the result says how long it took');
});

test('at the bell the round is graded with what is done, and the answer sheet takes the place of the ticks', async (t) => {
  const container = await runningStation(t);
  // Three seconds past the bell: the round must not run on.
  await tick(t, LIMIT_MS + 3_000);
  assert.equal(clock(container), null, 'the clock is gone');
  assert.equal(stopButton(container), undefined, 'the stop button is gone');
  assert.ok(textOf(container).includes('หมดเวลา'), 'the time-up notice is shown');
  assert.equal(checkboxes(container).length, 0, 'no ticking after time is called');

  const saved = attempts();
  assert.equal(saved.length, 1, 'graded once');
  assert.equal(saved[0].ms, LIMIT_MS, 'graded at the bell, not at the next tick');
  assert.equal(saved[0].score, expectedScore, 'graded with the steps ticked by then');
  assert.deepEqual(saved[0].missedCriticals, STATION.items.slice(2).filter((it) => it.weight >= 2).map((it) => it.text));

  await tick(t, 60_000);
  assert.equal(attempts().length, 1, 'time moving on changes nothing');
});

test('a stop pressed in the same instant as the bell does not grade twice', async (t) => {
  const container = await runningStation(t);
  const staleStop = reactProps(stopButton(container)).onClick;
  await tick(t, LIMIT_MS + 250);
  assert.equal(attempts().length, 1);
  await mod.act(async () => { staleStop({}); });
  assert.equal(attempts().length, 1, 'the late click was ignored');
  assert.equal(attempts()[0].ms, LIMIT_MS);
});

test('another round after the bell starts clean', async (t) => {
  const container = await runningStation(t);
  await tick(t, LIMIT_MS);
  await click(mod, buttonsWithText(container, 'ทำอีกรอบ')[0]);
  assert.equal(clock(container), `${STATION.minutes}:00`);
  assert.ok(!textOf(container).includes('หมดเวลา'), 'the notice is cleared');
  assert.ok(checkboxes(container).every((b) => !reactProps(b).checked), 'no tick is left from the round before');
  await tick(t, 1_000);
  await click(mod, stopButton(container));
  assert.equal(attempts().length, 2);
  assert.equal(attempts()[1].score, 0);
});

test('alone, each step is opened before it is marked, and the last one ends the round', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_700_000_000_000 });
  dom.storage.clear();
  await mountElement(t, mod, dom.document, mod.createElement(mod.OSCEDrill, { onClose() {} }));
  const container = dom.document.body;
  await click(mod, buttonsWithText(container, STATION.title)[0]);
  await click(mod, buttonsWithText(container, 'ซ้อมคนเดียว')[0]);
  for (const [i, item] of STATION.items.entries()) {
    assert.ok(!textOf(container).includes(item.text), 'a step is not shown before it is opened');
    assert.equal(buttonsWithText(container, 'นึกออก').length, 0);
    await click(mod, buttonsWithText(container, 'เปิดดู')[0]);
    assert.ok(textOf(container).includes(item.text));
    await click(mod, buttonsWithText(container, i ? 'นึกออก' : 'ลืม')[0]);
  }
  assert.equal(attempts().length, 1);
  assert.equal(attempts()[0].score, Math.round(((totalWeight - STATION.items[0].weight) / totalWeight) * 100));
});

test('the drill renders without a React warning', () => {
  assert.deepEqual(dom.consoleErrors, []);
});
