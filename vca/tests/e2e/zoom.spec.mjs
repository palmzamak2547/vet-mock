// A picture of a question opens over the whole screen and is brought closer with two fingers, not the page with it.
import { test, expect } from '@playwright/test';
import { fingersOn, settled } from '../../../tests/e2e/lib/fingers.js';

const QUESTION = '/d/imaging/693018';

async function open(page) {
  await page.goto(QUESTION);
  const small = page.getByRole('button', { name: /^เปิดภาพขยาย/ }).first();
  await expect(small).toBeVisible();
  await expect.poll(() => small.locator('img').evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
  await small.click();
  const sheet = page.getByRole('dialog', { name: 'ภาพขยาย' }), picture = sheet.locator('.pic-sheet-layer > img').last();
  await expect(sheet.getByRole('button', { name: 'ปิด' })).toBeFocused();
  await expect.poll(() => picture.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
  return { small, sheet, picture, stage: sheet.getByRole('application'), whole: await settled(picture) };
}

test('two fingers bring the picture closer and leave the page as it is', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'fingers are of touch screens');
  const { sheet, picture, stage, whole } = await open(page);
  const hand = await fingersOn(page, stage), middle = [whole.x + whole.w / 2, whole.y + whole.h / 2];
  await hand.pinch(middle, 80, 240, { rest: 80 });
  expect((await settled(picture)).w / whole.w).toBeGreaterThan(2.8);
  expect(await page.evaluate(() => visualViewport.scale)).toBe(1);
  await sheet.getByRole('button', { name: 'ดูทั้งภาพ' }).click();
  expect((await settled(picture)).w).toBeCloseTo(whole.w, 0);
  // Drawn down while it stands whole, it is put away.
  await hand.drag(middle, [middle[0], middle[1] + 190], { ms: 160 });
  await expect(sheet).toHaveCount(0);
});

test('Back closes the picture and stays on the question', async ({ page }) => {
  const { sheet, small } = await open(page);
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(QUESTION);
  await small.click();
  await sheet.getByRole('button', { name: 'ปิด' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(small).toBeFocused();
  expect(new URL(page.url()).pathname).toBe(QUESTION);
});

test('keys size the picture, and Tab stays with it', async ({ page }) => {
  const { sheet, picture, whole } = await open(page);
  await page.keyboard.press('+');
  expect((await settled(picture)).w / whole.w).toBeGreaterThan(1.4);
  await page.keyboard.press('0');
  expect((await settled(picture)).w).toBeCloseTo(whole.w, 0);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
});
