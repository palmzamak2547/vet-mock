import { test, expect } from './fixtures.js';

// The new design's text floor (src/styles-landing.css, src/styles-glass.css). In font-size, 1em is the
// parent's size, and 5.337.0 shipped the floor at full specificity, so every paragraph, list item and
// term on the landing took its parent's 16 px: on a phone the top line wrapped with "จุฬา" alone on its
// second line, the night panel's 28 px line fell to 16 px and the 12 px stat labels grew to two lines.
//
// The rule: in the new design each text keeps the size it has in Classic, and Thai text set under 14 px
// reaches 14 px. Nothing shrinks: .lp-how-step p sets the step visuals' 12 px labels at 16 to 18 px in
// Classic, and a lift that outranked it brought them down to 14.

async function sizes(page, design) {
  await page.evaluate((d) => localStorage.setItem('vmx-design', d), design);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-design', design);
  await expect(page.locator('.lp-foot-small').first()).toBeAttached();
  return page.evaluate(() => [...document.querySelectorAll('.lp-root :is(p, li, dd, dt)')].map((el) => ({
    name: `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${el.textContent.trim().slice(0, 24)}"`,
    size: parseFloat(getComputedStyle(el).fontSize),
  })));
}

for (const [width, height] of [[390, 664], [1280, 800]]) {
  test(`the new design keeps each landing text's own size at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?e2e-fresh=1');
    const classic = await sizes(page, 'classic');
    const glass = await sizes(page, 'glass');
    expect(glass.map(({ name }) => name), 'the same texts in both designs').toEqual(classic.map(({ name }) => name));
    const off = classic.flatMap(({ name, size }, i) => (Math.abs(glass[i].size - Math.max(14, size)) > 0.05
      ? [`${name}: ${size} px in Classic, ${glass[i].size} px in the new design`] : []));
    expect(off, 'texts whose new-design size is not the larger of 14 px and their Classic size').toEqual([]);
    if (width < 400) {
      const lines = await page.locator('.lp-eyebrow > span:not(.vmx-mochi)').evaluate((span) => {
        const range = document.createRange();
        range.selectNodeContents(span);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
      });
      expect(lines, 'the top line fits on one line of a phone').toBe(1);
    }
  });
}

// Under 375 px the top line takes two lines. Thai sets no space between words, so Chromium broke inside
// the first phrase (ทำโดยนิสิตสัตวแพทย์ / จุฬา ให้นิสิต...); it now breaks only where the text has a space.
test('on a 360 px phone the top line breaks only between its phrases', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/?e2e-fresh=1');
  const span = page.locator('.lp-eyebrow > span:not(.vmx-mochi)');
  await expect(span).toBeVisible();
  const inside = await span.evaluate((el) => {
    const breaks = [];
    let top = null;
    let prev = '';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      for (let i = 0; i < n.length; i += 1) {
        const range = document.createRange();
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        const box = range.getClientRects()[0];
        if (box) {
          const y = Math.round(box.top);
          if (top !== null && y > top + 4 && prev !== ' ') breaks.push(`${n.data.slice(Math.max(0, i - 6), i)} / ${n.data.slice(i, i + 6)}`);
          top = y;
        }
        prev = n.data[i];
      }
    }
    return breaks;
  });
  expect(inside, 'line breaks inside a phrase').toEqual([]);
});
