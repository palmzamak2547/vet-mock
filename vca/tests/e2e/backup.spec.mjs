import { test, expect } from './fixtures.mjs';

const empty = { app: 'vetmock-vca', v: 1, progress: { v: 1, q: {}, days: {}, examDate: null }, results: [] };
const upload = (page, data) => page.locator('input[type=file]').setInputFiles({
  name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
});
const date = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vca:progress:v1')).examDate);
test.beforeEach(async ({ page }) => {
  await page.goto('/progress');
  await page.evaluate(p => localStorage.setItem('vca:progress:v1', JSON.stringify(p)), { ...empty.progress, examDate: '2027-01-01' });
  await page.reload();
});

test('incomplete backups never offer replacement', async ({ page }) => {
  for (const bad of [{ app: empty.app, v: 1 }, { ...empty, results: [{}] },
    ...[{ q: [] }, { q: { 'vca:1': {} } }, { days: null }, { examDate: 'bad' }].map(p => ({ ...empty, progress: { ...empty.progress, ...p } }))]) {
    await upload(page, bad);
    await expect(page.getByText(/อ่านไฟล์นี้ไม่ได้/)).toBeVisible({ timeout: 3000 });
    await expect(page.getByText('แทนที่ด้วยไฟล์นี้')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(await date(page)).toBe('2027-01-01');
  }
});

test('clear a date alone, restore a download and accept an empty v1 backup', async ({ page }) => {
  const download = page.waitForEvent('download');
  await page.getByText('ส่งออก', { exact: true }).click();
  const file = await (await download).path();
  const reset = page.getByRole('button', { name: 'ล้างข้อมูล' });
  await expect(reset).toBeEnabled({ timeout: 3000 });
  await reset.click();
  await page.getByRole('dialog').getByText('ล้างข้อมูล', { exact: true }).click();
  expect(await date(page)).toBeNull();
  await page.locator('input[type=file]').setInputFiles(file);
  await page.getByText('แทนที่ด้วยไฟล์นี้').click();
  expect(await date(page)).toBe('2027-01-01');
  await upload(page, empty);
  await page.getByText('แทนที่ด้วยไฟล์นี้').click();
  expect(await date(page)).toBeNull();
});
