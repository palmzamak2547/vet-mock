// The document reader under a hand: one finger moves the page, two size it, a pen writes.
// Real touches, through the browser's own input, on Chromium's phone. (The rest of the reader: pdf-annotate.spec.js.)
import { test, expect } from './fixtures.js';

test.skip(({ browserName, hasTouch }) => browserName !== 'chromium' || !hasTouch, 'real touches come from Chromium\'s own input');

const deck = (n) => Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n'
  + `2 0 obj<</Type/Pages/Kids[${Array.from({ length: n }, (_, i) => `${i + 3} 0 R`).join(' ')}]/Count ${n}>>endobj\n`
  + Array.from({ length: n }, (_, i) => `${i + 3} 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 300]>>endobj\n`).join('')
  + 'trailer<</Root 1 0 R>>\n', 'latin1');

// The pages are blank, so whatever is not white on their canvases is ink.
const inked = (page) => page.evaluate(() => [...document.querySelectorAll('[data-page] canvas')].reduce((sum, c) => {
  if (!c.width || c.style.display === 'none') return sum;
  const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 60 && Math.min(data[i], data[i + 1], data[i + 2]) < 200) n += 1;
  return sum + n;
}, 0));

async function open(page, tool) {
  await page.goto('/app/tools/pdf');
  await page.locator('input[type=file]').setInputFiles({ name: 'slides.pdf', mimeType: 'application/pdf', buffer: deck(8) });
  await expect(page.locator('[data-page="1"][data-render-state="ready"]')).toBeVisible({ timeout: 30_000 });
  if (tool) await page.getByRole('button', { name: tool, exact: true }).click();
  const cdp = await page.context().newCDPSession(page);
  // The element that scrolls, whatever it is called.
  const frame = () => page.evaluate(() => {
    let el = document.querySelector('[data-page]');
    while (el && getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + Math.min(r.height, innerHeight - r.y) / 2, top: el.scrollTop };
  });
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  // The hand moves one step per frame, as a hand does.
  const step = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => setTimeout(done, 0)); }));
  const drag = async (from, to, steps = 14) => {
    await touch('touchStart', from);
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
      await step();
    }
    await touch('touchEnd');
  };
  return { cdp, frame, touch, step, drag };
}

test('a phone is not told to drag a file onto the page', async ({ page }) => {
  await page.goto('/app/tools/pdf');
  await expect(page.getByRole('button', { name: 'เลือกไฟล์ PDF', exact: true })).toBeVisible();
  await expect(page.locator('.vmx-pdf-dropzone')).not.toContainText('ลาก');
});

test('one finger moves a document that is being read, and leaves no mark on it', async ({ page }) => {
  const hand = await open(page);
  const at = await hand.frame();
  await hand.drag([at.x, at.y + 110], [at.x, at.y - 110]);
  await expect.poll(async () => (await hand.frame()).top).toBeGreaterThan(120);
  expect(await inked(page)).toBe(0);
});

test('with a tool in hand one finger writes, and the page stays where it is', async ({ page }) => {
  const hand = await open(page, 'ปากกา');
  const at = await hand.frame();
  await hand.drag([at.x - 80, at.y - 60], [at.x + 80, at.y - 40]);
  await expect.poll(() => inked(page)).toBeGreaterThan(200);
  expect((await hand.frame()).top).toBe(0);
});

test('two fingers size the page with every movement, and it is never covered or blank on the way', async ({ page }) => {
  const hand = await open(page, 'ปากกา');
  const at = await hand.frame();
  const first = page.locator('[data-page="1"]');
  const look = () => first.evaluate((row) => ({
    w: Math.round(row.getBoundingClientRect().width),
    covered: !!row.querySelector('[role="status"]'),
    blank: ![...row.querySelectorAll('canvas')].some((c) => c.width > 0 && getComputedStyle(c).cursor !== 'crosshair'),
  }));
  const before = await look();
  await hand.touch('touchStart', [at.x - 40, at.y - 90], [at.x + 40, at.y - 90]);
  const seen = [];
  for (let i = 1; i <= 20; i++) {
    await hand.touch('touchMove', [at.x - 40 - i * 3, at.y - 90], [at.x + 40 + i * 3, at.y - 90]);
    await hand.step();
    seen.push(await look());
  }
  await hand.touch('touchEnd');
  expect(new Set(seen.map((s) => s.w)).size, seen.map((s) => s.w).join(' ')).toBeGreaterThan(14);
  expect(seen.filter((s) => s.covered || s.blank)).toEqual([]);
  // The size the fingers left is the size it keeps, sharp again.
  const left = seen.at(-1).w;
  expect(left).toBeGreaterThan(before.w * 1.8);
  await expect(page.locator('[data-page="1"][data-render-state="ready"]')).toBeVisible();
  await expect.poll(async () => Math.abs((await look()).w - left)).toBeLessThan(4);
  expect((await look()).covered).toBe(false);
  expect(await inked(page), 'the first finger of a pinch left a mark').toBe(0);
});

test('a pen writes on a document that a finger only moves', async ({ page }) => {
  const hand = await open(page);
  const at = await hand.frame();
  const pen = (type, x, y) => hand.cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: 0.6 });
  await pen('mousePressed', at.x - 60, at.y - 80);
  for (let i = 1; i <= 12; i++) { await pen('mouseMoved', at.x - 60 + i * 10, at.y - 80 + 8 * Math.sin(i)); await hand.step(); }
  await pen('mouseReleased', at.x + 60, at.y - 80);
  await expect.poll(() => inked(page)).toBeGreaterThan(200);
});

test('a pinch that starts on a line does not rub it out, a tap does', async ({ page }) => {
  const hand = await open(page, 'ปากกา');
  const at = await hand.frame();
  await hand.drag([at.x - 90, at.y - 60], [at.x + 90, at.y - 60]);
  await expect.poll(() => inked(page)).toBeGreaterThan(200);
  const eraser = page.getByRole('button', { name: /^ยางลบ/ });
  await eraser.click();
  await eraser.click(); // the tool in hand opens its options
  await page.getByRole('button', { name: 'ลบทั้งเส้นที่แตะ' }).click();
  await eraser.click();
  // Out and back in, so the line ends where it was.
  await hand.touch('touchStart', [at.x - 30, at.y - 60]);
  await hand.touch('touchStart', [at.x - 30, at.y - 60], [at.x + 50, at.y - 60]);
  for (const i of [2, 4, 6, 8, 6, 4, 2, 0]) { await hand.touch('touchMove', [at.x - 30 - i * 4, at.y - 60], [at.x + 50 + i * 4, at.y - 60]); await hand.step(); }
  await hand.touch('touchEnd');
  await expect(page.locator('[data-page="1"][data-render-state="ready"]')).toBeVisible();
  await expect.poll(() => inked(page)).toBeGreaterThan(200);
  await hand.touch('touchStart', [at.x - 30, at.y - 60]);
  await hand.touch('touchEnd');
  await expect.poll(() => inked(page)).toBe(0);
});
