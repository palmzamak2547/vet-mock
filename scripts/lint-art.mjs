#!/usr/bin/env node
/**
 * lint-art.mjs
 *
 * The illustrations are referenced by id from src/data/art.js and resolved to
 * a path at render time, so a renamed file does not fail the build — it fails
 * silently on a student's screen as a broken image, on the one screen that
 * exists to say "nothing here yet". This is the gate that catches it first.
 *
 * Checks: every path the registry can hand out exists under public/, is a real
 * WebP, and is not so large that it costs more than the empty space it fills.
 * Every study-squad mascot has its 3D model (a real GLB within its budget).
 * Also flags files shipped in public/art that nothing references.
 *
 * Usage:  node scripts/lint-art.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { allArtPaths, SQUAD_MASCOTS } = await import(pathToFileURL(path.join(ROOT, 'src/data/art.js')).href);
const { SUBJECT_COVERS } = await import(pathToFileURL(path.join(ROOT, 'src/data/subject-covers.js')).href);
const { SUBJECTS_BY_YEAR } = await import(pathToFileURL(path.join(ROOT, 'src/data/curriculum.js')).href);

// A decorative asset that costs more than this is competing with the question
// bank for a student's data allowance.
const MAX_KB = 120;

// 3D study-squad models. MascotSquad3DViewer requests /art/models/<id>.glb for
// every SQUAD_MASCOTS id, so a missing or renamed model is the same silent
// breakage as a missing picture: an empty pedestal on a student's screen.
//
// The ceiling comes from docs/squad-3d-blueprints.md, which caps a character at
// 6,000 triangles for mobile web. The eight models built to it weigh 33-40 bytes
// per triangle (untextured, KHR_materials_unlit; porky 91,820 B for 2,304 tris,
// oto 133,644 B for 4,020), so a model at the cap is 200-240 KB. Anything over
// 240 KB is over the blueprint, and on a phone it is a first download several
// times any other mascot.
const GLB_MAX_KB = 240;
// ponytail: moocha.glb has been 624,896 B (21,872 triangles, 46 meshes) since the
// 2026-10-11 vinyl sculpt, and it is the default buddy. It is held at exactly that
// size as a ratchet: it may only shrink, and a smaller file must lower this number.
// Upgrade path: rebuild Moocha in scripts/generate-squad-3d-glb.mjs with fewer
// sphere/curve segments until it is under 6,000 triangles (or post-process it with
// gltfpack and meshopt decoding in the loader), then delete this entry.
const GLB_RATCHET_BYTES = { moocha: 624896 };

const errors = [];
const warnings = [];

// A cover must describe one actual course, including scaffold courses. The
// synthetic "all" action reuses a bookplate, not a curriculum entry. Check both directions.
const subjectIds = new Set(Object.values(SUBJECTS_BY_YEAR).flat().map((s) => s.id));
for (const id of subjectIds) {
  if (!SUBJECT_COVERS[id]?.src) errors.push(`${id} has no subject cover`);
}
const coverPaths = new Set();
for (const [id, cover] of Object.entries(SUBJECT_COVERS)) {
  if (!subjectIds.has(id)) errors.push(`${id} is not a curriculum subject`);
  if (!/^#[0-9a-f]{6}$/i.test(cover.paper)) errors.push(`${id} has no valid print-paper color`);
  if (!/^\/(?:subject-art|panic-art)\/[a-z0-9-]+\.webp$/.test(cover.src)) errors.push(`${id} has an invalid cover path`);
  // Windows reserves these names even with an extension (for example COM1.webp).
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(path.posix.basename(cover.src, '.webp'))) errors.push(`${id} uses a Windows-reserved cover filename`);
  if (coverPaths.has(cover.src)) errors.push(`${id} repeats another subject's cover`);
  coverPaths.add(cover.src);
  const file = path.join(ROOT, 'public', cover.src.replace(/^\//, ''));
  if (fs.existsSync(file) && fs.statSync(file).size > MAX_KB * 1024) errors.push(`${id} cover exceeds ${MAX_KB} KB`);
}

const referenced = new Set();
let bytes = 0;

for (const id of Object.keys(GLB_RATCHET_BYTES)) {
  if (!SQUAD_MASCOTS[id]) errors.push(`GLB_RATCHET_BYTES names ${id}, which is not a squad mascot; remove it`);
}
for (const id of Object.keys(SQUAD_MASCOTS)) {
  const url = `/art/models/${id}.glb`;
  referenced.add(url);
  const file = path.join(ROOT, 'public', url.replace(/^\//, ''));
  if (!fs.existsSync(file)) {
    errors.push(`${url} is missing: the 3D viewer loads it for the ${id} mascot`);
    continue;
  }
  const buf = fs.readFileSync(file);
  if (buf.subarray(0, 4).toString('ascii') !== 'glTF' || buf.readUInt32LE(4) !== 2) {
    errors.push(`${url} is not a binary glTF 2.0 file`);
    continue;
  }
  const size = buf.length;
  const ratchet = GLB_RATCHET_BYTES[id];
  const limit = ratchet ?? GLB_MAX_KB * 1024;
  if (size > limit) {
    errors.push(ratchet
      ? `${url} grew to ${size} B, over its held size of ${ratchet} B; it may only shrink (budget ${GLB_MAX_KB} KB)`
      : `${url} is ${(size / 1024).toFixed(0)} KB, over the ${GLB_MAX_KB} KB model budget (6,000 triangles in docs/squad-3d-blueprints.md)`);
  } else if (ratchet && size <= GLB_MAX_KB * 1024) {
    errors.push(`${url} is now ${(size / 1024).toFixed(0)} KB, within the ${GLB_MAX_KB} KB budget: delete its GLB_RATCHET_BYTES entry`);
  } else if (ratchet && size < ratchet) {
    errors.push(`${url} shrank to ${size} B: lower GLB_RATCHET_BYTES.${id} from ${ratchet} to ${size}`);
  }
}

for (const url of [...allArtPaths(), ...coverPaths]) {
  referenced.add(url);
  const file = path.join(ROOT, 'public', url.replace(/^\//, ''));
  if (!fs.existsSync(file)) {
    errors.push(`${url} is referenced by an art registry but does not exist`);
    continue;
  }
  const buf = fs.readFileSync(file);
  bytes += buf.length;
  // RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WEBP') {
    errors.push(`${url} is not a WebP file`);
    continue;
  }
  const kb = buf.length / 1024;
  if (kb > MAX_KB) warnings.push(`${url} is ${kb.toFixed(0)} KB (over ${MAX_KB} KB)`);
}

const subjectArtDir = path.join(ROOT, 'public', 'subject-art');
if (fs.existsSync(subjectArtDir)) {
  for (const name of fs.readdirSync(subjectArtDir)) {
    if (name === 'sm') continue; // the phone copies, checked below
    if (!coverPaths.has(`/subject-art/${name}`)) errors.push(`subject-art/${name} is not a shipped subject cover; keep originals in work/`);
  }
}

// The phone copy of each cover (src/lib/subject-cover-src.js): every
// /subject-art/ cover has one, 320 px wide, and every copy has its cover.
// Make a missing one with node scripts/make-cover-small.mjs.
const { coverSmallSrc, COVER_SMALL_PX } = await import(pathToFileURL(path.join(ROOT, 'src/lib/subject-cover-src.js')).href);
const smallPaths = new Set();
for (const src of coverPaths) {
  const small = coverSmallSrc(src);
  if (!small) continue;
  smallPaths.add(small);
  const file = path.join(ROOT, 'public', small.replace(/^\//, ''));
  if (!fs.existsSync(file)) {
    errors.push(`${src} has no phone copy at ${small}; run node scripts/make-cover-small.mjs`);
    continue;
  }
  const buf = fs.readFileSync(file);
  bytes += buf.length;
  referenced.add(small);
  if (buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WEBP') {
    errors.push(`${small} is not a WebP file`);
    continue;
  }
  const width = webpWidth(buf);
  if (width !== COVER_SMALL_PX) errors.push(`${small} is ${width ?? 'an unknown number of'} px wide, not ${COVER_SMALL_PX}`);
  if (buf.length >= fs.statSync(path.join(ROOT, 'public', src.replace(/^\//, ''))).size) errors.push(`${small} is not smaller than ${src}`);
}
const smallDir = path.join(subjectArtDir, 'sm');
if (fs.existsSync(smallDir)) {
  for (const name of fs.readdirSync(smallDir)) {
    if (!smallPaths.has(`/subject-art/sm/${name}`)) errors.push(`subject-art/sm/${name} is the phone copy of no subject cover`);
  }
}

// The canvas width of a WebP: VP8X keeps it in its header, VP8 (lossy) in its
// frame header and VP8L (lossless) in the first bits of its stream.
function webpWidth(buf) {
  const chunk = buf.subarray(12, 16).toString('ascii');
  if (chunk === 'VP8X') return 1 + buf.readUIntLE(24, 3);
  if (chunk === 'VP8 ') return buf.readUInt16LE(26) & 0x3fff;
  if (chunk === 'VP8L') return 1 + (buf.readUInt16LE(21) & 0x3fff);
  return null;
}

// The blog is static HTML, not React, so its headers are referenced by markup
// rather than by the registry. Scan those files too or the lint reports four
// perfectly-used images as dead weight.
const blogDir = path.join(ROOT, 'public', 'blog');
if (fs.existsSync(blogDir)) {
  for (const f of fs.readdirSync(blogDir)) {
    if (!f.endsWith('.html')) continue;
    const html = fs.readFileSync(path.join(blogDir, f), 'utf8');
    for (const m of html.matchAll(/\/art\/[A-Za-z0-9/_-]+\.webp/g)) {
      referenced.add(m[0]);
      const file = path.join(ROOT, 'public', m[0].replace(/^\//, ''));
      if (!fs.existsSync(file)) errors.push(`${m[0]} is referenced by blog/${f} but does not exist`);
    }
  }
}

const artDir = path.join(ROOT, 'public', 'art');
if (fs.existsSync(artDir)) {
  // Sets may nest (art/lecture-covers/<subject>/<topic>.webp), so walk rather
  // than read one level: a directory is never an asset and must not be
  // reported as an unreferenced one.
  const walk = (dir, rel) => {
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      if (fs.statSync(full).isDirectory()) { walk(full, `${rel}/${f}`); continue; }
      const url = `${rel}/${f}`;
      if (!referenced.has(url)) warnings.push(`${url} ships but nothing references it`);
    }
  };
  walk(artDir, '/art');
}

for (const w of warnings) console.warn(`  ⚠ ${w}`);
if (errors.length) {
  console.error(`✗ art: ${errors.length} error(s)`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log(`✓ ${referenced.size} illustrations, ${(bytes / 1024).toFixed(0)} KB total${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
