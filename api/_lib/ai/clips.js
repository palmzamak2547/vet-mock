// ============================================================
// ai/clips.js: the lecture clips on what was asked, each at its minute
// ============================================================
// "มีคลิปเรื่องทำหมันแมวไหม" wants clips to open, not an answer about them. The
// corpus holds every clip's summary by section with the minute it starts, so
// each clip comes once, at the section that says it best. A subject alone
// ("คลิปวิชา swine clinic") is that subject's clips, the newest first.
// ============================================================

import { searchCorpus, relevance, headingSeconds } from './retrieve.js';
import { readSubjects } from './subjects.js';
import { videoLink } from './links.js';
import { subjectName } from './corpus.js';
import { stripEmoji, clip as cut } from './text.js';

// What a request for a clip says around its subject.
const REQUEST = /วิดีโอ|วีดีโอ|วีดิโอ|คลิป(?:เรียน|สอน|เลคเชอร์|เลกเชอร์)?|เล[กค]เชอร์|ย้อนหลัง|บันทึกการสอน|วิชา|เรื่อง|เกี่ยวกับ|อยาก(?:ได้|ดู|เห็น)?|ขอ|มี|ดู|หา|ส่ง|ให้|หน่อย|ไหม|มั้ย|มั๊ย|บ้าง|ครับ|ค่ะ|คะ|จาก|vet\s?mock|\b(?:videos?|clips?|recordings?|lectures?|about|on|of|the|any|show|me|have|you|do|is|there|a)\b/gi;
export const clipTopic = (text) => String(text || '').replace(REQUEST, ' ').replace(/[?!.,"'“”()]+/g, ' ').replace(/\s+/g, ' ').trim();

// A summary's heading as a person says it: no mark, no number of its own, no minutes.
export const clipName = (t, max) => cut(stripEmoji(t).replace(/\[[\d:\s–-]+\]?/g, '').replace(/\(\s*\d{4}-\d{1,2}-\d{1,2}\s*\)/g, '')
  .replace(/\*\*/g, '').replace(/\s+/g, ' ').replace(/^[\s\d.:)—-]+(?=\D)/, '').trim(), max);
const RECAP = /recap|checklist|exam format|สรุป(?:ท้าย|จุด)|testable/i;
const ENOUGH = 0.31; // under this a clip only mentions a word of it ("วาดรูป" in a talk on buffaloes)

/** @returns {{ title: string, part: string, subject: string, instructor: string, at: number, url: string, score: number }[]} */
export function findClips(corpus, { query, terms = [], max = 6 }) {
  const { ids, rest } = readSubjects(query);
  const topic = clipTopic(rest);
  const best = new Map();
  if (!topic && ids.length) {
    corpus.docs.forEach((doc) => { if (doc.kind === 'video' && ids.includes(doc.subject) && !best.has(doc.videoId)) best.set(doc.videoId, { doc, score: 1 }); });
    const list = [...best.values()].sort((a, b) => String(b.doc.date || '').localeCompare(String(a.doc.date || '')));
    return list.slice(0, max).map((r) => shape(r.doc, 1, false));
  }
  const text = `${clipTopic(query)} ${terms.join(' ')}`.trim();
  if (!text) return [];
  const found = searchCorpus(corpus, { text, terms, wikiQueries: [text] });
  const words = new Set(text.toLowerCase().match(/[a-z]{4,}|[\u0E00-\u0E7F]{3,}/g) || []);
  for (const r of found?.ranked || []) {
    if (r.doc.kind !== 'video' || (r.coverage ?? 1) < 0.8) continue;
    const title = r.doc.title.toLowerCase();
    const score = relevance(r.score) * ([...words].some((w) => title.includes(w)) ? 1.4 : 1) * (ids.includes(r.doc.subject) ? 1.2 : 1) * (RECAP.test(r.doc.heading) ? 0.8 : 1);
    if (!best.has(r.doc.videoId) || best.get(r.doc.videoId).score < score) best.set(r.doc.videoId, { doc: r.doc, score });
  }
  const list = [...best.values()].sort((a, b) => b.score - a.score);
  return list.filter((r) => r.score >= Math.max(ENOUGH, list[0].score * 0.55)).slice(0, max).map((r) => shape(r.doc, r.score, true));
}

function shape(d, score, moment) {
  const at = moment ? headingSeconds(d.heading) : 0;
  return {
    title: clipName(d.title, 120), part: moment ? clipName(d.heading, 90) : '', subject: subjectName(d.subject), instructor: cut(String(d.instructor || ''), 80),
    at, url: videoLink(d.videoId, at), score: Math.min(1, Number(score.toFixed(3))),
  };
}
