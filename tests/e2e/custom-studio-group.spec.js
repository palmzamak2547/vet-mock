import { test, expect } from './fixtures.js';
import { connectedOnly } from './lib/connected.js';
import { scanPage } from './lib/defects.js';

// A classmate's card in a study group, signed in (src/components/MemberCards.jsx). The traffic is modelled:
// the spec answers every request to the database host itself. It runs against the connected bundle; the
// suite bundle has no database settings, never calls the host, and skips.
test.setTimeout(90_000);
connectedOnly();
test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-seen-landing', '1');
  });
});

// ── A classmate's card in a study group, signed in (modeled traffic) ───────
const host = 'mpovsdzdggvksmeehqfj.supabase.co';
const me = { id: '11111111-1111-4111-8111-111111111111', email: 'card-me@example.invalid',
  aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { username: 'palmcard' }, identities: [{ provider: 'google', identity_data: { email: 'modeled@student.chula.ac.th', email_verified: true, custom_claims: { hd: 'student.chula.ac.th' } } }], created_at: '2026-01-01T00:00:00Z' };
const pat = '22222222-2222-4222-8222-222222222222';
const GROUP = { id: '33333333-3333-4333-8333-333333333333', name: 'กลุ่มติวการ์ด', code: 'CARD01', created_at: '2026-11-01T00:00:00Z' };

async function signedInGroup(page, context, { column, theirName = 'patcard', board = [], group = GROUP, open = true }) {
  const asked = [];
  await context.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('**://*.supabase.co/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    asked.push(`${url.pathname}?${url.search}`);
    if (url.hostname !== host) return route.abort();
    if (url.pathname === '/rest/v1/rpc/chula_access_state') return route.fulfill({ json: { enforce: false, signed_in: true, member: true, uid: me.id } });
    if (url.pathname === '/auth/v1/user') return route.fulfill({ json: me });
    if (url.pathname === '/rest/v1/rpc/is_admin') return route.fulfill({ json: false });
    if (url.pathname === '/rest/v1/profiles') {
      return route.fulfill({ json: [
        { id: me.id, username: 'palmcard', avatar_emoji: '🐶', created_at: me.created_at },
        { id: pat, username: theirName, avatar_emoji: '🐱', created_at: me.created_at },
      ] });
    }
    if (url.pathname === '/rest/v1/group_members') {
      const select = url.searchParams.get('select') || '';
      if (select.includes('groups(')) return route.fulfill({ json: [{ group_id: group.id, role: 'admin', groups: group }] });
      return route.fulfill({ json: [{ user_id: me.id, role: 'admin', joined_at: group.created_at }, { user_id: pat, role: 'member', joined_at: group.created_at }] });
    }
    if (url.pathname === '/rest/v1/rpc/get_leaderboard_by_source') return route.fulfill({ json: board });
    if (url.pathname === '/rest/v1/rpc/card_styles') {
      if (!column) return route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Could not find the function public.card_styles(p_ids) in the schema cache' } });
      return route.fulfill({ json: [{ id: pat, card_style: 'c1.bmicroscope.fseal' }] });
    }
    return route.abort();
  });
  const encoded = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const session = {
    access_token: `${encoded({ alg: 'none', typ: 'JWT' })}.${encoded({ sub: me.id, aud: 'authenticated', role: 'authenticated', exp: 4102444800 })}.modeled-only`,
    refresh_token: 'modeled-only-not-a-real-session', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: me,
  };
  await page.addInitScript(({ session }) => {
    if (window !== window.top || !/^https?:$/.test(location.protocol)) return;
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('sb-mpovsdzdggvksmeehqfj-auth-token', JSON.stringify(session));
  }, { session });
  await page.goto('/app/groups');
  await expect(page.locator('#main, .vmx-gate').first()).toBeVisible();
  await expect.poll(() => asked.length, { message: 'the bundle asks the database', timeout: 10_000 }).toBeGreaterThan(0);
  if (!open) return asked;
  await page.getByText(group.name).first().click();
  if (!board.length) await page.getByRole('button', { name: /สมาชิก|members?/i }).click();
  return asked;
}

test('a group in the list is one row, and the whole row opens it', async ({ page, context }) => {
  // Each row was a card that opened the group with a button in it that did the same: two stops for one thing.
  await signedInGroup(page, context, { column: true, open: false });
  const row = page.locator('#main li, #main .vmx-dash-card').filter({ hasText: GROUP.name });
  await expect(row).toHaveCount(1);
  const door = row.getByRole('button');
  await expect(door).toHaveCount(1);
  const [a, b] = [await row.boundingBox(), await door.boundingBox()];
  expect(b.width, 'as wide as its row').toBeGreaterThanOrEqual(a.width - 2);
  expect(b.height).toBeGreaterThanOrEqual(44);
  await door.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(GROUP.name);
});

for (const column of [false, true]) {
  test(`a classmate's card in a group, ${column ? 'after' : 'before'} the card column exists`, async ({ page, context }) => {
    const asked = await signedInGroup(page, context, { column });
    const theirs = page.getByRole('figure', { name: 'การ์ดของ patcard' });
    await expect(theirs).toBeVisible({ timeout: 30_000 });
    await expect(theirs).toHaveAttribute('data-backdrop', column ? 'microscope' : 'paw-trail');
    await expect(theirs).toHaveAttribute('data-frame', column ? 'seal' : 'plain');
    await expect(theirs.locator('dl')).toHaveCount(0);
    // No request names the column; the style travels only through the function.
    expect(asked.filter((a) => a.includes('card_style') && !a.startsWith('/rest/v1/rpc/card_styles'))).toEqual([]);
  });
}

// ปิ่น lost its tone mark at the top of the box that cuts a long name to two lines, and read ปิน.
test('a Thai name keeps its marks on the card', async ({ page, context }) => {
  await signedInGroup(page, context, { column: true, theirName: 'ปิ่น' });
  await expect(page.getByRole('figure', { name: 'การ์ดของ ปิ่น' })).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  const cut = (await page.evaluate(scanPage, { touch: true })).filter((f) => f.detector === 'clipped' && f.a?.text.includes('ปิ่น'));
  expect(cut.map((f) => f.detail)).toEqual([]);
});

// The longest name the app takes pushed the score out of its card in a group, and not on the board of everyone.
test('the longest name leaves the score in its place on a group board', async ({ page, context }) => {
  const name = 'W'.repeat(24);
  const row = { id: 'r1', user_id: pat, mode: 'exam', subject: 'a-subject-that-left', total: 40, correct: 36, pct: 90, year: 5, created_at: GROUP.created_at, username: name, avatar_emoji: '🐱', profiles: { username: name, avatar_emoji: '🐱' } };
  await signedInGroup(page, context, { column: true, theirName: name, board: [row] });
  const card = page.locator('.vmx-rank-row');
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card.getByText('สอบ', { exact: true })).toBeVisible(); // no comma waiting for a subject that is not there
  const box = await card.boundingBox();
  for (const part of [card.getByText(name), card.getByText('90%'), card.getByText('36/40')]) {
    const b = await part.boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(box.x);
    expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width);
  }
});

// A group and a classmate may be called by words the dictionary knows ("สรุป" is Summary, "ทบทวน" is Review).
test('in English a group and a classmate keep the names they were given', async ({ page, context }) => {
  await page.addInitScript(() => { try { localStorage.setItem('vmx-lang', JSON.stringify('en')); } catch { /* a page without storage */ } });
  await signedInGroup(page, context, { column: true, theirName: 'ทบทวน', group: { ...GROUP, name: 'สรุป' } });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('สรุป');
  await expect(page.getByRole('figure').getByText('ทบทวน', { exact: true })).toBeVisible({ timeout: 30_000 });
});
