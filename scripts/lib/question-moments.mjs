// ============================================================
// question-moments.mjs — the stretches of a lecture that may teach a question
// ============================================================
// A question used to reach its recording two ways: a minute someone cited by
// hand, or, for every other question, the start of its TOPIC's stretch, which
// can be an hour long and opens on whatever the lecturer said first.
//
// Finding the minute is done in two steps, and this is the first: read the
// lecture's own words and name the few stretches worth a closer look. Inside
// ONE lecture, the words that say where a fact is are the ones met in few of
// its minutes: "endometritis" is in every minute of the endometritis lecture
// and places nothing; "oxytocin" and "lavage" are in three. So each term
// weighs by how rare it is here, a window scores by the terms met in it, and
// the best windows are the candidates.
//
// Words alone cannot settle it. Read against 924 minutes cited by hand
// (1 Dec 2026), the best window sat within two minutes of the cite 7 times in
// 10 whatever the rule: an organ or "vaccine" is named all over a lecture, an
// explanation names the wrong choices too, and a fact said twice is said
// about two things. So the second step reads the candidates as a person
// would (scripts/video-question-moments.mjs), and nothing here is published
// by itself.
//
// Speech is not the only evidence: the automatic captions write a spoken
// English term in Thai letters, often wrongly, while the slide on screen
// carries it cleanly. A slide counts for as long as it was up.
//
// Pure: no file is read here.
// ============================================================
import { TextIndex } from '../../api/_lib/ai/textindex.js';
import { buildConcepts } from '../../api/_lib/ai/concepts.js';
import { normalizeQuery, segmentWords } from '../../src/lib/vetwiki/query-terms.js';
import { thaiSkeleton, latinSkeleton, editsInside } from '../../src/lib/video-summary-check.js';
import { answerTextOf } from '../../src/lib/question-moment.js';

export const SPAN = 75; // seconds one candidate is scored over
export const STEP = 15; // seconds between the windows tried
export const BUCKET = 60; // a term's rarity is counted in minutes of lecture
export const GENERIC = 0.3; // met in more than this share of the minutes or slides: places nothing
export const APART = 120; // seconds between two candidates of one lecture
export const SHOWN = 0.5; // a term only on the slide, against one heard in the window

const NOMINAL = ['ความ', 'การ'];
const NUMBER = /(?<![\d.,])\d{2,}(?:[.,]\d+)?(?![\d.,])|(?<![\d.,])\d[.,]\d+(?![\d.,])/g;
// Years are everywhere in a stem and place nothing.
const YEARISH = /^(?:19|20|25)\d{2}$/;
const WEIGHT = { named: 1, latin: 1, number: 0.5, thai: 0.4 };
// The answer's own words say most; an explanation also names the wrong choices.
const ROLE = { answer: 1.5, stem: 1, explain: 0.5 };

/**
 * The terms of a question that can place it: { key, label, forms, kind, role,
 * weight }. kind is 'named' (a disease, organism, drug or structure VetWiki
 * or the glossary knows), 'latin' (an English term), 'thai' or 'number'. role
 * is where it was read: the right answer, the stem, or only the explanation.
 */
export function questionTerms(q) {
  const out = new Map();
  const put = (key, term, role) => {
    const had = out.get(key);
    if (!had) out.set(key, { key, ...term, role, weight: WEIGHT[term.kind] * ROLE[role] });
    else if (ROLE[role] > ROLE[had.role]) { had.role = role; had.weight = WEIGHT[had.kind] * ROLE[role]; }
  };
  const take = (text, role) => {
    if (typeof text !== 'string' || !text) return;
    for (const c of buildConcepts(text).concepts) {
      if (c.generic || c.species) continue;
      if (c.kind === 'alias') { put(c.key, { label: c.label, forms: c.forms, kind: 'named' }, role); continue; }
      // A Latin word of three letters or a Thai one of three is grammar.
      if (c.key.startsWith('l:') && c.label.length >= 4 && !/^\d/.test(c.label)) put(c.key, { label: c.label, forms: c.forms, kind: 'latin' }, role);
      else if (c.key.startsWith('t:') && c.label.length >= 4) put(c.key, { label: c.label, forms: c.forms, kind: 'thai' }, role);
    }
    for (const m of normalizeQuery(text).matchAll(NUMBER)) {
      const n = m[0].replace(',', '.');
      if (YEARISH.test(n)) continue;
      const esc = n.replace('.', '[.,]');
      put(`n:${n}`, { label: n, kind: 'number', forms: [{ probe: n.split(/[.,]/)[0], re: new RegExp(`(?<![\\d.,])${esc}(?![\\d]|[.,]\\d)`, 'g') }] }, role);
    }
  };
  take(answerTextOf(q), 'answer');
  take(q.q, 'stem');
  take(q.explain, 'explain');
  return [...out.values()];
}

/**
 * A lecture ready to be searched.
 * @param {Array<[number, string]>} lines  the speech: [seconds, text], ascending
 * @param {number} duration
 * @param {Array<{ at: number, end: number, text: string }>} slides  each slide with the seconds it was up
 */
export function lectureIndex(lines, duration = 0, slides = []) {
  const speech = lines.filter((l) => Array.isArray(l) && Number.isFinite(l[0]) && typeof l[1] === 'string').map(([t, text]) => ({ t, end: t, text, slide: false }));
  const shown = slides.filter((s) => Number.isFinite(s?.at) && typeof s.text === 'string' && s.text.trim())
    .map((s) => ({ t: s.at, end: Math.max(Number.isFinite(s.end) ? s.end : s.at, s.at), text: s.text, slide: true }));
  const rows = [...speech, ...shown].sort((a, b) => a.t - b.t || Number(a.slide) - Number(b.slide));
  const index = new TextIndex(rows.map((r) => ({ text: r.text })));
  const end = Math.max(duration, rows.length ? rows[rows.length - 1].t + 5 : 0);
  const buckets = Math.max(1, Math.ceil(end / BUCKET));
  const bounds = new Map();
  // Thai has no spaces: a Thai term counts only where it starts and ends on
  // word boundaries (video-analyse.mjs, the same rule). The segmenter keeps
  // "ความปลอดภัย" as one word where a question says "ปลอดภัย", so a term may
  // also start right after that prefix.
  const aligned = (i, thai) => {
    if (!bounds.has(i)) {
      const text = normalizeQuery(rows[i].text).replace(/\s+/g, '');
      const segs = segmentWords(text);
      bounds.set(i, { text, starts: new Set(segs.map((s) => s.start)), ends: new Set(segs.map((s) => s.end)) });
    }
    const { text, starts, ends } = bounds.get(i);
    for (let at = text.indexOf(thai); at >= 0; at = text.indexOf(thai, at + 1)) {
      if (ends.has(at + thai.length) && (starts.has(at) || NOMINAL.some((p) => starts.has(at - p.length) && text.startsWith(p, at - p.length)))) return true;
    }
    return false;
  };
  const cache = new Map();
  // Each spoken line's Thai runs as consonant skeletons, worked out once: a
  // lecture is asked about thousands of terms.
  let skeletons = null;
  const spoken = () => {
    if (!skeletons) {
      skeletons = [];
      rows.forEach((r, i) => {
        if (r.slide) return;
        const runs = (r.text.match(/[฀-๿]+/g) || []).map(thaiSkeleton).filter((s) => s.length >= 4);
        if (runs.length) skeletons.push({ i, runs });
      });
    }
    return skeletons;
  };
  /**
   * The lines where an English term is said in Thai letters: the rule of
   * `transliterated` (video-summary-check.js), five consonants or more and one
   * edit per four. An edit can spoil two of the term's letter pairs at most,
   * so a line that shares too few pairs is passed over without the full count.
   */
  const saidInThai = (label) => {
    const skel = latinSkeleton(label);
    if (skel.length < 5) return [];
    const allowed = Math.floor(skel.length / 4);
    const pairs = Array.from({ length: skel.length - 1 }, (_, j) => skel.slice(j, j + 2));
    const need = pairs.length - 2 * allowed;
    const out = [];
    for (const { i, runs } of spoken()) {
      if (runs.some((t) => t.length >= skel.length - 1 && pairs.reduce((n, p) => n + (t.includes(p) ? 1 : 0), 0) >= need && editsInside(skel, t) <= allowed)) out.push(i);
    }
    return out;
  };
  const written = (term) => {
    const at = new Set();
    for (const f of term.forms) for (const i of index.hits(f).keys()) if (!f.thai || aligned(i, f.thai)) at.add(i);
    return at;
  };
  /** Row indexes where a term is met, ascending. */
  const met = (term) => {
    if (cache.has(term.key)) return cache.get(term.key);
    const at = written(term);
    // A spoken English term the captioner wrote in Thai letters
    // ("ออกซิโทซิน"): found by consonant skeleton, never for a short word.
    if (!at.size && term.kind === 'latin' && term.label.length >= 7 && !term.label.includes(' ')) {
      for (const i of saidInThai(term.label)) at.add(i);
    }
    const out = [...at].sort((a, b) => a - b);
    cache.set(term.key, out);
    return out;
  };
  return { rows, end, buckets, slides: shown.length, met };
}

/** Each term the lecture can place: where it is heard, where it is shown, what it weighs. */
function placed(lecture, terms) {
  const { rows, buckets, slides, met } = lecture;
  const out = [];
  for (const term of terms) {
    const hits = met(term);
    if (!hits.length) continue;
    const heard = hits.filter((i) => !rows[i].slide);
    const shown = hits.filter((i) => rows[i].slide);
    const share = Math.max(new Set(heard.map((i) => Math.floor(rows[i].t / BUCKET))).size / buckets, slides >= 10 ? shown.length / slides : 0);
    if (share > GENERIC) continue;
    const times = heard.map((i) => rows[i].t);
    const spans = shown.map((i) => [rows[i].t, rows[i].end]);
    out.push({ term, times, spans, w: term.weight * Math.log(1 + 1 / Math.max(share, 1 / (2 * buckets))) });
  }
  return out;
}

const strong = (term) => term.kind === 'named' || term.kind === 'latin';

/**
 * Up to `k` stretches of the lecture, best first, at least APART from each
 * other: { start, end, score, matched, label }.
 * `label` is the answer's own name when the stretch has it, else the weightiest
 * named term there, else ''.
 */
export function candidates(lecture, terms, k = 4) {
  const P = placed(lecture, terms);
  if (!P.length) return [];
  const first = Math.min(...P.map((p) => Math.min(p.times[0] ?? Infinity, ...p.spans.map((s) => s[0]))));
  const last = Math.min(lecture.end, Math.max(...P.map((p) => Math.max(p.times[p.times.length - 1] ?? 0, ...p.spans.map((s) => s[1])))));
  const within = (p, s) => (p.times.some((t) => t >= s && t < s + SPAN) ? 1 : p.spans.some(([a, b]) => b > s && a < s + SPAN) ? SHOWN : 0);
  const windows = [];
  for (let s = Math.max(0, Math.floor(first / STEP) * STEP - SPAN + STEP); s <= last; s += STEP) {
    let score = 0;
    for (const p of P) score += within(p, s) * p.w;
    if (score > 0) windows.push({ s, score });
  }
  windows.sort((a, b) => b.score - a.score || a.s - b.s);
  const picked = [];
  for (const w of windows) {
    if (picked.length >= k) break;
    if (picked.every((x) => Math.abs(x.s - w.s) >= APART)) picked.push(w);
  }
  return picked.map((w) => {
    const inside = P.filter((p) => within(p, w.s) > 0).sort((a, b) => b.w - a.w);
    const named = inside.find((p) => p.term.role === 'answer' && strong(p.term)) || inside.find((p) => strong(p.term));
    return { start: w.s, end: w.s + SPAN, score: w.score, matched: inside.map((p) => p.term.label), label: named ? named.term.label : '' };
  });
}

/** What is said and shown around a candidate: the speech lines from `before` seconds ahead of it to `after` past it, and the slide up then. */
export function excerpt(lecture, cand, { before = 25, after = 45 } = {}) {
  const lines = lecture.rows.filter((r) => !r.slide && r.t >= cand.start - before && r.t <= cand.end + after).map((r) => ({ t: r.t, text: r.text }));
  const slide = lecture.rows.filter((r) => r.slide && r.end > cand.start && r.t < cand.end).map((r) => r.text.replace(/\s+/g, ' ').trim()).join(' / ');
  return { lines, slide };
}
