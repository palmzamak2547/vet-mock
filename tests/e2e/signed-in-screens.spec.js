import { createHash } from 'node:crypto';
import { test, expect, PINNED_NOW } from './fixtures.js';
import { VISITS } from './lib/sites.js';
import { connectedOnly } from './lib/connected.js';
import { installObservers } from './lib/defects.js';
import { ROUTES } from '../../scripts/lib/screens.mjs';

// What only a signed-in student sees, on the connected bundle: the modeled student and the answered network
// of tests/e2e/lib/sites.js, nothing real called. Each fault below was on production on 23 Dec 2026.
connectedOnly();
test.use({ serviceWorkers: 'block' });

async function open(page, context, path, { size, origin }) {
  await page.setViewportSize(size);
  await VISITS.vetmock.open(context, { origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW) });
  await page.goto('about:blank'); // from / to /#lab nothing loads, and the student would not be there
  await page.goto(path);
  await expect.poll(() => VISITS.vetmock.ready(page), { timeout: 20_000 }).toBe(true);
}
const FORM = '#vmx-contribute-question';

test('a page that is one form keeps its heading and card on one left edge, its way back in the bar', async ({ page, context, baseURL }) => {
  for (const [path, card] of [['/app/account', '.vmx-acct-card'], ['/app/feedback', '.vmx-config-panel'], ['/app/contribute', `div:has(> form ${FORM})`]]) {
    await open(page, context, path, { size: { width: 1280, height: 800 }, origin: new URL(baseURL).origin });
    await expect(page.locator(card).first()).toBeVisible();
    const lefts = await page.evaluate((q) => ['main h1', q].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)), card);
    await expect(page.locator('.vmx-header .vmx-back-chip')).toBeVisible();
    await expect(page.locator('.vmx-back-chip')).toHaveCount(1);
    expect(new Set(lefts).size, `${path}: ${lefts.join(', ')}`).toBe(1);
  }
});

// Eight cards each said their name twice, over a sentence and again on a button: 2,000 px of a phone (5.381.0).
test('the account page says each thing once, and a form opens in the place of its line', async ({ page, context, baseURL }) => {
  await open(page, context, '/app/account', { size: { width: 480, height: 960 }, origin: new URL(baseURL).origin });
  const lines = page.locator('.vmx-acct-line');
  await expect(lines.filter({ hasText: 'ลบบัญชี' })).toBeVisible();
  for (const name of ['เปลี่ยนรหัสผ่าน', 'เปลี่ยนอีเมล', 'ดาวน์โหลดข้อมูลทั้งหมด', 'ออกจากระบบเครื่องนี้', 'ออกจากระบบทุกเครื่อง', 'ลบบัญชี']) {
    await expect(page.locator('#main').getByText(name, { exact: true })).toHaveCount(1);
  }
  const boxes = await lines.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { left: r.left, width: r.width, height: r.height }; }));
  expect(new Set(boxes.map((b) => `${b.left} ${b.width}`)).size, 'one edge and one width').toBe(1);
  expect(Math.min(...boxes.map((b) => b.height))).toBeGreaterThanOrEqual(44);
  const line = lines.filter({ hasText: 'เปลี่ยนอีเมล' });
  const before = (await line.boundingBox()).y;
  await line.click();
  const heading = page.getByRole('heading', { name: 'เปลี่ยนอีเมล' });
  await expect(heading).toBeVisible();
  expect(Math.abs((await heading.boundingBox()).y - before)).toBeLessThan(40);
  await page.getByRole('button', { name: 'ยกเลิก' }).click();
  await expect(line).toBeVisible();
});

// Lab and image occlusion had a way back of their own kind, below or beside the title; Lab and the PDF page
// stood 10 to 16 px further in than every other page.
test('Lab, image occlusion and the PDF page begin like the other pages', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  for (const size of [{ width: 390, height: 664 }, { width: 1280, height: 800 }]) {
    for (const path of ['/#lab', '/app/tools/image-occlusion', '/app/tools/pdf']) {
      await open(page, context, path, { size, origin });
      await expect(page.locator('.vmx-back-chip')).toBeVisible();
      const seen = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        return { arrow: Math.round(box('.vmx-header .vmx-back-chip svg path').left), title: Math.round(box('main h1, main h2').left), below: box('main h1, main h2').top >= box('.vmx-back-chip').bottom };
      });
      expect(seen.below, `${path} at ${size.width}`).toBe(true);
      if (size.width !== 390) continue;
      expect(seen.title, `${path}: the page's left edge`).toBe(16);
      expect(Math.abs(seen.arrow - 16), `${path}: the arrow in the bar stands at ${seen.arrow}`).toBeLessThanOrEqual(3);
    }
  }
});

test('the question form asks for an answer only after the student has left the field, and fits a 320 px phone', async ({ page, context, baseURL }) => {
  await open(page, context, '/app/contribute', { size: { width: 320, height: 568 }, origin: new URL(baseURL).origin });
  const form = page.locator(`form:has(${FORM})`);
  await expect(form).toBeVisible();
  await expect(form.locator('.vmx-caution')).toHaveCount(0);
  const past = await form.evaluate((el) => [...el.querySelectorAll('input, select, textarea, button')]
    .filter((f) => f.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map((f) => f.id || f.placeholder || f.textContent));
  expect(past).toEqual([]);
  // Leaving the question asks for it and for the course above it, and for nothing further down.
  // (A first load moves no focus to #main, so there is no entry focus to wait for here.)
  await page.locator(FORM).focus();
  await page.locator(FORM).blur();
  await expect(form.locator('.vmx-caution')).toHaveCount(2);
});

// A text box a finger dragged by its corner grew out of its card and off the screen (Palm's phone, 24 Dec 2026):
// a browser lets a bare one be dragged both ways. Down is enough, on every page.
test('a text box is dragged longer, never wider than its card', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  for (const path of ['/app/contribute', '/app/feedback']) {
    await open(page, context, path, { size: { width: 480, height: 900 }, origin });
    const box = page.locator('#main textarea').first();
    await box.scrollIntoViewIfNeeded();
    const ways = await page.locator('#main textarea').evaluateAll((all) => all.map((el) => getComputedStyle(el).resize));
    expect(ways.filter((way) => way !== 'vertical' && way !== 'none'), path).toEqual([]);
    const card = page.locator('.vmx-config-panel').first();
    const [b, c] = [await box.boundingBox(), await card.boundingBox()];
    await page.mouse.move(b.x + b.width - 4, b.y + b.height - 4);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width + 160, b.y + b.height + 60, { steps: 6 });
    await page.mouse.up();
    const after = await box.boundingBox();
    expect(Math.round(after.x + after.width), path).toBeLessThanOrEqual(Math.round(c.x + c.width));
  }
  // A page made later, with a text box nobody styled.
  expect(await page.evaluate(() => { const el = document.body.appendChild(document.createElement('textarea')); const way = getComputedStyle(el).resize; el.remove(); return way; })).toBe('vertical');
});

test('the question form: a tap on send leads to what is missing, and an unsent question is there after a reload', async ({ page, context, baseURL }) => {
  await open(page, context, '/app/contribute', { size: { width: 480, height: 900 }, origin: new URL(baseURL).origin });
  await page.locator(FORM).fill('สุนัขเพศผู้ 7 ปี เป็นลมตอนออกกำลังกาย วินิจฉัยเบื้องต้นว่าอะไร');
  const send = page.getByRole('button', { name: 'ส่งคำถามให้ทีมตรวจ' });
  await expect(page.locator('.vmx-contrib-left')).toContainText('เหลืออีก 5 ช่อง');
  await send.click();
  await expect(page.locator('#vmx-contribute-subject')).toBeFocused();
  await expect(page.locator('.vmx-contrib-miss')).toHaveCount(5);
  // The next one down, once the first has its answer.
  await page.locator('#vmx-contribute-subject').selectOption('zoonoses');
  await send.click();
  await expect(page.getByLabel('ข้อความตัวเลือก A')).toBeFocused();
  // True or false has its two answers already.
  await page.getByRole('button', { name: 'ถูก-ผิด' }).click();
  await expect(page.locator('.vmx-contrib-left')).toContainText('เหลืออีก 3 ช่อง');
  await page.reload();
  await expect(page.locator(FORM)).toHaveValue(/^สุนัขเพศผู้ 7 ปี/);
  await expect(page.getByRole('button', { name: 'ถูก-ผิด' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('กู้คืนข้อที่พิมพ์ค้างไว้ให้แล้ว')).toBeVisible();
});

test('the question form: the right answer stays right through a change of kind, and is asked for again when it is taken out', async ({ page, context, baseURL }) => {
  await open(page, context, '/app/contribute', { size: { width: 480, height: 900 }, origin: new URL(baseURL).origin });
  const options = page.locator('[data-field="options"]');
  const kind = (name) => options.getByRole('button', { name, exact: true }).click();
  const right = options.locator('input[type="radio"]:checked');
  await options.getByRole('button', { name: 'เพิ่มตัวเลือก' }).click();
  for (const [letter, text] of [['A', 'หัวใจล้มเหลว'], ['B', 'กล้ามเนื้อหัวใจขยายใหญ่'], ['C', 'ลิ้นหัวใจรั่ว']]) await page.getByLabel(`ข้อความตัวเลือก ${letter}`).fill(text);
  await options.locator('.vmx-contrib-key').nth(1).click();
  await kind('ถูก-ผิด');
  await options.locator('.vmx-contrib-key').nth(1).click();
  await kind('ปรนัย');
  await expect(page.getByLabel('ข้อความตัวเลือก B')).toHaveValue('กล้ามเนื้อหัวใจขยายใหญ่');
  await expect(right).toHaveAccessibleName('ข้อ B คือคำตอบที่ถูก');
  await kind('ถูก-ผิด');
  await expect(right).toHaveAccessibleName('ข้อความนี้ผิด');
  await kind('ปรนัย');
  await options.getByRole('button', { name: 'ลบตัวเลือก B' }).click();
  await expect(options.getByLabel(/^ข้อความตัวเลือก/)).toHaveCount(2);
  await expect(right).toHaveCount(0);
});

test('the review page does not say there are no cards while it is still counting them', async ({ page, context, baseURL }) => {
  await context.addInitScript(() => {
    window.__early = false;
    new MutationObserver(() => {
      const text = document.body?.innerText || '';
      if (text.includes('กำลังนับใบที่ถึงรอบ') && text.includes('ยังไม่เป็นการ์ด')) window.__early = true;
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  // The year's question bank arrives after the page has drawn, as on a phone's network.
  await context.route('**/assets/*.js', async (route) => {
    const size = Number((await fetch(route.request().url(), { method: 'HEAD' })).headers.get('content-length') || 0);
    if (size > 400_000) await new Promise((done) => { setTimeout(done, 1500); });
    await route.continue().catch(() => {});
  });
  await open(page, context, '/app/review', { size: { width: 390, height: 664 }, origin: new URL(baseURL).origin });
  await expect(page.locator('.vmx-decide')).toContainText('จัดให้แล้ว', { timeout: 20_000 });
  expect(await page.evaluate(() => window.__early)).toBe(false);
});

// What a student reads while the account and the year's questions are on their way is the page they get: what
// comes fills a place that was there. A level in the bar moved its whole right side 48 px, the plan on Home
// pushed the courses down 21 px on a phone and 39 px on a computer, the count of the library 29 px.
const STILL = ['/', '/app/study', '/app/progress', '/app/library', '/app/leaderboard', '/app/groups', '/app/review-queue', '/app/mochi', '/app/connect', '/app/pinboard', '/#lab'];
for (const path of STILL) {
  test(`nothing on ${path} moves when the account and the questions arrive`, async ({ page, context, baseURL, isMobile }) => {
    await context.addInitScript(installObservers);
    for (const size of isMobile ? [{ width: 390, height: 664 }, { width: 480, height: 960 }] : [{ width: 1280, height: 800 }]) {
      await page.setViewportSize(size);
      const visit = await VISITS.vetmock.open(context, { origin: new URL(baseURL).origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW), state: 'loading' });
      await page.goto('about:blank');
      await page.goto(path, { waitUntil: 'commit' }); // the held pictures keep the load event back
      await expect(page.locator('.vmx-header')).toBeVisible();
      await expect(page.locator('#main h1, #main h2').first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(700); // the page's own first pictures and letters: not what this asks
      const from = await page.evaluate(() => performance.now());
      visit.arrive();
      await expect.poll(() => VISITS.vetmock.ready(page), { timeout: 20_000 }).toBe(true);
      await page.waitForTimeout(1200); // the questions land a moment after the account
      const moved = await page.evaluate((t0) => window.__vmxDefects.shifts.filter((s) => s.t > t0)
        .map((s) => `${s.sig} "${s.text}" from ${Math.round(s.prev.x)},${Math.round(s.prev.y)} ${Math.round(s.prev.w)}x${Math.round(s.prev.h)} to ${Math.round(s.curr.x)},${Math.round(s.curr.y)} ${Math.round(s.curr.w)}x${Math.round(s.curr.h)}`), from);
      expect(moved, `${path} at ${size.width}`).toEqual([]);
      await context.unrouteAll({ behavior: 'ignoreErrors' });
    }
  });
}

// Between 601 and 1199 px (an iPad, on its side or upright) the search button stood first in the row, and the level, the run and
// the saved questions, each a moment after the page, pushed it 48 px at a time on every page.
test('on an iPad the search button stays where it first stood', async ({ page, context, baseURL }) => {
  await context.addInitScript(() => {
    window.__at = [];
    const look = () => {
      const b = document.querySelector('.vmx-header .vmx-cmdk-btn');
      const x = b && Math.round(b.getBoundingClientRect().x);
      if (x && window.__at.at(-1) !== x) window.__at.push(x);
      requestAnimationFrame(look);
    };
    look();
  });
  for (const size of [{ width: 1133, height: 687 }, { width: 744, height: 1133 }]) {
    await open(page, context, '/app/study', { size, origin: new URL(baseURL).origin });
    await expect(page.locator('.vmx-header .vmx-xp-chip')).toBeVisible();
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.__at), `${size.width} wide`).toHaveLength(1);
  }
});

// "ติ๊กว่าอ่านแล้วทั้งวิชา" on the reading list was the browser's own grey button with a bevel: its rule gave it a
// height and a colour and left the rest.
test('no page shows a button in the browser\'s own clothes', async ({ page, context, baseURL }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 664 });
  await VISITS.vetmock.open(context, { origin: new URL(baseURL).origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW) });
  const bare = [];
  const paths = [...new Set(ROUTES.map(([, path]) => path))].filter((path) => path.startsWith('/'));
  expect(paths.length).toBeGreaterThan(25);
  for (const path of paths) {
    await page.goto('about:blank');
    await page.goto(path);
    await expect.poll(() => VISITS.vetmock.ready(page), { timeout: 20_000 }).toBe(true);
    await page.evaluate(() => document.querySelectorAll('main details').forEach((d) => { d.open = true; }));
    bare.push(...await page.evaluate((at) => [...document.querySelectorAll('button')]
      .filter((b) => b.checkVisibility() && getComputedStyle(b).borderTopStyle === 'outset')
      .map((b) => `${at}: ${b.className || b.parentElement.className} "${b.textContent.trim().slice(0, 40)}"`), path));
  }
  expect([...new Set(bare)]).toEqual([]);
});

// The strip that said so stood above the bar: the whole page went down 43 px when the signal dropped, and up again.
test('losing the signal moves nothing: a note over the page says it, and a mark in the bar keeps it', async ({ page, context, baseURL }) => {
  await context.addInitScript(installObservers);
  await open(page, context, '/app/progress', { size: { width: 390, height: 664 }, origin: new URL(baseURL).origin });
  await page.waitForTimeout(1500);
  const moved = () => page.evaluate(() => window.__vmxDefects.shifts.splice(0).filter((s) => !s.sig.includes('vmx-net-note'))
    .map((s) => `${s.sig} "${s.text}" by ${s.move}`));
  await moved();
  await context.setOffline(true);
  const note = page.locator('.vmx-net-note');
  await expect(note).toContainText('ออฟไลน์');
  const mark = page.getByRole('button', { name: 'ออฟไลน์อยู่ ดูรายละเอียด' });
  await expect(mark).toBeVisible();
  await expect(note).toHaveCount(0, { timeout: 12_000 });
  await mark.click();
  await expect(note).toContainText('ออฟไลน์');
  expect(await moved()).toEqual([]);
  await context.setOffline(false);
  await expect(mark).toHaveCount(0, { timeout: 15_000 });
  await expect(note).toContainText('กลับมาออนไลน์แล้ว');
  expect(await moved()).toEqual([]);
});

// Results, answers and the exam's settings have no header bar, so the mark in it was not there to bring the note back.
test('a page without the header bar keeps the mark too while the signal is gone', async ({ page, context, baseURL }) => {
  await context.addInitScript((now) => {
    if (sessionStorage.getItem('net-mark')) return;
    sessionStorage.setItem('net-mark', '1');
    const uid = '44444444-4444-4444-8444-444444444444';
    localStorage.setItem(`vmx-inflight-exam:user:${uid}`, JSON.stringify({
      ownerId: uid, sessionId: '6f0a1c7e-58a4-4d0b-9a55-0f2a7d3c1b92', currentIdx: 0, useTimer: false, mode: 'quick', selectedYear: 5, selectedPhase: '2-final',
      questions: [{ id: 990011, subject: 'zoonoses', topic: 'Rabies', type: 'mcq', q: 'Which animal?', options: ['Dog', 'Cat'], answer: 0 }],
      answers: { 990011: 1 }, savedAt: now, submitted: true, localSaved: false, detailsSaved: false,
    }));
  }, Date.parse(PINNED_NOW));
  await open(page, context, '/app', { size: { width: 390, height: 664 }, origin: new URL(baseURL).origin });
  await page.getByRole('button', { name: /กู้ผลชุดที่ยังบันทึกไม่สำเร็จ/ }).click();
  await expect(page.getByRole('button', { name: /ดูเฉลย/ }).first()).toBeVisible();
  await expect(page.locator('.vmx-header')).toHaveCount(0);
  await context.setOffline(true);
  const note = page.locator('.vmx-net-note');
  await expect(note).toContainText('ออฟไลน์');
  await expect(note).toHaveCount(0, { timeout: 12_000 });
  const mark = page.getByRole('button', { name: 'ออฟไลน์อยู่ ดูรายละเอียด' });
  await mark.click();
  await expect(note).toContainText('ออฟไลน์');
  await expect(mark).toHaveCount(0);
  await context.setOffline(false);
  await expect(note).toContainText('กลับมาออนไลน์แล้ว');
  await expect(mark).toHaveCount(0);
});

test('a signed-in student is never offered "เข้าสู่ระบบ" while the account is read', async ({ page, context, baseURL }) => {
  await context.addInitScript(() => {
    window.__offered = false;
    new MutationObserver(() => { if (document.querySelector('.vmx-login-btn')) window.__offered = true; }).observe(document, { subtree: true, childList: true });
  });
  // A page behind no wall draws its bar before the account is known.
  await open(page, context, '/app/privacy', { size: { width: 1280, height: 800 }, origin: new URL(baseURL).origin });
  await expect(page.locator('.vmx-header button.vmx-usermenu-trigger')).toBeVisible();
  expect(await page.evaluate(() => window.__offered)).toBe(false);
});

// "เปิดไฟล์ต้นฉบับ" on Android opened a tab that stayed wholly grey until the last byte was in, 15 s for a
// 16 MB deck (phone picture, 25 Dec 2026): Chrome's own viewer there shows nothing before that. The card
// reads the file itself, says how far it is, and hands it over. Other devices keep the tab (library.spec.js).
test.describe('a shelf PDF on Android', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' });
  const FILE = Buffer.alloc(600 * 1024, 'a deck ');
  const TITLE = 'Android test deck';

  async function shelf(page, context, baseURL) {
    const state = { release: null, asked: 0 };
    const held = new Promise((resolve) => { state.release = resolve; });
    // A phone's Chrome: a finger, and a share sheet that takes files.
    await page.addInitScript(() => {
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q));
      Object.defineProperty(navigator, 'canShare', { value: () => true });
      Object.defineProperty(navigator, 'share', { value: async ({ files }) => { window.__shared = [files[0].name, files[0].size]; } });
    });
    const origin = new URL(baseURL).origin;
    await open(page, context, '/app', { size: { width: 390, height: 664 }, origin });
    await context.route(/\/rest\/v1\/library_docs/, (route) => route.fulfill({
      headers: { 'content-range': '0-0/1', 'access-control-allow-origin': '*' },
      json: [{ id: 'android-deck', slug: 'android-deck', title: TITLE, kind: 'slide', status: 'restricted', storage_provider: 'r2', mime: 'application/pdf',
        byte_size: FILE.length, page_count: 12, sha256_16: createHash('sha256').update(FILE).digest('hex').slice(0, 16), subject: 'one-health', year: 5, semester: 1 }],
    }));
    await context.route('**/api/library-file?slug=*', (route) => route.fulfill({ json: { url: '/__android-deck.pdf' } }));
    await context.route('**/__android-deck.pdf', async (route) => {
      state.asked += 1;
      await held;
      await route.fulfill({ body: FILE, contentType: 'application/pdf' }).catch(() => {});
    });
    await page.goto(`/app/library?q=${encodeURIComponent(TITLE)}`);
    const card = page.locator('.vmx-lib-card').filter({ has: page.getByRole('heading', { name: TITLE, exact: true }) });
    await expect(card.getByRole('button', { name: 'เปิดอ่าน', exact: true })).toBeVisible({ timeout: 15_000 });
    return { state, card, stop: card.getByRole('button', { name: `ยกเลิกการดาวน์โหลด ${TITLE}` }), save: card.getByRole('button', { name: 'ดาวน์โหลด', exact: true }) };
  }

  test('is read in the card, never in a grey tab, then shared or saved', async ({ page, context, baseURL }) => {
    const { state, card, stop, save } = await shelf(page, context, baseURL);
    await expect(card.getByRole('button', { name: 'เปิดไฟล์ต้นฉบับ' })).toHaveCount(0);
    await save.click();
    // Said at once, with a way to stop, while the first byte is still on its way.
    await expect(stop).toHaveText('0%');
    state.release();
    const share = card.getByRole('button', { name: 'แชร์ไฟล์', exact: true });
    await expect(share).toBeVisible({ timeout: 15_000 });
    await expect(card.getByRole('status')).toHaveText('ไฟล์พร้อมแล้ว');
    expect(context.pages(), 'no tab was opened').toHaveLength(1);
    // A tap in the first 400 ms belongs to the button that stood there before.
    await expect(async () => {
      await share.click();
      expect(await page.evaluate(() => window.__shared)).toEqual([`${TITLE}.pdf`, FILE.length]);
    }).toPass({ timeout: 10_000 });
    const download = page.waitForEvent('download');
    await card.getByRole('button', { name: 'บันทึกไฟล์', exact: true }).click();
    expect((await download).suggestedFilename()).toBe(`${TITLE}.pdf`);
    expect(state.asked, 'one read of the file for both').toBe(1);
  });

  test('gives the button back when the read is stopped', async ({ page, context, baseURL }) => {
    const { state, stop, save } = await shelf(page, context, baseURL);
    await save.click();
    // The second half of a double tap does not count, so this waits it out.
    await expect(async () => {
      if (await stop.count()) await stop.click({ timeout: 1_000 });
      await expect(stop).toHaveCount(0, { timeout: 300 });
    }).toPass({ timeout: 10_000 });
    await expect(save).toBeVisible();
    state.release();
  });
});

test.describe('the shelf shows the pages it names (docs/PAGE-LAYERS.md)', () => {
  const BASE = 'https://slides.vetmock.com/e/00000000000000000000000000000000';
  const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#7ba87b"/></svg>';
  const deck = (sha, title) => ({ id: sha, slug: `deck-${sha}`, title, kind: 'slide', status: 'restricted', storage_provider: 'r2', mime: 'application/pdf',
    byte_size: 4_000_000, page_count: 40, sha256_16: sha, subject: 'one-health', year: 5, semester: 1 });
  const WITH = deck('aaaaaaaa00000001', 'Leptospirosis with pages'); const WITHOUT = deck('bbbbbbbb00000001', 'Leptospirosis without pages');

  async function shelf(page, context, baseURL, { picture = 200 } = {}) {
    const asked = [];
    await open(page, context, '/app', { size: { width: 390, height: 664 }, origin: new URL(baseURL).origin });
    await context.route(/\/rest\/v1\/library_docs/, (route) => route.fulfill({ headers: { 'content-range': '0-1/2', 'access-control-allow-origin': '*' }, json: [WITH, WITHOUT] }));
    await context.route(/\/rest\/v1\/rpc\/library_search/, (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' },
      json: [WITH, WITHOUT].map((d) => ({ slug: d.slug, page: 7, hits: 2, snippet: 'the renal carrier state' })) }));
    await context.route('**/api/evidence-pass**', (route) => route.fulfill({ json: { base: BASE, ...(route.request().url().includes('pages=all') ? { pages: 'aaaaaaaa' } : {}) } }));
    await context.route(`${BASE}/**`, (route) => { asked.push(route.request().url().slice(BASE.length)); return route.fulfill({ status: picture, contentType: 'image/svg+xml', body: picture === 200 ? PICTURE : '' }); });
    return asked;
  }
  const cardOf = (page, title) => page.locator('.vmx-lib-card').filter({ has: page.getByRole('heading', { name: title, exact: true }) });

  for (const [what, q, file] of [['a card its first page', 'Leptospirosis', /^t001$/], ['a hit the page the words are on', 'carrier', /^[pt]007$/]]) {
    test(what, async ({ page, context, baseURL }) => {
      const asked = await shelf(page, context, baseURL);
      await page.goto(`/app/library?q=${q}`);
      const picture = cardOf(page, WITH.title).first().locator('.vmx-page-pic');
      await expect(picture).toBeVisible();
      await picture.scrollIntoViewIfNeeded();
      await expect(picture).toHaveClass(/is-ready/);
      await expect(picture.locator('img')).toHaveCSS('opacity', '1');
      await expect(cardOf(page, WITHOUT.title).first()).toBeVisible();
      await expect(cardOf(page, WITHOUT.title).locator('.vmx-page-pic'), 'a document without its pages keeps its card').toHaveCount(0);
      expect(asked.map((a) => a.slice(18, -5)), 'the small one on a card; a hit is read, so a sharp screen takes the reader\'s own').toContainEqual(expect.stringMatching(file));
      expect(asked.filter((a) => !a.startsWith('/aaaaaaaa')), 'nothing is asked for that is not there').toEqual([]);
    });
  }

  test('and a picture that does not arrive leaves no empty frame', async ({ page, context, baseURL }) => {
    const asked = await shelf(page, context, baseURL, { picture: 404 });
    await page.goto('/app/library?q=Leptospirosis');
    await cardOf(page, WITH.title).first().scrollIntoViewIfNeeded();
    await expect.poll(() => asked.length).toBeGreaterThan(0);
    await expect(page.locator('.vmx-page-pic')).toHaveCount(0);
  });
});

// The modelled student has answers and files in every course. With twelve answers and an empty shelf nobody saw these.
test('counts, course codes and ways on a page are written for a student', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin, size = { width: 480, height: 960 };
  const words = () => page.locator('main').innerText();
  for (const [path, seen] of [['/app/library', /\d,\d{3} ไฟล์/], ['/app/progress', /\/\d,\d{3} ข้อ/]]) {
    await open(page, context, path, { size, origin });
    await expect.poll(words, { message: path, timeout: 20_000 }).toMatch(seen);
    expect((await words()).match(/(?<![\d,.])\d{4,}(?= (?:ข้อ|ไฟล์|ใบ|รายการ))|TBD\S*/g), path).toBeNull();
  }
  // The start of a review: one way on. The way back is in the bar.
  await open(page, context, '/app/review', { size, origin });
  await expect(page.getByRole('button', { name: 'เริ่มทบทวน', exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('main').getByRole('button', { name: 'กลับ', exact: true })).toHaveCount(0);
  // The second tab of a course: six cards of one kind, one edge. Two of them wore the course's own colour, a blue.
  await page.goto('/app/study');
  await page.locator('.vmx-subject-card[data-subject="aquatic-clinic"]').click();
  await page.getByRole('tab', { name: 'สื่อเรียนและโหมดสอบ' }).click();
  const cards = page.locator('.vmx-mode-card');
  await expect(cards.filter({ hasText: /เอกสารจริง \d+ ไฟล์/ })).toBeVisible();
  expect(new Set(await cards.evaluateAll((all) => all.map((el) => getComputedStyle(el).borderTopColor))).size).toBe(1);
});

// Term, year and kind were three rows of chips, each drawn only once the documents had said what it holds.
test("the library's filters stand in one row from the first paint, and a choice in the address says its name", async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin, row = page.locator('.vmx-lib-picks');
  for (const width of [320, 480, 1133]) {
    await open(page, context, '/app/library?kind=slide', { size: { width, height: 800 }, origin });
    await expect(row.getByRole('combobox', { name: 'ชนิดเอกสาร' })).toHaveValue('slide');
    await expect(row.getByRole('combobox', { name: 'ปีการศึกษา' })).toBeEnabled({ timeout: 20_000 });
    const boxes = await row.getByRole('combobox').evaluateAll((all) => all.map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.top), r.height >= 44, r.right <= innerWidth]; }));
    expect(boxes, `${width} px`).toEqual(Array(3).fill([boxes[0][0], true, true]));
  }
  await row.getByRole('combobox', { name: 'เทอม' }).selectOption({ label: 'ภาคปลาย' });
  await expect(page).toHaveURL(/semester=2/);
  await expect(page.locator('.vmx-lib-subject-meta').first()).toContainText('ภาคปลาย');
});

// On an iPad on its side the goals open beside the courses: the row of cards next to them grew with them, by up to 449 px.
test('opening the goals on Home leaves the course cards as tall as they were', async ({ page, context, baseURL }) => {
  const cards = page.locator('.vmx-subject-grid > .vmx-subject-card');
  const heights = () => cards.evaluateAll((all) => all.map((el) => el.offsetHeight));
  for (const size of [{ width: 1133, height: 687 }, { width: 1600, height: 900 }]) {
    await open(page, context, '/app', { size, origin: new URL(baseURL).origin });
    await expect.poll(() => cards.count()).toBeGreaterThan(8);
    const before = Math.max(...await heights());
    await page.locator('.vmx-home-extras > summary').click();
    await expect(page.locator('.vmx-home-extras')).toHaveAttribute('open', '');
    await expect(page.getByText('ภารกิจประจำวัน')).toBeVisible();
    expect(Math.max(...await heights()) - before, `${size.width} px`).toBeLessThan(90);
  }
});

// The way in ran the whole width of the card, over the drawing: the fish lost its lower half.
test("a course's review card keeps its drawing free of the button", async ({ page, context, baseURL }) => {
  for (const width of [390, 480]) {
    await open(page, context, '/app/study', { size: { width, height: 900 }, origin: new URL(baseURL).origin });
    await page.locator('.vmx-subject-card[data-subject="aquatic-clinic"]').click();
    const button = page.locator('.vmx-panic-cta');
    await expect(button).toBeVisible();
    const [right, card] = await button.evaluate((el) => { const box = el.closest('button').getBoundingClientRect(); return [el.getBoundingClientRect().right - box.left, box.width]; });
    expect(right / card, `${width} px`).toBeLessThan(0.6);
  }
});

// Two measures of 820 and 845 px moved the heading 13 px sideways from page to page on an iPad on its side, and the
// library and the pictures had headings of a size of their own.
for (const size of [{ width: 480, height: 900 }, { width: 1133, height: 687 }]) {
  test(`every page begins at the same edge with a heading of the same size, ${size.width} px`, async ({ page, context, baseURL }) => {
    const seen = {};
    for (const path of ['/app/progress', '/app/groups', '/app/review', '/app/schedule', '/app/library', '/app/tissues', '/app/faculty']) {
      await open(page, context, path, { size, origin: new URL(baseURL).origin });
      seen[path] = await page.locator('h1').first().evaluate((el) => `${Math.round(el.getBoundingClientRect().left)} px, ${getComputedStyle(el).fontSize}`);
    }
    expect(seen, `${size.width} px`).toEqual(Object.fromEntries(Object.keys(seen).map((path) => [path, seen['/app/progress']])));
  });
}

// Sixteen courses and seventeen groups of tissue were words only, in three or four rows over the faces and the pictures.
test('the rows of courses and of tissues carry pictures, in one row under a finger', async ({ page, context, baseURL }) => {
  for (const [path, row] of [['/app/faculty', '.vmx-fac-chips'], ['/app/tissues', '.vmx-tis-groups']]) {
    await open(page, context, path, { size: { width: 1133, height: 687 }, origin: new URL(baseURL).origin });
    const buttons = page.locator(row).first().getByRole('button');
    await expect.poll(() => buttons.count()).toBeGreaterThan(10);
    const { rows, plain, low, touch } = await buttons.evaluateAll((all) => ({
      rows: new Set(all.map((el) => el.offsetTop)).size, plain: all.filter((el) => !el.querySelector('img, .vmx-course-mark')).length,
      low: Math.min(...all.map((el) => el.offsetHeight)), touch: matchMedia('(pointer: coarse)').matches,
    }));
    expect({ path, plain, low: low >= 44, oneRow: rows === 1 }).toEqual({ path, plain: 1, low: true, oneRow: touch });
  }
});

// The panel that says the account could not be read was 105 px taller than the one that said it was being read, and
// what stood under it jumped as a thumb was on its way there.
test('a page that cannot be read keeps what stands under its panel where it was', async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 480, height: 900 });
  await VISITS.vetmock.open(context, { origin: new URL(baseURL).origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW), state: 'failed' });
  await context.addInitScript(() => {
    window.__tops = {};
    const look = () => {
      const under = document.querySelector('.vmx-prog-drills');
      const panel = document.querySelector('.vmx-state-panel');
      if (under && panel) window.__tops[/--(\w+)/.exec(panel.className)?.[1]] = under.offsetTop; // the panel itself is still coming in
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goto('/app/progress');
  await expect(page.locator('.vmx-state-panel--error')).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => Object.keys(window.__tops).sort().join())).toBe('error,loading');
  const { error, loading } = await page.evaluate(() => window.__tops);
  const gap = await page.evaluate(() => document.querySelector('.vmx-prog-drills').getBoundingClientRect().top - document.querySelector('.vmx-state-panel').getBoundingClientRect().bottom);
  expect(gap, 'the card stands clear of the panel').toBeGreaterThanOrEqual(12);
  expect(Math.abs(error - loading), `${loading} px while reading, ${error} px once it failed`).toBeLessThanOrEqual(1);
});

// The line that counts the documents went when none came, and the two doors under it moved up with the whole page.
test('the library keeps its doors where they are when the documents cannot be read', async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await VISITS.vetmock.open(context, { origin: new URL(baseURL).origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW), state: 'failed' });
  await context.addInitScript(() => {
    window.__tops = [];
    const look = () => {
      const doors = document.querySelector('.vmx-lib-doors');
      if (doors && window.__tops.at(-1) !== doors.offsetTop) window.__tops.push(doors.offsetTop);
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goto('/app/library');
  await expect(page.locator('main').getByRole('button', { name: 'ลองใหม่' }).first()).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => window.__tops)).toHaveLength(1);
});

// The questions and the web font come in after the page. With a number on the button that waited for them, the row of
// two broke in two and closed again, and everything under it moved by 54 px as a thumb was on its way there.
test('the two buttons of the progress page stand still when the questions and the font come in', async ({ browser, baseURL }) => {
  for (const width of [390, 480, 1133]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: 'block' });
    let come;
    const wait = new Promise((done) => { come = done; });
    await VISITS.vetmock.open(context, { origin: new URL(baseURL).origin, as: 'student', look: 'plain', now: Date.parse(PINNED_NOW) });
    await context.route(/\/assets\/(?:questions-|data-q-|bank-outline-)[^/]+\.js$|\.woff2$/, async (route) => { await wait; await route.fallback(); });
    const page = await context.newPage();
    await page.goto(new URL('/app/progress', baseURL).href, { waitUntil: 'domcontentloaded' });
    const buttons = page.locator('.vmx-prog-go .vmx-btn');
    await expect(buttons).toHaveCount(2);
    const weak = page.getByRole('button', { name: /^ทำข้อที่อ่อน/ });
    await expect(weak).toBeDisabled();
    const where = () => page.locator('.vmx-prog-go').evaluate((row) => [row.offsetHeight, ...[...row.children].map((b) => [b.offsetLeft - row.offsetLeft, b.offsetTop - row.offsetTop, b.offsetWidth, b.offsetHeight].join())]);
    const before = await where();
    come();
    await expect(weak).toBeEnabled({ timeout: 30_000 });
    await page.evaluate(() => Promise.all([document.fonts.load('600 14px Sarabun', 'Aก'), document.fonts.ready]));
    expect(await where(), `${width} px`).toEqual(before);
    expect(await buttons.evaluateAll((all) => all.every((b) => b.scrollWidth <= b.clientWidth)), `whole words at ${width} px`).toBe(true);
    await context.close();
  }
});
