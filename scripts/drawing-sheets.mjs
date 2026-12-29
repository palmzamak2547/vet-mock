// Draws the sheets a student writes on (src/data/drawing-sheets.js).
//
//   node scripts/drawing-sheets.mjs              every sheet
//   node scripts/drawing-sheets.mjs --only=a,b   these only
//
// A scan is drawn the way a plate in an atlas is: seen straight on, without perspective, in black on white paper. A
// line stands where the surface turns away or one bone passes behind another, a light grey where it leans back. Both are
// read off the geometry itself (its depth and its direction at every point): nothing is added by hand.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { ATLAS_CATALOG } from '../src/data/atlas-catalog.js';
import { DRAWING_GROUPS, DRAWING_SHEETS } from '../src/data/drawing-sheets.js';
import { aboutSheet } from './lib/drawing-about.mjs';
import { FORMS } from './lib/drawing-forms.mjs';

const DIR = resolve('public/templates');
const TABLE = 'src/data/drawing-sheets.generated.js';

/** Runs in the page: a specimen drawn in ink, as a data address. */
const PAGE = `
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './src/lib/squad/meshopt.js';
// One corner for each place, so that the light runs over the bone and not over its triangles.
const smooth = (geometry) => {
  const at = geometry.attributes.position, v = new T.Vector3(), seen = new Map(), to = [], kept = [];
  for (let i = 0; i < at.count; i += 1) {
    v.fromBufferAttribute(at, i);
    const key = [v.x, v.y, v.z].map((n) => n.toFixed(5)).join();
    if (!seen.has(key)) { seen.set(key, kept.length / 3); kept.push(v.x, v.y, v.z); }
    to.push(seen.get(key));
  }
  const index = geometry.index ? geometry.index.array : to.keys(), corners = [...index].map((i) => to[i]), faces = [];
  for (let i = 0; i < corners.length; i += 3) { const [a, b, c] = corners.slice(i, i + 3); if (a !== b && b !== c && a !== c) faces.push(a, b, c); }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(new Float32Array(kept), 3)); out.setIndex(faces); out.computeVertexNormals();
  return out;
};
window.drawInInk = async ({ bytes, parts, turn, from, up, tilt, crop, long }) => {
  const model = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)).buffer, '')).scene;
  const meshes = []; model.traverse((mesh) => { if (mesh.isMesh) meshes.push(mesh); });
  for (const mesh of meshes) { mesh.visible = !parts || parts.includes(mesh.name); if (mesh.visible) mesh.geometry = smooth(mesh.geometry); }
  const shown = meshes.filter((mesh) => mesh.visible), scene = new T.Scene();
  model.rotation.set(...turn.map(T.MathUtils.degToRad)); scene.add(model); model.updateMatrixWorld(true);
  const eye = new T.OrthographicCamera(); eye.up.set(...up); eye.position.set(...from).multiplyScalar(20); eye.lookAt(0, 0, 0);
  eye.rotateZ(T.MathUtils.degToRad(tilt)); eye.updateMatrixWorld(true);
  const box = new T.Box3(), v = new T.Vector3();
  for (const mesh of shown) { const at = mesh.geometry.attributes.position; for (let i = 0; i < at.count; i += 1) box.expandByPoint(v.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(eye.matrixWorldInverse)); }
  // crop: left, top, right and bottom of the wanted part, as shares of the whole.
  const wide = box.max.x - box.min.x, high = box.max.y - box.min.y;
  const left = box.min.x + wide * crop[0], right = box.min.x + wide * crop[2], top = box.max.y - high * crop[1], bottom = box.max.y - high * crop[3];
  const edge = 0.025 * Math.max(right - left, top - bottom);
  Object.assign(eye, { left: left - edge, right: right + edge, top: top + edge, bottom: bottom - edge, near: -box.max.z - 0.05, far: -box.min.z + 0.05 }); eye.updateProjectionMatrix();
  const unit = Math.max(eye.right - eye.left, eye.top - eye.bottom) / long, W = Math.round((eye.right - eye.left) / unit), H = Math.round((eye.top - eye.bottom) / unit);
  const renderer = new T.WebGLRenderer(), sheet = new T.WebGLRenderTarget(W, H, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  scene.overrideMaterial = new T.ShaderMaterial({ side: T.DoubleSide,
    vertexShader: 'varying vec3 n; varying float z; void main() { n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); z = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n; varying float z; void main() { vec3 q = length(n) > 0. ? normalize(n) : vec3(0., 0., 1.); gl_FragColor = vec4(q.z < 0. ? -q : q, z); }' });
  renderer.setClearColor(0, 0); renderer.setRenderTarget(sheet); renderer.clear(); renderer.render(scene, eye);
  const px = new Float32Array(W * H * 4); renderer.readRenderTargetPixels(sheet, 0, 0, W, H, px); renderer.dispose();
  const at = (x, y) => (Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))) * 4, out = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const i = at(x, y); if (!px[i + 3]) continue;
    let line = 0;
    for (const [dx, dy] of [[3, 0], [0, 3], [2, 2], [2, -2]]) {
      const a = at(x + dx, y + dy), b = at(x - dx, y - dy);
      if (!px[a + 3] || !px[b + 3]) { line = 1; break; }
      const step = (px[a + 3] + px[b + 3] - 2 * px[i + 3]) / unit / 3, turned = 1 - (px[a] * px[b] + px[a + 1] * px[b + 1] + px[a + 2] * px[b + 2]);
      line = Math.max(line, Math.min(1, (step - 0.9) / 3), Math.min(0.7, (turned - 0.25) / 0.9));
    }
    const light = Math.max(0, Math.min(1, px[i] * -0.35 + px[i + 1] * 0.55 + px[i + 2] * 0.76));
    out.fill(255 * (1 - 0.42 * (1 - light) ** 1.3) * (1 - 0.82 * line), ((H - 1 - y) * W + x) * 4, ((H - 1 - y) * W + x) * 4 + 3);
  }
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }); canvas.getContext('2d').putImageData(new ImageData(out, W, H), 0, 0);
  return canvas.toDataURL('image/png');
};`;

async function openDesk() {
  const { outputFiles: [script] } = await build({ stdin: { contents: PAGE, resolveDir: resolve('.'), loader: 'js' }, bundle: true, write: false, format: 'iife', logLevel: 'error' });
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.addScriptTag({ content: script.text });
  /** A specimen in ink as a sharp image, its longer side `long` pixels. */
  const ink = async ({ scan, parts, from, sides, up = [0, 1, 0], tilt = 0, crop = [0, 0, 1, 1] }, long = 1600) => {
    if (sides) return beside(await Promise.all(sides.map((side) => ink({ scan, parts, from: side, up, tilt, crop }, long))));
    const specimen = ATLAS_CATALOG.find(({ id }) => id === scan), known = specimen.parts.map(({ id }) => id);
    for (const part of parts || []) if (!known.includes(part)) throw new Error(`${scan} has no part "${part}"`);
    const bytes = readFileSync(resolve('public', specimen.profiles.detail.model.slice(1))).toString('base64');
    // Drawn at twice the size, so that a line has soft edges.
    const picture = await page.evaluate((asked) => window.drawInInk(asked), { bytes, parts, turn: specimen.turn || [0, 0, 0], from, up, tilt, crop, long: long * 2 });
    const image = sharp(await sharp(Buffer.from(picture.split(',')[1], 'base64')).png().toBuffer()), { width, height } = await image.metadata();
    return sharp(await image.resize(Math.round(width / 2), Math.round(height / 2)).grayscale().png().toBuffer());
  };
  /** Views of one height, next to each other on one sheet. */
  const beside = async (views) => {
    const sizes = await Promise.all(views.map((view) => view.metadata())), height = Math.max(...sizes.map((size) => size.height));
    const places = sizes.map((_, i) => sizes.slice(0, i).reduce((sum, size) => sum + size.width, 0));
    const paper = sharp({ create: { width: sizes.reduce((sum, size) => sum + size.width, 0), height, channels: 3, background: '#fff' } });
    return sharp(await paper.composite(await Promise.all(views.map(async (view, i) => ({ input: await view.png().toBuffer(), left: places[i], top: 0 })))).grayscale().png().toBuffer());
  };
  const face = (weight) => `@font-face { font-family: Sarabun; font-weight: ${weight}; src: url(data:font/woff2;base64,${readFileSync(resolve(`public/fonts/sarabun-${weight}.woff2`)).toString('base64')}); }`;
  /** A sheet to fill in, set in the site's own letters. */
  const form = async (name, lang) => {
    const { width, height, html } = await FORMS[name]({ say: (th, en) => (lang === 'en' ? en : th), ink: async (view, long) => `data:image/webp;base64,${(await (await ink(view, long)).webp({ quality: 90 }).toBuffer()).toString('base64')}` });
    const paper = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await paper.setContent(`<!doctype html><html lang="${lang}"><style>${[400, 600].map(face).join('')} * { box-sizing: border-box; } body { margin: 0; width: ${width}px; height: ${height}px; background: #fff; color: #2b2419; font: 400 22px/1.5 Sarabun; }</style><body>${html}`);
    await paper.evaluate(() => document.fonts.ready);
    const picture = await paper.screenshot(); await paper.close();
    return sharp(picture);
  };
  return { ink, form, close: () => browser.close() };
}

const only = process.argv.find((word) => word.startsWith('--only='))?.slice(7).split(',');
const { SHEETS = [] } = await import(resolve(TABLE)).catch(() => ({}));
mkdirSync(DIR, { recursive: true });
/** A sheet and its tile on disk, named after what is in them, so that a phone may keep them for good. */
async function put(id, image, quality) {
  const whole = await image.clone().webp({ quality, effort: 6 }).toBuffer(), { width, height } = await sharp(whole).metadata();
  const small = await image.clone().resize({ width: 480, height: 480, fit: 'inside' }).webp({ quality: 74, effort: 6 }).toBuffer();
  const name = `${id}-${createHash('sha256').update(whole).digest('hex').slice(0, 10)}`;
  writeFileSync(resolve(DIR, `${name}.webp`), whole); writeFileSync(resolve(DIR, `${name}-small.webp`), small);
  console.log(`${name}.webp ${width}x${height} ${(whole.length / 1024).toFixed(0)} KB, small ${(small.length / 1024).toFixed(0)} KB`);
  return { src: `/templates/${name}.webp`, small: `/templates/${name}-small.webp`, size: [width, height] };
}

const desk = await openDesk(), rows = [];
try {
  for (const sheet of DRAWING_SHEETS) {
    const row = aboutSheet(sheet), kept = SHEETS.find(({ id }) => id === sheet.id);
    rows.push(row);
    if (sheet.photo) continue;
    if (only && !only.includes(sheet.id)) { Object.assign(row, kept && { src: kept.src, small: kept.small, size: kept.size, en: kept.en }); continue; }
    Object.assign(row, await put(sheet.id, sheet.form ? await desk.form(sheet.form, 'th') : await desk.ink(sheet), sheet.form ? 90 : 82));
    if (sheet.form) row.en = await put(`${sheet.id}-en`, await desk.form(sheet.form, 'en'), 90);
  }
} finally { await desk.close(); }
const kept = new Set(rows.flatMap(({ src, small, en }) => [src, small, en?.src, en?.small]).map((at) => at && basename(at)));
for (const old of readdirSync(DIR)) if (!kept.has(old)) { unlinkSync(resolve(DIR, old)); console.log(`${old} removed`); }
writeFileSync(TABLE, `// Written by \`node scripts/drawing-sheets.mjs\` from src/data/drawing-sheets.js. Do not edit.
export const GROUPS = ${JSON.stringify(DRAWING_GROUPS)};
export const SHEETS = [\n${rows.map((row) => `  ${JSON.stringify(row)},`).join('\n')}\n];\n`);
