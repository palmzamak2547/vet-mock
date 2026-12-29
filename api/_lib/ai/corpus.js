// ============================================================
// ai/corpus.js — every piece of VetMock content the chat may cite
// ============================================================
// Built once per server instance, on the first chat request, from the same
// modules the app renders (no copy, no export step, nothing to drift):
//
//   wiki      governed VetWiki sections (vetwiki/index.js loadTopic), each
//             linkable to its exact section
//   note      lecture notes of subjects VetWiki does not carry yet (the
//             year-2 notes in note-corpus.js); VetWiki already derives every
//             other notes file, so indexing those too would cite one passage
//             twice under two names
//   video     lecture-clip summaries, one document per "## " section, so a
//             citation points at the part of the lecture that says it
//   question  deliverable bank questions (question-catalog.js already drops
//             the blocked ones), whose explanations are evidence too
//
// Cold start measured on the real data: ~1.2 s to load, plus normalizing into
// the TextIndex. A failed load is not cached, so the next request retries.
// ============================================================

import { listTopics, loadTopic } from '../../../src/lib/vetwiki/index.js';
import { NOTE_SOURCES, loadNotesSubject } from '../../../src/data/note-corpus.js';
import { loadAllVideoSummaries } from '../../../src/data/video-summaries.js';
import { VIDEO_CARD_LOADERS, VIDEO_INDEX } from '../../../src/data/video-cards.generated.js';
import { SUBJECTS } from '../../../src/data/curriculum.js';
import { questionCatalog } from '../question-catalog.js';
import { TextIndex } from './textindex.js';
import { flattenBody, clip } from './text.js';
import { wholeExplain, wholeStem } from '../../../src/lib/rich-blocks.js';

const SUBJECT_BY_ID = new Map(SUBJECTS.filter((s) => s.id !== 'all').map((s) => [s.id, s]));
const TOPIC_LABEL = new Map();
for (const s of SUBJECT_BY_ID.values()) {
  for (const t of s.topics || []) TOPIC_LABEL.set(`${s.id}:${t.id}`, t.label);
}

export const subjectName = (id) => SUBJECT_BY_ID.get(id)?.name || id || '';
export const topicLabel = (subject, topic) => TOPIC_LABEL.get(`${subject}:${topic}`) || '';

const LETTERS = 'ABCDEFGH';

/** A bank question the way a student reads it, answer included. */
export function questionText(q) {
  const lines = [wholeStem(q).trim()];
  if (q.type === 'mcq' && Array.isArray(q.options)) {
    q.options.forEach((o, i) => lines.push(`${LETTERS[i] || i + 1}. ${o}`));
    if (Number.isInteger(q.answer) && q.options[q.answer] !== undefined) {
      lines.push(`เฉลย: ${LETTERS[q.answer] || q.answer + 1}. ${q.options[q.answer]}`);
    }
  } else if (q.type === 'tf') {
    lines.push(`เฉลย: ${q.answer === true ? 'ถูก (True)' : q.answer === false ? 'ผิด (False)' : '-'}`);
  } else if (q.type === 'tfc') {
    lines.push(q.answer === true ? 'เฉลย: ถูก (True)' : `เฉลย: ผิด (False), แก้เป็น ${q.fix?.right ?? '-'}${q.fix?.sentence ? ` (${q.fix.sentence})` : ''}`);
  }
  if (q.explain) lines.push(`คำอธิบาย: ${wholeExplain(q).trim()}`);
  return lines.join('\n');
}

/** A clip summary cut at its "## " headings. The text before the first one
 *  (title line, intro) is a section of its own. */
function videoSections(summary) {
  const md = String(summary || '');
  const parts = md.split(/\n(?=## )/);
  return parts.map((part, i) => {
    const m = part.match(/^## +(.+)$/m);
    const heading = i === 0 && !part.startsWith('## ') ? '' : (m ? m[1] : '');
    return {
      heading: heading.replace(/[#*⭐★]+/g, '').trim(),
      text: part.replace(/^# .*$/m, '').trim(),
    };
  }).filter((s) => s.text.length >= 40);
}

function wikiDocs() {
  const docs = [];
  for (const t of listTopics()) {
    const k = loadTopic(t.subject, t.topic);
    if (!k) continue;
    for (const s of k.sections) {
      const verifiedClaims = (s.claims || []).filter((c) => c.reviewStatus === 'verified').map((c) => c.statement);
      const body = flattenBody(s.body);
      docs.push({
        kind: 'wiki',
        group: `w:${t.subject}--${t.topic}`,
        subject: t.subject,
        topic: t.topic,
        sectionId: s.id,
        title: k.title,
        heading: s.heading,
        verified: s.reviewStatus === 'verified',
        text: [...body, ...verifiedClaims.map((c) => `- ${c}`)].join('\n'),
        // where the claims begin: the body alone is what the public /wiki page prints (ai/bridge.js)
        bodyChars: body.join('\n').length,
      });
    }
  }
  return docs;
}

async function noteDocs(skipSubjects) {
  const subjects = Object.keys(NOTE_SOURCES).filter((s) => !skipSubjects.has(s));
  const loaded = await Promise.all(subjects.map((s) => loadNotesSubject(s).then((notes) => [s, notes])));
  const docs = [];
  for (const [subject, notes] of loaded) {
    for (const [topic, note] of Object.entries(notes || {})) {
      for (const s of note?.sections || []) {
        const text = flattenBody(s.body).join('\n');
        if (text.length < 40) continue;
        docs.push({
          kind: 'note', subject, topic, group: `n:${subject}--${topic}`,
          title: note.title || topicLabel(subject, topic) || topic,
          heading: s.heading || '',
          text,
        });
      }
    }
  }
  return docs;
}

// "1:05:09" for a heading, which headingSeconds reads back as the link's second.
const stamp = (t) => {
  const s = Math.max(0, Math.floor(t));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * The library videos' cards (docs/VIDEO-LIBRARY.md), one document per
 * chapter: its line, and the card's points and slide numbers that fall in
 * it, each with its minute. The heading carries the chapter's start, so a
 * citation opens the clip there.
 */
function cardDocs(videoId, card, [title = videoId, subject = '', date = ''] = []) {
  const docs = [];
  const chapters = card?.chapters || [];
  chapters.forEach((c, i) => {
    const end = chapters[i + 1]?.t ?? Infinity;
    const inside = (x) => x.t >= c.t && x.t < end;
    const points = [...(card.keyPoints || []), ...(card.emphasis || []), ...(card.remember || [])].filter(inside);
    const numbers = (card.index || []).filter((x) => x.number && inside(x));
    const text = [c.line, ...points.map((p) => `- [${stamp(p.t)}] ${p.text}`), ...numbers.map((n) => `- [${stamp(n.t)}] ${n.number}`)].filter(Boolean).join('\n');
    if (text.length < 40) return;
    docs.push({ kind: 'video', videoId, group: `v:${videoId}`, subject, title, heading: `${c.title} [${stamp(c.t)}]`, instructor: '', date, text });
  });
  return docs;
}

async function videoDocs() {
  const all = await loadAllVideoSummaries();
  const docs = [];
  const cards = await Promise.all(Object.entries(VIDEO_CARD_LOADERS).map(([id, load]) => load().then((m) => [id, m.default]).catch(() => [id, null])));
  for (const [id, card] of cards) if (card) docs.push(...cardDocs(id, card, VIDEO_INDEX[id]));
  for (const [videoId, e] of Object.entries(all)) {
    if (!e?.summary) continue;
    for (const s of videoSections(e.summary)) {
      docs.push({
        kind: 'video', videoId, group: `v:${videoId}`, subject: e.subject || '',
        title: e.title || videoId,
        heading: s.heading,
        instructor: e.instructor || '',
        date: e.date || '',
        text: s.text,
      });
    }
  }
  return docs;
}

// Only what a card or a citation can show faithfully: a figure, a reading
// passage or a matching grid would arrive without the half that makes sense
// of it. A figure under the explanation does not count: the explanation reads whole without it
// (tests/unit/figure-answer-leak.test.mjs).
export function isQuizzable(q) {
  // A passage question that keeps its whole sentence in `say` reads complete without the passage (wholeStem).
  if (q.image || q.imagePath || (q.passage && wholeStem(q) === q.q)) return false;
  if (q.type === 'mcq') {
    return Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 8
      && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length
      && q.options.every((o) => typeof o === 'string' && o.trim());
  }
  // tfc is not quizzable: the chat card offers taps only, and a tfc answer includes a written correction.
  return q.type === 'tf' && typeof q.answer === 'boolean';
}

async function questionDocs() {
  const catalog = await questionCatalog();
  const docs = [];
  for (const q of catalog.values()) {
    if (!isQuizzable(q)) continue;
    docs.push({
      kind: 'question', q, subject: q.subject, topic: q.topic || '',
      title: topicLabel(q.subject, q.topic) || subjectName(q.subject),
      heading: clip(wholeStem(q), 90),
      text: questionText(q),
    });
  }
  return docs;
}

let pending = null;

/** The corpus and its index, built once. */
export function loadCorpus() {
  if (!pending) {
    pending = (async () => {
      const t0 = Date.now();
      const wiki = wikiDocs();
      const wikiSubjects = new Set(wiki.map((d) => d.subject));
      const [notes, videos, questions] = await Promise.all([noteDocs(wikiSubjects), videoDocs(), questionDocs()]);
      const docs = [...wiki, ...notes, ...videos, ...questions];
      const index = new TextIndex(docs);
      const counts = { wiki: wiki.length, note: notes.length, video: videos.length, question: questions.length };
      return { docs, index, counts, ms: Date.now() - t0 };
    })().catch((err) => {
      pending = null;
      throw err;
    });
  }
  return pending;
}

/** Start building in the background; errors surface on the next loadCorpus(). */
export function warmCorpus() {
  loadCorpus().catch(() => {});
}
