// Back, the phone's button or the swipe from the edge, closes what lies over the page and leaves the page alone
// (src/lib/case-entry.js, src/hooks/useModalFocus.js). Before 5.375.3 it left the page with the sheet still open.
import { test, expect } from './fixtures.js';
import { encodeQuizSet } from '../../src/lib/share-link.js';

test.use({ reducedMotion: 'reduce' });

test.beforeEach(async ({ page }, info) => {
  if (info.title.startsWith('on the front page')) return;
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
});

const box = (page) => page.getByRole('dialog');
// The page is short until its pictures' boxes are laid out.
const scrolled = (page) => expect.poll(() => page.evaluate(() => { window.scrollTo(0, 700); return Math.round(window.scrollY); }), 'scrolled down').toBe(700);
const search = async (page) => {
  await page.getByRole('button', { name: 'ค้นหา', exact: true }).first().click();
  await expect(box(page)).toBeVisible();
};

// Named whole: the box's first list, before anything is typed, holds old VCA papers, and one of those rows, which the
// typed word finds too, opened its document when the tap came before the new list.
const vcaRow = (page) => box(page).getByRole('option', { name: /^VetMock VCA/ });

test('Back closes the search box, and the next Back is the page\'s own', async ({ page }) => {
  await page.goto('/app/schedule', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  await page.goto('/app/tissues', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  for (let i = 0; i < 2; i += 1) {
    await search(page);
    await page.goBack();
    await expect(box(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/app\/tissues$/);
  }
  // Closed by hand it leaves nothing behind for Back to go through.
  await search(page);
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => history.state?.vmxCaseSheet ?? null)).toBe(null);
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/schedule$/);
});

test('a page opened from the search box leads back to the page it was opened on, in one Back', async ({ page }) => {
  await page.goto('/app/tissues', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  await scrolled(page);
  await search(page);
  await box(page).getByRole('combobox').fill('ตารางสอบ');
  await box(page).getByRole('option', { name: /ตาราง/ }).first().click();
  await expect(page).toHaveURL(/\/app\/schedule/);
  await expect(box(page)).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/tissues$/);
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), 'the place on the page').toBe(700);
});

test('another of our sites picked in the search box opens, and Back leads to the page the box lay on', async ({ page }) => {
  await page.context().route('https://vca.vetmock.com/**', async (route) => {
    await new Promise((done) => setTimeout(done, 400)); // as long as a phone waits for another site
    await route.fulfill({ contentType: 'text/html', body: '<title>VCA</title><h1>VCA</h1>' }).catch(() => {});
  });
  await page.goto('/app/tissues', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  await scrolled(page);
  for (let i = 0; i < 4; i += 1) {
    await search(page);
    await box(page).getByRole('combobox').fill('VCA');
    await vcaRow(page).click();
    await expect(page, `visit ${i + 1}`).toHaveURL(/^https:\/\/vca\.vetmock\.com\//, { timeout: 5000 });
    await page.goBack();
    await expect(page).toHaveURL(/\/app\/tissues$/);
    await expect(page.locator('#main')).toBeVisible();
    await expect(box(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => history.state?.vmxCaseSheet ?? null)).toBe(null);
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), 'the place on the page').toBe(700);
  }
});

// A step back that lands late (a busy phone) called the trip off, and the tap did nothing. Seen in Chromium; Firefox
// goes on with the trip by itself.
test('another of our sites opens also when the step back out of the search box lands late', async ({ page }) => {
  await page.addInitScript(() => {
    const back = history.back.bind(history);
    history.back = () => { setTimeout(back, 1300); };
  });
  await page.context().route('https://vca.vetmock.com/**', async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.fulfill({ contentType: 'text/html', body: '<title>VCA</title><h1>VCA</h1>' }).catch(() => {});
  });
  await page.goto('/app/tissues', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  await scrolled(page);
  await search(page);
  await box(page).getByRole('combobox').fill('VCA');
  await vcaRow(page).click();
  await expect(page).toHaveURL(/^https:\/\/vca\.vetmock\.com\//, { timeout: 8000 });
});

test('in a set, Back closes the question the X asks, and the set stays', async ({ page }) => {
  await page.goto(`/?qset=${encodeQuizSet([{ subject: 'exotic', id: 163 }, { subject: 'exotic', id: 164 }])}`, { waitUntil: 'domcontentloaded' });
  const card = page.locator('.vmx-question-card');
  await expect(card).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: 'ออกจากชุดนี้', exact: true }).click();
  await expect(box(page)).toBeVisible();
  await page.goBack();
  await expect(box(page)).toHaveCount(0);
  await expect(card).toBeVisible();
});

test('on the front page, Back closes the menu, and the sign-in box opened from it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?e2e-fresh=1');
  const menu = page.locator('#lp-mobile-menu');
  const signIn = page.locator('.lp-login-card');
  await page.locator('.lp-nav-burger').click();
  await expect(menu).toHaveClass(/is-open/);
  await page.goBack();
  await expect(menu).not.toHaveClass(/is-open/);
  await page.locator('.lp-nav-burger').click();
  await menu.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await expect(signIn).toBeVisible();
  await page.goBack();
  await expect(signIn).toHaveCount(0);
  await expect(page.locator('.lp-nav-burger')).toBeVisible();
});
