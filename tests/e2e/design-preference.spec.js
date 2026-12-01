import { test, expect } from './fixtures.js';

test.use({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-pwa-install-dismissed', '1');
    localStorage.setItem('vmx-onboarding-seen', '1');
  });
});

test('the classic design persists and keeps the phone chrome in place', async ({ page }) => {
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-design', 'glass');
  const header = page.locator('.vmx-header');
  const tabs = page.locator('.vmx-bottom-nav');
  await expect(header).toBeVisible();
  await expect(tabs).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  const trigger = page.getByRole('button', { name: 'ตั้งค่าหน้าตาแอป', exact: true });
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'ตั้งค่าหน้าตาแอป', exact: true });
  const group = panel.getByRole('radiogroup', { name: 'หน้าตาแอป' });
  const glass = group.getByRole('radio', { name: 'ดีไซน์ใหม่' });
  const classic = group.getByRole('radio', { name: 'ดีไซน์เดิม' });
  await expect(glass).toBeChecked();
  const geometry = () => Promise.all([header.boundingBox(), tabs.boundingBox()]);
  const before = await geometry();
  const checkAppearanceCards = async () => {
    await expect(panel).toHaveCSS('backdrop-filter', 'none');
    for (const card of [glass, classic]) {
      await expect(card).toHaveCSS('border-radius', '12px');
      expect(await card.evaluate((button) => {
        const box = button.getBoundingClientRect();
        const text = document.createRange();
        text.selectNode(button.lastElementChild.firstChild);
        return Array.from(text.getClientRects()).every((rect) => (
          rect.left >= box.left && rect.right <= box.right && rect.top >= box.top && rect.bottom <= box.bottom
        ));
      })).toBe(true);
    }
  };
  await checkAppearanceCards();

  await classic.click();
  await expect(classic).toBeChecked();
  await expect(root).toHaveAttribute('data-design', 'classic');
  await checkAppearanceCards();
  expect(await geometry()).toEqual(before);
  await page.reload();
  await expect(root).toHaveAttribute('data-design', 'classic');
  await expect(header).toBeVisible();
  await trigger.click();
  await expect(classic).toBeChecked();
  await classic.focus();
  await classic.press('ArrowLeft');
  await expect(glass).toBeFocused();
  await expect(glass).toBeChecked();
  await expect(root).toHaveAttribute('data-design', 'glass');
  await page.setViewportSize({ width: 1280, height: 800 });
  await checkAppearanceCards();
});

for (const viewport of [{ width: 390, height: 664 }, { width: 664, height: 390 }, { width: 1280, height: 800 }]) {
  test(`the header scrolls with the page and the picker clears navigation at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const root = page.locator('html');
    const header = page.locator('.vmx-header');
    const trigger = header.locator('.vmx-theme-btn[aria-expanded]');
    const panel = header.locator('.vmx-theme-panel');
    await expect(trigger).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const initial = [];
    for (const design of ['glass', 'classic']) {
      await expect(root).toHaveAttribute('data-design', design);
      await expect(header).toHaveCSS('position', 'static');
      await expect(header).toHaveCSS('top', 'auto');
      await expect(header).toHaveCSS('z-index', 'auto');
      initial.push(await header.boundingBox());

      await trigger.click();
      await expect(panel).toBeVisible();
      const layers = await panel.evaluate((picker) => {
        const nav = document.querySelector('.vmx-bottom-nav');
        const navStyle = getComputedStyle(nav);
        if (navStyle.display === 'none') return null;
        const p = picker.getBoundingClientRect();
        const n = nav.getBoundingClientRect();
        const top = Math.max(p.top, n.top);
        const bottom = Math.min(p.bottom, n.bottom);
        return {
          pickerZ: Number(getComputedStyle(picker).zIndex),
          navZ: Number(navStyle.zIndex),
          overNav: top < bottom ? picker.contains(document.elementFromPoint((p.left + p.right) / 2, (top + bottom) / 2)) : null,
        };
      });
      if (viewport.width < 1024) expect(layers.pickerZ).toBeGreaterThan(layers.navZ);
      if (viewport.width === 664 || layers?.overNav != null) expect(layers.overNav).toBe(true);
      await trigger.press('Escape');
      await expect(panel).toBeHidden();

      const scroll = () => header.evaluate((el) => ({ top: el.getBoundingClientRect().top, y: window.scrollY }));
      const before = await scroll();
      await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }));
      await expect.poll(async () => (await scroll()).y).toBeGreaterThan(50);
      const after = await scroll();
      expect(after.top - before.top).toBeCloseTo(before.y - after.y);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      if (design === 'glass') {
        await trigger.click();
        await panel.getByRole('radio', { name: 'ดีไซน์เดิม' }).click();
        await trigger.press('Escape');
      }
    }
    expect(initial[1]).toEqual(initial[0]);
  });
}
