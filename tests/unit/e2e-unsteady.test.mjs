// tests/e2e/unsteady.json: the only e2e tests allowed to pass on their retry (scripts/e2e-unsteady.mjs
// fails any other one in CI). The list may only shrink: BUDGET is its length today, and an entry fixed
// at its cause comes off the list and lowers BUDGET in the same pull request. Never raise it.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { allowedBy, flakyTests, navigationRetries, readUnsteady } from '../../scripts/e2e-unsteady.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BUDGET = 17; // 16 Nov 2026, seeded at 24 from 35 runs; 30 Nov, 20: the search card cases in counts-agree fixed at their cause; 19: the slide frame's offline case, fixed in WrapSlide; 17: update-note's two time-travel cases, whose navigations now wait for the page's own loads (fixtures.js); only ever lowered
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

test('every e2e runner runs the check after its tests', () => {
  const wf = fs.readFileSync(path.join(repo, '.github/workflows/smoke-e2e.yml'), 'utf8');
  assert.match(wf, /run: node scripts\/e2e-unsteady\.mjs e2e-results\.json connected-e2e\.json/);
});

test('a failed attempt leaves its screenshot and page snapshot even when the retry passed', () => {
  const wf = fs.readFileSync(path.join(repo, '.github/workflows/smoke-e2e.yml'), 'utf8');
  const step = wf.slice(wf.indexOf('- name: Upload the duration report'));
  const upload = step.slice(0, step.indexOf('- name:', 10));
  assert.match(upload, /if: always\(\)/, 'kept whether the job passed or failed');
  assert.match(upload, /test-results\/\*\*\/test-failed-\*\.png/);
  assert.match(upload, /test-results\/\*\*\/error-context\.md/);
});
