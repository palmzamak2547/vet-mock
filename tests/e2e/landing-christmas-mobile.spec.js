import { expect, test } from './fixtures.js';

test.use({ reducedMotion: 'reduce' });

const languages = {
  th: { title: /ซ้อมโจทย์ทีละวิชา/, start: 'เริ่มฝึกเลย', banner: 'เทศกาลคริสต์มาส', hide: 'ซ่อนแบนเนอร์คริสต์มาส', show: 'แสดงแบนเนอร์' },
  en: { title: /Practise subject by subject/, start: 'Start Practicing', banner: 'Christmas Edition', hide: 'Hide Christmas banner', show: 'Show banner' },
};

async function openSeasonalLanding(page, lang, viewport) {
  await page.setViewportSize(viewport);
  await page.addInitScript(() => {
    // These are separate notices. Keep the test about the in-page banner.
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-xmas-welcome-2026', 'true');
  });
  await page.goto('/?season=christmas&vml=' + lang);
  const copy = languages[lang];
  const hero = page.locator('#lp-top');
  const banner = hero.getByRole('region', { name: copy.banner, exact: true });
  await expect(banner).toBeVisible();
  return {
    heading: hero.getByRole('heading', { level: 1, name: copy.title }),
    start: hero.getByRole('button', { name: copy.start, exact: true }),
    banner,
  };
}

for (const [lang, copy] of Object.entries(languages)) {
  for (const viewport of [{ width: 320, height: 740 }, { width: 390, height: 844 }]) {
    test(`seasonal landing keeps the full ${lang} heading and action in view at ${viewport.width}px`, async ({ page }) => {
      const { heading, start, banner } = await openSeasonalLanding(page, lang, viewport);

      // A few pixels of the heading intersecting the viewport are not enough.
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(start).toBeInViewport({ ratio: 1 });

      // DOM order must match the visual order for reading and keyboard navigation.
      const startIsBeforeBanner = await start.evaluate((button) => {
        const banner = document.querySelector('#lp-top .vmx-xmas-hero.is-landing');
        return Boolean(button.compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING);
      });
      expect(startIsBeforeBanner).toBe(true);

      await banner.getByRole('button', { name: copy.hide, exact: true }).click();
      await expect(banner).toHaveCount(0);
      await page.getByRole('button', { name: copy.show, exact: true }).click();
      await expect(banner).toBeVisible();
    });
  }
}

test('desktop seasonal landing retains the banner above the hero heading', async ({ page }) => {
  await openSeasonalLanding(page, 'th', { width: 1440, height: 900 });
  const bannerIsBeforeHeading = await page.locator('#lp-top').evaluate((hero) => {
    const banner = hero.querySelector('.vmx-xmas-hero.is-landing');
    const heading = hero.querySelector('h1');
    return banner.getBoundingClientRect().bottom < heading.getBoundingClientRect().top
      && Boolean(banner.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(bannerIsBeforeHeading).toBe(true);
});
