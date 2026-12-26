// Every page of every document as a picture, text and figures (docs/PAGE-LAYERS.md): who may ask, and what is drawn when it is not there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { documentPages, hasPages, loadPageLayers, pagePicture, readDirectory, resetPageLayers } from '../../src/lib/page-layers.js';
import { layersBase, pageDirectory, pageLines, pagePictureUrl, pageRecord } from '../../api/_lib/page-layers.js';
import { resetChulaGate } from '../../api/_lib/chula-gate.js';

const BASE = 'https://slides.vetmock.com/e/0123456789abcdef0123456789abcdef';
const HAVE = 'aaaaaaaa11112222'; const NOT = 'bbbbbbbb11112222';
const REC = { v: 1, n: 2, p: [[1280, 720, [], true], [1280, 960, [[500, 250, 375, 500]], false]] };
const at = async () => BASE;

test('the list is read whole or not at all', () => {
  assert.deepEqual([...readDirectory('aaaaaaaabbbbbbbb\n')], ['aaaaaaaa', 'bbbbbbbb']);
  for (const wrong of ['', null, '<!doctype html>', 'aaaaaaaabbbb', 'AAAAAAAA']) assert.equal(readDirectory(wrong).size, 0, String(wrong));
});

test('a picture has an address only for a page that is there, and the list is asked for once', async () => {
  resetPageLayers();
  assert.equal(pagePicture(HAVE, 3, 'full', { base: BASE }), null, 'before the list is here nothing is drawn');
  let asked = 0;
  const fetchImpl = async (url) => { asked += 1; assert.equal(url, '/api/evidence-pass?pages=all'); return Response.json({ base: BASE, pages: HAVE.slice(0, 8) }); };
  assert.deepEqual(await Promise.all([loadPageLayers({ fetchImpl, base: at }), loadPageLayers({ fetchImpl, base: at })]), [true, true]);
  await loadPageLayers({ fetchImpl, base: at });
  assert.equal(asked, 1);
  assert.equal(pagePicture(HAVE, 3, 'full', { base: BASE }), `${BASE}/${HAVE}/p003.webp`);
  assert.equal(pagePicture(HAVE, 112, 'small', { base: BASE }), `${BASE}/${HAVE}/t112.webp`);
  for (const [sha, page] of [[NOT, 1], [HAVE, 0], [HAVE, 1.5], [HAVE, '3'], [null, 1], ['../../x', 1]]) assert.equal(pagePicture(sha, page, 'full', { base: BASE }), null);
  assert.equal(hasPages(HAVE, { base: `${BASE}ff` }), false, 'the folder moved: the list belongs to the old one');
  assert.equal(hasPages(HAVE, { base: null }), false, 'signed out');
});

test('without an address, a list or a connection there is no picture, and it can be asked again', async () => {
  resetPageLayers();
  assert.equal(await loadPageLayers({ base: async () => null, fetchImpl: () => assert.fail('nobody is asked for a visitor') }), false);
  assert.equal(await loadPageLayers({ base: at, fetchImpl: async () => { throw new TypeError('offline'); } }), false);
  assert.equal(await loadPageLayers({ base: at, fetchImpl: async () => Response.json({ base: BASE, pages: null }) }), false, 'the folder has no list yet');
  assert.equal(await loadPageLayers({ base: at, fetchImpl: async () => Response.json({ pages: HAVE.slice(0, 8) }) }), true);
});

test('the figures of a document: asked for once, and a failure is not kept', async () => {
  resetPageLayers();
  await loadPageLayers({ base: at, fetchImpl: async () => Response.json({ pages: HAVE.slice(0, 8) }) });
  assert.equal(await documentPages(NOT, { base: BASE, fetchImpl: () => assert.fail('not on the list') }), null);
  assert.equal(await documentPages(HAVE, { base: BASE, fetchImpl: async () => new Response('', { status: 503 }) }), null);
  const pages = await documentPages(HAVE, { base: BASE, fetchImpl: async (url) => { assert.equal(url, `/api/evidence-pass?pages=${HAVE}`); return Response.json({ pages: REC }); } });
  assert.deepEqual(pages[1], { page: 2, w: 1280, h: 960, clean: false, figures: [{ x: 500, y: 250, w: 375, h: 500 }] });
  assert.equal(await documentPages(HAVE, { base: BASE, fetchImpl: () => assert.fail('kept') }), pages);
});

test('the server reads the same folder, and a slow or missing one is no answer rather than an error', async () => {
  const env = { EVIDENCE_BASE: `${BASE}/` };
  const from = (body, status = 200) => async (url) => { from.url = url; return typeof body === 'string' ? new Response(body, { status }) : Response.json(body, { status }); };
  assert.equal(layersBase({ EVIDENCE_BASE: 'https://elsewhere.example/e/1' }), null);
  assert.equal(await pageDirectory({ env, fetchImpl: from('aaaaaaaa') }), 'aaaaaaaa');
  assert.equal(from.url, `${BASE}/have.txt`);
  assert.deepEqual(await pageRecord(HAVE, { env, fetchImpl: from(REC) }), REC);
  assert.equal(await pageRecord('../secret', { env, fetchImpl: () => assert.fail('only a hash names a document') }), null);
  assert.equal(await pageRecord(HAVE, { env, fetchImpl: from('', 404) }), null);
  assert.equal(await pageRecord(HAVE, { env, fetchImpl: async () => { throw new Error('timeout'); } }), null);
  assert.deepEqual(await pageLines(HAVE, 1, { env, fetchImpl: from({ v: 1, p: [[[10, 20, 300, 40, 'Rumen']]] }) }), [{ x: 10, y: 20, w: 300, h: 40, words: 'Rumen' }]);
  assert.equal(await pageLines(HAVE, 9, { env, fetchImpl: from({ v: 1, p: [[]] }) }), null);
  assert.equal(pagePictureUrl(HAVE, 7, { env, small: true }), `${BASE}/${HAVE}/t007.webp`);
  assert.equal(pagePictureUrl(HAVE, 7, { env: {} }), null);
});

test('/api/evidence-pass?pages= answers members only', async () => {
  const previous = { ...process.env }; const realFetch = globalThis.fetch;
  const { sessionToken } = await import('../helpers/supabase-jwt.mjs');
  const MEMBER = sessionToken('https://x.supabase.co', { sub: 'u1' }); const OTHER = sessionToken('https://x.supabase.co', { sub: 'u2' });
  Object.assign(process.env, { VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'anon-key-0123456789abcdef', EVIDENCE_BASE: BASE });
  const folder = [];
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith(BASE)) { folder.push(String(url).slice(BASE.length)); return String(url).endsWith('have.txt') ? new Response('aaaaaaaa') : Response.json(REC); }
    const member = init.headers.Authorization.slice(7) === MEMBER;
    return Response.json({ enforce: true, signed_in: true, member, uid: member ? 'u1' : 'u2' });
  };
  const call = async (query, token) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); }, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; } };
    const { default: handler } = await import('../../api/evidence-pass.js');
    resetChulaGate();
    await handler({ method: 'GET', url: `/api/evidence-pass${query}`, headers: { authorization: `Bearer ${token}` } }, res);
    return res;
  };
  try {
    const refused = await call('?pages=all', OTHER);
    assert.equal(refused.statusCode, 403);
    assert.deepEqual(folder, [], 'the folder is not even read for someone outside');
    assert.deepEqual((await call('', MEMBER)).body, { base: BASE }, 'who asks only for the address gets only that');
    assert.deepEqual((await call('?pages=all', MEMBER)).body, { base: BASE, pages: 'aaaaaaaa' });
    assert.deepEqual((await call(`?pages=${HAVE}`, MEMBER)).body, { base: BASE, pages: REC });
    assert.deepEqual((await call('?pages=../x', MEMBER)).body, { base: BASE, pages: null });
    assert.deepEqual(folder, ['/have.txt', `/${HAVE}/pages.json`]);
  } finally {
    globalThis.fetch = realFetch;
    for (const k of Object.keys(process.env)) if (!(k in previous)) delete process.env[k];
    Object.assign(process.env, previous);
    resetChulaGate();
  }
});

test('the picture answer evidence shows and the picture of the page are one file', () => {
  const evidence = readFileSync(new URL('../../scripts/evidence/pages.py', import.meta.url), 'utf8');
  const layers = readFileSync(new URL('../../scripts/page-layers.py', import.meta.url), 'utf8');
  const [, width, side, quality] = layers.match(/WIDTH, LONG_SIDE, QUALITY = (\d+), (\d+), (\d+)/);
  assert.match(evidence, new RegExp(`^WIDTH = ${width}\\b`, 'm'));
  assert.match(evidence, new RegExp(`^LONG_SIDE = ${side}\\b`, 'm'));
  assert.match(evidence, new RegExp(`^QUALITY = ${quality}\\b`, 'm'));
  assert.match(layers, /text_status is distinct from 'pii_held'/, 'a document held for personal data is never drawn');
  assert.match(layers, /status in \('public', 'restricted'\)/, 'every document the library opens for a member');
});

test('both sites that draw a page are allowed to by their own policy', () => {
  for (const file of ['../../vercel.json', '../../ai/vercel.json']) {
    const site = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
    const policy = site.headers.find((h) => h.source === '/(.*)').headers.find((h) => h.key === 'Content-Security-Policy').value;
    const images = policy.match(/img-src ([^;]*)/)[1].split(' ');
    assert.ok(images.includes('https:') || images.includes('https://slides.vetmock.com'), `${file}: ${images.join(' ')}`);
  }
});
