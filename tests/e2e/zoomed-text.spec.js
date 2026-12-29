import { test, expect, PINNED_NOW } from './fixtures.js';
import { encodeQuizSet } from '../../src/lib/share-link.js';
import { seedStudent, studiedQuestions } from './lib/routes.js';

// A student who sets Safari's text to 150% on an iPhone gets a page laid out 260 CSS px wide and 442 high: the browser
// zooms by making the page narrower. The exam showed no question on its first screen there, and names, facts and
// figures on other pages were broken inside a word or drawn over each other.
const ZOOMED = { width: 260, height: 442 };
test.use({ viewport: ZOOMED });
test.setTimeout(90_000);

const visit = async (page, path) => {
  await page.addInitScript(seedStudent, { now: Date.parse(PINNED_NOW), studied: await studiedQuestions() });
  await page.goto(path);
};
const boxes = (page, selector) => page.locator(selector).evaluateAll((els) => els.map((el) => {
  const r = el.getBoundingClientRect();
  return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) };
}));
// How many lines the words of an element take.
const lines = (locator) => locator.evaluateAll((els) => els.map((el) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  const tops = [...range.getClientRects()].filter((r) => r.width > 0).map((r) => r.bottom).sort((a, b) => a - b);
  return tops.filter((y, i) => i === 0 || y - tops[i - 1] > 8).length;
}));

test('the question and the first choice stand on the first screen of an exam', async ({ page }) => {
  await visit(page, `/?qset=${encodeQuizSet([{ subject: 'one-health', id: 105953 }, { subject: 'one-health', id: 105956 }])}`);
  await expect(page.locator('.vmx-option').first()).toBeVisible();
  const [foot] = await boxes(page, '.vmx-exam-actions');
  const [stem] = await boxes(page, '.vmx-qtext');
  const [first] = await boxes(page, '.vmx-option');
  expect(stem.bottom, 'the whole question is above the bar at the foot').toBeLessThanOrEqual(foot.top);
  expect(first.top, 'the first choice begins above it').toBeLessThan(foot.top - 20);
  // One row each: the way out, the position and the clock; the way back and the way on.
  const top = await boxes(page, '.vmx-exam-top-left button, .vmx-exam-top > .vmx-progress, .vmx-exam-top .vmx-timer');
  const middle = top.map((b) => (b.top + b.bottom) / 2);
  expect(Math.max(...middle) - Math.min(...middle)).toBeLessThan(6);
  const [prev] = await boxes(page, '.vmx-exam-prev');
  const [next] = await boxes(page, '.vmx-exam-next');
  expect(prev.right).toBeLessThanOrEqual(next.left);
  expect(prev.right - prev.left).toBeGreaterThanOrEqual(44);
  // The line above the question is one line, and a tap opens the rest of it.
  const meta = page.locator('.vmx-q-head > .vmx-q-meta');
  const shut = await meta.evaluate((el) => el.offsetHeight);
  await meta.click();
  await expect.poll(() => meta.evaluate((el) => el.offsetHeight)).toBeGreaterThan(shut);
});

test('the bar at the foot breaks no name and keeps a finger wide key for each page', async ({ page }) => {
  await visit(page, '/app');
  const items = page.locator('.vmx-bottom-nav-item');
  await expect(items).toHaveCount(5);
  for (const b of await boxes(page, '.vmx-bottom-nav-item')) {
    expect(b.right - b.left).toBeGreaterThanOrEqual(44);
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(ZOOMED.width);
  }
  expect(await lines(page.locator('.vmx-bottom-nav-item.active .vmx-bottom-nav-label'))).toEqual([1]);
  // The names that are not drawn are still said.
  for (const name of ['หน้าแรก', 'ฝึกข้อสอบ', 'โหมดสอบ', 'ทบทวน', 'โปรไฟล์']) {
    await expect(page.locator('.vmx-bottom-nav').getByRole('button', { name })).toHaveCount(1);
  }
});

for (const width of [ZOOMED.width, 320, 390]) {
  test(`the mark of the open page stands behind its own icon at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 664 });
    await visit(page, '/app');
    const icon = page.locator('.vmx-bottom-nav-item.active svg').first();
    await expect(icon).toBeVisible();
    const off = () => page.evaluate(() => {
      const middle = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
      const mark = [...document.querySelectorAll('.vmx-bottom-nav .vmx-tab-capsule, .vmx-bottom-nav-item.active .vmx-bottom-nav-pill')]
        .find((el) => el.getBoundingClientRect().width > 0);
      return Math.abs(middle(mark) - middle(document.querySelector('.vmx-bottom-nav-item.active svg')));
    });
    await expect.poll(off).toBeLessThanOrEqual(2);
  });
}

test.describe('after the last exam of a term', () => {
  test.use({ pinCalendar: false });
  test('the seven days of the week on Home stand beside each other', async ({ page }) => {
    // A first visit when the term's exams are over: the week takes the countdown's place, and its words are longest.
    await page.clock.setFixedTime(new Date('2026-12-27T10:00:00+07:00'));
    await page.addInitScript(() => {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    });
    await page.goto('/app');
    const days = page.locator('.vmx-glance-days > span');
    await expect(days).toHaveCount(7);
    const names = await days.evaluateAll((els) => els.map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el.lastElementChild);
      const r = range.getBoundingClientRect();
      return [r.left, r.right];
    }));
    for (let i = 1; i < names.length; i += 1) expect(names[i][0], `day ${i + 1}`).toBeGreaterThanOrEqual(names[i - 1][1] - 0.5);
    // The greeting of a first visit is not cut into pieces between its picture and its buttons.
    const greeting = page.locator('.vmx-welcome-copy');
    expect(await greeting.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(120);
  });
  test('the words on the film of the day stay on the film', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-27T10:00:00+07:00')); // a film with a long name and story
    await visit(page, '/#lab');
    await expect(page.locator('.vmx-film-words')).toBeVisible();
    const [film] = await boxes(page, '.vmx-film-today');
    const [first] = await boxes(page, '.vmx-film-words > :first-child');
    expect(first.top).toBeGreaterThanOrEqual(film.top + 8);
    expect(film.right).toBeLessThanOrEqual(ZOOMED.width);
  });
});

test('the facts beside the ring of the progress page are not one letter wide', async ({ page }) => {
  await visit(page, '/app/progress');
  await expect(page.locator('.vmx-prog-facts li').first()).toBeVisible();
  for (const n of await lines(page.locator('.vmx-prog-facts li > :last-child'))) expect(n).toBeLessThanOrEqual(3);
});

test('the figures of the About page are whole', async ({ page }) => {
  await visit(page, '/app/about');
  await expect(page.locator('.vmx-about-counts > div').first()).toBeVisible();
  for (const n of await lines(page.locator('.vmx-about-counts dd'))) expect(n).toBe(1);
  for (const b of await boxes(page, '.vmx-about-counts :is(dd, dt)')) {
    expect(b.left).toBeGreaterThanOrEqual(16);
    expect(b.right).toBeLessThanOrEqual(ZOOMED.width - 16);
  }
});

test('the marks of a course stand beside each other, not over each other', async ({ page }) => {
  await visit(page, '/app/course-scores');
  await expect(page.locator('.vmx-shares .vmx-share').first()).toBeVisible();
  const past = await page.locator('.vmx-shares .vmx-share-parts :is(b, small)').evaluateAll((els) => els.filter((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().right > el.closest('li').getBoundingClientRect().right + 0.5;
  }).map((el) => el.textContent));
  expect(past, 'marks that run out of their own place').toEqual([]);
});

for (const path of ['/app', '/#lab', '/app/about', '/app/progress', '/app/course-scores', '/app/schedule']) {
  test(`nothing of ${path} runs past the right edge`, async ({ page }) => {
    await visit(page, path);
    await expect(page.locator('#main h1').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ZOOMED.width);
  });
}

test('a pinned question stays on the page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vmx-pinboard', JSON.stringify([{ id: 1, type: 'question', label: 'ยีนดื้อยาที่ถ่ายทอดผ่าน plasmid',
    payload: { id: 105953, subject: 'one-health', stem: 'ยีนดื้อยาที่ถ่ายทอดผ่าน plasmid' }, addedAt: 1 }])));
  await visit(page, '/app/pinboard');
  const key = page.getByRole('button', { name: 'ลบพินนี้' });
  await expect(key).toBeVisible();
  expect((await key.boundingBox()).width).toBeGreaterThanOrEqual(43.9);
  expect(await key.evaluate((el) => Math.round(el.getBoundingClientRect().right))).toBeLessThanOrEqual(ZOOMED.width - 8);
});

test('the steps of practice have room for their English names', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vmx-lang', '"en"'));
  await visit(page, '/app');
  await page.locator('.vmx-bottom-nav-item').nth(2).click();
  await expect(page.locator('.vmx-ladder-step')).toHaveCount(3);
  await expect(page.locator('.vmx-ladder-label').first()).toHaveText('Understand');
  const past = await page.locator('.vmx-ladder-label').evaluateAll((els) => els.filter((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const step = el.closest('.vmx-ladder-step');
    return range.getBoundingClientRect().right > step.getBoundingClientRect().right - 4 || step.getBoundingClientRect().height < 43.9;
  }).map((el) => el.textContent));
  expect(past).toEqual([]);
});

test('the class years are a finger wide, and a period is not broken inside its name', async ({ page }) => {
  await visit(page, '/app/study');
  await page.getByRole('button', { name: /สลับช่วงสอบหรือชั้นปี/ }).click();
  await expect(page.locator('.vmx-scope-years button')).toHaveCount(6);
  await expect.poll(async () => Math.min(...(await boxes(page, '.vmx-scope-years button')).map((b) => b.right - b.left))).toBeGreaterThanOrEqual(44);
  expect(await lines(page.locator('.vmx-scope-paper strong'))).toEqual([1, 1, 1, 1]);
});

test('every way of the Atlas is in reach, and the specimen shows itself', async ({ page }) => {
  await visit(page, '/app/atlas');
  const ways = page.locator('.vmx-atlas-modes button');
  await expect(ways.first()).toBeVisible({ timeout: 30_000 });
  for (const b of await boxes(page, '.vmx-atlas-modes button')) {
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(ZOOMED.width);
  }
  await expect(page.locator('.vmx-atlas-now img')).toBeVisible();
});
