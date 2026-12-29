// คลังศัพท์ at /app/words: the letters, the kinds, the search, one word beside the list or over it, and the ways to it.
import { test, expect } from './fixtures.js';
import { GLOSSARY } from '../../src/data/glossary.js';

const student = async (page, lang = null) => page.addInitScript((lang) => {
  localStorage.setItem('vmx-selected-year', '5');
  localStorage.setItem('vmx-seen-landing', '1');
  localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  if (lang) localStorage.setItem('vmx-lang', JSON.stringify(lang));
}, lang);
const list = (page) => page.locator('.vmx-word-list');
const row = (page, name) => list(page).getByRole('button', { name });
const sheet = (page) => page.getByRole('dialog');
const PHONE = { width: 480, height: 960 }, TABLET = { width: 1133, height: 687 };

test('on a phone: a letter, a word over the list, the next one, and Back to the place in the list', async ({ page }) => {
  await student(page);
  await page.setViewportSize(PHONE);
  await page.goto('/app/words');
  const letters = page.getByRole('slider', { name: 'เลือกตัวอักษร' });
  await expect(letters).toHaveAttribute('aria-valuetext', /^ตัว A มี \d+ คำ$/);
  // A tap on the column of F, then the keys: H is the second letter after it.
  const box = await letters.boundingBox();
  await page.mouse.click(box.x + box.width * (5.5 / 26), box.y + box.height - 10);
  await expect(letters).toHaveAttribute('aria-valuetext', /^ตัว F /);
  await letters.press('ArrowRight');
  await letters.press('ArrowRight');
  await expect(letters).toHaveAttribute('aria-valuetext', /^ตัว H /);
  await letters.press('ArrowLeft');
  await letters.press('ArrowLeft');

  await row(page, /^FIP/).click();
  await expect(sheet(page)).toHaveAccessibleName('FIP');
  await expect(sheet(page)).toContainText(GLOSSARY.find(({ term }) => term === 'FIP').defShort.split(' ')[0]);
  const after = sheet(page).getByRole('navigation', { name: 'คำข้างเคียง' }).locator('[data-step="1"]');
  const next = await after.innerText();
  await after.click();
  await expect(sheet(page)).toHaveAccessibleName(next.trim());
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(letters).toHaveAttribute('aria-valuetext', /^ตัว F /);
});

test('the picture of a word opens on the whole screen, and Back closes one thing at a time', async ({ page }) => {
  await student(page);
  await page.setViewportSize(PHONE);
  await page.goto('/app/words');
  await page.getByRole('searchbox', { name: 'ค้นคำศัพท์' }).fill('fip');
  await row(page, /^FIP/).click();
  await page.getByRole('button', { name: /^เปิดภาพ/ }).first().click();
  await expect(page.locator('.vmx-pic-layer img[data-ready]')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.vmx-pic-layer')).toHaveCount(0);
  await expect(sheet(page)).toHaveAccessibleName('FIP');
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole('searchbox', { name: 'ค้นคำศัพท์' })).toHaveValue('fip');
});

test('on a tablet the word stands beside the list, and its questions start from there', async ({ page }) => {
  await student(page);
  await page.setViewportSize(TABLET);
  await page.goto('/app/words#azotemia');
  const word = page.getByRole('article');
  await expect(word.getByRole('heading', { name: 'Azotemia' })).toBeVisible();
  await expect(row(page, /^Azotemia/)).toHaveAttribute('aria-current', 'true');
  await expect(sheet(page)).toHaveCount(0);
  const [left, right] = await Promise.all([list(page).boundingBox(), word.boundingBox()]);
  expect(right.x).toBeGreaterThan(left.x + left.width);
  await expect(page).toHaveURL(/\/app\/words$/);
  const go = word.getByRole('button', { name: /^ฝึก \d+ ข้อที่ใช้คำนี้$/ });
  const many = Number((await go.innerText()).match(/\d+/)[0]);
  await go.click();
  await expect(page.locator('.vmx-question-card')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.vmx-progress')).toContainText(`${many}`);
});

test('a short kind stands whole without letters, and a search looks through all of them', async ({ page }) => {
  await student(page);
  await page.setViewportSize(PHONE);
  await page.goto('/app/words');
  const kinds = page.getByRole('group', { name: 'เลือกหมวด' });
  await kinds.getByRole('button', { name: 'ยา', exact: true }).click();
  await expect(page.getByRole('slider')).toHaveCount(0);
  await expect(list(page).getByRole('listitem')).toHaveCount(GLOSSARY.filter(({ category }) => category === 'drug').length);
  await page.getByRole('searchbox').fill('bursa of');
  await expect(kinds.getByRole('button', { name: 'ทั้งหมด' })).toHaveAttribute('aria-pressed', 'true');
  await expect(row(page, /^Bursa of Fabricius/)).toBeVisible();
  await page.getByRole('searchbox').fill('zzzz');
  await expect(page.getByRole('status').filter({ hasText: 'ไม่พบคำนี้' })).toBeVisible();
});

test('the search box of the site finds a word and opens it', async ({ page }) => {
  await student(page);
  await page.setViewportSize(PHONE);
  await page.goto('/app/study');
  await page.getByRole('button', { name: /^ค้นหา/ }).first().click();
  await page.getByRole('combobox').fill('Bradyzoite');
  await page.locator('.vmx-omni-row[data-type="word"]').first().click();
  await expect(page).toHaveURL(/\/app\/words$/);
  await expect(sheet(page)).toHaveAccessibleName(/Bradyzoite/);
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/study$/);
});

test('in English the page speaks English, and a long name keeps to its row', async ({ page }) => {
  await student(page, 'en');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/app/words');
  await expect(page.getByRole('heading', { level: 1, name: 'Glossary' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Choose a group' }).getByRole('button', { name: 'Diseases' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Choose a letter' })).toHaveAttribute('aria-valuetext', /^A, \d+ words$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await list(page).evaluate((el) => [...el.querySelectorAll('button')].every((one) => one.scrollWidth <= one.clientWidth))).toBe(true);
});

test('in English a word tells its meaning in English; the card waits for the words, and the Thai stands where they cannot come', async ({ page }) => {
  await student(page, 'en');
  await page.setViewportSize(PHONE);
  let let_go, broken = false;
  const held = new Promise((done) => { let_go = done; });
  await page.route(/\/assets\/(avian|equine)-[^/]+\.js/, async (route) => {
    if (broken) return route.abort();
    await held;
    return route.continue();
  });
  await page.goto('/app/words#coccidiosis');
  const means = sheet(page).locator('.vmx-word-means');
  await expect(means.getByRole('status', { name: 'Opening the meaning' })).toBeVisible();
  let_go();
  await expect(means).toContainText('caused by Eimeria');
  await expect(means).toContainText('shuttle program: drug groups are changed');
  expect(await means.innerText()).not.toMatch(/[\u0E00-\u0E7F]/);
  // A field whose file does not come: what is written in Thai is shown, and nothing keeps waiting.
  broken = true;
  await page.goto('about:blank');
  await page.goto('/app/words#strangles');
  await expect(means).toContainText('ต่อมน้ำเหลืองใต้คาง');
  await expect(means.getByRole('status')).toHaveCount(0);
});
