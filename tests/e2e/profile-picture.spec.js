import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixtures.js';
import { connectedOnly } from './lib/connected.js';

// A student puts their own picture on the profile, against the connected
// bundle. The session is planted as data (as student-profile.spec.js does), the
// database is answered here, and /api/profile-picture is a stand-in store that
// keeps what was sent; nothing real is called.
//
//   1. A tap on the picture opens the sheet. A picture is chosen, moved and zoomed behind the round frame, and
//      what is inside the frame is sent (a square, 512 px at most). It stands on the card and in the top right
//      corner at once, and the line under the picture says what became of it.
//   2. Every refusal is said: before sending in the sheet, after sending under the picture, and the picture
//      before is back. Lost on a weak signal, the same picture is sent again with one tap.
//   3. A ready-made picture takes its place when the student says so.
//   4. The device keeps the picture: the next visit has it in the first frame, with the network standing still;
//      signed out, it is gone.
//   5. A picture hidden after reports: its owner is told on the card.
connectedOnly();
test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });
// For the design pictures only: PROFILE_PICTURE_VIEW=390x664:dark and so on.
const VIEW = /^(\d+)x(\d+):(light|dark)$/.exec(process.env.PROFILE_PICTURE_VIEW || '');
if (VIEW) test.use({ viewport: { width: Number(VIEW[1]), height: Number(VIEW[2]) }, colorScheme: VIEW[3] });

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/profile-picture');
const fixture = (name) => fs.readFileSync(path.join(FIXTURES, name));
const SHOTS = process.env.VMX_SHOT_DIR ? path.resolve(process.env.VMX_SHOT_DIR) : '';

const HOST = 'mpovsdzdggvksmeehqfj.supabase.co';
const TOKEN_KEY = 'sb-mpovsdzdggvksmeehqfj-auth-token';
const ME = '33333333-3333-4333-8333-333333333333';
const encoded = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const user = {
  id: ME, email: '6600000031@student.chula.ac.th', aud: 'authenticated', role: 'authenticated',
  identities: [{ provider: 'google', identity_data: { email: '6600000031@student.chula.ac.th', email_verified: true, custom_claims: { hd: 'student.chula.ac.th' } } }],
  app_metadata: { provider: 'google', providers: ['google'] },
  user_metadata: { full_name: 'Modeled Student', identity_intro_done: true },
  created_at: '2026-01-01T00:00:00Z', email_confirmed_at: '2026-01-01T00:00:00Z',
};
const session = {
  access_token: `${encoded({ alg: 'none', typ: 'JWT' })}.${encoded({ sub: ME, aud: 'authenticated', role: 'authenticated', exp: 4102444800 })}.modeled-only`,
  refresh_token: 'modeled-only-not-a-real-session', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user,
};

// `id` names the picture without saying where it is kept: a device that holds this one does not fetch it again.
const OWN = { url: '/api/library-blob?t=modeled&s=modeled', state: 'shown', id: 'modeled-picture1' };

async function modeled(page, context, { own = null, answer = null } = {}) {
  const state = { own, sent: [], deleted: 0, db: 0, asked: 0, answer, hold: null };
  await context.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('**://*.supabase.co/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname !== HOST) return route.abort();
    state.db++;
    const one = /pgrst\.object/.test(request.headers().accept || '');
    if (url.pathname === '/rest/v1/rpc/chula_access_state') return route.fulfill({ json: { enforce: true, signed_in: true, member: true, uid: ME } });
    if (url.pathname === '/auth/v1/user') return route.fulfill({ json: user });
    if (url.pathname === '/rest/v1/profiles') {
      const profile = { id: ME, username: 'Mochi_Fan', avatar_emoji: '🐱', created_at: '2026-01-01T00:00:00Z' };
      return route.fulfill({ json: one ? profile : [profile] });
    }
    return route.abort();
  });
  // The stand-in store: a picture is served back as a real WebP.
  await page.route('**/api/library-blob?**', (route) => route.fulfill({ body: fixture('valid.webp'), contentType: 'image/webp' }));
  await page.route('**/api/profile-picture**', async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === 'GET') {
      state.asked++;
      if (state.hold) await state.hold;
      return route.fulfill({ json: { pictures: state.own ? { [ME]: state.own } : {}, ready: true } });
    }
    if (method === 'DELETE') {
      state.deleted++;
      state.own = null;
      return route.fulfill({ json: { ok: true, removed: true } });
    }
    state.sent.push({ body: request.postData() || '', type: request.headers()['content-type'], auth: request.headers().authorization || '' });
    if (state.answer) return route.fulfill({ status: state.answer.status, json: { error: state.answer.error } });
    if (state.hold) await state.hold;
    state.own = { ...OWN, id: 'modeled-second-1' };
    return route.fulfill({ json: { url: state.own.url, state: 'shown', id: state.own.id } });
  });
  await page.addInitScript(({ planted, key }) => {
    if (window !== window.top) return;
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    if (!sessionStorage.getItem('vmx-test-planted')) {
      localStorage.setItem(key, JSON.stringify(planted));
      sessionStorage.setItem('vmx-test-planted', '1');
    }
  }, { planted: session, key: TOKEN_KEY });
  return state;
}

async function openHub(page, state) {
  await page.goto('/');
  await expect(page.locator('#main, .vmx-gate').first()).toBeVisible();
  await expect.poll(() => state.db, { message: 'the bundle asks the database', timeout: 10_000 }).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'โปรไฟล์', exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator('.vmx-hero h1')).toHaveText('โปรไฟล์');
  await expect(page.getByTestId('hub-photo')).toBeVisible();
}

const sheet = (page) => page.getByRole('dialog');
const input = (page) => sheet(page).getByTestId('profile-photo-input');
const note = (page) => page.getByTestId('profile-photo-note').getByRole('status');
const card = (page) => page.locator('.vmx-hub-id').getByTestId('profile-photo');
const corner = (page) => page.locator('.vmx-usermenu-trigger').getByTestId('header-photo');

async function openSheet(page) {
  await page.getByTestId('hub-photo').click();
  await expect(sheet(page).getByRole('heading', { name: 'รูปโปรไฟล์' })).toBeVisible();
}
const pick = (page, name, mimeType = 'image/png') => input(page).setInputFiles({ name, mimeType, buffer: fixture(name) });

/** Width, height and the colour in the middle of what was sent. */
async function readSent(page, body) {
  expect(body.startsWith('b64:')).toBe(true);
  expect([...Buffer.from(body.slice(4), 'base64').subarray(0, 3)], 'a JPEG').toEqual([0xff, 0xd8, 0xff]);
  return page.evaluate(async (b64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob());
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [bitmap.width, bitmap.height];
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    return { size: [bitmap.width, bitmap.height], middle: [...ctx.getImageData(bitmap.width / 2, bitmap.height / 2, 1, 1).data].slice(0, 3) };
  }, body.slice(4));
}

async function shot(page, name) {
  if (!SHOTS) return;
  const viewport = page.viewportSize();
  const scheme = await page.evaluate(() => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.locator('.vmx-hub-id').screenshot({ path: path.join(SHOTS, `${name}-${viewport.width}-${scheme}.png`), animations: 'disabled' });
}

test('a chosen picture is framed, sent as a square and confirmed under the picture', async ({ page, context }) => {
  const state = await modeled(page, context);
  await openHub(page, state);
  await expect(card(page)).toHaveCount(0);
  await shot(page, '1-ready-made');

  await openSheet(page);
  await pick(page, 'valid.jpg', 'image/jpeg');
  await expect(page.getByTestId('photo-frame')).toBeVisible();
  // While it is on its way it already stands on the card and in the corner.
  let answer;
  state.hold = new Promise((resolve) => { answer = resolve; });
  await sheet(page).getByRole('button', { name: 'ใช้รูปนี้' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(card(page)).toBeVisible();
  await expect(corner(page)).toBeVisible();
  await expect(note(page)).toHaveText('กำลังอัปโหลดรูป');
  answer();
  await expect(note(page)).toHaveText('ใช้รูปนี้แล้ว เพื่อนในจุฬาที่เข้าสู่ระบบเห็นรูปนี้');
  await expect(card(page)).toBeVisible();
  await shot(page, '2-uploaded');

  expect(state.sent).toHaveLength(1);
  expect(state.sent[0].type).toBe('application/vmx-b64');
  expect(state.sent[0].auth).toMatch(/^Bearer /);
  // The 640 x 480 fixture: the square in the middle of it, not blown up.
  expect((await readSent(page, state.sent[0].body)).size).toEqual([480, 480]);
});

test('what stands inside the frame is what is sent', async ({ page, context }) => {
  const state = await modeled(page, context);
  await openHub(page, state);
  await openSheet(page);
  // Red on the left third, green in the middle, blue on the right: 900 x 300.
  const strip = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 900, height: 300 });
    const ctx = canvas.getContext('2d');
    ['#c80000', '#00c800', '#0000c8'].forEach((colour, i) => { ctx.fillStyle = colour; ctx.fillRect(i * 300, 0, 300, 300); });
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await input(page).setInputFiles({ name: 'strip.png', mimeType: 'image/png', buffer: Buffer.from(strip, 'base64') });
  const frame = page.getByTestId('photo-frame');
  await expect(frame).toBeVisible();
  await page.waitForFunction(() => document.querySelector('.vmx-photo-sheet').getAnimations({ subtree: true }).length === 0);
  const box = await frame.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Far past the edge: let go, it comes back to where the picture ends.
  await page.mouse.move(x + box.width * 1.8, y + 90, { steps: 8 });
  await page.mouse.up();
  await sheet(page).getByRole('slider', { name: 'ขยายรูป' }).fill('1.5');
  await sheet(page).getByRole('button', { name: 'ใช้รูปนี้' }).click();
  await expect(note(page)).toHaveText('ใช้รูปนี้แล้ว เพื่อนในจุฬาที่เข้าสู่ระบบเห็นรูปนี้');
  const { size, middle } = await readSent(page, state.sent[0].body);
  expect(size[0]).toBe(size[1]);
  expect(middle[0], 'the red part, which was dragged into the frame').toBeGreaterThan(150);
  expect(middle[1]).toBeLessThan(60);
});

for (const [answer, words] of [
  [{ status: 415, error: 'not_picture' }, 'ไฟล์นี้ไม่ใช่รูป ใช้ได้เฉพาะ JPEG, PNG หรือ WebP'],
  [{ status: 413, error: 'too_large' }, 'รูปนี้ใหญ่เกิน 2 MB เลือกรูปที่เล็กกว่านี้'],
  [{ status: 403, error: 'refused' }, 'ใช้รูปใหม่ไม่ได้ในตอนนี้ เพราะผู้ดูแล VetMock ซ่อนรูปของบัญชีนี้ไว้'],
]) {
  test(`a refused upload (${answer.error}) is said under the picture`, async ({ page, context }) => {
    const state = await modeled(page, context, { answer });
    await openHub(page, state);
    await openSheet(page);
    await pick(page, 'valid.png');
    await sheet(page).getByRole('button', { name: 'ใช้รูปนี้' }).click();
    await expect(note(page)).toHaveText(words);
    await expect(card(page)).toHaveCount(0);
    await expect(corner(page)).toHaveCount(0);
    if (answer.error === 'not_picture') await shot(page, '3-not-a-picture');
  });
}

test('a file the browser cannot read as a picture is refused before anything is sent', async ({ page, context }) => {
  const state = await modeled(page, context);
  await openHub(page, state);
  await openSheet(page);
  await pick(page, 'not-a-picture.jpg', 'image/jpeg');
  await expect(sheet(page).getByRole('alert')).toHaveText('ไฟล์นี้ไม่ใช่รูป ใช้ได้เฉพาะ JPEG, PNG หรือ WebP');
  expect(state.sent).toHaveLength(0);
});

test('offline, the upload says so, and the same picture is sent again with one tap', async ({ page, context }) => {
  const state = await modeled(page, context);
  await openHub(page, state);
  await openSheet(page);
  await pick(page, 'valid.png');
  await expect(page.getByTestId('photo-frame')).toBeVisible();
  await context.setOffline(true);
  await sheet(page).getByRole('button', { name: 'ใช้รูปนี้' }).click();
  await expect(note(page)).toHaveText('ออฟไลน์อยู่ ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง');
  await expect(card(page)).toHaveCount(0);
  await shot(page, '4-offline');
  expect(state.sent).toHaveLength(0);
  await context.setOffline(false);
  await page.getByTestId('profile-photo-note').getByRole('button', { name: 'ลองอีกครั้ง' }).click();
  await expect(note(page)).toHaveText('ใช้รูปนี้แล้ว เพื่อนในจุฬาที่เข้าสู่ระบบเห็นรูปนี้');
  await expect(card(page)).toBeVisible();
  expect(state.sent).toHaveLength(1);
});

test('a ready-made picture takes the place of the student\'s own only when they say so', async ({ page, context }) => {
  const state = await modeled(page, context, { own: OWN });
  await openHub(page, state);
  await expect(card(page)).toBeVisible();
  await openSheet(page);
  await sheet(page).getByRole('button', { name: 'ลบรูป', exact: true }).click();
  expect(state.deleted, 'the first tap only shows what would be there').toBe(0);
  await sheet(page).getByRole('button', { name: 'ลบรูปของฉัน แล้วใช้รูปนี้' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(note(page)).toHaveText('ลบรูปแล้ว กลับไปใช้รูปสำเร็จรูป');
  await expect(card(page)).toHaveCount(0);
  await expect(corner(page)).toHaveCount(0);
  await expect(page.getByTestId('hub-photo')).toContainText('🐱');
  expect(state.deleted).toBe(1);
  await shot(page, '5-removed');
});

// The ready-made pictures are one stop for the Tab key: leaving from the one in use, the keys went to the page under the sheet.
test('the Tab key goes round inside the sheet', async ({ page, context }) => {
  const state = await modeled(page, context);
  await openHub(page, state);
  await openSheet(page);
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press(key);
      expect(await sheet(page).evaluate((el) => el.contains(document.activeElement)), `${key} ${i + 1}`).toBe(true);
    }
  }
});

test('Back closes the sheet and stays on the profile', async ({ page, context }) => {
  const state = await modeled(page, context);
  await openHub(page, state);
  await openSheet(page);
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator('.vmx-hero h1')).toHaveText('โปรไฟล์');
  await expect(page.getByTestId('hub-photo')).toBeFocused();
});

// Palm, 24 Dec 2026: the picture popped in late on the profile, and the top right corner went on with the emoji.
test('the next visit has the picture in the corner with the network standing still', async ({ page, context }) => {
  const state = await modeled(page, context, { own: OWN });
  await page.goto('/');
  // The first visit on a device fetches it without the profile being opened.
  await expect(corner(page)).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vmx-own-face')).src)).toMatch(/^data:image\//);

  let go;
  state.hold = new Promise((resolve) => { go = resolve; });
  await page.reload();
  await expect(corner(page)).toBeVisible();
  await page.getByRole('button', { name: 'โปรไฟล์', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByTestId('hub-photo')).toBeVisible();
  // The card's first frame already holds it: nothing to wait for, no ready-made picture under it.
  expect(await card(page).evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.getByTestId('hub-photo')).not.toContainText('🐱');
  go();
});

test('signed out, the picture leaves the device', async ({ page, context }) => {
  await modeled(page, context, { own: OWN });
  await page.goto('/');
  await expect(corner(page)).toBeVisible();
  await page.locator('.vmx-usermenu-trigger').click();
  await page.getByRole('menuitem', { name: 'ออกจากระบบ' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ออกจากระบบ' }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('vmx-own-face'))).toBeNull();
});

test('a visit with no session left takes the picture off the device', async ({ page, context }) => {
  await modeled(page, context, { own: OWN });
  await page.goto('/');
  await expect(corner(page)).toBeVisible();
  await page.evaluate((key) => localStorage.removeItem(key), TOKEN_KEY);
  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('vmx-own-face'))).toBeNull();
});

test('a picture hidden after reports: its owner is told on the card', async ({ page, context }) => {
  const state = await modeled(page, context, { own: { ...OWN, state: 'hidden_reports' } });
  await openHub(page, state);
  await expect(note(page)).toContainText('รูปของคุณถูกซ่อนจากเพื่อน เพราะมีเพื่อนหลายคนรายงานรูปนี้');
  // They still see it on their own card; the corner shows what others see.
  await expect(card(page)).toBeVisible();
  await expect(corner(page)).toHaveCount(0);
  await shot(page, '6-hidden');
});
