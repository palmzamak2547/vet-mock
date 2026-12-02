import { test, expect } from './fixtures.js';
test.use({ serviceWorkers: 'block' });

async function seedRecovery(page, failure) {
  await page.addInitScript(({ failure }) => {
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    if (!sessionStorage.getItem('recovery-fixture')) {
      sessionStorage.setItem('recovery-fixture', '1');
      sessionStorage.setItem('fail-save', failure);
      localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
        ownerId: null, sessionId: '62e266ae-cafe-4b1f-a9ba-fffb8ee007e4',
        questions: [{ id: 6011, subject: 'vca', year: 4, type: 'mcq', q: 'ตรวจการกู้คำตอบที่ส่งแล้ว', options: ['A', 'B', 'C'], answer: 1 }],
        answers: { 6011: 1 }, currentIdx: 0, useTimer: false, mode: 'quick',
        submitted: true, localSaved: false, detailsSaved: false, submittedAt: Date.now(), savedAt: Date.now(),
        selectedYear: 4, selectedPhase: '2-final',
      }));
    }
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (this === localStorage && key.startsWith('vmx-user-') && sessionStorage.getItem('fail-save') === 'core') {
        throw new DOMException('Fixture quota', 'QuotaExceededError');
      }
      return write.call(this, key, value);
    };
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function(...args) {
      if (this.name === 'vmx-study-events-v1' && args[1] === 'readwrite' && sessionStorage.getItem('fail-save') === 'details') {
        throw new DOMException('Fixture quota', 'QuotaExceededError');
      }
      return transaction.apply(this, args);
    };
  }, { failure });
}
for (const failure of ['core', 'details']) {
  test(`submitted answers survive reload when ${failure} storage fails`, async ({ page }) => {
    await seedRecovery(page, failure);
    await page.goto('/app');
    await page.getByRole('button', { name: /กู้ผลชุดที่ยังบันทึกไม่สำเร็จ/ }).click();
    await expect(page.locator('[aria-label="สถานะการบันทึกผลสอบ"]')).toContainText(/ยัง.*ไม่ได้/);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vmx-inflight-exam:guest'))?.answers?.[6011])).toBe(1);
    await page.reload();
    await expect(page.getByRole('button', { name: /กู้ผลชุดที่ยังบันทึกไม่สำเร็จ/ })).toBeVisible();
    await page.evaluate(() => sessionStorage.setItem('fail-save', 'off'));
    await page.getByRole('button', { name: /กู้ผลชุดที่ยังบันทึกไม่สำเร็จ/ }).click();
    await expect(page.getByRole('region', { name: 'ผลชุดนี้' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('vmx-inflight-exam:guest'))).toBe(null);
    const stored = await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('vmx-study-events-v1'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
      });
      return new Promise(resolve => { const request = db.transaction('events').objectStore('events').getAll(); request.onsuccess = () => resolve(request.result.map(row => row.event.answer)); });
    });
    expect(stored).toEqual([1]);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vmx-history')).filter(row => row.questionId === 6011).length)).toBe(1);
  });
}

test('privacy choice persists and daily time plan remains usable at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/app/privacy');
  await expect(page.getByRole('heading', { name: /ข้อตกลงการใช้งาน.*ความเป็นส่วนตัว/ })).toBeVisible();
  await page.getByRole('button', { name: 'ใช้เฉพาะที่จำเป็น' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vmx-consent')))).toBe('essential');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

for (const exit of ['button', 'browser Back']) {
  test(`an exam stays open when saving before ${exit} fails`, async ({ page }) => {
    const key = 'vmx-inflight-exam:guest';
    await page.addInitScript((key) => {
      localStorage.setItem('vmx-selected-year', '4');
      localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', JSON.stringify('essential'));
      localStorage.setItem(key, JSON.stringify({
        ownerId: null,
        questions: [{ id: 6011, subject: 'vca', year: 4, type: 'mcq', q: 'ตรวจการบันทึกก่อนออกจากชุด', options: ['ตัวเลือก ก', 'ตัวเลือก ข'], answer: 0 }],
        answers: {}, currentIdx: 0, useTimer: false, mode: 'quick',
        savedAt: Date.now(), selectedYear: 4, selectedPhase: '2-final',
      }));
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, value) {
        if (this === localStorage && name === key && sessionStorage.getItem('block-park-write')) {
          throw new DOMException('Fixture quota', 'QuotaExceededError');
        }
        return write.call(this, name, value);
      };
    }, key);
    await page.goto('/app');
    const resume = page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ });
    await resume.click();
    const card = page.locator('.vmx-question-card');
    await expect(card).toBeVisible();
    await page.evaluate(() => sessionStorage.setItem('block-park-write', '1'));
    const selected = card.getByRole('button', { name: /ตัวเลือก ก/ });
    await selected.click();
    const failure = page.getByText(/บันทึกคำตอบลงเครื่องไม่ได้/);
    await expect(failure).toBeVisible();

    const tryPark = async () => {
      if (exit === 'button') await page.getByRole('button', { name: 'ออกจากชุดนี้', exact: true }).click();
      else await page.evaluate(() => history.back());
      await page.getByRole('button', { name: 'เก็บไว้แล้วออก', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'ออกจากชุดนี้?' })).toHaveCount(0);
    };
    await tryPark();
    await expect(card).toBeVisible();
    await expect(failure).toBeVisible();
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
    const readAnswer = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)).answers[6011], key);
    expect(await readAnswer()).toBeUndefined();

    await page.evaluate(() => sessionStorage.removeItem('block-park-write'));
    await tryPark();
    await expect(resume).toBeVisible();
    expect(await readAnswer()).toBe(0);
    await expect(failure).toHaveCount(0);
    await resume.click();
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
  });
}

test('an active guest exam exposes local-read failure and retries without losing its note', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('2-final'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-inflight-exam:guest', JSON.stringify({
      ownerId: null, sessionId: '94b969f9-cafe-4a5a-b3ad-fffb8ee007e4',
      questions: [{ id: 6011, subject: 'vca', year: 4, type: 'mcq', q: 'ตรวจโน้ตในชุดที่กำลังทำ', options: ['A', 'B', 'C'], answer: 1 }],
      answers: {}, currentIdx: 0, useTimer: false, mode: 'quick', submitted: false,
      savedAt: Date.now(), selectedYear: 4, selectedPhase: '2-final',
    }));
  });
  await page.goto('/app');
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-exam-top')).toBeVisible();
  await expect(page.locator('.vmx-qtext')).toContainText('ตรวจโน้ตในชุดที่กำลังทำ');
  await page.getByRole('button', { name: 'เปิดโน้ตของข้อนี้', exact: true }).click();
  const note = page.getByRole('textbox', { name: 'บันทึกส่วนตัวสำหรับข้อนี้', exact: true });
  await page.evaluate(() => {
    const prefix = 'vmx-user-intent-v2:anonymous:';
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    const probe = { active: false, failures: 0 }; window.__vmxGuestReadProbe = probe;
    Storage.prototype.getItem = function(key) {
      if (this === localStorage && probe.active && String(key).startsWith(prefix)) {
        probe.failures++; throw new DOMException('Controlled guest intent read failure', 'SecurityError');
      }
      return get.call(this, key);
    };
    Storage.prototype.setItem = function(key, value) {
      const result = set.call(this, key, value);
      if (this === localStorage && String(key).startsWith(prefix)) probe.active = true;
      return result;
    };
  });
  const marker = 'โน้ตที่รับไว้ก่อนอ่านงานค้างไม่สำเร็จ';
  await note.fill(marker);
  await expect.poll(() => page.evaluate(() => window.__vmxGuestReadProbe.failures)).toBeGreaterThan(0);
  const notice = page.getByRole('status').filter({ hasText: 'ยังอ่านงานค้างในเครื่องไม่สำเร็จ กรุณาลองซิงก์อีกครั้ง' }).first();
  await expect(notice).toBeVisible();
  await expect(notice).not.toContainText('บันทึกการเปลี่ยนแปลงไว้ในเครื่องแล้ว');
  await expect(page.locator('.vmx-exam-top')).toBeVisible();
  await expect(note).toHaveValue(marker);
  const retry = page.getByRole('button', { name: 'ลองอ่านข้อมูลในเครื่องอีกครั้ง', exact: true });
  await page.evaluate(() => { window.__vmxGuestReadProbe.active = false; });
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(note).toHaveValue(marker);
  await page.reload();
  await page.getByRole('button', { name: /ทำต่อจากครั้งล่าสุด/ }).click();
  await expect(page.locator('.vmx-exam-top')).toBeVisible();
  await page.getByRole('button', { name: 'เปิดโน้ตของข้อนี้', exact: true }).click();
  await expect(note).toHaveValue(marker);
});
