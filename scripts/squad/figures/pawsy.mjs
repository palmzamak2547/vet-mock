import { Figure, body, spot, mix, rgb, smooth, ellipsoid, rope, outline, blend, grow, any, paw, set, toward, drum, place, front } from '../kit.mjs';
import { stand, bone, bowl, ball } from '../props.mjs';

const C = { fur: '#dc9a58', deep: '#9c5a30', ear: '#b0693c', cream: '#fff3da', ink: '#2f211b', coat: '#fdfcf8', shirt: '#cfe2f3', navy: '#44546c', tube: '#3f78d8', steel: '#d3d8de', shoe: '#c97f35', pink: '#f0957e', badge: '#8fc1f0' };

export default function pawsy() {
  const f = new Figure('pawsy', {
    EarL: ['Head', [-0.22, 0.77, -0.01]], EarR: ['Head', [0.22, 0.77, -0.01]],
    Tail1: ['Body', [0.06, 0.18, -0.12]], Tail2: ['Tail1', [0.16, 0.2, -0.17]], Tail3: ['Tail2', [0.22, 0.27, -0.17]],
  });
  const b = body();
  f.add('Body', b.skin, { bind: b.bind, color: C.fur, fuzz: 0.6 });
  const line = [[0.03, 0.165, -0.1, 0.034], [0.13, 0.18, -0.165, 0.038], [0.205, 0.245, -0.175, 0.038], [0.245, 0.34, -0.16, 0.022]];
  f.add('Tail', rope(line), { bind: [['Tail1', rope(line.slice(0, 2))], ['Tail2', rope(line.slice(1, 3))], ['Tail3', rope(line.slice(2))]], soft: 0.045, color: C.fur, fuzz: 0.7, cell: 0.0095, paint: [{ color: C.cream, d: (x, y) => 0.292 - y }] });

  const skull = blend(0.1, ellipsoid([0, 0.668, 0], [0.258, 0.205, 0.215]), ellipsoid([0, 0.572, 0.004], [0.268, 0.166, 0.214]));
  const muzzle = blend(0.04, ellipsoid([-0.034, 0.542, 0.205], [0.062, 0.052, 0.05]), ellipsoid([0.034, 0.542, 0.205], [0.062, 0.052, 0.05]));
  const head = blend(0.035, skull, muzzle);
  f.add('Head', head, {
    bind: 'Head', color: C.fur, fuzz: 0.6, cell: 0.0115,
    paint: [{ color: C.cream, d: (x, y, z) => Math.min(Math.max(Math.abs(x) - 0.019 - smooth(0.68, 0.56, y) * 0.03 - smooth(0.76, 0.88, y) * 0.01 + smooth(0.02, -0.13, z) * 0.04, 0.54 - y, -z - 0.14), Math.hypot(x / 1.22, (y - 0.532) / 0.96) - 0.078 + (z < 0.1 ? 1 : 0)) }],
    blush: [-0.182, 0.182].map((x) => ({ at: spot(head, x, 0.55).p, r: 0.056, color: C.pink, power: 0.8 })),
  });
  const flat = (g, k) => (x, y, z) => g(x, y, z * k) / k ** 0.5;
  for (const s of [-1, 1]) {
    const ear = flat(rope([[s * 0.17, 0.81, -0.006, 0.046], [s * 0.25, 0.775, -0.006, 0.062], [s * 0.298, 0.67, 0.0, 0.08], [s * 0.302, 0.56, 0.01, 0.074], [s * 0.288, 0.49, 0.014, 0.052]]), 1.45);
    f.add(`Ear${s < 0 ? 'L' : 'R'}`, ear, { bind: s < 0 ? 'EarL' : 'EarR', color: (x, y) => mix(rgb(C.ear), rgb(C.deep), smooth(0.66, 0.46, y) * 0.8), fuzz: 0.8 });
  }
  f.eyes(head, { x: 0.112, y: 0.632, size: [0.037, 0.047], color: C.ink });
  for (const s of [-1, 1]) f.line(`Brow${s}`, head, [[s * 0.09, 0.707], [s * 0.114, 0.718], [s * 0.137, 0.709]], { r: 0.0084, color: C.deep });
  const n = spot(head, 0, 0.575);
  f.add('Nose', blend(0.02, ellipsoid([-0.015, 0.583, n.p[2] + 0.004], [0.0235, 0.0165, 0.018]), ellipsoid([0.015, 0.583, n.p[2] + 0.004], [0.0235, 0.0165, 0.018]), ellipsoid([0, 0.571, n.p[2] + 0.003], [0.0155, 0.0145, 0.015])), { bind: 'Head', color: C.ink, rough: 0.18, fuzz: 0, cell: 0.005, error: 0.0003 });
  f.line('MouthL', head, [[0, 0.557], [-0.004, 0.532], [-0.022, 0.516], [-0.045, 0.525]], { r: 0.0055, color: C.ink });
  f.line('MouthR', head, [[0, 0.557], [0.004, 0.532], [0.022, 0.516], [0.045, 0.525]], { r: 0.0055, color: C.ink });
  f.laugh(head, 0.5185, 0.0225, 0.032, { lip: null, thick: 0.002, under: (u) => 0.516 + 0.012 * (u / 0.022 - 1) ** 2 });

  // White coat over a pale shirt and navy trousers.
  f.dress('Trousers', b, any(b.waist(0, 0.24), b.leggings(0.07)), { color: C.navy, thick: 0.01 });
  f.dress('Shirt', b, (x, y, z) => Math.max(b.waist(0.25, 0.43)(x, y, z), -z, Math.abs(x) - 0.08), { color: C.shirt, thick: 0.01, on: b.trunk, cell: 0.009 });
  const open = (x, y, z) => (z > 0 ? 0.008 + Math.max(0, y - 0.262) * 0.44 + Math.max(0, 0.2 - y) * 0.35 - Math.abs(x) : -1);
  const coat = any(b.waist(0.118, 0.42, 0.04), b.sleeve(0.78));
  f.dress('Coat', b, (x, y, z) => Math.max(coat(x, y, z), open(x, y, z) * 0.9), { color: C.coat, thick: 0.02, on: blend(0.035, b.trunk, b.arms), cell: 0.006 });
  const cloth = grow(b.trunk, 0.021);
  for (const s of [-1, 1]) {
    f.patch(`Lapel${s}`, cloth, outline([[s * 0.012, 0.272], [s * 0.06, 0.302], [s * 0.082, 0.35], [s * 0.07, 0.361], [s * 0.094, 0.374], [s * 0.096, 0.43], [s * 0.056, 0.43]]), { bind: 'Body', color: '#eef1f5', thick: 0.0075, cell: 0.007, rough: 0.82, fuzz: 0.3 });
    f.patch(`Pocket${s}`, cloth, outline([[s * 0.06, 0.222], [s * 0.118, 0.222], [s * 0.118, 0.17], [s * 0.06, 0.17]]), { bind: 'Body', color: '#f4f6f8', thick: 0.0055, cell: 0.006, rough: 0.82, fuzz: 0.3 });
  }
  f.patch('Badge', cloth, outline([[0.07, 0.3], [0.112, 0.3], [0.112, 0.256], [0.07, 0.256]]), { bind: 'Body', color: C.badge, thick: 0.0065, cell: 0.0042, rough: 0.4, });
  f.patch('Print', grow(cloth, 0.006), paw(0.091, 0.275, 0.0125), { bind: 'Body', color: '#ffffff', thick: 0.0035, cell: 0.0034, edge: 0.0015, rough: 0.5 });
  const over = (x, y, up = 0.031) => [...front(grow(b.trunk, up), x, y), 0.0078];
  f.add('Tube', rope([[-0.09, 0.42, 0.045, 0.0078], over(-0.092, 0.35), over(-0.055, 0.29), over(0.0, 0.268), over(0.05, 0.29), over(0.088, 0.35), [0.088, 0.42, 0.045, 0.0078]]), { color: C.tube, rough: 0.35, fuzz: 0, cell: 0.0055 });
  const c = spot(grow(b.trunk, 0.034), 0, 0.25);
  f.add('Chestpiece', set(place(drum([0, 0, 0], 0.024, 0.009, 0.005), [0, 0, 0], [90, 0, 0]), c.p, toward(c.n)), { color: C.steel, rough: 0.2, fuzz: 0, cell: 0.005, paint: [{ color: C.tube, d: (x, y) => Math.hypot(x - c.p[0], y - c.p[1]) - 0.0125 }] });
  f.boots(b, 0.068, { color: C.shoe, sole: C.cream, cuff: null });
  stand(f, { top: '#b9d8e6', rim: '#7ba3b8' });
  bowl(f, 0.34, 0.14, { color: '#e2645a' });
  bone(f, [-0.33, 0.018, 0.2], [90, 0, -28]);
  ball(f, [-0.36, 0.05, -0.08], 0.05, { color: '#ffd45e', band: '#3f78d8', degrees: [10, 0, -24] });
  return f;
}
