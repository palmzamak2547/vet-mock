// ============================================================
// ai/athene.js — VetMock AI asks Athene, and the key both sides share
// ============================================================
// Athene is the assistant of CUVETSMO, the vet students' club (cuvetsmo.com),
// a Supabase edge function. The two servers share one key,
// ATHENE_VETMOCK_BRIDGE_KEY, sent as the x-athene-bridge header; with it unset
// here, both directions are off. Athene asking VetMock is ai/bridge.js.
//
// askAthene asks while ai.vetmock.com answers (pipeline.js): within 1.5 s or
// not at all, and only a 200 JSON answer with ok counts. Its items become
// sources of their own kind, 'athene'. Kept free of the corpus, so the admin's
// status card (system-status.js) can probe it cheaply.
//   request  POST ATHENE_URL, x-athene-bridge, { bridge: { op: 'search', query, max: 6 } }
//   answer   { ok: true, covered, items: [{ title, url, snippet, text }] }
// ============================================================

import { createHash, timingSafeEqual } from 'node:crypto';
import { SNIPPET_CHARS } from './config.js';
import { clip, stripBroken, stripEmoji } from './text.js';

export const ATHENE_URL = 'https://snmjxaydjykosdzxwjnv.supabase.co/functions/v1/ai-chat';
const ATHENE_MS = 1500;
const ATHENE_MAX = 3; // Athene's sources in one answer
const ATHENE_CONTEXT = 1500; // characters of each, as much as a library page

export const bridgeKey = (env = process.env) => String(env.ATHENE_VETMOCK_BRIDGE_KEY || '').trim();

const digest = (s) => createHash('sha256').update(String(s)).digest();
/** The shared key, compared in constant time; with no key set here, no one is let in. */
export function bridgeAllowed(header, env = process.env) {
  const key = bridgeKey(env);
  return Boolean(key) && typeof header === 'string' && timingSafeEqual(digest(header.trim()), digest(key));
}

// What Athene knows and the corpus does not: the club, the faculty, the university.
// Not "ติดต่อ": "โรคติดต่อ" is in half the corpus.
export const ATHENE_TOPIC = /สโมสร|cuvetsmo|คณะ|จุฬา|มหาวิทยาลัย|ระเบียบ|ประกาศ|กิจกรรม|ชมรม|ทุนการศึกษา|หอพัก|หอใน|ลงทะเบียน|รับน้อง|ค่าเทอม|ค่าธรรมเนียม|ปฏิทินการศึกษา|คณบดี|ภาควิชา|อาจารย์|โรงพยาบาลสัตว์|ฝึกงาน|เบอร์โทร|อีเมล|ตึก|อาคาร|\bchula|\bfaculty\b|\bclubs?\b|\bdean\b/i;

/** Ask Athene, or not: the club or the faculty named, or a question the corpus does not cover. */
export const wantsAthene = (question, covered) => !covered || ATHENE_TOPIC.test(question);

const plain = (s) => stripEmoji(stripBroken(typeof s === 'string' ? s : '')).trim();
const httpsUrl = (u) => {
  try {
    const x = new URL(String(u || ''));
    return x.protocol === 'https:' ? x.href : '';
  } catch {
    return '';
  }
};

// one of Athene's items as a numbered source, or nothing when it lacks a title, a link or text
function atheneSource(it) {
  if (!it || typeof it !== 'object') return null;
  const title = clip(plain(it.title), 140);
  const url = httpsUrl(it.url);
  const text = plain(it.text) || plain(it.snippet);
  if (!title || !url || !text) return null;
  return {
    kind: 'athene',
    title,
    url,
    snippet: clip(plain(it.snippet) || text, SNIPPET_CHARS),
    context: text.length > ATHENE_CONTEXT ? `${text.slice(0, ATHENE_CONTEXT - 1)}…` : text,
  };
}

/**
 * Athene's sources for one question. Anything but a 200 JSON answer with ok
 * (no key here, Athene not deployed yet, an error, an old streaming reply, the
 * time limit) is no sources, silently; `status` says which, for the status card.
 * @returns {Promise<{ status: number|string, covered: boolean, items: Array }>}
 */
export async function askAthene(query, { env = process.env, fetchImpl = fetch, signal, timeoutMs = ATHENE_MS } = {}) {
  const none = (status) => ({ status, covered: false, items: [] });
  const key = bridgeKey(env);
  if (!key) return none('off');
  const timer = AbortSignal.timeout(timeoutMs);
  try {
    const r = await fetchImpl(ATHENE_URL, {
      method: 'POST',
      redirect: 'error',
      headers: { 'content-type': 'application/json', 'x-athene-bridge': key },
      body: JSON.stringify({ bridge: { op: 'search', query: String(query).replace(/\s+/g, ' ').trim().slice(0, 400), max: 6 } }),
      signal: signal ? AbortSignal.any([signal, timer]) : timer,
    });
    if (r.status !== 200) return none(r.status);
    if (!/json/i.test(r.headers.get('content-type') || '')) return none('not-json');
    const data = await r.json();
    if (data?.ok !== true || !Array.isArray(data.items)) return none('not-json');
    const items = data.items.map(atheneSource).filter(Boolean).slice(0, ATHENE_MAX);
    return { status: 200, covered: data.covered === true && items.length > 0, items };
  } catch {
    return none(timer.aborted ? 'timeout' : 'error');
  }
}
