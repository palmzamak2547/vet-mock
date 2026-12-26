import { test, expect } from './fixtures.js';
import { parseUserBackup } from '../../src/lib/user-data-schema.js';
import { parseLocalExtras } from '../../src/lib/local-extras.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';

test.use({ reducedMotion: 'reduce' });

for (const kind of ['question', 'note']) test(`Pinboard opens ${kind === 'question' ? 'a numeric ID 0 question' : 'a restored bare-qKey note after reload'}`, async ({ page }) => {
  const question = { id: kind === 'question' ? 0 : 'pinboard-bare-note-fixture', subject: 'surg2', year: 4,
    type: 'tf', q: kind === 'question' ? 'ข้อส่วนตัวหมายเลขศูนย์จากพิน' : 'ข้อส่วนตัวของโน้ตที่คืนจากข้อมูลสำรอง', answer: true };
  const parsed = parseUserBackup({ customQuestions: [question] });
  expect(parsed.success).toBe(true);
  expect(isQuestionDeliverable(question)).toBe(true);
  const pin = { id: 1, type: kind, label: kind === 'question' ? 'พินข้อส่วนตัว ID 0' : 'พินโน้ตจากข้อมูลสำรอง',
    payload: kind === 'question' ? { id: question.id, subject: question.subject, stem: question.q }
      : { qKey: question.id, subject: question.subject, snapshot: 'โน้ตที่บันทึกไว้' }, addedAt: 1 };
  const archive = { format: 'vetmock-local-extras-v1', data: { 'vmx-pinboard': [pin] } };
  expect(parseLocalExtras(archive).success).toBe(true);

  await page.addInitScript(({ questions, pin, bundle }) => {
    if (localStorage.getItem('pinboard-recovery-seeded')) return;
    localStorage.setItem('pinboard-recovery-seeded', '1');
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-custom-q', JSON.stringify(questions));
    // Exercise both original raw pins and the bundle produced by a supported restore.
    if (pin.type === 'note') localStorage.setItem('vmx-local-extras-v1', JSON.stringify(bundle));
    else localStorage.setItem('vmx-pinboard', JSON.stringify([pin]));
  }, { questions: parsed.data.customQuestions, pin, bundle: archive.data });

  await page.goto('/app/pinboard', { waitUntil: 'domcontentloaded' });
  // The open button contains the label; Delete is a separate button.
  const card = page.getByRole('button').filter({ has: page.getByText(pin.label, { exact: true }) });
  await expect(card).toHaveCount(1);
  await expect(card).toBeVisible();
  if (kind === 'note') {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(card).toBeVisible();
  }
  await card.click();
  await expect(page.locator('.vmx-question-card')).toHaveCount(1);
  await expect(page.locator('.vmx-question-card .vmx-qtext')).toHaveText(question.q);
  await expect(page.locator('.vmx-progress')).toContainText('1 / 1');
});

test('a pending Pinboard clear cancels on browser Back and a fresh keyboard confirmation still clears', async ({ page }) => {
  const pins = [{ id: 1, type: 'question', label: 'พินที่ต้องอยู่หลังยกเลิก',
    payload: { id: 901, subject: 'surg2', stem: 'Local lifecycle fixture' }, addedAt: 1 }];
  expect(parseLocalExtras({ format: 'vetmock-local-extras-v1', data: { 'vmx-pinboard': pins } }).success).toBe(true);
  await page.addInitScript(pins => {
    if (localStorage.getItem('pinboard-lifecycle-seeded')) return;
    localStorage.setItem('pinboard-lifecycle-seeded', '1');
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-pinboard', JSON.stringify(pins));
  }, pins);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const learn = page.getByRole('region', { name: 'เรียน & ทบทวน', exact: true });
  await expect(learn).toBeVisible();
  const more = learn.getByRole('button', { expanded: false });
  if (await more.count()) await more.click();
  await learn.getByRole('button', { name: /^กระดานทบทวน / }).click();
  await expect(page).toHaveURL(/\/app\/pinboard$/);
  const clear = page.locator('main').getByRole('button', { name: 'ล้างทั้งหมด', exact: true });
  await clear.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // Back takes the question away and leaves the page alone; Back again leaves the page.
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/pinboard$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  // Firefox may restore the back entry from the back-forward cache before the
  // app's popstate handling has finished cancelling the dialog, and a restored
  // snapshot can carry a pending storage write. Both reads below therefore
  // poll until the settled state: same contract, no clock race. The strict
  // equality is unchanged — a normalized or half-written pinboard still fails.
  await expect.poll(async () => JSON.parse(await page.evaluate(() => localStorage.getItem('vmx-pinboard')))).toEqual(pins);
  await page.keyboard.press('Tab');
  await expect.poll(async () => page.evaluate(() => {
    const element = document.activeElement;
    return { connected: !!element?.isConnected, visible: !!element?.getClientRects().length, inDialog: !!element?.closest('[role="dialog"]') };
  })).toEqual({ connected: true, visible: true, inDialog: false });

  await page.goForward();
  await expect(page).toHaveURL(/\/app\/pinboard$/);
  // The forward entry was captured with the dialog open, so a cache restore
  // can bring it back; the app must have cancelled it before the fresh
  // keyboard confirmation runs, or the second open below would be ambiguous.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Forward is a view change, and every view change hands focus to <main> in
  // the first frame drawn after it (App.jsx; skipped while a dialog is open).
  // On a loaded runner that frame can come after the focus call below, and
  // the hand-off then takes the focus back: the 2026-10-11 release gate saw
  // Clear stay "inactive" on chromium-mobile, and holding frames back
  // reproduces it on every engine. Two drawn frames after Pinboard is on
  // screen, the hand-off has run (or been skipped), so the focus stays.
  await expect(clear).toBeVisible();
  await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0)));
  }));
  await clear.focus();
  await expect(clear).toBeFocused();
  await clear.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'ล้างทั้งหมด', exact: true });
  await confirm.focus();
  await expect(confirm).toBeFocused();
  await confirm.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('ยังไม่มีรายการที่ปักหมุด', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vmx-pinboard')))).toEqual([]);
});

for (const [storageKey, key] of [['vmx-pinboard', 'Enter'], ['vmx-local-extras-v1', 'Space']]) {
  test(`Pinboard ${key} removes the selected pin in both tabs and opens a card separately`, async ({ page, context }) => {
    const pins = [1, 2].map(id => ({
      id, type: 'flashcard', label: `บัตรทบทวน ${id}`, payload: { flashcardId: id }, addedAt: id,
    }));
    await page.addInitScript(({ storageKey, pins }) => {
      localStorage.setItem('vmx-selected-year', '4');
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      if (!localStorage.getItem(storageKey)) localStorage.setItem(storageKey,
        JSON.stringify(storageKey === 'vmx-pinboard' ? pins : { 'vmx-pinboard': pins }));
    }, { storageKey, pins });
    await page.goto('/app/pinboard');
    const other = await context.newPage();
    try {
      await other.goto('/app/pinboard');
      const label = pins[1].label;
      await expect(other.getByText(label, { exact: true })).toBeVisible();
      const card = page.getByRole('button').filter({ has: page.getByText(label, { exact: true }) });
      await card.focus();
      await page.keyboard.press('Tab');
      const remove = page.getByRole('button', { name: 'ลบพินนี้', exact: true }).first();
      await expect(remove).toBeFocused();
      await page.keyboard.press(key);
      await expect(page).toHaveURL(/\/app\/pinboard$/);
      await expect(page.getByText(label, { exact: true })).toHaveCount(0);
      await expect(other.getByText(label, { exact: true })).toHaveCount(0);
      const firstPin = page.getByRole('button').filter({ has: page.getByText(pins[0].label, { exact: true }) });
      await firstPin.press(key);
      await expect(page).toHaveURL(/\/app\/review$/);

      // A new pin added by the other tab after the confirmation opens
      // was never part of the student's choice, even if it reuses an ID.
      await other.getByRole('button', { name: 'ล้างทั้งหมด', exact: true }).click();
      const confirm = other.getByRole('dialog').getByRole('button', { name: 'ล้างทั้งหมด', exact: true });
      await expect(confirm).toBeVisible();
      const later = { ...pins[0], label: 'บัตรจากอีกแท็บ', payload: { flashcardId: 3 }, addedAt: 3 };
      await page.evaluate(({ storageKey, later }) => localStorage.setItem(storageKey, JSON.stringify(
        storageKey === 'vmx-pinboard' ? [later] : { 'vmx-pinboard': [later] },
      )), { storageKey, later });
      await expect(other.getByText(later.label, { exact: true })).toBeAttached();
      await confirm.click();
      await expect(other.getByText(later.label, { exact: true })).toBeVisible();
      await expect.poll(() => page.evaluate(key => {
        const saved = JSON.parse(localStorage.getItem(key));
        return key === 'vmx-pinboard' ? saved : saved['vmx-pinboard'];
      }, storageKey)).toEqual([later]);
    } finally {
      await other.close();
    }
  });
}
