import { GLOSSARY_RELATED } from '../../src/data/glossary-related.generated.js';
import { test, expect, openHomeModes } from './fixtures.js';

async function openSettings(page) {
  await page.goto('/wiki/zoonoses/zoo-rabies');
  await page.getByRole('button', { name: 'ตัวเลือกธีม จานสี และภาษา', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'ตั้งค่าธีม จานสี และภาษา', exact: true });
  // The lazy placeholder has the same summary but no settings controls.
  await settings.locator('.vmx-motion-settings-body').waitFor({ state: 'attached' });
  await settings.getByText('ตั้งค่า Mochi และการเคลื่อนไหว', { exact: true }).click();
  return settings;
}

test('volume previews once when the range commits and the sound switch remembers its setting', async ({ page }) => {
  await page.addInitScript(() => {
    window.__soundEvents = [];
    window.__soundGraphReady = false;
    window.AudioContext = class extends EventTarget {
      state = 'running';
      sampleRate = 48000;
      destination = {};
      createBuffer(_channels, length) {
        const pcm = new Float32Array(length);
        return { getChannelData: () => pcm };
      }
      createGain() { return { gain: { value: 0 }, connect() { window.__soundGraphReady = true; } }; }
      async close() {
        this.state = 'closed';
        this.dispatchEvent(new Event('statechange'));
      }
      createBufferSource() {
        return {
          connect() {},
          start() { window.__soundEvents.push('start'); },
          stop() { window.__soundEvents.push('stop'); this.onended?.(); },
        };
      }
    };
  });
  const settings = await openSettings(page);
  const toggle = settings.getByRole('switch', { name: 'เสียงตอบสนอง' });
  const range = settings.getByRole('slider', { name: 'ความดัง' });
  await expect(toggle).toBeChecked();
  await expect(range).toHaveValue('50');
  await range.evaluate((input) => {
    input.value = '65';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(await page.evaluate(() => window.__soundEvents)).toEqual([]);
  // The cold commit requests idle preparation. Playback is tested on two
  // trusted commits after the graph exists.
  await range.press('ArrowRight');
  await expect(range).toHaveValue('70');
  await expect.poll(() => page.evaluate(() => window.__soundGraphReady)).toBe(true);
  expect(await page.evaluate(() => window.__soundEvents)).toEqual([]);
  await range.press('ArrowRight');
  await expect(range).toHaveValue('75');
  expect(await page.evaluate(() => window.__soundEvents)).toEqual(['start']);
  await range.press('ArrowRight');
  await expect(range).toHaveValue('80');
  expect(await page.evaluate(() => window.__soundEvents)).toEqual(['start', 'stop', 'start']);
  await toggle.click();
  await expect(range).toHaveCount(0);
  expect(await page.evaluate(() => ({
    on: JSON.parse(localStorage.getItem('vmx-ui-sound-on')),
    volume: JSON.parse(localStorage.getItem('vmx-ui-sound-volume')),
  }))).toEqual({ on: false, volume: 0.8 });
  const reopened = await openSettings(page);
  await expect(reopened.getByRole('switch', { name: 'เสียงตอบสนอง' })).not.toBeChecked();
});

test('a browser without Web Audio shows the disabled sound control and its reason', async ({ page }) => {
  await page.addInitScript(() => {
    window.AudioContext = undefined;
    window.webkitAudioContext = undefined;
  });
  const settings = await openSettings(page);
  await expect(settings.getByRole('switch', { name: 'เสียงตอบสนอง' })).toBeDisabled();
  await expect(settings.getByText('เบราว์เซอร์นี้เล่นเสียงนี้ไม่ได้', { exact: true })).toBeVisible();
  await expect(settings.getByRole('slider', { name: 'ความดัง' })).toHaveCount(0);
});

test('browser Back from Mock configuration opens glossary questions in untimed practice', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
  await page.goto('/app');
  await openHomeModes(page);
  await page.getByRole('button', { name: /จำลองสนามสอบ/ }).click();
  await expect(page.locator('#main')).toHaveAttribute('data-view', 'config');
  await page.goBack();
  await expect(page.locator('#main')).toHaveAttribute('data-view', 'home');

  // Use the glossary card's event and the IDs that its PRRS entry supplies.
  const ids = GLOSSARY_RELATED['prrs|swine'];
  expect(ids.length).toBeGreaterThan(0);
  await page.evaluate((ids) => {
    window.dispatchEvent(new CustomEvent('vmx:open-related-qs', { detail: { ids } }));
  }, ids);
  await expect(page.locator('.vmx-question-card')).toBeVisible();
  await expect(page.locator('#main[data-view="exam"][data-paper-active]')).toHaveCount(0);
  await expect(page.locator('.vmx-timer')).toHaveCount(0);
});
