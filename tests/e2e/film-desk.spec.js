// The student's own DICOM file on the light box of the Practical Imaging Lab
// (components/film/FilmDesk.jsx): it opens on any phone, and what is tapped is measured right.
import { test, expect } from './fixtures.js';
import dicomParser from 'dicom-parser';
import { readFile } from 'node:fs/promises';
import { dicomFile } from '../helpers/dicom-file.mjs';

const WIDE = 400;
const HIGH = 500;
/** A film of soft grey steps, 0.15 mm to the pixel at the plate. */
function film(name, more = []) {
  const pixels = Buffer.alloc(WIDE * HIGH * 2);
  for (let y = 0; y < HIGH; y += 1) for (let x = 0; x < WIDE; x += 1) pixels.writeUInt16LE(300 + ((x >> 3) * 53 + (y >> 3) * 31) % 3000, (y * WIDE + x) * 2);
  return { name, mimeType: 'application/dicom', buffer: dicomFile({ rows: HIGH, columns: WIDE, pixels, more: [[0x0018, 0x1164, 'DS', '0.15\\0.15'], [0x0010, 0x0010, 'PN', 'OWNER^NAME'], ...more] }) };
}
const desk = (page) => page.locator('.vmx-film-desk');
const pane = (page) => page.locator('.vmx-desk-pane[data-shown]');
const layer = (page) => pane(page).locator('.vmx-film-layer');
const button = (page, name) => desk(page).getByRole('button', { name, exact: true });

async function openLab(page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('vmx-selected-year', '"5"');
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', 'declined');
    } catch { /* about:blank */ }
  });
  await page.goto('/#lab');
  await expect(page.locator('input[type="file"][accept*="dcm"]')).toBeAttached();
}
async function openFiles(page, files) {
  await openLab(page);
  await page.locator('input[type="file"][accept*="dcm"]').setInputFiles(files);
  await expect(page.locator('.vmx-film-desk canvas[data-ready]')).toHaveCount(files.length);
}
/**
 * Taps the film at one of its own pixels, once the film stands still: choosing a tool gives the film less room, it is
 * fitted again on the next frame, and a place read before that is another pixel by the time the tap lands.
 */
async function tapFilm(page, x, y) {
  const at = await layer(page).evaluate(async (el, spot) => {
    const frame = () => new Promise((next) => { requestAnimationFrame(next); });
    let b = el.getBoundingClientRect();
    for (let same = 0; same < 3;) {
      await frame();
      const now = el.getBoundingClientRect();
      same = now.left === b.left && now.top === b.top && now.width === b.width ? same + 1 : 0;
      b = now;
    }
    return { x: b.left + (b.width * spot.x) / spot.wide, y: b.top + (b.height * spot.y) / spot.high };
  }, { x, y, wide: WIDE, high: HIGH });
  await page.mouse.click(at.x, at.y);
}
const dots = (page) => pane(page).locator('.vmx-desk-dot');

// The viewer drew a film as a floating point WebGL texture. A phone whose graphics chip cannot smooth those showed it
// black, with every tool ready around it (24 Dec 2026).
test('a film shows on a phone whose graphics chip has no smoothing of floating point textures', async ({ page }) => {
  await page.addInitScript(() => {
    for (const Kind of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      if (!Kind) continue;
      const ask = Kind.prototype.getExtension;
      Kind.prototype.getExtension = function (name) { return /float_linear/.test(name) ? null : ask.call(this, name); };
    }
  });
  await openLab(page);
  await page.locator('input[type="file"][accept*="dcm"]').setInputFiles([film('grey.dcm')]);
  await expect(page.getByText(/400 × 500 (พิกเซล|pixels)/).first()).toBeVisible();
  const greys = async () => {
    const shot = await page.locator('canvas').filter({ visible: true }).first().screenshot();
    return page.evaluate(async (base64) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const pen = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height }).getContext('2d');
      pen.drawImage(bitmap, 0, 0);
      const middle = pen.getImageData(bitmap.width * 0.3, bitmap.height * 0.3, bitmap.width * 0.4, bitmap.height * 0.4).data;
      return new Set(middle.filter((_, i) => i % 4 === 0)).size;
    }, shot.toString('base64'));
  };
  await expect.poll(greys, { message: 'the film has its greys' }).toBeGreaterThan(20);
});

test('taps measure in the size the file gives, a point is moved under the magnifier, and undo takes it back', async ({ page }) => {
  await openFiles(page, [film('own.dcm')]);
  await button(page, 'ระยะ').click();
  await expect(desk(page).getByText('แตะปลายข้างหนึ่ง')).toBeVisible();
  await tapFilm(page, 100, 200);
  await expect(desk(page).getByText('แตะปลายอีกข้าง')).toBeVisible();
  await tapFilm(page, 300, 200);
  await expect(dots(page)).toHaveCount(2);
  const long = desk(page).locator('.vmx-desk-big');
  await expect(long).toHaveText(/^(2\.9|3\.0|3\.1) cm$/); // 200 pixels of 0.15 mm
  await expect(desk(page).getByText(/วัดที่แผ่นรับภาพ/)).toBeVisible();

  const box = await dots(page).nth(1).boundingBox();
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x - 30, at.y, { steps: 4 });
  await expect(pane(page).locator('.vmx-desk-glass')).toBeVisible();
  await page.mouse.up();
  await expect(pane(page).locator('.vmx-desk-glass')).toBeHidden();
  await expect(long).not.toHaveText(/^(2\.9|3\.0|3\.1) cm$/);
  await button(page, 'ย้อนหนึ่งจุด').click();
  await expect(long).toHaveText(/^(2\.9|3\.0|3\.1) cm$/);
  await button(page, 'ล้างที่วัดไว้').click();
  await expect(dots(page)).toHaveCount(0);
});

test('Norberg and the vertebral heart score are worked out from where the points were put', async ({ page }) => {
  await openFiles(page, [film('own.dcm', [[0x0010, 0x2201, 'LO', 'Feline']])]);
  await button(page, 'Norberg').click();
  // Heads 200 apart on one line; rims at 110 and 95 degrees from it.
  for (const [x, y] of [[300, 300], [100, 300], [334, 206], [91, 200]]) await tapFilm(page, x, y);
  const rows = desk(page).locator('.vmx-desk-scale p:not(.vmx-desk-axis) b');
  await expect(rows).toHaveCount(2);
  const degrees = (await rows.allTextContents()).map((t) => Number.parseInt(t, 10));
  expect(Math.abs(degrees[0] - 110), `left ${degrees[0]}`).toBeLessThanOrEqual(2);
  expect(Math.abs(degrees[1] - 95), `right ${degrees[1]}`).toBeLessThanOrEqual(2);

  await button(page, 'VHS').click();
  await expect(desk(page).getByText(/left mainstem bronchus/)).toBeVisible();
  for (const [x, y] of [[200, 150], [200, 350], [120, 260], [290, 260], [40, 60], [90, 60]]) await tapFilm(page, x, y);
  await expect(button(page, 'แมว')).toHaveAttribute('aria-pressed', 'true'); // the file says feline
  const score = async () => Number((await desk(page).locator('.vmx-desk-scale p:not(.vmx-desk-axis) b').textContent()));
  expect(Math.abs((await score()) - 7.4)).toBeLessThan(0.5); // (200 + 170) / 50
  await button(page, 'เพิ่มหนึ่งท่อน').click();
  await expect(desk(page).getByText('2 ท่อน')).toBeVisible();
  expect(Math.abs((await score()) - 14.8)).toBeLessThan(1);
});

test('the light changes the picture, the film is kept as a picture, and Back closes the film and its reader', async ({ page }) => {
  await openFiles(page, [film('own.dcm')]);
  const print = () => pane(page).locator('canvas[data-ready]').evaluate((c) => {
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i];
    return Math.round(sum / (data.length / 4));
  });
  if (!(await desk(page).getByRole('group', { name: 'แสงของฟิล์ม' }).isVisible())) await button(page, 'แสง').click();
  const auto = await print();
  await button(page, 'กลับขาวเป็นดำ').click();
  await expect.poll(print).toBe(255 - auto);
  await button(page, 'กลับขาวเป็นดำ').click();
  await button(page, 'ปอด').click();
  await expect.poll(print).toBeGreaterThan(auto + 20);

  const saved = page.waitForEvent('download');
  await button(page, 'บันทึกเป็นภาพ').click();
  const picture = await saved;
  expect(picture.suggestedFilename()).toBe('own.png');
  expect((await readFile(await picture.path())).subarray(1, 4).toString()).toBe('PNG');

  expect(page.workers().length).toBeGreaterThan(0);
  await page.goBack();
  await expect(desk(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Practical Imaging Lab' })).toBeVisible();
  await expect.poll(() => page.workers().length, { message: 'a closed film leaves no reader behind' }).toBe(0);
});

test('two films move together once they are linked, side by side on a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openFiles(page, [film('one.dcm'), film('two.dcm')]);
  const nearer = () => page.locator('.vmx-desk-pane .vmx-film-layer').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().width)));
  const [first, second] = await nearer();
  expect(Math.abs(first - second)).toBeLessThanOrEqual(1);
  await button(page, 'ให้สองฟิล์มเลื่อนไปด้วยกัน').click();
  await pane(page).locator('.vmx-film-stage').focus();
  await page.keyboard.press('+');
  await expect.poll(async () => { const [a, b] = await nearer(); return a > first * 1.1 && Math.abs(a - b) <= 1; }).toBe(true);
});

test('what the file says is listed with the owner first, and the copy leaves the owner out', async ({ page }) => {
  await openFiles(page, [film('own.dcm')]);
  await button(page, 'ข้อมูลในไฟล์').click();
  const facts = page.getByRole('dialog', { name: 'ข้อมูลในไฟล์' });
  await expect(facts.getByText('มีข้อมูลระบุตัวเจ้าของหรือสัตว์ 1 ช่อง')).toBeVisible();
  await expect(facts.locator('.vmx-facts-list > div').first()).toContainText('OWNER^NAME');
  await facts.getByRole('searchbox').fill('0028,0010');
  await expect(facts.locator('.vmx-facts-list > div')).toHaveCount(1);
  const saved = page.waitForEvent('download');
  await facts.getByRole('button', { name: 'บันทึกสำเนาที่ลบแล้ว' }).click();
  const copy = dicomParser.parseDicom(new Uint8Array(await readFile(await (await saved).path())));
  expect((copy.string('x00100010') || '').trim()).toBe('');
  expect(copy.uint16('x00280010')).toBe(HIGH);
  // Escape closes the list and leaves the film.
  await page.keyboard.press('Escape');
  await expect(facts).toHaveCount(0);
  await expect(desk(page)).toBeVisible();
});
