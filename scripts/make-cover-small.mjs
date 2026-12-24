#!/usr/bin/env node
/**
 * make-cover-small.mjs
 *
 * Writes the phone copy of each subject cover: public/subject-art/<id>.webp
 * at 320 px into public/subject-art/sm/<id>.webp (src/lib/subject-cover-src.js
 * says why). Only a missing copy is written unless --all is given, so a new
 * cover needs one run and the existing copies stay byte for byte.
 * scripts/lint-art.mjs fails while any cover lacks its copy.
 *
 * Usage:  node scripts/make-cover-small.mjs [--all]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { SUBJECT_COVERS } = await import(pathToFileURL(path.join(ROOT, 'src/data/subject-covers.js')).href);
const { coverSmallSrc, COVER_SMALL_PX } = await import(pathToFileURL(path.join(ROOT, 'src/lib/subject-cover-src.js')).href);

const all = process.argv.includes('--all');
let wrote = 0;
for (const { src } of Object.values(SUBJECT_COVERS)) {
  const small = coverSmallSrc(src);
  if (!small) continue;
  const out = path.join(ROOT, 'public', small.replace(/^\//, ''));
  if (!all && fs.existsSync(out)) continue;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await sharp(path.join(ROOT, 'public', src.replace(/^\//, '')))
    .resize(COVER_SMALL_PX, COVER_SMALL_PX, { fit: 'inside', kernel: 'lanczos3' })
    // 60 beside 80: no difference to the eye at twice the size, a sixth fewer bytes (5.358.0).
    .webp({ quality: 60, alphaQuality: 90, effort: 6 })
    .toFile(out);
  wrote += 1;
}
console.log(`✓ ${wrote} phone cover${wrote === 1 ? '' : 's'} written`);
