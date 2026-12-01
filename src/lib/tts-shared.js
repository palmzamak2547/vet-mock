// ============================================================
// tts-shared — pre-generated question audio, the same for everyone
// ============================================================
// scripts/tts-clips.mjs speaks each stem, option, option label and
// explanation once and stores it on R2 behind tts.vetmock.com, named by
// clipKey(text, generation). Two generations exist: e1 (ElevenLabs Sarah)
// and g1 (Gemini Kore), each with a per-subject manifest listing its clips,
// so a tap knows at once whether it can play them or must fall back to the
// live voices. Clips also land in this device's IndexedDB, so a question
// heard once replays offline.
// ============================================================

import { createAudioCache } from './tts-cache.js';
import { canWarmQuestion } from './read-aloud-store.js';
import { SHARED_GENS, SHARED_TTS, clipKey, clipParts, clipText, clipUrl, manifestUrl, optionLabel, segmentStarts } from './tts-text.js';

const FETCH_TIMEOUT_MS = 8000;
const MANIFEST_TIMEOUT_MS = 3000;
const cache = createAudioCache({ dbName: 'vmx-tts-shared' });
const manifests = new Map(); // 'gen/subject' -> Promise<Set<string> | null> (complete: the whole subject is voiced)

function fetchJson(url, ms, signal, missing = null) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  const abort = () => ctrl.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const read = async () => {
    const r = await fetch(url, { signal: ctrl.signal, mode: 'cors', credentials: 'omit' });
    return r.ok ? r.json() : r.status === 404 ? missing : null;
  };
  return waitFor(read(), ctrl.signal).finally(() => {
    clearTimeout(t);
    signal?.removeEventListener('abort', abort);
  });
}

// null = could not be read (offline); a failed read is retried next tap.
// A manifest is a list of clip names, or { complete, keys } for a
// generation that serves a subject only once it is whole: the Set it
// resolves to carries complete as a property.
export function loadManifest(subject, g = SHARED_TTS) {
  if (!subject) return Promise.resolve(null);
  const id = `${g.gen}/${subject}`;
  let p = manifests.get(id);
  if (!p) {
    p = fetchJson(manifestUrl(subject, g), MANIFEST_TIMEOUT_MS, undefined, [])
      .then((list) => {
        const keys = Array.isArray(list) ? list : Array.isArray(list?.keys) ? list.keys : null;
        if (!keys) return null;
        const set = new Set(keys);
        // A whole-subject generation is complete only where its manifest says
        // so: a missing one (404, read as []) or a plain list is not.
        set.complete = g.wholeSubject ? list?.complete === true : keys.length > 0 || list?.complete === true;
        return set;
      })
      .catch(() => null);
    manifests.set(id, p);
    p.then((set) => { if (!set) manifests.delete(id); });
  }
  return p;
}

// part: { key, url } from sharedPlan. The key names the clip in the
// device cache; it already carries the model and voice. The timeout covers
// the body too: a download that stalls after its headers would otherwise
// leave the read-aloud loading for ever.
const CLIP_TIMEOUT_MS = 20000;
const WARM_LIMIT = 3;
const warmClips = new Map();
const pendingClips = new Map();

function recentWarmClip(key) {
  const hit = warmClips.get(key);
  if (hit) {
    warmClips.delete(key);
    warmClips.set(key, hit);
  }
  return hit;
}

function waitFor(promise, signal, timeout) {
  if (!signal && timeout === undefined) return promise;
  let timer;
  let abort;
  return new Promise((resolve, reject) => {
    abort = () => reject(signal?.reason);
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
    if (timeout !== undefined) {
      timer = setTimeout(() => reject(new DOMException('Clip timed out', 'TimeoutError')), timeout);
    }
    promise.then(resolve, reject);
  }).finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  });
}

async function downloadClip({ key, url }, signal) {
  const cached = await cache.read(key);
  if (signal.aborted) throw signal.reason;
  if (cached) return cached;
  const r = await fetch(url, { signal, mode: 'cors', credentials: 'omit' });
  if (!r.ok) throw new Error(`clip ${r.status}`);
  const buf = await r.arrayBuffer();
  if (!buf.byteLength) throw new Error('empty clip');
  cache.write(key, buf);
  return buf;
}

function pendingClip(part) {
  const { key } = part;
  const existing = pendingClips.get(key);
  if (existing) return existing;
  const controller = new AbortController();
  const entry = { controller, bytes: null, claimed: false, players: 0, warmers: 0 };
  const timer = setTimeout(() => controller.abort(), CLIP_TIMEOUT_MS);
  entry.promise = waitFor(downloadClip(part, controller.signal), controller.signal)
    .then((bytes) => { entry.bytes = bytes; return bytes; })
    .finally(() => {
      clearTimeout(timer);
      if (pendingClips.get(key) === entry) pendingClips.delete(key);
      if (!entry.bytes && warmClips.get(key) === entry) warmClips.delete(key);
    });
  pendingClips.set(key, entry);
  return entry;
}

function cancelClip(key, entry) {
  if (pendingClips.get(key) !== entry) return;
  pendingClips.delete(key);
  if (warmClips.get(key) === entry) warmClips.delete(key);
  entry.controller.abort();
}

export async function warmSharedAudio(part, signal) {
  if (!part || !canWarmQuestion() || signal?.aborted || recentWarmClip(part.key)?.bytes) return;
  const entry = pendingClip(part);
  if (!entry.claimed && !warmClips.has(part.key)) {
    warmClips.set(part.key, entry);
    if (warmClips.size > WARM_LIMIT) {
      const oldest = warmClips.keys().next().value;
      const evicted = warmClips.get(oldest);
      warmClips.delete(oldest);
      if (!evicted.claimed) cancelClip(oldest, evicted);
    }
  }
  entry.warmers++;
  try {
    await waitFor(entry.promise, signal);
  } catch { /* a hint only */ }
  finally {
    entry.warmers--;
    if (!entry.claimed && !entry.warmers && !entry.bytes) cancelClip(part.key, entry);
  }
}

export async function getSharedAudio(part, signal, timeout = CLIP_TIMEOUT_MS) {
  if (signal?.aborted) throw signal.reason;
  const warm = recentWarmClip(part.key)?.bytes;
  if (warm) return warm;
  const entry = pendingClip(part);
  entry.claimed = true;
  entry.players++;
  try {
    return await waitFor(entry.promise, signal, timeout);
  } finally {
    entry.players--;
    if (!entry.players && !entry.bytes) cancelClip(part.key, entry);
  }
}

/**
 * The clips for one question in reading order, or null when any is missing.
 * stem and options are the question's own text (options in display order);
 * an explanation is read as a stem with no options.
 * Each item: { key, url, gen, text, kind: 'stem' | 'label' | 'option', option }
 * (option: the display index a label or option belongs to), all from one
 * generation: the newest whose manifest lists every clip. A segmented
 * generation gives a piece one item per sentence-sized part, each with
 * full (the piece's whole text), from (the words before it) and segs.
 * A whole-subject generation plays only where its manifest is complete.
 */
export async function sharedPlan({ stem, options, lang, subject, signal, prefetch = true }) {
  const parts = [];
  const add = (text, kind, option = -1) => { if (text) parts.push({ text, kind, option }); };
  add(clipText(stem, lang), 'stem');
  (options || []).forEach((o, i) => {
    const t = clipText(o, lang);
    if (!t) return;
    add(optionLabel(i, lang), 'label', i);
    add(t, 'option', i);
  });
  if (!parts.length) return null;
  // Every generation's manifest is asked for at once, then they are read in
  // order, newest first: only the voice that wins downloads its first clip,
  // and a generation without the question costs no request for one.
  const gens = SHARED_GENS.map(async (g) => {
    const manifest = await loadManifest(subject, g);
    // A generation that serves whole subjects only: nothing until it is done.
    if (g.wholeSubject && !manifest?.complete) return null;
    const pieces = parts.flatMap((p) => {
      const segs = clipParts(p.text, g);
      const starts = segmentStarts(p.text, segs);
      return segs.map((text, k) => ({ ...p, text, full: p.text, from: starts[k], segs: segs.length }));
    });
    const keys = await Promise.all(pieces.map((p) => clipKey(p.text, g)));
    const plan = pieces.map((p, i) => ({ ...p, key: keys[i], url: clipUrl(keys[i], g), gen: g.gen }));
    const whole = manifest ? plan.every((p) => manifest.has(p.key))
      // No manifest (offline): play only if every clip is already on the device.
      : (await Promise.all(plan.map((p) => cache.read(p.key)))).every(Boolean);
    return whole ? plan : null;
  });
  for (const g of gens) {
    const plan = await g;
    if (!plan) continue;
    if (prefetch) {
      plan[0].buf = getSharedAudio(plan[0], signal);
      plan[0].buf.catch(() => {});
    }
    return plan;
  }
  return null;
}

// The second each word of a part's text starts ({ w } beside an e1 clip,
// scripts/tts-clips.mjs), or null: g1 clips and options carry none.
const words = new Map();
const pendingWords = new Map();
const WORD_CACHE_LIMIT = 64;
export function loadWords(part, { warm = false, signal } = {}) {
  if (part.gen !== 'e1' || part.kind !== 'stem') return Promise.resolve(null);
  if (warm && signal?.aborted) return Promise.resolve(null);
  const url = part.url.replace(/\.mp4$/, '.json');
  if (words.has(url)) {
    const hit = words.get(url);
    words.delete(url);
    words.set(url, hit);
    return Promise.resolve(hit);
  }
  let entry = pendingWords.get(url);
  if (!entry) {
    const controller = new AbortController();
    entry = { controller, warmers: 0, claimed: false };
    entry.promise = fetchJson(url, FETCH_TIMEOUT_MS, controller.signal)
      .then((j) => (Array.isArray(j?.w) ? j.w : null))
      .catch(() => null)
      .then((timings) => {
        if (pendingWords.get(url) === entry) {
          pendingWords.delete(url);
          words.set(url, timings);
          if (words.size > WORD_CACHE_LIMIT) words.delete(words.keys().next().value);
        }
        return timings;
      });
    pendingWords.set(url, entry);
  }
  if (!warm) entry.claimed = true;
  if (!warm) return entry.promise;
  entry.warmers++;
  return waitFor(entry.promise, signal).catch(() => null).finally(() => {
    entry.warmers--;
    if (!entry.claimed && !entry.warmers && pendingWords.get(url) === entry) {
      pendingWords.delete(url);
      entry.controller.abort();
    }
  });
}

// Opens the connection to the clip host ahead of the first tap (DNS, TCP
// and TLS are three round trips on a phone network). Once per page.
let preconnected = false;
export function preconnect() {
  if (preconnected || typeof document === 'undefined') return;
  if (document.querySelector(`link[rel="preconnect"][href="${SHARED_TTS.base}"]`)) return;
  preconnected = true;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = SHARED_TTS.base;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
}

// Prefetch the manifests for a student who has used read-aloud before, so
// their next tap starts without waiting on them.
export function warmShared(subject) {
  preconnect();
  try {
    if (window.localStorage.getItem('vmx-tts-used') !== '1') return;
  } catch { return; }
  for (const g of SHARED_GENS) loadManifest(subject, g);
}
