import { test, expect, PINNED_NOW, openAdjust, openHomeModes } from './fixtures.js';
import { ladderPreset } from '../../src/lib/practice-ladder.js';
import { initCard } from '../../src/hooks/sm2.js';
import { QB, loadQB } from '../../src/data/questions.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';
import { isFlashcardCompatible } from '../../src/hooks/sr-filter.js';

// The app decides for the student (src/lib/decide.js, docs/DECIDE-FOR-STUDENT.md):
// a topic opens ready to start with one line of what was set up and why, the
// review planner starts in one tap, and the first run goes from the year to
// Home with the timetable's paper. Every option waits under one disclosure.

test.setTimeout(60_000);

const SUBJECT = 'exotic';
const TOPIC_HAS_TEXT = 'โรคติดเชื้อในนก';
const NOW = Date.parse(PINNED_NOW);

await loadQB();
// A year-5 bank question a flashcard can review: Home counts its due card.
const dueQuestion = QB.find((q) => q.year === 5 && isQuestionDeliverable(q) && isFlashcardCompatible(q));
if (!dueQuestion) throw new Error('fixture needs a year-5 flashcard question');
const dueCard = (id) => ({ [id]: { ...initCard(id), totalReviews: 1, repetitions: 1, interval: 1,
  lastReview: NOW - 4 * 86400000, nextReview: NOW - 2 * 86400000 } });

function seed(context, { year = '4', extra = {} } = {}) {
  return context.addInitScript(({ y, extra }) => {
    try {
      window.localStorage.setItem('vmx-selected-year', y);
      window.localStorage.setItem('vmx-seen-landing', '1');
      window.localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      // Seeded once: a reload must read what the app saved, not the seed again.
      if (!window.sessionStorage.getItem('decide-seeded')) {
        window.sessionStorage.setItem('decide-seeded', '1');
        for (const [k, v] of Object.entries(extra)) window.localStorage.setItem(k, v);
      }
    } catch {}
  }, { y: year, extra });
}

/** The subject's topic card: its label ends with the topic's count, the count a set is drawn from. */
async function openTopic(page) {
  await page.goto('/app/study');
  await page.locator(`[data-subject="${SUBJECT}"]`).click();
  const topic = page.locator('.vmx-topic-main', { hasText: TOPIC_HAS_TEXT });
  await expect(topic).toBeVisible({ timeout: 20_000 });
  const label = (await topic.getAttribute('aria-label')) || (await topic.innerText());
  const available = Number((label.match(/([\d,]+)\s*ข้อ/) || [])[1]?.replace(/,/g, ''));
  expect(available, 'the topic card names its count').toBeGreaterThan(0);
  await topic.click();
  await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*การฝึก/ })).toBeVisible();
  return available;
}

test('a topic tap shows what was set up and starts in one tap, the same set as before', async ({ page, context }) => {
  await seed(context);
  const available = await openTopic(page);
  // What a topic tap has always made: rung 1 of the ladder, capped to the topic.
  const expected = ladderPreset('understand', { available }).numQuestions;

  await expect(page.locator('#vmx-config-summary')).toHaveText(`จัดให้แล้ว: ${expected} ข้อ, ไม่จับเวลา, เฉลยทันทีรายข้อ`);
  await expect(page.locator('.vmx-decide-why')).toHaveText(/^เริ่มขั้นแรก ข้อที่น่าจะง่ายมาก่อน(?: ใกล้สอบแล้ว ลองขั้นแบบสอบใน "ปรับเอง")?$/);
  const adjust = page.getByRole('button', { name: 'ปรับเอง', exact: true });
  await expect(adjust).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ })).toBeHidden();
  await expect(page.getByRole('switch', { name: /เฉลยทันที/ })).toBeHidden();

  await page.getByRole('button', { name: `เริ่มฝึก ${expected} ข้อ`, exact: true }).click();
  await expect(page.locator('.vmx-question-card')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.vmx-progress')).toContainText(`1 / ${expected}`);
});

test('what was set up is one row, a picture for each part of it, at every width', async ({ page, context }) => {
  await seed(context);
  await openTopic(page);
  const parts = page.locator('#vmx-config-summary .vmx-set-facts > span');
  for (const [width, height] of [[320, 568], [390, 664], [480, 960], [820, 1180], [1133, 687]]) {
    await page.setViewportSize({ width, height });
    await expect(parts, `${width}`).toHaveCount(3);
    const seen = await parts.evaluateAll((all) => all.map((part) => {
      const box = part.getBoundingClientRect(), art = part.querySelector('svg').getBoundingClientRect();
      const words = document.createRange(); words.selectNodeContents(part.lastChild);
      const text = words.getBoundingClientRect();
      return { top: Math.round(art.top), art: art.width, beside: text.left >= art.right, under: text.top >= art.bottom, inside: text.left >= box.left - 1 && text.right <= box.right + 1 };
    }));
    expect(new Set(seen.map((part) => part.top)).size, `one row at ${width}`).toBe(1);
    expect(seen.every((part) => part.art >= 40 && part.inside && (width >= 700 ? part.beside : part.under)), JSON.stringify([width, seen])).toBe(true);
  }
});

test('a changed row is remembered as the student\'s own, and กลับไปใช้ค่าที่จัดให้ restores', async ({ page, context }) => {
  await seed(context);
  const available = await openTopic(page);
  const expected = ladderPreset('understand', { available }).numQuestions;
  const own = Math.max(1, Math.min(available, expected) - 1);

  await openAdjust(page);
  // B7: open, the start bar comes after the rows and a phone keeps it stuck in thumb reach.
  const bar = page.locator('.vmx-config-actions');
  // In the document after the rows (a stuck bar's box is where it sticks, not where it sits).
  expect(await bar.evaluate((el) => Boolean(document.getElementById('vmx-config-adjust').compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  if ((page.viewportSize()?.width ?? 1280) <= 640) {
    expect(await bar.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
  }
  await page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ }).fill(String(own));
  await expect(page.getByRole('button', { name: `เริ่มฝึก ${own} ข้อ`, exact: true })).toBeVisible();

  // Back to the topics and in again: the next visit follows the student.
  await page.getByRole('button', { name: 'เลือกหัวข้อ', exact: true }).first().click();
  await page.locator('.vmx-topic-main', { hasText: TOPIC_HAS_TEXT }).click();
  await expect(page.locator('#vmx-config-summary')).toHaveText(`ตั้งไว้แล้ว: ${own} ข้อ, ไม่จับเวลา, เฉลยทันทีรายข้อ`);
  await expect(page.locator('.vmx-decide-why')).toContainText('ตามที่คุณตั้งไว้');
  // The disclosure's open state is kept on this device.
  await expect(page.getByRole('button', { name: 'ปรับเอง', exact: true })).toHaveAttribute('aria-expanded', 'true');

  // B12: the restore sits beside its reason, and the start takes the focus after it.
  const restore = page.locator('.vmx-decide-why').getByRole('button', { name: 'กลับไปใช้ค่าที่จัดให้', exact: true });
  await restore.click();
  await expect(page.locator('#vmx-config-summary')).toHaveText(`จัดให้แล้ว: ${expected} ข้อ, ไม่จับเวลา, เฉลยทันทีรายข้อ`);
  await expect(page.getByRole('button', { name: 'กลับไปใช้ค่าที่จัดให้', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: `เริ่มฝึก ${expected} ข้อ`, exact: true })).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('vmx-decide:practice.setup'))).toBeNull();
  await page.getByRole('button', { name: `เริ่มฝึก ${expected} ข้อ`, exact: true }).click();
  await expect(page.locator('.vmx-progress')).toContainText(`1 / ${expected}`, { timeout: 30_000 });
});

test('a row changed before the questions are counted is remembered too', async ({ page, context }) => {
  // On a slow line the student was quicker than the count, and the next topic opened with the app's number again.
  await seed(context);
  let bring; const held = new Promise((done) => { bring = done; });
  await context.route((url) => /\/assets\/data-q-/.test(url.pathname), async (route) => { await held; await route.continue(); });
  const available = await openTopic(page);
  const own = Math.max(1, Math.min(available, ladderPreset('understand', { available }).numQuestions) - 1);
  await openAdjust(page);
  await expect(page.locator('.vmx-config-actions'), 'not counted yet').not.toContainText(/\d/);
  await page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ }).fill(String(own));
  bring();
  await expect(page.getByRole('button', { name: `เริ่มฝึก ${own} ข้อ`, exact: true })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'เลือกหัวข้อ', exact: true }).first().click();
  await page.locator('.vmx-topic-main', { hasText: TOPIC_HAS_TEXT }).click();
  await expect(page.locator('#vmx-config-summary')).toHaveText(`ตั้งไว้แล้ว: ${own} ข้อ, ไม่จับเวลา, เฉลยทันทีรายข้อ`);
});

test('Home\'s free-practice card opens with its rows, and what is set there is not remembered for topics', async ({ page, context }) => {
  await seed(context);
  await page.goto('/app');
  await openHomeModes(page);
  await page.getByRole('button', { name: /ฝึกแบบเลือกจำนวน/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*การฝึก/ })).toBeVisible();
  // B4: a fresh session's clock is on (App's default), so the app did not decide this set.
  await expect(page.locator('#vmx-config-summary')).toHaveText(/^ชุดนี้:/);
  await expect(page.getByRole('button', { name: 'ปรับเอง', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ }).fill('7');
  expect(await page.evaluate(() => localStorage.getItem('vmx-decide:practice.setup'))).toBeNull();
});

test('an exam keeps its rows in view', async ({ page, context }) => {
  await seed(context);
  await page.goto('/app/study');
  await page.locator(`[data-subject="${SUBJECT}"]`).click();
  await page.getByRole('tab', { name: /สื่อเรียนและโหมดสอบ/ }).click();
  await page.getByRole('button', { name: /สอบจริง/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*โหมดสอบ/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ปรับเอง', exact: true })).toHaveCount(0);
  await expect(page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ })).toBeVisible();
  // B2: stepping down to rung 1 keeps the strip just tapped on screen.
  await page.getByRole('button', { name: /ทำความเข้าใจ/ }).click();
  await expect(page.getByRole('button', { name: 'ปรับเอง', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: /ทำความเข้าใจ/ })).toBeVisible();
});

test('the first run lands on Home with the timetable\'s paper, and เปลี่ยน still changes it', async ({ page }) => {
  await page.goto('/app/year', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^ปี 5 / }).click();
  // 25 Sep 18:15 (the pinned day): year 5 has sat its midterms, the final is ahead.
  await expect(page.locator('.vmx-subject-scope-why')).toHaveText('ตามตารางสอบ', { timeout: 20_000 });
  await expect(page.locator('.vmx-subject-scope')).toContainText('เทอม 1 ปลาย');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vmx-selected-phase')))).toBe('1-final');

  // เปลี่ยน opens the sheet over Home (tests/e2e/scope-sheet.spec.js), and a hand pick is the student's.
  await page.getByRole('button', { name: 'เปลี่ยนช่วงสอบ', exact: true }).click();
  await page.getByRole('dialog', { name: 'ชั้นปีและช่วงสอบ' }).getByRole('button', { name: /เทอม 1 กลางภาค/ }).click();
  await expect(page.locator('.vmx-subject-scope')).toContainText('เทอม 1 กลาง');
  await expect(page.locator('.vmx-subject-scope-why')).toHaveCount(0);

  // A11: the phase screen still works as a screen (a first visit without a timetable, the classic design): the
  // timetable's paper is recommended, the bottom nav steps aside, and a hand pick is the student's.
  await page.goto('/app/phase');
  await expect(page.getByRole('heading', { level: 1, name: /เลือก.*ช่วงสอบ/ })).toBeVisible();
  await expect(page.getByText('แนะนำ', { exact: true })).toBeVisible();
  await expect(page.locator('.vmx-bottom-nav')).toHaveCount(0);
  await page.getByRole('button', { name: /เทอม 1 กลางภาค/ }).click();
  await expect(page.locator('.vmx-subject-scope')).toContainText('เทอม 1 กลาง', { timeout: 20_000 });
  // A10: a paper picked by hand is never said to be the timetable's.
  await expect(page.locator('.vmx-subject-scope-why')).toHaveCount(0);
});

test.describe('own clock', () => {
  test.use({ pinCalendar: false });

  test('with no paper still to come, the year still asks, and the pick there is the student\'s', async ({ page }) => {
    // 20 Dec 2026: every paper of the term sat, the next term's table not in.
    await page.clock.setFixedTime(new Date('2026-12-20T10:00:00+07:00'));
    await page.goto('/app/year', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^ปี 5 / }).click();
    await expect(page.getByRole('heading', { level: 1, name: /เลือก.*ช่วงสอบ/ })).toBeVisible();
    await page.getByRole('button', { name: /เทอม 1 ปลายภาค/ }).click();
    await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.vmx-subject-scope-why')).toHaveCount(0);
  });
});

test('Home shows one mode first in a full row, keeps due reviews in view, and the rest under โหมดอื่น', async ({ page, context }) => {
  await seed(context, { year: '5', extra: { 'vmx-sr-cards': JSON.stringify(dueCard(dueQuestion.id)) } });
  await page.goto('/app');
  const first = page.locator('.vmx-mode-first');
  await expect(first).toBeVisible({ timeout: 20_000 });
  const toggle = page.getByRole('button', { name: 'โหมดอื่น', exact: true });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  // B5: a card due for review is never only behind โหมดอื่น.
  await expect(first.locator('.vmx-mode-card', { hasText: 'ทบทวนตามรอบ' })).toBeVisible();
  await expect(page.getByRole('button', { name: /ฝึกแบบเลือกจำนวน/ })).toBeHidden();
  await openHomeModes(page);
  await expect(page.getByRole('button', { name: /ฝึกแบบเลือกจำนวน/ })).toBeVisible();
  // B8: the toggle is a chip, not a bar across the column.
  const [toggleBox, firstBox] = [await toggle.boundingBox(), await first.boundingBox()];
  expect(toggleBox.width).toBeLessThan(firstBox.width * 0.6);
});

test('a lone first mode takes the whole row and its reason sits right under it', async ({ page, context }) => {
  await seed(context, { year: '5' });
  await page.goto('/app');
  const first = page.locator('.vmx-mode-first');
  await expect(first).toHaveAttribute('data-count', '1', { timeout: 20_000 });
  const [grid, card] = [await first.boundingBox(), await first.locator('.vmx-mode-card').boundingBox()];
  expect(Math.abs(card.width - grid.width)).toBeLessThan(2);
});

test('the review planner says what today is and starts in one tap', async ({ page }) => {
  const card = { id: 9_100_101, type: 'flashcard', subject: 'epidemiology',
    front: 'การ์ดทดสอบการทบทวนวันนี้', q: 'การ์ดทดสอบการทบทวนวันนี้', back: 'คำตอบของการ์ดทดสอบ' };
  await page.addInitScript(({ srCards, card }) => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-sr-cards', JSON.stringify(srCards));
    localStorage.setItem('vmx-user-flashcards', JSON.stringify([card]));
  }, { srCards: dueCard(card.id), card });
  await page.goto('/app/review');

  // B5: the page says what this round holds: one card that is due, and unseen cards of the bank after it. Until 5.387.0
  // the line gave the whole bank instead, "25 ใบ (ค้างทบทวน 1, ใหม่ 4,617)".
  await expect(page.locator('#vmx-srs-summary')).toHaveText(/^จัดให้แล้ว: 25 ใบ, ปี 5, ทุกวิชา/, { timeout: 20_000 });
  const pack = page.locator('.vmx-pack:not(.vmx-decide-ghost)');
  await expect(pack.locator('.vmx-pack-key')).toHaveText('ค้างทบทวน 1ใหม่ 24');
  await expect(pack.locator('.vmx-pack-row i')).toHaveCount(25);
  await expect(pack.locator('.vmx-pack-row i.is-due')).toHaveCount(1);
  // Nothing comes due in the days after today, so no chart of one column is drawn.
  await expect(page.locator('.vmx-due-week')).toHaveCount(0);
  await expect(page.locator('.vmx-decide-why')).toHaveText('ใบที่ค้างนานสุดมาก่อน');
  await expect(page.getByRole('button', { name: 'ปรับเอง', exact: true })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('group', { name: 'จำนวนวันนี้', exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'เริ่มทบทวน', exact: true }).click();
  await expect(page.getByText(card.front, { exact: true })).toBeVisible({ timeout: 20_000 });
});

test('the week to come stands with the round: what waits now in the colour of the due cards, the rest by day', async ({ page }) => {
  const DAY = 86_400_000;
  // A minute before the end of the pinned day in Bangkok, so "later today" is today whatever hour the tests are pinned to.
  const lateToday = (Math.floor((NOW + 7 * 3_600_000) / DAY) + 1) * DAY - 7 * 3_600_000 - 60_000;
  const cards = [NOW - 2 * DAY, NOW - 3_600_000, lateToday, NOW + DAY, NOW + DAY, NOW + 4 * DAY, NOW + 9 * DAY].map((next, i) => ({
    id: 9_100_301 + i, type: 'flashcard', subject: 'epidemiology', front: `การ์ดรอบที่ ${i + 1}`, q: `การ์ดรอบที่ ${i + 1}`, back: 'คำตอบ', next }));
  await page.addInitScript(({ srCards, cards }) => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-sr-cards', JSON.stringify(srCards));
    localStorage.setItem('vmx-user-flashcards', JSON.stringify(cards));
  }, { srCards: Object.fromEntries(cards.map(({ id, next }) => [id, { ...initCard(id), totalReviews: 2, repetitions: 2, interval: 3, lastReview: next - 3 * DAY, nextReview: next }])), cards });
  await page.goto('/app/review');

  await expect(page.locator('.vmx-pack:not(.vmx-decide-ghost) .vmx-pack-key')).toHaveText('ค้างทบทวน 2ใหม่ 23', { timeout: 20_000 });
  const days = page.locator('.vmx-due-week li');
  await expect(days).toHaveCount(7);
  await expect(days.locator('b')).toHaveText(['3', '2', '', '', '1', '', '']);
  // Two of today's three wait already, the third comes due before midnight.
  const share = await days.first().evaluate((li) => { const [column, now] = li.querySelectorAll('i'); return now.offsetHeight / column.offsetHeight; });
  expect(share).toBeGreaterThan(0.6);
  expect(share).toBeLessThan(0.72);
  // The page stays as wide as the screen, and on a phone the way to begin stands above the chart.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const box = (selector) => page.locator(selector).boundingBox();
  await page.setViewportSize({ width: 390, height: 664 });
  const start = await page.getByRole('button', { name: 'เริ่มทบทวน', exact: true }).boundingBox();
  expect((await box('.vmx-due-week')).y).toBeGreaterThan(start.y + start.height);
  // On an iPad they share one row, as tall as each other, and the cards of the round reach the end of their half. Until
  // 5.411.0 each took a row and stopped at 560 px: a third of both was empty.
  for (const size of [{ width: 1133, height: 687 }, { width: 820, height: 1180 }]) {
    await page.setViewportSize(size);
    const [round, week, row, chart] = [await box('.vmx-decide'), await box('.vmx-due-week'), await box('.vmx-pack:not(.vmx-decide-ghost) .vmx-pack-row'), await box('.vmx-due-week ol')];
    expect(week.x, `${size.width}: the week beside the round`).toBeGreaterThan(round.x + round.width);
    expect(Math.abs(week.y - round.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(week.height - round.height)).toBeLessThanOrEqual(1);
    expect(round.x + round.width - (row.x + row.width), `${size.width}: empty after the last card`).toBeLessThanOrEqual(24);
    expect(week.x + week.width - (chart.x + chart.width), `${size.width}: empty after the last day`).toBeLessThanOrEqual(24);
  }
});

test('the planner line follows a row the moment it is tapped, and a size nobody chose is not theirs', async ({ page }) => {
  const card = { id: 9_100_102, type: 'flashcard', subject: 'epidemiology',
    front: 'การ์ดทดสอบขนาดรอบ', q: 'การ์ดทดสอบขนาดรอบ', back: 'คำตอบ' };
  await page.addInitScript(({ srCards, card }) => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-sr-cards', JSON.stringify(srCards));
    localStorage.setItem('vmx-user-flashcards', JSON.stringify([card]));
    // A3: Home's plan wrote its count into this key until 5.192.1.
    if (!sessionStorage.getItem('size-seeded')) { sessionStorage.setItem('size-seeded', '1'); localStorage.setItem('vmx-sr-session-size', '7'); }
  }, { srCards: dueCard(card.id), card });
  await page.goto('/app/review');
  await expect(page.locator('#vmx-srs-summary')).toHaveText(/^จัดให้แล้ว:/);
  await openAdjust(page);
  await expect(page.getByRole('button', { name: '25 ใบ', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // A2: the line changes with the tap, not a render later.
  await page.getByRole('button', { name: /^ทั้งหมด \(/ }).click();
  await expect(page.locator('#vmx-srs-summary')).toHaveText(/^ตั้งไว้แล้ว:/);
  await page.locator('.vmx-decide-why').getByRole('button', { name: 'กลับไปใช้ค่าที่จัดให้', exact: true }).click();
  await expect(page.locator('#vmx-srs-summary')).toHaveText(/^จัดให้แล้ว:/);
  await expect(page.getByRole('button', { name: '25 ใบ', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('a cold planner counts before it claims anything', async ({ page }) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  // The bank's outline, which the count reads, and the banks, which answer when it cannot come.
  await page.route(/\/assets\/(?:data-q-|bank-outline-)/, async (route) => { await held; await route.continue(); });
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  // Not the load event: Firefox holds it until the bank chunks this test is keeping back have arrived.
  await page.goto('/app/review', { waitUntil: 'domcontentloaded' });
  // B6: no "0 ใบ" and no "nothing due" while nothing to count from is here.
  await expect(page.locator('#vmx-srs-summary')).toHaveText('กำลังนับใบที่ถึงรอบ…', { timeout: 20_000 });
  release();
  await expect(page.locator('#vmx-srs-summary')).not.toHaveText('กำลังนับใบที่ถึงรอบ…', { timeout: 30_000 });
});
