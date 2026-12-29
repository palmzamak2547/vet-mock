// The skeleton of the whole dog was one surface in its source and is divided by scripts/atlas-bones. What a wrong
// border would show is measured here: a bone and its fellow of the other side are the same size, a rib reaches its
// vertebra on both sides, and the spine and the ribs stand in their order.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ATLAS_CATALOG } from '../../src/data/atlas-catalog.js';
import { readGlb } from './helpers/read-glb.mjs';

const dog = ATLAS_CATALOG.find((item) => item.id === 'canine-visible-ajou');
const proof = JSON.parse(readFileSync(new URL('../../public/atlas/canine-visible-ajou-provenance.json', import.meta.url), 'utf8'));
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];

/** Area, middle and the two ends across the body (z runs to the animal's left) of every part of a model. */
async function measure(path) {
  const { document, read } = await readGlb(path);
  const sizes = {};
  for (const node of document.nodes) {
    if (node.mesh === undefined) continue;
    const { attributes, indices } = document.meshes[node.mesh].primitives[0];
    const { scale = [1, 1, 1], translation = [0, 0, 0] } = node;
    const points = read(attributes.POSITION).map((p) => p.map((value, axis) => (value * scale[axis] + translation[axis]) / 32767));
    const corners = read(indices).map(([index]) => points[index]);
    let area = 0;
    const middle = [0, 0, 0];
    for (let i = 0; i < corners.length; i += 3) {
      const [a, b, c] = corners.slice(i, i + 3);
      const size = Math.hypot(...cross(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k]))) / 2;
      area += size;
      for (let k = 0; k < 3; k += 1) middle[k] += (size * (a[k] + b[k] + c[k])) / 3;
    }
    const across = corners.map((p) => p[2]);
    sizes[node.name] = {
      area,
      middle: middle.map((sum) => sum / area),
      right: across.reduce((x, y) => Math.min(x, y), Infinity),
      left: across.reduce((x, y) => Math.max(x, y), -Infinity),
    };
  }
  return sizes;
}

const SPINE = ['atlas', 'axis', 'c3', 'c4', 'c5', 'c6', 'c7', ...Array.from({ length: 13 }, (_, i) => `t${i + 1}`), ...Array.from({ length: 7 }, (_, i) => `l${i + 1}`), 'sacrum', 'caudal-vertebrae'];
const bones = dog.parts.filter((part) => part.representation === 'divided-surface');
const paired = bones.filter((bone) => bone.id.startsWith('left-'));

test('every bone has a name of its own in English, Thai and Latin', () => {
  assert.equal(bones.length, 89);
  assert.equal(paired.length, 28);
  for (const { id, latin, pair } of bones) {
    assert.ok(latin, `${id} has no Latin name`);
    if (pair) assert.equal(bones.find((bone) => bone.id === pair)?.pair, id, `${id} and its fellow name each other`);
  }
  assert.equal(new Set(bones.map((bone) => bone.en)).size, bones.length);
  assert.equal(new Set(bones.map((bone) => bone.th)).size, bones.length);
});

for (const profile of ['quick', 'detail']) {
  test(`the borders of the bones lie alike on both sides (${profile})`, async () => {
    const sizes = await measure(proof.profiles[profile].model);
    const spine = sizes.t7.middle[2];
    const uneven = [];
    for (const { id, pair } of paired) {
      const left = sizes[id];
      const right = sizes[pair];
      const ratio = left.area / right.area;
      if (ratio < 1 / 1.3 || ratio > 1.3) uneven.push(`${id} is ${ratio.toFixed(2)} of its fellow`);
      if (!(left.middle[2] > spine && right.middle[2] < spine)) uneven.push(`${id} is on the wrong side`);
      if (!id.startsWith('left-rib-')) continue;
      const middle = sizes[id.replace('left-rib-', 't')].middle[2];
      const [near, far] = [left.right - middle, middle - right.left];
      if (Math.abs(near - far) > 0.015) uneven.push(`${id} stops ${near.toFixed(3)} from the middle of its vertebra, its fellow ${far.toFixed(3)}`);
    }
    assert.deepEqual(uneven, []);
  });

  test(`the vertebrae and the ribs stand in their order from head to tail (${profile})`, async () => {
    const sizes = await measure(proof.profiles[profile].model);
    for (const row of [SPINE, ...['left', 'right'].map((side) => Array.from({ length: 13 }, (_, i) => `${side}-rib-${i + 1}`))]) {
      const places = row.map((id) => sizes[id].middle[0]);
      assert.deepEqual([...places].sort((a, b) => a - b), places, row[0]);
    }
  });
}
