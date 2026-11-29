// @ts-check
// ============================================================
// doc-download.js — a library file read in the page, then handed over
// ============================================================
// On a phone, a tablet or an app's own browser, a tap on a download reads the
// file here. The ring fills from the real byte count; a connection that drops
// picks up where it stopped (the blob route answers Range for a document whose
// size the shelf records); a link refused as expired is minted again; and the
// bytes must hash to the shelf's sha256_16, or read the same twice, before
// anything is offered. The
// student then sends the file to an app (GoodNotes, Files, Drive) or saves it,
// with a tap of their own, which the browser asks for in both cases. A
// desktop browser keeps its own download: it streams to disk and shows its
// own progress.
// ============================================================
import { inAppBrowser } from './inapp.js';

/** Above this a file is left to the browser's own download: the page would hold it in memory twice. */
export const PAGE_READ_MAX_BYTES = 80 * 1024 * 1024;
// Waits before each try on a line that is up but failing, about 16 s in all: long enough for a lift or a
// switch from Wi-Fi to mobile data. A browser that says it is offline waits for the line instead (whenOnline).
const RETRY_DELAYS_MS = [500, 1500, 4000, 10000];
// A response that sends nothing for this long is a dropped line too: it is cut, and the read resumes with Range.
const IDLE_MS = 20_000;
// Times the bytes read so far may be thrown away (a piece that does not fit, a range the server ignored, a
// count the server does not agree with) before the read gives up: each one costs the whole file again.
const MAX_RESTARTS = 2;
const PAINT_MS = 250;

export const DROPPED = 'การเชื่อมต่อหลุด ลองอีกครั้งเมื่อเน็ตกลับมา';
export const EXPIRED = 'ลิงก์ไฟล์หมดอายุ เปิดหน้านี้ใหม่แล้วลองอีกครั้ง';
export const MISMATCH = 'ไฟล์ที่ได้ไม่ตรงกับในคลัง ลองอีกครั้ง';
export const OFFLINE = 'ออฟไลน์อยู่ และยังไม่เคยเปิดไฟล์นี้ในเครื่องนี้ จึงดาวน์โหลดไม่ได้ตอนนี้';
export const FAILED = 'ดาวน์โหลดไม่สำเร็จ ลองอีกครั้ง';
export const BUSY = 'ใช้บ่อยเกินไป รอสักครู่แล้วลองใหม่';

/** The 429 note, with the wait the server names in Retry-After (seconds) when it names one. @param {string|null} [retryAfter] */
export function busyMessage(retryAfter) {
  const s = Math.ceil(Number(retryAfter));
  if (!Number.isFinite(s) || s <= 0) return BUSY;
  return s < 60 ? `ใช้บ่อยเกินไป รอ ${s} วินาทีแล้วลองใหม่` : `ใช้บ่อยเกินไป รอ ${Math.ceil(s / 60)} นาทีแล้วลองใหม่`;
}

const browserOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** Resolves when the browser says it is online again. @param {AbortSignal} [signal] @returns {Promise<void>} */
function browserOnline(signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    if (typeof globalThis.addEventListener !== 'function') { resolve(); return; }
    const done = () => { globalThis.removeEventListener('online', done); signal?.removeEventListener('abort', stop); resolve(); };
    const stop = () => { globalThis.removeEventListener('online', done); reject(abortError()); };
    globalThis.addEventListener('online', done);
    signal?.addEventListener('abort', stop, { once: true });
    if (!browserOffline()) done(); // back between the check and the listener
  });
}

/**
 * How this device takes a file. 'native': the browser's own download.
 * 'page': read here, then share or save. 'leave': an app's own browser that
 * can neither download nor share a file, so the way out is the system browser.
 * @param {{ coarse?: boolean, inApp?: string|null, shareFiles?: boolean, streams?: boolean, size?: number }} [env]
 * @returns {'native'|'page'|'leave'}
 */
export function deliveryFor({ coarse = false, inApp = null, shareFiles = false, streams = true, size = 0 } = {}) {
  // A file of unknown size has no ceiling to hold it under, so it is left to the browser as well.
  const fits = streams && size > 0 && size <= PAGE_READ_MAX_BYTES;
  if (inApp) return shareFiles && fits ? 'page' : 'leave';
  return coarse && shareFiles && fits ? 'page' : 'native';
}

/** deliveryFor, asked of this browser. */
export function deviceDelivery(size = 0) {
  const nav = typeof navigator === 'undefined' ? null : navigator;
  let shareFiles = false;
  try {
    shareFiles = typeof nav?.canShare === 'function' && typeof File === 'function'
      && nav.canShare({ files: [new File(['%PDF'], 'check.pdf', { type: 'application/pdf' })] });
  } catch { shareFiles = false; }
  return deliveryFor({
    coarse: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
    inApp: inAppBrowser(nav?.userAgent),
    shareFiles,
    streams: typeof Response === 'function' && typeof ReadableStream === 'function',
    size,
  });
}

/** Save bytes under a name through the browser's own download. */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Safari asks before it saves; the link must outlive a slow answer.
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
}

const abortError = () => new DOMException('Aborted', 'AbortError');

/** @param {number} ms @param {AbortSignal} [signal] @returns {Promise<void>} */
function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    const stop = () => { clearTimeout(t); reject(abortError()); };
    const t = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve(); }, ms);
    signal?.addEventListener('abort', stop, { once: true });
  });
}

/** @param {ArrayBuffer} bytes @returns {Promise<string|null>} null where the browser has no digest (an insecure origin) */
async function sha256Hex(bytes) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  return Array.from(new Uint8Array(await subtle.digest('SHA-256', bytes)), (n) => n.toString(16).padStart(2, '0')).join('');
}

/**
 * Reads a library file whole, in the page.
 * @param {object} o
 * @param {() => Promise<string>} o.resolve mints the file's link; called again when the link is refused
 * @param {number} [o.size] the shelf's byte count, the ring's denominator until the server names its own
 * @param {string} [o.sha256_16] the shelf's hash prefix, which the bytes must match (or read the same twice)
 * @param {string} [o.type]
 * @param {(loaded: number, total: number) => void} [o.onProgress] at most every 250 ms, and once at the end
 * @param {(waiting: boolean) => void} [o.onOffline] true while the read waits for the browser to be online
 * @param {AbortSignal} [o.signal]
 * @param {typeof fetch} [o.fetchImpl]
 * @param {(ms: number, signal?: AbortSignal) => Promise<void>} [o.sleep]
 * @param {() => boolean} [o.offline]
 * @param {(signal?: AbortSignal) => Promise<void>} [o.whenOnline]
 * @param {number} [o.idleMs]
 * @param {(bytes: ArrayBuffer) => Promise<string|null>} [o.digestHex]
 * @param {() => number} [o.now]
 * @returns {Promise<Blob>}
 */
export async function readDocBytes({
  resolve, size = 0, sha256_16 = '', type = 'application/pdf', onProgress, onOffline, signal,
  fetchImpl = (u, init) => fetch(u, init), sleep = wait, offline = browserOffline, whenOnline = browserOnline,
  idleMs = IDLE_MS, digestHex = sha256Hex, now = Date.now,
}) {
  let url = await resolve();
  let total = size > 0 ? size : 0;
  /** @type {Uint8Array<ArrayBuffer>[]} */
  let parts = [];
  let loaded = 0;
  let painted = -Infinity;
  const paint = (force = false) => {
    const t = now();
    if (onProgress && (force || t - painted >= PAINT_MS)) { painted = t; onProgress(loaded, total); }
  };
  let restarts = 0;
  const restart = () => {
    if (loaded > 0 && ++restarts > MAX_RESTARTS) throw new Error(FAILED);
    parts = [];
    loaded = 0;
  };
  // A drop after fresh bytes starts the count again: a long file on a train
  // may drop many times and still finish, while a dead line gives up after four.
  let drops = 0;
  let dropAt = -1;
  const dropped = async () => {
    if (signal?.aborted) throw abortError();
    if (offline()) {
      // Not a failed try: what was read waits for the line to come back, and the student can still stop it.
      onOffline?.(true);
      try { await whenOnline(signal); } finally { onOffline?.(false); }
      await sleep(RETRY_DELAYS_MS[0], signal); // a line that has just come back is given a moment
      return;
    }
    if (loaded > dropAt) drops = 0;
    dropAt = loaded;
    if (drops >= RETRY_DELAYS_MS.length) throw new Error(DROPPED);
    await sleep(RETRY_DELAYS_MS[drops++], signal);
  };
  let reminted = false;
  let firstHex = null;
  paint(true);
  for (;;) {
    if (signal?.aborted) throw abortError();
    // Each request has its own controller: the student's stop cuts it, and so does a line that goes quiet.
    const req = new AbortController();
    const stopReq = () => req.abort();
    signal?.addEventListener('abort', stopReq, { once: true });
    let idle;
    const awake = () => { clearTimeout(idle); idle = setTimeout(stopReq, idleMs); };
    const done = () => { clearTimeout(idle); signal?.removeEventListener('abort', stopReq); };
    let res;
    try {
      awake();
      res = await fetchImpl(url, { headers: loaded > 0 ? { Range: `bytes=${loaded}-` } : {}, signal: req.signal });
    } catch {
      done();
      await dropped();
      continue;
    }
    const drop = () => res.body?.cancel().catch(() => {});
    if (/[?&]offline=1(&|$)/.test(url) && !res.ok) { done(); drop(); throw new Error(OFFLINE); }
    if (res.status === 401 || res.status === 403 || res.status === 410) {
      done();
      drop();
      if (reminted) throw new Error(EXPIRED);
      reminted = true;
      url = await resolve();
      continue;
    }
    if (res.status === 416 && loaded > 0) {
      done();
      drop();
      // Asked past the end. The server names the real size (bytes */N): whole if that is what is here (the
      // hash decides the rest), else start over.
      const end = /^bytes \*\/(\d+)$/.exec(res.headers.get('content-range') || '');
      if (end && Number(end[1]) === loaded) total = loaded;
      if (!(total && loaded === total)) { restart(); await dropped(); continue; }
    } else if (res.status === 429) {
      // The library's byte budget for this account or network: another try now is refused the same way.
      done();
      drop();
      throw new Error(busyMessage(res.headers.get('retry-after')));
    } else if (res.status >= 500) {
      done();
      drop();
      await dropped();
      continue;
    } else if (res.status === 206) {
      const m = /^bytes (\d+)-\d+\/(\d+|\*)$/.exec(res.headers.get('content-range') || '');
      if (!m || Number(m[1]) !== loaded) {
        // Not the bytes asked for: start over rather than splice a wrong piece in.
        done();
        drop();
        restart();
        await dropped();
        continue;
      }
      // The server's count, not the shelf's, is what the bytes will add up to; the hash still decides.
      if (m[2] !== '*') total = Number(m[2]);
    } else if (res.status === 200) {
      if (loaded > 0) { // the range was ignored, so this is the file from byte 0
        try { restart(); } catch (err) { done(); drop(); throw err; }
      }
      const len = Number(res.headers.get('content-length'));
      if (!res.headers.get('content-encoding') && len > 0) total = len;
    } else {
      done();
      drop();
      throw new Error(FAILED);
    }

    if (res.status === 200 || res.status === 206) {
      const reader = res.body?.getReader();
      try {
        if (!reader) {
          const whole = new Uint8Array(await res.arrayBuffer());
          parts.push(whole);
          loaded += whole.byteLength;
        } else {
          for (;;) {
            const { done: end, value } = await reader.read();
            if (end) break;
            awake();
            parts.push(value);
            loaded += value.byteLength;
            paint();
          }
        }
      } catch {
        done();
        await dropped();
        continue;
      }
      done();
      // A stream that ends short without an error is a drop too.
      if (total && loaded < total) { await dropped(); continue; }
    }

    paint(true);
    const blob = new Blob(parts, { type });
    parts = []; // the pieces are in the blob now; holding both would keep the file in memory twice over
    if (sha256_16) {
      const hex = await digestHex(await blob.arrayBuffer());
      if (hex !== null && !hex.startsWith(sha256_16.toLowerCase())) {
        // Read it once more from byte 0: a spliced resume is the likeliest culprit. Two reads that agree are
        // the file the library serves now (a row on this device can predate a corrected upload); two that
        // differ are refused.
        if (firstHex === null) {
          firstHex = hex;
          restart();
          continue;
        }
        if (hex !== firstHex) throw new Error(MISMATCH);
      }
    }
    return blob;
  }
}
