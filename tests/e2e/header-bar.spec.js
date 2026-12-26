import { test, expect, PINNED_NOW } from './fixtures.js';
import { VISITS } from './lib/sites.js';
import { connectedOnly } from './lib/connected.js';

// The bar at the top of every page (src/components/HeaderBar.jsx), as a signed-in student has it: the way back
// in the corner, what is studied or the page's own title, and the tools, one kind of control throughout.
// Until 23 Dec 2026 it was a row of bordered bubbles 34, 44 and 50 px tall, its search glass stood off the
// middle of its circle, at 1440 px the bar ended short of the screen on both sides, and it never said which
// page it lay over. The modeled student and the answered network of tests/e2e/lib/sites.js; nothing real called.
connectedOnly();
test.use({ serviceWorkers: 'block' });

const PHONE = { width: 390, height: 664 };
async function open(page, context, baseURL, path, size) {
  await page.setViewportSize(size);
  await VISITS.vetmock.open(context, { origin: new URL(baseURL).origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW) });
  await page.goto(path);
  await expect.poll(() => VISITS.vetmock.ready(page), { timeout: 20_000 }).toBe(true);
}
const scrollTo = (page, top) => page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top);
// The title rises into the bar. A click that meets it on the way is tried again by Playwright, and each new try
// scrolls the page to bring the button "into view": for a button in a sticky bar that is the top of the page,
// where there is no title to click any more.
const settled = (title) => expect.poll(() => title.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);

test('every control in the bar is one height, and a lone glyph stands in the middle of it', async ({ page, context, baseURL }) => {
  for (const size of [PHONE, { width: 820, height: 1000 }, { width: 1280, height: 800 }]) {
    await open(page, context, baseURL, '/app/progress', size);
    await expect(page.locator('.vmx-usermenu-trigger')).toBeVisible();
    const seen = await page.locator('.vmx-header button').evaluateAll((all) => all.filter((b) => b.checkVisibility()).map((b) => {
      const box = b.getBoundingClientRect(); const glyphs = b.querySelectorAll('svg'); const g = glyphs[0]?.getBoundingClientRect();
      return { name: b.getAttribute('aria-label') || b.textContent, height: Math.round(box.height), lone: glyphs.length === 1 && !b.innerText.trim(), off: g ? Math.abs((g.left + g.right) / 2 - (box.left + box.right) / 2) : 0 };
    }));
    expect(seen.length, `at ${size.width}`).toBeGreaterThan(3);
    expect(seen.filter((b) => b.height !== 44), `at ${size.width}: not 44 px tall`).toEqual([]);
    expect(seen.filter((b) => b.lone && b.off > 1), `at ${size.width}: glyph off the middle`).toEqual([]);
  }
});

test('over the page the bar reaches from the menu to the edge of the screen', async ({ page, context, baseURL }) => {
  await open(page, context, baseURL, '/app/progress', { width: 1600, height: 900 });
  await expect(page.locator('.vmx-dash-card').first()).toBeVisible();
  const bar = page.locator('.vmx-header-frame');
  const shown = () => bar.evaluate((el) => Number(getComputedStyle(el, '::before').opacity));
  expect(await shown()).toBe(0);
  await scrollTo(page, 400);
  await expect.poll(shown).toBe(1);
  const reach = await bar.evaluate((el) => {
    const s = getComputedStyle(el, '::before'); const from = s.position === 'fixed' ? 0 : el.getBoundingClientRect().left;
    return { left: from + parseFloat(s.left), right: from + parseFloat(s.left) + parseFloat(s.width), menu: document.querySelector('.vmx-sidebar').getBoundingClientRect().right, screen: document.documentElement.clientWidth };
  });
  expect(Math.abs(reach.left - reach.menu)).toBeLessThanOrEqual(1);
  expect(Math.abs(reach.right - reach.screen)).toBeLessThanOrEqual(1);
});

test('the way back and the title stay in reach on a scrolled page', async ({ page, context, baseURL }) => {
  await open(page, context, baseURL, '/app/progress', PHONE);
  await expect(page.locator('.vmx-dash-card').first()).toBeVisible();
  const header = page.locator('.vmx-header');
  const back = header.locator('.vmx-back-chip');
  await expect(back).toHaveAccessibleName('หน้าแรก');
  await expect(page.locator('.vmx-back-chip'), 'one way back at the top, not two').toHaveCount(1);
  await expect(header.locator('.vmx-context-group')).toBeVisible();
  await expect(header.locator('.vmx-header-title')).toHaveCount(0);
  await scrollTo(page, 500);
  await expect(header.locator('.vmx-header-title')).toHaveText('ความคืบหน้า');
  await expect(back).toBeInViewport();
  await settled(header.locator('.vmx-header-title'));
  await header.locator('.vmx-header-title').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(header.locator('.vmx-context-group')).toBeVisible();
  await scrollTo(page, 500);
  await expect(header.locator('.vmx-header-title')).toBeVisible();
  await back.click();
  await expect(page.locator('.vmx-home-hero')).toBeVisible();
  await expect(header.locator('.vmx-back-chip')).toHaveCount(0);
});

test('Home keeps one search in reach: its field, then the button', async ({ page, context, baseURL }) => {
  await open(page, context, baseURL, '/', PHONE);
  await expect(page.locator('.vmx-home-search')).toBeVisible();
  const button = page.locator('.vmx-cmdk-btn');
  await expect(button).toBeHidden();
  const account = await page.locator('.vmx-usermenu-trigger').boundingBox();
  await expect(page.locator('.vmx-saved-btn')).toBeVisible();
  await scrollTo(page, 400);
  await expect(button).toBeVisible();
  expect((await page.locator('.vmx-usermenu-trigger').boundingBox()).x, 'nothing moves when it comes').toBe(account.x);
  await button.click();
  await expect(page.getByRole('dialog').first()).toBeVisible();
});

test('the smallest phone says which exam period it is on every page but Home', async ({ page, context, baseURL }) => {
  await open(page, context, baseURL, '/app/progress', { width: 320, height: 568 });
  const label = page.locator('.vmx-context-label:visible');
  await expect(label).toHaveCount(1);
  expect(await label.evaluate((el) => el.scrollWidth - el.clientWidth), 'not cut').toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('on a phone the account holds the level and the look of the app', async ({ page, context, baseURL }) => {
  await open(page, context, baseURL, '/app/progress', PHONE);
  const account = page.locator('.vmx-usermenu-trigger');
  await expect(page.locator('.vmx-usermenu-face[style*="--vmx-level"]')).toBeVisible();
  await account.click();
  await expect(page.locator('.vmx-usermenu-level')).toContainText(/เลเวล \d+/);
  await page.getByRole('menuitem', { name: 'หน้าตาแอปและภาษา' }).click();
  const panel = page.getByRole('dialog', { name: 'ตั้งค่าหน้าตาแอป', exact: true });
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
  await panel.getByRole('button', { name: 'มืด', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(panel).toBeHidden();
  await expect(account).toBeFocused();
});

test('on a phone on its side the account menu keeps its last line in reach', async ({ page, context, baseURL }) => {
  await open(page, context, baseURL, '/app/progress', { width: 740, height: 330 });
  await page.locator('.vmx-usermenu-trigger').click();
  const out = page.getByRole('menuitem', { name: 'ออกจากระบบ' });
  await out.scrollIntoViewIfNeeded();
  const box = await out.boundingBox();
  expect(box.y).toBeGreaterThan(0);
  expect(box.y + box.height).toBeLessThanOrEqual(330);
});
