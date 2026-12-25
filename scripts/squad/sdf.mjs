// Solids as distances: every shape is a function (x, y, z) => how far the point is from its skin, negative inside.
// Shapes melt into each other with `blend`, which is what makes a modelled body out of balls and cones.

const { hypot, min, max, abs, sqrt, sin, cos, PI } = Math;

export const sphere = ([a, b, c], r) => (x, y, z) => hypot(x - a, y - b, z - c) - r;

/** Rotation in degrees about x, then y, then z, as nine numbers (columns turn a local point into the world). */
export function turn([ax, ay, az]) {
  const [a, b, c] = [ax, ay, az].map((d) => (d * PI) / 180);
  const [sa, ca, sb, cb, sc, cc] = [sin(a), cos(a), sin(b), cos(b), sin(c), cos(c)];
  return [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa, sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa, -sb, cb * sa, cb * ca];
}
/** `f` made around the origin, turned and then put at `at`. */
export function place(f, at = [0, 0, 0], degrees = [0, 0, 0]) {
  const [a, b, c] = at;
  if (degrees.every((d) => d === 0)) return (x, y, z) => f(x - a, y - b, z - c);
  const m = turn(degrees);
  return (x, y, z) => {
    x -= a; y -= b; z -= c;
    return f(m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z);
  };
}

export const ellipsoid = (at, [a, b, c], degrees) => place((x, y, z) => {
  const k0 = hypot(x / a, y / b, z / c);
  const k1 = hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
}, at, degrees);

/** A cone with a ball at each end. */
export function cone([ax, ay, az], [bx, by, bz], r1, r2) {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const l2 = dx * dx + dy * dy + dz * dz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  if (a2 <= 0) return r1 > r2 ? sphere([ax, ay, az], r1) : sphere([bx, by, bz], r2);
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const s = px * dx + py * dy + pz * dz;
    const t = s - l2;
    const ex = px * l2 - dx * s, ey = py * l2 - dy * s, ez = pz * l2 - dz * s;
    const x2 = ex * ex + ey * ey + ez * ez;
    const y2 = s * s * l2, z2 = t * t * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(t) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(s) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + s * rr) * il2 - r1;
  };
}

/** A smooth curve through points [x, y, z, radius], as cones. */
export function rope(points, steps = 6, k = 0.012) {
  const at = (i) => points[max(0, min(points.length - 1, i))];
  const line = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let s = 0; s < steps; s++) line.push(along(at(i - 1), at(i), at(i + 1), at(i + 2), s / steps));
  }
  line.push(at(points.length - 1));
  const parts = line.slice(1).map((p, i) => cone(line[i], p, line[i][3], p[3]));
  return parts.length > 1 ? blend(k, ...parts) : parts[0];
}
export const along = (a, b, c, d, t) => b.map((v, i) => 0.5 * (2 * v + (c[i] - a[i]) * t + (2 * a[i] - 5 * v + 4 * c[i] - d[i]) * t * t + (3 * v - a[i] - 3 * c[i] + d[i]) * t * t * t));

export const box = (at, [a, b, c], r, degrees) => place((x, y, z) => {
  const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
}, at, degrees);
export const drum = (at, radius, half, r, degrees) => place((x, y, z) => {
  const qx = hypot(x, z) - radius + r, qy = abs(y) - half + r;
  return hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r;
}, at, degrees);
export const ring = (at, R, r, degrees, squash = [1, 1, 1]) => place((x, y, z) => hypot(hypot(x / squash[0], z / squash[2]) - R, y / squash[1]) - r, at, degrees);

/** The distance to a closed outline of [x, y] points, in its own plane. */
export function outline(points) {
  const n = points.length;
  return (x, y) => {
    let d = Infinity, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = points[i], [bx, by] = points[j];
      const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
      const t = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      d = min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
      const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * sqrt(d);
  };
}
/** An outline given a thickness along z, with a soft edge of radius r. */
export const slab = (flat, half, r, at, degrees) => place((x, y, z) => {
  const qx = flat(x, y) + r, qz = abs(z) - half + r;
  return hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - r;
}, at, degrees);
export const starPoints = (r, inner = 0.5, n = 5) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * PI) / n;
  return [sin(a) * r * (i % 2 ? inner : 1), cos(a) * r * (i % 2 ? inner : 1)];
});
export const crossPoints = (r, w) => [[-w, r], [w, r], [w, w], [r, w], [r, -w], [w, -w], [w, -r], [-w, -r], [-w, -w], [-r, -w], [-r, w], [-w, w]];

// ── Putting solids together ────────────────────────────────────────────────
export const any = (...f) => (x, y, z) => { let d = Infinity; for (const g of f) d = min(d, g(x, y, z)); return d; };
export const melt = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - (h * h * k) / 4; };
/** Everything melted together over a width of k. */
export const blend = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = melt(d, f[i](x, y, z), k); return d; };
/** `a` where it is also inside `b`, the edge rounded over k. */
export const within = (k, a, b) => (x, y, z) => -melt(-a(x, y, z), -b(x, y, z), k);
/** `a` with `b` taken out of it. */
export const without = (k, a, b) => (x, y, z) => -melt(-a(x, y, z), b(x, y, z), k);
export const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
/** Both sides at once: made on +x, seen on both. */
export const twin = (f) => (x, y, z) => f(abs(x), y, z);
export const mirror = (f) => (x, y, z) => f(-x, y, z);
export const above = (h) => (x, y) => h - y;
export const below = (h) => (x, y) => y - h;

/** The way out of the solid at a point. */
export function normal(f, x, y, z, e = 1e-4) {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  const nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d;
  const l = hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}
/** Where a line first meets the solid: from `from`, along `dir`. */
export function hit(f, from, dir, far = 3) {
  let t = 0;
  for (let i = 0; i < 400 && t < far; i++) {
    const d = f(from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t);
    if (d < 1e-5) break;
    t += d * 0.7;
  }
  return from.map((v, i) => v + dir[i] * t);
}
/** The point of the solid seen from the front at (x, y). */
export const front = (f, x, y) => hit(f, [x, y, 1.5], [0, 0, -1]);
