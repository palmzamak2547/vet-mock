#!/usr/bin/env node
// npm run landing:pictures [-- --only=skulls|screens --screen=<one of the five>]
//
// Makes the pictures the landing page shows, from the app as it is now:
//
//   public/landing/{horse,dog}-xray.webp        stills of the two skulls, drawn by the page's own renderer
//                                               (src/views/landing/XraySkull.jsx) at the pose they turn from
//   public/landing/app-<screen>-{light,dark}.webp   five screens of the app on a phone
//
// The student in them is the modelled one the screen tools use (tests/e2e/lib/student.js): no real account is
// opened and no server is called. The clock is held at 15 Sep 2026, six days before the midterm week.
//
// Run it again after a change to one of those screens, or to a skull's pose, and look at what it made:
// it needs the connected build (`npm run screens -- --build` makes it).
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import * as playwright from '@playwright/test';
import { serve } from './lib/serve-dist.mjs';
import { VISITS } from '../tests/e2e/lib/sites.js';
import { UID, accountRow } from '../tests/e2e/lib/student.js';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const ONLY = opt('only', 'skulls,screens').split(',');
const JUST = opt('screen', '');
const OUT = path.join(HERE, 'public', 'landing');
const NOW = Date.parse('2026-09-15T03:00:00Z');
const PHONE = { width: 390, height: 780 };
const SHOWN = { width: 520, height: 1040 };

const extra = opt('with', '') ? await import(pathToFileURL(path.resolve(opt('with', ''))).href) : null;
const site = await serve(path.join(HERE, 'dist-connected'));
const browser = await playwright.chromium.launch();
mkdirSync(OUT, { recursive: true });

// The modelled student of the screen tools has twelve answers, enough to open every screen. The pictures show
// someone two weeks into revising: the same student, with a name and more answers behind them.
const PROFILE = { id: UID, username: 'มะลิ', avatar_emoji: '🐾', created_at: '2026-01-01T00:00:00Z' };
const DAY = 86_400_000;
const DATA = path.join(HERE, 'src', 'data');
const BANK = (await Promise.all(readdirSync(DATA).filter((f) => /^questions-y5-.*\.js$/.test(f)).map((f) => import(pathToFileURL(path.join(DATA, f)).href))))
  .flatMap((module) => Object.values(module).filter(Array.isArray).flat())
  .filter((q) => q?.id && Array.isArray(q.options) && Number.isInteger(q.answer));
const PRACTISED = ['equine-medicine', 'epidemiology', 'aquatic-clinic'].map((subject) => BANK.filter((q) => q.subject === subject));
const history = Array.from({ length: 13 }, (_, back) => back).flatMap((back) => Array.from({ length: 11 + ((back * 7) % 12) }, (_, i) => {
  const bank = PRACTISED[(back + i) % PRACTISED.length];
  const q = bank[(back * 17 + i) % bank.length];
  return { date: NOW - back * DAY - i * 90_000, questionId: q.id, subject: q.subject, year: 5, phase: '1-mid', correct: (back * 5 + i * 3) % 11 > 2 };
}));
const cards = Object.fromEntries(history.filter((h) => !h.correct).slice(0, 14).map(({ questionId }, i) => [questionId, {
  questionId, easeFactor: 2.5, interval: 6, repetitions: 2, lapses: 1, totalReviews: 3, lastReview: NOW - 6 * DAY, nextReview: NOW + (i - 8) * DAY / 2,
}]));

async function visit(as, scheme, options) {
  const context = await browser.newContext({
    deviceScaleFactor: 2, locale: 'th-TH', timezoneId: 'Asia/Bangkok', serviceWorkers: 'block',
    colorScheme: scheme, reducedMotion: 'reduce', ...options,
  });
  const account = { ...accountRow(PRACTISED[0].slice(0, 12), NOW), history, sr_cards: cards };
  await VISITS.vetmock.open(context, { origin: site.base, as, look: 'plain', now: NOW, account });
  await extra?.route?.(context);
  await context.route(/\/rest\/v1\/(profiles|rpc\/ensure_profile)/, (route) => route.fulfill({ json: /pgrst\.object/.test(route.request().headers().accept || '') || route.request().method() === 'POST' ? PROFILE : [PROFILE] }));
  // The finished set is taken in, as the server does: without a receipt the results screen says it is still waiting.
  await context.route('**/api/exam-result', (route) => route.fulfill({ json: { ok: true, id: route.request().postDataJSON().id } }));
  const page = await context.newPage();
  await page.clock.setFixedTime(NOW);
  // The same dice each time, so the same questions come up.
  await page.addInitScript(() => { let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; });
  return page;
}
const save = async (name, picture) => {
  const out = await picture.toBuffer();
  writeFileSync(path.join(OUT, `${name}.webp`), out);
  console.log(`${name}.webp ${(out.length / 1024).toFixed(0)} KB`);
};

if (ONLY.includes('skulls')) {
  const page = await visit('visitor', 'light', { viewport: { width: 1440, height: 900 } });
  // A drawn frame is thrown away once shown; keep it, so it can be read.
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function keep(type, options) { return get.call(this, type, { ...options, preserveDrawingBuffer: true }); };
  });
  await page.goto(site.base);
  for (const [name, at] of [['horse', '.lp-lightbox'], ['dog', '.lp-atlas']]) {
    await page.locator(`${at} .lp-skull`).scrollIntoViewIfNeeded();
    await page.locator(`${at} .lp-skull.is-live`).waitFor({ timeout: 60_000 });
    await page.waitForTimeout(1500);
    const url = await page.locator(`${at} canvas`).evaluate((canvas) => canvas.toDataURL('image/png'));
    // On black and laid over the lightbox with `screen`, which is what the additive drawing does: a fifth
    // of the bytes of the same still with an alpha channel.
    await save(`${name}-xray`, sharp(Buffer.from(url.split(',')[1], 'base64')).resize(640, 640).flatten({ background: '#000' }).webp({ quality: 55, effort: 6 }));
  }
  await page.context().close();
}

// Sits a timed set of ten on the phone, answering from the bank's own key; two of the ten go wrong.
const squeeze = (text) => String(text).replace(/\s+/g, '');
const YEAR = BANK.concat((await Promise.all(readdirSync(DATA).filter((f) => /^questions-vca.*\.js$/.test(f)).map((f) => import(pathToFileURL(path.join(DATA, f)).href))))
  .flatMap((module) => Object.values(module).filter(Array.isArray).flat()).filter((q) => q?.id && Array.isArray(q.options) && Number.isInteger(q.answer)));
const KEY = new Map(YEAR.map((q) => [squeeze(q.q), squeeze(q.options[q.answer])]));
async function sit(page, until) {
  await page.goto(`${site.base}/`);
  await page.getByRole('button', { name: 'โหมดสอบ' }).first().click();
  await page.getByRole('button', { name: '10', exact: true }).click();
  await page.getByRole('button', { name: /เริ่มสอบ 10 ข้อ/ }).click();
  const card = page.locator('.vmx-question-card');
  await card.waitFor();
  await page.waitForTimeout(2000);
  // `until` says when to stop: the picture is taken with that question answered.
  for (let i = 0; i < 10; i += 1) {
    const text = squeeze(await card.innerText());
    const right = [...KEY].find(([q]) => text.includes(q))?.[1];
    if (!right) console.warn(`question ${i + 1}: not found in the bank, answered blind: ${text.slice(0, 80)}`);
    const options = card.getByRole('button').or(card.getByRole('radio')).filter({ visible: true, hasText: /^\s*([A-E]|ถูก|ผิด)/ });
    const at = Math.max(0, (await options.allInnerTexts()).findIndex((t) => right && squeeze(t).endsWith(right)));
    const count = await options.count(); // a matching question has none, and is left blank
    if (count) await options.nth(i === 2 || i === 6 ? (at + 1) % count : at).click();
    await page.clock.setFixedTime(NOW + (i + 1) * 41_000);
    await page.waitForTimeout(300);
    if (until?.(i, text)) return;
    if (i < 9) await page.getByRole('button', { name: /ข้อถัดไป/ }).filter({ visible: true }).first().click();
  }
}
const SCREENS = {
  home: (page) => page.goto(`${site.base}/`),
  // A question written for the bank, not one marked as following an earlier paper.
  exam: (page) => sit(page, (i, text) => i > 1 && !text.includes('แนวเดิม') && text.length < 420),
  results: async (page) => {
    await sit(page);
    await page.getByRole('button', { name: /^(ส่ง|ส่งคำตอบ|ส่งข้อสอบ)/ }).filter({ visible: true }).first().click();
    await page.waitForTimeout(600);
    const sure = page.getByRole('dialog').getByRole('button', { name: /ส่ง/ });
    if (await sure.count()) await sure.last().click();
  },
  progress: (page) => page.goto(`${site.base}/app/progress`),
  wiki: async (page) => {
    await page.goto(`${site.base}/wiki`);
    await page.getByRole('button', { name: /ปิดคำแนะนำ|ปิด/ }).first().click({ timeout: 5000 }).catch(() => {});
  },
};

if (ONLY.includes('screens')) {
  for (const scheme of ['light', 'dark']) {
    for (const [name, open] of Object.entries(SCREENS)) {
      if (JUST && JUST !== name) continue;
      const page = await visit('student', scheme, { viewport: PHONE, isMobile: true, hasTouch: true });
      await open(page);
      await page.evaluate(() => document.fonts.ready.then(() => null));
      await page.waitForTimeout(2500);
      await save(`app-${name}-${scheme}`, sharp(await page.screenshot({ animations: 'disabled' })).resize(SHOWN).webp({ quality: 80, effort: 6 }));
      await page.context().close();
    }
  }
}
await browser.close();
site.close();
