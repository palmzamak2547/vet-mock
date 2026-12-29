// The question page on a wide screen (5.414.0): one side to read, one to tap. The reason stands under the question and
// beside the options, and moves none of them; the set's map holds that place until then; the student chooses which hand
// taps; and the next question is in reach at every width.
import { test, expect } from './fixtures.js';
import { QUESTIONS_MID86_AQUATIC_CLINIC as AQ } from '../../src/data/questions-mid86-aquatic-clinic.js';
import { QB_Y5_ZOONOSES_2026 as ZOO } from '../../src/data/questions-y5-zoonoses-2026.js';
import { QUESTIONS_Y5_AQUATIC_2026 as FISH } from '../../src/data/questions-y5-aquatic-2026.js';
import { QUESTION_MEDIA_SIZES } from '../../src/data/media-sizes.generated.js';

// Reasons longer than the screen of a tablet on its side: under the options they pushed the next question off it.
const LONG = AQ.filter((q) => (q.type ?? 'mcq') === 'mcq' && Array.isArray(q.options) && !q.passage && !q.imagePath)
  .sort((a, b) => b.explain.length - a.explain.length).slice(0, 7);
const MATCH = AQ.find((q) => q.id === 202471);
const PICTURE = ZOO.find((q) => q.id === 104006);
const TALL = FISH.find((q) => q.id === 105129);

async function open(page, { questions = LONG, mode = 'quick', answers = {}, currentIdx = 0, size }) {
  await page.setViewportSize(size);
  await page.addInitScript(({ questions, mode, answers, currentIdx }) => {
    if (sessionStorage.getItem('__wide')) return;
    sessionStorage.setItem('__wide', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    const now = Date.now();
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, questions, answers, currentIdx, useTimer: false, timePerQ: 60, mode, submitted: false,
      selectedYear: 5, savedAt: now, examStartTime: now - 58_000,
    }));
  }, { questions, mode, answers, currentIdx });
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-question-card')).toBeVisible();
  await page.evaluate(() => Promise.all([document.fonts.load('600 14px Sarabun', 'Aก'), document.fonts.ready]));
}
const box = (page, selector) => page.locator(selector).first().evaluate((el) => {
  const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY };
});
const options = (page) => page.locator('.vmx-option').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width].map(Math.round); }));
const inScreen = (page) => page.locator('.vmx-exam-next').evaluate((el) => {
  const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
});

for (const size of [{ width: 1133, height: 687 }, { width: 1280, height: 800 }]) {
  test(`at ${size.width} px the reason stands beside the options, where the map was, and moves none of them`, async ({ page }) => {
    await open(page, { size });
    const map = page.locator('.vmx-q-beside').getByRole('navigation', { name: 'แผนผังข้อสอบ' });
    await expect(map.locator('[data-n]')).toHaveCount(LONG.length);
    const before = await options(page);
    expect(before.length).toBeGreaterThan(2);
    expect((await box(page, '.vmx-q-beside')).right).toBeLessThan((await box(page, '.vmx-option')).left);
    expect((await box(page, '.vmx-option')).top, 'the options begin where the question does').toBeLessThan((await box(page, '.vmx-qtext, .vmx-qstem')).bottom);

    await page.locator('.vmx-option').first().click();
    await expect(page.locator('.vmx-instant-feedback')).toBeVisible();
    await expect(map).toHaveCount(0);
    expect(await options(page), 'no option moved').toEqual(before);
    const reason = await box(page, '.vmx-instant-feedback');
    expect(reason.right).toBeLessThan((await box(page, '.vmx-option')).left);
    const last = await page.locator('.vmx-option').last().evaluate((el) => el.getBoundingClientRect().bottom + scrollY);
    expect(reason.top, 'it begins beside the options, not below them').toBeLessThan(last);
    expect((await box(page, '.vmx-q-proof')).top, 'what it leads on to stands under the options').toBeGreaterThanOrEqual(last);
    expect((await box(page, '.vmx-q-proof')).left).toBeGreaterThan(reason.right);
    expect(await inScreen(page), 'the next question is on the screen').toBe(true);
    expect((await box(page, '.vmx-exam-actions')).left, 'the way on stands under the options and covers no reason').toBeGreaterThanOrEqual(reason.right);
    expect((await box(page, '.vmx-question-card')).right - (await box(page, '.vmx-question-card')).left).toBeGreaterThan(1000);
  });
}

test('the side to tap changes hands with one press, and stays so', async ({ page }) => {
  await open(page, { size: { width: 1133, height: 687 } });
  const sides = async () => {
    const [option, read, row] = [await box(page, '.vmx-option'), await box(page, '.vmx-q-read'), await box(page, '.vmx-exam-actions')];
    const side = (it) => (it.left >= read.right ? 'right' : it.right <= read.left ? 'left' : 'over the question');
    return { options: side(option), wayOn: side(row), below: side(await box(page, '.vmx-q-beside, .vmx-instant-feedback')) };
  };
  const swap = page.getByRole('button', { name: 'สลับฝั่ง' });
  const right = { options: 'right', wayOn: 'right', below: 'over the question' };
  const left = { ...right, options: 'left', wayOn: 'left' };
  expect(await sides()).toEqual(right);
  await swap.click();
  await expect.poll(sides).toEqual(left);
  const before = await options(page);
  await page.locator('.vmx-option').first().click();
  await expect(page.locator('.vmx-instant-feedback')).toBeVisible();
  expect(await sides(), 'the reason takes the place the map had').toEqual(left);
  expect(await options(page), 'no option moved').toEqual(before);
  // Another day, on the same device.
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-instant-feedback')).toBeVisible();
  expect(await sides()).toEqual(left);
  await page.locator('.vmx-exam-next').click();
  await swap.press('Enter');
  await expect.poll(sides).toEqual(right);
  await expect(swap, 'the key stays under the finger that pressed it').toBeFocused();
});

test('a picture, its question, the options and the verdict stand in one screen', async ({ page }) => {
  await open(page, { questions: [PICTURE, ...LONG], size: { width: 1133, height: 687 } });
  await expect(page.locator('.vmx-q-read img').first()).toBeVisible();
  const before = await options(page);
  await page.locator('.vmx-option').last().click();
  await expect(page.locator('.vmx-instant-feedback')).toBeVisible();
  expect(await options(page), 'no option moved').toEqual(before);
  const bar = (await box(page, '.vmx-exam-actions')).top;
  for (const part of ['.vmx-q-read img', '.vmx-qtext', '.vmx-option', '.vmx-instant-feedback .v']) expect((await box(page, part)).bottom, part).toBeLessThan(bar);
  expect(await page.evaluate(() => scrollY), 'without a scroll').toBe(0);
});

test('what is asked is read first, and a tall picture stands whole under it', async ({ page }) => {
  const [w, h] = QUESTION_MEDIA_SIZES[TALL.image];
  expect(h, 'taller than it is wide').toBeGreaterThan(w);
  await open(page, { questions: [TALL, ...LONG], size: { width: 1133, height: 687 } });
  await expect.poll(() => page.locator('.vmx-q-read img').first().evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
  const [asked, picture] = [await box(page, '.vmx-qtext'), await box(page, '.vmx-q-read .vmx-zoom-trigger')];
  expect(asked.top).toBeGreaterThan(0);
  expect(asked.bottom).toBeLessThanOrEqual(picture.top);
  expect(picture.bottom, 'the foot of the picture').toBeLessThanOrEqual(687);
});

test('the options come along down a long reason', async ({ page }) => {
  // Longer than any one reason of the bank. Under an id of the bank the page would show the bank's own words.
  const long = { ...LONG[0], id: 900500, explain: LONG.map((q) => q.explain).join('\n\n') };
  await open(page, { size: { width: 1133, height: 440 }, questions: [long, ...LONG] });
  // A wrong one: after a right answer the other options' reasons are folded, and the options come in any order.
  await page.locator('.vmx-option', { hasText: long.options[(long.answer + 1) % long.options.length] }).first().click();
  await expect(page.locator('.vmx-instant-feedback .w')).toBeVisible();
  const from = (await box(page, '.vmx-option')).top;
  await page.evaluate((y) => scrollTo(0, y + 200), from);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(from + 150);
  expect(await page.locator('.vmx-option').first().evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
});

test('the map beside the question tells right and wrong in practice, and leads back', async ({ page }) => {
  const [first, second] = LONG;
  await open(page, { size: { width: 1133, height: 687 }, currentIdx: 2, answers: { [first.id]: first.answer, [second.id]: (second.answer + 1) % second.options.length } });
  const cell = (n) => page.locator('.vmx-q-beside [data-n]').nth(n - 1);
  await expect(cell(1)).toHaveAccessibleName('ข้อ 1, ถูก');
  await expect(cell(2)).toHaveAccessibleName('ข้อ 2, ผิด');
  await expect(cell(3)).toHaveAttribute('aria-current', 'step');
  await expect(cell(4)).toHaveAccessibleName('ข้อ 4, ยังไม่ตอบ');
  await cell(5).click();
  await expect(page.locator('.vmx-progress')).toContainText(/5\s*\/\s*7/);
  await expect(cell(5)).toHaveAttribute('aria-current', 'step');
  // A second move within 120 ms of the last counts as a double tap and is let go: a student's own takes longer.
  await page.waitForTimeout(400);
  await cell(1).click();
  await expect(page.locator('.vmx-instant-feedback')).toBeVisible();
});

test('a long set opens its map at the question the student is on', async ({ page }) => {
  const many = Array.from({ length: 160 }, (_, i) => ({ ...LONG[i % LONG.length], id: 900000 + i }));
  const middle = (selector) => page.locator(selector).evaluate((el) => {
    let from = el.parentElement; while (from.scrollHeight - from.clientHeight < 8) from = from.parentElement;
    const cell = el.getBoundingClientRect(); const view = from.getBoundingClientRect();
    return (cell.top + cell.height / 2 - view.top) / view.height;
  });
  await open(page, { size: { width: 1133, height: 687 }, questions: many, currentIdx: 90 });
  await expect(page.locator('.vmx-q-beside [aria-current="step"]')).toHaveText('91');
  expect(await middle('.vmx-q-beside [aria-current="step"]')).toBeGreaterThan(0.3);
  expect(await middle('.vmx-q-beside [aria-current="step"]')).toBeLessThan(0.7);
  expect(await page.evaluate(() => scrollY), 'the page itself stays').toBe(0);
  await page.locator('.vmx-progress').click();
  await expect(page.getByRole('dialog', { name: 'แผนผังข้อสอบ' })).toBeVisible();
  await expect.poll(() => middle('.vmx-nav-grid [aria-current="step"]')).toBeGreaterThan(0.3);
  await expect.poll(() => middle('.vmx-nav-grid [aria-current="step"]')).toBeLessThan(0.7);
});

test('in a paper the map says only what is answered', async ({ page }) => {
  await open(page, { size: { width: 1133, height: 687 }, mode: 'exam' });
  await page.locator('.vmx-option').first().click();
  await expect(page.locator('.vmx-q-beside [data-n]').first()).toHaveAccessibleName('ข้อ 1, ข้อปัจจุบัน, ตอบแล้ว');
  await page.locator('.vmx-exam-next').click();
  await expect(page.locator('.vmx-q-beside [data-n]').first()).toHaveAccessibleName('ข้อ 1, ตอบแล้ว');
  await expect(page.locator('.vmx-q-beside')).toContainText(`ตอบแล้ว 1 จาก ${LONG.length} ข้อ`);
  await expect(page.locator('.vmx-q-beside').locator('.is-correct, .is-wrong')).toHaveCount(0);
});

test('a matching set with one pair in is part done, not done and not wrong', async ({ page }) => {
  await open(page, { size: { width: 1133, height: 687 }, questions: [MATCH, ...LONG.slice(0, 2)], currentIdx: 1, answers: { [MATCH.id]: { 0: MATCH.pairs[0].right } } });
  await expect(page.locator('.vmx-q-beside [data-n]').first()).toHaveAccessibleName('ข้อ 1, เติมไม่ครบ');
  await expect(page.locator('.vmx-live-score')).toHaveText('✓ 0/0');
});

for (const size of [{ width: 480, height: 960 }, { width: 820, height: 1180 }]) {
  test(`at ${size.width} px the page is one column and the next question stays in reach`, async ({ page }) => {
    await open(page, { size });
    await expect(page.locator('.vmx-q-beside')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'สลับฝั่ง' })).toHaveCount(0);
    await page.locator('.vmx-option').first().click();
    const reason = await box(page, '.vmx-instant-feedback');
    const last = await page.locator('.vmx-option').last().evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, bottom: r.bottom + scrollY }; });
    expect(reason.top).toBeGreaterThan(last.bottom);
    expect(Math.abs(reason.left - last.left)).toBeLessThan(2);
    expect(await inScreen(page)).toBe(true);
    // At the end of the page the bar stands under the card and covers none of it. The frame of the reason can stand
    // before its words do, and the page is longer once they have come: go to the end until it is the end.
    await expect.poll(async () => {
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      return (await box(page, '.vmx-exam-actions')).top - (await box(page, '.vmx-question-card')).bottom;
    }).toBeGreaterThan(-1);
  });
}
