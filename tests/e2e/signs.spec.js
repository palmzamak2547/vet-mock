// ============================================================
// The question screen says an answer once, in the site's own signs
// ============================================================
// After a wrong answer the key stood twice, 100 px apart: green among the
// options and again in a box under "ดูเฉลยด้านล่าง". A matching question told in
// a sentence how to use its menus. And ✓, ✗, ◐, ≥ and CO₂ were drawn with
// whatever font the device had (scripts/sign-font.py).
// ============================================================

import { test, expect } from './fixtures.js';

const RIGHT = 'ให้ Ca²⁺ ≥ 1 mmol/L และดู CO₂';
const QUESTIONS = [
  { id: 60921, subject: 'vca', year: 4, type: 'mcq', q: 'แม่วัวล้มหลังคลอด ควรทำอย่างไรก่อน', options: ['รอดูอาการ', RIGHT, 'ให้ NaCl'], answer: 1, explain: 'pH ↔ Ca²⁺ และ HCO₃⁻ ≈ 24' },
  { id: 60922, subject: 'vca', year: 4, type: 'match', q: 'จับคู่ยากับกลุ่ม', pairs: [{ left: 'Ivermectin', right: 'Macrocyclic lactone' }, { left: 'Praziquantel', right: 'Isoquinoline' }, { left: 'Toltrazuril', right: 'Triazinetrione' }] },
];

async function openSet(page, questions) {
  await page.addInitScript((questions) => {
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, sessionId: '5c0c3c9e-7a0d-4a62-9f0e-2b7d1c4e9a35', questions, answers: {}, currentIdx: 0, useTimer: false, instantFeedback: true,
      mode: 'quick', submitted: false, selectedYear: 4, selectedPhase: '2-final', savedAt: Date.now(),
    }));
  }, questions);
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
}

test.use({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' });

test('a wrong answer: the key is seen once, green among the options, and still read aloud', async ({ page }) => {
  await openSet(page, QUESTIONS.slice(0, 1));
  await page.locator('.vmx-option', { hasText: 'รอดูอาการ' }).click();
  const panel = page.locator('.vmx-instant-feedback');
  await expect(panel.locator('.v')).toHaveText('✗ ยังไม่ใช่');
  await expect(page.locator('.vmx-option.is-correct')).toContainText(RIGHT);
  const again = panel.getByText(RIGHT);
  await expect(again).toHaveCount(1);
  const seen = await again.evaluate((el) => { const box = (el.closest('.vmx-sr-only') || el).getBoundingClientRect(); return box.width * box.height; });
  expect(seen, 'the key stands a second time in the panel').toBeLessThanOrEqual(4);
  // The kind of question is what the page already shows.
  await expect(page.locator('.vmx-q-meta')).not.toContainText('ปรนัย');
});

test('the signs of a question come from the site, not from the device', async ({ page, browserName }) => {
  await openSet(page, QUESTIONS.slice(0, 1));
  await page.locator('.vmx-option', { hasText: 'รอดูอาการ' }).click();
  await expect(page.locator('.vmx-instant-feedback .w')).toContainText('↔');
  await expect.poll(() => page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded' && /U\+2713/i.test(f.unicodeRange)).length)).toBeGreaterThan(0);
  if (browserName !== 'chromium') return;
  // Which font drew each letter, as the browser's own inspector tells it.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument');
  for (const selector of ['.vmx-option.is-correct', '.vmx-option.is-wrong', '.vmx-instant-feedback .v', '.vmx-instant-feedback .w']) {
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: `${selector}, ${selector} *` });
    // An element tells only of its own words, so every one below it is asked.
    const fonts = (await Promise.all(nodeIds.map((nodeId) => cdp.send('CSS.getPlatformFontsForNode', { nodeId })))).flatMap((r) => r.fonts);
    expect(fonts.length, selector).toBeGreaterThan(0);
    expect(fonts.filter((f) => !f.isCustomFont).map((f) => `${f.familyName} drew ${f.glyphCount}`), selector).toEqual([]);
  }
});

test('a matching question shows how many rows are done as dots', async ({ page }) => {
  await openSet(page, QUESTIONS.slice(1));
  await expect(page.getByRole('img', { name: 'ตอบแล้ว 0 จาก 3 ข้อ' })).toBeVisible();
  await expect(page.getByText('จากเมนูตัวเลือกในแต่ละข้อ')).toHaveCount(0);
  await page.locator('.vmx-match-select-row select').nth(1).selectOption({ index: 1 });
  const count = page.getByRole('img', { name: 'ตอบแล้ว 1 จาก 3 ข้อ' });
  await expect(count).toBeVisible();
  expect(await count.locator('i').evaluateAll((dots) => dots.map((d) => d.classList.contains('is-on')))).toEqual([false, true, false]);
});
