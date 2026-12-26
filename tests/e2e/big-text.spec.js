// A reader who sets larger text in the phone's browser gets every line larger, also those sized in px, while
// lengths in em stay as they were. The figures on the progress page and on the landing page were cut in ems and
// showed the halves of two digits at 150%; the names under the bottom bar's icons were cut short and hung out of
// the bar. Chromium's phone is the one engine here that can enlarge text this way (text-size-adjust).
import { expect, test } from './fixtures.js';

test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || !isMobile, 'only a Chromium phone enlarges text on its own here');

async function open(page, path, { year = true } = {}) {
  await page.addInitScript((withYear) => {
    if (withYear) {
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
      localStorage.setItem('vmx-history', JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ date: Date.now() - i * 60_000, questionId: `big-text-${i}`, subject: 'epidem', year: 5, correct: i % 3 !== 0 }))));
    }
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    const put = () => {
      if (!document.head) { setTimeout(put, 0); return; }
      const style = document.createElement('style');
      style.textContent = 'html { text-size-adjust: 150% !important; }';
      document.head.append(style);
    };
    put();
  }, year);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
}

/** How much of its digit each window shows: the window's height over the digit's own, with text at `pct` per cent. */
const shown = (page, windows, digits, pct) => page.evaluate(([win, one, size]) => {
  const root = document.documentElement;
  root.style.setProperty('text-size-adjust', `${size}%`, 'important');
  return [...document.querySelectorAll(win)].map((box) => {
    const words = document.createRange(); words.selectNodeContents(box.querySelector(one));
    return Math.round((box.getBoundingClientRect().height / words.getBoundingClientRect().height) * 100) / 100;
  });
}, [windows, digits, pct]);

async function sameAtBothSizes(page, windows, digits) {
  await page.evaluate(() => document.fonts.ready); // a face that arrives between the two readings changes the digit's own height
  const plain = await shown(page, windows, digits, 100);
  const large = await shown(page, windows, digits, 150);
  expect(plain.length).toBeGreaterThan(0);
  large.forEach((ratio, i) => expect(ratio, `digit ${i + 1} of ${plain.length}`).toBeCloseTo(plain[i], 1));
}

test('a figure is one whole digit in each place at 150% text', async ({ page }) => {
  await open(page, '/app/progress');
  await expect(page.locator('#main .vmx-digit').first()).toBeVisible({ timeout: 15_000 });
  await sameAtBothSizes(page, '#main .vmx-digit', '.vmx-digit-strip > span');
});

test('the landing page counts in whole digits at 150% text', async ({ page }) => {
  await open(page, '/', { year: false });
  await expect(page.locator('.lp-roll-col').first()).toBeVisible({ timeout: 15_000 });
  await sameAtBothSizes(page, '.lp-roll-col', '.lp-roll-strip > span');
});

test('the bottom bar holds the whole name of each page at 150% text', async ({ page }) => {
  await open(page, '/');
  const bar = page.locator('.vmx-bottom-nav');
  await expect(bar).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => bar.evaluate((nav) => {
    const box = nav.getBoundingClientRect();
    return [...nav.querySelectorAll('.vmx-bottom-nav-label')].filter((label) => {
      const words = document.createRange(); words.selectNodeContents(label); const r = words.getBoundingClientRect();
      return r.top < box.top || r.bottom > box.bottom + 1 || r.left < box.left - 1 || r.right > box.right + 1 || label.scrollWidth > label.clientWidth + 1;
    }).map((label) => label.textContent);
  })).toEqual([]);
});
