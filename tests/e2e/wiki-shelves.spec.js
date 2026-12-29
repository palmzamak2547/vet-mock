import { test, expect } from './fixtures.js';
import { SHELF_TOTALS } from '../../src/lib/vetwiki/shelf.generated.js';

// The shelves of the VetWiki index (Palm, 28 Dec 2026: calm, and finished books only). On an iPad on its side the first
// shelf had an empty board under it, on a phone it began 1,400 px down, and in English long names ran out of their books.
const open = async (page, size, { lang } = {}) => {
  await page.setViewportSize(size);
  await page.addInitScript(([shown]) => {
    try {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      if (shown) localStorage.setItem('vmx-lang', JSON.stringify(shown));
    } catch { /* no storage */ }
  }, [lang]);
  await page.goto('/wiki');
  await expect(page.locator('.vw-spine').first()).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => Promise.all([document.fonts.load('600 14px Sarabun', 'Aก'), document.fonts.ready]));
};

for (const [width, height] of [[390, 664], [480, 960], [820, 1180], [1133, 687]]) {
  test(`the shelf comes first at ${width}, and every board of it holds a book`, async ({ page }) => {
    await open(page, { width, height });
    const boards = await page.locator('.vw-spines').evaluateAll((shelves) => shelves.map((shelf) => ({
      boards: Math.round(shelf.offsetHeight / shelf.querySelector('li').offsetHeight),
      filled: new Set([...shelf.querySelectorAll('.vw-spine')].map((spine) => spine.closest('li').offsetTop)).size,
    })));
    for (const shelf of boards) expect(shelf.boards).toBe(shelf.filled);
    // The first book is whole or nearly so on the first screen.
    expect(await page.locator('.vw-spine').first().evaluate((spine) => spine.getBoundingClientRect().top + 150)).toBeLessThan(height);
    // The picture books stand on boards that are full too.
    const books = await page.locator('.vw-plates li').evaluateAll((all) => all.map((book) => book.offsetTop));
    expect(books).toHaveLength(6);
    expect(new Set(books).size).toBe(width < 720 ? 2 : 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test('the page is a search box and books: no notes half done, no second way in between the shelves', async ({ page }) => {
  await open(page, { width: 480, height: 960 });
  await expect(page.locator('.vw-spine')).toHaveCount(SHELF_TOTALS.subjects);
  // Notes no one has checked against a source are not a book. They stand in the list, under a heading that says so.
  await expect(page.locator('main')).not.toContainText('ยังไม่ได้ตรวจ');
  await expect(page.locator('main h2')).toHaveCount(4); // three years and the picture books
  await expect(page.locator('.vmx-feature-tip')).toHaveCount(0);
  // The other two ways to look are at the foot, and each begins at its top.
  await page.getByRole('button', { name: 'รายการ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'โน้ตที่ยังไม่ได้ตรวจทาน' })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole('button', { name: 'ชั้นหนังสือ', exact: true }).click();
  await expect(page.locator('.vw-spine')).toHaveCount(SHELF_TOTALS.subjects);
});

test('a volume pulled out shows its own pictures, each a way into the library', async ({ page }) => {
  await open(page, { width: 390, height: 664 });
  await page.locator('#vw-spine-equine-medicine').click();
  const plates = page.getByRole('list', { name: 'ภาพจริงของวิชานี้ในคลังภาพ' }).getByRole('link');
  await expect(plates).toHaveCount(4);
  expect(await plates.evaluateAll((all) => Math.min(...all.map((plate) => plate.offsetWidth)))).toBeGreaterThanOrEqual(44);
  await expect.poll(() => plates.locator('img').evaluateAll((all) => all.every((img) => img.naturalWidth > 0))).toBe(true);
  await plates.first().click();
  await expect(page).toHaveURL(/\/app\/tissues/);
  // The picture opens over its shelf. One Back leads to the volume again: it used to close the picture only and leave
  // the student on a wall of pictures nobody had asked for, unless it came before the picture did.
  const room = page.getByRole('dialog');
  await expect(room).toBeVisible({ timeout: 20_000 });
  await page.goBack();
  await expect(plates.first()).toBeVisible();
  await expect(room).toHaveCount(0);
  // Closed with a key, the picture leaves its shelf, and Back leads to the volume from there too.
  await plates.first().click();
  await expect(room).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('Escape');
  await expect(room).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'คลังภาพแล็บ' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => history.state?.vmxCaseSheet ?? null)).toBe(null); // its own step back has landed
  await page.goBack();
  await expect(plates.first()).toBeVisible();
});

test('the next volume pulled out shows its own pictures, not those of the one before', async ({ page }) => {
  await open(page, { width: 1133, height: 687 });
  const plates = page.getByRole('list', { name: 'ภาพจริงของวิชานี้ในคลังภาพ' }).getByRole('link');
  await page.locator('#vw-spine-equine-medicine').click();
  await expect(plates).toHaveCount(4);
  // Equine reproduction has none.
  await page.locator('#vw-spine-equine-repro').click();
  await expect(page.locator('#vw-volume-equine-repro')).toBeVisible();
  await expect(plates).toHaveCount(0);
});

test('a picture book opens its own shelf of the library, and Back stands before the books again', async ({ page }) => {
  await open(page, { width: 390, height: 664 });
  const books = page.locator('.vw-plates');
  await books.scrollIntoViewIfNeeded();
  await expect.poll(() => books.locator('img').first().evaluate((img) => img.naturalWidth)).toBeGreaterThan(100);
  await books.getByRole('link', { name: /เชื้อและปรสิต/ }).click();
  await expect(page).toHaveURL(/\/app\/tissues/);
  await expect(page.getByRole('button', { name: /เชื้อและปรสิต/, pressed: true })).toBeVisible({ timeout: 60_000 });
  await page.goBack();
  await expect(books).toBeInViewport();
});

test('in English every name stays on its book', async ({ page }) => {
  await open(page, { width: 480, height: 960 }, { lang: 'en' });
  await expect(page.locator('.vw-spine-title').filter({ hasText: 'Epidemiology' })).toBeVisible({ timeout: 60_000 });
  const out = await page.locator('.vw-spine').evaluateAll((spines) => spines.filter((spine) => {
    const name = document.createRange();
    name.selectNodeContents(spine.querySelector('.vw-spine-title'));
    const words = name.getBoundingClientRect(), book = spine.getBoundingClientRect(), count = spine.querySelector('.vw-spine-count').getBoundingClientRect();
    return words.bottom > count.top + 1 || words.left < book.left - 1 || words.right > book.right + 1;
  }).map((spine) => spine.textContent));
  expect(out).toEqual([]);
});
