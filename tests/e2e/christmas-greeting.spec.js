import { test, expect } from './fixtures.js';

// The season on Home (components/christmas/WinterNight.jsx): one picture, a bulb on its tree for every question done
// today. Until 5.349.0 a welcome card and a banner stood here, and the first study tool of a phone was 900 px down.

async function openHome(page, { width, height, done = 0, query = '?season=christmas', waitUntil = 'load' }) {
  await page.setViewportSize({ width, height });
  await page.addInitScript((count) => {
    if (sessionStorage.getItem('winter-fixture')) return;
    sessionStorage.setItem('winter-fixture', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-history', JSON.stringify(Array.from({ length: count }, (_, i) => ({ date: Date.now() - i * 1000, questionId: `winter-${i}`, subject: 'epidem', year: 5, correct: true }))));
  }, done);
  await page.goto(`/app${query}`, { waitUntil });
}

const night = (page) => page.getByRole('region', { name: 'ภาพคริสต์มาส' });

for (const [width, height] of [[320, 640], [390, 664]]) {
  test(`the picture leaves the study tools in the first screen, its words on the sky, at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page, { width, height, done: 11 });
    await expect(night(page)).toBeVisible();
    await expect(page.locator('.vmx-quick-tile').first()).toBeInViewport({ ratio: 1 });
    const geo = await night(page).evaluate((el) => {
      const box = (node) => { const r = node.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
      const range = document.createRange();
      const line = (sel) => { range.selectNodeContents(el.querySelector(sel)); return box(range); };
      return { all: box(el), title: line('h2'), line: line('p'), close: box(el.querySelector('.vmx-night-close')) };
    });
    expect(geo.all.h).toBeLessThanOrEqual(210);
    // The animals stand from 42% down: the words end above them, on one line each, clear of the button.
    expect((geo.line.b - geo.all.t) / geo.all.h, 'the words run over the animals').toBeLessThanOrEqual(0.42);
    expect(geo.title.r).toBeLessThanOrEqual(geo.close.l);
    expect(geo.close.w).toBeGreaterThanOrEqual(44);
    expect(geo.close.h).toBeGreaterThanOrEqual(44);
  });
}

test('the tree has a light for every question done today, and the words say the same number', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openHome(page, { width: 390, height: 844, done: 11 });
  await expect(night(page)).toContainText('วันนี้ 11 ข้อ ไฟติดแล้ว 11 ดวง');
  await expect(night(page).locator('.vmx-night-lights.is-phone .vmx-night-bulb')).toHaveCount(11);
  // The app's own colour for the next step is not the red of a wrong answer.
  const [press, wrong] = await page.evaluate(() => ['--vmx-color-learning', '--clr-rose'].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()));
  expect(press).not.toBe(wrong);
});

test('nothing moves when the picture arrives late, and nothing falls over the page', async ({ page }) => {
  let release;
  const held = new Promise((ok) => { release = ok; });
  await page.route(/\/assets\/WinterNight-[^/]*\.js/, async (route) => { await held; await route.continue(); });
  // Asked for before the page's load event, the held file holds that event too: waiting for it would wait for ever.
  await openHome(page, { width: 390, height: 844, waitUntil: 'commit' });
  const tile = page.locator('.vmx-quick-tile').first();
  await expect(tile).toBeVisible();
  await expect(page.locator('.vmx-night-slot')).toBeVisible();
  const place = async () => (await tile.boundingBox()).y + await page.evaluate(() => window.scrollY);
  const before = await place();
  release();
  await expect(night(page)).toBeVisible();
  expect(await place()).toBe(before);
  expect(await page.locator('.vmx-night-snow').evaluateAll((all) => all.every((el) => el.closest('.vmx-night') && getComputedStyle(el.closest('.vmx-night')).overflow === 'hidden'))).toBe(true);
});

test('put away it stays away, with one way back at once and one in the theme menu', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openHome(page, { width: 390, height: 844 });
  const hide = night(page).getByRole('button', { name: 'ซ่อนภาพคริสต์มาส' });
  await hide.click();
  await expect(night(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'เอากลับมา' }).click();
  await hide.click();
  await expect(page.getByRole('status').filter({ hasText: 'ซ่อนภาพแล้ว' })).toBeVisible();
  // Not a reload: the address loses its ?season once read, and the suite's calendar is in September.
  await page.goto('/app?season=christmas');
  await expect(page.locator('html[data-season="christmas"] .vmx-quick-tile').first()).toBeVisible();
  await expect(page.locator('.vmx-night, .vmx-night-slot, .vmx-night-gone')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('vmx-winter-night-hidden', '2025'));
  await page.goto('/app?season=christmas');
  await expect(night(page), 'put away last year, back this year').toBeVisible();
});
