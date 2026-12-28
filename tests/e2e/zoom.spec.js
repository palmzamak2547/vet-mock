// Every picture a student opens is brought closer with the fingers, the same way everywhere: lib/zoom/hand.js.
//
// The figure of a question, the slide behind an answer and the slides of the recap opened in a box that took no pinch
// at all: on a phone two fingers sized the whole page, bars and close button with it.
import { test, expect } from './fixtures.js';
import { encodeQuizSet } from '../../src/lib/share-link.js';
import { fingersOn, settled, standing } from './lib/fingers.js';

const FIGURE = { subject: 'zoonoses', id: 104006 };
const open = async (page) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.goto(`/?qset=${encodeQuizSet([FIGURE])}`);
  await page.getByRole('button', { name: /เปิดภาพขยาย/ }).click();
  const zoom = page.getByRole('dialog', { name: 'ภาพขยาย', exact: true });
  const picture = zoom.getByRole('img');
  await expect(picture).toBeVisible();
  await expect.poll(() => picture.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
  const whole = await settled(picture);
  return { zoom, picture, whole, hand: await fingersOn(page, zoom.getByRole('application')) };
};
const spotAt = (box, [x, y]) => [(x - box.x) / box.w, (y - box.y) / box.h];

test.describe('with fingers', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'fingers are of touch screens');

  test('two fingers bring the picture closer at the spot between them, and the page stays as it is', async ({ page }) => {
    const { zoom, picture, whole, hand } = await open(page);
    const at = [whole.x + whole.w * 0.7, whole.y + whole.h * 0.4];
    await hand.pinch(at, 60, 180, { rest: 90 });
    const near = await settled(picture);
    expect(near.w / whole.w, 'three times as far apart, three times as large').toBeGreaterThan(2.8);
    expect(near.w / whole.w).toBeLessThan(3.2);
    const spot = spotAt(near, at);
    expect(Math.abs(spot[0] - 0.7), `the spot under the fingers is at ${spot}`).toBeLessThan(0.02);
    expect(await page.evaluate(() => visualViewport.scale), 'the page itself was not sized').toBeCloseTo(1, 2);
    // Its close button is where it was.
    await zoom.getByRole('button', { name: 'ปิดภาพขยาย' }).click();
    await expect(zoom).toHaveCount(0);
  });

  test('a picture pinched smaller than whole comes back whole', async ({ page }) => {
    const { picture, whole, hand } = await open(page);
    const middle = [whole.x + whole.w / 2, whole.y + whole.h / 2];
    await hand.stroke([[middle[0] - 100, middle[1]], [middle[0] + 100, middle[1]]], [[middle[0] - 30, middle[1]], [middle[0] + 30, middle[1]]], { lift: false });
    const small = await standing(picture);
    expect(small.w, 'it gives under the fingers').toBeLessThan(whole.w * 0.9);
    expect(small.w, 'less and less').toBeGreaterThan(whole.w * 0.5);
    await hand.say('up', []);
    expect(await settled(picture)).toEqual(whole);
  });

  test('two quick taps bring it closer there, and two more show it whole', async ({ page }) => {
    const { picture, whole, hand } = await open(page);
    const at = [whole.x + whole.w * 0.3, whole.y + whole.h * 0.5];
    await hand.twice(at);
    const near = await settled(picture);
    expect(near.w).toBeGreaterThan(whole.w * 2);
    expect(Math.abs(spotAt(near, at)[0] - 0.3)).toBeLessThan(0.02);
    await page.waitForTimeout(400);
    await hand.twice(at);
    expect(await settled(picture)).toEqual(whole);
  });

  test('one finger moves it and lets it glide on, never past its edge', async ({ page }) => {
    const { picture, whole, hand } = await open(page);
    const middle = [whole.x + whole.w / 2, whole.y + whole.h / 2];
    await hand.pinch(middle, 50, 200, { rest: 90 });
    const before = await settled(picture);
    // Thrown: it goes further than the finger did.
    await hand.drag([middle[0], middle[1]], [middle[0] - 70, middle[1]], { ms: 90 });
    const thrown = await settled(picture);
    expect(before.x - thrown.x, 'further than the 70 px of the finger').toBeGreaterThan(90);
    // Held still before it is let go: it stays where it was put.
    await hand.drag([middle[0], middle[1]], [middle[0] + 60, middle[1]], { ms: 200, rest: 160 });
    const put = await settled(picture);
    expect(Math.abs(put.x - thrown.x - 52), 'as far as the finger, less the first 8 px').toBeLessThan(9);
    // Drawn far past its left edge it gives, then comes back to the edge.
    for (let i = 0; i < 3; i++) await hand.drag([40, middle[1]], [page.viewportSize().width - 10, middle[1]], { ms: 90 });
    const edge = await settled(picture);
    expect(Math.abs(edge.x - whole.x), `the edge is at ${edge.x}`).toBeLessThan(1.5);
  });

  test('a finger that lifts out of a pinch leaves the other in hand, without a jump', async ({ page }) => {
    const { zoom, picture, whole } = await open(page);
    const hand = await fingersOn(page, zoom.getByRole('application'), { told: true });
    const y = whole.y + whole.h / 2, x = whole.x + whole.w / 2;
    await hand.stroke([[x - 30, y], [x + 30, y]], [[x - 90, y], [x + 90, y]], { lift: false, rest: 60 });
    const before = await standing(picture);
    await hand.say('up', [{ id: 1, x: x + 90, y }]);
    await hand.say('move', [{ id: 1, x: x + 92, y }]);
    const after = await standing(picture);
    expect(Math.abs(after.x - before.x), 'no jump').toBeLessThan(4);
    expect(Math.abs(after.w - before.w)).toBeLessThan(1);
    for (let i = 1; i <= 10; i++) await hand.say('move', [{ id: 1, x: x + 90 - i * 4, y }]);
    expect(before.x - (await standing(picture)).x, 'the finger that stayed moves it').toBeGreaterThan(30);
    await hand.say('up', []);
  });

  test('drawn down while it stands whole, it is put away', async ({ page }) => {
    const { zoom, whole, hand } = await open(page);
    const middle = [whole.x + whole.w / 2, whole.y + whole.h / 2];
    await hand.drag(middle, [middle[0], middle[1] + 30], { ms: 260, rest: 120 });
    await expect(zoom, 'a little way down it comes back').toBeVisible();
    await hand.drag(middle, [middle[0] + 6, middle[1] + 160]);
    await expect(zoom).toHaveCount(0);
  });
});

test('a page that the browser had made larger is brought back when a picture opens over it', async ({ page, hasTouch, browserName }) => {
  test.skip(!hasTouch || browserName !== 'chromium', 'only here can a test size the page');
  const { zoom, whole } = await open(page);
  await zoom.getByRole('button', { name: 'ปิดภาพขยาย' }).click();
  const card = await fingersOn(page, page.locator('body'));
  await card.pinch([whole.x + whole.w / 2, 420], 60, 240, { rest: 60 });
  await expect.poll(() => page.evaluate(() => visualViewport.scale)).toBeGreaterThan(1.3);
  const own = await page.evaluate(() => document.querySelector('meta[name="viewport"]').content);
  await page.getByRole('button', { name: /เปิดภาพขยาย/ }).evaluate((el) => el.click());
  await expect(zoom).toBeVisible();
  await expect.poll(() => page.evaluate(() => visualViewport.scale)).toBeLessThan(1.05);
  // The right to size the page is the student's again.
  await expect.poll(() => page.evaluate(() => document.querySelector('meta[name="viewport"]').content)).toBe(own);
});

test('in the picture library a stroke turns to the next picture, and a tap gives the picture the whole screen', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'fingers are of touch screens');
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.goto('/app/tissues#lesions');
  await page.locator('.vmx-tis-wall').getByRole('button', { name: /Mast cell tumour/ }).click();
  const room = page.getByRole('dialog'), stage = room.getByRole('application'), picture = stage.locator('.vmx-pic-layer > img').last(); // the small one stands under it while it loads
  const seen = () => picture.evaluate((el) => (el.complete && el.naturalWidth ? el.currentSrc : ''));
  await expect.poll(seen).not.toBe('');
  const first = await seen(), words = room.getByText('Mast cell tumour', { exact: true });
  const hand = await fingersOn(page, stage);
  let box = await stage.boundingBox();
  const stroke = (by, how) => hand.drag([box.x + box.width / 2 - by / 2, box.y + box.height / 2], [box.x + box.width / 2 + by / 2, box.y + box.height / 2], how);
  // A short, slow stroke is not a turn: the picture comes back.
  await stroke(-40, { ms: 300, rest: 120 });
  await settled(picture);
  expect(await seen()).toBe(first);
  await stroke(-170);
  await expect.poll(seen).not.toBe(first);
  await expect(room.getByText('2 / 3')).toBeVisible();
  await settled(picture);
  await stroke(170);
  await expect.poll(seen).toBe(first);
  // There is none before the first: it gives a little and stays.
  await settled(picture);
  await stroke(170);
  await settled(picture);
  await expect(room.getByText('1 / 3')).toBeVisible();

  const whole = (await settled(picture)).w * (await settled(picture)).h;
  await page.waitForTimeout(400);
  await hand.tap([box.x + box.width / 2, box.y + box.height / 2]);
  await expect(words).toBeHidden();
  box = await stage.boundingBox();
  expect((await settled(picture)).w * (await settled(picture)).h, 'the picture is larger').toBeGreaterThanOrEqual(whole);
  await page.waitForTimeout(400);
  await hand.tap([box.x + box.width / 2, box.y + box.height / 2]);
  await expect(words).toBeVisible();
});

test.describe('with a mouse, a trackpad and keys', () => {
  test.skip(({ hasTouch }) => hasTouch, 'a phone has none');

  test('the wheel sizes at the pointer, a trackpad pinch sizes and two fingers on it move', async ({ page }) => {
    const { picture, whole } = await open(page);
    const at = [whole.x + whole.w * 0.25, whole.y + whole.h * 0.5];
    await page.mouse.move(...at);
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(40); }
    const near = await settled(picture);
    expect(near.w).toBeGreaterThan(whole.w * 2);
    expect(Math.abs(spotAt(near, at)[0] - 0.25)).toBeLessThan(0.02);
    // Many small steps are a trackpad: they move what stands near.
    await page.waitForTimeout(220);
    const step = (how) => picture.evaluate((el, init) => el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: innerWidth / 2, clientY: innerHeight / 2, ...init })), how);
    for (let i = 0; i < 10; i++) await step({ deltaX: 6, deltaY: 0 });
    const moved = await settled(picture);
    expect(Math.round(near.x - moved.x)).toBe(60);
    expect(moved.w).toBeCloseTo(near.w, 1);
    for (let i = 0; i < 12; i++) await step({ deltaY: 8, ctrlKey: true });
    expect((await settled(picture)).w, 'fingers drawn together: further').toBeLessThan(moved.w * 0.5);
  });

  test('Safari tells of a trackpad pinch in events of its own', async ({ page }) => {
    const { picture, whole } = await open(page);
    const refused = await picture.evaluate((el) => {
      const say = (type, scale) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { scale, clientX: innerWidth / 2, clientY: innerHeight / 2 }); el.dispatchEvent(e); return e.defaultPrevented; };
      const all = [say('gesturestart', 1), say('gesturechange', 1.5), say('gesturechange', 2)];
      say('gestureend', 2);
      return all.every(Boolean);
    });
    expect(refused, 'the page is not sized with it').toBe(true);
    expect((await settled(picture)).w / whole.w).toBeCloseTo(2, 1);
  });

  test('keys size it, and a click beside it closes it', async ({ page }) => {
    const { zoom, picture, whole } = await open(page);
    await zoom.getByRole('application').focus();
    await page.keyboard.press('+');
    await expect.poll(async () => (await standing(picture)).w).toBeGreaterThan(whole.w * 1.45);
    await page.keyboard.press('0');
    expect(await settled(picture)).toEqual(whole);
    await page.mouse.click(whole.x + whole.w / 2, whole.y + whole.h + 12);
    await expect(zoom).toHaveCount(0);
  });
});
