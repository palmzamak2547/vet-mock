#!/usr/bin/env node
// One bundle per CI run. The `bundle` job of smoke-e2e.yml builds, and every runner tests those bytes.
//
//   node scripts/ci-bundle.mjs pack <dist dir> <file.tgz>      in the bundle job, before the upload
//   node scripts/ci-bundle.mjs unpack <file.tgz> <dist dir>    on a runner, after the download
//   node scripts/ci-bundle.mjs fetch <artifact> <dist dir>     download from this run, then unpack
//
// Until 23 Dec 2026 each of the 18 e2e runners built the app for itself, 38 s a time.
//
// Two thirds of dist/ (212 of 307 MB) is public/ copied as it is, and every runner has public/ in its
// checkout, so the archive carries only the files that differ from it. A manifest inside the archive lists
// every file of the bundle with its size and hash. unpack puts public/ back, lays the archive over it and
// compares the result with the manifest: a bundle that is not byte for byte the one that was built fails
// the runner, it is never tested.
//
// fetch waits for the artifact (the `build` job starts beside the bundle job and needs the bundle only
// after its lints and unit suite). It uses `gh run download`, so the job needs GH_TOKEN and `actions: read`.
// It also writes the changelog modules: the build derives them, git ignores them, and some specs import them.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeChangelogModules } from './regen-latest-changelog.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = '.ci-bundle-manifest.json';

export function filesUnder(dir) {
  const out = [];
  const walk = (at) => {
    for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
      const full = path.join(at, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(path.relative(dir, full).split(path.sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

const hashOf = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16);
const tar = (args) => execFileSync('tar', args, { stdio: ['ignore', 'inherit', 'inherit'] });

/** Every file of the bundle with its hash, and the ones public/ does not already hold unchanged. */
export function describeBundle(dist, publicDir) {
  const files = {};
  const own = [];
  for (const rel of filesUnder(dist)) {
    if (rel === MANIFEST) continue;
    const hash = hashOf(path.join(dist, rel));
    files[rel] = hash;
    const source = path.join(publicDir, rel);
    if (!fs.existsSync(source) || hashOf(source) !== hash) own.push(rel);
  }
  return { files, own };
}

export function pack(dist, archive, publicDir = path.join(ROOT, 'public')) {
  if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error(`${dist} holds no index.html: build first`);
  const { files, own } = describeBundle(dist, publicDir);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-bundle-'));
  try {
    fs.writeFileSync(path.join(work, MANIFEST), JSON.stringify({ files }));
    fs.writeFileSync(path.join(work, 'own.txt'), `${own.join('\n')}\n`);
    tar(['-czf', path.resolve(archive), '-C', work, MANIFEST, '-C', path.resolve(dist), '-T', path.join(work, 'own.txt')]);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  return { total: Object.keys(files).length, own: own.length, bytes: fs.statSync(archive).size };
}

export function unpack(archive, dist, publicDir = path.join(ROOT, 'public')) {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.cpSync(publicDir, dist, { recursive: true });
  // -m: the files are as new as this moment. Kept at the bundle job's clock, a checkout made a few seconds after
  // that build reads as newer than it, and the contrast audit refuses it as stale: main's `build` failed on that
  // on 23 Dec 2026, with the runners queued, and the commit was not promoted.
  tar(['-xzmf', path.resolve(archive), '-C', path.resolve(dist)]);
  const manifestFile = path.join(dist, MANIFEST);
  const { files } = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  fs.rmSync(manifestFile);
  const wrong = [];
  for (const rel of filesUnder(dist)) {
    if (!(rel in files)) fs.rmSync(path.join(dist, rel)); // in public/, left out of the bundle by the build
  }
  for (const [rel, hash] of Object.entries(files)) {
    const full = path.join(dist, rel);
    if (!fs.existsSync(full) || hashOf(full) !== hash) wrong.push(rel);
  }
  if (wrong.length) throw new Error(`the unpacked bundle differs from the built one in ${wrong.length} file(s): ${wrong.slice(0, 5).join(', ')}`);
  return { total: Object.keys(files).length };
}

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Downloads the artifact from this run, waiting up to `waitMs` for the bundle job to upload it. */
export async function fetchBundle(name, dist, { waitMs = 300_000, everyMs = 10_000, run = process.env.GITHUB_RUN_ID, download } = {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-bundle-'));
  const get = download || (() => spawnSync('gh', ['run', 'download', String(run), '--name', name, '--dir', work], { encoding: 'utf8' }));
  const until = Date.now() + waitMs;
  try {
    for (;;) {
      const result = get(work);
      const archive = path.join(work, `${name}.tgz`);
      if (result.status === 0 && fs.existsSync(archive)) return unpack(archive, dist);
      if (Date.now() >= until) throw new Error(`no artifact ${name} in run ${run}: ${(result.stderr || result.error?.message || '').trim()}`);
      await sleep(everyMs);
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [command, a, b] = process.argv.slice(2);
  const t0 = Date.now();
  if (command === 'pack' && a && b) {
    const r = pack(a, b);
    console.log(`packed ${a}: ${r.total} files, ${r.own} of them not in public/, ${(r.bytes / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } else if (command === 'unpack' && a && b) {
    const r = unpack(a, b);
    console.log(`unpacked ${b}: ${r.total} files, every hash as built, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } else if (command === 'fetch' && a && b) {
    await writeChangelogModules(); // first: it writes into src/, and the bundle may not be older than src/
    const r = await fetchBundle(a, b);
    console.log(`fetched ${a} into ${b}: ${r.total} files, every hash as built, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } else {
    console.error('usage: ci-bundle.mjs pack <dist> <file.tgz> | unpack <file.tgz> <dist> | fetch <artifact> <dist>');
    process.exitCode = 2;
  }
}
