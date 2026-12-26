// Two paper poppers beside the stand: bits of coloured paper that shoot up, slow down in the air and flutter to
// the ground. Where a bit is depends on the time alone, so nothing is kept from frame to frame.
import * as THREE from 'three';

const COLOURS = [0xf6c453, 0x2fb8a6, 0xf28b82, 0x7fb2f0, 0xf7a8c4, 0x9bcb6c];
const DRAG = 2.3, FALL = 1.7;
export const CONFETTI_S = 2.8;

export function createConfetti(count = 72, random = Math.random) {
  const between = (a, b) => a + random() * (b - a);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.034, 0.02), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), count);
  mesh.name = 'Confetti';
  mesh.visible = false;
  mesh.frustumCulled = false;
  const bits = Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    mesh.setColorAt(i, new THREE.Color(COLOURS[i % COLOURS.length]));
    return {
      from: [side * 0.44, 0.04, between(0.05, 0.2)],
      speed: [side * between(-1.5, 0.25), between(1.5, 3.1), between(-0.7, 0.5)],
      wait: between(0, 0.16), sway: between(0.015, 0.045), beat: between(5, 9), turn: [between(-7, 7), between(-9, 9), between(-5, 5)], size: between(0.75, 1.2),
    };
  });
  const place = new THREE.Object3D();
  let time = null;
  return {
    mesh,
    get flying() { return time !== null; },
    /** `wait`: seconds until the poppers go off. */
    start(wait = 0) { time = -wait; },
    stop() { time = null; mesh.visible = false; },
    update(seconds) {
      if (time === null) return;
      time += seconds;
      if (time >= CONFETTI_S) { this.stop(); return; }
      mesh.visible = time > 0;
      bits.forEach((b, i) => {
        const t = Math.max(0, time - b.wait), slow = (1 - Math.exp(-DRAG * t)) / DRAG;
        const [x, y, z] = b.from.map((v, k) => v + b.speed[k] * slow);
        place.position.set(x + Math.sin(t * b.beat) * b.sway * Math.min(1, t), y - (FALL / DRAG) * (t - slow), z);
        place.rotation.set(b.turn[0] * t, b.turn[1] * t, b.turn[2] * t);
        place.scale.setScalar(Math.max(0.001, b.size * Math.min(1, t * 12, (CONFETTI_S - time) * 2.5)));
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
