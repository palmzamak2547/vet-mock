// ============================================================
// ai/open.js: one source whole, for the page that shows it
// ============================================================
// A search answers with a passage and an address. Athene shows the thing
// itself beside its chat (bridge op 'open', ai/bridge.js), so every source
// carries a short `ref`, and this finds it again: a section of VetWiki or of
// the notes with the sections around it, a lecture clip at its minute, a bank
// question with its key, a page of a library file.
//
// A ref is the first 12 characters of a hash of the source's own address: the
// same on every instance, and good for as long as the address is. Two sections
// of a clip that start at the same second share an address, so the later ones
// count their place too. A library page is `f`, the document's id and its page.
// An address is taken as well, for a conversation saved before refs. It is
// only compared with what is here, never fetched.
//
// Who may open what is the bridge's own rule: VetWiki's body is everyone's,
// the rest a member's, and anyone else learns the kind and nothing more.
// ============================================================

import crypto from 'node:crypto';
import { SITE } from './config.js';
import { loadCorpus, subjectName, topicLabel } from './corpus.js';
import { docLink, headingSeconds } from './retrieve.js';
import { toQuizQuestion } from './quiz.js';
import { clipName } from './clips.js';
import { readable, bodyMarkdown, clip } from './text.js';
import { libraryDocument, readFileRef } from './library.js';
import { loadTopic } from '../../../src/lib/vetwiki/index.js';
import { sectionId } from '../../../src/lib/vetwiki/schema.js';
import { parseWikiPath } from '../../../src/lib/vetwiki/url.js';
import { loadNotesSubject } from '../../../src/data/note-corpus.js';
import { momentFromSearch } from '../../../src/lib/source-label.js';
import { noteAsked } from '../../../src/lib/note-retry.js';
import { readerTarget } from '../../../src/lib/view-route.js';
import { decodeQuizSet } from '../../../src/lib/share-link.js';

const REF = /^[A-Za-z0-9_-]{12}$/;
const MAX_PARTS = 120;
const MAX_TEXT = 60_000;

const hash = (s) => crypto.createHash('sha256').update(s).digest('base64url').slice(0, 12);
// one spelling of an address, whether the Thai in it was written out or percent-encoded
const spelled = (address) => { try { return new URL(address).href; } catch { return ''; } };

/** The second a clip's section starts at, or null for one whose name says no time. */
const startOf = (d) => (/\[\d/.test(d.heading || '') ? headingSeconds(d.heading) : null);

const shelves = new WeakMap();
/** Every document of the corpus by its ref, and the sections of one page or clip together. */
function shelf(corpus) {
  let s = shelves.get(corpus);
  if (s) return s;
  s = { byRef: new Map(), refs: new Map(), groups: new Map() };
  const taken = new Map();
  for (const d of corpus.docs) {
    const address = spelled(docLink(d));
    if (!address) continue;
    const n = taken.get(address) || 0;
    taken.set(address, n + 1);
    const ref = hash(n ? `${address}\n${n}` : address);
    s.byRef.set(ref, d);
    s.refs.set(d, ref);
    if (!d.group) continue;
    if (s.groups.has(d.group)) s.groups.get(d.group).push(d);
    else s.groups.set(d.group, [d]);
  }
  // A clip's chapters come from two places: they stand in the order of the film, those without a time after them.
  for (const [group, all] of s.groups) if (group.startsWith('v:')) all.sort((a, b) => (startOf(a) ?? 1e9) - (startOf(b) ?? 1e9));
  shelves.set(corpus, s);
  return s;
}

/** The ref of a corpus document, or null for one that has no address. */
export const refOf = (corpus, doc) => shelf(corpus).refs.get(doc) ?? null;

/** The ref of what one of our addresses opens, or null. */
export function refAt(corpus, address) {
  const target = readTarget({ url: address });
  return target?.url ? refOf(corpus, atAddress(shelf(corpus), target.url)) : null;
}

/** A request as one of: { ref }, { file: { id | slug, page } }, { url }. Null for anything else. */
export function readTarget({ ref, url }) {
  if (typeof ref === 'string') {
    const file = readFileRef(ref);
    if (file) return { file };
    return REF.test(ref) ? { ref } : null;
  }
  let at;
  try { at = new URL(String(url || '')); } catch { return null; }
  if (at.origin !== SITE || at.href.length > 4000) return null;
  const read = at.pathname === '/app/tools/pdf' ? readerTarget(at.search) : null;
  const slug = read?.slug || (at.pathname === '/api/library-file' ? at.searchParams.get('slug') : '');
  if (slug) return { file: { slug, page: read?.page || Number(/^#page=(\d{1,4})$/.exec(at.hash)?.[1]) || 0 } };
  return { url: at };
}

const decoded = (s) => { try { return decodeURIComponent(s); } catch { return ''; } };

/** The document an address names. A section that is gone, or whose name was cut off, opens the page's first. */
function atAddress(s, at) {
  const same = s.byRef.get(hash(at.href));
  if (same) return same;
  const wiki = parseWikiPath(at.pathname);
  if (wiki.topic) {
    const all = s.groups.get(`w:${wiki.subject}--${wiki.topic}`) || [];
    const id = decoded(at.hash.slice(1));
    return (id && all.find((d) => d.sectionId === id)) || all[0];
  }
  if (at.pathname === '/app/videos') {
    const moment = momentFromSearch(at.search);
    const all = s.groups.get(`v:${moment?.videoId}`) || [];
    const last = Math.max(...all.map(startOf).filter((at) => at !== null && at <= moment.seconds));
    return all.find((d) => startOf(d) === last) || all[0];
  }
  const note = at.pathname === '/' ? noteAsked(at.search) : null;
  if (!note?.topic) return undefined;
  const all = s.groups.get(`n:${note.subject}--${note.topic}`) || [];
  return all.find((d) => sectionId(d.subject, d.topic, d.heading) === note.section) || all[0];
}

/** The text of a section with its tables and lines, from the page it is on; the corpus's own when that is not at hand. */
async function sectionText(d) {
  if (d.kind === 'wiki') {
    const body = loadTopic(d.subject, d.topic)?.sections.find((x) => x.id === d.sectionId)?.body;
    return body ? bodyMarkdown(body) : d.text.slice(0, d.bodyChars ?? 0);
  }
  if (d.kind === 'note') {
    const notes = await loadNotesSubject(d.subject).catch(() => null);
    const body = notes?.[d.topic]?.sections?.find((x) => (x.heading || '') === d.heading)?.body;
    return body ? bodyMarkdown(body) : d.text;
  }
  // A summary is cut at its "## " headings: the section's own is its name, and a rule or a "# Part 2" left at the end is the next one's.
  return d.text.replace(/^\s*## .*\n?/, '').replace(/(?:\n\s*(?:-{3,}|# .*))+\s*$/, '');
}

// A chapter without a name goes by the line it opens with.
const nameOf = (d) => (d.kind === 'video' ? clipName(d.heading, 120) || (d.heading ? clipName(d.text.split('\n')[0], 90) : '') : clip(readable(d.heading), 160));

const CLIP_ID = /^[A-Za-z0-9_-]{11}$/;
async function whole(s, d) {
  const video = d.kind === 'video';
  const subject = subjectName(d.subject);
  const text = readable(await sectionText(d));
  const all = s.groups.get(d.group) || [d];
  const from = Math.max(0, Math.min(all.indexOf(d) - MAX_PARTS / 2, all.length - MAX_PARTS));
  return {
    kind: d.kind,
    ref: s.refs.get(d),
    // some clips are filed under their bare id
    title: !video ? clip(readable(d.title), 160) : CLIP_ID.test(d.title) ? `คลิปเรียน ${subject}`.trim() : clipName(d.title, 160),
    subtitle: nameOf(d),
    subject,
    text: text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}\n\n…` : text,
    parts: all.slice(from, from + MAX_PARTS).map((p) => ({ ref: s.refs.get(p), title: nameOf(p), ...(video ? { at: startOf(p) } : {}) })),
    ...(video ? { video: { id: d.videoId, at: startOf(d) ?? 0, instructor: clip(d.instructor, 80), date: d.date || '' } } : {}),
  };
}

function questions(s, docs) {
  const q = docs[0].q;
  return {
    kind: 'question',
    ref: s.refs.get(docs[0]) ?? null,
    title: docs.length === 1 ? topicLabel(q.subject, q.topic) || subjectName(q.subject) : subjectName(q.subject),
    subtitle: '',
    subject: subjectName(q.subject),
    text: '',
    parts: [],
    questions: docs.map((d) => ({ ...toQuizQuestion(d.q), ref: s.refs.get(d) ?? null })),
  };
}

const held = (kind) => ({ item: null, locked: 1, lockedKinds: [kind], reason: 'members_only' });
const none = { item: null, locked: 0, lockedKinds: [] };

/**
 * One source whole, or why not: { item: null, locked: 1, … } for a member's thing asked for by anyone else,
 * { item: null, locked: 0 } for one that is not here.
 */
export async function openSource({ target, member }, { env = process.env, deps = {}, bearer = null } = {}) {
  if (target.file) {
    if (!member) return held('file');
    const item = await libraryDocument(target.file, { env, fetchImpl: deps.fetchImpl, bearer });
    return item ? { item, locked: 0, lockedKinds: [] } : none;
  }
  const corpus = await (deps.loadCorpus || loadCorpus)();
  const s = shelf(corpus);
  let docs = [];
  if (target.ref) docs = [s.byRef.get(target.ref)];
  else {
    const set = decodeQuizSet(target.url.searchParams.get('qset'));
    docs = set.length
      ? set.map(({ subject, id }) => corpus.docs.find((d) => d.kind === 'question' && d.q.subject === subject && Number(d.q.id) === id))
      : [atAddress(s, target.url)];
  }
  docs = docs.filter(Boolean);
  if (!docs.length) return none;
  if (!member && docs[0].kind !== 'wiki') return held(docs[0].kind);
  return { item: docs[0].kind === 'question' ? questions(s, docs) : await whole(s, docs[0]), locked: 0, lockedKinds: [] };
}
