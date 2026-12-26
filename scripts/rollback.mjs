#!/usr/bin/env node
// One command that puts the version before this one back in front of students.
//
//   npm run rollback                          prints what is live, what would come back and the command: a dry run
//   npm run rollback -- --go                  does it
//   npm run rollback -- --site=vca --to=<commit> [--go]
//
// It reads GitHub's record of the production deployments (Vercel writes one the moment a version goes
// live) and asks Vercel to serve that older deployment again. Nothing is built, so it takes seconds.
// Afterwards Vercel stops moving production forward by itself: the next merges build and wait. Fix or
// revert on main, then `npx vercel promote <deployment>` or Undo Rollback in the project puts it back on.
// Data is not rolled back: a migration that has run stays. --go needs the Vercel CLI signed in to the
// account that owns the project (VERCEL_TOKEN also works) and gh for the record.
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'palmzamak2547/vet-mock';
export const ENVIRONMENTS = { vetmock: 'Production – vetmock', vca: 'Production – vetmock-vca', ai: 'Production – vetmock-ai', research: 'Production – vetmock-research' };

/**
 * @param {{ id: number, sha: string, created_at: string, state?: string, url?: string }[]} list newest first
 * @returns {{ live: object, back: object }} the deployment students have, and the one to go back to
 */
export function pickRollback(list, to = '') {
  const good = list.filter((d) => d.state === 'success' && d.url);
  const live = good[0];
  if (!live) throw new Error('no successful production deployment on record');
  const back = to ? good.find((d) => d.sha.startsWith(to)) : good.find((d) => d.sha !== live.sha);
  if (!back) throw new Error(to ? `no production deployment of ${to} on record` : 'no earlier version on record');
  if (back.sha === live.sha) throw new Error(`${to} is the live version already`);
  return { live, back };
}

const gh = (url) => JSON.parse(execFileSync('gh', ['api', `repos/${REPO}/${url}`], { encoding: 'utf8', maxBuffer: 32e6 }));

function main() {
  const args = process.argv.slice(2);
  const opt = (name, fallback = '') => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  const site = opt('site', 'vetmock');
  const environment = ENVIRONMENTS[site];
  if (!environment) { console.error(`rollback: --site is one of ${Object.keys(ENVIRONMENTS).join(', ')}`); process.exit(2); }
  const list = gh(`deployments?per_page=20&environment=${encodeURIComponent(environment)}`).map((d) => {
    const status = gh(`deployments/${d.id}/statuses?per_page=1`)[0];
    return { id: d.id, sha: d.sha, created_at: d.created_at, state: status?.state, url: status?.environment_url };
  });
  let live; let back;
  try { ({ live, back } = pickRollback(list, opt('to'))); } catch (error) { console.error(`rollback: ${error.message}`); process.exit(1); }
  const title = (d) => `${d.sha.slice(0, 8)}, live since ${d.created_at}: ${gh(`commits/${d.sha}`).commit.message.split('\n')[0]}`;
  console.log(`${environment}\n  now      ${title(live)}\n  back to  ${title(back)}\n           ${back.url}`);
  const command = ['vercel', 'rollback', back.url, '--yes', ...(opt('scope') ? ['--scope', opt('scope')] : [])];
  if (!args.includes('--go')) { console.log(`\nDry run. With --go this runs: npx ${command.join(' ')}`); return; }
  const r = spawnSync('npx', ['--yes', ...command], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status) { console.error('rollback: Vercel refused it; the same deployment has an Instant Rollback button in the project.'); process.exit(1); }
  console.log(`\nAsked for. Check it: npm run live:check -- --site=${site}${site === 'vetmock' ? ` --sha=${back.sha}` : ''}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
