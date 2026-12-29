// The sheet of past chats: they stand on this device only, so nothing in it may lose one by a slip of the finger.
import { test, expect, ask, openPastChats, pastChats } from './lib/fixtures.mjs';

async function twoChats(page) {
  for (const text of ['ขนาดยา meloxicam ในสุนัข', 'แยก parvo กับ distemper ยังไง']) {
    await ask(page, text);
    await expect(page.getByRole('table')).toBeVisible();
    await page.getByRole('button', { name: 'แชทใหม่' }).click();
  }
  await openPastChats(page);
  await expect(pastChats(page).locator('.hist-open')).toHaveCount(2);
}

test('a chat taken out keeps its row with the way back', async ({ site: { page } }) => {
  await twoChats(page);
  const titles = () => pastChats(page).locator('.hist-open .hist-title').allTextContents();
  const before = await titles();
  await pastChats(page).getByRole('button', { name: /^ลบ แยก parvo/ }).click();
  await expect(pastChats(page).locator('.hist-open')).toHaveCount(1);
  await pastChats(page).getByRole('button', { name: 'เอาคืน' }).click();
  await expect.poll(titles).toEqual(before);
  await page.reload();
  await openPastChats(page);
  await expect.poll(titles).toEqual(before);
});

test('taking out all of them asks first', async ({ site: { page } }) => {
  await twoChats(page);
  await pastChats(page).getByRole('button', { name: 'ลบทั้งหมด' }).click();
  await expect(pastChats(page)).toContainText('ลบบทสนทนาทั้งหมด 2 รายการ');
  await pastChats(page).getByRole('button', { name: 'ไม่ลบ' }).click();
  await expect(pastChats(page).locator('.hist-open')).toHaveCount(2);
  await pastChats(page).getByRole('button', { name: 'ลบทั้งหมด' }).click();
  await pastChats(page).getByRole('group', { name: 'ลบทั้งหมด' }).getByRole('button', { name: 'ลบทั้งหมด' }).click();
  await expect(pastChats(page)).toHaveCount(0);
  await openPastChats(page);
  await expect(pastChats(page)).toContainText('ยังไม่มีบทสนทนา');
});

test('Back closes the sheet and stays in the chat, and closing it by hand leaves nothing for Back to do', async ({ site: { page } }) => {
  await ask(page, 'อธิบาย VHS แบบเข้าใจง่าย');
  await expect(page.getByRole('table')).toBeVisible();
  const entries = await page.evaluate(() => history.length);
  await openPastChats(page);
  await page.goBack();
  await expect(pastChats(page)).toHaveCount(0);
  await expect(page.getByRole('table')).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await openPastChats(page);
    await page.keyboard.press('Escape');
    await expect(pastChats(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'ประวัติ' })).toBeFocused();
  }
  await expect.poll(() => page.evaluate(() => history.length)).toBe(entries + 1);
  await page.reload();
  await expect(page.getByRole('table')).toBeVisible();
});

test('a past chat opens on its last question, and a refresh stays in it', async ({ site: { page } }) => {
  await twoChats(page);
  await pastChats(page).getByRole('button', { name: /^ขนาดยา meloxicam/ }).click();
  await expect(pastChats(page)).toHaveCount(0);
  await expect(page.locator('.msg-user')).toHaveText('ขนาดยา meloxicam ในสุนัข');
  await page.reload();
  await expect(page.locator('.msg-user')).toHaveText('ขนาดยา meloxicam ในสุนัข');
});
