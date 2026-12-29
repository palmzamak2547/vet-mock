import { test, expect } from './fixtures.js';

// What a press opens or says has to be where it can be read: found by the random walk (5.404.1).

test.use({ serviceWorkers: 'block' });
const student = (context, look = {}) => context.addInitScript((look) => {
  localStorage.setItem('vmx-selected-year', '5');
  localStorage.setItem('vmx-seen-landing', '1');
  localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  for (const [k, v] of Object.entries(look)) localStorage.setItem(k, v);
}, look);
const box = (locator) => locator.evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
});
const still = (locator) => locator.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));

for (const [width, height, design] of [[390, 664], [480, 960], [1133, 687], [480, 960, 'classic']]) {
  test(`the profile page's row for theme and colour opens a panel that is whole on the screen, at ${width}${design ? ` in the ${design} look` : ''}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await student(context, design && { 'vmx-design': design });
    await page.goto('/app', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'โปรไฟล์', exact: true }).filter({ visible: true }).first().click();
    const row = page.getByRole('main').getByRole('button', { name: 'ธีมและสี', exact: true });
    // A page that has just come takes the focus once; the row is pressed after that.
    await expect(page.getByRole('main')).toBeFocused();
    // Near the lower edge, where a panel that hangs from the row has no room.
    await row.evaluate((el) => el.scrollIntoView({ block: 'end' }));
    await row.focus();
    await page.keyboard.press('Enter');
    const panel = page.getByRole('dialog', { name: 'ตั้งค่าหน้าตาแอป', exact: true });
    await expect(panel.getByRole('button', { name: 'English', exact: true })).toBeVisible();
    await expect(panel).toHaveCount(1);
    await still(panel);
    const at = await box(panel);
    expect(at.top >= 0 && at.left >= 0 && at.right <= width && at.bottom <= height, JSON.stringify(at)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(row).toBeFocused();
  });
}

test('every sentence of the panel for theme and colour is read without moving it sideways', async ({ page, context }) => {
  await page.setViewportSize({ width: 480, height: 960 });
  await student(context);
  await page.goto('/app/review', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'ตั้งค่าหน้าตาแอป', exact: true }).first().click();
  const panel = page.getByRole('dialog', { name: 'ตั้งค่าหน้าตาแอป', exact: true });
  await panel.getByText('Mochi และการเคลื่อนไหว', { exact: true }).click();
  await expect(panel.getByText(/เสียงสั้น ๆ ตอนเลือกคำตอบ|เล่นเสียงนี้ไม่ได้/)).toBeVisible();
  expect(await panel.evaluate((el) => { el.scrollLeft = 200; return el.scrollLeft; })).toBe(0);
});

for (const [width, height] of [[390, 664], [480, 960], [1133, 687]]) {
  test(`what a press in the Atlas has done is said in view, clear of the tools, and goes by itself, at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      // No 3D: the tools and the message stand where they stand with it.
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return String(type).includes('webgl') ? null : original.call(this, type, ...args);
      };
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } });
    });
    await page.goto('/app/atlas#specimen=canine-skull-base-cuhl9', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'แชร์ตัวอย่าง Atlas', exact: true }).click();
    const said = page.locator('.vmx-atlas-notice');
    await expect(said).toContainText('คัดลอกลิงก์');
    const [note, tools] = [await box(said), await box(page.locator('.vmx-atlas-tools'))];
    const over = note.left < tools.right && note.right > tools.left && note.top < tools.bottom && note.bottom > tools.top;
    expect(over, JSON.stringify({ note, tools })).toBe(false);
    expect(note.top >= 0 && note.bottom <= height && note.left >= 0 && note.right <= width, JSON.stringify(note)).toBe(true);
    await expect(said).toHaveCount(0, { timeout: 9000 });
  });
}

test('one word of the logo leaves before the next one comes', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await student(context);
  // The swap is read from its own animations, so a busy machine cannot be late for it.
  await page.addInitScript(() => {
    window.swaps = [];
    document.addEventListener('animationstart', (event) => {
      if (event.animationName !== 'vmx-word-in' && event.animationName !== 'vmx-word-out') return;
      const box = event.target.closest('.vmx-wordmark-cycle');
      if (!box?.querySelector('.is-out')) return;
      window.swaps.push(box.getAnimations({ subtree: true }).map((a) => ({ name: a.animationName, ...a.effect.getComputedTiming() }))
        .map(({ name, delay, endTime }) => ({ name, delay, endTime })));
    }, true);
  });
  await page.goto('/app', { waitUntil: 'domcontentloaded' });
  await expect.poll(() => page.evaluate(() => window.swaps.some((s) => new Set(s.map((a) => a.name)).size === 2)), { timeout: 20000 }).toBe(true);
  const swap = await page.evaluate(() => window.swaps.find((s) => new Set(s.map((a) => a.name)).size === 2));
  const gone = Math.max(...swap.filter((a) => a.name === 'vmx-word-out').map((a) => a.endTime));
  const comes = Math.min(...swap.filter((a) => a.name === 'vmx-word-in').map((a) => a.delay));
  expect(comes, JSON.stringify(swap)).toBeGreaterThanOrEqual(gone);
});

test('the way back stays where it is under a finger that has let go', async ({ page, context }) => {
  await page.setViewportSize({ width: 480, height: 960 });
  await student(context);
  await page.goto('/app/review', { waitUntil: 'domcontentloaded' });
  const back = page.locator('.vmx-back-chip');
  await still(back);
  const before = await box(back);
  // On a phone a press leaves the button in its hover look until the next press.
  await back.hover();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await still(back);
  expect(await box(back)).toEqual(before);
  expect(before.left).toBeGreaterThanOrEqual(0);
});
