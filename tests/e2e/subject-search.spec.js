// The search of courses knows the words students type, and says where a course
// of another year is (5.348.0). Before, หมู left only "รวมทุกวิชา" on the screen
// and รังสี read as if no such course existed.
import { test, expect } from './fixtures.js';

const main = (page) => page.locator('#main');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.goto('/app/study');
  await expect(main(page).locator('[data-subject="swine-clinic"]')).toBeVisible();
});

test('an animal finds its course, and the card for every course leaves the list', async ({ page }) => {
  await main(page).getByRole('textbox', { name: 'ค้นหาวิชา' }).fill('หมู');
  await expect(main(page).locator('[data-subject]')).toHaveCount(1);
  await expect(main(page).locator('[data-subject="swine-clinic"]')).toBeVisible();
  await main(page).getByRole('button', { name: 'ล้างการค้นหา' }).click();
  await expect(main(page).locator('[data-subject="all"]')).toBeVisible();
});

test('a course of another year is named with its year, and opens', async ({ page }) => {
  await main(page).getByRole('textbox', { name: 'ค้นหาวิชา' }).fill('รังสี');
  await expect(main(page)).toContainText('ไม่พบวิชานี้ในปี 5');
  const there = main(page).getByRole('button', { name: /^การถ่ายภาพทางสัตวแพทย์\s*ปี 4$/ });
  const box = await there.boundingBox();
  expect(box.height, 'a target for a finger').toBeGreaterThanOrEqual(44);
  await there.click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('การถ่ายภาพทางสัตวแพทย์');
  await expect(main(page)).toContainText('เลือกหัวข้อที่จะฝึก');
});
