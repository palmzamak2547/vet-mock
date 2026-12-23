#!/usr/bin/env node
// Is the version students are getting the one that was just released, and do the main paths work on it?
//
//   npm run live:check                       the four sites as they are now
//   npm run live:check -- --site=vetmock --sha=<commit>[,<another that is also right>]
//   npm run live:check -- --base=http://127.0.0.1:4173 --site=vetmock      the same steps on a local build
//
// It only reads. Every request that could write is refused before it leaves the browser (anything but GET
// and HEAD, every socket, and the database's host altogether), and it signs in to nothing: a student's
// first practice question, one wiki page, and each other site's front page, on a phone. A few seconds a
// site and no polling loop: production answers a loop with a challenge page (8 Nov 2026), so the served
// commit is asked for at most three times, 20 s apart.
// .github/workflows/after-deploy.yml runs it after each production deployment.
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

/** What a student does first on each site. Each step reads one page. */
export const STEPS = {
  vetmock: [
    ['the front page', async (page, base) => { await page.goto(base); await first(page, 'h1'); }],
    ['a practice question', async (page, base) => {
      await page.addInitScript(student);
      await page.goto(`${base}/app`);
      const toggle = page.getByRole('button', { name: 'โหมดอื่น', exact: true });
      await toggle.waitFor({ timeout: WAIT });
      await toggle.evaluate((el) => { if (el.getAttribute('aria-expanded') !== 'true') el.click(); });
      await page.getByRole('button', { name: /Quick Practice|ฝึกแบบเลือกจำนวน/i }).first().click();
      await page.getByRole('button', { name: /เริ่มฝึก/ }).click({ timeout: WAIT });
      await first(page, '.vmx-question-card');
      if (!(await page.locator('.vmx-question-card').innerText()).trim()) throw new Error('the question is empty');
    }],
    ['a wiki page', async (page, base) => { await page.goto(`${base}/wiki/com5/rabies`); await first(page, 'h1'); }],
  ],
  vca: [
    ['the front page', async (page, base) => { await page.goto(base); await first(page, 'main h1'); }],
    ['the question bank', async (page, base) => { await page.goto(`${base}/bank`); await first(page, 'a.bk-no'); }],
  ],
  ai: [['the sign-in page', async (page, base) => { await page.goto(base); await first(page, '#root h1, #root button'); }]],
  research: [
    ['the front page', async (page, base) => { await page.goto(base); await first(page, 'h1'); }],
    ['a tool', async (page, base) => { await page.goto(`${base}/app/tools/openepi`); await first(page, 'main table input'); }],
  ],
};

/** Whether a request may leave: it reads, and it is not the database. */
export const mayLeave = (method, url) => ['GET', 'HEAD'].includes(method) && !/(^|\.)supabase\.(co|in)$/.test(new URL(url).hostname);

async function servedCommit(base) {
  const html = await fetch(base, { headers: { 'user-agent': 'vetmock-after-deploy' }, signal: AbortSignal.timeout(20_000) }).then((r) => (r.ok ? r.text() : ''));
  return /<meta name="vmx-build" content="([0-9a-f]{40})"/.exec(html)?.[1] || '';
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
      const context = await browser.newContext({ ...devices['iPhone 13'], locale: 'th-TH', timezoneId: 'Asia/Bangkok', serviceWorkers: 'block' });
      await context.routeWebSocket(/^wss?:/, (ws) => ws.close());
      await context.route('**/*', (route) => (mayLeave(route.request().method(), route.request().url()) ? route.continue() : route.abort()).catch(() => {}));
      const page = await context.newPage();
      const broke = [];
      page.on('pageerror', (e) => broke.push(e.message.split('\n')[0].slice(0, 200)));
      const started = Date.now();
      try {
        await step(page, base);
        say(!broke.length, `${site}: ${name}, ${((Date.now() - started) / 1000).toFixed(1)} s${broke.length ? `, but the page threw: ${broke[0]}` : ''}`);
      } catch (error) {
        say(false, `${site}: ${name}: ${String(error.message).split('\n')[0]}${broke.length ? ` (the page threw: ${broke[0]})` : ''}`);
        await page.screenshot({ path: `live-check-${site}.png` }).catch(() => {});
      }
      await context.close();
    }
  }
  await browser.close();
  if (failed.length) {
    for (const f of failed) console.log(`::error title=Production::${f}`);
    console.log('\nTo put the version before this one back: npm run rollback (it prints what it would do; add -- --go to do it).');
    process.exit(1);
  }
}
