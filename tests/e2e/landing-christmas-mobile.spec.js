import { expect, test } from './fixtures.js';

test.use({ reducedMotion: 'reduce' });

const languages = {
  th: { title: /ซ้อมโจทย์ทีละวิชา/, start: 'เริ่มฝึกเลย', picture: 'ภาพคริสต์มาส', hide: 'ซ่อนภาพคริสต์มาส', undo: 'เอากลับมา' },
  en: { title: /Practise subject by subject/, start: 'Start Practicing', picture: 'Christmas picture', hide: 'Hide the Christmas picture', undo: 'Bring it back' },
};

async function openSeasonalLanding(page, lang, viewport) {
  await page.setViewportSize(viewport);
  // The consent card is a separate notice. Keep the test about the picture in the page.
  await page.addInitScript(() => localStorage.setItem('vmx-consent', JSON.stringify('essential')));
  await page.goto('/?season=christmas&vml=' + lang);
  const copy = languages[lang];
  const hero = page.locator('#lp-top');
  const picture = hero.getByRole('region', { name: copy.picture, exact: true });
  await expect(picture).toBeVisible();
  return {
    heading: hero.getByRole('heading', { level: 1, name: copy.title }),
    start: hero.getByRole('button', { name: copy.start, exact: true }),
    picture,
  };
}

for (const [lang, copy] of Object.entries(languages)) {
  for (const viewport of [{ width: 320, height: 740 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    test(`seasonal landing keeps the full ${lang} heading and action in view at ${viewport.width}px`, async ({ page }) => {
      const { heading, start, picture } = await openSeasonalLanding(page, lang, viewport);

      // A few pixels of the heading intersecting the viewport are not enough.
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(start).toBeInViewport({ ratio: 1 });

      // DOM order must match the visual order for reading and keyboard navigation.
      const [follows, below] = await start.evaluate((button) => {
        const night = document.querySelector('#lp-top .vmx-night');
        return [Boolean(button.compareDocumentPosition(night) & Node.DOCUMENT_POSITION_FOLLOWING), night.getBoundingClientRect().top >= button.getBoundingClientRect().bottom];
      });
      expect(follows).toBe(true);
      expect(below).toBe(true);

      await picture.getByRole('button', { name: copy.hide, exact: true }).click();
      await expect(picture).toHaveCount(0);
      await page.getByRole('button', { name: copy.undo, exact: true }).click();
      await expect(picture).toBeVisible();
    });
  }
}
