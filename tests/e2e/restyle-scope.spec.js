// One small change to a page is styled where it happens. Until 24 Dec 2026 a rule on the root (:has() over the whole
// document) made the browser style every element again for each node that came or went: 16,141 on the faculty page of the time.
import { test, expect } from './fixtures.js';

test.use({ serviceWorkers: 'block' });

/** The most elements one style pass went over while `change` ran in the page. */
async function restyled(page, change) {
  const cdp = await page.context().newCDPSession(page);
  const events = [];
  cdp.on('Tracing.dataCollected', ({ value }) => events.push(...value));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', categories: 'devtools.timeline' });
  await page.evaluate(change);
  const over = new Promise((done) => { cdp.once('Tracing.tracingComplete', done); });
  await cdp.send('Tracing.end');
  await over;
  await cdp.detach();
  return Math.max(0, ...events.filter((e) => e.name === 'UpdateLayoutTree').map((e) => e.args.elementCount || 0));
}

test('a node that comes into a long page is styled alone, not with the page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium says how much it styled');
  await page.goto('/app/faculty');
  await expect(page.locator('#main')).toBeFocused();
  // Every name with an "a" in it: the list as long as it can be (the page folds it since 5.383.0).
  await page.getByRole('textbox', { name: 'ค้นหาอาจารย์' }).fill('a');
  await expect.poll(() => page.evaluate(() => document.querySelectorAll('#main *').length)).toBeGreaterThan(1500);
  // The list's own first style is not what is measured: let it be drawn, with its fonts, before the trace starts.
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let i = 0; i < 3; i += 1) await new Promise(requestAnimationFrame);
    await Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime < 5000).map((a) => a.finished.catch(() => {})));
  });
  const all = await page.evaluate(() => document.querySelectorAll('*').length);
  const came = await restyled(page, () => {
    document.querySelector('#main').append(Object.assign(document.createElement('span'), { id: 'came' }));
    document.body.getBoundingClientRect();
  });
  const went = await restyled(page, () => { document.getElementById('came').remove(); document.body.getBoundingClientRect(); });
  expect(came, 'the trace said nothing').toBeGreaterThan(0);
  expect(Math.max(came, went), `of ${all} elements`).toBeLessThan(300);
});

test('a timed paper stands still, and only while it is open', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    const now = Date.now();
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, questions: [{ id: 6006, subject: 'vca', type: 'mcq', q: 'ข้อสอบจับเวลา', options: ['A', 'B', 'C'], answer: 1, explain: 'ตัวอย่าง' }],
      answers: {}, currentIdx: 0, useTimer: true, timePerQ: 600, questionDeadline: now + 500_000, examStartTime: now,
      savedAt: now, mode: 'exam', selectedYear: 4, selectedPhase: '2-final',
    }));
  });
  await page.goto('/app');
  const timed = () => page.evaluate(() => document.documentElement.hasAttribute('data-vmx-timed'));
  expect(await timed()).toBe(false);
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-timer')).toBeVisible();
  expect(await timed()).toBe(true);
  const moves = () => page.evaluate(() => {
    const probe = Object.assign(document.createElement('div'), { style: 'animation: vmx-glass-fade 1s' });
    document.querySelector('#main').append(probe);
    const name = getComputedStyle(probe).animationName;
    probe.remove();
    return name;
  });
  expect(await moves()).toBe('none');
  await page.goBack();
  await page.getByRole('button', { name: 'เก็บไว้แล้วออก', exact: true }).click();
  await expect(page.locator('.vmx-timer')).toHaveCount(0);
  expect(await timed()).toBe(false);
  expect(await moves()).toBe('vmx-glass-fade');
});
