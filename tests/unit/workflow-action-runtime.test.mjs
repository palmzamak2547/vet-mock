import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// The build job moved into smoke-e2e.yml on 16 Nov 2026 (build.yml is gone).
const workflowPaths = [
  '../../.github/workflows/lint-questions.yml',
  '../../.github/workflows/smoke-e2e.yml',
];
const workflows = workflowPaths
  .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'))
  .join('\n');

const minimumMajor = {
  checkout: 7,
  'setup-node': 7,
  cache: 6,
  'upload-artifact': 7,
};

test('JavaScript workflow actions carry their own Node 24 runtime', () => {
  assert.doesNotMatch(workflows, /FORCE_JAVASCRIPT_ACTIONS_TO_NODE24/);

  for (const [action, minimum] of Object.entries(minimumMajor)) {
    const refs = [...workflows.matchAll(new RegExp(`actions/${action}@v(\\d+)`, 'g'))];
    assert.ok(refs.length > 0, `expected at least one actions/${action} reference`);
    for (const ref of refs) {
      assert.ok(Number(ref[1]) >= minimum, `${ref[0]} must be v${minimum} or newer`);
    }
  }
});

// GitHub does not run a workflow it cannot read, and says so only as a failed run with no jobs. A colon and
// a space inside an unquoted one-line value is how that happened on 23 Dec 2026 (nightly-screens.yml).
const unreadable = (yaml) => {
  let block = -1; // the indentation of the key whose | or > text is being skipped
  return yaml.split('\n').flatMap((line, i) => {
    const indent = line.search(/\S/);
    if (indent < 0 || (block >= 0 && indent > block)) return [];
    block = -1;
    const m = line.match(/^(\s*(?:- )?)[\w.-]+: +(.*)$/);
    if (!m) return [];
    if (/^[|>]/.test(m[2])) { block = m[1].length; return []; }
    return /^['"[{#]/.test(m[2]) || !/: /.test(m[2].replace(/ #.*$/, '')) ? [] : [`${i + 1}: ${line.trim()}`];
  });
};
test('every workflow is one GitHub can read', () => {
  const dir = new URL('../../.github/workflows/', import.meta.url);
  for (const file of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))) assert.deepEqual(unreadable(readFileSync(new URL(file, dir), 'utf8')), [], file);
  assert.equal(unreadable('jobs:\n  a:\n    run: post --issue="Screens: found"\n').length, 1);
  assert.equal(unreadable('jobs:\n  a:\n    run: |\n      echo "a: b: c"\n    name: "a: b"\n').length, 0);
});

// On 25 Dec 2026 the fetch of one checkout stood still for ten minutes, until its job ran out of time, and the
// release waited for main's second run. Git waits for ever by itself; with these two it gives up a download that
// stands still, and actions/checkout asks again.
test('a checkout that stands still is given up, in every workflow that has one', () => {
  const dir = new URL('../../.github/workflows/', import.meta.url);
  const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')])
    .filter(([, yaml]) => yaml.includes('actions/checkout@'));
  assert.ok(files.length > 5);
  for (const [file, yaml] of files) {
    const top = yaml.match(/^env:\n((?: {2}.*\n)+)/m)?.[1] ?? '';
    assert.ok(Number(top.match(/^ {2}GIT_HTTP_LOW_SPEED_LIMIT: '(\d+)'$/m)?.[1]) >= 1000, `${file}: GIT_HTTP_LOW_SPEED_LIMIT for every job`);
    const seconds = Number(top.match(/^ {2}GIT_HTTP_LOW_SPEED_TIME: '(\d+)'$/m)?.[1]);
    assert.ok(seconds >= 10 && seconds <= 60, `${file}: GIT_HTTP_LOW_SPEED_TIME for every job`);
  }
});
