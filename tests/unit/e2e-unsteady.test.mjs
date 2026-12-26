// tests/e2e/unsteady.json: the only e2e tests allowed to pass on their retry (scripts/e2e-unsteady.mjs
// fails any other one in CI). The list may only shrink: BUDGET is its length today, and an entry fixed
// at its cause comes off the list and lowers BUDGET in the same pull request. Never raise it.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import { allowedBy, failedAttempts, flakyTests, navigationRetries, pageSnapshot, readUnsteady } from '../../scripts/e2e-unsteady.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BUDGET = 19; // 16 Nov 2026, seeded at 24 from 35 runs; 30 Nov, 20: the search card cases in counts-agree fixed at their cause; 19: the slide frame's offline case, fixed in WrapSlide; only ever lowered
const PROJECTS = ['chromium-desktop', 'chromium-mobile', 'webkit-mobile', 'firefox-desktop'];

test('the unsteady list can only shrink', () => {
  const list = readUnsteady(repo);
  assert.ok(list.length <= BUDGET, `tests/e2e/unsteady.json holds ${list.length} entries, over its budget of ${BUDGET}: fix the new unsteady test at its cause instead of listing it`);
});

test('every entry names a real test, a reason, a date and the engines it is unsteady on', () => {
  for (const e of readUnsteady(repo)) {
    const where = `${e.spec} "${e.title}"`;
    assert.ok(fs.existsSync(path.join(repo, e.spec)), `${where}: no such spec file`);
    const source = fs.readFileSync(path.join(repo, e.spec), 'utf8');
    assert.ok(source.includes(e.title.replace(/^.*› /, '')) || /\$\{/.test(source), `${where}: no test with that title in the file`);
    assert.ok(typeof e.reason === 'string' && e.reason.length >= 40, `${where}: say what was found, not just that it is unsteady`);
    assert.match(e.since, /^\d{4}-\d{2}-\d{2}$/, `${where}: the date it was listed`);
    assert.ok(Array.isArray(e.projects) && e.projects.length && e.projects.every((p) => PROJECTS.includes(p)), `${where}: the engines it is unsteady on`);
  }
});

test('the check reads a Playwright report: a flaky test fails unless its title is listed for that engine', () => {
  const report = { suites: [{ file: 'a.spec.js', specs: [
    { file: 'a.spec.js', line: 9, title: 'steady', tests: [{ projectName: 'webkit-mobile', status: 'expected' }] },
    { file: 'a.spec.js', line: 20, title: 'wobbly', tests: [{ projectName: 'webkit-mobile', status: 'flaky' }, { projectName: 'chromium-desktop', status: 'flaky' }] },
  ] }] };
  const flaky = flakyTests(report);
  assert.deepEqual(flaky.map((t) => `${t.file}:${t.line} ${t.project}`), ['a.spec.js:20 webkit-mobile', 'a.spec.js:20 chromium-desktop']);
  const list = [{ spec: 'tests/e2e/a.spec.js', title: 'wobbly', projects: ['webkit-mobile'] }];
  assert.ok(allowedBy(flaky[0], list), 'listed for WebKit');
  assert.equal(allowedBy(flaky[1], list), undefined, 'not listed for Chromium');
  // A line that moved does not take a listed test's retry away.
  assert.ok(allowedBy({ ...flaky[0], line: 31 }, list));
});

test('each navigation tried once more after WebKit\'s internal error is read from the report, one line per sighting', () => {
  const retried = (description) => ({ type: 'webkit-navigation-retried', description });
  const report = { suites: [{ file: 'b.spec.js', specs: [
    { file: 'b.spec.js', line: 37, title: 'reloads', tests: [{ projectName: 'webkit-mobile', status: 'flaky', results: [
      { status: 'failed', annotations: [retried('reload: Error: page.reload: WebKit encountered an internal error\nCall log:'), { type: 'other' }] },
      { status: 'passed', annotations: [] },
    ] }] },
    { file: 'b.spec.js', line: 50, title: 'quiet', tests: [{ projectName: 'webkit-mobile', status: 'expected', results: [{ status: 'passed', annotations: [] }] }] },
  ] }] };
  assert.deepEqual(navigationRetries(report), [
    { file: 'b.spec.js', line: 37, title: 'reloads', project: 'webkit-mobile', description: 'reload: Error: page.reload: WebKit encountered an internal error' },
  ]);
  assert.deepEqual(flakyTests(report).map((t) => t.title), ['reloads'], 'reading the retries changes nothing about the flaky list');
});

test('the job log says what the page showed at each failed attempt', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unsteady-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const context = path.join(dir, 'error-context.md');
  fs.writeFileSync(context, ['# Instructions', '- x', '# Page snapshot', '', '```yaml', '- main [ref=e3]:', '  - button "เริ่มฝึก 63 ข้อ" [ref=e4] [cursor=pointer]', '  - text: "::error::not a command"', '```', '', '# Test source', 'y'].join('\n'));
  const report = { suites: [{ file: 'c.spec.js', specs: [
    { file: 'c.spec.js', line: 14, title: 'ten is ten', tests: [{ projectName: 'chromium-mobile', status: 'flaky', results: [
      { status: 'failed', error: { message: '\u001b[31mExpected: 10\u001b[39m\nReceived: 63' }, attachments: [{ name: 'screenshot', path: 'a.png' }, { name: 'error-context', path: context }] },
      { status: 'passed', attachments: [] },
    ] }] },
    { file: 'c.spec.js', line: 30, title: 'expects a failure', tests: [{ projectName: 'chromium-mobile', status: 'expected', results: [{ status: 'failed' }] }] },
  ] }] };
  assert.deepEqual(failedAttempts(report).map((f) => [f.title, f.attempt, f.error]), [['ten is ten', 1, 'Expected: 10\nReceived: 63']]);
  assert.deepEqual(pageSnapshot(fs.readFileSync(context, 'utf8')), ['- main:', '  - button "เริ่มฝึก 63 ข้อ"', '  - text: "::error::not a command"']);
  assert.equal(pageSnapshot(`# Page snapshot\n\n\`\`\`yaml\n${'- a\n'.repeat(500)}- b\n\`\`\``).length, 141, 'a long page is cut');
  assert.deepEqual(pageSnapshot('Error only'), []);

  const file = path.join(dir, 'report.json');
  fs.writeFileSync(file, JSON.stringify(report));
  let out = '';
  try { execFileSync(process.execPath, ['scripts/e2e-unsteady.mjs', file], { cwd: repo, encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } }); } catch (e) { out = e.stdout; }
  assert.match(out, /^::group::what the page showed: ten is ten \(chromium-mobile\), attempt 1$/m);
  assert.match(out, /^\| +- button "เริ่มฝึก 63 ข้อ"$/m);
  assert.deepEqual(out.match(/^\s*::error.*$/gm).length, 1, 'only the script\'s own line is a command');
});

test('every e2e runner runs the check after its tests', () => {
  const wf = fs.readFileSync(path.join(repo, '.github/workflows/smoke-e2e.yml'), 'utf8');
  assert.match(wf, /run: node scripts\/e2e-unsteady\.mjs e2e-results\.json connected-e2e\.json/);
  // The first look on main is a gate before the deployment, and Playwright gives it the same one retry.
  const look = wf.slice(wf.indexOf('\n  first-look:'), wf.indexOf('\n  smoke:'));
  assert.match(look, /if: \$\{\{ !cancelled\(\) \}\}\n {8}run: node scripts\/e2e-unsteady\.mjs e2e-results\.json$/m);
});

test('a failed attempt leaves its screenshot and page snapshot even when the retry passed', () => {
  const wf = fs.readFileSync(path.join(repo, '.github/workflows/smoke-e2e.yml'), 'utf8');
  const step = wf.slice(wf.indexOf('- name: Upload the duration report'));
  const upload = step.slice(0, step.indexOf('- name:', 10));
  assert.match(upload, /if: always\(\)/, 'kept whether the job passed or failed');
  assert.match(upload, /test-results\/\*\*\/test-failed-\*\.png/);
  assert.match(upload, /test-results\/\*\*\/error-context\.md/);
});
