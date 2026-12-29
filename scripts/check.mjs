#!/usr/bin/env node
// Everything a change calls for, picked by what it touches and run side by side. One command before a push.
//
//   npm run check                     lints, every unit test, the size budgets, and the browser specs of the parts that
//                                     changed; a spec the change adds or edits runs on all four engines
//   npm run check -- --list           what would run and why, nothing else
//   npm run check -- --only=specs     some of: words, lints, units, budgets, specs, sites
//   npm run check -- --specs=counts-first,palette-* [--grep=…] [--engines=webkit-mobile] [--repeat=30] [--load=3] [--no-font]
//                                     these specs only; --load keeps that many cores busy, as a CI runner is, and --no-font draws
//                                     the letters of another machine
//   npm run check -- --old            whether the new and the edited tests fail on the code this branch left, and with which words.
//                                     A guard that passes there proves nothing
//   npm run check -- src/views/HomeView.jsx …     as if these files had changed
//   --within=<minutes>                leave the rest to CI, and say what was left: the changed specs first, then the quickest
//   --base=<ref> (origin/main), --workers=<n>
//
// The parts and their specs: scripts/lib/check-areas.mjs. A file that stands in no row counts for the parts that import
// it. The builds are kept (dist, dist-connected) and made again only when a source changed. Logs, and the picture of a
// failed test: .check/. A test that fails is run again alone, so that "only under load" is told apart; it is red
// either way, as it would be on CI. Lints and units that are green are remembered for the tree they ran on: the push hook
// does not run those lints again, and says so when the units never saw the tree that is being pushed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { inDefaultRun, readWeights } from './e2e-shards.mjs';
import { changedPaths, globToRegExp } from './rules-for.mjs';
import { AREAS, BOTH, ENGINES, EVERYWHERE, areasFor, connectedSpecs, importersOf, specsNamed } from './lib/check-areas.mjs';
import { ROOT, WORK, build, freePort, drawnScreen, git, oldTree, run, running, serve, sourceKey, stop, stopAll, treeKey } from './lib/check-build.mjs';
import { goneWords } from './lib/gone-words.mjs';
import { rememberStep } from './push-gate.mjs';

export const STEPS = ['words', 'lints', 'units', 'budgets', 'specs', 'sites'];
const CORES = os.availableParallelism();
// Specs that read the pages the full build writes after Vite (VetWiki's, the Atlas's).
const PRERENDERED = /^(wiki-indexing|atlas-(entry|labels|offline))\.spec\.js$/;

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const seconds = (ms) => `${Math.round(ms / 1000)} s`;

/** What runs for these paths. Pure but for `read`, so tests/unit/check-areas.test.mjs can ask it. */
export function planFor(paths, { specs, sources, workflow, readFile = read, areas = AREAS } = {}) {
  const match = (glob, file) => globToRegExp(glob).test(file);
  const { areas: touched, everywhere } = areasFor(paths, { match, importers: sources ? importersOf(sources, readFile) : new Map(), areas });
  const connected = new Set(connectedSpecs(workflow));
  const engines = Object.fromEntries(ENGINES.map((e) => [e, new Set()]));
  const add = (name, on) => {
    const files = specsNamed(name, specs);
    if (!files.length) throw new Error(`no spec is named ${name}`);
    for (const f of files) for (const e of on) engines[e].add(f);
  };
  for (const row of touched) for (const name of row.specs) add(name, BOTH.has(name) ? ['chromium-mobile', 'chromium-desktop'] : row.engines || ['chromium-mobile']);
  if (everywhere.length) for (const name of EVERYWHERE) add(name, BOTH.has(name) ? ['chromium-mobile', 'chromium-desktop'] : ['chromium-mobile', 'webkit-mobile']);
  const changed = paths.map((p) => /^tests\/e2e\/([\w-]+\.spec\.js)$/.exec(p)?.[1]).filter((f) => f && specs.includes(f));
  for (const f of changed) add(f.replace(/\.spec\.js$/, ''), ENGINES);
  const sites = [...new Set(touched.flatMap((row) => row.sites || []))];
  return { touched, everywhere, changed, sites, runs: splitRuns(engines, connected) };
}

/** The connected specs run on the connected build, on Chromium alone, as on CI; everything else on the plain one. */
export function splitRuns(engines, connected) {
  const part = (keep) => Object.fromEntries(Object.entries(engines).map(([e, files]) => [e, [...files].filter((f) => keep(f, e)).sort()]).filter(([, files]) => files.length));
  return { plain: part((f) => !connected.has(f)), connected: part((f, e) => connected.has(f) && e.startsWith('chromium')) };
}

/** Seconds of one spec on one engine, from CI's record (tests/e2e/shard-seconds.json); an unknown one counts 15.
 *  `pace` is how much longer this computer takes than CI's: learnt from the last run (.check/pace). */
export const costOf = (weights, pace = 1) => (engine, file) => pace * (weights[engine]?.[file] || weights['chromium-mobile']?.[file] || 15);
/** Takes specs out of the plan until it fits, the longest first and never a changed one. Returns what was left out. */
export function fitWithin(plan, seconds, cost) {
  const all = Object.values(plan.runs).flatMap((engines) => Object.entries(engines).flatMap(([e, files]) => files.map((f) => ({ engines, e, f, s: cost(e, f), keep: plan.changed.includes(f) }))));
  let sum = all.reduce((n, x) => n + x.s, 0); const left = [];
  for (const x of all.filter((x) => !x.keep).sort((a, b) => b.s - a.s)) { if (sum <= seconds) break; sum -= x.s; x.engines[x.e] = x.engines[x.e].filter((f) => f !== x.f); if (!x.engines[x.e].length) delete x.engines[x.e]; left.push(`${x.f.replace('.spec.js', '')} (${x.e})`); }
  return left;
}

/** What --within left out, as the command that runs it: a wide page was red on CI on the two computers, after a look on the phones only. */
export const commandFor = (left) => `to run those as well, on every engine: npm run check -- --only=specs --specs=${[...new Set(left.map((l) => l.replace(/ \(.*/, '')))].join(',')}`;

const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Each test with its text, down to the line that closes it: an edited test is told from one that stood there before. */
export function testsIn(text) {
  const starts = [...text.matchAll(/^([ \t]*)test(?:\.(?:only|skip|fixme))?\(\s*(['"`])((?:\\.|(?!\2)[^\\])*)\2/gm)];
  return starts.map((m, i) => {
    const rest = text.slice(m.index, starts[i + 1]?.index); const line = rest.split('\n', 1)[0];
    return { title: m[3].replace(/\\(.)/g, '$1'), body: /\);\s*$/.test(line) ? line : rest.slice(0, rest.search(new RegExp(`\\n${m[1]}\\}.*\\);`)) + 1 || undefined) };
  });
}
/** The tests of `now` that `was` did not hold in these words. A test in a loop is new as well when what it goes through is. */
export function newTests(now, was) {
  const before = testsIn(was); const tests = testsIn(now); const old = new Set(before.map((t) => t.body));
  const around = (text, inside) => inside.reduce((left, t) => (t.body ? left.replace(t.body, '') : left), text).split('\n').filter((l) => l.trim() && !/^\s*(\/\/|import )/.test(l)).join('\n');
  const same = around(now, tests) === around(was, before);
  return tests.filter((t) => !old.has(t.body) || (!same && t.title.includes('${'))).map((t) => t.title);
}
/** A title as a pattern: what a loop fills in may be anything. */
export const titlePattern = (title) => title.split(/\$\{[^}]*\}/).map(literal).join('.*');

async function browse({ engines, dist, cwd, label, grep, repeat, workers, specsRoot = ROOT }) {
  const server = await serve(dist, cwd);
  const plan = path.join(WORK, `plan-${label}.json`); const report = path.join(WORK, `report-${label}.jsonl`);
  fs.writeFileSync(plan, JSON.stringify({ engines, workers })); fs.writeFileSync(report, '');
  const screen = engines['firefox-desktop'] ? drawnScreen() : drawnScreen({}, false); const [command, ...args] = [...screen.before, process.execPath];
  const r = await run(command, [...args, 'node_modules/@playwright/test/cli.js', 'test', '-c', 'scripts/lib/check-playwright.config.mjs', ...(grep ? ['-g', grep] : []), ...(repeat ? [`--repeat-each=${repeat}`] : [])], {
    cwd: specsRoot, log: `specs-${label}.log`,
    env: { ...screen.env, ...(process.argv.includes('--no-font') ? { VMX_NO_FONT: '1' } : {}), PLAYWRIGHT_BASE_URL: server.url, VMX_CHECK_PLAN: plan, VMX_CHECK_REPORT: report, PLAYWRIGHT_OUTPUT_DIR: path.join(WORK, `pictures-${label}`) },
  });
  server.close();
  return { ...r, tests: fs.readFileSync(report, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) };
}

async function main(argv) {
  const opt = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const has = (name) => argv.includes(`--${name}`);
  const unknown = argv.filter((a) => a.startsWith('--') && !/^--(list|old|no-font|only=|specs=|grep=|engines=|repeat=|load=|within=|base=|workers=)/.test(a));
  if (unknown.length) throw new Error(`${unknown.join(' ')}: not known. The options stand at the top of scripts/check.mjs`);
  const base = opt('base') || 'origin/main';
  const named = argv.filter((a) => !a.startsWith('--')).map((p) => p.replace(/\\/g, '/').replace(/^\.\//, ''));
  const paths = named.length ? named : changedPaths(base);
  const specs = fs.readdirSync(path.join(ROOT, 'tests/e2e')).filter(inDefaultRun);
  const sources = git('ls-files', '--cached', '--others', '--exclude-standard', 'src').split('\n').filter((p) => /\.jsx?$/.test(p) && !p.startsWith('src/data/') && fs.existsSync(path.join(ROOT, p)));
  const workflow = read('.github/workflows/smoke-e2e.yml');
  const plan = planFor(paths, { specs, sources, workflow });
  const asked = opt('specs');
  if (asked) {
    const on = opt('engines')?.split(',') || ENGINES; const files = asked.split(',').flatMap((n) => { const f = specsNamed(n, specs); if (!f.length) throw new Error(`no spec is named ${n}`); return f; });
    plan.runs = splitRuns(Object.fromEntries(on.map((e) => [e, new Set(files)])), new Set(connectedSpecs(workflow)));
  } else if (opt('engines')) for (const kind of Object.keys(plan.runs)) plan.runs[kind] = Object.fromEntries(Object.entries(plan.runs[kind]).filter(([e]) => opt('engines').split(',').includes(e)));
  const paceFile = path.join(WORK, 'pace'); let pace = 1.5;
  try { pace = Number(fs.readFileSync(paceFile, 'utf8')) || pace; } catch { /* the first run here */ }
  const cost = costOf(readWeights(), pace);
  if (opt('within')) { const left = fitWithin(plan, Number(opt('within')) * 60 * (Number(opt('workers')) || CORES), cost); if (left.length) console.log(`left to CI: ${left.join(', ')}\n${commandFor(left)}`); }
  const minutes = Math.ceil(Object.values(plan.runs).flatMap(Object.entries).reduce((sum, [e, files]) => sum + files.reduce((n, f) => n + cost(e, f), 0), 0) / 60 / (Number(opt('workers')) || CORES));
  const steps = new Set(opt('only')?.split(',') || (asked ? ['specs'] : STEPS));
  for (const s of steps) if (!STEPS.includes(s)) throw new Error(`${s}: not one of ${STEPS.join(', ')}`);
  const workers = Number(opt('workers')) || CORES;
  const source = paths.some((p) => /^(src|public|api|vite\.config|index\.html|atlas\.html|package)/.test(p));

  if (!paths.length && !asked) { console.log('No change since this branch left main.'); return 0; }
  if (!asked) console.log(`${paths.length} files changed${plan.touched.length ? `: ${plan.touched.map((r) => r.name).join('; ')}` : ''}${plan.everywhere.length ? `; the whole site (${plan.everywhere.map((p) => path.basename(p)).join(', ')})` : ''}`);
  if (steps.has('specs') && minutes) console.log(`browser specs: about ${minutes} min on ${Number(opt('workers')) || CORES} workers`);
  if (has('list')) {
    for (const row of plan.touched) console.log(`  ${row.name}: ${row.why.slice(0, 4).join(', ')}${row.why.length > 4 ? ` and ${row.why.length - 4} more` : ''}`);
    for (const [kind, engines] of Object.entries(plan.runs)) for (const [e, files] of Object.entries(engines)) console.log(`  ${kind} ${e}: ${files.map((f) => f.replace('.spec.js', '')).join(' ')}`);
    if (plan.sites.length) console.log(`  sister sites: ${plan.sites.join(', ')}`);
    return 0;
  }

  fs.mkdirSync(WORK, { recursive: true });
  const lock = path.join(WORK, 'running');
  try { const pid = Number(fs.readFileSync(lock, 'utf8')); process.kill(pid, 0); throw Object.assign(new Error(`a check is already running here (process ${pid})`), { held: true }); } catch (e) { if (e.held) throw e; }
  fs.writeFileSync(lock, String(process.pid));
  const end = () => { stopAll(); try { fs.unlinkSync(lock); } catch { /* gone */ } };
  process.on('exit', end); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));

  if (has('old')) return proveOld({ paths, base, plan, workers });

  for (const f of fs.readdirSync(WORK).filter((f) => /^report-.*\.jsonl$/.test(f))) fs.unlinkSync(path.join(WORK, f)); // of the check before

  let red = 0;
  const say = (ok, what, ms, note = '') => { if (!ok) red += 1; console.log(`${ok ? '✓' : '✗'} ${what.padEnd(9)} ${(ms ? seconds(ms) : '').padStart(6)}  ${note}`.trimEnd()); };
  await run(process.execPath, ['scripts/regen-latest-changelog.mjs']);
  // What is green here is written down for this tree, so that the push hook need not run it again and can say what never ran.
  const tree = steps.has('lints') || steps.has('units') ? treeKey() : '';
  const passed = (step) => { if (treeKey() === tree) rememberStep(ROOT, step, tree); else console.log(`    a file changed meanwhile: these ${step === 'data' ? 'lints' : 'units'} say nothing about the tree as it is now`); };

  if (steps.has('words')) {
    const removed = paths.some((p) => /^src\/.*\.jsx?$/.test(p)) ? git('diff', '-U0', git('merge-base', 'HEAD', base), '--', 'src', ':!src/data/changelog', ':!src/data/ui-en.js').split('\n').filter((l) => /^-(?!--)/.test(l)).map((l) => l.slice(1)) : [];
    const text = (p) => [p, read(p)];
    const found = removed.length ? goneWords({ removed, kept: sources.map(text), tests: git('ls-files', '--cached', '--others', '--exclude-standard', 'tests').split('\n').filter((p) => /\.m?js$/.test(p) && fs.existsSync(path.join(ROOT, p))).map(text) }) : [];
    // To read, not to fail on: a test may well ask that the old word is gone.
    if (found.length) console.log(`! words     ${found.length} places in the tests still name what this change took off the screen:`);
    for (const f of found.slice(0, 12)) console.log(`    ${f.path}:${f.line}  "${f.asks.slice(0, 60)}"`);
  }

  // First what needs the disk and one core each: the builds and the lints.
  const kinds = [];
  const plainSpecs = Object.values(plan.runs.plain).flat();
  if (steps.has('specs') && plainSpecs.length || steps.has('budgets') && source) kinds.push(plainSpecs.some((f) => PRERENDERED.test(f)) ? 'prerendered' : 'plain');
  if (steps.has('specs') && Object.keys(plan.runs.connected).length) kinds.push('connected');
  const key = kinds.length ? sourceKey() : '';
  const first = kinds.map((k) => build(k, key).then((r) => { if (!r.kept || r.code) say(r.code === 0, `build`, r.ms, r.code ? `${k}: ${r.text.trim().split('\n').slice(0, 6).join('\n    ')}` : k); return r.code; }));
  if (steps.has('lints')) first.push(run(process.execPath, ['scripts/lint-all.mjs'], { log: 'lints.log' }).then((r) => {
    const lines = r.text.split('\n'); say(r.code === 0, 'lints', r.ms, r.code ? `.check/lints.log\n${lines.filter((l, i) => /✘/.test(l) || (i > 0 && /✘/.test(lines[i - 1]))).slice(0, 16).map((l) => `    ${l.slice(0, 200)}`).join('\n')}` : lines.filter((l) => /all \d+ steps/.test(l))[0]?.match(/all \d+ steps/)?.[0] || '');
    if (r.code === 0) passed('data');
    return 0;
  }));
  const built = !(await Promise.all(first)).some(Boolean);
  if (steps.has('budgets') && source && built) { const r = await run(process.execPath, ['scripts/perf-budget.mjs'], { log: 'budgets.log' }); say(r.code === 0, 'budgets', 0, r.code ? r.text.split('\n').filter((l) => /over/i.test(l)).slice(0, 5).join('; ') : 'sizes'); }

  if (steps.has('units')) {
    const parts = Math.max(1, CORES - 1);
    const got = await Promise.all(Array.from({ length: parts }, (_, i) => run(process.execPath, ['--import', './tests/unit/setup-generated.mjs', '--test', '--test-concurrency=2', `--test-shard=${i + 1}/${parts}`, '--test-reporter=spec', ...fs.readdirSync(path.join(ROOT, 'tests/unit')).filter((f) => f.endsWith('.test.mjs')).map((f) => `tests/unit/${f}`)], { env: { TZ: 'UTC' }, log: `units-${i + 1}.log` })));
    const all = got.map((r) => r.text).join('\n'); const count = (w) => [...all.matchAll(new RegExp(`^ℹ ${w} (\\d+)$`, 'gm'))].reduce((n, m) => n + Number(m[1]), 0);
    say(got.every((r) => r.code === 0), 'units', Math.max(...got.map((r) => r.ms)), `${count('pass')} passed${count('fail') ? `, ${count('fail')} failed` : ''}`);
    if (got.some((r) => r.code)) for (const l of failedUnits(all)) console.log(`    ${l}`); else passed('unit');
  }

  if (steps.has('specs') && built) {
    const load = Array.from({ length: Number(opt('load')) || 0 }, () => { const c = spawn(process.execPath, ['-e', 'for(;;);'], { stdio: 'ignore', detached: true }); running.add(c); return c; });
    for (const [kind, engines] of Object.entries(plan.runs)) {
      if (!Object.keys(engines).length) continue;
      const how = { engines, dist: kind === 'connected' ? 'dist-connected' : 'dist', grep: opt('grep'), workers };
      const r = await browse({ ...how, label: kind, repeat: opt('repeat') });
      const bad = r.tests.filter((t) => !t.ok);
      if (kind === 'plain' && !opt('grep') && !opt('repeat') && !load.length && r.ms > 30_000) fs.writeFileSync(paceFile, (pace * (r.ms / 1000) * workers / Object.entries(engines).reduce((n, [e, files]) => n + files.reduce((m, f) => m + cost(e, f), 0), 0)).toFixed(2));
      const per = Object.keys(engines).map((e) => { const of = r.tests.filter((t) => t.project === e); const off = of.filter((t) => t.status === 'skipped').length; return `${e} ${of.filter((t) => t.ok).length - off}${off ? ` (${off} skipped)` : ''}`; });
      say(r.code === 0 && !bad.length, kind === 'connected' ? 'signed in' : 'specs', r.ms, `${per.join(', ')}${bad.length ? `; ${bad.length} failed` : r.code ? `; see .check/specs-${kind}.log` : ''}`);
      if (!bad.length) continue;
      const again = opt('repeat') ? [] : (await browse({ ...how, label: `${kind}-again`, workers: 1, engines: Object.fromEntries([...new Set(bad.map((t) => t.project))].filter(Boolean).map((e) => [e, [...new Set(bad.filter((t) => t.project === e).map((t) => t.file))]])), grep: [...new Set(bad.map((t) => literal(t.title.split(' › ').at(-1))))].join('|') })).tests;
      for (const t of bad.slice(0, 20)) {
        const alone = again.find((a) => a.project === t.project && a.file === t.file && a.title === t.title);
        console.log(`    ${t.project} ${t.file}:${t.line} ${t.title}${alone ? alone.ok ? '  (passes alone: only under load)' : '' : ''}`);
        for (const l of t.error) console.log(`        ${l}`);
        if (t.picture) console.log(`        ${path.relative(ROOT, t.picture)}`);
      }
    }
    for (const c of load) stop(c);
  }

  if (steps.has('sites')) for (const site of plan.sites) await checkSite(site, say);
  console.log(red ? `\n${red} red` : '\nall green');
  return red ? 1 : 0;
}

/** The names and first words of the unit tests that failed, from the reporter's list at the end. */
export function failedUnits(text) {
  const out = [];
  for (const part of text.split(/^✖ failing tests:$/m).slice(1)) {
    for (const m of part.matchAll(/^test at (\S+?):\d+\n✖ (.+?)(?: \([\d.]+ms\))?\n([\s\S]*?)(?=^test at |(?![\s\S]))/gm)) {
      const why = m[3].split('\n').map((l) => l.trim()).find((l) => /Error/.test(l)) || '';
      out.push(`${m[1]}  ${m[2]}`, ...(why ? [`    ${why.slice(0, 200)}`] : []));
    }
  }
  return out.slice(0, 40);
}

async function checkSite(site, say) {
  const cwd = path.join(ROOT, site); const port = String(await freePort()); const test = createRequire(path.join(cwd, 'package.json')).resolve('@playwright/test/cli'); // the site's own, else the root's
  const units = await run('npm', ['test'], { cwd, log: `${site}-units.log` });
  say(units.code === 0, site, units.ms, units.code ? `units: .check/${site}-units.log` : 'units');
  if (site === 'research') { const b = await run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error'], { cwd, log: 'research-build.log' }); if (b.code) { say(false, site, b.ms, 'build: .check/research-build.log'); return; } }
  const r = await run(process.execPath, [test, 'test', '-c', 'playwright.config.js', '--reporter=line', `--workers=${Math.max(2, CORES - 1)}`], { cwd, log: `${site}-specs.log`, env: { [`${site.toUpperCase()}_E2E_PORT`]: port, PLAYWRIGHT_OUTPUT_DIR: path.join(WORK, `pictures-${site}`) } });
  const sum = [...r.text.matchAll(/^\s+(\d+ (?:passed|failed|flaky|skipped|did not run))/gm)].map((m) => m[1]).join(', ');
  say(r.code === 0, site, r.ms, `specs: ${sum || `.check/${site}-specs.log`}`);
  if (r.code) for (const m of [...r.text.matchAll(/^\s+\d+\) (.+)$/gm)].slice(0, 12)) console.log(`    ${m[1].slice(0, 200)}`);
}

/** The new and edited tests of this branch against the code it left: each must fail there, and for its own reason. */
async function proveOld({ paths, base, plan, workers }) {
  const from = git('merge-base', 'HEAD', base);
  const before = (p) => (git('ls-tree', '--name-only', from, '--', p) ? git('show', `${from}:${p}`) : '');
  const fresh = paths.filter((p) => /^tests\/(e2e\/[\w-]+\.spec\.js|unit\/[\w-]+\.test\.mjs)$/.test(p) && fs.existsSync(path.join(ROOT, p)))
    .map((p) => ({ p, titles: newTests(read(p), before(p)) })).filter((f) => f.titles.length);
  if (!fresh.length) { console.log('No new or edited test in this change. A fix without a guard comes back.'); return 1; }
  const old = await oldTree(base);
  const rows = [];
  const units = fresh.filter((f) => f.p.startsWith('tests/unit/'));
  if (units.length) {
    // The new tests, and the helpers that are new with them, beside the old sources. The set-up of the unit suite stays the old one.
    for (const p of git('ls-files', '--cached', '--others', '--exclude-standard', 'tests').split('\n')) if (fs.existsSync(path.join(ROOT, p)) && (units.some((f) => f.p === p) || !before(p))) { fs.mkdirSync(path.dirname(path.join(old, p)), { recursive: true }); fs.copyFileSync(path.join(ROOT, p), path.join(old, p)); }
    for (const { p, titles } of units) {
      const r = await run(process.execPath, ['--import', './tests/unit/setup-generated.mjs', '--test', '--test-reporter=spec', p], { cwd: old, log: `old-${path.basename(p)}.log` });
      const failed = failedUnits(r.text);
      for (const t of titles) {
        const named = titlePattern(t); const at = failed.findIndex((l) => new RegExp(`${named}$`).test(l)); const passed = new RegExp(`^\\s*✔ ${named}`, 'm').test(r.text);
        rows.push({ where: p, title: t, failed: at >= 0, skipped: at < 0 && !passed, why: at >= 0 ? [failed[at + 1]?.trim() || ''] : passed ? [] : [`the file does not load there: ${/^(?:\w*Error|.*does not provide an export).*$/m.exec(r.text)?.[0].replaceAll(old, '').slice(0, 160) || 'see its log'}`] });
      }
    }
  }
  const e2e = fresh.filter((f) => f.p.startsWith('tests/e2e/'));
  for (const kind of ['plain', 'connected']) {
    const files = e2e.filter((f) => Object.values(plan.runs[kind]).flat().includes(path.basename(f.p)));
    if (!files.length) continue;
    await oldTree(base, kind);
    const r = await browse({ engines: { 'chromium-mobile': files.map((f) => path.basename(f.p)) }, dist: `dist-${kind}`, cwd: old, label: `old-${kind}`, workers, grep: files.flatMap((f) => f.titles.map(titlePattern)).join('|') });
    for (const f of files) for (const title of f.titles) { const own = r.tests.filter((x) => x.file === path.basename(f.p) && new RegExp(`${titlePattern(title)}$`).test(x.title)); const t = own.find((x) => !x.ok) || own[0]; rows.push({ where: f.p, title, failed: Boolean(t && !t.ok), skipped: !t || t.status === 'skipped', why: t?.error || [] }); }
  }
  for (const r of rows) { console.log(`${r.failed ? '✓ fails' : r.skipped ? '? did not run' : '✗ passes'} on the old code: ${r.where} ${r.title}`); for (const l of new Set([...r.why.slice(0, 4), ...r.why.slice(-1)])) console.log(`      ${l}`); }
  const idle = rows.filter((r) => !r.failed).length;
  console.log(idle ? `\n${idle} of ${rows.length} new or edited tests say nothing about the old code. A rule kept for later may; a guard of a fix may not.` : `\nall ${rows.length} new or edited tests fail on the old code. Read why: it must be the bug, not a missing helper.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).then((code) => process.exit(code), (error) => { console.error(error.message); process.exit(2); });
