// Draws a picture of an Atlas specimen from its own published geometry, with the light and the colours of the
// page. A picture is made of the model and nothing else: no line, organ or label is added to it.
//
//   node scripts/atlas-figure.mjs --posters                     the still picture of every specimen
//   node scripts/atlas-figure.mjs --plates                      the pictures of the naming drill, parts traced
//   node scripts/atlas-figure.mjs --specimen=<id> --out=x.webp  one picture
//     --parts=a,b   only these parts      --lit=a     the rest step back     --from=x,y,z  where the eye stands
//     --size=1200x900  --plain  one bone colour      --ground=#fdf8ef  a ground in place of a clear one
//     --frame=a,b   the parts the picture is framed on             --detail  the fine geometry
import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { ATLAS_CATALOG } from '../src/data/atlas-catalog.js';
import { ATLAS_LABELS } from '../src/data/atlas-labels.generated.js';
import { partTint } from '../src/data/atlas-tints.js';
import { NAME_PLATES } from '../src/data/name-plates.js';
import { outlinePath } from './lib/outline.mjs';

/** Runs in the page: one frame of a specimen as a data address. */
const PAGE = `
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { atlasBoxDistance, atlasCut } from './src/lib/atlas-workspace.js';
import { MeshoptDecoder } from './src/lib/squad/meshopt.js';
window.drawSpecimen = async ({ bytes, parts, lit, tints, turn, from, width, height, cut, frame, where }) => {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)).buffer, '');
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height); renderer.setClearColor(0, 0); renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(), model = gltf.scene, meshes = [];
  scene.add(new T.HemisphereLight(0xffffff, 0x5b5148, 1.5));
  const camera = new T.PerspectiveCamera(30, width / height, 0.01, 100);
  for (const [colour, strength, ...at] of [[0xfff4e4, 2.6, -2.5, 3, 2], [0xdfeaff, 0.7, 3, -1, 2], [0xffffff, 1.7, 1.5, 3, -4]]) {
    const lamp = new T.DirectionalLight(colour, strength); lamp.position.set(...at); camera.add(lamp, lamp.target);
  }
  model.traverse((mesh) => { if (mesh.isMesh) meshes.push(mesh); });
  for (const mesh of meshes) {
    mesh.visible = parts.includes(mesh.name);
    mesh.material = new T.MeshStandardMaterial({ roughness: 0.58, side: T.DoubleSide, color: new T.Color(tints[mesh.name]) });
    if (lit.length && !lit.includes(mesh.name)) mesh.material.color.multiplyScalar(0.5);
  }
  model.rotation.set(...turn.map(T.MathUtils.degToRad)); scene.add(model, camera); model.updateMatrixWorld(true);
  const span = new T.Box3().setFromObject(model), box = new T.Box3();
  for (const mesh of meshes) if (frame ? frame.includes(mesh.name) : mesh.visible) box.expandByObject(mesh);
  if (cut) {
    const { normal, constant } = atlasCut(span, cut.axis, cut.side ?? 1, cut.percent);
    renderer.localClippingEnabled = true;
    for (const mesh of meshes) mesh.material.clippingPlanes = [new T.Plane(new T.Vector3(...normal), constant)];
  }
  const centre = box.getCenter(new T.Vector3()), direction = new T.Vector3(...from).normalize();
  camera.position.copy(centre).addScaledVector(direction, atlasBoxDistance(box, centre, direction, 30, width / height, 1.04));
  camera.lookAt(centre); renderer.render(scene, camera);
  const picture = renderer.domElement.toDataURL('image/png');
  if (!where) { renderer.dispose(); return { picture }; }
  // Which part each spot of the picture shows: every part drawn again in a colour of its own, without light.
  const seen = meshes.filter((mesh) => mesh.visible), planes = seen[0].material.clippingPlanes;
  seen.forEach((mesh, i) => { mesh.material = new T.MeshBasicMaterial({ side: T.DoubleSide, clippingPlanes: planes, color: new T.Color().setRGB((i + 1) / 255, 0, 0, T.LinearSRGBColorSpace) }); });
  const w = where, h = Math.round((where * height) / width), target = new T.WebGLRenderTarget(w, h);
  renderer.setRenderTarget(target); renderer.render(scene, camera);
  const pixels = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels); renderer.dispose();
  let spots = '';
  for (let y = h - 1; y >= 0; y -= 1) for (let x = 0; x < w; x += 1) spots += String.fromCharCode(pixels[(y * w + x) * 4]);
  return { picture, map: { width: w, height: h, names: seen.map((mesh) => mesh.name), spots: btoa(spots) } };
};`;

export async function openStudio() {
  const { outputFiles: [script] } = await build({
    stdin: { contents: PAGE, resolveDir: resolve('.'), loader: 'js' }, bundle: true, write: false, format: 'iife', logLevel: 'error',
  });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.addScriptTag({ content: script.text });
  return {
    close: () => browser.close(),
    async draw(specimen, { parts, lit = [], from = [0.12, 0.28, -1], width = 720, height = 720, plain = false, ground, cut, frame, where = 0, profile = 'quick', paint = {} } = {}) {
      const known = specimen.parts.map((part) => part.id);
      for (const id of [...(parts || []), ...lit, ...Object.keys(paint)]) if (!known.includes(id)) throw new Error(`${specimen.id} has no part "${id}"`);
      const whole = specimen.kind !== 'segmented' || plain;
      const { picture, map } = await page.evaluate((asked) => window.drawSpecimen(asked), {
        bytes: readFileSync(resolve('public', specimen.profiles[profile].model.slice(1))).toString('base64'),
        parts: parts || known, lit, turn: specimen.turn || [0, 0, 0], from, width: width * 2, height: height * 2, cut, frame, where,
        tints: Object.fromEntries(specimen.parts.map((part) => [part.id, paint[part.id] || (whole ? '#e0d7c4' : partTint(part))])),
      });
      const image = sharp(Buffer.from(picture.split(',')[1], 'base64')).resize(width, height);
      if (where) return { image, map: { ...map, spots: Buffer.from(map.spots, 'base64') } };
      return (ground ? image.flatten({ background: ground }) : image).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toBuffer();
    },
  };
}

/** The pictures of "ชี้ชื่ออวัยวะ": each cut to what is seen in it, with the outline of every part that is asked. */
async function plates(studio) {
  const dir = resolve('public/figures/plates'); mkdirSync(dir, { recursive: true });
  const out = [], margin = 0.05;
  for (const plate of NAME_PLATES) {
    const specimen = ATLAS_CATALOG.find((item) => item.id === plate.specimen), wide = 1800, high = 1350;
    const { image, map } = await studio.draw(specimen, { parts: plate.parts, frame: plate.frame, from: plate.from, width: wide, height: high, where: wide, profile: 'detail' });
    let [x1, y1, x2, y2] = [wide, high, 0, 0];
    const framed = new Set((plate.frame || map.names).map((id) => map.names.indexOf(id) + 1));
    map.spots.forEach((spot, i) => { if (framed.has(spot)) { const x = i % wide, y = Math.floor(i / wide); x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); } });
    const pad = margin * (x2 - x1), left = Math.max(0, Math.round(x1 - pad)), top = Math.max(0, Math.round(y1 - pad));
    const w = Math.min(wide, Math.round(x2 + pad)) - left, h = Math.min(high, Math.round(y2 + pad)) - top, unit = 1000 / w;
    const parts = plate.ask.map(([ids, th, en]) => {
      const names = [ids].flat(), codes = names.map((id) => map.names.indexOf(id) + 1), known = specimen.parts.find((part) => part.id === names[0]);
      const path = outlinePath(w, h, (x, y) => codes.includes(map.spots[(y + top) * wide + x + left]), { scale: unit });
      if (!path) throw new Error(`${plate.id}: ${names} is not seen from here`);
      return { id: names[0], th: th || known.th, en: en || known.en, path };
    });
    const bytes = await sharp(await image.png().toBuffer()).extract({ left, top, width: w, height: h }).resize({ width: Math.min(1280, w) }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toBuffer();
    const src = `/figures/plates/${plate.id}-${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}.webp`;
    for (const old of readdirSync(dir)) if (new RegExp(`^${plate.id}-[0-9a-f]{10}\\.webp$`).test(old)) unlinkSync(resolve(dir, old));
    writeFileSync(resolve(dir, basename(src)), bytes);
    out.push({ id: plate.id, title: plate.title, titleEn: plate.titleEn, src, height: Math.round(h * unit), specimen: specimen.id, credit: specimen.authors, license: specimen.license, licenseUrl: specimen.licenseUrl, source: specimen.sourceUrl, parts });
    console.log(`${src} ${(bytes.length / 1024).toFixed(1)} KB, ${parts.length} parts, ${(JSON.stringify(parts).length / 1024).toFixed(1)} KB of outlines`);
  }
  writeFileSync('src/data/name-plates.generated.js', `// Written by \`node scripts/atlas-figure.mjs --plates\` from src/data/name-plates.js. Do not edit.\n// Outlines are in units of a thousandth of the picture's width.\nexport const PLATES = ${JSON.stringify(out, null, 1)};\n`);
}

async function posters(studio) {
  const dir = resolve('public/atlas');
  for (const specimen of ATLAS_CATALOG) {
    const ledger = resolve(dir, `${specimen.id}-provenance.json`);
    const report = JSON.parse(readFileSync(ledger, 'utf8'));
    const hidden = ATLAS_LABELS[specimen.id]?.defaultHidden || [];
    const bytes = await studio.draw(specimen, { parts: specimen.parts.map((part) => part.id).filter((id) => !hidden.includes(id)) });
    report.poster = `/atlas/${specimen.id}-${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}.webp`;
    for (const old of readdirSync(dir)) if (new RegExp(`^${specimen.id}-[0-9a-f]{12}\\.webp$`).test(old)) unlinkSync(resolve(dir, old));
    writeFileSync(resolve(dir, basename(report.poster)), bytes);
    writeFileSync(ledger, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`${report.poster} ${(bytes.length / 1024).toFixed(1)} KB`);
  }
  console.log('Now run: npm run regen:atlas');
}

if (import.meta.main ?? process.argv[1]?.endsWith('atlas-figure.mjs')) {
  const asked = Object.fromEntries(process.argv.slice(2).map((word) => word.replace(/^--/, '').split(/=(.*)/s)));
  const list = (value) => (value ? value.split(',') : undefined);
  const studio = await openStudio();
  try {
    if ('posters' in asked) await posters(studio);
    else if ('plates' in asked) await plates(studio);
    else {
      const specimen = ATLAS_CATALOG.find((item) => item.id === asked.specimen);
      if (!specimen || !asked.out) throw new Error(`Ask for --specimen=<id> and --out=<file>. Specimens: ${ATLAS_CATALOG.map((item) => item.id).join(', ')}`);
      const [width, height] = (asked.size || '720x720').split('x').map(Number);
      const bytes = await studio.draw(specimen, {
        parts: list(asked.parts), lit: list(asked.lit), from: list(asked.from)?.map(Number), width, height, plain: 'plain' in asked, ground: asked.ground,
        frame: list(asked.frame), profile: 'detail' in asked ? 'detail' : 'quick',
      });
      writeFileSync(asked.out, bytes);
      console.log(`${asked.out} ${(bytes.length / 1024).toFixed(1)} KB. Credit: ${specimen.authors}, ${specimen.license}, ${specimen.sourceUrl}`);
    }
  } finally { await studio.close(); }
}
