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

test('Glass outlines the keyboard control without framing the focused route', async ({ page }) => {
  await page.goto('/app/study');
  const main = page.locator('#main[data-view="subject-select"]');
  const skip = page.locator('.vmx-skip-link');
  await skip.focus();
  await skip.press('Enter');
  await expect(main).toBeFocused();
  await expect(main).toHaveCSS('outline-style', 'none');
  const input = main.getByRole('textbox', { name: 'ค้นหาวิชา' });
  await input.focus();
  await expect(input).toHaveCSS('outline-width', '2px');
  await expect(input).toHaveCSS('outline-offset', '2px');
});

test('browser chrome follows the active palette and theme in glass', async ({ page }) => {
  const matchTheme = async () => {
    const sage = await page.locator('html').evaluate((root) => getComputedStyle(root).getPropertyValue('--clr-sage').trim());
    await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', sage);
    return sage;
  };
  await page.addInitScript(() => {
    localStorage.setItem('vmx-theme', '"light"');
    localStorage.setItem('vmx-palette', '"ocean"');
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'ocean');
  const light = await matchTheme();
  const trigger = page.getByRole('button', { name: 'ตั้งค่าหน้าตาแอป', exact: true });
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'ตั้งค่าหน้าตาแอป' });
  await panel.getByRole('button', { name: 'มืด', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await matchTheme()).not.toBe(light);
  await trigger.click();
  await panel.getByRole('radio', { name: 'ดีไซน์เดิม' }).click();
  await expect(page.locator('#vmx-glass-theme-color')).not.toHaveAttribute('name', 'theme-color');
});

// The dark theme named its action colour by value, for the green: the first card of Home kept a green frame round a
// plum button (5.348.0). The green itself stays as it was.
test('in the dark theme the action colour follows the palette', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vmx-theme', '"dark"'));
  await page.goto('/');
  const colours = (palette) => page.locator('html').evaluate((root, name) => {
    if (name) root.dataset.palette = name; else delete root.dataset.palette;
    const read = (key) => getComputedStyle(root).getPropertyValue(key).trim();
    return { action: read('--vmx-color-learning'), accent: read('--clr-sage') };
  }, palette);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  for (const palette of ['ocean', 'plum', 'cherry', 'mono', 'forest']) {
    const { action, accent } = await colours(palette);
    expect(action, palette).toBe(accent);
  }
  expect((await colours(null)).action).toBe('#5f8a5f');
});

test('the classic design persists and restores the original phone chrome', async ({ page }) => {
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
  const geometry = async () => {
    const controls = await header.locator('.vmx-logo-btn, .vmx-context-pill, .vmx-theme-btn').all();
    return Promise.all([header, tabs, ...controls].map((element) => element.boundingBox()));
  };
  const tabColours = () => tabs.evaluate((nav) => {
    const active = nav.querySelector('.vmx-bottom-nav-item.active');
    return [
      getComputedStyle(active).color,
      getComputedStyle(active.querySelector('.vmx-bottom-nav-pill')).backgroundColor,
      getComputedStyle(nav.querySelector('.vmx-bottom-nav-item:not(.active)')).color,
    ];
  });
  const before = await geometry();
  const glassColours = await tabColours();
  const stage = page.locator('.vmx-app > .vmx-stage');
  await expect(stage).toHaveCSS('position', 'fixed');
  await expect(tabs).toHaveCSS('border-radius', '28px');
  expect(before[1].x).toBe(12);
  const checkAppearanceCards = async (design) => {
    await expect(panel).toHaveCSS('backdrop-filter', design === 'glass' ? /blur\(22px\)/ : 'none');
    const preview = (card) => card.evaluate((button) => {
      const thumbnail = button.firstElementChild;
      const header = thumbnail.querySelector('.vmx-design-preview-head') || thumbnail.children[1];
      return {
        radius: getComputedStyle(header).borderTopLeftRadius,
        bar: getComputedStyle(thumbnail.lastElementChild).backgroundColor,
      };
    });
    const [newLook, oldLook] = await Promise.all([preview(glass), preview(classic)]);
    expect(newLook.radius).not.toBe(oldLook.radius);
    expect(newLook.bar).not.toBe(oldLook.bar);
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
  await checkAppearanceCards('glass');

  await classic.click();
  await expect(classic).toBeChecked();
  await expect(root).toHaveAttribute('data-design', 'classic');
  await checkAppearanceCards('classic');
  await expect(stage).toBeHidden();
  expect((await geometry())[1].x).toBe(0);
  const classicColours = await tabColours();
  expect(classicColours[0]).toBe(glassColours[0]);
  expect(classicColours[2]).toBe(glassColours[2]);
  expect(classicColours[1]).not.toBe(glassColours[1]);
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
  await checkAppearanceCards('glass');
});

for (const viewport of [{ width: 390, height: 664 }, { width: 664, height: 390 }, { width: 1280, height: 800 }]) {
  test(`Glass chrome sticks, Classic scrolls, and the picker clears navigation at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const root = page.locator('html');
    const header = page.locator('.vmx-header');
    const frame = page.locator('.vmx-header-frame');
    const trigger = header.locator('.vmx-theme-wrap > button[aria-expanded]');
    const panel = header.locator('.vmx-theme-panel');
    await expect(trigger).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const initial = [];
    for (const design of ['glass', 'classic']) {
      await expect(root).toHaveAttribute('data-design', design);
      await expect(frame).toHaveCSS('position', design === 'glass' ? 'sticky' : 'static');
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
      // The boot shell already has the header while the Home view is still loading, and Home's entry puts
      // the page at the top when its chunk arrives (ViewEntry in App.jsx): a scroll made before
      // that went back to 0 on a busy machine (2 of 18 runs under load, 8 Dec 2026). The scroll waits for Home.
      await expect(page.locator('.vmx-home-hero')).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.scrollingElement.scrollHeight - window.innerHeight)).toBeGreaterThan(50);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const before = await scroll();
      const material = () => frame.evaluate((el) => Number(getComputedStyle(el, '::before').opacity));
      const timeline = design === 'glass' && await frame.evaluate((el) =>
        getComputedStyle(el, '::before').animationName === 'vmx-glass-chrome');
      if (timeline) await expect.poll(material).toBe(0);
      await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }));
      await expect.poll(async () => (await scroll()).y).toBeGreaterThan(50);
      const after = await scroll();
      if (design === 'glass') {
        expect(after.top).toBeCloseTo(0);
        await expect.poll(material).toBe(1);
      } else {
        expect(after.top - before.top).toBeCloseTo(before.y - after.y);
      }
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      if (design === 'glass') {
        await trigger.click();
        await panel.getByRole('radio', { name: 'ดีไซน์เดิม' }).click();
        await trigger.press('Escape');
      }
    }
    for (const edge of ['x', 'width']) expect(initial[1][edge]).toEqual(initial[0][edge]);
    expect(initial[0].y).toBeCloseTo(0);
    expect(initial[1].y).toBeCloseTo(20);
  });
}

test('phone overlays stay flat inside each other and use opaque fallbacks', async ({ page }) => {
  await page.goto('/');
  const count = () => page.locator('body').evaluate((body) => {
    const blurred = [...body.querySelectorAll('*')].filter((el) => {
      if (!el.getClientRects().length) return false;
      const style = getComputedStyle(el);
      return (style.backdropFilter || style.webkitBackdropFilter || 'none') !== 'none';
    });
    return { total: blurred.length, nested: blurred.some((el) => blurred.some((parent) => parent !== el && parent.contains(el))) };
  });
  await expect(page.locator('.vmx-bottom-nav')).toHaveCSS('backdrop-filter', /blur\(22px\)/);
  await page.locator('.vmx-theme-wrap > button').click();
  await expect(page.locator('.vmx-theme-panel')).toHaveCSS('backdrop-filter', /blur\(22px\)/);
  const { total, nested } = await count();
  expect(total).toBeLessThanOrEqual(3);
  expect(nested).toBe(false);
  // Firefox's emulated prefers-contrast reaches matchMedia at once but the page's styles only when it loads
  // again: CI's Firefox kept blur(22px) on 7 Dec 2026, and Firefox 155 here kept it a second later, then
  // drew the fallback after a reload. So the page loads under the setting, as a student's would.
  await page.emulateMedia({ contrast: 'more' });
  await page.reload();
  await page.locator('.vmx-theme-wrap > button').click();
  await expect(page.locator('.vmx-theme-panel')).toHaveCSS('backdrop-filter', 'none');
  await expect(page.locator('.vmx-theme-panel')).toHaveCSS('background-color', 'rgb(253, 248, 239)');
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(page.locator('.vmx-stage')).toBeHidden();
  await expect(page.locator('.vmx-theme-panel')).toHaveCSS('backdrop-filter', 'none');
});
