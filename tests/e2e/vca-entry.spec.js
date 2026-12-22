import { test, expect } from './fixtures.js';
import { familyMember } from '../../src/lib/family/family.js';

test('VCA topic entry carries the chosen theme and keeps a parked main paper', async ({ page }) => {
  const member = familyMember('vca');
  const target = new URL('/practice', member.url);
  await page.route(member.url + '**', route => route.fulfill({ contentType: 'text/html', body: '<title>practice</title>' }));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-theme', '"dark"');
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, questions: [{ id: 6011, subject: 'vca', year: 4, type: 'mcq', q: 'กลับมาทำข้อเดิม', options: ['ก', 'ข'], answer: 0 }],
      answers: { 6011: 1 }, currentIdx: 0, useTimer: false, mode: 'quick', savedAt: Date.now(), selectedYear: 4,
    }));
  });
  await page.goto('/app');
  const entry = page.locator('.vmx-vca-entry');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible();
  await expect(entry).toHaveCount(0);
  await page.getByRole('button', { name: /^ค้นหา/ }).filter({ visible: true }).first().click();
  await page.getByRole('combobox', { name: 'ค้นหาใน VetMock' }).fill('ข้อสอบ vca');
  await page.locator('.vmx-omni-go-primary').click();
  await expect(entry).toHaveAttribute('href', target.href);
  await expect(entry).toContainText(member.name);
  await expect(page.locator('.vmx-subject-card', { hasText: 'รวมทุกหัวข้อ' }).first()).toBeVisible();
  const saved = () => page.evaluate(() => ['vmx-inflight-exam:guest', 'vmx-history'].map(key => localStorage.getItem(key)));
  const before = await saved();
  expect(before[0]).toContain('6011');
  await entry.focus();
  await expect(entry).toBeFocused();
  await entry.press('Enter');
  target.searchParams.set('vmt', 'dark');
  await expect(page).toHaveURL(target.href);
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-question-card')).toContainText('กลับมาทำข้อเดิม');
  expect(JSON.parse((await saved())[0]).answers).toEqual({ 6011: 1 });
  expect((await saved())[1]).toEqual(before[1]);
});
