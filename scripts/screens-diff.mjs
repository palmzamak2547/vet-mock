#!/usr/bin/env node
// Two runs of scripts/screens.mjs side by side: which screens changed, and a picture of each, before on
// the left and after on the right.
//
//   npm run screens -- --root=<old checkout> --at=2026-12-23T03:00:00Z --out=before
//   npm run screens --                       --at=2026-12-23T03:00:00Z --out=after
//   node scripts/screens-diff.mjs before after out
//
// Writes out/<n>.jpg, out/changed.json and out/summary.md, whose picture addresses start with {base}
// until scripts/screens-post.mjs knows where the pictures are. .github/workflows/screens.yml does all of
// it for a pull request.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// A pixel counts when a channel moved by more than this, and a screen when enough of them did: text drawn
// twice by one engine differs by less, and one changed 14 px word by more.
const CHANNEL = 32;
const PIXELS = 60;
// A phone on a mobile network opens these: the biggest changes come first and the rest are named.
export const MOST = 24;

const raw = async (file) => sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });

/** How many pixels differ between two pictures; a different height counts the rows only one has. */
export async function changedPixels(before, after) {
  const [a, b] = await Promise.all([raw(before), raw(after)]);
  if (a.info.width !== b.info.width) return a.info.width * a.info.height;
  const shared = Math.min(a.info.height, b.info.height) * a.info.width * 3;
  let n = Math.abs(a.info.height - b.info.height) * a.info.width;
  for (let i = 0; i < shared; i += 3) {
    if (Math.abs(a.data[i] - b.data[i]) > CHANNEL || Math.abs(a.data[i + 1] - b.data[i + 1]) > CHANNEL || Math.abs(a.data[i + 2] - b.data[i + 2]) > CHANNEL) n += 1;
  }
  return n;
}

async function pair(before, after, file) {
  const GAP = 12;
  const both = await Promise.all([before, after].map(async (f) => (f ? { input: await sharp(f).toBuffer(), ...(await sharp(f).metadata()) } : null)));
  const width = Math.max(...both.map((p) => p?.width || 0)); const height = Math.max(...both.map((p) => p?.height || 0));
  await sharp({ create: { width: width * 2 + GAP, height, channels: 3, background: '#d946ef' } })
    .composite(both.flatMap((p, i) => (p ? [{ input: p.input, left: i * (width + GAP), top: 0 }] : [])))
    .jpeg({ quality: 82 }).toFile(file);
}

const key = (r) => [r.site, r.size, r.scheme, r.look, r.engine, r.screen].join('|');
// A side can be several runs, comma-separated: a phone's and a desktop's.
const rows = (dirs) => new Map(dirs.split(',').flatMap((dir) => JSON.parse(readFileSync(path.join(dir, 'screens.json'), 'utf8')).filter((r) => r.picture).map((r) => [key(r), { ...r, file: path.join(dir, r.picture) }])));

export async function diffScreens(beforeDir, afterDir, out) {
  const before = rows(beforeDir); const after = rows(afterDir);
  mkdirSync(out, { recursive: true });
  const changed = [];
  for (const k of new Set([...after.keys(), ...before.keys()])) {
    const a = before.get(k); const b = after.get(k); const r = b || a;
    if (a?.moving && b?.moving) continue; // never at rest, so two pictures of it always differ
    const [was, is] = [a?.file, b?.file].map((f) => (f && existsSync(f) ? f : null));
    const pixels = was && is ? await changedPixels(was, is) : Infinity;
    if (pixels > PIXELS) changed.push({ site: r.site, screen: r.screen, path: r.path, size: r.size, scheme: r.scheme, look: r.look, engine: r.engine, pixels: Number.isFinite(pixels) ? pixels : null, state: was && is ? 'changed' : is ? 'new' : 'gone', was, is });
  }
  changed.sort((x, y) => (y.pixels ?? Infinity) - (x.pixels ?? Infinity));
  for (const [i, c] of changed.slice(0, MOST).entries()) {
    c.picture = `${String(i + 1).padStart(2, '0')}-${c.site}-${c.screen}-${c.size}-${c.scheme}.jpg`;
    await pair(c.was, c.is, path.join(out, c.picture));
  }
  const list = changed.map(({ was: _w, is: _i, ...c }) => c);
  writeFileSync(path.join(out, 'changed.json'), `${JSON.stringify(list, null, 1)}\n`);
  writeFileSync(path.join(out, 'summary.md'), summary(list, after.size));
  return list;
}

export function summary(changed, looked) {
  const name = (c) => `${c.site} \`${c.screen}\`, ${c.size} ${c.scheme}${c.look === 'plain' ? '' : ` ${c.look}`}${c.state === 'changed' ? '' : ` (${c.state})`}`;
  if (!changed.length) return `**Screens**: ${looked} pictures before and after, none changed.\n`;
  const shown = changed.filter((c) => c.picture); const rest = changed.filter((c) => !c.picture);
  return [
    `**Screens**: ${changed.length} of ${looked} pictures changed. Before is on the left, after on the right.`, '',
    ...shown.flatMap((c, i) => [`<details${i < 3 ? ' open' : ''}><summary>${name(c).replace(/`/g, '')}</summary>`, '', `![${c.site} ${c.screen}](${`{base}/${c.picture}`})`, '', '</details>']),
    ...(rest.length ? ['', `Changed as well: ${rest.map(name).join('; ')}`] : []), '',
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [before, after, out] = process.argv.slice(2);
  if (!out) { console.error('usage: screens-diff.mjs <before> <after> <out>'); process.exit(2); }
  const changed = await diffScreens(before, after, out);
  console.log(`${changed.length} changed${changed.length ? `: ${changed.slice(0, 12).map((c) => `${c.site}/${c.screen} ${c.size}-${c.scheme}`).join(', ')}` : ''}`);
}
