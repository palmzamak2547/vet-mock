import { Figure, body, spot, mix, rgb, smooth, ellipsoid, rope, outline, blend, grow, any, set, toward, drum, place, starPoints, front } from '../kit.mjs';
import { stand, grass, flower, hay, hurdle, apple } from '../props.mjs';

const C = { coat: '#b86f48', deep: '#8a4c2e', cream: '#fbe6c6', mane: '#f7dfa4', shade: '#e3bd74', ink: '#33211a', pink: '#f0a896', jacket: '#3f7350', lapel: '#335f42', shirt: '#fdfbf4', gold: '#ecc257', boot: '#8a5231', sole: '#66391f', hoof: '#6a4230', tube: '#8b8f98', steel: '#d3d8de' };
const lock = (...points) => rope(points, 5, 0.01);

export default function clover() {
  const f = new Figure('clover', {
    EarL: ['Head', [-0.15, 0.85, 0]], EarR: ['Head', [0.15, 0.85, 0]], Mane: ['Head', [0, 0.84, -0.08]],
    Tail1: ['Body', [-0.03, 0.2, -0.13]], Tail2: ['Tail1', [-0.11, 0.15, -0.2]], Tail3: ['Tail2', [-0.17, 0.09, -0.21]],
  });
  const b = body({ torso: [[0, 0.262, 0], [0.145, 0.17, 0.124]], belly: [[0, 0.22, 0.004], [0.156, 0.13, 0.135]], leg: { x: 0.08, z: 0, r: 0.064, foot: [0.07, 0.05, 0.09], fz: 0.026 } });
  const hoof = (x, y, z) => 0.222 - Math.abs(x) + (y - 0.22) * 0.55 + z * 0;
  f.add('Body', b.skin, { bind: b.bind, color: C.coat, fuzz: 0.5, paint: [{ color: C.hoof, d: hoof }], paintRough: 0.4 });

  const skull = blend(0.1, ellipsoid([0, 0.685, -0.005], [0.236, 0.19, 0.205]), ellipsoid([0, 0.58, 0.0], [0.246, 0.165, 0.205]));
  const muzzle = blend(0.04, ellipsoid([0, 0.53, 0.19], [0.112, 0.074, 0.082]), ellipsoid([0, 0.585, 0.17], [0.085, 0.07, 0.07]));
  const head = blend(0.045, skull, muzzle);
  f.add('Head', head, {
    bind: 'Head', color: C.coat, cell: 0.0105,
    paint: [
      { color: C.cream, d: (x, y, z) => Math.max(ellipsoid([0, 0.522, 0.215], [0.108, 0.078, 0.09])(x, y, z)) },
    ],
    blush: [-0.175, 0.175].map((x) => ({ at: spot(head, x, 0.575).p, r: 0.055, color: '#ee8f73', power: 0.75 })),
  });
  f.patch('Star', head, (x, y) => star(x, y - 0.728) - 0.003, { color: '#fffdf6', thick: 0.0035, cell: 0.0045 });
  for (const s of [-1, 1]) f.patch(`Nostril${s}`, head, (x, y) => Math.hypot((x - s * 0.045) / 0.8, (y - 0.571) / 1.15) - 0.0095, { color: '#a96a52', thick: 0.002, edge: 0.001, cell: 0.0035, ao: 0, fuzz: 0 });
  f.laugh(head, 0.513, 0.036, 0.027, { lip: C.ink });
  f.eyes(head, { x: 0.112, y: 0.655, size: [0.036, 0.045], color: C.ink, lash: true });
  for (const s of [-1, 1]) f.line(`Brow${s}`, head, [[s * 0.09, 0.725], [s * 0.112, 0.735], [s * 0.133, 0.727]], { r: 0.0077, color: C.deep });
  for (const s of [-1, 1]) {
    const m = [4, s * 12, s * -13];
    f.add(`Ear${s < 0 ? 'L' : 'R'}`, blend(0.02, ellipsoid([s * 0.172, 0.925, -0.005], [0.044, 0.09, 0.034], m), ellipsoid([s * 0.187, 0.985, -0.002], [0.019, 0.045, 0.018], m)), { bind: s < 0 ? 'EarL' : 'EarR', color: C.coat, cell: 0.0095, paint: [{ color: C.pink, d: (x, y, z) => (z > 0.004 ? ellipsoid([s * 0.17, 0.925, 0.025], [0.026, 0.062, 0.05], m)(x, y, z) : 1) }] });
  }
  // A mane in thick locks: a fringe swept to one side, and the rest down the neck.
  const fringe = [
    lock([-0.06, 0.875, 0.02, 0.046], [0.02, 0.905, 0.1, 0.05], [0.12, 0.85, 0.165, 0.04], [0.185, 0.765, 0.15, 0.014]),
    lock([-0.07, 0.88, 0.03, 0.046], [-0.01, 0.9, 0.12, 0.046], [0.055, 0.84, 0.19, 0.034], [0.1, 0.79, 0.203, 0.011]),
    lock([-0.05, 0.885, -0.02, 0.05], [0.05, 0.93, 0.03, 0.052], [0.15, 0.905, 0.07, 0.042], [0.232, 0.83, 0.07, 0.013]),
    lock([-0.06, 0.88, 0.03, 0.044], [-0.1, 0.875, 0.1, 0.042], [-0.155, 0.81, 0.135, 0.032], [-0.185, 0.745, 0.12, 0.011]),
  ];
  const back = [[-0.02, 0.89, -0.05, 0.07], [-0.05, 0.86, -0.15, 0.078], [-0.09, 0.75, -0.21, 0.08], [-0.14, 0.62, -0.205, 0.072], [-0.18, 0.5, -0.165, 0.052], [-0.215, 0.42, -0.12, 0.018]];
  const locks = [
    lock([-0.12, 0.78, -0.13, 0.055], [-0.215, 0.71, -0.13, 0.05], [-0.275, 0.62, -0.1, 0.036], [-0.315, 0.55, -0.075, 0.011]),
    lock([-0.13, 0.67, -0.15, 0.055], [-0.225, 0.59, -0.135, 0.048], [-0.275, 0.49, -0.105, 0.034], [-0.32, 0.43, -0.085, 0.011]),
    lock([0.02, 0.8, -0.18, 0.06], [0.07, 0.68, -0.225, 0.058], [0.08, 0.55, -0.215, 0.045], [0.12, 0.45, -0.19, 0.014]),
  ];
  const tint = (x, y, z) => mix(rgb(C.mane), rgb(C.shade), 0.55 * smooth(0.2, 0.9, 0.5 + 0.5 * Math.sin(x * 58 + y * 46 + z * 30)));
  f.add('Mane', blend(0.012, ...fringe, rope(back), ...locks), { bind: [['Head', blend(0.02, skull, ...fringe)], ['Mane', any(rope(back.slice(2)), ...locks)]], soft: 0.03, color: tint, rough: 0.5, fuzz: 0.4, cell: 0.0115, error: 0.0016 });
  const tail = [[0.0, 0.215, -0.11, 0.032], [-0.07, 0.2, -0.18, 0.048], [-0.14, 0.13, -0.21, 0.052], [-0.2, 0.055, -0.2, 0.03], [-0.255, 0.04, -0.18, 0.01]];
  f.add('Tail', blend(0.014, rope(tail), lock([-0.06, 0.19, -0.18, 0.04], [-0.09, 0.11, -0.225, 0.042], [-0.1, 0.04, -0.215, 0.026], [-0.13, 0.016, -0.2, 0.01])), { bind: [['Tail1', rope(tail.slice(0, 2))], ['Tail2', rope(tail.slice(1, 3))], ['Tail3', rope(tail.slice(2))]], soft: 0.04, color: tint, rough: 0.5, fuzz: 0.4, cell: 0.0105 });

  // Shirt, then a riding jacket cut to show it, with gold buttons.
  f.dress('Shirt', b, (x, y, z) => Math.max(b.waist(0.29, 0.43)(x, y, z), -z, Math.abs(x) - 0.07), { color: C.shirt, thick: 0.009, on: b.trunk, cell: 0.009 });
  const neck = (x, y, z) => (z > 0 ? (y - 0.285) * 0.42 - Math.abs(x) : -1);
  const jacket = any(b.waist(0.165, 0.42), b.sleeve(0.8));
  f.dress('Jacket', b, (x, y, z) => Math.max(jacket(x, y, z), neck(x, y, z) * 0.9), {
    color: C.jacket, thick: 0.019, on: blend(0.035, b.trunk, b.arms), cell: 0.0078, error: 0.0009,
    paint: [{ color: C.lapel, d: (x, y, z) => (z > 0 ? Math.min(Math.max(Math.abs(x - 0.004) - 0.0026, y - 0.29), Math.max(Math.abs(Math.abs(x) - 0.083) - 0.029, Math.abs(y - 0.214) - 0.0035)) : 1) }],
  });
  const cloth = grow(b.trunk, 0.02);
  for (const s of [-1, 1]) f.patch(`Lapel${s}`, cloth, outline([[s * 0.006, 0.292], [s * 0.052, 0.305], [s * 0.076, 0.35], [s * 0.066, 0.36], [s * 0.088, 0.372], [s * 0.09, 0.43], [s * 0.054, 0.43]]), { bind: 'Body', color: C.lapel, thick: 0.007, cell: 0.007, rough: 0.82, fuzz: 0.3 });
  for (const [i, y] of [0.262, 0.222].entries()) for (const s of [-1, 1]) { const q = spot(cloth, s * 0.028, y); f.add(`Button${s}${i}`, set(place(drum([0, 0, 0], 0.0105, 0.0055, 0.0035), [0, 0, 0], [90, 0, 0]), q.p, toward(q.n)), { color: C.gold, rough: 0.22, fuzz: 0, cell: 0.0042 }); }
  f.boots(b, 0.112, { color: C.boot, sole: C.sole, paint: [{ color: C.sole, d: (x, y) => Math.abs(y - 0.066) - 0.006 }] });
  const over = (x, y, up = 0.03) => [...front(grow(b.trunk, up), x, y), 0.0072];
  f.add('Tube', rope([[-0.085, 0.42, 0.045, 0.0072], over(-0.094, 0.35), over(-0.078, 0.292), over(-0.05, 0.27)]), { color: C.tube, rough: 0.35, fuzz: 0, cell: 0.0055 });
  f.add('Tube2', rope([[0.085, 0.42, 0.045, 0.0072], over(0.096, 0.36), over(0.1, 0.315)]), { color: C.tube, rough: 0.35, fuzz: 0, cell: 0.0055 });
  const c = spot(grow(b.trunk, 0.031), 0.1, 0.298);
  f.add('Chestpiece', set(place(drum([0, 0, 0], 0.019, 0.008, 0.004), [0, 0, 0], [90, 0, 0]), c.p, toward(c.n)), { color: C.steel, rough: 0.2, fuzz: 0, cell: 0.005 });
  stand(f, { top: '#a4cc85', rim: '#b98a5c' });
  hurdle(f, { x: [0.2, 0.42], z: -0.17, turn: -22 });
  hay(f, -0.33, 0.02, 34, { s: 0.92 });
  apple(f, [0.34, 0.037, 0.19], 0.037);
  grass(f, [[0.42, 0.08, 0.8], [-0.3, 0.27, 0.8], [0.18, 0.37, 0.7], [-0.25, -0.35]]);
  flower(f, -0.38, 0.2, { h: 0.08 }); flower(f, 0.27, 0.29, { h: 0.07, petal: '#f9c9d2' });
  return f;
}
const star = outline(starPoints(0.034, 0.52));
