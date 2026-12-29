import { test, expect } from './fixtures.js';
import { atlasReady, openGroup, openLook, openParts } from './lib/atlas.js';

test.use({ serviceWorkers: 'block' });
test('whole-body default opens and keeps source organs through layer and quality changes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/app/atlas');
  await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
  await expect(page.getByRole('heading', { name: 'Visible dog whole-body anatomy', exact: true })).toBeVisible();
  // Owner decision 13: the specimen opens organs-first — skin and muscle start
  // hidden so the labeled organs are visible; one click restores each layer.
  await expect(page.getByText('118 / 120 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  await openParts(page);
  const systems = page.locator('.vmx-atlas-group-expand');
  await expect(systems).toHaveCount(12);
  expect(await systems.evaluateAll((keys) => keys.every((key) => key.getAttribute('aria-expanded') === 'false'))).toBe(true);
  for (const [name, count] of [['ผิวหนัง', 119], ['กล้ามเนื้อ', 120]]) {
    await page.getByRole('button', { name: `แสดงหมวด ${name}`, exact: true }).click();
    await expect(page.getByText(`${count} / 120 ชิ้นที่แสดง`, { exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'ซ่อนหมวด โครงกระดูก', exact: true }).click();
  await expect(page.getByText('31 / 120 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  await page.getByRole('searchbox', { name: 'ค้นหาโครงสร้าง', exact: true }).fill('Right kidney');
  await page.getByRole('button', { name: 'เลือก Right kidney', exact: true }).click();
  await expect(page.getByRole('button', { name: 'ดูภาพจริง', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ดูเฉพาะชิ้นนี้', exact: true }).click();
  await expect(page.getByText('1 / 120 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  await openLook(page);
  await page.getByRole('combobox', { name: 'คุณภาพ', exact: true }).selectOption('detail');
  await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
  await expect(page.getByText('1 / 120 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/specimen=canine-visible-ajou&part=right-kidney/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('every bone of the dog can be found, picked and shown alone, and the list stands by region', async ({ page }) => {
  await page.goto('/app/atlas#specimen=canine-visible-ajou&part=t7');
  await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
  await expect(page.getByRole('heading', { name: 'Thoracic vertebra T7', exact: true })).toBeVisible();
  // The name stands on the model too, whole, though the plate names the thoracic vertebrae together.
  await expect(page.locator('.vmx-atlas-label.is-selected')).toHaveText(/T7.*Vertebra thoracica 7/);
  await openGroup(page, 'โครงกระดูก');
  const skeleton = page.getByRole('region', { name: 'หมวด โครงกระดูก', exact: true });
  await expect(skeleton.getByRole('region')).toHaveCount(5);
  await page.getByRole('button', { name: 'ดูเฉพาะหมวด ขาหน้า', exact: true }).click();
  await expect(page.getByText('14 / 120 ชิ้นที่แสดง', { exact: true })).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'ค้นหาโครงสร้าง', exact: true });
  for (const [asked, found] of [['กระดูกส้นเท้า', 'Left calcaneus'], ['Os coxae', 'Right hip bone'], ['femur', 'Left femur']]) {
    await search.fill(asked);
    await expect(page.getByRole('button', { name: `เลือก ${found}`, exact: true })).toBeVisible();
  }
});

test('a part of the far side turns the dog round, by its link, by the key for its fellow and from the list', async ({ page }) => {
  // The dog looks to the right when its right side is shown, and to the left when its left side is.
  const heading = () => page.locator('.vmx-atlas-label').evaluateAll((names) => {
    const [head, tail] = ['กะโหลก', 'สันหลังส่วนหาง'].map((text) => names.find((name) => name.textContent.startsWith(text) && name.checkVisibility())?.getBoundingClientRect().left);
    return head === undefined || tail === undefined ? 'the names are away' : head > tail ? 'right' : 'left';
  });
  await page.goto('/app/atlas#specimen=canine-visible-ajou&part=left-femur');
  await atlasReady(page, 45_000);
  await expect.poll(heading).toBe('left');
  await page.getByRole('button', { name: 'เทียบกับอีกข้าง', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Right femur', exact: true })).toBeVisible();
  await expect.poll(heading).toBe('right');
  const search = page.getByRole('searchbox', { name: 'ค้นหาโครงสร้าง', exact: true });
  for (const [name, side] of [['Left scapula', 'left'], ['Thoracic vertebra T7', 'left'], ['Right tibia', 'right']]) {
    await openParts(page);
    await search.fill(name);
    await page.getByRole('button', { name: `เลือก ${name}`, exact: true }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    // On a phone the list lies over the names.
    await page.getByRole('button', { name: 'ชิ้นส่วน', exact: true }).click();
    await expect.poll(heading).toBe(side);
  }
});

test('the lens inside the eyeball has a photograph of its own, with the ciliary processes round it', async ({ page }) => {
  await page.goto('/app/atlas#specimen=canine-visible-ajou&part=lens');
  await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
  await page.getByRole('button', { name: 'ดูภาพจริง', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('เลนส์กับ ciliary processes');
  await expect(page.locator('.vmx-pic-legend li b')).toHaveText(['l', 'cp']);
});

// A link opens the Atlas as a page of its own (src/atlas-main.jsx), the app opens it as a view: two ways to the library.
for (const way of ['by its link', 'inside the app']) {
  test(`an organ of the model opened ${way} leads to its photograph, and Back to the same organ again`, async ({ page }) => {
    const atlas = '/app/atlas#specimen=canine-visible-ajou&part=heart';
    if (way === 'by its link') await page.goto(atlas);
    else {
      await page.goto('/app/tissues');
      await page.locator('#main h1').click();
      await page.evaluate((path) => window.dispatchEvent(new CustomEvent('vmx-open-library', { detail: { view: 'atlas', path } })), atlas);
    }
    await expect(page.locator('[data-atlas-state]')).toHaveAttribute('data-atlas-state', 'ready', { timeout: 45000 });
    await page.getByRole('button', { name: 'ดูภาพจริง', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveAccessibleName('หัวใจ');
    await expect(page.locator('.vmx-pic-layer img[data-ready]')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'ภาพถัดไป' }).click();
    // One Back, whatever was looked at in between. The first used to leave the student on the library's wall.
    await page.goBack();
    await expect(page).toHaveURL(/part=heart/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Heart', exact: true })).toBeVisible();
    // A part the library has no photograph of offers none.
    await openParts(page);
    await page.getByRole('searchbox', { name: 'ค้นหาโครงสร้าง', exact: true }).fill('Stomach');
    await page.getByRole('button', { name: 'เลือก Stomach', exact: true }).click();
    await expect(page.getByRole('button', { name: 'ดูภาพจริง', exact: true })).toHaveCount(0);
  });
}
