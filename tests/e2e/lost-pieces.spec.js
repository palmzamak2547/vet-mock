// A piece of the app fetched only when it is asked for can be lost on the way (a train, a lift, a release that
// replaced the files). The page that asked must say so and ask again by itself, never sit there as if nothing
// had been pressed.
import { test, expect, PAGE_CARD } from './fixtures.js';
import { QB_Y5_ZOONOSES_2026 } from '../../src/data/questions-y5-zoonoses-2026.js';
import QUESTION_TRANSLATIONS_ZOONOSES from '../../src/data/question-en/zoonoses.js';

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

/** A set of these questions, parked on the device before the page opens. */
async function parkSet(page, questions) {
  await page.addInitScript((rows) => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, sessionId: '6f0a1c7e-58a4-4d0b-9a55-0f2a7d3c1b91', questions: rows,
      answers: {}, currentIdx: 0, useTimer: false, mode: 'quick', selectedYear: 5, selectedPhase: '1-mid', savedAt: Date.now(),
    }));
  }, questions);
}

// The switch turned to EN, the question stayed Thai, nothing was said and nothing was tried again. The words of the
// screen come in a file of their own, so the line is in English and the question it stands under is not.
test('a question whose English text is lost says so, and turns English once it arrives', async ({ page }) => {
  const set = QB_Y5_ZOONOSES_2026.filter((q) => QUESTION_TRANSLATIONS_ZOONOSES[q.id]).slice(0, 3);
  const english = (q) => QUESTION_TRANSLATIONS_ZOONOSES[q.id].q.slice(0, 40);
  let lost = true;
  await page.route(/data-q-en-zoonoses[^/]*\.js/, (route) => (lost ? route.abort('connectionreset') : route.continue()));
  await parkSet(page, set);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  const card = page.locator('.vmx-question-card');
  await expect(card).toBeVisible({ timeout: 20_000 });
  await page.getByRole('switch', { name: 'ภาษาอังกฤษ' }).click();
  await expect(card.locator('.vmx-en-missing')).toBeVisible();
  lost = false;
  await page.locator('.vmx-exam-next').click();
  await expect(card).toContainText(english(set[1]));
  await expect(card.locator('.vmx-en-missing')).toHaveCount(0);
  expect(errors).toEqual([]);
});

// Other files borrow from the front page's file, so the build folds the page inside it. Asked for a second time
// by its address it came still folded, and a connection back a second later still read "หน้านี้ขัดข้อง". Safari
// was never asked again at all: its error does not say which file was lost.
for (const [file, path, role, name] of [
  ['HomeView', '/app', 'heading', /พร้อมฝึกสำหรับ/],
  ['KnowledgeView', '/wiki/com5/rabies', 'heading', /Rabies|พิษสุนัขบ้า/i],
]) {
  test(`a lost ${file} file comes back as the page it holds`, async ({ page }) => {
    let lost = 0;
    await page.route(new RegExp(`/${file}-[^/]*\\.js$`), (route) => { lost += 1; return route.abort('connectionreset'); });
    await parkSet(page, QB_Y5_ZOONOSES_2026.slice(0, 3));
    await page.goto(path);
    await expect(page.locator('#main').getByRole(role, { name }).first()).toBeVisible({ timeout: 20_000 });
    expect(lost).toBeGreaterThan(0);
    await expect(page.getByText(PAGE_CARD)).toHaveCount(0);
  });
}
