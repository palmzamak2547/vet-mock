import { test, expect } from './fixtures.js';
import { openLook, openParts } from './lib/atlas.js';

test.use({ serviceWorkers: 'block' });
test('whole-body default opens and keeps source organs through layer and quality changes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/app/atlas');
  await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
  await expect(page.getByRole('heading', { name: 'Visible dog whole-body anatomy', exact: true })).toBeVisible();
  // Owner decision 13: the specimen opens organs-first — skin and muscle start
  // hidden so the labeled organs are visible; one click restores each layer.
  await expect(page.getByText('30 / 32 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  await openParts(page);
  const systems = page.locator('.vmx-atlas-group-expand');
  await expect(systems).toHaveCount(12);
  expect(await systems.evaluateAll((keys) => keys.every((key) => key.getAttribute('aria-expanded') === 'false'))).toBe(true);
  for (const [name, count] of [['ผิวหนัง', 31], ['กล้ามเนื้อ', 32]]) {
    await page.getByRole('button', { name: `แสดงหมวด ${name}`, exact: true }).click();
    await expect(page.getByText(`${count} / 32 ชิ้นที่แสดง`, { exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'ซ่อนหมวด โครงกระดูก', exact: true }).click();
  await expect(page.getByText('31 / 32 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  await page.getByRole('searchbox', { name: 'ค้นหาโครงสร้าง', exact: true }).fill('Right kidney');
  await page.getByRole('button', { name: 'เลือก Right kidney', exact: true }).click();
  await page.getByRole('button', { name: 'ดูเฉพาะชิ้นนี้', exact: true }).click();
  await expect(page.getByText('1 / 32 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  await openLook(page);
  await page.getByRole('combobox', { name: 'คุณภาพ', exact: true }).selectOption('detail');
  await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
  await expect(page.getByText('1 / 32 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/specimen=canine-visible-ajou&part=right-kidney/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
