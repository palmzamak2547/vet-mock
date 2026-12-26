// A library PDF that shows page one before anything else is fetched.
//
// A PDF keeps its table of contents (the cross-reference table) at the END of
// the file, and what page one needs (its text, its pictures, its fonts) stands
// wherever the program that wrote the file put it. Until 5.238.0 every byte
// was downloaded before page one could be drawn. From then on the reader
// started the whole download and fetched a few byte ranges beside it, but the
// two shared one phone line: a 15 MB deck on 10 Mbit/s showed page one after
// 5 to 15 s, most of that spent on bytes page one never asked for
// (docs/releases/5.361.0.md).
//
// Now the order is the reader's own:
//   1. the first bytes and the last bytes, side by side,
//   2. the few other places page one names,
//   3. page one is on screen (settle),
//   4. only then the whole file, once, from its first byte, so the service
//      worker keeps it for offline reading and search, thumbnails and export
//      get every byte.
//
// What it never does:
// - Read by range from a server that has not answered one: anything but a 206
//   with a Content-Range means the caller reads the file whole, as before.
// - Ask for many ranges. At most MAX_RANGES per open and half the file, and
//   none once page one is on screen: later pages wait for the download, which
//   is on its way. /api/library-blob counts each range as the bytes it reads
//   from storage, so a range is not free for the member either.
// - Trust a range answer it did not ask for: anything but a 206 with the
//   exact Content-Range turns ranges off and pdf.js waits for the download.
// - Leave pdf.js waiting for bytes nobody is fetching: a request no range may
//   answer starts the whole download there and then.

export const RANGE_CHUNK = 65536;
export const MAX_RANGES = 12;
// The first bytes: the catalogue, page one and its pictures in most files.
export const HEAD_BYTES = 6 * RANGE_CHUNK;
// A file this small is there whole as soon as its two ends would be.
export const WHOLE_BYTES = 1024 * 1024;
// Bytes the running download will bring soon enough that a range would not beat it.
export const NEAR_BYTES = 512 * 1024;
export const NEAR_SECONDS = 0.6;
// A request in the last TAIL bytes fetches all of them: the table, the trailer
// and the objects writers put at the end come in one read instead of several
// dependent ones (each costs a round trip and, on the server, a storage read).
export const tailBytes = (length) => Math.min(length, Math.max(512 * 1024, Math.min(2 * 1024 * 1024, Math.ceil(length * 0.03))));
// A request elsewhere fetches at least this much.
export const MID_BLOCK = 128 * 1024;
// What the ranges of one open may cost the member's byte budget. The server
// reads storage by range and counts a range as its own bytes, and says so
// (X-VetMock-Read: range). When that route is down it falls back to a storage
// API that starts at byte 0 and counts every byte up to the range's end, so
// until an answer says otherwise a range is taken to cost that. A file the
// service worker keeps (40 MB or less) is paid for once and reopened for
// nothing; a bigger one is paid again on every open, so its ranges may cost at
// most three times the file.
export const KEPT_MAX_BYTES = 40 * 1024 * 1024;
export const rangeChargeCap = (length) => (length <= KEPT_MAX_BYTES ? Infinity : 3 * length);

// Requests that come within one breath are looked at together, and neighbours
// are read in one range.
export const GATHER_MS = 6;

const alignDown = (n) => Math.floor(n / RANGE_CHUNK) * RANGE_CHUNK;
const alignUp = (n, length) => Math.min(length, Math.ceil(n / RANGE_CHUNK) * RANGE_CHUNK);
const drop = (res) => { res?.body?.cancel?.().catch?.(() => {}); };
const tailFrom = (length) => alignDown(length - tailBytes(length));

/**
 * What a 206 says it holds, or null when it is not a range of an unencoded file.
 * @param {Response} res
 * @returns {{ from: number, to: number, length: number } | null}  `to` is past the last byte
 */
export function rangeAnswer(res) {
  if (res?.status !== 206 || !res.body) return null;
  if ((res.headers.get('content-encoding') || 'identity').toLowerCase() !== 'identity') return null;
  const m = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec((res.headers.get('content-range') || '').trim());
  if (!m) return null;
  const [from, last, length] = m.slice(1).map(Number);
  return Number.isSafeInteger(length) && from <= last && last < length ? { from, to: last + 1, length } : null;
}

/**
 * Decides what to do with pdf.js's request for [begin, end).
 * `held`: bytes from the start that are in or on their way without a new
 * request. `next`: where the nearest bytes after it stand that a range has
 * brought. `running`: the whole download is on, at `rate` bytes a second.
 * @returns {{ kind: 'wait' } | { kind: 'fetch', from: number, to: number }}
 */
export function planRange(begin, end, { length, held = 0, next = length, running = false, rate = 0, open = true, rangeOk = true, used = 0, maxRanges = MAX_RANGES, spent = 0, charged = 0 }) {
  if (end <= held) return { kind: 'wait' };
  if (!open || !rangeOk || used >= maxRanges) return { kind: 'wait' };
  if (running && end - held <= Math.max(NEAR_BYTES, rate * NEAR_SECONDS)) return { kind: 'wait' };
  const inTail = begin >= length - tailBytes(length);
  const from = inTail ? Math.min(alignDown(begin), tailFrom(length)) : alignDown(begin);
  // Writers put what belongs together side by side, so a short stretch up to
  // bytes already here is read too: pdf.js mostly asks for it next.
  const enough = inTail ? length : alignUp(Math.max(end, from + MID_BLOCK), length);
  const plan = { kind: 'fetch', from, to: next > from && next - end <= NEAR_BYTES ? Math.max(end, next) : enough };
  // A page that needs half the file is sooner there with the whole of it.
  if (spent + plan.to - plan.from > length / 2) return { kind: 'wait' };
  // At worst the server counts a range as plan.to bytes (see rangeChargeCap).
  if (charged + plan.to > rangeChargeCap(length)) return { kind: 'wait' };
  return plan;
}

/**
 * Feeds pdf.js: a few byte ranges until page one is drawn, then one whole
 * download. `open()` asks for both ends of the file and answers null when it
 * reads by range, or the response the caller has to read whole. `size` is the
 * file's catalogued size, 0 when it is not known.
 */
export class RangedPdfSource {
  constructor({ url, size = 0, fetchImpl = (...a) => fetch(...a), now = () => Date.now(), maxRanges = MAX_RANGES, aborter = new AbortController() }) {
    this.url = url;
    this.size = size;
    this.length = 0;
    this.fetchImpl = fetchImpl;
    this.now = now;
    this.maxRanges = maxRanges;
    this.streamed = 0; // bytes from the start that pdf.js has been given in order
    this.headTo = 0; // where the first range ends
    this.used = 0;
    this.spent = 0;
    this.charged = 0;
    this.pageOne = true; // until settle()
    this.rangeOk = true;
    this.running = false; // the whole download has been asked for
    this.blocks = []; // { from, to, bytes?: Uint8Array, pending?: Promise }
    this.asked = []; // requests of this breath
    this.gather = 0;
    this.aborter = aborter;
    this.startedAt = 0;
    this.transport = null;
    this.failed = null;
    this.complete = false;
    this.done = new Promise((resolve, reject) => { this._resolve = resolve; this._reject = reject; });
    this.done.catch(() => {});
    this.wanted = new Promise((resolve) => { this._want = resolve; });
  }

  get rate() {
    const elapsed = (this.now() - this.startedAt) / 1000;
    return this.startedAt && elapsed > 0.2 ? this.streamed / elapsed : 0;
  }

  get signal() { return this.aborter.signal; }

  async open() {
    const whole = () => this.fetchImpl(this.url, { signal: this.signal });
    if (this.size > 0 && this.size <= WHOLE_BYTES) return whole();
    const head = this.fetchImpl(this.url, { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` }, signal: this.signal });
    // Its size is in the catalogue, so its end is asked for beside its start.
    if (this.size > 0) this.startTail(this.size);
    const res = await head;
    const got = rangeAnswer(res);
    if (!got || got.from !== 0) {
      // Not a range: the whole file (or a refusal), which the caller reads.
      this.blocks.length = 0;
      if (res.status !== 206 && res.status !== 416) return res;
      drop(res);
      return whole();
    }
    // The service worker's kept copy is on this device already: read whole.
    if (res.headers.get('x-vetmock-library-hash')) { this.blocks.length = 0; drop(res); return whole(); }
    this.length = got.length;
    this.head = res.body;
    this.headTo = got.to;
    this.used += 1;
    this.spend(0, got.to, res);
    // The catalogue's size was wrong, so the end was cut in the wrong place.
    if (this.size !== got.length) this.blocks.length = 0;
    return null;
  }

  /** Wires a PDFDataRangeTransport to this source. */
  attach(transport) {
    this.transport = transport;
    transport.requestDataRange = (begin, end) => this.request(begin, end);
    transport.abort = () => this.abort();
    this.pump();
    // pdf.js reads the end of a PDF first, always, but only once its worker
    // has loaded and the trailer has been asked for.
    if (this.length <= WHOLE_BYTES) this.startWhole();
    else if (!this.blocks.length) this.startTail(this.length);
    return transport;
  }

  /** Page one is on screen: the whole file is fetched now, and everything waits for it. */
  settle() { this.pageOne = false; this.startWhole(); }

  startWhole() { this._want(); }

  abort() {
    this.aborter.abort();
    clearTimeout(this.gather);
    this.head?.cancel?.().catch?.(() => {});
    this.startWhole(); // lets pump() end
  }

  async pump() {
    // The first bytes. A break here is not the end: the download brings them again.
    try { await this.feed(this.head, 0, this.headTo); } catch { this.startWhole(); }
    let resumed = false;
    while (this.streamed < this.length) {
      await this.wanted;
      try {
        if (this.signal.aborted) throw this.signal.reason;
        this.running = true;
        this.startedAt ||= this.now();
        await this.feed(await (resumed ? this.restBody() : this.wholeBody()), resumed ? this.streamed : 0, this.length);
      } catch (error) {
        if (this.signal.aborted) { this._reject(error); return; }
        // The download broke. It is picked up ONCE where it stopped, by one
        // range to the end of the file (counted as those bytes, never more
        // than a reopen); the range limits stay as they were. If that cannot
        // be done, nothing more is fetched and the reader says so.
        if (!resumed) { resumed = true; continue; }
        this.failed = error;
        this._reject(error);
        this.onFail?.(error);
        return;
      }
    }
    if (this.signal.aborted) { this._reject(this.signal.reason); return; }
    this.transport.onDataProgressiveDone();
    this.complete = true;
    this._resolve(this.length);
  }

  /** Hands on a body that starts at byte `at`, less what pdf.js already has. */
  async feed(body, at, to) {
    const reader = body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const known = Math.max(0, this.streamed - at);
      at += value.byteLength;
      if (known >= value.byteLength) continue;
      this.streamed = at;
      this.transport.onDataProgressiveRead(known ? value.subarray(known) : value);
      // Counted out loud only for the file itself: its first bytes say nothing about the wait.
      if (this.running) this.transport.onDataProgress(this.streamed, this.length);
    }
    if (at !== to) throw new Error('short_download');
  }

  async wholeBody() {
    const res = await this.fetchImpl(this.url, { signal: this.signal });
    const length = Number(res.headers.get('content-length')) || this.length;
    if (res.status !== 200 || !res.body || length !== this.length) { drop(res); throw new Error('download_refused'); }
    return res.body;
  }

  /** The rest of the file from where the download stopped, or a throw. */
  async restBody() {
    const from = this.streamed;
    const res = await this.fetchImpl(this.url, { headers: { Range: `bytes=${from}-${this.length - 1}` }, signal: this.signal });
    const got = rangeAnswer(res);
    if (got?.from !== from || got.to !== this.length || got.length !== this.length) { drop(res); throw new Error('resume_refused'); }
    return res.body;
  }

  // Always on a later turn: pdf.js registers the request's reader only after
  // requestDataRange returns, and an answer before that is dropped.
  deliver(begin, end, blocks) {
    const chunk = new Uint8Array(end - begin);
    for (const { from, to, bytes } of blocks) {
      const at = Math.max(from, begin);
      chunk.set(bytes.subarray(at - from, Math.min(to, end) - from), at - begin);
    }
    setTimeout(() => {
      try { this.transport.onDataRange(begin, chunk); } catch { /* the request was cancelled (document closed) */ }
    }, 0);
  }

  request(begin, end) {
    const held = this.blocksFor(begin, end);
    if (held) { this.answerFrom(held, [{ begin, end }]); return; }
    // After a download that could not be picked up again, nothing more is
    // fetched for this open (a page turn must not become a range each).
    if (this.failed) { this.onFail?.(this.failed); return; }
    if (!this.pageOne || end <= this.headTo) { this.leave(end); return; }
    this.asked.push({ begin, end });
    this.gather ||= setTimeout(() => { this.gather = 0; this.read(this.asked.splice(0)); }, GATHER_MS);
  }

  /** The blocks that hold [begin, end) between them, or null where one is missing. */
  blocksFor(begin, end) {
    const held = [];
    for (let at = begin; at < end; at = held.at(-1).to) {
      const block = this.blocks.find((b) => b.from <= at && b.to > at);
      if (!block) return null;
      held.push(block);
    }
    return held;
  }

  /** Reads what these requests need, neighbours in one range. */
  read(asks) {
    const groups = [];
    for (const ask of asks.sort((x, y) => x.begin - y.begin)) {
      const last = groups.at(-1);
      if (last && ask.begin - last.end <= RANGE_CHUNK) { last.end = Math.max(last.end, ask.end); last.asks.push(ask); } else groups.push({ ...ask, asks: [ask] });
    }
    for (const { begin, end, asks: mine } of groups) {
      if (!this.blocksFor(begin, end)) {
        // Only what no block brings: both ends of a request may be here already.
        let from = begin;
        let to = end;
        for (let b; (b = this.blocks.find((x) => x.from <= from && x.to > from)); from = b.to);
        for (let b; (b = this.blocks.find((x) => x.from < to && x.to >= to)); to = b.from);
        const plan = planRange(from, to, {
          length: this.length, held: Math.max(this.streamed, this.headTo), running: this.running, rate: this.rate, open: this.pageOne,
          next: Math.min(this.length, ...this.blocks.filter((b) => b.from >= to).map((b) => b.from)),
          rangeOk: this.rangeOk, used: this.used, maxRanges: this.maxRanges, spent: this.spent, charged: this.charged,
        });
        if (plan.kind === 'wait') { this.leave(end); continue; }
        this.startBlock(plan);
      }
      this.answerFrom(this.blocksFor(begin, end), mine);
    }
  }

  answerFrom(blocks, asks) {
    const answer = (ok) => { for (const { begin, end } of asks) { if (ok) this.deliver(begin, end, blocks); else this.leave(end); } };
    if (blocks.every((b) => b.bytes)) answer(true);
    else Promise.all(blocks.map((b) => b.pending || true)).then((all) => answer(all.every(Boolean)));
  }

  /** Left to the download, which starts now unless the first bytes answer it. */
  leave(end) {
    if (this.failed) this.onFail?.(this.failed);
    else if (end > this.headTo) this.startWhole();
  }

  startTail(length) {
    this.length ||= length;
    return this.startBlock({ from: tailFrom(length), to: length });
  }

  startBlock({ from, to }) {
    this.used += 1;
    this.charged += to;
    const block = { from, to };
    block.pending = this.fetchBlock(block).then((bytes) => {
      block.bytes = bytes;
      block.pending = null;
      return true;
    }, () => {
      const at = this.blocks.indexOf(block);
      // One cut for a size the file does not have says nothing about ranges.
      if (at >= 0) { this.blocks.splice(at, 1); this.rangeOk = false; }
      return false;
    });
    this.blocks.push(block);
    return block;
  }

  /** What a range turned out to cost: its own bytes when the server says it read only those. */
  spend(from, to, res) {
    this.spent += to - from;
    if (from === 0) this.charged += to;
    else if (res.headers.get('x-vetmock-read') === 'range') this.charged -= from;
  }

  async fetchBlock({ from, to }) {
    const res = await this.fetchImpl(this.url, { headers: { Range: `bytes=${from}-${to - 1}` }, signal: this.signal });
    const got = rangeAnswer(res);
    if (got?.from !== from || got.to !== to || (this.length && got.length !== this.length)) { drop(res); throw new Error('range_refused'); }
    this.spend(from, to, res);
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength !== to - from) throw new Error('range_short');
    return bytes;
  }
}
