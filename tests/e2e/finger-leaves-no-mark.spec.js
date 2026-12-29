// A phone sets :hover on what was tapped and keeps it there until the next tap, so a chip stayed tinted and a card stayed
// lifted. src/lib/family/hover-gate-plugin.mjs writes every :hover rule for a mouse only.
import { expect, test } from './fixtures.js';

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', '"essential"');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', '"all"');
  });
});

const drawn = (el) => el.evaluate((node) => { const s = getComputedStyle(node); return [s.backgroundColor, s.borderColor, s.color, s.boxShadow, s.textDecorationLine, s.filter].join(' | '); });
/** Nothing of it moves or fades any more. */
const settled = (el) => el.evaluate((node) => Promise.all(node.getAnimations().map((a) => a.finished.catch(() => {}))));

test('what a finger has touched looks as it did before', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'a mouse has a hover of its own');
  for (const [path, name] of [['/app/faculty', '.vmx-chip:not([aria-pressed="true"])'], ['/app/study', '[data-subject="epidemiology"]'], ['/wiki', '.vw-spine']]) {
    await page.goto(path);
    const el = page.locator(name).first();
    await expect(el).toBeVisible({ timeout: 20_000 });
    await settled(el);
    const before = await drawn(el);
    // The tap itself opens nothing here: what it opens would hide the mark.
    await el.evaluate((node) => node.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); }, { capture: true, once: true }));
    await el.tap();
    await settled(el);
    await expect.poll(() => drawn(el), path).toBe(before);
  }
});

test('no stylesheet of a page draws a hover for a finger', async ({ page }) => {
  for (const path of ['/', '/app', '/app/tissues', '/wiki', '/blog/']) {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
    const loose = await page.evaluate(() => {
      const found = [];
      const read = (rules, mouse) => {
        for (const rule of rules) {
          if (!mouse && rule.selectorText && /:hover/.test(rule.selectorText.replace(/:not\([^)]*\)/g, ''))) found.push(rule.selectorText);
          if (rule.cssRules) read(rule.cssRules, mouse || /hover:\s*hover/.test(rule.conditionText || rule.media?.mediaText || ''));
        }
      };
      for (const sheet of document.styleSheets) if (!sheet.href || sheet.href.startsWith(location.origin)) read(sheet.cssRules, false);
      return found;
    });
    expect(loose.slice(0, 5), path).toEqual([]);
  }
});
