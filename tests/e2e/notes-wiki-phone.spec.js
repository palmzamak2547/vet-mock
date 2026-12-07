import { test, expect } from './fixtures.js';

// Reading notes and the wiki on a phone (16 Nov 2026): the floating pill sat
// over the last line, a table wider than the screen was cut with nothing to
// say it scrolls, the notes tables and callouts fell to 13 px on a desktop,
// a source title was a 19 px line to tap, the wiki printed a source's raw file
// name, and the wiki index left out seven subjects that have notes.

test.setTimeout(120_000);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.route(/(^|\/)Mochi\.jsx$/, (route) => route.fulfill({ contentType: 'application/javascript', body: 'export default function Mochi() { return null; }' }));
});

const PHONE = { width: 390, height: 664 };

test('a wide wiki table says it scrolls sideways, and scrolls', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/wiki/one-health/oh-gmo');
  const frame = page.locator('.vw-table.is-wide').first();
  await expect(frame).toBeVisible({ timeout: 60_000 });
  await expect(frame).toHaveAttribute('tabindex', '0');
  // Each wide table is named by its own head cells, not all by the same words.
  const names = await page.locator('.vw-table.is-wide').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  expect(names[0]).toMatch(/^ตาราง .+ เลื่อนไปด้านข้างได้$/);
  expect(names[0]).not.toBe('ตาราง เลื่อนไปด้านข้างได้');
  expect(new Set(names).size).toBe(names.length);
  await expect(page.locator('.vmx-scroll-hint').first()).toHaveText(/เลื่อนตารางไปด้านข้าง/);
  const moved = await frame.evaluate((el) => { el.scrollLeft = 120; return el.scrollLeft; });
  expect(moved).toBeGreaterThan(0);
});

test('source titles are 44 px to tap and the source line reads as a label', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/wiki/one-health/oh-vet-role');
  const cite = page.locator('.vw-src-cite a').first();
  await expect(cite).toBeAttached({ timeout: 60_000 });
  const heights = await page.locator('.vw-src-cite a').evaluateAll((els) => els.map((a) => a.getBoundingClientRect().height));
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  expect(await page.locator('.vw-source').count()).toBeGreaterThan(0);
  await expect.poll(async () => (await page.locator('.vw-source').allTextContents()).filter((t) => t.includes('_')), { timeout: 15_000 }).toEqual([]);
});

test('every subject with notes is in the wiki index; a notes-only one opens the notes', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/wiki');
  const list = page.locator('.vw-notes-only');
  await expect(list).toBeVisible({ timeout: 60_000 });
  await expect(list.getByRole('button', { name: /3101206/ })).toBeVisible();
  await list.getByRole('button', { name: /3101206/ }).click();
  await expect(page.locator('.vmx-notes-grid').first()).toBeVisible({ timeout: 60_000 });
});

test('the pill shows in the middle of a topic and is gone before the last line reaches it', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/wiki/one-health/oh-gmo');
  await page.getByRole('button', { name: 'อ่านโน้ตเต็ม' }).click();
  await expect(page.locator('.vmx-notes-section-body').first()).toBeVisible({ timeout: 60_000 });
  const seen = await page.evaluate(async () => {
    const bodies = document.querySelectorAll('.vmx-notes-section-body');
    const last = bodies[bodies.length - 1];
    const range = document.createRange();
    range.selectNodeContents(last);
    const rects = [...range.getClientRects()].filter((r) => r.height > 0);
    const lastLineDocY = rects.reduce((m, r) => Math.max(m, r.bottom), 0) + window.scrollY;
    const hits = [];
    const shownNearEnd = [];
    const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    // In the middle of the topic the pill is there: a pill that never appears must fail this test.
    window.scrollTo(0, Math.max(0, (lastLineDocY - window.innerHeight) / 2));
    await frame();
    await new Promise((done) => setTimeout(done, 150));
    const shownMid = !!document.querySelector('.vmx-reading-return');
    // Walk the last line from the bottom of the screen up to the top.
    for (let y = lastLineDocY - window.innerHeight + 4; y < lastLineDocY; y += 24) {
      window.scrollTo(0, y);
      await frame();
      await new Promise((done) => setTimeout(done, 60));
      const pill = document.querySelector('.vmx-reading-return');
      if (!pill) continue;
      shownNearEnd.push(Math.round(y));
      const p = pill.getBoundingClientRect();
      const lineTop = lastLineDocY - window.scrollY - 24;
      const lineBottom = lastLineDocY - window.scrollY;
      if (p.top < lineBottom && p.bottom > lineTop) hits.push(Math.round(y));
    }
    return { hits, shownMid, shownNearEnd };
  });
  expect(seen.shownMid).toBe(true);
  expect(seen.shownNearEnd).toEqual([]);
  expect(seen.hits).toEqual([]);
});

// A view opens at the top before its first frame is drawn (ViewEntry in src/App.jsx). Reset a frame later,
// the notes drew their first frame at the wiki article's offset and then jumped, and a scroll made in that
// frame was undone: the pill test above scrolled there and failed on WebKit 4 runs in 8 (8 Dec 2026).
test('the notes open from a scrolled wiki article at the top, from their first frame', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/wiki/one-health/oh-gmo');
  const open = page.getByRole('button', { name: 'อ่านโน้ตเต็ม' });
  await open.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.evaluate(() => {
    window.__firstNotesFrameY = null;
    const sample = () => {
      if (document.querySelector('.vmx-notes-topic-head')) { window.__firstNotesFrameY = window.scrollY; return; }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await open.click();
  await expect(page.locator('.vmx-notes-topic-head')).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => window.__firstNotesFrameY)).not.toBeNull();
  expect(await page.evaluate(() => window.__firstNotesFrameY), 'scrollY in the first frame that shows the notes').toBe(0);
});

test('notes tables and callouts are 14 px or more on a desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/wiki/one-health/oh-gmo');
  await page.getByRole('button', { name: 'อ่านโน้ตเต็ม' }).click();
  await expect(page.locator('.vmx-notes-section-body').first()).toBeVisible({ timeout: 60_000 });
  const sizes = await page.locator('.vmx-notes-section-body table, .vmx-notes-callout').evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
  expect(sizes.length).toBeGreaterThan(0);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(14);
});
