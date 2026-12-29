// The model has the screen: no panel over the part of the stage the camera frames, at any size and in any
// mode, and what is peeled, found and named answers on the model itself.
import { test, expect } from './fixtures.js';
import { atlasReady, openParts, openLook } from './lib/atlas.js';

test.use({ serviceWorkers: 'block' });

const SIZES = [[320, 568], [390, 664], [480, 960], [768, 1024], [667, 375], [844, 390], [1133, 687], [1440, 900]];
const MODES = ['สำรวจ', 'เปรียบเทียบ', 'ทบทวนชื่อ', 'หาให้เจอ'];

/** The panels that lie over the clearing, and how much of the screen the stage and the clearing have. */
const stageOf = (page) => page.evaluate(() => {
  const box = (node) => node.getBoundingClientRect();
  const canvas = box(document.querySelector('.vmx-atlas-scene-host canvas'));
  const clearing = box(document.querySelector('.vmx-atlas-clearing'));
  const over = [...document.querySelectorAll('.vmx-atlas-bar, .vmx-atlas-modes, .vmx-atlas-tools, .vmx-atlas-dock, .vmx-atlas-panel')].filter((node) => {
    const b = box(node);
    // The card of a part may stand in a corner of a large clearing: the model is wider than it is high.
    if (node.matches('.vmx-atlas-panel') && b.right <= clearing.left + clearing.width / 2 && b.bottom <= clearing.top + clearing.height * 0.4) return false;
    return b.left < clearing.right - 1 && b.right > clearing.left + 1 && b.top < clearing.bottom - 1 && b.bottom > clearing.top + 1;
  }).map((node) => node.className);
  const cut = [...document.querySelectorAll('.vmx-atlas-view :is(button, select, summary)')].filter((node) => {
    if (!node.checkVisibility({ visibilityProperty: true }) || node.closest('.vmx-atlas-list, .vmx-atlas-clinic, .vmx-atlas-visibility > div')) return false;
    const b = box(node);
    return b.left < 0 || b.top < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5;
  }).map((node) => node.getAttribute('aria-label') || node.textContent.trim());
  return { over, cut, stage: [canvas.left, canvas.top, canvas.right - innerWidth, canvas.bottom - innerHeight].map(Math.round), room: Math.round(clearing.width * clearing.height / innerWidth / innerHeight * 100) };
});

test('the model has the whole screen, and nothing lies over the part the camera frames', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/app/atlas');
  await atlasReady(page, 45_000);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    for (const mode of MODES) {
      await page.getByRole('group', { name: 'โหมด Atlas' }).getByRole('button', { name: mode, exact: true }).click();
      await expect(page.locator('.vmx-atlas-view')).toHaveClass(new RegExp(`is-${['explore', 'compare', 'recall', 'find'][MODES.indexOf(mode)]}`));
      if (mode === 'สำรวจ') {
        // The list as it stands when the page is opened at this size: a sheet that waits on a phone, a column beside the model elsewhere.
        const list = page.getByRole('button', { name: 'ชิ้นส่วน', exact: true });
        const open = width >= 760;
        if (await list.getAttribute('aria-expanded') !== String(open)) await list.click();
      }
      if (mode === 'เปรียบเทียบ') continue; // two panes: "comparison keeps two usable panes"
      await expect.poll(async () => { const { over, cut, stage } = await stageOf(page); return { over, cut, stage }; }, { message: `${width}x${height} ${mode}` })
        .toEqual({ over: [], cut: [], stage: [0, 0, 0, 0] });
      expect((await stageOf(page)).room, `${width}x${height} ${mode}`).toBeGreaterThanOrEqual(height < 600 ? 22 : 30);
    }
  }
});

test('the slider peels the dog from the skin to the organs, and the list follows', async ({ page }) => {
  await page.goto('/app/atlas');
  await atlasReady(page, 45_000);
  const shown = page.locator('[data-parts-shown]');
  await expect(shown).toHaveAttribute('data-parts-shown', '118');
  const stops = page.getByRole('group', { name: 'ชั้นที่อยู่บนสุด' });
  for (const [stop, count] of [['ผิวหนัง', 120], ['กล้ามเนื้อ', 119], ['กระดูก', 118], ['อวัยวะ', 29]]) {
    await stops.getByRole('button', { name: stop, exact: true }).click();
    await expect(shown).toHaveAttribute('data-parts-shown', String(count));
    await expect(stops.getByRole('button', { name: stop, exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await openParts(page);
  await expect(page.getByRole('button', { name: 'แสดงหมวด โครงกระดูก', exact: true })).toBeVisible();
});

test('"หาให้เจอ" says what was tapped, shows the part when asked, and never the name on the model', async ({ page }) => {
  await page.goto('/app/atlas');
  await atlasReady(page, 45_000);
  await page.getByRole('button', { name: 'หาให้เจอ', exact: true }).click();
  const card = page.locator('.vmx-atlas-card');
  await expect(card.getByRole('img', { name: 'เจอแล้ว 0 จาก 10 ชิ้น' })).toBeVisible();
  await expect(page.locator('.vmx-atlas-label')).toHaveCount(0);
  const spot = await page.locator('.vmx-atlas-clearing').boundingBox();
  await expect(async () => {
    await page.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2);
    await expect(card).toContainText('นั่นคือ', { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await card.getByRole('button', { name: 'ดูเฉลย', exact: true }).click();
  await expect(card).toContainText('ชิ้นที่สว่างอยู่ แตะเพื่อไปต่อ');
  await expect(card.getByRole('button', { name: 'ดูเฉลย', exact: true })).toBeDisabled();
});

test('both games ask for the bones or for the organs, and show what they ask for', async ({ page }) => {
  await page.goto('/app/atlas');
  await atlasReady(page, 45_000);
  const shown = page.locator('[data-parts-shown]');
  const sets = page.getByRole('group', { name: 'ชุดที่ถาม' });
  const set = (name) => sets.getByRole('button', { name, exact: true });
  await page.getByRole('button', { name: 'หาให้เจอ', exact: true }).click();
  await expect(set('กระดูก')).toHaveAttribute('aria-pressed', 'true');
  for (const [name, count] of [['อวัยวะ', '29'], ['กระดูก', '118']]) {
    await set(name).click();
    await expect(set(name)).toHaveAttribute('aria-pressed', 'true');
    await expect(shown).toHaveAttribute('data-parts-shown', count);
    await expect(page.locator('.vmx-atlas-card').getByRole('img', { name: 'เจอแล้ว 0 จาก 10 ชิ้น' })).toBeVisible();
    // The first view again brings back the camera, not the bones over an organ that is asked for.
    await page.getByRole('button', { name: 'คืนมุมมองเริ่มต้น', exact: true }).click();
    await expect(shown).toHaveAttribute('data-parts-shown', count);
  }
  // Going through the names shows one part alone, its name kept back until it is asked for: a bone, and then an organ.
  await page.getByRole('button', { name: 'ทบทวนชื่อ', exact: true }).click();
  for (const [name, answer] of [['กระดูก', 'Skull'], ['อวัยวะ', 'Esophagus']]) {
    await set(name).click();
    await expect(shown).toHaveAttribute('data-parts-shown', '1');
    await expect(page.getByRole('heading', { name: 'ชิ้นนี้ชื่ออะไร?' })).toBeVisible();
    await page.getByRole('button', { name: 'แสดงคำตอบ', exact: true }).click();
    await expect(page.getByRole('heading', { name: answer, exact: true })).toBeVisible();
  }
});

test('a section takes the near side away and leaves the far side to look at', async ({ page }) => {
  await page.setViewportSize({ width: 1133, height: 687 });
  await page.goto('/app/atlas');
  await atlasReady(page);
  // The bones have their own names; the organs' come once the bones are peeled away.
  await page.getByRole('group', { name: 'ชั้นที่อยู่บนสุด' }).getByRole('button', { name: 'อวัยวะ', exact: true }).click();
  const name = (text) => page.locator('.vmx-atlas-label').filter({ hasText: text });
  await expect(name('ไตขวา')).toBeVisible();
  await expect(name('ไตซ้าย')).toBeVisible();
  await openLook(page);
  await page.getByLabel('ระดับการเปิดผิวโมเดล').fill('60');
  // The page opens on the right side of the dog: past the middle, the right kidney is gone and the left one is not.
  await expect(name('ไตขวา')).toBeHidden();
  await expect(name('ไตซ้าย')).toBeVisible();
});
