import { test, expect } from './fixtures.js';
import { unzip } from '../unit/helpers/apkg.mjs';

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

// The connected-apps page: an Anki deck of the student's own questions, and the
// exam timetable in the calendar they already use, by the way that works on the
// device in hand.
const FEED = 'https://vetmock.com/api/calendar?year=4';
const SCIATIC = { id: 1, type: 'question', label: 'Sciatic', payload: { subject: 'surg2', id: 4 }, addedAt: 1 };

const seed = (page, more = {}) => page.addInitScript(({ pin, lang }) => {
  if (localStorage.getItem('connect-apps-seeded')) return;
  localStorage.setItem('connect-apps-seeded', '1');
  localStorage.setItem('vmx-selected-year', '4');
  localStorage.setItem('vmx-seen-landing', '1');
  localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  localStorage.setItem('vmx-pinboard', JSON.stringify([pin]));
  if (lang) localStorage.setItem('vmx-lang', JSON.stringify(lang));
}, { pin: SCIATIC, ...more });

const open = async (page, more) => {
  await seed(page, more);
  await page.goto('/app/connect', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
};
const pinned = (page) => page.getByRole('listitem').filter({ hasText: /ข้อที่ปักหมุด|Pinned questions/ });
const examCard = (page) => page.locator('article.vmx-conn-card', { hasText: /ตารางสอบในปฏิทินของคุณ|Exam schedule in your calendar/ });
/** The files inside a deck, read back from its bytes. */
const inside = async (stream) => [...unzip(Buffer.concat(await stream.toArray())).keys()];

test('the page has an address of its own, and the profile leads there', async ({ page }) => {
  await seed(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main')).toBeFocused();
  await page.getByRole('button', { name: /โปรไฟล์/ }).first().click();
  await page.getByRole('button', { name: /เชื่อมแอป/ }).first().click();
  const title = page.getByRole('heading', { level: 1, name: 'เชื่อมแอป' });
  await expect(title).toBeVisible();
  await expect(page).toHaveURL(/\/app\/connect$/);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(title).toBeVisible();
});

test('pinned questions become a deck Anki opens', async ({ page }) => {
  // What a browser with no share sheet for files does: it saves the deck.
  await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => false }); });
  await open(page);
  const row = pinned(page);
  await expect(row).toContainText('1 ข้อ');
  const [download] = await Promise.all([page.waitForEvent('download'), row.getByRole('button', { name: 'ส่งเข้า Anki' }).click()]);
  expect(download.suggestedFilename()).toBe('vetmock-pinned.apkg');
  expect(await inside(await download.createReadStream())).toEqual(expect.arrayContaining(['collection.anki2', 'media']));
  await expect(row.getByRole('status')).toContainText(/(บันทึกแล้ว|ดาวน์โหลดแล้ว) 1 การ์ด/);
});

test('on a phone that shares files the deck goes straight to the share sheet', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a computer downloads the deck');
  await page.addInitScript(() => {
    window.handed = [];
    Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async ({ files }) => { window.handed.push(files.map((f) => f.name)); } });
  });
  await open(page);
  const row = pinned(page);
  await row.getByRole('button', { name: 'ส่งเข้า Anki' }).click();
  await expect(row.getByRole('status')).toContainText('ส่งแล้ว 1 การ์ด');
  expect(await page.evaluate(() => window.handed)).toEqual([['vetmock-pinned.apkg']]);
});

test('the exam timetable: a computer follows it whole in each calendar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has its own way, below');
  await open(page);
  const card = examCard(page);
  await expect(card.getByRole('link', { name: 'Apple Calendar' })).toHaveAttribute('href', FEED.replace('https:', 'webcal:'));
  await expect(card.getByRole('link', { name: 'Google Calendar' })).toHaveAttribute('href', `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(FEED.replace('https:', 'webcal:'))}`);
  await expect(card.getByRole('link', { name: 'Outlook' })).toHaveAttribute('href', new RegExp(`addfromweb\\?url=${encodeURIComponent(FEED).replace(/[?.]/g, '\\$&')}`));
});

test('the exam timetable on an iPhone: one tap for Apple, paper by paper for Google', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a phone');
  await open(page);
  const card = examCard(page);
  await expect(card.getByRole('link', { name: 'Apple Calendar' })).toHaveAttribute('href', FEED.replace('https:', 'webcal:'));
  await card.getByRole('button', { name: 'Google Calendar' }).click();
  const papers = card.getByRole('link', { name: /^เพิ่ม .* ลง Google Calendar$/ });
  expect(await papers.count()).toBeGreaterThan(0);
  const paper = new URL(await papers.first().getAttribute('href'));
  expect(paper.origin + paper.pathname).toBe('https://calendar.google.com/calendar/render');
  expect(paper.searchParams.get('action')).toBe('TEMPLATE');
  expect(paper.searchParams.get('dates')).toMatch(/^\d{8}T\d{6}Z\/\d{8}T\d{6}Z$/);
  // An event added this way is a copy: a paper that moves later does not move in the calendar.
  await expect(card.getByText(/วิชาที่เพิ่มตรงนี้ไม่เปลี่ยนตามเมื่อตารางสอบเปลี่ยน/)).toBeVisible();
  // A link drawn as a button is a button, with no line under its word.
  expect(await papers.first().evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none');
});

test('an Android phone is not offered the calendar it does not have', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a phone');
  await page.addInitScript(() => {
    const say = (name, value) => Object.defineProperty(Navigator.prototype, name, { configurable: true, get: () => value });
    say('userAgent', 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36');
    say('platform', 'Linux armv81');
  });
  await open(page);
  const card = examCard(page);
  await expect(card.getByRole('button', { name: 'Google Calendar' })).toBeVisible();
  await expect(card.getByRole('link', { name: 'Apple Calendar' })).toHaveCount(0);
});

test('in English the whole page is English', async ({ page, isMobile }) => {
  await open(page, { lang: 'en' });
  await expect(page.getByRole('heading', { level: 1, name: 'Connect apps' })).toBeVisible();
  if (isMobile) await examCard(page).getByRole('button', { name: 'Google Calendar' }).click();
  await expect(examCard(page)).toBeVisible();
  await expect.poll(() => page.locator('.vmx-conn').evaluate((el) => el.innerText.split('\n').filter((l) => /[\u0E00-\u0E7F]/.test(l)))).toEqual([]);
});
