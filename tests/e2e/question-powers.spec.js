// The words of a question as they are read (5.390.0): a power is raised on its number, and a course without a paper does
// not say so on each of its questions.
import { test, expect } from './fixtures.js';
import { encodeQuizSet } from '../../src/lib/share-link.js';

const CHYLE = `/?qset=${encodeQuizSet([{ subject: 'poa-clinical', id: 105012 }])}`; // options with "10^9 cells/L"

for (const lang of ['th', 'en']) {
  test(`a power is raised on its number, and copied as it was written (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => { localStorage.setItem('vmx-lang', JSON.stringify(l)); localStorage.setItem('vmx-seen-landing', '1'); localStorage.setItem('vmx-consent', JSON.stringify('essential')); }, lang);
    await page.goto(CHYLE);
    const powers = page.locator('.vmx-option .vmx-pow');
    await expect(powers).toHaveCount(4);
    await expect(page.locator('.vmx-option').first()).toContainText('x 10^9 cells/L');
    const [power, line] = await powers.first().evaluate((el) => {
      const range = document.createRange(); range.selectNode(el.lastChild); const up = range.getBoundingClientRect();
      const before = el.previousSibling ?? el.parentElement.previousSibling; range.selectNodeContents(before.nodeType === 3 ? before.parentElement : before);
      const all = [...range.getClientRects()].filter((r) => r.top < up.bottom && r.bottom > up.top); const own = all[all.length - 1];
      const size = (node) => parseFloat(getComputedStyle(node).fontSize);
      return [{ middle: (up.top + up.bottom) / 2, size: size(el) }, { middle: (own.top + own.bottom) / 2, size: size(el.parentElement) }];
    });
    expect(power.middle, 'the power stands above the middle of its line').toBeLessThan(line.middle - 2);
    expect(power.size, 'and is smaller than it').toBeLessThan(line.size * 0.85);
    const meta = page.locator('.vmx-q-meta');
    await expect(meta).toContainText('POA');
    await expect(meta).not.toContainText(lang === 'th' ? 'ไม่มีสอบแยก' : 'No separate exams');
  });
}
