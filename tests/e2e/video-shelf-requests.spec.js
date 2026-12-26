// ============================================================
// The video shelf must not flood /api/playlist on a cold visit
// ============================================================
// Measured on production 2026-08-29: opening /app/videos issued 41 requests to
// /api/playlist inside 41 ms from one IP. The server's per-IP cap was 30/min,
// so the overflow answered 429 — and the player rendered
// "ดึงรายการคลิปไม่ได้ — playlist อาจรวมจากหลายช่อง", naming a cause that had
// nothing to do with what happened. The same burst drained the shared daily
// YouTube budget in about six visitors, after which every playlist degraded.
//
// Covers were then fetched only for cards near the viewport. Since 5.386.0 a course shows its own print, which is one of
// our files, and the shelf asks for no list at all: a list is read when a course is opened. This pins both.
import { test, expect } from './fixtures.js';

// ── No third-party network in this gate ─────────────────────────────────
// The video surfaces embed youtube.com (the player iframe and its API) and
// img.youtube.com/ytimg.com (cover images). None of these tests assert
// anything about a real embed — the mobile audit only measures whether the
// dialog fits the viewport — but the page still waited on youtube.com, so a
// slow or throttled third party turned a required gate red. That produced a
// failure email for a problem nobody here could fix, which is how a gate
// stops being believed.
//
// Verified before adopting: with youtube.com blocked the player dialog still
// opens, still renders its chrome and close button, and still measures clean
// (412px dialog in a 412px viewport, 0 horizontal overflow).
test.beforeEach(async ({ page }) => {
  await page.route('**://*.youtube.com/**', (route) => route.abort());
  // The player is framed from www.youtube-nocookie.com (VideoView.jsx YT_EMBED_HOST).
  await page.route('**://*.youtube-nocookie.com/**', (route) => route.abort());
  await page.route('**://*.ytimg.com/**', (route) => route.abort());
});

test('@smoke a cold video shelf asks for no playlist, and a course asks for its own when it is opened', async ({ page }) => {
  const calls = [];
  let lastAt = 0;
  page.on('request', (r) => { lastAt = Date.now(); if (r.url().includes('/api/playlist')) calls.push(r.url()); });

  await page.goto('/app/videos', { waitUntil: 'domcontentloaded' });
  const cards = page.locator('.vmx-video-card.is-course');
  await expect.poll(() => cards.count(), { timeout: 15_000 }).toBeGreaterThan(10);
  const own = await cards.count();
  // The other years are folded (5.383.0): opened by the page itself, so nothing scrolls to them.
  await page.locator('.vmx-video-other-toggle').evaluate((toggle) => toggle.click());
  await expect.poll(() => cards.count(), { timeout: 15_000 }).toBeGreaterThan(own);

  // In a hidden tab nothing near the screen loads, and the count would be 0 for the wrong reason.
  expect(await page.evaluate(() => document.visibilityState)).toBe('visible');
  // The prints in view have come and the page has asked for nothing for 1.5 s, so whatever the cards ask for as they
  // mount has been asked for.
  await expect.poll(() => cards.first().locator('img').evaluate((img) => img.naturalWidth), { timeout: 15_000 }).toBeGreaterThan(0);
  await expect.poll(() => Date.now() - lastAt, { timeout: 15_000, intervals: [250], message: 'the page never went quiet for 1.5 s' })
    .toBeGreaterThanOrEqual(1_500);
  expect(calls).toEqual([]);

  await cards.first().locator('.vmx-video-card-title').click();
  await expect.poll(() => calls.length, { timeout: 15_000 }).toBeGreaterThan(0);
});
