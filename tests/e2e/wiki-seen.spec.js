import { test, expect } from './fixtures.js';

// A VetWiki article read by eye: names in a column of their own, shares as bars, and the first section on the first screen.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      localStorage.setItem('vmx-first-tip', JSON.stringify({ knowledge: '2026-09-01' }));
    } catch { /* no storage in a blank page */ }
  });
});

test('names with their text are a table, shares are bars as long as they say', async ({ page }) => {
  await page.goto('/wiki/aquatic-clinic/aqua-intro-thailand');
  const bars = page.locator('.vmx-note-shares').filter({ hasText: 'Midterm examination' }).locator('> div');
  await expect(bars).toHaveCount(3);
  const drawn = await bars.evaluateAll((rows) => rows.map((row) => {
    const [whole, share] = ['::before', '::after'].map((part) => parseFloat(getComputedStyle(row, part).width));
    return [row.querySelector('dd').textContent, Math.round((share / whole) * 100)];
  }));
  expect(drawn).toEqual([['49%', 49], ['46%', 46], ['5%', 5]]);

  const table = page.locator('.vmx-note-named').filter({ hasText: 'Plasma membrane' }).first();
  await table.scrollIntoViewIfNeeded();
  const left = await table.locator('dd').evaluateAll((cells) => new Set(cells.map((c) => Math.round(c.getBoundingClientRect().left))).size);
  expect(left, 'every row starts its text at the same place').toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('a long introduction opens on a tap, and a long volume shows the topics around this one', async ({ page }) => {
  await page.goto('/wiki/aquatic-clinic/aqua-intro-thailand');
  const dek = page.locator('.vw-dek');
  const short = (await dek.boundingBox()).height;
  await page.getByRole('button', { name: 'อ่านต่อ', exact: true }).click();
  await expect.poll(async () => (await dek.boundingBox()).height).toBeGreaterThan(short);

  await page.goto('/wiki/swine-clinic/swine-fmd');
  const volume = page.locator('.is-volume > li');
  await expect(volume).toHaveCount(5);
  await expect(volume.locator('[aria-current="page"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'ดูครบ 14 หัวข้อ' }).click();
  await expect(volume).toHaveCount(14);
});

test('the first section of an article begins on the first screen of a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a mouse brings one more line about its pointer');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/wiki/swine-clinic/swine-fmd');
  await expect(page.locator('.vw-section').first()).toBeVisible();
  const top = await page.locator('.vw-section').first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  expect(top).toBeLessThan(700);
});
