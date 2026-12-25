// A figure into the file the site draws: triangles, colours, soft shade in the folds, the skeleton, and nothing
// a decoder without WebAssembly could not read (the page's policy allows none).
import { MeshoptEncoder } from 'meshoptimizer';
import { meshOf } from './mesh.mjs';
import { any } from './sdf.mjs';
import { rgb, smooth, mix, swing, held, mirror, POSE, ARMS_OUT } from './kit.mjs';

const PAINT_REACH = 0.03; // how far from its edge a painted shape still knows the distance
const RAYS = (() => { const out = []; const n = 28; for (let i = 0; i < n; i++) { const z = (i + 0.5) / n, r = Math.sqrt(1 - z * z), a = i * 2.399963; out.push([Math.cos(a) * r, Math.sin(a) * r, z]); } return out; })();
const colour = (c, ...at) => (typeof c === 'function' ? c(...at) : typeof c === 'string' ? rgb(c) : c);
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

/** Light that reaches a point from the half of the sky it can see, the floor counted in. */
function open(solids, p, n) {
  const t = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0];
  const l = Math.hypot(...t); t.forEach((v, i) => { t[i] = v / l; });
  const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  let sum = 0, all = 0;
  for (const [u, v, w] of RAYS) {
    const d = [0, 1, 2].map((i) => t[i] * u + b[i] * v + n[i] * w);
    let far = 0.012, seen = 1;
    for (let s = 0; s < 9 && far < 0.26; s++) {
      const [x, y, z] = p.map((q, i) => q + d[i] * far);
      const h = Math.min(solids(x, y, z), y + 0.002);
      if (h < 0.0012) { seen = far / 0.26; break; }
      far += Math.max(0.01, h * 0.9);
    }
    sum += seen * w; all += w;
  }
  return sum / all;
}

/** Which joints a point follows. On the trunk it stays with the trunk; the farther out, the more it goes with the limb. */
function weights({ bind, soft, pad }, p) {
  if (typeof bind === 'string') return [[bind, 1]];
  if (bind[0][0] === 'Body') {
    const out = smooth(0, 0.05, bind[0][1](...p) - pad);
    const far = bind.slice(1).map(([name, f]) => [name, f(...p)]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    const raw = far.map(([name, d]) => [name, Math.exp((far[0][1] - d) / soft)]);
    const sum = raw.reduce((s, [, w]) => s + w, 0);
    return [['Body', 1 - out], ...raw.map(([name, w]) => [name, (out * w) / sum])].filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]);
  }
  const raw = bind.map(([name, f]) => [name, Math.exp(-Math.max(0, f(...p)) / soft)]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = raw.reduce((s, [, w]) => s + w, 0) || 1;
  return raw.map(([name, w]) => [name, w / sum]).filter(([, w]) => w > 0.004);
}

export async function build(make, { draft = false } = {}) {
  POSE.out = 0;
  const figure = make();
  POSE.out = ARMS_OUT;
  const spread = make();
  const shoulder = { ArmL: figure.joints.ArmL[1], ArmR: figure.joints.ArmR[1] };
  const lift = { ArmL: -ARMS_OUT, ArmR: ARMS_OUT };
  /** Where a point of the skin with its arms out is once they hang. */
  const hang = (p, w) => { const at = [0, 0, 0]; for (const [name, share] of w) { const q = lift[name] ? swing(p, shoulder[name], -lift[name]) : p; for (let k = 0; k < 3; k++) at[k] += q[k] * share; } return at; };
  const turnBack = (q, w) => swing(q, [0, 0, 0], -w.reduce((a, [name, share]) => a + (lift[name] || 0) * share, 0));
  for (const s of figure.solids) if (!Number.isFinite(s.f(0, 0.5, 0))) throw new Error(`${figure.id}, ${s.name}: the solid gives no number.`);
  const names = Object.keys(figure.joints);
  const raised = (s) => (s.bind === 'ArmR' ? held(s.f, shoulder.ArmR) : s.bind === 'ArmL' ? mirror(held(mirror(s.f), shoulder.ArmR)) : s.f);
  const shading = any(...figure.solids.filter((s) => s.shade).map((s) => s.f));
  const shadingOut = any(...figure.solids.map((s, i) => [s, spread.solids[i]]).filter(([s]) => s.shade).map(([s, o]) => (typeof s.bind === 'string' ? raised(s) : o.f)));
  const verts = [];
  const index = [];
  const parts = [];
  for (const [i, s] of figure.solids.entries()) {
    const skin = typeof s.bind !== 'string';
    const o = skin ? spread.solids[i] : s; // what is made of triangles: a skin with its arms out, all else as it stands
    const limb = skin && s.bind.some(([name]) => lift[name]);
    const edge = s.paint.length ? (...p) => { const at = limb ? hang(p, weights(o, p)) : p; return Math.min(PAINT_REACH, ...s.paint.map((pt) => pt.d(...at, null, p))); } : null;
    const mesh = s.mesh || await meshOf(o.f, { cell: s.cell, error: s.error, edge, box: s.room || bounds(o.f, s.cell) }).catch((error) => { throw new Error(`${figure.id}, ${s.name}: ${error.message}`); });
    const others = any(...(skin ? spread : figure).solids.filter((v) => v !== o && v.shade && sameRide(v.bind, s.bind)).map((v) => v.f), () => 1);
    const base = verts.length;
    const n = mesh.pos.length / 3;
    const deep = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      let made = [...mesh.pos.subarray(i * 3, i * 3 + 3)], out = [...mesh.nor.subarray(i * 3, i * 3 + 3)];
      deep[i] = others(...made) < -0.0095 ? 1 : 0;
      const w = weights(o, made);
      // p and q: the point and the way out of it as the figure stands; made and out: with its arms held out.
      const p = limb ? hang(made, w) : made, q = limb ? turnBack(out, w) : out;
      if (lift[s.bind]) { made = swing(made, shoulder[s.bind], lift[s.bind]); out = swing(out, [0, 0, 0], lift[s.bind]); }
      let c = colour(s.color, ...p, q, made);
      const flush = (v) => s.blush.reduce((a, b) => mix(a, rgb(b.color), (b.power ?? 0.6) * (1 - smooth(b.r * 0.25, b.r, Math.hypot(...b.at.map((w, k) => p[k] - w))))), v);
      c = flush(c);
      let near = { d: PAINT_REACH, color: null };
      for (const pt of s.paint) { const d = pt.d(...p, q, made); if (d < near.d || !near.color) near = { d, color: flush(colour(pt.color, ...p, q, made)) }; }
      const seen = () => { const at = open(shading, p.map((v, k) => v + q[k] * 0.002), q); return limb || lift[s.bind] ? at * 0.4 + 0.6 * open(shadingOut, made.map((v, k) => v + out[k] * 0.002), out) : at; };
      const shade = s.ao && !deep[i] && !draft ? 1 - (1 - seen()) * (typeof s.ao === 'function' ? s.ao(...p) : s.ao) : 1;
      verts.push({
        p: made, q: out, w,
        base: [...c.map(byte), byte(shade)],
        paint: [...(near.color || c).map(byte), byte(0.5 + (0.5 * Math.max(-PAINT_REACH, Math.min(PAINT_REACH, near.d))) / PAINT_REACH)],
        finish: [byte(s.rough), byte(s.fuzz), byte(s.paintRough), byte(s.glow)],
      });
    }
    calm(verts, base, mesh.index, deep);
    let kept = 0;
    for (let i = 0; i < mesh.index.length; i += 3) {
      const t = [0, 1, 2].map((k) => mesh.index[i + k]);
      if (t.every((v) => deep[v])) continue;
      index.push(...t.map((v) => v + base)); kept++;
    }
    parts.push([s.name, kept]);
  }
  const own = verts.filter((v) => !v.w.every(([name]) => name === 'Root')).map((v) => hang(v.p, v.w));
  const size = { top: +Math.max(...own.map((p) => p[1])).toFixed(3), reach: +Math.max(...own.map((p) => Math.hypot(p[0], p[2]))).toFixed(3) };
  return { ...(await write(figure, names, lift, verts, index, size)), parts, size };
}
/** The shade of each point drawn toward its neighbours', and a point hidden in another solid takes theirs: left light, it showed as a blotch at the edge. */
function calm(verts, base, index, deep) {
  const n = deep.length;
  for (let round = 0; round < 3; round++) {
    const sum = new Float64Array(n), count = new Uint16Array(n);
    for (let i = 0; i < index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const u = index[i + a], v = index[i + b];
      if (!deep[v]) { sum[u] += verts[base + v].base[3]; count[u]++; }
      if (!deep[u]) { sum[v] += verts[base + u].base[3]; count[v]++; }
    }
    for (let i = 0; i < n; i++) if (count[i]) { const c = verts[base + i].base, mean = sum[i] / count[i]; c[3] = Math.round(deep[i] ? mean : c[3] * 0.5 + mean * 0.5); }
  }
}
const sameRide = (a, b) => (typeof a === 'string' && typeof b === 'string' ? a === b : typeof a !== 'string' && typeof b !== 'string');

/** Where a solid is: blocks its skin may run through, halved until they are small. */
function bounds(f, cell) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  const look = (x, y, z, half) => {
    if (Math.abs(f(x, y, z)) > half * 1.733 * 1.8) return;
    if (half < 0.012) { [x, y, z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - half); hi[i] = Math.max(hi[i], v + half); }); return; }
    const h = half / 2;
    for (const a of [-h, h]) for (const b of [-h, h]) for (const c of [-h, h]) look(x + a, y + b, z + c, h);
  };
  for (let x = -0.7; x < 0.8; x += 0.2) for (let y = -0.1; y < 1.5; y += 0.2) for (let z = -0.7; z < 0.8; z += 0.2) look(x, y, z, 0.1);
  if (hi[0] < lo[0]) throw new Error('a solid with nothing in it');
  return [lo.map((v) => v - cell * 2), hi.map((v) => v + cell * 2)];
}

async function write(figure, names, lift, verts, index, size) {
  await MeshoptEncoder.ready;
  // Order the triangles for the graphics card, and the points in the order they are met.
  const [remap, unique] = MeshoptEncoder.reorderMesh(new Uint32Array(index), true, true);
  const idx = new Uint32Array(index);
  for (let i = 0; i < idx.length; i++) idx[i] = remap[idx[i]];
  const list = new Array(unique);
  verts.forEach((v, i) => { if (remap[i] !== 0xffffffff) list[remap[i]] = v; });
  const n = list.length;
  if (n > 65535) throw new Error(`${figure.id}: ${n} points`);

  const lo = [0, 1, 2].map((i) => Math.min(...list.map((v) => v.p[i])));
  const hi = [0, 1, 2].map((i) => Math.max(...list.map((v) => v.p[i])));
  const mid = lo.map((v, i) => (v + hi[i]) / 2);
  const reach = Math.max(...hi.map((v, i) => (v - lo[i]) / 2));
  const position = new Int16Array(n * 4), nrm = new Int8Array(n * 4), base = new Uint8Array(n * 4), paint = new Uint8Array(n * 4), finish = new Uint8Array(n * 4), joints = new Uint8Array(n * 4), share = new Uint8Array(n * 4);
  // 13 bits hold a place to a tenth of a thousandth of the figure; the rest would only make the file larger.
  const grid = 4;
  list.forEach((v, i) => {
    for (let k = 0; k < 3; k++) {
      position[i * 4 + k] = Math.round((((v.p[k] - mid[k]) / reach) * 32764) / grid) * grid;
      nrm[i * 4 + k] = Math.round(v.q[k] * 63) * 2;
    }
    base.set(v.base, i * 4); paint.set(v.paint, i * 4); finish.set(v.finish, i * 4);
    let left = 255;
    v.w.forEach(([name, w], k) => { joints[i * 4 + k] = names.indexOf(name); const b = k === v.w.length - 1 ? left : Math.min(left, Math.round(w * 255)); share[i * 4 + k] = b; left -= b; });
    if (left) share[i * 4] += left;
  });

  const chunks = []; let offset = 0;
  const views = [], accessors = [];
  const put = (bytes) => { const at = offset; const pad = (4 - (bytes.length % 4)) % 4; chunks.push(Buffer.from(bytes), Buffer.alloc(pad)); offset += bytes.length + pad; return at; };
  let plain = 0;
  const attribute = (array, type, componentType, extra = {}) => {
    const stride = 4 * array.BYTES_PER_ELEMENT;
    const src = new Uint8Array(array.buffer);
    const packed = MeshoptEncoder.encodeGltfBuffer(src, n, stride, 'ATTRIBUTES');
    const byteOffset = put(packed);
    views.push({ buffer: 1, byteOffset: plain, byteLength: src.length, byteStride: stride, target: 34962, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset, byteLength: packed.length, byteStride: stride, count: n, mode: 'ATTRIBUTES' } } });
    plain += src.length;
    accessors.push({ bufferView: views.length - 1, componentType, count: n, type, ...extra });
    return accessors.length - 1;
  };
  const attributes = {
    POSITION: attribute(position, 'VEC3', 5122, { normalized: true, min: lo.map((v, i) => (v - mid[i]) / reach), max: hi.map((v, i) => (v - mid[i]) / reach) }),
    NORMAL: attribute(nrm, 'VEC3', 5120, { normalized: true }),
    _BASE: attribute(base, 'VEC4', 5121, { normalized: true }),
    _PAINT: attribute(paint, 'VEC4', 5121, { normalized: true }),
    _FINISH: attribute(finish, 'VEC4', 5121, { normalized: true }),
    JOINTS_0: attribute(joints, 'VEC4', 5121),
    WEIGHTS_0: attribute(share, 'VEC4', 5121, { normalized: true }),
  };
  const short = new Uint16Array(idx);
  const packed = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(short.buffer), short.length, 2, 'TRIANGLES');
  const at = put(packed);
  views.push({ buffer: 1, byteOffset: plain, byteLength: short.byteLength, target: 34963, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: at, byteLength: packed.length, byteStride: 2, count: short.length, mode: 'TRIANGLES' } } });
  plain += short.byteLength + (short.byteLength % 4);
  accessors.push({ bufferView: views.length - 1, componentType: 5123, count: short.length, type: 'SCALAR' });
  const indices = accessors.length - 1;

  // Each joint's own place, and what takes a packed point into it.
  const inverse = new Float32Array(names.length * 16);
  const unit = (reach * 32767) / 32764;
  names.forEach((name, j) => {
    const o = figure.joints[name][1];
    const c = Math.cos(lift[name] || 0) * unit, s = -Math.sin(lift[name] || 0) * unit;
    const at = swing(mid.map((v, i) => v - o[i]), [0, 0, 0], -(lift[name] || 0));
    inverse.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, unit, 0, ...at, 1], j * 16);
  });
  const invAt = put(new Uint8Array(inverse.buffer));
  views.push({ buffer: 0, byteOffset: invAt, byteLength: inverse.byteLength });
  accessors.push({ bufferView: views.length - 1, componentType: 5126, count: names.length, type: 'MAT4' });

  const nodes = names.map((name) => {
    const [parent, o] = figure.joints[name];
    const from = parent ? figure.joints[parent][1] : [0, 0, 0];
    const children = names.map((c, i) => [c, i]).filter(([c]) => figure.joints[c][0] === name).map(([, i]) => i);
    return { name, translation: o.map((v, i) => +(v - from[i]).toFixed(5)), ...(/^Joy/.test(name) ? { scale: [0.001, 0.001, 0.001] } : {}), ...(children.length ? { children } : {}) };
  });
  nodes.push({ name: 'Skin', mesh: 0, skin: 0 });
  const json = {
    asset: { version: '2.0', generator: 'scripts/squad' },
    extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], extensionsRequired: ['EXT_meshopt_compression', 'KHR_mesh_quantization'],
    scene: 0, scenes: [{ nodes: [names.indexOf('Root'), nodes.length - 1], extras: size }], nodes,
    materials: [{ name: 'Toy' }],
    meshes: [{ name: figure.id, primitives: [{ attributes, indices, material: 0 }] }],
    skins: [{ joints: names.map((_, i) => i), skeleton: names.indexOf('Root'), inverseBindMatrices: accessors.length - 1 }],
    accessors, bufferViews: views,
    buffers: [{ byteLength: offset }, { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } }],
  };
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(chunks);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + text.length + 8 + bin.length, 8);
  const chunk = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
  return { glb: Buffer.concat([head, chunk(text.length, 0x4e4f534a), text, chunk(bin.length, 0x004e4942), bin]), points: n, triangles: idx.length / 3, weight: views.map((v) => ((v.extensions?.EXT_meshopt_compression.byteLength ?? v.byteLength) / 1024).toFixed(0)).join(' ') };
}
