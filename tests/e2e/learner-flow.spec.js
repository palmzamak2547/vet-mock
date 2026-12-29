// The practice and exam flows as a student meets them (hunt of 11 Nov 2026):
// a fill-in item's key in practice and not in a timed paper, one move per
// double tap, one exit dialog for the X and for Back, a card usable at
// 188 CSS px, a results page whose first screen holds the score and the next
// step, and an exam clock the device's time cannot stretch. Sets are seeded
// as parked sets and resumed, so each test starts on a known question.
import { test, expect } from './fixtures.js';
import { QUESTIONS_MID86_AQUATIC_CLINIC as AQ } from '../../src/data/questions-mid86-aquatic-clinic.js';

const FILL = AQ.find((q) => q.id === 202455);
const MATCH = AQ.find((q) => q.id === 202471);
const MCQ = AQ.filter((q) => (q.type ?? 'mcq') === 'mcq' && Array.isArray(q.options)).slice(0, 4);
const LONG5 = AQ.filter((q) => (q.type ?? 'mcq') === 'mcq' && Array.isArray(q.options)).slice(0, 5);

async function resume(page, context, { questions, mode = 'quick', timed = false, answers = {}, currentIdx = 0, deadlineIn = 600_000 }) {
  await context.addInitScript(({ questions, mode, timed, answers, currentIdx, deadlineIn }) => {
    if (sessionStorage.getItem('__learner-seed')) return;
    sessionStorage.setItem('__learner-seed', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    const now = Date.now();
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, questions, answers, currentIdx, useTimer: timed, timePerQ: 60, mode, submitted: false,
      selectedYear: 5, savedAt: now, examStartTime: now - 58_000,
      ...(timed ? { questionDeadline: now + deadlineIn, clock: 'session' } : {}),
    }));
  }, { questions, mode, timed, answers, currentIdx, deadlineIn });
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-question-card')).toBeVisible();
}
const position = (page) => page.locator('.vmx-progress').innerText().then((t) => Number(t.match(/(\d+)\s*\//)?.[1]));
// A deliberate move, as a student makes one: outside the double tap guard's window after the last
// move (120 ms, held until a frame is painted), and done once the position has changed.
async function move(page, dir) {
  await page.waitForTimeout(400);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const from = await position(page);
  await page.locator(dir === 'next' ? '.vmx-exam-next' : '.vmx-exam-prev').click();
  await expect.poll(() => position(page)).toBe(from + (dir === 'next' ? 1 : -1));
}

async function openResults(page, context, width) {
  await page.setViewportSize({ width, height: 812 });
  const qs = MCQ.slice(0, 3);
  const answers = Object.fromEntries(qs.map((q, i) => [q.id, i === 0 ? q.answer : (q.answer + 1) % q.options.length]));
  await resume(page, context, { questions: qs, mode: 'quick', answers, currentIdx: 2 });
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await expect(page.getByRole('region', { name: 'ผลชุดนี้' })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
}

// item 1
test('a fill-in item shows its key in practice once checked, and nothing in a timed paper', async ({ page, context }) => {
  await resume(page, context, { questions: [FILL, ...MCQ.slice(0, 1)] });
  const inputs = page.locator('.vmx-fill-input');
  const check = page.getByRole('button', { name: 'ตรวจคำตอบ', exact: true });
  const n = await inputs.count();
  const panel = page.locator('.vmx-instant-feedback');
  const count = page.locator('.vmx-fill-count');
  // With a blank still empty the button is not dead: it names the count and a press goes to the first empty blank.
  await expect(count).toHaveText(`เติมแล้ว 0 จาก ${n} ช่อง`);
  await expect(check).toHaveAttribute('aria-describedby', await count.getAttribute('id'));
  await check.click();
  await expect(inputs.first()).toBeFocused();
  await expect(panel).toHaveCount(0);
  // Each gap of the stem is a numbered place that takes the typed words; Enter goes to the next empty blank.
  await page.keyboard.type('ผิด');
  await expect(page.locator('.vmx-fill-gap').first()).toContainText('ผิด');
  await page.keyboard.press('Enter');
  await expect(inputs.nth(1)).toBeFocused();
  for (let i = 1; i < n; i++) await inputs.nth(i).fill(String(FILL.blanks[i]));
  await expect(count).toHaveText(`เติมแล้ว ${n} จาก ${n} ช่อง`);
  // Nothing narrows when the marks land.
  const width = await inputs.first().evaluate((el) => el.offsetWidth);
  await inputs.nth(n - 1).press('Enter');
  await expect(panel).toContainText(`ถูก ${n - 1} จาก ${n} ช่อง`);
  expect(await inputs.first().evaluate((el) => el.offsetWidth)).toBe(width);
  await expect(page.locator('.vmx-fill-mark.is-no')).toHaveCount(1);
  await expect(page.locator('.vmx-fill-mark.is-no')).toHaveText('✗ ผิด');
  await expect(page.locator('.vmx-fill-mark.is-ok')).toHaveCount(n - 1);
  // The verdict takes focus: the button that opened it is gone.
  await expect(panel.locator('.v')).toBeFocused();
  // The key stands under the blank that missed it, and that blank points at it.
  const keyLine = page.locator('.vmx-fill-keyline');
  await expect(keyLine).toHaveCount(1);
  await expect(keyLine).toContainText(`เฉลย: ${FILL.blanks[0]}`);
  await expect(inputs.first()).toHaveAttribute('aria-invalid', 'true');
  await expect(inputs.first()).toHaveAttribute('aria-describedby', await keyLine.getAttribute('id'));
  await expect(panel).toContainText('เหตุผล');
  await expect(inputs.first()).toHaveJSProperty('readOnly', true);
  await expect(page.getByText('ดูเต็มหลังเฉลย')).toHaveCount(0);
});

// item 1
test('a timed paper offers no check on a fill-in item and shows no key', async ({ page, context }) => {
  await resume(page, context, { questions: [FILL, ...MCQ.slice(0, 1)], mode: 'exam', timed: true });
  const inputs = page.locator('.vmx-fill-input');
  const n = await inputs.count();
  await inputs.first().fill(String(FILL.blanks[0]));
  await expect(page.locator('.vmx-fill-count')).toHaveText(`เติมแล้ว 1 จาก ${n} ช่อง`);
  // One blank of several is not an answered question on the exam map.
  await page.getByRole('button', { name: /เปิดแผนผังข้อสอบ/ }).click();
  await expect(page.locator('.vmx-nav-grid button').first()).toHaveAttribute('data-state', 'part');
  await page.getByRole('button', { name: 'ปิด', exact: true }).click();
  for (let i = 0; i < n; i++) await inputs.nth(i).fill(String(FILL.blanks[i]));
  // Enter on the last blank only puts the keyboard away.
  await inputs.nth(n - 1).press('Enter');
  await expect(inputs.nth(n - 1)).not.toBeFocused();
  await expect(page.getByRole('button', { name: 'ตรวจคำตอบ' })).toHaveCount(0);
  await expect(page.locator('.vmx-fill-mark')).toHaveCount(0);
  await expect(page.locator('.vmx-instant-feedback')).toHaveCount(0);
  await page.getByRole('button', { name: /เปิดแผนผังข้อสอบ/ }).click();
  await expect(page.locator('.vmx-nav-grid button').first()).toHaveAttribute('data-state', 'answered');
  await page.getByRole('button', { name: 'ปิด', exact: true }).click();
  await expect(inputs.first()).toHaveJSProperty('readOnly', false);
});

// True or false with a written correction. The bank holds no item of this type yet, so the
// set is two fixtures: a parked set keeps a question the bank does not have exactly as parked.
const TFC_FALSE = { id: 990001, subject: FILL.subject, topic: FILL.topic, year: 5, type: 'tfc', q: 'ข้อความทดสอบ ค่าที่เหมาะคือ 150', answer: false, explain: 'ค่าที่เหมาะคือ 250',
  fix: { wrong: '150', right: '250', sentence: 'ข้อความทดสอบ ค่าที่เหมาะคือ 250' } };
const TFC_TRUE = { id: 990002, subject: FILL.subject, topic: FILL.topic, year: 5, type: 'tfc', q: 'ข้อความทดสอบที่ถูกอยู่แล้ว', answer: true, explain: 'ถูกตามที่เขียน' };
const tfcBtn = (page, word) => page.locator('.vmx-tfc-btn', { hasText: word }).first();

test('a true-false item with a written correction waits for the check, then marks the verdict and the correction apart', async ({ page, context }) => {
  // A long walk through both timings on two cards: about 16 s on WebKit, so the default 30 s is too close.
  test.setTimeout(60_000);
  await resume(page, context, { questions: [TFC_FALSE, TFC_TRUE] });
  const field = page.locator('.vmx-tfc-field input');
  const panel = page.locator('.vmx-instant-feedback');
  // Any sign of the verdict: a mark, a coloured button, a coloured field.
  const verdict = page.locator('.vmx-tfc-mark, .vmx-fill-mark, .reveal-correct, .reveal-wrong, .vmx-tfc-field.is-ok, .vmx-tfc-field.is-no, .vmx-tfc-field .is-void');
  await expect(page.locator('.vmx-tfc-hint')).toHaveText('ถ้าผิด ต้องเขียนแก้ให้ถูก');
  await expect(field).toHaveCount(0);
  // The tap alone reveals nothing: the correction comes first.
  await tfcBtn(page, 'ผิด').click();
  await expect(tfcBtn(page, 'ผิด')).toHaveAttribute('aria-pressed', 'true');
  await expect(field).toHaveAttribute('placeholder', 'คำหรือตัวเลขที่ถูก');
  await expect(panel).toHaveCount(0);
  await expect(verdict).toHaveCount(0);
  // The check with nothing written goes to the field.
  await page.getByRole('button', { name: 'ตรวจคำตอบ', exact: true }).click();
  await expect(field).toBeFocused();
  await expect(panel).toHaveCount(0);
  await field.fill('2500');
  await expect(field).toHaveAttribute('maxlength', '200');
  // To ถูก, a correction typed and put away on the next item too, then back to ผิด here:
  // each item's correction comes back.
  await tfcBtn(page, 'ถูก').click();
  await expect(field).toHaveCount(0);
  await move(page, 'next');
  await tfcBtn(page, 'ผิด').click();
  await field.fill('อะไรสักอย่าง');
  await tfcBtn(page, 'ถูก').click();
  await move(page, 'prev');
  await tfcBtn(page, 'ผิด').click();
  await expect(field).toHaveValue('2500');
  // Nothing tells the verdict before the check: no mark or colour on a button or the field, no panel.
  await expect(verdict).toHaveCount(0);
  await expect(panel).toHaveCount(0);
  // The live tally waits for the check too, or it would say whether the text is right.
  await expect(page.locator('.vmx-live-score')).toHaveText('✓ 0/0');
  await field.press('Enter');
  await expect(panel.locator('.vmx-feedback-headline .v')).toHaveText('◐ ตัดสินถูก แต่คำที่แก้ยังไม่ตรง');
  await expect(page.locator('.vmx-live-score')).toHaveText('✓ 0/1');
  await expect(page.locator('.vmx-tfc-field .vmx-fill-mark')).toHaveText('✗ ผิด');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(panel.locator('.a')).toContainText('ผิด, แก้เป็น 250');
  // Checked is locked: the key just read cannot become the answer.
  await expect(field).toHaveJSProperty('readOnly', true);
  await tfcBtn(page, 'ถูก').click({ force: true });
  await expect(tfcBtn(page, 'ผิด')).toHaveAttribute('aria-pressed', 'true');
  // It stays checked and locked when the timing is switched on another card.
  const timing = (name) => page.locator('.vmx-reveal-toggle').getByRole('button', { name, exact: true });
  await move(page, 'next');
  await timing('เฉลยหลังส่งทั้งชุด').click();
  await expect(timing('เฉลยหลังส่งทั้งชุด')).toHaveAttribute('aria-pressed', 'true');
  // With the key after the whole set, an unchecked item offers no check, also with a correction
  // written, and Enter in it shows nothing.
  await expect(page.getByRole('button', { name: 'ตรวจคำตอบ', exact: true })).toHaveCount(0);
  await tfcBtn(page, 'ผิด').click();
  await expect(field).toHaveValue('อะไรสักอย่าง');
  await expect(page.getByRole('button', { name: 'ตรวจคำตอบ', exact: true })).toHaveCount(0);
  await field.press('Enter');
  await expect(panel).toHaveCount(0);
  await expect(verdict).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ตรวจคำตอบ', exact: true })).toHaveCount(0);
  await tfcBtn(page, 'ถูก').click();
  await expect(field).toHaveCount(0);
  await move(page, 'prev');
  await expect(panel).toBeVisible();
  await expect(field).toHaveJSProperty('readOnly', true);
  // A true statement marked ผิด, its own correction back from before.
  await move(page, 'next');
  await timing('เฉลยได้ทันที').click();
  await tfcBtn(page, 'ผิด').click();
  await expect(field).toHaveValue('อะไรสักอย่าง');
  await page.getByRole('button', { name: 'ตรวจคำตอบ', exact: true }).click();
  await expect(panel.locator('.vmx-feedback-headline .v')).toHaveText('✗ ข้อความนี้ถูกอยู่แล้ว');
});

test('a timed paper gives a true-false item with a correction no check and no mark, and scores it all or nothing', async ({ page, context }) => {
  await resume(page, context, { questions: [TFC_FALSE, TFC_TRUE], mode: 'exam', timed: true });
  const field = page.locator('.vmx-tfc-field input');
  await tfcBtn(page, 'ผิด').click();
  await expect(page.getByRole('button', { name: 'ตรวจคำตอบ' })).toHaveCount(0);
  // ผิด with nothing written is not an answered question on the map.
  await page.getByRole('button', { name: /เปิดแผนผังข้อสอบ/ }).click();
  await expect(page.locator('.vmx-nav-grid button').first()).toHaveAttribute('data-state', 'part');
  await page.getByRole('button', { name: 'ปิด', exact: true }).click();
  // Enter with nothing written keeps the keyboard on the correction still owed.
  await field.press('Enter');
  await expect(field).toBeFocused();
  await field.fill('250');
  await field.press('Enter');
  await expect(field).not.toBeFocused();
  await expect(page.locator('.vmx-instant-feedback')).toHaveCount(0);
  await expect(page.locator('.vmx-fill-mark, .vmx-tfc-mark')).toHaveCount(0);
  await page.getByRole('button', { name: /เปิดแผนผังข้อสอบ/ }).click();
  await expect(page.locator('.vmx-nav-grid button').first()).toHaveAttribute('data-state', 'answered');
  await page.getByRole('button', { name: 'ปิด', exact: true }).click();
  await page.locator('.vmx-exam-next').click();
  await tfcBtn(page, 'ผิด').click();
  await field.fill('อะไรสักอย่าง');
  await page.getByRole('button', { name: /ส่งข้อสอบ|ส่งคำตอบ|ดูผลลัพธ์/ }).first().click();
  const confirm = page.getByRole('dialog').getByRole('button', { name: /ส่ง/ });
  if (await confirm.count()) await confirm.first().click();
  await expect(page.getByRole('region', { name: 'ผลชุดนี้' })).toContainText('ถูก 1 จาก 2 ข้อ');
});

test('in a timed paper a tap on ถูก or ผิด is in storage a moment after the tap, as an option is', async ({ page, context }) => {
  await resume(page, context, { questions: [TFC_TRUE, TFC_FALSE], mode: 'exam', timed: true });
  await tfcBtn(page, 'ถูก').click();
  await page.locator('.vmx-exam-next').click();
  await expect.poll(() => position(page)).toBe(2);
  // At once: a typed answer waits half a second for the next keystroke, a tap must not.
  await tfcBtn(page, 'ผิด').click();
  const stored = await page.evaluate(() => new Promise((done) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      done(Object.keys(JSON.parse(localStorage.getItem('vmx-inflight-exam:guest') || '{}').answers || {}).length);
    }, 60)));
  }));
  expect(stored).toBe(2);
});

// item 2
const LONG = AQ.filter((q) => (q.type ?? 'mcq') === 'mcq' && Array.isArray(q.options)).slice(0, 16);
test('a double tap, a double key press, or next and the map at once, moves one question', async ({ page, context }) => {
  // Eleven moves, each given time to settle, after a resume: more than the default 30 s on a slow runner.
  test.setTimeout(120_000);
  await resume(page, context, { questions: LONG, mode: 'exam', timed: true });
  const steps = { dblNext: [], doubleKey: [], nextThenMap: [], dblPrev: [] };
  // Then two frames, as a runner's own click waits for before it clicks: the
  // question the move showed has painted, so its hold is released. A busy
  // WebKit can take longer than 400 ms to paint it.
  const settle = async () => {
    await page.waitForTimeout(400);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  // The counts are the evidence: recorded however the test ends.
  test.info().annotations.push({ type: 'steps', description: '' });
  const note = test.info().annotations[test.info().annotations.length - 1];
  const record = (k, v) => { steps[k].push(v); note.description = JSON.stringify(steps); };
  // A double input as the fault happened: the second lands the moment the move
  // is on the page, on the new question's own button or key handler, before
  // that question is painted. Only the move guard (useExamSession.js) can
  // refuse it. Both inputs run in one task: two inputs the runner sends one
  // after the other can land more than 120 ms apart on a busy machine, and the
  // guard rightly takes a second input that late as deliberate (MOVE_FLOOR_MS).
  // Two inputs with no move between them would reach the same old handler and
  // prove nothing, so the case fails if the move is not on the page first.
  const twice = async (target) => {
    const moved = await page.evaluate(async (target) => {
      const shown = () => document.querySelector('.vmx-progress').textContent;
      const input = () => {
        if (target === 'key') document.querySelector('.vmx-qtext').dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true, cancelable: true }));
        else document.querySelector(target).click();
      };
      const before = shown();
      input();
      for (let i = 0; i < 20 && shown() === before; i++) await Promise.resolve();
      const done = shown() !== before;
      input();
      return done;
    }, target);
    expect(moved, 'the first input moved before the second landed').toBe(true);
  };
  // A double tap on ข้อถัดไป.
  for (let k = 0; k < 4; k++) {
    const a = await position(page);
    await twice('.vmx-exam-next');
    await settle();
    record('dblNext', await position(page) - a);
  }
  // The next key pressed twice.
  for (let k = 0; k < 3; k++) {
    const a = await position(page);
    await twice('key');
    await settle();
    record('doubleKey', await position(page) - a);
  }
  // A tap on next, then at once a tap on a later cell of the open map (both in
  // one task: no pointer can reach the next button through the map's overlay).
  for (let k = 0; k < 2; k++) {
    const a = await position(page);
    await page.locator('.vmx-progress').click();
    await expect(page.locator('.vmx-nav-grid button').first()).toBeVisible();
    await page.evaluate((target) => {
      document.querySelector('.vmx-exam-next').click();
      document.querySelectorAll('.vmx-nav-grid button')[target].click();
    }, Math.min(a + 2, LONG.length - 1));
    await settle();
    if (await page.locator('.vmx-nav-grid').count()) await page.keyboard.press('Escape');
    record('nextThenMap', await position(page) - a);
  }
  // And back.
  for (let k = 0; k < 2; k++) {
    const a = await position(page);
    await twice('.vmx-exam-prev');
    await settle();
    record('dblPrev', await position(page) - a);
  }
  expect(steps).toEqual({ dblNext: [1, 1, 1, 1], doubleKey: [1, 1, 1], nextThenMap: [1, 1], dblPrev: [-1, -1] });
});

// item 8
test('in a timed paper an answer is in storage a moment after the tap, not up to seconds later', async ({ page, context }) => {
  await resume(page, context, { questions: MCQ, mode: 'exam', timed: true });
  await page.locator('.vmx-option').first().click();
  await page.locator('.vmx-exam-next').click();
  await expect.poll(() => position(page)).toBe(2);
  // Answer the second question at once: under the old throttle this waited
  // half a second, and a tab killed in that window (no pagehide) lost it.
  await page.locator('.vmx-option').nth(1).click();
  const stored = await page.evaluate(() => new Promise((done) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      done(Object.keys(JSON.parse(localStorage.getItem('vmx-inflight-exam:guest') || '{}').answers || {}).length);
    }, 60)));
  }));
  expect(stored).toBe(2);
});

// item 8
test('a timed paper hidden before any frame still has the answer in storage', async ({ page, context }) => {
  await resume(page, context, { questions: MCQ, mode: 'exam', timed: true });
  await page.waitForTimeout(400);
  // No frame from here on: the write that waits for the paint never runs.
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await page.locator('.vmx-option').nth(1).click();
  const stored = await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    return Object.keys(JSON.parse(localStorage.getItem('vmx-inflight-exam:guest') || '{}').answers || {}).length;
  });
  expect(stored).toBe(1);
});

// item 8
test('a timed paper whose record cannot be written says so', async ({ page, context }) => {
  await resume(page, context, { questions: MCQ, mode: 'exam', timed: true });
  await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).startsWith('vmx-inflight-exam')) throw new DOMException('full', 'QuotaExceededError');
      return real.call(this, k, v);
    };
  });
  await page.locator('.vmx-option').first().click();
  await expect(page.getByText(/บันทึกคำตอบลงเครื่องไม่ได้ \(พื้นที่อาจเต็ม\) อย่าปิดหน้านี้จนกว่าจะส่งชุด/)).toBeVisible();
  await expect(page.getByText(/บันทึกคำตอบลงเครื่องไม่ได้ \(พื้นที่อาจเต็ม\) อย่าปิดหน้านี้จนกว่าจะส่งชุด/)).toHaveCount(1);
});

// item 3
test('the X and the browser Back ask the same question, and it keeps the set', async ({ page, context }) => {
  await resume(page, context, { questions: MCQ, mode: 'exam', timed: true });
  await page.locator('.vmx-option').first().click();
  const dialog = page.getByRole('dialog');
  await page.locator('.vmx-exam-top-left button').first().click();
  await expect(dialog).toBeVisible();
  const fromX = (await dialog.innerText()).replace(/\s+/g, ' ').trim();
  await dialog.getByRole('button', { name: 'ทำต่อ', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  // The dialog's own step back has landed: goBack() aims at the entry before the last one that stood, and sent while
  // that step was on its way it asked for the same one, so no Back was heard.
  await expect.poll(() => page.evaluate(() => history.state?.vmxCaseSheet ?? null)).toBe(null);
  // Back asks as well, and Back again takes the question away and keeps the set.
  await page.goBack();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.vmx-option').first()).toBeVisible();
  await page.goBack();
  await expect(dialog).toBeVisible();
  const fromBack = (await dialog.innerText()).replace(/\s+/g, ' ').trim();
  expect(fromBack).toBe(fromX);
  expect(fromBack).toContain('6 ชั่วโมง');
  await dialog.getByRole('button', { name: 'เก็บไว้แล้วออก', exact: true }).click();
  await expect(page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ })).toBeVisible();
});

// The letters are dealt per sitting. A parked set taken up after a reload was dealt again: the option
// chosen at B stood at D, and a paper half marked on letters no longer matched its screen.
test('a parked set taken up after a reload keeps the order of its options', async ({ page, context }) => {
  await resume(page, context, { questions: LONG5, mode: 'exam', timed: true });
  const order = () => page.locator('.vmx-option-text').allInnerTexts();
  const walk = async () => { const seen = []; for (let i = 0; i < 5; i += 1) { seen.push(await order()); if (i < 4) await move(page, 'next'); } return seen; };
  const before = await walk();
  expect(before.every((o) => o.length > 1)).toBe(true);
  await page.locator('.vmx-option').first().click();
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-question-card')).toBeVisible();
  while (await position(page) > 1) await move(page, 'prev');
  expect(await walk()).toEqual(before);
});

// Home counts the days in the history when no record is saved. The results counted from nothing:
// "2 วันต่อเนื่อง" on Home, then "วันนี้เป็นวันที่ 1" after the next set, and the two days were gone.
test('a finished set counts on from the run Home shows', async ({ page, context }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('__run-seed')) return;
    sessionStorage.setItem('__run-seed', '1');
    const day = 86_400_000;
    localStorage.setItem('vmx-history', JSON.stringify([1, 2].map((ago) => ({ date: Date.now() - ago * day, subject: 'aquatic', questionId: 900_000 + ago, isCorrect: true }))));
  });
  await openResults(page, context, 390);
  const card = page.locator('.vmx-streak-moment');
  await expect(card).toContainText('ครบ 3 วันติดต่อกัน');
  // As wide as the card above it.
  const width = (sel) => page.locator(sel).evaluate((el) => Math.round(el.getBoundingClientRect().width));
  expect(await width('.vmx-streak-moment')).toBe(await width('.vmx-next-ladder'));
  await page.getByRole('button', { name: 'หน้าแรก' }).first().click();
  await expect(page.locator('#main')).toContainText(/3\s*วันต่อเนื่อง/);
});

// item 7
test('at 188 CSS px (200% zoom on a phone) the card, the header and the buttons stay on screen', async ({ page, context }) => {
  await page.setViewportSize({ width: 188, height: 640 });
  await resume(page, context, { questions: MCQ.slice(0, 2), mode: 'quick' });
  const box = (sel) => page.locator(sel).first().boundingBox();
  const exit = await box('.vmx-exam-top-left button');
  const pill = await box('.vmx-progress');
  const apart = pill.x >= exit.x + exit.width - 1 || exit.x >= pill.x + pill.width - 1
    || pill.y >= exit.y + exit.height - 1 || exit.y >= pill.y + pill.height - 1;
  expect(apart, 'the position pill covers ออก').toBe(true);
  for (const sel of ['.vmx-q-toolbar > *', '.vmx-exam-next', '.vmx-exam-prev']) {
    const all = await page.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
    for (const [l, r] of all) {
      expect(l, sel).toBeGreaterThanOrEqual(0);
      expect(r, sel).toBeLessThanOrEqual(188);
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(188);
});

// item 6
test('the reveal switch of a matching set keeps one line per choice on a phone', async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await resume(page, context, { questions: [MATCH, ...MCQ.slice(0, 1)] });
  const toggle = page.locator('.vmx-reveal-toggle');
  await expect(toggle).toBeVisible();
  expect((await toggle.boundingBox()).height).toBeLessThan(56);
  const heights = await page.locator('.vmx-reveal-toggle button, .vmx-match-native-select').evaluateAll(
    (controls) => controls.map((control) => control.getBoundingClientRect().height),
  );
  expect(heights.length).toBeGreaterThan(2);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
});

// item 4
for (const scheme of ['light', 'dark']) {
  test(`the results card's pass flag clears the score line, and the time reads as one phrase (${scheme})`, async ({ page, context }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openResults(page, context, 375);
    const flag = await page.locator('.vmx-benchmark-flag').boundingBox();
    const frac = await page.locator('.vmx-score-frac').boundingBox();
    expect(flag.y, 'the 60% flag touches the n / m line').toBeGreaterThanOrEqual(frac.y + frac.height + 2);
    // 5.282.0: the time joins the fraction line, one phrase with no chip of its own.
    await expect(page.locator('.vmx-score-frac')).toHaveText(/^ถูก \d+ จาก \d+ ข้อ ใน \d+ (นาที|วินาที)$/);
    await expect(page.locator('.vmx-pacing-telemetry')).toHaveCount(0);
  });
}

// item 11
for (const width of [375, 320]) {
  test(`the results page opens on the score and the next step at ${width}x812`, async ({ page, context }) => {
    await openResults(page, context, width);
    const fold = await page.evaluate(() => window.innerHeight);
    const score = await page.locator('.vmx-score-big').boundingBox();
    const primary = await page.locator('.vmx-res-primary').boundingBox();
    expect(score.y + score.height).toBeLessThanOrEqual(fold);
    expect(primary.y + primary.height, 'the next step is below the fold').toBeLessThanOrEqual(fold);
    // The practice mark is stated once on the card.
    const hero = (await page.locator('.vmx-res-card').innerText()).replace(/\s+/g, ' ');
    expect(hero.match(/60%/g)?.length).toBe(1);
  });
}

// item 11
test('at 320x812 the score and the next step still open the page with a personal best and a failed save showing', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 812 });
  const qs = LONG5;
  // Four of five right: 80%, over the 60% a personal best needs, with one miss to redo.
  const answers = Object.fromEntries(qs.map((q, i) => [q.id, i === 0 ? (q.answer + 1) % q.options.length : q.answer]));
  await resume(page, context, { questions: qs, mode: 'quick', answers, currentIdx: qs.length - 1 });
  // The result's own save fails (storage full), the set's record and the personal best still write.
  await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === window.localStorage && !/^vmx-(inflight-exam|personal-best)/.test(String(k))) throw new DOMException('full', 'QuotaExceededError');
      return real.call(this, k, v);
    };
  });
  await page.getByRole('button', { name: 'ดูผลลัพธ์', exact: true }).click();
  await expect(page.getByRole('region', { name: 'ผลชุดนี้' })).toBeVisible();
  // 5.282.0: the personal best is still recorded, and no banner says the score a second time. The results
  // view records it in an effect, which can run after the card is on screen (up to 27 ms later, measured on
  // 17 Nov 2026), so the read waits for it: read at once, it was empty twice in a row in CI that night.
  await expect.poll(async () => JSON.parse(await page.evaluate(() => localStorage.getItem('vmx-personal-best'))) ?? {})
    .toMatchObject({ [qs[0].subject]: 80 });
  await expect(page.getByText(/สถิติใหม่ของคุณ/)).toHaveCount(0);
  await expect(page.getByRole('status', { name: 'สถานะการบันทึกผลสอบ' })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  const fold = await page.evaluate(() => window.innerHeight);
  const score = await page.locator('.vmx-score-big').boundingBox();
  const primary = await page.locator('.vmx-res-primary').boundingBox();
  expect(score.y + score.height).toBeLessThanOrEqual(fold);
  expect(primary.y + primary.height, 'the next step is below the fold').toBeLessThanOrEqual(fold);
});

// item 9
// The pinned calendar stays on: moving Date.now() below moves the pinned clock's
// wall time, and the page's monotonic clock is untouched either way.
test.describe('the exam clock and the device clock', () => {
  test('setting the device clock back an hour adds nothing to a timed paper', async ({ page, context }) => {
    await resume(page, context, { questions: MCQ.slice(0, 2), mode: 'exam', timed: true, deadlineIn: 120_000 });
    const timer = page.locator('.vmx-timer');
    const read = async () => { const [m, s] = (await timer.innerText()).split(':').map(Number); return m * 60 + s; };
    const before = await read();
    expect(before).toBeLessThanOrEqual(120);
    // The device's clock goes back an hour: the wall clock moves, the page's
    // monotonic clock (performance.now) does not.
    await page.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() - 3_600_000; });
    await page.waitForTimeout(2_500);
    const after = await read();
    expect(after, 'the countdown gained the hour').toBeLessThanOrEqual(before);
    expect(after).toBeGreaterThan(before - 15);
  });
});
