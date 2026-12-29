import { test, expect } from './fixtures.js';
import { Q_VISIBLE_COUNTS_BY_SUBJECT, Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE } from '../../src/data/q-counts.js';

// The topic list must show the paper the student picked, and only that paper.
//
// Every topic in curriculum.js carries examScope, and nothing read it. Choosing
// กลางภาค still listed all ten equine reproduction topics, so endometritis, the
// male organs, AI, surgery and pregnancy — all marked 'final' — appeared with no
// questions behind them and the line "รอเนื้อหาเพิ่ม", which tells a student the
// content is on its way when the truth is that the topic is not on their paper.
//
// Filtering on the topic's declared scope alone is wrong in the other direction.
// Three equine and seven aquatic topics are marked 'final' while holding
// questions scoped 'midterm' — ten in equine dentistry, seven in equine
// respiratory — so a declared-scope filter would have taken 36 real midterm
// questions off a student revising for the midterm. A topic belongs on the paper
// it HAS questions for, or the paper it says it is on; it is hidden only when it
// says it is not on this paper and has nothing for it.

function seed(context, phase) {
  return context.addInitScript(([p]) => {
    try {
      window.localStorage.setItem('vmx-selected-year', '5');
      if (p) window.localStorage.setItem('vmx-selected-phase', JSON.stringify(p));
    } catch {}
  }, [phase]);
}

async function openSubject(page, thaiName) {
  await page.goto('/app');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20000 });
  await page.locator('.vmx-subject-card', { hasText: thaiName }).first().click();
  await expect(page.locator('.vmx-topic-card, .vmx-mode-card').first()).toBeVisible({ timeout: 20000 });
}

test('midterm hides the topics that only sit on the final paper', async ({ page, context }) => {
  await seed(context, '1-mid');
  await openSubject(page, 'การสืบพันธุ์ในม้า');

  const body = page.locator('.vmx-app');
  // 'final' with no midterm questions behind them — off this paper entirely. Stallion infections joined them with
  // the 2569 course schedule, which teaches them on 22 Oct, after the midterm.
  for (const label of ['Endometritis in mare', 'Male reproductive organ functions', 'Artificial insemination', 'Reproductive infectious dz in stallion']) {
    await expect(body.getByText(label, { exact: false })).toHaveCount(0);
  }
  // The mare's infectious diseases are taught before it (lectures 5-6), so they sit on it. A 'both' topic on
  // either paper is held by tests/unit/exam-scope.test.mjs; this subject no longer has one.
  await expect(body.getByText('Reproductive infectious dz in mare', { exact: false }).first()).toBeVisible();
});

test('the final paper keeps its own topics', async ({ page, context }) => {
  await seed(context, '1-final');
  await openSubject(page, 'การสืบพันธุ์ในม้า');
  const body = page.locator('.vmx-app');
  await expect(body.getByText('Endometritis in mare', { exact: false }).first()).toBeVisible();
  await expect(body.getByText('Reproductive infectious dz in stallion', { exact: false }).first()).toBeVisible();
});

test('the whole semester still reaches every topic', async ({ page, context }) => {
  // The questions recorded from another cohort's midterm are not lost: their
  // topics are on this year's final paper, and on the no-phase view.
  await seed(context, null);
  await openSubject(page, 'การสืบพันธุ์ในม้า');
  const body = page.locator('.vmx-app');
  for (const label of ['Endometritis in mare', 'Artificial insemination', 'Pregnancy & parturition']) {
    await expect(body.getByText(label, { exact: false }).first()).toBeVisible();
  }
});

// The number on a subject card is the paper the student picked.
//
// The handler that opens the card already scoped it, and its comment says why:
// "phase-blind it said 338 for เวชปฏิบัติม้า and served 57". That fix never
// reached the line that prints the number, so the card kept announcing the
// whole subject: 457 questions on Milk Hygiene under ปลายภาค, which has none,
// and 100 on Epidemiology under กลางภาค, which has none.
async function cardCount(page, thaiName) {
  await page.goto('/app');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible({ timeout: 20000 });
  const card = page.locator('.vmx-subject-card', { hasText: thaiName }).first();
  await expect(card).toBeVisible();
  const text = await card.locator('.count').innerText();
  const m = text.match(/([\d,]+)\s*ข้อ/);
  return m ? Number(m[1].replace(/,/g, '')) : 0;
}

test('a subject card counts the paper, not the whole subject', async ({ page, context }) => {
  await seed(context, '1-final');
  // Milk Hygiene's final holds only the milk-cleaning topic, a small part of the
  // subject, so the card must show that pile and not the whole subject. The
  // numbers come from the generated counts, so new questions do not break this.
  const milkFinal = Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE['1-final']['milk-meat-hygiene'] || 0;
  expect(milkFinal).toBeLessThan(Q_VISIBLE_COUNTS_BY_SUBJECT['milk-meat-hygiene']);
  expect(await cardCount(page, 'สุขศาสตร์น้ำนม')).toBe(milkFinal);
  expect(await cardCount(page, 'เวชปฏิบัติม้า')).toBe(Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE['1-final']['equine-medicine'] || 0);
});

test('the other paper gets its own number', async ({ page, context }) => {
  await seed(context, '1-mid');
  expect(await cardCount(page, 'สุขศาสตร์น้ำนม')).toBeGreaterThan(0);
  // Epidemiology sits no midterm paper.
  expect(await cardCount(page, 'ระบาดวิทยา')).toBe(0);
  // Zero for this paper is not "no content": the course has its notes to read.
  await expect(page.locator('.vmx-subject-card', { hasText: 'ระบาดวิทยา' }).first().locator('.count')).toHaveText('มีสรุปให้อ่าน');
});

test('with no paper picked the card still shows the whole subject', async ({ page, context }) => {
  await seed(context, null);
  expect(await cardCount(page, 'สุขศาสตร์น้ำนม')).toBeGreaterThan(0);
  expect(await cardCount(page, 'ระบาดวิทยา')).toBeGreaterThan(0);
});

// Until 5.391.1 the name of the lecturer ended in dots on a phone: with the titles before it, 50 of 182 cards.
test('a topic card shows the whole name of its lecturer, in Thai', async ({ page, context }) => {
  await seed(context, null);
  await openSubject(page, 'ระบาดวิทยา');
  const names = page.locator('.vmx-topic-action.is-wide');
  await expect(names.filter({ hasText: 'ศ.น.สพ.ดร.นิวัตร จันทร์ศิริพรชัย' }).first()).toBeVisible();
  const cut = await names.evaluateAll((all) => all.filter((el) => [el, ...el.querySelectorAll('span')]
    .some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') || /[A-Za-z(]/.test(el.textContent)).map((el) => el.textContent));
  expect(cut).toEqual([]);
});
