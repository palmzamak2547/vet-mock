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
  await expect(page.getByRole('button', { name: 'ดูภาพจริง', exact: true })).toBeVisible();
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

test('the lens inside the eyeball has a photograph of its own, with the ciliary processes round it', async ({ page }) => {
  await page.goto('/app/atlas#specimen=canine-visible-ajou&part=lens');
  await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
  await page.getByRole('button', { name: 'ดูภาพจริง', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('เลนส์กับ ciliary processes');
  await expect(page.locator('.vmx-pic-legend li b')).toHaveText(['l', 'cp']);
});

// A link opens the Atlas as a page of its own (src/atlas-main.jsx), the app opens it as a view: two ways to the library.
for (const way of ['by its link', 'inside the app']) {
  test(`an organ of the model opened ${way} leads to its photograph, and Back to the same organ again`, async ({ page }) => {
    const atlas = '/app/atlas#specimen=canine-visible-ajou&part=heart';
    if (way === 'by its link') await page.goto(atlas);
    else {
      await page.goto('/app/tissues');
      await page.locator('#main h1').click();
      await page.evaluate((path) => window.dispatchEvent(new CustomEvent('vmx-open-library', { detail: { view: 'atlas', path } })), atlas);
    }
    await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
    await page.getByRole('button', { name: 'ดูภาพจริง', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveAccessibleName('หัวใจ');
    await expect(page.locator('.vmx-pic-layer img[data-ready]')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'ภาพถัดไป' }).click();
    // One Back, whatever was looked at in between. The first used to leave the student on the library's wall.
    await page.goBack();
    await expect(page).toHaveURL(/part=heart/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Heart', exact: true })).toBeVisible();
    // A part the library has no photograph of offers none.
    await openParts(page);
    await page.getByRole('searchbox', { name: 'ค้นหาโครงสร้าง', exact: true }).fill('Stomach');
    await page.getByRole('button', { name: 'เลือก Stomach', exact: true }).click();
    await expect(page.getByRole('button', { name: 'ดูภาพจริง', exact: true })).toHaveCount(0);
  });
}
