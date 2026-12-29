import { test, expect } from './fixtures.js';

// Everything the search finds can be reached. The results had a height of their own (52vh) under cards that had
// theirs, in a dialog that cut what ran past its end: on a 390x664 phone "COM5" drew 736 px into 596, and the last
// rows, "แสดงเพิ่ม" and the foot could not be scrolled to by any means.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.route(/\/_vercel\/(?:insights|speed-insights)\/script\.js/, route => route.fulfill({ contentType: 'application/javascript', body: '' }));
});

async function openSearch(page) {
  await page.goto('/app/about', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  await page.getByRole('button', { name: /^ค้นหา/ }).filter({ visible: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'ค้นหาอัจฉริยะ' });
  await expect(dialog).not.toHaveAttribute('data-palette-frame', /./, { timeout: 30_000 });
  return { dialog, box: dialog.getByRole('combobox', { name: 'ค้นหาใน VetMock' }) };
}

// The part of the element that can be seen: cut by every box around it that cuts, and by the screen.
const seenHeight = (el) => el.evaluate((node) => {
  const r = node.getBoundingClientRect();
  let top = Math.max(r.top, 0), bottom = Math.min(r.bottom, window.innerHeight);
  for (let up = node.parentElement; up; up = up.parentElement) {
    if (getComputedStyle(up).overflowY === 'visible') continue;
    const box = up.getBoundingClientRect();
    top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom);
  }
  return Math.round(Math.max(0, bottom - top)) - Math.round(r.height);
});

for (const [name, height] of [['a phone', null], ['a phone with its keyboard up', 380]]) {
  test(`the last result can be scrolled to under a course card, on ${name}`, async ({ page }) => {
    const { dialog, box } = await openSearch(page);
    if (height) await page.setViewportSize({ width: page.viewportSize().width, height });
    for (const words of ['com5', 'parvo']) {
      await box.fill(words);
      const foot = dialog.getByText(/^[\d,]+ ผลลัพธ์$/);
      await expect(foot).toBeVisible();
      await expect(dialog.getByRole('status', { name: 'กำลังโหลดแหล่งข้อมูล' })).toHaveCount(0, { timeout: 20_000 });
      // The rows are drawn again as the box settles: scroll, then look, until both hold on the same rows.
      await expect(async () => {
        const last = dialog.getByRole('option').last();
        await last.evaluate((row) => row.scrollIntoView({ block: 'end', behavior: 'instant' }));
        expect(await seenHeight(last), `"${words}": the last row, whole`).toBeGreaterThanOrEqual(-1);
        expect(await seenHeight(foot), `"${words}": the count under the results`).toBeGreaterThanOrEqual(-1);
      }).toPass({ timeout: 10_000 });
    }
  });
}

test('a course has its own picture, and in English its name once', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vmx-lang', '"en"'));
  await page.goto('/app/about', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: /^Search/ }).filter({ visible: true }).first().click();
  const courses = page.locator('.vmx-omni-row[data-type="subject"]');
  await expect(courses.first()).toBeAttached({ timeout: 30_000 });
  await courses.last().scrollIntoViewIfNeeded();
  await expect.poll(() => courses.locator('.vmx-course-mark img').count()).toBe(await courses.count());
  await expect(courses.first()).not.toContainText(/[\u0E00-\u0E7F]/);
  const names = await courses.evaluateAll((all) => all.map((row) => [...row.querySelectorAll('.vmx-omni-title, .vmx-omni-hint')].map((line) => line.textContent.trim())));
  expect(names.filter(([title, hint]) => title === hint)).toEqual([]);
});

test('new words start the results from the top, and a button closes the search', async ({ page }) => {
  const { dialog, box } = await openSearch(page);
  await box.fill('com5');
  const card = dialog.locator('.vmx-omni-go-primary');
  await expect(card).toBeVisible();
  await expect(async () => {
    await dialog.getByRole('option').last().evaluate((row) => row.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await expect(card).not.toBeInViewport({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await box.fill('com3');
  await expect(card).toBeInViewport();
  await dialog.getByRole('button', { name: 'ปิดการค้นหา' }).click();
  await expect(dialog).toHaveCount(0);
});

test('"โหมดมืด" opens the panel that has it', async ({ page }) => {
  const { dialog, box } = await openSearch(page);
  await box.fill('โหมดมืด');
  await dialog.getByRole('option', { name: /หน้าตาแอปและภาษา/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'มืด', exact: true })).toBeVisible();
});

// The rows were drawn anew at each change above them: a result held down while the list changed was gone when the
// finger left it, and the tap did nothing. A phone's keyboard finishes its word at that very moment.
test.describe('a first visit', () => {
  test.use({ serviceWorkers: 'block' }); // it would fetch the held files past the test
  test('a result that is being pressed stays under the finger while the list changes', async ({ page }) => {
    // The questions of the courses come in while the finger is down as well, as in the first second of a first visit.
    let come;
    const down = new Promise((done) => { come = done; });
    await page.route(/\/assets\/(?:questions-|data-q-)[^/]+\.js$/, async (route) => { await down; await route.continue(); });
    await page.context().route('https://vca.vetmock.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>VCA</title>' }));
    const { dialog, box } = await openSearch(page);
    await box.fill('VC');
    await expect(dialog.getByRole('option', { name: /VCA2026/ }).first()).toBeVisible();
    const row = dialog.getByRole('option', { name: /^VetMock VCA/ });
    await expect(row).toBeVisible();
    await page.evaluate(() => window.addEventListener('pointerdown', (e) => { window.__row = e.target.closest('[role=option]'); }, true));
    await row.hover();
    await page.mouse.down();
    let last = Date.now();
    page.on('requestfinished', () => { last = Date.now(); });
    come();
    await box.evaluate((el) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'VCA');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect.poll(() => Date.now() - last, { timeout: 2500 }).toBeGreaterThan(400).catch(() => {}); // all in, or enough of them
    expect(await page.evaluate(() => window.__row.isConnected), 'the row under the finger').toBe(true);
    await page.mouse.up();
    await expect(page).toHaveURL(/^https:\/\/vca\.vetmock\.com\//);
  });

  // The names, the clips and VetWiki's titles were part of the box: 140 KB more to wait for before its first row.
  test('the box answers before the names, the clips and VetWiki have come, and lists them when they do', async ({ page }) => {
    let come;
    const held = new Promise((done) => { come = done; });
    let asked = 0;
    await page.route(/\/assets\/(?:instructor-index|data-video-summaries-meta|registry(?!-lite))-[^/]+\.js$/, async (route) => { asked += 1; await held; await route.continue(); });
    const { dialog, box } = await openSearch(page);
    await box.fill('ตารางสอบ');
    await expect(dialog.getByRole('option', { name: /ตาราง/ }).first()).toBeVisible();
    await box.fill('นริศ');
    await expect(dialog.getByRole('status', { name: 'กำลังโหลดแหล่งข้อมูล' })).toBeVisible();
    await expect(dialog.getByRole('option', { name: /^อ\. / })).toHaveCount(0);
    expect(asked, 'asked for by the box itself, not by the page').toBe(3);
    come();
    await expect(dialog.getByRole('option', { name: /นริศ/ }).first()).toBeVisible();
    await box.fill('vetwiki rabies');
    await expect(dialog.getByRole('option', { name: /VetWiki/ }).first()).toBeVisible();
  });
});
