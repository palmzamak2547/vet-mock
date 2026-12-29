// The student every whole-screen tool looks at the app as: a signed-in Chula student modelled as data, on a
// network answered here. Shared by the defect sweep (tests/e2e/defect-sweep.spec.js) and the screen
// pictures (scripts/screens.mjs), so both see the same screens.
//
// Nothing real is called: the session is planted, every database request is answered below, /api/* says
// 503 (500 when failed) as a function that is down does, and third-party hosts are cut off.
import { createEmptyUserData, toRemoteUserData } from '../../../src/lib/user-data-sync.js';
import { applyUserDataChanges, dataFromSyncRow } from '../../../src/lib/user-data-operations.js';

export const HOST = 'mpovsdzdggvksmeehqfj.supabase.co';
export const TOKEN_KEY = 'sb-mpovsdzdggvksmeehqfj-auth-token';
export const UID = '44444444-4444-4444-8444-444444444444';
const STUDENT_NO = '6600000048';
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
const USER = {
  id: UID, email: `${STUDENT_NO}@student.chula.ac.th`, aud: 'authenticated', role: 'authenticated',
  identities: [{ provider: 'google', identity_data: { email: `${STUDENT_NO}@student.chula.ac.th`, email_verified: true, custom_claims: { hd: 'student.chula.ac.th' } } }],
  app_metadata: { provider: 'google', providers: ['google'] },
  // identity_intro_done: the first-run name step was answered on an earlier visit, so Home is Home.
  // The step itself has its own spec (student-profile.spec.js).
  user_metadata: { full_name: 'Modeled Student', identity_intro_done: true },
  created_at: '2026-01-01T00:00:00Z', email_confirmed_at: '2026-01-01T00:00:00Z',
};
export const SESSION = {
  access_token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: UID, aud: 'authenticated', role: 'authenticated', exp: 4102444800 })}.modeled-only`,
  refresh_token: 'modeled-only-not-a-real-session', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: USER,
};
const PROFILE = { id: UID, username: 'sweep_student', avatar_emoji: '🐾', created_at: '2026-01-01T00:00:00Z' };

// (notes-registry is the list of what has notes, which Home and the course page are drawn from: code, not content.)
const DATA_CHUNK = /\/assets\/(data-|questions-|notes-(?!registry)|search-index|summar|video-summ|evidence|wiki-)/;

export const pdf = (n) => Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n'
  + `2 0 obj<</Type/Pages/Kids[${Array.from({ length: n }, (_, i) => `${i + 3} 0 R`).join(' ')}]/Count ${n}>>endobj\n`
  + Array.from({ length: n }, (_, i) => `${i + 3} 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 500]>>endobj\n`).join('')
  + 'trailer<</Root 1 0 R>>\n', 'latin1');

// ---------------------------------------------------------------------------------------------
// The network every visit runs on. `net.state` may change during a test (a held document, offline).
export async function network(context, origin, net) {
  net.gate = new Promise((resolve) => { net.release = resolve; });
  net.served500 = [];
  net.failedOnce = new Set();
  const hold = async () => { if (net.holding) await net.gate; };
  await context.routeWebSocket(/supabase\.co/, (ws) => ws.close());
  await context.route('**/*', async (route) => {
    const req = route.request();
    let url;
    try { url = new URL(req.url()); } catch { return route.abort(); }
    try {
      if (url.origin === origin) {
        const p = url.pathname;
        if (p === '/__deck-test.pdf') {
          if (net.holdDocument) await net.documentGate;
          return route.fulfill(req.isNavigationRequest() ? { body: '<p>deck</p>', contentType: 'text/html' } : { body: pdf(3), contentType: 'application/pdf' });
        }
        if (p.startsWith('/api/')) {
          if (net.state === 'loading') await hold();
          if (p === '/api/library-file' && net.state !== 'failed') return route.fulfill({ json: { url: net.deckUrl || '/__deck-test.pdf' } });
          const status = net.state === 'failed' ? 500 : 503;
          if (status === 500) net.served500.push(p);
          return route.fulfill({ status, contentType: 'application/json', body: '{"error":"unavailable_in_test"}' });
        }
        if (/\/_vercel\//.test(p)) return route.fulfill({ contentType: 'application/javascript', body: '' });
        const type = req.resourceType();
        if (net.state === 'loading' && (type === 'image' || type === 'media' || ((type === 'fetch' || type === 'xhr') && !p.startsWith('/@')) || (type === 'script' && DATA_CHUNK.test(p)))) await hold();
        if (net.state === 'failed' && type === 'script' && /\/assets\/.*\.js$/.test(p) && !net.entry.has(p) && !net.failedOnce.has(p)) {
          net.failedOnce.add(p);
          return route.fulfill({ status: 500, body: 'failed once in test' });
        }
        return route.continue();
      }
      if (net.deckUrl && req.url().startsWith(net.deckUrl)) return route.continue();
      if (url.hostname === HOST) return database(route, req, url, net, hold);
      return route.abort();
    } catch {
      return undefined; // the page went away while this request waited
    }
  });
}

// The files of a topic, one to six by its name, and the shelf they stand on: the same slugs in both answers.
const filesOf = (target) => Array.from({ length: [...target].reduce((n, c) => n + c.charCodeAt(0), 0) % 6 + 1 }, (_, i) => `${target.replace('/', '-')}-${i + 1}`);
const KINDS = ['slide', 'handout', 'summary', 'pastpaper'];
function shelfOf({ id, topics }, c) {
  return topics.flatMap((t, n) => filesOf(`${id}/${t}`).map((slug, i) => ({
    id: slug, slug, subject: id, year: 5, semester: 1 + c % 2, sequence: n * 10 + i, title: `${String(n + 1).padStart(2, '0')} ${t.replace(/-/g, ' ')} ${i ? `part ${i + 1}` : '2569 Faculty of Veterinary Science'}`,
    description: '', kind: KINDS[(c + i) % KINDS.length], academic_year: 2023 + i % 4, topics: [t], status: 'public', storage_provider: 'r2', mime: 'application/pdf',
    byte_size: 900_000 * (i + 1), page_count: 12 * (i + 1), sha256_16: 'a'.repeat(16) })));
}

async function database(route, req, url, net, hold) {
  const p = url.pathname; const m = req.method();
  const json = (body, status = 200, headers = {}) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body), headers });
  if (p === '/rest/v1/rpc/chula_access_state') return json({ enforce: true, signed_in: true, member: true, uid: UID });
  if (p.startsWith('/auth/v1/user')) return json(USER);
  if (p.startsWith('/auth/v1/token')) return json(SESSION);
  if (p.startsWith('/auth/v1/')) return json({});
  if (net.state === 'loading') await hold();
  if (net.state === 'failed') { net.served500.push(p); return json({ message: 'the database answered 500 in test', code: 'XX000' }, 500); }
  const one = /pgrst\.object/.test(req.headers().accept || '');
  if (p === '/rest/v1/profiles') return json(one ? PROFILE : [PROFILE]);
  if (p === '/rest/v1/rpc/ensure_profile') return json(PROFILE);
  if (p === '/rest/v1/rpc/sync_user_data_v2') {
    // A receipt the sync engine accepts (src/lib/user-data-atomic.js): every operation acknowledged, and kept, as
    // the database keeps them (the app takes the row it is answered with). Answered from the first row alone, each
    // save undid itself a moment later: a graded card was due again, a finished set left no history.
    let ops = [];
    try { ops = req.postDataJSON()?.p_operations || []; } catch { /* no body */ }
    net.revision = (net.revision || 1) + 1;
    const data = ops.reduce((held, op) => applyUserDataChanges(held, op.changes || {}), dataFromSyncRow(net.account, createEmptyUserData));
    net.account = { user_id: UID, ...net.account, ...toRemoteUserData(data), sync_version: 2, sync_revision: net.revision, sync_clock: Date.now() };
    return json({ row: net.account, acknowledged: ops.map((o) => o.id), conflicts: [] });
  }
  if (p === '/rest/v1/user_data' && m === 'GET') {
    const row = net.account;
    if (!row) return one ? json({ code: 'PGRST116', details: 'The result contains 0 rows', hint: null, message: 'JSON object requested, multiple (or no) rows returned' }, 406) : json([]);
    return json(one ? row : [row]);
  }
  if (p === '/rest/v1/library_docs' && m === 'GET' && net.papers && net.account) {
    const rows = (net.courses || []).flatMap(shelfOf), from = Number(url.searchParams.get('offset') || 0), to = Number(url.searchParams.get('limit') || 1000);
    return json(rows.slice(from, from + to), 200, { 'content-range': `${from}-${Math.max(from, Math.min(rows.length, from + to) - 1)}/${rows.length}` });
  }
  if (p.startsWith('/storage/v1/') || p.startsWith('/functions/v1/')) return json({ error: 'unavailable_in_test' }, 503);
  if (m === 'GET' || m === 'HEAD') {
    if (one) return json({ code: 'PGRST116', details: 'The result contains 0 rows', hint: null, message: 'JSON object requested, multiple (or no) rows returned' }, 406);
    return json([], 200, { 'content-range': '*/0' });
  }
  // Every topic has files on the shelf, one to six of them: only a member is told, so a guest's page has no such button.
  if (p === '/rest/v1/rpc/library_related' && net.papers) {
    let targets = [];
    try { targets = req.postDataJSON()?.targets || []; } catch { /* no body */ }
    return json(targets.flatMap((target_id) => filesOf(target_id).map((slug, i) => (
      { target_id, slug, page: i * 7 + 1, pages: i + 1, term: target_id.split('/')[1], evidence: `Lecture notes on ${target_id.split('/')[1].replace(/-/g, ' ')}`, reviewed: false }))));
  }
  if (p.startsWith('/rest/v1/rpc/')) return json([]);
  return json([], 201);
}

// Runs in the page: the signed-in student's preferences on this device (their history, review cards
// and bookmark live in their account row, answered by database()), or a visitor with nothing chosen.
export function seedPersona({ persona, key, session, now }) {
  try {
    if (window !== window.top) return;
    localStorage.setItem(key, JSON.stringify(session));
    if (persona === 'visitor') { localStorage.setItem('vmx-consent', JSON.stringify('essential')); return; }
    localStorage.setItem('vmx-selected-year', '5');
    localStorage.setItem('vmx-selected-phase', JSON.stringify('1-mid'));
    localStorage.setItem('vmx-seen-landing', '1');
    localStorage.setItem('vmx-consent', JSON.stringify('essential'));
    localStorage.setItem('vmx-pwa-install-dismissed', '1');
    // Nothing of the account's own data is stored here: a guest's data on the device would be offered
    // for import at sign-in (src/lib/user-data-atomic.js), which a returning student never sees.
    void now;
  } catch { /* storage refused */ }
}

// The account row of a student with history, as the database holds it (src/lib/user-data-sync.js
// USER_DATA_FIELDS, remote keys): the same twelve questions the route sweep's student has studied.
export function accountRow(studied, now) {
  const day = 86_400_000;
  return {
    user_id: UID,
    history: studied.map((q, i) => ({ date: now - i * 3_600_000, questionId: q.id, subject: q.subject, year: 5, phase: '1-mid', correct: i % 3 !== 0 })),
    sr_cards: Object.fromEntries(studied.slice(0, 3).map(({ id }) => [id, { questionId: id, easeFactor: 2.5, interval: 1, repetitions: 1, lapses: 0, totalReviews: 1, lastReview: now - 3 * day, nextReview: now - day }])),
    bookmarks: [studied[0].id], notes: {}, custom_questions: [],
    updated_at: new Date(now - day).toISOString(), sync_version: 2, sync_revision: 1, sync_clock: now - day,
  };
}

// The same row for a student months into the year: answers, reading and a saved question in every course, so a card
// shows every mark it can carry. With twelve answers in one course a mark that ran out of its card was never drawn.
export function busyRow(studied, now, courses) {
  const row = accountRow(studied, now), day = 86_400_000;
  const answers = courses.flatMap(({ id, questions }, c) => questions.map((questionId, i) => (
    { date: now - (c + 2) * day - i * 60_000, questionId, subject: id, year: 5, phase: '1-mid', correct: i % (c % 5 + 2) !== 0 })));
  // Every answer left a review card: some have waited up to three days, some come back over the next week.
  const cards = answers.map(({ questionId, correct }, i) => {
    const due = i % 11 - 3, interval = Math.max(due, 0) + 1 + i % 4;
    return [questionId, { questionId, easeFactor: 2.5, interval, repetitions: correct ? 2 : 0, lapses: correct ? 0 : 1, totalReviews: 2, lastReview: now + (due - interval) * day, nextReview: now + due * day }];
  });
  return {
    ...row, history: [...row.history, ...answers], sr_cards: { ...Object.fromEntries(cards), ...row.sr_cards }, bookmarks: [...new Set([...row.bookmarks, ...courses.flatMap((x) => x.questions.slice(0, 1))])],
    reading_checklist: Object.fromEntries(courses.flatMap(({ id, topics }) => topics.slice(0, Math.ceil(topics.length / 3)).map((t) => [`topic:${id}/${t}`, now - day]))),
  };
}

// Harness stubs so a pressed control that prints, shares or copies leaves a trace the probe can see.
export function stubSideEffects() {
  const mark = (what) => { try { document.body.setAttribute('data-vmx-side', `${what}-${Date.now()}`); } catch { /* none */ } };
  window.print = () => mark('print');
  try { if (navigator.share) navigator.share = async () => mark('share'); } catch { /* read only */ }
  try { if (navigator.clipboard) navigator.clipboard.writeText = async () => mark('copy'); } catch { /* read only */ }
}
