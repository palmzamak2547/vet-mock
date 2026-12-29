// The game and the focus timer: what a student came to press is whole on the first screen, and the size of a finger.
import { test, expect } from './fixtures.js';

const seen = (page) => page.addInitScript(() => {
  localStorage.setItem('vmx-seen-landing', '1');
  localStorage.setItem('vmx-selected-year', '5');
  localStorage.setItem('vmx-consent', '"essential"');
});

test.beforeEach(async ({ page }) => { await seen(page); });

for (const [width, height] of [[390, 664], [480, 960]]) {
  test(`the game's field is as wide as the page and at least 230 px high at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/app/game');
    const field = page.locator('#main canvas').first();
    await expect(field).toBeVisible();
    const [box, text] = [await field.boundingBox(), await page.locator('.vmx-hero').boundingBox()];
    expect(box.height).toBeGreaterThanOrEqual(230);
    expect(Math.abs(box.width - text.width), 'the field is narrower than the words above it').toBeLessThanOrEqual(2);
    // One unit of the drawing is one pixel of the page: a chick of 34 units is a chick of 34 px.
    expect(await field.evaluate((el) => el.width / el.clientWidth / devicePixelRatio)).toBeCloseTo(1, 1);
  });
}

test('while a round runs, a tap under the field jumps too, and before it starts it does not start one', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 960 });
  // The game asks the phone for a short buzz at every jump.
  await page.addInitScript(() => {
    window.__buzz = [];
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms) => { window.__buzz.push(ms); return true; } });
  });
  await page.goto('/app/game');
  const field = page.locator('#main canvas').first();
  await expect(field).toBeVisible();
  const box = await field.boundingBox();
  const under = [box.x + box.width / 2, box.y + box.height + 110];
  const score = page.locator('#main').getByText(/^คะแนน \d{5}$/);
  await page.mouse.click(...under);
  await page.waitForTimeout(400);
  await expect(score).toHaveText('คะแนน 00000');
  await field.click({ position: { x: box.width / 2, y: 60 } });
  await expect(score).not.toHaveText('คะแนน 00000');
  expect(await page.evaluate(() => window.__buzz)).toEqual([]);
  await page.mouse.click(...under);
  await expect.poll(() => page.evaluate(() => window.__buzz[0]), { message: 'the chick jumps' }).toBe(8);
});

for (const [width, height] of [[390, 664], [320, 568]]) {
  test(`the focus timer's start is whole above the bar at ${width} x ${height}`, async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'with a mouse all ten buddies stand above the ring, a finger swipes them in one row');
    await page.setViewportSize({ width, height });
    await page.goto('/app/focus');
    const start = page.getByRole('button', { name: 'เริ่มโฟกัส', exact: true });
    await expect(start).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const covered = () => start.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.top + 2, r.bottom - 2].filter((y) => !el.contains(document.elementFromPoint(r.left + r.width / 2, y))).length;
    });
    await expect.poll(covered, { message: 'the bar at the foot lies over the start' }).toBe(0);
  });
}

test('the weather in the ring is picked by its picture, by finger and by key', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 960 });
  await page.goto('/app/focus');
  const scene = page.locator('.vmx-focus-scene');
  await expect(scene).toHaveAttribute('data-mood', 'rain');
  const moods = page.getByRole('group', { name: 'บรรยากาศโฟกัส' });
  await expect(moods.getByRole('radio')).toHaveCount(4);
  for (const box of await moods.locator('label').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON()))) {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  const sky = () => scene.evaluate((el) => getComputedStyle(el, '::before').backgroundColor);
  const rain = await sky();
  await moods.getByRole('radio', { name: 'สวนหิ่งห้อย' }).click();
  await expect(scene).toHaveAttribute('data-mood', 'glow');
  expect(await sky()).not.toBe(rain);
  await moods.getByRole('radio', { name: 'สวนหิ่งห้อย' }).press('ArrowRight');
  await expect(scene).toHaveAttribute('data-mood', 'garden');
  await expect(moods.getByRole('radio', { name: 'สวนดาว' })).toBeChecked();
});
