// A chat from the first question to the list of past ones, and the ways a student leaves it half done.
import { test, expect, ask, openPastChats, pastChats } from './lib/fixtures.mjs';

const QUESTION = 'ระยะฟักตัวของโรคพิษสุนัขบ้าในสุนัขนานแค่ไหน';

test('an answer comes with its table and its sources, and stands after a refresh', async ({ site: { page } }) => {
  await ask(page, QUESTION);
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: /แหล่งที่มา 3/ }).click();
  await expect(page.locator('.source')).toHaveCount(3);
  await page.reload();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.locator('.msg-user')).toHaveText(QUESTION);
});

test('a new chat starts empty, and a refresh does not bring the old one back into it', async ({ site: { page } }) => {
  await ask(page, QUESTION);
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: 'แชทใหม่' }).click();
  await expect(page.getByRole('heading', { name: /ถามให้/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /ถามให้/ })).toBeVisible();
  await openPastChats(page);
  await expect(pastChats(page).locator('.hist-open')).toHaveCount(1);
});

test('a question that failed says so, and the button asks it again', async ({ site: { page, server } }) => {
  server.mode = 'fail';
  await ask(page, QUESTION);
  await expect(page.getByRole('alert')).toContainText('ระบบตอบไม่ได้ในตอนนี้');
  server.mode = 'ask';
  await page.getByRole('button', { name: 'ลองอีกครั้ง' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.locator('.msg-user')).toHaveCount(1);
});

test('asked again, a question goes with its picture', async ({ site: { page, server } }) => {
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(5, 5, 30, 20); return c.toDataURL('image/png').split(',')[1]; });
  await page.locator('input[type=file]').setInputFiles({ name: 'slide.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.getByAltText('รูปที่แนบ')).toBeVisible();
  server.mode = 'fail';
  await ask(page, 'รูปนี้คืออะไร');
  await expect(page.getByRole('alert')).toBeVisible();
  server.mode = 'ask';
  await page.getByRole('button', { name: 'ลองอีกครั้ง' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  expect(server.asked).toHaveLength(2);
  expect(server.asked[0].image?.data).toBeTruthy();
  expect(server.asked[1].image).toEqual(server.asked[0].image);
  // The picture that was sent opens over the whole screen, and Back closes it without leaving the talk. Safari on the
  // iPhone does not focus a button that is tapped: the focus still goes back to it, not to the top of the page.
  await page.evaluate(() => document.addEventListener('mousedown', (event) => event.preventDefault(), { capture: true, once: true }));
  await page.getByRole('button', { name: 'เปิดรูปที่ส่งเต็มจอ' }).click();
  const sheet = page.getByRole('dialog', { name: 'ภาพขยาย' });
  await expect(sheet.getByRole('button', { name: 'ปิด' })).toBeFocused();
  await sheet.getByRole('application').press('+');
  await expect(sheet.locator('.pic-sheet-stage[data-near]')).toBeVisible();
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator('.msg-user')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'เปิดรูปที่ส่งเต็มจอ' })).toBeFocused();
});

test('a practice question says which answer was right', async ({ site: { page, server } }) => {
  server.mode = 'quiz';
  await ask(page, 'ขอข้อสอบ COM5 1 ข้อ');
  await page.getByRole('button', { name: /Parvovirus/ }).click();
  await expect(page.locator('.quiz-verdict')).toHaveText('ยังไม่ใช่ คำตอบคือ A');
  await page.getByRole('button', { name: 'ดูผล' }).click();
  await expect(page.locator('.quiz-score')).toHaveText('ได้ 0 จาก 1 ข้อ');
});

test('without a connection the box waits and says why', async ({ site: { page }, context }) => {
  await expect(page.locator('#composer-input')).toBeEnabled();
  await context.setOffline(true);
  await expect(page.getByText('ออฟไลน์อยู่')).toBeVisible();
  await expect(page.locator('#composer-input')).toBeDisabled();
  await context.setOffline(false);
  await expect(page.locator('#composer-input')).toBeEnabled();
});

test.describe('while the answer is being written', () => {
  test.use({ byHand: true });
  const say = (page, text) => page.evaluate((t) => window.__answer.say('delta', { text: t }), text);

  test('it is read as it comes, and stops where it is stopped', async ({ site: { page } }) => {
    await ask(page, QUESTION);
    await say(page, 'ตั้งแต่ 2 สัปดาห์');
    await expect(page.locator('.msg-ai')).toContainText('ตั้งแต่ 2 สัปดาห์');
    await page.getByRole('button', { name: 'หยุด', exact: true }).click();
    await expect(page.locator('.msg-ai')).toContainText('หยุดแล้ว');
    await expect(page.getByRole('button', { name: 'ตอบใหม่' })).toBeVisible();
  });

  test('a new chat in the middle of an answer keeps the question and what was written', async ({ site: { page } }) => {
    await ask(page, QUESTION);
    await say(page, 'ตั้งแต่ 2 สัปดาห์');
    await expect(page.locator('.msg-ai')).toContainText('ตั้งแต่ 2 สัปดาห์');
    await page.getByRole('button', { name: 'แชทใหม่' }).click();
    await openPastChats(page);
    await pastChats(page).locator('.hist-open').click();
    await expect(page.locator('.msg-user')).toHaveText(QUESTION);
    await expect(page.locator('.msg-ai')).toContainText('ตั้งแต่ 2 สัปดาห์');
    await expect(page.locator('.msg-ai')).toContainText('หยุดแล้ว');
  });

  test('a refresh before the answer keeps the question, with a button that asks it again', async ({ site: { page } }) => {
    await ask(page, QUESTION);
    await expect(page.getByRole('button', { name: 'หยุด', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.locator('.msg-user')).toHaveText(QUESTION);
    await page.getByRole('button', { name: 'ถามอีกครั้ง' }).click();
    await say(page, 'ตั้งแต่ 2 สัปดาห์');
    await page.evaluate(() => window.__answer.end());
    await expect(page.locator('.msg-ai')).toContainText('ตั้งแต่ 2 สัปดาห์');
    await expect(page.locator('.msg-ai')).not.toContainText('หยุดแล้ว');
    expect((await page.evaluate(() => window.__answer.asked)).map((q) => q.messages.at(-1).content)).toEqual([QUESTION]);
  });

  test('the list of past chats keeps its focus while words arrive under it', async ({ site: { page } }) => {
    await ask(page, QUESTION);
    await say(page, 'ตั้งแต่ ');
    await openPastChats(page);
    // the sheet takes the focus a frame after it opens
    await expect.poll(() => pastChats(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
    const row = pastChats(page).locator('.hist-open');
    await row.focus();
    await say(page, '2 สัปดาห์');
    await expect(page.locator('.msg-ai')).toContainText('2 สัปดาห์');
    expect(await row.evaluate((el) => el === document.activeElement), 'the row still has the focus').toBe(true);
  });

  test('the chat on screen, taken off the list, does not come back when its answer ends', async ({ site: { page } }) => {
    await ask(page, QUESTION);
    await say(page, 'ตั้งแต่ 2 สัปดาห์');
    await openPastChats(page);
    await pastChats(page).getByRole('button', { name: /^ลบ ระยะ/ }).click();
    await pastChats(page).getByRole('button', { name: 'ปิด' }).click();
    await expect(page.getByRole('heading', { name: /ถามให้/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'หยุด', exact: true })).toHaveCount(0);
    await openPastChats(page);
    await expect(pastChats(page)).toContainText('ยังไม่มีบทสนทนา');
  });

  test('taken back, it holds the words that had arrived', async ({ site: { page } }) => {
    await ask(page, QUESTION);
    await say(page, 'ตั้งแต่ 2 สัปดาห์');
    await expect(page.locator('.msg-ai')).toContainText('ตั้งแต่ 2 สัปดาห์');
    await openPastChats(page);
    await pastChats(page).getByRole('button', { name: /^ลบ ระยะ/ }).click();
    await pastChats(page).getByRole('button', { name: 'เอาคืน' }).click();
    await pastChats(page).locator('.hist-open').click();
    await expect(page.locator('.msg-user')).toHaveText(QUESTION);
    await expect(page.locator('.msg-ai')).toContainText('ตั้งแต่ 2 สัปดาห์');
  });
});

test('Back closes the voice call and leaves the chat as it was', async ({ site: { page } }) => {
  await ask(page, QUESTION);
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: 'คุยด้วยเสียง' }).click();
  await expect(page.locator('.voice')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.voice')).toHaveCount(0);
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.locator('.msg-user')).toHaveCount(1);
});

test('Back at the very moment the voice call is drawn closes it too', async ({ site: { page } }) => {
  await ask(page, QUESTION);
  await expect(page.getByRole('table')).toBeVisible();
  // As early as a Back can come: with the call on the page and nothing behind it started yet.
  await page.evaluate(() => {
    const seen = new MutationObserver(() => {
      if (!document.querySelector('.voice')) return;
      seen.disconnect();
      window.backAt = performance.now();
      history.back();
    });
    seen.observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole('button', { name: 'คุยด้วยเสียง' }).click();
  await expect.poll(() => page.evaluate(() => window.backAt > 0)).toBe(true);
  await expect(page.locator('.voice')).toHaveCount(0);
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.locator('.msg-user')).toHaveCount(1);
});
