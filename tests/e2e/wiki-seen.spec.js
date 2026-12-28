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
  await page.locator('.vw-dek-more').click();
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

test('the index keeps its list when the file of its shelves does not come', async ({ page }) => {
  await page.route(/\/assets\/WikiShelves-[^/]*\.js/, (route) => route.abort());
  await page.goto('/wiki');
  await expect(page.locator('.vmx-wiki-subject').first()).toBeVisible();
  expect(await page.locator('.vmx-wiki-subject').count()).toBeGreaterThan(15);
  await expect(page.locator('.vw-shelf')).toHaveCount(0);
  // Once the file can be had again, one tap brings the shelves.
  await page.unroute(/\/assets\/WikiShelves-[^/]*\.js/);
  await page.getByRole('button', { name: 'ชั้นหนังสือ', exact: true }).click();
  await expect(page.locator('.vw-shelf').first()).toBeVisible();
});

test('the numbers under a source are a finger wide and lie over nothing else', async ({ page }) => {
  await page.goto('/wiki/aquatic-clinic/aqua-intro-thailand');
  await page.locator('.vw-src-meta a').first().waitFor({ state: 'attached' });
  const wrong = await page.evaluate(() => [...document.querySelectorAll('.vw-sources li')].flatMap((row) => {
    const numbers = [...row.querySelectorAll('.vw-src-meta a')].map((a) => [a.textContent, a.getBoundingClientRect()]);
    const words = [...row.querySelectorAll('.vw-src-cite, .vw-work-rest')].flatMap((p) => { const r = document.createRange(); r.selectNodeContents(p); return [...r.getClientRects()]; });
    const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    return numbers.flatMap(([n, box], i) => [
      box.width < 44 || box.height < 44 ? `${row.id} ${n}: small` : [], words.some((w) => over(w, box)) ? `${row.id} ${n}: over the words` : [],
      numbers.slice(i + 1).some(([, other]) => over(other, box)) ? `${row.id} ${n}: over another number` : [],
    ].flat());
  }));
  expect(wrong).toEqual([]);
});

test('a source that disagrees with the lecture stands beside it, with no edge on one side', async ({ page }) => {
  await page.goto('/wiki/com5/rabies');
  const box = page.locator('.vmx-conflict').first();
  await box.scrollIntoViewIfNeeded();
  await expect(box.locator('.vmx-conflict-half')).toHaveCount(2);
  const sides = await box.evaluate((el) => [el, ...el.querySelectorAll('*')].map((n) => getComputedStyle(n))
    .filter((s) => parseFloat(s.borderLeftWidth) !== parseFloat(s.borderRightWidth)).length);
  expect(sides).toBe(0);
});
