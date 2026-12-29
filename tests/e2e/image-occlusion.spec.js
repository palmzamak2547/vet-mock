// A picture with covered names, from the file to the review: laid with one stroke, kept small, played, asked.
import { test, expect, PINNED_NOW } from './fixtures.js';
import { initCard } from '../../src/hooks/sm2.js';

test.use({ serviceWorkers: 'block' });

const PLATE = 'public/figures/plates/dog-skeleton-fce7a1c006.webp';
const tall = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="600"><rect width="300" height="600" fill="#bcd"/></svg>').toString('base64')}`;
const box = (id, slot, x, y, w, h, answer) => ({ id, slot, x, y, w, h, label: '', answer });
const HEART = { id: 80000, name: 'Heart', imageDataUrl: tall, createdAt: 1, lastOpened: 1, nextSlot: 2, masks: [box('a', 0, 0.1, 0.1, 0.5, 0.1, 'Aorta'), box('b', 1, 0.3, 0.7, 0.6, 0.2, 'Left ventricle')] };

async function open(page, { decks = [], path = '/app/tools/image-occlusion', keep = {} } = {}) {
  await page.route('**://*.supabase.co/**', (route) => route.abort());
  await page.addInitScript(({ decks, keep }) => {
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    if (!localStorage.getItem('vmx-image-occlusion-decks')) localStorage.setItem('vmx-image-occlusion-decks', JSON.stringify(decks));
    for (const [key, value] of Object.entries(keep)) localStorage.setItem(key, value);
  }, { decks, keep });
  await page.goto(path);
}
const kept = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vmx-image-occlusion-decks')));
const editor = (page) => page.getByRole('dialog', { name: 'แฟลชการ์ดปิดภาพ' });
/** One stroke of the mouse over the picture, in shares of the picture. */
async function stroke(page, from, to) {
  const at = await page.locator('.vmx-occ-layer img').boundingBox();
  await page.mouse.move(at.x + from[0] * at.width, at.y + from[1] * at.height);
  await page.mouse.down();
  await page.mouse.move(at.x + to[0] * at.width, at.y + to[1] * at.height, { steps: 4 });
  await page.mouse.up();
}

test('one stroke lays a box, its answer is typed at once, and a box without one is not lost', async ({ page }) => {
  await open(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'เลือกรูป', exact: true }).click();
  await (await chooser).setFiles(PLATE);
  await expect(page.locator('.vmx-occ-layer img')).toBeVisible();
  const answers = editor(page).getByRole('textbox', { name: /^คำตอบของกล่อง/ });
  await stroke(page, [0.8, 0.1], [0.95, 0.3]);
  await expect(answers).toHaveCount(1);
  await expect(answers.first()).toBeFocused();
  await page.keyboard.type('Skull');
  await stroke(page, [0.61, 0.1], [0.7, 0.33]);
  await expect(answers).toHaveCount(2);
  await editor(page).getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(editor(page)).toContainText('กล่อง 2 ยังไม่มีคำตอบ');
  await expect(answers.nth(1)).toBeFocused();
  await page.keyboard.type('Scapula');
  // The middle moves a box, a corner stretches it, and a deleted one comes back.
  await stroke(page, [0.65, 0.2], [0.45, 0.5]);
  await stroke(page, [0.5, 0.63], [0.6, 0.8]);
  await expect(answers).toHaveCount(2);
  await editor(page).getByRole('button', { name: 'ลบกล่อง 1', exact: true }).click();
  await expect(answers).toHaveCount(1);
  await editor(page).getByRole('button', { name: 'เลิกทำ' }).click();
  await expect(answers.first()).toHaveValue('Skull');
  await editor(page).getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'สร้างชุดใหม่', exact: true })).toBeFocused();
  const [{ masks }] = await kept(page);
  expect(masks.map((m) => m.answer)).toEqual(['Skull', 'Scapula']);
  const near = (value, want) => expect(Math.abs(value - want), `${value}, not ${want}`).toBeLessThan(0.02);
  near(masks[0].x, 0.8); near(masks[0].w, 0.15);
  near(masks[1].x, 0.41); near(masks[1].y, 0.4); near(masks[1].w, 0.19); near(masks[1].h, 0.4);
});

test('a photograph larger than the store of a browser is kept', async ({ page }) => {
  await open(page);
  const photo = await page.evaluate(() => {
    const small = Object.assign(document.createElement('canvas'), { width: 1600, height: 1200 });
    const grain = small.getContext('2d').createImageData(1600, 1200);
    for (let i = 0, n = 1; i < grain.data.length; i += 1) {
      n = (n * 48_271) % 2_147_483_647;
      grain.data[i] = i % 4 === 3 ? 255 : n % 256;
    }
    small.getContext('2d').putImageData(grain, 0, 0);
    const canvas = Object.assign(document.createElement('canvas'), { width: 4000, height: 3000 });
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, 4000, 3000);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  expect(photo.length, 'the file itself does not fit').toBeGreaterThan(5_242_880);
  await page.locator('.vmx-occ-page input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(photo, 'base64') });
  const picture = page.locator('.vmx-occ-layer img');
  await expect(picture).toBeVisible();
  await expect.poll(() => picture.evaluate((img) => [img.naturalWidth, img.naturalHeight])).toEqual([1600, 1200]);
  expect((await picture.getAttribute('src')).length).toBeLessThan(photo.length / 2);
});

test('a deck shows its boxes where they were laid, whatever the shape of its picture, and a tap plays it', async ({ page }) => {
  await open(page, { decks: [HEART] });
  const deck = page.getByRole('button', { name: 'เปิด deck Heart, 2 กล่อง', exact: true });
  await expect(deck.locator('.vmx-occ-box')).toHaveCount(2);
  const at = await deck.evaluate((card) => {
    const img = card.querySelector('img').getBoundingClientRect(), b = card.querySelectorAll('.vmx-occ-box')[1].getBoundingClientRect();
    return { shape: img.width / img.height, x: (b.left - img.left) / img.width, y: (b.top - img.top) / img.height, w: b.width / img.width };
  });
  expect(at.shape, 'the picture is pulled out of shape').toBeCloseTo(0.5, 1);
  for (const [key, want] of [['x', 0.3], ['y', 0.7], ['w', 0.6]]) expect(Math.abs(at[key] - want), key).toBeLessThan(0.02);

  // Every place the picture is seen at, frame by frame, from the tap on: it comes where it stays.
  await page.evaluate(() => {
    const places = window.__places = [];
    const look = () => {
      const img = document.querySelector('[role="dialog"] .vmx-occ-layer img');
      if (img?.checkVisibility({ visibilityProperty: true })) {
        const { left, top, width, height } = img.getBoundingClientRect();
        const place = [left, top, width, height].map(Math.round).join(' ');
        if (width && places.at(-1) !== place) places.push(place);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await deck.click();
  const play = page.getByRole('dialog', { name: 'Heart' });
  await expect(play.locator('.vmx-occ-layer img')).toBeVisible();
  await expect(play).not.toContainText('Aorta');
  await page.mouse.click(...await play.locator('.vmx-occ-layer img').evaluate((img) => { const r = img.getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.height * 0.15]; }));
  await expect(play).toContainText('Aorta');
  // On a busy machine all of this fits between two frames, and nothing has been looked at yet.
  const places = await page.evaluate(() => new Promise((seen) => requestAnimationFrame(() => requestAnimationFrame(() => seen(window.__places)))));
  expect(places, 'the picture jumped while it came').toHaveLength(1);
  await expect(play).toContainText('เปิดไป 1 จาก 2 กล่อง');
  await play.getByRole('button', { name: 'เปิดกล่อง 2', exact: true }).click();
  await expect(play).toContainText('Left ventricle');
  await play.getByRole('button', { name: 'ปิดกล่องใหม่' }).click();
  await expect(play).not.toContainText('Aorta');
  await page.goBack();
  await expect(play).toHaveCount(0);
  await expect(deck).toBeFocused();
  await expect(page).toHaveURL(/image-occlusion/);
});

test('the empty page is tried by touching it', async ({ page }) => {
  await open(page);
  const sample = page.locator('.vmx-occ-try');
  await expect(sample.locator('strong')).toHaveText('แตะกล่อง แล้วดูว่าทายถูกไหม');
  await sample.getByRole('button', { name: 'กล่อง 1', exact: true }).click();
  await expect(sample.locator('strong')).toHaveText('กะโหลก');
  await sample.getByRole('button', { name: 'กล่อง 5', exact: true }).click();
  await expect(sample.locator('strong')).toHaveText('กระดูกทิเบียและฟิบูลา');
  await expect(sample.getByRole('button', { pressed: true })).toHaveCount(2);
});

/** The review, with this one card two days late. */
async function review(page, id, { decks = [], cards = [] } = {}) {
  const day = 86_400_000, now = Date.parse(PINNED_NOW);
  const due = { ...initCard(id), totalReviews: 1, repetitions: 1, interval: 1, lastReview: now - 4 * day, nextReview: now - 2 * day };
  await open(page, { decks, path: '/app/review', keep: { 'vmx-sr-cards': JSON.stringify({ [id]: due }), 'vmx-user-flashcards': JSON.stringify(cards) } });
  await page.getByRole('button', { name: /^เริ่มทบทวน/ }).click();
}
/** Four grades that say when the card comes back, two or four to a row and as wide as the page, and the way out. */
async function graded(page) {
  const grades = page.locator('.vmx-sr-grade button');
  await expect(grades).toHaveCount(4);
  await expect(grades.nth(2)).toHaveText(/^Good\s*\d+ วัน$/);
  const [row, last] = [await page.locator('.vmx-sr-grade').boundingBox(), await grades.nth(3).boundingBox()];
  expect(row.x + row.width - last.x - last.width, 'the grades fill their row').toBeLessThan(2);
  await expect(page.getByRole('button', { name: 'หยุดและออก', exact: true })).toBeVisible();
  await grades.nth(2).click();
}

test('in the review only the box that is asked opens: the others are cards of the same round', async ({ page }) => {
  await review(page, HEART.id, { decks: [HEART] });
  const card = page.locator('.vmx-occ-card');
  await expect(card).toBeVisible();
  await expect(card.locator('.vmx-occ-box')).toHaveCount(2);
  await expect(card.locator('.is-asked')).toHaveCount(1);
  const [img, room] = [await card.locator('img').boundingBox(), page.viewportSize()];
  expect(img.height, 'a tall picture fits the screen').toBeLessThanOrEqual(room.height * 0.6);
  await card.getByRole('button', { name: 'เปิดเฉลยภาพ' }).click();
  await expect(card.locator('.is-asked')).toHaveClass(/is-open/);
  await expect(card.locator('.vmx-occ-box.is-open')).toHaveCount(1);
  await expect(card.locator('.vmx-occ-answer')).toHaveText(/^(Aorta|Left ventricle)$/);
  await graded(page);
});

test('a sentence with a gap is filled where the gap stands', async ({ page }) => {
  const id = 9_100_201;
  const card = { id, type: 'cloze', subject: 'epidemiology', clozeIdx: 1, fullText: 'ค่า {{c1::specificity}} สูง ช่วย {{c2::ยืนยัน}} โรค', front: 'ค่า [_____] สูง ช่วย ยืนยัน โรค', q: 'ค่า [_____] สูง ช่วย ยืนยัน โรค', back: 'ค่า specificity สูง ช่วย ยืนยัน โรค' };
  await review(page, id, { cards: [card] });
  const text = page.locator('.vmx-cloze');
  await expect(text.locator('.vmx-cloze-gap')).toHaveCount(1);
  await expect(text).not.toContainText('specificity');
  await page.getByRole('button', { name: 'แสดงคำตอบ', exact: true }).click();
  await expect(text).toHaveText('ค่า specificity สูง ช่วย ยืนยัน โรค');
  await expect(text.locator('mark')).toHaveText('specificity');
  await graded(page);
});
