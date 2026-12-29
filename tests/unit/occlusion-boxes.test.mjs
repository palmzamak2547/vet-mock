// What a finger takes hold of on a picture with covered names, and the deck to try on the empty page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { boxAt, boxBetween, grabAt, isBox, movedBox, stretchedBox } from '../../src/lib/occlusion-boxes.js';
import { OCCLUSION_SAMPLE } from '../../src/data/occlusion-sample.js';
import { PLATES } from '../../src/data/name-plates.generated.js';

const px = { w: 400, h: 300 };
const near = (box, want) => { for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(box[k] - want[k]) < 1e-9, `${k}: ${box[k]}, not ${want[k]}`); };
const A = { id: 'a', x: 0.1, y: 0.1, w: 0.4, h: 0.2, answer: 'aorta' };
const LOW = { id: 'low', x: 0.6, y: 0.6, w: 0.2, h: 0.04, answer: 'liver' }; // 80 x 12 px, the height of a label

test('a box is laid between two places in any direction and stays on the picture', () => {
  near(boxBetween({ x: 0.5, y: 0.6 }, { x: 0.2, y: 0.3 }), { x: 0.2, y: 0.3, w: 0.3, h: 0.3 });
  near(boxBetween({ x: 0.9, y: 0.9 }, { x: 1.4, y: -0.2 }), { x: 0.9, y: 0, w: 0.1, h: 0.9 });
  assert.equal(isBox({ w: 0.01, h: 0.5 }, px), false, 'a stroke 4 px wide was a tap');
  assert.equal(isBox(LOW, px), true, 'a label 12 px high is a box');
});

test('a moved box keeps its size at the edge, and its words', () => {
  const at = movedBox(A, { x: 0.9, y: -0.9 });
  near(at, { x: 0.6, y: 0, w: 0.4, h: 0.2 });
  assert.equal(at.answer, 'aorta');
});

test('a corner pulled across the box turns it over, and the corner opposite stays', () => {
  near(stretchedBox(A, 'se', { x: 0.1, y: 0.1 }), { x: 0.1, y: 0.1, w: 0.5, h: 0.3 });
  near(stretchedBox(A, 'nw', { x: 0.1, y: 0.05 }), { x: 0.2, y: 0.15, w: 0.3, h: 0.15 });
  near(stretchedBox(A, 'ne', { x: -0.5, y: 0 }), { x: 0, y: 0.1, w: 0.1, h: 0.2 });
});

test('a finger takes a corner of the chosen box, else a box, else the bare picture', () => {
  const boxes = [A, LOW];
  assert.deepEqual(grabAt(boxes, 'a', { x: 0.52, y: 0.33 }, px, true), { box: A, corner: 'se' }, '8 px beside the corner');
  assert.deepEqual(grabAt(boxes, null, { x: 0.12, y: 0.12 }, px, true), { box: A }, 'a box that is not chosen has no corners');
  assert.equal(grabAt(boxes, 'a', { x: 0.52, y: 0.5 }, px, true), null);
  assert.equal(grabAt(boxes, null, { x: 0.52, y: 0.33 }, px, true), null, 'beside a box that is not chosen a new one starts');
});

test('a box as low as a label can still be moved by its middle', () => {
  assert.deepEqual(grabAt([LOW], 'low', { x: 0.7, y: 0.62 }, px, true), { box: LOW });
  assert.equal(grabAt([LOW], 'low', { x: 0.82, y: 0.66 }, px, true).corner, 'se');
});

test('a tap means the nearest box within a fingertip, and the upper one where two overlap', () => {
  const over = { id: 'over', x: 0.3, y: 0.15, w: 0.3, h: 0.1 };
  assert.equal(boxAt([A, over], { x: 0.4, y: 0.2 }, px, 24).id, 'over');
  assert.equal(boxAt([A, LOW], { x: 0.7, y: 0.69 }, px, 24).id, 'low', '15 px under a low label');
  assert.equal(boxAt([A, LOW], { x: 0.7, y: 0.9 }, px, 24), null);
  assert.equal(boxAt([A, LOW], { x: 0.7, y: 0.69 }, px), null, 'without the slop only a hit counts');
});

test('the deck to try covers the bones it names', () => {
  const plate = PLATES.find((p) => p.id === OCCLUSION_SAMPLE.plate);
  assert.equal(plate.src, OCCLUSION_SAMPLE.src, 'the plate was drawn again: take its new file');
  assert.ok(existsSync(new URL(`../../public${plate.src}`, import.meta.url)));
  assert.equal(plate.height, OCCLUSION_SAMPLE.height);
  assert.ok(plate.credit.includes('Heiko Stark') && plate.license === 'MIT' && OCCLUSION_SAMPLE.credit.includes('Heiko Stark'));
  for (const box of OCCLUSION_SAMPLE.boxes) {
    const part = plate.parts.find((p) => p.id === box.id);
    assert.ok(part, `${box.id} is no longer on the plate`);
    assert.deepEqual([box.th, box.en], [part.th, part.en]);
    const n = part.path.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
    const { width, height } = OCCLUSION_SAMPLE;
    const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    assert.ok(mid[0] > box.x * width && mid[0] < (box.x + box.w) * width && mid[1] > box.y * height && mid[1] < (box.y + box.h) * height, `${box.id}: the box is not over the bone`);
    const seen = xs.filter((x, i) => x < box.x * width || x > (box.x + box.w) * width || ys[i] < box.y * height || ys[i] > (box.y + box.h) * height).length / xs.length;
    assert.ok(seen < 0.2, `${box.id}: ${Math.round(seen * 100)}% of its outline shows beside the box`);
  }
});
