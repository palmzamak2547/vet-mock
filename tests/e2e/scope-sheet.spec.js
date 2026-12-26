import { test, expect } from './fixtures.js';

// The year and the exam period, changed in one sheet over the page it was opened from
// (src/components/ScopeSheet.jsx). Until 23 Dec 2026 each half of the pill in the header led to a page of its
// own, and a pick there always ended on Home, whatever the student had been reading. The day is the pinned
// 25 Sep 18:15: year 5 has written its midterm that week and its final is ahead.

const PHONE = { width: 390, height: 664 };
async function open(page, context, path, { phase = '1-final', design, size = PHONE } = {}) {
  await page.setViewportSize(size);
  await context.addInitScript(([p, d]) => {
    try {
      if (localStorage.getItem('vmx-selected-year')) return;
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-selected-phase', JSON.stringify(p));
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      if (d) localStorage.setItem('vmx-design', d);
    } catch { /* the page says so */ }
  }, [phase, design]);
  await page.goto(path);
  await expect(page.locator('#main')).toBeVisible({ timeout: 20_000 });
}
const pill = (page) => page.getByRole('button', { name: /สลับช่วงสอบหรือชั้นปี/ });
const sheet = (page) => page.getByRole('dialog', { name: 'ชั้นปีและช่วงสอบ' });
/** Its box once it has arrived: it comes up, or grows out of the pill, in under half a second. */
async function settled(page) {
  let last = '';
  await expect.poll(async () => { const now = JSON.stringify(await sheet(page).boundingBox()); const same = now === last; last = now; return same; }).toBe(true);
  return JSON.parse(last);
}

test('a period is changed where the student is reading, and the page stays', async ({ page, context }) => {
  await open(page, context, '/app/progress');
  await pill(page).click();
  const box = await settled(page);
  expect(Math.round(box.y + box.height), 'at the foot of the phone').toBe(PHONE.height);
  expect(box.y).toBeGreaterThan(40);
  await expect(sheet(page).getByRole('button', { name: /เทอม 1 กลางภาค/ })).toContainText('สอบแล้ว');
  await expect(sheet(page).getByRole('button', { name: /เทอม 1 ปลายภาค/ })).toContainText(/อีก \d+ วัน/);
  await sheet(page).getByRole('button', { name: /เทอม 1 กลางภาค/ }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page).toHaveURL(/\/app\/progress$/);
  await expect(pill(page)).toContainText('ทม.1 กลาง');
  await expect(pill(page)).toBeFocused();

  // Theirs until they say otherwise; the timetable's own is one tap away.
  await pill(page).click();
  await expect(sheet(page).getByRole('button', { name: /เทอม 1 กลางภาค/, pressed: true })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'ตามตารางสอบ' }).click();
  await expect(pill(page)).toContainText('ทม.1 ปลาย');
});

test('another year opens on Home with its own periods, and the sheet stays to choose one', async ({ page, context }) => {
  await open(page, context, '/app/progress');
  await pill(page).click();
  await sheet(page).getByRole('button', { name: 'ปี 3', exact: true }).click();
  await expect(sheet(page).getByRole('button', { name: 'ปี 3', exact: true, pressed: true })).toBeVisible();
  await expect(page.locator('.vmx-subject-grid')).toBeAttached({ timeout: 20_000 });
  // No timetable of year 3 is in the app: no date is made up for it.
  await expect(sheet(page).locator('.vmx-scope-papers')).not.toContainText(/\d+ (ก\.ย\.|พ\.ย\.)|สอบแล้ว|อีก \d+ วัน/);
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('.vmx-context-group')).toContainText('ปี 3');
});

const view = (page) => page.evaluate(() => (history.state?.vmxCaseSheet ? 'sheet' : history.state?.vmxView));

test('Back closes the sheet and leaves the page where it was', async ({ page, context }) => {
  await open(page, context, '/app');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20_000 });
  await page.locator('.vmx-bottom-nav').getByRole('button', { name: /โปรไฟล์/ }).click();
  await expect.poll(() => view(page)).toBe('profile');
  await expect(page.locator('#main')).toBeFocused();
  await pill(page).click();
  await expect(sheet(page)).toBeVisible();
  await page.goBack();
  await expect(sheet(page)).toBeHidden();
  expect(await view(page)).toBe('profile');
  await expect(pill(page)).toBeFocused();

  // Closed with a pick, or any other way, the next Back is the page's own.
  await pill(page).click();
  await sheet(page).getByRole('button', { name: /เทอม 1 กลางภาค/ }).click();
  await expect(pill(page)).toContainText('ทม.1 กลาง');
  await expect.poll(() => view(page)).toBe('profile');
  await page.goBack();
  await expect(page.locator('.vmx-subject-grid')).toBeVisible();

  // Another year puts Home under the sheet: Back closes the sheet, and one more goes to the page before.
  await page.goForward();
  await expect.poll(() => view(page)).toBe('profile');
  await expect(page.locator('#main')).toBeFocused();
  await pill(page).click();
  await sheet(page).getByRole('button', { name: 'ปี 4', exact: true }).click();
  await expect(page.locator('.vmx-subject-grid')).toBeAttached();
  await page.goBack();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('.vmx-subject-grid')).toBeVisible();
  expect(await view(page)).toBe('home');
  await page.goBack();
  await expect.poll(() => view(page)).toBe('profile');
});

test('on a phone the sheet goes down with the finger', async ({ page, context }) => {
  await open(page, context, '/app/progress');
  await pill(page).click();
  const top = (await settled(page)).y;
  const head = await sheet(page).locator('.vmx-scope-head h2').boundingBox();
  const x = head.x + 20; const y = head.y + head.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 40, { steps: 4 });
  expect((await sheet(page).boundingBox()).y).toBeCloseTo(top + 40, 0);
  await page.waitForTimeout(150); // held still, then let go where it is: not a flick
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await sheet(page).boundingBox()).y - top)).toBeLessThanOrEqual(1);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 260, { steps: 6 });
  await page.mouse.up();
  await expect(sheet(page)).toBeHidden();
  await expect(pill(page)).toBeFocused();
  // A flick closes it too, however short.
  await pill(page).click();
  await settled(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  // The finger's times are written on the moves: a busy machine sent the three of them so slowly that they were no flick.
  await sheet(page).locator('.vmx-scope-head').evaluate((head, at) => {
    const now = performance.now();
    const send = (type, dy, ms) => {
      const event = new PointerEvent(type, { bubbles: true, clientX: at.x, clientY: at.y + dy, pointerId: 1 });
      Object.defineProperty(event, 'timeStamp', { value: now + ms });
      head.dispatchEvent(event);
    };
    send('pointermove', 20, 10); send('pointermove', 40, 20); send('pointermove', 60, 30); send('pointerup', 60, 35);
  }, { x, y });
  await page.mouse.up();
  await expect(sheet(page)).toBeHidden();
});

test('on a wide screen the sheet hangs from the pill, whole', async ({ page, context }) => {
  await open(page, context, '/app/progress', { size: { width: 1280, height: 720 } });
  const from = await pill(page).boundingBox();
  await pill(page).click();
  const box = await settled(page);
  expect(Math.abs(box.x - from.x)).toBeLessThanOrEqual(1);
  expect(box.y - (from.y + from.height)).toBeGreaterThanOrEqual(0);
  expect(box.y - (from.y + from.height)).toBeLessThanOrEqual(8);
  expect(box.y + box.height).toBeLessThanOrEqual(720);
});

test('the classic design keeps a page for the year and one for the period', async ({ page, context }) => {
  await open(page, context, '/app/progress', { design: 'classic' });
  await page.getByRole('button', { name: /สลับช่วงสอบ/ }).click();
  await expect(page).toHaveURL(/\/app\/phase$/);
  await page.getByRole('button', { name: /เทอม 1 กลางภาค/ }).click();
  await page.getByRole('button', { name: /สลับชั้นปี/ }).click();
  await expect(page).toHaveURL(/\/app\/year$/);
});

// ระบาดวิทยา sits only the final. Under the midterm its page is empty and offers the way out.
for (const design of ['glass', 'classic']) {
  test(`a subject outside the period is found again without losing the page (${design})`, async ({ page, context }) => {
    await open(page, context, '/app', { phase: '1-mid', design });
    await page.locator('.vmx-subject-grid [data-subject="epidemiology"]').click();
    await page.locator('.vmx-paper-empty').getByRole('button', { name: 'เปลี่ยนช่วงสอบ' }).click();
    const from = design === 'glass' ? sheet(page) : page.locator('#main');
    await from.getByRole('button', { name: /เทอม 1 ปลายภาค/ }).click();
    await expect(page.locator('.vmx-subject-card', { hasText: 'รวมทุกหัวข้อ' })).toBeVisible();
    await expect(page.locator('.vmx-paper-empty')).toHaveCount(0);
  });
}
