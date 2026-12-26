import { Figure, body, spot, mix, rgb, smooth, sphere, ellipsoid, cone, rope, blend, within, without, grow, box, place, ring, set, toward } from '../kit.mjs';
import { stand, grass, puddle, fish, reeds } from '../props.mjs';

const C = { fur: '#c48a5a', deep: '#9a6238', cream: '#fbecd3', ink: '#33211a', pink: '#f3a596', vest: '#f28444', trim: '#4f7c52', black: '#4a4548', strap: '#a87045', glass: '#bfe6ee', rim: '#8fbfd6', band: '#4f7c52', water: '#5fc4d6', shell: '#e9d2b4' };

const back = (z) => Math.max(0, 0.06 - z) ** 2 * 9 + Math.max(0, 0.06 - z) * 0.25;

export default function oto() {
  const f = new Figure('oto', {
    EarL: ['Head', [-0.23, 0.75, 0]], EarR: ['Head', [0.23, 0.75, 0]],
    Tail1: ['Body', [-0.05, 0.12, -0.12]], Tail2: ['Tail1', [-0.17, 0.075, -0.19]], Tail3: ['Tail2', [-0.28, 0.09, -0.2]],
    Held: ['ArmL', [-0.232, 0.24, 0.07]],
  });
  const b = body({ belly: [[0, 0.2, 0.008], [0.166, 0.13, 0.146]], leg: { x: 0.088, z: 0, r: 0.062, foot: [0.074, 0.04, 0.102], fz: 0.036 } });
  const line = [[-0.02, 0.13, -0.09, 0.07], [-0.12, 0.085, -0.165, 0.062], [-0.22, 0.068, -0.2, 0.052], [-0.32, 0.105, -0.205, 0.036]];
  f.add('Body', blend(0.04, b.skin, rope(line)), {
    bind: [...b.bind, ['Tail1', rope(line.slice(0, 2))], ['Tail2', rope(line.slice(1, 3))], ['Tail3', rope(line.slice(2))]], color: C.fur, fuzz: 0.7,
    paint: [{ color: C.cream, d: (x, y, z) => (z > 0 ? Math.hypot(x / 0.95, (y - 0.2) / 1.15) - 0.112 : 1) }],
  });
  for (const s of [-1, 1]) for (const dx of [-0.034, 0, 0.034]) f.add(`Toe${s}${dx}`, sphere([s * 0.09 + dx, 0.034, 0.127 - Math.abs(dx) * 0.4], 0.0235), { bind: s < 0 ? 'LegL' : 'LegR', color: C.fur, cell: 0.009, fuzz: 0.7 });

  const skull = blend(0.1, ellipsoid([0, 0.665, 0], [0.256, 0.195, 0.214]), ellipsoid([0, 0.565, 0.004], [0.288, 0.17, 0.215]));
  const muzzle = blend(0.03, ellipsoid([-0.035, 0.55, 0.2], [0.062, 0.046, 0.04]), ellipsoid([0.035, 0.55, 0.2], [0.062, 0.046, 0.04]));
  const head = blend(0.03, skull, muzzle);
  f.add('Head', head, {
    bind: 'Head', color: C.fur, fuzz: 0.7,
    paint: [{ color: C.cream, d: (x, y, z) => (y - 0.6 - 0.03 * Math.cos(Math.min(1, Math.abs(Math.abs(x) - 0.13) / 0.12) * Math.PI * 0.5) + Math.max(0, 0.035 - Math.abs(x)) * 0.5 + back(z)) / (z < 0.06 ? 1.5 : 1) }],
    blush: [-0.2, 0.2].map((x) => ({ at: spot(head, x, 0.54).p, r: 0.056, color: C.pink, power: 0.9 })),
  });
  for (const s of [-1, 1]) f.add(`Ear${s < 0 ? 'L' : 'R'}`, ellipsoid([s * 0.248, 0.752, -0.005], [0.054, 0.055, 0.036], [0, s * 20, 0]), { bind: s < 0 ? 'EarL' : 'EarR', color: C.fur, fuzz: 0.7, cell: 0.0095, paint: [{ color: C.deep, d: (x, y, z) => (z > 0.0 ? Math.hypot(x - s * 0.254, y - 0.75) - 0.03 : 1) }] });
  f.eyes(head, { x: 0.118, y: 0.63, size: [0.046, 0.052], color: C.ink, lash: true });
  const n = spot(head, 0, 0.588);
  f.add('Nose', blend(0.02, ellipsoid([-0.013, 0.592, n.p[2] + 0.004], [0.024, 0.0165, 0.017]), ellipsoid([0.013, 0.592, n.p[2] + 0.004], [0.024, 0.0165, 0.017])), { bind: 'Head', color: '#4a2a1e', rough: 0.18, fuzz: 0, cell: 0.005, error: 0.0003 });
  f.line('MouthL', head, [[0, 0.57], [-0.005, 0.552], [-0.022, 0.542], [-0.042, 0.551]], { r: 0.0048, color: C.ink });
  f.line('MouthR', head, [[0, 0.57], [0.005, 0.552], [0.022, 0.542], [0.042, 0.551]], { r: 0.0048, color: C.ink });
  f.laugh(head, 0.5445, 0.022, 0.03, { lip: null, thick: 0.002, under: (u) => 0.542 + 0.01 * (u / 0.022 - 1) ** 2 });
  f.whiskers(head, { x: 0.215, y: 0.565, long: 0.07 });
  for (const s of [-1, 1]) for (const [i, [dx, dy]] of [[0.07, 0.556], [0.088, 0.545], [0.083, 0.566]].entries()) { const { p } = spot(head, s * dx, dy); f.add(`Dot${s}${i}`, sphere(p, 0.0042), { bind: 'Head', color: C.ink, cell: 0.003, fuzz: 0, ao: 0 }); }

  // Goggles pushed up on the forehead.
  const g = spot(skull, 0, 0.765);
  const tilt = toward(g.n.map((v, i) => (i === 0 ? 0 : v)));
  const oval = (r) => (x, y, z) => { const u = Math.max(0, Math.abs(x) - 0.072); const v = y - Math.max(0, 0.014 - Math.abs(x) * 0.5) * -1; const q = Math.hypot(u, v) - r; const h = Math.abs(z + x * x * 2.0) - 0.022; return Math.hypot(Math.max(q + 0.01, 0), Math.max(h + 0.01, 0)) + Math.min(0, Math.max(q, h) + 0.01) - 0.01; };
  const at = g.p.map((v, i) => v + g.n[i] * 0.008);
  f.add('Rim', set(without(0.006, oval(0.066), (x, y, z) => Math.max(oval(0.05)(x, y, z * 0.2), -z - 0.004 - x * x * 2)), at, tilt), { bind: 'Head', color: C.rim, rough: 0.3, fuzz: 0, cell: 0.006 });
  f.add('Glass', set((x, y, z) => oval(0.054)(x, y, z + 0.007), at, tilt), { bind: 'Head', color: (x, y) => mix(rgb(C.glass), rgb('#8fcbd9'), smooth(0.79, 0.72, y)), rough: 0.05, fuzz: 0, cell: 0.005, error: 0.0004, paint: [{ color: '#ffffff', d: (x, y) => Math.min(Math.abs(x + 0.062 - (y - 0.765) * 0.7) - 0.0085, Math.abs(x + 0.036 - (y - 0.765) * 0.7) - 0.004) }] });
  f.add('Strap', within(0.011, grow(skull, 0.012), (x, y, z) => Math.max(Math.abs(y - 0.765 - (z - 0.18) * 0.28) - 0.02, z - 0.165)), { bind: 'Head', color: C.band, rough: 0.7, fuzz: 0.1, cell: 0.0062 });

  // Life vest with a belt, a test tube in one paw and a shell in the other.
  const open = (x, y, z) => (z > 0 ? 0.012 - Math.abs(x) : -1);
  f.dress('Vest', b, (x, y, z) => Math.max(b.waist(0.195, 0.42)(x, y, z), open(x, y, z)), { color: C.vest, thick: 0.026, edge: 0.014, on: b.trunk, rough: 0.6, cell: 0.0085, paint: [{ color: C.trim, d: (x, y, z) => Math.min(Math.abs(y - 0.245) - 0.0125, z > 0 ? Math.abs(Math.abs(x) - 0.018) - 0.0085 : 1) }] });
  const cloth = grow(b.trunk, 0.026);
  for (const [i, y] of [0.245, 0.325].entries()) { const q = spot(cloth, 0, y); f.add(`Clip${i}`, set(box([0, 0, 0.002], [0.024, 0.0155, 0.009], 0.006), q.p, toward(q.n)), { color: C.black, rough: 0.3, fuzz: 0, cell: 0.006 }); }
  const tube = { at: [-0.228, 0.265, 0.103], m: [-10, 0, 10] };
  f.add('TestTube', place(blend(0.004, cone([0, -0.055, 0], [0, 0.05, 0], 0.0165, 0.0165), ring([0, 0.063, 0], 0.0145, 0.0048)), tube.at, tube.m), { bind: 'Held', color: '#e9f6f8', rough: 0.06, fuzz: 0, cell: 0.006, paint: [{ color: C.water, d: place((x, y) => y - 0.012, tube.at, tube.m) }], paintRough: 0.06 });
  f.add('Thumb', cone([-0.252, 0.25, 0.085], [-0.222, 0.252, 0.12], 0.019, 0.016), { bind: 'Held', color: C.fur, fuzz: 0.7, cell: 0.008 });
  stand(f, { top: '#ecdcb4', rim: '#cfae7c' });
  puddle(f, { at: [0.27, 0.17], r: [0.17, 0.17] });
  fish(f, [0.28, 0.05, 0.17], [0, -12, 34]);
  reeds(f, 0.36, -0.17, 1.15); reeds(f, -0.3, -0.27, 0.9);
  grass(f, [[-0.4, -0.02, 0.8], [-0.36, 0.2, 0.7], [0.43, 0.0, 0.7]], { color: '#8fb36c' });
  return f;
}
