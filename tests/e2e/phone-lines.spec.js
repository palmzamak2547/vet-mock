// Short labels that must stand on one line on a phone. Add a screen's own to the list it belongs to when it has a
// label that broke: the count is of the lines drawn, so it holds in any font and engine.
import { test, expect } from './fixtures.js';
import { QUESTIONS_MID86_AQUATIC_CLINIC as AQ } from '../../src/data/questions-mid86-aquatic-clinic.js';
import { isFlashcardCompatible } from '../../src/hooks/sr-filter.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';
import { initCard } from '../../src/hooks/sm2.js';

// Two days before Christmas, with the term's papers over: the mascot's holiday stamp is in the plan's header.
const NOW = new Date('2026-12-23T10:00:00+07:00');
test.use({ pinCalendar: false });

const cards = AQ.filter((q) => isFlashcardCompatible(q) && isQuestionDeliverable(q)).slice(0, 25);

async function open(page, path) {
  await page.clock.install({ time: NOW });
  const now = NOW.getTime();
  const srCards = Object.fromEntries(cards.map((q) => [q.id, { ...initCard(q.id), totalReviews: 1, repetitions: 1, interval: 1, lastReview: now - 3 * 86_400_000, nextReview: now - 86_400_000 }]));
  await page.addInitScript(({ srCards, cards, now }) => {
    const put = (key, value) => localStorage.setItem(key, JSON.stringify(value));
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    put('vmx-consent', 'essential'); put('vmx-sr-cards', srCards);
    put('vmx-sr-subject-filter', 'all'); put('vmx-sr-year-scope', 'all'); put('vmx-sr-phase-scope', 'all');
    put('vmx-history', cards.slice(0, 6).map((q, i) => ({ date: now - i * 60_000, questionId: q.id, subject: q.subject, year: 5, correct: i % 2 === 0 })));
  }, { srCards, cards: cards.map(({ id, subject }) => ({ id, subject })), now });
  await page.goto(path);
}

/** How many lines the text of `sel` is drawn on (`first`: of its first child alone). */
const lines = (page, sel, first = false) => page.locator(sel).first().evaluate((el, first) => {
  const range = document.createRange();
  range.selectNodeContents(first ? el.firstChild : el);
  const mids = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map((r) => r.top + r.height / 2).sort((a, b) => a - b);
  return mids.filter((y, i) => i === 0 || y - mids[i - 1] > 8).length;
}, first);

for (const width of [320, 375, 390, 430]) {
  // Beside the stamp and the minutes the title had a third of the header: "ทำอะไร" over "ต่อดี", "วันนี้มี" over "เวลา".
  test(`the plan's title and its minutes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 664 });
    await open(page, '/app');
    await expect(page.locator('#vmx-daily-minutes')).toBeVisible();
    await expect(page.locator('.vmx-next-actions-mochi')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect.soft(await lines(page, '#vmx-next-actions-title'), 'the title').toBe(1);
    expect.soft(await lines(page, 'label:has(#vmx-daily-minutes)', true), 'วันนี้มีเวลา').toBe(1);
  });

  // The position stood in the exam header's first track of three: "1", "/", "25,", "SR" on a line each.
  test(`the review card's position at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 664 });
    await open(page, '/app/review');
    await page.getByRole('button', { name: 'เริ่มทบทวน', exact: true }).click();
    await expect(page.locator('.vmx-flashcard')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await lines(page, '.vmx-progress'), 'the position').toBe(1);
    // On the left edge, with the day the card came due on the right. The bar under them stands still; the card is arriving.
    const [pill, due, bar] = await Promise.all(['.vmx-progress', '.vmx-sr-due', '.vmx-progress-bar'].map((sel) => page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, m: r.top + r.height / 2 }; })));
    expect(Math.abs(pill.l - bar.l)).toBeLessThanOrEqual(2);
    expect(Math.abs(due.r - bar.r)).toBeLessThanOrEqual(2);
    expect(Math.abs(pill.m - due.m)).toBeLessThanOrEqual(2);
  });
}

test('the plan keeps its title and its minutes apart in English, from a phone to a desktop', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vmx-lang', '"en"'));
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page, '/app');
  await expect(page.locator('#vmx-next-actions-title')).toHaveText('Up next');
  await expect(page.locator('#vmx-daily-minutes')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 480, 820, 1024, 1133, 1280]) {
    await page.setViewportSize({ width, height: 687 });
    await expect.poll(() => lines(page, '#vmx-next-actions-title'), `the title at ${width}`).toBe(1);
    const [title, minutes] = await Promise.all(['#vmx-next-actions-title', '.vmx-next-actions-minutes'].map((sel) => page.locator(sel).boundingBox()));
    expect(title.x + title.width <= minutes.x || title.y + title.height <= minutes.y + 1, `apart at ${width}`).toBe(true);
  }
});

// Read to its grades, a long answer leaves the page scrolled; the next card came with its position under the bar.
test('the next review card starts at its top, and an explanation reads from the left', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page, '/app/review');
  await page.getByRole('button', { name: 'เริ่มทบทวน', exact: true }).click();
  await page.getByRole('button', { name: 'แสดงคำตอบ (Space)', exact: true }).click();
  const explain = page.locator('.vmx-sr-explain');
  await expect(explain).toHaveCSS('text-align', 'left');
  await expect(explain).toHaveCSS('font-style', 'normal');
  const good = page.getByRole('button', { name: /^Good/ });
  await good.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY), 'the answer is longer than the screen').toBeGreaterThan(60);
  await good.click();
  await expect(page.locator('.vmx-progress')).toContainText('2 / 25');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

// A line of Thai may end between any two words, and a compound is two words to the browser: a subject read
// "อายุรศาสตร์สัตว์ / เล็ก 1", a lecturer "สุ / วรรณกนิษฐ์". The names of a page whose line ends inside one of `keep`:
const cut = (page, sel, keep) => page.locator(sel).evaluateAll((els, source) => els.flatMap((el) => {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const out = [];
  while (walk.nextNode()) {
    const node = walk.currentNode;
    for (const m of node.data.matchAll(new RegExp(source, 'g'))) {
      const at = [m.index, m.index + m[0].length - 1].map((i) => { range.setStart(node, i); range.setEnd(node, i + 1); const r = range.getBoundingClientRect(); return r.top + r.height / 2; });
      if (at[1] - at[0] > 8) out.push(`${node.data} (${m[0]})`);
    }
  }
  return out;
}), keep);

for (const width of [320, 375, 390, 430]) {
  test(`names stay whole at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 664 });
    await open(page, '/app/study');
    const subjects = '.vmx-subject-card .title';
    await expect(page.locator(subjects).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect.soft(await cut(page, subjects, 'สัตว์(เล็ก|ปีก|น้ำ)'), 'the subjects').toEqual([]);
    await page.goto('/app/faculty');
    const people = '.vmx-fac-card-name-th';
    await expect(page.locator(people).first()).toBeVisible();
    await page.getByRole('button', { name: /^ดูอีก \d+ คน$/ }).click();
    await page.evaluate(() => document.fonts.ready);
    expect.soft(await cut(page, people, '\\S+$'), 'the surnames').toEqual([]);
    await page.goto('/app/schedule');
    await expect(page.locator('.vmx-sched-fold-title').first()).toBeVisible();
    expect.soft(await cut(page, '.vmx-sched-fold-title', 'ตารางสอน'), 'the timetable').toEqual([]);
  });
}
