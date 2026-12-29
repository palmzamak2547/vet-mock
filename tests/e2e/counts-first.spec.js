// The pages that only count questions do not wait for the questions. Until 5.410.0 Home's plan, the review page and
// the progress page stood on "กำลัง…" until the year's banks were down, about 2 MB: 4 to 5 s on a phone. They count
// from the bank's outline now (src/lib/bank-outline.js), so here every bank is held back.
import { expect, test, PINNED_NOW } from './fixtures.js';
import { seedStudent, studiedQuestions } from './lib/routes.js';

const now = Date.parse(PINNED_NOW);
let letBanksCome;

test.beforeEach(async ({ context }) => {
  await context.addInitScript(seedStudent, { now, studied: await studiedQuestions() });
  const held = new Promise((done) => { letBanksCome = done; });
  await context.route(/\/assets\/(?:data-q-|questions-)[^/]+\.js$/, async (route) => { await held; await route.continue().catch(() => {}); });
});

test('Home draws the day\'s plan while the questions are still on their way, and it stands when they are here', async ({ page }) => {
  await page.goto('/app', { waitUntil: 'commit' });
  const plan = page.locator('.vmx-next-actions');
  await expect(plan).toBeVisible({ timeout: 15_000 });
  await expect(plan).toContainText(/ทบทวนตามรอบ\s\d+\sข้อ/, { timeout: 10_000 });
  await expect(plan.locator('.vmx-next-actions-wait-word')).toHaveCount(0);
  // Drawn without the bank it offered all 3 due cards, then the 1 of this exam period once the bank was in.
  const drawn = await plan.innerText();
  const banks = page.waitForResponse(/\/assets\/data-q-/);
  letBanksCome();
  await (await banks).finished();
  await expect(page.getByRole('button', { name: /ข้อวันนี้|ข้อสอบวันนี้/ }).first()).toBeVisible({ timeout: 20_000 });
  expect(await plan.innerText()).toBe(drawn);
});

test('the review page says how many cards are due, for this year and for every year', async ({ page }) => {
  await page.goto('/app/review', { waitUntil: 'commit' });
  const line = page.locator('#vmx-srs-summary');
  await expect(line).toHaveText(/^(?:จัดให้แล้ว|ตั้งไว้แล้ว): \d+ ใบ/, { timeout: 15_000 });
  await page.getByRole('button', { name: /ปรับเอง/ }).click();
  const all = page.getByRole('button', { name: /^ทั้งหมด \(/ });
  const size = async () => Number((await all.textContent()).replace(/[^\d]/g, ''));
  const year = await size();
  expect(year).toBeGreaterThan(1000);
  await page.getByRole('button', { name: 'ทุกปี', exact: true }).click();
  await expect.poll(size, { timeout: 5_000 }).toBeGreaterThan(year);
  await expect(line).toHaveText(/ทุกปี/);
});

test('the progress page knows what is still weak', async ({ page }) => {
  await page.goto('/app/progress', { waitUntil: 'commit' });
  await expect(page.locator('.vmx-prog-facts .is-weak b')).toHaveText(/^\d+$/, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'ทำข้อที่อ่อน', exact: true })).toBeEnabled();
  await expect(page.locator('.vmx-prog-none.is-wait')).toHaveCount(0);
});

test('a set that went wrong opens from the plan before its questions are here, and says it is opening', async ({ page }) => {
  await page.goto('/app', { waitUntil: 'commit' });
  const step = page.locator('.vmx-next-action[data-kind="wrong"]');
  await expect(step).toContainText(/ทบทวนข้อผิด/, { timeout: 15_000 });
  await step.click();
  await expect(step).toContainText('กำลังเปิด…');
  await expect(step).toHaveAttribute('aria-busy', 'true');
  letBanksCome();
  await expect(page.locator('.vmx-qtext')).toBeVisible({ timeout: 20_000 });
});

// Until 5.410.0 this screen said "กำลังตรวจจำนวนข้อ…" for good: it waited for every year's banks and nothing asked for them.
test('ทำข้อที่อ่อน on the progress page says how many it holds and opens that many', async ({ page }) => {
  letBanksCome();
  await page.goto('/app/progress', { waitUntil: 'commit' });
  const weak = page.locator('.vmx-prog-facts .is-weak b');
  await expect(weak).toHaveText(/^\d+$/, { timeout: 15_000 });
  const count = Number(await weak.textContent());
  expect(count).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'ทำข้อที่อ่อน', exact: true }).click();
  await expect(page.locator('#vmx-config-count-help')).toHaveText(`มี ${count} ข้อในชุดนี้`, { timeout: 10_000 });
  await page.getByRole('button', { name: /^เริ่มฝึก/ }).click();
  await expect(page.getByRole('status').filter({ hasText: `ข้อ 1 จาก ${count}` })).toBeVisible({ timeout: 20_000 });
});
