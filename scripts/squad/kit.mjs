// What the ten figures share: a skeleton, paint, a face and clothes that follow the body.
import { sphere, ellipsoid, cone, rope, box, slab, outline, blend, within, without, grow, twin, mirror, hit, normal, place, any, drum, ring, front, starPoints, crossPoints } from './sdf.mjs';

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The turn that points a shape's own z along `n`, its y kept as upright as it can be. */
export function toward(n) {
  const x = [n[2], 0, -n[0]];
  const l = Math.hypot(...x) || 1;
  const a = x.map((v) => v / l);
  const b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
  return [a[0], b[0], n[0], a[1], b[1], n[1], a[2], b[2], n[2]];
}
export function set(f, at, m) {
  return (x, y, z) => {
    x -= at[0]; y -= at[1]; z -= at[2];
    return f(m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z);
  };
}
/** A place on the front of `f`, with its normal. */
export function spot(f, x, y) {
  const p = hit(f, [x, y, 1.5], [0, 0, -1]);
  return { p, n: normal(f, ...p) };
}

// An arm that hangs lies against the flank, and skin modelled there would be one skin with it. So a figure is
// made twice: as it stands, for its colours and what it holds, and with its arms held out, for the skin itself.
export const POSE = { out: 0 };
export const ARMS_OUT = 0.8;
/** `p` turned about z around the joint `at`. */
export const swing = (p, at, angle) => { const c = Math.cos(angle), s = Math.sin(angle), x = p[0] - at[0], y = p[1] - at[1]; return [at[0] + c * x - s * y, at[1] + s * x + c * y, p[2]]; };
/** A solid of the right arm, where that arm is now. */
export const held = (f, at) => { const c = Math.cos(POSE.out), s = Math.sin(POSE.out); return POSE.out ? (x, y, z) => f(at[0] + c * (x - at[0]) + s * (y - at[1]), at[1] - s * (x - at[0]) + c * (y - at[1]), z) : f; };

// Joints of a figure about 0.86 tall. A figure moves the ones that sit elsewhere on it.
export const JOINTS = {
  Root: [null, [0, 0, 0]],
  Body: ['Root', [0, 0.17, 0]],
  Head: ['Body', [0, 0.41, 0]],
  EyeL: ['Head', [-0.115, 0.6, 0.2]],
  EyeR: ['Head', [0.115, 0.6, 0.2]],
  EarL: ['Head', [-0.19, 0.76, 0]],
  EarR: ['Head', [0.19, 0.76, 0]],
  Jaw: ['Head', [0, 0.52, 0.2]],
  ArmL: ['Body', [-0.13, 0.365, 0]],
  ArmR: ['Body', [0.13, 0.365, 0]],
  LegL: ['Body', [-0.085, 0.15, 0]],
  LegR: ['Body', [0.085, 0.15, 0]],
  Tail1: ['Body', [0, 0.17, -0.12]],
  Tail2: ['Tail1', [0, 0.2, -0.2]],
  Tail3: ['Tail2', [0, 0.26, -0.26]],
};

export class Figure {
  constructor(id, joints = {}) {
    this.id = id;
    this.solids = [];
    this.joints = Object.fromEntries(Object.entries({ ...JOINTS, ...joints }).map(([k, v]) => [k, Array.isArray(v[0]) || typeof v[0] === 'number' ? [JOINTS[k]?.[0] ?? null, v] : v]));
  }

  /** One solid with its colours. `bind` is a joint's name, or [joint, solid] pairs whose nearness shares the skin out. */
  add(name, f, { bind = 'Body', color, paint = [], blush = [], cell = 0.013, error = 0.0008, rough = 0.62, fuzz = 0.5, paintRough = rough, glow = 0, soft = 0.0105, pad = 0, room, ao = 1, shade = true, mesh }) {
    this.solids.push({ name, f, bind, color, paint, blush, cell, error, rough, fuzz, paintRough, glow, soft, pad, room, ao, shade, mesh });
    return f;
  }

  eyes(head, { x = 0.115, y = 0.6, size = [0.04, 0.05], color = '#2a1a14', low = '#6b4630', depth = 0.02, sink = 0.35, glint = 1, tilt = 0, lash = false, star = false } = {}) {
    const sparkle = star ? outline(starPoints(size[0] * 0.5, 0.42)) : null;
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R';
      const { p, n } = spot(head, s * x, y);
      const m = toward(mix(n, [0, 0, 1], 0.35).map((v, _, a) => v / Math.hypot(...a)));
      const at = p.map((v, i) => v - [m[2], m[5], m[8]][i] * depth * sink);
      const local = set((a, b, c) => (this.q = [a, b, c], 0), at, m);
      const here = (a, b, c) => { local(a, b, c); return this.q; };
      this.joints[`Eye${side}`] = ['Head', at];
      this.add(`Eye${side}`, set(ellipsoid([0, 0, 0], [size[0], size[1], depth], [0, 0, s * tilt]), at, m), {
        bind: `Eye${side}`, cell: 0.0055, error: 0.0004, rough: 0.1, fuzz: 0, ao: 0,
        color: (a, b, c) => { const [, v] = here(a, b, c); return mix(rgb(low), rgb(color), smooth(-size[1] * 0.95, size[1] * 0.1, v)); },
      });
      // Two lights in the eye, on the same side of both.
      const eye = ellipsoid([0, 0, 0], [size[0], size[1], depth], [0, 0, s * tilt]);
      const drop = (part, u, v, r, shape) => {
        const f = within(0.0008, grow(eye, 0.0014), (a, b, c) => Math.max(shape ? shape(a - u, b - v) : Math.hypot(a - u, (b - v) / 1.08) - r, -c));
        this.add(`${part}${side}`, set(f, at, m), { bind: `Eye${side}`, cell: 0.003, error: 0.00012, color: '#ffffff', rough: 0.3, fuzz: 0, glow: 1, ao: 0, shade: false });
      };
      drop('Glint', size[0] * 0.28, size[1] * 0.36, size[0] * 0.33 * glint, sparkle);
      drop('Gleam', size[0] * -0.34, size[1] * -0.42, size[0] * 0.17 * glint);
      // The same eye shut in a smile. It is put away until a move calls for it.
      const onHead = (u, v) => { const w = [0, 1, 2].map((i) => at[i] + m[i * 3] * u + m[i * 3 + 1] * v); return hit(grow(head, 0.0025), [w[0], w[1], 1.5], [0, 0, -1]); };
      this.joints[`Joy${side}`] = ['Head', at];
      const [ew, eh] = size;
      this.add(`Joy${side}`, rope([[-1.02, -0.3, 0.55], [-0.62, 0.22, 0.95], [0, 0.46, 1.1], [0.62, 0.22, 0.95], [1.02, -0.3, 0.55]].map(([u, v, r]) => [...onHead(u * ew, v * eh), r * 0.0082]), 3, 0.005), { bind: `Joy${side}`, cell: 0.0048, error: 0.0004, color, rough: 0.35, fuzz: 0, ao: 0, shade: false });
      if (lash) {
        const q = (u, v) => { const c = [s * u, v, 0]; const w = [0, 1, 2].map((i) => at[i] + m[i * 3] * c[0] + m[i * 3 + 1] * c[1] + m[i * 3 + 2] * c[2]); return hit(grow(head, 0.001), [w[0], w[1], 1.5], [0, 0, -1]); };
        this.add(`Lash${side}`, rope([[...q(size[0] * 0.86, size[1] * 0.45), 0.0042], [...q(size[0] * 1.14, size[1] * 0.56), 0.0036], [...q(size[0] * 1.36, size[1] * 0.76), 0.002]], 3), { bind: 'Head', cell: 0.004, color, rough: 0.5, fuzz: 0, ao: 0 });
      }
    }
  }

  /** A line drawn on a solid: points [x, y] seen from the front. */
  line(name, on, points, { r = 0.0055, color = '#3b2218', bind = 'Head', lift = 0.0005, taper = 0.4 } = {}) {
    const last = points.length - 1;
    const pts = points.map(([x, y], i) => { const { p, n } = spot(on, x, y); return [...p.map((v, k) => v + n[k] * lift), r * (last ? taper + (1 - taper) * Math.sin((Math.PI * i) / last) ** 0.7 : 1)]; });
    this.add(name, rope(pts, 4, r * 0.6), { bind, cell: Math.max(0.0032, r * 0.62), error: 0.00018, color, rough: 0.5, fuzz: 0, ao: 0.3 });
  }

  /** A flat shape that follows a solid, like a printed patch: `flat(x, y)` seen from the front. */
  patch(name, on, flat, { color, paint = [], bind = 'Head', thick = 0.004, rough = 0.6, fuzz = 0.1, cell = 0.006, depth = [0, 1], edge = cell * 0.8, ao = 1, paintRough = rough, glow = 0 } = {}) {
    this.add(name, within(edge, grow(on, thick), (x, y, z) => Math.max(flat(x, y, 0), depth[0] - z, z - depth[1])), { bind, color, paint, cell, error: 0.0004, rough, fuzz, ao, paintRough, glow });
  }

  /** Clothes: the body's own shape, a little larger, where `region` is negative. They move as the body does. */
  dress(name, b, region, { thick = 0.012, edge = 0.008, on = b.skin, ...look }) {
    return this.add(name, within(edge, grow(on, thick), region), { bind: b.bind, pad: thick, rough: 0.82, fuzz: 0.3, cell: 0.0075, error: 0.0006, ...look });
  }

  /** A pair of boots up to the height `top`, cut a little proud of what is tucked into them, with a rolled rim. */
  boots(b, top, { color, sole, cuff = sole, thick = 0.023, paint = [], ...look }) {
    const apart = (x, y, z) => Math.max(b.legs(x, y, z) - 0.045, 0.0035 - Math.abs(x));
    const shoe = within(0.008, grow(b.skin, thick), (x, y, z) => Math.max(apart(x, y, z), y - top));
    const rim = cuff && within(0.007, grow(b.skin, thick + 0.0065), (x, y, z) => Math.max(apart(x, y, z), Math.abs(y - top + 0.006) - 0.0105));
    this.add('Boots', rim ? blend(0.007, shoe, rim) : shoe, { bind: b.bind, pad: thick, color, rough: 0.4, fuzz: 0, cell: 0.0082, error: 0.0007, ...look,
      paint: [{ color: sole, d: (x, y) => (rim ? Math.min(y - 0.02, top - 0.0185 - y) : y - 0.02) }, ...paint] });
  }

  /** An open smile, wider than it is high, with a tongue in it. `under(u)` is the line of the lip it hangs from. */
  laugh(on, y, w, h, { x = 0, under, color = '#6d2430', tongue = '#f0858b', lip = '#3b2218', thick = 0.0036 } = {}) {
    const flat = under ? (u, v) => Math.max((Math.hypot((u - x) / w, (v - y) / h) - 1) * Math.min(w, h) * 0.8, v - under(Math.abs(u - x))) : (u, v) => Math.max(Math.hypot((u - x) / w, (v - y) / h) - 1, ((v - y) - 0.22 * h - 0.34 * h * ((u - x) / w) ** 2) / h) * Math.min(w, h) * 0.8;
    if (lip) this.patch('Lip', on, (u, v) => flat(u, v) - 0.0038, { color: lip, thick: 0.0022, cell: 0.0045, edge: 0.002, ao: 0, fuzz: 0, rough: 0.5 });
    this.patch('Mouth', on, flat, { color, thick, cell: 0.0045, edge: 0.0015, ao: 0, fuzz: 0, rough: 0.35, paint: [{ color: tongue, d: (u, v) => Math.hypot((u - x) / 1.15, v - y + h * 1.0) - h * 0.72 }] });
  }

  whiskers(on, { x = 0.15, y = 0.55, long = 0.085, color = '#5a4a42', rows = [0.02, 0, -0.02] } = {}) {
    for (const s of [-1, 1]) rows.forEach((dy, i) => {
      const { p, n } = spot(on, s * x, y + dy);
      const end = [p[0] + s * long, p[1] + dy * 1.3 + 0.004, p[2] - 0.012];
      const mid = p.map((v, k) => (v + end[k]) / 2 + (k === 2 ? 0.01 : 0));
      this.add(`Whisker${s}${i}`, rope([[...p.map((v, k) => v - n[k] * 0.003), 0.003], [...mid, 0.0027], [...end, 0.0021]], 2, 0.001), { bind: 'Head', cell: 0.0027, error: 0.0002, color, rough: 0.5, fuzz: 0, ao: 0, shade: false });
    });
  }

  joint(name) { return this.joints[name][1]; }
}

/** The usual body: a pear on two short legs, arms a little away from the sides, melted into one skin. */
export function body({ torso = [[0, 0.255, 0], [0.155, 0.17, 0.132]], belly = [[0, 0.215, 0.008], [0.17, 0.13, 0.148]], arm = { from: [0.12, 0.352, 0.0], to: [0.232, 0.232, 0.035], r: [0.052, 0.046], hand: 0.054 }, leg = { x: 0.086, z: 0.0, r: 0.068, foot: [0.074, 0.05, 0.096], fz: 0.03 }, k = 0.045 } = {}) {
  const trunk = blend(0.08, ellipsoid(...torso), ellipsoid(...belly));
  const shoulder = JOINTS.ArmR[1];
  const hanging = blend(0.03, cone(arm.from, arm.to, ...arm.r), sphere(arm.to, arm.hand));
  const armR = held(hanging, shoulder);
  const legR = blend(0.03, cone([leg.x * 0.95, 0.17, leg.z], [leg.x, 0.055, leg.z + 0.008], leg.r * 1.05, leg.r), ellipsoid([leg.x, leg.foot[1] - 0.002, leg.fz], leg.foot));
  const arms = twin(armR);
  const legs = twin(legR);
  const len = Math.hypot(...arm.to.map((v, i) => v - arm.from[i]));
  const way = arm.to.map((v, i) => (v - arm.from[i]) / len);
  const down = (x, y, z) => (x - arm.from[0]) * way[0] + (y - arm.from[1]) * way[1] + (z - arm.from[2]) * way[2];
  return {
    trunk, arms, legs, arm, leg,
    /** Down the arm as far as the share `t` of it. */
    sleeve: (t, slack = 0.03) => twin(held((x, y, z) => Math.max(hanging(x, y, z) - slack, down(x, y, z) - t * len), shoulder)),
    /** The trunk between two heights. */
    waist: (low, high, slack = 0.03) => (x, y, z) => Math.max(trunk(x, y, z) - slack, low - y, y - high),
    /** The legs down to a height. */
    leggings: (hem, top = 0.24, slack = 0.03) => (x, y, z) => Math.max(legs(x, y, z) - slack, hem - y, y - top),
    skin: blend(k, trunk, arms, legs),
    bind: [['Body', trunk], ['ArmL', mirror(armR)], ['ArmR', armR], ['LegL', mirror(legR)], ['LegR', legR]],
  };
}
/** A paw print seen from the front: pad and four toes. */
export const paw = (x0, y0, r) => {
  const toes = [[-0.95, 0.72], [-0.34, 1.22], [0.38, 1.2], [0.98, 0.66]];
  return (x, y) => {
    const u = x - x0, v = y - y0;
    let d = Math.hypot(u / 1.12, v / 0.86) - r * 0.72;
    for (const [a, b] of toes) d = Math.min(d, Math.hypot(u - a * r, (v - b * r) / 1.2) - r * 0.32);
    return d;
  };
};
export { sphere, ellipsoid, cone, rope, box, slab, outline, blend, within, without, grow, twin, mirror, hit, normal, place, any, drum, ring, front, starPoints, crossPoints };
