// The two drills of the progress page: naming a lit part of a real specimen, and an OSCE station with its bell.
import { expect, test } from './fixtures.js';
import { PLATES } from '../../src/data/name-plates.generated.js';
import { OSCE_CHECKLISTS } from '../../src/data/osce-checklists.js';

const drill = (page) => page.locator('.vmx-drill');

async function open(page, which) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('vmx-seen-landing', '1');
      localStorage.setItem('vmx-consent', 'essential');
      localStorage.setItem('vmx-selected-year', '5');
      localStorage.setItem('vmx-selected-phase', '"1-mid"');
    } catch { /* a document without storage */ }
  });
  await page.goto('/app/progress');
  await page.getByRole('button', { name: which }).click();
  await expect(drill(page)).toBeVisible();
}

/** The part that is lit now, read from its outline. */
async function litPart(page, plate) {
  const d = await page.locator('.vmx-plate-lit').getAttribute('d');
  return plate.parts.find((part) => part.path === d);
}
const optionOf = (page, part) => page.locator('.vmx-drill-options button').filter({ has: page.getByText(part.en, { exact: true }) });

/** Nothing on the drill's screen may stand past its sides. */
const pastTheSides = (page) => page.evaluate(() => [...document.querySelectorAll('.vmx-drill *')].filter((el) => {
  if (el.closest('.vmx-plate') || el.closest('.vmx-sr-only')) return false;
  const box = el.getBoundingClientRect();
  return box.width > 0 && (box.right > document.documentElement.clientWidth + 1 || box.left < -1);
}).map((el) => el.className || el.tagName));

test('a lit part is named; a miss shows the right name and comes back until it is right', async ({ page }) => {
  const plate = PLATES.find((one) => one.id === 'dog-heart-airway');
  await open(page, /ชี้ชื่ออวัยวะ/);
  await expect(page.locator('.vmx-drill-shelf button')).toHaveCount(PLATES.length);
  await page.getByRole('button', { name: plate.title }).click();
  await expect(page.locator('.vmx-plate image')).toHaveAttribute('href', plate.src);

  const first = await litPart(page, plate);
  const names = await page.locator('.vmx-drill-options button [lang="en"]').allTextContents();
  expect(names).toHaveLength(4);
  const wrong = plate.parts.find((part) => part.en === names.find((name) => name !== first.en));
  await optionOf(page, wrong).click();
  await expect(optionOf(page, first)).toHaveClass(/is-right/);
  await expect(optionOf(page, wrong)).toHaveClass(/is-wrong/);
  await expect(page.locator('.vmx-drill-count')).toHaveText(`0 / ${plate.parts.length}`);
  await page.getByRole('button', { name: 'ต่อไป' }).click();

  let last;
  for (let i = 0; i < plate.parts.length; i += 1) {
    await expect(page.locator('.vmx-drill-options .is-right')).toHaveCount(0);
    last = await litPart(page, plate);
    await optionOf(page, last).click();
    // A right answer goes on by itself.
    await expect(page.locator('.vmx-drill-count')).toHaveText(`${i + 1} / ${plate.parts.length}`);
    if (i + 1 < plate.parts.length) await expect(page.locator('.vmx-plate-lit')).not.toHaveAttribute('d', last.path);
  }
  expect(last.id).toBe(first.id);

  const share = Math.round(((plate.parts.length - 1) / plate.parts.length) * 100);
  await expect(page.locator('.vmx-drill-score')).toContainText(`${share}%`);
  await expect(page.locator('.vmx-drill-names a').first()).toHaveAttribute('href', `/app/atlas#specimen=${plate.specimen}&part=${first.id}`);
  await page.getByRole('button', { name: 'เลือกภาพอื่น' }).click();
  await expect(page.locator('.vmx-drill-shelf button').filter({ hasText: plate.title })).toContainText(String(share));
});

test('Back leads one step at a time: round, station, shelf, progress page', async ({ page }) => {
  await open(page, /ฝึก OSCE/);
  await page.locator('.vmx-osce-shelf button').first().click();
  await page.getByRole('button', { name: /ซ้อมคนเดียว/ }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /มีเพื่อนตรวจ/ })).toBeVisible();
  await page.goBack();
  await expect(page.locator('.vmx-osce-shelf button')).toHaveCount(OSCE_CHECKLISTS.length);
  await page.goBack();
  await expect(drill(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/progress$/);

  // The cross closes the drill from inside a round, and Back is then the page's own again.
  await page.getByRole('button', { name: /ฝึก OSCE/ }).click();
  await page.locator('.vmx-osce-shelf button').first().click();
  await page.getByRole('button', { name: /มีเพื่อนตรวจ/ }).click();
  await drill(page).getByRole('button', { name: 'ปิด' }).click();
  await expect(drill(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/progress$/);
  await expect.poll(() => page.evaluate(() => Boolean(window.history.state?.vmxCaseSheet))).toBe(false);
});

test('a station said alone: a step is opened, marked, and shows where it is on the animal', async ({ page }) => {
  const station = OSCE_CHECKLISTS[0], at = station.items.findIndex((item) => item.look);
  await open(page, /ฝึก OSCE/);
  await page.getByRole('button', { name: new RegExp(station.title) }).click();
  await page.getByRole('button', { name: /ซ้อมคนเดียว/ }).click();
  for (let i = 0; i < at; i += 1) {
    await expect(page.getByText(station.items[i].text)).toHaveCount(0);
    await page.getByRole('button', { name: 'เปิดดู' }).click();
    await expect(page.getByText(station.items[i].text)).toBeVisible();
    await page.getByRole('button', { name: 'นึกออก' }).click();
  }
  await expect(page.locator('.vmx-plate')).toHaveCount(0);
  await page.getByRole('button', { name: 'เปิดดู' }).click();
  await expect(page.locator('.vmx-osce-card .vmx-plate-lit')).toBeVisible();
});

test('a friend ticks the steps, and the result lists what was missed', async ({ page }) => {
  const station = OSCE_CHECKLISTS.at(-1);
  await open(page, /ฝึก OSCE/);
  await page.getByRole('button', { name: new RegExp(station.title) }).click();
  await page.getByRole('button', { name: /มีเพื่อนตรวจ/ }).click();
  await page.getByRole('checkbox', { name: station.items[0].text }).check();
  await page.getByRole('button', { name: 'จบและให้คะแนน' }).click();
  const whole = station.items.reduce((sum, item) => sum + item.weight, 0);
  await expect(page.locator('.vmx-drill-score')).toContainText(`${Math.round((station.items[0].weight / whole) * 100)}%`);
  await expect(page.locator('.vmx-osce-steps .is-missed')).toHaveCount(station.items.length - 1);
  await page.getByRole('button', { name: 'เลือกสถานีอื่น' }).click();
  await expect(page.locator('.vmx-osce-last')).toHaveCount(1);
});

for (const size of [{ width: 320, height: 568 }, { width: 480, height: 960 }, { width: 1133, height: 687 }]) {
  test(`both drills keep inside ${size.width} px`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, /ชี้ชื่ออวัยวะ/);
    expect(await pastTheSides(page)).toEqual([]);
    await page.locator('.vmx-drill-shelf button').first().click();
    await expect(page.locator('.vmx-plate-lit')).toBeVisible();
    expect(await pastTheSides(page)).toEqual([]);
    // The four names are on the first screen, under or beside the picture.
    for (const option of await page.locator('.vmx-drill-options button').all()) await expect(option).toBeInViewport({ ratio: 0.95 });
    await drill(page).getByRole('button', { name: 'ปิด' }).click();
    await expect(drill(page)).toHaveCount(0);
    await page.getByRole('button', { name: /ฝึก OSCE/ }).click();
    expect(await pastTheSides(page)).toEqual([]);
    await page.locator('.vmx-osce-shelf button').first().click();
    expect(await pastTheSides(page)).toEqual([]);
    await page.getByRole('button', { name: /ซ้อมคนเดียว/ }).click();
    await expect(page.getByRole('timer')).toBeVisible();
    expect(await pastTheSides(page)).toEqual([]);
  });
}
