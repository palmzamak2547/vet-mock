import { Figure, held, spot, mix, rgb, smooth, ellipsoid, cone, rope, blend, within, grow, twin, mirror, set, toward, drum, place, ring } from '../kit.mjs';
import { stand, grass, books, branch } from '../props.mjs';

const C = { grey: '#a9a39c', deep: '#7f7871', light: '#cfc9c1', white: '#fdfbf4', ink: '#2b2430', beak: '#f0a13f', foot: '#eb9a3c', gold: '#f0bd3a', vest: '#2f7f55', dark: '#24633f', pink: '#eba3a6' };

export default function hootie() {
  const f = new Figure('hootie', {
    Body: ['Root', [0, 0.13, 0]], Head: ['Body', [0, 0.43, 0]], Jaw: ['Head', [0, 0.57, 0.22]],
    ArmL: ['Body', [-0.17, 0.345, 0]], ArmR: ['Body', [0.17, 0.345, 0]], EarL: ['Head', [-0.15, 0.82, 0.02]], EarR: ['Head', [0.15, 0.82, 0.02]],
    LegL: ['Body', [-0.075, 0.1, 0.01]], LegR: ['Body', [0.075, 0.1, 0.01]], Tail1: ['Body', [0, 0.17, -0.14]], Tail2: ['Tail1', [0, 0.12, -0.18]], Tail3: ['Tail2', [0, 0.09, -0.2]],
  });
  const egg = blend(0.09, ellipsoid([0, 0.24, 0], [0.186, 0.19, 0.16]), ellipsoid([0, 0.335, 0], [0.156, 0.13, 0.138]));
  const wing = held(blend(0.02, ellipsoid([0.205, 0.255, 0.0], [0.042, 0.125, 0.084], [0, 0, 17]), ellipsoid([0.236, 0.165, -0.004], [0.028, 0.066, 0.056], [0, 0, 24])), f.joint('ArmR'));
  const tail = ellipsoid([0, 0.125, -0.165], [0.07, 0.022, 0.075], [-36, 0, 0]);
  const wingBase = twin(wing);
  // Rows of feather tips on the breast.
  const scallop = (x, y) => { const row = Math.round((y - 0.09) / 0.036); const at = 0.09 + row * 0.036; const u = x - Math.round(x / 0.044 - (row & 1) * 0.5) * 0.044 - (row & 1) * 0.022; return Math.abs(Math.hypot(u, y - at - 0.012) - 0.0165) - 0.0024 + (y - at > 0.004 ? 0.02 : 0); };
  f.add('Body', blend(0.028, egg, wingBase, tail), {
    bind: [['Body', egg], ['ArmL', mirror(wing)], ['ArmR', wing], ['Tail1', tail]], cell: 0.0105, fuzz: 0.8,
    color: (x, y, z) => mix(rgb(C.grey), rgb(C.deep), 0.8 * smooth(0.02, -0.004, wingBase(x, y, z)) * smooth(0.27, 0.13, y)),
    paint: [{ color: C.white, d: (x, y, z) => (z > 0 ? Math.hypot(x / 0.98, (y - 0.19) / 1.2) - 0.125 : 1) }],
  });
  f.patch('Feathers', egg, (x, y) => Math.max(scallop(x, y), Math.hypot(x / 0.98, (y - 0.17) / 1.1) - 0.1, y - 0.205), { bind: 'Body', color: C.light, thick: 0.002, edge: 0.0012, cell: 0.0036, ao: 0.6, fuzz: 0.5 });

  const skull = blend(0.1, ellipsoid([0, 0.66, 0], [0.262, 0.208, 0.214]), ellipsoid([0, 0.58, 0.004], [0.276, 0.17, 0.212]));
  const horn = (s) => blend(0.014, rope([[s * 0.1, 0.8, 0.05, 0.05], [s * 0.168, 0.862, 0.036, 0.04], [s * 0.238, 0.925, 0.02, 0.011]]), rope([[s * 0.13, 0.8, 0.04, 0.045], [s * 0.2, 0.828, 0.026, 0.034], [s * 0.262, 0.862, 0.012, 0.01]]));
  f.add('Head', blend(0.03, skull, horn(-1), horn(1)), {
    bind: [['Head', skull], ['EarL', horn(-1)], ['EarR', horn(1)]], fuzz: 0.8,
    color: (x, y) => mix(rgb(C.grey), rgb(C.deep), smooth(0.15, 0.24, Math.abs(x)) * smooth(0.8, 0.85, y)), cell: 0.0115,
    blush: [-0.205, 0.205].map((x) => ({ at: spot(skull, x, 0.546).p, r: 0.05, color: C.pink, power: 0.8 })),
  });
  f.patch('Disc', skull, (x, y) => Math.min(Math.hypot(x - 0.098, y - 0.636), Math.hypot(x + 0.098, y - 0.636)) - 0.094, { color: C.white, thick: 0.004, cell: 0.0085, edge: 0.006, fuzz: 0.7 });
  f.eyes(grow(skull, 0.004), { x: 0.098, y: 0.636, size: [0.042, 0.049], color: C.ink, low: '#6a4a52' });
  const n = spot(skull, 0, 0.585).p[2];
  f.add('Beak', blend(0.012, ellipsoid([0, 0.598, n + 0.006], [0.021, 0.026, 0.022]), cone([0, 0.588, n + 0.018], [0, 0.557, n + 0.02], 0.0155, 0.006)), { bind: 'Head', color: C.beak, rough: 0.32, fuzz: 0, cell: 0.006 });
  // Round reading glasses.
  for (const s of [-1, 1]) {
    const q = spot(skull, s * 0.098, 0.636);
    const m = toward([q.n[0] * 0.8, q.n[1] * 0.3, q.n[2]].map((v, _, a) => v / Math.hypot(...a)));
    f.add(`Rim${s}`, set(place(ring([0, 0, 0], 0.077, 0.0078), [0, 0, 0], [90, 0, 0]), q.p.map((v, i) => v + q.n[i] * 0.026), m), { bind: 'Head', color: C.gold, rough: 0.25, fuzz: 0, cell: 0.006, error: 0.0005 });
    f.add(`Arm${s}`, rope([[s * 0.178, 0.645, 0.168, 0.0062], [s * 0.244, 0.655, 0.09, 0.0062], [s * 0.275, 0.655, 0.0, 0.0062]]), { bind: 'Head', color: C.gold, rough: 0.25, fuzz: 0, cell: 0.0052 });
  }
  f.add('Bridge', rope([[-0.024, 0.65, n + 0.032, 0.0066], [0, 0.66, n + 0.039, 0.0066], [0.024, 0.65, n + 0.032, 0.0066]]), { bind: 'Head', color: C.gold, rough: 0.25, fuzz: 0, cell: 0.005 });

  const neck = (x, y, z) => (z > 0 ? (y - 0.305) * 0.62 - Math.abs(x) : -1);
  f.add('Vest', within(0.009, grow(egg, 0.015), (x, y, z) => Math.max(0.222 - y - Math.max(0, 0.05 - Math.abs(x)) * (z > 0 ? 0.5 : 0), y - 0.44, neck(x, y, z) * 0.85)), { color: C.vest, rough: 0.82, fuzz: 0.35, cell: 0.006, error: 0.0006, paint: [{ color: C.dark, d: (x, y, z) => (z > 0 ? Math.min(Math.abs(Math.abs(x) - (y - 0.305) * 0.62) * 0.85 - 0.0085 + (y < 0.3 ? 1 : 0), Math.max(Math.abs(x) - 0.0026, y - 0.305)) : 1) }] });
  for (const [i, y] of [0.282, 0.242].entries()) { const q = spot(grow(egg, 0.016), 0.016, y); f.add(`Button${i}`, set(place(drum([0, 0, 0], 0.0115, 0.0055, 0.0035), [0, 0, 0], [90, 0, 0]), q.p, toward(q.n)), { color: C.gold, rough: 0.22, fuzz: 0, cell: 0.0042 }); }
  for (const s of [-1, 1]) {
    const toe = (dx, dz) => cone([s * 0.075, 0.028, 0.045], [s * 0.075 + dx, 0.0185, 0.045 + dz], 0.022, 0.017);
    f.add(`Foot${s}`, blend(0.012, ellipsoid([s * 0.075, 0.045, 0.03], [0.036, 0.034, 0.04]), toe(-0.034, 0.07), toe(0, 0.084), toe(0.034, 0.07)), { bind: s < 0 ? 'LegL' : 'LegR', color: C.foot, rough: 0.5, fuzz: 0.1, cell: 0.0085 });
  }
  stand(f, { top: '#b79a7c', rim: '#7f6047' });
  books(f, 0.35, -0.02, ['#4f7fae', '#d96a55', '#e9b64f'], -18);
  books(f, -0.35, 0.12, ['#5a9b76'], 24);
  branch(f, [[-0.32, -0.01, -0.22, 0.03], [-0.36, 0.12, -0.22, 0.023], [-0.33, 0.24, -0.2, 0.016], [-0.39, 0.33, -0.18, 0.01]], [[-0.43, 0.35, -0.17, 156, 1], [-0.36, 0.39, -0.18, 100, 1.05], [-0.29, 0.27, -0.18, 26, 0.95], [-0.42, 0.21, -0.19, 168, 0.95]], { leaf: '#d98f45', tip: '#f0bd62', bark: '#8f6b4c' });
  grass(f, [[0.25, 0.32, 0.7], [-0.22, -0.35, 0.8], [0.3, -0.3, 0.9]], { color: '#8a9b5c', tip: '#c3c47e' });
  return f;
}
