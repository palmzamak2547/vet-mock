// scripts/ci-docs-only.mjs lets a docs push to main skip the browsers. The case it must never get wrong:
// a docs commit on top of a red commit. `smoke` going green there is what Vercel promotes on, so the red
// code would reach students through a typo fix.
import assert from 'node:assert/strict';
import test from 'node:test';
import { decide, gather, isDocs, isMainSite } from '../../scripts/ci-docs-only.mjs';

const live = 'a'.repeat(40);
const ahead = (...files) => ({ status: 'ahead', files: files.map((f) => (typeof f === 'string' ? { filename: f } : f)) });

test('docs on top of the live commit run no browser', () => {
  assert.equal(decide({ live, passed: true, comparison: ahead('docs/GITFLOW.md', 'AGENTS.md') }).app, false);
});

test('docs on top of an app commit that is not live run everything', () => {
  // The comparison starts at the live commit, so the red commit in between brings its files with it.
  const verdict = decide({ live, passed: true, comparison: ahead('src/App.jsx', 'docs/GITFLOW.md') });
  assert.equal(verdict.app, true);
  assert.match(verdict.reason, /src\/App\.jsx/);
});

test('anything unclear runs everything', () => {
  const docs = ahead('docs/a.md');
  assert.equal(decide({ live: null }).app, true, 'no deployment found');
  assert.equal(decide({ live, passed: false, comparison: docs }).app, true, 'the live commit was not green itself');
  assert.equal(decide({ live, passed: true, comparison: { ...docs, status: 'diverged' } }).app, true, 'another history');
  assert.equal(decide({ live, passed: true, comparison: { ...docs, status: 'behind' } }).app, true, 'a rollback is live');
  assert.equal(decide({ live, passed: true, comparison: null }).app, true);
  const many = ahead(...Array.from({ length: 300 }, (_, i) => `docs/${i}.md`));
  assert.equal(decide({ live, passed: true, comparison: many }).app, true, 'GitHub cuts the list at 300 files');
  const moved = ahead({ filename: 'docs/App.jsx', previous_filename: 'src/App.jsx' });
  assert.equal(decide({ live, passed: true, comparison: moved }).app, true, 'a file that left the app');
});

test('docs are docs/ and markdown at the root, as the pull request rule in smoke-e2e.yml says', () => {
  for (const f of ['docs/a.md', 'docs/img/x.png', 'README.md']) assert.ok(isDocs(f), f);
  for (const f of ['src/a.md', 'public/docs/a.html', 'package.json', 'docs.config.js', 'research/README.md']) assert.ok(!isDocs(f), f);
});

test('only a deployment of the main site that went live counts, and only a commit green by itself', () => {
  assert.ok(isMainSite('Production – vetmock'));
  for (const e of ['Production – vetmock-vca', 'Production – vetmock-ai', 'Preview – vetmock', '', undefined]) assert.ok(!isMainSite(e), String(e));
  const calls = {
    'deployments?per_page=40': [
      { id: 3, environment: 'Production – vetmock', sha: 'c'.repeat(40) }, // held: its checks are red
      { id: 2, environment: 'Production – vetmock-vca', sha: 'b'.repeat(40) },
      { id: 1, environment: 'Production – vetmock', sha: live },
    ],
    'deployments/3/statuses?per_page=1': [{ state: 'in_progress' }],
    'deployments/1/statuses?per_page=1': [{ state: 'success' }],
    [`commits/${live}/check-runs?check_name=build&filter=latest`]: { check_runs: [{ conclusion: 'success' }] },
    [`commits/${live}/check-runs?check_name=smoke&filter=latest`]: { check_runs: [{ conclusion: 'success' }] },
    [`compare/${live}...head`]: ahead('docs/a.md'),
  };
  const get = (url) => { assert.ok(url in calls, `unexpected request ${url}`); return calls[url]; };
  assert.equal(gather({ head: 'head', get }).live, live);
  assert.equal(decide(gather({ head: 'head', get })).app, false);
  calls[`commits/${live}/check-runs?check_name=smoke&filter=latest`].check_runs = [];
  assert.equal(decide(gather({ head: 'head', get })).app, true, 'no smoke result is not a green one');
});
