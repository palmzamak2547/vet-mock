// A word of the glossary in a question opens a card with its meaning and the questions that belong to it.
// Which questions those are is an index of its own (13 KB on the wire), asked for after the question is on
// the screen and never part of what a set waits for.
import { test, expect } from './fixtures.js';
import { bankFiles, readBank } from '../../scripts/lib/bank-file.mjs';
import { detectTerms } from '../../src/lib/term-detect.js';
import { entryKey } from '../../src/data/glossary.js';
import { GLOSSARY_RELATED } from '../../src/data/glossary-related.generated.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';

const INDEX = /glossary-related[^/]*\.js/;
const related = (hit) => (GLOSSARY_RELATED[entryKey(hit.entry)] || []).length;

let q;
let hit;
test.beforeAll(async () => {
  const found = [];
  for (const file of bankFiles('src/data')) {
    for (const x of (await readBank(file)).questions) {
      const first = typeof x.q === 'string' && x.q.length < 220 && isQuestionDeliverable(x) && detectTerms(x.q, x.subject)[0];
      if (first && related(first) > 3) found.push([x, first]);
    }
  }
  [q, hit] = found.sort((a, b) => a[0].id - b[0].id)[0];
});

test('a word in the question opens its card, and the index of its questions comes after the question', async ({ page }) => {
  const asked = [];
  page.on('request', (r) => { if (INDEX.test(r.url())) asked.push(r.url()); });
  const pin = { id: 1, type: 'question', label: 'ข้อที่มีคำศัพท์', payload: { id: q.id, subject: q.subject, stem: q.q }, addedAt: 1 };
  await page.addInitScript(([seed, year]) => {
    localStorage.setItem('vmx-selected-year', String(year));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-pinboard', JSON.stringify([seed]));
  }, [pin, q.year]);
  await page.goto('/app/pinboard');
  await page.getByRole('button').filter({ has: page.getByText(pin.label, { exact: true }) }).click();
  const word = page.locator('.vmx-question-card .vmx-term').first();
  await expect(word).toBeVisible({ timeout: 30_000 });
  expect(asked, 'asked for with the question').toEqual([]);

  await word.click();
  const card = page.getByRole('dialog', { name: `Definition: ${hit.entry.term}` });
  await expect(card).toContainText(hit.entry.defShort);
  const go = card.getByRole('button', { name: `ข้อที่เกี่ยวข้อง ${related(hit)} ข้อ` });
  await expect(go).toBeInViewport({ ratio: 1 });
  expect(asked).toHaveLength(1);

  // The card grew by that button: it still stands clear of the word it explains, and all of its text
  // can be scrolled to with the button in place.
  const at = await card.boundingBox();
  const wordAt = await word.boundingBox();
  expect(at.y >= 0 && (at.y + at.height <= wordAt.y || at.y >= wordAt.y + wordAt.height), JSON.stringify([at, wordAt])).toBe(true);
  await card.locator('.vmx-term-meaning').evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(go).toBeInViewport({ ratio: 1 });
  await go.click();
  await expect(card).toHaveCount(0);
});
