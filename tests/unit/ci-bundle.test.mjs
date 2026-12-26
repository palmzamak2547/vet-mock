// One job builds the app and every runner tests those bytes (scripts/ci-bundle.mjs). What a runner unpacks
// has to be that build exactly: a file short, stale or extra would test an app that nobody ships.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { fetchBundle, filesUnder, pack, unpack } from '../../scripts/ci-bundle.mjs';

const onUnix = { skip: process.platform === 'win32' ? 'the runners are Linux; tar on Windows reads C: as a host' : false };

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vetmock-ci-bundle-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  put('public/art/dog.webp', 'dog');
  put('public/robots.txt', 'source robots');
  put('public/only-in-public.txt', 'the build dropped this one');
  put('dist/art/dog.webp', 'dog');
  put('dist/robots.txt', 'robots rewritten by the build');
  put('dist/index.html', '<!doctype html>');
  put('dist/assets/a b-[x].js', 'odd name');
  const at = (rel) => path.join(dir, rel);
  return { at, put, publicDir: at('public') };
}

const snapshot = (dir) => Object.fromEntries(filesUnder(dir).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));

test('a runner gets the built files, byte for byte, and only those', onUnix, (t) => {
  const { at, publicDir } = fixture(t);
  const packed = pack(at('dist'), at('b.tgz'), publicDir);
  assert.deepEqual([packed.total, packed.own], [4, 3], 'the unchanged public file is not carried');
  fs.mkdirSync(at('out'));
  fs.writeFileSync(at('out/stale.js'), 'from an older build');
  unpack(at('b.tgz'), at('out'), publicDir);
  assert.deepEqual(snapshot(at('out')), snapshot(at('dist')));
});

// audit-contrast.mjs refuses a build older than src/. A checkout made after the bundle job's build, on a
// runner that had waited, is newer than that build although both are the same commit.
test('an unpacked bundle is newer than the checkout it is unpacked beside', onUnix, (t) => {
  const { at, put, publicDir } = fixture(t);
  const built = new Date(Date.now() - 60_000);
  for (const rel of filesUnder(at('dist'))) fs.utimesSync(at(`dist/${rel}`), built, built);
  pack(at('dist'), at('b.tgz'), publicDir);
  put('src/main.jsx', 'checked out after that build');
  const checkedOut = new Date(Date.now() - 30_000);
  fs.utimesSync(at('src/main.jsx'), checkedOut, checkedOut);
  unpack(at('b.tgz'), at('out'), publicDir);
  assert.ok(fs.statSync(at('out/index.html')).mtimeMs > fs.statSync(at('src/main.jsx')).mtimeMs);
});

test('a runner whose public/ is not the one the bundle was built from fails instead of testing a mix', onUnix, (t) => {
  const { at, put, publicDir } = fixture(t);
  pack(at('dist'), at('b.tgz'), publicDir);
  put('public/art/dog.webp', 'another dog');
  assert.throws(() => unpack(at('b.tgz'), at('out'), publicDir), /differs from the built one in 1 file\(s\): art\/dog\.webp/);
});

test('a folder that holds no build is not packed', (t) => {
  const { at, publicDir } = fixture(t);
  assert.throws(() => pack(at('public'), at('b.tgz'), publicDir), /holds no index\.html/);
});

test('the fetch waits for the bundle job, and fails when no bundle comes', onUnix, async (t) => {
  const { at, publicDir } = fixture(t);
  pack(at('dist'), at('b.tgz'), publicDir);
  fs.rmSync(at('public/only-in-public.txt'));
  let asked = 0;
  const failing = () => { asked += 1; return { status: 1, stderr: 'no artifact matches any of the names or patterns provided' }; };
  await assert.rejects(fetchBundle('bundle-plain', at('out'), { waitMs: 30, everyMs: 10, run: 1, download: failing }), /no artifact bundle-plain in run 1: no artifact matches/);
  assert.ok(asked > 1, 'it asked again before giving up');
});

// The runners used to build for themselves, which also wrote the modules git ignores. The first run without
// that build failed at update-note.spec.js: it imports src/data/changelog-all.js, which imports one of them.
test('a runner that builds nothing still has every source module the build writes', () => {
  const read = (rel) => fs.readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');
  const ignored = read('.gitignore').split(/\r?\n/).filter((l) => /\.generated\.js$/.test(l)).map((l) => path.basename(l));
  assert.ok(ignored.length >= 3, 'the changelog modules');
  for (const name of ignored) assert.match(read('scripts/regen-latest-changelog.mjs'), new RegExp(name.replaceAll('.', '\\.')), `${name} is written by the module the fetch calls`);
  assert.match(read('scripts/ci-bundle.mjs'), /await writeChangelogModules\(\);[^\n]*\n\s+const r = await fetchBundle\(a, b\);/);
});
