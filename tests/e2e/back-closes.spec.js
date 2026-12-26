// Back, the phone's button or the swipe from the edge, closes what lies over the page and leaves the page alone
// (src/lib/case-entry.js, src/hooks/useModalFocus.js). Before 5.375.3 it left the page with the sheet still open.
import { test, expect } from './fixtures.js';
import { encodeQuizSet } from '../../src/lib/share-link.js';

test.use({ reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
});

const box = (page) => page.getByRole('dialog');
const search = async (page) => {
  await page.getByRole('button', { name: 'ค้นหา', exact: true }).first().click();
  await expect(box(page)).toBeVisible();
};

test('Back closes the search box, and the next Back is the page\'s own', async ({ page }) => {
  await page.goto('/app/schedule', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  await page.goto('/app/tissues', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  for (let i = 0; i < 2; i += 1) {
    await search(page);
    await page.goBack();
    await expect(box(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/app\/tissues$/);
  }
  // Closed by hand it leaves nothing behind for Back to go through.
  await search(page);
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => history.state?.vmxCaseSheet ?? null)).toBe(null);
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/schedule$/);
});

test('a page opened from the search box leads back to the page it was opened on, in one Back', async ({ page }) => {
  await page.goto('/app/tissues', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  await search(page);
  await box(page).getByRole('combobox').fill('ตารางสอบ');
  await box(page).getByRole('option', { name: /ตาราง/ }).first().click();
  await expect(page).toHaveURL(/\/app\/schedule/);
  await expect(box(page)).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/tissues$/);
});

test('in a set, Back closes the question the X asks, and the set stays', async ({ page }) => {
  await page.goto(`/?qset=${encodeQuizSet([{ subject: 'exotic', id: 163 }, { subject: 'exotic', id: 164 }])}`, { waitUntil: 'domcontentloaded' });
  const card = page.locator('.vmx-question-card');
  await expect(card).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: 'ออกจากชุดนี้', exact: true }).click();
  await expect(box(page)).toBeVisible();
  await page.goBack();
  await expect(box(page)).toHaveCount(0);
  await expect(card).toBeVisible();
});
