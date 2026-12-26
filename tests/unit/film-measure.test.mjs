// What a student measures on a DICOM film (src/lib/film/measure.js): the sums, and how taps become marks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VHS_NORMAL, addPoint, angleAt, animalOf, isWhole, lengthWords, markOf, movePoint, norbergClass, norbergOf, pointNear, vhsOf } from '../../src/lib/film/measure.js';

const near = (a, b, words) => assert.ok(Math.abs(a - b) < 0.01, `${words}: ${a} is not ${b}`);
/** A place `long` away from `from`, at `degrees` up from the line to the right. */
const out = (from, degrees, long) => ({ x: from.x + Math.cos((degrees * Math.PI) / 180) * long, y: from.y - Math.sin((degrees * Math.PI) / 180) * long });

test('an angle is the one between the two lines, whichever way they are drawn', () => {
  const corner = { x: 100, y: 100 };
  near(angleAt(corner, out(corner, 0, 50), out(corner, 105, 80)), 105, '105');
  near(angleAt(corner, out(corner, 105, 80), out(corner, 0, 50)), 105, 'the other way');
  near(angleAt(corner, out(corner, 0, 50), out(corner, 180, 9)), 180, 'straight');
  assert.equal(angleAt(corner, corner, out(corner, 0, 50)), 0, 'two points on one spot are no angle, and no NaN');
});

test('Norberg: each hip is measured from the line between the heads to its own rim', () => {
  // On a VD film the animal's left stands on the right of the picture.
  const left = { x: 300, y: 200 };
  const right = { x: 100, y: 200 };
  const rimLeft = out(left, 180 - 104, 60);
  const rimRight = out(right, 97, 60);
  const one = norbergOf([left, right, rimLeft, rimRight]);
  near(one.left, 104, 'left');
  near(one.right, 97, 'right');
  // Rims marked in the other order still belong to the head they lie at.
  const two = norbergOf([left, right, rimRight, rimLeft]);
  near(two.left, 104, 'left, rims swapped');
  near(two.right, 97, 'right, rims swapped');
});

test('the name kept with a Norberg result goes by the worse hip, as it always was', () => {
  assert.equal(norbergClass({ left: 110, right: 105 }), 'Normal');
  assert.equal(norbergClass({ left: 110, right: 104.9 }), 'Borderline');
  assert.equal(norbergClass({ left: 99.9, right: 120 }), 'Dysplastic');
});

test('VHS: both axes in vertebrae, over a ruler of one or of several', () => {
  const points = [{ x: 0, y: 0 }, { x: 0, y: 110 }, { x: -40, y: 50 }, { x: 45, y: 50 }, { x: 0, y: -50 }, { x: 20, y: -50 }];
  const one = vhsOf(points);
  near(one.long, 5.5, 'long');
  near(one.short, 4.25, 'short');
  near(one.vhs, 9.75, 'sum');
  near(one.lean, 90, 'square');
  const five = [...points.slice(0, 5), { x: 100, y: -50 }];
  near(vhsOf(five, 5).vhs, 9.75, 'a ruler over five vertebrae');
  near(vhsOf([...points.slice(0, 2), { x: -40, y: 90 }, { x: 45, y: 20 }, ...points.slice(4)]).lean, 50.53, 'a leaning axis is told');
  assert.equal(vhsOf([...points.slice(0, 4), points[4], points[4]]), null, 'a ruler of no length measures nothing');
});

test('the normal ranges are the two published ones', () => {
  assert.deepEqual([VHS_NORMAL.dog.mean, VHS_NORMAL.dog.sd, VHS_NORMAL.dog.source.year], [9.7, 0.5, 1995]);
  assert.deepEqual([VHS_NORMAL.cat.mean, VHS_NORMAL.cat.sd, VHS_NORMAL.cat.source.year], [7.5, 0.3, 2000]);
});

test('the animal is read from the file or the case, and never guessed', () => {
  assert.equal(animalOf('CANINE'), 'dog');
  assert.equal(animalOf('', 'Felis catus'), 'cat');
  assert.equal(animalOf(null, 'แมว DSH'), 'cat');
  assert.equal(animalOf('EQUINE'), null);
  assert.equal(animalOf(undefined, ''), null);
  assert.equal(animalOf('cattle'), null, 'cattle are not cats');
});

test('a length reads in mm, in cm from 1 cm on, and in pixels when the file gives no size', () => {
  assert.deepEqual(lengthWords(40, 0.15), { value: '6.0', unit: 'mm' });
  assert.deepEqual(lengthWords(400, 0.15), { value: '6.0', unit: 'cm' });
  assert.deepEqual(lengthWords(1234.4, null), { value: '1,234', unit: 'px' });
});

test('taps fill one mark, a kind that may stand once stays at one, and the others begin a new one', () => {
  let marks = [];
  for (let i = 0; i < 4; i += 1) marks = addPoint(marks, 'norberg', { x: i, y: 0 });
  assert.equal(marks.length, 1);
  assert.equal(isWhole(marks[0]), true);
  assert.equal(addPoint(marks, 'norberg', { x: 9, y: 9 }), marks, 'a fifth tap changes nothing');
  for (let i = 0; i < 3; i += 1) marks = addPoint(marks, 'length', { x: i, y: 5 });
  assert.deepEqual(marks.map((m) => [m.kind, m.points.length]), [['norberg', 4], ['length', 2], ['length', 1]]);
  assert.equal(markOf(marks, 'length'), marks[2], 'the open one is the one in hand');
  assert.equal(markOf(marks, 'vhs'), null);
  assert.equal(isWhole(markOf(marks, 'vhs')), false);
});

test('a finger takes the nearest point of the tool in hand, and moves that one only', () => {
  const marks = [{ kind: 'length', points: [{ x: 0, y: 0 }, { x: 50, y: 0 }] }, { kind: 'angle', points: [{ x: 45, y: 0 }] }];
  assert.deepEqual(pointNear(marks, { x: 46, y: 1 }, 20), { mark: 1, point: 0 });
  assert.deepEqual(pointNear(marks, { x: 46, y: 1 }, 20, 'length'), { mark: 0, point: 1 });
  assert.equal(pointNear(marks, { x: 25, y: 0 }, 5), null);
  const moved = movePoint(marks, { mark: 0, point: 1 }, { x: 60, y: 4 });
  assert.deepEqual(moved[0].points, [{ x: 0, y: 0 }, { x: 60, y: 4 }]);
  assert.equal(moved[1], marks[1]);
  assert.deepEqual(marks[0].points[1], { x: 50, y: 0 }, 'what stood before is kept for undo');
});
