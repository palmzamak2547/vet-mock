import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures.js';

// The pictures a student draws on, opened from a note (Palm's phone picture of 28 Dec 2026: one crude sheet filled the
// screen, its labels over each other; a wide sheet could not be brought closer and a closed board lost its drawing).
const open = async (page, size, look = {}) => {
  await page.setViewportSize(size);
  await page.addInitScript(([lang]) => {
    try {
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      if (lang) localStorage.setItem('vmx-lang', JSON.stringify(lang));
    } catch { /* no storage */ }
  }, [look.lang]);
  await page.goto('/?note=com5&topic=rabies');
  await page.getByRole('button', { name: look.lang === 'en' ? 'Draw on the exercise' : 'วาดบนแบบฝึก' }).click();
  const picker = page.getByRole('dialog', { name: look.lang === 'en' ? 'Pick a picture to draw on' : 'เลือกภาพเพื่อวาดทับ' });
  await expect(picker).toBeVisible();
  await page.evaluate(() => Promise.all([document.fonts.load('600 14px Sarabun', 'Aก'), document.fonts.ready]));
  await picker.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((x) => x.finished)));
  return picker;
};
const board = (page, name) => page.getByRole('dialog', { name, exact: true });
/** Where the picture stands on its stage, and how much is drawn on it. */
const stands = (page) => page.locator('.vmx-annot-stage').evaluate((stage) => {
  const room = stage.getBoundingClientRect(), [, draw] = stage.querySelectorAll('canvas'), box = draw.getBoundingClientRect();
  const ink = draw.getContext('2d').getImageData(0, 0, draw.width, draw.height).data;
  let inked = 0;
  for (let i = 3; i < ink.length; i += 4) if (ink[i]) inked += 1;
  return { over: Math.round(Math.max(room.left - box.left, room.top - box.top, box.right - room.right, box.bottom - room.bottom)), wide: Math.round(box.width), share: box.width / room.width, tall: box.height / room.height, inked };
});
const stroke = async (page) => {
  const box = await page.locator('.vmx-annot-stage').boundingBox();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.45, { steps: 6 });
  await page.mouse.up();
};

for (const [width, height] of [[390, 664], [480, 960], [820, 1180], [1133, 687]]) {
  test(`the sheets are seen side by side at ${width}, and a group is one tap away`, async ({ page }) => {
    const picker = await open(page, { width, height });
    const rows = await picker.locator('.vmx-sheet').evaluateAll((tiles) => {
      const list = tiles[0].closest('.vmx-sheets-list').getBoundingClientRect();
      const seen = tiles.map((tile) => tile.getBoundingClientRect()).filter((box) => box.top < list.bottom - 40);
      return { seen: seen.length, first: seen.filter((box) => Math.abs(box.top - seen[0].top) < 2).length, wide: tiles.filter((tile) => tile.scrollWidth > tile.clientWidth + 1).length };
    });
    expect(rows.first).toBeGreaterThanOrEqual(width > 980 ? 6 : width > 720 ? 4 : 2);
    expect(rows.seen).toBeGreaterThanOrEqual(4);
    expect(rows.wide).toBe(0);
    await picker.getByRole('button', { name: 'แผ่นจด' }).click();
    const last = picker.getByRole('button', { name: 'ฟันแมว' });
    await expect(last).toBeInViewport();
    await expect.poll(() => last.locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(200);
  });
}

test('a picked sheet stands whole on the board; what is drawn on it is there again after it was closed', async ({ page }) => {
  let picker = await open(page, { width: 390, height: 664 });
  await picker.getByRole('button', { name: 'ขาหน้าสุนัข 3 ด้าน' }).click();
  const sheet = board(page, 'ขาหน้าสุนัข 3 ด้าน');
  await expect(sheet.locator('.vmx-annot-layer img')).toBeVisible();
  await sheet.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((x) => x.finished)));
  const whole = await stands(page);
  expect(whole.over).toBeLessThanOrEqual(1);
  expect(Math.max(whole.share, whole.tall)).toBeGreaterThan(0.95);
  // The tools take two rows of a phone at most.
  expect(await sheet.getByRole('toolbar').evaluate((bar) => bar.offsetHeight)).toBeLessThanOrEqual(96);
  // Who made it, and where its parts are named.
  await expect(sheet.getByText('Heiko Stark')).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'ดูชื่อใน Atlas' })).toHaveAttribute('href', /^\/app\/atlas#specimen=canine-musculoskeletal-stark$/);
  await stroke(page);
  const { inked } = await stands(page);
  expect(inked).toBeGreaterThan(50);

  const saving = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'บันทึกเป็นรูป' }).click();
  const png = readFileSync(await (await saving).path()), size = await page.locator('.vmx-annot-stage canvas').first().evaluate((canvas) => [canvas.width, canvas.height]);
  expect(png.readUInt32BE(16)).toBe(size[0]);
  // The makers' line stands under the picture.
  expect(png.readUInt32BE(20)).toBeGreaterThan(size[1] + 20);

  await sheet.getByRole('button', { name: 'ปิด', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole('button', { name: 'วาดบนแบบฝึก' }).click();
  picker = page.getByRole('dialog', { name: 'เลือกภาพเพื่อวาดทับ' });
  await expect(picker.getByText('วาดไว้')).toHaveCount(1);
  await picker.getByRole('button', { name: /ขาหน้าสุนัข 3 ด้าน/ }).click();
  await expect.poll(async () => (await stands(page)).inked).toBe(inked);

  // On a screen of another size its lines are as wide as they were drawn.
  await sheet.getByRole('button', { name: 'ปิด', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.getByRole('button', { name: 'วาดบนแบบฝึก' }).click();
  await page.getByRole('dialog', { name: 'เลือกภาพเพื่อวาดทับ' }).getByRole('button', { name: /ขาหน้าสุนัข 3 ด้าน/ }).click();
  await expect.poll(async () => (await stands(page)).inked).toBe(inked);
});

test('two fingers bring a part of the sheet closer without leaving a mark, and one tap shows the whole again', async ({ page }) => {
  const picker = await open(page, { width: 480, height: 960 });
  await picker.getByRole('button', { name: 'สุนัขทั้งตัว' }).click();
  const sheet = board(page, 'สุนัขทั้งตัว');
  await expect(sheet.locator('.vmx-annot-layer img')).toBeVisible();
  await sheet.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((x) => x.finished)));
  const whole = await stands(page);
  await page.locator('.vmx-annot-stage').evaluate((stage) => {
    const [, draw] = stage.querySelectorAll('canvas'), box = stage.getBoundingClientRect(), y = box.top + box.height / 2;
    const say = (type, pointerId, x) => draw.dispatchEvent(new PointerEvent(type, { pointerId, pointerType: 'touch', clientX: box.left + x, clientY: y, buttons: 1, bubbles: true, cancelable: true }));
    // The first finger has begun a stroke when the second one lands.
    say('pointerdown', 11, 200); say('pointermove', 11, 190); say('pointermove', 11, 180);
    say('pointerdown', 12, 240);
    for (let i = 1; i <= 8; i += 1) { say('pointermove', 11, 180 - i * 10); say('pointermove', 12, 240 + i * 10); }
    say('pointerup', 11, 100); say('pointerup', 12, 320);
  });
  const near = await stands(page);
  expect(near.wide).toBeGreaterThan(whole.wide * 2.5);
  expect(near.inked).toBe(0);
  await expect(sheet.getByRole('button', { name: 'ย้อนเส้นล่าสุด' })).toBeDisabled();
  await stroke(page);
  expect((await stands(page)).inked).toBeGreaterThan(50);
  await sheet.getByRole('button', { name: 'ดูทั้งภาพ' }).click();
  expect((await stands(page)).wide).toBe(whole.wide);
  await expect(sheet.getByRole('button', { name: 'ดูทั้งภาพ' })).toHaveCount(0);
});

test('in English the forms are in English as well', async ({ page }) => {
  const picker = await open(page, { width: 390, height: 664 }, { lang: 'en' });
  await picker.getByRole('button', { name: 'Forms', exact: true }).click();
  await picker.getByRole('button', { name: 'Blood results' }).click();
  await expect(board(page, 'Blood results').locator('.vmx-annot-layer img')).toHaveAttribute('src', /^\/templates\/lab-en-/);
});
