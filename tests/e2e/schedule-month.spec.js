import { test, expect } from './fixtures.js';

// The month on the timetable page: a paper is a picture on its day, a tap opens the day, and Back finds it open.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      localStorage.setItem('vmx-first-tip', JSON.stringify({ schedule: '2026-09-01' }));
    } catch { /* no storage in a blank page */ }
  });
});

// Tests stand on 25 September 2026, after the last midterm paper (fixtures.js).
test('a day opens what it holds, the month moves by button, and a paper starts from its day', async ({ page }) => {
  await page.goto('/app/schedule');
  const month = page.getByRole('region', { name: 'ปฏิทิน' });
  // It opens where the next paper is, and one press comes back to today.
  await expect(month.getByRole('heading')).toHaveText('พฤศจิกายน 2569');
  await month.getByRole('button', { name: 'เดือนนี้' }).click();
  await expect(month.getByRole('heading')).toHaveText('กันยายน 2569');
  await expect(month.locator('[aria-current="date"]')).toHaveText('25');
  // Two papers on one day are two pictures; a day with nothing on it is no button.
  const monday = month.getByRole('button', { name: /^จันทร์ 21 ก\.ย\. 2569, สอบ One Health, สอบ / });
  await expect(monday.locator('.vmx-course-mark')).toHaveCount(2);
  await expect(month.getByRole('button', { name: / 20 ก\.ย\./ })).toHaveCount(0);

  for (let i = 0; i < 2; i += 1) await month.getByRole('button', { name: 'เดือนถัดไป' }).click();
  await expect(month.getByRole('heading')).toHaveText('พฤศจิกายน 2569');
  const day = month.getByRole('button', { name: /^พุธ 25 พ\.ย\. 2569, สอบ One Health/ });
  const box = await day.boundingBox();
  expect(box.width, 'a thumb fits a day').toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await day.click();
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  await expect(month.locator('.vmx-mcal-open')).toContainText('13:00-14:30');

  await month.getByRole('button', { name: 'ฝึกข้อสอบ One Health' }).click();
  await expect(page.getByRole('heading', { name: 'ตั้งค่าการฝึก', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vmx-selected-phase')))).toBe('1-final');
  await page.goBack();
  await expect(month.getByRole('heading')).toHaveText('พฤศจิกายน 2569');
  await expect(month.locator('.vmx-mcal-open')).toContainText('One Health');
});

test('no row of a paper runs its text to the edge of a card', async ({ page }) => {
  await page.goto('/app/schedule');
  // The papers sat, and the ones left wherever the page keeps them.
  const folds = page.locator('.vmx-sched-fold > summary').filter({ hasText: /วิชาที่เหลือ|สอบที่ผ่านแล้ว/ });
  await expect(folds.first()).toBeVisible();
  for (const fold of await folds.all()) await fold.click();
  const rows = page.locator('.vmx-sched-row');
  await expect(rows.first()).toBeVisible();
  const tight = await rows.evaluateAll((all) => all.filter((row) => {
    const look = getComputedStyle(row);
    return parseFloat(look.borderRightWidth) > 0 && parseFloat(look.paddingRight) < 8;
  }).length);
  expect(tight, 'rows drawn as cards with no room at their right edge').toBe(0);
});

test('the last sentence of the timetable keeps its lines together beside its button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/schedule');
  const foot = page.locator('.vmx-sched-foot');
  await expect(foot.getByRole('button', { name: 'แจ้งข้อมูลผิด' })).toBeVisible();
  await page.evaluate(() => Promise.all([document.fonts.load('400 14px Sarabun', 'Aก'), document.fonts.ready]));
  const tops = await foot.evaluate((el) => {
    const range = document.createRange(), node = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
    range.selectNodeContents(node); return [...new Set([...range.getClientRects()].map((r) => Math.round(r.top)))];
  });
  tops.slice(1).forEach((top, i) => expect(top - tops[i], 'from one line of the sentence to the next').toBeLessThan(26));
  const box = await foot.getByRole('button').boundingBox();
  expect(Math.round(box.height)).toBeGreaterThanOrEqual(44);
});
