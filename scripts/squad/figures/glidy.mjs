import { Figure, POSE, body, spot, mix, rgb, smooth, sphere, ellipsoid, rope, outline, blend, grow, box, place, front, any, twin } from '../kit.mjs';
import { stand, grass, flower, branch, apple } from '../props.mjs';

const C = { fur: '#c3c7dc', dark: '#625a6e', cream: '#fdf5e6', pink: '#f8b6b4', ink: '#2f1d1a', vest: '#dcc49c', trim: '#6d8a5e', leather: '#9a6442', strap: '#83512f', gold: '#e8bd5c' };

const back = (z) => Math.max(0, 0.06 - z) ** 2 * 9 + Math.max(0, 0.06 - z) * 0.25;

export default function glidy() {
  const f = new Figure('glidy', {
    EarL: ['Head', [-0.2, 0.79, -0.01]], EarR: ['Head', [0.2, 0.79, -0.01]],
    Tail1: ['Body', [-0.09, 0.15, -0.12]], Tail2: ['Tail1', [-0.22, 0.15, -0.17]], Tail3: ['Tail2', [-0.3, 0.24, -0.17]],
  });
  const b = body({ torso: [[0, 0.255, 0], [0.148, 0.17, 0.128]], belly: [[0, 0.205, 0.008], [0.172, 0.125, 0.145]], leg: { x: 0.09, z: 0, r: 0.06, foot: [0.066, 0.036, 0.088], fz: 0.034 } });
  // The skin fold a glider sails on, from wrist to ankle.
  const fold = (x, y, z) => {
    const u = Math.abs(x);
    const d = Math.max(u - 0.2 + (0.2 - y) * 0.42 - Math.sin(Math.max(0, Math.min(1, (y - 0.06) / 0.18)) * Math.PI) * -0.022, y - 0.3 + (u - 0.1) * 0.55, 0.075 - y);
    const a = Math.abs(z - 0.012 - (u - 0.12) * 0.12) - 0.009;
    return Math.hypot(Math.max(d + 0.006, 0), Math.max(a, 0)) + Math.min(0, Math.max(d + 0.006, a)) - 0.005;
  };
  // The same fold with the arms held out, as a sail between the wrist, the flank and the ankle.
  const sail = twin((x, y, z) => {
    const edge = outline([[0.08, 0.345], [0.268, 0.345], [0.232, 0.285], [0.198, 0.215], [0.162, 0.13], [0.125, 0.06], [0.07, 0.06]])(x, y);
    const a = Math.abs(z - 0.012 - (x - 0.12) * 0.16) - 0.009;
    return Math.hypot(Math.max(edge + 0.006, 0), Math.max(a, 0)) + Math.min(0, Math.max(edge + 0.006, a)) - 0.005;
  });
  const skin = blend(0.02, b.skin, POSE.out ? sail : fold);
  const hands = twin(sphere([0.236, 0.226, 0.037], 0.0585));
  f.add('Body', skin, {
    bind: b.bind, soft: 0.034,
    color: (x, y, z) => mix(rgb(C.fur), rgb(C.cream), smooth(0.12, 0.075, Math.hypot(x, (y - 0.2) * 0.75)) * smooth(0.02, 0.07, z)),
    paint: [{ color: C.pink, d: (x, y, z) => Math.min(hands(x, y, z), Math.max(y - 0.052, 0.03 - z)) }, { color: C.cream, d: (x, y, z, q, made) => Math.max(sail(...made) - 0.004, 0.185 - Math.abs(made[0]) + Math.max(0, 0.2 - made[1]) * 0.45) }],
  });
  for (const s of [-1, 1]) {
    for (const [i, a] of [-0.6, 0, 0.6].entries()) f.add(`Finger${s}${i}`, rope([[s * 0.255, 0.21, 0.055, 0.017], [s * (0.27 + 0.014 * Math.cos(a)), 0.185 + 0.01 * Math.abs(a), 0.065 + a * 0.04, 0.0135]], 1), { bind: s < 0 ? 'ArmL' : 'ArmR', color: C.pink, cell: 0.008 });
    for (const dx of [-0.032, 0, 0.032]) f.add(`Toe${s}${dx}`, sphere([s * 0.092 + dx, 0.03, 0.112 - Math.abs(dx) * 0.35], 0.021), { bind: s < 0 ? 'LegL' : 'LegR', color: C.pink, cell: 0.008 });
  }
  // A tail as long as the glider, made of soft locks.
  const curl = [[-0.06, 0.14, -0.11, 0.045], [-0.16, 0.115, -0.165, 0.072], [-0.265, 0.155, -0.185, 0.088], [-0.31, 0.26, -0.175, 0.09], [-0.265, 0.355, -0.155, 0.074], [-0.2, 0.365, -0.14, 0.046]];
  const locks = [[-0.375, 0.2, -0.175], [-0.395, 0.285, -0.17], [-0.36, 0.37, -0.16], [-0.29, 0.425, -0.145], [-0.31, 0.105, -0.185]].map(([x, y, z], i) => ellipsoid([x, y, z], [0.045, 0.026, 0.034], [0, 0, [-22, 12, 48, 84, -52][i] + 180]));
  f.add('Tail', blend(0.03, rope(curl), ...locks), { bind: [['Tail1', rope(curl.slice(0, 2))], ['Tail2', rope(curl.slice(1, 4))], ['Tail3', rope(curl.slice(3))]], color: (x, y) => mix(rgb(C.fur), rgb('#aeb2cb'), smooth(0.3, 0.1, y)), soft: 0.05, fuzz: 0.9 });

  const skull = blend(0.1, ellipsoid([0, 0.665, 0], [0.262, 0.2, 0.215]), ellipsoid([0, 0.575, 0.004], [0.288, 0.165, 0.215]));
  const tufts = any(...[-1, 1].flatMap((s) => [ellipsoid([s * 0.27, 0.53, 0.02], [0.05, 0.027, 0.05], [0, 0, s * -22]), ellipsoid([s * 0.248, 0.485, 0.02], [0.045, 0.024, 0.046], [0, 0, s * -38])]));
  const head = blend(0.022, skull, tufts);
  const stripe = (x, y, z) => (z < -0.02 ? Math.abs(x) - 0.05 : Math.max(Math.abs(x) - 0.012 - (y - 0.62) * 0.21, 0.63 - y));
  f.add('Head', head, {
    bind: 'Head', color: C.fur, fuzz: 0.8,
    paint: [{ color: C.dark, d: stripe }, { color: C.cream, d: (x, y, z) => (y - 0.588 - 0.045 * Math.cos(Math.min(1, Math.abs(Math.abs(x) - 0.125) / 0.11) * Math.PI * 0.5) + Math.max(0, 0.05 - Math.abs(x)) * 0.5 + back(z)) / (z < 0.06 ? 1.5 : 1) }],
    blush: [-0.196, 0.196].map((x) => ({ at: spot(head, x, 0.53).p, r: 0.056, color: '#f4a29c', power: 0.85 })),
  });
  for (const s of [-1, 1]) {
    const m = [0, s * 20, s * -26];
    const cup = ellipsoid([s * 0.268, 0.865, -0.012], [0.098, 0.118, 0.034], m);
    f.add(`Ear${s < 0 ? 'L' : 'R'}`, blend(0.02, cup, ellipsoid([s * 0.2, 0.79, -0.01], [0.05, 0.05, 0.04])), { bind: s < 0 ? 'EarL' : 'EarR', color: C.fur, cell: 0.0115, fuzz: 0.7, paint: [{ color: C.pink, d: (x, y, z) => (z > -0.004 + Math.abs(x - s * 0.268) * 0.1 ? ellipsoid([s * 0.264, 0.858, 0.02], [0.066, 0.086, 0.06], m)(x, y, z) : 1) }] });
  }
  f.eyes(head, { x: 0.122, y: 0.618, size: [0.056, 0.062], color: C.ink, low: '#7a4a35', depth: 0.026 });
  for (const s of [-1, 1]) f.line(`Brow${s}`, head, [[s * 0.1, 0.703], [s * 0.126, 0.712], [s * 0.15, 0.703]], { r: 0.0077, color: C.dark });
  const n = spot(head, 0, 0.563);
  f.add('Nose', blend(0.012, ellipsoid([-0.01, 0.566, n.p[2] + 0.004], [0.017, 0.012, 0.013]), ellipsoid([0.01, 0.566, n.p[2] + 0.004], [0.017, 0.012, 0.013])), { bind: 'Head', color: '#ee8f8f', rough: 0.3, fuzz: 0, cell: 0.005 });
  f.line('MouthL', head, [[0, 0.552], [-0.003, 0.541], [-0.019, 0.533], [-0.037, 0.541]], { r: 0.0045, color: C.ink });
  f.line('MouthR', head, [[0, 0.552], [0.003, 0.541], [0.019, 0.533], [0.037, 0.541]], { r: 0.0045, color: C.ink });
  f.laugh(head, 0.5355, 0.019, 0.026, { lip: null, thick: 0.002, under: (u) => 0.533 + 0.008 * (u / 0.019 - 1) ** 2 });

  // Field vest, open in front, and a satchel across it.
  const open = (x, y, z) => (z > 0 ? 0.045 + (0.4 - y) * 0.16 - Math.abs(x) : -1);
  const vest = (x, y, z) => Math.max(b.waist(0.2, 0.42)(x, y, z), open(x, y, z));
  f.dress('Vest', b, vest, { color: C.vest, thick: 0.015, on: b.trunk, cell: 0.0085, paint: [{ color: C.trim, d: (x, y, z) => Math.min(y - 0.214, z > 0 ? Math.abs(Math.abs(x) - 0.045 - (0.4 - y) * 0.16) - 0.0125 : 1) }] });
  const vestOn = grow(b.trunk, 0.016);
  f.patch('Pocket', vestOn, outline([[-0.13, 0.3], [-0.085, 0.3], [-0.085, 0.262], [-0.13, 0.262]]), { bind: 'Body', color: '#cdb288', thick: 0.006, cell: 0.0065, rough: 0.85, fuzz: 0.3 });
  const over = (x, y, up = 0.02) => [...front(grow(b.trunk, up), x, y), 0.0095];
  f.add('Strap', rope([[-0.1, 0.4, 0.03, 0.0095], over(-0.07, 0.355), over(0.0, 0.285), over(0.07, 0.225), [0.145, 0.18, 0.105, 0.0095]]), { color: C.strap, rough: 0.55, fuzz: 0, cell: 0.007 });
  const bag = { at: [0.15, 0.145, 0.122], m: [0, 28, -4] };
  f.add('Bag', box(bag.at, [0.056, 0.047, 0.026], 0.018, bag.m), { color: C.leather, rough: 0.5, fuzz: 0, cell: 0.0085 });
  f.add('Flap', place(any(box([0, 0.016, 0.006], [0.06, 0.034, 0.028], 0.016), box([0, -0.012, 0.03], [0.013, 0.017, 0.006], 0.005)), bag.at, bag.m), { color: C.strap, rough: 0.5, fuzz: 0, cell: 0.008 });
  f.add('Buckle', place(sphere([0, -0.017, 0.037], 0.0085), bag.at, bag.m), { color: C.gold, rough: 0.25, fuzz: 0, cell: 0.005 });
  stand(f, { top: '#9fc68a', rim: '#8f6b4c' });
  branch(f, [[0.33, -0.01, -0.2, 0.034], [0.36, 0.13, -0.2, 0.027], [0.34, 0.27, -0.18, 0.02], [0.41, 0.37, -0.16, 0.012]], [[0.45, 0.39, -0.15, 24, 1.1], [0.38, 0.43, -0.16, 78, 1.1], [0.3, 0.31, -0.16, 158, 1], [0.42, 0.23, -0.17, 12, 1], [0.44, 0.33, -0.14, -22, 0.9]]);
  apple(f, [-0.33, 0.037, 0.2], 0.037, { color: '#ec6a53' });
  grass(f, [[0.4, 0.05], [0.28, 0.28, 0.8], [-0.4, 0.08, 0.8], [-0.2, 0.36, 0.7]], { color: '#6fa35f' });
  flower(f, 0.4, 0.15, { h: 0.085, petal: '#e6d6fa', heart: '#f3bf45' });
  return f;
}
