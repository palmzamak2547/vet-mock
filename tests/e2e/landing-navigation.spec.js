import { test, expect } from './fixtures.js';

// The landing's same-page links (the nav, the phone menu, the footer, the
// logo, the skip link) let the browser change the address fragment. App reads
// every history step as a route, so each of them took a new visitor from the
// landing to the year picker (found 2026-10-08; the earlier landing had the
// same plain links). They now scroll the landing and leave the address alone.

const SECTIONS = ['#solution', '#panic', '#lab', '#subjects', '#progress'];

// How far a section's top is from where a tap on its link leaves it: under the nav, at its own scroll
// margin. Read twice, 120 ms apart, and the larger kept, so a small number means the page has stopped there.
const offRest = (page, href) => page.locator(href).evaluate(async (el) => {
  const off = () => Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop));
  const first = off();
  await new Promise((done) => { setTimeout(done, 120); });
  return Math.max(first, off());
});
const arrives = (page, href) => expect.poll(() => offRest(page, href), { message: `${href} did not come to rest under the nav` }).toBeLessThan(2);

// A tap on the desktop nav clicks with the mouse without first waiting for the link to be "stable". Playwright
// judges that over drawn frames, and CI WebKit at times draws none for tens of seconds: on 30 Nov 2026 a tap
// waited there 25 s, after the section before it had come to rest, until the test ran out of time. The nav is
// sticky and its links never move, so that wait proves nothing here.
const tap = (page, selector) => page.locator(selector).click({ force: true });

test('the phone menu closes and scrolls to the section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?e2e-fresh=1');
  await page.locator('.lp-nav-burger').click();
  await page.locator('#lp-mobile-menu .lp-mobile-menu-link[href="#subjects"]').click();
  await expect(page.locator('#subjects')).toBeInViewport();
  await expect(page.locator('#lp-mobile-menu')).toHaveAttribute('inert', '');
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  expect(new URL(page.url()).pathname).toBe('/');
});

// The phone menu waited two frames before it scrolled, so a page that draws no frames never moved (see the
// desktop case below for why frames are taken away). Before 5.325.0 it stayed at the top.
test('a tap in the phone menu ends at its section when the page draws no frames', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?e2e-fresh=1');
  await page.locator('#subjects').waitFor({ state: 'attached' });
  await page.locator('.lp-nav-burger').click();
  await expect(page.locator('#lp-mobile-menu')).not.toHaveAttribute('inert', '');
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    Element.prototype.scrollIntoView = () => {};
    document.querySelector('#lp-mobile-menu .lp-mobile-menu-link[href="#subjects"]').click();
  });
  await arrives(page, '#subjects');
  await expect(page.locator('#lp-mobile-menu')).toHaveAttribute('inert', '');
  expect(new URL(page.url()).pathname).toBe('/');
});

// The two cases at desktop width run at a scale of 1, as a desktop screen has. The phone projects keep
// their 3x scale, which made 1280x800 into 3840x2400 pixels painted in software: the nav case took 35 s
// on WebKit, and in CI on 17 Nov 2026 its page died after 42 s of it and passed on the retry.
test.describe('at desktop width', () => {
  test.use({ deviceScaleFactor: 1 });

  // Each tap must bring its section to rest under the nav, which says more than "some of it is on screen".
  // Before 5.298.0 a tap could stop short of its section on WebKit, or not move the page at all: scroll
  // anchoring corrected the scroll position while the page's own motion ran, and the correction stopped the
  // smooth scroll in flight (10 of 40 runs of this case with six workers on 17 Nov 2026, none with anchoring
  // off; Chromium and Firefox finish the scroll either way). The landing now turns anchoring off.
  test('the nav scrolls the landing instead of leaving it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?e2e-fresh=1');
    // Tapped at once, before the sections below the hero have rendered: the tap
    // is held and served when they arrive, and the address still never changes.
    await tap(page, '.lp-navlink[href="#progress"]');
    await arrives(page, '#progress');
    expect(new URL(page.url()).pathname).toBe('/');
    // The rule itself (styles-landing.css). An engine without scroll anchoring reports nothing for it.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowAnchor ?? 'none')).toBe('none');
    for (const href of SECTIONS) {
      await tap(page, `.lp-navlink[href="${href}"]`);
      await arrives(page, href);
      await expect(page.locator('.lp-nav')).toBeVisible();
      const url = new URL(page.url());
      expect(url.pathname, `${href} left the landing`).toBe('/');
      expect(url.hash, `${href} changed the address`).toBe('');
    }
  });

  // A section that the page moves after the tap brought it to rest is put back under the nav. Before 5.324.0
  // it stayed where the move left it: with scroll anchoring off nothing followed it, and on WebKit in CI
  // #progress ended 967 px off on both tries of a run (29 Nov 2026).
  test('a section moved by the page after the tap is put back under the nav', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?e2e-fresh=1');
    await page.locator('#subjects').waitFor();
    await tap(page, '.lp-navlink[href="#progress"]');
    await arrives(page, '#progress');
    await page.evaluate(() => {
      const late = document.createElement('div');
      late.id = 'e2e-late';
      // Taller than what is left of the page below the view, so taking it away later moves the scroll.
      const room = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      late.style.height = `${Math.ceil(room) + 600}px`;
      document.getElementById('subjects').before(late);
    });
    await arrives(page, '#progress');
    // Taken away again, the page ends above the scroll position and the browser pulls the scroll back to the
    // new end itself. That move is not the reader's, so the section is still put back.
    await page.evaluate(() => document.getElementById('e2e-late').remove());
    await arrives(page, '#progress');
    expect(new URL(page.url()).pathname).toBe('/');
  });

  // On CI WebKit the browser's smooth scroll at times did not move the page at all (#subjects was still
  // 2446 px off when the 15 s wait ended, 29 Nov 2026), and waits that run on frames timed out there. Here
  // both are taken away: the page draws no frames and the browser's smooth scroll does nothing, and the tap
  // must still end at its section. Before 5.325.0 the page stayed where it was.
  test('a tap ends at its section when the page draws no frames', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?e2e-fresh=1');
    await page.locator('#subjects').waitFor();
    await page.evaluate(() => {
      window.requestAnimationFrame = () => 0;
      Element.prototype.scrollIntoView = () => {};
      document.querySelector('.lp-navlink[href="#progress"]').click();
    });
    await arrives(page, '#progress');
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('the skip link moves focus to the landing content', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?e2e-fresh=1');
    await page.locator('#subjects').waitFor();
    // Focused directly: WebKit's Tab skips links unless the reader turned that on.
    await page.locator('.lp-skip').focus();
    await expect(page.locator('.lp-skip')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#lp-main')).toBeFocused();
    expect(new URL(page.url()).pathname).toBe('/');
  });
});
