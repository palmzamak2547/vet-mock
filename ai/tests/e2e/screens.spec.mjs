// Every screen of the site at the widths it is read at: nothing runs off the side, and every key is a finger tall.
import { test, expect, ask, openPastChats, pastChats } from './lib/fixtures.mjs';

const SIZES = [[260, 442], [320, 568], [480, 960], [820, 1180], [1133, 687]];

// Runs in the page. A key inside a line of text may be as tall as its line.
function faults() {
  const out = [];
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) out.push(`the page is ${wide} px wider than the screen`);
  for (const el of document.querySelectorAll('button, .hdr a, a.btn, .chip-btn, .source a')) {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || el.matches('.cite, .hw')) continue;
    const r = el.getBoundingClientRect();
    const name = el.getAttribute('aria-label') || el.innerText.trim().slice(0, 30);
    if (Math.round(r.height) < 44 && getComputedStyle(el, '::after').content === 'none') out.push(`${name}: ${Math.round(r.height)} px tall`);
    if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name}: off the side`);
  }
  return out;
}
async function atEverySize(page, what) {
  const own = page.viewportSize();
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(faults), { message: `${what} at ${width}x${height}` }).toEqual([]);
  }
  await page.setViewportSize(own);
}

test('the first screen, an answer and the past chats fit every width', async ({ site: { page } }) => {
  await expect(page.getByRole('heading', { name: /ถามให้/ })).toBeVisible();
  await atEverySize(page, 'the first screen');
  await ask(page, 'ระยะฟักตัวของโรคพิษสุนัขบ้าในสุนัขนานแค่ไหน');
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: /แหล่งที่มา 3/ }).click();
  await atEverySize(page, 'an answer');
  await openPastChats(page);
  await atEverySize(page, 'the past chats');
  await pastChats(page).getByRole('button', { name: 'ลบทั้งหมด' }).click();
  await atEverySize(page, 'the question before all of them go');
  await pastChats(page).getByRole('button', { name: /^ลบ ระยะ/ }).click();
  await atEverySize(page, 'a chat taken out');
});

test('the theme that was chosen stands after a refresh', async ({ site: { page } }) => {
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  const first = await theme();
  await page.getByRole('button', { name: /^โหมด(มืด|สว่าง)$/ }).click();
  const other = first === 'dark' ? 'light' : 'dark';
  await expect.poll(theme).toBe(other);
  await page.reload();
  await expect.poll(theme).toBe(other);
});

test.describe('someone who has not signed in', () => {
  test.use({ as: 'visitor' });
  test('meets the sign-in card, not the box', async ({ site: { page } }) => {
    await expect(page.locator('.wall-card')).toBeVisible();
    await expect(page.locator('#composer-input')).toHaveCount(0);
    await atEverySize(page, 'the sign-in card');
  });
});
