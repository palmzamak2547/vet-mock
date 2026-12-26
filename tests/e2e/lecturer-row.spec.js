import { test, expect } from './fixtures.js';

// A course's page opens on two ways in: by lecturer and by topic. The lecturers' cards once stood open one under the
// other, 3,900 px of them in Zoonoses, before the first topic. They are one row now, and a card opens when its
// lecturer is tapped.

async function openZoonoses(page, context) {
  await context.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', 'essential');
  });
  await page.goto('/app/study');
  await page.locator('.vmx-subject-card', { hasText: 'Zoonoses' }).first().click();
  await expect(page.locator('.vmx-lect-pick').first()).toBeVisible({ timeout: 20000 });
}

test('the lecturers take one row, and the topics start on the first screen', async ({ page, context }) => {
  await openZoonoses(page, context);
  await expect(page.locator('.vmx-lect-pick')).toHaveCount(8);
  await expect(page.locator('article.vmx-lect')).toHaveCount(0);
  const { top, height } = await page.evaluate(() => ({ top: document.querySelector('.vmx-topic-head').getBoundingClientRect().top + scrollY, height: innerHeight }));
  expect(top).toBeLessThan(height);
});

test('a tap opens one card in sight, another tap changes it, and Back from a set finds it open', async ({ page, context }) => {
  await openZoonoses(page, context);
  const picks = page.locator('.vmx-lect-pick');
  await picks.nth(1).click();
  const card = page.locator('article.vmx-lect');
  await expect(card).toHaveCount(1);
  await expect.poll(() => card.evaluate((el) => el.getBoundingClientRect().top < innerHeight * 0.75)).toBe(true);
  const first = await card.getAttribute('aria-label');
  await picks.nth(2).click();
  await expect(card).toHaveCount(1);
  await expect(card).not.toHaveAttribute('aria-label', first);
  const second = await card.getAttribute('aria-label');
  await card.locator('.vmx-lect-btn.is-primary').click();
  await expect(page.locator('.vmx-lect-pick')).toHaveCount(0);
  await page.goBack();
  await page.getByRole('dialog').getByRole('button', { name: 'เก็บไว้แล้วออก' }).click();
  await expect(card).toHaveAttribute('aria-label', second);
  await expect(picks.nth(2)).toHaveAttribute('aria-expanded', 'true');
  await picks.nth(2).click();
  await expect(card).toHaveCount(0);
});
