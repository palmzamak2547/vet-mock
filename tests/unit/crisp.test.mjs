// A photograph brought nearer than its own points is made crisp on the device (src/lib/crisp). It must come nearer to
// the truth, not only look sharper: students read cells and organisms in these pictures.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { coloured, crisp } from '../../src/lib/crisp/sums.js';
import { paintCrisp } from '../../src/lib/crisp/near.js';
import { ROWS, pictureSrc } from '../../src/lib/tissues.js';

const light = (data, channels) => Float32Array.from({ length: data.length / channels }, (_, i) => 0.299 * data[i * channels] + 0.587 * data[i * channels + 1] + 0.114 * data[i * channels + 2]);
const inner = (W, H, tell) => { for (let y = 6; y < H - 6; y += 1) for (let x = 6; x < W - 6; x += 1) tell(y * W + x); };
const apart = (a, b, W, H) => { let sum = 0; inner(W, H, (i) => { sum += (a[i] - b[i]) ** 2; }); return sum; };
const edges = (a, W, H) => { let sum = 0; inner(W, H, (i) => { sum += Math.abs(a[i] - a[i + 1]) + Math.abs(a[i] - a[i + W]); }); return sum; };

test('a picture made small and brought back stands nearer to the original than one only enlarged', async () => {
  const large = [];
  for (const row of ROWS.filter((_, i) => i % 9 === 0)) {
    const file = `public${pictureSrc(row.pictures[0])}`, { width, height } = await sharp(file).metadata();
    if (width >= 1200) large.push([file, height / width]);
  }
  assert.ok(large.length >= 6, `${large.length} large pictures of the library`);
  const all = [];
  for (const [file, shape] of large.slice(0, 8)) {
    const w = 320, h = Math.round(320 * shape), W = 2 * w, H = 2 * h;
    const whole = await sharp(file).resize(W, H, { fit: 'fill' }).flatten({ background: 'white' }).toColourspace('srgb').raw().toBuffer();
    const small = await sharp(whole, { raw: { width: W, height: H, channels: 3 } }).resize(w, h).jpeg({ quality: 85 }).toBuffer();
    const made = crisp({ data: await sharp(small).ensureAlpha().raw().toBuffer(), width: w, height: h });
    assert.deepEqual([made.width, made.height], [W, H]);
    const truth = light(whole, 3), mine = light(made.data, 4);
    const plain = light(await sharp(small).resize(W, H, { kernel: 'cubic' }).removeAlpha().raw().toBuffer(), 3);
    assert.ok(apart(mine, truth, W, H) < apart(plain, truth, W, H) * 0.9, `${file}: nearer to the original`);
    const kept = edges(mine, W, H) / edges(truth, W, H);
    assert.ok(kept > edges(plain, W, H) / edges(truth, W, H), `${file}: more of its edges are there`);
    all.push(kept);
  }
  const mean = all.reduce((sum, v) => sum + v, 0) / all.length;
  assert.ok(mean < 1 && Math.max(...all) < 1.1, `and none that the originals have not (${all.map((v) => v.toFixed(2))})`);
});

test('an edge gets no halo, a flat ground stays flat, and colours stay what they are', () => {
  const w = 40, h = 30, data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) data.set(i % w < 20 ? [90, 40, 120, 255] : [230, 200, 225, 255], i * 4);
  const made = crisp({ data, width: w, height: h });
  const at = (x, y) => [...made.data.slice((y * made.width + x) * 4, (y * made.width + x) * 4 + 4)];
  assert.deepEqual(at(10, 30), [90, 40, 120, 255]);
  assert.deepEqual(at(70, 30), [230, 200, 225, 255]);
  for (let x = 0; x < made.width; x += 1) {
    const [r, g, b] = at(x, 30);
    assert.ok(r >= 90 - 16 && r <= 230 + 16 && g >= 40 - 16 && g <= 200 + 16 && b >= 120 - 16, `${x}: ${[r, g, b]}`);
  }
});

test('a radiograph stays as the file has it, and so does a picture that is large enough or belongs to another site', async (t) => {
  const grey = new Uint8ClampedArray(4000).map((_, i) => (i % 4 === 3 ? 255 : (i >> 2) % 250));
  assert.equal(coloured(grey), false);
  assert.equal(coloured(new Uint8ClampedArray(4000).map((_, i) => [150, 90, 160, 255][i % 4])), true);
  const never = () => assert.fail('no helper is started');
  const go = new AbortController().signal;
  const pen = { fillRect() {}, drawImage() {}, getImageData() { throw new Error('tainted'); } };
  const canvas = { getContext: () => pen };
  const before = globalThis.document;
  globalThis.document = { createElement: () => canvas };
  t.after(() => { globalThis.document = before; });
  assert.equal(await paintCrisp({ naturalWidth: 1400, naturalHeight: 1000 }, canvas, go, { makeWorker: never }), false);
  assert.equal(await paintCrisp({ naturalWidth: 0, naturalHeight: 0 }, canvas, go, { makeWorker: never }), false);
  await assert.rejects(paintCrisp({ naturalWidth: 500, naturalHeight: 400 }, canvas, go, { makeWorker: never }), /tainted/);
});

test('a picture that Safari first draws as a blank is read again until it is there', async (t) => {
  let reads = 0, sent = null, painted = null;
  const pen = {
    fillRect() {}, drawImage() {},
    getImageData: () => { reads += 1; return { data: new Uint8ClampedArray(16).fill(reads < 3 ? 255 : 90) }; },
    putImageData: (made) => { painted = made; },
  };
  const canvas = { getContext: () => pen };
  const before = [globalThis.document, globalThis.ImageData];
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  t.after(() => { [globalThis.document, globalThis.ImageData] = before; });
  const makeWorker = () => ({
    postMessage(message) { sent = message.data[0]; this.onmessage({ data: { data: new Uint8ClampedArray(64), width: 4, height: 4 } }); },
    terminate() {},
  });
  assert.equal(await paintCrisp({ naturalWidth: 2, naturalHeight: 2 }, canvas, new AbortController().signal, { makeWorker }), true);
  assert.equal(sent, 90, 'the helper got the picture, not the blank');
  assert.deepEqual([painted.width, canvas.width], [4, 4]);
});
