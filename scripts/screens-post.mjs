#!/usr/bin/env node
// Puts a folder of pictures where a phone can open them, and says so in one place that is updated, never
// repeated: a comment on a pull request, or the one issue of the nightly look.
//
//   node scripts/screens-post.mjs <folder> --ref=refs/screens/pr-464 --comment=464
//   node scripts/screens-post.mjs <folder> --ref=refs/screens/night  --issue="Screens: what the nights found"
//
// The pictures are a commit with no parent under refs/screens/. It is not a branch, so nothing deploys it,
// no workflow starts, a clone does not fetch it, and each new one replaces the last. <folder>/summary.md is
// the text; {base} in it becomes the pictures' address. Needs GH_TOKEN, GITHUB_REPOSITORY, contents: write and
// pull-requests or issues: write. --dry-run prints and sends nothing.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
export const MARK = '<!-- vmx-screens -->';
/** GitHub refuses a longer body. */
export const LONGEST = 65_000;

export function bodyOf(text, base) {
  const body = `${MARK}\n${text.replaceAll('{base}', base)}`;
  return body.length <= LONGEST ? body : `${body.slice(0, LONGEST).replace(/\n[^\n]*$/, '')}\n\n(cut here: the rest is in the run's artifact)\n`;
}

function main() {
  const folder = path.resolve(args.find((a) => !a.startsWith('--')) || '.');
  const repo = process.env.GITHUB_REPOSITORY; const ref = opt('ref'); const dry = args.includes('--dry-run');
  if (!repo || !/^refs\/screens\/[a-z0-9-]+$/.test(ref || '')) { console.error('needs GITHUB_REPOSITORY and --ref=refs/screens/<name>'); process.exit(2); }
  const git = (...a) => execFileSync('git', a, { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  git('init', '-q');
  git('add', '-A');
  git('-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-qm', `Pictures for ${ref}`);
  const sha = git('rev-parse', 'HEAD');
  const body = bodyOf(readFileSync(path.join(folder, 'summary.md'), 'utf8'), `https://raw.githubusercontent.com/${repo}/${sha}`);
  if (dry) { console.log(body); return; }
  // The token goes in as a header from the environment, never on the command line.
  execFileSync('git', ['push', '-qf', `https://github.com/${repo}.git`, `HEAD:${ref}`], {
    cwd: folder, stdio: 'inherit',
    env: { ...process.env, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader', GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${process.env.GH_TOKEN}`).toString('base64')}` },
  });
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'screens-')), 'body.json');
  const api = (method, url, data) => {
    if (data) writeFileSync(file, JSON.stringify(data));
    return JSON.parse(execFileSync('gh', ['api', '-X', method, `repos/${repo}/${url}`, ...(data ? ['--input', file] : [])], { encoding: 'utf8', maxBuffer: 64e6 }) || 'null');
  };
  if (opt('comment')) {
    const n = Number(opt('comment'));
    const mine = api('GET', `issues/${n}/comments?per_page=100`).find((c) => c.body?.startsWith(MARK));
    if (mine) api('PATCH', `issues/comments/${mine.id}`, { body }); else api('POST', `issues/${n}/comments`, { body });
  } else if (opt('issue')) {
    const title = opt('issue');
    const mine = api('GET', 'issues?state=open&per_page=100').find((i) => !i.pull_request && i.title === title);
    if (mine) api('PATCH', `issues/${mine.number}`, { body }); else if (!args.includes('--only-if-open')) api('POST', 'issues', { title, body });
  }
  console.log(`${ref} is ${sha}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
