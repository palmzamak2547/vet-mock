// The line the pages of a document wait in to be drawn (src/lib/reader/raster-queue.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRasterQueue, rasterDensity, RASTER_FAR_PX, RASTER_MAX_PX } from '../../src/lib/reader/raster-queue.js';

const settle = () => new Promise((r) => { setTimeout(r, 4); });

/** A page that is drawn in steps: each `step()` asks the queue whether it may go on. */
function page(name, distance, log) {
  const p = { name, distance, done: false, steps: 0 };
  p.job = {
    rank: () => p.distance,
    run: (gate) => new Promise((ok) => {
      log.push(name);
      p.step = () => gate(() => { p.steps += 1; });
      p.finish = () => { p.done = true; ok(); };
    }),
  };
  return p;
}

test('the page in view is drawn first, then the nearest, two at a time', async () => {
  const q = createRasterQueue({ breath: 0 });
  const log = [];
  const far = page('far', 900, log); const next = page('next', 200, log); const seen = page('seen', 0, log); const last = page('last', 1500, log);
  for (const p of [far, next, seen, last]) q.add(p.job);
  await settle();
  assert.deepEqual(log, ['seen', 'next']);
  seen.finish(); await settle();
  assert.deepEqual(log, ['seen', 'next', 'far']);
  next.finish(); await settle();
  assert.deepEqual(log, ['seen', 'next', 'far', 'last']);
});

test('a page that comes into view does not wait behind two that are not', async () => {
  const q = createRasterQueue({ breath: 0 });
  const log = [];
  for (const [n, d] of [['a', 400], ['b', 800], ['c', 900]]) q.add(page(n, d, log).job);
  await settle();
  assert.deepEqual(log, ['a', 'b']);
  q.add(page('seen', 0, log).job); await settle();
  assert.deepEqual(log, ['a', 'b', 'seen']);
});

test('while a hand is on the page nothing starts, and a page being drawn stops where it is', async () => {
  const q = createRasterQueue({ breath: 0 });
  const log = [];
  const a = page('a', 0, log);
  q.add(a.job); await settle();
  a.step(); assert.equal(a.steps, 1);
  q.hold(true, 'hand');
  a.step(); assert.equal(a.steps, 1, 'the page went on being drawn under the hand');
  q.add(page('b', 0, log).job); await settle();
  assert.deepEqual(log, ['a']);
  // The pen asked for quiet as well: one of them letting go is not enough.
  q.hold(true, 'ink'); q.hold(false, 'hand'); await settle();
  assert.equal(a.steps, 1);
  q.hold(false, 'ink'); await settle();
  assert.equal(a.steps, 2, 'the page was never finished');
  assert.deepEqual(log, ['a', 'b']);
});

test('a page withdrawn while it stands still does not keep its place in the line', async () => {
  const q = createRasterQueue({ breath: 0 });
  const log = [];
  const jobs = ['a', 'b', 'c'].map((n, i) => page(n, i, log));
  const withdraw = jobs.map((p) => q.add(p.job));
  await settle();
  q.hold(true); jobs[0].step();
  withdraw[0](); withdraw[2]();
  assert.equal(jobs[0].steps, 1, 'the withdrawn page was not let go to see that it is over');
  jobs[0].finish(); q.hold(false); await settle();
  assert.deepEqual(log, ['a', 'b'], 'a page that is gone was drawn');
  assert.equal(q.size, 1);
});

test('a page that fails to draw does not stop the line', async () => {
  const q = createRasterQueue({ breath: 0 });
  const log = [];
  for (let i = 0; i < 3; i++) q.add({ rank: () => i, run: async () => { log.push(i); throw new Error('no'); } });
  await settle(); await settle();
  assert.deepEqual(log, [0, 1, 2]);
  assert.equal(q.size, 0);
});

test('one canvas never asks for more pixels than a phone gives it', () => {
  // iPhone at the whole width: every pixel of the screen.
  assert.equal(rasterDensity(366, 206, { ratio: 3 }), 3);
  // An A4 page on an iPad at 5x would be 49 million pixels, and iOS draws none of it past 16.7 million.
  for (const seen of [true, false]) {
    for (const zoom of [1, 2, 3, 4, 5]) {
      const [w, h] = [1000 * zoom, 1414 * zoom];
      const d = rasterDensity(w, h, { ratio: 2, seen });
      assert.ok(w * d * h * d <= (seen ? RASTER_MAX_PX : RASTER_FAR_PX) * 1.01, `${zoom}x: ${(w * d * h * d / 1e6).toFixed(1)} million pixels`);
    }
  }
  assert.ok(RASTER_MAX_PX < 16.7e6);
  assert.equal(rasterDensity(800, 450, { ratio: 1 }), 1);
});
