import { test, expect } from './fixtures.js';
import { atlasReady as ready, openGroup, openLook } from './lib/atlas.js';

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await page.route(/(\/_vercel\/(insights|speed-insights)\/script|va\.vercel-scripts\.com\/.*script)[^/]*\.js/, route => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
});

const SPECIMEN = '#specimen=canine-visible-ajou';
const LAYER = '.vmx-atlas-labels-layer';
const LABEL = '.vmx-atlas-label';

async function openAtlas(page, suffix = SPECIMEN) {
  await page.goto(`/app/atlas${suffix}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: /Atlas/ })).toBeVisible();
}
const labelsKey = (page) => page.getByRole('button', { name: 'แสดงป้ายชื่อบนโมเดล' });
async function showNames(page, on) {
  await expect(labelsKey(page)).toHaveAttribute('aria-pressed', String(!on));
  await labelsKey(page).click();
  await expect(labelsKey(page)).toHaveAttribute('aria-pressed', String(on));
}
// The text names on screen, each with its box.
const textBoxes = (page) => page.locator(LABEL).evaluateAll((nodes) => nodes
  .filter((n) => getComputedStyle(n).display !== 'none' && !n.classList.contains('is-dot'))
  .map((n) => { const r = n.getBoundingClientRect(); return { text: n.textContent, l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
function crossings(boxes) {
  const found = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]; const b = boxes[j];
      if (a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5) found.push(`${a.text} x ${b.text}`);
    }
  }
  return found;
}
// The names of the organs stand once the bones are peeled away.
const toOrgans = (page) => page.getByRole('group', { name: 'ชั้นที่อยู่บนสุด' }).getByRole('button', { name: 'อวัยวะ', exact: true }).click();
// The names that are not where they were, by more than a pixel.
const movedNames = (placed, again) => again.filter((box) => {
  const before = placed.find((p) => p.text === box.text);
  return !before || Math.abs(box.l - before.l) > 1 || Math.abs(box.t - before.t) > 1;
}).map((box) => box.text);
const settle = (page) => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
});

test('labels render on the visible dog and stay while it turns', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAtlas(page);
  await ready(page);
  const layer = page.locator(LAYER);
  await expect(layer).toBeVisible();
  const labels = page.locator(LABEL);
  // The page opens on the bones, and the bones have the names: a plate of the skeleton, not the organs inside it.
  await expect(page.locator(`${LABEL} b`, { hasText: /^กะโหลก$/ })).toHaveCount(1);
  await expect(page.locator(`${LABEL} b`, { hasText: 'หัวใจ' })).toHaveCount(0);
  // No two names cross (a crowded name moves to another side of its point or out along a leader line).
  await expect.poll(async () => (await textBoxes(page)).length).toBeGreaterThanOrEqual(18);
  expect(crossings(await textBoxes(page))).toEqual([]);
  // Without the bones the organs are named, Thai with the Latin under it.
  await toOrgans(page);
  await expect(page.locator(`${LABEL} b`, { hasText: 'หัวใจ' })).toHaveCount(1);
  await expect(page.locator(`${LABEL} i`, { hasText: 'Cor' })).toHaveCount(1);
  await expect.poll(async () => (await textBoxes(page)).length).toBeGreaterThanOrEqual(10);
  expect(crossings(await textBoxes(page))).toEqual([]);
  // Orbiting keeps the layer alive (the scene fires a fresh payload per render).
  await page.locator('.vmx-atlas-interaction').first().hover({ position: { x: 760, y: 400 } });
  await page.mouse.down();
  await page.mouse.move(820, 430, { steps: 4 });
  await page.mouse.up();
  await expect(layer).toBeVisible();
  await expect(labels.first()).toBeVisible();
  expect(errors).toEqual([]);
});

// Apart from the test above: on a machine that draws without a graphics card the two together outlast one test's time.
test('the names on the visible dog go and come back, and a chosen part keeps its own', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAtlas(page);
  await ready(page);
  await toOrgans(page);
  await expect(page.locator(`${LABEL} b`, { hasText: 'หัวใจ' })).toHaveCount(1);
  // Toggle off: every label collapses to a dot; nothing textual remains.
  await showNames(page, false);
  await expect(page.locator(`${LABEL}:not(.is-dot)`)).toHaveCount(0);
  // Selecting a structure reveals and emphasizes exactly its label (reveal =
  // selection; no per-label reveal state exists).
  await openGroup(page, 'หัวใจและหลอดเลือด');
  await page.getByRole('button', { name: 'เลือก Heart', exact: true }).click();
  const selected = page.locator(`${LABEL}.is-selected`);
  await expect(selected).toHaveCount(1);
  await expect(selected).not.toHaveClass(/is-dot/);
  await expect(selected).toContainText('Cor');
  await expect(page.locator(`${LABEL}:not(.is-dot):not(.is-selected)`)).toHaveCount(0);
  // Toggle back on: the full text set returns.
  await showNames(page, true);
  await expect.poll(async () => (await textBoxes(page)).length).toBeGreaterThanOrEqual(10);
  // Owner decision 11 phase 2: the drafted Latin reaches the directory search
  // and the inspector through the runtime merge.
  const search = page.getByRole('searchbox', { name: 'ค้นหาโครงสร้าง', exact: true });
  await search.fill('Cor');
  await expect(page.getByRole('button', { name: 'เลือก Heart', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'เลือก Heart', exact: true }).click();
  await expect(page.locator('.vmx-atlas-detail-title em[lang="la"]')).toHaveText('Cor');
  await search.fill('');
  expect(errors).toEqual([]);
});

test('names measured before the web font arrives are placed again when it does', async ({ page }) => {
  // Hold every web font until the names are on screen, so they are first
  // measured in the fallback font. The scene is idle by then and draws no
  // frame of its own to correct them.
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let fontsHeld = 0;
  await page.route(/\.woff2(\?.*)?$/, async (route) => {
    fontsHeld += 1;
    await held;
    await route.continue();
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await openAtlas(page);
  await ready(page);
  await expect(page.locator(`${LABEL}:not(.is-dot)`).first()).toBeVisible();
  expect(fontsHeld).toBeGreaterThan(0);
  release();
  await settle(page);
  const placed = await textBoxes(page);
  expect(placed.length).toBeGreaterThanOrEqual(10);
  expect(crossings(placed)).toEqual([]);
  // Off and on again measures every name afresh: each must land where it is.
  await showNames(page, false);
  await showNames(page, true);
  await expect(page.locator(`${LABEL}:not(.is-dot)`)).toHaveCount(placed.length);
  expect(movedNames(placed, await textBoxes(page))).toEqual([]);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('names keep their places when the labels are turned off and on', async ({ page }) => {
    // The reduced-motion rule turns every style change into a 0.01 ms
    // transition. A name turning back from a dot was read mid-change, without
    // its padding, and placed as if it were smaller than it is.
    await page.setViewportSize({ width: 1280, height: 800 });
    await openAtlas(page);
    await ready(page);
    await expect(page.locator(`${LABEL}:not(.is-dot)`).first()).toBeVisible();
    await settle(page);
    const placed = await textBoxes(page);
    expect(placed.length).toBeGreaterThanOrEqual(10);
    expect(crossings(placed)).toEqual([]);
    await showNames(page, false);
    await showNames(page, true);
    await expect(page.locator(`${LABEL}:not(.is-dot)`)).toHaveCount(placed.length);
    await settle(page);
    const again = await textBoxes(page);
    expect(crossings(again)).toEqual([]);
    expect(movedNames(placed, again)).toEqual([]);
  });
});

test('labels hide for recall and static mode, and fade while exploded', async ({ page }) => {
  await openAtlas(page);
  await ready(page);
  // The explode slider and the still picture are in the look panel.
  await openLook(page);
  const layer = page.locator(LAYER);
  await expect(layer).toBeVisible();
  // Explode moves individual meshes; v1 fades the layer out (design B-1).
  const explode = page.getByRole('slider', { name: 'ระยะแยกชิ้นส่วน' });
  await explode.fill('40');
  await expect(layer).toBeHidden();
  await explode.fill('0');
  await expect(layer).toBeVisible();
  // Static mode unmounts the scene entirely; the layer goes with it.
  await page.getByRole('button', { name: 'สลับภาพนิ่ง', exact: true }).click();
  await expect(page.locator(LAYER)).toHaveCount(0);
  await page.getByRole('button', { name: 'สลับภาพนิ่ง', exact: true }).click();
  await ready(page);
  await expect(layer).toBeVisible();
  // Recall must never see labels, whatever the toggle says (owner decision 5).
  await page.getByRole('button', { name: 'ทบทวนชื่อ', exact: true }).click();
  await expect(page.locator(LAYER)).toHaveCount(0);
  await page.getByRole('button', { name: 'สำรวจ', exact: true }).click();
  await expect(layer).toBeVisible();
});

// Until 5.412.0 a phone had white dots and no words: a student had to touch each to learn what it was.
for (const [width, height, least] of [[320, 700, 7], [390, 664, 11], [480, 960, 14]]) {
  test(`a phone of ${width} px reads the names beside the bones, clear of each other and of every panel`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openAtlas(page);
    await ready(page);
    await expect(page.locator(LAYER)).toBeVisible();
    await settle(page);
    await expect.poll(async () => (await textBoxes(page)).length).toBeGreaterThanOrEqual(least);
    const names = await textBoxes(page);
    expect(crossings(names)).toEqual([]);
    const panels = await page.locator('.vmx-atlas-bar, .vmx-atlas-modes, .vmx-atlas-tools, .vmx-atlas-dock, .vmx-atlas-panel').evaluateAll((nodes) => nodes
      .filter((n) => n.checkVisibility()).map((n) => { const r = n.getBoundingClientRect(); return { text: n.className, l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
    for (const name of names) {
      expect(name.l >= 0 && name.r <= width, name.text).toBe(true);
      expect(panels.filter((panel) => crossings([name, panel]).length).map((panel) => `${name.text} under ${panel.text}`)).toEqual([]);
    }
  });
}

test('ordinary study destinations never fetch the label chunk', async ({ page }) => {
  const labelRequests = [];
  page.on('request', request => {
    if (/AtlasLabels|atlas-labels/.test(request.url())) labelRequests.push(request.url());
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(1200);
  expect(labelRequests).toEqual([]);
});

test('the offline shell manifest carries the label chunk when one is built', async ({ page }) => {
  const response = await page.request.get('/atlas-offline.json');
  if (response.status() !== 200) {
    console.log('skip: no built offline shell on this server');
    return;
  }
  const shell = await response.json();
  expect(shell.assets.some(asset => /AtlasLabels/.test(asset.url))).toBe(true);
});

test('on an iPad held upright the animal has the width, and its names stand close to it', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await openAtlas(page);
  await ready(page);
  const list = page.getByRole('button', { name: /^ชิ้นส่วน/ });
  await expect(list).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator(LAYER)).toBeVisible();
  await settle(page);
  // From one row of names to the other: the animal and three rows on either side, not the height of the stage.
  const reach = async () => { const boxes = await textBoxes(page); return Math.round(Math.max(...boxes.map(({ b }) => b)) - Math.min(...boxes.map(({ t }) => t))); };
  await expect.poll(async () => (await textBoxes(page)).length).toBeGreaterThanOrEqual(10);
  await expect.poll(reach).toBeLessThan(800);
  expect(crossings(await textBoxes(page))).toEqual([]);
  // With the list open the stage is half as wide, the animal smaller, and the names follow it.
  await list.click();
  await expect(list).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(reach).toBeLessThan(620);
});
