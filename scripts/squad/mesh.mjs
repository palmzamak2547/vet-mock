// A solid into triangles: one point in every cell the skin runs through (surface nets), moved onto the skin and
// given the solid's own normal, so a few thousand triangles read as a smooth body.
import { MeshoptSimplifier } from 'meshoptimizer';
import { normal } from './sdf.mjs';

const BLOCK = 8;

export async function meshOf(f, { cell, box: [lo, hi], error = 0.0009, edge = null }) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell / BLOCK) * BLOCK + 1);
  const at = (i, a) => lo[a] + i * cell;
  const values = new Map();
  const NX = n[0], NXY = n[0] * n[1];
  const value = (i, j, k) => {
    const key = i + NX * j + NXY * k;
    let v = values.get(key);
    if (v === undefined) { v = f(at(i, 0), at(j, 1), at(k, 2)); values.set(key, v); }
    return v;
  };
  const cells = new Map();
  const points = [];
  const half = (BLOCK * cell) / 2;
  const reach = half * Math.sqrt(3) * 1.7;
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const live = [];
  for (let bk = 0; bk < n[2] - 1; bk += BLOCK) for (let bj = 0; bj < n[1] - 1; bj += BLOCK) for (let bi = 0; bi < n[0] - 1; bi += BLOCK) {
    if (Math.abs(f(at(bi, 0) + half, at(bj, 1) + half, at(bk, 2) + half)) > reach) continue;
    live.push([bi, bj, bk]);
    for (let k = bk; k < bk + BLOCK; k++) for (let j = bj; j < bj + BLOCK; j++) for (let i = bi; i < bi + BLOCK; i++) {
      const v = corners.map(([a, b, c]) => value(i + a, j + b, k + c));
      const inside = v.reduce((s, d) => s + (d < 0), 0);
      if (inside === 0 || inside === 8) continue;
      let x = 0, y = 0, z = 0, m = 0;
      for (const [a, b] of edges) {
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const t = v[a] / (v[a] - v[b]);
        x += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
        y += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
        z += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
        m++;
      }
      cells.set(i + NX * j + NXY * k, points.length / 3);
      points.push(at(i, 0) + (x / m) * cell, at(j, 1) + (y / m) * cell, at(k, 2) + (z / m) * cell);
    }
  }
  const tris = [];
  const quad = (a, b, c, d, flip) => {
    if (a === undefined || b === undefined || c === undefined || d === undefined) return;
    if (flip) tris.push(a, c, b, b, c, d); else tris.push(a, b, c, b, d, c);
  };
  for (const [bi, bj, bk] of live) for (let k = bk; k < bk + BLOCK; k++) for (let j = bj; j < bj + BLOCK; j++) for (let i = bi; i < bi + BLOCK; i++) {
    const v0 = value(i, j, k) < 0;
    const c = (a, b, d) => cells.get(a + NX * b + NXY * d);
    if (v0 !== value(i + 1, j, k) < 0) quad(c(i, j - 1, k - 1), c(i, j, k - 1), c(i, j - 1, k), c(i, j, k), !v0);
    if (v0 !== value(i, j + 1, k) < 0) quad(c(i - 1, j, k - 1), c(i - 1, j, k), c(i, j, k - 1), c(i, j, k), !v0);
    if (v0 !== value(i, j, k + 1) < 0) quad(c(i - 1, j - 1, k), c(i, j - 1, k), c(i - 1, j, k), c(i, j, k), !v0);
  }
  // Onto the skin, along its own normal.
  const pos = new Float32Array(points);
  const nor = new Float32Array(points.length);
  const settle = (i, steps = 3) => {
    let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    for (let s = 0; s < steps; s++) {
      const d = f(x, y, z);
      const [a, b, c] = normal(f, x, y, z);
      const step = Math.max(-cell * 0.5, Math.min(cell * 0.5, d));
      x -= a * step; y -= b * step; z -= c * step;
    }
    [pos[i], pos[i + 1], pos[i + 2]] = [x, y, z];
  };
  // Every point drawn toward the middle of its neighbours and put back onto the skin, twice: a rim that runs
  // aslant through the cells would else come out as a row of teeth.
  const sum = new Float32Array(points.length), count = new Uint8Array(points.length / 3);
  for (let round = 0; round < 3; round++) {
    if (round) {
      sum.fill(0); count.fill(0);
      for (let t = 0; t < tris.length; t += 3) for (let e = 0; e < 3; e++) {
        const a = tris[t + e], b = tris[t + ((e + 1) % 3)];
        for (let k = 0; k < 3; k++) sum[a * 3 + k] += pos[b * 3 + k];
        count[a]++;
      }
      for (let i = 0; i < count.length; i++) if (count[i]) for (let k = 0; k < 3; k++) pos[i * 3 + k] += (sum[i * 3 + k] / count[i] - pos[i * 3 + k]) * 0.6;
    }
    for (let i = 0; i < pos.length; i += 3) settle(i, round ? 2 : 3);
  }
  for (let i = 0; i < pos.length; i += 3) nor.set(normal(f, pos[i], pos[i + 1], pos[i + 2], Math.min(1e-3, cell * 0.08)), i);
  let index = new Uint32Array(tris);
  if (!index.length) throw new Error('This solid has no skin: nothing of it lies inside its box.');
  if (error > 0) {
    await MeshoptSimplifier.ready;
    // The error is absolute, in figure heights. The normal counts, so a crease keeps its triangles, and so does the
    // distance to a painted edge where it is near one.
    const n = pos.length / 3;
    const extra = new Float32Array(n * 4);
    const lock = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      extra.set(nor.subarray(i * 3, i * 3 + 3), i * 4);
      if (edge) {
        const d = edge(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        extra[i * 4 + 3] = Math.max(-0.024, Math.min(0.024, d));
        lock[i] = Math.abs(d) < cell * 0.95 ? 1 : 0; // the points along a painted edge stay, or the edge would fray
      }
    }
    [index] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, extra, 4, [0.006, 0.006, 0.006, edge ? 0.5 : 0], lock, 12, error, ['ErrorAbsolute']);
  }
  return compact(pos, nor, index);
}

/** A turned solid (a plate, a stand): rings of points from the middle of the top to the middle of the underside. */
export function turned(profile, around = 72) {
  const pos = [], nor = [], index = [], rows = [];
  profile.forEach(([r, y, nr, ny, n = around]) => {
    rows.push([pos.length / 3, r === 0 ? 1 : n]);
    for (let i = 0; i < (r === 0 ? 1 : n); i++) { const a = (i / n) * Math.PI * 2; pos.push(Math.sin(a) * r, y, Math.cos(a) * r); nor.push(Math.sin(a) * nr, ny, Math.cos(a) * nr); }
  });
  for (let k = 1; k < rows.length; k++) {
    const [a, na] = rows[k - 1], [b, nb] = rows[k];
    // Two rings may hold different numbers of points: always go on along the one that lags behind.
    let i = 0, j = 0;
    while (i < na || j < nb) {
      if (nb > 1 && (na === 1 || (j + 1) / nb <= (i + 1) / na) && j < nb) { index.push(a + (i % na), b + j, b + ((j + 1) % nb)); j++; }
      else if (na > 1 && i < na) { index.push(a + i, b + (j % nb), a + ((i + 1) % na)); i++; } else break;
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), index: new Uint32Array(index) };
}

function compact(pos, nor, index) {
  const map = new Map();
  const p = [], q = [];
  const out = new Uint32Array(index.length);
  index.forEach((v, i) => {
    if (!map.has(v)) { map.set(v, map.size); p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); q.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); }
    out[i] = map.get(v);
  });
  return { pos: new Float32Array(p), nor: new Float32Array(q), index: out };
}
