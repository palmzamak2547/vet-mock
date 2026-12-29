import { test, expect } from './fixtures.js';

// The clinical calculator (Palm, 24 Dec 2026, a phone picture): every sum asked for the weight again, the answer was a
// red box with a dash in it, and Back left the page under the calculator.

test.use({ viewport: { width: 480, height: 900 } });

async function open(page) {
  await page.addInitScript(() => { try { localStorage.setItem('vmx-selected-year', '5'); } catch { /* no storage */ } });
  await page.goto('/app/about');
  await expect(page.locator('#main h1')).toBeVisible();
  // The listener comes with the page's first effects.
  await expect(async () => {
    await page.evaluate(() => dispatchEvent(new Event('vmx-open-vetcalc')));
    await expect(page.locator('.vmx-calc')).toBeVisible({ timeout: 1500 });
  }).toPass();
  return page.getByRole('dialog', { name: 'คำนวณคลินิก' });
}

test('the weight is typed once, and every sum has it', async ({ page }) => {
  const sheet = await open(page);
  // The animal was 42 px high until 5.380.0.
  for (const name of ['สุนัข', 'แมว']) expect(await sheet.getByRole('button', { name, exact: true }).evaluate((el) => el.offsetHeight)).toBeGreaterThanOrEqual(44);
  await sheet.getByLabel('น้ำหนัก').fill('20');
  await expect(sheet.getByRole('button', { name: /พลังงาน/ })).toContainText('670 kcal/วัน');
  await expect(sheet.getByRole('button', { name: /อินซูลิน/ })).toContainText('44 U/วัน');
  await sheet.getByRole('button', { name: /ให้เลือด/ }).click();
  const calc = page.locator('.vmx-calc');
  await expect(calc.getByLabel('น้ำหนัก')).toHaveValue('20');
  await calc.getByLabel('PCV ตอนนี้').fill('12');
  await expect(calc.locator('.vmx-calc-answer')).toContainText('390 mL');
  // A target below the PCV of now used to answer with a volume below zero.
  await calc.getByLabel('PCV ที่อยากได้').fill('10');
  await expect(calc.locator('.vmx-calc-answer')).toContainText('PCV ที่อยากได้ต้องสูงกว่าตอนนี้');
});

test('a field touched as the sheet opens keeps the keyboard, so nothing typed is lost', async ({ page }) => {
  await page.goto('/app/about');
  await expect(page.locator('#main h1')).toBeVisible();
  const moves = page.evaluate(() => new Promise((resolve) => {
    const seen = [];
    new MutationObserver((_, watch) => {
      const field = document.querySelector('.vmx-calc input');
      if (!field) return;
      watch.disconnect();
      field.focus();
      document.addEventListener('focusin', (event) => seen.push(event.target.getAttribute('aria-label') || event.target.tagName));
      // The dialog takes the keyboard on its first frame, which WebKit drew up to a quarter of a second later.
      setTimeout(() => resolve([document.activeElement === field, seen]), 1200);
    }).observe(document.body, { childList: true, subtree: true });
    const ask = setInterval(() => {
      if (document.querySelector('.vmx-calc')) clearInterval(ask);
      else dispatchEvent(new Event('vmx-open-vetcalc'));
    }, 100);
  }));
  expect(await moves).toEqual([true, []]);
});

test('Back goes from a sum to the list, then closes, and the page under it stays', async ({ page }) => {
  const sheet = await open(page);
  const calc = page.locator('.vmx-calc');
  await sheet.getByRole('button', { name: /แปลงหน่วย/ }).click();
  await expect(calc.getByRole('heading', { name: /แปลงหน่วย/ })).toBeVisible();
  await page.goBack();
  await expect(calc.getByRole('heading', { name: 'คำนวณคลินิก' })).toBeVisible();
  await page.goBack();
  await expect(calc).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/about$/);
  // Closed from inside a sum: both entries go, so the next Back is the page's own.
  await (await open(page)).getByRole('button', { name: /แปลงหน่วย/ }).click();
  await calc.getByRole('button', { name: 'ปิด' }).click();
  await expect(calc).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => history.state?.vmxCaseSheet ?? null)).toBe(null);
});

test('a cat is never shown the dose of a dog, and nothing runs past the edge of a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  const calc = page.locator('.vmx-calc');
  await calc.getByRole('button', { name: 'แมว' }).click();
  await calc.getByRole('button', { name: /คลังยา/ }).click();
  await calc.getByLabel('ค้นหายา').fill('enro');
  const row = calc.getByRole('button', { name: /Enrofloxacin/ });
  await expect(row).toContainText('5 mg/kg');
  await calc.getByLabel('น้ำหนัก').fill('4');
  await expect(row).toContainText('20 mg');
  await row.click();
  await expect(calc.locator('.vmx-calc-drug-more')).toContainText('จำกัดที่ 5 mg/kg สำหรับแมว');
  const past = await calc.evaluate((el) => {
    const edge = el.getBoundingClientRect().right + 0.5;
    return [...el.querySelectorAll('*')].filter((n) => n.getBoundingClientRect().right > edge).map((n) => n.className || n.tagName);
  });
  expect(past).toEqual([]);
});

// The ring for a focused button brings corners of its own: over a shape set by a class they made a round button square.
test('the tools button stays round when it is pressed', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has the bottom bar in its place');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => { try { localStorage.setItem('vmx-selected-year', '5'); } catch { /* no storage */ } });
  await page.goto('/app/about');
  await expect(page.locator('#main h1')).toBeVisible();
  const fab = page.getByRole('button', { name: 'เครื่องมือ', exact: true });
  await fab.click();
  await expect(page.getByRole('menuitem', { name: /เครื่องคิดเลข/ })).toBeVisible();
  // 50% and 999px draw the same circle on a square: ask for the shape, not for the way it is written.
  await expect.poll(() => fab.evaluate((el) => {
    const { width, height } = el.getBoundingClientRect();
    const radius = getComputedStyle(el).borderTopLeftRadius;
    return Math.abs(width - height) < 1 && (radius.endsWith('%') ? parseFloat(radius) >= 50 : parseFloat(radius) >= width / 2);
  })).toBe(true);
  await page.getByRole('menuitem', { name: /เครื่องคิดเลข/ }).click();
  await expect(page.locator('.vmx-calc')).toBeVisible();
});
