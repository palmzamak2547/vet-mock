import { Figure, body, spot, within, sphere, ellipsoid, rope, outline, blend, grow, any, paw, smooth } from '../kit.mjs';
import { stand, yarn, bowl } from '../props.mjs';

const C = { white: '#fdf9f2', ginger: '#f0893c', deep: '#cf6a24', grey: '#6f6a74', pink: '#f6a9ad', ink: '#2f2320', scrub: '#4fc09a', seam: '#38a27f', shoe: '#fbfaf6', sole: '#d9dbe0', nose: '#ee8a94' };

export default function mimi() {
  const f = new Figure('mimi', {
    EarL: ['Head', [-0.15, 0.82, 0]], EarR: ['Head', [0.15, 0.82, 0]],
    Tail1: ['Body', [0.06, 0.17, -0.12]], Tail2: ['Tail1', [0.2, 0.17, -0.17]], Tail3: ['Tail2', [0.27, 0.3, -0.16]],
  });
  const b = body();
  const line = [[0.03, 0.15, -0.1, 0.032], [0.13, 0.14, -0.165, 0.034], [0.235, 0.19, -0.175, 0.036], [0.275, 0.305, -0.16, 0.037], [0.245, 0.405, -0.145, 0.036], [0.265, 0.475, -0.14, 0.03]];
  f.add('Body', b.skin, { bind: b.bind, color: C.white, fuzz: 0.6 });
  f.add('Tail', rope(line), { bind: [['Tail1', rope(line.slice(0, 2))], ['Tail2', rope(line.slice(1, 4))], ['Tail3', rope(line.slice(3))]], soft: 0.05, color: C.ginger, fuzz: 0.7, cell: 0.009, paint: [{ color: C.deep, d: (x, y) => Math.min(...[0.22, 0.3, 0.38].map((h) => Math.abs(y - h) - 0.0145)) }] });

  const skull = blend(0.1, ellipsoid([0, 0.66, 0], [0.264, 0.202, 0.215]), ellipsoid([0, 0.57, 0.005], [0.29, 0.168, 0.216]));
  const muzzle = blend(0.03, ellipsoid([-0.028, 0.548, 0.205], [0.05, 0.036, 0.03]), ellipsoid([0.028, 0.548, 0.205], [0.05, 0.036, 0.03]));
  const ear = (s) => blend(0.03, rope([[s * 0.135, 0.79, 0.0, 0.07], [s * 0.175, 0.875, 0.0, 0.046], [s * 0.205, 0.955, 0.0, 0.016]]), rope([[s * 0.215, 0.76, 0.0, 0.05], [s * 0.215, 0.86, 0.0, 0.034], [s * 0.207, 0.95, 0.0, 0.014]]));
  const thin = (g) => (x, y, z) => g(x, y, z * 1.7) / 1.2;
  const earL = thin(ear(-1)), earR = thin(ear(1));
  const head = blend(0.024, skull, muzzle, earL, earR);
  const patchR = blend(0.03, ellipsoid([0.215, 0.76, 0.04], [0.2, 0.2, 0.3], [0, 0, 14]), ellipsoid([0.2, 0.93, 0], [0.12, 0.2, 0.2]));
  const patchL = (x, y, z) => ellipsoid([-0.215, 0.83, 0.03], [0.1, 0.115, 0.16], [0, 0, 20])(x, y, z);
  f.add('Head', head, {
    bind: [['Head', skull], ['EarL', earL], ['EarR', earR]], color: C.white, fuzz: 0.6, cell: 0.0115,
    paint: [{ color: C.ginger, d: patchR }, { color: C.grey, d: patchL }],
    blush: [-0.19, 0.19].map((x) => ({ at: spot(skull, x, 0.545).p, r: 0.056, color: '#f39aa0', power: 0.8 })),
  });
  for (const s of [-1, 1]) f.patch(`Inner${s}`, s < 0 ? earL : earR, outline([[s * 0.152, 0.83], [s * 0.222, 0.812], [s * 0.207, 0.925]]), { bind: s < 0 ? 'EarL' : 'EarR', color: C.pink, thick: 0.0035, cell: 0.006, depth: [0.004, 1], fuzz: 0.4 });
  for (const [i, x] of [-0.03, 0.03, 0.0].entries()) f.line(`Stripe${i}`, skull, [[0.115 + x, 0.835 - Math.abs(x) * 0.3], [0.112 + x * 0.85, 0.79 - Math.abs(x) * 0.2]], { r: 0.0075, color: C.deep, taper: 0.8 });
  f.eyes(head, { x: 0.112, y: 0.622, size: [0.039, 0.048], color: C.ink, low: '#4d7a5c', lash: true });
  const n = spot(head, 0, 0.576);
  f.add('Nose', blend(0.012, ellipsoid([-0.009, 0.58, n.p[2] + 0.003], [0.0145, 0.0105, 0.011]), ellipsoid([0.009, 0.58, n.p[2] + 0.003], [0.0145, 0.0105, 0.011]), sphere([0, 0.572, n.p[2] + 0.003], 0.0085)), { bind: 'Head', color: C.nose, rough: 0.3, fuzz: 0, cell: 0.0045, error: 0.0003 });
  f.line('MouthL', head, [[0, 0.566], [-0.004, 0.548], [-0.019, 0.538], [-0.036, 0.546]], { r: 0.005, color: C.ink });
  f.line('MouthR', head, [[0, 0.566], [0.004, 0.548], [0.019, 0.538], [0.036, 0.546]], { r: 0.005, color: C.ink });
  f.whiskers(head, { x: 0.2, y: 0.572, long: 0.085, color: '#9a8f8a' });

  // Theatre scrubs with a V neck, and white shoes.
  const neck = (x, y, z) => (z > 0 ? (y - 0.34) * 0.8 - Math.abs(x) : -1);
  const suit = any(b.waist(0, 0.42), b.sleeve(0.7), b.leggings(0.05));
  f.dress('Scrubs', b, (x, y, z) => Math.max(suit(x, y, z), neck(x, y, z) * 0.78), { color: C.scrub, thick: 0.015, cell: 0.006, ao: (x, y) => 0.3 + 0.7 * smooth(0.12, 0.21, y), paint: [{ color: C.seam, d: (x, y, z) => (z > 0 && y > 0.335 ? Math.abs(Math.abs(x) - (y - 0.34) * 0.8) * 0.78 - 0.008 : 1) }] });
  f.add('Waist', within(0.004, grow(b.trunk, 0.0185), (x, y) => Math.abs(y - 0.2) - 0.0075), { color: C.seam, rough: 0.82, fuzz: 0.3, cell: 0.006 });
  for (const s of [-1, 1]) f.line(`Tie${s}`, grow(b.trunk, 0.02), [[s * 0.004, 0.198], [s * 0.024, 0.176], [s * 0.03, 0.15]], { bind: 'Body', color: C.scrub, r: 0.0062, taper: 0.8 });
  const cloth = grow(b.trunk, 0.016);
  f.patch('Pocket', cloth, outline([[0.045, 0.302], [0.105, 0.302], [0.105, 0.252], [0.045, 0.252]]), { bind: 'Body', color: '#5fcba7', thick: 0.006, cell: 0.0045, rough: 0.82, fuzz: 0.3, });
  f.patch('Print', grow(cloth, 0.005), paw(0.075, 0.274, 0.0155), { bind: 'Body', color: C.white, thick: 0.0035, cell: 0.0036, edge: 0.0015, rough: 0.7 });
  f.boots(b, 0.075, { color: C.shoe, sole: C.sole, cuff: null });
  stand(f, { top: '#f3cfd0', rim: '#c98f94' });
  yarn(f, 0.34, 0.07, 0.066);
  yarn(f, -0.36, -0.12, 0.052, { color: '#8fc3ea', dark: '#6aa5d4' });
  bowl(f, -0.32, 0.2, { color: '#5fae8f', food: '#b0713f', r: 0.062 });
  return f;
}
