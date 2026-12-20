import { test, expect } from './fixtures.mjs';

const active = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vca:session:v1')));
const results = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vca:results:v1')) || []);
async function start(page, query) {
  await page.goto('/practice?' + query);
  await page.locator('.builder-sum button.btn-ink').click();
  await expect(page.locator('.run-card [role=radio]').first()).toBeVisible({ timeout: 40000 });
}
async function jump(page, n) {
  await page.keyboard.press('KeyG');
  await page.locator('.qmap-cell').nth(n).click();
}
const failBank = (page) => page.route('**/bank/*.json', (route) => route.fulfill({ json: {} }));

test('replacement failure preserves a timed attempt unchanged', async ({ page }) => {
  await start(page, 'mode=mock&d=swine&n=10');
  await page.keyboard.press('Digit1');
  await page.keyboard.press('KeyF');
  await jump(page, 2);
  const before = await active(page);
  expect(before.cursor).toBe(2);
  expect(before.flags).toHaveLength(1);
  expect(Object.keys(before.answers)).toHaveLength(1);
  expect(before.deadline).toBeTruthy();
  await failBank(page);
  await page.goto('/d/avian');
  await page.getByRole('button', { name: 'ฝึก 10 ข้อ' }).click();
  await page.getByText('เริ่มชุดใหม่แทน').click();
  await expect(page.getByRole('button', { name: 'ฝึก 10 ข้อ' })).toBeEnabled();
  expect(await active(page)).toEqual(before);
  await expect(page.getByRole('dialog', { name: 'เริ่มชุดไม่ได้' })).toContainText('ชุดเดิมยังเก็บไว้ครบ');
});

for (const mock of [false, true]) {
  test('unavailable bank blocks submission and retry restores ' + (mock ? 'expired mock' : 'practice'), async ({ page }) => {
    await start(page, 'd=swine&n=10' + (mock ? '&mode=mock' : ''));
    const before = await active(page);
    await failBank(page);
    await page.reload();
    await expect(page.locator('.run .notice-error')).toBeVisible();
    await jump(page, -1);
    await page.keyboard.press('Enter');
    expect(await results(page)).toHaveLength(0);
    await expect(page.locator('.run-actions button.btn-ink')).toBeDisabled();
    if (mock) {
      await page.keyboard.press('KeyG');
      await expect(page.locator('.sheet:has(.qmap) .sheet-actions button.btn-ink')).toBeDisabled();
      await page.keyboard.press('Escape');
      await page.clock.setFixedTime(new Date(before.deadline + 1000));
      await page.reload();
      await expect(page.locator('.run .notice-error')).toBeVisible();
      expect(await results(page)).toHaveLength(0);
    }
    expect((await active(page)).id).toBe(before.id);
    await page.unrouteAll();
    await page.getByRole('button', { name: 'ลองอีกครั้ง' }).click();
    if (mock) {
      await expect(page.locator('.result-hero')).toBeVisible();
      expect(await results(page)).toHaveLength(1);
    } else await expect(page.locator('.run-card')).toBeVisible();
  });
}

test('repeat preserves untimed bank mix and filters, double submit saves once', async ({ page }) => {
  await start(page, 'mode=mock&d=swine,avian&n=25&mix=bank&s=0&st=unseen&src=vca&t=vca/swine,vca/poultry');
  const before = await active(page);
  expect(before.meta).toMatchObject({
    size: 25, mix: 'bank', perQuestion: 0, status: 'unseen', source: 'vca',
    domains: ['swine', 'avian'], topics: ['vca/swine', 'vca/poultry'],
  });
  await page.keyboard.press('KeyG');
  await page.locator('.sheet:has(.qmap) .sheet-actions button.btn-ink').click();
  await page.locator('.sheet:has(.submit-tally) .sheet-actions button.btn-ink').evaluate((el) => { el.click(); el.click(); });
  await page.getByText('ทำชุดใหม่แบบเดิม').click();
  expect(await results(page)).toHaveLength(1);
  await page.locator('.builder-sum button.btn-ink').click();
  await expect(page.locator('.run-card')).toBeVisible();
  expect((await active(page)).meta).toEqual(before.meta);
});

test('practice counts only answered items when finishing via the last item', async ({ page }) => {
  await start(page, 'd=swine&n=10');
  await jump(page, -1);
  await page.locator('.run-card [role=radio]').first().click();
  await page.locator('.run-actions button.btn-ink').click();
  await expect(page.locator('.result-hero')).toBeVisible();
  expect((await results(page))[0]).toMatchObject({ total: 1, answered: 1 });
});

test('a real 150-question mock leaves tappable header controls at question 100', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await start(page, 'mode=mock&n=150');
  await jump(page, 99);
  await page.goto('/about');
  await page.evaluate(() => document.fonts.ready);
  const resume = page.locator('.topbar-act .btn-ink');
  await expect(resume).toContainText('ทำต่อ 100/150');
  for (const width of [320, 340, 360, 375, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(async () => page.evaluate(() => document.querySelector('.topbar-act').getBoundingClientRect().left - document.querySelector('.brand').getBoundingClientRect().right)).toBeGreaterThanOrEqual(0);
    if (width === 320) await test.info().attach('paused-320', { body: await page.locator('.topbar').screenshot(), contentType: 'image/png' });
    await page.locator('.brand').tap({ trial: true });
    await page.locator('.topbar-act .vm-family summary').first().tap({ trial: true });
    await resume.tap({ trial: true });
  }
  await resume.tap();
  await expect(page.locator('.run-count')).toContainText('100');
});
