#!/usr/bin/env node
// Pages as a signed-in student with a full account sees them, at several sizes at once, on one sheet.
//
//   npm run look -- /app /app/review "/app/progress>ทำข้อที่อ่อน" --at=390x664,480x960:dark,1133x687:en
//        a page, or a page and the buttons to press on it, in order: "/app/library>ตัวกรอง>เทอม"; "<" goes Back, ".vmx-option" (a CSS
//        selector) presses the first of its kind. Thai names do for the English look too
//   --hold     the questions never arrive: the page as it is while it waits
//   --on=2026-09-25   that day: before the exams, a holiday. Without it, today
//   --full     whole pages, not only the first screen
//   --engine=webkit|firefox
//   --audit    also what can be measured on a page: words on the first screen, longest line, letter sizes, corners,
//              contrast, small targets, and everything `npm run hunt:screens` knows
//   --time     no pictures: when the first words stand, when the last "กำลัง…" is gone, what jumped and how much was
//              fetched, on a phone four times slower than this computer at 10 Mbit/s (--mb=1.6 for a poor signal)
//   --old      the same on the code this branch left, beside it (--base=<ref> for another)
//
// The build is dist-connected, made again when a source changed. The student is the one of the browser tests
// (tests/e2e/lib/student.js): answers, reading and files in every course, friends and a group. Pictures and the
// sheet: .check/look/. Look at 390 first, then 480, then a tablet on its side; without --at it is these three.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import playwright from '@playwright/test';
import sharp from 'sharp';
import ENGLISH from '../src/data/ui-en.js';
import { VISITS } from '../tests/e2e/lib/sites.js';
import { installPinnedCalendar } from '../tests/e2e/fixtures.js';
import { friends } from '../tests/e2e/lib/friends.js';
import { ROOT, WORK, build, oldTree, sourceKey, stopAll } from './lib/check-build.mjs';
import { audit, measure } from './lib/screen-audit.mjs';
import { serve } from './lib/serve-dist.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const has = (name) => args.includes(`--${name}`);
const unknown = args.filter((a) => a.startsWith('--') && !/^--(at=|hold$|full$|engine=|audit$|time$|mb=|old$|base=|on=20\d\d-\d\d-\d\d)/.test(a));
const pages = args.filter((a) => !a.startsWith('--'));
if (unknown.length || !pages.length) { console.error(`${unknown.length ? `not known: ${unknown.join(' ')}. ` : ''}Usage: npm run look -- /app "/app/progress>ทำข้อที่อ่อน" [--at=480x960:dark:en] [--hold] [--full] [--audit] [--time] [--old] [--engine=webkit]`); process.exit(2); }
const looks = opt('at', has('time') ? '480x960' : '390x664,480x960,1133x687').split(',').map((text) => { const [size, ...more] = text.split(':'); const [width, height] = size.split('x').map(Number); return { text, width, height, dark: more.includes('dark'), en: more.includes('en') }; });
const OUT = path.join(WORK, 'look');
const ON = opt('on') && Date.parse(/T/.test(opt('on')) ? opt('on') : `${opt('on')}T18:15:00+07:00`), NOW = ON || Date.now();

async function open(browser, origin, look) {
  const phone = look.width < 1200 && opt('engine') !== 'firefox';
  const context = await browser.newContext({
    viewport: { width: look.width, height: look.height }, deviceScaleFactor: look.width < 700 ? 2 : 1, colorScheme: look.dark ? 'dark' : 'light', locale: 'th-TH', timezoneId: 'Asia/Bangkok',
    reducedMotion: 'reduce', serviceWorkers: 'block', ignoreHTTPSErrors: true, ...(phone ? { hasTouch: true, isMobile: true } : {}),
  });
  if (ON) await context.addInitScript(installPinnedCalendar, { pinned: ON });
  await VISITS.vetmock.open(context, { origin, as: 'student', look: 'plain', now: NOW });
  await friends(context, NOW);
  await context.addInitScript(([dark, en]) => { if (dark) localStorage.setItem('vmx-theme', '"dark"'); if (en) localStorage.setItem('vmx-lang', '"en"'); }, [look.dark, look.en]);
  if (has('hold')) await context.route(/\/assets\/(?:questions-|data-q-)[^/]+\.js$/, () => {});
  return context;
}

async function picture(context, origin, spec, file, english) {
  const [address, ...taps] = spec.split('>'); const page = await context.newPage(); const said = [];
  page.on('pageerror', (e) => said.push(`error: ${e.message.slice(0, 160)}`));
  // A set left half done by the page before would put its question in front of this one.
  await page.addInitScript(() => { if (!sessionStorage.getItem('look')) { sessionStorage.setItem('look', '1'); for (const k of Object.keys(localStorage)) if (k.startsWith('vmx-inflight')) localStorage.removeItem(k); } });
  try {
    await page.goto(origin + address, { waitUntil: has('hold') ? 'domcontentloaded' : 'load' });
    for (let t = 0; t < 48 && !(await VISITS.vetmock.ready(page)); t += 1) await page.waitForTimeout(250);
    await page.waitForTimeout(has('hold') ? 1500 : 700);
    // On a busy machine the pictures come later than the page: a sheet of empty frames shows nothing. Asked of each one
    // whose middle is on the screen and not cut away by the box it scrolls in.
    const drawn = () => page.waitForFunction(() => [...document.images].every((img) => {
      const at = img.getBoundingClientRect();
      return img.complete || !document.elementsFromPoint(at.left + at.width / 2, at.top + at.height / 2).includes(img);
    }), null, { timeout: 6000 }).catch(() => said.push('a picture has not come'));
    for (const thai of taps) {
      const name = english && typeof ENGLISH[thai] === 'string' ? ENGLISH[thai] : thai;
      if (name === '<') { await page.goBack().catch((e) => said.push(e.message.split('\n')[0])); await page.waitForTimeout(800); continue; }
      const key = /^[.#[]/.test(thai) ? page.locator(thai).first() : page.getByRole('button', { name }).or(page.getByRole('tab', { name })).or(page.getByRole('link', { name })).first();
      await key.click({ timeout: 5000 }).catch(() => said.push(`no button "${name}"`));
      await page.waitForTimeout(800);
    }
    if (!has('hold')) await drawn();
    const wider = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wider > 1) said.push(`${wider}px wider than the screen`);
    await page.screenshot({ path: file, fullPage: has('full') });
    const found = has('audit') ? await page.evaluate(audit) : []; const numbers = has('audit') ? await page.evaluate(measure) : null;
    return { said, found, numbers };
  } catch (e) { said.push(e.message.split('\n')[0]); return { said, found: [], numbers: null }; } finally { await page.close(); }
}

// Sharp draws the letters under each picture; the sheet is what is looked at, so that one look serves all sizes.
async function sheet(rows, file) {
  const HEIGHT = has('full') ? 1600 : 760; const GAP = 12; const LABEL = 26; const cells = []; let y = 0; let wide = 0;
  for (const row of rows) {
    let x = 0; let high = 0;
    for (const { file: from, name } of row.filter((c) => fs.existsSync(c.file))) {
      const { data, info } = await sharp(from).resize({ height: HEIGHT, width: 900, fit: 'inside' }).toBuffer({ resolveWithObject: true });
      const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${LABEL}"><text x="4" y="18" font-family="sans-serif" font-size="14" fill="#fff">${name.replace(/[<&>]/g, ' ')}</text></svg>`);
      cells.push({ input: label, left: x, top: y }, { input: data, left: x, top: y + LABEL }); x += info.width + GAP; high = Math.max(high, info.height);
    }
    wide = Math.max(wide, x); y += high + LABEL + GAP;
  }
  if (cells.length) await sharp({ create: { width: wide, height: y, channels: 3, background: '#666' } }).composite(cells).png().toFile(file);
}

// The server of --time answers as the live one does, HTTP/2 and brotli: over plain HTTP the order of the files differs.
async function liveLike(dist) {
  const http2 = await import('node:http2'); const zlib = await import('node:zlib'); const key = path.join(WORK, 'local.key'); const cert = path.join(WORK, 'local.crt');
  if (!fs.existsSync(cert)) execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365', '-subj', '/CN=127.0.0.1', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' }; const kept = new Map();
  const server = http2.createSecureServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert), allowHTTP1: true }, (req, res) => {
    const asked = decodeURIComponent(req.url.split('?')[0]); let file = path.join(dist, asked);
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { if (path.extname(asked)) { res.writeHead(404); res.end(); return; } file = path.join(dist, 'index.html'); }
    const ext = path.extname(file); const text = /\.(js|css|html|json|svg)$/.test(ext);
    if (!kept.has(file)) { const raw = fs.readFileSync(file); kept.set(file, text ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }) : raw); }
    res.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': 'public,max-age=3600', ...(text ? { 'content-encoding': 'br' } : {}) }); res.end(kept.get(file));
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  return { base: `https://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

function watch() {
  const m = { cls: 0, block: 0, lcp: 0, first: 0, last: 0, waits: {} }; window.__look = m;
  const see = (type, fn) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true }); } catch { /* this engine has none */ } };
  see('layout-shift', (e) => { if (!e.hadRecentInput) m.cls += e.value; });
  see('longtask', (e) => { m.block += Math.max(0, e.duration - 50); });
  see('largest-contentful-paint', (e) => { m.lcp = e.startTime; });
  (function look() {
    const main = document.querySelector('main'); const text = main?.innerText || ''; const now = performance.now();
    if (text.length > 40 && !m.first) m.first = now;
    const waits = text.match(/กำลัง[^\n]{0,26}|Loading[^\n]{0,20}/g) || [];
    if (waits.length || main?.querySelector('[aria-busy="true"], [class*="skel"]')) m.last = now;
    for (const w of waits) m.waits[w.trim()] = Math.round(now);
    setTimeout(look, 60);
  }());
}
async function time(browser, origin, look, address) {
  const context = await open(browser, origin, look); await context.addInitScript(watch);
  const page = await context.newPage(); const cdp = await context.newCDPSession(page); const down = Number(opt('mb', 10)) * 125_000; let bytes = 0;
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: down, uploadThroughput: down / 2 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  await page.goto(origin + address, { waitUntil: 'commit' });
  for (const t0 = Date.now(); Date.now() - t0 < 20_000;) {
    await page.waitForTimeout(300);
    const [now, first, last] = await page.evaluate(() => [performance.now(), window.__look?.first || 0, window.__look?.last || 0]).catch(() => [0, 0, 0]);
    if (first && now - Math.max(first, last) > 2000) break;
  }
  const m = await page.evaluate(() => window.__look); await context.close();
  return { words: Math.round(m.first), largest: Math.round(m.lcp), 'last wait': Math.round(Math.max(m.last, m.first)), moved: Number(m.cls.toFixed(3)), blocked: Math.round(m.block), MB: Number((bytes / 1e6).toFixed(1)), waits: Object.entries(m.waits).map(([w, t]) => `${w.slice(0, 26)} until ${t}`).join('; ') };
}

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/\.png$/.test(f)) fs.unlinkSync(path.join(OUT, f)); // a sheet of the look before is easily taken for this one
const sides = [];
if (has('old')) { const old = await oldTree(opt('base', 'origin/main'), 'connected'); sides.push({ name: 'old', dist: path.join(old, 'dist-connected') }); }
const made = await build('connected', sourceKey());
if (made.code) { console.error(`the build failed: .check/build-connected.log`); process.exit(1); }
sides.push({ name: has('old') ? 'new' : '', dist: path.join(ROOT, 'dist-connected') });
const browser = await playwright[opt('engine', 'chromium')].launch();

if (has('time')) {
  // One page at a time: two at once would slow each other.
  for (const side of sides) side.server = await liveLike(side.dist);
  for (const page of pages) for (const look of looks) for (const side of sides) {
    const { waits, ...n } = await time(browser, side.server.base, look, page);
    console.log(`${page} ${look.text}${side.name ? ` ${side.name}` : ''}  ${Object.entries(n).map(([k, v]) => `${k} ${v}`).join('  ')}${waits ? `\n    ${waits}` : ''}`);
  }
} else {
  for (const side of sides) side.server = await serve(side.dist);
  const rows = pages.map((page, i) => looks.flatMap((look, j) => sides.map((side) => ({ page, look, side, file: path.join(OUT, `${i + 1}-${j + 1}${side.name ? `-${side.name}` : ''}.png`), name: `${page} ${look.text} ${side.name}`.trim() }))));
  for (const cell of rows.flat()) fs.rmSync(cell.file, { force: true });
  const queue = rows.flat(); const contexts = new Map();
  const contextOf = (cell) => { const key = `${cell.side.name}|${cell.look.text}`; if (!contexts.has(key)) contexts.set(key, open(browser, cell.side.server.base, cell.look)); return contexts.get(key); };
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const cell = queue.shift(); Object.assign(cell, await picture(await contextOf(cell), cell.side.server.base, cell.page, cell.file, cell.look.en)); } }));
  for (const cell of rows.flat()) {
    if (cell.said.length || cell.found.length || cell.numbers) console.log(`${cell.name}${cell.said.length ? `: ${cell.said.join('; ')}` : ''}`);
    if (cell.numbers) console.log(`    ${Object.entries(cell.numbers).filter(([, v]) => v !== '' && v !== 0).map(([k, v]) => `${k} ${v}`).join(' | ')}`);
    for (const f of cell.found) console.log(`    ${f.kind}: ${f.detail}${f.examples.length ? `  ${f.examples.slice(0, 3).join(' | ').slice(0, 240)}` : ''}`);
  }
  // A sheet holds what the eye can still read: four rows.
  for (let i = 0; i < rows.length; i += 4) { const file = path.join(OUT, `sheet${rows.length > 4 ? `-${i / 4 + 1}` : ''}.png`); await sheet(rows.slice(i, i + 4), file); console.log(path.relative(ROOT, file)); }
}
for (const side of sides) side.server.close();
await browser.close(); stopAll(); process.exit(0);
