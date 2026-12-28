import { PINNED_NOW, test, expect } from './fixtures.js';
import { seedStudent, studiedQuestions } from './lib/routes.js';

// A page read in the dark printed pale gold on white, without the marks a background draws, and every row that is a
// button left an empty card. The browser's own words for printing are sent here: `beforeprint`, then the print rules.
const onPaper = async (page) => { await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.emulateMedia({ media: 'print' }); };
const dark = async (page) => {
  await page.addInitScript(seedStudent, { now: Date.parse(PINNED_NOW), studied: await studiedQuestions() });
  await page.addInitScript(() => localStorage.setItem('vmx-theme', JSON.stringify('dark')));
};
// How light an ink is, 0 black to 1 white.
const lightness = (loc) => loc.evaluate((el) => {
  const pen = document.createElement('canvas').getContext('2d'); pen.fillStyle = getComputedStyle(el).color; pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data; return (r * 0.21 + g * 0.72 + b * 0.07) / 255;
});

test('the privacy page goes to paper in dark ink, with its ticks and its folded words, and comes back dark', async ({ page }) => {
  await dark(page);
  await page.goto('/app/privacy');
  const heading = page.locator('.vmx-hero h1');
  await expect(heading).toBeVisible();
  expect(await lightness(heading)).toBeGreaterThan(0.6);
  await onPaper(page);
  await expect.poll(() => lightness(heading)).toBeLessThan(0.35);
  expect(await page.evaluate(() => { const s = getComputedStyle(document.documentElement); return s.printColorAdjust || s.webkitPrintColorAdjust; })).toBe('exact');
  await expect(page.locator('.vmx-priv-do')).toBeHidden();
  const folds = page.locator('main details');
  expect(await folds.count()).toBeGreaterThan(5);
  if (await page.evaluate(() => CSS.supports('selector(::details-content)'))) {
    expect(await folds.evaluateAll((all) => all.filter((d) => !d.open && !d.lastElementChild.checkVisibility()).length)).toBe(0);
  }
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect.poll(() => lightness(heading)).toBeGreaterThan(0.6);
});

test('the days, the courses and the topics that are buttons on the screen stand on paper too', async ({ page }) => {
  await dark(page);
  await page.goto('/app/schedule');
  await expect(page.locator('.vmx-mcal-day').first()).toBeVisible();
  const days = await page.locator('.vmx-mcal-day').count();
  await onPaper(page);
  await expect(page.locator('.vmx-mcal-day:visible')).toHaveCount(days);
  await page.emulateMedia({ media: 'screen' });
  await page.goto('/app/progress');
  await expect(page.locator('.vmx-prog-rows button').first()).toBeVisible();
  await onPaper(page);
  expect(await page.locator('.vmx-prog-rows button').evaluateAll((all) => all.filter((b) => !b.closest('.vmx-prog-backup') && !b.checkVisibility()).length)).toBe(0);
  await expect(page.locator('.vmx-week-days button:visible')).toHaveCount(7);
});
