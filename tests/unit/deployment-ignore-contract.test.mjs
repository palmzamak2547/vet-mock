import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const {ignoreCommand: ignore}=JSON.parse(readFileSync(new URL('../../vercel.json',import.meta.url),'utf8'));
test('Vercel builds production only, and a production push still skips documentation', () => {
  // Every preview is skipped by one environment check, not by a list of branch
  // prefixes: a branch nobody listed (chore/, feat/, kasem/, zcode/) used to
  // build a billable preview on every push.
  assert.match(ignore, /^\[ "\$VERCEL_ENV" = production \] \|\| exit 0;/);
  assert.doesNotMatch(ignore, /VERCEL_GIT_COMMIT_REF/, 'no branch-prefix list: the environment decides');
  assert.match(ignore, /:!docs/);
  assert.match(ignore, /:!\.github/);
  // Tests and the Playwright config never reach the site: a commit touching only them (the e2e
  // port move of 18 Oct) is not a production build.
  assert.match(ignore, /:!tests'/);
  assert.match(ignore, /:!playwright\.config\.js/);
  assert.match(ignore, /VERCEL_GIT_PREVIOUS_SHA/);
  assert.doesNotMatch(ignore, /exclude[^']*(wiki|scripts|src|api)/);
});

// Vercel clones 10 commits deep and diffs against the last successful
// production deploy. On 23 Sep a 48-commit push put that commit outside the
// clone: git diff exited 128, Vercel reported a build error, and every later
// push failed the same way. Only exit 0 may skip a build; a git error builds.
test('a git error in the ignore step builds instead of failing the deploy', () => {
  assert.match(ignore, /git diff --quiet [^|]* \|\| exit 1$/);
  assert.ok(ignore.length <= 256, `ignoreCommand is ${ignore.length} characters; Vercel allows 256`);
});

// Exit 0 skips the build, anything else builds, and the two are easy to swap.
// Run the real command through sh in a throwaway repo and read the exit code.
// Skipped where no sh is on the PATH (a bare Windows shell); CI runs it.
const hasSh = spawnSync('sh', ['-c', 'exit 0']).status === 0;
const sh = (cwd, env) => {
  const clean = { ...process.env, MSYS_NO_PATHCONV: '1', MSYS2_ARG_CONV_EXCL: '*' };
  delete clean.VERCEL_ENV;
  delete clean.VERCEL_GIT_PREVIOUS_SHA;
  delete clean.VERCEL_GIT_COMMIT_REF;
  return spawnSync('sh', ['-c', ignore], { cwd, env: { ...clean, ...env }, encoding: 'utf8' }).status;
};
function repoWith(changed) {
  const dir = mkdtempSync(join(tmpdir(), 'vetmock-ignore-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' }).toString().trim();
  const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
  git('init', '-q');
  git('config', 'user.email', 'gate@example.invalid');
  git('config', 'user.name', 'gate');
  git('config', 'core.autocrlf', 'false');
  put('src/app.js', 'a\n');
  put('docs/note.md', 'a\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'first');
  const first = git('rev-parse', 'HEAD');
  for (const rel of changed) put(rel, 'b\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'second');
  return { dir, first, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('the command skips every preview, builds a production source change, skips a production docs change', { skip: !hasSh && 'no sh on PATH' }, () => {
  const source = repoWith(['src/app.js']);
  const docs = repoWith(['docs/note.md']);
  try {
    // Previews: skipped whatever the branch is called, even with a source change.
    for (const ref of ['claude/x', 'codex/x', 'grok/x', 'kasem/landing-rebuild', 'chore/design-sync-setup', 'main']) {
      assert.equal(sh(source.dir, { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: ref }), 0, `preview of ${ref} must be skipped`);
    }
    // Production: a source change builds, a documentation-only change skips.
    assert.equal(sh(source.dir, { VERCEL_ENV: 'production' }), 1, 'a production source change must build');
    assert.equal(sh(docs.dir, { VERCEL_ENV: 'production' }), 0, 'a production docs-only change is skipped');
    // Production with a previous SHA the clone does not hold: git exits 128, the build runs.
    assert.equal(sh(source.dir, { VERCEL_ENV: 'production', VERCEL_GIT_PREVIOUS_SHA: '0123456789abcdef0123456789abcdef01234567' }), 1);
    // The previous SHA is honoured when it is there.
    assert.equal(sh(docs.dir, { VERCEL_ENV: 'production', VERCEL_GIT_PREVIOUS_SHA: docs.first }), 0);
  } finally { source.done(); docs.done(); }
});

// The VCA project (root vca/) keeps its rule in a script: Vercel rejects the whole vercel.json
// when ignoreCommand passes 256 characters, which failed the project's first deploy (17 Oct).
test('the VCA project builds production only, and only when the site or its bank changed', () => {
  const vca = JSON.parse(readFileSync(new URL('../../vca/vercel.json', import.meta.url), 'utf8'));
  assert.ok(vca.ignoreCommand.length <= 256, `vca ignoreCommand is ${vca.ignoreCommand.length} characters`);
  if (!hasSh) return;
  const cwd = new URL('../../vca/', import.meta.url);
  const run = (env) => {
    const clean = { ...process.env, MSYS_NO_PATHCONV: '1', MSYS2_ARG_CONV_EXCL: '*' };
    delete clean.VERCEL_ENV;
    delete clean.VERCEL_GIT_PREVIOUS_SHA;
    delete clean.VERCEL_GIT_COMMIT_SHA;
    return spawnSync('sh', ['-c', vca.ignoreCommand], { cwd, env: { ...clean, ...env }, encoding: 'utf8' }).status;
  };
  assert.equal(run({ VERCEL_ENV: 'preview' }), 0, 'a preview is skipped');
  assert.equal(run({ VERCEL_ENV: 'production' }), 1, 'the first production build runs');
  assert.equal(run({ VERCEL_ENV: 'production', VERCEL_GIT_PREVIOUS_SHA: 'HEAD' }), 0, 'nothing changed: skipped');
  assert.equal(run({ VERCEL_ENV: 'production', VERCEL_GIT_PREVIOUS_SHA: 'abc', VERCEL_GIT_COMMIT_SHA: 'abc' }), 1, 'a redeploy of the same commit builds');
  assert.equal(run({ VERCEL_ENV: 'production', VERCEL_GIT_PREVIOUS_SHA: 'no-such-commit' }), 1, 'a git error builds');
});

const vcaIgnore = readFileSync(new URL('../../vca/scripts/vercel-ignore.sh', import.meta.url), 'utf8');
test('a VetMock release that changes nothing the VCA site reads does not build it', { skip: !hasSh && 'no sh on PATH' }, () => {
  const status = (changed) => {
    const repo = repoWith(['vca/README.md', ...changed]);
    try {
      return spawnSync('sh', ['-s'], {
        cwd: join(repo.dir, 'vca'), input: vcaIgnore, encoding: 'utf8',
        env: { ...process.env, VERCEL_ENV: 'production', VERCEL_GIT_PREVIOUS_SHA: repo.first, VERCEL_GIT_COMMIT_SHA: 'new' },
      }).status;
    } finally { repo.done(); }
  };
  assert.equal(status(['src/data/changelog/5.404.0.js', 'src/data/ui-en.js', 'src/data/question-en/com-1.js', 'src/data/how-to.js',
    'src/data/occlusion-sample.js', 'public/blog/index.html', 'public/sitemap.xml', 'vca/tests/e2e/a.spec.js']), 0);
  for (const file of ['vca/src/App.jsx', 'src/data/questions-vca.js', 'src/data/curriculum.js', 'public/figures/a.webp', 'src/lib/reason-lines.js']) {
    assert.equal(status(['src/data/changelog/5.404.0.js', file]), 1, `${file} must build the site`);
  }
});

// VetMock AI took its picture sheet from src/lib/family, and that took the zoom of src/lib/zoom along: until 5.416.0 a
// repaired zoom alone did not build the AI site.
test('the skip rule of each sister site watches every main-app file the site imports, and leaves none out', () => {
  const root = new URL('../../', import.meta.url);
  const read = (file) => readFileSync(new URL(file, root), 'utf8');
  const rules = { vca: vcaIgnore, ai: read('ai/scripts/vercel-ignore.sh'), research: JSON.parse(read('research/vercel.json')).ignoreCommand };
  for (const [site, rule] of Object.entries(rules)) {
    const files = readdirSync(new URL(`${site}/`, root), { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && /\.(m?js|jsx)$/.test(f.name) && !/[\\/](node_modules|tests|public|dist[\w-]*|generated)([\\/]|$)/.test(f.parentPath))
      .map((f) => posix.join(site, relative(fileURLToPath(new URL(`${site}/`, root)), join(f.parentPath, f.name)).replaceAll('\\', '/')));
    const seen = new Set();
    const steps = (file) => [...read(file).matchAll(/(?:from|import\(|import|new URL\()\s*'(\.[\w./-]+)'/g)].map(([, next]) => posix.join(posix.dirname(file), next));
    const named = (file) => [...read(file).matchAll(/@vetmock\/([\w./-]+)|load\('(src\/data\/[\w./-]+)'\)/g)].map((m) => m[2] || `src/${m[1]}`);
    const queue = files.flatMap((file) => [...named(file), ...steps(file).filter((to) => to.startsWith('src/'))]);
    while (queue.length) {
      const file = queue.pop();
      if (seen.has(file)) continue;
      seen.add(file);
      if (!file.startsWith('src/data/') && /\.(m?js|jsx)$/.test(file)) queue.push(...steps(file));
    }
    assert.ok(seen.size >= 5, `${site}: the walk found the imports`);
    const paths = [...rule.matchAll(/(':!)?\.\.\/((?:src|public)[\w./-]*)/g)];
    const under = (file, out) => paths.some(([, no, path]) => Boolean(no) === out && (file === path || file.startsWith(`${path}/`)));
    assert.deepEqual([...seen].filter((file) => !under(file, false) || under(file, true)), [], site);
  }
});

// With cleanUrls on, Vercel serves index.html as "/", so a rewrite to "/index.html" found
// nothing: every route not prerendered (/auth/callback, /chat, /me, /community/new) answered 404
// on vca.vetmock.com (18 Oct). The SPA fallback goes to "/", as the main project's does.
test('VCA deep links reach the root shell once and unknown paths stay outside it', () => {
  const vca = JSON.parse(readFileSync(new URL('../../vca/vercel.json', import.meta.url), 'utf8'));
  assert.equal(vca.cleanUrls, true);
  const shell = vca.rewrites.filter(r => r.source.startsWith('/('));
  const matches = path => shell.filter(r => new RegExp('^' + r.source + '$').test(path)).map(r => r.destination);
  for (const path of ['/auth/callback', '/chat', '/me', '/community/new', '/auth/line', '/practice', '/d/pathology/693032']) {
    assert.deepEqual(matches(path), ['/'], path);
  }
  for (const path of ['/assets/x.js', '/q/1.json', '/sw.js', '/no-such-page-vca-audit', '/auth/missing']) {
    assert.deepEqual(matches(path), [], path);
  }
});
