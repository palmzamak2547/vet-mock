import { test, expect, PINNED_NOW } from './fixtures.js';
import { VISITS } from './lib/sites.js';
import { connectedOnly } from './lib/connected.js';

// What only a signed-in student sees, on the connected bundle: the modeled student and the answered network
// of tests/e2e/lib/sites.js, nothing real called. Each fault below was on production on 23 Dec 2026.
connectedOnly();
test.use({ serviceWorkers: 'block' });

async function open(page, context, path, { size, origin }) {
  await page.setViewportSize(size);
  await VISITS.vetmock.open(context, { origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW) });
  await page.goto('about:blank'); // from / to /#lab nothing loads, and the student would not be there
  await page.goto(path);
  await expect.poll(() => VISITS.vetmock.ready(page), { timeout: 20_000 }).toBe(true);
}
const FORM = '#vmx-contribute-question';

test('a page that is one form keeps its heading and card on one left edge, its way back in the bar', async ({ page, context, baseURL }) => {
  for (const [path, card] of [['/app/account', '.vmx-acct-card'], ['/app/feedback', '.vmx-config-panel'], ['/app/contribute', `div:has(> form ${FORM})`]]) {
    await open(page, context, path, { size: { width: 1280, height: 800 }, origin: new URL(baseURL).origin });
    await expect(page.locator(card).first()).toBeVisible();
    const lefts = await page.evaluate((q) => ['main h1', q].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)), card);
    await expect(page.locator('.vmx-header .vmx-back-chip')).toBeVisible();
    await expect(page.locator('.vmx-back-chip')).toHaveCount(1);
    expect(new Set(lefts).size, `${path}: ${lefts.join(', ')}`).toBe(1);
  }
});

// Lab and image occlusion had a way back of their own kind, below or beside the title; Lab and the PDF page
// stood 10 to 16 px further in than every other page.
test('Lab, image occlusion and the PDF page begin like the other pages', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  for (const size of [{ width: 390, height: 664 }, { width: 1280, height: 800 }]) {
    for (const path of ['/#lab', '/app/tools/image-occlusion', '/app/tools/pdf']) {
      await open(page, context, path, { size, origin });
      await expect(page.locator('.vmx-back-chip')).toBeVisible();
      const seen = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        return { arrow: Math.round(box('.vmx-header .vmx-back-chip svg path').left), title: Math.round(box('main h1, main h2').left), below: box('main h1, main h2').top >= box('.vmx-back-chip').bottom };
      });
      expect(seen.below, `${path} at ${size.width}`).toBe(true);
      if (size.width !== 390) continue;
      expect(seen.title, `${path}: the page's left edge`).toBe(16);
      expect(Math.abs(seen.arrow - 16), `${path}: the arrow in the bar stands at ${seen.arrow}`).toBeLessThanOrEqual(3);
    }
  }
});

test('the question form asks for an answer only after the student has left the field, and fits a 320 px phone', async ({ page, context, baseURL }) => {
  await open(page, context, '/app/contribute', { size: { width: 320, height: 568 }, origin: new URL(baseURL).origin });
  const form = page.locator(`form:has(${FORM})`);
  await expect(form).toBeVisible();
  await expect(form.locator('.vmx-caution')).toHaveCount(0);
  const past = await form.evaluate((el) => [...el.querySelectorAll('input, select, textarea, button')]
    .filter((f) => f.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map((f) => f.id || f.placeholder || f.textContent));
  expect(past).toEqual([]);
  // Leaving the question asks for it and for the course above it, and for nothing further down.
  // (A first load moves no focus to #main, so there is no entry focus to wait for here.)
  await page.locator(FORM).focus();
  await page.locator(FORM).blur();
  await expect(form.locator('.vmx-caution')).toHaveCount(2);
});

test('the review page does not say there are no cards while it is still counting them', async ({ page, context, baseURL }) => {
  await context.addInitScript(() => {
    window.__early = false;
    new MutationObserver(() => {
      const text = document.body?.innerText || '';
      if (text.includes('กำลังนับใบที่ถึงรอบ') && text.includes('ยังไม่เป็นการ์ด')) window.__early = true;
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  // The year's question bank arrives after the page has drawn, as on a phone's network.
  await context.route('**/assets/*.js', async (route) => {
    const size = Number((await fetch(route.request().url(), { method: 'HEAD' })).headers.get('content-length') || 0);
    if (size > 400_000) await new Promise((done) => { setTimeout(done, 1500); });
    await route.continue().catch(() => {});
  });
  await open(page, context, '/app/review', { size: { width: 390, height: 664 }, origin: new URL(baseURL).origin });
  await expect(page.locator('.vmx-decide')).toContainText('จัดให้แล้ว', { timeout: 20_000 });
  expect(await page.evaluate(() => window.__early)).toBe(false);
});
