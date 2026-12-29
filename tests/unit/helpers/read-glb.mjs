// A model of the Atlas as it lies in public/, read without a browser: packed parts are unpacked on the way.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from '../../../src/lib/squad/meshopt.js';

/** The document of a .glb and `read(accessor)`, its values as rows of numbers. */
export async function readGlb(path) {
  await MeshoptDecoder.ready;
  const bytes = readFileSync(new URL(`../../../public${path}`, import.meta.url));
  const length = bytes.readUInt32LE(12);
  const document = JSON.parse(bytes.subarray(20, 20 + length).toString());
  const binary = bytes.subarray(28 + length);
  const views = document.bufferViews.map((view) => {
    const packed = view.extensions?.EXT_meshopt_compression;
    if (!packed) return binary.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    const out = new Uint8Array(packed.count * packed.byteStride);
    const start = packed.byteOffset || 0;
    // A copy: the decoder writes into the slices it takes, and a slice of a Buffer is the Buffer.
    const source = new Uint8Array(binary.subarray(start, start + packed.byteLength));
    MeshoptDecoder.decodeGltfBuffer(out, packed.count, packed.byteStride, source, packed.mode, packed.filter);
    return Buffer.from(out.buffer);
  });
  const KINDS = { 5120: [1, 'readInt8'], 5121: [1, 'readUInt8'], 5122: [2, 'readInt16LE'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] };
  const read = (index) => {
    const accessor = document.accessors[index];
    const [size, method] = KINDS[accessor.componentType];
    const wide = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
    const step = document.bufferViews[accessor.bufferView].byteStride || size * wide;
    return Array.from({ length: accessor.count }, (_, i) => Array.from({ length: wide }, (__, axis) => (
      views[accessor.bufferView][method]((accessor.byteOffset || 0) + i * step + axis * size))));
  };
  return { bytes, document, read };
}
