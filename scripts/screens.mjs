#!/usr/bin/env node
// npm run screens [-- --site=vetmock,vca --size=phone,desktop --scheme=light,dark --engine=webkit
//                    --look=classic --only=<part of a screen's id> --full --scan --build --out=<dir>]
//
// Opens every screen of the four sites (scripts/lib/screens.mjs, the one list) with a modeled student in
// it, keeps a picture of each and, with --scan, reads each with the defect sweep's detectors
// (tests/e2e/lib/defects.js). Without options: the main app on a phone, light, Chromium.
//
//   --build        build the sites asked for first (needed once, and after a change)
//   --full         the whole page in the picture, not only the first screen
//   --night[=<n>]  tonight's rounds from the registry instead of the options above
//   --at=<ISO>     pin the page's clock and its dice and hold the motion still, so two pictures of one
//                  build are the same picture (what scripts/screens-diff.mjs compares)
//   --strict       read the sites marked clean in the registry with the detectors, and fail on anything they find
//   --root=<dir>   take the built sites from another checkout (the "before" of a comparison)
//   --with=<file>  a module exporting route(context), for a machine that has to answer some hosts itself
//
// Output: <out>/<site>/<size>-<scheme>-<look>-<engine>/<screen>.png and <out>/screens.json, one row a
// screen: its picture, how long it took, its console errors and what the detectors found. It fails when
// a screen could not be opened at all and, with --strict, when a screen of a clean site has a finding.
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as playwright from '@playwright/test';
import { ENGINES, LOOKS, SCHEMES, SITES, SIZES, nightRounds, within } from './lib/screens.mjs';
import { VISITS } from '../tests/e2e/lib/sites.js';
import { isNoise } from '../tests/e2e/lib/routes.js';
import { ALLOW } from '../tests/e2e/lib/defect-allow.js';
import * as D from '../tests/e2e/lib/defects.js';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const has = (name) => args.some((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const pick = (name, all, fallback) => {
  const wanted = opt(name, fallback).split(',').flatMap((v) => (v === 'all' ? all : [v]));
  const wrong = wanted.filter((v) => !all.includes(v));
  if (wrong.length) { console.error(`screens: --${name} knows ${all.join(', ')}; not ${wrong.join(', ')}`); process.exit(2); }
  return wanted;
};

const ROOT = path.resolve(opt('root', HERE));
const OUT = path.resolve(opt('out', path.join(HERE, 'test-results', 'screens')));
const ONLY = opt('only', '').split(',').filter(Boolean);
const AT = opt('at', '');
const STRICT = has('strict');
const scans = (site) => has('scan') || (STRICT && SITES[site].clean);
const DAY = Math.floor(Date.now() / 86_400_000);
const READY_MS = 20_000;

const rounds = has('night')
  ? nightRounds(Number(opt('night', DAY)))
  : pick('site', Object.keys(SITES), 'vetmock').flatMap((site) => pick('engine', ENGINES, 'chromium').flatMap((engine) => pick('size', Object.keys(SIZES), 'phone')
    .flatMap((size) => pick('scheme', SCHEMES, 'light').flatMap((scheme) => pick('look', Object.keys(LOOKS), 'plain')
      .filter((look) => SITES[site].looks.includes(look)).map((look) => ({ site, engine, size, scheme, look }))))));

// Each site as its screens need it: the main app with sign-in switched on (its database is answered by
// the visit, and the key is not a key), VCA with its own in-memory community.
const BUILDS = {
  vetmock: [['node', ['scripts/regen-mochi-poses.mjs']], ['node', ['scripts/regen-latest-changelog.mjs']], ['npx', ['vite', 'build', '--outDir', 'dist-connected'], { VITE_SUPABASE_URL: 'https://mpovsdzdggvksmeehqfj.supabase.co', VITE_SUPABASE_ANON_KEY: 'ci-placeholder-not-a-real-key' }]],
  vca: [['npm', ['run', 'bank']], ['npx', ['vite', 'build', '--outDir', 'dist-screens'], { VITE_COMMUNITY: 'demo' }]],
  ai: [['npm', ['run', 'build']]],
  research: [['npm', ['run', 'build']]],
};
if (has('build')) {
  for (const site of new Set(rounds.map((r) => r.site))) {
    for (const [cmd, argv, env] of BUILDS[site]) {
      const cwd = path.join(ROOT, SITES[site].dir);
      if (!existsSync(path.join(cwd, 'node_modules'))) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
      const r = spawnSync(cmd, argv, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' });
      if (r.status) { console.error(`screens: ${site} did not build`); process.exit(2); }
    }
  }
}

// A static server that answers a page's address with the site's one page, as Vercel's rewrites do.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.pdf': 'application/pdf' };
async function serve(dist) {
  const file = (p) => { const f = path.join(dist, p); return f.startsWith(dist) && existsSync(f) && statSync(f).isFile() ? f : null; };
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = file(p) || file(path.join(p, 'index.html')) || (path.extname(p) ? null : file('index.html'));
    if (!f) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    createReadStream(f).pipe(res);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

const extra = opt('with', '') ? await import(pathToFileURL(path.resolve(opt('with', ''))).href) : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rows = [];

async function look(page, screen, round, base, made, said) {
  const visit = VISITS[round.site];
  const size = SIZES[round.size];
  const errors = page.__errors; errors.length = 0;
  const started = Date.now();
  const target = screen.path.replace(/\{(\w+)\}/g, (all, key) => made[key] ?? all);
  const row = { site: round.site, screen: screen.id, path: target, ...round, errors: [], findings: [] };
  let ready = false;
  try {
    await page.goto(base + target, { waitUntil: 'domcontentloaded' });
    while (!ready && Date.now() - started < READY_MS) { ready = await visit.ready(page); if (!ready) await sleep(200); }
    if (screen.act) await visit.act(page, screen.act, said);
    await page.evaluate(() => document.fonts.ready.then(() => null)).catch(() => {});
    await sleep(1200);
  } catch (error) { row.failed = String(error.message || error).split('\n')[0].slice(0, 200); }
  if (!ready) row.findings.push({ detector: 'stuck', detail: `not drawn after ${READY_MS / 1000} s`, a: { sig: 'main', text: '' } });
  // A long page brings its pictures in as it is read, so read it once before looking.
  await page.evaluate(async () => {
    const tall = Math.min(document.documentElement.scrollHeight, 12_000);
    for (let y = 0; y < tall; y += 500) { window.scrollTo(0, y); await new Promise((r) => { setTimeout(r, 50); }); }
    window.scrollTo(0, 0);
  }).catch(() => {});
  await sleep(300);
  const dir = path.join(OUT, round.site, `${round.size}-${round.scheme}-${round.look}-${round.engine}`);
  mkdirSync(dir, { recursive: true });
  row.picture = path.relative(OUT, path.join(dir, `${screen.id}.png`));
  try {
    // With a pinned clock the pictures are compared, so one is kept only once the page has come to rest:
    // two in a row the same and nothing on it that says it is loading. A screen that never comes to rest
    // (the offline game) says so and is not compared.
    const shoot = () => page.screenshot({ fullPage: has('full'), animations: 'disabled', timeout: 20_000 });
    const loading = () => page.evaluate(() => /กำลัง[^\n]{0,40}(\.\.\.|…)|Loading/.test(document.body.innerText)).catch(() => false);
    for (let i = 0; AT && i < 40 && await loading(); i += 1) await new Promise((done) => { setTimeout(done, 250); });
    let shot = await shoot();
    for (let i = 0; AT && i < 8; i += 1) {
      await new Promise((done) => { setTimeout(done, 250); });
      const next = await shoot();
      row.moving = !next.equals(shot);
      shot = next;
      if (!row.moving) break;
    }
    writeFileSync(path.join(dir, `${screen.id}.png`), shot);
  } catch (error) { row.failed ??= String(error.message).split('\n')[0]; }
  if (scans(round.site)) {
    row.findings.push(...await page.evaluate(D.scanPage, { touch: size.touch }).catch(() => []));
    row.findings.push(...await page.evaluate(D.scanUnderBars).catch(() => []));
    row.findings.push(...(await page.evaluate(D.scanContrast, {}).catch(() => ({ findings: [] }))).findings);
  }
  for (const text of errors) row.findings.push({ detector: 'console', detail: text, a: { sig: 'console', text: text.slice(0, 60) } });
  row.findings = row.findings.filter((f) => !D.allowedBy(ALLOW, { ...f, route: target, state: 'settled' }))
    .map((f) => ({ ...f, signature: D.signature(f) }));
  row.errors = [...errors];
  row.ms = Date.now() - started;
  return row;
}

// Playwright puts no limit on a page.evaluate, so one page that stops answering held the whole run until the
// job's own limit (23 Dec 2026: 20 minutes on one screen). A screen that takes longer than this is a finding.
const SCREEN_MS = 90_000;
async function lookAt(page, screen, round, base, made, said) {
  const row = await within(SCREEN_MS, look(page, screen, round, base, made, said))
    .catch((error) => ({ site: round.site, screen: screen.id, path: screen.path, ...round, errors: [], findings: [], failed: error.message }));
  rows.push(row);
}
const shut = (what) => within(15_000, what.close()).catch(() => {});

// Runs in the page when the clock is pinned: the same "random" questions, seeds and ids every time.
function loadDice() {
  let n = 0x2f6e2b1;
  const next = () => { n = (Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0; return (n ^ (n >>> 12)) >>> 0; };
  Math.random = () => next() / 2 ** 32;
  const fill = (list) => { const bytes = new Uint8Array(list.buffer, list.byteOffset, list.byteLength); for (let i = 0; i < bytes.length; i += 1) bytes[i] = next() & 255; return list; };
  Object.defineProperty(crypto, 'getRandomValues', { configurable: true, value: fill });
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => {
    const b = fill(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  } });
}

async function newPage(browser, round, base, as) {
  const size = SIZES[round.size];
  const phone = size.touch && Math.min(size.width, size.height) < 500;
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height }, colorScheme: round.scheme, hasTouch: size.touch,
    ...(round.engine === 'firefox' ? {} : { isMobile: size.touch }),
    ...(phone && round.engine !== 'firefox' ? { userAgent: playwright.devices['iPhone 13'].userAgent } : {}),
    deviceScaleFactor: Number(opt('scale', 1)), locale: 'th-TH', timezoneId: 'Asia/Bangkok', serviceWorkers: 'block',
    ...(AT ? { reducedMotion: 'reduce' } : {}),
  });
  if (AT) await context.addInitScript(loadDice);
  const now = AT ? Date.parse(AT) : Date.now();
  const said = await VISITS[round.site].open(context, { origin: base, as, look: round.look, now });
  if (extra) await extra.route(context);
  const page = await context.newPage();
  if (AT) await page.clock.install({ time: new Date(now) });
  page.setDefaultTimeout(READY_MS);
  const errors = page.__errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
  page.on('console', (m) => {
    if (m.type() !== 'error' || /^Failed to load resource/i.test(m.text()) || isNoise(m.text())) return;
    errors.push(m.text().slice(0, 300));
  });
  return { context, page, said };
}

async function runRound(round) {
  const site = SITES[round.site];
  const dist = path.join(ROOT, site.dist);
  if (!existsSync(path.join(dist, 'index.html'))) throw new Error(`no ${site.dist}: run with --build`);
  const { base, close } = await serve(dist);
  const browser = await playwright[round.engine].launch();
  const screens = site.screens.filter((s) => !ONLY.length || ONLY.some((o) => (o.startsWith('=') ? s.id === o.slice(1) : s.id.includes(o))));
  const { make } = VISITS[round.site];
  try {
    const alone = make ? screens.filter((s) => s.as === 'visitor') : screens;
    const queue = [...alone];
    const one = async () => {
      for (let screen = queue.shift(); screen; screen = queue.shift()) {
        const { context, page, said } = await newPage(browser, round, base, screen.as);
        await lookAt(page, screen, round, base, {}, said);
        await shut(context);
      }
    };
    // What a student makes once (a result, a project) lives in one tab, so the rest are read in it.
    const together = async () => {
      const rest = screens.filter((s) => !alone.includes(s));
      if (!rest.length) return;
      const { context, page } = await newPage(browser, round, base);
      let made = {};
      try { made = await within(2 * SCREEN_MS, make(page, base)); } catch (error) { rows.push({ ...round, screen: '(set-up)', failed: String(error.message).split('\n')[0], findings: [], errors: [] }); }
      let deaf = false; // the tab they share stopped answering, so the rest would each wait the whole limit
      for (const screen of rest) {
        if (deaf) rows.push({ site: round.site, screen: screen.id, path: screen.path, ...round, errors: [], findings: [], failed: 'not opened: the tab stopped answering on an earlier screen' });
        else { await lookAt(page, screen, round, base, made); deaf = /^no answer within/.test(rows.at(-1).failed || ''); }
      }
      await shut(context);
    };
    await Promise.all([together(), ...Array.from({ length: make ? 1 : Number(opt('workers', 3)) }, one)]);
  } finally {
    await shut(browser);
    close();
  }
}

mkdirSync(OUT, { recursive: true });
for (const round of rounds) {
  const started = Date.now(); const before = rows.length;
  await runRound(round);
  const mine = rows.slice(before);
  const count = (list) => list.reduce((n, r) => n + r.findings.length, 0);
  console.log(`${round.site} ${round.size} ${round.scheme} ${round.look} ${round.engine}: ${mine.length} screens, ${count(mine)} findings, ${Math.round((Date.now() - started) / 1000)} s`);
}
const failed = rows.filter((r) => r.failed);
writeFileSync(path.join(OUT, 'screens.json'), `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
for (const r of failed) console.error(`screens: ${r.site} ${r.screen} (${r.size} ${r.scheme} ${r.engine}): ${r.failed}`);
const unclean = !STRICT ? [] : rows.filter((r) => SITES[r.site].clean).flatMap((r) => {
  const where = `${r.site} ${r.screen} (${r.size}, ${r.scheme})`;
  return [...(r.failed ? [`${where}: ${r.failed}`] : []), ...r.findings.map((f) => `${where}: ${f.detector}, ${f.detail}: ${f.a?.sig || ''} "${(f.a?.text || '').slice(0, 60)}"`)];
});
for (const line of unclean) console.error(`not clean: ${line}`);
process.exit(failed.length || unclean.length ? 1 : 0);
