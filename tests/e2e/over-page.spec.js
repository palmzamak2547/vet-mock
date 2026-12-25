import { test, expect } from './fixtures.js';

// A dialog covers the page and not the card its component stands in (an iPad picture of Home, 25 Dec 2026:
// "ไม่ทำต่อ" drew its question inside the card, over the words of the card itself).
const SIZES = [{ name: 'an iPad on its side', width: 1133, height: 687 }, { name: 'a phone', width: 390, height: 664 }];

for (const size of SIZES) {
  test(`the question before an unfinished set is thrown away covers the page on ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.addInitScript(() => {
      try {
        if (sessionStorage.getItem('over-page')) return;
        sessionStorage.setItem('over-page', '1');
        localStorage.setItem('vmx-selected-year', '5');
        localStorage.setItem('vmx-selected-phase', JSON.stringify('1-final'));
        localStorage.setItem('vmx-seen-landing', '1');
        localStorage.setItem('vmx-consent', JSON.stringify('essential'));
        const now = Date.now();
        const question = (id) => ({ id, subject: 'com5', topic: 'rabies', type: 'mcq', q: `Question ${id}`, choices: ['a', 'b', 'c', 'd'], answer: 0, explain: 'x', year: 5 });
        localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
          ownerId: null, questions: [question(1), question(2), question(3)], answers: { 0: 1 }, currentIdx: 1,
          useTimer: false, timePerQ: 0, questionDeadline: now + 600_000, examStartTime: now - 5000, savedAt: now, mode: 'quick', selectedYear: 5,
        }));
      } catch { /* no storage in a blank page */ }
    });
    await page.goto('/app');
    const discard = page.getByRole('button', { name: 'ไม่ทำต่อ' });
    await discard.click();
    const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'));
    await expect(dialog).toBeVisible();
    const cover = await page.locator('.vmx-modal-overlay').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map(Math.round);
    });
    const screen = await page.evaluate(() => [0, 0, document.documentElement.clientWidth, window.innerHeight]);
    expect(cover).toEqual(screen);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(discard).toBeFocused();
  });
}
