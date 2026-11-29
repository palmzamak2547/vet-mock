// The Smoke e2e workflow is the check Vercel waits for before students get a
// fix. As one job it ran the Chromium step and then the WebKit + Firefox
// step on one runner: 18-23 min per push (median 22.4), and its step caps
// (14 + 16) plus setup exceeded the 30 min job cap, so a slow run could lose
// the report it promised to keep (STAB-14).
//
// It is now seven runners (Chromium desktop and mobile, WebKit in thirds,
// Firefox in halves) and one aggregating job that keeps the required name
// `smoke`. e2e-ci-parity.test.mjs still pins the flags of the two Playwright
// steps against test:e2e:ci.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';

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
    assert.match(jobs[id], /^    if: needs\.changes\.outputs\.app == 'true'$/m, `${id} runs only when changes ran and said app`);
  }
  // The runners and the changed specs need changes too, and wait for its app=true.
  assert.match(jobs.e2e, /^    needs: \[changes, build, changed-specs\]$/m);
  assert.match(jobs.e2e, /needs\.changes\.outputs\.app == 'true'/);
  assert.match(jobs['changed-specs'], /^    needs: \[changes, build\]$/m);
  assert.match(jobs['changed-specs'], /^    if: needs\.changes\.outputs\.app == 'true' && needs\.changes\.outputs\.specs != ''$/m);
  // A newer push still replaces a pull request's run, and never a main commit's.
  assert.match(workflow, /^  group: smoke-\$\{\{ github\.ref == 'refs\/heads\/main' && github\.sha \|\| github\.ref \}\}$/m);
  assert.match(workflow, /^  cancel-in-progress: \$\{\{ github\.ref != 'refs\/heads\/main' \}\}$/m);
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
  assert.match(jobs.smoke, /^    needs: \[changes, build, unit-clock, changed-specs, e2e\]$/m);
  // And for the clock windows and the changed specs (skipped only when no spec file changed).
  assert.match(jobs.smoke, /test "\$CLOCK" = "success"/);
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

// 27 Oct: a pull request that changes only docs/ and root markdown skips the
// runners; push and dispatch never do, because Vercel waits for smoke there.
// (A draft skips them too, through `changes` itself: see the draft tests.)
test('a docs-only pull request skips the e2e runners, and push and dispatch never do', () => {
  assert.ok(jobs.changes, 'a job with id changes');
  assert.match(jobs.changes, /github\.event_name \}\}" != pull_request \]; then app=true/);
  assert.match(jobs.changes, /git diff --quiet HEAD\^1 HEAD -- \. ':\(exclude\)docs' ':\(exclude,glob\)\*\.md'; then app=false/);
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
    project: /^\s+project: (\S+)$/m.exec(entry)?.[1],
    shard: /^\s+shard: (\S+)$/m.exec(entry)?.[1],
    connected: /^\s+connected: true$/m.test(entry),
  }));
  // One --shard over both projects cut the ordered list, every WebKit test and
  // then every Firefox one, so "half 1" was the whole of WebKit (311 of 311,
  // 13 Oct) and ran out of its cap. Each engine is sharded on its own, and a
  // shard stays near 40% of its cap (WebKit's first half was at 57%).
  const gl = entries.filter((e) => e.group === 'gl').map((e) => `${e.project} ${e.shard}`).sort();
  // 11 Nov: WebKit third 1 took 12.4 minutes (10.2 of tests) and Firefox half 1 9.9 (8.3): WebKit in
  // quarters, Firefox in thirds. 30 Nov: WebKit quarter 1 ran out of Playwright's 13 minutes (8.7-13.1
  // over twelve runs) and a Firefox third passed 9 in ten of them: WebKit in sevenths, Firefox in fifths (each
  // shard's tests summed over 14 runs' per-test durations: a WebKit sixth passed 9 on its first run, a Firefox
  // quarter in three runs).
  assert.deepEqual(gl, ['firefox-desktop 1/5', 'firefox-desktop 2/5', 'firefox-desktop 3/5', 'firefox-desktop 4/5',
    'firefox-desktop 5/5', 'webkit-mobile 1/7', 'webkit-mobile 2/7', 'webkit-mobile 3/7', 'webkit-mobile 4/7',
    'webkit-mobile 5/7', 'webkit-mobile 6/7', 'webkit-mobile 7/7']);
  // Both Chromium projects on one runner took 12.2-12.3 of 14 min in three of
  // five runs (14 Oct): one project per runner, the connected specs on one. On
  // 11 Nov chromium desktop took 12.8 minutes against Playwright's 13-minute
  // globalTimeout: each Chromium project is now in halves. 30 Nov: a chromium desktop half passed 9 of the
  // 13 minutes in three of 15 runs, and a chromium mobile half took 8.9 with no room left: both in thirds.
  const chromium = entries.filter((e) => e.group === 'chromium');
  assert.deepEqual(chromium.map((e) => `${e.project} ${e.shard}`).sort(),
    ['chromium-desktop 1/3', 'chromium-desktop 2/3', 'chromium-desktop 3/3', 'chromium-mobile 1/3',
      'chromium-mobile 2/3', 'chromium-mobile 3/3']);
  assert.equal(chromium.filter((e) => e.connected).length, 1, 'the connected bundle and specs run on one Chromium runner');
  assert.equal(entries.filter((e) => e.connected).length, 1);
  const steps = e2e.split(/\n\s*- name: /);
  const glStep = steps.find((s) => /^Run smoke e2e \(software-GL/.test(s));
  assert.match(glStep, /--project=\$\{\{ matrix\.project \}\}/);
  assert.match(glStep, /--workers=1/);
  assert.match(glStep, /--shard=\$\{\{ matrix\.shard \}\}/);
  assert.match(glStep, /if: matrix\.group == 'gl'/);
  const chromiumStep = steps.find((s) => /^Run smoke e2e \(chromium\)/.test(s));
  assert.match(chromiumStep, /if: matrix\.group == 'chromium'/);
  assert.match(chromiumStep, /--project=\$\{\{ matrix\.project \}\}/);
  assert.match(chromiumStep, /--shard=\$\{\{ matrix\.shard \}\}/);
  for (const name of [/^Build the connected bundle/, /^Keep the placeholder database host/, /^Run the connected specs/, /^The connected specs ran/]) {
    assert.match(steps.find((s) => name.test(s)), /if: matrix\.connected$/m, String(name));
  }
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

// 16 Nov 2026: the build job (the push gate) runs first and the browsers wait for it; the spec files a
// change adds or changes run on all four engines before the eleven runners. Measured 9-15 Nov: 51 of 84
// lost rounds were build-job failures or a spec the pull request changed, each found after every runner
// had started.
test('the browsers wait for the build job, and for the changed specs when a spec changed', () => {
  assert.ok(jobs.build, 'the required check build is a job of this workflow');
  assert.doesNotMatch(jobs.build, /^    needs:/m, 'build waits for nothing');
  assert.doesNotMatch(jobs.build, /^    if:/m, 'build runs on every event, a draft included');
  assert.match(jobs.e2e, /^      !cancelled\(\) && needs\.changes\.outputs\.app == 'true' && needs\.build\.result == 'success' &&$/m);
  assert.match(jobs.e2e, /^      \(needs\.changed-specs\.result == 'success' \|\| needs\.changed-specs\.result == 'skipped'\)$/m);
  assert.match(jobs['changed-specs'], /node scripts\/push-gate\.mjs --steps=specs --projects=\$\{\{ matrix\.project \}\} --base=HEAD\^1/);
  for (const p of ['chromium-desktop', 'chromium-mobile', 'webkit-mobile', 'firefox-desktop']) {
    assert.match(jobs['changed-specs'], new RegExp(`project: ${p},`), `changed specs run on ${p}`);
  }
  assert.match(jobs.changes, /^      specs: \$\{\{ steps\.diff\.outputs\.specs \}\}$/m);
});
