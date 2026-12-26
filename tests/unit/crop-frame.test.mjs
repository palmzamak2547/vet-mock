// The arithmetic behind the round frame a profile picture is placed in (src/lib/crop-frame.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ZOOM, WHOLE, fillScale, framed, pinched, room, settle, underFinger, zoomAt } from '../../src/lib/crop-frame.js';

const WIDE = { width: 1600, height: 1200 };
const SIDE = 300;
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, message || `${a} is not ${b}`);

test('untouched, the frame holds the middle square of the picture, whole on its short side', () => {
  assert.deepEqual(framed(WIDE, SIDE, WHOLE), { x: 200, y: 0, size: 1200 });
  assert.deepEqual(framed({ width: 700, height: 2100 }, SIDE, WHOLE), { x: 0, y: 700, size: 700 });
  assert.equal(fillScale(WIDE, SIDE), 0.25);
});

test('wherever it is dragged and however it is zoomed, what is sent lies inside the picture', () => {
  for (const zoom of [0.2, 1, 1.7, 3.99, 9]) {
    for (const [x, y] of [[0, 0], [5000, -5000], [-37, 12], [80, 400]]) {
      const cut = framed(WIDE, SIDE, { zoom, x, y });
      assert.ok(cut.x >= -1e-9 && cut.y >= -1e-9, `starts inside at ${zoom} ${x} ${y}`);
      assert.ok(cut.x + cut.size <= WIDE.width + 1e-6 && cut.y + cut.size <= WIDE.height + 1e-6, `ends inside at ${zoom} ${x} ${y}`);
      assert.ok(cut.size >= WIDE.height / MAX_ZOOM - 1e-6 && cut.size <= WIDE.height);
    }
  }
});

test('dragged to the right, the left part of the picture is in the frame', () => {
  assert.equal(framed(WIDE, SIDE, { zoom: 1, x: 50, y: 0 }).x, 0);
  assert.equal(framed(WIDE, SIDE, { zoom: 1, x: -50, y: 0 }).x, 400);
  assert.deepEqual(room(WIDE, SIDE, 1), { x: 50, y: 0 });
});

test('past an edge the picture follows the finger less, and settles where it ends', () => {
  const held = underFinger(WIDE, SIDE, { zoom: 1, x: 140, y: -30 });
  assert.deepEqual(held, { zoom: 1, x: 80, y: -10 });
  assert.deepEqual(settle(WIDE, SIDE, held), { zoom: 1, x: 50, y: 0 });
  assert.equal(settle(WIDE, SIDE, { zoom: 0.4, x: 0, y: 0 }).zoom, 1);
});

test('zooming keeps the point under the finger where it is', () => {
  const at = { x: 60, y: -40 };
  const before = { zoom: 1.2, x: 10, y: 5 };
  const after = zoomAt(before, 2.4, at);
  // The same point of the picture, measured from its centre, is under the finger before and after.
  near((at.x - before.x) / before.zoom, (at.x - after.x) / after.zoom);
  near((at.y - before.y) / before.zoom, (at.y - after.y) / after.zoom);
});

test('two fingers: spread to twice the distance is twice the size, and moving both moves the picture', () => {
  const spread = pinched(WHOLE, [{ x: -20, y: 0 }, { x: 20, y: 0 }], [{ x: -40, y: 0 }, { x: 40, y: 0 }]);
  assert.deepEqual(spread, { zoom: 2, x: 0, y: 0 });
  const moved = pinched(WHOLE, [{ x: -20, y: 0 }, { x: 20, y: 0 }], [{ x: 10, y: 8 }, { x: 50, y: 8 }]);
  assert.deepEqual(moved, { zoom: 1, x: 30, y: 8 });
});
