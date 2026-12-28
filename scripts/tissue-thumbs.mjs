#!/usr/bin/env node
// The small pictures of the picture library, one for every picture of src/data/tissues.js, microbes.js, lesions.js and specimens.js:
//   node scripts/tissue-thumbs.mjs            says what is missing or left over (exit 1)
//   node scripts/tissue-thumbs.mjs --write    makes the missing ones, removes the left over ones
//   node scripts/tissue-thumbs.mjs --write --all   makes every one again (after a crop or a new size)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { pictureSrc, ROWS, thumbSrc } from '../src/lib/tissues.js';

// Wide enough for a tile; a strip of animals side by side is wider, so that the square cut out of it is not a blur.
const WIDTH = 300, LOWEST = 150, QUALITY = 55;
const WRITE = process.argv.includes('--write'), ALL = process.argv.includes('--all');
const DIR = 'public/figures/tissues';
const wanted = new Map(ROWS.flatMap((tissue) => tissue.pictures.map((p) => [path.join('public', thumbSrc(p)), path.join('public', pictureSrc(p))])));
const there = new Set(fs.existsSync(DIR) ? fs.readdirSync(DIR).map((name) => path.join(DIR, name)) : []);
const extra = [...there].filter((file) => !wanted.has(file));
const missing = [...wanted.keys()].filter((file) => ALL || !there.has(file));
if (WRITE) {
  fs.mkdirSync(DIR, { recursive: true });
  for (const file of extra) fs.rmSync(file);
  for (const file of missing) await sharp(wanted.get(file)).resize({ width: WIDTH, height: LOWEST, fit: 'outside', withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(file);
}
const heavy = [...wanted.keys()].filter((file) => fs.existsSync(file)).reduce((sum, file) => sum + fs.statSync(file).size, 0);
console.log(`${wanted.size} pictures, ${missing.length} ${WRITE ? 'made' : 'missing'}, ${extra.length} ${WRITE ? 'removed' : 'left over'}, ${Math.round(heavy / 1024)} KB`);
if (!WRITE && (missing.length || extra.length)) process.exit(1);
