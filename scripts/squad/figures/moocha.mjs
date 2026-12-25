import { Figure, body, spot, mix, rgb, smooth, sphere, ellipsoid, cone, rope, outline, blend, grow, set, toward, drum, place, front, any, slab } from '../kit.mjs';
import { stand, fence, milkCan, grass, flower } from '../props.mjs';

const C = { milk: '#fdf8f0', ink: '#33211a', patch: '#4b4649', pink: '#f7b3ae', deep: '#e58f8d', horn: '#f0cd87', denim: '#5f8dbb', seam: '#46729e', gold: '#f2c14e', boot: '#4c8055', sole: '#3a6644', tube: '#8a6a55', steel: '#c9ced6', tag: '#fbd65f', hoof: '#4b4649' };

export default function moocha() {
  const f = new Figure('moocha', {
    EarL: ['Head', [-0.235, 0.735, 0]], EarR: ['Head', [0.235, 0.735, 0]], Jaw: ['Head', [0, 0.5, 0.2]],
    Tail1: ['Body', [0.08, 0.18, -0.13]], Tail2: ['Tail1', [0.17, 0.15, -0.17]], Tail3: ['Tail2', [0.235, 0.16, -0.17]],
  });
  const b = body();
  const line = [[0.06, 0.2, -0.11, 0.016], [0.12, 0.165, -0.165, 0.014], [0.185, 0.145, -0.175, 0.013], [0.235, 0.165, -0.17, 0.013]];
  const tails = [rope(line.slice(0, 2)), rope(line.slice(1, 3)), rope(line.slice(2))];
  const spots = any(ellipsoid([-0.235, 0.27, 0.03], [0.045, 0.034, 0.08]), ellipsoid([0.17, 0.315, 0.02], [0.034, 0.036, 0.07]));
  const hoof = (x, y, z) => 0.215 - Math.abs(x) + (y - 0.22) * 0.55 + z * 0;
  f.add('Body', blend(0.012, b.skin, rope(line)), {
    bind: [...b.bind, ['Tail1', tails[0]], ['Tail2', tails[1]], ['Tail3', tails[2]]], color: C.milk,
    paint: [{ color: C.patch, d: (x, y, z) => Math.min(spots(x, y, z), z > -0.1 ? hoof(x, y, z) : 1) }], cell: 0.012,
  });
  f.add('Tassel', blend(0.012, ellipsoid([0.262, 0.185, -0.17], [0.026, 0.036, 0.026], [0, 0, -35]), sphere([0.278, 0.21, -0.17], 0.015)), { bind: 'Tail3', color: C.patch, cell: 0.008 });

  const skull = blend(0.1, ellipsoid([0, 0.685, -0.005], [0.255, 0.195, 0.212]), ellipsoid([0, 0.575, 0.0], [0.262, 0.165, 0.21]));
  const tuft = rope([[0.0, 0.87, 0.03, 0.036], [0.022, 0.905, 0.05, 0.03], [0.062, 0.912, 0.062, 0.014]]);
  const tuft2 = rope([[-0.01, 0.87, 0.03, 0.03], [-0.03, 0.9, 0.055, 0.024], [-0.062, 0.895, 0.07, 0.012]]);
  const head = blend(0.02, skull, tuft, tuft2);
  const marks = any(ellipsoid([-0.12, 0.81, 0.13], [0.085, 0.075, 0.12]), ellipsoid([0.215, 0.76, 0.1], [0.07, 0.095, 0.11]), ellipsoid([0.255, 0.52, -0.05], [0.05, 0.08, 0.12]), ellipsoid([-0.26, 0.61, -0.03], [0.045, 0.09, 0.1]), ellipsoid([0.05, 0.72, -0.2], [0.12, 0.1, 0.08]), ellipsoid([-0.14, 0.56, -0.18], [0.075, 0.07, 0.08]));
  f.add('Head', head, {
    bind: 'Head', color: C.milk, paint: [{ color: C.patch, d: (x, y, z) => Math.max(marks(x, y, z), -blendTuft(x, y, z)) }],
    blush: [-0.19, 0.19].map((x) => ({ at: spot(head, x, 0.545).p, r: 0.055, color: '#f3a09a', power: 0.75 })), cell: 0.0125,
  });
  function blendTuft(x, y, z) { return Math.min(tuft(x, y, z), tuft2(x, y, z)) - 0.006; }
  const snout = blend(0.03, ellipsoid([0, 0.525, 0.185], [0.125, 0.076, 0.062]), ellipsoid([0, 0.55, 0.18], [0.1, 0.066, 0.064]));
  f.add('Snout', snout, {
    bind: 'Jaw', color: C.pink, rough: 0.5, cell: 0.0095,
    paint: [{ color: C.deep, d: (x, y, z) => Math.hypot((Math.abs(x) - 0.052) / 0.8, (y - 0.572) / 1.15) - 0.0135 + (z < 0.12 ? 1 : 0) }],
  });
  f.line('Smile', snout, [[-0.036, 0.521], [-0.018, 0.507], [0, 0.503], [0.018, 0.507], [0.036, 0.521]], { r: 0.0058, color: C.ink, bind: 'Jaw' });
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    f.add(`Horn${side}`, cone([s * 0.125, 0.845, 0.0], [s * 0.15, 0.925, 0.0], 0.034, 0.017), { bind: 'Head', color: (x, y) => mix(rgb(C.horn), rgb('#fff0c9'), smooth(0.89, 0.94, y)), rough: 0.45, fuzz: 0.1, cell: 0.009 });
    const leaf = (x, y, z) => ellipsoid([s * 0.325, 0.735, 0.005], [0.115, 0.058, 0.036], [0, 0, s * -8])(x, y, z);
    f.add(`Ear${side}`, leaf, {
      bind: `Ear${side}`, color: s < 0 ? (x) => mix(rgb(C.patch), rgb(C.milk), smooth(-0.335, -0.4, x)) : C.patch, cell: 0.0105,
      paint: [{ color: C.pink, d: (x, y, z) => (z > 0.002 ? Math.hypot((x - s * 0.33) / 1.95, y - 0.73 + (Math.abs(x) - 0.33) * 0.14) - 0.034 : 1) }],
    });
  }
  f.add('Tag', slab(outline([[-0.03, 0.03], [-0.012, 0.045], [0.012, 0.045], [0.03, 0.03], [0.03, -0.038], [-0.03, -0.038]]), 0.007, 0.005, [0.4, 0.66, 0.035], [0, 0, 6]), {
    bind: 'EarR', color: C.tag, rough: 0.35, fuzz: 0, cell: 0.005, paint: [{ color: '#d98f35', d: (x, y) => Math.hypot(x - 0.4, y - 0.688) - 0.0085 }],
  });
  f.eyes(head, { x: 0.108, y: 0.622, size: [0.036, 0.044], color: C.ink });
  for (const s of [-1, 1]) f.line(`Brow${s}`, head, [[s * 0.088, 0.69], [s * 0.11, 0.7], [s * 0.131, 0.693]], { r: 0.0073, color: '#6d625e' });

  // Dungarees, with a bib held by two straps, and green boots.
  const strap = (x, y, z) => Math.max(Math.abs(Math.abs(x) - 0.078) - 0.018, 0.33 - y, b.trunk(x, y, z) - 0.03);
  const bib = (x, y, z) => Math.max(Math.abs(x) - 0.098 + (y - 0.3) * 0.15, y - 0.352, -z, 0.25 - y);
  const pants = any(b.waist(0, 0.268), b.leggings(0.06), bib);
  f.dress('Dungarees', b, pants, { color: C.denim, thick: 0.014, on: blend(0.045, b.trunk, b.legs) });
  f.dress('Straps', b, strap, { color: C.denim, thick: 0.013, edge: 0.005, on: b.trunk, cell: 0.008 });
  const cloth = grow(b.trunk, 0.014);
  f.patch('Pocket', cloth, outline([[-0.052, 0.272], [0.052, 0.272], [0.052, 0.232], [0.03, 0.205], [-0.03, 0.205], [-0.052, 0.232]]), { bind: 'Body', color: C.denim, thick: 0.0075, edge: 0.005, cell: 0.0045, rough: 0.82, paint: [{ color: C.seam, d: (x, y) => Math.abs(y - 0.256) - 0.003 }] });
  for (const s of [-1, 1]) { const q = spot(cloth, s * 0.078, 0.334); f.add(`Button${s}`, set(place(drum([0, 0, 0], 0.015, 0.006, 0.004), [0, 0, 0], [90, 0, 0]), q.p, toward(q.n)), { color: C.gold, rough: 0.25, fuzz: 0, cell: 0.005 }); }
  f.boots(b, 0.1, { color: C.boot, sole: C.sole });
  const on = (x, y) => { const p = front(grow(b.trunk, 0.022), x, y); return [...p, 0.0075]; };
  f.add('Tube', rope([[-0.075, 0.41, 0.06, 0.0075], on(-0.06, 0.35), on(-0.022, 0.312), on(0.02, 0.312), on(0.052, 0.35), [0.07, 0.41, 0.06, 0.0075]]), { color: C.tube, rough: 0.4, fuzz: 0, cell: 0.006 });
  f.add('Drop', rope([on(0, 0.309), on(0.012, 0.285), on(0.03, 0.262)]), { color: C.tube, rough: 0.4, fuzz: 0, cell: 0.006 });
  const c = spot(grow(b.trunk, 0.026), 0.036, 0.243);
  f.add('Chestpiece', set(place(drum([0, 0, 0], 0.021, 0.008, 0.004), [0, 0, 0], [90, 0, 0]), c.p, toward(c.n)), { color: C.steel, rough: 0.22, fuzz: 0, cell: 0.005, paint: [{ color: '#f4f6f8', d: (x, y) => Math.hypot(x - c.p[0], y - c.p[1]) - 0.012 }] });
  stand(f, { top: '#a9cf86', rim: '#c79a6a' });
  fence(f, { x: [-0.36, -0.18], z: -0.24, turn: 24 });
  milkCan(f, 0.36, -0.1, { s: 1.15 });
  grass(f, [[-0.36, 0.12], [-0.29, 0.2, 0.8], [0.28, 0.24, 0.9], [0.4, 0.09, 0.8], [0.2, -0.34]]);
  flower(f, -0.3, 0.27, { h: 0.075 }); flower(f, 0.36, 0.2, { h: 0.09, petal: '#ffe08a', heart: '#d98f35' });
  return f;
}
