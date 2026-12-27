import { test, expect, PINNED_NOW } from './fixtures.js';
import { initCard } from '../../src/hooks/sm2.js';
import { isFlashcardCompatible } from '../../src/hooks/sr-filter.js';
import { QB, loadQB } from '../../src/data/questions.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';
import { QUESTION_SOURCES } from '../../src/data/sources.js';
import { Q_VISIBLE_COUNTS_BY_SUBJECT } from '../../src/data/q-counts.js';

// Home below the first screen, and About, said with rows, tiles and pictures (5.381.0).

await loadQB();
const due = QB.find((q) => q?.year === 5 && isQuestionDeliverable(q) && isFlashcardCompatible(q));

const student = (context, extra = {}) => context.addInitScript((extra) => {
  try {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  } catch { /* the visit says so */ }
}, extra);
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, height: r.height, top: r.top }; });

for (const width of [390, 480, 1133]) {
  test(`Home, the ways to practise shown first are rows from side to side with a start mark, at ${width}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width > 1000 ? 687 : 844 });
    // A card due today brings the review card beside the others.
    const now = Date.parse(PINNED_NOW);
    await student(context, { 'vmx-sr-cards': JSON.stringify({ [due.id]: { ...initCard(due.id), totalReviews: 1, repetitions: 1, interval: 1, lastReview: now - 4 * 86_400_000, nextReview: now - 2 * 86_400_000 } }) });
    await page.goto('/app');
    const first = page.locator('.vmx-mode-first');
    const cards = first.locator('.vmx-mode-card');
    // The review card comes once the due cards are counted: measured before that, there was one box for two marks.
    await expect(cards).toHaveCount(2, { timeout: 20_000 });
    const [grid, boxes] = await Promise.all([box(first), cards.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top }; }))]);
    await expect(cards.locator('.vmx-mode-go').filter({ visible: true })).toHaveCount(boxes.length);
    // Every row of cards reaches from one side of the section to the other.
    for (const top of new Set(boxes.map((b) => Math.round(b.top)))) {
      const row = boxes.filter((b) => Math.round(b.top) === top);
      expect(Math.min(...row.map((b) => b.left)) - grid.left).toBeLessThan(2);
      expect(grid.right - Math.max(...row.map((b) => b.right))).toBeLessThan(2);
    }
  });
}

test("the question of the day is a row of today's panel, as wide as its neighbours", async ({ page, context }) => {
  await page.setViewportSize({ width: 480, height: 960 });
  await student(context);
  await page.goto('/app');
  const panel = page.locator('.vmx-vitals-panel');
  const daily = panel.getByRole('button', { name: /^ข้อวันนี้/ });
  await expect(daily).toBeVisible({ timeout: 20_000 });
  const widths = await panel.locator('.vmx-vitals-row').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
  expect(new Set(widths).size, `rows ${widths}`).toBe(1);
  // One gap between the rows, whoever they are.
  const gaps = await panel.locator('.vmx-vitals-row').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).slice(1).map((r, i, all) => Math.round(r.top - (i ? all[i - 1] : els[0].getBoundingClientRect()).bottom)));
  expect(new Set(gaps).size, `gaps ${gaps}`).toBeLessThanOrEqual(1);
});

test('what is new stands among the tools, not alone at the foot of Home', async ({ page, context }) => {
  await student(context);
  await page.goto('/app');
  const tile = page.locator('#main [data-feature="changelog"]');
  await expect(tile).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#main .vmx-link-btn').filter({ hasText: /อัปเดตล่าสุด|มีอะไรใหม่/ })).toHaveCount(0);
  await tile.click();
  await expect(page.locator('.vmx-changelog-title').first()).toBeVisible();
});

test('About counts what the bank holds and names everyone who gave notes', async ({ page, context }) => {
  await student(context);
  await page.goto('/app/about');
  const counts = page.locator('.vmx-about-counts');
  await expect(counts).toBeVisible({ timeout: 20_000 });
  const bank = Object.values(Q_VISIBLE_COUNTS_BY_SUBJECT);
  await expect(counts.locator('dd').nth(0)).toHaveText(bank.reduce((a, b) => a + b, 0).toLocaleString('en-US'));
  await expect(counts.locator('dd').nth(1)).toHaveText(String(bank.filter(Boolean).length));
  const thanks = await page.locator('.vmx-about-thanks').innerText();
  for (const name of new Set(Object.values(QUESTION_SOURCES).flatMap((s) => s.contributors || []))) expect(thanks).toContain(name);
});

test('About shows the app in pictures, only those of the theme in use', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await student(context, { 'vmx-theme': JSON.stringify('dark') });
  const asked = [];
  page.on('request', (r) => { if (r.url().includes('/landing/app-')) asked.push(r.url()); });
  await page.goto('/app/about');
  const seen = page.locator('.vmx-about-screens img').filter({ visible: true });
  await expect(seen).toHaveCount(4, { timeout: 20_000 });
  await seen.first().scrollIntoViewIfNeeded();
  await expect.poll(() => seen.first().evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  expect(asked.filter((url) => !url.includes('-dark.webp'))).toEqual([]);
});

test('the front page asks for its pictures of the app in one theme only', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const asked = [];
  page.on('request', (r) => { if (r.url().includes('/landing/app-')) asked.push(r.url()); });
  await page.goto('/');
  const shown = page.locator('.lp-screens img').filter({ visible: true });
  await shown.first().scrollIntoViewIfNeeded({ timeout: 20_000 });
  await expect.poll(() => shown.first().evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  expect(asked.filter((url) => !url.includes('-dark.webp'))).toEqual([]);
});

test('a tile on About opens its page, and Back comes back to it', async ({ page, context }) => {
  await student(context);
  await page.goto('/app/about');
  const tile = page.locator('.vmx-about-places [data-feature="vetwiki"]');
  await tile.click({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/wiki/);
  await page.goBack();
  await expect(tile).toBeVisible();
});

test('each way to back up is a row that says what its file holds, and no paragraph stands over them', async ({ page, context }) => {
  await student(context);
  for (const width of [390, 480, 1133]) {
    await page.setViewportSize({ width, height: width > 1000 ? 687 : 844 });
    await page.goto('/app/progress');
    const fold = page.locator('.vmx-prog-backup');
    await expect(fold).toBeAttached({ timeout: 20_000 });
    if (!(await fold.evaluate((el) => el.open))) await fold.locator('summary').click();
    const rows = fold.getByRole('button', { name: /ไฟล์สำรอง|สำรองประวัติ|สำรองเครื่องมือ/ });
    await expect(rows).toHaveCount(4);
    const seen = await rows.evaluateAll((all) => all.map((el) => ({ width: Math.round(el.getBoundingClientRect().width), height: el.offsetHeight, said: el.innerText.trim().split('\n').length })));
    expect(new Set(seen.map((row) => row.width)).size, `${width} px: rows of one width`).toBe(1);
    for (const row of seen) { expect(row.height).toBeGreaterThanOrEqual(44); expect(row.said, 'a name and what is in the file').toBe(2); }
    const long = await fold.locator('p').evaluateAll((all) => all.map((el) => el.textContent.trim().length).filter((n) => n > 60));
    expect(long, 'a paragraph to read before the choice').toEqual([]);
  }
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^ส่งออกไฟล์สำรอง/ }).click()]);
  expect(file.suggestedFilename()).toMatch(/^vetmock-backup-.*\.json$/);
});
