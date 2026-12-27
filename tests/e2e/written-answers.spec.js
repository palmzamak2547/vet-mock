import { test, expect } from './fixtures.js';

// 5.354.0. A short answer and an essay on the page of answers, where a student marks them by hand. The marking
// was a stack of five coloured boxes in a sixth, most of it in English ("Smart Self-Grade", "Paraphrase check",
// "Self-grade"), and its marks 0, 0.5 and 1 were buttons 32 px by 28.
const ARTICLE = 'In the distant past many people thought bats had magical powers but times have changed. Today many people believe that bats are rodents and that they cannot see.';
const QUESTIONS = [
  { id: 60911, subject: 'one-health', year: 5, type: 'short', q: 'การปนเปื้อนในอาหารพร้อมบริโภคมาจากส่วนใดของ One Health', keywords: ['สิ่งแวดล้อม', 'biofilm'], model_answer: 'มาจากได้ทั้งสามส่วน แต่สิ่งแวดล้อมสำคัญที่สุด', explain: 'ตอบเป็นหัวข้อสั้นแล้วขยายด้วยเหตุผล' },
  { id: 60912, subject: 'engprof', year: 5, type: 'essay', q: 'Write a 150-word summary of the article above.', passage: ARTICLE, passage_title: 'Bats', target_words: 150, soft_max_words: 180, hard_max_words: 200, model_answer: 'Bats are misunderstood mammals.', rubric: 'Content (7 pts)', explain: 'Use your own words.' },
];
const ANSWERS = { 60911: 'สิ่งแวดล้อมเป็นหลัก', 60912: 'The author says that today many people believe that bats are rodents, which is wrong.' };

async function openAnswers(page, lang = 'th') {
  await page.addInitScript(({ questions, answers, lang }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('vmx-lang', JSON.stringify(lang));
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, sessionId: '5c0c3c9e-7a0d-4a62-9f0e-2b7d1c4e9a36', questions, answers, currentIdx: 1, useTimer: false, mode: 'quick',
      selectedYear: 5, selectedPhase: '2-final', savedAt: Date.now(), submittedAt: Date.now(), submitted: true, localSaved: false, detailsSaved: false,
    }));
  }, { questions: QUESTIONS, answers: ANSWERS, lang });
  await page.goto('/app');
  await page.getByRole('button', { name: lang === 'en' ? /Recover|Restore/ : /กู้ผลชุดที่ยังบันทึกไม่สำเร็จ/ }).click();
  await page.getByRole('button', { name: lang === 'en' ? /written|yourself/i : /ดูเฉลยและให้คะแนนข้อเขียน/ }).click();
  await expect(page.locator('.vmx-mark-own')).toHaveCount(2);
}

// What a student reads in the marking: every piece of text not marked as content by a language of its own.
const reads = (mark) => mark.evaluate((el) => {
  const out = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const own = walk.currentNode.parentElement.closest('[lang]'); if (!(own && el.contains(own)) && walk.currentNode.data.trim()) out.push(walk.currentNode.data.trim()); }
  return out;
});
const boxesIn = (el) => [...el.querySelectorAll('*')].filter((n) => {
  const s = getComputedStyle(n);
  if (n.matches('button, input, li, summary')) return false;
  return parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0;
}).map((n) => n.className || n.tagName);

test.use({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' });

test('the marking of a written answer: in Thai, no box in a box, every mark a finger wide', async ({ page }) => {
  await openAnswers(page);
  const [short, essay] = [page.locator('.vmx-mark-own').nth(0), page.locator('.vmx-mark-own').nth(1)];
  for (const mark of [short, essay]) {
    const words = await reads(mark);
    expect(words.length).toBeGreaterThan(5);
    expect(words.filter((w) => /[A-Za-z]/.test(w) && !/[ก-๙]/.test(w)), 'English with no Thai round it').toEqual([]);
    expect(words.filter((w) => /\p{Extended_Pictographic}/u.test(w)), 'emoji').toEqual([]);
    expect(await mark.evaluate(boxesIn), 'frames inside the marking').toEqual([]);
    const small = await mark.evaluate((el) => [...el.querySelectorAll('button, input[type="number"], label')].map((n) => [n.textContent.trim() || n.type, n.getBoundingClientRect().height]).filter(([, h]) => h > 0 && h < 43.5));
    expect(small, 'targets under 44 px').toEqual([]);
  }
  await expect(short.getByText('พบ 1 จาก 2')).toBeVisible();
  await expect(essay.getByText('ยกมาจากเนื้อเรื่องทั้งท่อน 1 ช่วง')).toBeVisible();
});

test('marks given stay after a refresh, and a mark never moves the ones under the finger', async ({ page }) => {
  await openAnswers(page);
  const [short, essay] = [page.locator('.vmx-mark-own').nth(0), page.locator('.vmx-mark-own').nth(1)];
  const second = short.getByRole('group', { name: 'ศัพท์เฉพาะและรายละเอียด' }).getByRole('button', { name: 'บางส่วน' });
  await second.scrollIntoViewIfNeeded();
  const top = () => second.evaluate((el) => el.getBoundingClientRect().top - el.closest('.vmx-mark-own').getBoundingClientRect().top);
  const before = await top();
  await short.getByRole('group', { name: 'ใจความหลัก' }).getByRole('button', { name: 'ครบถ้วน' }).click();
  await second.click();
  await expect(short.getByText('1.5 จาก 2 คะแนน')).toBeVisible();
  expect(Math.abs(await top() - before), 'the row moved when the first mark was given').toBeLessThan(1);
  await essay.getByLabel('ทายคะแนนก่อนตรวจ').fill('9');
  await essay.getByRole('button', { name: 'ทายเลย' }).click();
  await expect(essay.getByText('ทายไว้ 9 คะแนน')).toBeVisible();
  await essay.getByRole('checkbox', { name: /มีรายละเอียดสำคัญครบ/ }).check();
  await expect(essay.getByText('3 จาก 15 คะแนน')).toBeVisible();
  await expect.poll(() => page.evaluate(() => [60911, 60912].map((id) => JSON.parse(localStorage.getItem(`vmx-grade-${id}`) || '{}')))).toMatchObject([
    { shortGrade: { 0: 1, 1: 0.5 } }, { predictedSubmitted: true, checks: { 'Content::All major supporting details covered': true } },
  ]);
});

test('the same marking in the English interface leaves no Thai', async ({ page }) => {
  await openAnswers(page, 'en');
  await expect(page.locator('.vmx-mark-own').first()).toContainText('Mark it yourself');
  for (const i of [0, 1]) {
    const mark = page.locator('.vmx-mark-own').nth(i);
    await expect.poll(async () => (await reads(mark)).filter((w) => /[ก-๙]/.test(w))).toEqual([]);
  }
});

// The map of a set: its way out stood under the last number, and a long set opened at question 1 inside two scrollers.
test('the exam map opens at the question the student is on, with its way out in sight', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    const questions = Array.from({ length: 90 }, (_, i) => ({ id: 61000 + i, subject: 'one-health', year: 5, type: 'mcq', q: `ข้อที่ ${i + 1}`, options: ['ก', 'ข', 'ค', 'ง'], answer: 1 }));
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, sessionId: '5c0c3c9e-7a0d-4a62-9f0e-2b7d1c4e9a37', questions, answers: { 61000: 1 }, currentIdx: 82, useTimer: false, mode: 'quick',
      selectedYear: 5, selectedPhase: '2-final', savedAt: Date.now(),
    }));
  });
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await page.getByRole('button', { name: /เปิดแผนผังข้อสอบ/ }).click();
  const map = page.getByRole('dialog', { name: 'แผนผังข้อสอบ' });
  await expect(map.getByText('ตอบแล้ว 1 จาก 90 ข้อ')).toBeVisible();
  await expect(map.getByRole('button', { name: /^ข้อ 83, ข้อปัจจุบัน/ })).toBeInViewport({ ratio: 1 });
  await expect(map.getByRole('button', { name: 'ปิด', exact: true })).toBeInViewport({ ratio: 1 });
  expect(await map.evaluate((el) => [el, ...el.querySelectorAll('*')].filter((n) => n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)).map((n) => n.className)), 'one scroller').toEqual(['vmx-modal-body']);
  await map.getByRole('button', { name: 'ปิด', exact: true }).click();
  await expect(map).toHaveCount(0);
});
