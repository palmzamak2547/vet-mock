#!/usr/bin/env node
// A walk with no plan: open a screen and press whatever is there, read by the defect detectors at every step.
//
//   npm run hunt:walk                                    one minute on vetmock at 480 x 960, Chromium
//   npm run hunt:walk -- --size=1133x687 --engine=webkit --seed=40
//   npm run hunt:walk -- --site=vca --walks=20 --secs=300
//
// The sweeps open a screen and look at it. A student arrives with a menu open, half a word in the search box,
// the signal gone, the theme changed on the way, or by Back from somewhere else: this goes there. It presses,
// types (very long words, markup, numbers past the end), goes back, reloads, drops the signal and brings it back.
// It reads at each step:
//   walk       a page that threw, went blank, showed an error card, wrote "undefined" or "NaN", grew wider than
//              the screen, or would not scroll with nothing open over it
//   the rest   what tests/e2e/lib/defects.js finds on any screen (docs/rules/tests.md)
// A walk is made again by its number: the same --seed takes the same steps on the same build. The account and
// every answer are modelled (tests/e2e/lib/sites.js), and nothing leaves this machine.
//
//   --site=vetmock|vca|ai|research   --size=<a name in screens.mjs, or WxH>   --engine=chromium|webkit|firefox
//   --seed=1 --walks=8 --steps=60    --secs=60 (the whole run ends then)      --loss=0.1 (scripts that never arrive)
//   --out=work/walk   screens.json and a picture of each finding, the shape scripts/screens-night.mjs reads
//   --dist=<folder>   another build of the site; --with=<module> its route(context) answers for more hosts
//   --join=<folder>   adds what was found to that run of scripts/screens.mjs
//   --strict          exit 1 when a page threw or went blank
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ENGINES, SITES, SIZES, sweepSizes, within } from './lib/screens.mjs';
import { serve } from './lib/serve-dist.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The dice of one walk: the same seed throws the same numbers. */
export function dice(seed) {
  let x = Math.imul(seed, 2654435761) >>> 0;
  return () => { x = (Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return ((x ^ (x >>> 12)) >>> 0) / 2 ** 32; };
}

/** What the next step is: mostly a press, now and then what a phone does to a page. */
export function nextStep(r) {
  if (r < 0.05) return 'back';
  if (r < 0.075) return 'reload';
  if (r < 0.095) return 'signal';
  if (r < 0.11) return 'theme';
  if (r < 0.15) return 'scroll';
  return 'press';
}

/** The words of a page that no page should show. A sentence about a null hypothesis is not one of them. */
export function brokenWords(text) {
  const read = String(text).replace(/(null|undefined) hypothes[ie]s/gi, '');
  const at = /(^|[^a-zA-Z_])(undefined|NaN|\[object Object\]|Invalid Date|null)(?![a-zA-Z_])/.exec(read);
  return at ? read.slice(Math.max(0, at.index - 40), at.index + 40).replace(/\s+/g, ' ') : '';
}

const LONG = `${'ข้อความยาวมากไม่มีวรรค'.repeat(14)}${' W'.repeat(20)}${'supercalifragilistic'.repeat(4)}`;
// The words of the error cards, of the four sites. tests/unit/walk.test.mjs holds them to src/components/ErrorBoundary.jsx.
export const CRASH = /หน้านี้(?:ขัดข้อง|มีปัญหา|เปิดไม่สำเร็จ|ยังมาไม่ครบ)|เกิดข้อผิดพลาดที่ไม่คาดคิด|เปิดหน้านี้ไม่สำเร็จ|This page crashed|Part of this page hasn't arrived|Something went wrong/;
// Honest while the walk itself holds the scripts back; a page that crashed never is.
const LOST = /ยังมาไม่ครบ|hasn't arrived/;

// In the page: one control a finger can reach, picked by a number from 0 to 1.
function pick(f) {
  const reach = [...document.querySelectorAll('button, a[href], input, textarea, select, [role="button"], [role="tab"], [role="radio"], [role="switch"], summary, label')].filter((e) => {
    const q = e.getBoundingClientRect();
    if (q.width < 4 || q.height < 4 || q.bottom < 0 || q.top > innerHeight || e.disabled) return false;
    const t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, q.left + q.width / 2)), Math.min(innerHeight - 1, Math.max(0, q.top + q.height / 2)));
    return t && (e.contains(t) || t.contains(e));
  });
  const e = reach[Math.floor(f * reach.length)];
  if (!e) return null;
  const q = e.getBoundingClientRect();
  return {
    x: Math.min(innerWidth - 2, Math.max(1, q.left + q.width / 2)), y: Math.min(innerHeight - 2, Math.max(1, q.top + q.height / 2)),
    name: (e.getAttribute('aria-label') || e.innerText || e.placeholder || e.name || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 34),
    tag: e.tagName, type: e.type || '', href: e.href || '',
  };
}

// In the page: what a finished page never is.
function state() {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 20 && getComputedStyle(e).visibility !== 'hidden'; };
  const open = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"],[aria-modal="true"],dialog[open],.vmx-fs-target.is-fullscreen')].some(seen);
  const body = getComputedStyle(document.body);
  const held = (/hidden|clip/.test(body.overflowY) && document.documentElement.scrollHeight > innerHeight + 40) || body.position === 'fixed';
  return { text: document.body.innerText || '', over: document.documentElement.scrollWidth - innerWidth, locked: held && !open };
}

export async function walk({ site = 'vetmock', size = 'phone-wide', engine = 'chromium', seed = 1, walks = 8, steps = 60, secs = 60, loss = 0, same = [], out = path.join(ROOT, 'work', 'walk'), dist = path.join(ROOT, SITES[site].dist), extra = null, log = console.log }) {
  const [playwright, { VISITS }, D, { ALLOW }] = await Promise.all([
    import('@playwright/test'), import('../tests/e2e/lib/sites.js'), import('../tests/e2e/lib/defects.js'), import('../tests/e2e/lib/defect-allow.js'),
  ]);
  const box = SIZES[size] || Object.values(sweepSizes(size))[0];
  if (!existsSync(path.join(dist, 'index.html'))) throw new Error(`no ${path.relative(ROOT, dist)}: npm run screens -- --site=${site} --size=phone --only==home --build makes it`);
  mkdirSync(out, { recursive: true });
  const { base, close } = await serve(dist);
  const browser = await playwright[engine].launch();
  const ends = Date.now() + secs * 1000;
  const found = new Map();
  const screens = SITES[site].screens.filter((s) => !/\{/.test(s.path) && s.as !== 'visitor');
  let taken = 0;

  async function one(number) {
    const roll = dice(number);
    const scheme = number % 2 ? 'light' : 'dark';
    const context = await browser.newContext({
      viewport: { width: box.width, height: box.height }, hasTouch: true, colorScheme: scheme, deviceScaleFactor: 1,
      ...(engine === 'firefox' ? {} : { isMobile: true, userAgent: playwright.devices[box.width < 700 ? 'iPhone 13' : 'iPad Mini'].userAgent }),
      locale: 'th-TH', timezoneId: 'Asia/Bangkok', serviceWorkers: 'block',
    });
    await VISITS[site].open(context, { origin: base, as: 'student', look: 'plain', now: Date.now() });
    if (extra) await extra.route(context);
    if (loss) await context.route(/\/assets\/[^?]+\.js/, (route) => (roll() < loss ? route.abort('connectionreset') : route.continue()));
    const page = await context.newPage();
    context.on('page', (other) => { if (other !== page) other.close().catch(() => {}); });
    page.on('dialog', (d) => d.accept().catch(() => {}));
    const threw = [];
    page.on('pageerror', (e) => threw.push(String(e.stack || e.message).split('\n').slice(0, 2).join(' ').slice(0, 260)));
    const trail = [];
    let offline = false;

    const keep = async (f) => {
      const at = new URL(page.url()).pathname;
      const key = f.signature || `${f.detector}|${String(f.detail).replace(/\d+/g, '#').slice(0, 120)}`;
      const was = found.get(key);
      if (was) { was.times += 1; return; }
      const picture = `${site}-${box.width}x${box.height}-${engine}-${number}-${trail.length}.png`;
      found.set(key, { ...f, times: 1, at, scheme, seed: number, step: trail.length, trail: trail.slice(-5), picture });
      await page.screenshot({ path: path.join(out, picture), animations: 'disabled', timeout: 10_000 }).catch(() => {});
    };
    const broke = (detail) => keep({ detector: 'walk', detail: `${detail}${offline ? ' (signal gone)' : ''}`, a: { sig: detail.replace(/\d+/g, 'N').slice(0, 80), text: '' } });
    const open = async () => {
      const to = screens[Math.floor(roll() * screens.length)].path;
      trail.push(`open ${to}`);
      await page.goto(base + to, { waitUntil: 'domcontentloaded', timeout: 20_000 }).catch(() => {});
      await page.waitForTimeout(1800);
    };

    const act = async (step) => {
      if (step === 'back') { await page.goBack({ timeout: 4000, waitUntil: 'commit' }).catch(() => {}); if (!page.url().startsWith(base)) await open(); return 'Back'; }
      if (step === 'reload') { if (!offline) await page.reload({ timeout: 8000, waitUntil: 'domcontentloaded' }).catch(() => {}); return 'reload'; }
      if (step === 'signal') { offline = !offline; await context.setOffline(offline); return offline ? 'signal gone' : 'signal back'; }
      if (step === 'theme') { await page.emulateMedia({ colorScheme: roll() < 0.5 ? 'dark' : 'light' }); return 'theme'; }
      if (step === 'scroll') { await page.evaluate((f) => window.scrollTo(0, f * document.documentElement.scrollHeight), roll()); return 'scroll'; }
      const it = await page.evaluate(pick, roll());
      if (!it) { await page.waitForTimeout(400); return '(nothing to press)'; }
      if (it.type === 'file' || /^(mailto|tel|line):/.test(it.href) || (it.href && !it.href.startsWith(base) && !it.href.startsWith('javascript:'))) return `(left alone) ${it.name}`;
      await page.touchscreen.tap(it.x, it.y);
      if (/INPUT|TEXTAREA/.test(it.tag) && !/checkbox|radio|range|color|button|submit/.test(it.type)) {
        const words = it.type === 'number' ? '999999' : it.type === 'date' ? '' : roll() < 0.5 ? LONG : '<b>&amp; 0';
        if (words) await page.keyboard.insertText(words);
        return `type in ${it.name}`;
      }
      if (roll() >= 0.15) return it.name;
      await page.touchscreen.tap(it.x, it.y);
      return `twice ${it.name}`;
    };

    const read = async () => {
      // Some rows lead to a sister site, which this machine does not serve: what stands there is nobody's page.
      if (!page.url().startsWith(base)) { await open(); return; }
      let s = await page.evaluate(state).catch(() => null);
      if (!s) return;
      const odd = (x) => x.text.trim().length < 15 || x.locked || x.over > 1 || brokenWords(x.text);
      // Between two screens a page is all of these for a moment, so it is asked again.
      if (odd(s)) { await page.waitForTimeout(s.text.trim().length < 15 ? 6000 : 1500); s = await page.evaluate(state).catch(() => null) || s; }
      const blank = s.text.trim().length < 15;
      let crash = CRASH.exec(s.text);
      // A page whose scripts were lost asks for them again when the signal is back; it has a moment for that.
      if (crash && LOST.test(crash[0]) && !offline && !loss) { await page.waitForTimeout(6000); s = await page.evaluate(state).catch(() => null) || s; crash = CRASH.exec(s.text); }
      if (blank) await broke('blank');
      if (crash && !(LOST.test(crash[0]) && (offline || loss))) await broke(`an error card: ${s.text.slice(crash.index, crash.index + 120).replace(/\s+/g, ' ')}`);
      if (brokenWords(s.text)) await broke(`says "${brokenWords(s.text)}"`);
      if (s.over > 1) await broke(`${s.over} px wider than the screen`);
      if (s.locked) await broke('will not scroll, and nothing is open over it');
      if (blank || crash) { if (offline) { offline = false; await context.setOffline(false); } await open(); }
    };

    await open();
    for (let i = 0; i < steps && Date.now() < ends && !page.isClosed(); i += 1) {
      let label;
      try { label = await act(nextStep(roll())); } catch (error) { label = `(could not) ${String(error.message).split('\n')[0].slice(0, 60)}`; }
      trail.push(label);
      taken += 1;
      await page.waitForTimeout(500 + roll() * 500);
      if (!offline) {
        for (const f of await page.evaluate(D.scanPage, { touch: true }).catch(() => [])) {
          if (!D.allowedBy(ALLOW, { ...f, route: new URL(page.url()).pathname, state: 'settled' })) await keep({ ...f, signature: D.signature(f) });
        }
      }
      for (const text of threw.splice(0)) await broke(`threw ${text}`);
      await read();
    }
    await context.close().catch(() => {});
  }

  for (let n = seed; n < seed + walks && Date.now() < ends; n += 1) {
    await within(secs * 1000 + 30_000, one(n)).catch((error) => log(`walk ${n}: ${error.message}`));
  }
  await within(15_000, browser.close()).catch(() => {});
  await close();

  // Everything that decides the steps, and time enough to reach the last of them.
  const again = (f) => [`npm run hunt:walk -- --site=${site} --size=${size} --engine=${engine} --seed=${f.seed} --walks=1 --secs=600`, ...same].join(' ');
  const rows = [...found.values()].map((f) => ({
    site, size, engine, scheme: f.scheme, look: 'plain', screen: `walk ${f.at}`, path: f.at, errors: [], picture: f.picture, again: again(f), trail: f.trail,
    findings: [{ detector: f.detector, detail: `${f.detail}, after ${f.trail.slice(-3).join(' > ')}`, a: f.a, signature: f.signature, times: f.times }],
  }));
  writeFileSync(path.join(out, 'screens.json'), `${JSON.stringify(rows, null, 1)}\n`);
  return { found: [...found.values()].sort((a, b) => (a.detector === 'walk' ? -1 : 0) - (b.detector === 'walk' ? -1 : 0) || b.times - a.times), taken, rows };
}

/**
 * Adds what broke on the walk to the look at every screen, so one ledger and one issue hold both. What the
 * detectors read on the way stays in the walk's own folder: a walk is somewhere else every night, and a list
 * that changes by chance is a list nobody reads.
 */
export function join(into, from) {
  const file = path.join(into, 'screens.json');
  const rows = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  const walked = JSON.parse(readFileSync(path.join(from, 'screens.json'), 'utf8')).filter((r) => r.findings[0].detector === 'walk')
    .map((r) => ({ ...r, screen: 'walk', picture: path.relative(into, path.join(from, r.picture)) }));
  writeFileSync(file, `${JSON.stringify([...rows, ...walked], null, 1)}\n`);
  return walked.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opt = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  const site = opt('site', 'vetmock');
  const engine = opt('engine', 'chromium');
  if (!SITES[site] || !ENGINES.includes(engine)) { console.error(`walk: --site is one of ${Object.keys(SITES).join(', ')}; --engine one of ${ENGINES.join(', ')}`); process.exit(2); }
  const out = path.resolve(opt('out', path.join(ROOT, 'work', 'walk')));
  const size = opt('size', 'phone-wide');
  const run = await walk({
    site, engine, size, out, seed: Number(opt('seed', 1)), walks: Number(opt('walks', 8)), steps: Number(opt('steps', 60)), secs: Number(opt('secs', 60)), loss: Number(opt('loss', 0)),
    ...(opt('dist', '') ? { dist: path.resolve(opt('dist', '')) } : {}),
    same: process.argv.slice(2).filter((a) => /^--(steps|loss|dist|with)=/.test(a)),
    extra: opt('with', '') ? await import(pathToFileURL(path.resolve(opt('with', ''))).href) : null,
  });
  for (const f of run.found) {
    console.log(`${f.detector}, ${f.times}x, ${f.at}, walk ${f.seed} step ${f.step} (${f.scheme}): ${f.detail}`);
    console.log(`   ${f.detector === 'walk' ? 'the page' : f.a?.sig || ''}${f.a?.text ? ` "${String(f.a.text).slice(0, 40)}"` : ''}\n   after ${f.trail.join(' > ')}\n   ${path.relative(process.cwd(), path.join(out, f.picture))}`);
  }
  console.log(`${site} ${size} ${engine}: ${run.taken} steps, ${run.found.length} findings`);
  if (opt('join', '')) console.log(`${join(path.resolve(opt('join', '')), out)} added to ${opt('join', '')}`);
  process.exit(process.argv.includes('--strict') && run.found.some((f) => f.detector === 'walk' && /^(threw|blank)/.test(f.detail)) ? 1 : 0);
}
