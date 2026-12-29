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

// On 25 Dec 2026 `git fetch` of one checkout stood still without a word until its job ran out of time, twice in one
// morning, the second time with git's own limit for slow downloads set. Only a limit on the step ends it. On 26 Dec both asks
// of one job stood still: the job ran out of its ten minutes, which GitHub calls cancelled, and main-rerun-once.yml only
// reruns what failed, so a tested release waited for a person. The second ask has a limit too now, and ends as a failure.
const checkouts = (yaml) => yaml.split(/^(?= *- )/m).filter((step) => /actions\/checkout@/.test(step.replace(/^ *#.*$/gm, '')))
  .map((step) => step.replace(/^ *#.*\n/gm, '').trimEnd());
const twice = ([first, again]) => {
  const asks = (step = '') => step.replace(/^ *(id|timeout-minutes|continue-on-error|if): .*\n?/gm, '').trimEnd();
  const minutes = Number(first.match(/^ +timeout-minutes: (\d+)$/m)?.[1]);
  return minutes >= 1 && minutes <= 2 && /^ +id: checkout$/m.test(first) && /^ +continue-on-error: true$/m.test(first)
    && /^ +if: steps\.checkout\.outcome != 'success'$/m.test(again ?? '') && !/continue-on-error/.test(again) && asks(first) === asks(again)
    && /^ +timeout-minutes: 3$/m.test(again);
};
test('a checkout that stands still is given up and asked for again, in every job that has one', () => {
  const dir = new URL('../../.github/workflows/', import.meta.url);
  let jobs = 0;
  for (const file of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))) {
    const steps = checkouts(readFileSync(new URL(file, dir), 'utf8'));
    for (let i = 0; i < steps.length; i += 2, jobs++) assert.ok(twice(steps.slice(i, i + 2)), `${file}:\n${steps[i]}`);
  }
  assert.ok(jobs > 15);
  assert.equal(twice(checkouts('steps:\n  - uses: actions/checkout@v7\n  - run: a\n')), false);
});
