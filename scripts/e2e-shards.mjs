#!/usr/bin/env node
// Which spec files an e2e runner of smoke-e2e.yml runs, packed by measured time.
//
//   node scripts/e2e-shards.mjs --engine=webkit --shard=3/7    the runner's spec files, on one line
//   node scripts/e2e-shards.mjs --plan                         every runner of the matrix with its minutes
//   node scripts/e2e-shards.mjs --record [--runs=5]            measure again from main's last green runs
//
// Playwright's own --shard cuts the test list into equal counts, not equal minutes. On 21 and 22 Dec 2026
// WebKit's sevenths took 5.1 to 9.5 minutes of tests in one run, and the whole gate waits for the slowest.
// Here each file has a weight (tests/e2e/shard-seconds.json: the median seconds of its tests on main) and
// goes to the runner with the least so far, longest file first. The list of files is read from the folder,
// not from the weights: a spec nobody has measured gets the median weight and runs like any other, so
// every spec file is on exactly one runner of each engine (tests/unit/e2e-shards.test.mjs).
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEIGHTS = path.join(ROOT, 'tests', 'e2e', 'shard-seconds.json');
/** Seconds each spec took on CI, per engine. */
export const readWeights = () => JSON.parse(fs.readFileSync(WEIGHTS, 'utf8'));
const WORKFLOW = path.join(ROOT, '.github', 'workflows', 'smoke-e2e.yml');

/** The Playwright projects each engine's runners run, side by side on one runner. */
export const ENGINES = {
  chromium: ['chromium-desktop', 'chromium-mobile'],
  webkit: ['webkit-mobile'],
  firefox: ['firefox-desktop'],
};

/** Test-seconds of the connected specs, and how many of the first Chromium runners share them. One runner had them all
 *  until 27 Dec 2026: 304 s on two workers in the median of 26 Dec, 333 s a day later, and with 194 tests past the step's
 *  six minutes (168 were done in 370 s, which makes about 850 test-seconds for all). */
export const CONNECTED_SECONDS = 850;
export const CONNECTED_RUNNERS = 2;

/**
 * Whether the default e2e run holds this spec file: playwright.config.js leaves the scratch specs and the two
 * sweeps out. The shards, the push gate and CI's `changed specs` job all ask here (a change to the defect
 * sweep alone failed that job on 23 Dec 2026 with "No tests found").
 */
export const inDefaultRun = (name) => name.endsWith('.spec.js') && !name.startsWith('zz-') && !['route-sweep.spec.js', 'defect-sweep.spec.js'].includes(name);

/** The spec files of the default e2e run: what playwright.config.js finds without a sweep switched on. */
export function specFiles(dir = path.join(ROOT, 'tests', 'e2e')) {
  return fs.readdirSync(dir)
    .filter(inDefaultRun)
    .sort();
}

const median = (values) => {
  const v = [...values].sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : 1;
};

/** What a spec file costs on its slowest engine, as a runner feels it: Chromium's projects run two files at a time. */
export function specSeconds(weights = readWeights()) {
  const part = (p) => (ENGINES.chromium.includes(p) ? 0.5 : 1);
  return (file) => ({
    measured: Object.values(weights).some((w) => file in w),
    seconds: Math.max(...Object.entries(weights).map(([p, w]) => part(p) * (w[file] ?? median(Object.values(w))))),
  });
}

/** Longest file first, each to the runner with the least so far. Same input, same answer, on every runner. */
export function packShards({ engine, count, files, weights, reserve = engine === 'chromium' ? CONNECTED_SECONDS / CONNECTED_RUNNERS : 0 }) {
  const projects = ENGINES[engine];
  if (!projects) throw new Error(`unknown engine ${engine} (${Object.keys(ENGINES).join(', ')})`);
  const weigh = (file) => projects.reduce((sum, p) => {
    const known = weights[p] || {};
    return sum + (known[file] ?? median(Object.values(known)));
  }, 0);
  const shards = Array.from({ length: count }, (_, i) => ({ files: [], seconds: i < CONNECTED_RUNNERS ? reserve : 0 }));
  const order = files.map((file) => ({ file, seconds: weigh(file) }))
    .sort((a, b) => b.seconds - a.seconds || a.file.localeCompare(b.file));
  for (const { file, seconds } of order) {
    const least = shards.reduce((best, s) => (s.seconds < best.seconds ? s : best));
    least.files.push(file);
    least.seconds += seconds;
  }
  for (const s of shards) s.files.sort();
  return shards;
}

/** The runners the workflow declares: { webkit: 7, ... } from its `engine:` and `shard:` lines. */
export function matrixCounts(workflow = fs.readFileSync(WORKFLOW, 'utf8')) {
  const counts = {};
  for (const m of workflow.matchAll(/^\s+engine: (\w+)\n\s+shard: (\d+)\/(\d+)$/gm)) counts[m[1]] = Number(m[3]);
  return counts;
}

/** Seconds per spec file and project from the list reporter's lines of a job log. */
export function secondsFromLog(log) {
  const out = {};
  // A skipped test ("-", no time) still names its file: a file an engine skips whole weighs nothing there.
  const line = / (?:✓|✘|ok|x|-) +\d+ \[([\w-]+)\] › (?:tests\/e2e\/)?([\w.-]+\.spec\.js):\d+:\d+ › .*?(?:\((\d+(?:\.\d+)?)(ms|s|m)\))?\s*$/;
  for (const raw of log.split('\n')) {
    // eslint-disable-next-line no-control-regex
    const m = line.exec(raw.replace(/\x1b\[[0-9;]*m/g, ''));
    if (!m) continue;
    const seconds = m[3] ? Number(m[3]) * { ms: 0.001, s: 1, m: 60 }[m[4]] : 0;
    out[m[1]] ??= {};
    out[m[1]][m[2]] = (out[m[1]][m[2]] || 0) + seconds;
  }
  return out;
}

async function record(runs) {
  const run = promisify(execFile);
  const gh = async (...args) => (await run('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 })).stdout;
  const repo = process.env.GITHUB_REPOSITORY || 'palmzamak2547/vet-mock';
  const ids = JSON.parse(await gh(`repos/${repo}/actions/workflows/smoke-e2e.yml/runs?branch=main&event=push&status=success&per_page=30`))
    .workflow_runs.map((r) => r.id);
  const perRun = [];
  for (const id of ids) {
    if (perRun.length === runs) break;
    const jobs = JSON.parse(await gh(`repos/${repo}/actions/runs/${id}/jobs?per_page=100`)).jobs
      .filter((j) => j.name.startsWith('e2e (') && j.conclusion === 'success');
    if (!jobs.length) continue; // a docs-only push ran no browser
    const sum = {};
    const logs = await Promise.all(jobs.map((job) => gh(`repos/${repo}/actions/jobs/${job.id}/logs`)));
    for (const log of logs) {
      for (const [project, files] of Object.entries(secondsFromLog(log))) {
        sum[project] ??= {};
        for (const [file, s] of Object.entries(files)) sum[project][file] = (sum[project][file] || 0) + s;
      }
    }
    perRun.push(sum);
    console.log(`run ${id}: ${jobs.length} runners read`);
  }
  if (!perRun.length) throw new Error('no green main run with e2e runners found');
  const out = {};
  for (const project of Object.values(ENGINES).flat()) {
    out[project] = {};
    for (const file of specFiles()) {
      const seen = perRun.map((r) => r[project]?.[file]).filter((s) => s !== undefined);
      if (seen.length) out[project][file] = Math.round(median(seen) * 10) / 10;
    }
  }
  fs.writeFileSync(WEIGHTS, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`tests/e2e/shard-seconds.json: ${perRun.length} runs`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const opt = (name) => process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (process.argv.includes('--record')) {
    await record(Number(opt('runs')) || 5);
  } else {
    const weights = readWeights();
    const files = specFiles();
    if (process.argv.includes('--plan')) {
      for (const [engine, count] of Object.entries(matrixCounts())) {
        packShards({ engine, count, files, weights }).forEach((s, i) => {
          console.log(`${engine} ${i + 1}/${count}  ${String(s.files.length).padStart(3)} files  ${(s.seconds / 60).toFixed(1)} test-minutes`);
        });
      }
    } else {
      const [index, count] = (opt('shard') || '').split('/').map(Number);
      if (!(index >= 1 && index <= count)) throw new Error('--shard=<n>/<of>, for example --shard=3/7');
      const { files: mine } = packShards({ engine: opt('engine'), count, files, weights })[index - 1];
      if (!mine.length) throw new Error('this runner has no spec file: the matrix has more runners than files');
      console.log(mine.map((f) => `tests/e2e/${f}`).join(' '));
    }
  }
}
