// The shares of a course's marks read as a table: the names of the parts once, the numbers down four columns. And the bar
// that shows how much of a course is done never touches the words of its card.
import { test, expect } from './fixtures.js';
import { loadQB, QB } from '../../src/data/questions.js';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
});

test('the names of the parts stand once and their numbers line up under each other', async ({ page }) => {
  await page.goto('/app/course-scores');
  const rows = page.locator('.vmx-share');
  await expect.poll(() => rows.count(), { timeout: 20_000 }).toBeGreaterThan(8);
  for (const width of [320, 390, 480, 820, 1133]) {
    await page.setViewportSize({ width, height: 687 });
    const seen = await page.evaluate(() => {
      const shown = (el) => el.getClientRects().length > 0 && el.getBoundingClientRect().width > 2;
      const said = [...document.querySelectorAll('.vmx-share-parts span')].filter((el) => shown(el) && !el.classList.contains('vmx-sr-only')).map((el) => el.textContent);
      const lefts = {};
      const tight = [];
      for (const list of document.querySelectorAll('.vmx-share .vmx-share-parts')) {
        const cells = [...list.children].map((li) => ({ id: li.dataset.share, left: li.getBoundingClientRect().left, end: Math.max(...[...li.querySelectorAll('b, small')].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right; })) }));
        for (const cell of cells) (lefts[cell.id] ||= new Set()).add(Math.round(cell.left));
        cells.sort((a, b) => a.left - b.left).forEach((cell, i) => { if (cells[i + 1] && cells[i + 1].left - cell.end < 2) tight.push(list.textContent); });
      }
      return { said, columns: Object.values(lefts).map((set) => set.size), tight, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(seen.said, `${width} px`).toEqual(['กลางภาค', 'ปลายภาค', 'งานเก็บคะแนน', 'คะแนนฟรี']);
    expect(seen.columns, `${width} px: one left edge for each part`).toEqual([1, 1, 1, 1]);
    expect(seen.tight, `${width} px: a number reaches the next part`).toEqual([]);
    expect(seen.wide, `${width} px`).toBeLessThanOrEqual(0);
  }
});

test("a course's progress runs along the foot of its picture, clear of every word on the card", async ({ page }) => {
  await loadQB();
  // One course of the term, and the VCA card, which lies flat above the terms with its bar along its own foot.
  const history = ['aquatic-clinic', 'vca'].flatMap((id) => QB.filter((q) => q.subject === id).slice(0, 60)).map((q, i) => ({ date: Date.now() - i * 60_000, questionId: q.id, subject: q.subject, year: 5, phase: '1-mid', correct: i % 3 !== 0 }));
  expect(history.length).toBe(120);
  await page.addInitScript((rows) => localStorage.setItem('vmx-history', JSON.stringify(rows)), history);
  for (const path of ['/app/study', '/']) {
    await page.goto(path);
    const bars = page.locator('.vmx-subject-card--illustrated .vmx-subject-progress-bar');
    await expect(bars).toHaveCount(2, { timeout: 20_000 });
    for (const width of [320, 390, 480, 820, 1133]) {
      await page.setViewportSize({ width, height: 687 });
      const gap = await bars.evaluateAll((all) => Math.min(...all.map((el) => {
        const card = el.closest('.vmx-subject-card--illustrated');
        const { top, bottom } = el.getBoundingClientRect();
        const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
        let least = Infinity;
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          if (!node.data.trim() || node.parentElement.closest('.vmx-sr-only')) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) least = Math.min(least, Math.max(top - r.bottom, r.top - bottom));
        }
        return least;
      })));
      expect(gap, `${path} at ${width} px`).toBeGreaterThanOrEqual(3);
    }
  }
});

test("the whole of a specimen's name is drawn in the bar of the Atlas, the marks under the line too", async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 960 });
  await page.goto('/app/atlas');
  const name = page.locator('.vmx-atlas-now strong').first();
  await expect(name).toBeVisible({ timeout: 30_000 });
  const room = await name.evaluate((el) => {
    const css = getComputedStyle(el);
    return { clips: css.overflowY !== 'visible', over: parseFloat(css.paddingTop), under: parseFloat(css.paddingBottom) };
  });
  // The name is cut at its box so a long one can end in three dots: the box needs room for what hangs over and under it.
  expect(room.clips ? Math.min(room.over, room.under) : 3).toBeGreaterThanOrEqual(3);
});
