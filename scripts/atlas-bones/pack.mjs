// Write the two models of the whole dog with every bone as a part of its own.
//
//   git show <commit before the bones>:public/atlas/canine-visible-ajou-detail-f6d63d2d1614.glb > $T/detail.glb
//   git show <the same>:public/atlas/canine-visible-ajou-quick-bbcf8dd18470.glb > $T/quick.glb
//   python3 -I scripts/atlas-bones/divide.py $T/detail.glb $T/bones.json
//   node scripts/atlas-bones/pack.mjs $T
//   node scripts/regen-atlas-registry.mjs
//
// The organs stay as they were in each file. The bones of the finer file stand in both: packed with meshopt the
// smaller model still weighs less than before. Normals are taken over the whole surface before it is divided, so no
// seam shows where two bones meet.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer';

const ID = 'canine-visible-ajou';
const from = process.argv[2];
if (!from) throw new Error('Name the folder with detail.glb, quick.glb and bones.json.');
const out = resolve('public/atlas');
await MeshoptEncoder.ready;

/** The name divide.py uses, as the id of the part. */
export function boneId(name) {
  if (name === 'C1') return 'atlas';
  if (name === 'C2') return 'axis';
  if (/^(Cd\d|caudal)$/.test(name)) return 'caudal-vertebrae';
  if (name.startsWith('cartilage')) return 'sternum';
  if (/^[CTL]\d+$/.test(name)) return name.toLowerCase();
  const [, bone, number, side] = name.match(/^([a-z]+)(\d*)([LR]?)$/);
  if (!side) return bone;
  const kind = { rib: `rib-${number}`, hip: 'hip-bone', dewclaw: 'forepaw' }[bone] || bone;
  return `${side === 'L' ? 'left' : 'right'}-${kind}`;
}

const BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4 };
const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array };

function read(path) {
  const data = readFileSync(path);
  const size = data.readUInt32LE(12);
  const doc = JSON.parse(data.subarray(20, 20 + size));
  const body = data.subarray(28 + size);
  const values = (at) => {
    const a = doc.accessors[at];
    const view = doc.bufferViews[a.bufferView];
    const wide = a.type === 'VEC3' ? 3 : 1;
    const step = view.byteStride || wide * BYTES[a.componentType];
    const start = (view.byteOffset || 0) + (a.byteOffset || 0);
    const to = new ARRAYS[a.componentType](a.count * wide);
    const bytes = new DataView(body.buffer, body.byteOffset + start);
    const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32' }[a.componentType];
    for (let i = 0; i < a.count; i += 1) for (let k = 0; k < wide; k += 1) to[i * wide + k] = bytes[get](i * step + k * BYTES[a.componentType], true);
    return to;
  };
  const meshes = new Map();
  for (const node of doc.nodes) {
    if (node.mesh === undefined) continue;
    if (node.translation || node.rotation || node.scale || node.matrix) throw new Error(`${node.name} is placed by its node.`);
    const { attributes, indices } = doc.meshes[node.mesh].primitives[0];
    meshes.set(node.name, { points: values(attributes.POSITION), normals: values(attributes.NORMAL), faces: Uint32Array.from(values(indices)) });
  }
  return { root: doc.nodes.find((node) => node.children), meshes };
}

function readBones(path) {
  const d = JSON.parse(readFileSync(path, 'utf8'));
  const raw = (key, Type) => {
    const bytes = Buffer.from(d[key], 'base64');
    return new Type(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  };
  const points = raw('points', Int16Array);
  const faces = raw('faces', Uint32Array);
  const bones = raw('bones', Uint8Array);
  const at = (v) => [points[v * 3], points[v * 3 + 1], points[v * 3 + 2]];
  const less = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const sum = new Float64Array(points.length);
  for (let f = 0; f < faces.length; f += 3) {
    const corner = [faces[f], faces[f + 1], faces[f + 2]];
    const p = corner.map(at);
    const [u, v] = [less(p[1], p[0]), less(p[2], p[0])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const long = Math.hypot(...n) || 1;
    corner.forEach((vertex, i) => {
      const [e, g] = [less(p[(i + 1) % 3], p[i]), less(p[(i + 2) % 3], p[i])];
      const wide = Math.acos(Math.max(-1, Math.min(1, dot(e, g) / (Math.hypot(...e) * Math.hypot(...g) || 1))));
      for (let k = 0; k < 3; k += 1) sum[vertex * 3 + k] += (n[k] / long) * wide;
    });
  }
  // A point put on an edge for a border has the normal of that place on the edge, so the cut does not show.
  const unit = (v) => { const n = [sum[v * 3], sum[v * 3 + 1], sum[v * 3 + 2]]; const long = Math.hypot(...n) || 1; return n.map((value) => value / long); };
  d.mids.forEach(([u, v, t], i) => {
    const [n, m] = [unit(u), unit(v)];
    const vertex = points.length / 3 - d.mids.length + i;
    for (let k = 0; k < 3; k += 1) sum[vertex * 3 + k] = n[k] + (m[k] - n[k]) * t;
  });
  const parts = new Map();
  bones.forEach((bone, f) => {
    const id = boneId(d.names[bone]);
    if (!parts.has(id)) parts.set(id, { seen: new Map(), points: [], normals: [], faces: [] });
    const part = parts.get(id);
    for (let i = 0; i < 3; i += 1) {
      const vertex = faces[f * 3 + i];
      if (!part.seen.has(vertex)) {
        part.seen.set(vertex, part.seen.size);
        const n = [sum[vertex * 3], sum[vertex * 3 + 1], sum[vertex * 3 + 2]];
        const long = Math.hypot(...n) || 1;
        part.points.push(...at(vertex));
        part.normals.push(...n.map((value) => Math.round((value / long) * 127)));
      }
      part.faces.push(part.seen.get(vertex));
    }
  });
  return new Map([...parts].map(([id, part]) => [id, { points: Int16Array.from(part.points), normals: Int8Array.from(part.normals), faces: Uint32Array.from(part.faces) }]));
}

function write(root, meshes) {
  const doc = {
    asset: { version: '2.0', generator: 'VetMock scripts/atlas-bones/pack.mjs' },
    extensionsUsed: ['KHR_mesh_quantization', 'EXT_meshopt_compression'],
    extensionsRequired: ['KHR_mesh_quantization', 'EXT_meshopt_compression'],
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: root.name, extras: root.extras, children: [] }],
    meshes: [], materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.58 }, doubleSided: true }],
    accessors: [], bufferViews: [], buffers: [],
  };
  const chunks = [];
  let packed = 0;
  let plain = 0;
  const view = (bytes, count, stride, mode, target) => {
    const data = mode === 'ATTRIBUTES' ? MeshoptEncoder.encodeVertexBuffer(bytes, count, stride) : MeshoptEncoder.encodeIndexBuffer(bytes, count, stride);
    doc.bufferViews.push({
      buffer: 1, byteOffset: plain, byteLength: bytes.byteLength, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target,
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: packed, byteLength: data.length, byteStride: stride, count, mode } },
    });
    const pad = (4 - (data.length % 4)) % 4;
    chunks.push(Buffer.from(data), Buffer.alloc(pad));
    packed += data.length + pad;
    plain += Math.ceil(bytes.byteLength / 4) * 4;
    return doc.bufferViews.length - 1;
  };
  for (const [name, mesh] of meshes) {
    const faces = Uint32Array.from(mesh.faces);
    const [remap, count] = MeshoptEncoder.reorderMesh(faces, true, true);
    const points = new Int16Array(count * 4);
    const normals = new Int8Array(count * 4);
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    remap.forEach((to, vertex) => {
      if (to === 0xffffffff) return;
      for (let k = 0; k < 3; k += 1) {
        const value = mesh.points[vertex * 3 + k];
        points[to * 4 + k] = value;
        normals[to * 4 + k] = mesh.normals[vertex * 3 + k];
        low[k] = Math.min(low[k], value);
        high[k] = Math.max(high[k], value);
      }
    });
    const small = count < 65536;
    const index = small ? Uint16Array.from(faces) : faces;
    const first = doc.accessors.length;
    doc.accessors.push(
      { bufferView: view(new Uint8Array(points.buffer), count, 8, 'ATTRIBUTES', 34962), componentType: 5122, normalized: true, count, type: 'VEC3', min: low, max: high },
      { bufferView: view(new Uint8Array(normals.buffer), count, 4, 'ATTRIBUTES', 34962), componentType: 5120, normalized: true, count, type: 'VEC3' },
      { bufferView: view(new Uint8Array(index.buffer), index.length, small ? 2 : 4, 'TRIANGLES', 34963), componentType: small ? 5123 : 5125, count: index.length, type: 'SCALAR' },
    );
    doc.meshes.push({ name, primitives: [{ attributes: { POSITION: first, NORMAL: first + 1 }, indices: first + 2, material: 0 }] });
    doc.nodes[0].children.push(doc.nodes.length);
    doc.nodes.push({ name, mesh: doc.meshes.length - 1 });
    mesh.vertices = count;
  }
  doc.buffers.push({ byteLength: packed }, { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } });
  const text = Buffer.from(JSON.stringify(doc));
  const json = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + json.length + packed, 8);
  head.writeUInt32LE(json.length, 12);
  head.write('JSON', 16);
  const mid = Buffer.alloc(8);
  mid.writeUInt32LE(packed, 0);
  mid.write('BIN\0', 4);
  return Buffer.concat([head, json, mid, ...chunks]);
}

const proofPath = join(out, `${ID}-provenance.json`);
const proof = JSON.parse(readFileSync(proofPath, 'utf8'));
const bones = readBones(join(from, 'bones.json'));
// The order in which a list of bones is read: head, spine, chest, then the legs from the top down.
const LEG = ['scapula', 'humerus', 'radius', 'ulna', 'carpus', 'metacarpus', 'forepaw', 'hip-bone', 'femur', 'tibia', 'fibula', 'tarsus', 'calcaneus', 'metatarsus', 'hindpaw'];
const count = (to, name) => Array.from({ length: to }, (_, i) => name(i + 1));
const order = [
  'skull', 'mandible', 'hyoid', 'atlas', 'axis', ...count(5, (n) => `c${n + 2}`), ...count(13, (n) => `t${n}`), ...count(7, (n) => `l${n}`), 'sacrum', 'caudal-vertebrae',
  'sternum', ...count(13, (n) => [`left-rib-${n}`, `right-rib-${n}`]).flat(), ...LEG.flatMap((name) => [`left-${name}`, `right-${name}`]),
];
if (order.length !== bones.size || order.some((id) => !bones.has(id))) throw new Error(`Bones do not match: ${[...bones.keys()].filter((id) => !order.includes(id))} / ${order.filter((id) => !bones.has(id))}`);

for (const quality of ['quick', 'detail']) {
  const { root, meshes } = read(join(from, `${quality}.glb`));
  const known = new Map(proof.profiles[quality].parts.map((part) => [part.id, part]));
  const all = new Map();
  for (const [name, mesh] of meshes) {
    if (name !== 'bones') all.set(name, mesh);
    else for (const id of order) all.set(id, { ...bones.get(id) });
  }
  root.extras.change = 'Normalised display coordinates, topology-preserving simplification, 16-bit positions; source transform recorded in ledger. The one bone surface of the source is divided into named bones by VetMock.';
  const file = write(root, all);
  const sha256 = createHash('sha256').update(file).digest('hex');
  const model = `${ID}-${quality}-${sha256.slice(0, 12)}.glb`;
  for (const old of readdirSync(out)) if (old.startsWith(`${ID}-${quality}-`) && old !== model) unlinkSync(join(out, old));
  writeFileSync(join(out, model), file);
  const whole = known.get('bones') || proof.bonesOfTheSource[quality];
  proof.bonesOfTheSource = { ...proof.bonesOfTheSource, [quality]: whole };
  Object.assign(proof.profiles[quality], {
    model: `/atlas/${model}`, bytes: file.length, gzipBytes: gzipSync(file, { level: 9 }).length, sha256,
    parts: [...all].map(([id, mesh]) => ({
      ...(known.get(id) || { id, originalName: 'bones', dividedBy: 'scripts/atlas-bones/divide.py' }), triangles: mesh.faces.length / 3, vertices: mesh.vertices,
    })),
  });
  console.log(quality, model, file.length, 'bytes,', all.size, 'parts');
}
writeFileSync(proofPath, `${JSON.stringify(proof, null, 2)}\n`);
