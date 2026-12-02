import { test, expect } from './fixtures.js';

test('the Christmas greeting scrolls with Home on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '4');
  });
  await page.goto('/app?season=christmas');

  const greeting = page.getByRole('region', { name: 'ข้อความต้อนรับเทศกาลคริสต์มาส' });
  const practice = page.getByRole('button', { name: 'โหมดอื่น', exact: true });
  await expect(greeting).toBeInViewport();

  // Put a real study action in the former overlay's hit area, without
  // dismissing the welcome or asking Playwright to scroll around it.
  await practice.evaluate((button) => {
    window.scrollBy(0, button.getBoundingClientRect().top - 480);
  });
  await expect(practice).toBeInViewport();
  await expect(greeting).not.toBeInViewport();
  const receivesTap = await practice.evaluate((button) => {
    const { left, top, width, height } = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  });
  expect(receivesTap).toBe(true);

  await page.evaluate(() => window.scrollTo(0, 0));
  await greeting.getByRole('button', { name: 'ปิดข้อความต้อนรับ', exact: true }).click();
  await expect(greeting).toHaveCount(0);
});
