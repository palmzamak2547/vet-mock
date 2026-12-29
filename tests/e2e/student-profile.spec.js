import { test, expect } from './fixtures.js';
import { connectedOnly } from './lib/connected.js';

// A student's public identity, against the connected bundle, modelled as
// chula-wall.spec.js models a signed-in member: a session is planted in
// storage as data, every request to the database host is answered here, and
// any other *.supabase.co host is refused. No account, nothing real called.
//
//   1. The first-run step: once, on Home, never prefilled with the student
//      number; a choice saved there is what the header shows; skipped, it
//      does not come back.
//   2. The identity card on the hub edits in place and confirms in place.
//   3. A student who chose not to appear is told so on the board.
connectedOnly();
test.use({ serviceWorkers: 'block' });

const HOST = 'mpovsdzdggvksmeehqfj.supabase.co';
const TOKEN_KEY = 'sb-mpovsdzdggvksmeehqfj-auth-token';
const encoded = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const STUDENT_NO = '6600000031';
const person = (metadata = {}) => ({
  id: '33333333-3333-4333-8333-333333333333',
  email: `${STUDENT_NO}@student.chula.ac.th`,
  aud: 'authenticated', role: 'authenticated',
  identities: [{ provider: 'google', identity_data: { email: `${STUDENT_NO}@student.chula.ac.th`, email_verified: true, custom_claims: { hd: 'student.chula.ac.th' } } }],
  app_metadata: { provider: 'google', providers: ['google'] },
  user_metadata: { full_name: 'Modeled Student', ...metadata },
  created_at: '2026-01-01T00:00:00Z', email_confirmed_at: '2026-01-01T00:00:00Z',
});
const session = (user) => ({
  access_token: `${encoded({ alg: 'none', typ: 'JWT' })}.${encoded({ sub: user.id, aud: 'authenticated', role: 'authenticated', exp: 4102444800 })}.modeled-only`,
  refresh_token: 'modeled-only-not-a-real-session', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user,
});

/** Answers the database for one modelled student and records every write. */
async function modeled(page, context, { metadata = {}, profile = {}, board = null, takenName = null, lateRead = false } = {}) {
  const state = {
    user: person(metadata),
    profile: { id: '33333333-3333-4333-8333-333333333333', username: 'user_2', avatar_emoji: '🐾', created_at: '2026-01-01T00:00:00Z', ...profile },
    writes: [], db: 0,
  };
  await context.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('**://*.supabase.co/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname !== HOST) return route.abort();
    state.db++;
    const method = request.method();
    const one = /pgrst\.object/.test(request.headers().accept || '');
    if (url.pathname === '/rest/v1/rpc/chula_access_state') {
      return route.fulfill({ json: { enforce: true, signed_in: true, member: true, uid: state.user.id } });
    }
    if (url.pathname === '/auth/v1/user' && method === 'GET') return route.fulfill({ json: state.user });
    if (url.pathname === '/auth/v1/user' && method === 'PUT') {
      const body = request.postDataJSON() || {};
      state.writes.push({ to: 'metadata', body: body.data });
      state.user = { ...state.user, user_metadata: { ...state.user.user_metadata, ...(body.data || {}) } };
      return route.fulfill({ json: state.user });
    }
    if (url.pathname === '/rest/v1/profiles' && method === 'PATCH') {
      const body = request.postDataJSON() || {};
      // Another member already holds this name: the database refuses the row (unique index).
      if (takenName && body.username === takenName) {
        state.writes.push({ to: 'profiles-refused', body });
        return route.fulfill({ status: 409, json: { code: '23505', message: 'duplicate key value violates unique constraint "profiles_username_key"', details: null, hint: null } });
      }
      // The read that the account's own write set off is on its way before the name is saved.
      if (lateRead) await expect.poll(() => state.late).toBe('asked');
      state.writes.push({ to: 'profiles', body, filter: url.searchParams.get('id') });
      state.profile = { ...state.profile, ...body };
      return route.fulfill({ json: one ? state.profile : [state.profile] });
    }
    if (url.pathname === '/rest/v1/profiles' && method === 'GET') {
      // The name check asks for another member with that name: there is none.
      if (url.searchParams.get('username')) return route.fulfill({ json: [] });
      if (lateRead && !state.late && state.writes.some((w) => w.to === 'metadata')) {
        const row = state.profile; // as it stood when it was asked for
        state.late = 'asked';
        await expect.poll(() => state.writes.some((w) => w.to === 'profiles')).toBe(true);
        await new Promise((done) => { setTimeout(done, 600); });
        await route.fulfill({ json: one ? row : [row] });
        state.late = 'answered';
        return;
      }
      return route.fulfill({ json: one ? state.profile : [state.profile] });
    }
    if (url.pathname === '/rest/v1/rpc/get_leaderboard_by_source' && board) return route.fulfill({ json: board });
    // Everything else stays unanswered, as in chula-wall.spec.js.
    return route.abort();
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
  }, { planted: session(state.user), key: TOKEN_KEY });
  return state;
}

async function open(page, state, path) {
  await page.goto(path);
  await expect(page.locator('#main, .vmx-gate').first()).toBeVisible();
  await expect.poll(() => state.db, { message: 'the bundle asks the database', timeout: 10_000 }).toBeGreaterThan(0);
}

// The hub has no address of its own (view-route.js): a student reaches it
// from the bottom bar or the rail, as here.
async function openHub(page) {
  await page.getByRole('button', { name: 'โปรไฟล์', exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator('.vmx-hero h1')).toHaveText('โปรไฟล์');
}

const step = (page) => page.getByRole('dialog', { name: 'เพื่อนจะเห็นคุณแบบไหน' });
const menu = (page) => page.locator('.vmx-usermenu-trigger');

// Hiding from the board saves the account first, and that word has the page read the row again. On 24 Dec 2026
// a run of main had that answer land after the save: the header went back to the old name until a reload.
test('a read that was on its way when a name was saved does not bring the old name back', async ({ page, context }) => {
  const state = await modeled(page, context, { lateRead: true });
  await open(page, state, '/');
  const sheet = step(page);
  await sheet.getByRole('textbox', { name: 'ชื่อที่เพื่อนเห็น' }).fill('หมอปิง');
  await sheet.getByRole('switch', { name: /แสดงบนกระดานอันดับ/ }).uncheck();
  await sheet.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(menu(page)).toHaveAttribute('aria-label', 'บัญชี หมอปิง');
  await expect.poll(() => state.late).toBe('answered');
  await page.waitForTimeout(300);
  expect(await menu(page).getAttribute('aria-label')).toBe('บัญชี หมอปิง');
});

test('the first-run step: never the student number, saved to the profile row, then gone', async ({ page, context }) => {
  const state = await modeled(page, context);
  await open(page, state, '/');
  const sheet = step(page);
  await expect(sheet).toBeVisible();
  const name = sheet.getByRole('textbox', { name: 'ชื่อที่เพื่อนเห็น' });
  await expect(name).toHaveValue('');
  await expect(sheet).toContainText('user_2 ซึ่งระบบตั้งให้');
  await expect(sheet).not.toContainText(STUDENT_NO);

  // A student number is refused before anything is sent.
  await name.fill(STUDENT_NO);
  await name.blur();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(sheet.getByRole('alert')).toContainText('รหัสนิสิต');
  await expect(sheet.locator('.vmx-id-preview')).not.toContainText(STUDENT_NO);

  await name.fill('หมอปิง');
  await sheet.getByRole('radio', { name: 'แมว' }).check();
  const board = sheet.getByRole('switch', { name: /แสดงบนกระดานอันดับ/ });
  await expect(board).toBeChecked();
  await board.uncheck();
  await expect(sheet.locator('.vmx-id-preview')).toContainText('หมอปิง');
  await expect(sheet.locator('.vmx-id-preview')).toContainText('🐱');
  await expect(sheet.locator('.vmx-id-switch')).toContainText('ไม่ขึ้นกระดาน');
  // The surfaces list says comments always show the name.
  await sheet.getByRole('button', { name: 'ใครเห็นอะไรบ้าง' }).click();
  await expect(sheet.getByRole('listitem').filter({ hasText: 'ความเห็นในข้อสอบ' })).toContainText('แสดงเสมอ');

  await sheet.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  const profileWrite = state.writes.find((w) => w.to === 'profiles');
  expect(profileWrite.body).toEqual({ username: 'หมอปิง', avatar_emoji: '🐱' });
  expect(profileWrite.filter).toBe(`eq.${state.user.id}`);
  expect(state.writes.find((w) => w.to === 'metadata').body).toMatchObject({ show_on_leaderboard: false, identity_intro_done: true, avatar_emoji: '🐱' });
  // What was chosen is what the header shows, with no reload.
  await expect(menu(page)).toHaveAttribute('aria-label', 'บัญชี หมอปิง');
  await expect(menu(page)).toContainText('🐱');

  await page.reload();
  await expect(page.locator('#main')).toBeVisible();
  await expect(menu(page)).toHaveAttribute('aria-label', 'บัญชี หมอปิง');
  await expect(step(page)).toHaveCount(0);

  // The switch shows what was saved.
  await openHub(page);
  await page.getByTestId('hub-identity').click();
  await expect(page.locator('.vmx-hub-id').getByRole('switch', { name: /แสดงบนกระดานอันดับ/ })).not.toBeChecked();
});

test('a name the database refuses keeps the first-run step open and says why beside the name', async ({ page, context }) => {
  // Hidden from the board, the metadata (identity_intro_done) is written before
  // the name: the step must still be there when the name is refused.
  const state = await modeled(page, context, { takenName: 'หมอปิง' });
  await open(page, state, '/');
  const sheet = step(page);
  await expect(sheet).toBeVisible();
  const name = sheet.getByRole('textbox', { name: 'ชื่อที่เพื่อนเห็น' });
  await name.fill('หมอปิง');
  await sheet.getByRole('switch', { name: /แสดงบนกระดานอันดับ/ }).uncheck();
  await sheet.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect.poll(() => state.writes.some((w) => w.to === 'profiles-refused')).toBe(true);
  await expect(sheet).toBeVisible();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(sheet.locator('.vmx-form-group').getByRole('alert')).toHaveText('ชื่อนี้มีคนใช้แล้ว ลองชื่ออื่น');
  // A new name clears the reason, and saving it closes the step.
  await name.fill('หมอปิง2');
  await expect(name).not.toHaveAttribute('aria-invalid', 'true');
  await sheet.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  expect(state.writes.find((w) => w.to === 'profiles').body).toMatchObject({ username: 'หมอปิง2' });
});

test.describe('a 375x667 phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });
  test('the first-run step keeps its save bar on screen from the first frame', async ({ page, context }, testInfo) => {
    const state = await modeled(page, context);
    await open(page, state, '/');
    const sheet = step(page);
    await expect(sheet).toBeVisible();
    const save = sheet.getByRole('button', { name: 'บันทึก', exact: true });
    await expect(save).toBeInViewport({ ratio: 1 });
    const box = await save.boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(667);
    // How much of the step needs a scroll at this size (0 when it all fits).
    const overflow = await sheet.evaluate((el) => el.scrollHeight - el.clientHeight);
    testInfo.annotations.push({ type: 'first-run overflow px at 375x667', description: String(overflow) });
  });
});

test('skipped once, the step does not come back, and never opens outside Home', async ({ page, context }) => {
  const state = await modeled(page, context);
  await open(page, state, '/app/leaderboard');
  await expect(page.locator('#main')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(step(page)).toHaveCount(0);
  // The choice of years starts where the heading starts; it stood in the middle of the page.
  const years = page.locator('#main').getByRole('button', { name: 'ทุกชั้นปี', exact: true }).locator('..');
  expect(Math.abs((await years.boundingBox()).x - (await page.locator('#main h1').boundingBox()).x)).toBeLessThan(6);
  // The header never shows the student number while the profile loads.
  await expect(menu(page)).not.toHaveAttribute('aria-label', new RegExp(STUDENT_NO));

  await page.goto('/');
  await expect(step(page)).toBeVisible();
  await step(page).getByRole('button', { name: 'ไว้ทีหลัง' }).click();
  await expect(step(page)).toHaveCount(0);
  await expect.poll(() => state.writes.some((w) => w.to === 'metadata' && w.body?.identity_intro_done === true)).toBe(true);
  expect(state.writes.some((w) => w.to === 'profiles')).toBe(false);
  await openHub(page);
  await expect(step(page)).toHaveCount(0);
  await page.goto('/');
  await expect(page.locator('#main')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(step(page)).toHaveCount(0);
});

test('the identity card edits in place and confirms in place', async ({ page, context }) => {
  const state = await modeled(page, context, { metadata: { identity_intro_done: true } });
  await open(page, state, '/');
  await openHub(page);
  const card = page.getByTestId('hub-identity');
  await expect(card).toContainText('ยังไม่ได้ตั้งชื่อ');
  await expect(page.locator('main')).toContainText('ตอนนี้เพื่อนเห็นคุณเป็น user_2 ซึ่งระบบตั้งให้');
  await expect(page.locator('main')).toContainText('ปี 5 รุ่น Vet 86');
  await expect(page.locator('main')).not.toContainText('ยังไม่ตามไปเครื่องอื่น');
  await expect(page.locator('main')).not.toContainText('FSRS');
  await card.click();

  const editor = page.locator('.vmx-hub-id form');
  await expect(editor).toBeVisible();
  await editor.getByRole('textbox', { name: 'ชื่อที่เพื่อนเห็น' }).fill('ping_vet');
  await editor.getByRole('radio', { name: 'ม้า' }).check();
  await expect(editor.locator('.vmx-id-preview')).toContainText('ping_vet');
  await editor.getByRole('button', { name: 'บันทึก', exact: true }).click();

  await expect(page.getByTestId('hub-identity')).toContainText('ping_vet');
  // The picture is a button of its own beside the name.
  await expect(page.getByTestId('hub-photo')).toContainText('🐴');
  await expect(menu(page)).toContainText('🐴');
  await expect(page.locator('.vmx-hub-saved')).toHaveText('บันทึกแล้ว เพื่อนเห็นแบบนี้ตั้งแต่ตอนนี้');
  await expect(page.getByTestId('hub-identity')).toBeFocused();
  expect(state.writes.find((w) => w.to === 'profiles').body).toEqual({ username: 'ping_vet', avatar_emoji: '🐴' });
  await expect(menu(page)).toHaveAttribute('aria-label', 'บัญชี ping_vet');
});

test('a student who chose not to appear is told so on the board and on the hub', async ({ page, context }) => {
  const board = [
    { id: 'a', user_id: 'someone-else', mode: 'exam', subject: null, total: 20, correct: 18, pct: 90, year: 5, created_at: '2026-09-20T00:00:00Z', profiles: { username: 'classmate', avatar_emoji: '🐶' } },
  ];
  const state = await modeled(page, context, { metadata: { identity_intro_done: true, show_on_leaderboard: false, username: 'ping_vet' }, profile: { username: 'ping_vet' }, board });
  await open(page, state, '/app/leaderboard');
  const notice = page.getByTestId('board-presence');
  await expect(notice).toContainText('คุณเลือกไม่แสดงบนกระดาน');
  await notice.getByRole('button', { name: 'เปลี่ยนที่โปรไฟล์' }).click();
  await expect(page.locator('.vmx-hero h1')).toHaveText('โปรไฟล์');
  await expect(page.getByTestId('hub-standing')).toContainText('คุณเลือกไม่แสดงบนกระดาน');
  await expect(page.locator('.vmx-hub-id').getByRole('button', { name: 'ไม่แสดงบนกระดานอันดับ' })).toBeVisible();
});
