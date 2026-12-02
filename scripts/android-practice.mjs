import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { expect } from '@playwright/test';
import { _android } from 'playwright';

const timeout = 45_000;
const home = page => page.locator('main[data-view="home"]');
const results = page => page.getByRole('region', { name: 'ผลชุดนี้' });
const homeModes = page => home(page).getByRole('button', { name: 'โหมดอื่น', exact: true });

async function openDisclosure(page, name) {
  const button = page.getByRole('button', { name, exact: true });
  await expect(button).toBeVisible({ timeout });
  if (await button.getAttribute('aria-expanded') !== 'true') {
    await button.click({ timeout });
    // A late pool load can open the control just before the first click.
    if (await button.getAttribute('aria-expanded') !== 'true') await button.click({ timeout });
  }
  await expect(button).toHaveAttribute('aria-expanded', 'true', { timeout });
}

export async function openHome(page) {
  const start = page.getByRole('button', { name: 'เริ่มฝึกเลย', exact: true }).first();
  const year = page.getByRole('heading', { name: /เลือก.*ชั้นปี/ });
  const phase = page.locator('main[data-view="phase-select"]');
  const homeNav = page.getByRole('navigation', { name: 'เมนูหลัก' })
    .getByRole('button', { name: 'หน้าแรก', exact: true });
  await expect(start.or(year).or(phase).or(home(page)).or(homeNav).first()).toBeVisible({ timeout });
  if (await start.isVisible()) {
    const welcome = page.getByRole('region', { name: 'ข้อความต้อนรับเทศกาลคริสต์มาส' });
    if (await welcome.isVisible()) {
      await welcome.getByRole('button', { name: 'ปิดข้อความต้อนรับ' }).click({ timeout });
    }
    await start.click({ timeout });
    await expect(year.or(home(page)).first()).toBeVisible({ timeout });
  }
  if (await year.isVisible()) {
    await page.getByRole('button', { name: /ปี\s*4\b/ }).first().click({ timeout });
    await expect(phase.or(home(page)).first()).toBeVisible({ timeout });
  }
  if (await phase.isVisible()) {
    await phase.getByRole('button', { name: 'หน้าแรก', exact: true }).click({ timeout });
  } else if (!(await home(page).isVisible())) {
    // Native scrolls or a restart can leave the app on another tab.
    await homeNav.click({ timeout });
  }
  await expect(homeModes(page)).toBeVisible({ timeout });
}

async function answer(page) {
  const option = page.locator('.vmx-option:visible').first();
  if (await option.isVisible()) {
    await option.click({ timeout });
    return;
  }
  const binary = page.getByRole('group', { name: /True.*False|ตัวเลือก.*True/i }).getByRole('button').first();
  if (await binary.isVisible()) {
    await binary.click({ timeout });
    return;
  }
  const fields = page.locator('.vmx-fill-input:visible, .vmx-question-card textarea:visible');
  if (await fields.count()) {
    for (const field of await fields.all()) await field.fill('คำตอบทดสอบ', { timeout });
    return;
  }
  const matches = page.locator('.vmx-match-select:visible, .vmx-match-native-select:visible');
  assert.ok(await matches.count(), 'No supported answer control is visible');
  for (const match of await matches.all()) {
    const value = await match.locator('option').evaluateAll(options =>
      options.find(option => option.value && !option.disabled)?.value);
    assert.ok(value, 'No enabled answer is available for a matching row');
    await match.selectOption(value, { timeout });
  }
}

export async function completePractice(page) {
  await openHome(page);
  await openDisclosure(page, 'โหมดอื่น');
  await page.getByRole('button', { name: /Quick Practice|ฝึกแบบเลือกจำนวน/i }).first().click({ timeout });
  await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า.*การฝึก/ }))
    .toBeVisible({ timeout });
  await openDisclosure(page, 'ปรับเอง');
  const count = page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ });
  const start = page.getByRole('button', { name: /เริ่มฝึก 1 ข้อ/ });
  await expect(async () => {
    await count.fill('1', { timeout });
    await expect(start).toBeEnabled({ timeout: 1_000 });
  }).toPass({ timeout });
  await start.click({ timeout });
  await expect(page.locator('.vmx-question-card')).toBeVisible({ timeout });
  await answer(page);
  await page.getByRole('button', { name: 'ดูผลลัพธ์ →', exact: true }).click({ timeout });
  await expect(results(page)).toBeVisible({ timeout });
}

async function assertBundled(page, expected, online) {
  await expect.poll(() => page.evaluate(() => navigator.onLine), { timeout }).toBe(online);
  assert.equal(new URL(page.url()).origin, 'https://vetmock.com');
  const build = await page.evaluate(() => window.VetMockApp.bundle());
  assert.equal(build.apk, expected, 'installed manifest does not match this CI build');
  assert.equal(build.current, expected, 'WebView is running an OTA bundle instead of this CI build');
}

async function main() {
  const [stage, build, network] = process.argv.slice(2);
  assert.ok(['home', 'practice', 'return', 'check-home', 'check-results'].includes(stage));
  assert.match(build, /^[0-9a-f]{16}$/);
  assert.ok(['offline', 'online'].includes(network));
  const devices = await _android.devices();
  try {
    assert.equal(devices.length, 1, 'attach only the test emulator');
    const view = await devices[0].webView({ pkg: 'com.vetmock.app' }, { timeout });
    const page = await view.page();
    await page.waitForFunction(() => Boolean(window.VetMockApp?.bundle), undefined, { timeout });
    await assertBundled(page, build, network === 'online');
    if (stage === 'home') {
      await openHome(page);
    } else if (stage === 'practice') {
      await completePractice(page);
    } else if (stage === 'check-home') {
      await expect(homeModes(page)).toBeVisible({ timeout: 3_000 });
    } else if (stage === 'check-results') {
      await expect(results(page)).toBeVisible({ timeout: 3_000 });
    } else {
      if (await results(page).isVisible()) {
        await page.locator('.vmx-back-bar').getByRole('button', { name: 'หน้าแรก' }).click({ timeout });
      }
      await openHome(page);
    }
    await assertBundled(page, build, network === 'online');
    console.log(`${stage} passed ${network} on bundled build ${build}`);
  } finally {
    await Promise.all(devices.map(device => device.close()));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
