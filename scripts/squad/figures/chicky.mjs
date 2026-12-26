import { Figure, held, spot, mix, rgb, smooth, ellipsoid, cone, rope, outline, blend, within, grow, paw, twin, mirror, set, toward, drum, place, crossPoints, front } from '../kit.mjs';
import { stand, grass, eggshell, seeds, flower, hay } from '../props.mjs';

const C = { down: '#fbdc55', light: '#fff0a3', deep: '#eec02f', beak: '#f59a3e', mouth: '#d9782a', ink: '#33211a', teal: '#2f9d94', dark: '#23807a', white: '#fdfcf6', pink: '#f7a07d', steel: '#d3d8de', foot: '#f3953a' };

export default function chicky() {
  const f = new Figure('chicky', {
    Body: ['Root', [0, 0.13, 0]], Head: ['Body', [0, 0.42, 0]], Jaw: ['Head', [0, 0.572, 0.22]],
    ArmL: ['Body', [-0.17, 0.335, 0]], ArmR: ['Body', [0.17, 0.335, 0]], EarL: ['Head', [-0.02, 0.87, 0]], EarR: ['Head', [0.03, 0.87, 0]],
    LegL: ['Body', [-0.075, 0.11, 0.01]], LegR: ['Body', [0.075, 0.11, 0.01]], Tail1: ['Body', [0, 0.2, -0.14]], Tail2: ['Tail1', [0, 0.24, -0.2]], Tail3: ['Tail2', [0, 0.27, -0.23]],
  });
  const egg = blend(0.09, ellipsoid([0, 0.245, 0], [0.186, 0.172, 0.165]), ellipsoid([0, 0.33, 0], [0.15, 0.13, 0.138]));
  const wing = held(blend(0.02, ellipsoid([0.212, 0.262, 0.012], [0.042, 0.098, 0.068], [0, 0, 24]), ellipsoid([0.246, 0.196, 0.012], [0.03, 0.052, 0.046], [0, 0, 36])), f.joint('ArmR'));
  const rump = blend(0.02, ellipsoid([0, 0.245, -0.175], [0.052, 0.034, 0.062], [32, 0, 0]), ellipsoid([0, 0.272, -0.208], [0.032, 0.022, 0.04], [48, 0, 0]));
  f.add('Body', blend(0.032, egg, twin(wing), rump), { bind: [['Body', egg], ['ArmL', mirror(wing)], ['ArmR', wing], ['Tail1', rump]], color: (x, y, z) => mix(rgb(C.down), rgb(C.deep), 0.6 * smooth(0.24, 0.29, Math.abs(x))), fuzz: 0.95 });

  const skull = blend(0.1, ellipsoid([0, 0.65, 0], [0.256, 0.215, 0.22]), ellipsoid([0, 0.575, 0.005], [0.27, 0.17, 0.218]));
  f.add('Head', skull, { bind: 'Head', color: C.down, fuzz: 0.95, blush: [-0.178, 0.178].map((x) => ({ at: spot(skull, x, 0.552).p, r: 0.06, color: C.pink, power: 0.95 })) });
  f.add('TuftL', blend(0.01, rope([[-0.01, 0.85, 0, 0.024], [-0.03, 0.905, 0.0, 0.026], [-0.062, 0.95, 0.012, 0.012]])), { bind: 'EarL', color: C.light, cell: 0.0085, fuzz: 0.9 });
  f.add('TuftR', blend(0.01, rope([[0.01, 0.85, 0, 0.026], [0.018, 0.92, 0.0, 0.03], [0.052, 0.985, 0.014, 0.012]]), rope([[0.03, 0.85, 0.0, 0.02], [0.062, 0.89, 0.005, 0.021], [0.1, 0.905, 0.014, 0.01]])), { bind: 'EarR', color: C.light, cell: 0.0085, fuzz: 0.9 });
  f.eyes(skull, { x: 0.106, y: 0.627, size: [0.036, 0.046], color: C.ink });
  for (const s of [-1, 1]) f.line(`Brow${s}`, skull, [[s * 0.084, 0.695], [s * 0.106, 0.704], [s * 0.126, 0.697]], { r: 0.0073, color: '#c99a24' });
  const n = spot(skull, 0, 0.58).p[2];
  f.add('Beak', blend(0.012, ellipsoid([0, 0.59, n + 0.006], [0.046, 0.021, 0.04], [14, 0, 0]), ellipsoid([0, 0.585, n + 0.034], [0.02, 0.012, 0.018], [20, 0, 0])), { bind: 'Head', color: C.beak, rough: 0.35, fuzz: 0.1, cell: 0.007 });
  f.add('Chin', ellipsoid([0, 0.568, n + 0.004], [0.034, 0.014, 0.03], [-6, 0, 0]), { bind: 'Jaw', color: C.mouth, rough: 0.4, fuzz: 0.1, cell: 0.007 });

  // Surgical cap band with a white badge, an apron with a paw on it, a teal stethoscope.
  f.add('Band', within(0.012, grow(skull, 0.014), (x, y, z) => Math.abs(y - 0.758 - (z - 0.15) * 0.16) - 0.034), { bind: 'Head', color: C.teal, rough: 0.8, fuzz: 0.3, cell: 0.0072 });
  f.patch('Badge', grow(skull, 0.013), (x, y) => Math.hypot(x, y - 0.767) - 0.027, { color: C.white, thick: 0.005, cell: 0.0045, rough: 0.5 });
  f.patch('Plus', grow(skull, 0.018), (x, y) => plus(x, y - 0.767), { color: C.dark, thick: 0.003, cell: 0.0034, edge: 0.0012, rough: 0.5 });
  const bib = outline([[-0.04, 0.34], [0.04, 0.34], [0.058, 0.25], [0.105, 0.222], [0.12, 0.19], [0.112, 0.155], [0.06, 0.142], [-0.06, 0.142], [-0.112, 0.155], [-0.12, 0.19], [-0.105, 0.222], [-0.058, 0.25]]);
  const apron = (x, y) => bib(x, y) - 0.034;
  f.patch('Apron', egg, apron, { bind: 'Body', color: C.white, thick: 0.0145, cell: 0.0066, edge: 0.009, rough: 0.8, fuzz: 0.2, depth: [0.02, 1], paint: [{ color: C.teal, d: (x, y) => Math.abs(apron(x, y) + 0.0145) - 0.0055 }] });
  f.add('Ties', within(0.006, grow(egg, 0.011), (x, y, z) => Math.max(Math.abs(y - 0.24) - 0.0105, z - 0.075)), { color: C.teal, rough: 0.8, fuzz: 0.2, cell: 0.007 });
  f.patch('Paw', grow(egg, 0.0145), paw(0, 0.186, 0.028), { bind: 'Body', color: C.teal, thick: 0.004, cell: 0.005, rough: 0.8 });
  const over = (x, y) => [...front(grow(egg, 0.021), x, y), 0.0075];
  f.add('Tube', rope([[-0.1, 0.42, 0.05, 0.0075], over(-0.09, 0.37), over(-0.05, 0.312), over(0.0, 0.292), over(0.05, 0.312), over(0.09, 0.37), [0.1, 0.42, 0.05, 0.0075]]), { color: C.dark, rough: 0.4, fuzz: 0, cell: 0.0055 });
  const c = spot(grow(egg, 0.024), 0, 0.281);
  f.add('Chestpiece', set(place(drum([0, 0, 0], 0.02, 0.008, 0.004), [0, 0, 0], [90, 0, 0]), c.p, toward(c.n)), { color: C.steel, rough: 0.2, fuzz: 0, cell: 0.005, paint: [{ color: '#8fd3cd', d: (x, y) => Math.hypot(x - c.p[0], y - c.p[1]) - 0.0105 }] });
  for (const s of [-1, 1]) {
    const toe = (dx, dz) => cone([s * 0.075, 0.03, 0.03], [s * 0.075 + dx, 0.018, 0.03 + dz], 0.022, 0.0165);
    f.add(`Foot${s}`, blend(0.012, cone([s * 0.075, 0.12, 0.01], [s * 0.075, 0.035, 0.02], 0.021, 0.02), toe(-0.04, 0.066), toe(0, 0.084), toe(0.04, 0.066), toe(0, -0.05)), { bind: s < 0 ? 'LegL' : 'LegR', color: C.foot, rough: 0.5, fuzz: 0.1, cell: 0.0085 });
  }
  stand(f, { top: '#f2dfae', rim: '#c79a6a' });
  eggshell(f, -0.34, 0.1, { s: 1.15, degrees: [12, 20, -22] });
  eggshell(f, -0.3, -0.18, { s: 0.95, degrees: [150, 0, 24] });
  hay(f, 0.35, -0.14, -28, { s: 0.85 });
  seeds(f, [[0.1, 0.3, 20], [0.0, 0.34, 70], [-0.09, 0.29, 130], [0.17, 0.35, 95], [0.05, 0.4, 10], [0.29, 0.22, 44], [-0.17, 0.36, 150], [0.33, 0.14, 80]]);
  grass(f, [[0.42, 0.05, 0.8], [-0.42, -0.04, 0.8]]);
  flower(f, -0.2, -0.36, { h: 0.12 });
  return f;
}
const plus = outline(crossPoints(0.0165, 0.006));
