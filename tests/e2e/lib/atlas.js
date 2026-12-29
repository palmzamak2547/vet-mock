// The Atlas keeps its lists and its settings behind one touch, so that the model has the screen.
// These open them the way a student does, at any size.
import { expect } from '@playwright/test';

export const atlasState = (page) => page.locator('[data-atlas-state]');
export const atlasReady = (page, timeout = 30000) =>
  expect(atlasState(page)).toHaveAttribute('data-atlas-state', 'ready', { timeout });

async function unfold(key) {
  if (await key.getAttribute('aria-expanded') === 'true') return;
  await key.click();
  await expect(key).toHaveAttribute('aria-expanded', 'true');
}

/** The list of parts: open by itself on a wide screen, a sheet at the foot of a phone. */
export async function openParts(page) {
  await unfold(page.getByRole('button', { name: 'ชิ้นส่วน', exact: true }));
}

/** One system of the list. */
export async function openGroup(page, label) {
  await openParts(page);
  await unfold(page.getByRole('region', { name: `หมวด ${label}`, exact: true }).locator('[aria-controls]').first()); // the regions inside it have keys of their own
}

/** Colours, the opened surface, the file's quality, the still picture and the export. */
export async function openLook(page) {
  const look = page.locator('details.vmx-atlas-visibility');
  if (await look.evaluate((node) => node.open)) return;
  await look.locator('summary').click();
  await expect(look.getByRole('combobox', { name: 'คุณภาพ', exact: true })).toBeVisible();
}

/** The camera's keys: folded into one where the screen is small. */
export async function openCamera(page) {
  const key = page.getByRole('button', { name: 'ปุ่มมุมกล้อง', exact: true });
  if (await key.isVisible()) await unfold(key);
}

/** Every specimen, as pictures. */
export async function chooseSpecimen(page, title) {
  await page.getByRole('button', { name: /^เปลี่ยนตัวอย่าง/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: `เปิด ${title}`, exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
