import { test, expect } from './fixtures.js';

// The tools button stood over the bottom right corner of every page, and what a short page had there could not be
// scrolled out from under it: on an iPad mini on its side half of "ทำข้อที่บันทึกไว้" on the board was the button's.
const IPAD = { width: 1133, height: 687 };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({
        'vmx-selected-year': '5', 'vmx-selected-phase': '"1-mid"', 'vmx-seen-landing': '1', 'vmx-consent': 'essential', 'vmx-bookmarks': '[51020,51021]',
      })) localStorage.setItem(k, v);
    } catch { /* about:blank */ }
  });
  await page.setViewportSize(IPAD);
});

// What the shell holds over the page's own area, besides the header and the rail.
const over = () => {
  const main = document.querySelector('#main').getBoundingClientRect();
  return [...document.body.querySelectorAll('*')].filter((el) => {
    const c = getComputedStyle(el);
    if (c.position !== 'fixed' || c.visibility === 'hidden' || c.opacity === '0' || c.pointerEvents === 'none' || el.closest('.vmx-header-frame, .vmx-sidebar')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.right > main.left && r.left < main.right && r.bottom > 0 && r.top < innerHeight;
  }).map((el) => el.className || el.tagName);
};

test('nothing of the shell stands over a page', async ({ page }) => {
  for (const path of ['/app/pinboard', '/app/focus', '/app/course-scores', '/app/connect', '/app/library']) {
    await page.goto(path);
    await expect(page.locator('#main h1, #main h2').first()).toBeVisible();
    expect(await page.evaluate(over), path).toEqual([]);
  }
});

test('the tools open from the bar, inside the window, and close back to their button', async ({ page }) => {
  await page.goto('/app/pinboard');
  const button = page.locator('.vmx-header').getByRole('button', { name: 'เครื่องมือ', exact: true });
  await button.click();
  const menu = page.getByRole('menu', { name: 'เครื่องมือ' });
  await expect(menu.getByRole('menuitem')).toHaveCount(4);
  await page.waitForTimeout(500); // the panel's own opening
  const box = await menu.boundingBox();
  expect(box.x).toBeGreaterThan(256);
  expect(box.x + box.width).toBeLessThanOrEqual(IPAD.width);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(button).toBeFocused();
  await button.click();
  await menu.getByRole('menuitem', { name: /เครื่องคิดเลข/ }).click();
  await expect(page.getByRole('dialog').first()).toBeVisible();
});

test('a phone keeps its bar free of them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/app/pinboard');
  await expect(page.locator('.vmx-header')).toBeVisible();
  await expect(page.locator('.vmx-tools')).toBeHidden();
});

// The rail's last row was meant to stay at its foot, and the new design's rule for every row undid it.
test('the rail shows all its rows on an iPad mini, and "ทั้งหมด" stays at its foot on a lower window', async ({ page }) => {
  const rail = () => page.evaluate(() => {
    const nav = document.querySelector('.vmx-sidebar-nav').getBoundingClientRect();
    return [...document.querySelectorAll('.vmx-sidebar-nav .vmx-nav-row')].map((el) => {
      const r = el.getBoundingClientRect();
      return { name: el.querySelector('.vmx-sidebar-label').textContent, cut: Math.round(Math.max(0, r.bottom - nav.bottom)), tall: Math.round(r.height) };
    });
  });
  await page.goto('/app/pinboard');
  await expect(page.locator('.vmx-sidebar-more')).toBeAttached();
  const rows = await rail();
  expect(rows.length).toBeGreaterThan(8);
  expect(rows.filter((r) => r.cut > 0)).toEqual([]);
  expect(rows.filter((r) => r.tall < 44)).toEqual([]);
  await page.setViewportSize({ width: 1133, height: 560 });
  expect((await rail()).at(-1)).toMatchObject({ name: 'ทั้งหมด', cut: 0 });
});

test('the focus page: the clock, its button and all ten buddies on the first screen', async ({ page }) => {
  await page.goto('/app/focus');
  const start = page.getByRole('button', { name: 'เริ่มโฟกัส' });
  await expect(start).toBeVisible();
  await expect(page.locator('.vmx-buddy-chip')).toHaveCount(10);
  const low = await page.evaluate(() => [...document.querySelectorAll('.vmx-buddy-chip, [aria-label="เริ่มโฟกัส"]')].filter((el) => {
    const r = el.getBoundingClientRect(); const row = el.closest('.vmx-buddy-row')?.getBoundingClientRect();
    return r.bottom > innerHeight || (row && (r.right > row.right + 1 || r.left < row.left - 1));
  }).map((el) => el.textContent));
  expect(low).toEqual([]);
});
