import { test, expect, openHomeModes } from './fixtures.js';

// Quiet screens (AGENTS.md "Quiet screens"): what a student did not come for
// is either gone or folded into one row. One test per removed or folded
// thing, each failing on the build before 5.226.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
  });
});

test('a first-time Home says "ลองทำ 1 ข้อแรก" once, on the plan card', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.vmx-command-center')).toBeVisible();
  await expect(page.getByText(/ลองทำ\s*1 ข้อแรก/)).toHaveCount(1);
  await expect(page.locator('.vmx-home-hero').getByText(/1 ข้อแรก/)).toHaveCount(0);
});

test('the exam settings say the clock rule once and give the whole-pool count a unit', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.vmx-command-center')).toBeVisible();
  await openHomeModes(page);
  await page.getByRole('button', { name: /จำลองสนามสอบ/ }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: /ตั้งค่า/ })).toBeVisible();
  await expect(page.locator('#vmx-timer-state')).toContainText('นาฬิกาเดียวทั้งชุด');
  const text = await page.locator('#main').innerText();
  expect(text.split('นาฬิกาเดียว').length - 1, 'the clock rule is said more than once').toBe(1);
  expect(text.split('เฉลยหลังส่ง').length - 1).toBeLessThanOrEqual(1);
  expect(text).not.toContain('เปลี่ยนวิชาได้ที่นี่');
  // The whole-pool chip says what it is; no bare four-digit number.
  const chips = await page.locator('[aria-labelledby="vmx-config-count-label"] .vmx-chip').allTextContents();
  for (const c of chips) expect(c.trim()).toMatch(/^(\d{1,2}|ทั้งหมด [\d,]+ ข้อ)$/);
});

test('the wiki index opens on its search, with no lede and no library counts', async ({ page }) => {
  await page.goto('/wiki');
  await expect(page.locator('#vw-search')).toBeVisible();
  await expect(page.locator('.vw-tagline')).toBeVisible();
  await expect(page.locator('.vw-lede')).toHaveCount(0);
  await expect(page.locator('.vw-totals')).toHaveCount(0);
});

test('the subject picker carries no grading chip; the subject screen keeps it in one closed row', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible();
  const cards = page.locator('.vmx-subject-card');
  await expect(cards.first()).toBeVisible();
  await expect(cards.filter({ hasText: /ตัดเกรด|ช้อยส์|Midterm|OSCE|ประมวลรายวิชา/ })).toHaveCount(0);
  await cards.filter({ hasText: 'ระบาดวิทยา' }).first().click();
  await page.getByRole('tab', { name: 'สื่อเรียนและโหมดสอบ' }).click();
  const fold = page.locator('details.vmx-exam-format');
  await expect(fold.locator('summary')).toHaveText('สัดส่วนคะแนนและรูปแบบข้อสอบ');
  await expect(fold).not.toHaveAttribute('open', '');
  await expect(page.getByText('ตัดเกรดอิงเกณฑ์', { exact: false })).not.toBeVisible();
  await fold.locator('summary').click();
  await expect(fold).toContainText('สัดส่วนวิชา');
  await expect(fold).toContainText('ตัดเกรดอิงเกณฑ์');
});

test('topic cards draw their past papers and keep only the notes that change what to study', async ({ page }) => {
  // Equine, under the final: 17 of its cards carried a schedule or provenance note.
  await page.addInitScript(() => localStorage.setItem('vmx-selected-phase', JSON.stringify('1-final')));
  await page.goto('/');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible();
  await page.locator('.vmx-subject-card').filter({ hasText: 'เวชปฏิบัติม้า' }).first().click();
  const cards = page.locator('.vmx-topic-card');
  await expect(cards.first()).toBeVisible();
  // The share is a part of the bar, never a figure "N/M, P%"; the one number on a card is what its tap opens.
  await expect(page.locator('.vmx-topic-key .is-past')).toBeVisible();
  const bars = page.locator('.vmx-topic-bar');
  expect(await bars.count()).toBeGreaterThan(0);
  const drawn = await bars.evaluateAll((all) => all.map((bar) => {
    const [past, rest] = [...bar.children].map((part) => part.getBoundingClientRect().width);
    const card = bar.closest('.vmx-topic-card');
    const name = card.querySelector('.vmx-topic-main').getAttribute('aria-label');
    return { all: Number(card.querySelector('.count').textContent.match(/^(\d+) ข้อ$/)[1]), old: Number(name.match(/, เป็นข้อสอบเก่า (\d+) ข้อ/)?.[1] || 0), past, rest, room: bar.clientWidth };
  }));
  const most = Math.max(...drawn.map((d) => d.all));
  for (const d of drawn) {
    // 3 px is the least a part is drawn, and 2 px stand between the two.
    expect(Math.abs(d.past - (d.old / most) * (d.room - 2)), JSON.stringify(d)).toBeLessThan(3.5);
    expect(Math.abs(d.rest - ((d.all - d.old) / most) * (d.room - 2)), JSON.stringify(d)).toBeLessThan(3.5);
  }
  // A caveat stands on its card in a few words, on one line; course codes, slide covers and whole notes are on none.
  const tags = page.locator('.vmx-topic-card .vmx-topic-tag');
  await expect(tags.filter({ hasText: 'ยังนับเป็นเนื้อหาปลายภาค' }).first()).toBeVisible();
  for (const height of await tags.evaluateAll((els) => els.map((el) => el.offsetHeight))) expect(height).toBeLessThan(30);
  await expect(page.locator('.vmx-topic-card').filter({ hasText: /ตารางสอน Vet 86|ปกสไลด์|3106510|ไม่มีคาบหัวข้อนี้/ })).toHaveCount(0);
  // The rest are in one closed row for the page.
  const fold = page.locator('details.vmx-topic-prov');
  await expect(fold).toHaveCount(1);
  await expect(fold).not.toHaveAttribute('open', '');
  await fold.locator('summary').click();
  await expect(fold).toContainText('ตารางสอน Vet 86');
});

test('a wiki section keeps its sources, checks and report control in one closed row', async ({ page }) => {
  await page.goto('/wiki/com5/rabies');
  await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible();
  const sections = page.locator('.vw-section');
  const n = await sections.count();
  expect(n).toBeGreaterThan(3);
  // One row per section, closed, and none of the four rows it holds in view.
  await expect(page.locator('.vw-section .vw-refs')).toHaveCount(n);
  await expect(page.locator('.vw-section .vw-refs[open]')).toHaveCount(0);
  for (const sel of ['.vw-source', '.vw-ev-head', '.vw-chip', '.vmx-concern-trigger']) {
    await expect(page.locator(sel).filter({ visible: true }), `${sel} shows with the row closed`).toHaveCount(0);
  }
  // Opened, it holds what the rows held, the report control included.
  const first = page.locator('#com5--rabies--overview');
  await first.locator('.vw-refs > summary').click();
  await expect(first.locator('.vw-source')).toContainText('ที่มา:');
  await expect(first.locator('.vw-ev-head')).toHaveText('ตรวจทานกับ');
  await expect(first.locator('.vw-chip').first()).toBeVisible();
  await expect(first.getByRole('button', { name: /พบข้อมูลที่อาจไม่ถูกต้อง/ })).toBeVisible();
});

test('a disagreement with the lecture is marked once, at its section, and nowhere else', async ({ page }) => {
  // The list view, where every topic row used to carry a tag and the bar a filter.
  await page.addInitScript(() => localStorage.setItem('vmx-wiki-layout', 'list'));
  await page.goto('/wiki');
  // The list opens with its subjects folded: the way back to the shelves, then one subject opened.
  await expect(page.getByRole('button', { name: 'ชั้นหนังสือ', exact: true })).toBeVisible();
  await expect(page.locator('.vw-filter')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ดูหัวข้อที่มีจุดเหล่านี้' })).toHaveCount(0);
  // A search lists rows in every subject; Rabies is one with recorded points.
  await page.locator('#vw-search').fill('rabies');
  await expect(page.locator('.vw-topic').first()).toBeVisible();
  await expect(page.locator('.vw-conflict-chip')).toHaveCount(0);
  // Rabies holds a recorded point (corrections.js): its section shows it.
  await page.goto('/wiki/com5/rabies');
  await expect(page.getByRole('heading', { level: 1, name: /Rabies/i })).toBeVisible();
  await expect(page.locator('.vw-section .vmx-conflict').first()).toBeVisible();
  await expect(page.locator('.vw-section .vmx-conflict').first()).toContainText('ที่สอนในคาบ');
  await expect(page.locator('.vw-flag')).toHaveCount(0);
  await expect(page.locator('.vw-legend')).toHaveCount(0);
  await expect(page.locator('.vw-strip-cell.is-conflict')).toHaveCount(0);
});

// Until 5.365 the lecturer, สรุป, VetWiki and คลิป took one to three rows on a card, by the length of a name.
test('a topic card has one row of ways in at every width, each a full touch target', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vmx-selected-phase', JSON.stringify('1-final')));
  await page.goto('/');
  await expect(page.locator('.vmx-subject-grid')).toBeVisible();
  await page.locator('.vmx-subject-card').filter({ hasText: 'ระบาดวิทยา' }).first().click();
  await expect(page.locator('.vmx-topic-actions').first()).toBeVisible();
  // The clips' number is the last thing a card is told.
  await expect(page.locator('.vmx-topic-actions').getByRole('button', { name: /^คลิป \d+$/ }).first()).toBeVisible();
  for (const width of [320, 390, 480, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const seen = await page.locator('.vmx-topic-card').evaluateAll((cards) => cards.map((card) => {
      const row = card.querySelector('.vmx-topic-actions');
      const box = card.getBoundingClientRect();
      const ways = [...(row?.querySelectorAll('button') || [])].map((b) => b.getBoundingClientRect());
      return {
        title: card.querySelector('.title').textContent, row: row?.offsetHeight ?? 44,
        tops: new Set(ways.map((r) => Math.round(r.top))).size, small: ways.filter((r) => r.width < 44 || r.height < 44).length,
        out: ways.filter((r) => r.left < box.left || r.right > box.right + 0.5).length,
      };
    }));
    expect(seen.length).toBeGreaterThan(10);
    expect(seen.filter((c) => c.row > 50 || c.tops > 1 || c.small || c.out), `at ${width}px`).toEqual([]);
    // Where a card is too narrow for the words, the key above the cards names the pictures.
    const words = await page.locator('.vmx-topic-action .w').first().isVisible();
    await expect(page.locator('.vmx-topic-ways'))[words ? 'toBeHidden' : 'toBeVisible']();
  }
});
