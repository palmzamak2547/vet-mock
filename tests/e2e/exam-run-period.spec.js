import { test, expect } from './fixtures.js';
import { inflightExamKey } from '../../src/lib/exam-recovery.js';

test.use({ pinCalendar: false, phasePickedAtPin: false });

test('an open practice set keeps its paper when the timetable advances', async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.install({ time: new Date('2026-09-25T11:28:00+07:00') });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('study-period-seeded')) return;
    sessionStorage.setItem('study-period-seeded', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), inflightExamKey(null));

  await page.goto('/app');
  await page.locator('.vmx-subject-grid [data-subject="aquatic-clinic"]').click();
  await page.locator('.vmx-subject-card').filter({ hasText: 'รวมทุกหัวข้อ' }).first().click();
  await page.getByRole('button', { name: /^เริ่มฝึก/ }).click();
  await expect.poll(async () => (await saved())?.selectedPhase).toBe('1-mid');
  const firstQuestion = (await saved()).questions[0].id;

  // The final becomes the recommendation at 11:30. Rewrite the in-flight
  // snapshot as the app would when the tab is backgrounded or closed.
  await page.clock.fastForward(180_000);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vmx-selected-phase')))).toBe('1-final');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const parked = await saved();
  expect(parked.selectedPhase).toBe('1-mid');

  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-question-card')).toBeVisible();
  await expect.poll(async () => (await saved())?.savedAt).toBeGreaterThan(parked.savedAt);
  const resumed = await saved();
  expect(resumed.questions[0].id).toBe(firstQuestion);
  expect(resumed.selectedPhase).toBe('1-mid');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vmx-selected-phase')))).toBe('1-final');
});
