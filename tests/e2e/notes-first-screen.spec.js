import { test, expect } from './fixtures.js';

// A topic's notes opened on their own furniture: a heading that named the page, a hint, two selects, a boxed
// summary, then a second box of tools. The first section began about 1,085 px down a phone 480 px wide (28 Dec
// 2026), and on an iPad on its side the topics stood below thirty course buttons, off the screen. The bar of
// "one paragraph at a time" stuck half under the site's own header bar.

const NOTE = '/?note=epidemiology&topic=epid-policy';

async function openNote(page, { width, height }, lang) {
  await page.setViewportSize({ width, height });
  await page.addInitScript((l) => {
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('all'));
    if (l) localStorage.setItem('vmx-lang', JSON.stringify(l));
  }, lang);
  await page.goto(NOTE);
  await expect(page.locator('.vmx-notes-section').first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => Promise.all([document.fonts.load('600 14px Sarabun', 'Aก'), document.fonts.ready]));
}

for (const size of [{ width: 390, height: 664 }, { width: 480, height: 960 }, { width: 1133, height: 687 }]) {
  test(`the notes begin on the first screen at ${size.width}x${size.height}`, async ({ page }) => {
    await openNote(page, size);
    const at = await page.evaluate(() => {
      const bar = document.querySelector('.vmx-bottom-nav');
      const foot = bar && bar.checkVisibility() ? bar.getBoundingClientRect().top : innerHeight;
      const title = document.querySelector('.vmx-notes-section h3').getBoundingClientRect();
      return { spare: Math.round(foot - title.bottom), scrolled: scrollY, h1: document.querySelector('h1').textContent };
    });
    expect(at.scrolled).toBe(0);
    expect(at.h1).toMatch(/Epidemiology/);
    expect(at.spare, 'the first section\'s name stands clear of the foot of the screen').toBeGreaterThan(0);
  });
}

test('beside the text on a wide screen: the course\'s topics, on the first screen', async ({ page }) => {
  await openNote(page, { width: 1133, height: 687 });
  const list = page.locator('.vmx-notes-sidebar').getByRole('button', { name: /Introduction to Epidemiology/ });
  await expect(list).toBeInViewport({ ratio: 1 });
  await expect(list).toHaveAttribute('aria-current', 'true');
});

for (const size of [{ width: 390, height: 664 }, { width: 1133, height: 687 }]) {
  test(`one paragraph at a time: the way on is in reach at ${size.width}x${size.height}`, async ({ page }) => {
    await openNote(page, size);
    await page.getByRole('button', { name: 'โฟกัสทีละย่อหน้า', exact: true }).click();
    const next = page.getByRole('button', { name: 'ย่อหน้าถัดไป', exact: true });
    for (let i = 0; i < 4; i += 1) await next.click();
    // Once the page has stood still, the bar is in the middle of its text and no part of it lies under the header or the tab bar, and the paragraph shows.
    await expect.poll(() => page.evaluate(() => {
      const bar = document.querySelector('.vmx-reading-focus-controls');
      const box = bar.getBoundingClientRect(), text = bar.closest('.vmx-reading-effects').getBoundingClientRect();
      const inText = box.left >= text.left && box.right <= text.right && Math.abs(box.left + box.right - text.left - text.right) <= 2;
      const free = [...bar.querySelectorAll('button')].every((b) => {
        const r = b.getBoundingClientRect();
        return [[r.left + r.width / 2, r.top + 3], [r.left + r.width / 2, r.bottom - 3]]
          .every(([x, y]) => bar.contains(document.elementFromPoint(x, y)));
      });
      const p = document.querySelector('.vm-reading-selected').getBoundingClientRect();
      const head = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
      return free && inText && p.top >= head && p.top < bar.getBoundingClientRect().top;
    }), { timeout: 8_000 }).toBe(true);
    await page.getByRole('button', { name: 'เลิกโฟกัส', exact: true }).click();
    await expect(page.getByRole('button', { name: 'โฟกัสทีละย่อหน้า', exact: true })).toBeFocused();
  });
}

// "พิมพ์" is what the hint on this page teaches. Each section below the first screen waited, invisible, to be scrolled
// to before it faded in: on paper every one of them was an empty box under its name.
test('a printed topic has all its sections on paper, none of them scrolled to', async ({ page }) => {
  await openNote(page, { width: 1133, height: 687 });
  await page.emulateMedia({ media: 'print' });
  const paper = await page.evaluate(() => ({
    sections: document.querySelectorAll('.vmx-notes-section-body').length,
    empty: [...document.querySelectorAll('.vmx-notes-section-body')].filter((el) => getComputedStyle(el).opacity !== '1').length,
    furniture: ['.vmx-skip-link', '.vmx-reading-tools', '.vmx-notes-sidebar'].filter((q) => document.querySelector(q)?.checkVisibility()),
  }));
  expect(paper.sections).toBeGreaterThan(5);
  expect(paper.empty).toBe(0);
  expect(paper.furniture).toEqual([]);
});

test('a long summary opens in one tap', async ({ page }) => {
  await openNote(page, { width: 480, height: 960 });
  const box = page.locator('.vmx-notes-sum');
  const short = (await box.innerText()).length;
  await page.getByRole('button', { name: 'อ่านต่อ', exact: true }).click();
  await expect(page.getByRole('button', { name: 'อ่านต่อ', exact: true })).toHaveCount(0);
  expect((await box.innerText()).length).toBeGreaterThan(short);
});

for (const lang of ['th', 'en']) {
  for (const old of [false, true]) test(`every tool over the notes is a whole word and a finger wide (${lang}${old ? ', before Safari 16' : ''})`, async ({ page }) => {
    // Container queries came with Safari 16; the build speaks to 14, which reads past such a rule.
    if (old) await page.route(/\/assets\/[^/]+\.css$/, async (route) => {
      const sheet = await route.fetch();
      await route.fulfill({ response: sheet, body: (await sheet.text()).replaceAll('@container', '@not-known') });
    });
    await openNote(page, { width: 320, height: 640 }, lang);
    for (const width of [320, 360, 390, 412, 480, 1133]) {
      await page.setViewportSize({ width, height: 700 });
      const wrong = await page.evaluate(() => [...document.querySelectorAll('.vmx-reading-tools > *')].flatMap((tool) => {
        const r = tool.getBoundingClientRect(), row = tool.parentElement.getBoundingClientRect();
        const range = document.createRange(); range.selectNodeContents(tool.querySelector('span') || tool);
        const word = range.getBoundingClientRect(), bad = [];
        if (r.width < 44 || r.height < 44) bad.push('small');
        if (r.left < row.left - 0.5 || r.right > row.right + 0.5) bad.push('out of the row');
        if (word.left < r.left - 0.5 || word.right > r.right + 0.5) bad.push('word cut');
        return bad.map((b) => `${tool.textContent.slice(0, 12)}: ${b}`);
      }));
      expect(wrong, `${width} px`).toEqual([]);
    }
  });
}
