// A library PDF shows page one before the rest of the file is fetched
// (src/lib/pdf-range-source.js): both ends of the file, then the few places
// page one names, then page one, and only then the whole file. These pin what
// is asked for and when, what is trusted, what it may cost, and that every way
// it can go wrong ends on the whole download, never on a hang or wrong bytes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RangedPdfSource, planRange, rangeAnswer, tailBytes, rangeChargeCap,
  RANGE_CHUNK, MAX_RANGES, HEAD_BYTES, WHOLE_BYTES, NEAR_BYTES, MID_BLOCK, GATHER_MS,
} from '../../src/lib/pdf-range-source.js';

const MB = 1024 * 1024;
const HEAD = `bytes=0-${HEAD_BYTES - 1}`;
const tailFrom = (length) => Math.floor((length - tailBytes(length)) / RANGE_CHUNK) * RANGE_CHUNK;
const tailRange = (length) => `bytes=${tailFrom(length)}-${length - 1}`;

test('only a 206 that says where it stands, of an unencoded file, is a range', () => {
  const of = (h, status = 206, body = 'x') => rangeAnswer(new Response(body, { status, headers: h }));
  const said = { 'content-range': 'bytes 0-9/1000' };
  assert.deepEqual(of(said), { from: 0, to: 10, length: 1000 });
  assert.equal(of({}), null, 'nothing said');
  assert.equal(of(said, 200), null, 'the whole file');
  assert.equal(of({ ...said, 'content-encoding': 'gzip' }), null, 'a compressed length is not the file\'s');
  assert.equal(of({ 'content-range': 'bytes 0-9/*' }), null, 'no length');
  assert.equal(of({ 'content-range': 'bytes 9-0/1000' }), null);
  assert.equal(of({ 'content-range': 'bytes 0-1000/1000' }), null, 'past the end');
  assert.equal(rangeAnswer(null), null);
});

test('a request near the end takes the end in one read, one elsewhere takes a small block', () => {
  const length = 25 * MB;
  const tail = planRange(length - RANGE_CHUNK, length, { length });
  assert.deepEqual(tail, { kind: 'fetch', from: tailFrom(length), to: length });
  assert.equal(tail.from % RANGE_CHUNK, 0, 'pdf.js takes ranges on its chunk boundaries');
  assert.deepEqual(planRange(10 * MB + 5, 10 * MB + 100, { length }), { kind: 'fetch', from: 10 * MB, to: 10 * MB + MID_BLOCK });
  assert.ok(tailBytes(100 * MB) <= 2 * MB, 'never more than 2 MB of tail');
  assert.equal(tailBytes(100 * 1024), 100 * 1024, 'a small file\'s tail is the file');
});

test('a short stretch up to bytes already here is read with the request; a long one is not', () => {
  const length = 25 * MB;
  const next = 20 * MB;
  assert.deepEqual(planRange(next - 4 * RANGE_CHUNK, next - 3 * RANGE_CHUNK, { length, next }), { kind: 'fetch', from: next - 4 * RANGE_CHUNK, to: next });
  assert.deepEqual(planRange(next - 4 * MB, next - 4 * MB + RANGE_CHUNK, { length, next }).to, next - 4 * MB + MID_BLOCK);
});

test('a request the running download will reach soon waits for it', () => {
  const length = 25 * MB;
  const on = { length, running: true };
  assert.deepEqual(planRange(0, RANGE_CHUNK, on), { kind: 'wait' });
  assert.deepEqual(planRange(NEAR_BYTES - RANGE_CHUNK, NEAR_BYTES, on), { kind: 'wait' });
  // A fast download covers more ground in the same time.
  assert.deepEqual(planRange(2 * MB, 2 * MB + RANGE_CHUNK, { ...on, held: MB, rate: 4 * MB }), { kind: 'wait' });
  assert.equal(planRange(2 * MB, 2 * MB + RANGE_CHUNK, { length, held: MB, rate: 4 * MB }).kind, 'fetch', 'no download runs: nothing would bring it');
});

test('a file too big to be kept may spend at most three times its size on ranges', () => {
  const big = 100 * MB;
  assert.equal(rangeChargeCap(40 * MB), Infinity, 'a kept file is paid for once');
  assert.equal(rangeChargeCap(big), 3 * big);
  const far = [80 * MB, 80 * MB + RANGE_CHUNK];
  assert.equal(planRange(...far, { length: big, charged: big }).kind, 'fetch', 'tail plus this one fits');
  assert.deepEqual(planRange(...far, { length: big, charged: 2.5 * big }), { kind: 'wait' });
  assert.equal(planRange(MB, MB + RANGE_CHUNK, { length: big, charged: 2.9 * big }).kind, 'fetch', 'a range near the start costs little and still fits');
});

test('no range once ranges are off, used up or closed, or past half the file', () => {
  const length = 25 * MB;
  const far = [20 * MB, 20 * MB + RANGE_CHUNK];
  for (const off of [{ open: false }, { rangeOk: false }, { used: MAX_RANGES }, { spent: 12.5 * MB }]) {
    assert.deepEqual(planRange(...far, { length, ...off }), { kind: 'wait' }, JSON.stringify(off));
  }
  assert.deepEqual(planRange(0, RANGE_CHUNK, { length, held: RANGE_CHUNK }), { kind: 'wait' }, 'already here');
});

// ── the source, against a fake pdf.js transport and a fake server ──────────

const tick = (ms = GATHER_MS + 6) => new Promise((r) => setTimeout(r, ms));
const fileOf = (length) => Uint8Array.from({ length }, (_, i) => (i * 7 + (i >> 12)) % 251);

function fakeTransport() {
  const t = { got: 0, bytes: [], ranges: [], progress: [], done: false };
  t.onDataProgressiveRead = (chunk) => { t.bytes.push(Uint8Array.from(chunk)); t.got += chunk.byteLength; };
  t.onDataProgress = (loaded, total) => t.progress.push([loaded, total]);
  t.onDataProgressiveDone = () => { t.done = true; };
  t.onDataRange = (begin, chunk) => t.ranges.push({ begin, chunk: Uint8Array.from(chunk) });
  return t;
}

/** `answer(range, bytes, asked)` may return a Response of its own, or nothing for the honest one. */
function server(bytes, answer = () => null) {
  const asked = [];
  const cut = (range, more = {}) => {
    const m = /^bytes=(\d+)-(\d+)$/.exec(range || '');
    if (!m) return new Response(bytes, { status: 200, headers: { 'content-length': String(bytes.length), ...more } });
    const [from, last] = [Number(m[1]), Math.min(bytes.length - 1, Number(m[2]))];
    if (from >= bytes.length) return new Response(null, { status: 416 });
    return new Response(bytes.slice(from, last + 1), { status: 206, headers: { 'content-range': `bytes ${from}-${last}/${bytes.length}`, ...more } });
  };
  const fetchImpl = async (_url, init) => {
    const range = init?.headers?.Range || 'whole';
    asked.push(range);
    init?.signal?.throwIfAborted();
    return (await answer(range, cut, asked)) || cut(range === 'whole' ? '' : range);
  };
  return { fetchImpl, asked };
}
const count = (asked, what) => asked.filter((r) => r === what).length;

async function opened(length, { answer, size = length } = {}) {
  const bytes = fileOf(length);
  const srv = server(bytes, answer);
  const source = new RangedPdfSource({ url: '/doc', size, fetchImpl: srv.fetchImpl });
  const res = await source.open();
  const transport = res ? null : source.attach(fakeTransport());
  await tick();
  return { bytes, source, res, transport, asked: srv.asked };
}

/** A body that sends `sent` bytes and then breaks. */
const broken = (bytes, sent) => new ReadableStream({
  start(c) { c.enqueue(bytes.slice(0, sent)); }, pull(c) { c.error(new Error('network')); },
}, { highWaterMark: 0 });

test('both ends are asked for side by side, and nothing else until pdf.js or page one asks', async () => {
  const { asked, transport, source, bytes } = await opened(4 * MB);
  assert.deepEqual(asked, [HEAD, tailRange(4 * MB)]);
  assert.equal(transport.got, HEAD_BYTES, 'pdf.js has the first bytes');
  await tick(40);
  assert.equal(count(asked, 'whole'), 0, 'the whole file does not share the line with page one');
  assert.equal(source.complete, false);
  assert.deepEqual(transport.progress, [], 'the first bytes are not a percentage of the wait');
  // The trailer at the very end, then the table before it: both out of the one read.
  transport.requestDataRange(4 * MB - RANGE_CHUNK, 4 * MB);
  transport.requestDataRange(4 * MB - 3 * RANGE_CHUNK, 4 * MB - 2 * RANGE_CHUNK);
  await tick();
  assert.equal(asked.length, 2);
  assert.deepEqual(transport.ranges.map((r) => r.begin), [4 * MB - RANGE_CHUNK, 4 * MB - 3 * RANGE_CHUNK]);
  for (const { begin, chunk } of transport.ranges) assert.deepEqual(chunk, bytes.slice(begin, begin + RANGE_CHUNK), 'the bytes asked for, not the block around them');
});

test('page one on screen starts the whole download, which brings every byte once', async () => {
  const { asked, transport, source, bytes } = await opened(4 * MB);
  source.settle();
  source.settle();
  assert.equal(await source.done, 4 * MB);
  assert.equal(count(asked, 'whole'), 1, 'one whole download, whatever is drawn again');
  assert.equal(transport.done, true);
  assert.equal(source.complete, true);
  assert.equal(transport.got, 4 * MB, 'the first bytes are not given twice');
  assert.deepEqual(Buffer.concat(transport.bytes.map((b) => Buffer.from(b))).equals(Buffer.from(bytes)), true);
  assert.deepEqual(transport.progress.at(-1), [4 * MB, 4 * MB]);
});

test('requests of one breath become one range, and one that spans two blocks is put together', async () => {
  const { asked, transport, bytes } = await opened(20 * MB);
  const at = 5 * MB;
  for (const i of [2, 0, 1]) transport.requestDataRange(at + i * RANGE_CHUNK, at + (i + 1) * RANGE_CHUNK);
  await tick(); await tick();
  assert.deepEqual(asked.slice(2), [`bytes=${at}-${at + 3 * RANGE_CHUNK - 1}`]);
  assert.equal(transport.ranges.length, 3);
  const tail = tailFrom(20 * MB);
  transport.requestDataRange(tail - RANGE_CHUNK, tail + RANGE_CHUNK);
  await tick(); await tick();
  assert.equal(asked.at(-1), `bytes=${tail - RANGE_CHUNK}-${tail - 1}`, 'only what is not here');
  assert.deepEqual(transport.ranges.at(-1).chunk, bytes.slice(tail - RANGE_CHUNK, tail + RANGE_CHUNK));
});

test('after page one no request becomes a range (a page turn must not cost one)', async () => {
  const { asked, transport, source } = await opened(24 * MB, { answer: (range) => (range === 'whole' ? new Promise(() => {}) : null) });
  source.settle();
  await tick();
  for (let p = 0; p < 60; p++) transport.requestDataRange(2 * MB + p * 4 * RANGE_CHUNK, 2 * MB + p * 4 * RANGE_CHUNK + RANGE_CHUNK);
  await tick(); await tick();
  assert.deepEqual(asked, [HEAD, tailRange(24 * MB), 'whole']);
  source.abort();
});

test('at most MAX_RANGES before page one; a request no range may answer starts the whole download', async () => {
  const { asked, transport, source } = await opened(60 * MB, { answer: (range, cut) => (range === 'whole' ? new Promise(() => {}) : cut(range, { 'x-vetmock-read': 'range' })) });
  for (let i = 0; i < MAX_RANGES + 3; i++) { transport.requestDataRange((3 + 3 * i) * MB, (3 + 3 * i) * MB + RANGE_CHUNK); await tick(); }
  assert.equal(asked.filter((r) => r !== 'whole').length, MAX_RANGES);
  assert.equal(count(asked, 'whole'), 1, 'pdf.js is never left waiting for bytes nobody is fetching');
  source.abort();
});

test('a server that answers without ranges is read whole by the caller, with one request more at most', async () => {
  const ignored = await opened(4 * MB, { answer: (range, cut) => cut('') });
  assert.equal(ignored.res.status, 200);
  assert.equal((await ignored.res.arrayBuffer()).byteLength, 4 * MB);
  assert.equal(ignored.asked.length, 2);
  const refused = await opened(4 * MB, { answer: () => new Response('no', { status: 403 }) });
  assert.equal(refused.res.status, 403, 'a refusal is the caller\'s to show');
  const wrong = await opened(4 * MB, { answer: (range, cut, asked) => (asked.length <= 2 ? new Response('x', { status: 206, headers: { 'content-range': 'bytes 5-5/9' } }) : null) });
  assert.equal(wrong.res.status, 200, 'the wrong bytes: asked for whole');
  assert.equal(count(wrong.asked, 'whole'), 1);
});

test('the copy this device keeps, and a small file, are read whole', async () => {
  const kept = await opened(4 * MB, { answer: (range, cut) => cut(range === 'whole' ? '' : range, { 'x-vetmock-library-hash': 'abc' }) });
  assert.equal(kept.res.status, 200);
  assert.equal(count(kept.asked, 'whole'), 1);
  const small = await opened(WHOLE_BYTES);
  assert.deepEqual(small.asked, ['whole']);
  assert.equal(small.res.status, 200);
});

test('a later range that comes back wrong turns ranges off, and the whole download answers', async () => {
  const { asked, transport, source } = await opened(8 * MB, { answer: (range, cut, asked) => (asked.length === 3 ? new Response(new Uint8Array(10), { status: 206, headers: { 'content-range': `bytes 0-9/${8 * MB}` } }) : null) });
  transport.requestDataRange(4 * MB, 4 * MB + RANGE_CHUNK);
  await tick(); await tick();
  assert.equal(transport.ranges.length, 0, 'the wrong bytes are never handed over');
  assert.equal(source.rangeOk, false);
  await source.done;
  assert.equal(transport.got, 8 * MB);
  assert.equal(count(asked, 'whole'), 1);
});

test('a size the catalogue had wrong costs its tail, not the ranges', async () => {
  const { asked, transport, source, bytes } = await opened(8 * MB, { size: 7 * MB });
  assert.equal(source.length, 8 * MB);
  transport.requestDataRange(8 * MB - RANGE_CHUNK, 8 * MB);
  await tick(); await tick();
  assert.equal(source.rangeOk, true);
  assert.deepEqual(asked, [HEAD, tailRange(7 * MB), tailRange(8 * MB)]);
  assert.deepEqual(transport.ranges[0].chunk, bytes.slice(-RANGE_CHUNK));
});

test('a file whose size is not known asks for its end once its first answer names it', async () => {
  const { asked } = await opened(8 * MB, { size: 0 });
  assert.deepEqual(asked, [HEAD, tailRange(8 * MB)]);
});

test('a download that breaks is picked up once where it stopped', async () => {
  const at = MB + 5;
  const { asked, transport, source } = await opened(4 * MB, {
    answer: (range) => (range === 'whole' ? new Response(broken(fileOf(4 * MB), at), { status: 200, headers: { 'content-length': String(4 * MB) } }) : null),
  });
  source.settle();
  await source.done;
  assert.deepEqual(asked.slice(2), ['whole', `bytes=${at}-${4 * MB - 1}`], 'one range from where it stopped to the end');
  assert.equal(transport.done, true);
  assert.equal(transport.got, 4 * MB, 'every byte, once');
});

test('a download that breaks and cannot be picked up says so, and nothing more is fetched', async () => {
  let told = 0;
  const { asked, transport, source } = await opened(4 * MB, {
    answer: (range, cut, asked) => {
      if (range === 'whole') return new Response(broken(fileOf(4 * MB), MB), { status: 200, headers: { 'content-length': String(4 * MB) } });
      return asked.length > 3 ? new Response('gone', { status: 503 }) : null;
    },
  });
  source.onFail = () => { told += 1; };
  source.settle();
  await assert.rejects(source.done);
  assert.equal(told, 1, 'the reader shows the failure instead of a page that never draws');
  const fetched = asked.length;
  for (let p = 0; p < 20; p++) transport.requestDataRange(2 * MB + p * RANGE_CHUNK, 2 * MB + (p + 1) * RANGE_CHUNK);
  await tick();
  assert.equal(asked.length, fetched, 'nothing more is fetched');
  assert.ok(told > 1, 'a page that asks is answered with the failure');
  assert.equal(transport.done, false);
});

test('a download shorter than its length is a failure, not a finished file', async () => {
  const { source, transport } = await opened(4 * MB, { answer: (range, cut, asked) => (range === 'whole' || asked.length > 3 ? new Response(new Uint8Array(MB), { status: 200, headers: { 'content-length': String(4 * MB) } }) : null) });
  source.settle();
  await assert.rejects(source.done);
  assert.equal(transport.done, false);
  assert.equal(source.complete, false);
});

test('the bill: a range counts to its end until the server says it read only the range', async () => {
  const billed = await opened(60 * MB);
  assert.equal(billed.source.charged, HEAD_BYTES + 60 * MB, 'what the storage fallback would have read');
  const said = await opened(60 * MB, { answer: (range, cut) => cut(range, { 'x-vetmock-read': 'range' }) });
  assert.equal(said.source.charged, HEAD_BYTES + 60 * MB - tailFrom(60 * MB));
});

test('leaving stops everything, and nothing is asked for afterwards', async () => {
  const { asked, transport, source } = await opened(8 * MB);
  transport.requestDataRange(4 * MB, 4 * MB + RANGE_CHUNK);
  transport.abort();
  await assert.rejects(source.done);
  await tick(); await tick();
  assert.deepEqual(asked, [HEAD, tailRange(8 * MB)]);
  assert.equal(transport.done, false);
});
