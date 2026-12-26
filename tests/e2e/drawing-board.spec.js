import { test, expect } from './fixtures.js';

// The drawing board (an iPad picture, 25 Dec 2026: the paper ended at 800 px and the rest of the board was black).
const SIZES = [{ name: 'an iPad on its side', width: 1133, height: 687 }, { name: 'a phone', width: 390, height: 664 }];

const paper = (page) => page.locator('.vmx-annot-stage').evaluate((stage) => {
  const [base, draw] = stage.querySelectorAll('canvas');
  const box = base.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  const at = (canvas, x, y) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data];
  const ink = draw.getContext('2d').getImageData(0, 0, draw.width, draw.height).data;
  let inked = 0;
  for (let i = 3; i < ink.length; i += 4) if (ink[i]) inked += 1;
  return {
    right: Math.round(s.right - box.right), below: Math.round(s.bottom - box.bottom),
    corner: at(base, base.width - 1, base.height - 1), inked, sharp: base.width / base.offsetWidth,
  };
});

for (const size of SIZES) {
  test(`the paper reaches every edge of the board on ${size.name}, in full screen too, and keeps what is drawn`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.addInitScript(() => { try { localStorage.setItem('vmx-selected-year', '5'); } catch { /* no storage */ } });
    await page.goto('/app/about');
    await expect(page.locator('#main h1')).toBeVisible();
    // By way of the search box: it is the one way in that every width has.
    await expect(page.locator('#main')).toBeFocused();
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox', { name: 'ค้นหาใน VetMock' }).fill('กระดานวาด');
    await page.getByRole('option', { name: /กระดานวาด/ }).first().click();
    const board = page.locator('.vmx-annot');
    await expect(board).toBeVisible();
    // Places on the screen are read once the dialog stands still: it grows a little as it opens.
    await board.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const covered = async () => {
      await expect.poll(async () => { const p = await paper(page); return Math.max(p.right, p.below); }).toBeLessThanOrEqual(1);
      expect((await paper(page)).corner).toEqual([255, 255, 255, 255]);
    };
    await covered();
    const { width: ratio } = await page.evaluate(() => ({ width: Math.min(2, window.devicePixelRatio) }));
    expect((await paper(page)).sharp).toBeCloseTo(ratio, 1);

    const box = await page.locator('.vmx-annot-stage').boundingBox();
    // Near the right edge: on the black part of the old board nothing could be drawn.
    await page.mouse.move(box.x + box.width - 60, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 20, box.y + 90, { steps: 6 });
    await page.mouse.up();
    const undo = board.getByRole('button', { name: 'ย้อนเส้นล่าสุด' });
    await expect(undo).toBeEnabled();
    const drawn = (await paper(page)).inked;
    expect(drawn).toBeGreaterThan(20);

    await board.getByRole('button', { name: 'เต็มจอ', exact: true }).click();
    await expect(board).toHaveClass(/is-fullscreen/);
    await covered();
    expect((await paper(page)).inked).toBe(drawn);

    await undo.click();
    expect((await paper(page)).inked).toBe(0);
    await board.getByRole('button', { name: 'วาดเส้นที่ย้อนกลับมา' }).click();
    expect((await paper(page)).inked).toBe(drawn);
  });
}
