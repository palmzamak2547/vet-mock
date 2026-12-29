// The end of a practice set: no paper-style "ส่งข้อสอบ?" when every answer is
// in, the day count after the first set of a day, Mochi's reaction on the
// result, misses first, and the Android app's hooks. The set is the
// deterministic exotic/bird-infect topic (every question an MCQ); the answer
// key comes from the bank, matched by stem, so a test can answer right or
// wrong on purpose.
import { test, expect, setPracticeCount, openAdjust } from './fixtures.js';
import { QB_EXOTIC } from '../../src/data/questions-exotic.js';

test.setTimeout(90_000);

const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const KEY = new Map(QB_EXOTIC.filter((q) => q.topic === 'bird-infect' && (q.year ?? 4) === 4).map((q) => [norm(q.q), norm(q.options[q.answer])]));
const DAY = 24 * 60 * 60 * 1000;

async function setup(context, { streak = null } = {}) {
  await context.addInitScript(({ seed }) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-seen-landing', '1');
    if (seed) {
      const d = new Date(); d.setHours(0, 0, 0, 0);
      localStorage.setItem('vmx-streak', JSON.stringify({ streak: seed.streak, lastDate: d.getTime() - seed.daysAgo * 86400000, freezeUsedAt: null }));
    }
  }, { seed: streak });
  await context.addInitScript(() => {
    window.__vibrations = [];
    window.__app = [];
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value(p) { window.__vibrations.push(p); return true; } });
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)'
      ? { matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } }
      : real(q));
    // The Android app's bridge (src/lib/native-app.js there), recorded.
    window.VetMockApp = {
      studyDay: (info) => window.__app.push(['studyDay', info]),
      happyMoment: (kind) => window.__app.push(['happyMoment', kind]),
    };
  });
}

async function openPractice(page, count = 5) {
  await page.goto('/app/study');
  await page.locator('[data-subject="exotic"]').click();
  await page.locator('.vmx-topic-main', { hasText: 'โรคติดเชื้อในนก' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*การฝึก/ })).toBeVisible();
  await openAdjust(page);
  const toggle = page.getByRole('switch', { name: /เฉลยทันที/ });
  if ((await toggle.getAttribute('aria-checked')) !== 'true') await toggle.click();
  await (await setPracticeCount(page, count)).click();
  await expect(page.locator('.vmx-option').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#main')).toBeFocused();
}

/** Plays a set: 'r' right, 'w' wrong, 's' skipped, one letter per question. */
async function play(page, plan) {
  const pill = (n) => page.getByRole('button', { name: `ข้อ ${n} จาก ${plan.length}, เปิดแผนผังข้อสอบ` });
  for (let i = 0; i < plan.length; i++) {
    if (plan[i] !== 's') {
      const stem = norm(await page.locator('.vmx-qtext').innerText());
      const right = KEY.get(stem);
      expect(right, `bank answer for: ${stem}`).toBeTruthy();
      const options = page.locator('.vmx-option');
      let picked = false;
      for (let k = 0; k < await options.count() && !picked; k++) {
        const text = norm(await options.nth(k).locator('.vmx-option-text').innerText());
        if ((text === right) === (plan[i] === 'r')) { await options.nth(k).click(); picked = true; }
      }
      expect(picked).toBe(true);
      await expect(page.locator('.vmx-instant-feedback')).toBeVisible();
    }
    if (i === plan.length - 1) return;
    // The session leaves out a second move within 120 ms, and a skipped question moves at once.
    await expect(async () => {
      if (!(await pill(i + 2).isVisible())) await page.getByRole('button', { name: 'ข้อถัดไป', exact: true }).click();
      await expect(pill(i + 2)).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 10_000 });
  }
}

const results = (page) => expect(page.getByRole('region', { name: 'ผลชุดนี้' })).toBeVisible({ timeout: 15_000 });
// The one filled button (5.282.0): pinned under the thumb on a phone.
const filled = (page) => page.locator('.vmx-res-primary');

test('an incomplete fill-in opens the submit warning in instant-feedback practice', async ({ page, context }) => {
  await setup(context);
  await page.addInitScript(() => {
    const now = Date.now();
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null,
      questions: [{
        id: 6401, subject: 'vca', type: 'fill', q: 'เติมคำตอบ ____ และ ____',
        blanks: ['หนึ่ง', 'สอง'],
      }],
      answers: { 6401: ['หนึ่ง', ''] },
      currentIdx: 0,
      useTimer: false,
      instantFeedback: true,
      examStartTime: now,
      savedAt: now,
      mode: 'quick',
      selectedYear: 4,
    }));
  });
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await page.getByRole('button', { name: /^(ส่งข้อสอบ|ดูผลลัพธ์)$/ }).click();
  await expect(page.getByRole('heading', { name: 'ส่งข้อสอบ?' })).toBeVisible({ timeout: 3_000 });
  await expect(page.getByText('มี 1 ข้อที่ยังเติมไม่ครบทุกช่อง')).toBeVisible();
});

test('a perfect first set of the day: no submit check, the count starts, Mochi celebrates', async ({ page, context }) => {
  await setup(context);
  await openPractice(page);
  await play(page, 'rrrrr');
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'ส่งข้อสอบ?' })).toHaveCount(0);
  await results(page);

  const card = page.locator('.vmx-streak-moment');
  await expect(card).toContainText('เริ่มนับวันต่อเนื่องแล้ว');
  await expect(card).toHaveClass(/is-first/);
  const mochi = page.locator('.vmx-result-mochi');
  await expect(mochi.locator('[data-mochi-slot=result]')).toHaveAttribute('data-mochi-pose', 'celebrate');
  await expect(mochi).toHaveAttribute('data-mochi-live', 'still', { timeout: 8_000 });

  const app = await page.evaluate(() => window.__app);
  expect(app.find(([name]) => name === 'happyMoment')).toEqual(['happyMoment', 'perfect-set']);
  const day = app.find(([name]) => name === 'studyDay')?.[1];
  expect(day).toMatchObject({ streak: 1, answeredToday: 5 });
  expect(day.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  // Five verdict ticks (the 3rd and 5th mark a run), then the result's one.
  const vib = await page.evaluate(() => window.__vibrations);
  expect(vib).toHaveLength(6);
  expect(vib.at(-1)).toEqual([14, 60, 14, 60, 28]);

  // Back from the answers: the same card, without its entrance.
  await page.getByRole('button', { name: 'ดูเฉลย', exact: true }).click();
  await page.goBack();
  await results(page);
  await expect(page.locator('.vmx-streak-moment')).not.toHaveClass(/is-first/);
  await expect(page.locator('.vmx-res-card')).not.toHaveClass(/is-paced/);
});

test('a seventh day says so; a second set the same day shows no card', async ({ page, context }) => {
  await setup(context, { streak: { streak: 6, daysAgo: 1 } });
  await openPractice(page);
  await play(page, 'rrrrw');
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await results(page);
  await expect(page.locator('.vmx-streak-moment')).toContainText('ครบ 7 วันติดต่อกัน');
  // Polled: the call follows the card's own paint, and a WebKit run under load read the list before it came.
  await expect.poll(() => page.evaluate(() => window.__app.filter(([n]) => n === 'happyMoment'))).toEqual([['happyMoment', 'streak-milestone']]);

  await page.getByRole('button', { name: 'หน้าแรก', exact: true }).click();
  await openPractice(page);
  await play(page, 'rrrrr');
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await results(page);
  await expect(page.locator('.vmx-streak-moment')).toHaveCount(0);
});

test('misses come first, and the buddy and the ladder say one thing', async ({ page, context }) => {
  await setup(context);
  await openPractice(page);
  await play(page, 'rrrww'); // 60%: the practice mark, under the 80% to climb
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await results(page);
  // 5.282.0: the score is said once, in the card; the misses are the one filled button, and the rung
  // waits as the next step (the ladder's "ได้ 60% ..." sentence went).
  const card = page.getByRole('region', { name: 'ผลชุดนี้' });
  await expect(card).toContainText('ถึงเกณฑ์ซ้อมแล้ว');
  await expect(card).toContainText('ถูก 3 จาก 5 ข้อ');
  await expect(page.getByText(/ได้ 60%/)).toHaveCount(0);
  await expect(page.getByText('ทำได้ดีมาก! ถึงเกณฑ์ซ้อมแล้ว', { exact: false })).toHaveCount(0);
  await expect(filled(page)).toHaveCount(1);
  await expect(filled(page)).toContainText('แก้ข้อที่ผิด 2 ข้อ');
  await expect(page.locator('.vmx-res-next')).toContainText('ทำขั้น 1 อีกชุด');
  // Under the thumb: the filled button's bottom is inside the window, near its edge.
  const box = await filled(page).boundingBox();
  const fold = await page.evaluate(() => window.innerHeight);
  expect(box.y + box.height).toBeLessThanOrEqual(fold);
});

test('a climb the set earned waits under the misses', async ({ page, context }) => {
  await setup(context);
  await openPractice(page);
  await play(page, 'rrrrw'); // 80%: climbs from rung 1
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await results(page);
  // The redo is the one filled button; the climb is the next-step row, one tap away.
  await expect(filled(page)).toContainText('แก้ข้อที่ผิด 1 ข้อ');
  await expect(page.locator('.vmx-res-next')).toContainText(/ขั้นต่อไป ใช้ความรู้/);
  await page.locator('.vmx-res-next').click();
  await expect(page.locator('.vmx-option').first()).toBeVisible({ timeout: 30_000 });
});

test('a blank question keeps the submit check, and the result offers it again', async ({ page, context }) => {
  await setup(context);
  await openPractice(page);
  await play(page, 'rrrws');
  await page.getByRole('button', { name: 'ส่งข้อสอบ', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'ส่งข้อสอบ?' });
  await expect(dialog).toContainText('ยังไม่ได้ตอบอีก 1 ข้อ');
  await dialog.getByRole('button', { name: 'ส่งข้อสอบ', exact: true }).click();
  await results(page);
  await expect(filled(page)).toContainText('ผิด 1 ข้อ ยังไม่ได้ตอบ 1 ข้อ');
});

test('reduced motion: the result is simply there', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setup(context);
  await openPractice(page);
  await play(page, 'rrrrr');
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await results(page);
  expect(await page.locator('.vmx-res-card').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  expect(await page.locator('.vmx-streak-moment-flame').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  await expect(page.locator('.vmx-result-mochi')).toHaveAttribute('data-mochi-live', 'still');
});

// One share entry (5.282.0): ส่งให้เพื่อน opens one sheet with the set as the friend gets it and a
// short /s/ link that carries the question ids and no score.
test('one share entry opens one sheet with a short link and no score', async ({ page, context }) => {
  await setup(context);
  await openPractice(page);
  await play(page, 'rrrww');
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await results(page);
  for (const old of ['ท้าเพื่อนทำชุดนี้', 'ส่งเข้ากลุ่ม', 'สร้างรูปคะแนน', 'ชวนเพื่อน']) {
    await expect(page.getByText(old)).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'ส่งให้เพื่อน' }).click();
  const sheet = page.getByRole('dialog', { name: 'ส่งให้เพื่อน' });
  await expect(sheet).toContainText('ไม่มีคะแนนของคุณ');
  await expect(sheet.getByTestId('shared-set-card')).toContainText('5 ข้อ');
  const link = await sheet.getByTestId('share-link').innerText();
  expect(link).toMatch(/\/s\/[A-Za-z0-9_-]+$/);
  expect(link.length).toBeLessThan(80);
  const line = await sheet.getByRole('link', { name: 'ส่งใน LINE' }).getAttribute('href');
  const text = decodeURIComponent(line.split('text=')[1]);
  expect(text).toContain(link);
  expect(text).not.toMatch(/3\/5|60%|sc=/);
  // Below 70% the score picture is not offered.
  await expect(sheet.getByRole('button', { name: 'สตอรี่' })).toHaveCount(0);
  await sheet.getByRole('button', { name: 'ปิด', exact: true }).click();
  await expect(sheet).toHaveCount(0);
});

test('the map says how each question went, and a cell opens the answers at that question', async ({ page, context }) => {
  await setup(context);
  await openPractice(page, 10);
  await play(page, 'rrwrrwrsrw');
  // One was left blank, so the set asks before it is handed in.
  await page.getByRole('button', { name: /^(ส่งข้อสอบ|ดูผลลัพธ์)$/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^ส่ง/ }).click();
  await results(page);

  const cells = page.locator('.vmx-res-map').getByRole('button');
  await expect(cells).toHaveCount(10);
  const words = { r: 'ถูก', w: 'ผิด', s: 'ข้าม' };
  expect(await cells.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))).toEqual([...'rrwrrwrsrw'].map((c, i) => `ข้อ ${i + 1} ${words[c]} เปิดเฉลย`));
  for (const box of await cells.evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height]; }))) {
    expect(Math.min(...box)).toBeGreaterThanOrEqual(44);
  }
  // Ten questions are two rows of five, none left over on a row of its own.
  const rows = await cells.evaluateAll((all) => { const tops = all.map((b) => Math.round(b.getBoundingClientRect().top)); return [...new Set(tops)].map((top) => tops.filter((t) => t === top).length); });
  expect(rows).toEqual([5, 5]);

  // The ninth was right: the answers open on every question, at that one, with its answer unfolded.
  await cells.nth(8).click();
  const ninth = page.locator('.vmx-review-item').nth(8);
  await expect(ninth).toContainText('ข้อ 9');
  await expect.poll(() => ninth.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeLessThan(140);
  expect(await ninth.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
  await expect(page.getByRole('button', { name: /ทั้งหมด/ })).toHaveAttribute('aria-pressed', 'true');

  // The ordinary way in still opens on the misses.
  await page.goBack();
  await results(page);
  await page.getByRole('button', { name: 'ดูเฉลย', exact: true }).click();
  await expect(page.getByRole('button', { name: /ผิด/ }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.vmx-review-item')).toHaveCount(3);
});

test('on a wide screen what was missed stands beside the score, with what is right, and opens its answer', async ({ page, context }) => {
  await setup(context);
  await page.setViewportSize({ width: 1133, height: 687 });
  await openPractice(page, 10);
  await play(page, 'rwrrwrrrrr');
  await page.getByRole('button', { name: 'ดูผลลัพธ์' }).click();
  await results(page);

  const missed = page.getByRole('region', { name: 'ข้อที่พลาด' });
  const rows = missed.getByRole('listitem');
  await expect(rows).toHaveCount(2);
  expect(await missed.locator('.vmx-miss-n').allInnerTexts()).toEqual(['2', '5']);
  for (const row of await rows.all()) {
    // A stem or an answer too long for its line ends in "…"; what stands before it is the bank's own.
    const [asked, right, yours] = await Promise.all(['.vmx-miss-asked', '.vmx-miss-right > :last-child', '.vmx-miss-yours > :last-child'].map(async (part) => norm(await row.locator(part).innerText()).replace(/…$/, '')));
    const key = [...KEY].filter(([stem]) => stem.replace(/\*/g, '').startsWith(asked)).map(([, answer]) => answer.replace(/\*/g, ''));
    expect(key.some((answer) => answer.startsWith(right)), `${asked}: ${right}`).toBe(true);
    expect(yours).not.toBe(right);
  }

  // Both columns reach the edges of the page, and the first miss is read without a scroll.
  const box = (what) => what.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
  const [score, list, first] = [await box(page.getByRole('region', { name: 'ผลชุดนี้' })), await box(missed), await box(rows.first())];
  expect(score.left).toBeLessThan(48);
  expect(list.right).toBeGreaterThan(1133 - 48);
  expect(list.left).toBeGreaterThan(score.right);
  expect(first.bottom).toBeLessThan(687);

  await rows.nth(1).getByRole('button').click();
  const fifth = page.locator('.vmx-review-item').nth(4);
  await expect(fifth).toContainText('ข้อ 5');
  await expect.poll(() => fifth.evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeLessThan(140);
  await page.goBack();
  await expect(missed).toBeVisible();

  // Upright, the rungs of the ladder stand one under the other: beside each other their words broke in the middle.
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(missed).toBeVisible();
  const rungs = await page.locator('.vmx-ladder-step').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().left)));
  expect(new Set(rungs).size).toBe(1);
  // A phone keeps its short page: the answers are one tap away.
  await page.setViewportSize({ width: 480, height: 960 });
  await expect(missed).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ดูเฉลย', exact: true })).toBeVisible();
});

test('Back from an answer finds the page of the result as it was left: what was unfolded is still open', async ({ page, context }) => {
  await setup(context);
  await page.setViewportSize({ width: 1133, height: 687 });
  // Four questions from each of six topics, every one answered wrong but the last, which is on the screen.
  const byTopic = new Map();
  for (const q of QB_EXOTIC.filter((one) => (one.year ?? 4) === 4 && (one.type || 'mcq') === 'mcq')) byTopic.set(q.topic, [...(byTopic.get(q.topic) || []), q]);
  const questions = [...byTopic.values()].filter((all) => all.length >= 4).slice(0, 6).flatMap((all) => all.slice(0, 4));
  expect(questions).toHaveLength(24);
  const answers = Object.fromEntries(questions.slice(0, 23).map((q) => [q.id, (q.answer + 1) % q.options.length]));
  await context.addInitScript((exam) => {
    if (sessionStorage.getItem('__exam')) return;
    sessionStorage.setItem('__exam', '1');
    const now = Date.now();
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({ ownerId: null, ...exam, currentIdx: 23, useTimer: false, timePerQ: 60, mode: 'practice', submitted: false, selectedYear: 4, savedAt: now, examStartTime: now - 58_000 }));
  }, { questions, answers });
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await page.locator('.vmx-option').first().click();
  await page.getByRole('button', { name: 'ดูผลลัพธ์' }).click();
  await results(page);

  const parts = [['.vmx-res-map li', '.vmx-res-map .is-more', 24], ['.vmx-res-topics li', '.vmx-res-topics .vmx-res-more', 6], ['.vmx-miss li', '.vmx-miss .vmx-res-more', null]];
  for (const [rows, more, size] of parts) {
    const few = await page.locator(rows).count();
    await page.locator(more).click();
    await expect(page.locator(more)).toHaveCount(0);
    const all = await page.locator(rows).count();
    expect(all).toBeGreaterThan(few);
    if (size) expect(all).toBe(size);
  }
  const missed = await page.locator('.vmx-miss li').count();
  await page.locator('.vmx-miss li').last().getByRole('button').click();
  await expect(page.locator('.vmx-review-item').first()).toBeVisible();
  await page.goBack();
  await expect(page.locator('.vmx-miss li')).toHaveCount(missed);
  await expect(page.locator('.vmx-res-map li')).toHaveCount(24);
  await expect(page.locator('.vmx-res-topics li')).toHaveCount(6);
});
