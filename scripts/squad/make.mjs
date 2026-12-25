// node scripts/squad/make.mjs [id …]: models the figures, writes public/art/squad/<id>.<hash>.glb and notes
// the name of each in src/data/squad-models.generated.js. The hash is in the name because /art is kept by
// browsers for a week: a figure made again under its old name would meet a viewer it was not made for.
// About half a minute a figure. For a look while working on one: --out=<folder> (nothing noted), --draft (no soft shade,
// under 10 s), --parts (what each part costs).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from './build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../../public/art/squad');
const notes = path.join(here, '../../src/data/squad-models.generated.js');
const all = fs.readdirSync(path.join(here, 'figures')).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)).sort();
const args = process.argv.slice(2);
const ids = args.filter((a) => !a.startsWith('--'));
const away = args.find((a) => a.startsWith('--out='))?.slice(6), draft = args.includes('--draft'), costs = args.includes('--parts');
for (const id of ids.length ? ids : all) {
  const t = Date.now();
  const { default: figure } = await import(pathToFileURL(path.join(here, 'figures', `${id}.mjs`)));
  const { glb, points, triangles, parts, weight } = await build(figure, { draft });
  if (away) {
    fs.mkdirSync(away, { recursive: true });
    fs.writeFileSync(path.join(away, `${id}.glb`), glb);
  } else keep(id, glb);
  console.log(`${id}: ${(glb.length / 1024).toFixed(0)} KB, ${points} points, ${triangles} triangles, ${((Date.now() - t) / 1000).toFixed(1)} s`);
  if (costs) console.log(`KB of place, normal, base, paint, finish, joints, weights, triangles, rest: ${weight}`);
  if (costs) console.log(parts.map(([n, c]) => `${n} ${c}`).join(', '));
}

function keep(id, glb) {
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (new RegExp(`^${id}\\.[0-9a-f]{8}\\.glb$`).test(f)) fs.unlinkSync(path.join(out, f));
  fs.writeFileSync(path.join(out, `${id}.${crypto.createHash('sha256').update(glb).digest('hex').slice(0, 8)}.glb`), glb);
  const names = fs.readdirSync(out).filter((f) => /^[a-z]+\.[0-9a-f]{8}\.glb$/.test(f)).sort();
  fs.writeFileSync(notes, `// Written by scripts/squad/make.mjs: the 3D figure of each study buddy, named after what is in it.
export const SQUAD_MODELS = Object.freeze({
${names.map((f) => `  ${f.split('.')[0]}: '/art/squad/${f}',`).join('\n')}
});
`);
}
