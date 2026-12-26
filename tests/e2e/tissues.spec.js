// The tissue library at /app/tissues, its naming round, and the slide pictures under the notes that lead to it.
import { test, expect } from './fixtures.js';

const student = async (page) => page.addInitScript(() => {
  try {
    localStorage.setItem('vmx-selected-year', '2');
    localStorage.setItem('vmx-selected-phase', '"1-final"');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', '1');
  } catch { /* a page without storage */ }
});
const room = (page) => page.getByRole('dialog');
const large = (page) => page.locator('.vmx-pic-layer img[data-ready]');

test.beforeEach(async ({ page }) => { await student(page); });

test('a system, a tissue, its pictures; Back closes the picture and keeps the system', async ({ page }) => {
  await page.goto('/app/tissues');
  await page.getByRole('button', { name: 'กล้ามเนื้อ', exact: true }).click();
  await expect(page.locator('.vmx-tis-wall button')).toHaveCount(3);
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /กล้ามเนื้อเรียบ/ }).click();
  await expect(room(page)).toHaveAccessibleName('กล้ามเนื้อเรียบ');
  await expect(large(page)).toBeVisible();
  await page.getByRole('button', { name: 'ภาพถัดไป' }).click();
  await expect(room(page).locator('.vmx-drill-count')).toHaveText('2 / 5');
  await page.goBack();
  await expect(room(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'กล้ามเนื้อ', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('the words of a tissue open at their heading, and Back leads to the library again', async ({ page }) => {
  // From the wall, as a student does: Firefox's Back passes over a page nobody has touched, and a picture opened by
  // its address stands over one.
  await page.goto('/app/tissues');
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /กล้ามเนื้อเรียบ/ }).click();
  await expect(large(page)).toBeVisible();
  await page.getByRole('button', { name: 'อ่านในสรุป' }).click();
  const section = page.locator('.vmx-notes-section').filter({ has: page.getByRole('heading', { name: /Smooth muscle/ }) }).first();
  await expect(section).toBeVisible();
  // Below the bar of the page, and in the upper half of the screen.
  await expect.poll(async () => { const box = await section.boundingBox(); return box.y > 40 && box.y < 220; }).toBe(true);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'คลังภาพเนื้อเยื่อ' })).toBeVisible();
});

test('a round: a miss comes back until it is named, and what was named stays marked', async ({ page }) => {
  test.slow();
  await page.goto('/app/tissues');
  await page.getByRole('button', { name: /ทายชื่อเนื้อเยื่อ/ }).click();
  const options = page.locator('.vmx-drill-options button'), next = page.getByRole('button', { name: 'ต่อไป', exact: true });
  const learned = new Set(); // the names that were right after a miss: the round asks for them again
  for (let i = 0; i < 60 && !(await page.locator('.vmx-tis-done').count()); i += 1) {
    await expect(options).toHaveCount(4);
    const names = await options.allInnerTexts();
    const right = names.findIndex((name) => learned.has(name));
    await options.nth(right < 0 ? 0 : right).click();
    const answer = page.locator('.vmx-drill-options .is-right');
    await expect(answer).toHaveCount(1);
    if (await page.locator('.vmx-drill-options .is-wrong').count()) learned.add(await answer.innerText());
    await expect(page.locator('.vmx-tis-why .vmx-pic-see')).toBeVisible();
    await next.click();
  }
  const done = page.locator('.vmx-tis-done');
  await expect(done).toBeVisible();
  await expect(done.locator('.vmx-tis-played li')).toHaveCount(10);
  await expect(done.locator('.is-known')).toHaveCount(10 - await done.locator('.is-missed').count());
  const right = await done.locator('.is-known').count();
  await expect(done).toContainText(`${right} จาก 10`);
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('.vmx-tis-play')).toContainText(`ทายถูกแล้ว ${right} จาก`);
});

test('a picture that did not come can be asked for again', async ({ page }) => {
  let lost = true;
  await page.route('**/figures/vet-histo/**', (route) => (lost ? route.abort() : route.fallback()));
  await page.goto('/app/tissues#smooth-muscle');
  const again = room(page).getByRole('button', { name: 'ลองใหม่' });
  await expect(again).toBeVisible();
  lost = false;
  await again.click();
  await expect(large(page)).toBeVisible();
});

test('a slide picture under the notes opens on the whole screen and names its tissue', async ({ page }) => {
  await page.goto('/app/tissues#renal-corpuscle');
  await page.getByRole('button', { name: 'อ่านในสรุป' }).click();
  const figure = page.locator('.vmx-notes-section figure').filter({ has: page.locator('.vmx-slide-foot > a:not([download])') }).first();
  await figure.scrollIntoViewIfNeeded();
  const name = await figure.locator('.vmx-slide-foot > a:not([download])').innerText();
  await figure.getByRole('button', { name: /^ขยายภาพจากสไลด์/ }).click();
  await expect(room(page)).toHaveAccessibleName(name);
  await expect(large(page)).toBeVisible();
  await page.getByRole('button', { name: 'ดูในคลังภาพเนื้อเยื่อ' }).click();
  await expect(page).toHaveURL(/\/app\/tissues$/);
  await expect(room(page)).toHaveAccessibleName(name);
});
