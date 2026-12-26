// ============================================================
// library-doc-open — how a library document reaches the student (1 Nov 2026)
// ============================================================
// Walked on vetmock.com in six browser profiles:
//   • the reader kept a shelf deck in App state only, so a reload, browser
//     Forward or iOS reloading a killed tab landed on the empty "เปิด PDF"
//     page: the deck is now named in the reader's address;
//   • 214 Word, PowerPoint and Excel files went out as an
//     application/octet-stream attachment, because "openxmlformats" matched
//     the html/xml guard;
//   • the 61 library videos answered a byte range with the whole file and
//     Accept-Ranges: none, and Safari on iPhone and iPad plays media only from
//     a server that answers ranges with 206.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import { finished } from 'node:stream/promises';
import handler, { contentHeaders, sliceBody } from '../../api/library-blob.js';
import { mintBlobToken } from '../../api/_lib/blob-token.js';
import { readerTarget, readerUrl, viewForAppPath } from '../../src/lib/view-route.js';
import { contentHitRows, downloadDocFile, missingDocReason, openDocInTab, openDocOrOffer, prefetchDocUrl, readerPayload, resolveDocUrl } from '../../src/lib/library.js';
import { vcaLibraryDocs } from '../../src/lib/vca-library.js';
import { VCA_MATERIALS } from '../../src/data/vca-materials.js';
import { setDirectStorage } from '../../api/library-blob.js';
// These pin the REST route (storage ignores Range); the signed S3 route is
// tested in library-blob-ranges.test.mjs.
setDirectStorage(false);

test('the reader address names the deck, and a link may ask for a page', () => {
  assert.equal(viewForAppPath('/app/tools/pdf'), 'pdf-annotate');
  assert.equal(readerUrl('fiqc-sp-e1-2-8303d4'), '/app/tools/pdf?doc=fiqc-sp-e1-2-8303d4');
  assert.equal(readerUrl('fiqc-sp-e1-2-8303d4', 8), '/app/tools/pdf?doc=fiqc-sp-e1-2-8303d4&page=8');
  assert.equal(readerUrl('deck', 1), '/app/tools/pdf?doc=deck', 'page 1 is where a deck opens anyway');
  // Thai slugs are real (library-file accepts them): they survive the round trip.
  const thai = 'fiqc-ml-acfs-1-การควบคุมคุณภาพ-2a322b';
  assert.deepEqual(readerTarget(new URL(readerUrl(thai, 3), 'https://vetmock.com').search), { slug: thai, page: 3 });
  assert.deepEqual(readerTarget('?doc=deck&page=0'), { slug: 'deck', page: null });
  assert.deepEqual(readerTarget('?doc=deck&page=2.5'), { slug: 'deck', page: null });
  for (const bad of ['', '?doc=', '?doc=../etc', '?doc=Deck', '?doc=a%20b', '?q=deck', '?doc=-x']) {
    assert.equal(readerTarget(bad), null, `${bad} names no deck`);
  }
});

test('a VetMock AI link carries its open ticket to the reader, and only a well-formed one', () => {
  const ticket = { vt: 'Ab_-'.repeat(10) + 'xyz', ve: 1900000000 };
  const link = readerUrl('deck', 4, ticket);
  assert.equal(link, `/app/tools/pdf?doc=deck&page=4&vt=${ticket.vt}&ve=1900000000`);
  assert.deepEqual(readerTarget(new URL(link, 'https://vetmock.com').search), { slug: 'deck', page: 4, ticket });
  for (const bad of ['&vt=short&ve=1900000000', `&vt=${ticket.vt}`, `&vt=${ticket.vt}&ve=soon`, `&vt=${ticket.vt}<x>&ve=1900000000`]) {
    assert.deepEqual(readerTarget(`?doc=deck${bad}`), { slug: 'deck', page: null }, `${bad} is no ticket`);
  }
});

test('a deck the reader address names but a guest\'s shelf lacks says whether it needs a sign-in', async (t) => {
  // A guest's shelf holds public rows only, so a login-only deck looked
  // "removed" (general review, 1 Nov 2026).
  const stores = (keys = []) => ({ length: keys.length, key: (i) => keys[i] ?? null });
  globalThis.localStorage = stores();
  globalThis.sessionStorage = stores();
  t.after(() => { delete globalThis.localStorage; delete globalThis.sessionStorage; });
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (url) => { asked.push(url); return new Response('{"error":"login_required"}', { status: 401 }); });
  assert.match(await missingDocReason('login-only-deck'), /ต้องเข้าสู่ระบบ/);
  assert.equal(asked[0], '/api/library-file?slug=login-only-deck');
  t.mock.method(globalThis, 'fetch', async () => new Response('{"error":"not_found"}', { status: 404 }));
  assert.match(await missingDocReason('gone'), /ไม่พบไฟล์นี้ในคลังแล้ว/);
  // Signed in, the row lookup already saw what this account may read.
  globalThis.localStorage = stores(['sb-project-auth-token']);
  let called = false;
  t.mock.method(globalThis, 'fetch', async () => { called = true; return new Response('', { status: 401 }); });
  assert.match(await missingDocReason('gone'), /ไม่พบไฟล์นี้ในคลังแล้ว/);
  assert.equal(called, false);
});

test('a deck the reader found mints its link with the ticket a VetMock AI link carried', async (t) => {
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (url) => { asked.push(url); return Response.json({ url: '/api/library-blob?t=minted' }); });
  const ticket = { vt: 'v'.repeat(43), ve: 1900000000 };
  const payload = readerPayload({ slug: 'ticketed-deck', title: 'Deck', storage_provider: 'r2', status: 'public' }, { page: 3, ticket });
  assert.equal(await payload.resolve(), '/api/library-blob?t=minted');
  assert.equal(asked[0], `/api/library-file?slug=ticketed-deck&vt=${ticket.vt}&ve=1900000000`);
  // Without a ticket, the mint asks as it always did.
  await readerPayload({ slug: 'plain-deck', title: 'Deck', storage_provider: 'r2', status: 'public' }).resolve();
  assert.equal(asked[1], '/api/library-file?slug=plain-deck');
  // A deck the reader could not find asks the server by slug alone.
  await resolveDocUrl({ slug: 'unlisted-deck', storage_provider: 'r2', ticket });
  assert.equal(asked[2], `/api/library-file?slug=unlisted-deck&vt=${ticket.vt}&ve=1900000000`);
});

test('a link is asked for once in its life, and again when the server refuses it, near its end, or offline', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_790_000_000_000 });
  const asked = [];
  let life = 3600;
  t.mock.method(globalThis, 'fetch', async (url) => { asked.push(url); return Response.json({ url: `/api/library-blob?t=${asked.length}`, expiresIn: life }); });
  const open = (slug, more = {}) => readerPayload({ slug, title: 'Deck', storage_provider: 'r2', status: 'public' }, more);

  assert.equal(await open('kept').resolve(), '/api/library-blob?t=1');
  t.mock.timers.tick(54 * 60_000);
  prefetchDocUrl({ slug: 'kept', storage_provider: 'r2', status: 'public' });
  assert.equal(await open('kept').resolve(), '/api/library-blob?t=1', 'opened again within the hour');
  assert.equal(asked.length, 1, 'a finger on the card asks for nothing either');

  // Offline the kept link leads nowhere; the mint's failure leads to the copy on the device.
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
  try { await open('kept').resolve(); } finally { Object.defineProperty(globalThis, 'navigator', nav); }
  assert.equal(asked.length, 2);

  t.mock.timers.tick(56 * 60_000);
  await open('kept').resolve();
  assert.equal(asked.length, 3, 'nobody is handed a link in its last five minutes');

  open('kept').forget();
  await open('kept').resolve();
  assert.equal(asked.length, 4, 'a refused link is not offered again');

  // A ticket's link belongs to that ticket, and a link that does not say how long it lives is not kept.
  await open('ticketed', { ticket: { vt: 'v'.repeat(43), ve: 1900000000 } }).resolve();
  await open('ticketed').resolve();
  assert.equal(asked.length, 6);
  life = undefined;
  await open('silent').resolve();
  await open('silent').resolve();
  assert.equal(asked.length, 8);
});

test('a text match inside any PDF a VCA card groups is shown and opens that file', () => {
  // 146 VCA copies are not their card's own file; 1 of the 8 archive matches
  // for "diagnosis" on vetmock.com (1 Nov 2026) was one, and it never showed.
  const cards = vcaLibraryDocs(VCA_MATERIALS);
  const card = cards.find((c) => (c.source_files || []).some((f) => (f.backups || []).some((b) => b.mime === 'application/pdf' && b.slug !== c.slug)));
  assert.ok(card, 'the shelf still has a card that groups more than one PDF');
  const other = card.source_files.flatMap((f) => f.backups || []).find((b) => b.mime === 'application/pdf' && b.slug !== card.slug);
  const hits = contentHitRows([{ slug: card.slug, page: 2 }, { slug: other.slug, page: 7 }, { slug: 'not-on-the-shelf', page: 1 }], [card]);
  assert.deepEqual(hits.map((h) => h.slug), [card.slug, other.slug], 'nothing outside the shelf\'s filters, nothing grouped dropped');
  assert.equal(hits[1].doc.slug, other.slug, 'the match opens the file it was found in');
  assert.equal(hits[1].doc.range_supported, true, 'and reads it by range, as the card itself does');
  assert.deepEqual(contentHitRows([{ slug: other.slug, page: 7 }], []), [], 'a card the filters hide hides its files too');
});

// ── Opening a file in a tab, saving it ────────────────────────────────────

function page(t, { tab = true } = {}) {
  const calls = [];
  const clicked = [];
  const win = { opener: {}, location: { replace: (u) => calls.push(['tab', u]) }, close: () => calls.push(['close']) };
  globalThis.window = {
    location: { href: 'https://vetmock.com/app/library', origin: 'https://vetmock.com', assign: (u) => calls.push(['here', u]) },
    open: (u, target) => { calls.push(['open', u, target]); return tab ? win : null; },
  };
  globalThis.document = {
    createElement: () => ({ click() { clicked.push({ href: this.href, download: this.download }); }, remove() {} }),
    body: { appendChild() {} },
  };
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  return { calls, clicked, win };
}

test('a file opens in the tab opened inside the tap, or here when the browser gives no tab', async (t) => {
  const { calls, win } = page(t);
  const opening = openDocInTab(async () => '/api/library-blob?t=x&s=y');
  assert.deepEqual(calls, [['open', '', '_blank']], 'the tab is asked for before the mint, inside the tap');
  await opening;
  assert.equal(win.opener, null);
  assert.deepEqual(calls.at(-1), ['tab', '/api/library-blob?t=x&s=y']);
  // An in-app browser or a blocker gives no tab: asking again after the mint
  // was refused without a word, so the file opens here instead.
  const refused = page(t, { tab: false });
  await openDocInTab(async () => '/api/library-blob?t=x&s=y');
  assert.deepEqual(refused.calls, [['open', '', '_blank'], ['here', '/api/library-blob?t=x&s=y']]);
  // A failed mint closes the empty tab and says why.
  const failed = page(t);
  await assert.rejects(openDocInTab(async () => { throw new Error('ไม่พบไฟล์นี้ในคลังแล้ว อาจถูกนำออกไป'); }), /ไม่พบไฟล์/);
  assert.deepEqual(failed.calls.at(-1), ['close']);
});

// A document picked in the search palette: a blocked tab together with a
// failed lookup sent the student to the shelf without a word. They now end
// with the document, or a retry, or the shelf with that document searched.
test('a palette document with a blocked tab and a failed lookup is never a silent redirect', async (t) => {
  const asked = [];
  const shelf = [];
  const fails = () => { throw new Error('ลิงก์หมดอายุ'); };

  // Blocked tab, link found: the file opens here.
  const blocked = page(t, { tab: false });
  assert.equal(await openDocOrOffer(async () => '/api/library-blob?t=x', {
    title: 'สไลด์ FIQC', ask: async (title) => { asked.push(title); return false; }, toShelf: (title) => shelf.push(title),
  }), 'opened');
  assert.deepEqual(blocked.calls, [['open', '', '_blank'], ['here', '/api/library-blob?t=x']]);
  assert.deepEqual(asked, []);

  // Blocked tab, lookup fails, the student declines the retry: the shelf, searched for it.
  const declined = page(t, { tab: false });
  assert.equal(await openDocOrOffer(async () => fails(), {
    title: 'สไลด์ FIQC', ask: async (title) => { asked.push(title); return false; }, toShelf: (title) => shelf.push(title),
  }), 'shelf');
  assert.deepEqual(asked, ['สไลด์ FIQC']);
  assert.deepEqual(shelf, ['สไลด์ FIQC']);
  assert.ok(!declined.calls.some(([kind]) => kind === 'here'), 'nothing navigated away on its own');

  // Lookup fails once, the retry (inside the dialog's tap) works: the document.
  page(t, { tab: false });
  let tries = 0;
  const retried = await openDocOrOffer(async () => { tries += 1; if (tries === 1) fails(); return '/api/library-blob?t=y'; }, {
    title: 'สไลด์ FIQC', ask: async () => true, toShelf: (title) => shelf.push(title),
  });
  assert.equal(retried, 'opened');
  assert.equal(tries, 2);
  assert.equal(shelf.length, 1, 'a retry that worked does not also go to the shelf');
});

test('the palette opens a tab document through openDocOrOffer, with words for the student', () => {
  const src = readFileSync(new URL('../../src/components/CommandPalette.jsx', import.meta.url), 'utf8');
  assert.match(src, /void openDocOrOffer\(\(\) => resolveDocUrl\(doc\), \{/);
  assert.match(src, /title: 'เปิดเอกสารไม่สำเร็จ'/);
  assert.match(src, /confirmLabel: 'ลองอีกครั้ง',\s*cancelLabel: 'ไปที่ชั้นเอกสาร'/);
  assert.doesNotMatch(src, /openDocInTab\(/, 'the palette opens a document only through the fallback');
});

test('a download names the file on the blob route, and offline says when the device has no copy', async (t) => {
  const { clicked } = page(t);
  await downloadDocFile(async () => '/api/library-blob?t=x&s=y&h=abc', 'สไลด์ FIQC.pdf');
  const saved = new URL(clicked[0].href);
  assert.equal(saved.searchParams.get('dl'), '1');
  assert.equal(saved.searchParams.get('name'), 'สไลด์ FIQC.pdf');
  assert.equal(clicked[0].download, 'สไลด์ FIQC.pdf');
  t.mock.method(globalThis, 'fetch', async () => new Response('{"error":"offline_not_cached"}', { status: 503 }));
  await assert.rejects(downloadDocFile(async () => '/api/library-blob?offline=1&h=abc', 'deck.pdf'), /ดาวน์โหลดไม่ได้ตอนนี้/);
  assert.equal(clicked.length, 1, 'nothing was saved from the 503');
});

test('Word, PowerPoint and Excel files go out as themselves, never as unknown attachments', () => {
  for (const m of [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ]) assert.deepEqual(contentHeaders({ m }), { type: m, disposition: 'inline' }, m);
  // The guard itself still holds for anything a browser would run as a page.
  for (const m of ['text/html', 'image/svg+xml', 'application/xhtml+xml', 'text/javascript',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document+html']) {
    assert.deepEqual(contentHeaders({ m }), { type: 'application/octet-stream', disposition: 'attachment' }, m);
  }
});

// ── Byte ranges through /api/library-blob ─────────────────────────────────

const BYTES = Uint8Array.from({ length: 20 }, (_, i) => i + 1);

function storage(t, { mime, chunk = 3, onCancel = () => {}, object = BYTES, catalogued = BYTES.length }) {
  const previous = { CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN, R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID };
  process.env.CLOUDFLARE_API_TOKEN = 'range-test-only';
  process.env.R2_ACCOUNT_ID = 'range-test-account';
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  const asked = [];
  // Storage as it behaves: the whole object, whatever Range was sent.
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    asked.push(options.headers.Range ?? null);
    let at = 0;
    const body = new ReadableStream({
      pull(controller) {
        if (at >= object.length) { controller.close(); return; }
        controller.enqueue(object.slice(at, at + chunk));
        at += chunk;
      },
      cancel: onCancel,
    });
    return new Response(body, { status: 200, headers: { 'content-length': String(object.length), 'content-type': mime } });
  });
  const token = mintBlobToken({ storage_bucket: 'test', storage_key: 'docs/abc/clip.bin', mime, byte_size: catalogued, status: 'public' });
  return { url: '/api/library-blob?' + new URLSearchParams(token), asked };
}

function response() {
  const chunks = [];
  const res = new Writable({ write(chunk, _encoding, done) { chunks.push(chunk); done(); } });
  res.headers = new Map();
  res.setHeader = (name, value) => res.headers.set(name.toLowerCase(), String(value));
  res.bytes = () => [...Buffer.concat(chunks)];
  return res;
}

async function get(url, headers = {}, method = 'GET') {
  const res = response();
  await handler({ method, url, headers }, res);
  if (!res.writableFinished) await finished(res).catch(() => {});
  return res;
}

test('a video answers a byte range with exactly those bytes and 206', async (t) => {
  const { url, asked } = storage(t, { mime: 'video/mp4' });
  const first = await get(url, { range: 'bytes=0-1' });
  assert.equal(first.statusCode, 206);
  assert.equal(first.headers.get('content-range'), 'bytes 0-1/20');
  assert.equal(first.headers.get('content-length'), '2');
  assert.equal(first.headers.get('accept-ranges'), 'bytes');
  assert.deepEqual(first.bytes(), [1, 2]);
  // Across storage's chunk edges, open-ended and from the end.
  assert.deepEqual((await get(url, { range: 'bytes=5-12' })).bytes(), [6, 7, 8, 9, 10, 11, 12, 13]);
  assert.deepEqual((await get(url, { range: 'bytes=17-' })).bytes(), [18, 19, 20]);
  assert.deepEqual((await get(url, { range: 'bytes=-4' })).bytes(), [17, 18, 19, 20]);
  assert.deepEqual(asked, [null, null, null, null], 'storage is asked for the whole object, never a range it would ignore');
  const beyond = await get(url, { range: 'bytes=40-' });
  assert.equal(beyond.statusCode, 416);
  assert.equal(beyond.headers.get('content-range'), 'bytes */20');
  const whole = await get(url);
  assert.equal(whole.statusCode, 200);
  assert.equal(whole.headers.get('accept-ranges'), 'bytes', 'a whole read tells the player it may seek');
  assert.equal(whole.bytes().length, 20);
  assert.equal((await get(url, {}, 'HEAD')).headers.get('accept-ranges'), 'bytes');
});

test('the object, not the catalogue, measures a range', async (t) => {
  const object = Uint8Array.from({ length: 30 }, (_, i) => i + 1);
  const { url } = storage(t, { mime: 'video/mp4', object, catalogued: 20 });
  const tail = await get(url, { range: 'bytes=-4' });
  assert.equal(tail.headers.get('content-range'), 'bytes 26-29/30');
  assert.deepEqual(tail.bytes(), [27, 28, 29, 30]);
  assert.equal((await get(url, { range: 'bytes=25-' })).statusCode, 206, 'a range past the catalogued size but inside the object is served');
});

test('a range lets storage go once its bytes are out', async (t) => {
  let cancelled = false;
  const { url } = storage(t, { mime: 'audio/mpeg', chunk: 2, onCancel: () => { cancelled = true; } });
  assert.deepEqual((await get(url, { range: 'bytes=2-3' })).bytes(), [3, 4]);
  assert.equal(cancelled, true, 'the rest of the object is not pulled through the function');
});

// Until 5.238.0 a PDF came back whole whatever was asked, because each range
// pulls the object from byte 0 through the function. Now the reader reads a
// few ranges to draw page one early, and each is counted as every byte read
// to reach it (tests/unit/library-blob-ranges.test.mjs holds the count).
test('a PDF with a catalogued size answers a range with exactly those bytes', async (t) => {
  const { url } = storage(t, { mime: 'application/pdf' });
  const res = await get(url, { range: 'bytes=0-1' });
  assert.equal(res.statusCode, 206);
  assert.equal(res.headers.get('accept-ranges'), 'bytes');
  assert.deepEqual(res.bytes(), [1, 2]);
  assert.deepEqual((await get(url, { range: 'bytes=17-19' })).bytes(), [18, 19, 20]);
});

test('a PDF whose size is not catalogued still comes back whole', async (t) => {
  const { url } = storage(t, { mime: 'application/pdf', catalogued: 0 });
  const res = await get(url, { range: 'bytes=0-1' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers.get('accept-ranges'), 'none');
  assert.equal(res.bytes().length, 20);
});

test('sliceBody reports an object shorter than its catalogued size instead of ending quietly', async () => {
  const body = new ReadableStream({ start(c) { c.enqueue(new Uint8Array([1, 2, 3])); c.close(); } });
  const reader = sliceBody(body, 1, 5).getReader();
  assert.deepEqual([...(await reader.read()).value], [2, 3]);
  await assert.rejects(reader.read(), /object_shorter_than_catalogued/);
});
