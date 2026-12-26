import { test, expect } from './fixtures.js';

// The things a page is opened for stand on its first screen: a shelf before the words about it, and no
// row of choices where there is nothing to choose between.

test('the library shows its first shelf on the first screen, below one search box', async ({ page }) => {
  await page.goto('/app/library');
  const shelf = page.locator('.vmx-lib-shelf').first();
  await expect(shelf).toBeVisible({ timeout: 20_000 });
  const at = await shelf.evaluate((el) => {
    const row = el.querySelector('.vmx-lib-subject-toggle') || el;
    const bar = [...document.querySelectorAll('.vmx-bottom-nav')].find((n) => n.getBoundingClientRect().height > 0);
    return { end: row.getBoundingClientRect().bottom + scrollY, floor: bar ? bar.getBoundingClientRect().top : innerHeight };
  });
  expect(at.end, 'the first course of the shelf ends above the bottom bar').toBeLessThanOrEqual(at.floor);
  await expect(page.getByRole('searchbox', { name: 'ค้นหาเอกสารในคลัง' })).toBeVisible();
  // The two places documents come from, and the student's own file, are one row of two controls.
  const doors = await page.locator('.vmx-lib-doors > *').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(doors.length).toBeGreaterThan(0);
  expect(Math.max(...doors) - Math.min(...doors)).toBeLessThanOrEqual(2);
});

test('an empty board offers no choices, and a board offers only the kinds it holds', async ({ page }) => {
  await page.goto('/app/pinboard');
  await expect(page.getByText('ยังไม่มีรายการที่ปักหมุด')).toBeVisible();
  await expect(page.locator('#main .vmx-chip')).toHaveCount(0);
  await expect(page.locator('#main button[aria-pressed]')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('vmx-pinboard', JSON.stringify([
    { id: 1, type: 'question', payload: { id: 51020 }, label: 'first', addedAt: Date.now() },
    { id: 2, type: 'note', payload: { id: 51021 }, label: 'second', addedAt: Date.now() },
  ])));
  await page.reload();
  const chips = page.locator('#main').getByRole('group', { name: 'แสดงเฉพาะ' }).getByRole('button');
  await expect(chips).toHaveText([/ทั้งหมด 2/, /ข้อสอบ 1/, /โน้ตข้อ 1/]);
  await chips.nth(2).click();
  await expect(page.locator('#main').getByText('first', { exact: true })).toHaveCount(0);
  await expect(page.locator('#main').getByText('second', { exact: true })).toBeVisible();
});
