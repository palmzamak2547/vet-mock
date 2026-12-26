import { test, expect } from './fixtures.js';

// The exam header has four pieces and only three of them are always there:
// the exit button, the position, the clock, and the running score. Under
// `justify-content: space-between` they landed at 0, a third, two thirds and
// the right edge, so the clock sat two thirds across with nothing to balance
// it — Palm's "นาฬิกาอยู่ผิดตำแหน่งไหมครับ มันควรสมดุลซ้ายขวา".
//
// It is now three grid columns: the exit on the left, the position centred,
// and the clock beside the score on the right. This checks the geometry the
// student actually sees, at the widths they use.

test.setTimeout(90_000);

async function startAnyExam(page, context, width) {
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem('vmx-selected-year', '5');
      window.localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    } catch {}
  });
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/app');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20000 });
  await page.locator('.vmx-subject-card', { hasText: 'One Health' }).first().click();
  await page.getByRole('button', { name: /ฝึกข้อสอบ Transdisciplinary collaboration/ }).first().click();
  await page.getByRole('button', { name: /เริ่มฝึก/ }).click();
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible({ timeout: 20000 });
}

for (const width of [1280, 834, 390]) {
  test(`the clock sits with the score on the right at ${width}px`, async ({ page, context }) => {
    await startAnyExam(page, context, width);

    const geo = await page.evaluate(() => {
      const row = document.querySelector('.vmx-exam-top');
      const left = document.querySelector('.vmx-exam-top-left');
      const right = document.querySelector('.vmx-exam-top-right');
      const centre = document.querySelector('.vmx-progress');
      const box = (el) => (el ? el.getBoundingClientRect() : null);
      const r = box(row);
      const c = box(centre);
      return {
        rowLeft: r.left,
        rowRight: r.right,
        rowWidth: r.width,
        centreMid: c ? c.left + c.width / 2 : null,
        rowMid: r.left + r.width / 2,
        leftBox: box(left),
        rightBox: box(right),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });

    // The position is centred on the row, not pushed to one side.
    expect(Math.abs(geo.centreMid - geo.rowMid)).toBeLessThan(geo.rowWidth * 0.08);

    // The clock group is anchored to the right edge, not floating mid-row.
    if (geo.rightBox) {
      expect(geo.rowRight - geo.rightBox.right).toBeLessThan(2);
      expect(geo.rightBox.left).toBeGreaterThan(geo.rowMid);
    }

    // The exit button stays on the left edge.
    if (geo.leftBox && geo.leftBox.width > 0) {
      expect(geo.leftBox.left - geo.rowLeft).toBeLessThan(2);
    }

    // And none of this pushes the page sideways on a phone.
    expect(geo.overflow).toBe(false);
  });
}

// Palm, 24 Dec 2026, with two pictures of a timed set: the clock had dropped to a row of its own, and stood in
// another place on the next question. Until 5.349.0 the header also held ไทย/EN and, on a written question, a chip;
// a phone's row had no space for the clock beside them, and the chip and the empty score moved it about.
const QUESTIONS = [
  { id: 6101, subject: 'one-health', type: 'mcq', q: 'ข้อปรนัยข้อแรกของชุด', options: ['ก', 'ข', 'ค', 'ง'], answer: 1, explain: 'คำอธิบาย' },
  { id: 6102, subject: 'one-health', type: 'short', q: 'ข้อตอบสั้นข้อที่สองของชุด', model_answer: 'แนวคำตอบ', keywords: ['แนว'], explain: 'คำอธิบาย' },
  { id: 6103, subject: 'one-health', type: 'essay', q: 'ข้อเขียนข้อที่สามของชุด', model_answer: 'แนวคำตอบ', target_words: 150, soft_max_words: 170, hard_max_words: 200, rubric: [], explain: 'คำอธิบาย' },
  { id: 6104, subject: 'one-health', type: 'tf', q: 'ข้อถูกผิดข้อที่สี่ของชุด', answer: true, explain: 'คำอธิบาย' },
];

async function resumeTimed(page, context, { width, mode, timed = true, questions = QUESTIONS, answers = {}, currentIdx = 0, left = 900_000 }) {
  await context.addInitScript(({ questions, mode, timed, answers, currentIdx, left }) => {
    if (sessionStorage.getItem('header-fixture')) return;
    sessionStorage.setItem('header-fixture', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    const now = Date.now();
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, questions, answers, currentIdx, useTimer: timed, timePerQ: 180,
      questionDeadline: now + left, examStartTime: now - 1000, savedAt: now, mode, clock: 'session',
      selectedYear: 5, selectedPhase: '1-mid',
    }));
  }, { questions, mode, timed, answers, currentIdx, left });
  await page.setViewportSize({ width, height: 800 });
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-question-card')).toBeVisible();
}

const header = (page) => page.evaluate(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
  const parts = ['.vmx-exam-top-left button', '.vmx-exam-top .vmx-progress', '.vmx-exam-top .vmx-live-score', '.vmx-exam-top .vmx-timer']
    .map((sel) => document.querySelector(sel)).filter(Boolean).map(box);
  return { row: box(document.querySelector('.vmx-exam-top')), parts, clock: box(document.querySelector('.vmx-exam-top .vmx-timer')), wide: document.documentElement.scrollWidth - innerWidth };
});

// 'quick' shows the answers, so the running score stands beside the clock; 'exam' has the clock alone.
for (const [width, mode] of [[320, 'quick'], [360, 'exam'], [390, 'quick'], [390, 'exam'], [480, 'exam'], [1280, 'quick']]) {
  test(`the clock keeps one place in one row on every kind of question (${mode}, ${width}px)`, async ({ page, context }) => {
    await resumeTimed(page, context, { width, mode });
    const seen = [];
    for (let i = 0; i < QUESTIONS.length; i += 1) {
      await expect(page.locator('.vmx-exam-top .vmx-progress strong')).toHaveText(String(i + 1));
      const now = await header(page);
      expect(now.row.b - now.row.t, 'one row').toBe(44);
      expect(now.row.r - now.clock.r, 'the clock ends where the row ends').toBe(0);
      expect(now.wide).toBeLessThanOrEqual(0);
      for (const [a, one] of now.parts.entries()) for (const two of now.parts.slice(a + 1)) {
        expect(one.r <= two.l, `${JSON.stringify(one)} runs over ${JSON.stringify(two)}`).toBe(true);
      }
      seen.push(JSON.stringify(now.parts));
      if (i === QUESTIONS.length - 1) break;
      await page.waitForTimeout(300); // two moves within 120 ms are taken for one press
      await page.locator('.vmx-exam-next').click();
      const skip = page.getByRole('button', { name: 'ข้ามไปข้อถัดไป' });
      if (['short', 'essay'].includes(QUESTIONS[i].type)) await skip.click();
    }
    expect(new Set(seen).size, `the header moved: ${seen.join(' / ')}`).toBe(1);
  });
}

// A long set: three digits in the position and in the score, and hours on the clock.
for (const width of [320, 360, 390, 480]) {
  test(`a set of 120 questions, all answered, with hours left, still has its header on one row at ${width}px`, async ({ page, context }) => {
    const questions = Array.from({ length: 120 }, (_, i) => ({ ...QUESTIONS[0], id: 6200 + i, q: `ข้อที่ ${i + 1} ของชุดยาว` }));
    const answers = Object.fromEntries(questions.map((q) => [q.id, 1]));
    await resumeTimed(page, context, { width, mode: 'quick', questions, answers, currentIdx: 119, left: 5 * 3600_000 });
    await expect(page.locator('.vmx-exam-top .vmx-live-score')).toContainText('120');
    const now = await header(page);
    expect(now.row.b - now.row.t, 'one row').toBe(44);
    expect(now.row.r - now.clock.r, 'the clock ends where the row ends').toBe(0);
    expect(now.wide).toBeLessThanOrEqual(0);
    for (const [i, one] of now.parts.entries()) for (const two of now.parts.slice(i + 1)) expect(one.r, JSON.stringify(now.parts)).toBeLessThanOrEqual(two.l);
  });
}

// The language of the question stands on the card: one switch with both words in sight, at every width.
for (const width of [320, 360, 390, 480]) {
  test(`the language of the question is a 44 px target on its card at ${width}px, both ways`, async ({ page, context }) => {
    await startAnyExam(page, context, width);
    const button = page.locator('.vmx-question-card').getByRole('switch', { name: /ภาษาอังกฤษ|English/ });
    await expect(button).toBeVisible();
    await expect(button).toHaveText('ไทยEN');
    // A tap lands on it. Polled: while the screen's view transition runs, its overlay owns every point.
    await expect.poll(() => button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return hit === el || el.contains(hit);
    })).toBe(true);
    const look = () => page.evaluate(() => {
      const box = (el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
      return { lang: box(document.querySelector('.vmx-lang-switch')), tools: [...document.querySelectorAll('.vmx-q-toolbar > *')].map(box), overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
    });
    const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    const thai = await look();
    expect(thai.lang.r - thai.lang.l).toBeGreaterThanOrEqual(76);
    expect(thai.lang.b - thai.lang.t).toBeGreaterThanOrEqual(44);
    for (const tool of thai.tools) expect(apart(thai.lang, tool)).toBe(true);
    expect(thai.overflow).toBe(false);
    await button.click();
    await expect(button).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await look(), 'nothing in the row moves with the language').toEqual(thai);
    await button.click();
    await expect(button).not.toBeChecked();
    expect(await look()).toEqual(thai);
  });
}

// The lines of a question: every heading of the new design had a line height of 1.2 since 5.337.0, over the 1.55 the
// question asks for, and the marks over a Thai line ran into the letters under the line above.
test('a question of two lines leaves room for the marks between them', async ({ page, context }) => {
  await startAnyExam(page, context, 390);
  const ratio = await page.locator('.vmx-qtext').first().evaluate((el) => { const s = getComputedStyle(el); return parseFloat(s.lineHeight) / parseFloat(s.fontSize); });
  expect(ratio).toBeGreaterThanOrEqual(1.5);
});
