import { test, expect } from './fixtures.js';
import { scanPage } from './lib/defects.js';
import { APP_VIEW_ROUTES } from '../../src/lib/view-route.js';

// 5.350.0. A set answered on a phone: the reasons, the page of answers after it, and the headings above both.
// About 3,300 explanations open their lines with 💡 or ❌, which every phone draws in its own colours and size,
// and the reasons stood in three boxes, one inside the other, in 268 of the 390 px.
const REASONS = '💡 **จุดชี้ขาด** น้ำหนักลดทั้งที่กินได้ปกติ\n\n❌ **ทำไมข้ออื่นไม่ใช่**\n- เบาหวานมีน้ำตาลในปัสสาวะ\n- ไตวายมีปัสสาวะเจือจาง';
const TITLE = 'กรณีศึกษา: แมวอายุ 12 ปี';
const PASSAGE = 'แมวพันธุ์ผสมทำหมันแล้ว น้ำหนักลดจาก 4.8 เหลือ 3.6 กิโลกรัมในสี่เดือน กินอาหารเก่งขึ้น ดื่มน้ำมากขึ้น และร้องตอนกลางคืน';
const QUESTIONS = [
  { id: 60901, subject: 'vca', year: 4, type: 'mcq', q: 'แมวตัวนี้ควรตรวจอะไรเป็นอย่างแรก', options: ['วัดฮอร์โมนไทรอยด์ T4', 'ตรวจน้ำตาลในเลือด', 'ถ่ายภาพรังสีช่องอก'], answer: 0, explain: REASONS },
  { id: 60902, subject: 'vca', year: 4, type: 'mcq', q: 'ข้อใดเข้ากับประวัตินี้มากที่สุด', options: ['ไทรอยด์ทำงานเกิน', 'ลำไส้อักเสบเรื้อรัง'], answer: 0, explain: REASONS, passage: PASSAGE, passage_title: TITLE },
];

async function openSet(page, extra) {
  await page.addInitScript(({ questions, extra }) => {
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, sessionId: '5c0c3c9e-7a0d-4a62-9f0e-2b7d1c4e9a35', questions, answers: {}, currentIdx: 0, useTimer: false, instantFeedback: true,
      mode: 'quick', submitted: false, selectedYear: 4, selectedPhase: '2-final', savedAt: Date.now(), ...extra,
    }));
  }, { questions: QUESTIONS, extra });
  await page.goto('/app');
}

test.use({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' });

test('the reasons after an answer: line icons in the ink of the text, one box, the width of the phone', async ({ page }) => {
  await openSet(page, {});
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await page.locator('.vmx-option').nth(1).click();
  const panel = page.locator('.vmx-instant-feedback');
  await expect(panel).toBeVisible();
  const signs = panel.locator('.vmx-sign');
  await expect(signs).toHaveCount(2);
  // The character is still there for a copy or a search, but no longer seen.
  expect(await signs.allTextContents()).toEqual(['💡', '❌']);
  for (const i of [0, 1]) {
    const sign = signs.nth(i);
    await expect(sign.locator('svg')).toBeVisible();
    expect(await sign.locator('i').evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
  }
  const read = await panel.evaluate((el) => {
    const boxed = (n) => { const s = getComputedStyle(n); return parseFloat(s.borderLeftWidth) > 0 && parseFloat(s.borderTopWidth) > 0 && s.borderLeftStyle !== 'none'; };
    const p = [...el.querySelectorAll('*')].find((n) => n.childNodes.length && [...n.childNodes].some((c) => c.nodeType === 3 && c.data.includes('น้ำตาลในปัสสาวะ')));
    const boxes = [];
    for (let n = p; n && n.id !== 'main'; n = n.parentElement) if (boxed(n)) boxes.push(n.className);
    let lead = p; while (lead && !lead.classList.contains('vmx-rb-list')) lead = lead.parentElement;
    return { boxes, width: lead?.getBoundingClientRect().width ?? 0 };
  });
  expect(read.boxes.filter((c) => !/vmx-question-card/.test(c)).length, `boxes round the reasons: ${read.boxes.join(' | ')}`).toBeLessThanOrEqual(1);
  expect(read.width, 'the reasons use the width of the phone').toBeGreaterThan(300);
});

// "— "ไตวาย" = ปัสสาวะเจือจาง" ran on as a line of text in 2,213 explanations: the names and the reasons were one grey block.
const WHY = (names) => `ไทรอยด์ทำงานเกินทำให้กินเก่งแต่ผอม\n\n❌ **ทำไมข้ออื่นไม่ใช่**\n${names.map((n) => `— "${n}" = เบาหวานมีน้ำตาลในปัสสาวะ ส่วนไตวายมีปัสสาวะเจือจาง`).join('\n')}`;
const SHORT = ['เบาหวาน', 'ไตวายเรื้อรัง'];
const LATIN = ['Swine influenza', 'Actinobacillus pleuropneumoniae'];
const LONG = ['ตับอ่อนอักเสบเรื้อรังร่วมกับลำไส้อักเสบและท่อน้ำดีอักเสบ', 'มะเร็งต่อมน้ำเหลืองในลำไส้'];

for (const [size, width, height] of [['phone', 390, 664], ['iPad on its side', 1133, 687]]) {
  test(`the reasons stand as rows, and the option picked says so (${size})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openSet(page, { questions: [SHORT, LATIN, LONG].map((names, i) => ({ id: 60911 + i, subject: 'vca', year: 4, type: 'mcq', q: `แมวตัวนี้เป็นโรคใด ${i + 1}`, options: ['ไทรอยด์ทำงานเกิน', ...names], answer: 0, explain: WHY(names) })) });
    await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
    for (const names of [SHORT, LATIN, LONG]) {
      await page.locator('.vmx-option', { hasText: names[1] }).click();
      const rows = page.locator('.vmx-instant-feedback .vmx-rb-why > div');
      await expect(rows).toHaveCount(2);
      await expect(rows.nth(0)).not.toContainText('คุณเลือก');
      await expect(rows.nth(1)).toContainText('คุณเลือก');
      const read = await rows.evaluateAll((els) => els.map((row) => {
        const [name, why] = [row.querySelector('dt'), row.querySelector('dd')].map((el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }; });
        return { name, why, over: row.scrollWidth - row.clientWidth };
      }));
      for (const { name, why, over } of read) {
        expect(over, 'nothing runs out of its row').toBeLessThanOrEqual(0);
        if (names === SHORT || (names === LATIN && width > 600)) { expect(why.top).toBe(name.top); expect(why.left).toBeGreaterThan(name.right); }
        else { expect(why.top, 'a name that is a sentence, or a long word on a phone, stands over its reason').toBeGreaterThanOrEqual(name.bottom); expect(why.left).toBe(name.left); }
      }
      expect(new Set(read.map((r) => r.why.left)).size, 'the reasons start on one line').toBe(1);
      if (names !== LONG) await page.getByRole('button', { name: 'ข้อถัดไป' }).last().click();
    }
  });
}

test('the page of answers: a round verdict, the passage under its own title, a note box only when it is asked for', async ({ page }) => {
  await openSet(page, { answers: { 60901: 0, 60902: 1 }, currentIdx: 1, submitted: true, localSaved: false, detailsSaved: false, submittedAt: Date.now() });
  await page.getByRole('button', { name: /กู้ผลชุดที่ยังบันทึกไม่สำเร็จ/ }).click();
  await page.getByRole('button', { name: 'ดูเฉลย', exact: true }).click();
  await page.getByRole('button', { name: /^ทั้งหมด\s*2$/ }).click();
  const rows = page.locator('.vmx-review-item');
  await expect(rows).toHaveCount(2);
  // The verdict asked for a corner token that did not exist and came out square.
  for (const [i, word] of [[0, 'ถูก'], [1, 'ผิด']]) {
    const verdict = rows.nth(i).locator('.vmx-review-result');
    await expect(verdict).toContainText(word);
    const [radius, height] = await verdict.evaluate((el) => [parseFloat(getComputedStyle(el).borderTopLeftRadius), el.getBoundingClientRect().height]);
    expect(radius, `the corners of "${word}"`).toBeGreaterThanOrEqual(height / 2 - 1);
  }
  // The title ran on into the first words of the text: "กรณีศึกษา: แมวอายุ 12 ปีแมวพันธุ์ผสม".
  const [title, text] = await rows.nth(1).evaluate((row, [t, p]) => {
    const box = (needle) => {
      const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.data.includes(needle)) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        const lines = range.getClientRects();
        return { top: lines[0].top, bottom: lines[lines.length - 1].bottom };
      }
      return null;
    };
    return [box(t), box(p)];
  }, [TITLE, 'ผสมทำหมันแล้ว']);
  expect(text.top, 'the text starts under its title').toBeGreaterThanOrEqual(title.bottom - 2);
  // An empty note box under each of 40 questions was a third of the page.
  await expect(page.locator('.vmx-review-item textarea')).toHaveCount(0);
  await rows.nth(1).getByRole('button', { name: 'จดโน้ต' }).click();
  await expect(rows.nth(1).locator('textarea')).toBeFocused();
  await expect(page.locator('.vmx-review-item textarea')).toHaveCount(1);
});

// One rule of the new design set 1.2 on every heading over the heading's own number, and Sarabun's marks need more:
// "กลุ่มติว" of two lines had the tone marks of the second in the vowels of the first.
for (const view of ['groups', 'race', 'faculty', 'leaderboard-global', 'videos', 'feedback', 'library']) {
  test(`two lines of Thai stand apart on ${view}`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    });
    await page.goto(APP_VIEW_ROUTES[view]);
    await expect(page.locator('#main h1').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => null));
    const tight = (await page.evaluate(scanPage, { touch: true })).filter((f) => f.detail.startsWith('two lines of Thai'));
    expect(tight.map((f) => `${f.a.sig} "${f.a.text}": ${f.detail}`)).toEqual([]);
    const heading = await page.locator('#main h1').first().evaluate((h) => {
      const s = getComputedStyle(h);
      return { lines: parseFloat(s.lineHeight) / parseFloat(s.fontSize), words: h.innerHTML };
    });
    expect(heading.lines).toBeGreaterThanOrEqual(1.4);
    expect(heading.words, 'a space inside a Thai word, before its accent').not.toMatch(/[ก-๙] <em>[ก-๙]/);
  });
}
