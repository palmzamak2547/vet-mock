// ============================================================
// AGENTS.md and the roadmap — the guide states what is true now
// ============================================================
// Every agent starts from AGENTS.md, and the data-integrity roadmap is what
// the next person restructuring the gate will plan from. A wrong fact there
// sends work in the wrong direction, so the facts that went wrong once are
// pinned here.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import { globToRegExp, ruleRows, rulesFor } from '../../scripts/rules-for.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const agents = read('../../AGENTS.md');
const roadmap = read('../../docs/DATA-INTEGRITY-ROADMAP.md');

// The text from a heading to the next heading of the same or higher level.
const section = (text, startsWith) => {
  const lines = text.split('\n');
  const at = lines.findIndex((l) => l.startsWith(startsWith));
  assert.ok(at >= 0, `missing heading ${startsWith}`);
  const level = startsWith.match(/^#+/)[0].length;
  const end = lines.findIndex((l, i) => i > at && /^#+ /.test(l) && l.match(/^#+/)[0].length <= level);
  return lines.slice(at, end < 0 ? undefined : end).join('\n');
};

// Thai "วินาที" (second) contains "นาที" (minute); a minute is นาที not preceded by วิ.
const MINUTES = /(?<!วิ)นาที/;

test('the gate timing is the measured one: the build takes seconds, not 23 minutes (STAB-03)', () => {
  assert.doesNotMatch(guide, /48-minute/, 'no preserved gate log is 48 minutes long');
  const g = section(roadmap, '## G.');
  const rows = g.split('\n').filter((l) => /^\|\s*`[^`]+`/.test(l));
  const build = rows.filter((l) => /^\|\s*`(vite )?build`/.test(l));
  assert.ok(build.length > 0, 'the G table has a build row');
  for (const row of build) assert.doesNotMatch(row, MINUTES, `build is measured in seconds: ${row}`);
  const playwright = rows.filter((l) => /^\|\s*`playwright`/.test(l));
  assert.ok(playwright.length > 0, 'the G table has a playwright row');
});

test('every timing in the G table names the log line or CI run it came from (STAB-03)', () => {
  const g = section(roadmap, '## G.');
  const rows = g.split('\n').filter((l) => /^\|\s*`[^`]+`/.test(l) && /\d/.test(l));
  assert.ok(rows.length >= 4, 'build, lint:all, test:unit and playwright each have a row');
  for (const row of rows) {
    assert.match(row, /gate[\w.-]*\s*`|CI run \d{8,}/, `name the source of: ${row}`);
  }
});

// ── ORG-15: the guide and its rule files ────────────────────────
// AGENTS.md is one page; the rules of each area are in docs/rules/. Together they are the guide. Every path
// they name must exist, so a line cannot keep pointing at a file, folder or script that was removed.
const ROOT = new URL('../../', import.meta.url);
const RULES = readdirSync(new URL('docs/rules/', ROOT)).filter((f) => f.endsWith('.md')).map((f) => `docs/rules/${f}`);
const text = (path) => readFileSync(new URL(path, ROOT), 'utf8').replace(/\r\n/g, '\n');
const guide = [agents, ...RULES.map(text)].join('\n');
const TOP = /^(?:src|api|scripts|tests|docs|supabase|public|wiki|db|vca|ai|research|mobile)\//;

test('the guide states none of the facts that went stale (ORG-15)', () => {
  assert.doesNotMatch(guide, /v5\.122\.1/, 'the source version is read from package.json, not written here');
  assert.doesNotMatch(guide, /db:push/, 'the schema lives in supabase/migrations, not a pushed drizzle schema');
  assert.doesNotMatch(guide, /shadcn-space/, 'no component folder of that name exists');
});

test('every repo path the guide names exists (ORG-15)', () => {
  const missing = [];
  for (const [, token] of guide.matchAll(/`([^`\s]+)`/g)) {
    if (!TOP.test(token)) continue;
    // A glob or brace names a family of files; its folder must still exist.
    const glob = token.search(/[*{<]/);
    const path = glob < 0 ? token : token.slice(0, token.lastIndexOf('/', glob) + 1);
    if (!existsSync(new URL(path, ROOT))) missing.push(token);
  }
  assert.deepEqual(missing, [], 'the guide names paths that are not in the repository');
});

test('the guide names every stylesheet the app imports (ORG-15)', () => {
  const sources = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const url = new URL(name, dir);
      if (statSync(url).isDirectory()) {
        if (name !== 'data') walk(new URL(`${name}/`, dir)); // question banks import no CSS
      } else if (/\.(?:js|jsx|mjs)$/.test(name)) sources.push(readFileSync(url, 'utf8'));
    }
  };
  walk(new URL('src/', ROOT));
  const imported = new Set();
  for (const text of sources) {
    for (const [, name] of text.matchAll(/^import\s+['"](?:\.{1,2}\/)+(styles[\w-]*\.css)['"]/gm)) imported.add(name);
  }
  assert.ok(imported.has('styles.css'), 'the scan finds the main stylesheet');
  const designGuide = readFileSync(new URL('docs/DESIGN_SYSTEM.md', ROOT), 'utf8');
  const unnamed = [...imported].filter((name) => ![guide, designGuide].some((doc) => doc.includes(`src/${name}`))).sort();
  assert.deepEqual(unnamed, [], 'name these in the Styles row or its linked design guide');
});

test('every npm script the guide tells an agent to run exists (ORG-15)', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('package.json', ROOT), 'utf8'));
  const named = [...guide.matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]);
  assert.ok(named.includes('lint:all'), 'the scan finds the commands block');
  const missing = [...new Set(named)].filter((name) => !(name in scripts)).sort();
  assert.deepEqual(missing, [], 'the guide names npm scripts that package.json does not have');
});

// ── One home for each fact (24 Dec 2026) ────────────────────────
// AGENTS.md had grown to 115 KB: nobody reads that before a one-line fix, so rules were broken by people who had
// "read the guide". It is one page now, and these hold it there.

const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\n').filter((p) => p && existsSync(new URL(encodeURI(p), ROOT)));

test('AGENTS.md and MEMORY.md stay one page each', () => {
  assert.ok(statSync(new URL('AGENTS.md', ROOT)).size <= 14_000, 'move a rule to its file in docs/rules/');
  assert.ok(statSync(new URL('MEMORY.md', ROOT)).size <= 10_000, 'move what is over to docs/history/ or docs/releases/');
});

test('every rule file has its row in "Before you touch", and every path in the table is real', () => {
  const rows = ruleRows(agents);
  const listed = rows.map((r) => r.file);
  assert.deepEqual([...new Set(listed)].sort(), RULES.filter((f) => f !== 'docs/rules/code-map.md').sort());
  for (const row of rows) {
    for (const glob of row.globs) {
      assert.ok(tracked.some((p) => globToRegExp(glob).test(p)), `${glob} (${row.file}) matches no file`);
    }
  }
});

test('npm run rules names the files of a path', () => {
  const files = (path) => rulesFor([path], ruleRows(agents)).map((r) => r.file);
  assert.deepEqual(files('src/views/HomeView.jsx'), ['docs/rules/design.md', 'docs/rules/pieces.md']);
  assert.deepEqual(files('src/data/questions-zoonoses.js'), ['docs/rules/content.md']);
  assert.ok(files('src/data/exam-origins.js').includes('docs/rules/exam-scope.md'));
  assert.ok(files('api/_lib/ai/library.js').includes('docs/rules/ai.md'));
  assert.deepEqual(files('LICENSE'), []);
});

test('the sections the code points at by name are still in the guide', () => {
  // "AGENTS.md, \"UI and study flow\"" in a comment is answered by the table, "Rule 10" by a heading.
  const names = ['UI and study flow', 'Quiet screens', 'E2E and CI', 'Content and banks', 'Library and sync', 'Share cards and canvas'];
  for (const name of names) assert.ok(section(agents, '## Before you touch').includes(name), `AGENTS.md no longer says where "${name}" is`);
  for (let n = 1; n <= 12; n += 1) assert.match(agents, new RegExp(`^### ${n}\\. `, 'm'), `critical rule ${n}`);
});

test('every document is in docs/README.md, and what is over is in docs/history/', () => {
  const index = text('docs/README.md');
  const home = /^docs\/(?!README\.md$|(?:history|handoff|releases|licenses|readme)\/).*\.md$/;
  const missing = tracked.filter((p) => home.test(p) && !index.includes(`](${p.slice('docs/'.length)})`));
  assert.deepEqual(missing, [], 'give each a row in docs/README.md, or move it to docs/history/');
  const roots = tracked.filter((p) => /^[^/]+\.md$/.test(p)).sort();
  assert.deepEqual(roots, ['ADDING-QUESTIONS.md', 'AGENTS.md', 'CLAUDE.md', 'DECISIONS.md', 'MEMORY.md', 'README.md', 'README.th.md', 'RISKS.md', 'SECURITY.md', 'SETUP.md', 'STABILITY.md'], 'a new document goes in docs/');
});

test('no document links to a file that is gone', () => {
  const broken = [];
  // The archive of September keeps its files exactly as they were (docs/handoff/history-2026-09-30/manifest.json).
  for (const path of tracked.filter((p) => p.endsWith('.md') && !p.startsWith('docs/handoff/'))) {
    const body = text(path).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    for (const [, href] of body.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:https?:|mailto:|data:|#|\/)/.test(href)) continue;
      const target = posix.normalize(posix.join(posix.dirname(path), decodeURI(href.split('#')[0])));
      if (!existsSync(new URL(encodeURI(target), ROOT))) broken.push(`${path} -> ${href}`);
    }
  }
  assert.deepEqual(broken, []);
});
