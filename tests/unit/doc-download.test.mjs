// ============================================================
// A library file read in the page: whole, resumed, re-minted, checked
// ============================================================
// src/lib/doc-download.js reads a file for a phone or an app browser before
// offering it to share or save. These drive it with a scripted server: a
// line that drops mid-file, a link refused as expired, a server that ignores
// Range or answers the wrong piece, bytes that do not hash to the shelf, an
// offline cache miss, and a student who stops the read.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { busyMessage, deliveryFor, readDocBytes, PAGE_READ_MAX_BYTES, BUSY, DROPPED, EXPIRED, FAILED, MISMATCH, OFFLINE } from '../../src/lib/doc-download.js';

const FILE = new Uint8Array(Array.from({ length: 10_000 }, (_, i) => (i * 7) % 251));
const SHA16 = createHash('sha256').update(FILE).digest('hex').slice(0, 16);
const noSleep = async () => {};

/** A body that sends `bytes` in 1000-byte chunks, then errors when `dropAt` is reached. */
function body(bytes, dropAt = Infinity) {
  let at = 0;
  return new ReadableStream({
    pull(c) {
      if (at >= dropAt) { c.error(new TypeError('network error')); return; }
      if (at >= bytes.length) { c.close(); return; }
      const end = Math.min(bytes.length, at + 1000, dropAt);
      c.enqueue(bytes.slice(at, end));
      at = end;
    },
  });
}

/** A scripted server: each call takes the next step, which sees the request's Range start. */
function server(steps) {
  const seen = [];
  const fetchImpl = async (url, init = {}) => {
    const range = /^bytes=(\d+)-$/.exec(init.headers?.Range || '');
    const from = range ? Number(range[1]) : 0;
    seen.push({ url, from });
    const step = steps.shift();
    assert.ok(step, `an unexpected request (${seen.length}) for ${url} from ${from}`);
    return step({ url, from });
  };
  return { fetchImpl, seen };
}

const whole = (bytes = FILE, dropAt) => () => new Response(body(bytes, dropAt), { status: 200, headers: { 'content-length': String(bytes.length) } });
const piece = (bytes = FILE, start, dropAt = Infinity) => ({ from }) => {
  const s = start ?? from;
  // dropAt counts from the file's first byte, as the reader's offset does.
  return new Response(body(bytes.slice(s), dropAt - s), { status: 206, headers: { 'content-range': `bytes ${s}-${bytes.length - 1}/${bytes.length}` } });
};
const status = (code) => () => new Response(null, { status: code });
const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());

test('each device gets the way it can take a file', () => {
  const size = 3_500_000;
  assert.equal(deliveryFor({ coarse: false, shareFiles: true, size }), 'native', 'a desktop keeps its own download');
  assert.equal(deliveryFor({ coarse: true, shareFiles: true, size }), 'page', 'a phone that shares files reads here');
  assert.equal(deliveryFor({ coarse: true, shareFiles: false, size }), 'native', 'a phone with nothing to share to keeps the one-tap download');
  assert.equal(deliveryFor({ coarse: true, shareFiles: true, size: PAGE_READ_MAX_BYTES + 1 }), 'native', 'too big to hold in the page');
  assert.equal(deliveryFor({ coarse: true, shareFiles: true, size: 0 }), 'native', 'a size the shelf does not know has no ceiling');
  assert.equal(deliveryFor({ coarse: true, shareFiles: true, streams: false, size }), 'native');
  assert.equal(deliveryFor({ inApp: 'line', shareFiles: true, size }), 'page', 'an app browser with a share sheet reads here');
  assert.equal(deliveryFor({ inApp: 'line', shareFiles: false, size }), 'leave', 'an app browser that cannot share is told the way out');
  assert.equal(deliveryFor({ inApp: 'facebook', shareFiles: true, size: PAGE_READ_MAX_BYTES + 1 }), 'leave');
});

test('a whole file arrives, the ring ends full, and the bytes match the shelf', async () => {
  const { fetchImpl, seen } = server([whole()]);
  const marks = [];
  const blob = await readDocBytes({ resolve: async () => '/api/library-blob?t=a', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep,
    onProgress: (l, t) => marks.push([l, t]) });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.equal(blob.type, 'application/pdf');
  assert.equal(seen.length, 1);
  assert.deepEqual(marks.at(0), [0, FILE.length]);
  assert.deepEqual(marks.at(-1), [FILE.length, FILE.length]);
});

test('the ring is painted at most every 250 ms, and once at the end', async () => {
  let clock = 0;
  const { fetchImpl } = server([whole()]);
  const marks = [];
  // Ten chunks, 100 ms apart: paints at 0 (start), 250-ish steps, and the end.
  await readDocBytes({ resolve: async () => '/x', size: FILE.length, fetchImpl, sleep: noSleep, now: () => (clock += 100),
    onProgress: (l) => marks.push(l) });
  assert.ok(marks.length <= 6, `painted ${marks.length} times for ten chunks`);
  assert.equal(marks.at(-1), FILE.length);
});

test('a line that drops mid-file picks up at the byte it stopped, with Range', async () => {
  const { fetchImpl, seen } = server([whole(FILE, 4000), piece(FILE, undefined, 7000), piece()]);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.deepEqual(seen.map((s) => s.from), [0, 4000, 7000]);
});

test('drops that each bring fresh bytes do not use up the retries', async () => {
  const steps = [whole(FILE, 1000)];
  for (let at = 2000; at <= 9000; at += 1000) steps.push(piece(FILE, undefined, at));
  steps.push(piece());
  const { fetchImpl, seen } = server(steps);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.equal(seen.length, 10, 'nine drops, each after fresh bytes, and the last piece');
});

test('a dead line gives up after four tries with a plain message', async () => {
  const fail = async () => { throw new TypeError('network error'); };
  const { fetchImpl, seen } = server([fail, fail, fail, fail, fail]);
  const waits = [];
  await assert.rejects(readDocBytes({ resolve: async () => '/x', size: FILE.length, fetchImpl, sleep: async (ms) => { waits.push(ms); } }), { message: DROPPED });
  assert.equal(seen.length, 5);
  assert.ok(waits.reduce((a, b) => a + b, 0) >= 15_000, `waited ${waits.join(' + ')} ms in all, too short for a switch of networks`);
});

test('offline, the read waits for the line instead of spending its tries, and goes on from its byte', async () => {
  const fail = async () => { throw new TypeError('network error'); };
  // Six drops in a row while the browser says it is offline: more than the four tries a live line gets.
  const { fetchImpl, seen } = server([whole(FILE, 4000), fail, fail, fail, fail, fail, fail, piece()]);
  let offlineFor = 7;
  const said = [];
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep,
    offline: () => offlineFor-- > 1, whenOnline: async () => {}, onOffline: (w) => said.push(w) });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.deepEqual(seen.map((s) => s.from), [0, 4000, 4000, 4000, 4000, 4000, 4000, 4000]);
  assert.deepEqual(said.slice(0, 2), [true, false], 'the wait is said, then unsaid');
});

test('a line that goes quiet is cut and the read resumes with Range', async () => {
  // The first response sends 3000 bytes and then nothing, never closing: only the idle cut can end it.
  const quiet = (_req, init) => new Response(new ReadableStream({
    start(c) {
      c.enqueue(FILE.slice(0, 3000));
      init.signal.addEventListener('abort', () => c.error(new DOMException('Aborted', 'AbortError')));
    },
  }), { status: 200, headers: { 'content-length': String(FILE.length) } });
  const seen = [];
  const steps = [quiet, piece()];
  const fetchImpl = async (url, init = {}) => {
    const from = Number(/^bytes=(\d+)-$/.exec(init.headers?.Range || '')?.[1] || 0);
    seen.push(from);
    return steps.shift()({ from }, init);
  };
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep, idleMs: 30 });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.deepEqual(seen, [0, 3000]);
});

test('a link refused as expired is minted once more, and the read goes on from where it was', async () => {
  let mints = 0;
  const resolve = async () => `/api/library-blob?t=${++mints}`;
  const { fetchImpl, seen } = server([whole(FILE, 5000), status(403), piece()]);
  const blob = await readDocBytes({ resolve, size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.equal(mints, 2);
  assert.deepEqual(seen.map((s) => [s.url, s.from]), [['/api/library-blob?t=1', 0], ['/api/library-blob?t=1', 5000], ['/api/library-blob?t=2', 5000]]);
});

test('a second refusal after a fresh link says the link expired', async () => {
  const { fetchImpl } = server([status(403), status(403)]);
  await assert.rejects(readDocBytes({ resolve: async () => '/x', size: FILE.length, fetchImpl, sleep: noSleep }), { message: EXPIRED });
});

test('a server that ignores Range sends the file from byte 0, and it is taken whole, not spliced', async () => {
  const { fetchImpl } = server([whole(FILE, 3000), whole()]);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
});

test('a piece that starts at the wrong byte is thrown away and the file read again from 0', async () => {
  const { fetchImpl, seen } = server([whole(FILE, 3000), piece(FILE, 2500), whole()]);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.deepEqual(seen.map((s) => s.from), [0, 3000, 0]);
});

test('a server that keeps answering the wrong piece is given up on, not asked forever', async () => {
  // The drop at 3000 is the first of four retries; each wrong piece spends one.
  const { fetchImpl, seen } = server([whole(FILE, 3000), piece(FILE, 2500), piece(FILE, 2500), piece(FILE, 2500), piece(FILE, 2500)]);
  await assert.rejects(readDocBytes({ resolve: async () => '/x', size: FILE.length, fetchImpl, sleep: noSleep }), { message: DROPPED });
  assert.equal(seen.length, 5);
});

test('bytes that do not hash to the shelf are read once more; two reads that differ are refused', async () => {
  const wrong = FILE.slice();
  wrong[123] ^= 1;
  const wrong2 = FILE.slice();
  wrong2[456] ^= 1;
  const healed = server([whole(wrong), whole()]);
  assert.deepEqual(await bytesOf(await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl: healed.fetchImpl, sleep: noSleep })), FILE);
  const garbled = server([whole(wrong), whole(wrong2)]);
  await assert.rejects(readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl: garbled.fetchImpl, sleep: noSleep }), { message: MISMATCH });
  assert.equal(garbled.seen.length, 2);
});

test('a row on this device older than a corrected upload: two reads that agree are the file the library serves', async () => {
  const stale = createHash('sha256').update('the copy shelved before the correction').digest('hex').slice(0, 16);
  const { fetchImpl, seen } = server([whole(), whole()]);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: stale, fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.equal(seen.length, 2);
});

test('a stream that ends short without an error is resumed, not handed over half', async () => {
  const short = () => new Response(body(FILE.slice(0, 6000)), { status: 200 });
  const { fetchImpl, seen } = server([short, piece()]);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.deepEqual(seen.map((s) => s.from), [0, 6000]);
});

test('offline, a file this device never opened says so instead of saving an error page', async () => {
  const { fetchImpl } = server([status(503)]);
  await assert.rejects(readDocBytes({ resolve: async () => '/api/library-blob?offline=1&h=abc', fetchImpl, sleep: noSleep }), { message: OFFLINE });
});

test('a server error is retried like a drop', async () => {
  const { fetchImpl } = server([status(502), whole()]);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length, sha256_16: SHA16, fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
});

// The shelf can count more bytes than the server holds (a catalogue snapshot from before a file was replaced).
const noLength = (bytes = FILE) => () => new Response(body(bytes), { status: 200 });
const pastEnd = (size) => () => new Response(null, { status: 416, headers: size == null ? {} : { 'content-range': `bytes */${size}` } });

test('a shelf that counts more bytes than the server holds ends at the server\'s size, and the hash decides', async () => {
  const told = server([whole()]);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length + 2000, sha256_16: SHA16, fetchImpl: told.fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE, 'the length the server sends is the length to read');
  const untold = server([noLength(), pastEnd(FILE.length)]);
  const marks = [];
  const blob2 = await readDocBytes({ resolve: async () => '/x', size: FILE.length + 2000, sha256_16: SHA16, fetchImpl: untold.fetchImpl, sleep: noSleep,
    onProgress: (l, t) => marks.push([l, t]) });
  assert.deepEqual(await bytesOf(blob2), FILE);
  assert.deepEqual(untold.seen.map((s) => s.from), [0, FILE.length], 'a 416 naming this size means the file is here whole');
  assert.deepEqual(marks.at(-1), [FILE.length, FILE.length], 'the ring ends full, not at 83%');
});

test('a shelf whose count and hash are both stale takes the server\'s file once a second read agrees, and stops there', async () => {
  const { fetchImpl, seen } = server([noLength(), pastEnd(FILE.length), noLength()]);
  const blob = await readDocBytes({ resolve: async () => '/x', size: FILE.length + 2000, sha256_16: 'ffffffffffffffff', fetchImpl, sleep: noSleep });
  assert.deepEqual(await bytesOf(blob), FILE);
  assert.equal(seen.length, 3);
});

test('a server that never says where the file ends is given up on after two fresh starts', async () => {
  // Each pass brings fresh bytes, so the drop count alone would never run out.
  const { fetchImpl, seen } = server([noLength(), pastEnd(), noLength(), pastEnd(), noLength(), pastEnd()]);
  await assert.rejects(readDocBytes({ resolve: async () => '/x', size: FILE.length + 2000, fetchImpl, sleep: noSleep }), { message: FAILED });
  assert.equal(seen.length, 6);
});

test('a refusal for reading too much says to wait, how long when the server says, and asks nothing more', async () => {
  const { fetchImpl, seen } = server([status(429)]);
  await assert.rejects(readDocBytes({ resolve: async () => '/x', size: FILE.length, fetchImpl, sleep: noSleep }), { message: BUSY });
  assert.equal(seen.length, 1);
  const busy = (after) => () => new Response('<html>', { status: 429, headers: { 'retry-after': after } });
  const tenMin = server([busy('600')]);
  await assert.rejects(readDocBytes({ resolve: async () => '/x', size: FILE.length, fetchImpl: tenMin.fetchImpl, sleep: noSleep }), { message: 'ใช้บ่อยเกินไป รอ 10 นาทีแล้วลองใหม่' });
  assert.equal(busyMessage('45'), 'ใช้บ่อยเกินไป รอ 45 วินาทีแล้วลองใหม่');
  assert.equal(busyMessage('Wed, 21 Oct 2026 07:28:00 GMT'), BUSY, 'a date is not read as seconds');
});

test('a stopped read ends with an AbortError and asks for nothing more', async () => {
  const ctrl = new AbortController();
  const { fetchImpl, seen } = server([() => { ctrl.abort(); return new Response(body(FILE, 2000), { status: 200 }); }]);
  await assert.rejects(readDocBytes({ resolve: async () => '/x', size: FILE.length, fetchImpl, signal: ctrl.signal, sleep: noSleep }), { name: 'AbortError' });
  assert.equal(seen.length, 1);
});
