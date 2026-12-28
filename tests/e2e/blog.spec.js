// The articles at /blog/: they wear the student's own theme and language, and fit every screen.
import { test, expect } from './fixtures.js';

const PAGES = ['index', 'spaced-repetition', 'clip-summary', 'about-vetmock'];
const at = (name) => `/blog/${name}.html`;

for (const [width, height, lang, theme] of [[320, 568, 'en', 'dark'], [390, 664, 'th', 'light'], [480, 960, 'en', 'light'], [1133, 687, 'th', 'dark']]) {
  test(`the articles fit ${width} px in the student's language and theme`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(([l, t]) => {
      localStorage.setItem('vmx-lang', JSON.stringify(l));
      localStorage.setItem('vmx-theme', JSON.stringify(t));
    }, [lang, theme]);
    for (const name of PAGES) {
      await page.goto(at(name), { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1:visible')).toHaveCount(1);
      await page.evaluate(() => Promise.all([document.fonts.load('400 16px Sarabun', 'Aก'), document.fonts.load('700 16px Sarabun', 'Aก'), document.fonts.ready]));
      const seen = await page.evaluate(() => {
        const shown = (el) => el.checkVisibility();
        const words = [...document.querySelectorAll('body *')].filter((el) => shown(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
        return {
          over: document.documentElement.scrollWidth - innerWidth,
          low: [...document.querySelectorAll('a:not(.skip), button')].filter(shown).filter((el) => el.offsetHeight < 44).map((el) => `${el.textContent.trim()} ${el.offsetHeight}`),
          small: words.filter((el) => parseFloat(getComputedStyle(el).fontSize) < (el.closest('.days') ? 13 : 14)).map((el) => el.textContent.trim()),
          faces: [...new Set(words.filter((el) => !el.closest('.brand')).map((el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '')))],
          spoken: [...new Set(words.map((el) => el.closest('[lang]')?.lang))],
          thai: words.some((el) => el.closest('main') && /[\u0E00-\u0E7F]/.test([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(''))),
          ground: getComputedStyle(document.body).backgroundColor,
        };
      });
      expect.soft(seen, name).toEqual({ over: 0, low: [], small: [], faces: ['Sarabun'], spoken: [lang], thai: lang === 'th', ground: theme === 'dark' ? 'rgb(26, 22, 18)' : 'rgb(246, 239, 228)' });
    }
  });
}

test('ไทย and EN change the whole article at once, and the choice is the app’s', async ({ page }) => {
  await page.goto(at('spaced-repetition'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ทบทวน ก่อนลืม');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Review before you forget');
  await expect(page).toHaveTitle('Review before you forget: spaced repetition for vet students | VetMock');
  await expect(page.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => localStorage.getItem('vmx-lang'))).toBe('"en"');
  await page.getByRole('link', { name: /Read first, then watch/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Read first, then watch');
  await page.getByRole('button', { name: 'ภาษาไทย' }).click();
  await expect(page).toHaveTitle(/^อ่านสรุปก่อน แล้วค่อยดูคลิป/);
});

test('a student who came from a sister site keeps its language and theme, until one is picked here', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('vmx-lang')) return;
    localStorage.setItem('vmx-lang', JSON.stringify('th'));
    localStorage.setItem('vmx-theme', JSON.stringify('light'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    sessionStorage.setItem('vmx-family-visit', JSON.stringify({ theme: 'dark', lang: 'en' }));
  });
  await page.goto(at('spaced-repetition'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Review before you forget');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'ภาษาไทย' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ทบทวน ก่อนลืม');
  // The app reads the visit first as well: the choice made in the article is the one it opens in.
  await page.goto('/app/about');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'th');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
