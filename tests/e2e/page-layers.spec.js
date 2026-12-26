import { expect, test } from './fixtures.js';
import { pdf } from './lib/student.js';
import { seedShelf } from './lib/shelf.js';

// Every page of a document has its picture beside the file (docs/PAGE-LAYERS.md): the reader draws the page from it
// while the file, which is megabytes, is still on its way. A document whose pages are not there, and a visitor the
// wall turns away, wait as before. The shelf's own pictures are in signed-in-screens.spec.js.

test.use({ serviceWorkers: 'block' });

const BASE = 'https://slides.vetmock.com/e/00000000000000000000000000000000';
const WITH = 'aaaaaaaa00000001'; const WITHOUT = 'bbbbbbbb00000001';
const row = (sha, title, extra = {}) => ({ id: sha, slug: `deck-${sha}`, title, status: 'public', storage_provider: 'r2', kind: 'slide',
  mime: 'application/pdf', byte_size: 4_000_000, page_count: 3, sha256_16: sha, subject: 'epid', year: 5, semester: 1, ...extra });
const DOCS = [row(WITH, 'Deck with pages'), row(WITHOUT, 'Deck without pages')];
// 16 by 9, one colour: a picture whose size can be read back.
const PICTURE = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="#7ba87b"/></svg>');

/** Opens nothing yet: the wall's answer, the folder, and a file that waits for release(). */
async function layers(page, { member = true } = {}) {
  const asked = [];
  await page.route('**/api/evidence-pass**', (route) => (member
    ? route.fulfill({ json: { base: BASE, ...(route.request().url().includes('pages=all') ? { pages: WITH.slice(0, 8) } : {}) } })
    : route.fulfill({ status: 403, json: { error: 'chula_member_required' } })));
  await page.route(`${BASE}/**`, (route) => {
    asked.push(route.request().url().slice(BASE.length));
    return route.fulfill({ contentType: 'image/svg+xml', body: PICTURE });
  });
  await page.addInitScript(() => { localStorage.setItem('vmx-seen-landing', '1'); localStorage.setItem('vmx-consent', JSON.stringify('essential')); });
  await seedShelf(page, DOCS);
  let release; const held = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/library-file?slug=*', (route) => route.fulfill({ json: { url: '/__layers.pdf' } }));
  await page.route('**/__layers.pdf', async (route) => { await held; await route.fulfill({ body: pdf(3), contentType: 'application/pdf' }).catch(() => {}); });
  return { asked, release };
}

test('the reader draws the page it will open at before the file is here', async ({ page }) => {
  const { asked, release } = await layers(page);
  await page.goto(`/app/tools/pdf?doc=deck-${WITH}&page=2`);
  const first = page.getByRole('img', { name: 'Deck with pages หน้า 2' });
  await expect(first).toBeVisible();
  expect(new Set(asked)).toEqual(new Set([`/${WITH}/t002.webp`, `/${WITH}/p002.webp`]));
  const box = await page.locator('.vmx-doc-first-page').boundingBox();
  expect(box.width / box.height, 'the page has the shape of its picture').toBeCloseTo(16 / 9, 1);
  expect(box.y + box.height, 'it stands on the first screen').toBeLessThan(page.viewportSize().height);
  await expect(page.getByRole('status').filter({ hasText: 'กำลัง' }).first(), 'and the wait is still said').toBeVisible();
  release();
  await expect(page.locator('[data-page="2"][data-render-state="ready"]')).toBeVisible({ timeout: 30_000 });
  await expect(first).toHaveCount(0);
});

for (const [who, sha, member] of [['a document without its pages', WITHOUT, true], ['a visitor the wall turns away', WITH, false]]) {
  test(`${who} waits as before, and its file still opens`, async ({ page }) => {
    const { asked, release } = await layers(page, { member });
    const answered = page.waitForResponse('**/api/evidence-pass**');
    await page.goto(`/app/tools/pdf?doc=deck-${sha}&page=2`);
    await answered;
    await expect(page.locator('.vmx-doc-opening > .vmx-document-loading')).toBeVisible();
    await expect(page.locator('.vmx-doc-first')).toHaveCount(0);
    release();
    await expect(page.locator('[data-page="2"][data-render-state="ready"]')).toBeVisible({ timeout: 30_000 });
    expect(asked, 'no picture is asked for that is not there').toEqual([]);
  });
}
