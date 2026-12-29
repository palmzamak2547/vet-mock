// ============================================================
// latest-changelog.generated.js — a few releases in the entry chunk, not 100+
// ============================================================
// Sidebar, Landing and client diagnostics read the newest release; Home
// announces any of the newest RECENT_RELEASES this device has not
// seen (src/lib/changelog-seen.js), since releases now land in any order.
// Importing them from changelog.js kept the whole history in the entry chunk
// (Rollup cannot tree-shake a slice away from its array), so a generated module
// carries just those entries, and only the fields the note shows. These
// contracts keep the copy honest and keep the consumers off the full file.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lintDataCommands } from '../../scripts/lib/lint-list.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const full = await import('../../src/data/changelog-all.js');
const gen = await import('../../src/data/latest-changelog.generated.js');
const home = await import('../../src/data/recent-releases.generated.js');
const { RECENT_RELEASES, noteFields, homeFields } = await import('../../scripts/regen-latest-changelog.mjs');

test('the generated module carries the newest releases, newest first', () => {
  assert.equal(gen.RECENT_CHANGELOG.length, Math.min(RECENT_RELEASES, full.CHANGELOG.length));
  assert.deepEqual(gen.RECENT_CHANGELOG, full.CHANGELOG.slice(0, RECENT_RELEASES).map(noteFields));
  assert.equal(gen.LATEST_CHANGELOG, gen.RECENT_CHANGELOG[0], 'the newest release is the first of them');
  assert.equal(gen.LATEST_CHANGELOG.version, full.CHANGELOG[0].version);
  // Home reads the same releases without their changes: the note brings those when it is opened.
  assert.deepEqual(home.RECENT_CHANGELOG, full.CHANGELOG.slice(0, RECENT_RELEASES).map(homeFields));
  assert.deepEqual(home.RECENT_CHANGELOG.map((r) => r.version), gen.RECENT_CHANGELOG.map((r) => r.version));
  assert.deepEqual(homeFields({ version: '5.1.0', date: 'd', headline: 'h', changes: [{ kind: 'fix', title: 't' }] }), { version: '5.1.0' });
  assert.deepEqual(homeFields({ version: '5.1.0', date: 'd', headline: 'h', changes: [{ kind: 'content', title: 't' }] }), { version: '5.1.0', date: 'd', headline: 'h', news: true });
});

test('each carried release keeps what the note shows and drops what it never renders', () => {
  for (const release of gen.RECENT_CHANGELOG) {
    assert.deepEqual(Object.keys(release), ['version', 'date', 'headline', 'changes']);
    for (const change of release.changes) {
      assert.deepEqual(Object.keys(change).filter((k) => k !== 'fromFeedback'), ['kind', 'title']);
      assert.ok(change.title, `${release.version} has a change with no title`);
    }
  }
  const src = read('../../src/components/UpdateNote.jsx');
  assert.doesNotMatch(src, /\bc\.desc\b|\bc\.scope\b/, 'the note would need desc or scope, which the module no longer carries');
});

test('Home imports the numbers, its note the changes, the first load only the newest version, and neither the full history', async () => {
  const { LATEST_RELEASE } = await import('../../src/data/latest-release.generated.js');
  assert.deepEqual(LATEST_RELEASE, { version: gen.LATEST_CHANGELOG.version, date: gen.LATEST_CHANGELOG.date });
  // 1 KB gzipped of notes came with every first load while the sidebar's version number was read off them.
  for (const [file, module] of [['../../src/views/HomeView.jsx', 'recent-releases'], ['../../src/components/UpdateNote.jsx', 'latest-changelog'], ['../../src/components/Sidebar.jsx', 'latest-release'], ['../../src/lib/client-diagnostics.js', 'latest-release']]) {
    const src = read(file);
    assert.match(src, new RegExp(`from '\\.\\./data/${module}\\.generated\\.js'`), `${file} must import ${module}.generated.js`);
    if (module !== 'latest-changelog') assert.doesNotMatch(src, /latest-changelog/, `${file} carries no notes`);
    assert.doesNotMatch(src, /from '\.\.\/data\/changelog\.js'/, `${file} must not import the full history`);
  }
});

test('build, dev and the unit suite write the modules first, and lint:data validates the releases', () => {
  const pkg = JSON.parse(read('../../package.json'));
  assert.match(pkg.scripts.build, /^node scripts\/regen-latest-changelog\.mjs && vite build/);
  assert.equal(pkg.scripts.predev, 'node scripts/regen-latest-changelog.mjs');
  assert.match(pkg.scripts['test:unit'], /--import \.\/tests\/unit\/setup-generated\.mjs/);
  assert.match(pkg.scripts['test:unit:utc'], /setup-generated\.mjs/);
  assert.equal(pkg.scripts['lint:changelog-latest'], 'node scripts/regen-latest-changelog.mjs --check');
  assert.match(lintDataCommands().join(' && '), /npm run lint:changelog-latest/);
  // Derived files are not committed: two releases in flight would both rewrite them.
  const ignored = read('../../.gitignore');
  for (const f of ['src/data/latest-changelog.generated.js', 'src/data/latest-release.generated.js', 'src/data/recent-releases.generated.js', 'src/data/changelog-releases.generated.js']) assert.match(ignored, new RegExp(`^${f}$`, 'm'));
});

// One file per release (src/data/changelog/<version>.js), so two releases never edit the same lines.
test('release files join the history newest first, and a misnamed or repeated version is a problem', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { readChangelog } = await import('../../scripts/regen-latest-changelog.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'changelog-'));
  const release = (v) => `export default { version: '${v}', date: '2099-01-01', headline: 'h', changes: [{ kind: 'fix', scope: 'system', title: 't', desc: 'd' }] };\n`;
  try {
    writeFileSync(join(dir, '99.1.0.js'), release('99.1.0'));
    writeFileSync(join(dir, '99.0.9.js'), release('99.0.9'));
    let r = await readChangelog(dir);
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.all.slice(0, 2).map((e) => e.version), ['99.1.0', '99.0.9']);
    assert.equal(r.all.length, r.history.length + 2);
    writeFileSync(join(dir, '99.2.0.js'), release('99.0.9'));
    r = await readChangelog(dir);
    assert.ok(r.problems.some((p) => /99\.2\.0\.js: version is 99\.0\.9/.test(p)), r.problems.join('\n'));
    assert.ok(r.problems.some((p) => /99\.0\.9 appears twice/.test(p)), r.problems.join('\n'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
