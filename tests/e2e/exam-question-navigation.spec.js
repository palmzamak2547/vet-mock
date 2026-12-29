import { test, expect } from './fixtures.js';
import { QUESTIONS_Y5_FIQC_2026_B } from '../../src/data/questions-y5-fiqc-2026-b.js';

// The two Food Industry questions in the iPad report, in the order the student saw them.
const foodDefense = QUESTIONS_Y5_FIQC_2026_B.find(q => q.id === 218331);
const chickenWelfare = QUESTIONS_Y5_FIQC_2026_B.find(q => q.id === 213009);
const paper = [foodDefense, chickenWelfare, QUESTIONS_Y5_FIQC_2026_B[0]];

async function resume(page, questions) {
  await page.addInitScript(questions => {
    if (window !== window.top) return;
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, questions, answers: {}, currentIdx: 0, mode: 'quick', useTimer: false,
      examStartTime: Date.now(), savedAt: Date.now(), selectedYear: 5, selectedPhase: '2-final',
    }));
  }, questions);
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-qtext')).toHaveText(questions[0].q);
  await expect(page.locator('#main')).toBeFocused();
}

async function readAtBottom(page) {
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await expect(page.locator('.vmx-qtext')).not.toBeInViewport();
}

async function expectPrompt(page, question) {
  const stem = page.locator('.vmx-qtext');
  await expect(stem).toHaveText(question.q);
  await expect(stem).toBeInViewport({ ratio: 1 });
  // Not on the very edge: a first line there loses a part of a pixel, and on an iPhone it stands under the clock.
  expect((await stem.boundingBox()).y).toBeGreaterThanOrEqual(8);
}

// The session accepts a second deliberate move after the new question has painted
// twice and the 120 ms double-tap window has elapsed (useExamSession).
async function finishMove(page) {
  await page.waitForTimeout(200);
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
}

test('next and previous show the question after reading a long verdict', async ({ page }) => {
  // On a wide screen the question and its verdict stand in one screen: a low window still has to be scrolled.
  const { width } = page.viewportSize();
  if (width >= 1024) await page.setViewportSize({ width, height: 400 });
  await resume(page, paper);
  await page.locator('.vmx-option').filter({ hasText: foodDefense.options[0] }).click();
  const verdict = page.locator('.vmx-instant-feedback');
  await expect(verdict).toContainText('ยังไม่ใช่');
  await expect(verdict).toContainText('vulnerability');
  await readAtBottom(page);
  await page.getByRole('button', { name: /ข้อถัดไป/ }).click();
  await expectPrompt(page, chickenWelfare);

  // The next key belongs to the question, including after a pointer click.
  await expect(page.getByRole('group', { name: 'ข้อ 2 จาก 3' })).toBeFocused();
  await page.locator('.vmx-option').filter({ hasText: chickenWelfare.options[1] }).click();
  await expect(verdict).toContainText(chickenWelfare.explain.slice(-20));
  await readAtBottom(page);
  // The step back waits out the move hold, as the map and key moves below do: with no slide on the card in
  // the new design it came 134 to 198 ms after the move to question 2, near the 120 ms the exam refuses.
  await finishMove(page);
  await page.getByRole('button', { name: /ข้อก่อนหน้า/ }).click();
  await expectPrompt(page, foodDefense);
  await expect(verdict).toContainText('ยังไม่ใช่');
});

test('the next prompt in a shared reading passage is reachable by keyboard and exam map', async ({ page }) => {
  const rows = Array.from({ length: 24 }, (_, i) => `| ${i + 1} | ${i + 5} |`);
  const passage = ['| ครั้งที่ | จำนวน |', '| --- | --- |', ...rows].join('\n');
  // Fresh IDs keep the saved practice cases distinct from the bank's original food questions.
  const questions = paper.map((q, i) => ({ ...q, id: 990100 + i, passage, passage_title: 'กรณีศึกษาสำหรับสามข้อ' }));
  questions.push({ ...QUESTIONS_Y5_FIQC_2026_B[1], id: 990103, passage: 'บันทึกการตรวจอีกกรณี', passage_title: 'กรณีศึกษาใหม่' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await resume(page, questions);
  await expect(page.locator('.vmx-q-passage-pane table').first()).toBeVisible();
  await page.locator('.vmx-option').filter({ hasText: foodDefense.options[0] }).click();
  await expect(page.locator('.vmx-instant-feedback')).toContainText('vulnerability');
  await page.locator('#main').focus();
  await readAtBottom(page);
  await page.keyboard.press('j');
  await expectPrompt(page, chickenWelfare);
  await page.getByRole('button', { name: /ข้อ 2 จาก 4, เปิดแผนผัง/ }).click();
  await finishMove(page);
  await page.getByRole('dialog').getByRole('button', { name: /^ข้อ 3,/ }).click();
  await expectPrompt(page, questions[2]);
  await finishMove(page);
  await page.keyboard.press('j');
  await expect(page.locator('.vmx-q-passage-pane')).toContainText('บันทึกการตรวจอีกกรณี');
  await expect(page.getByText('บันทึกการตรวจอีกกรณี', { exact: true }).first()).toBeInViewport();
});
