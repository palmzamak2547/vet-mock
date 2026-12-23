import { test, expect, PINNED_NOW } from './fixtures.js';
import { VISITS } from './lib/sites.js';

// What only a signed-in student sees, on the connected bundle: the modeled student and the answered network
// of tests/e2e/lib/sites.js, nothing real called. Each fault below was on production on 23 Dec 2026.
test.use({ serviceWorkers: 'block' });

async function open(page, context, path, { size, origin }) {
  await page.setViewportSize(size);
  await VISITS.vetmock.open(context, { origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW) });
  await page.goto('about:blank'); // from / to /#lab nothing loads, and the student would not be there
  await page.goto(path);
  await expect.poll(() => VISITS.vetmock.ready(page), { timeout: 20_000 }).toBe(true);
}
const FORM = '#vmx-contribute-question';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  const connected = await page.evaluate(async () => {
    const files = [...document.querySelectorAll('script[type="module"][src], link[rel="modulepreload"]')].map((e) => e.src || e.href);
    return (await Promise.all(files.map((f) => fetch(f).then((r) => r.text())))).some((t) => t.includes('ci-placeholder-not-a-real-key'));
  });
  test.skip(!connected, 'Built bundle has no Supabase configuration; accounts need it');
});

test('a page that is one form keeps its back button, heading and card on one left edge', async ({ page, context, baseURL }) => {
  for (const [path, card] of [['/app/account', '.vmx-acct-card'], ['/app/feedback', '.vmx-config-panel'], ['/app/contribute', `div:has(> form ${FORM})`]]) {
    await open(page, context, path, { size: { width: 1280, height: 800 }, origin: new URL(baseURL).origin });
    await expect(page.locator(card).first()).toBeVisible();
    const lefts = await page.evaluate((q) => ['.vmx-back-chip', 'main h1', q].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)), card);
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
        return { chip: Math.round(box('.vmx-back-chip').left), title: Math.round(box('main h1, main h2').left), below: box('main h1, main h2').top >= box('.vmx-back-chip').bottom };
      });
      expect(seen, `${path} at ${size.width}`).toEqual({ chip: size.width === 390 ? 16 : seen.title, title: size.width === 390 ? 16 : seen.title, below: true });
    }
  }
});

test('the question form asks for an answer only after the student has left the field, and fits a 320 px phone', async ({ page, context, baseURL }) => {
  await open(page, context, '/app/contribute', { size: { width: 320, height: 568 }, origin: new URL(baseURL).origin });
  const form = page.locator(`form:has(${FORM})`);
  await expect(form).toBeVisible();
  await expect(form.getByText('⚠️')).toHaveCount(0);
  const past = await form.evaluate((el) => [...el.querySelectorAll('input, select, textarea, button')]
    .filter((f) => f.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map((f) => f.id || f.placeholder || f.textContent));
  expect(past).toEqual([]);
  // Leaving the question asks for it and for the course above it, and for nothing further down.
  // (A first load moves no focus to #main, so there is no entry focus to wait for here.)
  await page.locator(FORM).focus();
  await page.locator(FORM).blur();
  await expect(form.getByText('⚠️')).toHaveCount(2);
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
