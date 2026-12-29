#!/usr/bin/env node
// Cuts one film of the Practical Imaging Lab, or one picture for a shelf of the picture library, out of a paper's figure or a museum's photograph.
//
//   node scripts/film-picture.mjs <picture> <case id> [left,top,right,bottom] [x,y]
//   node scripts/film-picture.mjs <picture> <name> [left,top,right,bottom] --to=lesions|specimens|microbes
//
// The first four numbers are the panel to keep, in per cent of the picture; the last two are what the square
// on the wall must show, in per cent of the panel. Writes public/figures/film/<id>.webp and <id>-s.webp and
// prints the size for src/data/film-cases.js. With --to= it writes public/figures/<shelf>/<name>.webp alone,
// for a row of src/data/<shelf>.js (then npm run regen:tissues). Only crops and scales: a medical picture is never
// retouched.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const SHELF = /^--to=(lesions|specimens|microbes)$/.exec(process.argv.find((word) => word.startsWith('--to=')))?.[1];
const [picture, id, box = '0,0,100,100', focus = '50,50'] = process.argv.slice(2).filter((word) => !word.startsWith('--'));
if (!picture || !/^[a-z0-9-]+$/.test(id || '')) {
  console.error('node scripts/film-picture.mjs <picture> <case id> [left,top,right,bottom] [x,y]');
  process.exit(1);
}
const MOST = 1400; // px: a phone at 3x shows no more, and a zoom still finds detail
const SQUARE = 420;
const numbers = (text, count) => {
  const list = text.split(',').map(Number);
  if (list.length !== count || list.some((n) => !(n >= 0 && n <= 100))) throw new Error(`not ${count} per cents: ${text}`);
  return list;
};
const [left, top, right, bottom] = numbers(box, 4);
const [x, y] = numbers(focus, 2);
const out = `public/figures/${SHELF || 'film'}`;
await mkdir(out, { recursive: true });

const whole = await sharp(picture).metadata();
const panel = {
  left: Math.round((whole.width * left) / 100),
  top: Math.round((whole.height * top) / 100),
};
// The far edges are rounded by themselves: a rounded width on a rounded start could reach a point past the picture.
panel.width = Math.round((whole.width * right) / 100) - panel.left;
panel.height = Math.round((whole.height * bottom) / 100) - panel.top;
const cut = await sharp(picture).extract(panel).removeAlpha().toColourspace('srgb').png().toBuffer();
const film = await sharp(cut).resize({ width: MOST, height: MOST, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toFile(`${out}/${id}.webp`);
if (SHELF) {
  console.log(`${id}: ${film.width}x${film.height}  (${Math.round(film.size / 1024)} KB)`);
  process.exit(0);
}
const side = Math.min(panel.width, panel.height);
const at = (share, room) => Math.round(Math.min(room - side, Math.max(0, (room * share) / 100 - side / 2)));
const small = await sharp(cut).extract({ left: at(x, panel.width), top: at(y, panel.height), width: side, height: side })
  .resize(Math.min(SQUARE, side)).webp({ quality: 74 }).toFile(`${out}/${id}-s.webp`);
console.log(`${id}: w: ${film.width}, h: ${film.height}  (${Math.round(film.size / 1024)} KB, wall ${Math.round(small.size / 1024)} KB)`);
