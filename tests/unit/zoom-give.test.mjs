// How a picture gives under the hand, glides on and comes back (src/lib/zoom/view.js), and how a wheel, a trackpad and
// Safari's own pinch are told apart (src/lib/zoom/wheel.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { between, bounds, drift, fitView, giving, limits, nearer, pulled, settleView, toFilm, ungiving, unpulled, zoomAt } from '../../src/lib/zoom/view.js';
import { bindWheel } from '../../src/lib/zoom/wheel.js';

const stage = { width: 390, height: 300 };
const film = { width: 1000, height: 500 };
const near = (a, b, words, by = 0.001) => assert.ok(Math.abs(a - b) < by, `${words}: ${a} is not ${b}`);

test('past its edge a picture follows less and less, and a hand that catches it there takes it up where it is', () => {
  const view = zoomAt(fitView(stage, film), 3, { x: 195, y: 150 }, stage, film);
  const edge = bounds(view.k, stage, film).x.to;
  const by = [40, 120, 400].map((d) => pulled({ ...view, x: edge + d }, stage, film).x - edge);
  assert.ok(by[0] < 40 && by[0] > 15, `40 px gave ${by[0]}`);
  assert.ok(by[1] - by[0] < 80 && by[2] < stage.width, `${by}`);
  for (const d of [-900, -40, 0, 12, 300]) near(unpulled(pulled({ ...view, x: edge + d }, stage, film), stage, film).x, edge + d, 'taken up again', 0.01);
  const inside = { ...view, x: edge - 5 };
  assert.deepEqual(pulled(inside, stage, film), inside);
});

test('pinched past its limits it gives, and rests at them', () => {
  const { least, most } = limits(stage, film);
  const small = giving(least / 3, stage, film);
  assert.ok(small < least && small > least / 2, `${small / least}`);
  assert.ok(giving(most * 3, stage, film) < most * 2);
  for (const k of [least / 3, least, least * 2, most * 3]) near(ungiving(giving(k, stage, film), stage, film), k, 'and back');
  near(settleView({ k: small, x: 0, y: 0 }, stage, film).k, least, 'whole');
});

test('on its way from near to far one spot of the picture stands still', () => {
  const whole = fitView(stage, film), at = { x: 60, y: 200 };
  const close = zoomAt(whole, 3, at, { width: 390, height: 195 }, film);
  const still = toFilm(whole, { x: (close.x - whole.x * (close.k / whole.k)) / (1 - close.k / whole.k), y: 0 }).x;
  const place = (view) => view.x + still * view.k;
  for (const e of [0.2, 0.5, 0.9]) near(place(between(whole, close, e)), place(whole), `at ${e}`);
  near(between(whole, close, 0.5).k, Math.sqrt(whole.k * close.k), 'half way is the middle of the scales, not of the sizes');
});

test('two quick taps bring it near enough to read, and never past what it may be', () => {
  for (const [s, f] of [[stage, film], [{ width: 390, height: 664 }, { width: 1280, height: 720 }], [{ width: 1133, height: 600 }, { width: 300, height: 1400 }]]) {
    const { least, most } = limits(s, f), k = nearer(s, f);
    assert.ok(k >= least * 2.6 - 1e-9 && k <= Math.min(least * 4, most) + 1e-9, `${k / least}`);
  }
});

const run = (from, side, dt = 16, steps = 400) => { const seen = [from]; for (let i = 0; i < steps; i++) seen.push(drift(seen[seen.length - 1], side, dt)); return seen; };
test('thrown, it glides on ever slower; past an edge it comes back and does not swing', () => {
  const free = run({ at: 0, v: 1 }, { from: -1e6, to: 1e6 });
  near(free[free.length - 1].at, 325, 'as far as a page that is thrown', 1);
  // The same whatever the screen's rate is.
  near(run({ at: 0, v: 1 }, { from: -1e6, to: 1e6 }, 8, 100)[100].at, free[50].at, '120 a second or 60', 0.01);
  const back = run({ at: -5, v: 2 }, { from: -500, to: 0 });
  const most = Math.max(...back.map(({ at }) => at));
  assert.ok(most > 10 && most < 120, `it went ${most} px past the edge`);
  near(back[back.length - 1].at, 0, 'the edge', 0.5);
  assert.ok(back.slice(back.findIndex(({ at }) => at === most)).every(({ at }) => at > -0.5), 'not to the other side');
});

/** A surface that counts what it is asked. */
function surface({ near: isNear = true, squeeze } = {}) {
  const on = {}, asked = [];
  let t = 0;
  const el = { clientHeight: 600, addEventListener: (type, fn, { passive }) => { assert.equal(passive, false); on[type] = fn; }, removeEventListener: (type) => { delete on[type]; } };
  const off = bindWheel(el, { near: () => isNear, size: (by, _, notch) => asked.push([notch ? 'notch' : 'size', by]), move: (dx, dy) => asked.push(['move', dx, dy]), squeeze }, { performance: { now: () => t } });
  const say = (type, how, after = 16) => { t += after; let refused = false; on[type]({ type, deltaX: 0, deltaY: 0, deltaMode: 0, ...how, preventDefault: () => { refused = true; } }); assert.ok(refused, 'the page must not take it'); };
  return { asked, say, off, on };
}

test('a mouse wheel sizes, two fingers on a trackpad move, and their pinch sizes', () => {
  const { asked, say } = surface();
  say('wheel', { deltaY: -120 }, 500);
  assert.equal(asked[0][0], 'notch');
  assert.ok(asked[0][1] > 1.2 && asked[0][1] < 1.4);
  say('wheel', { deltaY: -3, deltaMode: 1 }, 500); // Firefox counts in lines
  assert.equal(asked[1][0], 'notch');
  assert.ok(asked[1][1] > 1.2 && asked[1][1] < 1.4);
  say('wheel', { deltaX: 4, deltaY: 1 }, 500);
  for (let i = 0; i < 3; i++) say('wheel', { deltaX: 2, deltaY: 70 }); // quicker now, and still the same stroke
  assert.deepEqual(asked.slice(2), [['move', 4, 1], ['move', 2, 70], ['move', 2, 70], ['move', 2, 70]]);
  say('wheel', { deltaY: 6, ctrlKey: true });
  assert.equal(asked[6][0], 'size');
  assert.ok(asked[6][1] < 1 && asked[6][1] > 0.9);
});

test('there is nothing to move in a whole picture: small steps size it', () => {
  const { asked, say } = surface({ near: false });
  say('wheel', { deltaY: -8 }, 500);
  assert.equal(asked[0][0], 'size');
});

test('Safari counts a trackpad pinch from its start, and each step is told as what it adds', () => {
  const { asked, say, off, on } = surface();
  for (const [type, scale] of [['gesturestart', 1], ['gesturechange', 1.5], ['gesturechange', 3], ['gestureend', 3], ['gesturestart', 1], ['gesturechange', 0.5]]) say(type, { scale });
  assert.deepEqual(asked, [['size', 1.5], ['size', 2], ['size', 0.5]]);
  off();
  assert.deepEqual(Object.keys(on), []);
});
