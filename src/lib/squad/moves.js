// ============================================================
// moves.js — how the ten buddies move
// ============================================================
// Every figure has the same joints, so one set of moves serves them all, and each species has one
// move of its own. A pose is a flat list of numbers, a pure function of the time, so two moves can
// be blended number by number and a still frame (reduced motion) is simply the pose at time 0.
//
// Angles are in radians. x is the viewer's right, y up, z toward the viewer:
//   ArmR.rz > 0 and ArmL.rz < 0 raise an arm to the side; ArmR.ry < 0 and ArmL.ry > 0 bring a raised
//   arm round to the front (the heads are wide: an arm raised straight up is lost behind the cheek);
//   Arm*.s stretches it a little. `lid` shuts the eyes, `joy` shuts them in a smile;
//   `put` puts away what the hand holds.
// ============================================================

const { sin, cos, abs, min, max, PI, exp } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 0, up to 1 between a and b, back to 0 between c and d. */
const hold = (a, b, c, d, t) => smooth(a, b, t) * (1 - smooth(c, d, t));
/** Past the goal and back: for an arm that goes up with some weight in it. */
const spring = (t, k = 9, f = 13) => (t <= 0 ? 0 : 1 - exp(-k * t) * cos(f * t));

const REST = Object.freeze({
  'Body.x': 0, 'Body.y': 0, 'Body.z': 0, 'Body.rx': 0, 'Body.ry': 0, 'Body.rz': 0, 'Body.sq': 0,
  'Head.y': 0, 'Head.rx': 0, 'Head.ry': 0, 'Head.rz': 0,
  'ArmL.rx': 0, 'ArmL.ry': 0, 'ArmL.rz': 0, 'ArmL.s': 0, 'ArmR.rx': 0, 'ArmR.ry': 0, 'ArmR.rz': 0, 'ArmR.s': 0,
  'LegL.rx': 0, 'LegL.rz': 0, 'LegL.y': 0, 'LegR.rx': 0, 'LegR.rz': 0, 'LegR.y': 0,
  'EarL.rx': 0, 'EarL.rz': 0, 'EarR.rx': 0, 'EarR.rz': 0,
  'Tail1.rx': 0, 'Tail1.ry': 0, 'Tail1.rz': 0, 'Tail2.rx': 0, 'Tail2.ry': 0, 'Tail2.rz': 0, 'Tail3.rx': 0, 'Tail3.ry': 0, 'Tail3.rz': 0,
  'Jaw.x': 0, 'Jaw.y': 0, 'Jaw.rx': 0, 'Jaw.rz': 0, 'Jaw.s': 0,
  'Mane.rx': 0, 'Mane.ry': 0, 'Mane.rz': 0,
  lid: 0, joy: 0, put: 0,
});

/** How each one carries itself: how far its tail and ears go, and the name of its own move. */
export const NATURE = Object.freeze({
  mochi: { tail: 0.34, tailBeat: 5.2, ear: 0.07, sway: 1, trick: 'wag', trickTh: 'กระดิกหาง' },
  moocha: { tail: 0.4, tailBeat: 1.7, ear: 0.11, sway: 0.8, trick: 'chew', trickTh: 'เคี้ยวเอื้อง' },
  glidy: { tail: 0.12, tailBeat: 1.5, ear: 0.06, sway: 1, trick: 'glide', trickTh: 'กางปีกร่อน' },
  porky: { tail: 0.3, tailBeat: 4.2, ear: 0.08, sway: 1, trick: 'sniff', trickTh: 'ดมกลิ่น' },
  oto: { tail: 0.16, tailBeat: 1.9, ear: 0.05, sway: 1, trick: 'wash', trickTh: 'ล้างหน้า' },
  clover: { tail: 0.26, tailBeat: 1.6, ear: 0.12, sway: 0.8, trick: 'toss', trickTh: 'สะบัดแผงคอ' },
  chicky: { tail: 0.12, tailBeat: 3.6, ear: 0.08, sway: 1.2, trick: 'peck', trickTh: 'จิกอาหาร' },
  pawsy: { tail: 0.36, tailBeat: 5.6, ear: 0.06, sway: 1, trick: 'tilt', trickTh: 'เอียงคอ' },
  mimi: { tail: 0.2, tailBeat: 1.4, ear: 0.07, sway: 0.8, trick: 'knead', trickTh: 'นวดอุ้งเท้า' },
  hootie: { tail: 0.06, tailBeat: 1.2, ear: 0.05, sway: 0.7, trick: 'swivel', trickTh: 'หันคอ' },
});

/** Seconds of each move; `idle` goes on for as long as nothing else plays. */
export const LENGTH = Object.freeze({ idle: Infinity, wave: 2.5, celebrate: 2.9, wag: 2.8, chew: 3.8, glide: 3.6, sniff: 3, wash: 3.2, toss: 2.4, peck: 2.8, tilt: 3.2, knead: 3.6, swivel: 4.4 });

const birds = new Set(['chicky', 'hootie']);

// Breathing, a blink now and then (twice in a row every third time), a glance to the side, a twitch of one ear.
function life(p, t, n, strength = 1) {
  const breath = sin(t * 1.9);
  p['Body.sq'] += breath * 0.011 * strength;
  p['Head.y'] += breath * 0.0035 * strength;
  p['Head.rx'] += sin(t * 0.95) * 0.018 * strength;
  p['Head.rz'] += sin(t * 0.61) * 0.028 * n.sway * strength;
  p['Head.ry'] += (sin(t * 0.37) * 0.07 + sin(t * 0.83) * 0.03) * n.sway * strength;
  p['Body.rz'] += sin(t * 0.61 - 0.5) * 0.012 * n.sway * strength;
  p['ArmL.rz'] -= (0.03 + breath * 0.022) * strength * smooth(0, 0.6, t);
  p['ArmR.rz'] += (0.03 + breath * 0.022) * strength * smooth(0, 0.6, t);
  const beat = t % 9.6;
  p.lid = max(p.lid, ...[2.3, 5.4, 9.0, 9.26].map((at) => 1 - smooth(0, 0.075, abs(beat - at))));
  const wag = smooth(0.35, 0.9, sin(t * 0.52 - 0.9)); // the tail moves for a while, then rests
  p['Tail1.ry'] += sin(t * n.tailBeat) * n.tail * (0.25 + 0.75 * wag) * strength * smooth(0, 0.5, t);
  p['Tail2.ry'] += sin(t * n.tailBeat - 0.7) * n.tail * 0.7 * (0.25 + 0.75 * wag) * strength * smooth(0, 0.5, t);
  p['Tail3.ry'] += sin(t * n.tailBeat - 1.4) * n.tail * 0.6 * (0.25 + 0.75 * wag) * strength * smooth(0, 0.5, t);
  const flick = (at, len = 0.34) => { const u = (t % 7.4) - at; return u > 0 && u < len ? sin((u / len) * PI * 3) * (1 - u / len) : 0; };
  p['EarL.rz'] += flick(3.6) * n.ear * 2.4 * strength;
  p['EarR.rz'] += flick(6.3) * n.ear * 2.4 * strength;
}

const MOVES = {
  idle: () => {},

  wave(p, t, n, id) {
    const up = smooth(0, 0.2, t) * spring(t, 8, 9) * (1 - smooth(1.95, 2.4, t));
    const beat = sin((t - 0.3) * 11.5) * hold(0.3, 0.45, 1.8, 2.05, t);
    p['ArmR.rz'] += up * 1.5 + beat * 0.28;
    p['ArmR.ry'] -= up * 0.36;
    p['ArmR.s'] += up * 0.14;
    p['ArmL.rz'] -= up * 0.16;
    p['Head.rz'] += up * 0.12 + beat * 0.02; // the head leans away from the hand, which leaves it room
    p['Head.ry'] += up * 0.08;
    p['Body.rz'] += up * 0.045 - beat * 0.012;
    p['Body.sq'] += hold(0, 0.12, 0.12, 0.3, t) * -0.05 + up * 0.012;
    p['Tail1.ry'] += sin(t * 9) * n.tail * 0.8 * up;
    p.joy = hold(0.45, 0.62, 1.7, 1.9, t);
  },

  celebrate(p, t, n, id) {
    // Down, two jumps with stretch in the air and give on landing, arms up all the way.
    const jumps = [[0.24, 0.5, 0.1], [0.92, 0.54, 0.125], [1.66, 0.4, 0.06]];
    let y = 0, sq = hold(0, 0.14, 0.18, 0.28, t) * -0.13;
    for (const [at, len, height] of jumps) {
      const u = (t - at) / len;
      if (u > 0 && u < 1) { y = 4 * u * (1 - u) * height; sq += (1 - 2 * abs(u - 0.5)) * 0.02 + max(0, 1 - 4 * u * (1 - u)) * 0.07; }
      const land = t - at - len;
      if (land > 0) sq += -0.14 * exp(-land * 11) * cos(land * 17) * smooth(0, 0.04, land) * (height / 0.125);
    }
    const arms = smooth(0.12, 0.4, t) * (1 - smooth(2.3, 2.75, t));
    const flap = sin(t * (birds.has(id) ? 26 : 13)) * arms;
    p['Body.y'] += y;
    p['Body.sq'] += sq;
    p['Body.ry'] += sin(t * 4.4) * 0.12 * arms;
    p['Body.rz'] += sin(t * 8.6) * 0.03 * arms;
    p['ArmL.rz'] -= arms * 1.42 + flap * (birds.has(id) ? 0.4 : 0.14);
    p['ArmR.rz'] += arms * 1.42 + flap * (birds.has(id) ? 0.4 : 0.14);
    p['ArmL.ry'] += arms * 0.4; p['ArmR.ry'] -= arms * 0.4;
    p['ArmL.s'] += arms * 0.12; p['ArmR.s'] += arms * 0.12;
    p['Head.rx'] += -arms * 0.13;
    p['Head.rz'] += sin(t * 8.6 - 0.6) * 0.07 * arms;
    p['LegL.rx'] += -y * 2.6; p['LegR.rx'] += y * 1.9;
    p['Tail1.ry'] += sin(t * 14) * n.tail * 1.3 * arms;
    p['Tail2.ry'] += sin(t * 14 - 0.8) * n.tail * arms;
    p['Jaw.rx'] += arms * 0.25;
    p.joy = hold(0.2, 0.36, 2.1, 2.35, t);
  },

  // The puppy: the tail wags the dog.
  wag(p, t) {
    const k = hold(0, 0.25, 2.3, 2.75, t), a = sin(t * 15);
    p['Tail1.ry'] += a * 0.75 * k; p['Tail2.ry'] += sin(t * 15 - 0.7) * 0.5 * k; p['Tail3.ry'] += sin(t * 15 - 1.4) * 0.4 * k;
    p['Body.ry'] += sin(t * 15 - 0.4) * 0.085 * k - 0.3 * k;
    p['Body.y'] += abs(sin(t * 7.5)) * 0.018 * k;
    p['Body.sq'] += cos(t * 15) * 0.016 * k;
    p['Head.ry'] += 0.22 * k - sin(t * 15 - 0.4) * 0.05 * k;
    p['Head.rz'] += sin(t * 7.5) * 0.09 * k;
    p['ArmL.rz'] -= 0.35 * k; p['ArmR.rz'] += 0.35 * k;
    p.joy = hold(0.4, 0.58, 2.1, 2.3, t);
  },

  // The calf: the jaw goes down, across and up, the ears turn, one cud is swallowed at the end.
  chew(p, t) {
    const k = hold(0, 0.3, 3.0, 3.25, t), a = t * 8.4;
    p['Jaw.x'] += sin(a) * 0.0165 * k;
    p['Jaw.y'] += (cos(a * 1) * 0.5 - 0.5) * 0.012 * k;
    p['Jaw.rz'] += sin(a) * 0.09 * k;
    p['Head.rx'] += (0.05 + cos(a) * 0.012) * k - hold(3.1, 3.25, 3.35, 3.6, t) * 0.12;
    p['Head.rz'] += sin(t * 1.3) * 0.05 * k;
    p['EarL.rz'] += sin(t * 4.2) * 0.16 * k; p['EarR.rz'] -= sin(t * 4.2 - 1.3) * 0.16 * k;
    p.lid = max(p.lid, 0.42 * k);
  },

  // The sugar glider: up, skin spread, a slow lean to each side, down again.
  glide(p, t) {
    const k = hold(0.18, 0.55, 2.85, 3.25, t);
    p['Body.sq'] += hold(0, 0.12, 0.16, 0.3, t) * -0.12 + hold(3.12, 3.24, 3.26, 3.5, t) * -0.1;
    p['Body.y'] += k * (0.13 + sin(t * 3.1) * 0.018);
    p['Body.rx'] += k * 0.34;
    p['Body.rz'] += k * sin((t - 0.5) * 2.6) * 0.27;
    p['Body.x'] += k * sin((t - 0.5) * 2.6) * -0.06;
    p['Head.rx'] -= k * 0.3;
    p['Head.rz'] -= k * sin((t - 0.5) * 2.6) * 0.12;
    p['ArmL.rz'] -= k * 1.12; p['ArmR.rz'] += k * 1.12;
    p['LegL.rz'] -= k * 0.5; p['LegR.rz'] += k * 0.5;
    p['LegL.rx'] += k * 0.5; p['LegR.rx'] += k * 0.5;
    p['Tail1.rx'] += k * 0.4; p['Tail2.ry'] += k * sin(t * 2.6 - 1) * 0.3;
    p['EarL.rx'] -= k * 0.35; p['EarR.rx'] -= k * 0.35;
  },

  // The pig: nose first, to one side and then the other.
  sniff(p, t) {
    const k = hold(0, 0.3, 2.45, 2.85, t), side = sin(t * 2.35);
    p['Head.rx'] += 0.2 * k; p['Head.ry'] += side * 0.42 * k;
    p['Body.rx'] += 0.1 * k; p['Body.ry'] += side * 0.12 * k;
    p['Jaw.s'] += (0.5 + 0.5 * sin(t * 21)) * 0.13 * k;
    p['Jaw.y'] += sin(t * 21) * 0.005 * k;
    p['EarL.rx'] += sin(t * 10) * 0.12 * k; p['EarR.rx'] += sin(t * 10 + 1) * 0.12 * k;
    p['Tail1.rz'] += sin(t * 17) * 0.4 * k;
    p['ArmR.rz'] += 0.25 * k;
  },

  // The otter: both paws up, rubbing the cheeks, eyes shut.
  wash(p, t) {
    const k = hold(0, 0.35, 2.6, 3.05, t), rub = sin(t * 12.5);
    p['ArmL.rz'] -= (1.42 + rub * 0.15) * k; p['ArmR.rz'] += (1.42 - rub * 0.15) * k;
    p['ArmL.ry'] += 1.3 * k; p['ArmR.ry'] -= 1.3 * k;
    p['ArmL.s'] += 0.16 * k; p['ArmR.s'] += 0.16 * k;
    p['Head.rx'] += (0.13 + abs(rub) * 0.03) * k; p['Head.rz'] += rub * 0.045 * k;
    p['Body.sq'] += -0.02 * k + abs(rub) * 0.012 * k;
    p['EarL.rz'] += rub * 0.1 * k; p['EarR.rz'] += rub * 0.1 * k;
    p.joy = k; p.put = hold(0, 0.16, 2.85, 3.05, t);
  },

  // The pony: head down, then up and round, with the mane behind it.
  toss(p, t) {
    const k = hold(0.3, 0.55, 1.7, 2.2, t);
    p['Head.rx'] += hold(0, 0.24, 0.3, 0.55, t) * 0.3 - k * 0.16;
    p['Head.ry'] += sin((t - 0.4) * 8.2) * 0.4 * k;
    p['Head.rz'] += sin((t - 0.4) * 8.2 + 0.5) * 0.16 * k;
    p['Mane.ry'] -= sin((t - 0.55) * 8.2) * 0.38 * k; p['Mane.rx'] += 0.14 * k; p['Mane.rz'] -= sin((t - 0.55) * 8.2) * 0.2 * k;
    p['LegR.rx'] += -0.55 * hold(0.7, 0.85, 0.95, 1.1, t) - 0.55 * hold(1.2, 1.35, 1.45, 1.6, t);
    p['Tail1.ry'] += sin(t * 7) * 0.45 * k; p['Tail2.ry'] += sin(t * 7 - 0.8) * 0.4 * k;
    p.joy = hold(0.3, 0.5, 1.75, 2, t);
  },

  // The chick: three quick pecks, a look up in between.
  peck(p, t) {
    const down = [0.45, 0.8, 1.7].reduce((s, at) => s + hold(at - 0.16, at - 0.02, at + 0.03, at + 0.2, t), 0);
    const k = hold(0, 0.25, 2.3, 2.7, t);
    p['Body.rx'] += 0.2 * k + down * 0.62; p['Body.y'] -= down * 0.012; p['Body.z'] -= (0.03 * k + down * 0.05);
    p['Head.rx'] += down * 0.4 - k * 0.1;
    p['ArmL.rz'] -= 0.3 * k + down * 0.5; p['ArmR.rz'] += 0.3 * k + down * 0.5;
    p['Tail1.rx'] += 0.3 * down;
    p['Jaw.rx'] += down * 0.4;
    p['Head.rz'] += hold(1.05, 1.2, 1.4, 1.55, t) * 0.2;
  },

  // The puppy in the white coat: "what did you say?"
  tilt(p, t, n) {
    const a = hold(0.05, 0.3, 1.15, 1.4, t), b = hold(1.35, 1.6, 2.6, 3, t);
    p['Head.rz'] += a * 0.36 - b * 0.36; p['Head.ry'] += a * 0.1 - b * 0.1; p['Head.rx'] -= (a + b) * 0.04;
    p['EarL.rz'] += a * 0.35 + b * 0.05; p['EarR.rz'] -= b * 0.35 + a * 0.05;
    p['Body.rz'] += a * 0.05 - b * 0.05;
    p['ArmL.rx'] -= b * 0.5; p['ArmL.rz'] -= b * 0.3;
    p['Tail1.ry'] += sin(t * 14) * n.tail * 1.2 * (a + b);
  },

  // The cat: one paw, then the other, eyes nearly shut.
  knead(p, t) {
    const k = hold(0, 0.35, 3.05, 3.45, t), a = sin(t * 6.4);
    p['ArmL.rx'] -= (1.05 + a * 0.38) * k; p['ArmR.rx'] -= (1.05 - a * 0.38) * k;
    p['ArmL.ry'] += 0.32 * k; p['ArmR.ry'] -= 0.32 * k;
    p['Body.rx'] += 0.09 * k; p['Body.rz'] += a * 0.04 * k;
    p['Head.rx'] += 0.05 * k; p['Head.rz'] -= a * 0.05 * k;
    p['Tail1.rz'] += sin(t * 1.9) * 0.18 * k; p['Tail3.ry'] += sin(t * 2.4) * 0.4 * k;
    p.joy = k;
  },

  // The owl: the head goes almost all the way round while the body stays where it is.
  swivel(p, t) {
    const a = hold(0.1, 0.85, 1.35, 1.95, t), b = hold(2.15, 2.9, 3.4, 4.1, t);
    p['Head.ry'] += a * 2.55 - b * 2.55;
    p['Head.rz'] += (hold(0.8, 1, 1.3, 1.45, t) - hold(2.85, 3.05, 3.35, 3.5, t)) * 0.12;
    p['Body.sq'] += (a + b) * 0.018;
    p.lid = max(p.lid, hold(1.02, 1.1, 1.12, 1.22, t), hold(3.08, 3.16, 3.18, 3.28, t), hold(1.95, 2.02, 2.06, 2.14, t));
  },
};

/** The pose of buddy `id` in move `name` after `t` seconds. */
export function poseAt(id, name, t) {
  const n = NATURE[id] || NATURE.mochi;
  const p = { ...REST };
  const move = MOVES[name === 'trick' ? n.trick : name];
  if (t > 0) life(p, t, n, name === 'idle' ? 1 : 0.35);
  move?.(p, t, n, id);
  return p;
}

/** The moves of one buddy, as the viewer's clips want them. */
export const movesOf = (id) => ({
  idle: { duration: Infinity, loop: true },
  wave: { duration: LENGTH.wave, loop: false },
  celebrate: { duration: LENGTH.celebrate, loop: false },
  trick: { duration: LENGTH[(NATURE[id] || NATURE.mochi).trick], loop: false },
});

/**
 * What hangs or stands loose (ears, tail, mane) follows late and swings on: each follower is a spring
 * tied to the motion of what it sits on. Steps are cut to 1/120 s, so a slow phone does not blow it up.
 */
export function createFollow() {
  const s = { yaw: [0, 0], roll: [0, 0], lift: [0, 0], pitch: [0, 0] };
  let started = false;
  const out = { yaw: 0, roll: 0, lift: 0, pitch: 0 };
  return (now, dt) => {
    if (!started) { for (const k of Object.keys(s)) s[k][0] = now[k]; started = true; }
    const steps = max(1, Math.ceil(min(dt, 0.1) * 120));
    const h = min(dt, 0.1) / steps;
    for (const k of Object.keys(s)) {
      const q = s[k];
      for (let i = 0; i < steps; i++) { q[1] += ((now[k] - q[0]) * 150 - q[1] * 11) * h; q[0] += q[1] * h; }
      out[k] = clamp(q[0] - now[k], -0.6, 0.6);
      if (abs(out[k]) < 1e-4 && abs(q[1]) < 1e-3) out[k] = 0;
    }
    return out;
  };
}

