import { test, expect, PINNED_NOW, openHomeModes } from './fixtures.js';
import { FEATURE_TIPS, GUIDE_PATHS } from '../../src/data/how-to.js';

// The pinned calendar fixes the instant (tests/e2e/fixtures.js) and every
// project runs Asia/Bangkok, so the LOCAL calendar day
// src/lib/first-tip.js records is the date PINNED_NOW names.
const TODAY = PINNED_NOW.slice(0, 10);

// The four views wired with the tip, with the ids and titles the source uses.
// Notes has no stable route (view-route.js), so it is reached the way a student
// reaches it: subject → resources tab → note list.
async function openLibrary(page) {
  await page.goto('/app/library');
  await expect(page.locator('.vmx-library-intro')).toBeVisible();
}
async function openWiki(page) {
  await page.goto('/wiki/com5/rabies');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Rabies');
}
async function openVideos(page) {
  await page.goto('/app/videos');
  await expect(page.locator('.vmx-hero h1')).toContainText('คลิป');
}
async function openNotes(page) {
  await page.goto('/');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible();
  await page.locator('.vmx-subject-card').first().click();
  await page.getByRole('tab', { name: 'สื่อเรียนและโหมดสอบ' }).click();
  await page.locator('.vmx-mode-card').filter({ hasText: 'สรุปบทเรียน' }).first().click();
  await expect(page.locator('.vmx-notes-grid')).toBeVisible();
}

// Each feature's one hint (data/how-to.js); titles are read from the content
// so a copy edit cannot strand them.
const firstTitle = (id, surface) => FEATURE_TIPS[id].tips.find((t) => !surface || t.surface === surface).title;
const WIRED_VIEWS = [
  { id: 'library', title: firstTitle('library'), open: openLibrary },
  { id: 'knowledge', title: firstTitle('knowledge', 'article'), open: openWiki },
  { id: 'notes', title: firstTitle('notes'), open: openNotes },
  { id: 'videos', title: firstTitle('videos'), open: openVideos },
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
});

test('every wired view greets a first-time student with its own tip', async ({ page }) => {
  for (const view of WIRED_VIEWS) {
    await view.open(page);
    const tip = page.locator('.vmx-feature-tip');
    await expect(tip, `${view.id} shows its first-time tip`).toHaveCount(1);
    await expect(tip).toContainText(view.title);
  }
});

test('a tip seen a week ago stays hidden on all four wired views: a hint shows once ever', async ({ page }) => {
  // The record a student kept under the old daily rule (until 5.226): the
  // last day each hint was seen, a week before today, and the rotation count.
  const weekAgo = new Date(Date.parse(PINNED_NOW) - 7 * 864e5).toISOString().slice(0, 10);
  await page.addInitScript((day) => {
    localStorage.setItem('vmx-first-tip', JSON.stringify({ library: day, knowledge: day, notes: day }));
    localStorage.setItem('vmx-first-tip-turn', JSON.stringify({ videos: 2 }));
  }, weekAgo);
  for (const view of WIRED_VIEWS) {
    await view.open(page);
    await expect(page.locator('.vmx-feature-tip'), `${view.id} came back after a week`).toHaveCount(0);
  }
});

test('dismissing writes today\'s date, survives a reload and leaves the other ids alone', async ({ page }) => {
  await openVideos(page);
  const tip = page.locator('.vmx-feature-tip');
  await expect(tip).toBeVisible();
  await page.getByRole('button', { name: 'ปิดคำแนะนำ' }).click();
  await expect(tip).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('vmx-first-tip')))
    .toBe(JSON.stringify({ videos: TODAY }));
  // The hint was already on record from being shown; dismissing leaves that
  // record standing, so a reload does not bring it back.
  await page.reload();
  await expect(page.locator('.vmx-hero h1')).toContainText('คลิป');
  await expect(page.locator('.vmx-feature-tip')).toHaveCount(0);
  // Ids are independent: dismissing the video tip does not hush the shelf one.
  await openLibrary(page);
  await expect(page.locator('.vmx-feature-tip')).toBeVisible();
});

test('being shown ends the day: leaving without pressing ✕ keeps the hint away on the next visit', async ({ page }) => {
  await openVideos(page);
  await expect(page.locator('.vmx-feature-tip')).toBeVisible();
  // Nothing has been dismissed, so the show alone has to have written today's
  // record. Polled because the card writes it in an effect right after it paints.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('vmx-first-tip')))
    .toBe(JSON.stringify({ videos: TODAY }));
  // Leave through the shelf's Home control and return using browser history,
  // exercising a second visit in the running app rather than another reload.
  const main = page.locator('main#main');
  await page.locator('.vmx-header').getByRole('button', { name: 'หน้าแรก', exact: true }).click();
  await expect(main.locator('.vmx-command-center')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/videos$/);
  await expect(main.getByRole('heading', { name: 'คลิปย้อนหลัง', level: 1 })).toBeVisible();
  await expect(page.locator('.vmx-feature-tip')).toHaveCount(0);
});

test('a hint opens the how-to straight at its own goal, and closing returns to the hint', async ({ page }) => {
  await openNotes(page);
  const tip = page.locator('.vmx-feature-tip');
  await expect(tip).toContainText(firstTitle('notes'));
  const link = tip.getByRole('button', { name: 'ดูวิธีใช้เรื่องนี้ทั้งหมด' });
  await link.click();
  const goal = GUIDE_PATHS.find((p) => p.id === FEATURE_TIPS.notes.guide);
  const dialog = page.getByRole('dialog', { name: goal.title });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.vmx-guide-step')).toHaveCount(goal.steps.length);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(link).toBeFocused();
});

test('no tip card appears while an exam is running, and none was spent on the way', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.vmx-command-center')).toBeVisible();
  // Config → start, the way a student reaches a running set from Home.
  await openHomeModes(page);
  await page.locator('.vmx-mode-card').filter({ hasText: 'ฝึกแบบเลือกจำนวน' }).click();
  await page.getByRole('button', { name: /^เริ่ม/ }).click();
  await expect(page.getByRole('progressbar', { name: 'ความคืบหน้าของชุดข้อสอบ' })).toBeVisible();
  await expect(page.locator('.vmx-feature-tip')).toHaveCount(0);
  // The count above only sees this instant, and no tip-bearing view is on the
  // path from Home to a running set, so on its own it could never fail. A tip
  // that mounted anywhere on the way would have marked itself seen the moment
  // it was shown, so an untouched record is the proof that none did. The first
  // test in this file is the control: on a clean day every wired view does
  // show its tip.
  expect(await page.evaluate(() => localStorage.getItem('vmx-first-tip'))).toBeNull();
});
