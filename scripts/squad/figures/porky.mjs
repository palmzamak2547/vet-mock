import { Figure, body, spot, mix, rgb, smooth, ellipsoid, rope, outline, blend, grow, box, place, any, crossPoints } from '../kit.mjs';
import { stand, grass, bucket, carrot, bush } from '../props.mjs';

const C = { skin: '#f9c3c3', deep: '#f0a0a2', snout: '#f3a3a3', nostril: '#a65a5c', ink: '#33211a', scrub: '#aed2ec', seam: '#7fb0d3', boot: '#4f8a58', sole: '#3c6b45', wood: '#c08a55', page: '#fffdf4', line: '#8fb39a', steel: '#b8c1ca' };

const plus = outline(crossPoints(0.017, 0.006));

export default function porky() {
  const f = new Figure('porky', {
    EarL: ['Head', [-0.17, 0.83, 0.01]], EarR: ['Head', [0.17, 0.83, 0.01]],
    Tail1: ['Body', [0.02, 0.19, -0.14]], Tail2: ['Tail1', [0.03, 0.2, -0.18]], Tail3: ['Tail2', [0.03, 0.22, -0.2]],
  });
  const b = body({ torso: [[0, 0.255, 0], [0.162, 0.17, 0.138]], belly: [[0, 0.215, 0.012], [0.184, 0.135, 0.16]] });
  f.add('Body', b.skin, { bind: b.bind, color: C.skin, fuzz: 0.35 });
  const curl = Array.from({ length: 13 }, (_, i) => { const a = i * 0.72; return [0.025 + Math.cos(a) * 0.03, 0.2 + Math.sin(a) * 0.03, -0.148 - i * 0.0062, 0.0115 - i * 0.00035]; });
  f.add('Tail', rope(curl, 3), { bind: 'Tail1', color: C.deep, cell: 0.006 });

  const skull = blend(0.1, ellipsoid([0, 0.67, 0], [0.265, 0.205, 0.22]), ellipsoid([0, 0.57, 0.008], [0.292, 0.17, 0.222]));
  f.add('Head', skull, { bind: 'Head', color: C.skin, fuzz: 0.35, blush: [-0.195, 0.195].map((x) => ({ at: spot(skull, x, 0.545).p, r: 0.062, color: '#f28e92', power: 0.8 })) });
  const snout = ellipsoid([0, 0.572, 0.222], [0.072, 0.052, 0.046]);
  const holes = (x, y, z) => Math.hypot((Math.abs(x) - 0.026) / 0.75, (y - 0.574) / 1.25) - 0.0125 + (z < 0.22 ? 1 : 0);
  f.add('Snout', snout, { bind: 'Jaw', color: C.snout, rough: 0.42, fuzz: 0.2, cell: 0.0055, error: 0.0004, paint: [{ color: C.nostril, d: holes }] });
  f.laugh(skull, 0.505, 0.036, 0.03, { lip: C.ink });
  f.eyes(skull, { x: 0.13, y: 0.632, size: [0.042, 0.049], color: C.ink, star: true });
  for (const s of [-1, 1]) f.line(`Brow${s}`, skull, [[s * 0.105, 0.704], [s * 0.13, 0.716], [s * 0.154, 0.708]], { r: 0.0077, color: '#b96f70' });
  // One ear stands, the other has folded over.
  const thin = (g, k = 1.9) => (x, y, z) => g(x, y, z * k) / 1.3;
  const up = place(thin(blend(0.02, rope([[-0.035, -0.05, 0, 0.05], [-0.012, 0.03, 0, 0.044], [0.03, 0.125, 0, 0.014]]), rope([[0.04, -0.055, 0, 0.045], [0.045, 0.02, 0, 0.034], [0.034, 0.12, 0, 0.012]]))), [0.192, 0.862, 0], [-6, 12, -24]);
  f.add('EarR', up, { bind: 'EarR', color: C.skin, cell: 0.0095, fuzz: 0.35 });
  f.patch('InnerR', up, place(outline([[-0.032, -0.03], [0.044, -0.034], [0.04, 0.03], [0.029, 0.092], [-0.006, 0.045]]), [0.192, 0.862, 0], [0, 0, -24]), { bind: 'EarR', color: C.deep, thick: 0.003, cell: 0.006, fuzz: 0.35 });
  const fold = blend(0.03, place(thin(rope([[-0.045, 0, 0, 0.05], [0.045, 0, 0, 0.05]]), 1.7), [-0.186, 0.848, 0.0], [-6, -12, 26]), place(thin(blend(0.02, rope([[-0.05, 0.02, 0, 0.044], [-0.03, -0.055, 0, 0.034], [-0.004, -0.115, 0, 0.013]]), rope([[0.045, 0.015, 0, 0.044], [0.03, -0.055, 0, 0.032], [0.0, -0.112, 0, 0.012]])), 1.7), [-0.225, 0.878, 0.048], [-20, -22, 8]));
  f.add('EarL', fold, { bind: 'EarL', color: (x, y, z) => mix(rgb(C.skin), rgb(C.deep), smooth(0.9, 0.76, y) * smooth(0.02, 0.06, z) * 0.6), cell: 0.0095, fuzz: 0.35 });

  // Scrubs: one piece, with a collar, a seam down the front and a patch.
  f.dress('Scrubs', b, any(b.waist(0, 0.405), b.sleeve(0.74), b.leggings(0.05)), {
    color: C.scrub, thick: 0.014, cell: 0.0065,
  });
  const cloth = grow(b.trunk, 0.015);
  for (const s of [-1, 1]) f.patch(`Collar${s}`, cloth, outline([[s * 0.006, 0.352], [s * 0.05, 0.322], [s * 0.112, 0.372], [s * 0.1, 0.43], [s * 0.03, 0.43]]), { bind: 'Body', color: '#c6e0f3', thick: 0.0095, edge: 0.006, cell: 0.0075, rough: 0.82, fuzz: 0.3 });
  f.patch('Patch', cloth, outline([[0.062, 0.312], [0.112, 0.312], [0.112, 0.262], [0.062, 0.262]]), { bind: 'Body', color: '#d8eaf7', thick: 0.006, cell: 0.004, rough: 0.82 });
  f.patch('Plus', grow(cloth, 0.006), (x, y) => plus(x - 0.087, y - 0.287), { bind: 'Body', color: '#4f86ad', thick: 0.0035, cell: 0.0034, edge: 0.0012 });
  f.line('Seam', cloth, [[0.012, 0.35], [0.012, 0.3], [0.012, 0.25], [0.012, 0.2], [0.012, 0.15]], { bind: 'Body', color: C.seam, r: 0.0036, taper: 0.9, lift: 0 });
  f.boots(b, 0.1, { color: C.boot, sole: C.sole });

  // The clipboard rides on the left arm.
  const at = [-0.162, 0.225, 0.158], m = [-16, -14, 16];
  const flat = (g) => place(g, at, m);
  f.add('Board', flat(box([0, 0, 0], [0.056, 0.074, 0.0065], 0.0055)), { bind: 'ArmL', color: C.wood, rough: 0.55, fuzz: 0, cell: 0.007 });
  const rows = [0.026, -0.004, -0.034];
  f.add('Page', flat(box([0, -0.004, 0.0075], [0.047, 0.062, 0.003], 0.0025)), { bind: 'ArmL', color: C.page, rough: 0.8, fuzz: 0, cell: 0.0042, error: 0.0003, paint: [{ color: C.line, d: flatPaint(at, m, (u, v) => Math.min(...rows.map((r, i) => Math.max(Math.abs(v - r) - 0.0042, Math.abs(u - 0.01 + i * 0.003) - 0.023 + i * 0.003)))) }, { color: '#e58a76', d: flatPaint(at, m, (u, v) => Math.min(...rows.map((r) => Math.hypot(u + 0.03, v - r) - 0.0075))) }] });
  f.add('Clip', flat(any(box([0, 0.068, 0.0085], [0.024, 0.01, 0.007], 0.005), box([0, 0.081, 0.006], [0.0105, 0.009, 0.005], 0.0045))), { bind: 'ArmL', color: C.steel, rough: 0.25, fuzz: 0, cell: 0.005 });
  stand(f, { top: '#d3a675', rim: '#a9744a' });
  bucket(f, 0.36, -0.06, { s: 1.15, fill: '#e2584c' });
  carrot(f, [0.3, 0.018, 0.25], [0, 24, 0]);
  bush(f, [[-0.34, 0.05, -0.2, 0.082], [-0.25, 0.055, -0.27, 0.09], [-0.41, 0.03, -0.1, 0.055]]);
  grass(f, [[-0.37, 0.1, 0.9], [0.24, -0.34, 1], [0.42, 0.1, 0.7]]);
  return f;
}
const flatPaint = (at, m, g) => place((x, y) => g(x, y), at, m);
