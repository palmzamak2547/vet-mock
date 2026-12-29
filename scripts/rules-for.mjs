// Which rule files a change needs. AGENTS.md holds one table, paths beside the file to read; this reads it.
//   npm run rules                       the files this branch changed since origin/main, and the working tree
//   npm run rules -- src/views/HomeView.jsx api/tts.js
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../', import.meta.url);

/** The rows of "Before you touch": { globs, file, covers }. */
export function ruleRows(guide = readFileSync(new URL('AGENTS.md', ROOT), 'utf8')) {
  const from = guide.indexOf('\n## Before you touch');
  if (from < 0) throw new Error('AGENTS.md has no "Before you touch" table');
  const rows = [];
  for (const line of guide.slice(from).split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    const file = cells[2]?.match(/\]\((docs\/rules\/[\w-]+\.md)\)/)?.[1];
    if (!file) continue;
    rows.push({ globs: [...cells[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]), file, covers: cells[3] });
  }
  return rows;
}

/** `**` is any path, `*` is anything but a slash. */
export function globToRegExp(glob) {
  const body = glob.split(/(\*\*|\*)/).map((part) => {
    if (part === '**') return '.*';
    if (part === '*') return '[^/]*';
    return part.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }).join('');
  return new RegExp(`^${body}$`);
}

/** The rows that a list of paths needs, each with the paths that need it. */
export function rulesFor(paths, rows = ruleRows()) {
  return rows
    .map((row) => ({ ...row, paths: paths.filter((p) => row.globs.some((g) => globToRegExp(g).test(p))) }))
    .filter((row) => row.paths.length > 0);
}

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);

/** What this branch changed since it left `base`, with the working tree. */
export function changedPaths(base = 'origin/main') {
  let committed = [];
  try { committed = git('diff', '--name-only', `${base}...HEAD`); } catch { /* no origin/main here: the working tree is enough */ }
  return [...new Set([...committed, ...git('diff', '--name-only', 'HEAD'), ...git('ls-files', '--others', '--exclude-standard')])];
}

function main(args) {
  const paths = args.length ? args.map((p) => p.replace(/\\/g, '/').replace(/^\.\//, '')) : changedPaths();
  if (!paths.length) { console.log('No change yet. Name the paths you will touch: npm run rules -- src/views/HomeView.jsx'); return; }
  const need = rulesFor(paths);
  if (!need.length) { console.log(`No rule file for ${paths.length === 1 ? 'that path' : `those ${paths.length} paths`}. AGENTS.md is enough.`); return; }
  for (const row of need) {
    const more = row.paths.length > 3 ? ` and ${row.paths.length - 3} more` : '';
    console.log(`${row.file}\n  ${row.covers}\n  for ${row.paths.slice(0, 3).join(', ')}${more}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
