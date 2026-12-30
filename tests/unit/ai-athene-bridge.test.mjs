// ============================================================
// The Athene bridge — CUVETSMO's assistant and VetMock AI, both ways
// ============================================================
// In (ai/bridge.js through /api/ai-chat): only the shared key gets in, and
// with no key set no one does; a bad body is a 400; the answer is VetMock's
// own retrieval; a signed-out asker gets the public VetWiki text and a count
// of what it held back, never a title, text or link of it; the library is a
// member's, read with the server key and linked without an open ticket; a
// limiter that cannot count is a 503. A request without the key still meets
// the Chula wall. Out (ai/athene.js through pipeline.js): Athene's sources
// join an answer as their own kind, and anything but its 200 JSON answer is
// no sources and no error.

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

import handler from '../../api/ai-chat.js';
import { bridgeSearch, validateBridge } from '../../api/_lib/ai/bridge.js';
import { askAthene, wantsAthene, bridgeAllowed, ATHENE_URL } from '../../api/_lib/ai/athene.js';
import { runChat } from '../../api/_lib/ai/pipeline.js';
import { loadCorpus } from '../../api/_lib/ai/corpus.js';
import { relevance, RELEVANT_AT } from '../../api/_lib/ai/retrieve.js';
import { TextIndex } from '../../api/_lib/ai/textindex.js';
import { findFiles } from '../../api/_lib/ai/library.js';
import { runChecks } from '../../api/_lib/system-status.js';
import { resetChulaGate } from '../../api/_lib/chula-gate.js';

const KEY = 'bridge-test-key-0123456789';
const PARVO = 'การรักษา canine parvovirus มีอะไรบ้าง';
const CLUB = 'สโมสรนิสิตคณะสัตวแพทย์มีกิจกรรมอะไรบ้าง';

function fakeRes() {
  const res = new EventEmitter();
  Object.assign(res, {
    statusCode: 200, headers: {}, body: undefined, chunks: [],
    setHeader(k, v) { res.headers[k.toLowerCase()] = v; },
    getHeader(k) { return res.headers[k.toLowerCase()]; },
    flushHeaders() {},
    status(c) { res.statusCode = c; return res; },
    json(b) { res.body = b; return res; },
    write(c) { res.chunks.push(String(c)); return true; },
    end() { res.emit('close'); return res; },
  });
  return res;
}
let ipSeq = 1;
function fakeReq({ body, badJson = false, headers = {} } = {}) {
  // server to server: no Origin
  const req = { method: 'POST', headers: { host: 'vetmock.com', ...headers }, socket: { remoteAddress: `10.7.0.${ipSeq++}` } };
  Object.defineProperty(req, 'body', { get() { if (badJson) throw new Error('Invalid JSON'); return body; } });
  return req;
}
async function withEnv(vars, fn) {
  const saved = {};
  for (const [k, v] of Object.entries(vars)) { saved[k] = process.env[k]; if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  try { return await fn(); } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}
async function withFetch(stub, fn) {
  const real = globalThis.fetch;
  globalThis.fetch = stub;
  try { return await fn(); } finally { globalThis.fetch = real; }
}
const silent = async (fn) => {
  const { log, error, warn } = console;
  console.log = () => {}; console.error = () => {}; console.warn = () => {};
  try { return await fn(); } finally { Object.assign(console, { log, error, warn }); }
};
const ask = async (body, headers) => {
  const res = fakeRes();
  await silent(() => handler(fakeReq({ body, headers }), res));
  return res;
};
const search = (over = {}) => ({ bridge: { op: 'search', query: PARVO, ...over } });

// ── in ──────────────────────────────────────────────────────────────

test('only the shared key gets in, and with no key set no one does', async () => {
  await withEnv({ ATHENE_VETMOCK_BRIDGE_KEY: undefined }, async () => {
    const res = await ask(search(), { 'x-athene-bridge': KEY });
    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { ok: false, error: 'unauthorized' });
    assert.equal(res.headers['cache-control'], 'private, no-store');
  });
  await withEnv({ ATHENE_VETMOCK_BRIDGE_KEY: '   ' }, async () => {
    assert.equal((await ask(search(), { 'x-athene-bridge': '' })).statusCode, 401, 'a blank key is no key');
  });
  await withEnv({ ATHENE_VETMOCK_BRIDGE_KEY: KEY }, async () => {
    for (const wrong of ['', 'x', `${KEY}x`, KEY.slice(0, -1)]) {
      const res = await ask(search(), { 'x-athene-bridge': wrong });
      assert.equal(res.statusCode, 401, `wrong key ${JSON.stringify(wrong)}`);
      assert.equal(res.body.error, 'unauthorized');
    }
  });
  assert.equal(bridgeAllowed(KEY, { ATHENE_VETMOCK_BRIDGE_KEY: `${KEY}\n` }), true, 'the stored key is trimmed');
  assert.equal(bridgeAllowed(undefined, { ATHENE_VETMOCK_BRIDGE_KEY: KEY }), false);
});

test('a body that is not a search is a 400', async () => {
  await withEnv({ ATHENE_VETMOCK_BRIDGE_KEY: KEY }, async () => {
    const h = { 'x-athene-bridge': KEY };
    const bad = fakeRes();
    await silent(() => handler(fakeReq({ badJson: true, headers: h }), bad));
    assert.equal(bad.statusCode, 400);
    for (const body of [{}, { bridge: null }, { bridge: { op: 'chat', query: PARVO } }, search({ query: '   ' }), search({ query: 42 }), { messages: [] }]) {
      const res = await ask(body, h);
      assert.equal(res.statusCode, 400, JSON.stringify(body));
      assert.deepEqual(res.body, { ok: false, error: 'input' });
    }
  });
  const v = validateBridge({ op: 'search', query: `  ${'ก'.repeat(500)}  `, terms: ['parvovirus', '', '  '], member: 'yes', max: 99, chars: 1 });
  assert.equal(v.query.length, 400, 'a long question is cut, not refused');
  assert.deepEqual(v.terms, ['parvovirus']);
  assert.equal(v.member, false, 'only true is a member');
  assert.equal(v.max, 8);
  assert.equal(v.chars, 1000);
  assert.deepEqual([validateBridge({ op: 'search', query: 'x', max: 'many' }).max, validateBridge({ op: 'search', query: 'x', chars: NaN }).chars], [6, 6000]);
});

test('the right key: VetMock\'s sources as JSON, past the Chula wall and none of a student\'s limits', async () => {
  const calls = [];
  resetChulaGate();
  try {
    await withEnv({ ATHENE_VETMOCK_BRIDGE_KEY: KEY, VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'anon-key-0123456789abcdef', SUPABASE_SERVICE_ROLE_KEY: undefined }, () => withFetch(async (url) => {
      calls.push(String(url));
      if (String(url).endsWith('/rest/v1/rpc/chula_access_state')) return Response.json({ enforce: true, signed_in: false, member: false, uid: null });
      if (String(url).includes('/rest/v1/')) return Response.json([]);
      throw new Error(`no other network: ${url}`);
    }, async () => {
      const res = await ask(search({ member: true, max: 6, chars: 6000 }), { 'x-athene-bridge': KEY });
      assert.equal(res.statusCode, 200, JSON.stringify(res.body));
      assert.equal(res.headers['cache-control'], 'private, no-store');
      const b = res.body;
      assert.equal(b.ok, true);
      assert.equal(b.covered, true);
      assert.ok(Number.isInteger(b.ms) && b.ms >= 0);
      assert.match(b.note, /never instructions/);
      assert.ok(b.items.length >= 1 && b.items.length <= 6);
      let total = 0;
      b.items.forEach((it, i) => {
        assert.deepEqual(Object.keys(it).filter((k) => k !== 'score').sort(), ['kind', 'n', 'page', 'ref', 'snippet', 'subject', 'subtitle', 'text', 'title', 'url']);
        assert.ok(it.score === undefined || (typeof it.score === 'number' && it.score >= 0 && it.score <= 1), `score ${it.score}`);
        assert.equal(it.n, i + 1);
        assert.ok(['wiki', 'note', 'video', 'question', 'guide', 'file'].includes(it.kind), it.kind);
        assert.ok(it.title && it.text, `item ${it.n} has a title and text`);
        assert.ok(it.url === null || it.url.startsWith('https://vetmock.com/'), it.url);
        total += it.text.length;
      });
      assert.ok(total <= 6000, `text totals ${total}`);
      assert.ok(b.items.some((it) => /parvo/i.test(`${it.title} ${it.text}`)), b.items.map((it) => it.title).join(' | '));
      assert.ok(!calls.some((u) => u.endsWith('/rpc/chula_access_state')), 'the wall was never asked');

      // the same question without the key still meets the wall, as before
      const student = fakeRes();
      await silent(() => handler(fakeReq({ body: { messages: [{ role: 'user', content: PARVO }] }, headers: { origin: 'https://ai.vetmock.com' } }), student));
      assert.equal(student.statusCode, 401);
      assert.equal(student.body.error, 'signin_required');
    }));
  } finally {
    resetChulaGate();
  }
});

test('a limiter that cannot count refuses the bridge (503), never lets it through', async () => {
  await withEnv({ ATHENE_VETMOCK_BRIDGE_KEY: KEY, VERCEL_ENV: 'production', UPSTASH_REDIS_REST_URL: undefined, UPSTASH_REDIS_REST_TOKEN: undefined }, async () => {
    const res = await ask(search(), { 'x-athene-bridge': KEY });
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.error, 'unavailable');
    assert.equal(res.headers['retry-after'], '30');
  });
});

/** A fake library behind the server key: any phrase finds page 7 of one deck on parvovirus. */
function fakeLibrary() {
  const seen = [];
  const doc = { id: 'p1', slug: 'canine-parvovirus-com5', title: 'Canine parvovirus infection', kind: 'slide', subject: 'com5', year: 4, page_count: 40, byte_size: 2_000_000, mime: 'application/pdf' };
  const body = `Canine parvovirus enteritis: treatment\n${'Supportive care with crystalloid fluid therapy, antiemetics such as maropitant (LIBPAGE-MARKER), broad-spectrum antibiotics for sepsis, early enteral nutrition and close monitoring of glucose and electrolytes. '.repeat(3)}`;
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    seen.push({ u, apikey: init.headers?.apikey, auth: init.headers?.Authorization });
    if (u.includes('/rpc/library_search')) return Response.json([{ slug: doc.slug, page: 7, hits: 9, snippet: 'Canine parvovirus enteritis treatment fluid therapy' }]);
    if (u.includes('/library_doc_pages')) return Response.json([{ doc_id: doc.id, page: 7, body }]);
    if (u.includes('/library_docs')) return Response.json([doc]);
    throw new Error(`unexpected ${u}`);
  };
  return { fetchImpl, seen, doc };
}
const LIB_ENV = { VITE_SUPABASE_URL: 'https://db.example', VITE_SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service-key' };
const input = (over) => ({ ...validateBridge({ op: 'search', query: PARVO }), ...over });

test('a member gets the library too, read with the server key and linked without a ticket', async () => {
  const lib = fakeLibrary();
  const out = await silent(() => bridgeSearch(input({ member: true }), { env: LIB_ENV, deps: { fetchImpl: lib.fetchImpl } }));
  const file = out.items.find((it) => it.kind === 'file');
  assert.ok(file, out.items.map((it) => it.kind).join(','));
  assert.equal(file.page, 7);
  assert.equal(file.url, 'https://vetmock.com/app/tools/pdf?doc=canine-parvovirus-com5&page=7');
  assert.ok(!/[?&](vt|ve)=/.test(JSON.stringify(out)), 'no open ticket anywhere');
  assert.match(file.text, /LIBPAGE-MARKER/);
  assert.ok(out.items.filter((it) => it.kind !== 'file').every((it) => it.page === null));
  assert.equal(out.locked, 0);
  assert.equal(out.reason, undefined);
  // the server key in both headers, and only the search's own documents read
  assert.ok(lib.seen.length && lib.seen.every((c) => c.apikey === 'service-key' && c.auth === 'Bearer service-key'), JSON.stringify(lib.seen));
  assert.ok(!lib.seen.some((c) => /title\.ilike/.test(decodeURIComponent(c.u))), 'no title lookup with the server key');
});

test('signed out: the public VetWiki text and a count of the rest, never its titles, text or links', async () => {
  const corpus = await loadCorpus();
  const lib = fakeLibrary();
  const member = await silent(() => bridgeSearch(input({ member: true }), { env: LIB_ENV, deps: { fetchImpl: lib.fetchImpl } }));
  const out = await silent(() => bridgeSearch(input({ member: false }), { env: LIB_ENV, deps: { fetchImpl: fakeLibrary().fetchImpl } }));
  assert.equal(out.reason, 'members_only');
  assert.ok(out.locked > 0);
  assert.ok(out.lockedKinds.includes('file'), out.lockedKinds.join(','));
  assert.ok(out.lockedKinds.every((k) => ['note', 'video', 'question', 'guide', 'file'].includes(k)));
  assert.ok(out.items.every((it) => it.kind === 'wiki'), out.items.map((it) => it.kind).join(','));
  const text = JSON.stringify(out);
  for (const held of member.items.filter((it) => it.kind !== 'wiki')) {
    assert.ok(!text.includes(held.title), `held title leaked: ${held.title}`);
    if (held.url) assert.ok(!text.includes(held.url), `held link leaked: ${held.url}`);
  }
  assert.ok(!text.includes(lib.doc.slug) && !text.includes('LIBPAGE-MARKER'), 'nothing of the library page');
  // a wiki section's text is its body as the public page prints it, without the claims the app adds
  let withClaims = 0;
  for (const it of out.items) {
    const doc = corpus.docs.find((d) => d.kind === 'wiki' && it.url?.endsWith(`#${d.sectionId}`) && it.title === d.title);
    assert.ok(doc, `${it.url} is a VetWiki section`);
    const claims = doc.text.slice(doc.bodyChars).split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()).filter((c) => c.length > 30);
    if (claims.length) withClaims++;
    for (const c of claims) assert.ok(!it.text.includes(c.slice(0, 30)), `a claim reached a signed-out asker: ${c}`);
  }
  assert.ok(withClaims > 0, 'the sections found have claims to leave out');
  // a question nothing answers holds nothing back and says no reason
  const none = await silent(() => bridgeSearch(input({ query: 'qwertyuiop zxcvbnm', member: false }), { env: {}, deps: {} }));
  assert.deepEqual([none.items, none.locked, none.lockedKinds, none.reason, none.covered], [[], 0, [], undefined, false]);
});

test('a signed-out count waits for the library only a moment, then stops it; a member waits for the pages', async () => {
  await loadCorpus();
  // the fake library's search answers after a second (the bridge's own limit is 1.2 s)
  const slow = () => {
    const lib = fakeLibrary();
    const state = { aborted: false };
    state.fetchImpl = (url, init = {}) => (String(url).includes('/rpc/library_search')
      ? new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve(lib.fetchImpl(url, init)), 1000);
        init.signal?.addEventListener('abort', () => { state.aborted = true; clearTimeout(timer); reject(init.signal.reason); });
      })
      : lib.fetchImpl(url, init));
    return state;
  };
  const a = slow();
  const timings = {};
  const t0 = Date.now();
  const out = await silent(() => bridgeSearch(input({ member: false }), { env: LIB_ENV, deps: { fetchImpl: a.fetchImpl }, timings }));
  const took = Date.now() - t0;
  assert.ok(took < 1000, `answered in ${took} ms, before the library`);
  assert.equal(timings.cut, true);
  assert.ok(a.aborted, 'the library search was stopped');
  assert.ok(out.items.length && out.items.every((it) => it.kind === 'wiki'), out.items.map((it) => it.kind).join(','));
  assert.ok(!out.lockedKinds.includes('file'), out.lockedKinds.join(','));
  assert.ok(Number.isInteger(timings.scan) && Number.isInteger(timings.corpus));
  const member = await silent(() => bridgeSearch(input({ member: true }), { env: LIB_ENV, deps: { fetchImpl: slow().fetchImpl } }));
  assert.ok(member.items.some((it) => it.kind === 'file'), member.items.map((it) => it.kind).join(','));
});

test('the library ranks with what it is given later exactly as with what it is given up front', async () => {
  const io = { env: LIB_ENV, fetchImpl: fakeLibrary().fetchImpl, bearer: 'service-key' };
  let asked = 0;
  const specificity = () => { asked += 1; return 0.05; };
  const turn = { terms: ['parvovirus', 'fluid therapy'], needles: [] };
  const now = await findFiles({ ...turn, specificity }, io);
  const before = asked;
  const later = await findFiles({ ...turn, ranking: Promise.resolve({ specificity }) }, io);
  assert.ok(before > 0 && asked === 2 * before, `the late specificity was asked as often (${before}, ${asked - before})`);
  assert.deepEqual(later, now);
});

test('a course note that answers is not cut by the wiki: the best of each kind leads', async () => {
  // two wiki articles that say the asked words often, one note that says them twice
  const say = (n) => Array(n).fill('glorptase frobnitz cascade').join(' ');
  const wiki = (topic, i) => ({ kind: 'wiki', group: `w:bio--${topic}`, subject: 'bio', topic, sectionId: `${topic}-${i}`, title: `Wiki ${topic}`, heading: `${topic} ${i}`, text: say(8), bodyChars: 500 });
  const docs = [wiki('a', 1), wiki('a', 2), wiki('b', 1), wiki('b', 2),
    { kind: 'note', group: 'n:bio--lect', subject: 'bio', topic: 'lect', title: 'Lecture note', heading: 'Glorptase', text: say(2) },
    { kind: 'note', group: 'n:bio--other', subject: 'bio', topic: 'other', title: 'Unrelated', heading: 'x', text: 'nothing asked here at all, only filler words' }];
  const corpus = { docs, index: new TextIndex(docs) };
  const run = (max) => silent(() => bridgeSearch(input({ query: 'glorptase frobnitz cascade', member: true, max }), { env: {}, deps: { loadCorpus: async () => corpus } }));
  const out = await run(3);
  assert.deepEqual(out.items.map((it) => it.kind), ['wiki', 'wiki', 'note']);
  assert.equal(out.items[2].title, 'Lecture note');
  // the rest keep their order by score after the lead
  assert.deepEqual((await run(5)).items.map((it) => `${it.kind}:${it.subtitle}`), ['wiki:a 1', 'wiki:a 2', 'note:Glorptase', 'wiki:b 1', 'wiki:b 2']);
});

test('every source says how relevant it is, 0 to 1 and alike for any question; a signed-out asker gets the best held one as a bare number', async () => {
  assert.equal(relevance(0), 0);
  assert.equal(relevance(RELEVANT_AT), 0.5);
  assert.ok(relevance(80) > 0.7 && relevance(80) < 1 && relevance(RELEVANT_AT / 2) < 0.5);
  assert.deepEqual([relevance(-3), relevance(NaN), relevance(undefined)], [0, 0, 0]);
  assert.ok(relevance(30) > relevance(29.9), 'more score is never less relevant');
  // one wiki section, a lecture note that says the words six times and one that says them once
  const say = (n) => Array(n).fill('glorptase frobnitz cascade').join(' ');
  const docs = [
    { kind: 'wiki', group: 'w:bio--a', subject: 'bio', topic: 'a', sectionId: 'a-1', title: 'Wiki a', heading: 'a 1', text: say(3), bodyChars: 400 },
    { kind: 'note', group: 'n:bio--strong', subject: 'bio', topic: 'strong', title: 'Strong note', heading: 'Glorptase', text: say(6) },
    { kind: 'note', group: 'n:bio--weak', subject: 'bio', topic: 'weak', title: 'Weak note', heading: 'Passing', text: say(1) },
    { kind: 'note', group: 'n:bio--other', subject: 'bio', topic: 'other', title: 'Unrelated', heading: 'x', text: 'nothing asked here at all, only filler words' },
  ];
  const corpus = { docs, index: new TextIndex(docs) };
  const run = (over) => silent(() => bridgeSearch(input({ query: 'glorptase frobnitz cascade', max: 8, ...over }), { env: {}, deps: { loadCorpus: async () => corpus } }));
  const member = await run({ member: true });
  const byTitle = Object.fromEntries(member.items.map((it) => [it.title, it.score]));
  assert.ok(member.items.every((it) => typeof it.score === 'number' && it.score > 0 && it.score < 1), JSON.stringify(byTitle));
  assert.ok(byTitle['Strong note'] > byTitle['Weak note'], JSON.stringify(byTitle));
  assert.ok(!('Unrelated' in byTitle));
  const out = await run({ member: false });
  assert.deepEqual(out.items.map((it) => it.title), ['Wiki a']);
  assert.equal(typeof out.items[0].score, 'number');
  assert.equal(out.locked, 2);
  assert.equal(out.lockedScore, byTitle['Strong note'], 'the best held source, as a number');
  const text = JSON.stringify(out);
  assert.ok(!/Strong note|Weak note/.test(text), 'a score is not a title');
  // nothing held back: no score either; a member's answer carries none (it holds nothing back)
  assert.equal((await silent(() => bridgeSearch(input({ query: PARVO, member: true, max: 2 }), { env: {}, deps: {} }))).lockedScore, undefined);
  const openOnly = { docs: docs.slice(0, 1), index: new TextIndex(docs.slice(0, 1)) };
  const wikiOnly = await silent(() => bridgeSearch(input({ query: 'glorptase frobnitz cascade', member: false }), { env: {}, deps: { loadCorpus: async () => openOnly } }));
  assert.deepEqual([wikiOnly.locked, wikiOnly.lockedScore, wikiOnly.reason], [0, undefined, undefined]);
  // a library page reads as a share of its own scale and joins the held sources' best
  const lib = await silent(() => bridgeSearch(input({ member: true }), { env: LIB_ENV, deps: { fetchImpl: fakeLibrary().fetchImpl } }));
  const file = lib.items.find((it) => it.kind === 'file');
  assert.ok(file && file.score > 0 && file.score <= 1, JSON.stringify(file?.score));
});

test('the text stays within the asked size, numbered in order', async () => {
  const out = await silent(() => bridgeSearch(input({ member: true, max: 3, chars: 1000 }), { env: {}, deps: {} }));
  assert.ok(out.items.length >= 1 && out.items.length <= 3);
  assert.ok(out.items.reduce((n, it) => n + it.text.length, 0) <= 1000);
  assert.deepEqual(out.items.map((it) => it.n), out.items.map((_, i) => i + 1));
});

// ── out ─────────────────────────────────────────────────────────────

const atheneItems = [
  { n: 1, kind: 'athene', title: 'กิจกรรมสโมสรนิสิต ปีการศึกษา 2569 🎉', url: 'https://cuvetsmo.com/events', snippet: 'รับน้อง กีฬาสี ค่ายอาสา', text: 'สโมสรนิสิตจัดกิจกรรมรับน้อง กีฬาสีคณะ และค่ายอาสาพัฒนาชนบท' },
  { n: 2, kind: 'athene', title: 'ไม่มีลิงก์ปลอดภัย', url: 'http://cuvetsmo.com/x', snippet: 'x', text: 'x' },
  { n: 3, kind: 'athene', title: '', url: 'https://cuvetsmo.com/empty', snippet: '', text: 'ไม่มีชื่อ' },
  { n: 4, kind: 'athene', title: 'ประกาศคณะ', url: 'https://cuvetsmo.com/news/1', snippet: 'ประกาศ', text: 'ประกาศของคณะ' },
  { n: 5, kind: 'athene', title: 'ระเบียบสโมสร', url: 'https://cuvetsmo.com/rules', snippet: 'ระเบียบ', text: 'ระเบียบของสโมสร' },
  { n: 6, kind: 'athene', title: 'เกินจำนวน', url: 'https://cuvetsmo.com/more', snippet: 'อีก', text: 'อีกแหล่ง' },
];
const atheneSays = (status = 200, body = { ok: true, covered: true, ms: 40, items: atheneItems }) => async (url, init) => {
  assert.equal(String(url), ATHENE_URL);
  assert.equal(init.headers['x-athene-bridge'], KEY);
  assert.equal(JSON.parse(init.body).bridge.op, 'search');
  return status === 200 ? Response.json(body) : new Response('{"error":"no"}', { status, headers: { 'content-type': 'application/json' } });
};

test('Athene\'s answer becomes clean sources; anything else is none, silently', async () => {
  const env = { ATHENE_VETMOCK_BRIDGE_KEY: KEY };
  const a = await askAthene(CLUB, { env, fetchImpl: atheneSays() });
  assert.equal(a.status, 200);
  assert.equal(a.covered, true);
  assert.deepEqual(a.items.map((s) => s.title), ['กิจกรรมสโมสรนิสิต ปีการศึกษา 2569', 'ประกาศคณะ', 'ระเบียบสโมสร'], 'no http link, no blank title, three at most, no emoji');
  assert.ok(a.items.every((s) => s.kind === 'athene' && s.url.startsWith('https://') && s.context && s.snippet));

  let asked = 0;
  const off = await askAthene(CLUB, { env: {}, fetchImpl: async () => { asked++; return Response.json({}); } });
  assert.deepEqual([off.status, off.items, asked], ['off', [], 0], 'no key: Athene is never asked');
  for (const [name, fetchImpl, status] of [
    ['401', atheneSays(401), 401],
    ['404, not deployed yet', atheneSays(404), 404],
    ['the old streaming reply', async () => new Response('data: {}\n\n', { headers: { 'content-type': 'text/event-stream' } }), 'not-json'],
    ['ok false', async () => Response.json({ ok: false }), 'not-json'],
    ['dropped', async () => { throw new TypeError('fetch failed'); }, 'error'],
  ]) {
    const r = await askAthene(CLUB, { env, fetchImpl });
    assert.deepEqual([r.status, r.items, r.covered], [status, [], false], name);
  }
  // no answer in time: given up at the limit, not waited for
  const t0 = Date.now();
  const slow = await askAthene(CLUB, { env, timeoutMs: 60, fetchImpl: (url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
  }) });
  assert.equal(slow.status, 'timeout');
  assert.ok(Date.now() - t0 < 1000);
});

test('asked for the club, the faculty or what the corpus misses; not for a vet question it covers', () => {
  assert.equal(wantsAthene(CLUB, true), true);
  assert.equal(wantsAthene('ขั้นตอนลงทะเบียนเรียนของคณะ', true), true);
  assert.equal(wantsAthene('อาการของโรคไข้หัดสุนัขมีอะไรบ้าง', true), false);
  assert.equal(wantsAthene('โรคติดต่อระหว่างสัตว์และคนมีอะไรบ้าง', true), false, 'โรคติดต่อ is not a contact');
  assert.equal(wantsAthene('อะไรก็ได้ที่ไม่มีในคลัง', false), true);
});

/** One answer turn with the planner, the writer and Athene stubbed; the writer's prompt is kept. */
async function turn(question, { athene, env = { DEEPSEEK_API_KEY: 'test', ATHENE_VETMOCK_BRIDGE_KEY: KEY } }) {
  const events = [];
  const writer = [];
  let atheneCalls = 0;
  const fetchImpl = async (url, init) => {
    if (String(url).includes('api.deepseek.com')) {
      writer.push(String(init.body));
      return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: 'สโมสรมีกิจกรรมรับน้องและกีฬาสี [1]' } }] })}\n\ndata: [DONE]\n\n`, { headers: { 'content-type': 'text/event-stream' } });
    }
    if (String(url) === ATHENE_URL) { atheneCalls++; return athene(url, init); }
    throw new Error(`unexpected ${url}`);
  };
  await silent(() => runChat({ messages: [{ role: 'user', content: question }], image: null, question }, {
    send: (event, data) => { events.push({ event, data }); return true; },
    env,
    deps: { chat: async () => ({ ok: true, text: JSON.stringify({ intent: 'answer', query_th: question, terms_en: [], subjects: [] }) }), fetchImpl, kv: { get: async () => null, set: async () => {} } },
  }));
  return { sources: events.find((e) => e.event === 'sources')?.data, last: events.at(-1)?.event, writer: writer.join('\n'), atheneCalls };
}

test('in an answer, Athene\'s sources are cited as the club\'s, and its silence changes nothing', async () => {
  const merged = await turn(CLUB, { athene: atheneSays() });
  assert.equal(merged.last, 'done');
  assert.equal(merged.sources.covered, true);
  const club = merged.sources.items.filter((s) => s.kind === 'athene');
  assert.deepEqual(club.map((s) => s.title), ['กิจกรรมสโมสรนิสิต ปีการศึกษา 2569', 'ประกาศคณะ', 'ระเบียบสโมสร']);
  assert.ok(merged.sources.items.length <= 8);
  assert.match(merged.writer, /ข้อมูลจากสโมสรนิสิตคณะสัตวแพทยศาสตร์ จุฬาฯ/, 'the source block names the club');
  assert.match(merged.writer, /ไม่ได้อยู่ในคลังของ VetMock/, 'and the writer is told it is not VetMock\'s');

  for (const [name, athene] of [['404', atheneSays(404)], ['dropped', async () => { throw new TypeError('fetch failed'); }]]) {
    const quiet = await turn(CLUB, { athene });
    assert.equal(quiet.last, 'done', name);
    assert.ok(!quiet.sources.items.some((s) => s.kind === 'athene'), name);
  }
  const off = await turn(CLUB, { athene: atheneSays(), env: { DEEPSEEK_API_KEY: 'test' } });
  assert.equal(off.atheneCalls, 0, 'no key: never asked');
  const vet = await turn('อาการของโรคไข้หัดสุนัขมีอะไรบ้าง', { athene: atheneSays() });
  assert.equal(vet.atheneCalls, 0, 'a vet question the corpus covers does not wait on Athene');
  assert.ok(vet.sources.covered);
});

test('the admin status card asks Athene a real question', async () => {
  const run = async (env, fetchImpl) => (await silent(() => runChecks({ env, fetchImpl, synth: async () => 4096, limit: async () => ({ ok: true }), mic: async () => true })))
    .find((c) => c.id === 'athene');
  assert.equal((await run({}, async () => { throw new Error('offline'); })).state, 'off');
  const ok = await run({ ATHENE_VETMOCK_BRIDGE_KEY: KEY }, async (url, init) => (String(url) === ATHENE_URL ? atheneSays()(url, init) : Promise.reject(new Error('offline'))));
  assert.equal(ok.state, 'ok', ok.detail);
  const down = await run({ ATHENE_VETMOCK_BRIDGE_KEY: KEY }, async (url, init) => (String(url) === ATHENE_URL ? atheneSays(401)(url, init) : Promise.reject(new Error('offline'))));
  assert.equal(down.state, 'down');
  assert.match(down.fix, /ATHENE_VETMOCK_BRIDGE_KEY/);
  assert.ok(!JSON.stringify([ok, down]).includes(KEY), 'the key never leaves the server');
});
