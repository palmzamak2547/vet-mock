// `npm run check` picks the browser specs of a change from a table (scripts/lib/check-areas.mjs). A name in it that no
// longer stands for anything would be skipped in silence, so every row is held to files that exist, and the picking
// itself is asked about changes whose answer is known.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { inDefaultRun } from '../../scripts/e2e-shards.mjs';
import { commandFor, failedUnits, fitWithin, newTests, planFor, splitRuns, testsIn, titlePattern } from '../../scripts/check.mjs';
import { globToRegExp } from '../../scripts/rules-for.mjs';
import { AREAS, ENGINES, EVERYWHERE, areasFor, connectedSpecs, expandBraces, importersOf, specsNamed } from '../../scripts/lib/check-areas.mjs';
import { drawnScreen, oldPublic } from '../../scripts/lib/check-build.mjs';
import { errorLines } from '../../scripts/lib/check-reporter.mjs';
import { goneWords } from '../../scripts/lib/gone-words.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean);
const specs = readdirSync(path.join(root, 'tests/e2e')).filter(inDefaultRun);
const workflow = readFileSync(path.join(root, '.github/workflows/smoke-e2e.yml'), 'utf8');
const read = (p) => readFileSync(path.join(root, p), 'utf8');
const sources = files.filter((p) => /^src\/(?!data\/).*\.jsx?$/.test(p));
const plan = (paths) => planFor(paths, { specs, sources, workflow, readFile: read });

test('every row of the table names files, specs, engines and sites that exist', () => {
  const lost = [];
  for (const row of AREAS) {
    for (const glob of row.files.flatMap(expandBraces)) if (!files.some((f) => globToRegExp(glob).test(f))) lost.push(`${row.name}: ${glob}`);
    for (const name of row.specs) if (!specsNamed(name, specs).length) lost.push(`${row.name}: spec ${name}`);
    for (const e of row.engines || []) if (!ENGINES.includes(e)) lost.push(`${row.name}: engine ${e}`);
    for (const s of row.sites || []) if (!['vca', 'ai', 'research'].includes(s)) lost.push(`${row.name}: site ${s}`);
  }
  for (const name of EVERYWHERE) if (!specsNamed(name, specs).length) lost.push(`everywhere: ${name}`);
  assert.deepEqual(lost, []);
  assert.equal(new Set(AREAS.map((r) => r.name)).size, AREAS.length);
});

test('every page and every stylesheet of vetmock.com belongs to a part', () => {
  const pages = files.filter((f) => /^src\/(views\/\w+\.jsx|styles[\w-]*\.css)$/.test(f));
  const match = (glob, file) => globToRegExp(glob).test(file);
  const homeless = pages.filter((p) => { const { areas, everywhere } = areasFor([p], { match }); return !areas.length && !everywhere.length; });
  assert.deepEqual(homeless, [], 'give the page a row in scripts/lib/check-areas.mjs');
});

test('the connected specs are read from the workflow that runs them', () => {
  const connected = connectedSpecs(workflow);
  assert.ok(connected.length >= 10 && connected.includes('signed-in-screens.spec.js') && !connected.includes('connected-study.spec.js'), connected.join(' '));
  assert.deepEqual(connected.filter((f) => !specs.includes(f)), []);
  const runs = splitRuns({ 'webkit-mobile': new Set(['smoke.spec.js', 'signed-in-screens.spec.js']), 'chromium-mobile': new Set(['signed-in-screens.spec.js']) }, new Set(connected));
  assert.deepEqual(runs, { plain: { 'webkit-mobile': ['smoke.spec.js'] }, connected: { 'chromium-mobile': ['signed-in-screens.spec.js'] } });
});

test('a change picks the specs of its part, and a changed spec runs on every engine', () => {
  const zoom = plan(['src/hooks/useZoom.js', 'tests/e2e/signs.spec.js']);
  assert.ok(zoom.touched.some((r) => r.name === 'pictures and zoom'));
  assert.ok(zoom.runs.plain['webkit-mobile'].includes('zoom.spec.js'));
  for (const e of ENGINES) assert.ok(zoom.runs.plain[e].includes('signs.spec.js'), e);
  assert.ok(zoom.sites.includes('vca') && zoom.sites.includes('ai'));
  assert.deepEqual(plan(['docs/README.md']).runs, { plain: {}, connected: {} });
});

test('a file that no row names counts for the parts that import it, and one that all import for the whole site', () => {
  const importers = importersOf(['a/One.jsx', 'b/part.js', 'b/deep.js', 'c/used.js', 'a/Two.jsx', 'a/Three.jsx'], (p) => ({
    'a/One.jsx': "import x from '../b/part';\nimport u from '../c/used.js';", 'b/part.js': "const d = await import('./deep.js');", 'a/Two.jsx': "export { y } from '../c/used.js';", 'a/Three.jsx': "import '../c/used.js';",
  })[p] || '');
  const areas = ['One', 'Two', 'Three'].map((name) => ({ name, files: [`a/${name}.jsx`], specs: [] }));
  const match = (glob, file) => glob === file;
  assert.deepEqual(areasFor(['b/deep.js'], { match, importers, areas }).areas.map((r) => r.name), ['One']);
  const all = areasFor(['c/used.js'], { match, importers, areas, tooMany: 2 });
  assert.deepEqual([all.areas.length, all.everywhere], [0, ['c/used.js']]);
});

test('words and classes that left the screen are found in the tests that still ask for them', () => {
  const found = goneWords({
    removed: ['<button className="vmx-old-key">เริ่มทบทวนวันนี้</button>', "  label: 'ยังใช้อยู่',"],
    kept: [['src/a.jsx', "const label = 'ยังใช้อยู่'; <div className=\"vmx-old-key-two\" />"]],
    tests: [['t.spec.js', "await page.getByRole('button', { name: 'เริ่มทบทวนวันนี้' });\npage.locator('.vmx-old-key');\npage.locator('.vmx-old-key-two');\npage.getByText('ยังใช้อยู่');"]],
  });
  assert.deepEqual(found.map((f) => [f.line, f.asks]), [[1, 'เริ่มทบทวนวันนี้'], [2, 'vmx-old-key']]);
});

test('what is told of a failure is the message, what was wanted and what was there', () => {
  assert.deepEqual(errorLines('Error: \u001b[2mexpect(\u001b[22mlocator).toHaveText(expected) failed\n\nLocator: locator(\'#x\')\nExpected: "3"\nReceived: "4"\n\nCall log:\n  waiting for'), ['Error: expect(locator).toHaveText(expected) failed', "Locator: locator('#x')", 'Expected: "3"', 'Received: "4"']);
  assert.equal(errorLines('Error: no', '  255 |   await page.goBack();\n> 256 |   await expect(figure).toBeVisible();\n      |').at(-1), '> 256 | await expect(figure).toBeVisible();');
  const log = 'ℹ fail 1\n\n✖ failing tests:\n\ntest at tests/unit/a.test.mjs:4:1\n✖ a rule (1.2ms)\n  AssertionError [ERR_ASSERTION]: not so\n      at x\n';
  assert.deepEqual(failedUnits(log), ['tests/unit/a.test.mjs:4  a rule', '    AssertionError [ERR_ASSERTION]: not so']);
});

test('an edited test is asked about the old code as a new one is, and a title filled in by a loop is found', () => {
  const was = "test('one', () => { a(); });\ntest.skip(\"it's two\", fn);\nconst test1 = 'no';\ntest(`three`, fn);\n";
  assert.deepEqual(testsIn(was).map((t) => t.title), ['one', "it's two", 'three']);
  assert.deepEqual(newTests(was.replace('a();', 'b();') + "for (const w of [1, 2]) {\n  test(`at ${w} px (wide)`, fn);\n}", was), ['one', 'at ${w} px (wide)']);
  const loop = "const ROWS = [1];\nfor (const w of ROWS) {\n  test(`row ${w}`, fn);\n}\ntest('alone', fn);\n";
  assert.deepEqual(newTests(loop.replace('[1]', '[1, 2]'), loop), ['row ${w}'], 'a new row of the table is a new test');
  assert.deepEqual(newTests(`// said better\n${loop}`, loop), []);
  assert.match('at 480 px (wide)', new RegExp(`^${titlePattern('at ${w} px (wide)')}$`));
});

test('a short time leaves the longest specs to CI, and never a changed one', () => {
  const plan = { changed: ['slow.spec.js'], runs: { plain: { 'chromium-mobile': ['slow.spec.js', 'long.spec.js', 'quick.spec.js'] }, connected: {} } };
  const left = fitWithin(plan, 100, (_, file) => ({ 'slow.spec.js': 90, 'long.spec.js': 60, 'quick.spec.js': 5 })[file]);
  assert.deepEqual([left, plan.runs.plain['chromium-mobile']], [['long (chromium-mobile)'], ['slow.spec.js', 'quick.spec.js']]);
  assert.equal(commandFor(['long (chromium-mobile)', 'long (webkit-mobile)', 'far (firefox-desktop)']), 'to run those as well, on every engine: npm run check -- --only=specs --specs=long,far');
});

test('the old tree has the pictures of its day, and the working tree keeps its own', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'vmx-old-public-'));
  try {
    const old = path.join(root, 'old'); const at = (...p) => path.join(root, 'public', ...p);
    const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: root, encoding: 'utf8' }).trim();
    mkdirSync(at('ภาพ'), { recursive: true }); mkdirSync(old);
    git('init', '-q');
    for (const [name, bytes] of [['same.webp', 'same'], ['drawn.webp', 'before'], ['ภาพ/gone.webp', 'was here']]) writeFileSync(at(name), bytes);
    git('add', 'public'); git('commit', '-qm', 'before');
    const from = git('rev-parse', 'HEAD');
    writeFileSync(at('drawn.webp'), 'after'); rmSync(at('ภาพ/gone.webp')); writeFileSync(at('new.webp'), 'new');
    oldPublic(from, old, root);
    const then = (name) => readFileSync(path.join(old, 'public', name), 'utf8');
    assert.deepEqual(['same.webp', 'drawn.webp', 'ภาพ/gone.webp'].map(then), ['same', 'before', 'was here']);
    assert.throws(() => then('new.webp'), /ENOENT/);
    assert.equal(readFileSync(at('drawn.webp'), 'utf8'), 'after');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('Firefox gets a drawn screen where there is none, and the one that is there where there is', { skip: process.platform !== 'linux' }, () => {
  assert.deepEqual(drawnScreen({}, true), { before: ['/usr/bin/xvfb-run', '--auto-servernum'], env: { LIBGL_ALWAYS_SOFTWARE: '1' } });
  for (const [env, here] of [[{ DISPLAY: ':0' }, true], [{}, false]]) assert.deepEqual(drawnScreen(env, here), { before: [], env: {} });
});
