#!/usr/bin/env node
// Render the built app in isolated browser contexts. Remote services are
// unavailable by design, so those screens show their guest or offline state.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { screenHuntRoutes } from './lib/screen-hunt-routes.mjs';
import { QUESTIONS_MID86_AQUATIC_CLINIC as aquatic } from '../src/data/questions-mid86-aquatic-clinic.js';
import { QB_Y5_ZOONOSES_2026 as zoonoses } from '../src/data/questions-y5-zoonoses-2026.js';
import summary from '../src/data/video-summary-clips/WRttiWQ7D9s.js';

const started = performance.now();
const option = (name, fallback) => process.argv.slice(2).find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const design = option('design', 'glass');
const palette = option('palette', 'default');
// The season runs on the real date (Christmas 1 to 26 Dec), so pin it: off by default, christmas to see that world.
const season = option('season', 'off');
const only = option('only', '').split(',');
const selected = (name) => only.some((part) => name.includes(part));
const onlyCombos = option('combos', '');
// Two builds compared shot by shot need the same countdowns and shuffles: pin the page clock, e.g.
// --at=2026-12-07T19:00:00+07:00. Without it the pages run on the real time.
const at = option('at', '');
if (at && Number.isNaN(Date.parse(at))) throw new Error('Use --at=<ISO time>');
if (!['glass', 'classic'].includes(design)) throw new Error('Use --design=glass or --design=classic');
if (!['off', 'christmas'].includes(season)) throw new Error('Use --season=off or --season=christmas');
if (!['default', 'forest', 'ocean', 'plum', 'cherry', 'mono'].includes(palette)) throw new Error(`Unknown palette: ${palette}`);

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const out = path.resolve(option('out', path.join(root, 'work', 'design-sheets', design)));
const origin = 'http://localhost';
const shots = path.join(out, 'shots');
const reportPath = path.join(out, 'report.json');
const videoOnly = process.argv.includes('--video');
const retryOnly = process.argv.includes('--retry-failed');
const previous = retryOnly ? JSON.parse(await readFile(reportPath, 'utf8')) : null;
if (previous && (previous.design !== design || previous.palette !== palette)) {
  throw new Error('Retry with the same design and palette as the saved report');
}
const allCombos = [
  ['phone', 390, 664, 'light'], ['phone', 390, 664, 'dark'],
  ['tablet', 820, 1180, 'light'], ['tablet', 1180, 820, 'light'],
  ['tablet', 820, 1180, 'dark'], ['tablet', 1180, 820, 'dark'],
  ['desktop', 1280, 800, 'light'], ['desktop', 1280, 800, 'dark'],
].map(([device, width, height, theme]) => ({ device, width, height, theme, name: `${width}x${height}-${theme}` }));
const combos = allCombos.filter(({ name }) => !onlyCombos || onlyCombos.split(',').includes(name));
if (!combos.length) throw new Error('No matching viewport and theme combinations');
const question = aquatic.find((q) => (q.type ?? 'mcq') === 'mcq' && q.options?.length && q.explain);
const fill = aquatic.find((q) => q.id === 202455);
const match = aquatic.find((q) => q.id === 202471);
const trueFalse = aquatic.find((q) => q.type === 'tf') ?? zoonoses.find((q) => q.type === 'tf');
// The bank has no correction item yet. Use the learner-flow fixture to open its real controls.
const correction = {
  id: 990001, subject: fill.subject, topic: fill.topic, year: 5, type: 'tfc',
  q: 'ข้อความทดสอบ ค่าที่เหมาะคือ 150', answer: false, explain: 'ค่าที่เหมาะคือ 250',
  fix: { wrong: '150', right: '250', sentence: 'ข้อความทดสอบ ค่าที่เหมาะคือ 250' },
};
const imageQuestion = zoonoses.find((q) => q.id === 104006);
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.wasm': 'application/wasm',
};
const appHtml = await readFile(path.join(dist, 'index.html'));
const assetBodies = new Map();
await mkdir(videoOnly ? out : shots, { recursive: true });

async function serve(route) {
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.abort();
  if (url.pathname === '/api/playlist') return route.fulfill({ json: { items: [] } });
  if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 503, json: { error: 'offline' } });
  const pathname = decodeURIComponent(url.pathname);
  const file = path.resolve(dist, '.' + pathname);
  if (file !== dist && !file.startsWith(dist + path.sep)) return route.fulfill({ status: 404 });
  // Vercel rewrites these navigation routes to the SPA in production.
  if (!path.extname(file) && !/^\/atlas\/?$/.test(pathname)) return route.fulfill({ contentType: mime['.html'], body: appHtml });
  const asset = pathname.startsWith('/atlas') && !path.extname(file) ? path.join(dist, 'atlas.html') : file;
  const ext = path.extname(asset);
  try {
    if (ext === '.js' || ext === '.css' || ext === '.woff2') {
      if (!assetBodies.has(asset)) assetBodies.set(asset, readFile(asset));
      return route.fulfill({ body: await assetBodies.get(asset), contentType: mime[ext] });
    }
    return await route.fulfill({ path: asset, contentType: mime[ext] });
  } catch {
    return route.fulfill({ status: 404 });
  }
}

function seed({ design, palette, theme, season }) {
  // Seeded, so a shuffle or a mascot's pose comes out the same in every capture and on both builds.
  let state = 0x5eed;
  Math.random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // The option shuffle seeds itself from crypto (src/lib/option-shuffle.js).
  crypto.getRandomValues = (array) => {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return array;
  };
  localStorage.setItem('vmx-season-pref', JSON.stringify(season));
  localStorage.setItem('vmx-xmas-welcome-2026', 'true');
  localStorage.setItem('vmx-design', design);
  localStorage.setItem('vmx-palette', JSON.stringify(palette));
  localStorage.setItem('vmx-theme', JSON.stringify(theme));
  localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  localStorage.setItem('vmx-pwa-install-dismissed', '1');
  if (new URLSearchParams(location.search).has('first-visit')) {
    for (const key of ['vmx-seen-landing', 'vmx-selected-year', 'vmx-selected-phase']) localStorage.removeItem(key);
    return;
  }
  localStorage.setItem('vmx-seen-landing', '1');
  localStorage.setItem('vmx-selected-year', '5');
  localStorage.setItem('vmx-selected-phase', JSON.stringify('1-final'));
  const paper = sessionStorage.getItem('design-sheet-paper');
  if (paper) {
    localStorage.setItem('vmx-inflight-exam:guest', paper);
    sessionStorage.removeItem('design-sheet-paper');
  }
}

const go = (page, url) => page.goto(origin + url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
// Requests in flight per page and when that last changed, so a shot can wait for the page to stop loading.
const traffic = new WeakMap();
const watch = (page) => {
  if (!traffic.has(page)) {
    const net = { open: 0, at: Date.now() };
    const change = (step) => () => { net.open = Math.max(0, net.open + step); net.at = Date.now(); };
    page.on('request', change(1));
    page.on('requestfinished', change(-1));
    page.on('requestfailed', change(-1));
    traffic.set(page, net);
  }
  return traffic.get(page);
};
const ready = async (page) => {
  await page.waitForFunction(() => {
    const main = document.querySelector('.vmx-app #main[data-view], .lp-root main, .vmx-gate main');
    return main?.innerText.trim() && !main.querySelector('.vmx-view-fallback');
  });
  // A shot shows what the build draws, not what had arrived by then: no request started or ended for 300 ms
  // (5 s at most), then the fonts and every picture in view decoded.
  const net = watch(page);
  for (const end = Date.now() + 5_000; Date.now() < end && (net.open > 0 || Date.now() - net.at < 300);) {
    await page.waitForTimeout(50);
  }
  await page.evaluate(() => Promise.race([new Promise((done) => setTimeout(done, 5_000)),
    document.fonts.ready.then(() => Promise.all([...document.images].filter((img) => {
      const box = img.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
    }).map((img) => img.decode().catch(() => {}))))]));
};
// Builds before 5.337.0 have no class on the appearance panel or the flashcard toast.
const themePanel = (page) => page.locator('.vmx-theme-panel').or(page.getByRole('dialog', { name: /ตั้งค่าธีม/ }));
const cardToast = (page) => page.locator('.vmx-card-toast').or(page.getByRole('status').filter({ hasText: 'flashcard' }));
const click = (page, selector) => page.locator(selector).first().click();

async function recordMotion(browser) {
  const size = { width: 390, height: 664 };
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    colorScheme: 'light', locale: 'th-TH', timezoneId: 'Asia/Bangkok',
    reducedMotion: 'no-preference', serviceWorkers: 'block',
    recordVideo: { dir: out, size },
  });
  const page = await context.newPage();
  const recording = page.video();
  // Give the viewer time to see the settled state after each real interaction.
  const hold = () => page.waitForTimeout(500);
  try {
    await context.addInitScript(seed, { design, palette, season, theme: 'light' });
    await context.route('**/*', serve);
    await go(page, '/');
    await ready(page);
    const tabs = page.locator('.vmx-bottom-nav-item');
    for (const index of [1, 3, 4, 0, 2]) {
      await tabs.nth(index).tap();
      await ready(page);
      await hold();
    }
    await go(page, '/');
    await ready(page);
    await page.locator('.vmx-quick-tile:visible:not(.is-more)').first().click({ delay: 125 });
    await ready(page);
    await hold();
    await page.locator('.vmx-theme-btn:visible').first().tap();
    await themePanel(page).waitFor();
    await hold();
    await page.keyboard.press('Escape');
    await themePanel(page).waitFor({ state: 'detached' });
    await hold();
    await page.keyboard.press('Control+k');
    await page.getByRole('dialog', { name: 'ค้นหาอัจฉริยะ' }).locator('input').first().waitFor();
    await hold();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'ค้นหาอัจฉริยะ' }).waitFor({ state: 'detached' });
    await resume(page, question);
    await hold();
    await page.locator('.vmx-option').nth(question.answer).tap();
    await page.locator('.vmx-instant-feedback').waitFor();
    await hold();
  } finally {
    await context.close();
    const file = path.join(out, 'motion-390x664-light.webm');
    await recording.saveAs(file);
    await recording.delete();
    console.log(`Motion video: ${file}`);
  }
}

// Use the app's normal Back/Forward handler for stable routes. A cold
// document is still used for the front door, deep links and parked papers.
async function visit(page, screen) {
  if (!screen.view || !page.url().startsWith(origin)) return go(page, screen.url);
  const moved = await page.evaluate(({ url, view }) => {
    if (!document.querySelector('.vmx-app #main[data-view]') || !history.state?.vmxView) return false;
    const state = { vmxView: view };
    history.pushState(state, '', url);
    dispatchEvent(new PopStateEvent('popstate', { state }));
    window.scrollTo(0, 0);
    return true;
  }, { url: screen.url, view: screen.view });
  if (!moved) return go(page, screen.url);
  await page.locator(`#main[data-view="${screen.view}"]`).waitFor();
}

async function resume(page, item, { paper = false, answered = false } = {}) {
  if (!page.url().startsWith(origin)) await go(page, '/');
  await page.evaluate(({ item, paper, answered }) => {
    const now = Date.now();
    sessionStorage.setItem('design-sheet-paper', JSON.stringify({
      ownerId: null, sessionId: crypto.randomUUID(), questions: [item], answers: answered ? { [item.id]: item.answer } : {},
      currentIdx: 0, useTimer: paper, timePerQ: 60, mode: paper ? 'exam' : 'quick',
      submitted: false, selectedYear: 5, selectedPhase: '1-final', savedAt: now, examStartTime: now - 5_000,
      ...(paper ? { questionDeadline: now + 60_000, clock: 'session' } : {}),
    }));
  }, { item, paper, answered });
  await go(page, '/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด|^ทำต่อ$/ }).first().click();
  await page.locator('.vmx-question-card').waitFor();
}

const byView = {
  study: ['subject-select', 'sr-session', 'reading-checklist', 'review-queue', 'question-manager'],
  reading: ['library', 'pdf-annotate', 'pinboard', 'videos'],
  account: ['dashboard', 'account-settings', 'leaderboard-global', 'groups', 'contribute', 'admin'],
  tools: ['atlas', 'faculty', 'ig-cards', 'offline-game', 'mochi', 'pomodoro', 'race', 'image-occlusion', 'bench'],
};
const screens = screenHuntRoutes.map(([name, url, view]) => ({
  name: view || name, url, view,
  family: Object.keys(byView).find((family) => byView[family].includes(view)) ?? (url.startsWith('/wiki') ? 'reading' : 'navigation'),
}));
function state(name, family, run, url = '/') {
  screens.push({ name, family, url, run });
}
state('first visit', 'navigation', async (page) => page.locator('.lp-root').waitFor(), '/?first-visit');
state('landing night panel', 'navigation', async (page) => {
  await page.locator('.lp-final-panel').scrollIntoViewIfNeeded();
  await page.locator('.lp-nav.is-scrolled').waitFor();
}, '/?first-visit');
state('standalone atlas', 'tools', async (page) => page.locator('.vmx-atlas-v2').waitFor(), '/atlas');
state('all menu', 'navigation', async (page) => {
  await click(page, '[data-all-menu]:visible, .vmx-sidebar-more:visible');
  await page.locator('.vmx-feature-menu').getByRole('heading').first().scrollIntoViewIfNeeded();
});
state('appearance menu', 'overlays', async (page) => {
  await click(page, '.vmx-theme-btn');
  await themePanel(page).waitFor();
});
state('search palette', 'overlays', async (page) => {
  await ready(page);
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog', { name: 'ค้นหาอัจฉริยะ' }).locator('input').first().waitFor();
});
state('onboarding', 'overlays', async (page) => {
  await click(page, '.vmx-welcome-banner button');
  await page.locator('.vmx-tour-dialog').waitFor();
});
state('notes reader', 'reading', async (page) => {
  await click(page, '.vmx-subject-card:not(:has-text("รวมทุกวิชา")):not(:has-text("VCA"))');
  await page.getByRole('button', { name: 'สรุป', exact: true }).first().click();
  await page.locator('.vmx-notes-grid').waitFor();
}, '/app/study');
state('wrap up', 'reading', async (page) => {
  await click(page, '.vmx-wrap-strip-btn');
  await page.locator('.vmx-deck, .vmx-wrap-item').first().waitFor();
});
state('video player', 'reading', async (page) => {
  await page.locator('.vmx-player-grid').waitFor();
}, `/app/videos?v=${summary.videoId}&at=30`);
state('PDF reader', 'reading', async (page) => {
  const pdf = await PDFDocument.create();
  const handout = pdf.addPage([420, 594]);
  handout.drawText('VetMock PDF reader', { x: 36, y: 540, size: 24 });
  handout.drawText('A local page for checking the reader and annotation toolbar.', { x: 36, y: 507, size: 12 });
  await page.locator('input[type="file"]').setInputFiles({
    name: 'design-sample.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()),
  });
  await page.locator('.vmx-pdf-toolbar').waitFor();
  await page.locator('.vmx-pdf-body canvas:visible').first().waitFor();
}, '/app/tools/pdf');
state('profile hub', 'account', async (page) => {
  await page.getByRole('button', { name: 'โปรไฟล์', exact: true }).first().click();
  await page.locator('.vmx-profile-card').first().waitFor();
});
for (const [name, item] of [['choice', question], ['fill in', fill], ['matching', match], ['true false', trueFalse], ['image question', imageQuestion]]) {
  if (item) state(name, 'question', async (page) => resume(page, item), null);
}
state('written correction', 'question', async (page) => {
  await resume(page, correction);
  await page.getByRole('button', { name: 'ผิด', exact: true }).click();
  await page.locator('.vmx-tfc-field').waitFor();
}, null);
state('answered with explanation', 'question', async (page) => {
  await resume(page, question, { answered: true });
  const explanation = page.locator('.vmx-instant-feedback');
  await explanation.waitFor();
  await explanation.scrollIntoViewIfNeeded();
}, null);
async function openSummary(page) {
  if (!page.url().startsWith(origin)) await go(page, '/');
  const label = 'สรุปบทเรียน';
  await page.evaluate(({ label, videoId, subject, title }) => {
    localStorage.setItem('vmx-pinboard', JSON.stringify([{
      id: 1, type: 'summary', label, addedAt: 1, payload: { videoId, subject, title },
    }]));
  }, { label, videoId: summary.videoId, subject: summary.subject, title: summary.title });
  await go(page, '/app/pinboard');
  await page.getByRole('button').filter({ has: page.getByText(label, { exact: true }) }).first().click();
  await page.locator('.vmx-summary-body p').first().waitFor();
}
state('summary reader', 'reading', openSummary, null);
state('toast', 'overlays', async (page) => {
  await openSummary(page);
  const paragraph = page.locator('.vmx-summary-body p').filter({ hasText: /.{16}/ }).first();
  await paragraph.scrollIntoViewIfNeeded();
  await paragraph.evaluate((text) => {
    const range = document.createRange();
    range.selectNodeContents(text);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
  });
  await page.getByRole('button', { name: /ทำ flashcard จากข้อความที่เลือก/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'บันทึก', exact: true }).last().click();
  await cardToast(page).waitFor();
}, null);
state('timed paper', 'question', async (page) => resume(page, question, { paper: true }), null);
for (const [name, selector] of [['question map', '.vmx-progress.is-opener'], ['submit dialog', '.vmx-exam-next'], ['leave dialog', '.vmx-exam-top-left .vmx-btn-ghost']]) {
  state(name, 'overlays', async (page) => {
    await resume(page, question, { paper: true });
    await click(page, selector);
    await page.locator('[aria-modal="true"]:visible').first().waitFor();
  }, null);
}
state('paper results', 'question', async (page) => {
  await resume(page, question, { paper: true, answered: true });
  await click(page, '.vmx-exam-next');
  await page.getByRole('button', { name: 'ส่งข้อสอบ', exact: true }).click();
  await page.getByRole('region', { name: 'ผลชุดนี้' }).waitFor();
}, null);
state('paper review', 'question', async (page) => {
  await resume(page, question, { answered: true });
  await click(page, '.vmx-exam-next');
  await page.getByRole('region', { name: 'ผลชุดนี้' }).waitFor();
  await page.getByRole('button', { name: /ดูเฉลย/ }).first().click();
  await page.locator('.vmx-review-item').first().waitFor();
}, null);

const records = previous?.records ?? [];
const failedCaptures = () => records.filter((record) => record.problem || record.redirect);
async function capture(browser, combo, names = null) {
  const context = await browser.newContext({
    viewport: { width: combo.width, height: combo.height }, colorScheme: combo.theme,
    locale: 'th-TH', timezoneId: 'Asia/Bangkok', reducedMotion: 'reduce', serviceWorkers: 'block',
    deviceScaleFactor: 1, hasTouch: combo.device !== 'desktop',
  });
  try {
    await context.addInitScript(seed, { design, palette, season, theme: combo.theme });
    await context.route('**/*', serve);
    const page = await context.newPage();
    page.setDefaultTimeout(12_000);
    watch(page);
    if (at) await page.clock.setFixedTime(new Date(at));
    for (const screen of screens.filter(({ name }) => selected(name) && (!names || names.has(name)))) {
      const record = { name: screen.name, family: screen.family, combo: combo.name };
      try {
        if (screen.url) await visit(page, screen);
        await screen.run?.(page);
        await ready(page);
      } catch (error) {
        record.problem = String(error.message).split('\n').slice(0, 4).join('\n');
      }
      try {
        record.view = await page.evaluate(() => document.querySelector('#main')?.dataset.view ?? null);
        if (screen.view && record.view !== screen.view) record.redirect = page.url().slice(origin.length);
        const filename = `${screen.name.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}-${combo.name}.png`;
        const file = path.join(shots, filename);
        await page.screenshot({ path: file, animations: 'disabled', timeout: 8000 });
        record.file = path.relative(out, file);
      } catch (error) {
        record.problem ??= String(error.message).split('\n')[0];
      }
      const index = records.findIndex((item) => item.combo === combo.name && item.name === screen.name);
      if (index === -1) records.push(record);
      else records[index] = { file: records[index].file, ...record };
    }
  } finally {
    await context.close();
  }
  console.log(`${combo.name} captured`);
}

const escape = (value) => value.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
async function montage(family, device) {
  const available = retryOnly ? allCombos.filter(({ name }) => records.some((record) => record.combo === name)) : combos;
  const sizes = available.filter((combo) => combo.device === device && (device !== 'tablet' || combo.theme === 'light'));
  if (!sizes.length) return;
  const width = device === 'phone' ? 260 : 360;
  const tiles = [];
  let height = 0;
  for (const screen of screens.filter((screen) => screen.family === family &&
    (retryOnly ? records.some(({ name }) => name === screen.name) : selected(screen.name)))) {
    const row = records.filter((rec) => rec.name === screen.name);
    const rowHeight = Math.max(...sizes.map((size) => Math.round(size.height * width / size.width)));
    for (const [col, size] of sizes.entries()) {
      const record = row.find((rec) => rec.combo === size.name);
      const left = 12 + col * (width + 12);
      const label = escape(`${screen.name} / ${size.theme}${record?.problem ? ' (see report)' : ''}`);
      tiles.push({ input: Buffer.from(`<svg width="${width}" height="27"><text x="0" y="19" fill="#f6efe4" font-family="sans-serif" font-size="14">${label}</text></svg>`), left, top: height });
      if (record?.file) {
        const input = await sharp(path.join(out, record.file)).resize({ width }).png().toBuffer();
        tiles.push({ input, left, top: height + 27 });
      }
    }
    height += rowHeight + 39;
  }
  if (tiles.length) {
    await sharp({ create: { width: sizes.length * (width + 12) + 12, height, channels: 3, background: '#35312c' } })
      .composite(tiles).png().toFile(path.join(out, `sheet-${family}-${device}.png`));
  }
}

const browser = await chromium.launch();
if (videoOnly) {
  try { await recordMotion(browser); } finally { await browser.close(); }
  process.exit(0);
}
const updatedFamilies = new Set();
try {
  if (!retryOnly) {
    for (let i = 0; i < combos.length; i += 4) {
      await Promise.all(combos.slice(i, i + 4).map((combo) => capture(browser, combo)));
    }
  }
  // Retry each incomplete capture once in a fresh context. Keep the
  // fallback screenshot and the reason in the report if it still fails.
  const failures = failedCaptures().filter(({ name }) => selected(name));
  for (const combo of combos) {
    const subset = failures.filter((record) => record.combo === combo.name);
    if (subset.length === 0) continue;
    for (const { family } of subset) updatedFamilies.add(family);
    await capture(browser, combo, new Set(subset.map(({ name }) => name)));
  }
} finally {
  await browser.close();
}
for (const family of new Set(screens.map(({ family }) => family))) {
  if (retryOnly && !updatedFamilies.has(family)) continue;
  for (const device of ['phone', 'tablet', 'desktop']) await montage(family, device);
}
const elapsedMs = (previous?.elapsedMs ?? 0) + Math.round(performance.now() - started);
await writeFile(reportPath, JSON.stringify({ design, palette, season, elapsedMs, records }, null, 2) + '\n');
console.log(`${records.filter(({ file }) => file).length}/${records.length} screenshots, ${failedCaptures().length} capture issues in ${Math.round(elapsedMs / 1_000)}s. ${out}`);
