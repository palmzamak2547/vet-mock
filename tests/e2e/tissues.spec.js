// The picture library at /app/tissues, its four shelves, its naming round, and the slide pictures under the notes that lead to it.
import { test, expect } from './fixtures.js';

const student = async (page) => page.addInitScript(() => {
  try {
    localStorage.setItem('vmx-selected-year', '2');
    localStorage.setItem('vmx-selected-phase', '"1-final"');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', '1');
  } catch { /* a page without storage */ }
});
const room = (page) => page.getByRole('dialog');
const large = (page) => page.locator('.vmx-pic-layer img[data-ready]');

test.beforeEach(async ({ page }) => { await student(page); });

test('a system, a tissue, its pictures; Back closes the picture and keeps the system', async ({ page }) => {
  await page.goto('/app/tissues');
  await page.getByRole('button', { name: 'กล้ามเนื้อ', exact: true }).click();
  await expect(page.locator('.vmx-tis-wall button')).toHaveCount(3);
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /กล้ามเนื้อเรียบ/ }).click();
  await expect(room(page)).toHaveAccessibleName('กล้ามเนื้อเรียบ');
  await expect(large(page)).toBeVisible();
  await page.getByRole('button', { name: 'ภาพถัดไป' }).click();
  await expect(room(page).locator('.vmx-drill-count')).toHaveText('2 / 5');
  await page.goBack();
  await expect(room(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'กล้ามเนื้อ', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('the second shelf: its own groups, its own round, and an address that opens on it', async ({ page }) => {
  await page.goto('/app/tissues');
  const shelves = page.getByRole('group', { name: 'เลือกชั้นภาพ' }).getByRole('button');
  await expect(shelves).toHaveCount(4);
  // On a phone a door shows one picture beside its name, from 760 px three over it, always inside the door.
  const { width, height } = page.viewportSize();
  for (const [size, pictures] of [[{ width: 320, height: 568 }, 1], [{ width: 820, height: 1180 }, 3]]) {
    await page.setViewportSize(size);
    await expect.poll(() => shelves.evaluateAll((doors, many) => doors.every((door) => {
      const box = door.getBoundingClientRect(), seen = [...door.querySelectorAll('img')].map((img) => img.getBoundingClientRect()).filter((img) => img.width);
      return seen.length === many && seen.every((img) => img.width > 30 && img.left >= box.left && img.right <= box.right);
    }), pictures), `${size.width}`).toBe(true);
  }
  await page.setViewportSize({ width, height });
  await shelves.nth(1).click();
  await expect(shelves.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'เชื้อในเลือด', exact: true }).click();
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /Trypanosoma/ }).first().click();
  await expect(large(page)).toBeVisible();
  await page.goBack();
  await expect(shelves.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'เชื้อในเลือด', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(shelves.nth(1)).toHaveAttribute('aria-pressed', 'true');
  // From the tissues, the address of a microbe opens its shelf and the picture over it.
  await shelves.nth(0).click();
  await page.goto('/app/study');
  await page.goto('/app/tissues#citrate');
  await expect(room(page)).toHaveAccessibleName('ทดสอบการใช้ citrate');
  await page.keyboard.press('Escape');
  await expect(shelves.nth(1)).toHaveAttribute('aria-pressed', 'true');
});

// The paper and its licence are two links in one line of small print: each a finger tall, neither on the other.
async function linksForAFinger(links) {
  await expect(links).toHaveCount(2);
  const [a, b] = await links.evaluateAll((all) => all.map((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: Math.round(r.height) }; }));
  for (const { height } of [a, b]) expect(height).toBeGreaterThanOrEqual(44);
  expect(b.left - a.right >= 8 || b.top - a.bottom >= -1, 'the two links stand apart').toBe(true);
}

test('the third shelf: a lesion says whose tissue it is, what its marks mean and which paper it comes from', async ({ page }) => {
  await page.goto('/app/tissues');
  const shelves = page.getByRole('group', { name: 'เลือกชั้นภาพ' }).getByRole('button');
  await shelves.nth(2).click();
  await expect(page.getByText('ภาพจริงจากงานวิจัยทางสัตวแพทย์')).toBeVisible();
  // A door is as tall as its own pictures and words, and the pictures on it stay round at every width.
  const { width, height } = page.viewportSize();
  for (const size of [{ width: 1133, height: 687 }, { width: 820, height: 1180 }, { width: 480, height: 960 }]) {
    await page.setViewportSize(size);
    await expect.poll(() => shelves.locator('img').evaluateAll((all) => all.filter((img) => img.offsetWidth).every((img) => { const { width: w, height: h } = img.getBoundingClientRect(); return w > 30 && Math.abs(w - h) < 1; })), `${size.width}`).toBe(true);
  }
  await page.setViewportSize({ width, height });
  await page.getByPlaceholder('ค้นชื่อหรือคำที่จำได้').fill('แมว');
  await expect(page.locator('.vmx-tis-wall button').first()).toBeVisible();
  await page.getByPlaceholder('ค้นชื่อหรือคำที่จำได้').fill('');
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /Negri body/ }).click();
  await expect(large(page)).toBeVisible();
  await expect(room(page).locator('.vmx-pic-facts')).toContainText('สุนัข');
  // On an iPad held upright the picture takes the width of the screen, and its words stand under it.
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect.poll(async () => (await large(page).boundingBox()).width).toBeGreaterThan(700);
  await page.setViewportSize({ width, height });
  // The authors' arrow is drawn beside what it points at; its name is there for those who listen.
  const marks = room(page).locator('.vmx-pic-legend li');
  await expect(marks).toHaveCount(1);
  await expect(marks).toContainText('Negri body');
  await expect(marks.locator('svg')).toBeVisible();
  await expect(marks.locator('.vmx-sr-only')).toHaveText('ลูกศร');
  const paper = room(page).locator('.vmx-pic-source a').first();
  await expect(paper).toHaveAttribute('href', 'https://doi.org/10.3390/vetsci12090869');
  await expect(paper).toContainText('Nägler et al. 2025');
  await linksForAFinger(room(page).locator('.vmx-pic-source a'));
  await expect(room(page).locator('.vmx-pic-source')).toContainText('CC BY 4.0');
  await expect(page.getByRole('button', { name: 'อ่านในสรุป' })).toBeVisible();
  await page.keyboard.press('Escape');
  // Letters stand as letters, each on a row of its own, and the words beside them start on one line.
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /babesiosis/ }).click();
  await expect(marks).toHaveCount(4);
  await expect(marks.locator('b')).toHaveText(['BD', 'HA', 'L']);
  const starts = await marks.evaluateAll((rows) => rows.map((row) => Math.round(row.lastElementChild.getBoundingClientRect().left)));
  expect(Math.max(...starts) - Math.min(...starts)).toBeLessThanOrEqual(1);
  // A lesion the notes do not tell of has no door to them.
  await page.keyboard.press('Escape');
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /Mast cell tumour/ }).click();
  await expect(large(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'อ่านในสรุป' })).toHaveCount(0);
});

test('a heart opened for a paper: its letters are explained one by one, and the paper is one tap away', async ({ page }) => {
  await page.goto('/app/tissues#real-heart-open');
  await expect(large(page)).toBeVisible();
  await expect(room(page).locator('.vmx-pic-facts')).toContainText('สุกร');
  await expect(room(page).locator('.vmx-pic-legend li b')).toHaveText(['PM', 'MV', 'TCH', 'PAM', 'RV']);
  const source = room(page).locator('.vmx-pic-source');
  await expect(source.locator('a').first()).toHaveAttribute('href', 'https://doi.org/10.3389/fvets.2026.1947831');
  await expect(source).toContainText('CC BY 4.0');
});

test('the arrows of the room leave a wide picture free, the first and the last animal of a row too', async ({ page }) => {
  await page.goto('/app/tissues#real-heart');
  await room(page).locator('.vmx-pic-strip button').nth(1).click();
  await expect(room(page).locator('.vmx-pic-legend li b')).toHaveText(['LV', 'SG', 'RV']);
  const picture = await room(page).locator('.vmx-pic-layer').boundingBox();
  expect(picture.width / picture.height).toBeGreaterThan(2.5);
  for (const arrow of ['ภาพก่อนหน้า', 'ภาพถัดไป']) {
    const { y } = await page.getByRole('button', { name: arrow }).boundingBox();
    expect(Math.round(y), arrow).toBeGreaterThanOrEqual(Math.round(picture.y + picture.height));
  }
});

test('under an opened picture stand those to compare it with, a tap away, and one Back leads out', async ({ page }) => {
  await page.goto('/app/tissues');
  await page.getByRole('group', { name: 'เลือกชั้นภาพ' }).getByRole('button').nth(1).click();
  await page.locator('.vmx-tis > section .vmx-tis-wall, .vmx-tis > .vmx-tis-wall').getByRole('button', { name: /แบคทีเรียรูปแท่งต่อกันเป็นสาย/ }).click();
  const others = room(page).getByRole('region', { name: 'เทียบกับ' }).getByRole('button');
  await expect(others).toHaveCount(6);
  await expect(room(page).locator('.vmx-pic-kin')).not.toContainText('แบคทีเรียรูปแท่งต่อกันเป็นสาย');
  // Beside its words the picture stays in sight while they are read on; under it the words begin again at the picture.
  const { width, height } = page.viewportSize(), top = () => page.locator('.vmx-pic-stage').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const start = await top();
  await others.last().scrollIntoViewIfNeeded();
  if (width >= 760 && width > height) expect(await top(), 'the picture stands still beside the words').toBe(start);
  await others.filter({ hasText: 'ย้อมสปอร์' }).click();
  await expect(room(page)).toHaveAccessibleName('ย้อมสปอร์');
  await expect(large(page)).toBeVisible();
  await expect.poll(top).toBe(start);
  await expect(others.filter({ hasText: 'แบคทีเรียรูปแท่งต่อกันเป็นสาย' })).toHaveCount(1);
  await page.goBack();
  await expect(room(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/tissues/);
});

test('the fourth shelf: a real organ says whose it is, how it was prepared and which museum keeps it', async ({ page }) => {
  await page.goto('/app/tissues');
  const shelves = page.getByRole('group', { name: 'เลือกชั้นภาพ' }).getByRole('button');
  await shelves.nth(3).click();
  await expect(page.getByText('ชิ้นส่วนจริงจากพิพิธภัณฑ์กายวิภาคสัตว์ FMVZ USP')).toBeVisible();
  await page.getByRole('button', { name: 'หัวและขา', exact: true }).click();
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /ข้อขาหลังม้าผ่ากลาง/ }).click();
  await expect(large(page)).toBeVisible();
  await expect(room(page).locator('.vmx-pic-facts')).toContainText('ม้า');
  await expect(room(page).locator('.vmx-pic-facts')).toContainText('ดองฟอร์มาลิน');
  const source = room(page).locator('.vmx-pic-source');
  await expect(source.locator('a').first()).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\/wiki\/File:Equine_tarsal/);
  await expect(source).toContainText('Museum of Veterinary Anatomy FMVZ USP');
  await expect(source).toContainText('CC BY-SA 4.0');
  await page.goBack();
  // The small pictures of an organ stand in even rows, none alone on the last one.
  await page.getByRole('button', { name: 'หัวใจ', exact: true }).click();
  await page.locator('.vmx-tis-wall button').first().click();
  const small = room(page).locator('.vmx-pic-strip button');
  await expect(small).toHaveCount(9);
  const rows = await small.evaluateAll((all) => Object.values(all.reduce((by, one) => { const y = Math.round(one.getBoundingClientRect().top); by[y] = (by[y] || 0) + 1; return by; }, {})));
  expect(Math.max(...rows) - Math.min(...rows)).toBeLessThan(2);
});

test('on the narrowest phone the name of a shelf breaks between its words, in English too', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vmx-lang', '"en"'));
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/app/tissues');
  const names = page.locator('.vmx-tis-shelves strong');
  await expect(names.last()).toHaveText('Specimens');
  // A name of one word stands on one line, one of three on no more than two.
  const lines = await names.evaluateAll((all) => all.map((name) => { const words = document.createRange(); words.selectNodeContents(name); return new Set([...words.getClientRects()].map((line) => Math.round(line.top))).size; }));
  expect(lines).toEqual([1, 2, 1, 1]);
});

test('a picture under the parasitology notes says what it is and leads to its shelf', async ({ page }) => {
  await page.goto('/app/tissues#trypanosoma');
  await page.getByRole('button', { name: 'อ่านในสรุป' }).click();
  const link = page.locator('.vmx-notes-section .vmx-slide-foot > a:not([download])').first();
  await link.scrollIntoViewIfNeeded();
  const name = await link.innerText();
  await link.click();
  await expect(room(page)).toHaveAccessibleName(name);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'เลือกชั้นภาพ' }).getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('the words of a tissue open at their heading, and Back leads to the library again', async ({ page }) => {
  // From the wall, as a student does: Firefox's Back passes over a page nobody has touched, and a picture opened by
  // its address stands over one.
  await page.goto('/app/tissues');
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /กล้ามเนื้อเรียบ/ }).click();
  await expect(large(page)).toBeVisible();
  await page.getByRole('button', { name: 'อ่านในสรุป' }).click();
  const section = page.locator('.vmx-notes-section').filter({ has: page.getByRole('heading', { name: /Smooth muscle/ }) }).first();
  await expect(section).toBeVisible();
  // Below the bar of the page, and in the upper half of the screen.
  await expect.poll(async () => { const box = await section.boundingBox(); return box.y > 40 && box.y < 220; }).toBe(true);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'คลังภาพแล็บ' })).toBeVisible();
});

test('a round: a miss comes back until it is named, and what was named stays marked', async ({ page }) => {
  test.slow();
  await page.goto('/app/tissues');
  await page.getByRole('button', { name: /ทายชื่อจากภาพ/ }).click();
  const options = page.locator('.vmx-drill-options button'), next = page.getByRole('button', { name: 'ต่อไป', exact: true });
  const learned = new Set(); // the names that were right after a miss: the round asks for them again
  for (let i = 0; i < 60 && !(await page.locator('.vmx-tis-done').count()); i += 1) {
    await expect(options).toHaveCount(4);
    const names = await options.allInnerTexts();
    const right = names.findIndex((name) => learned.has(name));
    await options.nth(right < 0 ? 0 : right).click();
    const answer = page.locator('.vmx-drill-options .is-right');
    await expect(answer).toHaveCount(1);
    if (await page.locator('.vmx-drill-options .is-wrong').count()) learned.add(await answer.innerText());
    await expect(page.locator('.vmx-tis-why .vmx-pic-see')).toBeVisible();
    await next.click();
  }
  const done = page.locator('.vmx-tis-done');
  await expect(done).toBeVisible();
  await expect(done.locator('.vmx-tis-played li')).toHaveCount(10);
  await expect(done.locator('.is-known')).toHaveCount(10 - await done.locator('.is-missed').count());
  const right = await done.locator('.is-known').count();
  await expect(done).toContainText(`${right} จาก 10`);
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('.vmx-tis-play')).toContainText(`ทายถูกแล้ว ${right} จาก`);
});

test('a small photograph shown larger than its file is made crisp on the device, and costs no second download', async ({ page }) => {
  const asked = [];
  page.on('request', (request) => { if (/\/figures\//.test(request.url())) asked.push(new URL(request.url()).pathname); });
  await page.goto('/app/tissues#rods-in-chains');
  await expect(large(page)).toBeVisible();
  const [w, h] = await large(page).evaluate(async (img) => { await img.decode(); return [img.naturalWidth, img.naturalHeight]; });
  const crisp = page.locator('.vmx-pic-layer canvas');
  // A fine screen asks for more than 700 points while the picture stands whole, a plain one once it is brought near.
  await page.getByRole('application').focus();
  await expect(async () => {
    await page.keyboard.press('+');
    await expect(crisp).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  expect(await crisp.evaluate((el) => [el.width, el.height])).toEqual([w * 2, h * 2]);
  // It lies exactly on the picture, and it is that picture: point by point nearly the same.
  const drawn = await crisp.evaluate((el) => {
    const img = el.parentElement.querySelector('img[data-ready]');
    const pen = Object.assign(document.createElement('canvas'), { width: 60, height: 40 }).getContext('2d', { willReadFrequently: true });
    pen.imageSmoothingQuality = 'high'; // otherwise Chromium reads single points, and other ones from each
    const read = (from) => { pen.drawImage(from, 0, 0, 60, 40); return pen.getImageData(0, 0, 60, 40).data; };
    const a = read(img), b = read(el), box = (one) => { const r = one.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); };
    return { off: a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length, same: String(box(img)) === String(box(el)) };
  });
  expect(drawn.same).toBe(true);
  expect(drawn.off).toBeLessThan(6);
  const file = await large(page).evaluate((img) => new URL(img.src).pathname);
  expect(asked.filter((path) => path === file).length).toBe(1);
});

test('a picture that did not come can be asked for again', async ({ page }) => {
  let lost = true;
  await page.route('**/figures/vet-histo/**', (route) => (lost ? route.abort() : route.fallback()));
  await page.goto('/app/tissues#smooth-muscle');
  const again = room(page).getByRole('button', { name: 'ลองใหม่' });
  await expect(again).toBeVisible();
  lost = false;
  await again.click();
  await expect(large(page)).toBeVisible();
});

test('a slide picture under the notes opens on the whole screen and names its tissue', async ({ page }) => {
  await page.goto('/app/tissues#renal-corpuscle');
  await page.getByRole('button', { name: 'อ่านในสรุป' }).click();
  const figure = page.locator('.vmx-notes-section figure').filter({ has: page.locator('.vmx-slide-foot > a:not([download])') }).first();
  await figure.scrollIntoViewIfNeeded();
  const name = await figure.locator('.vmx-slide-foot > a:not([download])').innerText();
  await figure.getByRole('button', { name: /^ขยายภาพจากสไลด์/ }).click();
  await expect(room(page)).toHaveAccessibleName(name);
  await expect(large(page)).toBeVisible();
  await page.getByRole('button', { name: 'ดูในคลังภาพแล็บ' }).click();
  await expect(page).toHaveURL(/\/app\/tissues$/);
  await expect(room(page)).toHaveAccessibleName(name);
  await page.goBack(); // once, to the notes it was tapped in
  await expect(figure).toBeVisible();
  await expect(room(page)).toHaveCount(0);
});
