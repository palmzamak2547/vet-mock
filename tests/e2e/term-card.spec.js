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

// Demodex: a word with a picture of the library, in the stem of a question of Com 4.
const openMite = async (page, size) => {
  const mite = (await readBank(bankFiles('src/data').find((file) => file.endsWith('questions-com4.js')))).questions.find(({ id }) => id === 909);
  const pin = { id: 1, type: 'question', label: 'ข้อที่มีภาพ', payload: { id: 909, subject: 'com4', stem: mite.q }, addedAt: 1 };
  await page.setViewportSize(size);
  await page.addInitScript(([seed, year]) => {
    localStorage.setItem('vmx-selected-year', String(year));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-pinboard', JSON.stringify([seed]));
  }, [pin, mite.year]);
  await page.goto('/app/pinboard');
  await page.getByRole('button').filter({ has: page.getByText(pin.label, { exact: true }) }).click();
  const word = page.locator('.vmx-question-card .vmx-term').first();
  await expect(word).toBeVisible({ timeout: 30_000 });
  await word.click();
  return { word, card: page.getByRole('dialog', { name: 'Definition: Demodex' }) };
};

test('the picture of a word opens large over its card, and Back leaves the card as it was', async ({ page }) => {
  const { card } = await openMite(page, { width: 480, height: 960 });
  const picture = card.getByRole('button', { name: /^เปิดภาพ / });
  await expect(picture.locator('img')).toBeVisible();
  await picture.click();
  const room = page.locator('.vmx-drill');
  await expect(room.getByRole('application')).toBeVisible();
  await room.getByRole('application').click({ position: { x: 40, y: 40 } });
  await page.goBack();
  await expect(room).toHaveCount(0);
  await expect(card).toContainText('cigar-shaped mite');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
});

test('beside options in a column of their own the card stands whole under the word, and covers none of them', async ({ page }) => {
  const { word, card } = await openMite(page, { width: 1133, height: 687 });
  await expect(card.getByRole('button', { name: /^เปิดภาพ / }).locator('img')).toBeVisible();
  await expect.poll(async () => {
    const [box, at] = [await card.boundingBox(), await word.boundingBox()];
    const options = await page.locator('.vmx-option').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().left));
    const cut = await card.locator('.vmx-term-meaning').evaluate((el) => el.scrollHeight - el.clientHeight);
    return options.length === 4 && box.y > at.y + at.height && box.x + box.width < Math.min(...options) && cut <= 1;
  }).toBe(true);
});

test('in English the card tells its meaning in English and stands clear of its word', async ({ page }) => {
  const crypto = (await readBank(bankFiles('src/data').find((file) => file.endsWith('questions-com5.js')))).questions.find(({ id }) => id === 564);
  const pin = { id: 1, type: 'question', label: 'card in English', payload: { id: 564, subject: 'com5', stem: crypto.q }, addedAt: 1 };
  await page.setViewportSize({ width: 480, height: 960 });
  await page.addInitScript(([seed, year]) => {
    localStorage.setItem('vmx-selected-year', String(year));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-lang', JSON.stringify('en'));
    localStorage.setItem('vmx-pinboard', JSON.stringify([seed]));
  }, [pin, crypto.year]);
  await page.goto('/app/pinboard');
  await page.getByRole('button').filter({ has: page.getByText(pin.label, { exact: true }) }).click();
  const word = page.locator('.vmx-question-card .vmx-term', { hasText: 'Cryptosporidium' }).first();
  await expect(word).toBeVisible({ timeout: 30_000 });
  await word.click();
  const meaning = page.getByRole('dialog', { name: 'Definition: Cryptosporidium' }).locator('.vmx-term-meaning');
  await expect(meaning).toContainText('smaller than Giardia cyst');
  expect(await meaning.innerText()).not.toMatch(/[\u0E00-\u0E7F]/);
  // The words came after the card: it is placed again for their length, whole and off the word.
  await expect.poll(async () => {
    const card = await meaning.locator('xpath=..').boundingBox(), at = await word.boundingBox();
    return card.y >= 0 && card.y + card.height <= 960 && (card.y + card.height <= at.y || card.y >= at.y + at.height);
  }).toBe(true);
});
