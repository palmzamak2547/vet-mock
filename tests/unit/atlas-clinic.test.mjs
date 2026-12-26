import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { ATLAS_CATALOG } from '../../src/data/atlas-catalog.js';
import { ATLAS_LABELS } from '../../src/data/atlas-labels.generated.js';
import { atlasCut } from '../../src/lib/atlas-workspace.js';

// Named directions stand only on the two feline sculpts, whose foot of the screen has no slider of layers.
const withClinic = ATLAS_CATALOG.filter((specimen) => specimen.clinicViews?.length);

test('clinic presets exist only on the pose-verified feline specimens', () => {
  assert.deepEqual(
    withClinic.map((specimen) => specimen.id).sort(),
    ['feline-ecorche-westerly', 'feline-skeleton-westerly'],
  );
});

for (const specimen of withClinic) {
  test(`${specimen.id} presets have usable, unique camera directions`, () => {
    const ids = specimen.clinicViews.map((preset) => preset.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const preset of specimen.clinicViews) {
      assert.ok(preset.label, 'every preset needs a Thai label');
      assert.ok(preset.direction?.length === 3);
      assert.ok(preset.direction.every((value) => Number.isFinite(value)));
      const length = Math.hypot(...preset.direction);
      assert.ok(length > 0.01 && Number.isFinite(length));
    }
  });
}

/** The points of each part of a specimen as the page stands it, read from the published file. */
function standingPoints(specimen) {
  const bytes = readFileSync(new URL(`../../public${specimen.profiles.quick.model}`, import.meta.url));
  const length = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + length).toString());
  const data = bytes.subarray(20 + length + 8);
  const turn = new T.Euler(...(specimen.turn || [0, 0, 0]).map(T.MathUtils.degToRad));
  const parts = new Map();
  for (const node of gltf.nodes) {
    if (node.mesh === undefined) continue;
    const accessor = gltf.accessors[gltf.meshes[node.mesh].primitives[0].attributes.POSITION];
    assert.equal(accessor.componentType, 5122, '16-bit positions');
    const view = gltf.bufferViews[accessor.bufferView];
    const step = view.byteStride || 6, start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
    const points = [];
    for (let i = 0; i < accessor.count; i += 1) {
      const at = start + i * step;
      points.push(new T.Vector3(data.readInt16LE(at), data.readInt16LE(at + 2), data.readInt16LE(at + 4)).divideScalar(32767).applyEuler(turn));
    }
    parts.set(node.name, points);
  }
  return parts;
}
const range = (points, axis) => points.reduce(([low, high], point) => [Math.min(low, point[axis]), Math.max(high, point[axis])], [Infinity, -Infinity]);
const size = (points, axis) => { const [low, high] = range(points, axis); return high - low; };
const middle = (points, axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length;

const standing = ATLAS_CATALOG.filter((specimen) => specimen.standing);

test('the whole animals stand, and every specimen with named directions is one of them', () => {
  assert.deepEqual(standing.map((specimen) => specimen.id), [
    'canine-visible-ajou', 'canine-abdomen-pixelbeaker', 'canine-musculoskeletal-stark', 'feline-skeleton-westerly', 'feline-ecorche-westerly',
  ]);
  for (const specimen of withClinic) assert.ok(specimen.standing, specimen.id);
});

for (const specimen of withClinic) test(`${specimen.id}: each named direction shows that end of the cat`, () => {
  const [points] = standingPoints(specimen).values();
  assert.ok(size(points, 'x') > size(points, 'y') && size(points, 'y') > size(points, 'z') * 2, 'long from head to tail, tall, and narrow');
  const [low, high] = range(points, 'x');
  const slice = (from, to) => points.filter((point) => point.x >= from && point.x <= to);
  const tenth = (high - low) / 10;
  // The head is as wide as a skull; the tail tapers to a few millimetres.
  assert.ok(size(slice(low, low + tenth), 'z') > 3 * size(slice(high - tenth, high), 'z'), 'the head is at -x, the tail at +x');
  // Feet are four small patches: seen from below the body is widest above them.
  const [foot, back] = range(points, 'y');
  const nearFoot = points.filter((point) => point.y < foot + (back - foot) * 0.04);
  assert.ok(size(nearFoot, 'x') > size(points, 'x') * 0.3, 'it stands on its front and hind feet, so its back is up');
  const eye = Object.fromEntries(specimen.clinicViews.map((preset) => [preset.id, preset.direction]));
  const faces = (id, axis, sign) => {
    const largest = [0, 1, 2].reduce((best, i) => (Math.abs(eye[id][i]) > Math.abs(eye[id][best]) ? i : best), 0);
    assert.equal('xyz'[largest], axis, id);
    assert.equal(Math.sign(eye[id][largest]), sign, id);
  };
  faces('head', 'x', -1); faces('tail', 'x', 1); faces('top', 'y', 1); faces('right', 'z', -1); faces('left', 'z', 1);
});

test('the dogs stand the same way: head at -x, back up, the right side at -z', () => {
  const at = Object.fromEntries(ATLAS_LABELS['canine-visible-ajou'].labels.map((label) => [label.partId, label.display]));
  assert.ok(at.eyeball[0] < at.cerebellum[0] && at.cerebellum[0] < at.rectum[0], 'eye, brain, rectum from the head to the tail');
  assert.ok(at['right-kidney'][2] < at['left-kidney'][2] && at['right-lung'][2] < at['left-lung'][2]);
  const abdomen = standingPoints(ATLAS_CATALOG.find((item) => item.id === 'canine-abdomen-pixelbeaker'));
  assert.ok(middle(abdomen.get('lungs'), 'x') < middle(abdomen.get('intestines'), 'x'), 'lungs before the gut');
  const vessels = middle(abdomen.get('vascular'), 'y');
  assert.ok(vessels > middle(abdomen.get('intestines'), 'y'), 'the great vessels run under the spine, above the gut');
});

test('a section goes through the animal from the side it is named for, and half of it is the middle', () => {
  const box = { min: { x: -1, y: -0.4, z: -0.2 }, max: { x: 1, y: 0.6, z: 0.2 } };
  const keeps = (axis, side, percent, x, y, z) => {
    const { normal, constant } = atlasCut(box, axis, side, percent);
    return normal[0] * x + normal[1] * y + normal[2] * z + constant >= 0;
  };
  // Left to right, the side the page opens on (-z) goes first, so the inside comes to the eye.
  assert.equal(keeps('z', 1, 10, 0, 0, -0.19), false);
  assert.equal(keeps('z', 1, 10, 0, 0, 0.19), true);
  assert.equal(keeps('z', 1, 49, 0, 0, 0), true);
  assert.equal(keeps('z', 1, 51, 0, 0, 0), false);
  assert.equal(keeps('z', -1, 10, 0, 0, 0.19), false);
  assert.equal(keeps('x', 1, 10, -0.95, 0, 0), false);
  assert.equal(keeps('y', 1, 10, 0, 0.55, 0), false);
  // At the end of the slider something is still left to look at, whatever the shape of the animal.
  for (const axis of ['x', 'y', 'z']) for (const side of [1, -1]) {
    const corners = [box.min, box.max].flatMap((a) => [box.min, box.max].flatMap((b) => [box.min, box.max].map((c) => [a.x, b.y, c.z])));
    assert.ok(corners.some((corner) => keeps(axis, side, 90, ...corner)), `${axis} ${side}`);
  }
});
