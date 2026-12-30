// ============================================================
// /api/ai-chat.js — the streaming assistant behind ai.vetmock.com
// ============================================================
// A research-preview chat that answers Thai veterinary students from
// VetMock's own governed content, with numbered citations, and can also hand
// out real bank questions as an in-chat quiz, deep-link into vetmock.com,
// find research papers, and answer questions about VetMock itself.
//
//   OPTIONS  CORS preflight for the chat origin (allowedOrigin)
//   GET      { ok, configured, stats }: is a model key set, and how much the
//            chat can answer from, counted from the loaded corpora. No model
//            call. Edge-cacheable for 10 minutes.
//   GET ?health=1  { health: ok|degraded|down, primary, fallback }: no token
//            spent, no secret (ai/health.js). Cached 3 minutes, rate-limited.
//   POST     { messages, image } → text/event-stream:
//            status → sources → cards? → delta… → check → done   (or error)
//   POST with x-athene-bridge: { bridge } → JSON, VetMock's sources for
//            Athene, CUVETSMO's assistant, server to server (ai/bridge.js)
//
// Everything that can refuse a request does so BEFORE the stream opens, as a
// JSON status the page can read: 400 input (input.js), 429/503 rate or
// budget (limits.js). After the stream opens the status line is already 200,
// so failures arrive as an `error` event and the stream ends.
//
// The pipeline itself (plan, retrieval, quiz, actions, papers, writing, the
// grounding check) lives in api/_lib/ai/, one small module per concern;
// pipeline.js reads top to bottom as the order of events.
//
// No model or vendor name is ever put in a user-facing field: `done.model`
// is "primary" or "fallback". The one log line per request carries timings
// and counts only, never message text or the client address.
// ============================================================

import { allowedOrigin, clientIP, rateLimit, warmStore } from './_lib/rate-limit.js';
import { requireChula } from './_lib/chula-gate.js';
import { trialPassOf, requirePass, passKey } from './_lib/guest-pass.js';
import { chatConfig } from './_lib/ai/config.js';
import { validateChatInput, INPUT_MESSAGES } from './_lib/ai/input.js';
import { checkLimits, LIMIT_MESSAGES } from './_lib/ai/limits.js';
import { openStream } from './_lib/ai/sse.js';
import { runChat, chatStats, questionCounts, ERROR_MESSAGES } from './_lib/ai/pipeline.js';
import { warmCorpus } from './_lib/ai/corpus.js';
import { warmLibrary } from './_lib/ai/library.js';
import { aiHealth, CACHE_MS } from './_lib/ai/health.js';
import { validateVoiceTool, runVoiceTool, VOICE_TOOL_ERRORS } from './_lib/ai/voice-tools.js';
import { bridgeAllowed } from './_lib/ai/athene.js';
import { validateBridge, bridgeSearch, BRIDGE_RATE } from './_lib/ai/bridge.js';

// Literal on purpose: the platform reads this object statically from the
// source, so an imported constant would be invisible to it and the function
// would get the 10-second default, which cuts a streaming answer off.
export const config = {
  runtime: 'nodejs',
  maxDuration: 60,
};

const UNAVAILABLE = 'ผู้ช่วยยังไม่พร้อมให้บริการในตอนนี้';

export default async function handler(req, res) {
  const t0 = Date.now();
  // the store's handshake runs while the gate answers
  if (req.method === 'POST') warmStore();
  const origin = req.headers.origin;
  const allowed = allowedOrigin(req);

  if (req.method === 'GET') {
    // Public counts with no credentials, cached at the edge: any origin may
    // read them. A per-origin header on a cached response would be served to
    // the next origin too (or be missing when a header-less request filled
    // the cache), and the chat page's own fetch would fail for ten minutes.
    res.setHeader('Access-Control-Allow-Origin', '*');
    // ?health=1: can the AI answer right now, from a free balance read and the
    // fallback's key alone (ai/health.js). For the scheduled watch.
    if (/[?&]health=1/.test(req.url || '')) {
      const rl = await rateLimit(`ai-health:${clientIP(req)}`, 20, 10 * 60 * 1000);
      // A limiter that is down does not hide the answer: it costs no token.
      if (!rl.ok && !rl.unavailable) {
        if (rl.retryAfter) res.setHeader('Retry-After', String(rl.retryAfter));
        res.setHeader('Cache-Control', 'no-store');
        return res.status(429).json({ error: 'rate' });
      }
      res.setHeader('Cache-Control', `public, s-maxage=${CACHE_MS / 1000}`);
      return res.status(200).json(await aiHealth());
    }
    const cfg = chatConfig();
    let stats = {};
    try { stats = await chatStats(); } catch { stats = {}; }
    const complete = Object.keys(stats).length === 6;
    // ?warm=1 (sent when a student starts typing) must reach an instance, so it is
    // never cached: it builds the corpus while they type instead of after they send
    const warm = /[?&]warm=1/.test(req.url || '');
    // ...and opens the connection to the study library and wakes its search,
    // so the first answer's slides are not the ones that miss the start
    if (warm) await warmLibrary();
    res.setHeader('Cache-Control', complete && !warm ? 'public, s-maxage=600, stale-while-revalidate=3600' : 'no-store');
    return res.status(200).json({ ok: true, configured: cfg.configured, stats });
  }

  if (allowed) {
    res.setHeader('Access-Control-Allow-Origin', allowed);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-VetMock-Pass');
    res.setHeader('Access-Control-Max-Age', '7200');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(204).end();
  }
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, GET, OPTIONS');
    return res.status(405).json({ error: 'method', message: 'ใช้ได้เฉพาะ GET และ POST' });
  }
  if (origin && !allowed) return res.status(403).json({ error: 'origin', message: 'เว็บนี้ไม่ได้รับอนุญาตให้เรียกใช้ผู้ช่วย' });
  // Athene asks server to server with the shared key (ai/bridge.js): never a student, so it
  // meets neither the Chula wall nor a student's limits, and is answered before them.
  if (req.headers['x-athene-bridge'] !== undefined) return bridge(req, res, t0);
  // Members only while the Chula wall is on; the library is then read with their own token.
  // A trial link (_lib/guest-pass.js) speaks for a request with no session: its holder is a
  // guest, and each request uses one of the link's messages, whatever is answered after this.
  const pass = trialPassOf(req);
  const gate = pass ? await requirePass(pass, res, { count: true }) : await requireChula(req, res);
  if (!gate) return undefined;

  // A malformed JSON body throws when req.body is first read (the platform
  // parses lazily): that is the caller's error, and it is a 400.
  let body;
  try {
    body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
  } catch {
    return res.status(400).json({ error: 'input', message: INPUT_MESSAGES.shape });
  }
  // The voice agent's tools (ai/voice-tools.js): one JSON answer, not a stream.
  // A trial link's call is answered too, as a guest: no token, so the library is not read, and
  // each tool call has used one of the link's messages above.
  if (body && typeof body === 'object' && body.voice) return voiceTool(req, res, body.voice, gate, pass);
  const input = validateChatInput(body);
  if (!input.ok) return res.status(400).json({ error: 'input', message: input.message });

  const cfg = chatConfig();
  if (!cfg.configured) return res.status(503).json({ error: 'unavailable', message: UNAVAILABLE });

  // The corpus starts loading while the limiter round-trips (cold start
  // overlaps them instead of adding to them).
  warmCorpus();
  const tl = Date.now();
  const limit = await checkLimits(gate.userId || `ip:${clientIP(req)}`, { dailyCap: cfg.dailyCap });
  const tLimit = Date.now() - tl;
  if (!limit.ok) {
    if (limit.body.retryAfter) res.setHeader('Retry-After', String(limit.body.retryAfter));
    return res.status(limit.status).json(limit.body);
  }

  const stream = openStream(res);
  try {
    // Only a member's token reads the library and earns its links an open ticket.
    await runChat(input, { send: stream.send, signal: stream.signal, t0, tLimit, token: gate.member ? gate.token : null });
  } catch (err) {
    console.error('[ai-chat] unexpected', String(err?.stack || err?.message || err).slice(0, 600));
    stream.send('error', { reason: 'unexpected', message: ERROR_MESSAGES.unexpected });
  } finally {
    stream.end();
  }
  return undefined;
}

// One JSON answer for Athene. The key first, so a wrong one costs nothing and uses none of the
// bridge's counter; then the body; then that counter, which fails closed (a request it cannot
// count is not served). The counter and the search run side by side and the answer waits for
// both, so a refused request is still never served; asked first, the counter's round trip was
// added to every answer. The log line holds timings and counts, never the question.
async function bridge(req, res, t0) {
  if (!bridgeAllowed(req.headers['x-athene-bridge'])) return res.status(401).json({ ok: false, error: 'unauthorized' });
  let body;
  try {
    body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
  } catch {
    return res.status(400).json({ ok: false, error: 'input' });
  }
  const input = validateBridge(body?.bridge);
  if (!input.ok) return res.status(400).json({ ok: false, error: 'input' });
  const timings = {};
  const counted = rateLimit(BRIDGE_RATE.key, BRIDGE_RATE.max, BRIDGE_RATE.windowMs)
    .finally(() => { timings.limit = Date.now() - t0; });
  const searched = bridgeSearch(input, { deps: { questionCounts }, timings }).then((out) => ({ out }), (err) => ({ err }));
  const [rl, { out, err }] = await Promise.all([counted, searched]);
  if (!rl.ok) {
    if (rl.retryAfter) res.setHeader('Retry-After', String(rl.retryAfter));
    return res.status(rl.unavailable ? 503 : 429).json({ ok: false, error: rl.unavailable ? 'unavailable' : 'rate', retryAfter: rl.retryAfter });
  }
  if (err) {
    console.error('[ai-bridge] failed', String(err?.message || err).slice(0, 300));
    return res.status(500).json({ ok: false, error: 'unexpected' });
  }
  const ms = Date.now() - t0;
  console.log('[ai-bridge]', JSON.stringify({ ms, op: input.op, ...timings, member: input.member, n: out.items?.length, pictures: out.pictures?.items.length, quiz: out.quiz?.questions.length, files: out.files?.length, opened: out.item?.kind, locked: out.locked, covered: out.covered }));
  return res.status(200).json({ ok: true, ms, ...out });
}

// A spoken turn waits on this answer, so it never queues behind the chat's
// budget: its own counter, per student, per trial link (as /api/ai-voice counts its call), or per
// address while the wall is off.
async function voiceTool(req, res, raw, gate, pass) {
  const input = validateVoiceTool(raw);
  if (!input.ok) return res.status(400).json({ error: 'input', message: VOICE_TOOL_ERRORS.shape });
  warmCorpus();
  const t0 = Date.now();
  const who = gate.userId || (gate.trial && pass ? passKey(pass) : `ip:${clientIP(req)}`);
  const rl = await rateLimit(`ai-voice:tool:${who}`, 240, 60 * 60 * 1000);
  if (!rl.ok) {
    if (rl.retryAfter) res.setHeader('Retry-After', String(rl.retryAfter));
    return res.status(rl.unavailable ? 503 : 429).json({ error: 'rate', message: rl.unavailable ? LIMIT_MESSAGES.unavailable : VOICE_TOOL_ERRORS.rate, retryAfter: rl.retryAfter });
  }
  try {
    const out = await runVoiceTool(input, { deps: { questionCounts } });
    console.log('[ai-voice-tool]', JSON.stringify({ op: input.op, ms: Date.now() - t0, hit: out.covered ?? out.found, n: out.items?.length || out.card?.questions?.length || 0 }));
    return res.status(200).json(out);
  } catch (err) {
    console.error('[ai-voice-tool] failed', input.op, String(err?.message || err).slice(0, 300));
    return res.status(500).json({ error: 'unexpected', message: ERROR_MESSAGES.unexpected });
  }
}
