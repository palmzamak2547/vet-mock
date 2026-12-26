// The language of a question. Palm, 24 Dec 2026, with a picture of the ไทย / EN chips on a One Health question that
// had no English: "อยากให้มันเปลี่ยนภาษาได้จริงๆ และลื่นๆทุกจุด ไม่มีบัค". Until 5.351.0 the chips stood on every
// question, the English behind them covered one course, stem and options only, and the words around it stayed Thai.
// One press now turns the question, its options, its explanation and the screen together, and one press turns it back.
import { test, expect, PINNED_NOW } from './fixtures.js';
import { QUESTIONS_MID86_ONE_HEALTH } from '../../src/data/questions-mid86-one-health.js';
import ENGLISH from '../../src/data/question-en/one-health.js';
import { initCard } from '../../src/hooks/sm2.js';

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });
test.setTimeout(90_000);

const pick = (id) => QUESTIONS_MID86_ONE_HEALTH.find((q) => q.id === id);
const MCQ = pick(202275); const MATCH = pick(202277); const TF = pick(202303); const SHORT = pick(202308);
const BANK = /data-q-en-one-health[^/]*\.js/;
const smooth = (text) => String(text).replace(/\s+/g, ' ').trim();

/** Opens these questions as a set parked on the device. */
async function open(page, questions, more = {}) {
  await page.addInitScript(({ questions, more }) => {
    if (sessionStorage.getItem('language-fixture')) return;
    sessionStorage.setItem('language-fixture', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    if (more.lang) localStorage.setItem('vmx-lang', JSON.stringify(more.lang));
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, sessionId: '5d0a1c7e-58a4-4d0b-9a55-0f2a7d3c1b91', questions, answers: {}, currentIdx: 0,
      useTimer: false, mode: 'quick', selectedYear: 5, selectedPhase: '1-mid', savedAt: Date.now(), ...more.record,
    }));
  }, { questions, more });
  await page.goto('/app');
  await page.locator('#main').getByRole('button', { name: more.resume || /ทำต่อจากครั้งล่าสุด/ }).click();
}

/** The Thai a student sees inside this part of the page. */
const thaiIn = (page, selector) => page.locator(selector).first().evaluate((root) => {
  const out = []; const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    // The switch names both languages in their own script, always.
    if (/[\u0E00-\u0E7F]/.test(n.data) && !el.closest('.vmx-lang-switch') && el.getClientRects().length) out.push(n.data.trim().slice(0, 80));
  }
  return out;
});
/** Buttons of the question screen whose words do not fit in them. */
const cutButtons = (page) => page.locator('.vmx-exam-actions .vmx-btn, .vmx-reveal-toggle button').evaluateAll((els) => els
  .filter((el) => el.scrollWidth > el.clientWidth + 1 || [...el.childNodes].some((n) => { const r = document.createRange(); r.selectNode(n); const b = r.getBoundingClientRect(); const box = el.getBoundingClientRect(); return b.width && (b.left < box.left || b.right > box.right); }))
  .map((el) => el.textContent));
const lang = (page) => page.locator('.vmx-lang-switch');
const card = (page) => page.locator('.vmx-question-card');

for (const width of [320, 480]) {
  test(`one press turns the question, its options, its explanation and the words around them, and one press back (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await open(page, [MCQ, MATCH, TF, SHORT]);
    await expect(card(page)).toContainText(smooth(MCQ.q).slice(0, 12));
    const thai = smooth(await card(page).innerText());

    await lang(page).click();
    await expect(lang(page)).toHaveAttribute('aria-checked', 'true');
    await expect(card(page).locator('.vmx-qtext')).toHaveText(ENGLISH[MCQ.id].q);
    for (const option of ENGLISH[MCQ.id].options) await expect(card(page).locator('.vmx-option', { hasText: option })).toHaveCount(1);
    await expect.poll(() => thaiIn(page, '#main')).toEqual([]);
    await lang(page).click();
    await expect(lang(page)).toHaveAttribute('aria-checked', 'false');
    await expect.poll(async () => smooth(await card(page).innerText())).toBe(thai);

    // Answered in English: the key, the letters and the score are the bank's.
    await lang(page).click();
    const row = (text) => card(page).locator('.vmx-option').evaluateAll((els, t) => els.findIndex((el) => el.textContent.includes(t)), text);
    const at = await row(ENGLISH[MCQ.id].options[MCQ.answer]);
    await card(page).locator('.vmx-option').nth(at).click();
    await expect(card(page)).toContainText(smooth(ENGLISH[MCQ.id].explain).slice(0, 60));
    await expect(page.locator('.vmx-live-score')).toContainText('1');
    // Where it comes from says that the English is a translation, and which of the two counts.
    await card(page).locator('.vmx-qsource-toggle').click();
    await expect(card(page).locator('.vmx-qsource-body')).toContainText('Translated from the Thai question and not yet checked by a lecturer.');
    await card(page).locator('.vmx-qsource-toggle').click();
    await expect.poll(() => thaiIn(page, '#main')).toEqual([]);
    await lang(page).click();
    await expect(card(page).locator('.vmx-option').nth(at)).toContainText(MCQ.options[MCQ.answer].slice(0, 14));
    await expect(card(page).locator('.vmx-option').nth(at)).toHaveClass(/correct/);
    await lang(page).click();

    // The next questions come in English at once, of every type.
    for (const [q, answer] of [[MATCH, null], [TF, '.vmx-tf-btn >> nth=0'], [SHORT, null]]) {
      await page.waitForTimeout(300); // two moves within 120 ms are taken for one press
      await page.locator('.vmx-exam-next').click();
      await expect(card(page).locator('.vmx-qtext')).toHaveText(ENGLISH[q.id].q);
      await expect.poll(() => thaiIn(page, '#main')).toEqual([]);
      expect(await cutButtons(page), 'words wider than their button').toEqual([]);
      if (answer) {
        await card(page).locator(answer).click();
        await expect(card(page)).toContainText(smooth(ENGLISH[q.id].explain).slice(0, 40));
        await expect.poll(() => thaiIn(page, '#main')).toEqual([]);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('a set opened with English chosen waits for its English and never flashes the Thai question', async ({ page }) => {
  await page.route(BANK, async (route) => { await new Promise((done) => { setTimeout(done, 500); }); await route.continue(); });
  await page.addInitScript((needle) => {
    window.thaiSeen = 0;
    const look = () => {
      const stem = document.querySelector('.vmx-qtext');
      if (stem?.textContent.includes(needle) && getComputedStyle(stem.closest('.vmx-question-card')).opacity !== '0' && getComputedStyle(stem).visibility !== 'hidden') window.thaiSeen += 1;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, MCQ.q.slice(0, 10));
  await open(page, [MCQ, TF], { lang: 'en', resume: /ทำต่อจากครั้งล่าสุด|Continue|Resume/ });
  await expect(card(page).locator('.vmx-qtext')).toHaveText(ENGLISH[MCQ.id].q);
  expect(await page.evaluate(() => window.thaiSeen), 'frames that showed the Thai question').toBe(0);
});

test('a press while English is still on its way shows the choice at once, and a second press takes it back', async ({ page }) => {
  let release; const held = new Promise((done) => { release = done; });
  await open(page, [MCQ, TF]);
  await page.route(BANK, async (route) => { await held; await route.continue(); });
  await lang(page).click();
  await expect(lang(page)).toHaveAttribute('data-on', 'en', { timeout: 300 });
  await expect(card(page)).toContainText(smooth(MCQ.q).slice(0, 12));
  await lang(page).click();
  await expect(lang(page)).toHaveAttribute('data-on', 'th');
  release();
  await page.waitForTimeout(800);
  await expect(card(page)).toContainText(smooth(MCQ.q).slice(0, 12));
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('th');
});

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('a press right after the language changed is taken, and the switch stays under the finger', async ({ page }) => {
    await open(page, [MCQ, TF]);
    await expect(card(page)).toContainText(smooth(MCQ.q).slice(0, 12));
    await lang(page).click();
    await expect(card(page).locator('.vmx-qtext')).toHaveText(ENGLISH[MCQ.id].q);
    await page.waitForTimeout(600);
    // Five presses at one point, each in the frame after the language changed: a cross-fade of the whole page took them for itself.
    const presses = await lang(page).evaluate(async (el) => {
      const r = el.getBoundingClientRect(); const x = r.left + r.width / 2; const y = r.top + r.height / 2;
      const out = [];
      for (let i = 0; i < 5; i += 1) {
        const before = document.documentElement.lang;
        const hit = document.elementFromPoint(x, y);
        const onSwitch = Boolean(hit && el.contains(hit));
        if (onSwitch) hit.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
        const end = performance.now() + 1500;
        while (document.documentElement.lang === before && performance.now() < end) await new Promise(requestAnimationFrame);
        out.push(onSwitch && document.documentElement.lang !== before);
      }
      return out;
    });
    expect(presses).toEqual([true, true, true, true, true]);
    await expect(card(page)).toContainText(smooth(MCQ.q).slice(0, 12));
  });
});

test('the page of answers turns with the same switch', async ({ page }) => {
  await open(page, [MCQ, TF], {
    resume: /กู้ผลชุดที่ยังบันทึกไม่สำเร็จ/,
    record: { answers: { [MCQ.id]: 1, [TF.id]: false }, currentIdx: 1, submitted: true, localSaved: false, detailsSaved: false, submittedAt: Date.now() },
  });
  await page.getByRole('button', { name: 'ดูเฉลย', exact: true }).click();
  const rows = page.locator('.vmx-review-item');
  await expect(rows).toHaveCount(2);
  await lang(page).click();
  for (const [i, q] of [MCQ, TF].entries()) {
    await expect(rows.nth(i)).toContainText(ENGLISH[q.id].q);
    await expect(rows.nth(i)).toContainText(smooth(ENGLISH[q.id].explain).slice(0, 40));
  }
  await expect(rows.nth(0)).toContainText(ENGLISH[MCQ.id].options[MCQ.answer]);
  await expect.poll(() => thaiIn(page, '#main')).toEqual([]);
  await lang(page).click();
  await expect(rows.nth(0)).toContainText(smooth(MCQ.q).slice(0, 12));
});

test('a review card turns with the same switch, front and back', async ({ page }) => {
  await page.addInitScript(({ cards }) => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-sr-cards', JSON.stringify(cards));
    localStorage.setItem('vmx-sr-subject-filter', JSON.stringify('one-health'));
    localStorage.setItem('vmx-sr-year-scope', JSON.stringify('current'));
    localStorage.setItem('vmx-sr-phase-scope', JSON.stringify('all'));
    sessionStorage.setItem('vmx-sr-plan-size', '1');
  }, { cards: { [MCQ.id]: { ...initCard(MCQ.id), totalReviews: 1, nextReview: Date.parse(PINNED_NOW) - 86_400_000 } } });
  await page.goto('/app/review', { waitUntil: 'domcontentloaded' });
  const start = page.getByRole('button', { name: 'เริ่มทบทวน', exact: true });
  await expect(start).toBeEnabled({ timeout: 20_000 });
  await start.click();
  const face = page.locator('.vmx-flashcard');
  await expect(face.locator('.front')).toContainText(smooth(MCQ.q).slice(0, 12));
  await lang(page).click();
  await expect(face.locator('.front')).toContainText(ENGLISH[MCQ.id].q);
  await expect.poll(() => thaiIn(page, '#main')).toEqual([]);
  await page.getByRole('button', { name: /\(Space\)/ }).click();
  await expect(face).toContainText(ENGLISH[MCQ.id].options[MCQ.answer]);
  await expect(face).toContainText(smooth(ENGLISH[MCQ.id].explain).slice(0, 60));
  await expect.poll(() => thaiIn(page, '#main')).toEqual([]);
  await lang(page).click();
  await expect(face.locator('.front')).toContainText(smooth(MCQ.q).slice(0, 12));
  await expect(face, 'the answer stays open').toContainText(MCQ.options[MCQ.answer].slice(0, 14));
});
