// Small sets of equal choices stand in even rows. Laid out by the width of each word they left one alone on the
// last row: the tenth buddy beside the clock on an iPad, the fifth reminder time, the fourth way to share at 480 px.
// A new set of a fixed size belongs in this list.
import { test, expect } from './fixtures.js';

const DAY = 86_400_000;
const history = Array.from({ length: 60 }, (_, i) => ({
  date: Date.parse('2026-09-01T09:00:00+07:00') + Math.floor(i / 5) * DAY + (i % 5) * 60_000,
  questionId: 7000 + i, correct: i % 3 !== 0, subject: i % 2 ? 'zoonoses' : 'com5', year: 5, phase: '1-mid',
}));

// Ten more mornings, from seven o'clock, that put the twenty wrong ones right: with them the badges are four.
const put = Array.from({ length: 50 }, (_, i) => ({
  ...history[(i * 3) % 60], date: Date.parse('2026-09-13T07:00:00+07:00') + Math.floor(i / 5) * DAY + (i % 5) * 60_000, correct: true,
}));

const SETS = [
  { path: '/app/focus', row: '.vmx-buddy-row', of: 10 },
  { path: '/app/mochi', row: '.vmx-buddy-row', of: 10 },
  { path: '/app/connect', row: '.vmx-reminder-times', of: 5 },
  { path: '/app/wrapped', row: '.vmx-share-actions' },
  { path: '/app/wrapped', row: '.vmx-wrapped-badges ul', of: 4, then: put },
];
const SIZES = [[320, 568], [390, 664], [480, 960], [820, 1180], [1133, 687], [1280, 800]];

for (const { path, row, of, then = [] } of SETS) {
  test(`${path} ${row}: no choice is left alone on its last row, and none is cut`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript((h) => {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      localStorage.setItem('vmx-history', JSON.stringify(h));
    }, [...history, ...then]);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      if (page.url() === 'about:blank') await page.goto(path);
      const set = page.locator(row).first();
      await expect(set).toBeVisible({ timeout: 20_000 });
      if (of) await expect(set.locator('> *')).toHaveCount(of);
      const seen = await set.evaluate((el) => {
        const rows = new Map();
        const cut = [];
        for (const child of el.children) {
          const r = child.getBoundingClientRect();
          const top = Math.round(r.top / 4);
          rows.set(top, [...(rows.get(top) || []), Math.round(r.width)]);
          if (child.scrollWidth > child.clientWidth + 1) cut.push(child.textContent);
        }
        return { rows: [...rows.values()], cut, swipes: getComputedStyle(el).overflowX === 'auto' };
      });
      expect(seen.cut, `cut at ${width}`).toEqual([]);
      // One row that is swiped, even rows, or a first row of one: the main choice across the whole width.
      const last = seen.rows.at(-1).length;
      const full = Math.max(...seen.rows.map((r) => r.length));
      expect(seen.swipes ? full : last, `rows at ${width}: ${JSON.stringify(seen.rows)}`).toBe(full);
    }
  });
}
