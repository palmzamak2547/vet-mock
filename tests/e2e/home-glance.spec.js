import { test, expect, PINNED_NOW } from './fixtures.js';
import { initCard } from '../../src/hooks/sm2.js';
import { QB, loadQB } from '../../src/data/questions.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';
import { isFlashcardCompatible } from '../../src/hooks/sr-filter.js';

// Home says a student's week, weak topic and minutes as pictures (5.358.0). A picture that is out by one is worse than
// the sentence it replaced, so each is held against the answers it was drawn from.

await loadQB();
const DAY = 86_400_000;
const NOW = Date.parse(PINNED_NOW);
const bank = QB.filter((q) => q?.year === 5 && q.subject === 'zoonoses' && isQuestionDeliverable(q));
const rows = (now, perDay, right = () => true) => perDay.flatMap((n, i) => Array.from({ length: n }, (_, k) => {
  const q = bank[k % bank.length];
  return { date: now - (perDay.length - 1 - i) * DAY - 60_000 * (k + 1), questionId: q.id, correct: right(k), subject: q.subject, year: 5 };
}));

const seed = (context, history, extra = {}) => context.addInitScript(({ history, extra }) => {
  try {
    if (sessionStorage.getItem('glance-seeded')) return;
    sessionStorage.setItem('glance-seeded', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-history', JSON.stringify(history));
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  } catch { /* the visit says so */ }
}, { history, extra });

/** Each day's column: how tall it stands, and the number over it. */
const columns = (glance) => glance.locator('.vmx-glance-days > span').evaluateAll((els) => els.map((el) => ({
  tall: el.querySelector('i').getBoundingClientRect().height, none: el.querySelector('i').classList.contains('is-none'), says: el.querySelector('b')?.textContent ?? '',
})));

test.describe('outside an exam window', () => {
  test.use({ pinCalendar: false });

  test('the week stands at the top of Home, a column per day, and opens the progress page', async ({ page, context }) => {
    const now = Date.parse('2026-12-20T10:00:00+07:00');
    await page.clock.setFixedTime(new Date(now));
    await seed(context, rows(now, [0, 10, 0, 0, 5, 20, 10]));
    await page.goto('/app');
    const glance = page.locator('[data-week-glance]');
    await expect(glance).toBeVisible({ timeout: 20_000 });
    // Once on the page: the panel under the courses said the run a second time, and a third on a computer.
    await expect(glance).toHaveCount(1);
    await expect(glance).toHaveAccessibleName('ต่อเนื่อง 3 วัน, 7 วันล่าสุดทำ 45 ข้อ, เปิดความคืบหน้า');
    await expect(glance.locator('.vmx-glance-run b')).toHaveText('3');
    const days = await columns(glance);
    expect(days.map((d) => d.none)).toEqual([true, false, true, true, false, false, false]);
    expect(days.map((d) => d.says), 'today and the fullest day say their number').toEqual(['', '', '', '', '', '20', '10']);
    // One scale for all seven: twice the answers, twice the height.
    expect(Math.abs(days[5].tall - 2 * days[6].tall)).toBeLessThanOrEqual(1);
    expect(Math.abs(days[1].tall - days[6].tall)).toBeLessThanOrEqual(1);
    expect(Math.abs(days[5].tall - 4 * days[4].tall)).toBeLessThanOrEqual(2);
    await glance.click();
    await expect(page).toHaveURL(/\/app\/progress$/);
  });

  test('the greeting and the way to the guide share one row, from a phone to a computer', async ({ page, context }) => {
    // Between 641 and 1023 px, an iPad held upright, the button stood alone on a line of its own.
    await seed(context, rows(Date.now(), [0, 10, 0, 0, 5, 20, 10]));
    await page.goto('/app');
    const guide = page.locator('.vmx-home-tour');
    for (const width of [390, 480, 700, 820, 1000, 1133, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(guide).toBeVisible({ timeout: 20_000 });
      const [title, button] = [await page.locator('.vmx-home-hero h1').boundingBox(), await guide.boundingBox()];
      expect(Math.abs(title.y + title.height / 2 - (button.y + button.height / 2)), `at ${width}`).toBeLessThanOrEqual(6);
    }
  });

  test('days that tie do not all say their number: today does, and one of the highest', async ({ page, context }) => {
    // A figure over six of seven columns made the seventh look broken.
    const now = Date.parse('2026-12-20T10:00:00+07:00');
    await page.clock.setFixedTime(new Date(now));
    await seed(context, rows(now, [8, 8, 8, 8, 8, 6, 6]));
    await page.goto('/app');
    const glance = page.locator('[data-week-glance]');
    await expect(glance).toBeVisible({ timeout: 20_000 });
    expect((await columns(glance)).map((d) => d.says)).toEqual(['', '', '', '', '8', '', '6']);
  });

  test('beside the plan the fullest day reaches the top of its half', async ({ page, context }) => {
    // Until 5.380.0 the columns stopped at 132 px, and on Palm's iPad a third of the panel over them was empty.
    const now = Date.parse('2026-12-20T10:00:00+07:00');
    await page.clock.setFixedTime(new Date(now));
    await page.setViewportSize({ width: 1133, height: 687 });
    await seed(context, rows(now, [0, 10, 0, 0, 5, 20, 10]));
    await page.goto('/app');
    const glance = page.locator('[data-week-glance]');
    await expect(glance).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => glance.evaluate((el) => {
      const run = el.querySelector('.vmx-glance-run').getBoundingClientRect();
      const top = Math.min(...[...el.querySelectorAll('.vmx-glance-days b')].map((b) => b.getBoundingClientRect().top));
      return Math.round(top - run.bottom);
    }), { message: 'air between the run and the number of the fullest day' }).toBeLessThanOrEqual(24);
    const days = await columns(glance);
    expect(Math.abs(days[5].tall - 2 * days[6].tall)).toBeLessThanOrEqual(1);
  });

  test('nine days before the exams every day of them is in sight on an iPad, across the whole half', async ({ page, context }) => {
    // Until 5.380.0 a day was 34 px wide whatever the room: two weeks scrolled, and the last days of the exams were out
    // of sight; in the exam week five days stood in a third of the panel.
    await seed(context, []);
    for (const [day, size] of [['2026-09-12', { width: 1133, height: 687 }], ['2026-09-12', { width: 820, height: 1180 }], ['2026-09-22', { width: 1280, height: 800 }]]) {
      await page.clock.setFixedTime(new Date(`${day}T13:00:00+07:00`));
      await page.setViewportSize(size);
      await page.goto('/app');
      const strip = page.locator('.vmx-countdown-strip');
      await expect(strip).toBeVisible({ timeout: 20_000 });
      const { hidden, used } = await strip.evaluate((el) => {
        const first = el.firstElementChild.getBoundingClientRect(); const last = el.lastElementChild.getBoundingClientRect();
        return { hidden: el.scrollWidth - el.clientWidth, used: (last.right - first.left) / el.clientWidth };
      });
      expect(hidden, `${day} at ${size.width}`).toBeLessThanOrEqual(0);
      expect(used, `${day} at ${size.width}`).toBeGreaterThan(0.9);
    }
  });

  test('weeks before the exams their own days fill the half beside the plan', async ({ page, context }) => {
    // Further off than the strip can hold from today, no strip was drawn: a number stood alone in half a panel.
    await seed(context, []);
    await page.clock.setFixedTime(new Date('2026-10-05T13:00:00+07:00'));
    for (const size of [{ width: 1133, height: 687 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize(size);
      await page.goto('/app');
      const strip = page.locator('.vmx-command-bridge .vmx-countdown-strip');
      await expect(strip).toBeVisible({ timeout: 20_000 });
      const days = await strip.evaluate((el) => [...el.children].map((d) => d.innerText.match(/\d+/)?.[0]));
      expect(days[0], 'the first day of the exams').toBe('23');
      expect(days.at(-1), 'the last').toBe('4');
      const { hidden, used } = await strip.evaluate((el) => ({
        hidden: el.scrollWidth - el.clientWidth,
        used: (el.lastElementChild.getBoundingClientRect().right - el.firstElementChild.getBoundingClientRect().left) / el.clientWidth,
      }));
      expect(hidden, `${size.width} px`).toBeLessThanOrEqual(0);
      expect(used, `${size.width} px`).toBeGreaterThan(0.9);
    }
  });

  test('a week with nothing in it gives its place to the last twelve weeks', async ({ page, context }) => {
    const now = Date.parse('2026-12-28T10:00:00+07:00');
    await page.clock.setFixedTime(new Date(now));
    await seed(context, rows(now, [6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12, ...Array(20).fill(0)]));
    for (const size of [{ width: 1133, height: 687 }, { width: 480, height: 960 }, { width: 320, height: 640 }]) {
      await page.setViewportSize(size);
      await page.goto('/app');
      const glance = page.locator('[data-week-glance]');
      await expect(glance).toHaveAccessibleName('12 สัปดาห์ล่าสุดทำ 18 ข้อ, เปิดความคืบหน้า', { timeout: 20_000 });
      const weeks = await columns(glance);
      expect(weeks.map((w) => (w.none ? 0 : 1))).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0]);
      expect(Math.abs(weeks[9].tall - 2 * weeks[7].tall), 'twice the answers, twice the height').toBeLessThanOrEqual(1);
      // The names of the months stand clear of each other and inside the panel.
      const names = await glance.locator('.vmx-glance-days > span > span').evaluateAll((els) => els.filter((el) => el.textContent.trim()).map((el) => {
        const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect(); return [r.left, r.right];
      }));
      expect(names.length).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < names.length; i += 1) expect(names[i][0] - names[i - 1][1], `${size.width} px`).toBeGreaterThanOrEqual(2);
      expect(names.at(-1)[1]).toBeLessThanOrEqual(size.width - 8);
    }
  });

  test('in English the names of the days stand beside each other, and an empty week leaves no hole', async ({ page, context }) => {
    // Mon, Tue and Wed were drawn over each other on a phone 390 px wide.
    await page.clock.setFixedTime(new Date('2026-12-27T10:00:00+07:00'));
    await seed(context, [], { 'vmx-lang': '"en"' });
    for (const width of [360, 390, 480]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/app');
      const names = page.locator('.vmx-glance-days > span > span');
      await expect(names).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
      const at = await names.evaluateAll((els) => els.map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const r = range.getBoundingClientRect();
        return [r.left, r.right];
      }));
      for (let i = 1; i < 7; i += 1) expect(at[i][0] - at[i - 1][1], `${width} px, day ${i + 1}`).toBeGreaterThanOrEqual(2);
      const hole = await page.locator('.vmx-glance-days').evaluate((el) => el.querySelector('i').getBoundingClientRect().top - el.getBoundingClientRect().top);
      expect(hole, `${width} px`).toBeLessThanOrEqual(24);
    }
  });

  test('a first visit draws no week it does not have', async ({ page, context }) => {
    await page.clock.setFixedTime(new Date('2026-12-20T10:00:00+07:00'));
    await seed(context, []);
    await page.goto('/app');
    const glance = page.locator('[data-week-glance]');
    await expect(glance).toContainText('เริ่มวันแรกวันนี้', { timeout: 20_000 });
    expect((await columns(glance)).every((d) => d.none && d.says === '')).toBe(true);
    // Beside the plan the empty half holds a starting line; a phone does not fetch it.
    await expect(glance.locator('img')).toHaveCount((page.viewportSize()?.width ?? 0) >= 1024 ? 1 : 0);
    await page.setViewportSize({ width: 1133, height: 687 });
    const art = glance.locator('img');
    await expect.poll(() => art.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    // How tall it is depends on the font: what holds is that nothing is left over above, between or below the pieces.
    const holes = await glance.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const at = [...el.children].map((child) => child.getBoundingClientRect()).sort((x, y) => x.top - y.top);
      return at.map((rect, i) => rect.top - (i ? at[i - 1].bottom : box.top)).concat(box.bottom - at.at(-1).bottom).map(Math.round);
    });
    expect(Math.max(...holes), `${holes} px between the pieces`).toBeLessThanOrEqual(24);
  });
});

test('in an exam window the countdown has the top, and the week stands with today', async ({ page, context }) => {
  await seed(context, rows(NOW, [0, 0, 0, 0, 5, 20, 10]));
  await page.goto('/app');
  await expect(page.locator('.vmx-command-bridge .vmx-countdown')).toBeVisible({ timeout: 20_000 });
  const glance = page.locator('[data-week-glance]');
  await expect(glance).toHaveCount(1);
  await expect(page.locator('.vmx-vitals-panel [data-week-glance]')).toBeVisible();
});

test('the minutes of the plan are shared out as the plan has them', async ({ page, context }) => {
  await seed(context, rows(NOW, [10, 0, 0, 0, 0, 0, 10], (k) => k % 3 === 0));
  await page.goto('/app');
  const plan = page.locator('.vmx-next-actions');
  await expect(plan.locator('.vmx-plan-bar i').first()).toBeVisible({ timeout: 20_000 });
  const minutes = Number(await page.locator('#vmx-daily-minutes').inputValue());
  const [practice, reading] = (await plan.getByRole('status').innerText()).match(/\d+/g).map(Number);
  expect(practice + reading, 'practice and reading fill the time the student has').toBe(minutes);
  const bar = await plan.locator('.vmx-plan-bar i').evaluateAll((els) => els.map((el) => ({ w: el.getBoundingClientRect().width, read: el.classList.contains('is-read') })));
  const wide = (read) => bar.filter((b) => b.read === read).reduce((n, b) => n + b.w, 0);
  expect(Math.abs(wide(true) / (wide(true) + wide(false)) - reading / minutes)).toBeLessThan(0.03);
});

test('the weak topic has a row of its own beside the due reviews, its ring as full as its share', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  const due = QB.find((q) => q?.year === 5 && isQuestionDeliverable(q) && isFlashcardCompatible(q));
  // Three right of ten in one topic, well before the papers of the window: the weakest thing this student has.
  const topic = bank.filter((q) => q.topic && q.topic === bank.find((b) => b.topic)?.topic).slice(0, 10);
  const history = topic.map((q, i) => ({ date: NOW - 3 * DAY - i * 60_000, questionId: q.id, correct: i < 3, subject: q.subject, year: 5 }));
  await seed(context, history, { 'vmx-sr-cards': JSON.stringify({ [due.id]: { ...initCard(due.id), totalReviews: 1, repetitions: 1, interval: 1, lastReview: NOW - 4 * DAY, nextReview: NOW - 2 * DAY } }) });
  await page.goto('/app');
  await page.getByRole('button', { name: 'โหมดอื่น', exact: true }).click({ timeout: 20_000 });
  const card = page.locator('.vmx-mode-card.is-weak');
  await expect(card).toBeVisible();
  await expect(card.locator('.vmx-ring-in')).toHaveText('30%');
  const share = await card.locator('.vmx-ring').evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--ring-share')));
  expect(share).toBe(30);
  // Beside the review card it had a hundred pixels for the ring, the name and the button: the name ran down the page a letter to a line.
  const [box, grid] = await Promise.all([card.boundingBox(), card.locator('..').boundingBox()]);
  expect(Math.abs(box.width - grid.width)).toBeLessThan(2);
  expect(box.height).toBeLessThan(160);
});

test("the day's tasks are rings that fill, with one filled button at a time", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 664 });
  const task = (id, target, progress, claimed = false) => ({ id, label: 'คำเดิมที่เครื่องเก็บไว้', target, xp: 20, progress, claimed });
  await seed(context, [], { 'vmx-quests-2026-09-25': JSON.stringify({ date: '2026-09-25', bonusClaimed: false,
    quests: [task('answer-5-correct', 5, 5), task('answer-10-any', 10, 4), task('review-5-sr', 5, 0)] }) });
  await page.goto('/app');
  await page.locator('.vmx-home-extras > summary').click({ timeout: 20_000 });
  const panel = page.getByRole('region', { name: 'ภารกิจประจำวัน' });
  const rows = panel.locator('.vmx-quest');
  await expect(rows).toHaveCount(3);
  // The words are the ones the app has today, also for a set the device drew this morning with older words.
  await expect(panel).not.toContainText('คำเดิม');
  await expect(rows.nth(1)).toContainText('ทำข้อสอบ 10 ข้อ วิชาไหนก็ได้');
  expect(await rows.locator('.vmx-ring').evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).getPropertyValue('--ring-share'))))).toEqual([100, 40, 0]);
  await expect(rows.locator('.vmx-ring-in svg')).toHaveCount(3);
  await expect(panel.locator('.vmx-btn-primary')).toHaveCount(1);
  // The button with the reward comes in with a small pop: its size is read once it stands still.
  await expect.poll(() => panel.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
  for (const box of await panel.locator('button').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))) {
    expect.soft(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect.soft(box.right).toBeLessThanOrEqual(320);
  }
  await panel.getByRole('button', { name: 'รับ 20 XP' }).click();
  await expect(rows.first()).toContainText('รับแล้ว');
  await expect(panel.getByRole('status')).toHaveText('เสร็จ 1/3');
  // The next open task is the one to press now, without a second box to say so.
  await expect(panel.locator('.vmx-btn-primary')).toHaveCount(1);
  await expect(rows.nth(1).locator('.vmx-btn-primary')).toHaveAccessibleName(/เริ่มภารกิจ/);
});

test('in English a student\'s own to-do keeps the words it was written with', async ({ page, context }) => {
  const mine = 'ทำโจทย์ระบาดวิทยา 20 ข้อ';
  await seed(context, rows(NOW, [0, 0, 0, 0, 5, 20, 10]), { 'vmx-lang': JSON.stringify('en'), 'vmx-day-tasks': JSON.stringify({ '2026-09-25': [{ id: 1, text: mine, done: false }] }) });
  await page.goto('/app');
  await page.locator('.vmx-home-extras > summary').click({ timeout: 20_000 });
  const card = page.locator('.vmx-goal-card');
  await expect(card.getByRole('heading')).toHaveText('Daily practice goal');
  await expect(card.locator('.vmx-day-task span')).toHaveText(mine);
  for (const name of ['Edit goal', 'Delete item']) {
    const box = await card.getByRole('button', { name }).boundingBox();
    // Firefox counts in sixtieths of a pixel: a 44 px key further down the page measures 43.99997.
    expect.soft(Math.round(Math.min(box.width, box.height) * 100) / 100).toBeGreaterThanOrEqual(44);
  }
});
