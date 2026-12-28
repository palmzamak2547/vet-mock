import { test, expect, PAGE_CARD } from './fixtures.js';

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

// A page is a download of its own. One lost on a weak signal comes back by itself: the browser keeps a failed
// import failed, React keeps a failed lazy() failed, and the build's own loader never asked for a lost
// stylesheet twice, so each used to end in a card whose only way on was to load the whole site again.

/** Opens VetMock with the files that match lost while `lost.on`; `lost.asked` counts the requests for them. */
async function open(page, path, pattern, { on = true } = {}) {
  const lost = { on, asked: 0 };
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.route(pattern, (route) => {
    lost.asked += 1;
    return (typeof lost.on === 'function' ? lost.on(lost.asked) : lost.on) ? route.abort('connectionreset') : route.continue();
  });
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { window.__sameDocument = true; });
  return lost;
}
const card = (page) => page.getByRole('heading', { name: PAGE_CARD });
const SCRIPT = /\/assets\/MochiView-[^/]+\.js/;
const STYLES = /\/assets\/MochiView-[^/]+\.css/;

/** The page itself, with its styles, in the document the student was in. */
async function expectMochi(page) {
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator('#main h1').first()).toBeVisible();
  expect(await page.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')]
    .filter((l) => /MochiView-/.test(l.href)).map((l) => l.sheet?.cssRules.length > 0)), 'one stylesheet, with its rules').toEqual([true]);
  expect(await page.evaluate(() => window.__sameDocument), 'the site was not loaded again').toBe(true);
}

for (const [what, pattern] of [['script', SCRIPT], ['stylesheet', STYLES]]) {
  test(`a page whose ${what} was lost opens by itself once the connection is back`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const lost = await open(page, '/app/mochi', pattern);
    await expect(card(page)).toBeVisible();
    const before = lost.asked;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    // A lost script is asked for, and then whether its address answers; a stylesheet has no such second question.
    await expect.poll(() => lost.asked, 'a try while it is still lost').toBeGreaterThanOrEqual(before + (what === 'script' ? 2 : 1));
    lost.on = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expectMochi(page);
    expect(errors, 'no error of its own on the way').toEqual([]);
  });
}

// The signal came back between a try and the question whether the address answers: the whole site was loaded again,
// where the page would have come in place (5 of 14 runs on a slow machine, 28 Dec 2026).
test('a signal that comes back just after a try brings the page in place, not a new document', async ({ page }) => {
  const lost = await open(page, '/app/mochi', SCRIPT);
  await page.route(SCRIPT, (route) => {
    if (route.request().method() === 'HEAD') lost.on = false; // the question itself is the first thing that gets through
    return route.fallback();
  });
  await expect(card(page)).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expectMochi(page);
});

// Safari keeps a file that the page borrows from another failed for the life of the document: nothing asked for again
// brought the page back there, and an iPhone showed the card until "ลองอีกครั้ง" (28 Dec 2026).
test('a page whose borrowed file was lost opens by itself once the connection is back', async ({ page }) => {
  let gone = true;
  const lose = (route) => (gone ? route.abort('connectionreset') : route.continue());
  await page.route(/\/assets\/HomeTile-[^/]+\.js/, lose);
  // The page's own file came just before the signal went; since then its address does not answer either.
  await page.route(/\/assets\/HomeView-[^/]+\.js/, (route) => (route.request().method() === 'HEAD' ? lose(route) : route.continue()));
  await open(page, '/app', /nothing-else-is-lost/);
  await expect(card(page)).toBeVisible();
  gone = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.locator('.vmx-subject-card').first()).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test('a stylesheet lost once is asked for again before anything is said', async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver(() => { if (document.querySelector('#main .vmx-state-panel')) window.__card = true; }).observe(document, { childList: true, subtree: true });
  });
  const lost = await open(page, '/app/mochi', STYLES, { on: (n) => n === 1 });
  await expectMochi(page);
  expect(lost.asked).toBe(2);
  expect(await page.evaluate(() => Boolean(window.__card))).toBe(false);
});

test('with no word from the phone about its connection the page is still tried again', async ({ page }) => {
  const lost = await open(page, '/app/mochi', SCRIPT);
  await expect(card(page)).toBeVisible();
  lost.on = false;
  await expectMochi(page);
});

test('the button tries in place, and a page left while it was lost opens on the next visit', async ({ page }) => {
  const lost = await open(page, '/app/mochi', SCRIPT);
  await expect(card(page)).toBeVisible();
  await page.getByRole('button', { name: 'กลับหน้าแรก' }).click();
  await expect(page.locator('#main')).toHaveAttribute('data-view', 'home');
  await page.goBack();
  await expect(card(page)).toBeVisible();
  lost.on = false;
  await page.getByRole('button', { name: 'ลองอีกครั้ง' }).click();
  await expectMochi(page);
});
