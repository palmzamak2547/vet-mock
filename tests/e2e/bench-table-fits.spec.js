import { test, expect } from './fixtures.js';

// The screening bench prints a 2x2 table of five-figure counts inside a side
// panel. At iPad width the panel is narrower than the table's smallest size and
// the totals column was cut at the edge — Palm's screenshot shows 74,66… /
// 25,34… / 100,00… with nothing to scroll and no way to read the rest.
//
// A number a student cannot finish reading is the same failure as an answer key
// that is not there: the page shows something that cannot be used. The table now
// scrolls inside its panel, so every figure is reachable at any width.
//
// Since 5.385.0 the lesson shows one part at a time, and the bench measures itself and not the window:
// at 1133 (an iPad on its side) the last column was still past the edge until the student scrolled.

test.setTimeout(90_000);

/** Opens part n from the list of parts, which a phone keeps folded. */
async function openPart(page, n) {
  const where = page.locator('.vmx-lesson__where');
  await expect(page.locator('.vmx-lesson__section')).toBeVisible({ timeout: 20000 });
  if (await where.isVisible()) await where.click();
  await page.locator('.vmx-lesson__tocitem').nth(n - 1).click();
  await expect(page.locator('.vmx-lesson__sectionn')).toHaveText(String(n).padStart(2, '0'));
}

for (const width of [1280, 1133, 834, 480, 390]) {
  test(`every figure in the 2x2 table is reachable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/app/bench');
    await openPart(page, 4);
    const table = page.locator('.vmx-bench-table').first();
    await expect(table).toBeVisible({ timeout: 20000 });

    const geo = await page.evaluate(() => {
      const t = document.querySelector('.vmx-bench-table');
      const wrap = document.querySelector('.vmx-bench-table-scroll');
      const cells = [...t.querySelectorAll('td, th')];
      const wrapBox = wrap.getBoundingClientRect();
      // A cell is unreachable if it extends past the scroll container AND the
      // container cannot be scrolled to bring it into view.
      const scrollable = wrap.scrollWidth > wrap.clientWidth + 1;
      const overflowing = cells.filter((c) => c.getBoundingClientRect().right > wrapBox.right + 1).length;
      return {
        scrollable,
        overflowing,
        canScroll: getComputedStyle(wrap).overflowX,
        pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });

    // The figures of the lecture's own example fit; a larger herd may scroll.
    expect(geo.overflowing, 'cells past the edge').toBe(0);
    expect(geo.canScroll).toBe('auto');
    // And the table never pushes the whole page sideways.
    expect(geo.pageOverflow).toBe(false);
  });
}

// All ten parts stood under each other with every question open: 18,476 px at 1133.
for (const [width, height, screens] of [[1133, 687, 4], [480, 960, 4]]) {
  test(`the lesson shows one part at a time at ${width}px, and a reload keeps it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/app/bench');
    await expect(page.locator('.vmx-lesson__section')).toHaveCount(1, { timeout: 20000 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight / innerHeight)).toBeLessThan(screens);

    // The next part starts at its top, under the header bar.
    const next = page.locator('.vmx-lesson__go.is-next');
    const name = await next.locator('b').textContent();
    await next.click();
    const title = page.locator('.vmx-lesson__sectiontitle');
    await expect(title).toHaveText(name);
    await expect(title).toBeInViewport({ ratio: 1 });
    const bar = await page.locator('.vmx-header').evaluate((el) => el.getBoundingClientRect().bottom);
    expect((await title.boundingBox()).y).toBeGreaterThanOrEqual(bar - 1);

    await page.reload();
    await expect(title).toHaveText(name, { timeout: 20000 });
  });
}

// The page chose the first part with a question left and kept that nowhere: with its questions answered, a
// reload chose again and opened the next part.
test('a part the page opened by itself is still open after its questions are answered and the page reloaded', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 960 });
  await page.goto('/app/bench');
  const title = page.locator('.vmx-lesson__sectiontitle');
  await expect(title).toBeVisible({ timeout: 20000 });
  const name = await title.textContent();
  const checks = page.locator('.vmx-check');
  const count = await checks.count();
  expect(count).toBeGreaterThan(0);
  for (let c = 0; c < count; c++) {
    const check = checks.nth(c);
    const options = await check.locator('.vmx-check__option').count();
    for (let i = 0; i < options; i++) {
      await check.locator('.vmx-check__option').nth(i).click();
      await expect(check.locator('.vmx-check__why')).toBeVisible();
      if (await check.locator('.vmx-check__why.is-right').count()) break;
      await check.locator('.vmx-check__why button').click();
      await expect(check.locator('.vmx-check__why')).toHaveCount(0);
    }
    await expect(check.locator('.vmx-check__why.is-right')).toBeVisible();
  }
  await page.reload();
  await expect(title).toHaveText(name, { timeout: 20000 });
});
