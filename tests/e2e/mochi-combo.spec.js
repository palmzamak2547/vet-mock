// The run of correct answers in practice and the phone's tick (the verdict
// carried a Mochi stamp until 5.189.2). The set is the deterministic exotic/bird-infect topic that
// instant-feedback.spec.js uses (every question an MCQ); the answer key comes
// from the bank itself, matched by stem, so the test can answer right on
// purpose. Vibrations are recorded by a stub (no real phone in CI) on a
// device that reports a touch screen.
import { test, expect, openAdjust } from './fixtures.js';
import { QB_EXOTIC } from '../../src/data/questions-exotic.js';

test.setTimeout(90_000);

const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const TOPIC = QB_EXOTIC.filter((q) => q.topic === 'bird-infect' && (q.year ?? 4) === 4);
const KEY = new Map(TOPIC.map((q) => [norm(q.q), norm(q.options[q.answer])]));
const noise = /Vercel Web Analytics|Vercel Speed Insights|va\.vercel-scripts|vitals\.vercel-insights|Unrecognized feature|_vercel\/(insights|speed-insights)|Failed to load resource.*404|downloadable font|__cf_bm|rejected for invalid domain/i;

let consoleErrors = [];
test.beforeEach(async ({ page, context }) => {
  consoleErrors = [];
  await context.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-seen-landing', '1');
    window.__vibrations = [];
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value(pattern) { window.__vibrations.push(pattern); return true; } });
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => (query === '(pointer: coarse)'
      ? { matches: true, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } }
      : real(query));
  });
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const line = `${msg.text()} ${msg.location?.().url || ''}`;
    if (!noise.test(line)) consoleErrors.push(line);
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
});

async function openPractice(page, count = 5) {
  await page.goto('/app/study');
  await page.locator('[data-subject="exotic"]').click();
  await page.locator('.vmx-topic-main', { hasText: 'โรคติดเชื้อในนก' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*การฝึก/ })).toBeVisible();
  await openAdjust(page);
  const toggle = page.getByRole('switch', { name: /เฉลยทันที/ });
  if ((await toggle.getAttribute('aria-checked')) !== 'true') await toggle.click();
  await page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ }).fill(String(count));
  await page.getByRole('button', { name: /เริ่มฝึก/ }).click();
  await expect(page.locator('.vmx-option').first()).toBeVisible({ timeout: 30_000 });
  // App.jsx's focus hand-off to <main> (mochi-presence.spec.js explains it).
  await expect(page.locator('#main')).toBeFocused();
}

/** Click the option the bank marks correct (or, with `wrong`, any other). */
async function answer(page, { wrong = false } = {}) {
  const stem = norm(await page.locator('.vmx-qtext').innerText());
  const right = KEY.get(stem);
  expect(right, `bank answer for: ${stem}`).toBeTruthy();
  const options = page.locator('.vmx-option');
  for (let i = 0; i < await options.count(); i++) {
    const text = norm(await options.nth(i).locator('.vmx-option-text').innerText());
    if ((text === right) !== wrong) { await options.nth(i).click(); return; }
  }
  throw new Error(`no option to pick for: ${stem}`);
}

const next = (page) => page.getByRole('button', { name: /ข้อถัดไป/ }).first().click();
const vibrations = (page) => page.evaluate(() => window.__vibrations);

// The verdict carries no Mochi stamp since 5.189.2 (Palm: "ดูแปลกตา"); the run
// chip and the phone's tick are what react to an answer.
test('three right in a row: the chip counts and the phone ticks, with no Mochi on the verdict', async ({ page }) => {
  expect(KEY.size, 'every bird-infect stem is distinct').toBe(TOPIC.length);
  await openPractice(page);
  const verdict = page.locator('.vmx-instant-feedback');

  await answer(page);
  await expect(verdict).toHaveClass(/is-ok/);
  await expect(verdict.locator('[data-mochi-slot], .vmx-mochi-live')).toHaveCount(0);
  // The headline has the header row to itself.
  const header = await verdict.locator('.vmx-feedback-header').boundingBox();
  const headline = await verdict.locator('.vmx-feedback-headline').boundingBox();
  expect(Math.abs(header.width - headline.width)).toBeLessThanOrEqual(1);
  await expect(verdict.locator('.vmx-combo-chip')).toHaveCount(0);

  await next(page);
  await answer(page);
  await expect(verdict.locator('.vmx-combo-chip')).toHaveCount(0);
  await next(page);
  await answer(page);
  await expect(verdict.locator('.vmx-combo-chip')).toHaveText('ถูกติดกัน 3 ข้อ');
  await expect(verdict.locator('.vmx-combo-chip')).toHaveClass(/is-fresh/);
  expect(await vibrations(page)).toEqual([[14], [14], [14, 60, 14, 60, 28]]);

  // A miss ends the run: no chip, the soft double tick, and no sticker
  // beside "ยังไม่ใช่" either.
  await next(page);
  await answer(page, { wrong: true });
  await expect(verdict).toHaveClass(/is-no/);
  await expect(verdict.locator('.vmx-combo-chip')).toHaveCount(0);
  await expect(verdict.locator('[data-mochi-slot], .vmx-mochi-live')).toHaveCount(0);
  expect((await vibrations(page)).at(-1)).toEqual([10, 70, 10]);

  // Going back to the third question shows its verdict and run again, but
  // nothing replays: no pop, no vibration.
  const before = (await vibrations(page)).length;
  // A student reads the verdict before stepping back. The exam refuses a second move within 120 ms of
  // the first, and until a frame has drawn the new question (useExamSession.js); with no slide on the
  // card in the new design, this step came 133 to 222 ms after the move to question 4 (350 to 454 ms in
  // Classic), and twice in one local run it came sooner.
  await page.waitForTimeout(400);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.getByRole('button', { name: /ข้อก่อนหน้า|ย้อนกลับ/ }).first().click();
  await expect(verdict.locator('.vmx-combo-chip')).toHaveText('ถูกติดกัน 3 ข้อ');
  await expect(verdict.locator('.vmx-combo-chip')).not.toHaveClass(/is-fresh/);
  expect((await vibrations(page)).length).toBe(before);
  expect(consoleErrors.join('\n')).toBe('');
});

test('reduced motion: no rig is fetched, the run still shows, the tick still comes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const fetched = [];
  page.on('request', (r) => { if (/mochi-live[^/]*\.js(\?|$)/.test(r.url())) fetched.push(r.url()); });
  await openPractice(page);
  const verdict = page.locator('.vmx-instant-feedback');
  for (let i = 0; i < 3; i++) {
    if (i) await next(page);
    await answer(page);
    await expect(verdict).toHaveClass(/is-ok/);
  }
  await expect(verdict.locator('.vmx-combo-chip')).toHaveText('ถูกติดกัน 3 ข้อ');
  // The chip fades in instead of springing.
  expect(await verdict.locator('.vmx-combo-chip').evaluate((el) => getComputedStyle(el).animationName)).toBe('vmx-combo-fade');
  await expect(verdict.locator('[data-mochi-slot], .vmx-mochi-live')).toHaveCount(0);
  expect(fetched).toEqual([]);
  expect((await vibrations(page)).length).toBe(3);
  expect(consoleErrors.join('\n')).toBe('');
});
