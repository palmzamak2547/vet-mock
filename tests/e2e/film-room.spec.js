// The Practical Imaging Lab opens on films out of published papers: one is read,
// answered and explained in a dark room of its own (components/film/FilmRoom.jsx).
import { test, expect } from './fixtures.js';
import { FILM_CASES } from '../../src/data/film-cases.js';

const SEAT = { 'vmx-selected-year': '"5"', 'vmx-seen-landing': '1', 'vmx-consent': 'declined' };
const room = (page) => page.getByRole('dialog');
const stage = (page) => page.locator('.vmx-film-stage');

async function openLab(page, more = {}) {
  await page.addInitScript((kept) => {
    if (sessionStorage.getItem('film-seated')) return;
    sessionStorage.setItem('film-seated', '1');
    for (const [k, v] of Object.entries(kept)) localStorage.setItem(k, v);
  }, { ...SEAT, ...more });
  await page.goto('/#lab');
  await expect(page.locator('.vmx-film-hung li').first()).toBeVisible();
}
const openFilm = async (page, i) => {
  await page.locator('.vmx-film-hung li button').nth(i).click();
  await expect(room(page)).toBeVisible();
  await expect(room(page).locator('.vmx-film-layer > img')).toHaveAttribute('data-ready', 'true');
};
/** Where a spot of the film (per cent of it) lies on the screen. */
const spotOnScreen = (page, m) => page.locator('.vmx-film-layer').evaluate((el, at) => {
  const b = el.getBoundingClientRect();
  return { x: b.left + (b.width * at.x) / 100, y: b.top + (b.height * at.y) / 100 };
}, m);

// The paper and its licence are two links in one line of small print: each a finger tall, neither on the other.
async function linksForAFinger(links) {
  await expect(links).toHaveCount(2);
  const [a, b] = await links.evaluateAll((all) => all.map((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: Math.round(r.height) }; }));
  for (const { height } of [a, b]) expect(height).toBeGreaterThanOrEqual(44);
  expect(b.left - a.right >= 8 || b.top - a.bottom >= -1, 'the two links stand apart').toBe(true);
}

test('a film is read: the place tapped, the finding shown in sight, the next film, and the wall keeps it', async ({ page }) => {
  await openLab(page);
  await openFilm(page, 0);
  const first = FILM_CASES[0];
  await expect(room(page).getByRole('heading', { level: 2 })).toContainText(/หมาพันธุ์ผสม/);
  const here = room(page).getByRole('button', { name: 'ตรงนี้' });
  await expect(here).toBeDisabled();
  await expect(room(page).getByText(first.find[0].slice(0, 12))).toHaveCount(0);

  const at = await spotOnScreen(page, first.marks[0]);
  await page.mouse.click(at.x, at.y);
  await expect(here).toBeEnabled();
  await here.click();
  await expect(room(page).getByText('อ่านถูก', { exact: true })).toBeVisible();
  await expect(room(page).getByRole('link', { name: /Abibe/ })).toHaveAttribute('href', `https://doi.org/${first.source.at}`);
  await linksForAFinger(room(page).locator('.vmx-film-source a'));

  // The film comes to its finding: the ring ends whole inside the window, larger than before.
  const ring = page.locator('.vmx-film-ring[data-now] > circle');
  await expect.poll(async () => {
    const [r, s] = await Promise.all([ring.boundingBox(), stage(page).boundingBox()]);
    return r.x >= s.x && r.y >= s.y && r.x + r.width <= s.x + s.width && r.y + r.height <= s.y + s.height && r.width > 100;
  }, { message: 'the ring stands whole in the window' }).toBe(true);

  // A wrong option says so, and what was chosen.
  await room(page).getByRole('button', { name: 'ฟิล์มต่อไป' }).click();
  const second = FILM_CASES[1];
  const wrong = second.answer === 0 ? 1 : 0;
  await room(page).locator('.vmx-film-options button').nth(wrong).click();
  await expect(room(page).getByText('ยังไม่ใช่', { exact: true })).toBeVisible();
  await expect(room(page).locator('.vmx-film-mine')).toContainText(second.options[wrong][0].slice(0, 8));

  // Back leaves the room, not the lab; the wall knows both readings, also after a reload.
  await page.goBack();
  await expect(room(page)).toHaveCount(0);
  await expect(page).toHaveURL(/#lab$/);
  const count = page.locator('.vmx-film-count i[data-read]');
  await expect(count).toHaveCount(2);
  await page.reload();
  await expect(count).toHaveCount(2);
  await expect(page.locator('.vmx-film-count i[data-read="right"]')).toHaveCount(1);
});

test('the room is dark in both designs, fits the screen, and the page behind it stands still', async ({ page, isMobile }) => {
  for (const design of ['glass', 'classic']) {
    await page.goto('about:blank');
    await openLab(page);
    await page.evaluate((d) => { localStorage.setItem('vmx-design', d); }, design);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-design', design);
    await openFilm(page, 0);
    const look = await room(page).evaluate((el) => {
      const s = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return { back: s.backgroundColor, corner: s.borderTopLeftRadius, whole: [b.left, b.top, innerWidth - b.right, innerHeight - b.bottom], wide: el.scrollWidth - el.clientWidth };
    });
    expect(look, design).toEqual({ back: 'rgb(0, 0, 0)', corner: '0px', whole: [0, 0, 0, 0], wide: 0 });
    if (!isMobile) {
      const at = await page.evaluate(() => scrollY);
      await page.mouse.move(...await room(page).getByRole('heading', { level: 2 }).evaluate((el) => { const b = el.getBoundingClientRect(); return [b.left + 5, b.top + 5]; }));
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(300); // nothing is to happen, so there is nothing to wait for
      expect(await page.evaluate(() => scrollY), 'the wall scrolls behind the room').toBe(at);
    }
    await page.goBack();
    await expect(room(page)).toHaveCount(0);
  }
});

test('the film comes closer under the hand and goes back whole', async ({ page }) => {
  await openLab(page);
  await openFilm(page, 1);
  const width = async () => Math.round((await page.locator('.vmx-film-layer').boundingBox()).width);
  const whole = await width();
  const back = page.getByRole('button', { name: 'ดูทั้งฟิล์ม' });
  await expect(back).toBeHidden();
  const box = await stage(page).boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.dblclick(x, y);
  await expect.poll(width).toBeGreaterThan(whole * 2);
  const left = async () => (await page.locator('.vmx-film-layer').boundingBox()).x;
  await expect(back).toBeVisible();
  let was = NaN;
  await expect.poll(async () => { const now = await left(); const still = now === was; was = now; return still; }).toBe(true);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 4 });
  await page.mouse.up();
  expect(Math.round(await left() - was), 'the film follows the finger').toBe(40);
  await back.click();
  await expect.poll(width).toBe(whole);
});

test('a film that cannot come says so and comes when asked again', async ({ page }) => {
  let lost = true;
  await page.route(`**/figures/film/${FILM_CASES[1].id}.webp`, (route) => (lost ? route.abort() : route.continue()));
  await openLab(page);
  await page.locator('.vmx-film-hung li button').nth(1).click();
  await expect(room(page).getByRole('alert')).toContainText('โหลดฟิล์มนี้ไม่ได้');
  lost = false;
  await room(page).getByRole('button', { name: 'ลองอีกครั้ง' }).click();
  await expect(room(page).locator('.vmx-film-layer > img')).toHaveAttribute('data-ready', 'true');
  await expect(room(page).getByRole('alert')).toHaveCount(0);
});
