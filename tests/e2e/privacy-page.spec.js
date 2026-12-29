// Terms and privacy: what is kept where at a glance, every word of the terms one tap away
// (src/views/PrivacyView.jsx).
import { test, expect } from './fixtures.js';

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
});

test('the table says where data is kept, the choice stands under it, and the words are all still there', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/app/privacy');
  const row = (name) => page.getByRole('row', { name });
  await expect(row(/^โน้ตวิดีโอ/)).toBeVisible();
  await expect(row(/^โน้ตวิดีโอ/).getByRole('cell')).toHaveText(['ใช่', 'ไม่', 'ไม่']);
  // The session and the student's own name and picture stay in the browser (src/lib/auth-storage.js, own-face.js).
  await expect(row(/^อีเมลและโปรไฟล์/).getByRole('cell')).toHaveText(['ใช่', 'ใช่', 'ไม่']);
  await expect(row(/^ลายมือบน PDF/).getByRole('cell')).toHaveText(['ใช่', 'ใช่', 'ไม่']);
  const choice = await page.getByRole('button', { name: 'อนุญาต analytics' }).boundingBox();
  expect(choice.y, 'the choice is within two screens').toBeLessThan(664 * 2);
  // Folded, not gone.
  for (const words of ['บันทึกเหล่านี้ไม่ใช่สำเนาข้อสอบ', 'ไม่ใช่คำแนะนำในการวินิจฉัย', 'รายการนับล้างเมื่อเกิน 14 วัน', 'ห้องแข่งมีอายุ 24 ชั่วโมง']) {
    await expect(page.getByText(words)).toHaveCount(1);
    await expect(page.getByText(words)).toBeHidden();
  }
  await page.getByText('โจทย์ใน VetMock ไม่ใช่ข้อสอบ', { exact: true }).click();
  await expect(page.getByText('บันทึกเหล่านี้ไม่ใช่สำเนาข้อสอบ')).toBeVisible();
});

test('a link to the terms lands on their heading, below the bar, and a fold is open again after Back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/app/privacy#terms');
  const terms = page.getByRole('heading', { name: 'ข้อตกลงการใช้งาน', exact: true });
  await expect(terms).toBeInViewport();
  const [h, bar] = [await terms.boundingBox(), await page.locator('.vmx-header').boundingBox()];
  expect(Math.round(h.y)).toBeGreaterThanOrEqual(Math.round(bar.y + bar.height));
  await page.getByText('สำรอง ลบ และเก็บรักษา', { exact: true }).click();
  await expect(page.getByText('ห้องแข่งมีอายุ 24 ชั่วโมง')).toBeVisible();
  await page.getByRole('button', { name: 'ติดต่อผู้ดูแล' }).click();
  await expect(page).toHaveURL(/\/app\/feedback/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByText('ห้องแข่งมีอายุ 24 ชั่วโมง')).toBeVisible();
});
