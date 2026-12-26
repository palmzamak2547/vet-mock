// The real picture that belongs to an answer (src/components/AnswerPicture.jsx): it comes after the answer and never
// before it, its box is there from the first paint, and the picture opens over the question without moving it.
import { test, expect, PINNED_NOW } from './fixtures.js';
import { encodeQuizSet } from '../../src/lib/share-link.js';
import { initCard } from '../../src/hooks/sm2.js';

const TB = { subject: 'livestock-pathology', id: 8234 };
const LIBRARY = /\/assets\/tissues-[^/]+\.js/;

async function openQuestion(page, q = TB) {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  const slides = page.waitForResponse((r) => /\/assets\/AnswerEvidence-[^/]+\.js/.test(r.url()));
  await page.goto(`/?qset=${encodeQuizSet([q])}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.vmx-option').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#main')).toBeFocused();
  await (await slides).finished();
}
const tile = (page) => page.locator('.vmx-ansp');

test('the picture of what the answer names comes with the answer, holds its place and opens over the question', async ({ page }) => {
  // The library is slow: the box must stand at its full height without it.
  let release; const held = new Promise((done) => { release = done; });
  await page.route(LIBRARY, async (route) => { await held; await route.continue(); });
  await openQuestion(page);
  await expect(tile(page), 'nothing before the answer').toHaveCount(0);
  await page.locator('.vmx-option').nth(2).click();
  await expect(tile(page)).toBeVisible();
  await expect(tile(page)).toBeDisabled();
  const before = (await tile(page).boundingBox()).height;
  release();
  await expect(tile(page)).toContainText('แกรนูโลมาจากวัณโรค');
  await expect(tile(page)).toContainText('Tuberculous granuloma');
  await expect.poll(() => tile(page).locator('img').evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
  expect((await tile(page).boundingBox()).height, 'the box did not grow when its picture came').toBe(before);
  expect(before).toBeGreaterThanOrEqual(44);

  await tile(page).click();
  const room = page.getByRole('dialog', { name: 'แกรนูโลมาจากวัณโรค' });
  await expect(room).toBeVisible();
  await expect(room).toContainText('1 / 6');
  // The arrow turns the picture, not the question behind it, with the focus where the room puts it: on its close button.
  await expect(room.getByRole('button', { name: 'ปิด', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(room).toContainText('2 / 6');
  await page.goBack();
  await expect(room).toHaveCount(0);
  await expect(tile(page), 'the question stands as it was, answered').toBeVisible();
  await expect(page.locator('.vmx-question-card')).toContainText('พบต่อมน้ำเหลืองขั้วปอด');
});

test('a picture that could not be fetched says so in its box and comes with a tap', async ({ page }) => {
  let broken = true;
  await page.route(LIBRARY, (route) => (broken ? route.abort() : route.continue()));
  await openQuestion(page);
  await page.locator('.vmx-option').nth(2).click();
  await expect(tile(page)).toContainText('โหลดภาพไม่ได้');
  broken = false;
  await tile(page).click();
  await expect(tile(page)).toContainText('แกรนูโลมาจากวัณโรค');
});

test('a question about a vaccine gets no picture', async ({ page }) => {
  await openQuestion(page, { subject: 'com5', id: 531 });
  await page.locator('.vmx-option').first().click();
  await expect(page.getByText('เหตุผล', { exact: false }).first()).toBeVisible();
  await expect(tile(page)).toHaveCount(0);
});

test('a card turned over in review shows it too', async ({ page }) => {
  const now = Date.parse(PINNED_NOW);
  await page.addInitScript(({ id, card }) => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-sr-cards', JSON.stringify({ [id]: card }));
    localStorage.setItem('vmx-sr-subject-filter', JSON.stringify('all'));
    localStorage.setItem('vmx-sr-phase-scope', JSON.stringify('all'));
  }, { id: TB.id, card: { ...initCard(TB.id), totalReviews: 1, lastReview: now - 4 * 86400000, nextReview: now - 86400000 } });
  await page.goto('/app/review', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'เริ่มทบทวน', exact: true }).click();
  await expect(page.locator('.vmx-flashcard .front')).toContainText('พบต่อมน้ำเหลืองขั้วปอด');
  await expect(tile(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'แสดงคำตอบ (Space)', exact: true }).click();
  await expect(tile(page)).toContainText('แกรนูโลมาจากวัณโรค');
});
