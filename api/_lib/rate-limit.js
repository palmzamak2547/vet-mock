// Shared quotas use Upstash in deployed environments. A configured limiter
// outage returns a retryable 503; it never grants a fresh instance-local budget.
// The in-memory backend is only for development without shared credentials.

// --- In-memory fallback (current behavior) ---
const buckets = new Map();

// A bucket is garbage only once its OWN window has closed. The sweep used to
// drop any bucket idle for a minute regardless of its window, so on an
// instance running without Upstash the 24-hour provider budgets
// (provider:llm:daily, provider:resend:daily, ...) quietly reset after sixty
// quiet seconds — a cap that only held while traffic never paused.
// Exported for the unit test; the 1% random trigger below is not testable.
export function sweepInMemory(now = Date.now()) {
  for (const [k, v] of buckets) {
    if (now - v.first > v.winMs) buckets.delete(k);
  }
}

function rateLimitInMemory(key, max, winMs, by = 1) {
  const now = Date.now();
  if (Math.random() < 0.01) sweepInMemory(now);
  let b = buckets.get(key);
  if (!b || now - b.first > winMs) {
    b = { first: now, winMs, count: by };
    buckets.set(key, b);
    return b.count > max ? { ok: false, retryAfter: Math.max(1, Math.ceil(winMs / 1000)) } : { ok: true, retryAfter: 0 };
  }
  b.count += by;
  if (b.count > max) {
    // Never 0: a Retry-After of zero invites an immediate retry into the
    // same closed window.
    return { ok: false, retryAfter: Math.max(1, Math.ceil((winMs - (now - b.first)) / 1000)) };
  }
  return { ok: true, retryAfter: 0 };
}

// --- Upstash KV backend (used when env vars present) ---
// Uses a sliding-window counter via SET … EX + INCR atomic ops over
// REST. No SDK install required — universal fetch.

const UPSTASH_URL = (typeof process !== 'undefined' && process.env?.UPSTASH_REDIS_REST_URL) || '';
const UPSTASH_TOKEN = (typeof process !== 'undefined' && process.env?.UPSTASH_REDIS_REST_TOKEN) || '';
const HAS_UPSTASH = !!(UPSTASH_URL && UPSTASH_TOKEN);
let _loggedBackend = false;
let lastFailureLog = 0;
// 3.5 s, not 1.8 s: any call can be the one that opens a new connection to the
// store (two limits asked side by side, or the first call after a quiet
// minute), and on 15 Nov 2026 a new connection took about 2 s from this
// region. With 1.8 s the first chat of every fresh instance was refused, and
// warming one connection (5.227.11) did not help the second one opened
// beside it. A store that is really down still fails closed, 1.7 s later.
const SHARED_TIMEOUT_MS = 3500;
const SLOW_CALL_MS = 1200;
let lastSlowLog = 0;
// The first call of a fresh instance also pays the name lookup and the TLS
// handshake to the store. On 15 Nov 2026 the first chat of every new
// deployment was refused ("shared limiter unavailable") because that call
// took longer than the 1.8 s a warm one is given. A cold call gets the room
// it needs; a warm one keeps the short limit, so a store that is really down
// still fails closed quickly.
const COLD_TIMEOUT_MS = 6000;
export const STORE_TIMEOUTS = Object.freeze({ warm: SHARED_TIMEOUT_MS, cold: COLD_TIMEOUT_MS });
let storeWarm = false;

function unavailable() {
  if (Date.now() - lastFailureLog > 60_000) {
    console.warn('[rate-limit] shared limiter unavailable; request deferred');
    lastFailureLog = Date.now();
  }
  return { ok: false, unavailable: true, retryAfter: 30 };
}

export function sendRateLimitFailure(res, limit) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Retry-After', String(limit.retryAfter));
  return res.status(limit.unavailable ? 503 : 429).json({
    error: limit.unavailable ? 'Service temporarily unavailable' : 'Too many requests',
    reason: limit.unavailable ? 'temporarily_unavailable' : 'rate_limited',
    retryAfter: limit.retryAfter,
  });
}

async function upstashPipeline(commands) {
  // Upstash REST pipeline: POST array of commands → array of results.
  const cold = !storeWarm;
  const started = Date.now();
  const res = await fetch(`${UPSTASH_URL}/pipeline`, {
    redirect: 'error',
    method: 'POST',
    signal: AbortSignal.timeout(cold ? COLD_TIMEOUT_MS : SHARED_TIMEOUT_MS),
    headers: {
      'Authorization': `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`upstash ${res.status}`);
  const body = await res.json();
  const took = Date.now() - started;
  if (!cold && took > SLOW_CALL_MS && Date.now() - lastSlowLog > 60_000) {
    lastSlowLog = Date.now();
    console.log('[rate-limit] slow store call on a warm instance:', took, 'ms');
  }
  if (cold && !storeWarm) {
    storeWarm = true;
    console.log('[rate-limit] first store call of this instance took', Date.now() - started, 'ms');
  }
  return body;
}

let warming = false;
/**
 * Open the connection to the store as the instance starts, so the name lookup
 * and the TLS handshake run while the caller does other work (the gate) and
 * the first real limiter call finds the connection ready. One PING, never
 * awaited, never counted against a limit, never able to fail a request; at
 * most one in flight, and nothing once the store has answered or when it is
 * not configured.
 */
export function warmStore() {
  if (!HAS_UPSTASH || storeWarm || warming) return;
  warming = true;
  upstashPipeline([['PING']]).catch(() => {}).finally(() => { warming = false; });
}

async function rateLimitUpstash(key, max, winMs, by = 1) {
  const winSec = Math.ceil(winMs / 1000);
  const k = `rl:${key}`;
  try {
    // Atomic: INCR + (set TTL only if first time via SET NX EX)
    // We use a 2-command pipeline: INCR k, EXPIRE k winSec NX
    // (NX = only set TTL if not already set — preserves the original
    //  window start across requests within the same window)
    const results = await upstashPipeline([
      by === 1 ? ['INCR', k] : ['INCRBY', k, String(by)],
      ['EXPIRE', k, String(winSec), 'NX'],
    ]);
    const count = Array.isArray(results) && results[0]?.result;
    if (!Number.isFinite(count) || results[0]?.error || results[1]?.error
      || typeof results[1]?.result !== 'number') {
      return unavailable();
    }
    if (count > max) {
      // Get current TTL to surface a useful retryAfter
      try {
        const ttlRes = await upstashPipeline([['TTL', k]]);
        const ttl = ttlRes?.[0]?.result;
        return { ok: false, retryAfter: typeof ttl === 'number' && ttl > 0 ? ttl : winSec };
      } catch {
        return { ok: false, retryAfter: winSec };
      }
    }
    return { ok: true, retryAfter: 0 };
  } catch (err) {
    // A local counter cannot enforce a shared spending ceiling. Keep the
    // request retryable instead of silently granting fresh quotas per instance.
    return unavailable();
  }
}

/**
 * Sliding-window rate limit. Async (was sync before — callers must
 * `await`). API: returns { ok, retryAfter } same as before.
 *
 * @param {string} key   — identifier (usually IP)
 * @param {number} max   — max requests in window
 * @param {number} winMs — window size (ms)
 * @param {{ by?: number }} [opts] — how much this request counts (bytes, for a byte budget)
 * @returns {Promise<{ ok: boolean, retryAfter: number }>}
 */
export async function rateLimit(key, max, winMs, { by = 1 } = {}) {
  const step = Number.isSafeInteger(by) && by > 0 ? by : 1;
  const sharedRequired = process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
  if (!_loggedBackend) {
    console.log(`[rate-limit] using ${HAS_UPSTASH ? 'upstash' : sharedRequired ? 'unconfigured' : 'in-memory'}`);
    _loggedBackend = true;
  }
  if (HAS_UPSTASH) return rateLimitUpstash(key, max, winMs, step);
  if (sharedRequired) return unavailable();
  return rateLimitInMemory(key, max, winMs, step);
}

/**
 * This instance's own counter, for a reading surface that stays open when the
 * shared limiter cannot count (api/library-blob.js): a bound per instance
 * instead of a refusal. Never a substitute for a shared spending ceiling.
 */
export function rateLimitLocal(key, max, winMs, { by = 1 } = {}) {
  return rateLimitInMemory(`local:${key}`, max, winMs, Number.isSafeInteger(by) && by > 0 ? by : 1);
}

/**
 * The one way a route behind the Chula gate counts its caller.
 *
 * - A Chula member (`gate.member === true`, decided by the database) is
 *   counted on `<route>:user:<id>` at `max` and nowhere else: one limiter
 *   call, and classmates on one campus address never share a quota or lock
 *   each other out.
 * - Anyone else (a guest, or a free account while the wall is off) is counted
 *   by address at `max`, on the same `<route>:<ip>` key as before. A free
 *   account gets no counter of its own, so throwaway accounts buy nothing.
 * - `addressMax` (feedback only, since it sends mail): a member allowed by
 *   their own counter is then counted on `<route>:addr:<ip>` too. The address
 *   is never incremented by a request the account's counter refused.
 *
 * Fails closed like rateLimit(): an unavailable limiter comes back
 * `{ ok: false, unavailable: true }`, which sendRateLimitFailure answers 503.
 */
export async function limitCaller(req, gate, route, max, windowMs, { addressMax = 0 } = {}) {
  const ip = clientIP(req);
  const uid = gate?.member === true && typeof gate.userId === 'string' && gate.userId ? gate.userId.slice(0, 64) : '';
  if (!uid) return rateLimit(`${route}:${ip}`, max, windowMs);
  const mine = await rateLimit(`${route}:user:${uid}`, max, windowMs);
  if (!mine.ok || !addressMax) return mine;
  const address = await rateLimit(`${route}:addr:${ip}`, addressMax, windowMs);
  // Marked, so the caller can say it was the shared network, not this member.
  return address.ok || address.unavailable ? address : { ...address, scope: 'address' };
}

/**
 * Give back what a rateLimit() took (`by`, one count unless said otherwise) for
 * a request that then did not use it: the provider failed before anything
 * started, or another limit refused it. Best-effort; the TTL is set again only
 * if the key has none, so a refund never makes a counter permanent.
 */
export async function rateRefund(key, winMs, { by = 1 } = {}) {
  if (HAS_UPSTASH) {
    try {
      await upstashPipeline([by === 1 ? ['DECR', `rl:${key}`] : ['DECRBY', `rl:${key}`, String(by)], ['EXPIRE', `rl:${key}`, String(Math.ceil(winMs / 1000)), 'NX']]);
    } catch {
      // best-effort: the student loses one count at worst
    }
    return;
  }
  const b = buckets.get(key);
  if (b && b.count > 0) b.count = Math.max(0, b.count - by);
}

// --- Shared Upstash KV (same DB, same REST client) ------------------
// Small best-effort JSON cache, used by the AI answer cache. A missing
// or failing backend reads as a miss and writes vanish silently — the
// caller must always be correct without it.

export async function kvGetJSON(key) {
  if (!HAS_UPSTASH) return null;
  try {
    const r = await upstashPipeline([['GET', key]]);
    const raw = r?.[0]?.result;
    if (typeof raw !== 'string') return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function kvSetJSON(key, value, ttlSec) {
  if (!HAS_UPSTASH) return;
  try {
    const raw = JSON.stringify(value);
    if (raw.length > 100_000) return; // keep the shared rate-limit DB lean
    await upstashPipeline([['SET', key, raw, 'EX', String(Math.max(1, Math.floor(ttlSec)))]]);
  } catch {
    // best-effort
  }
}

/** Best-effort client IP extraction for rate-limit keys (not auth!). */
export function clientIP(req) {
  // Vercel documents x-vercel-forwarded-for as its platform-owned copy of
  // x-forwarded-for. Prefer it so a future proxy in front of Vercel cannot
  // replace the generic header and mint arbitrary rate-limit buckets.
  const candidates = [
    req.headers['x-vercel-forwarded-for'],
    req.headers['x-forwarded-for'],
    req.headers['x-real-ip'],
    req.socket?.remoteAddress,
  ];
  for (const value of candidates) {
    if (value === null || value === undefined || value === '') continue;
    const first = String(value).split(',')[0].trim().slice(0, 128);
    if (first) return first;
  }
  return 'unknown';
}

/**
 * Allowed origins for CORS (returns the origin if allowed, else null).
 *
 * Two checks, in order:
 *   1) **Same-origin auto-allow** — if the request's Origin host matches
 *      the request's own Host header, it's coming from the same Vercel
 *      deployment that's serving the API. Trustworthy by definition;
 *      auto-allow without needing manual allowlist updates. This handles
 *      custom domains, every Vercel preview URL, project rename, etc.
 *   2) **Static allowlist fallback** — for cross-origin requests we
 *      genuinely want to support (e.g. local dev hitting prod API).
 */
export const PREVIEW_ORIGIN_RE = /^https:\/\/vetmock-[a-z0-9-]+-palmzamak2547s-projects\.vercel\.app$/;

export function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return null;

  // (1) Same-origin auto-allow
  const host = req.headers.host;
  if (host) {
    try {
      const u = new URL(origin);
      if (u.host === host) return origin;
    } catch {
      // malformed Origin → fall through to allowlist
    }
  }

  // (2) Static allowlist (for legitimate cross-origin scenarios)
  const allow = [
    'https://vetmock.com',
    'https://vetmock.vercel.app',                 // the old address, while learners move
    'https://vet-mock.vercel.app',
    // Preview deployments of this team's projects (vetmock, vetmock-ai,
    // vetmock-vca): Vercel names them <project>-<hash>-<team>.vercel.app and
    // <project>-git-<branch>-<team>.vercel.app. A bare vetmock-*.vercel.app is
    // a name any account can take, so the team suffix is required.
    PREVIEW_ORIGIN_RE,
    'http://localhost:5173',
    'http://localhost:4173',
    'http://localhost:4174',
    'https://ai.vetmock.com',
    'http://localhost:43130',
    'http://localhost:43131',
  ];
  for (const a of allow) {
    if (typeof a === 'string' && origin === a) return origin;
    if (a instanceof RegExp && a.test(origin)) return origin;
  }
  return null;
}
