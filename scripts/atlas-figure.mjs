// Draws a picture of an Atlas specimen from its own published geometry, with the light and the colours of the
// page. A picture is made of the model and nothing else: no line, organ or label is added to it.
//
//   node scripts/atlas-figure.mjs --posters                     the still picture of every specimen
//   node scripts/atlas-figure.mjs --specimen=<id> --out=x.webp  one picture
//     --parts=a,b   only these parts      --lit=a     the rest step back     --from=x,y,z  where the eye stands
//     --size=1200x900  --plain  one bone colour      --ground=#fdf8ef  a ground in place of a clear one
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { ATLAS_CATALOG } from '../src/data/atlas-catalog.js';
import { ATLAS_LABELS } from '../src/data/atlas-labels.generated.js';
import { partTint } from '../src/data/atlas-tints.js';

/** Runs in the page: one frame of a specimen as a data address. */
const PAGE = `
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { atlasBoxDistance } from './src/lib/atlas-workspace.js';
window.drawSpecimen = async ({ bytes, parts, lit, tints, turn, from, width, height }) => {
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)).buffer, '');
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
  const box = new T.Box3();
  for (const mesh of meshes) if (mesh.visible) box.expandByObject(mesh);
  const centre = box.getCenter(new T.Vector3()), direction = new T.Vector3(...from).normalize();
  camera.position.copy(centre).addScaledVector(direction, atlasBoxDistance(box, centre, direction, 30, width / height, 1.04));
  camera.lookAt(centre); renderer.render(scene, camera);
  const picture = renderer.domElement.toDataURL('image/png'); renderer.dispose();
  return picture;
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
    async draw(specimen, { parts, lit = [], from = [0.12, 0.28, -1], width = 720, height = 720, plain = false, ground } = {}) {
      const known = specimen.parts.map((part) => part.id);
      for (const id of [...(parts || []), ...lit]) if (!known.includes(id)) throw new Error(`${specimen.id} has no part "${id}"`);
      const whole = specimen.kind !== 'segmented' || plain;
      const picture = await page.evaluate((asked) => window.drawSpecimen(asked), {
        bytes: readFileSync(resolve('public', specimen.profiles.quick.model.slice(1))).toString('base64'),
        parts: parts || known, lit, turn: specimen.turn || [0, 0, 0], from, width: width * 2, height: height * 2,
        tints: Object.fromEntries(specimen.parts.map((part) => [part.id, whole ? '#e0d7c4' : partTint(part)])),
      });
      const image = sharp(Buffer.from(picture.split(',')[1], 'base64')).resize(width, height);
      return (ground ? image.flatten({ background: ground }) : image).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toBuffer();
    },
  };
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
    else {
      const specimen = ATLAS_CATALOG.find((item) => item.id === asked.specimen);
      if (!specimen || !asked.out) throw new Error(`Ask for --specimen=<id> and --out=<file>. Specimens: ${ATLAS_CATALOG.map((item) => item.id).join(', ')}`);
      const [width, height] = (asked.size || '720x720').split('x').map(Number);
      const bytes = await studio.draw(specimen, {
        parts: list(asked.parts), lit: list(asked.lit), from: list(asked.from)?.map(Number), width, height, plain: 'plain' in asked, ground: asked.ground,
      });
      writeFileSync(asked.out, bytes);
      console.log(`${asked.out} ${(bytes.length / 1024).toFixed(1)} KB. Credit: ${specimen.authors}, ${specimen.license}, ${specimen.sourceUrl}`);
    }
  } finally { await studio.close(); }
}
