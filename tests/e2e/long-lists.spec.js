// Pages that were one endless list (5.383.0, and since 5.384.0 on an iPad on its side too). At 480 px, the width of a common phone, the lecturers took 81,281 px for
// 310 cards and the clips 5,838 px for 55 cards of 33 courses. They open on the student's own year now, and the rest
// is one press away.
import { test, expect } from './fixtures.js';

const main = (page) => page.locator('#main');
const height = (page) => page.evaluate(() => document.documentElement.scrollHeight / window.innerHeight);

test.beforeEach(async ({ page }) => {
  if (page.viewportSize().width < 700) await page.setViewportSize({ width: 480, height: 960 });
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.route('**/api/playlist?*', (route) => route.fulfill({ json: { items: [] } }));
  await page.route(/https:\/\/(?:[^/]+\.)?(?:youtube\.com|youtube-nocookie\.com|ytimg\.com)\//, (route) => route.abort());
});

test('the course list: what is no course lies flat, so the courses begin on the first screen', async ({ page }) => {
  if (page.viewportSize().width < 700) await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/app/study');
  const cards = main(page).locator('.vmx-subject-card[data-subject]');
  await expect(cards.nth(3)).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
  const [all, vca, first] = await Promise.all(['all', 'vca'].map((id) => main(page).locator(`[data-subject="${id}"]`).boundingBox()).concat(cards.nth(2).locator('.title').boundingBox()));
  expect(Math.abs(all.y - vca.y), 'the two side by side').toBeLessThan(1);
  expect(all.height, 'a row, no poster').toBeLessThan(130);
  const bar = await page.locator('.vmx-bottom-nav').boundingBox().catch(() => null);
  expect(first.y + first.height, "the first course's name is on the first screen").toBeLessThan(bar?.y || page.viewportSize().height);
});

test('the lecturers: the own year, then a bar per department that opens on its people', async ({ page }) => {
  await page.goto('/app/faculty');
  await expect(main(page).locator('.vmx-fac-card').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await height(page), 'screens').toBeLessThan(3.5);
  const row = main(page).locator('.vmx-fac-departments button').first();
  const count = Number(await row.locator('b').textContent());
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await expect(main(page).locator('.vmx-fac-departments .vmx-fac-card')).toHaveCount(count);
  // The number is one word, however narrow the row.
  expect(await main(page).locator('.vmx-fac-departments b').evaluateAll((all) => all.filter((b) => {
    const range = document.createRange(); range.selectNodeContents(b);
    return range.getClientRects().length > 1;
  }).length)).toBe(0);
});

test('a lecturer is found by the course they teach', async ({ page }) => {
  await page.goto('/app/faculty');
  await page.getByRole('textbox', { name: 'ค้นหาอาจารย์' }).fill('ระบาดวิทยา');
  await expect(page.getByRole('status').filter({ hasText: /^พบ \d+ คน$/ })).toBeVisible();
  await expect(main(page).locator('.vmx-fac-card em', { hasText: 'ระบาดวิทยา' }).first()).toBeVisible();
  // Back from another page finds the search as it was left.
  await main(page).locator('.vmx-fac-card').first().click();
  await page.getByRole('button', { name: 'ปิดข้อมูลผู้สอน' }).click();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'ค้นหาอาจารย์' })).toHaveValue('ระบาดวิทยา');
});

test('the clips: a card per course with a button per set, every one inside its card', async ({ page }) => {
  await page.goto('/app/videos');
  const cards = main(page).locator('.vmx-video-card');
  await expect(cards.first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await height(page), 'screens').toBeLessThan(3.5);
  const names = await cards.locator('.vmx-video-card-title').allTextContents();
  expect(new Set(names).size, 'each course once').toBe(names.length);
  await page.locator('.vmx-video-other-toggle').click();
  await expect.poll(() => cards.count()).toBeGreaterThan(names.length);
  expect(await cards.evaluateAll((all) => all.flatMap((card) => {
    const box = card.getBoundingClientRect(), title = card.querySelector('.vmx-video-card-title').getBoundingClientRect();
    return [...card.querySelectorAll('.vmx-chip')].map((chip) => chip.getBoundingClientRect())
      .filter((chip) => chip.right > box.right || chip.bottom > box.bottom || chip.top < title.bottom - 1 || chip.height < 43.5).map(() => card.textContent);
  }))).toEqual([]);
  // The set's own button opens that set; anywhere else on the card opens the newest one.
  const card = cards.filter({ hasText: 'ระบาดวิทยา' });
  await card.getByRole('button', { name: 'Vet 85', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'ระบาดวิทยา, Vet 85' })).toBeVisible();
  await page.getByRole('button', { name: 'ปิดเครื่องเล่นวิดีโอ' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await card.locator('.vmx-video-thumb').click({ position: { x: 12, y: 12 }, force: true });
  await expect(page.getByRole('dialog', { name: 'ระบาดวิทยา, Vet 86' })).toBeVisible();
});

test.describe('an iPad on its side', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1133, height: 687 }); });

  test('the clips: a course is a row with its picture beside the name, not a cover with a strip of empty paper', async ({ page }) => {
    await page.goto('/app/videos');
    const cards = main(page).locator('.vmx-video-card.is-course');
    await expect(cards.first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const seen = await cards.evaluateAll((all) => all.map((card) => ({
      high: Math.round(card.getBoundingClientRect().height),
      beside: card.querySelector('.vmx-video-thumb').getBoundingClientRect().right <= card.querySelector('.vmx-video-card-title').getBoundingClientRect().left + 1,
    })));
    expect(seen.length).toBeGreaterThan(6);
    expect(seen.filter((card) => card.high > 130 || !card.beside)).toEqual([]);
    expect(await height(page), 'screens').toBeLessThan(1.7);
  });

  test('Home: the courses take the whole width once the panels of today end', async ({ page }) => {
    await page.goto('/app');
    const cards = main(page).locator('.vmx-subject-card');
    await expect(cards.first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const at = await page.evaluate(() => {
      const box = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
      return { panels: box(document.querySelector('.vmx-vitals-rail')), cards: [...document.querySelectorAll('.vmx-subject-card')].map(box) };
    });
    const under = at.cards.filter((c) => c.t >= at.panels.b);
    expect(at.cards.filter((c) => c.t < at.panels.b && c.r > at.panels.l + 1), 'no course under the panels').toEqual([]);
    expect(Math.max(...under.map((c) => c.r)), 'the right edge of the rows below').toBeGreaterThan(at.panels.r - 2);
    // The space beside the last row of the panels is less than one row of courses.
    expect(Math.min(...under.map((c) => c.t)) - at.panels.b).toBeLessThan(at.cards[0].b - at.cards[0].t);
  });

  test('the library and the list of VetWiki start folded, and a course opens in place', async ({ page }) => {
    await page.goto('/app/library');
    const courses = page.locator('.vmx-lib-subject-toggle');
    await expect(courses.first()).toBeVisible();
    expect(await height(page), 'screens of the library').toBeLessThan(3.5);
    await courses.first().click();
    await expect(page.locator('.vmx-lib-subject.is-open .vmx-lib-card').first()).toBeVisible();
    expect(await page.locator('.vmx-lib-subject.is-open .vmx-lib-card').count()).toBeLessThanOrEqual(12);

    await page.goto('/wiki');
    await page.getByRole('button', { name: 'รายการ', exact: true }).click();
    const subjects = page.locator('.vmx-wiki-subject-toggle');
    await expect(subjects.first()).toBeVisible();
    await expect(page.locator('.vw-topic')).toHaveCount(0);
    expect(await height(page), 'screens of the list').toBeLessThan(4.5);
    await subjects.first().click();
    // Two columns of topics, and no bar down their left side.
    const topics = page.locator('.vw-topic');
    await expect(topics.first()).toBeVisible();
    const [a, b] = await topics.evaluateAll((all) => all.slice(0, 2).map((el) => el.getBoundingClientRect().top));
    expect(Math.abs(a - b)).toBeLessThan(2);
    await expect(page.locator('.vw-topic-rule')).toHaveCount(0);
  });

  test('the reading list has two columns, and the game has its name at the left like every page', async ({ page }) => {
    await page.goto('/app/reading');
    const topics = page.locator('.vmx-rlist details[open] .vmx-rlist-topics > li');
    await expect(topics.first()).toBeVisible();
    const lefts = await topics.evaluateAll((all) => [...new Set(all.map((el) => Math.round(el.getBoundingClientRect().left)))]);
    expect(lefts.length, 'columns of topics').toBe(2);

    await page.goto('/app/game');
    await expect(main(page).locator('h1')).toBeVisible();
    const gap = await main(page).locator('h1').evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().left - el.getBoundingClientRect().left; });
    expect(gap, 'the words of the heading start at the left of the page').toBeLessThan(6);
  });
});
