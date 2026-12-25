// The pose from moves.js put onto the joints of a figure, and what hangs loose made to follow.
import { createFollow } from './moves.js';

const JOINTS = ['Body', 'Head', 'ArmL', 'ArmR', 'LegL', 'LegR', 'EarL', 'EarR', 'EyeL', 'EyeR', 'JoyL', 'JoyR', 'Held', 'Tail1', 'Tail2', 'Tail3', 'Jaw', 'Mane'];
const CLOSED = 0.09; // how much of an eye is left when it is shut: a thin dark line
const AWAY = 0.001; // a part that is not shown now (a size of exactly 0 has no way back in the maths of normals)

export function createRig(root) {
  const joint = {};
  root.traverse((o) => { if (JOINTS.includes(o.name) && !joint[o.name]) joint[o.name] = { node: o, at: o.position.clone() }; });
  const follow = createFollow();
  let yaw = 0, dt = 0, loose = true;
  const turn = (name, x, y, z, order) => { const j = joint[name]; if (j) j.node.rotation.set(x, y, z, order); };
  const move = (name, x, y, z) => { const j = joint[name]; if (j) j.node.position.set(j.at.x + x, j.at.y + y, j.at.z + z); };
  const size = (name, x, y, z) => { joint[name]?.node.scale.set(x, y, z); };

  return {
    /** Before each frame: how far the stand is turned, the time since the last one, and whether loose parts may swing. */
    tick(turned, seconds, swing = true) { yaw = turned; dt = seconds; loose = swing; },
    applyPose(p) {
      const f = follow({ yaw: yaw + p['Body.ry'] + p['Head.ry'], roll: p['Body.rz'] + p['Head.rz'], lift: p['Body.y'] * 4, pitch: p['Body.rx'] + p['Head.rx'] }, dt);
      const k = loose ? 1 : 0;
      const lagYaw = f.yaw * k, roll = f.roll * k, lift = f.lift * k, pitch = f.pitch * k;

      const tall = 1 + p['Body.sq'], wide = 1 - p['Body.sq'] * 0.55;
      const h = joint.Body?.at.y ?? 0;
      size('Body', wide, tall, wide);
      move('Body', p['Body.x'], p['Body.y'] + h * (tall - 1), p['Body.z']); // squashed toward the ground, not toward its middle
      turn('Body', p['Body.rx'], p['Body.ry'], p['Body.rz'], 'YXZ');
      move('Head', 0, p['Head.y'], 0);
      turn('Head', p['Head.rx'], p['Head.ry'], p['Head.rz'], 'YXZ');
      for (const s of ['L', 'R']) {
        const out = s === 'R' ? 1 : -1;
        turn(`Arm${s}`, p[`Arm${s}.rx`], p[`Arm${s}.ry`], p[`Arm${s}.rz`]);
        const long = 1 + p[`Arm${s}.s`];
        size(`Arm${s}`, long, long, long);
        // The feet stay flat while the body leans.
        turn(`Leg${s}`, p[`Leg${s}.rx`] - p['Body.rx'], 0, p[`Leg${s}.rz`] - p['Body.rz']);
        move(`Leg${s}`, 0, p[`Leg${s}.y`], 0);
        turn(`Ear${s}`, p[`Ear${s}.rx`] + pitch * 0.55, lagYaw * 0.4, p[`Ear${s}.rz`] + roll * 0.6 + out * lift * 0.75);
        // Shut in a smile: the eye closes in the first half, then the smiling line opens out of it.
        const lid = Math.max(p.lid * (1 - p.joy), Math.min(1, p.joy * 2)), smile = p.joy * 2 - 1;
        if (smile > 0) { size(`Eye${s}`, AWAY, AWAY, AWAY); size(`Joy${s}`, 0.9 + smile * 0.1, 0.3 + smile * 0.7, 1); }
        else { size(`Eye${s}`, 1 + lid * 0.08, 1 - lid * (1 - CLOSED), 1); size(`Joy${s}`, AWAY, AWAY, AWAY); }
      }
      const kept = Math.max(AWAY, 1 - p.put);
      size('Held', kept, kept, kept);
      turn('Tail1', p['Tail1.rx'] + lift * 0.5, p['Tail1.ry'] + lagYaw * 0.55, p['Tail1.rz']);
      turn('Tail2', p['Tail2.rx'] + lift * 0.35, p['Tail2.ry'] + lagYaw * 0.4, p['Tail2.rz']);
      turn('Tail3', p['Tail3.rx'] + lift * 0.3, p['Tail3.ry'] + lagYaw * 0.35, p['Tail3.rz']);
      move('Jaw', p['Jaw.x'], p['Jaw.y'], 0);
      turn('Jaw', p['Jaw.rx'], 0, p['Jaw.rz']);
      const s = 1 + p['Jaw.s'];
      size('Jaw', s, s, 1 + p['Jaw.s'] * 0.6);
      turn('Mane', p['Mane.rx'] + pitch * 0.4 - lift * 0.2, p['Mane.ry'] + lagYaw * 0.5, p['Mane.rz'] + roll * 0.5);
    },
  };
}
