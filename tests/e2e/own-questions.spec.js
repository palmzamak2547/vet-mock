// A question of one's own: typed, interrupted, kept, met in a set (src/views/QuestionManagerView.jsx).
import { test, expect } from './fixtures.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.addInitScript(() => {
    if (localStorage.getItem('own-questions-seeded')) return;
    localStorage.setItem('own-questions-seeded', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const kept = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vmx-custom-q') || '[]'));

test('what is typed survives a reload and a trip Home, and only the written options are kept', async ({ page }) => {
  await page.goto('/app/questions', { waitUntil: 'domcontentloaded' });
  await button(page, 'เพิ่มข้อสอบ').click();
  await page.getByLabel('คำถาม', { exact: true }).fill('สุนัขมีฟันแท้กี่ซี่');
  await page.getByLabel('ข้อความตัวเลือก A').fill('42');
  await page.getByLabel('ข้อความตัวเลือก C').fill('30');
  await page.getByLabel('ตั้งตัวเลือก C เป็นคำตอบที่ถูก').check();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByLabel('คำถาม', { exact: true })).toHaveValue('สุนัขมีฟันแท้กี่ซี่');
  await expect(page.getByLabel('ตั้งตัวเลือก C เป็นคำตอบที่ถูก')).toBeChecked();
  await page.goto('/app/schedule', { waitUntil: 'domcontentloaded' });
  await page.goto('/app/questions', { waitUntil: 'domcontentloaded' });
  await expect(page.getByLabel('ข้อความตัวเลือก C')).toHaveValue('30');
  // Leaving the form asks first, and the typing is still there after "keep typing".
  await button(page, 'ยกเลิก').click();
  await button(page, 'พิมพ์ต่อ').click();
  await button(page, 'บันทึก').click();
  await expect(page.getByText('สุนัขมีฟันแท้กี่ซี่', { exact: true })).toBeInViewport();
  expect(await kept(page)).toMatchObject([{ options: ['42', '30'], answer: 1, year: 5 }]);
  // Nothing is left over: the next visit is the list.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(button(page, 'เพิ่มข้อสอบ')).toBeVisible();
});

test('with nothing kept yet, adding and bringing in stand in one row', async ({ page }) => {
  await page.goto('/app/questions', { waitUntil: 'domcontentloaded' });
  for (const width of [390, 480, 320]) {
    await page.setViewportSize({ width, height: 664 });
    const add = await button(page, 'เพิ่มข้อสอบ').boundingBox();
    const bring = await page.locator('.vmx-own-tool').boundingBox();
    expect(bring.x, `${width}: beside it, not alone on a line`).toBeGreaterThanOrEqual(add.x + add.width);
    expect(Math.abs(bring.y + bring.height / 2 - (add.y + add.height / 2))).toBeLessThanOrEqual(2);
    expect(bring.width).toBeGreaterThanOrEqual(44);
  }
});

test('an empty key is refused, and the form keeps what was typed', async ({ page }) => {
  await page.goto('/app/questions', { waitUntil: 'domcontentloaded' });
  await button(page, 'เพิ่มข้อสอบ').click();
  await page.getByLabel('คำถาม', { exact: true }).fill('ข้อที่เฉลยยังว่าง');
  await page.getByLabel('ข้อความตัวเลือก B').fill('ข');
  await page.getByLabel('ข้อความตัวเลือก C').fill('ค');
  await button(page, 'บันทึก').click();
  await expect(page.getByRole('alertdialog').or(page.getByRole('dialog'))).toContainText('เฉลยยังไม่มีข้อความ');
  await button(page, 'เข้าใจแล้ว').click();
  await expect(page.getByLabel('ข้อความตัวเลือก B')).toHaveValue('ข');
  expect(await kept(page)).toHaveLength(0);
});

test('the form opens at its top from far down the list, and the list comes back where it was', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('vmx-custom-q')) return;
    localStorage.setItem('vmx-custom-q', JSON.stringify(Array.from({ length: 30 }, (_, i) => ({
      id: 60100 + i, subject: 'epidemiology', year: 5, type: 'tf', q: `ข้อที่ ${i + 1}`, answer: true }))));
  });
  await page.goto('/app/questions', { waitUntil: 'domcontentloaded' });
  const item = page.getByRole('button', { name: /^ข้อที่ 25 / });
  await expect(page.locator('.vmx-own-q')).toHaveCount(12);
  await button(page, 'ดูอีก 18 ข้อ').click();
  await item.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(1000);
  await item.click();
  await expect(page.getByLabel('คำถาม', { exact: true })).toHaveValue('ข้อที่ 25');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await button(page, 'ยกเลิก').click();
  await expect(item).toBeInViewport();
});

test('a question kept with two empty rows shows two options in a set, and loses the rows when saved again', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('vmx-custom-q')) return;
    const old = { id: 60200, subject: 'epidemiology', year: 5, type: 'mcq', q: 'ข้อเก่าที่มีแถวว่าง', options: ['ก', 'ข', '', ''], answer: 0 };
    localStorage.setItem('vmx-custom-q', JSON.stringify([old]));
    const now = Date.now();
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, questions: [old], answers: {}, currentIdx: 0, useTimer: false, examStartTime: now, savedAt: now, mode: 'quick', selectedYear: 5,
    }));
  });
  await page.goto('/app', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.getByText('ข้อเก่าที่มีแถวว่าง')).toBeVisible();
  await expect(page.getByRole('group', { name: 'ตัวเลือกคำตอบ' }).getByRole('button')).toHaveCount(2);
  await page.goto('/app/questions', { waitUntil: 'domcontentloaded' });
  await page.locator('.vmx-own-q').click();
  await expect(page.getByLabel(/^ข้อความตัวเลือก/)).toHaveCount(4);
  await button(page, 'บันทึก').click();
  await expect.poll(async () => (await kept(page))[0].options).toEqual(['ก', 'ข']);
});

const three = (page) => page.addInitScript(() => {
  if (localStorage.getItem('vmx-custom-q')) return;
  const own = (id, subject, q) => ({ id, subject, year: 5, type: 'tf', q, answer: true, tags: [] });
  localStorage.setItem('vmx-custom-q', JSON.stringify([
    own(60300, 'epidemiology', 'ความชุกนับรายเก่าด้วย'), own(60301, 'aquatic-clinic', 'ปลาหายใจด้วยเหงือก'), own(60302, 'epidemiology', 'อุบัติการณ์นับรายใหม่')]));
});

test('own questions stand by course, and a course opens as a set in one tap while no bank can be read', async ({ page }) => {
  await three(page);
  await page.route(/\/assets\/(questions|data)-/, (route) => route.abort());
  await page.goto('/app/questions', { waitUntil: 'domcontentloaded' });
  const course = page.getByRole('region', { name: 'ระบาดวิทยา' });
  await expect(course.locator('.vmx-own-q')).toHaveCount(2);
  await course.getByRole('button', { name: 'ฝึก', exact: true }).click();
  await expect(page.locator('.vmx-qtext')).toHaveText(/ความชุกนับรายเก่าด้วย|อุบัติการณ์นับรายใหม่/);
  await expect(page.getByText(/\/ 2 ข้อ|จาก 2/).first()).toBeVisible();
});

test('picking questions leaves the page and the bottom bar in sight, and Back ends it', async ({ page }) => {
  await three(page);
  await page.goto('/app/questions', { waitUntil: 'domcontentloaded' });
  await button(page, 'เลือกหลายข้อ').click();
  const bar = page.getByRole('group', { name: 'ข้อที่เลือก' });
  await expect(bar.getByRole('button', { name: 'ลบข้อที่เลือก' })).toBeDisabled();
  await page.getByRole('region', { name: 'ระบาดวิทยา' }).getByRole('button', { name: 'เลือกทั้งวิชา' }).click();
  await expect(bar).toContainText('เลือกแล้ว 2 ข้อ');
  const own = await bar.boundingBox(), nav = await page.locator('.vmx-bottom-nav').boundingBox();
  expect(own.height, 'the bar takes less than a quarter of the screen').toBeLessThan(664 / 4);
  expect(Math.round(own.y + own.height)).toBeLessThanOrEqual(Math.round(nav.y));
  await bar.getByRole('button', { name: 'เพิ่มแท็ก' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('ออกบ่อย');
  await page.getByRole('dialog').getByRole('button', { name: 'เพิ่ม', exact: true }).click();
  await expect(bar).toBeHidden();
  expect((await kept(page)).map((q) => q.tags)).toEqual([['ออกบ่อย'], [], ['ออกบ่อย']]);
  // Picked once more and left by Back: the page stays, nothing is picked.
  await button(page, 'เลือกหลายข้อ').click();
  await page.getByRole('checkbox').first().check();
  await page.goBack();
  await expect(bar).toBeHidden();
  await expect(page).toHaveURL(/\/app\/questions$/);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});
