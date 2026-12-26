import { test, expect } from './fixtures.js';

// The app's first files on a weak signal (src/lib/family/boot-guard.js). A browser never asks again for a module
// that failed, so one lost file left vetmock.com, VCA, AI and Research empty for good: no word and no button
// (23 Dec 2026). All four carry the same code; tests/unit/boot-guard.test.mjs holds that they do.
const FIRST_FILES = /\/assets\/[^?]*\.js/;
const guard = (page) => page.locator('#vmx-boot-guard');
const visitor = (page) => page.addInitScript(() => { try { localStorage.setItem('vmx-consent', JSON.stringify('essential')); } catch { /* storage refused */ } });

/** Loses the first `n` of the app's files; answers how many were lost. */
async function lose(page, n) {
  let lost = 0;
  await page.route(FIRST_FILES, (route) => { if (lost >= n) return route.fallback(); lost += 1; return route.abort('connectionreset'); });
  return () => lost;
}

test('one lost file: the page loads itself again', async ({ page }) => {
  await visitor(page);
  const lost = await lose(page, 1);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  expect(lost()).toBe(1);
  await expect(guard(page)).toHaveCount(0);
});

test('files that stay lost: it says so once, with a button that works when the signal is back', async ({ page }) => {
  await visitor(page);
  await page.setViewportSize({ width: 390, height: 664 });
  let down = true; let opened = 0;
  page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) opened += 1; });
  await page.route(FIRST_FILES, (route) => (down ? route.abort('connectionreset') : route.fallback()));
  await page.goto('/');
  await expect(guard(page)).toContainText('เปิดหน้านี้ไม่ครบ', { timeout: 20_000 });
  const button = guard(page).getByRole('button', { name: 'ลองใหม่' });
  const { height } = await button.boundingBox();
  expect(height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(2_500);
  expect(opened, 'opened once and loaded again once, never in a loop').toBe(2);
  down = false;
  await button.click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(guard(page)).toHaveCount(0);
});

// React takes the whole page away when a screen fails with nothing to catch it: Research was left empty when its
// workspace file was lost (23 Dec 2026). The same guard sees the page go empty on every site.
test('a page the app leaves empty comes back by itself, and says so if it happens again', async ({ page }) => {
  await visitor(page);
  await page.goto('/');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toBeVisible({ timeout: 20_000 });
  const again = page.waitForEvent('load');
  await page.evaluate(() => document.getElementById('root').replaceChildren());
  await again;
  await expect(title).toBeVisible({ timeout: 20_000 });
  await expect(guard(page)).toHaveCount(0);
  await page.evaluate(() => document.getElementById('root').replaceChildren());
  await expect(guard(page)).toContainText('เปิดหน้านี้ไม่สำเร็จ');
  await expect(guard(page).getByRole('button', { name: 'ลองใหม่' })).toBeVisible();
});

// The app's script runs before DOMContentLoaded, so on a quick device the page can stand before the guard looks.
test('an app that drew before the page finished loading is seen as drawn', async ({ page }) => {
  await visitor(page);
  let release; const held = new Promise((done) => { release = done; });
  await page.route('**/tail-of-the-page.js', async (route) => { await held; await route.fulfill({ contentType: 'text/javascript', body: '' }); });
  await page.route((url) => url.pathname === '/', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('</body>', '<script type="module" src="/tail-of-the-page.js"></script></body>') });
  });
  await page.goto('/', { waitUntil: 'commit' });
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => performance.getEntriesByType('navigation')[0].domContentLoadedEventStart), 'drawn first').toBe(0);
  release();
  await page.waitForLoadState('load');
  const again = page.waitForEvent('load');
  await page.evaluate(() => document.getElementById('root').replaceChildren());
  await again;
  await expect(title).toBeVisible({ timeout: 20_000 });
});
