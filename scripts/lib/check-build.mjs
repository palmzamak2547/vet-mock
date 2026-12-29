// Building the site for a check, once for the same sources: the working tree as it stands, and the code its branch left.
// Used by scripts/check.mjs (tests) and scripts/look.mjs (pictures and times).
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const WORK = path.join(ROOT, '.check');
export const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
// The placeholder settings of the connected build: smoke-e2e.yml has the same two, and every spec answers that host itself.
const CONNECTED = { VITE_SUPABASE_URL: 'https://mpovsdzdggvksmeehqfj.supabase.co', VITE_SUPABASE_ANON_KEY: 'ci-placeholder-not-a-real-key' };

/** Programs this process started; they end with it. */
export const running = new Set();
export function run(command, args, { cwd = ROOT, env = {}, log, limit = 20 * 60_000 } = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now(); let text = '';
    const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    running.add(child);
    const late = setTimeout(() => stop(child), limit);
    for (const s of [child.stdout, child.stderr]) s.on('data', (b) => { text += b; });
    child.on('error', (e) => { text += e.message; });
    child.on('close', (code) => { clearTimeout(late); running.delete(child); if (log) fs.writeFileSync(path.join(WORK, log), text); resolve({ code: code ?? 1, ms: Date.now() - t0, text }); });
  });
}
export const stop = (child) => { try { process.kill(-child.pid); } catch { /* it has ended */ } };
export const stopAll = () => { for (const child of running) stop(child); };

// Firefox draws WebGL through a screen only. Where there is none, a drawn one, as CI's runners have (ci-browser.sh --gl).
export const drawnScreen = (env = process.env, here = fs.existsSync('/usr/bin/xvfb-run')) => (process.platform === 'linux' && !env.DISPLAY && here
  ? { before: ['/usr/bin/xvfb-run', '--auto-servernum'], env: { LIBGL_ALWAYS_SOFTWARE: '1' } } : { before: [], env: {} });

export const freePort = () => new Promise((resolve) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
export async function serve(dist, cwd = ROOT) {
  const port = await freePort();
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd, stdio: 'ignore', detached: true });
  running.add(child);
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(url).then((r) => r.ok, () => false)) return { url, close: () => { stop(child); running.delete(child); } };
    await new Promise((r) => { setTimeout(r, 250); });
  }
  throw new Error(`${dist} is not being served`);
}

/** The working tree as git names it (the tree a commit of everything here would have), and a way to ask that index. */
function workingTree() {
  fs.mkdirSync(WORK, { recursive: true });
  const index = path.join(WORK, 'index');
  fs.copyFileSync(path.resolve(ROOT, git('rev-parse', '--git-path', 'index')), index);
  const env = { ...process.env, GIT_INDEX_FILE: index };
  const g = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', env, maxBuffer: 1 << 28 });
  g('add', '-A');
  return g;
}
export const treeKey = () => workingTree()('write-tree').trim();

/** One name for everything a build reads: the tree as it stands, with edits that are not committed. */
export function sourceKey() {
  const g = workingTree();
  return createHash('sha1').update(g('ls-files', '-s', '--', 'src', 'public', 'api', 'scripts', '*.html', 'vite.config.js', 'package.json', 'package-lock.json', ':(exclude)scripts/lib/check-*', ':(exclude)scripts/check.mjs', ':(exclude)scripts/look.mjs')).digest('hex').slice(0, 16);
}
/** `kind`: plain, prerendered (with the pages written after Vite) or connected (with a database address in it). */
export async function build(kind, key) {
  fs.mkdirSync(WORK, { recursive: true });
  const dist = kind === 'connected' ? 'dist-connected' : 'dist';
  const stamp = path.join(WORK, `built-${kind}`); const want = () => `${key} ${fs.statSync(path.join(ROOT, dist, 'index.html')).mtimeMs}`;
  try { if (fs.readFileSync(stamp, 'utf8') === want()) return { code: 0, ms: 0, kept: true }; } catch { /* never built */ }
  const vite = ['node_modules/vite/bin/vite.js', 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'error'];
  let r = await run(process.execPath, vite, { log: `build-${kind}.log`, env: kind === 'connected' ? CONNECTED : {} });
  if (r.code === 0 && kind === 'prerendered') for (const s of ['prerender-wiki', 'prerender-atlas', 'prerender-og', 'app-bundle-manifest']) if (r.code === 0) r = { ...await run(process.execPath, [`scripts/${s}.mjs`], { log: `build-${s}.log` }), ms: r.ms };
  if (r.code === 0) fs.writeFileSync(stamp, want());
  return r;
}

/** 226 MB of pictures are shared with the working tree, name by name; what the branch changed there is as it was. */
export function oldPublic(from, old, root = ROOT) {
  execFileSync('cp', ['-al', path.join(root, 'public'), path.join(old, 'public')]);
  const g = (...a) => execFileSync('git', a, { cwd: root, encoding: 'buffer', maxBuffer: 1 << 28 });
  const names = (...a) => g(...a).toString('utf8').split('\0').filter(Boolean);
  const then = new Set(names('ls-tree', '-rz', '--name-only', from, '--', 'public'));
  for (const p of new Set([...names('diff', '--no-renames', '--name-only', '-z', from, '--', 'public'), ...names('ls-files', '--others', '--exclude-standard', '-z', '--', 'public')])) {
    const file = path.join(old, p); fs.rmSync(file, { force: true }); // the name first: the bytes are the working tree's too
    if (then.has(p)) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, g('cat-file', 'blob', `${from}:${p}`)); }
  }
}

/** The code this branch left, in a folder of its own, built as `kind` when one is named. One is kept at a time. */
export async function oldTree(base, kind) {
  fs.mkdirSync(WORK, { recursive: true });
  const from = git('merge-base', 'HEAD', base); const old = path.join(WORK, `old-${from.slice(0, 12)}`);
  if (!fs.existsSync(path.join(old, 'package.json'))) {
    for (const d of fs.readdirSync(WORK).filter((d) => d.startsWith('old-'))) fs.rmSync(path.join(WORK, d), { recursive: true });
    fs.mkdirSync(old, { recursive: true });
    execFileSync('bash', ['-c', 'git archive "$1" -- . ":(exclude)public" ":(exclude)docs/history" | tar -x -C "$2"', '-', from, old], { cwd: ROOT, maxBuffer: 1 << 30 });
    for (const d of ['', 'vca/', 'ai/', 'research/']) if (fs.existsSync(path.join(ROOT, `${d}node_modules`))) fs.symlinkSync(fs.realpathSync(path.join(ROOT, `${d}node_modules`)), path.join(old, `${d}node_modules`));
    oldPublic(from, old);
    await run(process.execPath, ['scripts/regen-latest-changelog.mjs'], { cwd: old });
  }
  if (kind && !fs.existsSync(path.join(old, `dist-${kind}`, 'index.html'))) {
    const b = await run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', `dist-${kind}`, '--logLevel', 'error'], { cwd: old, log: `old-build-${kind}.log`, env: kind === 'connected' ? CONNECTED : {} });
    if (b.code) throw new Error(`the old code does not build: .check/old-build-${kind}.log`);
  }
  return old;
}
