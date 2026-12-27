import { test, expect, openAdjust, openHomeModes } from './fixtures.js';

test.setTimeout(90_000);
test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '4');
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('custom'));
    localStorage.setItem('vmx-consent-prefs', JSON.stringify({ analytics: false, personal: false }));
  });
});

test('the Glass tab marker follows the active tab through motion and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => localStorage.setItem('vmx-design', 'glass'));
  await page.goto('/');
  const nav = page.locator('.vmx-bottom-nav');
  const marker = nav.locator('.vmx-tab-marker');
  await expect(marker).toBeVisible();
  await marker.evaluate((el) => { el.dataset.testIdentity = 'same-marker'; });
  const center = (locator) => locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return rect.left + rect.width / 2;
  });
  await nav.getByRole('button', { name: 'ฝึกข้อสอบ', exact: true }).click();
  const active = nav.locator('[aria-current="page"]');
  await expect(active).toHaveText('ฝึกข้อสอบ');
  await expect(marker).toHaveAttribute('data-test-identity', 'same-marker');
  await expect(marker).toHaveCSS('transition-property', 'transform');
  await expect(marker).not.toHaveCSS('transition-duration', '0s');
  await expect.poll(async () => Math.abs(await center(marker) - await center(active))).toBeLessThan(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await nav.getByRole('button', { name: 'หน้าแรก', exact: true }).click();
  await expect(active).toHaveText('หน้าแรก');
  // Reduced motion stills the marker: its duration is 0s, or the 0.01 ms floor of the app's reduced-motion
  // rule in styles.css, so it lands under the new tab by the next frame, with nothing to see on the way.
  const longestMs = () => marker.evaluate((el) => Math.max(...getComputedStyle(el).transitionDuration.split(',')
    .map((v) => parseFloat(v) * (v.trim().endsWith('ms') ? 1 : 1000))));
  await expect.poll(longestMs).toBeLessThan(1);
  await expect.poll(async () => Math.abs(await center(marker) - await center(active))).toBeLessThan(1);
});

// The pointer picker moved behind a disclosure in 5.87.0: ten decorative
// options used to sit between the reader and the article, which the
// 2026-09-12 audit called out. A collapsed <details> takes its contents out of
// the accessibility tree, so the control has to be opened before it can be
// queried by role or driven - the assertions below are unchanged, they just
// reach the control where it now lives. It closes again on navigation, so this
// is called after each goto/reload.
async function openPointerPicker(page) {
  const picker = page.locator('.vmx-reading-pointer-picker');
  await picker.waitFor({ state: 'attached', timeout: 25_000 });
  // "ย่อหน้าถัดไป" glides the page to its paragraph. A press on something that is still moving can begin on the
  // summary and end beside it, and the picker then stays shut: wait until the page has stood still for 200 ms.
  await page.waitForFunction(() => {
    const now = performance.now();
    if (window.__lastY !== window.scrollY) { window.__lastY = window.scrollY; window.__stillSince = now; }
    return now - window.__stillSince > 200;
  });
  if (!(await picker.evaluate((el) => el.open))) {
    await picker.locator('summary').click();
  }
  await expect(page.getByRole('combobox', { name: 'ตัวชี้ขณะอ่าน', exact: true })).toBeVisible();
}

test('reading light starts automatically for a mouse and remembers an explicit opt-out', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/wiki/zoonoses/zoo-rabies', { waitUntil: 'domcontentloaded' });
  await openPointerPicker(page);
  const picker = page.getByRole('combobox', { name: 'ตัวชี้ขณะอ่าน', exact: true });
  await expect(picker).toHaveValue('auto', { timeout: 25_000 });
  const fine = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  const stage = page.locator('.vmx-reading-effect-stage');
  await expect(stage).toHaveAttribute('data-reading-pointer', fine ? 'spotlight' : 'none');
  await expect(stage.locator('canvas')).toHaveCount(fine ? 1 : 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(stage.locator('canvas')).toHaveCount(0);
  await expect(picker).toHaveValue('auto');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await picker.selectOption('none');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await openPointerPicker(page);
  await expect(picker).toHaveValue('none');
  await expect(stage.locator('canvas')).toHaveCount(0);
  await page.goto('/wiki/com5/rabies', { waitUntil: 'domcontentloaded' });
  await openPointerPicker(page);
  await expect(picker).toHaveValue('none');
  await expect(stage.locator('canvas')).toHaveCount(0);
});

test('reading pointer reports a storage failure without preventing the current choice', async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'vmx-motion-settings') throw new DOMException('Storage full', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  });
  await page.goto('/wiki/zoonoses/zoo-rabies', { waitUntil: 'domcontentloaded' });
  await openPointerPicker(page);
  await page.getByRole('combobox', { name: 'ตัวชี้ขณะอ่าน', exact: true }).selectOption('none');
  await expect(page.getByText('ใช้ตัวชี้ที่เลือกได้ในครั้งนี้ แต่เบราว์เซอร์จำค่าไว้ไม่ได้', { exact: true })).toBeVisible();
  await expect(page.locator('.vmx-reading-effect-stage canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'โฟกัสทีละย่อหน้า', exact: true }).click();
  await expect(page.locator('.vm-reading-selected')).toHaveCount(1);
});

test('reading effects target real paragraphs, preserve text and sleep when the pointer rests', async ({ page }) => {
  await page.addInitScript(() => {
    window.__readingPaints = 0;
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.closest('.vmx-reading-effect-stage')) window.__readingPaints++;
      return clear.apply(this, args);
    };
  });
  await page.goto('/wiki/zoonoses/zoo-rabies');
  const content = page.locator('[data-reading-content]');
  await expect(content).toBeVisible({ timeout: 25_000 });
  // Later conflict-note chunks can legitimately add content to other sections.
  // Compare a real, already rendered source section, not pending lazy content.
  const originalSection = content.locator('section').first();
  const original = await originalSection.innerText();
  await page.getByRole('button', { name: 'โฟกัสทีละย่อหน้า', exact: true }).click();
  const first = await content.locator('.vm-reading-selected').innerText();
  await page.getByRole('button', { name: 'ย่อหน้าถัดไป', exact: true }).click();
  await expect(content.locator('.vm-reading-selected')).not.toHaveText(first);
  expect(await originalSection.innerText()).toBe(original);
  await openPointerPicker(page);
  await page.getByRole('combobox', { name: 'ตัวชี้ขณะอ่าน', exact: true }).selectOption('halo');
  const line = content.locator('.vm-reading-selected');
  await line.scrollIntoViewIfNeeded();
  const box = await line.boundingBox();
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5);
  await expect.poll(() => page.evaluate(() => window.__readingPaints)).toBeGreaterThan(2);
  await page.waitForTimeout(1100);
  const settled = await page.evaluate(() => window.__readingPaints);
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.__readingPaints)).toBe(settled);
  expect(await page.locator('.vmx-reading-effect-stage canvas').count()).toBe(1);
  await page.getByRole('combobox', { name: 'ตัวชี้ขณะอ่าน', exact: true }).selectOption('none');
  await expect(page.locator('.vmx-reading-effect-stage canvas')).toHaveCount(0);
});

test('the real theme menu stops effects without disabling reading or overflowing mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/wiki/zoonoses/zoo-rabies');
  await openPointerPicker(page);
  await page.getByRole('combobox', { name: 'ตัวชี้ขณะอ่าน', exact: true }).selectOption('paw');
  await expect(page.locator('.vmx-reading-effect-stage canvas')).toHaveCount(1);
  await page.getByRole('button', { name: 'ตั้งค่าหน้าตาแอป', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'ตั้งค่าหน้าตาแอป', exact: true });
  await settings.getByText('ตั้งค่า Mochi และการเคลื่อนไหว', { exact: true }).click();
  await settings.getByRole('combobox', { name: 'การเคลื่อนไหว', exact: true }).selectOption('off');
  await expect(page.locator('html')).toHaveAttribute('data-vmx-motion', 'off');
  await expect(page.locator('.vmx-reading-effect-stage canvas')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await settings.getByRole('combobox', { name: 'การเคลื่อนไหว', exact: true }).press('Escape');
  await page.getByRole('button', { name: 'โฟกัสทีละย่อหน้า', exact: true }).click();
  await expect(page.locator('.vm-reading-selected')).toHaveCount(1);
});

test('a failed animation API cannot break the actual navigation action', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { Element.prototype.animate = () => { throw new Error('Animation unavailable'); }; });
  await page.goto('/');
  await page.locator('.vmx-feature-menu, .vmx-quick-grid').getByRole('button', { name: /^คลังเอกสาร / }).filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: 'คลังเอกสารการเรียน', exact: true })).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});

test('the supplied flip reveals only the actual SR answer after the learner asks', async ({ page }) => {
  await page.goto('/app/review');
  await page.getByRole('button', { name: 'เริ่มทบทวน', exact: true }).click();
  await expect(page.locator('.vmx-flashcard')).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('.vmx-flashcard .back')).toHaveCount(0);
  await page.getByRole('button', { name: 'แสดงคำตอบ (Space)', exact: true }).press('Enter');
  await expect(page.locator('.vmx-flashcard .back')).toHaveAttribute('data-motion-feedback', 'flip');
  await expect(page.locator('.vmx-flashcard .back .answer')).not.toBeEmpty();
  await expect(page.locator('.vmx-sr-grade')).toBeVisible();
});

// This test drives time itself with page.clock, which does not stack with the
// pinned calendar in fixtures.js.
test.describe('own clock', () => {
  test.use({ pinCalendar: false });
test('Pomodoro uses the ambience and opens playable activities only during a real break', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => localStorage.setItem('vmx-pomodoro-config', JSON.stringify({ focusMin: 5, shortBreakMin: 1, longBreakMin: 5, strictFocus: false })));
  await page.goto('/app/focus');
  await expect(page.locator('[data-focus-ambience="rain"] canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.vmx-study-break')).toHaveCount(0);
  await page.getByRole('button', { name: 'เริ่มโฟกัส', exact: true }).click();
  // The click dispatches an event; it does NOT wait for React to commit the
  // state change. Under the installed clock nothing advances until the test
  // advances it, so a click whose commit is still pending would fast-forward
  // against a still-idle timer: the interval effect never mounts, no tick
  // ever fires, and the break never starts — a red that only a slow engine
  // (webkit-mobile under CI load) produces. The start button renders only in
  // the idle state, so its removal plus the pause control is the commit
  // signal, and it costs nothing on a fast engine.
  await expect(page.getByRole('button', { name: 'เริ่มโฟกัส', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'หยุดชั่วคราว', exact: true })).toBeVisible();
  await page.clock.fastForward(301_000);
  // fastForward replays 301 ticks of the one-second interval in one burst:
  // each is a re-render of the ring SVG and the chick. On the WebKit mobile
  // runner under load that burst is seconds of real time, not microseconds,
  // so the break-visible wait gets the same measured budget the cold-load
  // waits already use — a step budget, not a weaker assertion.
  await expect(page.locator('[data-break-activity="breath"]')).toBeVisible({ timeout: 15_000 });
  // The focus ends with a celebration that opens over the break and takes
  // focus; pressing keys behind it raced that focus move and lost the first
  // bubble. A student closes it first.
  const celebration = page.getByRole('dialog', { name: 'สำเร็จแล้ว! โฟกัสครบเวลา' });
  await expect(celebration).toBeVisible();
  await celebration.getByRole('button', { name: 'ปิด', exact: true }).first().click();
  await expect(celebration).toHaveCount(0);
  await page.getByRole('combobox', { name: 'กิจกรรมระหว่างพัก', exact: true }).selectOption('bubbles');
  // Bubbles intentionally float. Keyboard activation tests the accessible
  // interaction without asking Playwright to wait for a stationary target.
  for (let i = 1; i <= 12; i++) await page.getByRole('button', { name: `จิ้มฟองที่ ${i}`, exact: true }).press('Enter');
  await expect(page.locator('.vmx-break-complete')).toBeVisible();
  await page.clock.fastForward(61_000);
  await expect(page.locator('.vmx-study-break')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'เริ่มโฟกัส', exact: true })).toBeVisible();
});
});

test('the existing Mochi page leads to real rest and focus, with its examples kept optional', async ({ page }) => {
  await page.goto('/app/mochi');
  await expect(page.locator('[data-break-activity="breath"]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.vmx-motion-stage')).toHaveCount(0);
  await page.getByText('ดูตัวอย่างเอฟเฟกต์และท่า Mochi', { exact: true }).click();
  await expect(page.locator('.vmx-motion-stage')).toHaveAttribute('data-ready', 'true');
  await page.getByText('ดูตัวอย่างเอฟเฟกต์และท่า Mochi', { exact: true }).click();
  await expect(page.locator('.vmx-motion-stage')).toHaveCount(0);
  await page.getByRole('button', { name: 'จับเวลาโฟกัส', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/focus$/);
  await expect(page.getByRole('button', { name: 'เริ่มโฟกัส', exact: true })).toBeVisible();
});

test('Home lists one rest place, and its doors open the timer and the game', async ({ page }) => {
  await page.goto('/');
  const group = page.locator('.vmx-feature-group[data-category="focus"]');
  await expect(group.locator('[data-feature]')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('.vmx-feature-menu .vmx-quick-tile-label').filter({ hasText: /^(จับเวลาโฟกัส|มินิเกม)$/ })).toHaveCount(0);
  await group.getByRole('button', { name: /พักใจ/ }).click();
  await expect(page).toHaveURL(/\/app\/mochi$/);
  await expect(page.getByRole('heading', { level: 1, name: 'พักใจ' })).toBeVisible();
  // Each door's own back control returns to พักใจ, not Home.
  await page.getByRole('button', { name: 'เกมลูกไก่หนีเชื้อโรค', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/game$/);
  await page.locator('.vmx-back-bar').getByRole('button', { name: 'พักใจ', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'พักใจ' })).toBeVisible();
  await page.getByRole('button', { name: 'จับเวลาโฟกัส', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/focus$/);
  // A reload keeps where the back control leads.
  await page.reload();
  await page.locator('.vmx-back-bar').getByRole('button', { name: 'พักใจ', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/mochi$/);
  await expect(page.getByRole('heading', { level: 1, name: 'พักใจ' })).toBeVisible();
});

test('the timer opened from anywhere else still goes back Home', async ({ page }) => {
  await page.goto('/app/focus');
  await page.locator('.vmx-back-bar').getByRole('button', { name: 'หน้าแรก', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/?$|\/$/);
});

test('bookmark motion follows a persisted pin, and a failed write never looks saved', async ({ page }) => {
  await page.addInitScript(() => {
    window.__bookmarkMotions = 0;
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.getAttribute('data-motion-feedback') === 'bookmark') window.__bookmarkMotions++;
      return animate.apply(this, args);
    };
  });
  await page.goto('/');
  await openHomeModes(page);
  await page.getByRole('button', { name: /Quick Practice|ฝึกแบบเลือกจำนวน/i }).first().click();
  await openAdjust(page);
  // Timed sets use press feedback only. This test needs an untimed set
  // so a successful save can play its existing bookmark feedback.
  const timer = page.getByRole('switch', { name: /^จับเวลา/ });
  if (await timer.getAttribute('aria-checked') === 'true') await timer.click();
  await expect(timer).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('spinbutton', { name: /จำนวนข้อ.*กำหนดเอง/ }).fill('3');
  await page.getByRole('button', { name: /เริ่มฝึก/ }).click();
  await expect(page.locator('.vmx-question-card')).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'เพิ่มเข้า Pinboard', exact: true }).click();
  const unpin = page.getByRole('button', { name: 'ปลดหมุดจาก Pinboard', exact: true });
  await expect(unpin).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__bookmarkMotions)).toBeGreaterThan(0);
  const before = await page.evaluate(() => ({ motions: window.__bookmarkMotions, stored: localStorage.getItem('vmx-pinboard') }));
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'vmx-pinboard') throw new DOMException('Storage is full', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  });
  await unpin.click();
  await expect(page.getByText('บันทึก Pinboard ไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม กรุณาลองใหม่', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => ({ motions: window.__bookmarkMotions, stored: localStorage.getItem('vmx-pinboard') }))).toEqual(before);
});

test('PDF progress is measured from the actual download stream and the document still opens', async ({ page }) => {
  const pdf = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n'
    + '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n'
    + '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 500]>>endobj\n'
    + 'trailer<</Root 1 0 R>>\n';
  await page.addInitScript(({ pdf }) => {
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input?.url || '';
      if (!url.includes('__kit-stream.pdf')) return fetchOriginal(input, init);
      const bytes = new TextEncoder().encode(pdf);
      const third = Math.ceil(bytes.length / 3);
      return Promise.resolve(new Response(new ReadableStream({
        start(controller) {
          controller.enqueue(bytes.slice(0, third));
          setTimeout(() => controller.enqueue(bytes.slice(third, third * 2)), 450);
          setTimeout(() => { controller.enqueue(bytes.slice(third * 2)); controller.close(); }, 1100);
        },
      }), { headers: { 'content-type': 'application/pdf', 'content-length': String(bytes.length) } }));
    };
  }, { pdf });
  await page.route('**/api/library-file?slug=*', route => route.fulfill({ json: { url: '/__kit-stream.pdf' } }));
  await page.goto('/app/library?q=VCA%20Pharmacology');
  const card = page.locator('.vmx-lib-card').filter({ has: page.getByRole('heading', { name: 'Pharmacology & Toxicology (VCA58-68)', exact: true }) });
  await card.getByRole('button', { name: 'เปิดอ่าน', exact: true }).click();
  const progress = page.getByRole('progressbar', { name: 'ดาวน์โหลดเอกสาร', exact: true });
  await expect(progress).toBeVisible({ timeout: 20_000 });
  const value = Number(await progress.getAttribute('aria-valuenow'));
  expect(value).toBeGreaterThan(0);
  expect(value).toBeLessThan(100);
  await expect(page.locator('[data-page="1"][data-render-state="ready"]')).toBeVisible({ timeout: 20_000 });
  await expect(progress).toHaveCount(0);
});

// Second review of the rest place: the back controls trust only their own
// history entry and take one step per tap, the skip link adds no entry, and
// the game's keys leave the search box alone.
async function timerFromRest(page) {
  await page.goto('/app/mochi');
  await expect(page.getByRole('heading', { level: 1, name: 'พักใจ' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'จับเวลาโฟกัส', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/focus$/);
}

test('the skip link on the timer adds no history step, so its back control still returns to the rest page', async ({ page }) => {
  await timerFromRest(page);
  await page.locator('.vmx-skip-link').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/app\/focus$/);
  await page.locator('.vmx-back-bar').getByRole('button', { name: 'พักใจ', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/mochi$/);
});

test('a double tap on the timer back control takes one step, never out of VetMock', async ({ page }) => {
  await page.goto('/robots.txt');
  await timerFromRest(page);
  // Both taps reach the timer's own control before the page changes, as a
  // 0 ms double tap does. (A slower second tap lands on the rest page's back
  // control and is a second, legitimate step: Linux WebKit is fast enough
  // for that, which made a dblclick() test of this race unreliable.)
  await page.locator('.vmx-back-bar').getByRole('button', { name: 'พักใจ', exact: true }).evaluate((b) => { b.click(); b.click(); });
  await expect(page).toHaveURL(/\/app\/mochi$/);
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(/\/app\/mochi$/);
});

test('leaving a set opened from the timer: one tap on the back control leaves the timer', async ({ page }) => {
  await timerFromRest(page);
  await page.keyboard.press('Control+k');
  const input = page.getByLabel('ค้นหาใน VetMock', { exact: true });
  await input.fill('ketamine');
  const row = page.locator('[data-vmx-modal="true"] [role="option"][data-type="question"]').first();
  // The list applies the text 60 ms later; a tap before that on a row the
  // text does not find is dropped, so wait for the list to show the text.
  await expect(row).toContainText(/ketamine/i, { timeout: 30_000 });
  await row.click({ timeout: 30_000 });
  await page.waitForFunction(() => history.state?.vmxView === 'exam', null, { timeout: 30_000 });
  await page.goBack();
  await page.getByRole('button', { name: 'เก็บไว้แล้วออก', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/focus$/);
  await page.locator('.vmx-back-bar').getByRole('button').first().click();
  await expect(page).not.toHaveURL(/\/app\/focus$/);
});

// The words that start the game were written straight on the drawn farm, half on the sky and half on the hills.
test('the words that start the game stand on a plate of one colour', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const farm = page.waitForResponse((r) => r.url().includes('farmyard'));
  await page.goto('/app/game');
  const canvas = page.locator('#main canvas').first();
  await expect(canvas).toBeVisible();
  // Down the plate just before the first letter, as the page drew it: the farm must not show through.
  const spread = () => canvas.evaluate((el) => {
    const [ctx, scale, css] = [el.getContext('2d'), el.width / 600, Math.max(1, 600 / el.clientWidth)];
    ctx.save();
    ctx.font = `bold ${Math.round(18 * css)}px sans-serif`;
    const x = 300 - ctx.measureText('แตะเพื่อเริ่ม').width / 2 - 8 * css;
    ctx.restore();
    const down = ctx.getImageData(Math.round(x * scale), Math.round((100 - 18 * css) * scale), 1, Math.round(24 * css * scale)).data;
    if (!ctx.getImageData(Math.round(300 * scale), Math.round(190 * scale), 1, 1).data[3]) return 'nothing drawn yet';
    let most = 0;
    for (let i = 4; i < down.length; i += 4) most = Math.max(most, ...[0, 1, 2].map((c) => Math.abs(down[i + c] - down[c])));
    return most;
  });
  await farm;
  await page.waitForTimeout(300);
  await expect.poll(spread, { message: 'the farm is drawn' }).toEqual(expect.any(Number));
  // The farm drifts by, so one reading may fall between two trees: every one of six must be plain.
  for (let i = 0; i < 6; i++, await page.waitForTimeout(150)) expect(await spread(), 'the farm shows through beside the words').toBeLessThan(24);
});

test('on the game page, search keeps its spaces and Escape closes only the search', async ({ page }) => {
  await page.goto('/app/game');
  await expect(page.getByRole('heading', { level: 1, name: /เกมลูกไก่หนีเชื้อโรค/ })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('Control+k');
  const box = page.getByLabel('ค้นหาใน VetMock', { exact: true });
  await box.pressSequentially('พักกับ Mochi');
  await expect(box).toHaveValue('พักกับ Mochi');
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/game$/);
});
