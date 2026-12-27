// A browser suite that no runner starts goes stale without anyone seeing it. VCA's 88 and Research's 56 tests were like
// that until 27 Dec 2026, and Research's had two that failed on main. Every site that has a Playwright suite is run by a
// workflow, and the check that a pull request must pass waits for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const workflows = readdirSync(new URL('.github/workflows/', root)).filter((f) => f.endsWith('.yml'))
  .map((f) => ({ file: f, text: readFileSync(new URL(`.github/workflows/${f}`, root), 'utf8') }));
const sites = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'node_modules' && existsSync(new URL(`${d.name}/playwright.config.js`, root)))
  .map((d) => d.name);

/** The jobs of a workflow, each as { id, body }. */
function jobs(text) {
  const parts = text.slice(text.search(/^jobs:$/m)).split(/^ {2}(?=[a-z][\w-]*:$)/m).slice(1);
  return parts.map((p) => ({ id: p.slice(0, p.indexOf(':')), body: p }));
}

test('there are sites with a browser suite to look at', () => {
  assert.deepEqual(sites.filter((s) => ['vca', 'research'].includes(s)).sort(), ['research', 'vca']);
});

for (const site of sites) {
  test(`${site}: its browser suite runs on every pull request that touches it, and a required check waits for it`, () => {
    const held = workflows.flatMap(({ file, text }) => jobs(text)
      .filter((j) => new RegExp(`working-directory: ${site}$`, 'm').test(j.body) && /npx playwright test/.test(j.body))
      .map((j) => ({ file, text, id: j.id, body: j.body })));
    assert.equal(held.length, 1, `one job runs ${site}'s suite`);
    const [{ text, id, body }] = held;
    assert.match(body, /--fail-on-flaky-tests/, 'a test that passes only on its retry is a fault');
    const list = body.match(/^ {8}project: \[([\w, -]+)\]$/m)?.[1].split(',').map((x) => x.trim());
    const named = list || [...body.matchAll(/^ {10}- \{ project: ([\w-]+)/gm)].map((m) => m[1]);
    const config = readFileSync(new URL(`${site}/playwright.config.js`, root), 'utf8');
    const projects = [...config.slice(config.indexOf('projects:')).matchAll(/name: '([\w-]+)'/g)].map((m) => m[1]);
    assert.deepEqual([...named].sort(), [...projects].sort(), 'every project of the suite has a runner');
    const waits = jobs(text).filter((j) => /if: always\(\)/.test(j.body) && new RegExp(`needs: \\[[^\\]]*\\b${id}\\b`).test(j.body));
    assert.equal(waits.length, 1, 'the check that gates the pull request reads its result');
  });
}
