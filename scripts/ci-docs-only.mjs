#!/usr/bin/env node
// May this push to main skip the browsers? Prints `app=false` when it may, else `app=true`, and why.
//
//   node scripts/ci-docs-only.mjs <head sha>      (GH_TOKEN, GITHUB_REPOSITORY)
//
// A push that changes only docs/ and markdown at the root cannot change what a browser sees, but "only
// docs" has to be measured from the right commit. Measured from the commit before it, a docs commit that
// lands on top of a red one would report `smoke` green, and Vercel would put that red code in front of
// students. So the base is what students have now: the newest production deployment of vetmock.com that
// went live, on a commit whose own `build` and `smoke` passed. Only when everything between that commit
// and this one is docs do the browsers stay off; the lints and the unit suite run either way.
//
// Anything unclear (an API error, no such deployment, a diverged history, a list too long to read whole)
// answers app=true: the cost is one full run.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const isDocs = (file) => file.startsWith('docs/') || /^[^/]+\.md$/.test(file);
// Vercel names it "Production – vetmock"; the sister projects are "Production – vetmock-vca" and so on.
export const isMainSite = (environment) => /^Production\b.*\bvetmock$/.test(environment || '');

/** GitHub lists at most 300 files in a comparison. */
const COMPARE_LIMIT = 300;

export function decide({ live, passed, comparison }) {
  if (!live) return { app: true, reason: 'no production deployment found to compare with' };
  const short = live.slice(0, 8);
  if (!passed) return { app: true, reason: `the live commit ${short} has no green build and smoke of its own` };
  if (!comparison || !['ahead', 'identical'].includes(comparison.status)) return { app: true, reason: `this commit does not follow the live commit ${short}` };
  const files = comparison.files || [];
  if (files.length >= COMPARE_LIMIT) return { app: true, reason: 'too many files to list' };
  // A file moved into docs/ left the app, so its old name counts too.
  const app = files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean)).filter((f) => !isDocs(f));
  if (app.length) return { app: true, reason: `${app.length} app file(s) since the live commit ${short}, first ${app[0]}` };
  return { app: false, reason: `only docs since ${short}, which is live and passed build and smoke` };
}

export function gather({ head, get }) {
  const deployments = get('deployments?per_page=40').filter((d) => isMainSite(d.environment));
  const live = deployments.find((d) => get(`deployments/${d.id}/statuses?per_page=1`)[0]?.state === 'success')?.sha;
  if (!live) return { live: null };
  const green = (name) => {
    const runs = get(`commits/${live}/check-runs?check_name=${name}&filter=latest`).check_runs;
    return runs.length > 0 && runs.every((r) => r.conclusion === 'success');
  };
  return { live, passed: green('build') && green('smoke'), comparison: get(`compare/${live}...${head}`) };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const get = (url) => JSON.parse(execFileSync('gh', ['api', `repos/${process.env.GITHUB_REPOSITORY}/${url}`],
    { encoding: 'utf8', maxBuffer: 1 << 27, timeout: 30_000, stdio: ['ignore', 'pipe', 'inherit'] }));
  let verdict;
  try {
    verdict = decide(gather({ head: process.argv[2], get }));
  } catch (error) {
    verdict = { app: true, reason: `could not read the live commit (${String(error.message).split('\n')[0]})` };
  }
  console.error(`${verdict.app ? 'the browsers run' : 'no browser run'}: ${verdict.reason}`);
  console.log(`app=${verdict.app}`);
}
