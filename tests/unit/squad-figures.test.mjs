// ============================================================
// The ten 3D figures: their files, their moves, and the parts of the viewer that need no GPU
// ============================================================
// The figures are made by scripts/squad/make.mjs and moved by src/lib/squad. What these pin:
//
// - Every file opens where the page's CSP keeps WebAssembly out, has the joints the moves turn, is drawn in one call,
//   and says how tall and wide the figure is (the camera is placed by that).
// - A move starts from the rest pose (a still frame under reduced motion is the pose at time 0), never jumps from one
//   frame to the next, and has let go of the figure when it ends.
// - The picture gives up sharpness only where that makes it move better.
// - The paper poppers come down again and are then gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

// Taken away before the decoder is loaded: with it here, a decoder that needs it would pass.
delete globalThis.WebAssembly;
globalThis.self ??= globalThis;
const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('../../src/lib/squad/meshopt.js');
const { SQUAD_MODELS } = await import('../../src/data/squad-models.generated.js');
const { NATURE, LENGTH, movesOf, poseAt } = await import('../../src/lib/squad/moves.js');
const { createRig } = await import('../../src/lib/squad/rig.js');
const { SHARPEST, createPace } = await import('../../src/lib/squad/pace.js');
const { CONFETTI_S, createConfetti } = await import('../../src/lib/squad/confetti.js');

const IDS = Object.keys(NATURE);
const MOVES = ['wave', 'celebrate', 'trick'];
const JOINTS = ['Root', 'Body', 'Head', 'ArmL', 'ArmR', 'LegL', 'LegR', 'EyeL', 'EyeR', 'JoyL', 'JoyR'];
const open = (id) => {
  const file = readFileSync(new URL(`../../public${SQUAD_MODELS[id]}`, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
};

for (const id of IDS) {
  test(`${id}: the file opens without WebAssembly, in one piece, with its joints and its size`, async () => {
    const { scene } = await open(id);
    const meshes = [], names = new Set();
    scene.traverse((o) => { names.add(o.name); if (o.isMesh) meshes.push(o); });
    assert.equal(meshes.length, 1, 'one mesh, so one drawing call');
    assert.ok(meshes[0].isSkinnedMesh && !Array.isArray(meshes[0].material));
    for (const joint of JOINTS) assert.ok(names.has(joint), `${joint} is there to be moved`);
    const triangles = meshes[0].geometry.index.count / 3;
    assert.ok(triangles > 15000 && triangles < 36000, `${triangles} triangles`);
    for (const a of ['_base', '_paint', '_finish']) assert.ok(meshes[0].geometry.attributes[a], `${a} holds the colours the material reads`);

    const { top, reach } = scene.userData;
    assert.ok(top > 0.7 && top < 1.3 && reach > 0.2 && reach < 0.6, `top ${top}, reach ${reach}`);
    // The figure's own points, as they stand: nothing of it is higher than it says.
    scene.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    let high = -Infinity, low = Infinity;
    for (let i = 0; i < meshes[0].geometry.attributes.position.count; i += 3) { meshes[0].getVertexPosition(i, v).applyMatrix4(meshes[0].matrixWorld); high = Math.max(high, v.y); low = Math.min(low, v.y); }
    assert.ok(Math.abs(high - top) < 0.03, `the highest point is ${high.toFixed(3)}, the file says ${top}`);
    assert.ok(Math.abs(low + 0.06) < 0.01, `it stands on its stand, whose underside is at ${low.toFixed(3)}`);

    // Every pose lands on real joints, and nothing turns into NaN on the way.
    const rig = createRig(scene);
    for (const move of ['idle', ...MOVES]) for (let t = 0; t < 5; t += 0.21) { rig.tick(Math.sin(t), 0.21, true); rig.applyPose(poseAt(id, move, t)); }
    scene.traverse((o) => { if (o.isBone) assert.ok([...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite), `${o.name} is somewhere`); });
  });
}

test('a move starts at rest, never jumps, and has let go when it ends', () => {
  for (const id of IDS) {
    const rest = poseAt(id, 'idle', 0);
    for (const move of MOVES) {
      const { duration } = movesOf(id)[move];
      assert.ok(duration >= 2 && duration <= 5, `${id} ${move}: ${duration} s`);
      const start = poseAt(id, move, 0);
      for (const k of Object.keys(rest)) assert.ok(Math.abs(start[k] - rest[k]) < 1e-3, `${id} ${move}: ${k} is ${start[k]} at time 0`);
      let last = start;
      for (let t = 1 / 60; t <= duration; t += 1 / 60) {
        const pose = poseAt(id, move, t);
        for (const k of Object.keys(pose)) {
          assert.ok(Number.isFinite(pose[k]), `${id} ${move}: ${k} at ${t.toFixed(2)} s`);
          assert.ok(Math.abs(pose[k] - last[k]) < 0.45, `${id} ${move}: ${k} jumps by ${(pose[k] - last[k]).toFixed(2)} at ${t.toFixed(2)} s`);
        }
        last = pose;
      }
      // What is left at the end is the breathing alone.
      const breathing = poseAt(id, 'idle', duration);
      for (const k of Object.keys(last)) if (k !== 'lid') assert.ok(Math.abs(last[k] - breathing[k]) < 0.3, `${id} ${move}: ${k} is still ${last[k].toFixed(2)} at the end`);
    }
  }
  assert.equal(new Set(IDS.map((id) => NATURE[id].trick)).size, IDS.length, 'no two buddies share a move');
  for (const id of IDS) assert.ok(LENGTH[NATURE[id].trick] && /[ก-๙]/.test(NATURE[id].trickTh), `${id}: its move has a length and a Thai name`);
});

test('sharpness is given up only where that makes the picture move better', () => {
  const run = (cost) => {
    const set = [];
    const pace = createPace(SHARPEST, (r) => set.push(r));
    for (let i = 0; i < 900; i++) pace.frame(cost(pace.ratio));
    return { ratio: pace.ratio, set };
  };
  assert.deepEqual(run(() => 16.7), { ratio: 2, set: [] }, 'a phone that keeps up stays sharp');
  const slow = run((r) => Math.max(16.7, 9 * r * r));
  assert.ok(slow.ratio < 2 && slow.ratio >= 1, `one that does not comes down (${slow.ratio})`);
  assert.equal(run(() => 33.3).ratio, 2, 'one that saves its battery draws 30 a second at any size, so it goes back to sharp');
  assert.equal(run((r) => 40 * r).ratio, 1, 'and never below one dot to a pixel');
  const pace = createPace(2, () => assert.fail('a hidden tab is not a slow phone'));
  for (let i = 0; i < 200; i++) pace.frame(900);
});

test('the paper poppers go up, come down and are gone', () => {
  let seed = 7;
  const c = createConfetti(40, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  assert.equal(c.mesh.visible, false, 'nothing before the first celebration');
  c.start(0.3);
  c.update(0.2);
  assert.equal(c.mesh.visible, false, 'not before the jump');
  const heights = (dt) => { c.update(dt); const m = new THREE.Matrix4(), v = new THREE.Vector3(); return Array.from({ length: 40 }, (_, i) => { c.mesh.getMatrixAt(i, m); return v.setFromMatrixPosition(m).y; }); };
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const up = mean(heights(0.7));
  assert.equal(c.mesh.visible, true);
  const down = mean(heights(1.6));
  assert.ok(up > 0.4 && down < up - 0.3, `up to ${up.toFixed(2)}, down to ${down.toFixed(2)}`);
  c.update(CONFETTI_S);
  assert.equal(c.flying, false);
  assert.equal(c.mesh.visible, false);
});
