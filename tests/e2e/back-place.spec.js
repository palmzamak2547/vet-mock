// Back, a page's own back control and a reload put a page where it was left, with what was open on it still open
// (src/lib/entry-place.js, src/hooks/useEntryState.js). A long page or one with folds belongs in PAGES.
import { test, expect } from './fixtures.js';

test.use({ reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-wiki-layout', 'list');
    // The once-ever hint is gone the second time a page opens, and the page is shorter by it.
    localStorage.setItem('vmx-first-tip', JSON.stringify({ knowledge: '2026-09-01', schedule: '2026-09-01', videos: '2026-09-01' }));
  });
});

const main = (page) => page.locator('#main');

/** Home's last row to come in: it waits for the year's questions, and the page is a row longer by it. */
const homeDone = (page) => expect(main(page).getByRole('button', { name: /^ข้อวันนี้/ })).toBeVisible({ timeout: 15000 });

/** What the student reads: the first heading or control under the top bar, and where it stands on the screen. */
const reading = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('#main h1, #main h2, #main h3, #main h4, #main p, #main button, #main summary, #main li')];
  const el = all.find((e) => { const r = e.getBoundingClientRect(); return r.top >= 120 && r.height > 8 && e.textContent.trim(); });
  return el ? { text: el.textContent.trim().slice(0, 60), top: Math.round(el.getBoundingClientRect().top) } : null;
});

/** Late rows, fonts and covers change a page that has just opened, or that has just moved to rows not seen yet. */
async function settled(page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(1200);
  await page.evaluate(() => document.fonts.ready);
  let last = '';
  await expect.poll(async () => {
    const [now, loading] = await page.evaluate(() => [
      `${document.documentElement.scrollHeight} ${window.scrollY}`,
      document.querySelectorAll('.vmx-video-thumb[data-cover="coming"]').length,
    ]);
    const same = now === last && loading === 0; last = now;
    return same;
  }, { intervals: [400] }).toBe(true);
}

async function scrollTo(page, share) {
  await settled(page);
  await page.evaluate((s) => window.scrollTo(0, Math.round((document.documentElement.scrollHeight - window.innerHeight) * s)), share);
  expect(await page.evaluate(() => window.scrollY), 'the page is long enough to scroll').toBeGreaterThan(200);
  await settled(page); // rows drawn only near the screen take their own height now
  return reading(page);
}

/** Back at the same words, and still there once the page has settled. */
async function expectReading(page, was, near = 4) {
  const off = async () => { const now = await reading(page); return now?.text === was.text ? Math.abs(now.top - was.top) : JSON.stringify(now); };
  await expect.poll(off, `back at ${JSON.stringify(was)}`).toBeLessThanOrEqual(near);
  await settled(page);
  expect(await off()).toBeLessThanOrEqual(near);
}

/** Another page by the app's own bar: by address it would be a new document, and the browser's work. */
async function leave(page) {
  await page.getByRole('navigation', { name: 'เมนูหลัก' }).filter({ visible: true }).getByRole('button', { name: /ฝึกข้อสอบ/ }).first().click();
  await expect(page).toHaveURL(/\/app\/study$/);
  await expect(main(page).getByRole('heading', { level: 1 })).toBeVisible();
}

const PAGES = [
  { path: '/wiki', open: (m) => m.getByRole('button', { name: /^อายุรศาสตร์สุกร/ }) },
  { path: '/app/schedule', open: (m) => m.locator('.vmx-sched-fold > summary').filter({ hasText: 'ประมวลรายวิชาและตารางสอน' }).last() },
  { path: '/app/videos', open: (m) => m.getByRole('button', { name: /วิชาปีอื่น/ }), share: 0.3 },
  { path: '/app/faculty' },
  { path: '/app/reading' },
  { path: '/app/bench', step: (m) => m.locator('.vmx-lesson__go.is-next') },
  { path: '/app', open: (m) => m.getByText('เป้าหมายและภารกิจวันนี้', { exact: true }), done: homeDone },
];

for (const { path, open, step, done, share = 0.6 } of PAGES) {
  test(`Back to ${path}: the same place, what was open still open`, async ({ page }) => {
    await page.goto(path);
    if (open) {
      const fold = open(main(page));
      const folded = await fold.evaluate((el) => (el.closest('details') ? !el.closest('details').open : el.getAttribute('aria-expanded') === 'false'));
      if (folded) await fold.click();
    }
    if (step) await step(main(page)).click();
    if (done) await done(page);
    const was = await scrollTo(page, share);
    await leave(page);
    expect(await page.evaluate(() => window.scrollY), 'the page opened next starts at its top').toBe(0);
    await page.goBack();
    await expectReading(page, was);
  });
}

test('the way back to the VetWiki index from an article is where the article was opened', async ({ page }) => {
  await page.goto('/wiki');
  const subject = main(page).getByRole('button', { name: /^อายุรศาสตร์สุกร/ });
  if (await subject.getAttribute('aria-expanded') === 'false') await subject.click();
  await settled(page);
  const article = main(page).getByRole('button', { name: /^FMD ในฟาร์มสุกรขุน/ });
  await article.scrollIntoViewIfNeeded();
  const was = await reading(page);
  await article.click();
  await expect(page).toHaveURL(/\/wiki\/swine-clinic\/swine-fmd$/);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await main(page).getByRole('button', { name: 'VetWiki', exact: true }).click();
  await expect(page).toHaveURL(/\/wiki$/);
  await expectReading(page, was);
});

test("a page's own way home finds Home where it was left", async ({ page }) => {
  await page.goto('/app');
  await homeDone(page);
  await settled(page);
  const about = page.getByRole('contentinfo').getByRole('button', { name: 'เกี่ยวกับเรา', exact: true });
  await about.scrollIntoViewIfNeeded();
  const at = async () => Math.round((await about.boundingBox()).y);
  const was = await at();
  await about.click();
  await expect(page).toHaveURL(/\/app\/about$/);
  await page.locator('.vmx-header').getByRole('button', { name: 'หน้าแรก', exact: true }).click();
  await expect.poll(at).toBe(was);
  await settled(page);
  expect(await at()).toBe(was);
});

test('a reload opens a long page where it was read', async ({ page }) => {
  await page.goto('/app/faculty');
  const was = await scrollTo(page, 0.5);
  await page.waitForTimeout(300);
  await page.reload();
  // The page is placed as soon as it is tall enough, before its fonts are in: the browser then holds the words
  // still while the lines above them settle, and they stand a line off (22 px on 23 Dec 2026).
  await expectReading(page, was, 40);
});

test("the student's own scroll wins over the place a page is going back to", async ({ page }) => {
  await page.goto('/wiki/swine-clinic/swine-fmd');
  await expect(main(page).getByRole('heading', { level: 1 })).toBeVisible();
  await scrollTo(page, 0.7);
  await leave(page);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  await main(page).getByRole('heading', { level: 2 }).last().click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

// A subject's page, the set-up page, the notes and the profile have no address (src/lib/set-entry.js).
const SUBJECT = 'อายุรศาสตร์สุกร';
async function openSubject(page) {
  await page.goto('/app/study');
  await main(page).getByRole('button', { name: new RegExp(`^${SUBJECT}`) }).first().click();
  await expect(main(page).getByRole('heading', { level: 1, name: SUBJECT, exact: true })).toBeVisible();
  await expect(main(page)).toBeFocused();
}

test("Back to a subject's page after an article of another subject: still that subject", async ({ page }) => {
  await openSubject(page);
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('combobox').fill('newcastle disease');
  // The article, not the page "VetWiki" that the list offers while the box is still empty: a tap on that one is dropped.
  await page.getByRole('option').filter({ hasText: 'VetWiki' }).filter({ hasText: /newcastle/i }).first().click();
  await expect(page).toHaveURL(/\/wiki\/avian-medicine\//);
  await expect(main(page).getByRole('heading', { level: 1 })).toBeVisible();
  await page.goBack();
  await expect(main(page).getByRole('heading', { level: 1, name: SUBJECT, exact: true })).toBeVisible();
});

test('a reload keeps the subject, the set-up page and what was chosen on it; Back after a reload finds them too', async ({ page }) => {
  await openSubject(page);
  await page.goto('/'); // the address typed again asks for Home
  await homeDone(page);
  await openSubject(page);
  await page.reload();
  await expect(main(page).getByRole('heading', { level: 1, name: SUBJECT, exact: true })).toBeVisible();
  await main(page).getByRole('button', { name: /^ฝึกข้อสอบ .+ ข้อ/ }).first().click();
  const start = main(page).getByRole('button', { name: /^เริ่มฝึก/ });
  await expect(start).toBeEnabled();
  const adjust = main(page).getByRole('button', { name: 'ปรับเอง' });
  if (await adjust.getAttribute('aria-expanded') === 'false') await adjust.click();
  await main(page).getByRole('button', { name: /^ขั้น 2/ }).or(main(page).getByRole('radio', { name: /^ขั้น 2/ })).first().click();
  const summary = main(page).locator('#vmx-config-summary');
  await expect(summary).toContainText('วินาทีต่อข้อ');
  const [title, chosen] = [await main(page).locator('.vmx-config-context, h1 + *').first().innerText(), await start.innerText()];
  await page.reload();
  await expect(summary).toContainText('วินาทีต่อข้อ');
  await expect(main(page)).toContainText(title);
  await expect(start).toHaveText(chosen);

  await start.click();
  await expect(page.locator('.vmx-question-card')).toBeVisible();
  await page.reload();
  await expect(main(page).getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ })).toBeVisible();
  await page.goBack();
  await expect(main(page)).toContainText(title);
  await expect(start).toHaveText(chosen);
});

test('a reload keeps the notes on their topic, and the profile', async ({ page }) => {
  await openSubject(page);
  await main(page).getByRole('button', { name: /^สรุป/ }).nth(1).click();
  const heading = main(page).getByRole('heading', { level: 1 });
  await expect.poll(() => page.evaluate(() => window.history.state.vmxNotesTopic)).toBeTruthy();
  // The page stands before its notes have arrived: the words to compare are the notes' own.
  await expect(heading).not.toHaveText('กำลังเปิดโน้ต');
  const [topic, words] = [await page.evaluate(() => window.history.state.vmxNotesTopic), await heading.innerText()];
  await page.reload();
  await expect(heading).toHaveText(words);
  expect(await page.evaluate(() => window.history.state.vmxNotesTopic)).toBe(topic);
  await page.goBack();
  await expect(main(page).getByRole('heading', { level: 1, name: SUBJECT, exact: true })).toBeVisible();

  await page.getByRole('navigation', { name: 'เมนูหลัก' }).filter({ visible: true }).getByRole('button', { name: 'โปรไฟล์' }).click();
  await expect.poll(() => page.evaluate(() => window.history.state.vmxView)).toBe('profile');
  const name = await heading.innerText();
  await page.reload();
  await expect(heading).toHaveText(name);
  expect(await page.evaluate(() => window.history.state.vmxView)).toBe('profile');
});

// The browser holds on to what is on the screen when the words above it change their height. On the way back that is the
// page as it stands before its font has come, and the place was then a line off, and taken for the student's own.
test.describe('the font comes after the page', () => {
  test.use({ serviceWorkers: 'block' });
  test('Back from another document puts the page where it was left', async ({ page }) => {
    await page.goto('/app/tissues', { waitUntil: 'domcontentloaded' });
    await expect(main(page)).toBeFocused();
    await page.evaluate(() => Promise.all([document.fonts.load('600 14px Sarabun', 'Aก'), document.fonts.ready]));
    await expect.poll(() => page.evaluate(() => { window.scrollTo(0, 900); return Math.round(window.scrollY); })).toBe(900);
    const left = await reading(page);
    await page.waitForTimeout(400); // the place is kept 150 ms after the last scroll
    await page.goto('/app/schedule', { waitUntil: 'domcontentloaded' });
    await expect(main(page)).toBeFocused();
    let come;
    const wait = new Promise((done) => { come = done; });
    await page.route('**/*.woff2', async (route) => { await wait; await route.continue(); });
    await page.goBack({ waitUntil: 'commit' });
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), 'gone back to').toBeGreaterThan(800);
    come();
    await page.evaluate(() => Promise.all([document.fonts.load('600 14px Sarabun', 'Aก'), document.fonts.ready]));
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(900);
    expect(await reading(page)).toEqual(left);
  });
});
