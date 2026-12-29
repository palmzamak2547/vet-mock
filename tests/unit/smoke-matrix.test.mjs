// The Smoke e2e workflow is the check Vercel waits for before students get a
// fix. As one job it ran the Chromium step and then the WebKit + Firefox
// step on one runner: 18-23 min per push (median 22.4), and its step caps
// (14 + 16) plus setup exceeded the 30 min job cap, so a slow run could lose
// the report it promised to keep (STAB-14).
//
// It is now one job that builds the app, a matrix of runners that test that build
// (each engine's spec files packed by measured time, scripts/e2e-shards.mjs) and one
// aggregating job that keeps the required name `smoke`. e2e-ci-parity.test.mjs still
// pins the flags of the two Playwright steps against test:e2e:ci.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { CONNECTED_RUNNERS, ENGINES, matrixCounts } from '../../scripts/e2e-shards.mjs';

const workflow = readFileSync(new URL('../../.github/workflows/smoke-e2e.yml', import.meta.url), 'utf8')
  .replace(/\r\n/g, '\n');

// Top-level jobs: two-space indent under `jobs:`.
const jobs = Object.fromEntries(
  workflow.split(/\njobs:\n/)[1].split(/\n(?=  [\w-]+:\n)/).map((block) => {
    // A block may open with the comment that explains its job.
    const id = /^ {2}([\w-]+):$/m.exec(block)?.[1] ?? '(comment)';
    return [id, block];
  }),
);

// The job's name is an expression since 9 Nov 2026: `smoke` on every push to main, dispatch and
// pull request that is not a draft, and another name on a draft (see the draft tests below).
const SMOKE_NAME = /^    name: \$\{\{ github\.event\.pull_request\.draft && '([^']+)' \|\| 'smoke' \}\}$/m;

test('the workflow keeps its name and a job called smoke', () => {
  assert.match(workflow, /^name: Smoke e2e$/m);
  assert.ok(jobs.smoke, 'a job with id smoke');
  assert.match(jobs.smoke, SMOKE_NAME);
});

// 23 Dec 2026, #463: opened as a draft and marked ready in the same second. GitHub started the draft's run last,
// and it cancelled the full run of the ready pull request, which then had nothing left to turn `smoke` green.
test('a draft\'s run cannot cancel the full run of the same pull request', () => {
  const group = /^concurrency:\n  group: (.+)$/m.exec(workflow)?.[1] ?? '';
  assert.match(group, /\$\{\{ github\.event\.pull_request\.draft && '-draft' \|\| '' \}\}$/);
});

// 9 Nov 2026: a draft runs Build only, and marking it ready runs this workflow once.
test('a draft pull request runs no e2e and no PostgreSQL job, and marking it ready runs both', () => {
  const triggers = workflow.split(/\njobs:\n/)[0];
  assert.match(triggers, /^  pull_request:\n    branches: \[main\]\n(?:    #.*\n)*    types: \[opened, synchronize, reopened, ready_for_review\]$/m,
    'GitHub\'s three default types plus ready_for_review');
  assert.match(triggers, /^  push:\n    branches: \[main\]$/m, 'a push to main is untouched');
  // Skipping `changes` skips every job that needs it: the runners and the PostgreSQL job.
  assert.match(jobs.changes, /^    if: \$\{\{ !github\.event\.pull_request\.draft \}\}$/m);
  for (const id of ['annotation-db', 'unit-clock']) {
    assert.match(jobs[id], /^    needs: changes$/m, `${id} needs changes`);
    assert.match(jobs[id], /^    if: needs\.changes\.outputs\.app == 'true' && needs\.changes\.outputs\.reuse != 'tested'$/m, `${id} runs only when changes ran and said app`);
  }
  // The runners and the changed specs need changes too, and wait for its app=true.
  assert.match(jobs.e2e, /^    needs: \[changes, bundle, changed-specs\]$/m);
  assert.match(jobs.e2e, /needs\.changes\.outputs\.app == 'true'/);
  assert.match(jobs['changed-specs'], /^    needs: \[changes, bundle\]$/m);
  assert.match(jobs['changed-specs'], /^    if: needs\.changes\.outputs\.app == 'true' && needs\.changes\.outputs\.reuse != 'tested' && needs\.changes\.outputs\.specs != ''$/m);
  // A newer push still replaces a pull request's run, and never a main commit's.
  assert.match(workflow, /^  group: smoke-.*github\.event_name != 'workflow_dispatch' && github\.ref == 'refs\/heads\/main' && github\.sha \|\| github\.ref \}\}/m);
  assert.match(workflow, /^  cancel-in-progress: \$\{\{ github\.ref != 'refs\/heads\/main' \|\| github\.event_name == 'workflow_dispatch' \}\}$/m);
});

// A skipped job passes a required check. Had a draft's `smoke` passed (or skipped) under its own
// name, marking the draft ready and merging at once could merge on that stale result before the
// ready run created its own; with no result named `smoke`, the ruleset waits for that run.
test('a draft never carries a result named smoke, and nothing else is ever renamed', () => {
  const draftName = SMOKE_NAME.exec(jobs.smoke)[1];
  assert.notEqual(draftName, 'smoke');
  assert.ok(!['build', 'Annotation PostgreSQL', 'VCA', 'Research R parity'].includes(draftName), 'not another required check either');
  // It runs on a draft (so its name is evaluated) and only says so; the gate step is a non-draft's.
  const steps = jobs.smoke.split(/\n\s*- name: /);
  assert.match(steps.find((s) => /^A draft runs no e2e/.test(s)), /^        if: github\.event\.pull_request\.draft$/m);
  assert.match(steps.find((s) => /^Every e2e runner passed/.test(s)), /^        if: \$\{\{ !github\.event\.pull_request\.draft \}\}$/m);
});

test('Annotation PostgreSQL lives here, under its required name, and nowhere else', () => {
  assert.match(jobs['annotation-db'], /^    name: Annotation PostgreSQL$/m);
  for (const harness of ['test-annotation-db', 'test-user-data-db', 'test-chula-wall-db', 'test-library-held-db']) {
    assert.match(jobs['annotation-db'], new RegExp(`run: node scripts/${harness}\\.mjs --backend=postgres`));
  }
  // build.yml is gone (16 Nov 2026: its job is the first job here), so it cannot report twice.
  assert.ok(!existsSync(new URL('../../.github/workflows/build.yml', import.meta.url)));
  assert.equal((workflow.match(/name: Annotation PostgreSQL$/gm) || []).length, 1);
});

test('smoke waits for every e2e runner and passes only when all of them passed', () => {
  assert.match(jobs.smoke, /^    needs: \[changes, build, unit, bundle, annotation-db, unit-clock, changed-specs, e2e, first-look\]$/m);
  // The runners no longer wait for `build` (23 Dec 2026), so smoke itself refuses a red one.
  assert.match(jobs.smoke, /BUILD: \$\{\{ needs\.build\.result \}\}/);
  assert.match(jobs.smoke, /test "\$BUILD" = "success"\n(?:\s+#.*\n)?\s+test "\$UNIT" = "success"\n\s+if \[ "\$APP" = "false" \]/, 'on a docs-only change too');
  // And for the clock windows and the changed specs (skipped only when no spec file changed).
  assert.match(jobs.smoke, /test "\$CLOCK" = "success"/);
  // A draft's run may finish after the ready one and leave a skipped `Annotation PostgreSQL` as the newest.
  assert.match(jobs.smoke, /DATABASE: \$\{\{ needs\.annotation-db\.result \}\}/);
  assert.match(jobs.smoke, /test "\$DATABASE" = "success"/);
  assert.match(jobs.smoke, /test "\$CHANGED" = "success" \|\| test "\$CHANGED" = "skipped"/);
  // Without always(), a failed runner would SKIP smoke, and a skipped job
  // satisfies a required check.
  assert.match(jobs.smoke, /^    if: always\(\)$/m);
  assert.match(jobs.smoke, /RESULT: \$\{\{ needs\.e2e\.result \}\}/);
  assert.match(jobs.smoke, /test "\$CHANGES" = "success"/);
  assert.match(jobs.smoke, /test "\$RESULT" = "success"/);
});

// 30 Nov 2026: always() also ignores the cancel a newer push sends (cancel-in-progress). On run
// 46319398261 the unit and PostgreSQL jobs stopped at once and all sixteen runners ran on, while the
// newer run waited for them to finish.
test('a newer push stops the e2e runners: their job runs on !cancelled(), never always()', () => {
  const condition = /^    if: >-\n((?: {6}.*\n)+)/m.exec(jobs.e2e)?.[1] ?? '';
  assert.match(condition, /!cancelled\(\)/);
  assert.doesNotMatch(condition, /always\(\)/);
});

// 27 Oct: a pull request that changes only docs/ and root markdown skips the runners. 23 Dec 2026: so does
// a push to main, when everything since the live commit is docs (scripts/ci-docs-only.mjs decides, and
// ci-docs-only.test.mjs drives it). A dispatch never does.
// (A draft skips them too, through `changes` itself: see the draft tests.)
test('a docs-only change skips the e2e runners: a pull request by its diff, a push to main by the live commit', () => {
  assert.ok(jobs.changes, 'a job with id changes');
  assert.match(jobs.changes, /elif \[ "\$\{\{ github\.event_name \}\}" != pull_request \]; then app=true/);
  assert.match(jobs.changes, /git diff --quiet HEAD\^1 HEAD -- \. ':\(exclude\)docs' ':\(exclude,glob\)\*\.md'; then app=false/);
  assert.match(jobs.changes, /event_name \}\}" = push \]; then\n\s+app=\$\(node scripts\/ci-docs-only\.mjs "\$GITHUB_SHA" \| sed -n 's\/\^app=\/\/p'\)\n\s+\[ "\$app" = false \] \|\| app=true/,
    'anything but a plain "false" from the script runs everything');
  assert.match(jobs.e2e, /needs\.changes\.outputs\.app == 'true'/);
  // The skip is only ever for app=false: a changes job that failed fails smoke.
  assert.match(jobs.smoke, /if \[ "\$APP" = "false" \]; then exit 0; fi/);
});

test('every engine runs on runners of its own, the software-GL ones on one worker', () => {
  const e2e = jobs.e2e;
  assert.ok(e2e, 'a matrix job with id e2e');
  assert.match(e2e, /fail-fast: false/);
  const entries = e2e.split(/\n\s+- label: /).slice(1).map((entry) => ({
    group: /^\s+group: (\S+)$/m.exec(entry)?.[1],
    engine: /^\s+engine: (\S+)$/m.exec(entry)?.[1],
    project: /^\s+project: (\S+)$/m.exec(entry)?.[1],
    shard: /^\s+shard: (\S+)$/m.exec(entry)?.[1],
    connected: /^\s+connected: (\S+)$/m.exec(entry)?.[1],
  }));
  // Every engine's parts are all there: 1/n to n/n, once each. A part that no runner takes is a list of
  // spec files that nothing runs, and the run would still be green.
  const counts = {};
  for (const e of entries) (counts[e.engine] ||= []).push(e.shard);
  assert.deepEqual(Object.keys(counts).sort(), Object.keys(ENGINES).sort());
  for (const [engine, shards] of Object.entries(counts)) {
    assert.deepEqual(shards, shards.map((_, i) => `${i + 1}/${shards.length}`), `${engine} runs each of its parts once`);
  }
  assert.deepEqual(matrixCounts(workflow), Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v.length])));
  // The counts and the reasons for them, so that a change of either is a decision. WebKit in sevenths and
  // Firefox in fifths since 30 Nov 2026 (a part passed 9 of Playwright's 13 minutes in some runs);
  // Chromium's two projects in fifths together since 23 Dec 2026, when the parts became equal in minutes.
  assert.deepEqual(matrixCounts(workflow), { chromium: 5, webkit: 7, firefox: 5 });
  for (const e of entries) {
    assert.equal(e.group, e.engine === 'chromium' ? 'chromium' : 'gl');
    if (e.group === 'gl') assert.deepEqual([e.project], ENGINES[e.engine]);
  }
  const connected = entries.filter((e) => e.connected);
  assert.deepEqual(connected.map((e) => [e.engine, e.shard, e.connected]),
    Array.from({ length: CONNECTED_RUNNERS }, (_, i) => ['chromium', `${i + 1}/5`, `${i + 1}/${CONNECTED_RUNNERS}`]),
    'the connected specs run in equal parts, once each, on the Chromium runners the packer leaves room on');
  const steps = e2e.split(/\n\s*- name: /);
  const packed = /set -eu\n\s+specs=\$\(node scripts\/e2e-shards\.mjs --engine=\$\{\{ matrix\.engine \}\} --shard=\$\{\{ matrix\.shard \}\}\)\n\s+xvfb-run --auto-servernum npx playwright test .* \$specs$/m;
  const glStep = steps.find((s) => /^Run smoke e2e \(software-GL/.test(s));
  assert.match(glStep, /--project=\$\{\{ matrix\.project \}\}/);
  assert.match(glStep, /--workers=1/);
  assert.match(glStep, packed);
  assert.match(glStep, /if: matrix\.group == 'gl'/);
  const chromiumStep = steps.find((s) => /^Run smoke e2e \(chromium\)/.test(s));
  assert.match(chromiumStep, /if: matrix\.group == 'chromium'/);
  assert.match(chromiumStep, packed);
  for (const p of ENGINES.chromium) assert.ok(chromiumStep.includes(`--project=${p} `), p);
  for (const name of [/^Fetch the connected bundle/, /^Keep the placeholder database host/, /^Run the connected specs/, /^The connected specs ran/]) {
    assert.match(steps.find((s) => name.test(s)), /if: matrix\.connected$/m, String(name));
  }
  assert.match(steps.find((s) => /^Run the connected specs/.test(s)), /--shard=\$\{\{ matrix\.connected \}\} /);
});

// 23 Dec 2026: 18 runners built the app 19 times a run. One job builds it now, and everything that judges a
// bundle (the budgets, the contrast audits, the changed specs, the runners) judges that one.
test('the app is built once a run, and every job that tests it fetches that build', () => {
  const builds = Object.entries(jobs).filter(([, block]) => /run: npm run build$|--steps=\S*\bbuild\b|vite build/m.test(block)).map(([id]) => id);
  assert.deepEqual(builds, ['bundle']);
  assert.doesNotMatch(jobs.bundle, /^    (needs|if):/m, 'it starts at once, on a draft too: `build` waits for its result');
  for (const id of ['build', 'changed-specs', 'e2e']) {
    assert.match(jobs[id], /GH_TOKEN: \$\{\{ github\.token \}\}\n\s+run: node scripts\/ci-bundle\.mjs fetch bundle-plain dist$/m, id);
    assert.match(jobs[id], /^    permissions:\n      contents: read\n      actions: read$/m, `${id} may read this run's artifacts`);
  }
  // `build` is a required check and a skipped job passes one, so it never gets a need that could skip it.
  assert.doesNotMatch(jobs.build, /^    needs:/m);
  assert.match(jobs.e2e, /fetch bundle-connected dist-connected$/m);
  // A rerun of failed jobs days later still finds the bundle: main-rerun-once.yml reruns within minutes.
  assert.ok(Number(/retention-days: (\d+)/.exec(jobs.bundle)[1]) >= 2);
});

test('a runner whose browser step hits its cap still has time to upload the report', () => {
  const e2e = jobs.e2e;
  const jobCap = Number(/^    timeout-minutes: (\d+)$/m.exec(e2e)[1]);
  const stepCaps = [...e2e.matchAll(/^        timeout-minutes: (\d+)$/gm)].map((m) => Number(m[1]));
  assert.ok(stepCaps.length >= 2, 'each browser step has its own cap');
  const SETUP = 2; // checkout, npm ci, browsers, build: 2.0 min in run 35761306637
  assert.ok(jobCap >= SETUP + Math.max(...stepCaps) + 3, `job cap ${jobCap} < setup + ${Math.max(...stepCaps)} + 3`);
  // Every runner uploads into one run: the artifact names must differ.
  assert.match(e2e, /name: playwright-report-\$\{\{ matrix\.report \}\}/);
  const reports = [...e2e.matchAll(/^\s+report: (\S+)$/gm)].map((m) => m[1]);
  assert.equal(new Set(reports).size, reports.length);
});

// 11 Nov 2026: a runner added or removed must show in the workflow header's list, which carries
// the minutes measured when the matrix last changed, and the required aggregate must wait for every
// job that runs e2e: a job outside smoke's needs could fail without turning smoke red.
test('the runner list in the header, the matrix and smoke\'s needs agree', () => {
  const labels = jobs.e2e.split(/\n\s+- label: /).slice(1).map((entry) => entry.split('\n')[0].trim());
  assert.equal(new Set(labels).size, labels.length, 'labels are unique');
  const header = workflow.split(/\nname: Smoke e2e\n/)[0];
  const listed = /^# Runners: ([\s\S]*?)\.\n/m.exec(header)?.[1].replace(/\n# /g, ' ').split('; ').map((l) => l.trim());
  assert.deepEqual(listed?.slice().sort(), labels.slice().sort(), 'the header lists exactly the matrix runners');
  // 30 Nov 2026: docs/GITFLOW.md still said 11 runners after the matrix grew.
  const gitflow = readFileSync(new URL('../../docs/GITFLOW.md', import.meta.url), 'utf8');
  assert.match(gitflow, new RegExp(`Smoke e2e \\(${labels.length} runners\\)`), 'docs/GITFLOW.md counts the runners');
  assert.match(header.replace(/\n# /g, ' '), /split a job when its tests pass 9 of the 13 minutes/);
  const needs = /^    needs: \[([^\]]*)\]$/m.exec(jobs.smoke)[1].split(',').map((n) => n.trim());
  const runsE2e = Object.entries(jobs).filter(([, block]) => /npx playwright test/.test(block)).map(([id]) => id);
  assert.ok(runsE2e.length >= 1);
  for (const id of runsE2e) assert.ok(needs.includes(id), `smoke needs ${id}`);
  // The aggregate passes only when the whole matrix passed: a failed or skipped leg fails it.
  assert.match(jobs.smoke, /test "\$RESULT" = "success"/);
});

// 16 Nov 2026: the spec files a change adds or changes run on all four engines before the runners. Measured
// 9-15 Nov: 51 of 84 lost rounds were build-job failures or a spec the pull request changed, each found
// after every runner had started. The browsers waited for the build job too until 23 Dec 2026: that cost
// every green run 5 to 7 minutes (its unit suite), more than the red ones saved. They wait for the bundle.
// 26 Dec 2026: the unit suite was 4:21 of `build`, which was all main still waited for.
test('the unit suite runs whole, in parts beside the build, and smoke reads it before anything else', () => {
  assert.doesNotMatch(jobs.unit, /^    (needs|if):/m, 'it waits for nothing and runs on every event, a draft included');
  const parts = jobs.unit.match(/^        part: \[([\d, ]+)\]$/m)[1].split(',').map(Number);
  assert.deepEqual(parts, parts.map((_, i) => i + 1));
  assert.ok(jobs.unit.includes(`--steps=unit --shard=\${{ matrix.part }}/${parts.length} `), 'every part of as many as there are runners');
  assert.match(jobs.unit, /^      fail-fast: false$/m);
  const smoke = jobs.smoke;
  assert.ok(smoke.indexOf('test "$UNIT" = "success"') > 0);
  assert.ok(smoke.indexOf('test "$UNIT" = "success"') < smoke.indexOf('exit 0; fi'), 'documents only, or a tree already tested, still needs it');
});

test('the browsers wait for the bundle, and for the changed specs when a spec changed', () => {
  assert.ok(jobs.build, 'the required check build is a job of this workflow');
  assert.doesNotMatch(jobs.build, /^    needs:/m, 'build waits for nothing');
  assert.doesNotMatch(jobs.build, /^    if:/m, 'build runs on every event, a draft included');
  assert.match(jobs.e2e, /^      !cancelled\(\) && needs\.changes\.outputs\.app == 'true' && needs\.changes\.outputs\.reuse != 'tested' && needs\.bundle\.result == 'success' &&$/m);
  assert.match(jobs.e2e, /^      \(needs\.changed-specs\.result == 'success' \|\| needs\.changed-specs\.result == 'skipped'\)$/m);
  assert.match(jobs['changed-specs'], /node scripts\/push-gate\.mjs --steps=specs --projects=\$\{\{ matrix\.project \}\} --base=HEAD\^1/);
  for (const p of ['chromium-desktop', 'chromium-mobile', 'webkit-mobile', 'firefox-desktop']) {
    assert.match(jobs['changed-specs'], new RegExp(`project: ${p},`), `changed specs run on ${p}`);
  }
  assert.match(jobs.changes, /^      specs: \$\{\{ steps\.diff\.outputs\.specs \}\}$/m);
});

// 23 Dec 2026: a merge that touched package-lock.json had seven update pull requests rebased at once. Their runs
// took all twenty runners, and main's run, which the deployment waits for, started its first job 5 minutes late
// and stood in the queue for 17.
test('an update pull request leaves runners for the run a deployment waits for', () => {
  const cap = /^      max-parallel: \$\{\{ github\.event\.pull_request\.user\.login == 'dependabot\[bot\]' && (\d+) \|\| github\.event_name == 'workflow_dispatch' && 6 \|\| (\d+) \}\}$/m.exec(jobs.e2e);
  assert.ok(cap, 'the e2e matrix is capped for Dependabot');
  assert.ok(Number(cap[1]) <= 4, 'a few browsers at a time');
  assert.ok(Number(cap[2]) >= Object.values(matrixCounts(workflow)).reduce((a, b) => a + b, 0), 'every other run keeps all its browsers side by side');
});

// 26 Dec 2026: main ran every browser again on files its pull request had just tested, and students waited 14.5
// minutes for each fix. Such a push takes `build` and the first look now, and the whole suite runs behind it.
test('main goes live on the first look only when a green pull request run tested the same files', () => {
  // `tested` comes from one place: an unexpired record of this very tree, from a run on this repository.
  assert.match(jobs.changes, /artifacts\?name=e2e-tested-tree-\$tree/);
  assert.match(jobs.changes, /select\(\(\.expired \| not\) and \.workflow_run\.head_repository_id == \.workflow_run\.repository_id\)/);
  assert.match(jobs.changes, /case "\$hits" in 0\) reuse=untested ;; \[1-5\]\) reuse=tested ;; \*\) reuse=lookup-failed ;; esac/,
    'a lookup that failed runs everything first');
  assert.equal((workflow.match(/reuse=tested/g) || []).length, 1);
  assert.match(jobs.changes, /reuse=not-a-push\n\s+if \[ "\$\{\{ github\.event_name \}\}" = push \]/, 'a pull request and a dispatch never reuse');
  // The record is written by a run whose whole matrix passed, after `smoke` itself did.
  assert.match(jobs.smoke, /if: success\(\) && github\.event_name == 'pull_request' && needs\.e2e\.result == 'success'\n[\s\S]*name: e2e-tested-tree-\$\{\{ needs\.changes\.outputs\.tree \}\}/);
  // The first look opens this commit's own bundle, on a phone, in Chromium and in Safari's engine.
  assert.match(jobs['first-look'], /^    if: needs\.changes\.outputs\.app == 'true' && needs\.changes\.outputs\.reuse == 'tested'$/m);
  assert.match(jobs['first-look'], /ci-bundle\.mjs fetch bundle-plain dist$/m);
  assert.deepEqual([...jobs['first-look'].matchAll(/project: ([\w-]+),/g)].map((m) => m[1]), ['chromium-mobile', 'webkit-mobile']);
  // `smoke` runs with `bash -e`: a first look that failed, or was skipped, stops here.
  const gate = jobs.smoke.slice(jobs.smoke.indexOf('test "$BUILD"'));
  assert.match(gate, /if \[ "\$REUSE" = "tested" \]; then test "\$FIRST" = "success"; exit 0; fi\n[\s\S]*test "\$RESULT" = "success"/);
});

test('the whole suite runs behind such a deployment, and a red one is reported', () => {
  const after = readFileSync(new URL('../../.github/workflows/after-deploy.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  // Vercel records no deployment of VCA and AI: the run for vetmock.com reads them too, or nobody does.
  assert.match(after, /live-check\.mjs --site=vetmock,vca,ai "--sha=\$SHA,\$newest"/);
  const job = after.slice(after.indexOf('\n  whole-suite:'));
  assert.match(job, /deployment_status\.state == 'success'/);
  assert.match(job, /endsWith\(github\.event\.deployment\.environment, 'vetmock'\)/, 'not for a sister site');
  assert.ok(job.includes(`check_name=${jobs['first-look'].match(/name: (first look) \(/)[1].replace(' ', '%20')}%20(webkit-mobile)`), 'it asks for the check by its name');
  assert.match(job, /gh workflow run smoke-e2e\.yml --repo "\$GITHUB_REPOSITORY" --ref main$/m);
  assert.match(job, /^      actions: write$/m);
  // It never stands in the way of the run a deployment waits for: a group of its own, six runners at a time.
  assert.match(workflow, /^  group: smoke-\$\{\{ github\.event_name == 'workflow_dispatch' && 'behind-' \|\| '' \}\}/m);
  const rerun = readFileSync(new URL('../../.github/workflows/main-rerun-once.yml', import.meta.url), 'utf8');
  assert.equal((rerun.match(/contains\(fromJSON\('\["push", "workflow_dispatch"\]'\), github\.event\.workflow_run\.event\)/g) || []).length, 3, 'rerun, report and close all take it');
});
