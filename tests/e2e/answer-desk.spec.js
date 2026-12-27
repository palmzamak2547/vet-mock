import { test, expect } from './fixtures.js';
import { encodeQuizSet } from '../../src/lib/share-link.js';

// A written answer by hand, by voice and from a photo (two phone pictures from Palm, 25 Dec 2026). Up to 5.368.1 ink
// written in full screen was gone on the way back, the ink of a question was gone after a move to the next one or a
// reload, an exam could be handed in with an answer still in ink and nothing said so, Android wrote a dictated
// sentence once per guess, and the microphone went on into the next question.
const PHONE = { width: 480, height: 758 };
const ESSAYS = '/?qset=' + encodeQuizSet([{ subject: 'engprof', id: 51032 }, { subject: 'engprof', id: 1175 }]);
const WRITE = /^เขียน(มือ|ด้วยมือหรือถ่ายรูป)$/;
test.use({ viewport: PHONE, reducedMotion: 'reduce' });

async function openEssays(page, before) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    } catch { /* no storage in a blank page */ }
  });
  if (before) await page.addInitScript(before);
  await page.goto(ESSAYS);
  const start = page.getByRole('button', { name: /เริ่ม|ทำชุดนี้/ }).first();
  const desk = page.getByRole('button', { name: WRITE });
  await expect(start.or(desk).first()).toBeVisible();
  if (!(await desk.isVisible())) await start.click();
  await expect(desk).toBeVisible();
}
const pad = (page) => page.locator('.vmx-hand-pad');
async function openPad(page) {
  await page.getByRole('button', { name: WRITE }).click();
  await expect(page.getByText(/กำลังเตรียมช่องเขียน/)).toHaveCount(0);
  await pad(page).evaluate((el) => el.scrollIntoView({ block: 'center' }));
}
/** A line across the paper at `down` of the part on the screen (0 top, 1 bottom). */
async function line(page, down) {
  const at = await pad(page).evaluate((el, share) => {
    const r = el.getBoundingClientRect();
    const top = Math.max(r.top, 0);
    const bottom = Math.min(r.bottom, innerHeight);
    return { x: r.left, w: r.width, y: top + (bottom - top) * share };
  }, down);
  await page.mouse.move(at.x + 40, at.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(at.x + 40 + ((at.w - 80) * i) / 8, at.y + (i % 2) * 6);
  await page.mouse.up();
}
/** What is on the paper: how many bands of ink from top to bottom, and how far to the right the ink goes (0 to 1). */
const inkOf = (page) => pad(page).evaluate((c) => {
  const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  const rows = new Set();
  let right = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] < 90) { const n = i / 4; rows.add(Math.floor(n / c.width)); right = Math.max(right, (n % c.width) / c.width); }
  const sorted = [...rows].sort((a, b) => a - b);
  return { lines: sorted.filter((y, i) => i === 0 || y - sorted[i - 1] > 12).length, right: Math.round(right * 100) / 100 };
});
async function goNext(page) {
  await page.locator('.vmx-exam-next').click();
  const skip = page.getByRole('button', { name: 'ข้ามไปข้อถัดไป' });
  await expect(skip.or(page.locator('.vmx-exam-prev:enabled')).first()).toBeVisible();
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('.vmx-exam-prev')).toBeEnabled();
}

test('ink stays: out of full screen, on a narrower screen, over the next question, after a reload', async ({ page }) => {
  await openEssays(page);
  await openPad(page);
  await line(page, 0.2);
  await page.getByRole('button', { name: 'เต็มจอ', exact: true }).click();
  await expect(page.locator('.vmx-hand.is-fullscreen')).toBeVisible();
  await line(page, 0.9);
  expect((await inkOf(page)).lines).toBe(2);
  await page.getByRole('button', { name: 'ออกจากเต็มจอ' }).click();
  await expect(page.locator('.vmx-hand.is-fullscreen')).toHaveCount(0);
  await expect.poll(async () => (await inkOf(page)).lines, { message: 'the low line was cut off with full screen' }).toBe(2);
  const { right } = await inkOf(page);

  await page.setViewportSize({ width: 320, height: 640 });
  await expect.poll(async () => (await inkOf(page)).right, { message: 'the right of the ink was cut off on a narrower screen' }).toBeCloseTo(right, 1);
  expect((await inkOf(page)).lines).toBe(2);
  await page.setViewportSize(PHONE);

  await goNext(page);
  await page.waitForTimeout(200); // a second move within 120 ms is taken for a double tap
  await page.locator('.vmx-exam-prev').click();
  await expect(pad(page), 'the paper with ink on it did not open again').toBeVisible();
  await expect.poll(async () => (await inkOf(page)).lines).toBe(2);

  await page.reload();
  await expect(pad(page), 'the reload lost the ink').toBeVisible();
  await expect.poll(async () => (await inkOf(page)).lines).toBe(2);
});

test('a set opened from a link goes on after a reload, with what was typed and where', async ({ page }) => {
  await openEssays(page);
  const box = page.getByRole('textbox', { name: 'คำตอบของคุณ' });
  await box.fill('The first answer');
  await goNext(page);
  await page.waitForTimeout(200);
  await box.fill('The second');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('vmx-inflight-exam:guest') || '')).toContain('The second');
  await page.reload();
  await expect(box, 'the set began again from nothing').toHaveValue('The second');
  await page.locator('.vmx-exam-prev').click();
  await expect(box).toHaveValue('The first answer');
});

test('an exam handed in with ink that never became text says which question', async ({ page }) => {
  await openEssays(page);
  await openPad(page);
  await line(page, 0.4);
  await page.locator('.vmx-exam-next').click();
  await expect(page.getByText('ลายมือยังไม่ได้แปลงเป็นข้อความ')).toBeVisible();
  await page.getByRole('button', { name: 'ข้ามไปข้อถัดไป' }).click();
  await expect(page.locator('.vmx-exam-prev')).toBeEnabled();
  await page.waitForTimeout(200);
  await page.locator('.vmx-exam-next').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'ส่งข้อสอบ', exact: true })).toBeVisible();
  await expect(dialog).toContainText('ข้อ 1 มีลายมือที่ยังไม่ได้แปลงเป็นข้อความ');
});

test('ink becomes text for the student to correct; refused, it stays and the reason is told', async ({ page }) => {
  let reply = { status: 403, body: { error: 'Chula accounts only' } };
  let sent = null;
  await page.route('**/api/transcribe-handwriting', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: reply.status, contentType: 'application/json', body: JSON.stringify(reply.body) });
  });
  await openEssays(page);
  await openPad(page);
  await line(page, 0.2);
  await line(page, 0.8);
  const turn = page.getByRole('button', { name: 'แปลงเป็นข้อความ', exact: true });
  await turn.click();
  await expect(page.getByText('แปลงลายมือได้เฉพาะบัญชีจุฬาฯ')).toBeVisible();
  expect((await inkOf(page)).lines).toBe(2);
  const size = await page.evaluate(async ({ mime, image }) => { const i = new Image(); i.src = `data:${mime};base64,${image}`; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, sent);
  expect(size[1] / size[0], 'both lines are in the picture that is read').toBeGreaterThan(0.4);

  reply = { status: 200, body: { text: 'The middle ear' } };
  await turn.click();
  await expect(page.getByText('ตรวจคำที่อ่านผิดก่อนส่ง')).toBeVisible();
  await expect.poll(async () => (await inkOf(page)).lines).toBe(0);
  await page.getByRole('button', { name: 'พิมพ์ตอบ', exact: true }).click();
  await expect(page.getByLabel('คำตอบของคุณ')).toHaveValue('The middle ear');
});

test('a dictated sentence is written once, and the microphone stays with its question', async ({ page }) => {
  await openEssays(page, () => {
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14; SM-A556E) AppleWebKit/537.36 Chrome/143 Mobile Safari/537.36' });
    window.ears = [];
    window.webkitSpeechRecognition = class {
      constructor() { window.ears.push(this); }
      start() { this.on = true; }
      stop() { this.on = false; }
      abort() { this.on = false; }
    };
    delete window.SpeechRecognition;
    window.hear = (...said) => {
      const ear = window.ears.at(-1);
      ear.onresult({ resultIndex: 0, results: said.map((transcript) => Object.assign([{ transcript }], { isFinal: true })) });
    };
    window.sentenceOver = () => { const ear = window.ears.at(-1); ear.on = false; ear.onend(); };
  });
  await page.getByRole('button', { name: /^(พูด|พูดเพื่อแปลงเป็นข้อความ)$/ }).first().click();
  await page.evaluate(() => { window.hear('the', 'the middle', 'the middle ear'); window.sentenceOver(); });
  const box = page.locator('textarea').first();
  await expect(box).toHaveValue('the middle ear');
  await page.evaluate(() => { window.hear('is'); window.hear('is', 'is full'); window.sentenceOver(); });
  await expect(box).toHaveValue('the middle ear is full');
  await goNext(page);
  await page.evaluate(() => { for (const ear of window.ears) { ear.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'late words' }], { isFinal: true })] }); ear.onend?.(); } });
  expect(await page.evaluate(() => window.ears.filter((e) => e.on).length), 'the microphone is still on').toBe(0);
  await expect(page.locator('textarea').first()).toHaveValue('');
});

test('nothing of the question shows under or beside the row of buttons', async ({ page }) => {
  await openEssays(page);
  for (const where of [0.4, 1]) {
    await page.evaluate((share) => window.scrollTo(0, document.documentElement.scrollHeight * share), where);
    const found = await page.evaluate(() => {
      const row = document.querySelector('.vmx-exam-actions');
      const box = row.getBoundingClientRect();
      const wide = document.documentElement.clientWidth;
      const out = [];
      // The right edge is read from the box alone: Firefox lays its scroll bar over the last 12 px, and a point there finds the bar.
      for (let y = Math.ceil(box.top) + 2; y < innerHeight; y += 6) for (const x of [2, 12, wide / 2, wide - 24]) if (!row.contains(document.elementFromPoint(x, y))) out.push([Math.round(x), y]);
      return { leaks: out, sides: [Math.round(box.left), Math.round(wide - box.right)] };
    });
    expect(found.sides, 'px between the row and the left and right edge of the screen').toEqual([0, 0]);
    expect(found.leaks, 'points of the page showing round the buttons').toEqual([]);
  }
});

test('at 320 px in English the tools and the three buttons below keep inside their rows', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openEssays(page);
  await page.getByRole('switch', { name: 'ภาษาอังกฤษ' }).first().click();
  await expect(page.getByRole('button', { name: 'Photo', exact: true })).toBeVisible();
  const cut = await page.evaluate(() => [...document.querySelectorAll('.vmx-exam-actions button, .vmx-desk button')].map((b) => {
    const r = b.getBoundingClientRect();
    return [b.textContent.trim(), r.left < 0, r.right > innerWidth, b.scrollWidth > b.clientWidth + 1];
  }).filter((x) => x.slice(1).some(Boolean)));
  expect(cut).toEqual([]);
});
