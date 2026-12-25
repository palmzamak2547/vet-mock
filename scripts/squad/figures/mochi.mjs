import { Figure, body, paw, spot, smooth, mix, rgb, sphere, ellipsoid, rope, outline, blend, within, grow, set, toward, drum, place, front } from '../kit.mjs';
import { stand, grass, flower, bone, ball } from '../props.mjs';

const C = { cream: '#f9e6c6', light: '#fff5e2', tan: '#cf9a62', dark: '#b27d48', ink: '#33211a', green: '#4a7a52', deep: '#325a3c', gold: '#d9ab52', blush: '#f2a688' };

export default function mochi() {
  const f = new Figure('mochi', {
    Head: ['Body', [0, 0.41, 0]], EarL: ['Head', [-0.2, 0.79, -0.01]], EarR: ['Head', [0.16, 0.835, -0.02]],
    Tail1: ['Body', [-0.1, 0.17, -0.1]], Tail2: ['Tail1', [-0.19, 0.2, -0.13]], Tail3: ['Tail2', [-0.225, 0.28, -0.13]],
  });
  const b = body();
  const curl = [[-0.07, 0.15, -0.09, 0.036], [-0.155, 0.16, -0.13, 0.043], [-0.215, 0.205, -0.14, 0.047], [-0.232, 0.275, -0.13, 0.044], [-0.205, 0.33, -0.12, 0.034]];
  const tail = [rope(curl.slice(0, 3)), rope(curl.slice(1, 4)), rope(curl.slice(2))];
  const skin = blend(0.035, b.skin, rope(curl));
  f.add('Body', skin, {
    bind: [...b.bind, ['Tail1', tail[0]], ['Tail2', tail[1]], ['Tail3', tail[2]]],
    color: (x, y, z) => mix(rgb(C.cream), rgb(C.light), smooth(0.13, 0.05, Math.hypot(x, (y - 0.23) * 0.8)) * smooth(0.02, 0.09, z)),
  });
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    f.patch(`Pad${side}`, b.skin, paw(s * 0.234, 0.224, 0.024), { bind: `Arm${side}`, color: C.tan, thick: 0.003, depth: [0.03, 1], cell: 0.0045 });
    for (const dx of [-0.022, 0.022]) f.add(`Toe${side}${dx}`, rope([[s * 0.086 + dx, 0.062, 0.121, 0.003], [s * 0.086 + dx, 0.042, 0.1245, 0.0035], [s * 0.086 + dx, 0.022, 0.12, 0.003]], 2), { bind: `Leg${side}`, color: C.dark, cell: 0.003, rough: 0.6, fuzz: 0, ao: 0 });
  }

  // Head: wide and soft, full cheeks.
  const skull = blend(0.1, ellipsoid([0, 0.675, 0], [0.262, 0.205, 0.218]), ellipsoid([0, 0.572, 0.006], [0.276, 0.168, 0.216]));
  const muzzle = blend(0.03, ellipsoid([-0.034, 0.535, 0.21], [0.062, 0.05, 0.04]), ellipsoid([0.034, 0.535, 0.21], [0.062, 0.05, 0.04]));
  const head = blend(0.028, skull, muzzle);
  const cheek = (x) => { const { p } = spot(head, x, 0.535); return p; };
  f.add('Head', head, {
    bind: 'Head',
    color: (x, y, z) => mix(rgb(C.cream), rgb(C.light), smooth(0.012, -0.012, muzzle(x, y, z))),
    blush: [-0.185, 0.185].map((x) => ({ at: cheek(x), r: 0.06, color: C.blush, power: 0.85 })),
  });
  // One ear hangs, the other folds over.
  const earL = blend(0.03, rope([[-0.17, 0.815, -0.005, 0.045], [-0.245, 0.785, -0.005, 0.062], [-0.295, 0.69, 0.0, 0.074], [-0.31, 0.58, 0.012, 0.066], [-0.3, 0.52, 0.018, 0.05]]));
  const flat = (g, k) => (x, y, z) => { const m = Math.max(Math.abs(x) * 0, 0); return g(x, y, z * k + m) / k ** 0.5; };
  f.add('EarL', flat(earL, 1.45), { bind: 'EarL', color: (x, y) => mix(rgb(C.tan), rgb(C.dark), smooth(0.7, 0.5, y) * 0.5), cell: 0.012 });
  const earR = blend(0.025, rope([[0.13, 0.845, -0.02, 0.05], [0.185, 0.905, -0.02, 0.062], [0.245, 0.925, 0.0, 0.05]]), rope([[0.235, 0.92, 0.0, 0.05], [0.285, 0.875, 0.04, 0.052], [0.29, 0.815, 0.058, 0.04]]));
  f.add('EarR', earR, { bind: 'EarR', color: (x, y, z) => mix(rgb(C.tan), rgb(C.dark), smooth(0.0, 0.06, z) * smooth(0.9, 0.82, y) * 0.55), cell: 0.011 });

  f.eyes(head, { x: 0.108, y: 0.625, size: [0.034, 0.045], color: C.ink, low: '#6a4129' });
  for (const s of [-1, 1]) f.line(`Brow${s}`, head, [[s * 0.082, 0.705], [s * 0.108, 0.715], [s * 0.132, 0.708]], { r: 0.0077, color: '#d2a878' });
  const n = spot(head, 0, 0.572);
  f.add('Nose', blend(0.018, ellipsoid([-0.015, 0.577, n.p[2] + 0.004], [0.021, 0.0155, 0.016]), ellipsoid([0.015, 0.577, n.p[2] + 0.004], [0.021, 0.0155, 0.016]), ellipsoid([0, 0.566, n.p[2] + 0.003], [0.014, 0.0135, 0.014])), { bind: 'Head', color: C.ink, rough: 0.2, fuzz: 0, cell: 0.005, error: 0.0003 });
  f.line('MouthL', head, [[0, 0.555], [-0.004, 0.53], [-0.022, 0.514], [-0.042, 0.518], [-0.052, 0.532]], { r: 0.0052, color: C.ink });
  f.line('MouthR', head, [[0, 0.555], [0.004, 0.53], [0.022, 0.514], [0.042, 0.518], [0.052, 0.532]], { r: 0.0052, color: C.ink });

  // Bandana: a band round the neck and a rounded triangle that lies on the chest.
  const band = within(0.012, grow(b.trunk, 0.014), (x, y, z) => Math.max(y - 0.44, 0.355 - y + 0 * x + 0 * z));
  const tri = outline([[-0.13, 0.405], [0.13, 0.405], [0.085, 0.31], [0.012, 0.243], [-0.012, 0.243], [-0.085, 0.31]]);
  f.add('Bandana', blend(0.012, band, within(0.01, grow(b.trunk, 0.018), (x, y, z) => Math.max(tri(x, y) - 0.012, -z))), {
    color: C.green, rough: 0.8, fuzz: 0.35, cell: 0.008, error: 0.0006,
  });
  f.patch('Print', grow(b.trunk, 0.018), paw(0, 0.312, 0.023), { bind: 'Body', color: C.light, thick: 0.0035, cell: 0.0045, rough: 0.8 });
  f.add('Knot', blend(0.012, sphere([0.135, 0.375, 0.075], 0.024), rope([[0.14, 0.375, 0.08, 0.014], [0.18, 0.395, 0.085, 0.02], [0.205, 0.4, 0.08, 0.012]]), rope([[0.14, 0.37, 0.08, 0.014], [0.18, 0.345, 0.09, 0.021], [0.2, 0.325, 0.09, 0.011]])), { color: C.green, rough: 0.8, fuzz: 0.35, cell: 0.007 });
  // Stethoscope
  const on = (x, y, up = 0.012) => { const p = front(grow(b.trunk, 0.02), x, y); return [p[0], p[1], p[2] + up * 0.3]; };
  f.add('Tube', rope([[-0.11, 0.4, 0.05, 0.0085], [...on(-0.118, 0.33), 0.0085], [...on(-0.09, 0.24), 0.0085], [...on(-0.03, 0.195), 0.0085], [...on(0.045, 0.205), 0.0085], [...on(0.1, 0.27), 0.0085], [...on(0.115, 0.34), 0.0085], [0.11, 0.4, 0.05, 0.0085]]), { color: C.deep, rough: 0.45, fuzz: 0, cell: 0.006 });
  const c = spot(grow(b.trunk, 0.018), -0.035, 0.19);
  f.add('Chestpiece', set(place(drum([0, 0, 0], 0.031, 0.009, 0.005), [0, 0, 0], [90, 0, 0]), c.p, toward(c.n)), { color: C.gold, rough: 0.28, fuzz: 0, cell: 0.005, paint: [{ color: '#f3d58f', d: (x, y, z) => Math.hypot(x - c.p[0], y - c.p[1], z - c.p[2]) - 0.019 }], paintRough: 0.2 });
  stand(f, { top: '#b4d592', rim: '#e6c48f' });
  ball(f, [0.35, 0.062, 0.13], 0.062, { color: '#ef6f5e', band: '#fdf6e6', degrees: [20, 0, 28] });
  bone(f, [-0.33, 0.018, 0.21], [90, 0, 32]);
  grass(f, [[-0.38, 0.02], [0.4, -0.08, 0.9], [0.3, -0.28], [-0.24, -0.34, 0.9], [0.2, 0.33, 0.7]]);
  flower(f, -0.36, -0.14, { h: 0.11 }); flower(f, -0.28, -0.24, { h: 0.085, petal: '#ffd98a', heart: '#d98f35' }); flower(f, 0.4, 0.02, { h: 0.08, petal: '#f9c9d2' });
  return f;
}
