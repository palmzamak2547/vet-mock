#!/usr/bin/env node
// Is the version students are getting the one that was just released, and do the main paths work on it?
//
//   npm run live:check                       the four sites as they are now
//   npm run live:check -- --site=vetmock --sha=<commit>[,<another that is also right>]
//   npm run live:check -- --base=http://127.0.0.1:4173 --site=vetmock      the same steps on a local build
//
// It only reads. Every request that could write is refused before it leaves the browser (anything but GET
// and HEAD, every socket, and the database's host altogether), and it signs in to nothing: the
// sample question, the way in, the app's largest files, one wiki page, and each other site's front page, on a
// phone. A few seconds a site and no polling loop: production answers a loop with a challenge page (8 Nov
// 2026), so the served commit is asked for at most three times, 20 s apart.
// .github/workflows/after-deploy.yml runs it after each production deployment.
import { createHash } from 'node:crypto';
import { chromium, devices } from '@playwright/test';
import { SITES } from './lib/screens.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = '') => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const sites = (opt('site') || Object.keys(SITES).join(',')).split(',');
const wanted = opt('sha').split(',').filter(Boolean);
const WAIT = 25_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const student = () => {
  try {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  } catch { /* storage refused */ }
};
const first = (page, sel) => page.locator(sel).first().waitFor({ state: 'visible', timeout: WAIT });

/** Each site's own sign-in button, drawn where Google's script cannot run or its button does not come. */
export const OWN_BUTTON = { vetmock: '.vmx-gate-primary', vca: '.cwall-google', ai: '.wall-google', research: '.rs-wall-google' };

/** The sign-in button, whole: Google's or the site's own. `open` is what a build without a database shows in its
 *  place, and nothing the wall itself draws while it is still checking the account. */
async function door(page, site, open) {
  const way = page.locator(`iframe[src*="accounts.google.com/gsi/button"], ${OWN_BUTTON[site]}, ${open}`).first();
  await way.waitFor({ state: 'visible', timeout: WAIT });
  const { width, height } = await way.boundingBox();
  if (width < 200 || height < 40) throw new Error(`the sign-in button is ${Math.round(width)} by ${Math.round(height)} px`);
}

/** What a student does first on each site. Each step reads one page. */
export const STEPS = {
  vetmock: [
    // The four sites are behind the students' sign-in, so nothing here opens a question set: the sample question
    // on the front page runs without an account, the door shows, and the app's files are served whole.
    ['the front page, and its sample question answered', async (page, base) => {
      await page.goto(base);
      await first(page, 'h1');
      await page.locator('.lp-qcard .lp-opt').first().click({ timeout: WAIT });
      await page.locator('.lp-qcard').getByRole('button', { name: 'ตรวจคำตอบ' }).click({ timeout: WAIT });
      await first(page, '.lp-qcard-verdict');
    }],
    ['the way in', async (page, base) => {
      await page.addInitScript(student);
      await page.goto(`${base}/app`);
      await door(page, 'vetmock', '#main[data-view="home"]');
    }],
    ['the largest files of the app, as built', async (page, base) => {
      const { files } = await page.request.get(`${base}/app-bundle.json`).then((r) => r.json());
      const big = files.filter(([name]) => /^assets\/.*\.js$/.test(name)).sort((a, b) => b[2] - a[2]).slice(0, 8);
      if (big.length < 8) throw new Error('app-bundle.json names no app');
      for (const [name, hash] of big) {
        const got = await page.request.get(`${base}/${name}`);
        if (!got.ok() || createHash('sha256').update(await got.body()).digest('base64url') !== hash) throw new Error(`${name} is missing or not the file that was built (${got.status()})`);
      }
    }],
    ['a wiki page', async (page, base) => { await page.goto(`${base}/wiki/com5/rabies`); await first(page, 'h1'); }],
  ],
  vca: [
    ['the front page', async (page, base) => { await page.goto(base); await first(page, 'main h1'); }],
    ['the way in', async (page, base) => { await page.goto(`${base}/bank`); await door(page, 'vca', '.bk'); }],
  ],
  ai: [['the way in', async (page, base) => { await page.goto(base); await door(page, 'ai', '.composer'); }]],
  research: [
    ['the front page', async (page, base) => { await page.goto(base); await first(page, 'h1'); }],
    ['the way in', async (page, base) => { await page.goto(`${base}/app/tools/openepi`); await door(page, 'research', 'main table'); }],
  ],
};

/** Whether a request may leave: it reads, and it is not the database. */
export const mayLeave = (method, url) => ['GET', 'HEAD'].includes(method) && !/(^|\.)supabase\.(co|in)$/.test(new URL(url).hostname);

async function servedCommit(base) {
  const html = await fetch(base, { headers: { 'user-agent': 'vetmock-after-deploy' }, signal: AbortSignal.timeout(20_000) }).then((r) => (r.ok ? r.text() : ''));
  return /<meta name="vmx-build" content="([0-9a-f]{40})"/.exec(html)?.[1] || '';
}

/** One step as a new visitor on a phone. `lost` names the site's own requests that never answered. */
async function visit(browser, step, base, shot) {
  const context = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, locale: 'th-TH', timezoneId: 'Asia/Bangkok', serviceWorkers: 'block' });
  await context.routeWebSocket(/^wss?:/, (ws) => ws.close());
  await context.route('**/*', (route) => (mayLeave(route.request().method(), route.request().url()) ? route.continue() : route.abort()).catch(() => {}));
  const page = await context.newPage();
  const broke = []; const lost = [];
  page.on('pageerror', (e) => broke.push(e.message.split('\n')[0].slice(0, 200)));
  page.on('requestfailed', (r) => { if (r.url().startsWith(base) && mayLeave(r.method(), r.url())) lost.push(`${new URL(r.url()).pathname} (${r.failure()?.errorText})`); });
  const started = Date.now();
  try {
    await step(page, base);
    return { ok: !broke.length, line: `, ${((Date.now() - started) / 1000).toFixed(1)} s${broke.length ? `, but the page threw: ${broke[0]}` : ''}`, lost };
  } catch (error) {
    await page.screenshot({ path: shot }).catch(() => {});
    return { ok: false, line: `: ${String(error.message).split('\n')[0]}${broke.length ? ` (the page threw: ${broke[0]})` : ''}`, lost };
  } finally { await context.close(); }
}

if (process.argv[1]?.endsWith('live-check.mjs')) {
  const unknown = sites.filter((s) => !STEPS[s]);
  if (unknown.length) { console.error(`live-check: no steps for ${unknown.join(', ')}`); process.exit(2); }
  const failed = [];
  const say = (ok, line) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`); if (!ok) failed.push(line); };
  if (wanted.length && sites.includes('vetmock')) {
    const base = opt('base') || 'https://vetmock.com';
    let served = '';
    for (let i = 0; i < 3 && !wanted.includes(served); i += 1) { if (i) await sleep(20_000); served = await servedCommit(base).catch(() => ''); }
    say(wanted.includes(served), `vetmock serves ${served.slice(0, 8) || 'no build id'}${wanted.includes(served) ? '' : `, expected ${wanted.map((s) => s.slice(0, 8)).join(' or ')}`}`);
  }
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch(proxy && !opt('base') ? { proxy: { server: proxy } } : {});
  for (const site of sites) {
    const base = opt('base') || `https://${SITES[site].host}`;
    for (const [name, step] of STEPS[site]) {
      // One lost request on the way is not a bad deploy: a step that fails is read once more, as a new visitor.
      // What passes only then is said, with the requests that were lost.
      let before = '';
      for (const last of [false, true]) {
        const { ok, line, lost } = await visit(browser, step, base, `live-check-${site}.png`);
        if (ok || last) { say(ok, `${site}: ${name}${line}${before && ok ? ` (the second time; the first: ${before})` : ''}`); break; }
        before = `${line.replace(/^\W+/, '')}${lost.length ? `; lost ${lost.slice(0, 3).join(', ')}` : ''}`;
      }
    }
  }
  await browser.close();
  if (failed.length) {
    for (const f of failed) console.log(`::error title=Production::${f}`);
    console.log('\nTo put the version before this one back: npm run rollback (it prints what it would do; add -- --go to do it).');
    process.exit(1);
  }
}
