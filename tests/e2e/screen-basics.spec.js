import { test, expect, PINNED_NOW } from './fixtures.js';
import { studiedQuestions, visit } from './lib/routes.js';

// What a reader sees at once on a screen and no other spec looked at (23 Dec 2026):
//   - a field nobody had styled kept the browser's own grey box and black edge, light grey in the dark
//     theme (contribute, the Instagram cards, Home's minutes);
//   - cards that follow each other on the progress page touched, with no space between them;
//   - the twelve-month map opened on last January and drew its second step darker than its fourth;
//   - Home counted a two-day run while the header, progress and profile said 0;
//   - a phone's video cover was shorter than its card.

const NOW = Date.parse(PINNED_NOW);
const phone = { width: 390, height: 664 };

// A student whose answers came back from the account before the saved streak did.
async function open(page, context, path, { theme = 'light', ago = 0, courses = null } = {}) {
  const studied = await studiedQuestions();
  await context.addInitScript(({ now, rows, look, ago }) => {
    try {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      localStorage.setItem('vmx-pwa-install-dismissed', '1');
      localStorage.setItem('vmx-theme', look);
      localStorage.setItem('vmx-history', JSON.stringify(rows.map((q, i) => ({
        date: now - (ago + i % 2) * 86_400_000, questionId: q.id, subject: q.subject, year: 5, correct: i % 3 !== 0,
      }))));
    } catch { /* storage refused: the visit itself will say so */ }
  }, { now: NOW, rows: studied.map(({ id, subject }, i) => ({ id, subject: courses ? courses[i % courses.length] : subject })), look: theme, ago });
  await visit(page, path);
}

/** Fields that still wear a part of the browser's own look. Runs in the page. */
function browserFields() {
  const own = (tag, type) => {
    const el = document.createElement(tag);
    if (type) el.type = type;
    el.style.all = 'revert';
    document.body.append(el);
    const c = getComputedStyle(el);
    const look = { edge: c.borderTopColor, fill: c.backgroundColor, face: c.fontFamily };
    el.remove();
    return look;
  };
  const found = [];
  for (const el of document.querySelectorAll('select, textarea, input')) {
    if (['checkbox', 'radio', 'range', 'file', 'hidden', 'color', 'button', 'submit'].includes(el.type)) continue;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const c = getComputedStyle(el);
    const base = own(el.localName, el.localName === 'input' ? el.type : null);
    const parts = [];
    if (c.borderTopWidth !== '0px' && c.borderTopColor === base.edge) parts.push('edge');
    if (c.backgroundColor === base.fill && base.fill !== 'rgba(0, 0, 0, 0)') parts.push('fill');
    if (c.fontFamily === base.face) parts.push('face');
    if (parts.length) found.push(`${el.localName}#${el.id || el.placeholder || el.className}: ${parts.join(', ')}`);
  }
  return found;
}

test.use({ viewport: phone });

for (const theme of ['light', 'dark']) {
  test(`no field keeps the browser's own look, ${theme}`, async ({ page, context }) => {
    await open(page, context, '/app/tools/cards', { theme });
    await expect(page.locator('main select').first()).toBeVisible({ timeout: 20_000 });
    expect(await page.evaluate(browserFields)).toEqual([]);
    await visit(page, '/');
    await expect(page.locator('#vmx-daily-minutes')).toBeVisible({ timeout: 20_000 });
    expect(await page.evaluate(browserFields)).toEqual([]);
  });
}

test('the progress page: cards keep their distance, the year map opens on this week in rising steps, and the run is the one Home shows', async ({ page, context }) => {
  await open(page, context, '/app/progress');
  const year = page.locator('main svg[role="img"][aria-label^="แผนที่ความหนาแน่น"]');
  await expect(year).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('main .vmx-dash-card').last()).toBeVisible();
  const seen = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('main .vmx-dash-card')].map((el) => el.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    const gaps = cards.slice(1).map((b, i) => Math.round(b.top - cards[i].bottom));
    const map = document.querySelector('main svg[aria-label^="แผนที่ความหนาแน่น"]').parentElement;
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const light = (color) => {
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return {
      gaps,
      left: Math.round(map.scrollWidth - map.clientWidth - map.scrollLeft),
      steps: [...document.querySelectorAll('.vmx-heatmap-legend-dot')].map((el) => light(getComputedStyle(el).backgroundColor)),
    };
  });
  expect.soft(Math.min(...seen.gaps), `gaps between cards: ${seen.gaps}`).toBeGreaterThanOrEqual(12);
  expect.soft(seen.left, 'px of the map still to the right').toBeLessThanOrEqual(1);
  expect(seen.steps).toHaveLength(5);
  for (let i = 1; i < 5; i += 1) expect.soft(seen.steps[i - 1] - seen.steps[i], `step ${i} of ${seen.steps.map(Math.round)}`).toBeGreaterThan(8);
  await expect.soft(page.locator('.vmx-prog-facts .is-run b')).toHaveText('2');
  await visit(page, '/');
  await expect(page.locator('main')).toContainText(/2\s*วันต่อเนื่อง/, { timeout: 20_000 });
});

test('the progress page on an iPad on its side: the whole year is in its card, and one course is a thin line', async ({ page, context }) => {
  await page.setViewportSize({ width: 1133, height: 687 });
  await open(page, context, '/app/progress');
  const map = page.locator('.vmx-heatmap-scroll');
  await expect(map).toBeVisible({ timeout: 20_000 });
  expect(await map.evaluate((el) => el.scrollWidth - el.clientWidth), 'px of the year outside its card').toBe(0);
  const line = page.locator('.vmx-trend').first();
  await expect(line).toBeVisible();
  // Drawn as a picture it grew with its card: 281 px tall, its line 10 px thick.
  expect(await line.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThanOrEqual(132);
  await expect(line.locator('polyline')).toHaveCSS('vector-effect', 'non-scaling-stroke');
});

test("a phone's video cover is as tall as its card", async ({ page, context }) => {
  await open(page, context, '/app/videos');
  await expect(page.locator('.vmx-video-card').first()).toBeVisible({ timeout: 20_000 });
  const short = await page.locator('.vmx-video-card').evaluateAll((els) => els.slice(0, 12).map((el) => {
    const cover = el.querySelector('.vmx-video-thumb').getBoundingClientRect();
    return Math.round(el.clientHeight - cover.height);
  }).filter((d) => d > 1));
  expect(short).toEqual([]);
});

// 320 px: an iPhone SE, and any iPhone with Display Zoom on. "ฝึกข้อส…" and "โหมดส…" in the bottom bar, answer
// fields past their card's edge, and the week's day names run into each other were the state on 23 Dec 2026.
test('at 320 px words are whole, stand apart and stay inside their card', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const faults = async (path) => page.evaluate((where) => {
    const out = [];
    const shown = (el) => el.checkVisibility() && el.getBoundingClientRect().width > 0;
    const name = (el) => (el.textContent || el.placeholder || el.className).trim().slice(0, 24);
    for (const el of document.querySelectorAll('.vmx-bottom-nav-label, .vmx-quick-tile-label, .vmx-pomodoro-stats *')) {
      if (shown(el) && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push(`${where} cut: ${name(el)}`);
    }
    for (const row of document.querySelectorAll('.vmx-bottom-nav, [data-week-days]')) {
      const words = [...row.querySelectorAll('.vmx-bottom-nav-label, [data-week-days] > span')].filter(shown).map((el) => {
        const range = document.createRange(); range.selectNodeContents(el);
        return { text: name(el), box: range.getBoundingClientRect() };
      });
      for (let i = 1; i < words.length; i++) {
        const gap = words[i].box.left - words[i - 1].box.right;
        if (gap < 4) out.push(`${where} ${words[i - 1].text} and ${words[i].text}: ${gap.toFixed(1)} px apart`);
      }
    }
    for (const el of document.querySelectorAll('main input, main button, main select')) {
      if (!shown(el) || getComputedStyle(el).position !== 'static') continue;
      const box = el.getBoundingClientRect(), card = el.parentElement.getBoundingClientRect();
      if (box.right > card.right + 2 && getComputedStyle(el.parentElement).overflowX === 'visible') out.push(`${where} past its card by ${Math.round(box.right - card.right)} px: ${name(el)}`);
    }
    return out;
  }, path);
  for (const path of ['/', '/app/tools/cards', '/app/progress', '/app/focus']) {
    await open(page, context, path);
    await expect(page.locator('.vmx-bottom-nav')).toBeVisible();
    if (path === '/app/progress') await expect(page.locator('[data-week-days]')).toBeVisible();
    if (path === '/app/tools/cards') await expect(page.locator('main input').first()).toBeVisible();
    await expect.poll(() => faults(path), { message: path }).toEqual([]);
  }
});

// The buddy floats in the page's heading. Past a title of one line it hung into the first card, which gave up 68 px
// of its width to it on the review page.
test('the first card under a one-line title is as wide as the page', async ({ page, context }) => {
  await open(page, context, '/app/review');
  await expect(page.locator('.vmx-decide')).toBeVisible();
  const [card, column] = await page.evaluate(() => ['.vmx-decide', 'main'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().width)));
  expect(card).toBe(column);
});

// Classic kept the atlas's labels at the 10 to 12 px they were first drawn in, and its title lay on the canvas.
for (const design of ['glass', 'classic']) {
  test(`the atlas can be read on a phone, ${design}`, async ({ page, context }) => {
    await context.addInitScript((d) => { try { localStorage.setItem('vmx-design', d); } catch { /* the visit will say so */ } }, design);
    await open(page, context, '/app/atlas');
    await expect(page.locator('.vmx-atlas-card h2')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.vmx-atlas-clearing')).toBeAttached({ timeout: 20_000 });
    const [small, under] = await page.evaluate(() => {
      const thai = /[\u0E00-\u0E7F]/; const out = new Set();
      const walk = document.createTreeWalker(document.querySelector('.vmx-atlas-view'), NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement;
        if (thai.test(n.data) && el.checkVisibility() && !el.closest('.vmx-atlas-render') && parseFloat(getComputedStyle(el).fontSize) < 14) out.add(`${n.data.trim().slice(0, 24)}: ${getComputedStyle(el).fontSize}`);
      }
      // The clearing is the part of the stage the camera frames: no panel may lie over it.
      const clearing = document.querySelector('.vmx-atlas-clearing').getBoundingClientRect();
      const over = ['bar', 'modes', 'tools', 'dock', 'card'].filter((name) => {
        const box = document.querySelector(`.vmx-atlas-${name}`).getBoundingClientRect();
        return box.left < clearing.right && box.right > clearing.left && box.top < clearing.bottom && box.bottom > clearing.top;
      });
      return [[...out], over];
    });
    expect(small).toEqual([]);
    expect(under).toEqual([]);
  });
}

// "Reduce motion" gave every element a transition of .01 ms, so a change of view first drew the last view's width.
test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('a change of width shows at once', async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, context, '/app/progress');
    await expect(page.locator('main.vmx-main--wide')).toBeVisible();
    const [wide, narrow, settled] = await page.evaluate(async () => {
      const main = document.querySelector('main'); const before = main.offsetWidth;
      main.classList.remove('vmx-main--wide'); const at = main.offsetWidth;
      await new Promise((done) => { setTimeout(done, 300); });
      return [before, at, main.offsetWidth];
    });
    expect(settled).toBeLessThan(wide);
    expect(narrow).toBe(settled);
  });
});

// Back after three weeks there is no chart of the week, and until 5.411.0 the sum was pulled as tall as the list of courses.
test('after a break the sum keeps its own height, with what to do next right under it', async ({ page, context }) => {
  await page.setViewportSize({ width: 1133, height: 687 });
  await open(page, context, '/app/progress', { ago: 21, courses: ['epidemiology', 'aquatic-clinic', 'avian-medicine', 'zoonoses', 'one-health', 'equine-medicine'] });
  const box = (name) => page.locator(`.vmx-prog-${name}`).boundingBox();
  await expect(page.locator('.vmx-prog-courses .vmx-prog-rows button')).toHaveCount(6, { timeout: 20_000 });
  await expect(page.locator('.vmx-prog-week')).toHaveCount(0);
  const [sum, courses, side] = [await box('now'), await box('courses'), await box('side')];
  const inside = await page.locator('.vmx-prog-now').evaluate((el) => Math.max(...[...el.children].map((c) => c.getBoundingClientRect().bottom)));
  expect(sum.y + sum.height - inside, 'empty under the last row of the sum').toBeLessThanOrEqual(32);
  expect(Math.abs(courses.y - sum.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(side.x - sum.x)).toBeLessThanOrEqual(1);
  expect(side.y - (sum.y + sum.height)).toBeLessThanOrEqual(24);
});

test('the seven days are a chart to touch: a day says its right and wrong, and a course opens from its own row', async ({ page, context }) => {
  await open(page, context, '/app/progress');
  const days = page.locator('[data-week-days] button');
  await expect(days).toHaveCount(7, { timeout: 20_000 });
  // A finger has the whole share of the card to hit, not the width of the column.
  for (const box of await days.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))) {
    expect.soft(box.width).toBeGreaterThanOrEqual(40);
    expect.soft(box.height).toBeGreaterThanOrEqual(44);
  }
  const said = page.locator('.vmx-week-said');
  const quiet = page.locator('[data-week-days] button[aria-label$="ไม่ได้ฝึก"]');
  await quiet.first().click();
  await expect(said).toContainText('ไม่ได้ฝึก');
  const busy = page.locator('[data-week-days] button:not([aria-label$="ไม่ได้ฝึก"])').last();
  const [, total] = (await busy.getAttribute('aria-label')).match(/, (\d+) ข้อ, \d+%$/);
  await busy.click();
  await expect(busy).toHaveAttribute('aria-pressed', 'true');
  const [right, wrong] = (await said.innerText()).match(/\d+(?= ข้อ)/g).map(Number);
  expect(right + wrong).toBe(Number(total));
  const course = page.locator('.vmx-prog-courses .vmx-prog-rows button').first();
  const name = await course.locator('.vmx-prog-name').innerText();
  await course.click();
  await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
});
