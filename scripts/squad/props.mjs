// What stands round a figure on its stand: a small piece of the place it works in. All of it turns with the figure.
import { sphere, ellipsoid, cone, rope, box, slab, outline, blend, within, without, grow, place, any, drum, ring, mix, rgb, smooth } from './kit.mjs';
import { turned } from './mesh.mjs';

const still = { bind: 'Root', fuzz: 0.3, rough: 0.7 };
let count = 0;
const name = (what) => `${what}${count++}`;

/** The stand: a round of ground with a rim. The figure's own soft shadow is kept in its points. */
export function stand(f, { top, rim, r = 0.5 }) {
  count = 0;
  const profile = [[0, 0, 0, 1]];
  for (let q = 0.036; q < r - 0.03; q += 0.036) profile.push([q, 0, 0, 1, Math.max(10, Math.round((q * Math.PI * 2) / 0.038))]);
  const round = 0.014;
  for (const a of [0, 30, 60, 90]) { const t = (a * Math.PI) / 180; profile.push([r - round + Math.sin(t) * round, -round + Math.cos(t) * round, Math.sin(t), Math.cos(t), 96]); }
  for (const a of [90, 135, 180]) { const t = (a * Math.PI) / 180; profile.push([r - round + Math.sin(t) * round, -0.06 + round + Math.cos(t) * round, Math.sin(t), Math.cos(t), 96]); }
  profile.push([0, -0.06, 0, -1]);
  f.add('Stand', drum([0, -0.03, 0], r, 0.03, round), { ...still, color: top, mesh: turned(profile), ao: (x, y) => (y > -0.004 ? 1.1 : 0.3), paint: [{ color: rim, d: (x, y) => y + 0.0115 }] });
}

export function grass(f, spots, { color = '#86b56c', tip = '#b9d68c', h = 0.055 } = {}) {
  const blades = spots.flatMap(([x, z, k = 1]) => [[-0.014, 0.004, -0.34], [0.002, -0.006, 0.05], [0.015, 0.005, 0.36]].map(([dx, dz, lean]) => cone([x + dx, -0.004, z + dz], [x + dx + lean * h * k, h * k * (1.05 - Math.abs(lean) * 0.6), z + dz * 1.5], 0.0095 * k, 0.0035)));
  f.add(name('Grass'), any(...blades), { ...still, cell: 0.007, error: 0.0008, color: (x, y) => mix(rgb(color), rgb(tip), smooth(0.005, h, y)) });
}

export function flower(f, x, z, { h = 0.09, petal = '#fdf3f0', heart = '#f3bf45', r = 0.0165, lean = 0 } = {}) {
  const top = [x + lean, h, z + 0.008];
  f.add(name('Stem'), rope([[x, -0.003, z, 0.0042], [x + lean * 0.3, h * 0.55, z, 0.0038], [...top, 0.0036]], 3, 0.002), { ...still, color: '#7aa65f', cell: 0.0052, error: 0.0004 });
  const petals = Array.from({ length: 5 }, (_, i) => { const a = (i * Math.PI * 2) / 5 + 0.3; return ellipsoid([top[0] + Math.cos(a) * r, top[1] + Math.sin(a) * r, top[2] + 0.004], [r * 0.82, r * 0.82, 0.0055]); });
  f.add(name('Petals'), blend(0.003, ...petals), { ...still, color: petal, cell: 0.0052, error: 0.0004 });
  f.add(name('Heart'), ellipsoid([top[0], top[1], top[2] + 0.009], [r * 0.6, r * 0.6, 0.006]), { ...still, color: heart, cell: 0.0045, error: 0.0004 });
}

export function bone(f, at, degrees, { color = '#fdf6e6', s = 1 } = {}) {
  const l = 0.05 * s, r = 0.0135 * s;
  const end = (k) => [sphere([k * l, 0.012 * s, 0], 0.0175 * s), sphere([k * l, -0.012 * s, 0], 0.0175 * s)];
  f.add(name('Bone'), place(blend(0.007, cone([-l, 0, 0], [l, 0, 0], r, r), ...end(-1), ...end(1)), at, degrees), { ...still, color, cell: 0.0075, rough: 0.5 });
}

export function ball(f, at, r, { color, band, degrees = [0, 0, 0] }) {
  const flat = place((x, y) => Math.abs(y) - r * 0.24, at, degrees);
  f.add(name('Ball'), sphere(at, r), { ...still, color, rough: 0.35, fuzz: 0.1, cell: 0.0095, paint: [{ color: band, d: flat }] });
}

export function fence(f, { color = '#e9cfa3', dark = '#cfae7c', x = [-0.36, -0.17], z = -0.3, h = 0.21, turn = 0 } = {}) {
  const mid = (x[0] + x[1]) / 2, half = (x[1] - x[0]) / 2;
  const post = (dx) => blend(0.006, box([dx, h / 2 - 0.01, 0], [0.018, h / 2, 0.015], 0.007), ellipsoid([dx, h - 0.004, 0], [0.018, 0.016, 0.015]));
  const put = (g) => place(g, [mid, 0, z], [0, turn, 0]);
  f.add(name('Rail'), put(any(box([0, h * 0.4, 0.004], [half + 0.03, 0.015, 0.009], 0.006), box([0, h * 0.74, 0.004], [half + 0.03, 0.015, 0.009], 0.006))), { ...still, color: dark, cell: 0.0095 });
  f.add(name('Post'), put(any(post(-half), post(0), post(half))), { ...still, color, cell: 0.0095 });
}

export function milkCan(f, x, z, { color = '#cdd6dd', lid = '#a9b6c0', s = 1 } = {}) {
  const at = [x, 0, z];
  f.add(name('Can'), place(blend(0.02, drum([0, 0.05 * s, 0], 0.05 * s, 0.052 * s, 0.014), cone([0, 0.09 * s, 0], [0, 0.13 * s, 0], 0.036 * s, 0.026 * s)), at), { ...still, color, rough: 0.28, fuzz: 0.1, cell: 0.009, paint: [{ color: lid, d: (px, y) => Math.abs(y - 0.062 * s) - 0.004 }] });
  f.add(name('Lid'), place(blend(0.006, drum([0, 0.15 * s, 0], 0.037 * s, 0.009 * s, 0.006), sphere([0, 0.165 * s, 0], 0.011 * s)), at), { ...still, color: lid, rough: 0.28, fuzz: 0.1, cell: 0.0075 });
}

export function hay(f, x, z, turn = 0, { s = 1 } = {}) {
  const at = [x, 0.052 * s, z], m = [0, turn, 0];
  const straw = (px, y, pz) => mix(rgb('#efd07c'), rgb('#d9ae51'), smooth(0.3, 0.9, 0.5 + 0.5 * Math.sin(px * 190 + y * 70) * Math.sin(pz * 160 - y * 110)));
  f.add(name('Hay'), place(box([0, 0, 0], [0.088 * s, 0.054 * s, 0.056 * s], 0.017), at, m), { ...still, color: straw, fuzz: 0.8, rough: 0.9, cell: 0.0115, paint: [{ color: '#a06a3c', d: place((px) => Math.abs(Math.abs(px) - 0.042 * s) - 0.0048, at, m) }] });
}

export function books(f, x, z, colors, turn = 0) {
  let y = 0.018;
  colors.forEach((color, i) => {
    const at = [x + [0, 0.006, -0.005, 0.004][i % 4], y, z], m = [0, turn + [6, -10, 4, 14][i % 4], 0];
    const w = 0.082 - i * 0.004;
    f.add(name('Book'), place(box([0, 0, 0], [w, 0.0185, 0.058], 0.0062), at, m), { ...still, color, cell: 0.0085, paint: [{ color: '#fbf3df', d: place((px, py, pz) => Math.max(Math.abs(py) - 0.0115, Math.min(-(pz - 0.05), -(px - w + 0.008)), -px - w + 0.02), at, m) }] });
    y += 0.0375;
  });
  return y - 0.018;
}

export function eggshell(f, x, z, { s = 1, degrees = [10, 20, -18], color = '#fff6e2' } = {}) {
  const at = [x, 0.044 * s, z];
  const egg = ellipsoid([0, 0, 0], [0.052 * s, 0.06 * s, 0.052 * s]);
  const zig = (px, y, pz) => y - 0.012 * s - 0.0105 * s * (Math.abs((((Math.atan2(pz, px) / Math.PI) * 3.5 + 7) % 1) - 0.5) * 4 - 1);
  f.add(name('Shell'), place(within(0.002, without(0.002, egg, grow(egg, -0.011)), zig), at, degrees), { ...still, color, rough: 0.5, cell: 0.0068, error: 0.0004 });
}

export function seeds(f, spots, { color = '#e9b85a', r = 0.0085 } = {}) {
  f.add(name('Seeds'), any(...spots.map(([x, z, a = 0]) => ellipsoid([x, r * 0.45, z], [r * 1.35, r * 0.72, r], [0, a, 0]))), { ...still, color, rough: 0.45, cell: 0.0062, error: 0.0005 });
}

export function puddle(f, { at = [0.22, 0.2], r = [0.2, 0.15], color = '#8fd3df', edge = '#c9ecef' }) {
  const wave = (x, z) => Math.hypot((x - at[0]) / r[0], (z - at[1]) / r[1]) + 0.05 * Math.sin(Math.atan2(z - at[1], x - at[0]) * 3 + 0.6);
  f.add(name('Water'), (x, y, z) => { const d = (wave(x, z) - 1) * Math.min(...r) * 0.8, h = Math.abs(y + 0.005) - 0.0105; return Math.hypot(Math.max(d + 0.004, 0), Math.max(h + 0.004, 0)) + Math.min(0, Math.max(d, h) + 0.004) - 0.004; }, { ...still, color, rough: 0.06, fuzz: 0, cell: 0.0105, paint: [{ color: edge, d: (x, y, z) => Math.min(...[0.42, 0.72].map((k) => Math.abs(wave(x, z) - k) * r[1] - 0.0032)) }] });
}

export function fish(f, at, degrees, { color = '#f59a4c', belly = '#ffe0b0', s = 1 } = {}) {
  const body = blend(0.008, ellipsoid([0, 0, 0], [0.036 * s, 0.021 * s, 0.0135 * s]), slab(outline([[-0.028, 0], [-0.06, 0.021], [-0.052, 0], [-0.06, -0.021]].map((p) => p.map((v) => v * s))), 0.0045 * s, 0.003), slab(outline([[-0.012, 0.016], [0.004, 0.034], [0.014, 0.016]].map((p) => p.map((v) => v * s))), 0.004 * s, 0.0025));
  f.add(name('Fish'), place(body, at, degrees), { ...still, color, rough: 0.3, fuzz: 0.1, cell: 0.0058, error: 0.0004, paint: [{ color: belly, d: place((x, y) => y + 0.006 * s, at, degrees) }, { color: '#33211a', d: place((x, y) => Math.hypot(x - 0.0215 * s, y - 0.004 * s) - 0.0042 * s, at, degrees) }] });
}

export function reeds(f, x, z, k = 1) {
  const stalk = (dx, h, lean) => cone([x + dx, 0, z], [x + dx + lean, h * k, z], 0.0062, 0.0046);
  const head = (dx, h, lean) => cone([x + dx + lean * 0.86, h * k * 0.86, z], [x + dx + lean * 1.1, h * k * 1.12, z], 0.0135, 0.0125);
  f.add(name('Reed'), any(stalk(-0.022, 0.24, -0.018), stalk(0.014, 0.3, 0.012)), { ...still, color: '#7ca763', cell: 0.0068 });
  f.add(name('Cattail'), any(head(-0.022, 0.24, -0.018), head(0.014, 0.3, 0.012)), { ...still, color: '#8a5a3a', fuzz: 0.9, cell: 0.0075 });
  f.add(name('Blade'), any(...[[-0.05, 0.17, -0.05], [0.045, 0.2, 0.055], [0.0, 0.14, 0.03]].map(([dx, h, lean]) => rope([[x + dx * 0.4, 0, z + 0.012, 0.01], [x + dx, h * 0.55 * k, z + 0.012, 0.0085], [x + dx + lean, h * k, z + 0.012, 0.003]], 3))), { ...still, color: '#93bf73', cell: 0.0078 });
}

export function yarn(f, x, z, r, { color = '#f08fa6', dark = '#dc6f8b' } = {}) {
  const at = [x, r * 0.97, z];
  const wrap = [[70, 0, 20], [18, 0, 62], [40, 0, -48], [88, 0, -12], [8, 0, -20]].map((m) => { const g = ring([0, 0, 0], r * 0.985, 0.0052); return place(g, at, m); });
  f.add(name('Yarn'), blend(0.0035, sphere(at, r * 0.985), ...wrap), { ...still, cell: 0.0072, error: 0.0006, fuzz: 0.9, color: (px, y, pz) => mix(rgb(color), rgb(dark), smooth(r * 1.035, r * 0.985, Math.hypot(px - at[0], y - at[1], pz - at[2]))) });
  f.add(name('Thread'), rope([[x + r * 0.7, 0.0055, z + r * 0.4, 0.0052], [x + r * 1.7, 0.0055, z + r * 1.1, 0.0052], [x + r * 1.2, 0.0055, z + r * 2.0, 0.0052], [x + r * 2.1, 0.0055, z + r * 2.4, 0.0048]], 4, 0.002), { ...still, color, fuzz: 0.9, cell: 0.0062 });
}

export function bowl(f, x, z, { color = '#6fa8dc', food = '#a8683c', r = 0.058 } = {}) {
  const at = [x, 0.021, z];
  f.add(name('Bowl'), place(without(0.003, cone([0, -0.004, 0], [0, 0.0001, 0], r, r * 0.96), sphere([0, r * 0.98, 0], r * 0.95)), at), { ...still, color, rough: 0.3, fuzz: 0, cell: 0.0085 });
  const kibble = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, d = r * 0.2 * Math.sqrt(i); return ellipsoid([x + Math.cos(a) * d, 0.058 - d * 0.18, z + Math.sin(a) * d], [0.0115, 0.0085, 0.0105], [i * 37, i * 61, 0]); });
  f.add(name('Food'), blend(0.002, ...kibble), { ...still, color: food, rough: 0.8, cell: 0.007 });
}

export function bush(f, spots, { color = '#7fb069', light = '#a9cf86' } = {}) {
  f.add(name('Bush'), blend(0.02, ...spots.map(([x, y, z, r]) => sphere([x, y, z], r))), { ...still, fuzz: 1, rough: 0.9, cell: 0.0135, color: (x, y) => mix(rgb(color), rgb(light), smooth(0.02, 0.16, y)) });
}

export function branch(f, points, leaves, { bark = '#a87a54', leaf = '#86b56c', tip = '#aed08a' } = {}) {
  f.add(name('Branch'), rope(points, 5), { ...still, color: bark, rough: 0.9, cell: 0.0095 });
  f.add(name('Leaves'), any(...leaves.map(([x, y, z, a, s = 1, b = 0]) => ellipsoid([x, y, z], [0.04 * s, 0.0205 * s, 0.0095], [b, 0, a]))), { ...still, color: (x, y, z) => mix(rgb(leaf), rgb(tip), 0.5 + 0.5 * Math.sin(x * 50 + z * 40)), cell: 0.0072 });
}

export function apple(f, at, r, { color = '#e2584c' } = {}) {
  f.add(name('Apple'), blend(0.01, ellipsoid([at[0] - r * 0.16, at[1], at[2]], [r * 0.86, r * 0.9, r * 0.92]), ellipsoid([at[0] + r * 0.16, at[1], at[2]], [r * 0.86, r * 0.9, r * 0.92])), { ...still, color, rough: 0.28, fuzz: 0.1, cell: 0.0085 });
  f.add(name('Stalk'), cone([at[0], at[1] + r * 0.72, at[2]], [at[0] + 0.004, at[1] + r * 1.25, at[2]], 0.0042, 0.0036), { ...still, color: '#7a5235', cell: 0.0045 });
}

export function carrot(f, at, degrees, s = 1) {
  f.add(name('Carrot'), place(cone([0, 0, 0], [0.085 * s, 0, 0], 0.0185 * s, 0.006 * s), at, degrees), { ...still, color: '#f28c3b', rough: 0.5, cell: 0.0075 });
  f.add(name('Top'), place(any(...[-26, 0, 26].map((a) => ellipsoid([-0.034 * s, Math.sin(a / 57.3) * 0.02 * s, 0], [0.027 * s, 0.0075 * s, 0.0068 * s], [0, 0, -a]))), at, degrees), { ...still, color: '#7fae5c', cell: 0.0068 });
}

export function hurdle(f, { x = [-0.4, -0.2], z = -0.26, h = 0.2, colors = ['#e2584c', '#fdf8ee'], turn = 0 } = {}) {
  const mid = (x[0] + x[1]) / 2, half = (x[1] - x[0]) / 2;
  const put = (g) => place(g, [mid, 0, z], [0, turn, 0]);
  f.add(name('Pole'), put(any(...[-half, half].map((dx) => cone([dx, 0, 0], [dx, h + 0.03, 0], 0.0145, 0.0125)))), { ...still, color: colors[1], cell: 0.0085 });
  f.add(name('Bar'), put(any(...[0.42, 0.9].map((k) => cone([-half - 0.03, h * k, 0.014], [half + 0.03, h * k, 0.014], 0.0125, 0.0125)))), { ...still, color: colors[1], cell: 0.0105, paint: [{ color: colors[0], d: put((px) => Math.abs((((px / 0.066) % 1) + 1.5) % 1 - 0.5) * 0.066 - 0.0165) }] });
}

export function bucket(f, x, z, { color = '#7aa7cf', s = 1, fill = null } = {}) {
  const at = [x, 0, z];
  const shape = (px, y, pz) => { const r = (0.04 + y * 0.22) * s; return Math.max(Math.hypot(px, pz) - r, Math.abs(y - 0.045 * s) - 0.045 * s) * 0.92; };
  f.add(name('Bucket'), place(without(0.003, shape, place(grow(shape, -0.0065), [0, 0.0095, 0])), at), { ...still, color, rough: 0.35, fuzz: 0, cell: 0.0082 });
  f.add(name('Handle'), place(within(0.001, ring([0, 0.088 * s, 0], 0.061 * s, 0.0042), () => -1), at, [0, 0, 0]), { ...still, color: '#e9edf0', rough: 0.3, fuzz: 0, cell: 0.0055 });
  if (fill) f.add(name('Fill'), any(...Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, d = 0.013 * s * Math.sqrt(i * 1.6); return sphere([x + Math.cos(a) * d, 0.088 * s, z + Math.sin(a) * d], 0.019 * s); })), { ...still, color: fill, rough: 0.35, cell: 0.0082 });
}
