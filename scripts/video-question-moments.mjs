#!/usr/bin/env node
// ============================================================
// video-question-moments.mjs — the minute of lecture each question is taught at
// ============================================================
//   node scripts/video-question-moments.mjs --plan      what a run would read; how often the hand-cited minute is among the candidates
//   node --env-file=<file holding DEEPSEEK_API_KEY> scripts/video-question-moments.mjs --verify --spend <yuan>
//                                                       read each question's candidates and keep the line that teaches it
//   node scripts/video-question-moments.mjs --audit     the kept lines against every minute cited by hand
//   node scripts/video-question-moments.mjs --write     src/data/video-question-moments.generated.js from the kept lines
//   node scripts/video-question-moments.mjs --why <subject#id>
//
//   --subject a,b   only these subjects       --cited | --uncited   with or without a minute cited by hand
//   --limit N       the first N questions     --every N             one question in every N
//
// Two steps. The words of every lecture of the question's subject name a few
// stretches that may teach it (scripts/lib/question-moments.mjs). Then a model reads those
// stretches with the question and names the line that teaches the fact, or
// says none does. Its answer is kept only when the line it names is one it was
// given and the words it copies are in that line, so a made-up minute cannot
// pass.
//
// Reads the video pipeline's output (VIDEO_DATA_DIR, C:/dev/vetmock-video-data:
// analysis.json carries each lecture's timed lines) and the banks. The
// transcripts are private and stay out of this public repository, so this
// runs where the pipeline ran, like scripts/video-registry.mjs. What it keeps
// between runs (question-moments.jsonl, with the copied words) stays beside
// the transcripts; what it writes to the repository is a video, a second and
// a term of the question.
//
// A paid run reads the account's balance first and stops at the money --spend
// allows; a question whose words have not changed is never read twice.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bankFiles, readBank } from './lib/bank-file.mjs';
import { citesIn, seconds } from './lint-citation-moments.mjs';
import { questionTerms, lectureIndex, candidates, excerpt, APART } from './lib/question-moments.mjs';
import { factHash, answerTextOf } from '../src/lib/question-moment.js';
import { extractJSON } from '../api/_lib/llm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = process.env.VIDEO_DATA_DIR || 'C:/dev/vetmock-video-data';
const OUT = path.join(ROOT, 'src/data/video-question-moments.generated.js');
const KEPT = path.join(DATA, 'question-moments.jsonl');
const URL_ = 'https://api.deepseek.com/chat/completions';
const MODEL = process.env.LLM_MODEL || 'deepseek-flash';

// Stretches a question is read against, in passes: the best one alone, then
// three more, then four more, each pass only when the one before found no
// line. The minute cited by hand was inside the first 1, 4 and 8 stretches for
// 66, 82 and 89 of 100 questions (504 questions, 1 Dec 2026).
const PASSES = [1, 3, 4];
const K = PASSES.reduce((a, b) => a + b, 0);
const EDGE = 60; // seconds past a topic's stretch still counted as inside it: its borders are estimates
// How much more a stretch counts in a lecture the question's topic was placed
// in, and inside the placed stretch itself. Read against 504 questions with a
// minute cited by hand (1 Dec 2026): searching only the placed stretch missed
// most of them (a topic is placed at its first quarter of an hour, its facts
// are taught all lecture long), and every lecture of the subject unweighted
// sent the search to other recordings twice as often as these weights do.
const PRIOR = { topic: 1.5, stretch: 2 };
const CHUNK = 8; // seconds of speech per printed line
const LEAD = 6; // seconds before the line a link opens at, so the sentence is heard from its start
const NEAR = 120; // a kept line this close to a minute cited by hand agrees with it
// Yuan per million tokens at the peak rate, a ceiling: deepseek-flash is
// US$0.30 in and US$1.20 out at peak and half that off-peak, which is every
// hour but 01:00-04:00 and 06:00-10:00 UTC on weekdays
// (api-docs.deepseek.com/quick_start/pricing, read 1 Dec 2026). The balance
// posts late, so a run is stopped by its own token count, never by the
// balance it reads. Tokens served from the cache cost less and are counted
// at the full rate, so the count stays a ceiling.
const PRICE = { in: 2.2, out: 8.7 };
const peak = (d = new Date()) => { const h = d.getUTCHours(); return d.getUTCDay() >= 1 && d.getUTCDay() <= 5 && ((h >= 1 && h < 4) || (h >= 6 && h < 10)); };
// The verifier's instructions, numbered: an answer kept under other instructions is read again.
const METHOD = 3;
const FLOOR = 60; // yuan the account keeps: the app's own model calls draw on the same key

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const keyOf = (q) => `${q.subject}#${q.id}`;

function strings(v, at, out) {
  if (typeof v === 'string') out.push([at, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, `${at}[${i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) strings(x, at ? `${at}.${k}` : k, out);
  return out;
}

/** Every minute of a recording the question cites by hand: { id, at, end }. */
function citesOf(q) {
  const out = [];
  for (const [, text] of strings(q, '', [])) for (const c of citesIn(text)) out.push({ id: c.id, at: seconds(c.start), end: c.end ? seconds(c.end) : seconds(c.start) });
  return out.filter((c) => Number.isFinite(c.at));
}

async function loadQuestions() {
  const rows = [];
  for (const file of bankFiles(path.join(ROOT, 'src/data'))) rows.push(...(await readBank(file)).questions);
  return rows;
}

/**
 * A lecture's slides with the seconds each was up. The pipeline places a
 * slide to the minute, and the slides it could not hear share the minute of
 * the one before: each is up from its minute to the next placed slide's.
 */
function slidesOf(id, analysis) {
  const file = path.join(DATA, id, 'deck.json');
  if (!analysis.pages?.length || !fs.existsSync(file)) return [];
  const text = new Map(JSON.parse(fs.readFileSync(file, 'utf8')).pages.map((p) => [p.page, p.text]));
  const placed = analysis.pages.filter((p) => p.taught && Number.isFinite(p.at) && p.page > 1);
  const starts = [...new Set(placed.map((p) => p.at))].sort((a, b) => a - b);
  const endOf = (at) => starts[starts.indexOf(at) + 1] ?? Math.min(at + 600, analysis.duration || at + 600);
  return placed.map((p) => ({ at: p.at, end: endOf(p.at), text: text.get(p.page) || '' }));
}

/** Every lecture the library keeps whose timed lines are on this machine. */
async function loadLectures() {
  const { VIDEO_REGISTRY } = await import(pathToFileURL(path.join(ROOT, 'src/data/video-registry.generated.js')).href);
  const lectures = new Map();
  for (const id of Object.keys(VIDEO_REGISTRY)) {
    const file = path.join(DATA, id, 'analysis.json');
    if (!fs.existsSync(file)) continue;
    const a = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(a.lines) || a.lines.length < 20) continue;
    lectures.set(id, {
      id,
      subjects: a.subjects?.length ? a.subjects : [a.subject].filter(Boolean),
      title: String(a.title || '').replace(/\s+/g, ' ').trim(),
      duration: a.duration || VIDEO_REGISTRY[id].durationSec || 0,
      lecture: lectureIndex(a.lines, a.duration || 0, slidesOf(id, a)),
    });
  }
  return { lectures, registry: VIDEO_REGISTRY };
}

/**
 * The stretches a question is read against, best first, and the terms that
 * found them: searched for in every lecture of the question's subject and in
 * the lectures its topic was placed in, which count for more.
 */
function retrieve(q, { lectures, topics, bySubject, k = K, prior = PRIOR }) {
  const terms = questionTerms(q);
  // Where the pipeline placed the question's topic: lecture -> its stretches.
  const stretches = new Map();
  for (const c of topics[q.topic] || []) if (lectures.has(c.v)) stretches.set(c.v, [...(stretches.get(c.v) || []), c]);
  const pool = new Set(stretches.keys());
  for (const L of bySubject.get(q.subject) || []) pool.add(L.id);
  const found = [];
  for (const v of pool) {
    const at = stretches.get(v);
    for (const cand of candidates(lectures.get(v).lecture, terms, k)) {
      const inside = !!at && at.some((c) => cand.end > c.s - EDGE && cand.start < c.e + EDGE);
      found.push({ v, ...cand, score: cand.score * (inside ? prior.stretch : at ? prior.topic : 1) });
    }
  }
  found.sort((a, b) => b.score - a.score || (a.v < b.v ? -1 : a.v > b.v ? 1 : a.start - b.start));
  const cands = [];
  for (const c of found) {
    if (cands.length >= k) break;
    if (cands.every((x) => x.v !== c.v || Math.abs(x.start - c.start) >= APART)) cands.push(c);
  }
  return { terms, cands };
}

/** A candidate as the model reads it: the slide up then, and the speech in lines of about CHUNK seconds. */
function printed(L, cand) {
  const { lines, slide } = excerpt(L.lecture, cand);
  const chunks = [];
  for (const l of lines) {
    const last = chunks[chunks.length - 1];
    if (last && l.t - last.t < CHUNK) last.text += ` ${l.text}`;
    else chunks.push({ t: Math.floor(l.t), text: l.text });
  }
  return { chunks, slide: slide.slice(0, 300) };
}

// A minute cited by hand inside the question's own text would hand the model the answer.
const CITED = /[A-Za-z0-9_-]{11}(?:\s*,?\s*\[[\d:\s–-]+\])+|\[\d{1,3}:\d{2}(?::\d{2})?(?:\s*[-–]\s*\d{1,3}:\d{2}(?::\d{2})?)?\]/g;
const clean = (text, n) => String(text || '').replace(CITED, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const squash = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[\s​"'“”‘’.,;:!?()[\]…-]+/g, '');

const SYSTEM = `You match an exam question to the moment of a recorded veterinary lecture that teaches its answer. The lecture is in Thai. Its text is YouTube's automatic captions: English terms are often misheard or written in Thai letters, and the slide on screen, when given, spells them correctly.
You get the question, its topic, its right answer, its wrong choices, its explanation, and a few numbered stretches of lectures. A stretch is timed lines "[m:ss] words" under its lecture's title, sometimes with the slide shown then.
Find the ONE line where the lecturer teaches the fact that makes the right answer right: the same thing said about the same subject (the same disease, organism, drug, species, organ, stage or number).
These are NOT it: a line that only names a word of the question; a line that lists the term in passing; a line that says the same word about another subject; a line that teaches one of the wrong choices; a slide that shows the fact while the speech is about something else; a stretch of a lecture whose title shows it teaches another disease or species than the question's.
When the fact is taught over several lines, name the line where the teaching of it starts.
When no stretch teaches the fact, say so. That is a correct and common answer: never pick the nearest thing.
Then test your line: would a student who heard only that line and the few after it know the right answer from the wrong choices? A line that leads up to the fact, that says the fact exists without stating it ("they are treated differently"), that states a neighbouring fact of the same topic, or that needs a later minute to finish the thought, fails the test.
Return JSON only: {"stretch": <the stretch's number, or null>, "t": "<the m:ss of that line, exactly as printed>", "quote": "<15 to 40 characters copied exactly from that line>", "taught": "<what the lecturer says there, one short English sentence, nothing the lines do not say>", "enough": <true when the line passes the test, false when it does not>}`;

const usage = { calls: 0, prompt: 0, completion: 0, cached: 0, yuan: 0 };

async function ask(text) {
  // An excerpt cut between the two halves of a surrogate pair leaves one half, which the API refuses as JSON.
  const user = text.toWellFormed();
  for (let attempt = 0; ; attempt += 1) {
    try {
      const res = await fetch(URL_, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
        body: JSON.stringify({ model: MODEL, max_tokens: 220, temperature: 0, response_format: { type: 'json_object' }, thinking: { type: 'disabled' }, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] }),
      });
      if (!res.ok) throw new Error(`model answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = await res.json();
      usage.calls += 1;
      usage.prompt += data.usage?.prompt_tokens || 0;
      usage.completion += data.usage?.completion_tokens || 0;
      usage.cached += data.usage?.prompt_cache_hit_tokens || 0;
      usage.yuan += ((data.usage?.prompt_tokens || 0) * PRICE.in + (data.usage?.completion_tokens || 0) * PRICE.out) / 1e6 / (peak() ? 1 : 2);
      const out = extractJSON(data.choices?.[0]?.message?.content || '');
      if (!out) throw new Error('reply was not JSON');
      return out;
    } catch (err) {
      // Twice more, a little later: a dropped connection or a busy minute. A third failure is the run's to report.
      if (attempt >= 2) throw err;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
}

/** The account's balance in yuan, or null when it cannot be read. */
async function balance() {
  try {
    const res = await fetch('https://api.deepseek.com/user/balance', { headers: { authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` } });
    if (!res.ok) return null;
    const info = (await res.json()).balance_infos?.find((b) => b.currency === 'CNY');
    const n = Number(info?.total_balance);
    return Number.isFinite(n) ? n : null;
  } catch { return null; }
}

/**
 * Read one question against its candidates: { pick: { v, at, quote } } when a
 * line teaches it, { pick: null, reason } when none does or the reply names a
 * line or words it was never given.
 */
async function verify(q, cands, lectures) {
  const blocks = cands.map((c) => printed(lectures.get(c.v), c));
  const wrong = Array.isArray(q.options) && Number.isInteger(q.answer) ? q.options.filter((o, i) => i !== q.answer && typeof o === 'string').join(' | ') : '';
  const user = [
    `QUESTION: ${clean(q.q, 700)}`,
    q.topic ? `TOPIC: ${q.topic}` : '',
    `RIGHT ANSWER: ${typeof q.answer === 'boolean' ? `the statement in the question is ${q.answer ? 'TRUE' : 'FALSE'}` : clean(answerTextOf(q), 300)}`,
    wrong ? `WRONG CHOICES: ${clean(wrong, 300)}` : '',
    q.explain ? `EXPLANATION: ${clean(q.explain, 600)}` : '',
    ...blocks.map((b, i) => `\n### ${i + 1}\nLECTURE: ${lectures.get(cands[i].v).title || 'untitled'}${b.slide ? `\nSLIDE: ${b.slide}` : ''}\n${b.chunks.map((l) => `[${clock(l.t)}] ${l.text}`).join('\n')}`),
  ].filter(Boolean).join('\n');
  const out = await ask(user);
  if (out.stretch === null || out.stretch === undefined || out.stretch === '') return { pick: null, reason: 'none', taught: String(out.taught || '').slice(0, 160) };
  const i = Number(out.stretch) - 1;
  const block = blocks[i];
  if (!block) return { pick: null, reason: 'a stretch it was not given' };
  const quote = squash(out.quote);
  if (quote.length < 8) return { pick: null, reason: 'no words copied' };
  const said = seconds(String(out.t || ''));
  // The words settle where: the line that holds them, the named one first.
  const holds = block.chunks.map((l, n) => ({ l, n })).filter(({ l, n }) => squash(`${l.text} ${block.chunks[n + 1]?.text || ''}`).includes(quote) && !squash(block.chunks[n + 1]?.text || '').includes(quote));
  if (!holds.length) return { pick: null, reason: 'copied words not in the stretch' };
  if (!Number.isFinite(said)) return { pick: null, reason: 'no line named' };
  const best = holds.sort((a, b) => Math.abs(a.l.t - said) - Math.abs(b.l.t - said))[0];
  if (Math.abs(best.l.t - said) > 30) return { pick: null, reason: 'the line named and the words copied are apart' };
  if (out.enough !== true) return { pick: null, reason: 'leads up to it', near: { v: cands[i].v, at: best.l.t }, taught: String(out.taught || '').slice(0, 160) };
  return { pick: { v: cands[i].v, at: best.l.t, quote: String(out.quote).slice(0, 80) }, taught: String(out.taught || '').slice(0, 160) };
}

/** What earlier runs kept: the last line per question wins. */
function loadKept() {
  const kept = new Map();
  if (!fs.existsSync(KEPT)) return kept;
  for (const line of fs.readFileSync(KEPT, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { const r = JSON.parse(line); if (r.m === METHOD) kept.set(r.k, r); } catch { /* a line cut by a stopped run */ }
  }
  return kept;
}
const signature = (cands) => cands.map((c) => `${c.v}:${c.start}`).join('|');
/** A kept answer still stands while the question's words do; a "none" also needs the same candidates. */
const stands = (r, q, cands) => !!r && r.h === factHash(q) && (r.pick ? true : r.c === signature(cands));

/** The term of the question a link may name: one of the answer's own, said or shown beside the line. */
function labelAt(L, terms, at) {
  const near = (term) => L.lecture.met(term).some((i) => { const r = L.lecture.rows[i]; return r.slide ? r.end > at - 20 && r.t < at + 60 : r.t >= at - 20 && r.t < at + 60; });
  const named = terms.filter((t) => t.role === 'answer' && (t.kind === 'named' || t.kind === 'latin') && t.label.length <= 32 && near(t));
  return named.sort((a, b) => b.weight - a.weight || b.label.length - a.label.length)[0]?.label || '';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [all, { lectures, registry }] = await Promise.all([loadQuestions(), loadLectures()]);
  const { VIDEO_TOPIC_INDEX: topics } = await import(pathToFileURL(path.join(ROOT, 'src/data/video-topic-index.generated.js')).href);
  const bySubject = new Map();
  for (const L of lectures.values()) for (const s of L.subjects) bySubject.set(s, [...(bySubject.get(s) || []), L]);
  const ctx = { lectures, topics, bySubject };
  const subjects = value('--subject')?.split(',');
  const reachable = (q) => bySubject.has(q.subject) || (topics[q.topic] || []).some((c) => lectures.has(c.v));
  let questions = all.filter((q) => (!subjects || subjects.includes(q.subject)) && reachable(q));
  if (flag('--cited')) questions = questions.filter((q) => citesOf(q).some((c) => lectures.has(c.id)));
  if (value('--only')) { const keys = new Set(fs.readFileSync(value('--only'), 'utf8').split(/\s+/).filter(Boolean)); questions = questions.filter((q) => keys.has(keyOf(q))); }
  if (flag('--uncited')) questions = questions.filter((q) => !citesOf(q).length);
  // One question in every N, in bank order: a sample that crosses every subject.
  if (value('--every')) questions = questions.filter((_, i) => i % Number(value('--every')) === 0);
  if (value('--limit')) questions = questions.slice(0, Number(value('--limit')));
  console.log(`${all.length} questions, ${lectures.size} lectures with timed lines; ${questions.length} questions here have a lecture to be read against`);

  if (value('--why')) {
    const want = value('--why');
    const q = all.find((x) => keyOf(x) === want || String(x.id) === want);
    if (!q) { console.error('no such question'); process.exit(1); }
    const { terms, cands } = retrieve(q, ctx);
    console.log('Q:', String(q.q).slice(0, 300), '\nA:', answerTextOf(q).slice(0, 200), '\nE:', String(q.explain || '').slice(0, 300));
    console.log('terms:', terms.map((t) => `${t.label}(${t.kind},${t.role})`).join(' '));
    console.log('cited:', citesOf(q).map((c) => `${c.id} ${clock(c.at)}`).join(', ') || 'none');
    for (const [i, c] of cands.entries()) {
      console.log(`\n### ${i + 1} ${c.v} ${clock(c.start)} score ${c.score.toFixed(2)} [${c.matched.join(', ')}]`);
      const b = printed(lectures.get(c.v), c);
      if (b.slide) console.log('SLIDE:', b.slide);
      for (const l of b.chunks) console.log(`[${clock(l.t)}] ${l.text}`);
    }
    console.log('\nkept:', JSON.stringify(loadKept().get(keyOf(q)) || null));
    process.exit(0);
  }

  if (flag('--plan')) {
    let withCands = 0; let chars = 0; let cites = 0; const hit = Array(K).fill(0);
    for (const q of questions) {
      const { cands } = retrieve(q, ctx);
      if (!cands.length) continue;
      withCands += 1;
      for (const c of cands) { const b = printed(lectures.get(c.v), c); chars += b.slide.length + b.chunks.reduce((n, l) => n + l.text.length + 8, 0); }
      for (const cite of citesOf(q)) {
        if (!lectures.has(cite.id)) continue;
        cites += 1;
        // The excerpt printed for a candidate runs 25 s before its window to 45 s past it.
        const rank = cands.findIndex((c) => c.v === cite.id && cite.end >= c.start - 25 - NEAR && cite.at <= c.end + 45 + NEAR);
        if (rank >= 0) for (let i = rank; i < K; i += 1) hit[i] += 1;
      }
    }
    console.log(`${withCands} questions have candidates; about ${Math.round(chars / Math.max(1, withCands))} characters of lecture each, ${(chars / 1e6).toFixed(1)} M in all`);
    console.log(`cites on a lecture with lines: ${cites}; the cited minute is inside or within ${NEAR} s of a candidate, by the first 1 to ${K}: ${hit.join(' ')}`);
    process.exit(0);
  }

  if (flag('--verify')) {
    const spend = Number(value('--spend'));
    if (!process.env.DEEPSEEK_API_KEY) { console.error('DEEPSEEK_API_KEY is not set: run with node --env-file=<file>'); process.exit(1); }
    if (!(spend > 0)) { console.error('--spend <yuan> says how much this run may cost'); process.exit(1); }
    const before = await balance();
    if (before === null) { console.error('the balance could not be read, so no money is spent'); process.exit(1); }
    if (before - spend < FLOOR) { console.error(`balance ${before.toFixed(2)} yuan: spending ${spend.toFixed(2)} would go under the ${FLOOR} the account keeps`); process.exit(1); }
    const cost = () => usage.yuan;
    console.log(`balance ${before.toFixed(2)} yuan; this run stops at ${spend.toFixed(2)}, counted from its own tokens at the ${peak() ? 'peak' : 'off-peak'} price`);
    const kept = loadKept();
    const todo = [];
    for (const q of questions) { const { cands } = retrieve(q, ctx); if (cands.length && !stands(kept.get(keyOf(q)), q, cands)) todo.push({ q, cands }); }
    console.log(`${todo.length} to read (${questions.length - todo.length} already kept or without candidates)`);
    const out = fs.openSync(KEPT, 'a');
    let done = 0; let failed = 0; let stop = false; let next = 0;
    const tally = { picked: 0, none: 0, 'leads up to it': 0, rejected: 0 };
    const worker = async () => {
      while (!stop && next < todo.length) {
        const { q, cands } = todo[next]; next += 1;
        try {
          let r = { pick: null, reason: 'none' }; let pass = 0;
          for (let from = 0; pass < PASSES.length && from < cands.length && !r.pick; from += PASSES[pass], pass += 1) {
            const part = cands.slice(from, from + PASSES[pass]);
            r = await verify(q, part, lectures);
          }
          fs.writeSync(out, `${JSON.stringify({ k: keyOf(q), h: factHash(q), c: signature(cands), pick: r.pick, pass: r.pick ? pass : undefined, reason: r.reason, near: r.near, taught: r.taught, model: MODEL, m: METHOD })}\n`);
          tally[r.pick ? 'picked' : r.reason in tally ? r.reason : 'rejected'] += 1;
        } catch (err) { failed += 1; if (failed <= 5) console.error(`  ${keyOf(q)}: ${err.message}`); if (failed > 25 && failed > done / 2) stop = true; }
        done += 1;
        if (cost() >= spend) stop = true;
        if (done % 100 === 0) console.log(`  ${done}/${todo.length} read; ${JSON.stringify(tally)}, failed ${failed}; at most ${cost().toFixed(2)} yuan`);
      }
    };
    await Promise.all(Array.from({ length: Number(value('--workers')) || 8 }, worker));
    fs.closeSync(out);
    const after = await balance();
    console.log(`read ${done}: ${JSON.stringify(tally)}, failed ${failed}${stop ? ' (stopped early)' : ''}`);
    console.log(`tokens: ${usage.prompt} in (${usage.cached} from cache), ${usage.completion} out, ${usage.calls} calls; at most ${cost().toFixed(2)} yuan; balance ${after === null ? 'unreadable' : `${after.toFixed(2)} yuan (${(before - after).toFixed(2)} posted so far)`}`);
    process.exit(0);
  }

  if (flag('--audit')) {
    const kept = loadKept();
    const rows = [];
    for (const q of questions) {
      const cites = citesOf(q).filter((c) => lectures.has(c.id));
      const r = kept.get(keyOf(q));
      if (!cites.length || !r || r.h !== factHash(q)) continue;
      const same = r.pick ? cites.filter((c) => c.id === r.pick.v) : [];
      // How far the kept line is from the nearest cite of the same recording; a range cite counts along its whole length.
      const off = same.length ? Math.min(...same.map((c) => (r.pick.at < c.at ? c.at - r.pick.at : r.pick.at > c.end ? r.pick.at - c.end : 0))) : null;
      rows.push({ k: keyOf(q), pick: r.pick, pass: r.pass, reason: r.reason, taught: r.taught, cites, off });
    }
    const picked = rows.filter((r) => r.pick);
    const comparable = picked.filter((r) => r.off !== null);
    const within = (n) => comparable.filter((r) => r.off <= n).length;
    console.log(`hand-cited questions read: ${rows.length}; a line kept: ${picked.length}; none taught it: ${rows.filter((r) => r.reason === 'none').length}; only led up to it: ${rows.filter((r) => r.reason === 'leads up to it').length}; reply rejected: ${rows.filter((r) => !r.pick && r.reason !== 'none' && r.reason !== 'leads up to it').length}`);
    console.log(`kept lines on the cited recording: ${comparable.length}; within 60 s of the cite: ${within(60)}; ${NEAR} s: ${within(NEAR)}; 300 s: ${within(300)}`);
    console.log(`kept lines on another recording of the topic: ${picked.length - comparable.length}`);
    for (let p = 1; p <= PASSES.length; p += 1) {
      const of = comparable.filter((r) => r.pass === p);
      if (of.length) console.log(`  kept on pass ${p}: ${of.length} on the cited recording, ${of.filter((r) => r.off <= NEAR).length} within ${NEAR} s; ${picked.filter((r) => r.pass === p && r.off === null).length} on another recording`);
    }
    if (value('--out')) fs.writeFileSync(value('--out'), JSON.stringify(rows, null, 1));
    process.exit(0);
  }

  if (flag('--write')) {
    const kept = loadKept();
    const moments = {};
    const videos = new Set();
    let n = 0;
    for (const q of all) {
      const r = kept.get(keyOf(q));
      if (!r?.pick || r.h !== factHash(q) || !registry[r.pick.v] || !lectures.has(r.pick.v)) continue;
      // A minute cited by hand in these two fields is what the question's panel shows; the index is for the rest.
      if (citesIn(String(q.verified || '')).length || citesIn(String(q.source || '')).length) continue;
      videos.add(r.pick.v);
      (moments[q.subject] ||= {})[q.id] = { v: r.pick.v, at: Math.max(0, r.pick.at - LEAD), label: labelAt(lectures.get(r.pick.v), questionTerms(q), r.pick.at), h: r.h };
      n += 1;
    }
    const list = [...videos].sort();
    const body = Object.keys(moments).sort().map((s) => `    ${JSON.stringify(s)}: {\n${Object.keys(moments[s]).sort((a, b) => Number(a) - Number(b) || (a < b ? -1 : 1)).map((id) => { const m = moments[s][id]; return `      ${JSON.stringify(id)}: ${JSON.stringify([list.indexOf(m.v), m.at, m.label, m.h])},`; }).join('\n')}\n    },`).join('\n');
    fs.writeFileSync(OUT, `// GENERATED by scripts/video-question-moments.mjs — do not edit.\n// Per question: [index into videos, the second its answer is taught at, a term\n// of the answer said there or '', a hash of the stem and answer it was made\n// from]. Read through src/lib/question-moment.js, which ignores an entry whose\n// question has changed since.\nexport const VIDEO_QUESTION_MOMENTS = {\n  videos: ${JSON.stringify(list)},\n  moments: {\n${body}\n  },\n};\n`);
    console.log(`wrote ${n} moments on ${list.length} recordings to ${path.relative(ROOT, OUT)}`);
    process.exit(0);
  }

  console.error('say what to do: --plan, --verify, --audit, --write or --why <subject#id>');
  process.exit(1);
}

export { loadQuestions, loadLectures, retrieve, printed, citesOf, clock, OUT };
