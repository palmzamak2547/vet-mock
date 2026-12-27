// A phone's browser makes text larger by laying the page out narrower: 150% on an iPhone is 260 px. The bar's last
// button ran off the screen there, and the scroll story on the first page drew its note over its second button.
// OWNER: trust role.
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 260, height: 442 } });

for (const path of ['/guide', '/methods', '/cite', '/app']) {
  test(`every control of the bar is on the screen at 260 px: ${path}`, async ({ page }) => {
    await page.goto(path);
    const bar = page.locator('.rs-top').first();
    await expect(bar).toBeVisible();
    // The rows of the closed menu of sites keep a box of their own: only what is shown counts.
    const past = await bar.locator('a, button, summary').evaluateAll((els) => els
      .filter((el) => el.checkVisibility() && !el.closest('details:not([open]) > :not(summary)') && !el.matches('.rs-skip'))
      .map((el) => ({ name: el.textContent.trim() || el.getAttribute('aria-label'), box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.left < 0 || box.right > 260.5))
      .map(({ name }) => name));
    expect(past).toEqual([]);
    // The mark stands without its word, and still says where it leads.
    await expect(bar.locator('.rs-wordmark')).toHaveAttribute('aria-label', /VetMock/);
  });
}

test('the first page tells its story still at 260 px, no line over another', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.rs-still')).toBeVisible();
  await expect(page.locator('.rs-story')).toHaveCount(0);
  const boxes = await page.locator('.rs-still-hero a, .rs-still-hero button, .rs-still-hero p, .rs-still-hero h1')
    .evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.top, r.bottom, r.left, r.right]; }));
  expect(boxes.length).toBeGreaterThan(3);
  for (const a of boxes) {
    for (const b of boxes) {
      if (a === b) continue;
      const over = Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 4 && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 4;
      expect(over).toBe(false);
    }
  }
});
