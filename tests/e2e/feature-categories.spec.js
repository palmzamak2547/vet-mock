import { test, expect } from './fixtures.js';
import { FEATURE_CATEGORIES } from '../../src/lib/feature-registry.js';

// Categories come from the registry, not from this file, so the spec fails when
// the menu drops or renames a group Palm asked for on 2026-10-11 rather than
// when someone edits a string here.
const categoryLabel = (id) => FEATURE_CATEGORIES.find((cat) => cat.id === id).label;

function groupFor(page, label) {
  return page.locator('.vmx-feature-group')
    .filter({ has: page.getByRole('heading', { level: 3, name: label, exact: true }) });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
});

test('the home menu is grouped under the categories the feedback asked for', async ({ page }) => {
  await page.goto('/');
  const menu = page.locator('.vmx-feature-menu');
  await expect(menu).toBeVisible();
  const registered = FEATURE_CATEGORIES.map((cat) => cat.label);
  // No group outside the registry.
  for (const rendered of await menu.locator('.vmx-feature-group h3').allTextContents()) {
    expect(registered, `"${rendered.trim()}" is not a registered category`).toContain(rendered.trim());
  }
  // Groups that replaced the old module-ordered sections. Since the game moved
  // into the rest place (5.144.5), the social group holds only account
  // features (race, groups), so this signed-out student has none to show; the
  // unit test in nav-surfaces pins what it holds once signed in.
  for (const id of ['tune', 'focus']) {
    await expect(menu.getByRole('heading', { level: 3, name: categoryLabel(id), exact: true })).toBeVisible();
  }
  await expect(menu.getByRole('heading', { level: 3, name: categoryLabel('social'), exact: true })).toHaveCount(0);
});

test('panic mode is back in its practice group instead of vanishing from Home', async ({ page }) => {
  await page.goto('/');
  const practice = groupFor(page, categoryLabel('practice'));
  await expect(practice).toHaveCount(1);
  const panic = practice.locator('[data-feature="panic-mode"]');
  await expect(panic).toHaveCount(1);
  await expect(panic).toContainText('ทบทวนเร่งด่วน');
});

// Four cards of a group stood on the page and the rest waited behind "ดูอีก N รายการ" (until 5.357.0), each with a
// sentence under its name. A picture and a name take a quarter of the room, so the whole group is there.
for (const [lang, width] of [['th', 390], ['th', 320], ['en', 390]]) {
  test(`every item of the menu is on the page at once, a picture with its name (${lang}, ${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 664 });
    await page.addInitScript((l) => localStorage.setItem('vmx-lang', JSON.stringify(l)), lang);
    await page.goto('/');
    const menu = page.locator('.vmx-feature-menu');
    await expect(menu.getByRole('heading', { level: 2 })).toHaveText(lang === 'en' ? 'More options' : 'เมนูเพิ่มเติม');
    await expect(menu.locator('[aria-expanded]')).toHaveCount(0);
    const tiles = menu.locator('[data-feature]').filter({ visible: true });
    await expect.poll(() => tiles.count()).toBeGreaterThan(14);
    await page.evaluate(() => document.fonts.ready);
    const drawn = await tiles.evaluateAll((els) => els.map((el) => {
      const label = el.querySelector('.vmx-quick-tile-label'); const box = el.getBoundingClientRect();
      const room = label.getBoundingClientRect(); const edge = el.getBoundingClientRect();
      // A word that does not fit is a span wider than the tile; a line too many is a taller text than its box.
      const words = document.createRange(); words.selectNodeContents(label);
      const wide = [...words.getClientRects()].some((r) => r.left < edge.left - 0.5 || r.right > edge.right + 0.5);
      return { id: el.dataset.feature, icon: Boolean(el.querySelector('.vmx-quick-tile-icon svg')), w: box.width, h: box.height, cut: wide || label.scrollHeight > room.height + 1 };
    }));
    expect(drawn.filter((t) => !t.icon).map((t) => t.id), 'a tile without its line icon').toEqual([]);
    expect(drawn.filter((t) => t.cut).map((t) => t.id), 'a name that is cut').toEqual([]);
    expect(drawn.filter((t) => t.w < 44 || t.h < 44).map((t) => t.id), 'a tile too small for a thumb').toEqual([]);
  });
}

test('what a place holds is still said, to a screen reader and on hover', async ({ page }) => {
  await page.goto('/');
  const wiki = page.locator('.vmx-feature-menu, .vmx-quick-grid').locator('[data-feature="vetwiki"]').filter({ visible: true }).first();
  await expect(wiki).toHaveAttribute('title', /\S/);
  await expect(wiki).toHaveAccessibleName(/^VetWiki \S+/);
});
