import Mochi from './Mochi.jsx';
// ============================================================
// CommandPalette — the AI Search surface (⌘K / Ctrl+K / 🔍)
// ============================================================
// One box → everything the app knows, grouped and streamed:
//   • Quick actions, subjects, exams, videos, faculty, questions,
//     VetWiki, flashcards, per-Q notes  (bundled index, instant)
//   • the 1,496-doc library shelf + the drug database  (async sources,
//     stream in while the palette is open)
//   • intent cards: "ketamine 12 kg แมว" answers with the computed dose,
//     a course number answers with the course — data, never generated
//
// Lightweight, no external lib. Thai-friendly fuzzy match
// (substring + per-token + tolerance for word order).
//
// Wired in App.jsx via global keydown listener — only opens when
// the user is NOT typing in an input/textarea/contenteditable.
// ============================================================

import '../styles-palette.css';
import { useState, useEffect, useLayoutEffect, useMemo, useRef, useId, useContext } from 'react';
// The one search dialog (PaletteShell.jsx): the frame drew into it while this chunk downloaded.
import { PaletteShellContext } from './PaletteShell.jsx';
// What the student typed into the frame shown while this chunk downloaded.
import NavIcon, { Way } from './NavIcon.jsx';
import { uiText } from '../lib/ui-lang.js';
import { OPEN_APPEARANCE } from '../lib/header-events.js';
import { featureLineIcon } from '../lib/nav.js';
import { peekPaletteHandoff, clearPaletteHandoff } from '../lib/palette-handoff.js';
import { SUBJECTS, yearForSubject } from '../data/curriculum.js';
import { getUpcomingExams, fmtThaiDate } from '../data/schedule.js';
// QB is already in the main bundle (App.jsx + HomeView import it eagerly),
// so adding it here doesn't grow the palette lazy chunk — it's deduped.
// Only the first 80 chars of q.q are added to the keyword string to keep
// fuzzy-filter cost bounded (~1999 Qs × short stem = manageable).
import { QB } from '../data/questions.js';
import { isQuestionDeliverable } from '../data/question-delivery.generated.js';
// User-authored flashcards (Highlight → Flashcard feature). Same
// module that owns the localStorage key, so we don't re-parse here.
import { loadUserFlashcards } from '../lib/user-flashcards.js';
// Feature registry — single source of truth shared with HomeView. The
// palette's "Quick Actions" are derived from it so a feature added once
// shows up in BOTH the home grid and search (no more hand-synced drift,
// which had left 7 navigable features unsearchable).
import { FEATURES, visibleFeatures, rememberViewIntent } from '../lib/feature-registry.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { alertDialog, confirmDialog } from '../lib/dialog.js';
import ErrorBoundary from './ErrorBoundary.jsx';
import OptionalFeature from './OptionalFeature.jsx';
import { lazyWithRetry } from '../lib/lazy-retry.js';
// Async sources (library shelf, drugs, VetWiki, clips, lecturers) + deterministic intent cards —
// the pieces that turn the palette into the app's AI search surface.
import { OMNI_SOURCES } from '../lib/omni-sources.js';
import { detectIntents, detectStudyIntent, studyActions } from '../lib/omni-intents.js';
import { SUBJECT_WORDS } from '../lib/subject-words.js';
// What a knowledge-base reply means for the student, and where to go when
// there is no answer: pure, so every state is unit-tested (omni-ask.test).
import {
  ASK_COPY, classifyAskResponse, shouldAutoRetry, AUTO_RETRY_DELAY_MS, isEmptyAnswer,
  relatedSections, relatedTopicsFor, librarySuggestion, unmatchedLine,
} from '../lib/omni-ask.js';
import { displayDocTitle, docOpenMode, openDocOrOffer, readerPayload, recordRecentDoc, resolveDocUrl } from '../lib/library.js';
import { authHeader } from '../lib/api-auth.js';
import { crossingHref, chosenTheme } from '../lib/family/family.js';
import { leaveFor } from '../lib/case-entry.js';
import { searchKey, searchTerms } from '../lib/search-key.js';
import { OverPage } from './OverPage.jsx';

// A course's picture comes after its row: the list of pictures is 3 KB that no search waits for. Until then, and where
// it cannot be fetched, the row shows a book on the same plate.
const BookMark = () => <span className="vmx-course-mark" aria-hidden="true" style={{ '--mark': '36px' }}><NavIcon name="book" size={18} /></span>;
const CourseMark = lazyWithRetry(() => import('./CourseMark.jsx'));

// localStorage keys for user-authored content surfaced in the palette.
// Keeping the literals here mirrors the convention used by NotesView
// (the writer) — a single rename would touch both files, which is
// acceptable for two strings.
const NOTES_LS_KEY = 'vmx-notes';

// ── Module-level cache for the static parts of the index ─────────
// The actual run() handlers depend on App.jsx's setState refs (fresh
// identity on every render of App), but the rest — label, hint, icon,
// keyword bag, pre-lowered haystack — is fully deterministic from
// imported data modules. Build that part ONCE per session and stash
// it. Opening the palette re-uses the same array; we only re-attach
// the run() closures per open.
let _staticItemsCache = null;

/**
 * Bust the module-level static index. Call this whenever
 * user-authored content (flashcards, per-Q notes, bookmarks) changes
 * outside the palette — the next open() rebuilds the index lazily.
 * Cheap and idempotent.
 */
export function invalidateCommandPaletteCache() {
  _staticItemsCache = null;
}

// Global hook: any code path can fire this event without importing
// us. user-flashcards.js dispatches it after save/delete; NotesView
// (or any future writer) can opt-in by dispatching the same event.
if (typeof window !== 'undefined') {
  window.addEventListener('vmx-palette-invalidate', () => {
    _staticItemsCache = null;
  });
}

// Truncate a label for the result row. The result button is a single
// line with ellipsis CSS, but we still cap at the source so the
// pre-lowered haystack stays small and tooltips don't blow up either.
const MAX_LABEL_LEN = 60;
function trunc(s) {
  const str = (s || '').toString().replace(/\s+/g, ' ').trim();
  return str.length > MAX_LABEL_LEN ? str.slice(0, MAX_LABEL_LEN - 1) + '…' : str;
}

// Safely read & JSON-parse a localStorage key. Returns fallback on
// any failure (corrupted JSON, disabled storage, SSR, …). Palette
// should never crash because the user's localStorage is dirty.
function safeReadLS(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage?.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed == null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

// Touch has no Ctrl and a fingertip, not a cursor: 44 px controls, 14 px Thai.
const prefersCoarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// What a question row says about where it sits: the course and its topic as
// the topic screen names them. The question id and tag slugs stay in the
// search keywords and the payload, never on screen.
function questionPlace(q, subjects) {
  const subject = subjects.get(q?.subject);
  const topic = subject?.topics?.find((t) => t.id === q?.topic);
  return [subject?.name || 'ข้อสอบ', topic?.label].filter(Boolean).join(', ');
}

// Each cached entry has shape:
//   { type, label, hint, icon, kw, payload, _labelLc, _hayLc }
//
//   type      'action' | 'subject' | 'summary' | 'instructor' | 'question'
//   payload   data needed by the dispatcher (action key, subject id,
//             Q ref, instructor object, …) — keeps the cached entry
//             pure data so it can outlive any component instance.
//   _labelLc  searchKey(label), folded once so a keystroke never re-folds
//             9,000 strings (lib/search-key.js has the rule)
//   _hayLc    _labelLc + ' ' + searchKey(kw): the label leads it
function buildStaticItems(ownerId, notes) {
  // The cache is keyed on the bank size: QB is lazy-loaded and mutated in
  // place, so a cache built before the load (or before a year switch pulls a
  // different bank) held stale question rows for the rest of the session —
  // search results and their counts disagreed with the app.
  const notesOwner = notes === undefined ? safeReadLS('vmx-user-sync-owner-v1', null) : ownerId;
  const ownerMatches = ownerId === undefined || notesOwner === (ownerId || 'anonymous') || (!ownerId && !notesOwner);
  const notesMap = notes !== undefined ? notes : ownerMatches ? safeReadLS(NOTES_LS_KEY, null) : null;
  const notesKey = JSON.stringify(notesMap);
  if (_staticItemsCache && _staticItemsCache.qbLen === QB.length
    && _staticItemsCache.notesOwner === notesOwner && _staticItemsCache.notesKey === notesKey) return _staticItemsCache.items;
  const items = [];

  const push = (it) => {
    const labelLc = searchKey(it.label);
    items.push({
      ...it,
      _labelLc: labelLc,
      _hayLc: labelLc + ' ' + searchKey(it.kw),
    });
  };

  // Quick actions — DERIVED from the feature registry (single source of
  // truth shared with HomeView), plus four nav-only entries that aren't
  // standalone "features": home and profile (navigation), bookmarks (a
  // practice mode, not a screen) and the look of the app (a panel of the
  // header bar). payload carries the invoke descriptor that
  // runItem() interprets. Deriving here means adding a feature to the
  // registry makes it searchable automatically — closing the old gap
  // where race/groups/lab/leaderboard/contribute/review-queue/mini-game
  // were navigable from somewhere but never showed up in ⌘K.
  push({ type: 'action', payload: { kind: 'view', view: 'home' }, label: 'หน้าแรก', hint: 'แผนวันนี้และทางลัด', kw: 'home หน้าแรก main' });
  push({ type: 'action', payload: { kind: 'bookmarks' }, label: 'ข้อที่บันทึกไว้', hint: 'ทำเฉพาะข้อที่กดบันทึก', kw: 'bookmark bookmarks saved star ดาว ข้อบันทึก บุ๊กมาร์ก' });
  push({ type: 'action', payload: { kind: 'view', view: 'profile' }, label: 'โปรไฟล์', hint: 'ชื่อ รูป ชั้นปี และสถิติของฉัน', kw: 'profile avatar ชื่อ เปลี่ยนชื่อ รูปโปรไฟล์ บัญชี' });
  push({ type: 'action', payload: { kind: 'event', event: OPEN_APPEARANCE }, label: 'หน้าตาแอปและภาษา', hint: 'โหมดมืด ธีมสี และภาษาอังกฤษ', kw: 'theme dark light mode english language settings โหมดมืด โหมดสว่าง ธีม สี ภาษา ภาษาอังกฤษ ดีไซน์ ตั้งค่า' });
  for (const f of FEATURES) {
    push({ type: 'action', payload: f.invoke, label: f.label, hint: f.hint, kw: f.kw, category: f.category, featureId: f.id });
  }

  // Subjects
  for (const s of SUBJECTS) {
    if (s.id === 'all') continue;
    push({
      type: 'subject',
      payload: s.id,
      year: yearForSubject(s.id),
      label: s.name,
      hint: s.name_en || s.code || '',
      kw: `${s.id} ${s.name} ${s.name_en || ''} ${s.code || ''} ${SUBJECT_WORDS[s.id] || ''}`,
    });
  }

  // Upcoming exams — so "สอบ zoonoses", a course code, or "กลางภาค" lands on
  // the real date/time/room instead of the student asking in the group chat.
  for (const yr of [1, 2, 3, 4, 5]) {
    for (const e of getUpcomingExams(`y${yr}`)) {
      if (e.daysLeft < 0) continue; // past exams are noise in a search box
      push({
        type: 'exam',
        payload: 'schedule',
        year: yr,
        label: `สอบ ${e.title}`,
        hint: `${fmtThaiDate(e.date)}, ${e.time}, ${e.location}`,
        kw: `exam สอบ ${e.term === 'midterm' ? 'กลางภาค midterm' : 'ปลายภาค final'} ${e.code} ${e.title} ${e.subject} ${e.location}`,
      });
    }
  }

  // Question stems. One row per distinct stem in a subject: the same words
  // twice would read as one question listed twice. Matched on the whole stem
  // (a 50-character key hid 57 different questions that open alike), and the
  // whole stem is searched, not only the 100 characters the row shows.
  const subjectsById = new Map(SUBJECTS.map((s) => [s.id, s]));
  const seenStems = new Set();
  for (const q of (QB || [])) {
    if (!isQuestionDeliverable(q)) continue;
    if (!q?.q || typeof q.q !== 'string') continue;
    const stemKey = q.subject + ':' + q.q;
    if (seenStems.has(stemKey)) continue;
    seenStems.add(stemKey);
    const stem = q.q.slice(0, 100);
    push({
      type: 'question',
      payload: { subject: q.subject, id: q.id },
      label: stem.length < q.q.length ? stem + '…' : stem,
      // A stem whose data sits in a passage says little by itself: the passage's title names the
      // study, so it is searched and shown beside the place.
      hint: [questionPlace(q, subjectsById), q.passage_title].filter(Boolean).join(', '),
      kw: q.q + ' ' + (q.passage_title || '') + ' ' + (q.tags || []).join(' '),
    });
  }

  // User-authored flashcards (Highlight → Flashcard). Reads localStorage
  // via the dedicated module so a corrupted blob or quota-exceeded
  // state can't bring the palette down. front+back together become
  // the searchable haystack so even back-of-card terms hit.
  let flashcards = [];
  try {
    flashcards = loadUserFlashcards() || [];
  } catch {
    flashcards = [];
  }
  for (const card of flashcards) {
    if (!card || typeof card.front !== 'string' || !card.front.trim()) continue;
    const back = (card.back || '').toString();
    push({
      type: 'flashcard',
      payload: card,
      label: trunc(card.front),
      hint: 'แฟลชการ์ดของฉัน',
      kw: (card.front + ' ' + back).toLowerCase(),
    });
  }

  // Per-Q notes — stored as { [qIdOrCompoundKey]: noteText } under
  // 'vmx-notes'. We surface each non-empty note as its own row so the
  // user can fuzzy-search their own annotations and jump back to the
  // Q. Key shape is opaque to us; we pass it through as the payload.
  if (notesMap && typeof notesMap === 'object' && !Array.isArray(notesMap)) {
    const notedQuestions = new Map((QB || []).map((q) => [String(q?.id), q]));
    for (const [key, raw] of Object.entries(notesMap)) {
      const text = typeof raw === 'string' ? raw : (raw && typeof raw === 'object' ? (raw.text || raw.note || '') : '');
      const trimmed = (text || '').toString().trim();
      if (!trimmed) continue;
      push({
        type: 'q-note',
        payload: key,
        label: trunc(trimmed),
        hint: notedQuestions.has(key) ? `โน้ตของฉัน, ${questionPlace(notedQuestions.get(key), subjectsById)}` : 'โน้ตของฉัน',
        kw: trimmed.toLowerCase(),
      });
    }
  }

  _staticItemsCache = { qbLen: QB.length, notesOwner, notesKey, items };
  return items;
}

// Dispatch table — translates a cached item back into an action.
// Keeps the item array pure data so we don't have to rebuild closures.
function runItem(item, handlers) {
  const { goView, setSubject, setTopic, setPracticeMode, openInstructor, openVoiceSettings, onPractice, onPanic, onSketch, onOpenWiki, onOpenQuestion } = handlers;
  switch (item.type) {
    case 'wiki': onOpenWiki?.(item.payload.subject, item.payload.topic); return;
    case 'word': window.dispatchEvent(new CustomEvent('vmx-open-library', { detail: { view: 'words', path: `/app/words#${item.payload.id}` } })); return;
    case 'exam': goView?.(item.payload); return; // payload = 'schedule'
    case 'action': {
      // payload is now an invoke descriptor (from the registry) or one of
      // the two nav-only specials (home view / bookmarks practice mode).
      const inv = item.payload;
      if (!inv || typeof inv !== 'object') return;
      switch (inv.kind) {
        case 'view':      rememberViewIntent(inv.intent); goView?.(inv.view); return;
        case 'practice':  onPractice?.(inv); return;
        case 'panic':     onPanic?.(inv.timeKey || '30'); return;
        case 'event':     try { window.dispatchEvent(new Event(inv.event)); } catch { /* no-op */ } return;
        case 'sketch':    onSketch?.(); return;
        case 'external':  if (inv.url) leaveFor(crossingHref(inv.url, { theme: chosenTheme() })); return;
        // voice-settings opens an overlay instead of navigating — keeps
        // the user on the current Q if they triggered from ExamView.
        case 'voice':     openVoiceSettings?.(); return;
        case 'bookmarks': setTopic?.(null); setPracticeMode?.('bookmarks'); goView?.('config'); return;
        default: return;
      }
    }
    // A subject picked in search is a fresh start (OV-exam-3). The topic screen
    // keeps whatever topic and practice scope were left in App, so Home's
    // ซ้อมใกล้สอบ ('current-scope') used to narrow the next set for this subject.
    case 'subject':    setTopic?.(null); setPracticeMode?.('all'); setSubject?.(item.payload); goView?.('topic-select'); return;
    case 'summary': {
      // One clip was chosen: leave its id for VideoView, which opens it (on a
      // fresh mount, or through vmx-view-intent when the shelf is already open).
      const clip = item.payload;
      if (!clip?.videoId) { goView?.('videos'); return; }
      try { sessionStorage.setItem('vmx-video-pending-clip', JSON.stringify({ videoId: clip.videoId, at: Date.now() })); } catch { /* the shelf still opens */ }
      goView?.('videos', { videoId: clip.videoId, ...(clip.subject ? { subject: clip.subject } : {}) });
      return;
    }
    case 'instructor': openInstructor?.(item.payload); return;
    // A search result names ONE question. Open that question, rather than the
    // whole subject's config screen or the bookmarks pool: the student already
    // found what they wanted, and sending them to an aggregate made them search
    // for it a second time inside a set that might not even contain it.
    case 'question':
    case 'q-note': {
      // A question row carries { subject, id }; a note row's payload IS the
      // question id, because notes are keyed by it (App.setNote).
      const id = item.type === 'q-note' ? item.payload : item.payload?.id;
      if (id && onOpenQuestion) {
        onOpenQuestion(id).then((opened) => {
          if (opened) return;
          // Say why. The fallback lands on a set that may not contain the
          // question — and with nothing on screen, a revised-out question
          // looked like the app had simply ignored the tap. The pinboard
          // already explains this; the palette was the surface that did not.
          alertDialog('ไม่พบข้อนี้ในคลังแล้ว อาจถูกแก้ไขหรือนำออกไป จึงเปิดรายการที่ใกล้เคียงให้แทน');
          if (item.payload?.subject) setSubject?.(item.payload.subject);
          setTopic?.(null);
          setPracticeMode?.(item.type === 'q-note' ? 'bookmarks' : 'all');
          goView?.('config');
        });
        return;
      }
      if (item.payload?.subject) setSubject?.(item.payload.subject);
      setTopic?.(null);
      setPracticeMode?.(item.type === 'q-note' ? 'bookmarks' : 'all');
      goView?.('config');
      return;
    }
    // User flashcard → jump into SR review. v1 doesn't scroll to the
    // specific card; the user can rip through the deck from the top.
    case 'flashcard':  goView?.('sr-session'); return;
    default: return;
  }
}

// Ranked (item, score) pairs — the grouped renderer needs scores to order
// GROUPS by their best hit while keeping items ranked inside each group.
//
// Every token the student typed must still hit (a synonym never widens the
// match into a guess), but a token may be satisfied by one of the words a
// feature or article actually uses — so "ทดสอบ" reaches the exam mode whose
// keywords say สอบ, and "คลิป" reaches the clip summaries whose keywords
// say video. The dictionary is only consulted for the rows it was written for
// (feature actions and clip summaries). Applied to a question stem or an article
// it matched raw substrings: "เกม" -> "game" listed every "ligament" question.
// A synonym hit adds at most 25, where a literal hit in the label adds up to 100
// (and 200 more at its start), so an exact match outranks one found through it.
//
// Every hit is returned: each group takes its own best rows, so one group of
// many strong hits (question stems) can never push another group out of the
// list, and a group's count is its real count. A cut of 80 here once left
// "a" with no questions at all and every busy query counting 80 in total.
// Two rows as good as each other stand in this order of kinds, whichever of them was here first.
const EVEN = ['action', 'wiki', 'subject', 'exam', 'summary', 'instructor', 'question', 'flashcard', 'q-note', 'library-doc', 'word', 'drug'];
function rankItems(items, query) {
  const tokens = splitGluedCodes(searchTerms(query));
  const scored = [];
  if (!tokens.length) return scored;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const hay = item._hayLc;
    const dictionary = item.type === 'action' || item.type === 'summary';
    let score = 0;
    let allMatch = true;
    for (const t of tokens) {
      const pos = hay.indexOf(t);
      if (pos >= 0) {
        // The label leads the haystack and no word holds a space, so a hit
        // that starts inside the label lies in it.
        score += pos < item._labelLc.length ? 100 - pos : 50 - Math.min(50, pos);
        if (pos === 0) score += 200;
        continue;
      }
      let altPos = -1;
      if (dictionary) {
        for (const alt of alternatesFor(t)) {
          altPos = hay.indexOf(alt);
          if (altPos >= 0) break;
        }
      }
      if (altPos < 0) { allMatch = false; break; }
      // Found through the synonym dictionary: a nudge, never a headline.
      score += 25 - Math.min(25, altPos);
    }
    // A word written down for a menu entry is a word for that place: "ข้อสอบ" opens the practice page
    // before it lists 1,808 questions that contain it.
    if (allMatch && item.type === 'action' && tokens.every((t) => ` ${hay} `.includes(` ${t} `))) score += 400;
    if (allMatch) scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || EVEN.indexOf(a.item.type) - EVEN.indexOf(b.item.type));
  return scored;
}

// ── Presentation helpers ─────────────────────────────────────────────────

// The heading of each group, and the line icon its rows carry. An action draws its feature's own icon.
const GROUP_META = {
  recent:       { label: 'ล่าสุด' },
  action:       { label: 'เมนู' },
  subject:      { label: 'วิชา',            icon: 'book' },
  exam:         { label: 'ตารางสอบ',        icon: 'calendar' },
  wiki:         { label: 'VetWiki',         icon: 'wiki' },
  'library-doc':{ label: 'คลังเอกสาร',      icon: 'files' },
  word:         { label: 'คลังศัพท์',        icon: 'text' },
  drug:         { label: 'ขนาดยา',          icon: 'pill' },
  summary:      { label: 'สรุปคลิป',        icon: 'video' },
  instructor:   { label: 'อาจารย์',         icon: 'user' },
  question:     { label: 'ข้อสอบ',          icon: 'practice' },
  flashcard:    { label: 'แฟลชการ์ดของฉัน',     icon: 'repeat' },
  'q-note':     { label: 'โน้ตของฉัน',      icon: 'note' },
};
const ACTION_ICON = { home: 'home', profile: 'user', bookmarks: 'bookmark', event: 'sun' };
/** The NavIcon name of a row. @param {{type: string, featureId?: string, payload?: any}} item */
function rowIcon(item) {
  if (item.type !== 'action') return GROUP_META[item.type]?.icon || 'search';
  return featureLineIcon(item.featureId) || ACTION_ICON[item.payload?.view || item.payload?.kind] || 'search';
}
const GROUP_ORDER = Object.keys(GROUP_META);

// The panel hangs from the header bar, which the pages that ask for quiet do without.
const headerOnScreen = () => typeof document === 'undefined' || !document.querySelector || Boolean(document.querySelector('.vmx-header-frame'));

// Per-group render cap. "แสดงเพิ่ม" lifts it for that group only — a query
// like "anatomy" legitimately has dozens of library hits.
const GROUP_CAP = 6;
const GROUP_CAP_EXPANDED = 30;

// "Why only Ctrl+Enter?" — Palm, 2026-08-29. A question-shaped query puts
// the ask row INTO the keyboard flow as the first item, so plain Enter
// asks; on touch it is a big tap target; and when the list comes up empty
// on a settled question, the ask fires by itself — zero keys.
const QUESTION_RE = /([?？]\s*$)|(ไหม|มั้ย|อะไร|ทำไม|ยังไง|อย่างไร|เท่าไหร่|เท่าไร|กี่|คือ|ต่างจาก|ต่างกัน|หรือไม่|บ้าง|ที่ไหน|เมื่อไหร่|แค่ไหน|ได้ไหม|ควร)/;
const ACTION_RE = /(ฝึก|จัด|เปิด|เริ่ม|ติว|ทำข้อสอบ|ขอข้อสอบ|ขอโจทย์|อยากทำ|อยากฝึก|อยากอ่าน|พาไป|ตั้งเวลา|จับเวลา|ให้หน่อย)/;
const looksLikeAction = (q) => q.length >= 6 && ACTION_RE.test(q);
const looksLikeQuestion = (q) => q.length >= 8 && (QUESTION_RE.test(q) || /^(why|what|how|when|which|is|are|can|does|do|explain)\b/i.test(q));

const RECENTS_KEY = 'vmx-omni-recents';
const MAX_RECENTS = 8;
const UNAVAILABLE_ACTION_MESSAGE = 'เมนูนี้ไม่พร้อมใช้สำหรับบัญชีหรือชั้นปีที่เลือก กรุณาเลือกเมนูที่แสดงอยู่';

function recentKey(item) {
  if (item.featureId) return `${item.type}:feature:${item.featureId}`;
  const payload = item.payload;
  if (payload?.id != null) return `${item.type}:id:${payload.id}`;
  if (item.type === 'summary' && payload?.videoId) return `${item.type}:video:${payload.videoId}`;
  if (item.type === 'wiki') return `${item.type}:${payload?.subject}:${payload?.topic}`;
  if (item.type !== 'exam' && (typeof payload === 'string' || typeof payload === 'number')) return `${item.type}:${payload}`;
  return `${item.type}:label:${item.label}`;
}
function readRecents() {
  const records = safeReadLS(RECENTS_KEY, []);
  return Array.isArray(records) ? records.filter((r) => r && r.type && r.label) : [];
}
function currentRecents(items) {
  const current = new Map();
  for (const item of items) {
    current.set(recentKey(item), item);
    // Older recordings have no feature ID. Their label may select only a
    // currently visible action; its saved payload never becomes authority.
    if (item.type === 'action') current.set(`action:label:${item.label}`, item);
  }
  return readRecents().map(item => current.get(recentKey(item))).filter(Boolean);
}
function pushRecent(item) {
  try {
    const slim = { type: item.type, featureId: item.featureId, label: item.label, hint: item.hint, payload: item.payload };
    if (JSON.stringify(slim).length > 4000) return; // an instructor bio etc. — not worth persisting
    const next = [slim, ...readRecents().filter((r) => recentKey(r) !== recentKey(slim))]
      .slice(0, MAX_RECENTS);
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch { /* storage full or disabled — recents are a nicety */ }
}

// First-token match highlight. One <mark> is enough to show WHY a row
// matched; painting every token turns labels into confetti.
function HighlightedLabel({ label, query }) {
  const first = searchTerms(query)[0] || '';
  const pos = first ? (label || '').toLowerCase().indexOf(first) : -1;
  if (pos < 0) return label;
  return (
    <>
      {label.slice(0, pos)}
      <mark className="vmx-omni-mark">{label.slice(pos, pos + first.length)}</mark>
      {label.slice(pos + first.length)}
    </>
  );
}

// At 360 px the input gets about 208 px; these measured at most 155 px in
// Sarabun 16 px. The longer examples are for wider screens.
const PLACEHOLDERS_NARROW = [
  'ค้นหาหรือถามได้เลย',
  'ค้นวิชา ข้อสอบ อาจารย์',
  'เช่น สรุปคลิป COM5',
  'เช่น จัดข้อสอบ COM5',
  'ลองพิมพ์รหัสวิชา',
];
const PLACEHOLDERS = [
  'ลองพิมพ์ "ketamine 12 kg แมว"…',
  'ถามได้เลย เช่น "วัคซีนพิษสุนัขบ้าฉีดกี่เข็ม"…',
  'สั่งได้เลย เช่น "จัดข้อสอบ COM5 20 ข้อ"…',
  'ลองพิมพ์รหัสวิชา เช่น 3104306…',
  'ค้นเอกสาร เช่น "anatomy ปี 1"…',
  'ค้นข้อสอบ อาจารย์ สรุปคลิป โน้ตของคุณ…',
  'ลองพิมพ์ "ทดสอบ" "คลิป" "สรุปวิชา"…',
];

// ── คำพ้อง: คำที่นิสิตพิมพ์ vs คำที่ฟีเจอร์/เนื้อหาใช้จริง ──────────
// Palm, 2026-10-11: "สำหรับคนที่พิมพ์ค้นหา อยากให้ช่องค้นนอกจากค้นหา
// แค่ข้อมูล ถ้าใส่คีย์เวิร์ด แบบทดสอบ คลิป หรือ สรุปวิชา### ก็จะขึ้นอัน
// ที่เกี่ยวโยันกันได้". ทุก token ที่พิมพ์ยังต้องเจอ (ไม่กลายเป็นการเดา)
// แต่คำเหล่านี้นำไปหาฟีเจอร์ที่มีคำเกี่ยวข้องอยู่ได้ —
// "ทดสอบ" → โหมดสอบ, "คลิป" → คลิปย้อนหลัง, "สรุปวิชา" → สรุปบทเรียน.
const QUERY_SYNONYMS = {
  'ทดสอบ': ['สอบ', 'ข้อสอบ', 'exam', 'mock', 'โจทย์', 'แบบฝึก'],
  'สอบ': ['exam', 'ข้อสอบ', 'mock', 'กลางภาค', 'ปลายภาค', 'ตาราง'],
  'คลิป': ['video', 'summary', 'youtube', 'ย้อนหลัง'],
  'วิดีโอ': ['video', 'คลิป', 'summary'],
  'สรุป': ['summary', 'notes', 'โน๊ต', 'สรุปบทเรียน'],
  'สรุปวิชา': ['notes', 'summary', 'video', 'สรุปบทเรียน'],
  'โน๊ต': ['notes', 'summary', 'note'],
  'โน้ต': ['notes', 'summary', 'note'],
  'โจทย์': ['question', 'ข้อสอบ', 'mcq'],
  'ตั้งค่า': ['ปรับ', 'settings', 'voice', 'theme'],
  'ปรับแต่ง': ['ตั้งค่า', 'settings', 'ปรับ'],
  'เสียง': ['voice', 'tts', 'อ่าน', 'พูด'],
  'พัก': ['mochi', 'พักสมอง', 'พักใจ', 'break'],
  'สมาธิ': ['mochi', 'focus', 'pomodoro', 'โฟกัส', 'พักใจ'],
  'โฟกัส': ['focus', 'pomodoro', 'จับเวลา'],
  'แก้ใจ': ['mochi', 'พัก'],
  'เกม': ['game', 'มินิเกม', 'เล่น', 'offline'],
  'เล่น': ['game', 'มินิเกม', 'offline'],
  'เพื่อน': ['group', 'กลุ่ม', 'race', 'แข่ง', 'social'],
  'กลุ่ม': ['group', 'กลุ่มติว', 'เพื่อน'],
  'แข่ง': ['race', 'group', 'เพื่อน'],
  'ยาก': ['weak', 'อ่อน', 'เสริม'],
  'ผิด': ['wrong', 'review', 'ทบทวน'],
  'ทบทวน': ['review', 'sr', 'spaced', 'repetition', 'flashcard'],
  'จำ': ['sr', 'flashcard', 'anki', 'spaced'],
  'วิชา': ['subject', 'course'],
  'สรุปบทเรียน': ['notes', 'summary'],
};

// คำที่พิมพ์ → คำอื่นที่คำเดียวกันอาจถูกเขียนไว้ใน `kw` ของรายการ
function alternatesFor(token) {
  const own = QUERY_SYNONYMS[token];
  if (own) return own;
  // "สรุปวิชาCOM5" ติดกันไม่ได้มีช่องว่าง: ตัดคำนำที่ซ้ำได้ออกให้หมด
  // แล้วจึงค้นหาคำที่เหลือเป็นคำหลัก
  const bare = token.replace(/^(สรุป|บท|วิชา|โน้ต|โน๊ต)+/, '');
  if (bare && bare !== token && QUERY_SYNONYMS[bare]) return QUERY_SYNONYMS[bare];
  return [];
}

// "สรุปวิชาcom5" typed without the space: a glued prefix and a code. Search it as
// the two words it is, both required, exactly like "สรุปวิชา com5". Only a code
// (ASCII letters and digits) is split off: a Thai remainder is not safe to cut,
// since "บทความ" would become "บท" and "ความ", each matching nearly anything.
const GLUED_PREFIX_CODE = /^((?:สรุป|บท|วิชา|โน้ต|โน๊ต)+)([a-z0-9][a-z0-9-]*)$/;
function splitGluedCodes(tokens) {
  return tokens.flatMap((token) => {
    if (QUERY_SYNONYMS[token]) return [token];
    const glued = GLUED_PREFIX_CODE.exec(token);
    return glued ? [glued[1], glued[2]] : [token];
  });
}

// ── Answer cards (intent results — computed, never generated) ────────────

function DoseCard({ intent, onOpenCalc }) {
  const { drug, dose, perKg, weightKg, species, speciesMismatch } = intent;
  const speciesTh = species === 'cat' ? 'แมว' : species === 'dog' ? 'สุนัข' : null;
  const range = (r) => (r && r.lo != null ? `${r.lo}–${r.hi} ${r.unit}` : null);
  // A species the database does not list the drug for: no range, no total.
  const listedFor = drug.species === 'cat' ? 'แมว' : 'สุนัข';
  const touch = prefersCoarse() ? { minHeight: 44, fontSize: 14 } : null;
  const perKgText = speciesMismatch
    ? null
    : perKg?.perKg === false
    ? `${drug.doseLo}–${drug.doseHi} ${perKg.unit} ต่อตัว`
    : range({ ...perKg, lo: drug.doseLo, hi: drug.doseHi }) + '/kg';
  return (
    <div className="vmx-omni-card" style={{ margin: '10px 12px 4px', padding: '14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <span className="vmx-omni-card-icon" aria-hidden="true"><NavIcon name="pill" size={20} /></span>
        <strong style={{ fontSize: 16 }}>{drug.generic}</strong>
        <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>{drug.category}</span>
        {speciesTh && (
          <span style={{ fontSize: 14, padding: '1px 10px', borderRadius: 10, border: '1px solid var(--clr-border)' }}>
            {speciesTh}
          </span>
        )}
      </div>
      {speciesMismatch && (
        <div role="alert" style={{ fontSize: 14, fontWeight: 600, color: 'var(--clr-rose-text)', margin: '10px 0 2px', lineHeight: 1.5 }}>
          ไม่มีขนาดยาสำหรับ{speciesTh}ในฐานข้อมูล ข้อมูลยานี้ในแอปมีเฉพาะ{listedFor}
        </div>
      )}
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', margin: '10px 0 2px' }}>
        {perKgText && <div>
          <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>ช่วงขนาดยา</div>
          <div style={{ fontFamily: 'var(--vmx-sans)', fontSize: 15, fontWeight: 600 }}>
            {perKgText} <span style={{ fontWeight: 400, fontSize: 14 }}>{drug.route}</span>
          </div>
        </div>}
        {!speciesMismatch && dose && dose.perKg && dose.lo != null && (
          <div>
            <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>สำหรับ {weightKg} kg</div>
            <div style={{ fontFamily: 'var(--vmx-sans)', fontSize: 15, fontWeight: 700, color: 'var(--clr-sage-text)' }}>
              {dose.lo}{'–'}{dose.hi} {dose.unit} รวม
            </div>
          </div>
        )}
        {!speciesMismatch && drug.freq && (
          <div>
            <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>ความถี่</div>
            <div style={{ fontSize: 14 }}>{drug.freq}</div>
          </div>
        )}
      </div>
      {dose?.cappedFor && (
        <div style={{ fontSize: 14, color: 'var(--clr-rose-text)', marginTop: 6 }}>
          เพดานเฉพาะ{dose.cappedFor === 'cat' ? 'แมว' : 'สุนัข'}: ไม่เกิน {dose.cap} {dose.unit}/kg
        </div>
      )}
      {drug.note && (
        // Whole note, never a cut: it carries the safety warnings ("ต้องร่วมกับ…").
        <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 6, lineHeight: 1.5 }}>
          {drug.note}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
        <button type="button" onClick={onOpenCalc}
          style={{ font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--clr-border)', background: 'var(--clr-surface-2)', color: 'var(--clr-ink)', borderRadius: 8, padding: '6px 12px', ...touch }}>
          เปิดเครื่องคิดเลขเต็ม
        </button>
        <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>
          ช่วงอ้างอิงจากฐานข้อมูลยาในแอป — ตรวจกับข้อมูลยาปัจจุบันก่อนใช้จริง
        </span>
      </div>
    </div>
  );
}

function CourseCard({ intent, onOpenLibraryShelf, onPracticeSubject }) {
  const { code, meta } = intent;
  const touch = prefersCoarse() ? { minHeight: 44, fontSize: 14 } : null;
  return (
    <div className="vmx-omni-card" style={{ margin: '10px 12px 4px', padding: '14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <span className="vmx-omni-card-icon" aria-hidden="true"><NavIcon name="book" size={20} /></span>
        <strong style={{ fontSize: 16 }}>{meta.name}</strong>
        <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>{code}</span>
      </div>
      {meta.name_en && (
        <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginTop: 4 }}>{meta.name_en}</div>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => onOpenLibraryShelf(meta)}
          style={{ font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--clr-border)', background: 'var(--clr-surface-2)', color: 'var(--clr-ink)', borderRadius: 8, padding: '6px 12px', ...touch }}>
          เปิดชั้นเอกสารวิชานี้
        </button>
        {meta.has_questions && (
          <button type="button" onClick={() => onPracticeSubject(meta.id)}
            style={{ font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--clr-border)', background: 'var(--clr-surface-2)', color: 'var(--clr-ink)', borderRadius: 8, padding: '6px 12px', ...touch }}>
            ฝึกข้อสอบวิชานี้
          </button>
        )}
      </div>
    </div>
  );
}

// ── Ask-the-corpus (the LLM layer, grounded end to end) ──────────────────
//
// Ctrl+Enter (or the ✦ row) sends the query to /api/wiki-explain with no
// subject/topic → the server retrieves the most relevant governed sections
// across the whole wiki and answers as CLAIMS citing sectionIds. Before
// anything renders, the claims are re-validated HERE against the app's own
// bundled corpus (dynamic import — the corpus chunk loads only when someone
// actually asks): a citation that does not exist in this build's wiki
// cannot be rendered as one, whatever the network said.

const ASK_STATUS = ['อ่านคลังความรู้ที่เกี่ยวข้อง…', 'เรียบเรียงคำตอบพร้อมที่มา…', 'ตรวจที่มาของทุกประโยค…'];

function AskAnswerCard({ ask, onOpenWiki, onClose, fallback }) {
  const [statusIdx, setStatusIdx] = useState(0);
  useEffect(() => {
    if (ask?.phase !== 'loading') return undefined;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setStatusIdx((i) => (i + 1) % ASK_STATUS.length), 1600);
    return () => clearInterval(t);
  }, [ask?.phase]);

  if (!ask) return null;

  if (ask.phase === 'loading') {
    return (
      <div className="vmx-omni-card" style={{ margin: '10px 12px 4px', padding: '14px 16px' }} aria-live="polite">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="vmx-omni-card-icon" aria-hidden="true"><NavIcon name="said" size={18} /></span>
          <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>{ask.retrying ? ASK_COPY.retrying : ASK_STATUS[statusIdx]}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="vmx-skeleton" style={{ height: 12, maxWidth: 340 + i * 70 }} />
          ))}
        </div>
      </div>
    );
  }

  if (ask.phase === 'error' || ask.phase === 'empty') {
    return <AskFallbackCard ask={ask} onOpenWiki={onOpenWiki} onClose={onClose} {...fallback} />;
  }

  const sectionMeta = new Map((ask.sections || []).map((s) => [s.sectionId, s]));
  const touch = prefersCoarse();
  return (
    <div className="vmx-omni-card" style={{ margin: '10px 12px 4px', padding: '14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <span className="vmx-omni-card-icon" aria-hidden="true"><NavIcon name="said" size={18} /></span>
        <strong style={{ fontSize: 14 }}>คำตอบจากคลังความรู้</strong>
        <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>
          ตอบจากเนื้อหาที่ผ่านการตรวจแล้วเท่านั้น และบอกที่มาทุกประโยค
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {ask.claims.map((c) => {
          const label = ask.labels?.[c.supportType]?.th;
          return (
            <div key={c.id} className="vmx-omni-row" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 14, lineHeight: 1.6 }}>{c.text}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {label && (
                  <span style={{
                    fontSize: 14, padding: '1px 8px', borderRadius: 10,
                    border: '1px solid var(--clr-border)',
                    color: c.supportType === 'vetwiki-verified' ? 'var(--clr-sage-text)'
                      : c.supportType === 'insufficient-evidence' ? 'var(--clr-ink-soft)' : 'var(--clr-gold-text)',
                  }}>
                    {label}
                  </span>
                )}
                {(c.support || []).map(({ sectionId }) => {
                  const m = sectionMeta.get(sectionId);
                  if (!m) return null;
                  return (
                    <button
                      key={sectionId}
                      type="button"
                      // The cited section, not the article top: openWiki
                      // takes the section id and the article scrolls to it.
                      onClick={() => { onOpenWiki?.(m.subject, m.topic, sectionId); onClose(); }}
                      title={m.heading}
                      style={{
                        all: 'unset', cursor: 'pointer', fontSize: touch ? 14 : 14, fontWeight: 600,
                        color: 'var(--clr-ocean-text)', padding: '1px 4px',
                        ...(touch ? { display: 'inline-flex', alignItems: 'center', minHeight: 44 } : null),
                      }}
                    >
                      <Way size={16} /> {m.topicTitle}{m.heading ? <span style={{ fontWeight: 400 }}>, {m.heading}</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// No answer to show is never a dead end. One line says what happened; then
// only places that exist: ask again (when a second try can help), the
// nearest VetWiki sections, one real word for the document shelf, and the
// ordinary results below when there are any.
function AskFallbackCard({ ask, onOpenWiki, onClose, onRetry, nearby = [], library = null, onOpenLibrary, hasResults = false }) {
  const empty = ask.phase === 'empty';
  const transient = !empty && ask.kind === 'transient';
  const title = empty ? ASK_COPY.emptyTitle : transient ? ASK_COPY.failedTitle : ask.message;
  const body = empty ? (unmatchedLine(ask.unmatched) || ASK_COPY.emptyBody) : transient ? ask.message : '';
  const canRetry = !empty && ask.retryable && typeof onRetry === 'function';
  return (
    <div className="vmx-omni-card vmx-omni-fallback" role="status" style={{ margin: '10px 12px 4px', padding: '14px 16px' }}>
      <div className="vmx-omni-fallback-head">
        <span aria-hidden="true" className={empty ? 'vmx-omni-card-icon' : 'vmx-omni-card-icon is-error'}><NavIcon name={empty ? 'said' : 'caution'} size={18} /></span>
        <strong>{title}</strong>
      </div>
      {body && <p className="vmx-omni-fallback-body">{body}</p>}
      {(canRetry || library) && (
        <div className="vmx-omni-next">
          {canRetry && (
            <button type="button" className="vmx-omni-next-btn is-primary" onClick={onRetry}>{ASK_COPY.retry}</button>
          )}
          {library && (
            <button type="button" className="vmx-omni-next-btn" onClick={() => onOpenLibrary?.(library.term)}>
              {ASK_COPY.library} “{library.term}” <span className="vmx-omni-next-count">{library.count.toLocaleString()} ไฟล์</span>
            </button>
          )}
        </div>
      )}
      {nearby.length > 0 && (
        <div className="vmx-omni-related">
          <div className="vmx-omni-related-label">{ASK_COPY.related}</div>
          {nearby.map((n) => (
            <button
              key={n.sectionId || `${n.subject}/${n.topic}`}
              type="button"
              className="vmx-omni-related-link"
              onClick={() => { onOpenWiki?.(n.subject, n.topic, n.sectionId); onClose(); }}
            >
              <Way size={16} /> {n.topicTitle || n.title}
              {n.heading ? <span className="vmx-omni-related-heading">, {n.heading}</span> : null}
            </button>
          ))}
        </div>
      )}
      {hasResults && <p className="vmx-omni-fallback-hint">{ASK_COPY.results}</p>}
    </div>
  );
}

// "คลิป COM5": the course and the shelf asked for, first in the keyboard
// order, with the course's other shelves beside it. Counts come from the same
// catalog as the topic screen, and only shelves with something on them show.
// A count that is not known yet (the document shelf still loading) prints no
// number at all.
const GO_ICON = { practice: 'practice', notes: 'note', videos: 'video', wiki: 'wiki', library: 'files' };

function GoCard({ intent, active, flatIdx, optionId, onHover, onOpen, selectedYear, libraryCountFor }) {
  const [main, ...others] = intent.subjects;
  const { actions, missing } = studyActions(main, intent.want, libraryCountFor(main.meta.id));
  if (!actions.length) return null;
  const [primary, ...rest] = actions;
  const otherYear = main.year != null && selectedYear != null && Number(main.year) !== Number(selectedYear);
  const sub = [
    primary.count != null ? `${primary.count.toLocaleString()} ${primary.unit}` : null,
    otherYear ? `ปี ${main.year}` : null,
  ].filter(Boolean).join(', ');
  return (
    <div className="vmx-omni-card vmx-omni-go" style={{ margin: '10px 12px 4px', padding: '12px 14px' }}>
      {missing && <p className="vmx-omni-go-missing">{missing}</p>}
      <button
        type="button"
        id={optionId}
        data-flat-idx={flatIdx}
        onMouseEnter={onHover}
        onClick={() => onOpen(main.meta.id, primary.target)}
        className={active ? 'vmx-omni-go-primary is-active' : 'vmx-omni-go-primary'}
      >
        <span className="vmx-omni-go-icon" aria-hidden="true"><NavIcon name={GO_ICON[primary.target] || 'book'} size={22} /></span>
        <span className="vmx-omni-go-text">
          <span className="vmx-omni-go-title">{primary.label} {main.meta.name}</span>
          {sub && <span className="vmx-omni-go-sub">{sub}</span>}
        </span>
        {active && <span className="vmx-omni-go-enter" aria-hidden="true">↵</span>}
      </button>
      {rest.length > 0 && (
        <div className="vmx-omni-next">
          {rest.map((a) => (
            <button key={a.target} type="button" className="vmx-omni-next-btn" onClick={() => onOpen(main.meta.id, a.target)}>
              {a.label}{a.count != null && <> <span className="vmx-omni-next-count">{a.count.toLocaleString()} {a.unit}</span></>}
            </button>
          ))}
        </div>
      )}
      {others.length > 0 && (
        <div className="vmx-omni-next vmx-omni-go-others">
          <span className="vmx-omni-go-or">หรือ</span>
          {others.map((o) => {
            const first = studyActions(o, intent.want, libraryCountFor(o.meta.id)).actions[0];
            return first ? (
              <button key={o.meta.id} type="button" className="vmx-omni-next-btn" onClick={() => onOpen(o.meta.id, first.target)}>
                {first.label} {o.meta.name}
              </button>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}

// ── The palette ──────────────────────────────────────────────────────────

export default function CommandPalette({
  open,
  onClose,
  signedIn = false,
  ownerId,
  notes,
  scaffold = false,
  hasSupabase = true,
  selectedYear,
  selectedPhase = null,
  isAdmin = false,
  ...handlers
}) {
  // The frame (PaletteFrame) held the box while this chunk downloaded: its
  // text is the first query, and focus goes back where the frame found it.
  const [handoff] = useState(() => peekPaletteHandoff());
  const [query, setQuery] = useState(() => handoff?.text || '');
  const [settledQuery, setDebouncedQuery] = useState(() => handoff?.text || '');
  const handoffReturnRef = useRef(handoff?.returnTarget || null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [expandedGroups, setExpandedGroups] = useState(() => new Map());
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  // sourceState: { [id]: { status: 'loading'|'ready'|'error', entries } }
  const [arrivedSources, setSourceState] = useState(() => Object.fromEntries(OMNI_SOURCES.flatMap((src) => {
    const entries = src.now?.();
    return entries ? [[src.id, { status: 'ready', entries, ownerId }]] : [];
  })));
  const [sourceTry, setSourceTry] = useState(0);
  const [askResult, setAsk] = useState(null); // null | loading | done | error
  const [agentResult, setAgent] = useState(null); // null | loading | confirm | refused | error
  const requestContext = JSON.stringify([open, ownerId, signedIn, scaffold, hasSupabase, selectedYear, isAdmin]);
  const requestScopeRef = useRef({ context: null, query: null, generation: 0, sequence: 0, tokens: {} });
  const scope = requestScopeRef.current;
  if (scope.context !== requestContext || scope.query !== query.trim()) {
    scope.context = requestContext; scope.query = query.trim(); scope.generation++;
  }
  const requestCurrent = request => request && request.context === scope.context
    && request.generation === scope.generation && request.token === scope.tokens[request.kind];
  const ask = requestCurrent(askResult?.request) ? askResult : null;
  const agent = requestCurrent(agentResult?.request) ? agentResult : null;
  const beginRequest = (kind, text, spoken = false) => {
    if (!open || requestContext !== scope.context) return null;
    // Voice sets the text and starts its request in one event, before React
    // renders that text. Record the same query now so that render keeps it.
    if (scope.query !== text) {
      if (!spoken) return null;
      scope.query = text; scope.generation++;
    }
    const request = { kind, query: text, context: scope.context, generation: scope.generation, token: ++scope.sequence };
    scope.tokens[kind] = request.token;
    return request;
  };
  const respond = (request, value) => {
    if (requestCurrent(request)) (request.kind === 'ask' ? setAsk : setAgent)({ ...value, request });
  };
  useEffect(() => { setAsk(null); setAgent(null); }, [requestContext]);
  useEffect(() => () => { requestScopeRef.current.context = null; requestScopeRef.current.generation++; }, []);
  // Touch has no Ctrl — the chip and hints must speak tap, not keys.
  const coarsePointer = useMemo(prefersCoarse, []);
  // A phone-width box gets the short examples (item 3, polish 2026-10-20).
  const narrowScreen = useMemo(() => typeof matchMedia === 'function' && matchMedia('(max-width: 480px)').matches, []);
  const placeholders = narrowScreen ? PLACEHOLDERS_NARROW : PLACEHOLDERS;
  // Screen readers follow the keyboard through aria-activedescendant: every
  // row in the flat keyboard order has an id built from its place in it.
  const listboxId = useId();
  const optionId = (flatIdx) => `${listboxId}-opt-${flatIdx}`;
  const inputRef = useRef(null);

  // Voice input — the browser's own recognizer (th-TH), no key, no dependency.
  // The transcript lands in the SAME query state, so everything downstream
  // (streamed results, the ask row, auto-ask, the ⚡ agent row) works on a
  // spoken sentence exactly as on a typed one. Hidden where unsupported.
  const [voice, setVoice] = useState(null); // null | 'listening' | 'denied' | 'error'
  const recRef = useRef(null);
  const speechSupported = useMemo(
    () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    [],
  );
  const toggleVoice = () => {
    if (recRef.current) { try { recRef.current.stop(); } catch { /* already stopping */ } return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = 'th-TH';
    rec.interimResults = true; // live transcript → results stream while speaking
    rec.continuous = false;
    let finalT = '';
    rec.onresult = (e) => {
      // One line, as the box shows it: a single-line input drops a line break
      // the query kept, and the two never matched again (see onSettled).
      const t = Array.from(e.results).map((r) => r[0]?.transcript || '').join('').replace(/[\r\n]+/g, ' ').trim();
      if (t) { finalT = t; setQuery(t); }
    };
    rec.onerror = (e) => { setVoice(e?.error === 'not-allowed' || e?.error === 'service-not-allowed' ? 'denied' : 'error'); };
    rec.onend = () => {
      recRef.current = null;
      setVoice((v) => (v === 'listening' ? null : v));
      inputRef.current?.focus();
      // Hands-free: a finished spoken sentence acts on itself. A command
      // fetches its plan (execution still waits for the ทำเลย tap), a
      // question asks; a plain phrase just leaves its search results.
      // Action is checked first — "จัดข้อสอบ 20 ข้อได้ไหม" is a polite
      // command, not a question about the world.
      const t = finalT.trim();
      if (t.length >= 6 && looksLikeAction(t)) { lastAutoAsk.current = t; runAgent(t); }
      else if (t.length >= 8 && looksLikeQuestion(t)) { lastAutoAsk.current = t; runAsk(t); }
    };
    recRef.current = rec;
    setVoice('listening');
    try { rec.start(); } catch { recRef.current = null; setVoice('error'); }
  };
  useEffect(() => () => { try { recRef.current?.stop(); } catch { /* unmount race */ } }, []);
  const shell = useContext(PaletteShellContext);
  const dialogRef = useModalFocus({
    active: open, onClose, initialFocusRef: inputRef,
    returnFocusRef: handoff?.returnTarget ? handoffReturnRef : undefined, ownBack: Boolean(shell),
  });
  // Inside the one search dialog, the focus trap and a tap on the dim background
  // are this palette's from the commit that shows it.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useLayoutEffect(() => {
    if (!shell) return undefined;
    // The shell's element, found from this palette's own box: it is in the DOM in this commit even
    // when the shell mounted in the same commit and its ref is not attached yet.
    const dialog = inputRef.current?.closest('[data-vmx-modal="true"]');
    if (dialog) dialogRef.current = dialog;
    shell.setCloser(() => onCloseRef.current?.());
    return () => shell.setCloser(null);
  }, [shell]);
  // Taking over from the frame: focus the box in this commit, caret at the
  // end, so typing goes on without a key lost to the swap.
  useLayoutEffect(() => {
    clearPaletteHandoff();
    if (!handoff) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    const end = input.value.length;
    try { input.setSelectionRange(end, end); } catch { /* not a text box */ }
  }, []);
  const listRef = useRef(null);

  const notesOwner = notes === undefined ? safeReadLS('vmx-user-sync-owner-v1', null) : ownerId;
  const staticItems = useMemo(() => buildStaticItems(ownerId, notes), [QB.length, signedIn, ownerId, notesOwner, notes]);
  const visibleFeatureIds = useMemo(() => new Set(
    visibleFeatures(FEATURES, { signedIn, scaffold, hasSupabase, selectedYear, isAdmin }).map((feature) => feature.id),
  ), [signedIn, scaffold, hasSupabase, selectedYear, isAdmin]);
  const visibleFeatureIdsRef = useRef(visibleFeatureIds);
  visibleFeatureIdsRef.current = visibleFeatureIds;

  // Async sources stream in while the palette is open. Each one caches at
  // module level (omni-sources), so the spinner shows once per session.
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    for (const src of OMNI_SOURCES) {
      const here = src.now?.();
      setSourceState((s) => ({ ...s, [src.id]: { status: here ? 'ready' : 'loading', entries: here || [], ownerId } }));
      if (here) continue;
      src.load().then(
        (entries) => { if (alive) setSourceState((s) => ({ ...s, [src.id]: { status: 'ready', entries, ownerId } })); },
        (err) => {
          // The student is told which part is missing; the console says why. A silent error
          // state cost 20 minutes of guessing the first time this shipped.
          console.error('[omni-source]', src.id, err);
          if (alive) setSourceState((s) => ({ ...s, [src.id]: { status: 'error', entries: [], ownerId } }));
        },
      );
    }
    return () => { alive = false; };
  }, [open, signedIn, ownerId, sourceTry]);

  const arrivedItems = useMemo(() => {
    const base = staticItems.filter((item) => {
      if (item.featureId && !visibleFeatureIds.has(item.featureId)) return false;
      if (item.payload?.event === OPEN_APPEARANCE && !headerOnScreen()) return false;
      if (item.type === 'subject' && selectedYear != null && item.year != null) {
        return Number(item.year) === Number(selectedYear);
      }
      return true;
    });
    const async_ = Object.values(arrivedSources).filter(s => s.ownerId === ownerId).flatMap((s) => s.entries || [])
      .filter(item => item.type !== 'library-doc' || signedIn || item.payload?.status === 'public');
    return base.concat(async_);
  }, [staticItems, visibleFeatureIds, selectedYear, arrivedSources, signedIn, ownerId]);

  // While a row is held down the results stand still: a document or a course's questions that came in above it, or a word
  // the keyboard had just finished, moved the row from under the finger, and the tap did nothing.
  const [pressed, setPressed] = useState(false);
  const shown = useRef(null);
  if (!pressed || !shown.current) shown.current = { debouncedQuery: settledQuery, sourceState: arrivedSources, items: arrivedItems };
  const { debouncedQuery, sourceState, items } = shown.current;
  const hold = () => {
    const letGo = () => {
      clearTimeout(longest);
      for (const type of ['pointerup', 'pointercancel']) window.removeEventListener(type, letGo);
      setTimeout(() => setPressed(false), 60); // the click comes just after the finger
    };
    const longest = setTimeout(letGo, 4000);
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, letGo);
    setPressed(true);
  };

  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (query === settledQuery) return undefined;
    const t = setTimeout(() => setDebouncedQuery(query), 60);
    return () => clearTimeout(t);
  }, [query, settledQuery]);
  // The rows and cards are drawn for the query the list last applied. For the
  // 60 ms the box's text waits, a tap landed on the previous query's row: paste
  // a deck's name and tap at once, and the deck that opened was another one.
  // The box is read live, so a tap in the same moment as the paste counts too.
  // A row the box's text still finds is opened at once (assistive input taps
  // inside that window as well); anything only the previous query drew is
  // dropped, and the list catches up within the 60 ms. Enter already answers
  // for the box. This compares the text as typed: the debounce must keep it raw.
  // Matched by destination, since a recent row is a copy of its item.
  const liveQuery = () => (inputRef.current ? inputRef.current.value : query);
  const onSettled = (act, item = null) => (...args) => {
    const live = liveQuery();
    if (live === debouncedQuery || (item && live.trim() && rankItems(items, live).some((hit) => recentKey(hit.item) === recentKey(item)))) act(...args);
  };

  // Rotating placeholder — decorative, so it parks on the first example
  // when the user asked for reduced motion.
  useEffect(() => {
    if (!open) return undefined;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setPlaceholderIdx((i) => (i + 1) % PLACEHOLDERS.length), 3500);
    return () => clearInterval(t);
  }, [open]);

  const hasQuery = !!debouncedQuery.trim();
  const drugs = useMemo(() => (sourceState.drugs?.entries || []).map((it) => it.about), [sourceState.drugs]);
  const topics = useMemo(() => (sourceState.wiki?.entries || []).map((it) => it.about), [sourceState.wiki]);
  const intents = useMemo(
    () => (hasQuery ? detectIntents(debouncedQuery, { selectedYear, selectedPhase, drugs }) : []),
    [hasQuery, debouncedQuery, selectedYear, selectedPhase, drugs],
  );
  const study = intents.find((i) => i.kind === 'study') || null;
  // Documents the student can open, per course: the shelf button on a study
  // card only appears when this is above zero. Until the shelf's own source
  // has loaded for this account the count is not known (null), not zero:
  // "เอกสาร epidem" used to say the course had no documents and open practice.
  const libraryReady = sourceState.library?.status === 'ready' && sourceState.library.ownerId === ownerId;
  const libraryCounts = useMemo(() => {
    const out = {};
    for (const it of items) {
      const sid = it.type === 'library-doc' ? it.payload?.subject : null;
      if (sid) out[sid] = (out[sid] || 0) + 1;
    }
    return out;
  }, [items]);
  const libraryCountFor = (subjectId) => (libraryReady ? libraryCounts[subjectId] || 0 : null);
  // The study card's main button as a keyboard row: first, so Enter opens it.
  const goFor = (intent) => {
    const main = intent?.subjects?.[0];
    const first = main && studyActions(main, intent.want, libraryCountFor(main.meta.id)).actions[0];
    return first ? { type: 'go', subject: main.meta.id, target: first.target } : null;
  };
  const go = useMemo(() => goFor(study), [study, libraryCounts, libraryReady]); // eslint-disable-line react-hooks/exhaustive-deps

  // Grouped result model. With a query: rank everything flat, then bucket
  // by type, order groups by their best-ranked hit. Without: recents first,
  // then the curated group order.
  const view = useMemo(() => {
    const recents = hasQuery ? [] : currentRecents(items).map((r) => ({
      ...r,
      _labelLc: (r.label || '').toLowerCase(),
      _hayLc: (r.label || '').toLowerCase(),
      _recent: true,
    }));

    let groups;
    if (!hasQuery) {
      const buckets = new Map();
      if (recents.length) buckets.set('recent', recents);
      for (const item of items) {
        const key = item.type;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(item);
      }
      groups = [...buckets.entries()]
        .sort((a, b) => GROUP_ORDER.indexOf(a[0]) - GROUP_ORDER.indexOf(b[0]))
        .map(([type, list]) => ({ type, list }));
    } else {
      const ranked = rankItems(items, debouncedQuery);
      const buckets = new Map();
      // A course already on the study card is not listed again below it.
      const onCard = new Set((study?.subjects || []).map((x) => x.meta.id));
      for (const { item } of ranked) {
        if (item.type === 'subject' && onCard.has(item.payload)) continue;
        const key = item.type;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(item);
      }
      groups = [...buckets.entries()].map(([type, list]) => ({ type, list }));
    }

    // Apply per-group caps and lay out the flat keyboard order. A study card
    // leads ("คลิป COM5" + Enter opens the clips); a question-shaped query
    // puts the ask row next, so plain Enter asks when there is no card.
    const flat = [];
    if (go) flat.push(go);
    const askInFlow = hasQuery && looksLikeQuestion(debouncedQuery.trim());
    const askIdx = askInFlow ? flat.length : -1;
    if (askInFlow) flat.push({ type: 'ask' });
    const sections = groups.map(({ type, list }) => {
      const cap = expandedGroups.get(type) || GROUP_CAP;
      const shown = list.slice(0, cap);
      const startIdx = flat.length;
      flat.push(...shown);
      return { type, items: shown, startIdx, total: list.length, shown: shown.length };
    });
    return { sections, flat, askInFlow, askIdx };
  }, [items, debouncedQuery, hasQuery, expandedGroups, go, study]);

  const sourcesLoading = Object.values(sourceState).some((s) => s.status === 'loading');
  const missingSources = OMNI_SOURCES.filter((src) => sourceState[src.id]?.status === 'error').map((src) => src.label);

  // Where a question with no answer can still go. When the server answered,
  // the sections it named, and none when it named none: it read the whole
  // corpus and left them out on purpose ("TPLO ผ่าตัดยังไง" listed unrelated
  // surgery articles guessed from titles). Only a server that was not
  // reached, or one that said nothing about related sections, leaves the
  // VetWiki articles the question is near, read from titles alone.
  const askOpen = ask && (ask.phase === 'error' || ask.phase === 'empty');
  const askNearby = useMemo(() => {
    if (!askOpen) return [];
    if (ask.phase === 'empty' && Array.isArray(ask.related)) return ask.related;
    return relatedTopicsFor(ask.question || '', topics);
  }, [ask, askOpen, topics]);
  // One word the document shelf really contains, so the shelf link never
  // opens on an empty search, counted against the shelf's own text for each
  // document (_shelfLc), not this box's index, which adds the shelf's name
  // ("คลัง", "เอกสาร" ...) to every document.
  const askLibrary = useMemo(() => {
    if (!askOpen) return null;
    const shelf = items.filter((it) => it.type === 'library-doc').map((it) => it._shelfLc || '');
    return librarySuggestion(ask.question || '', ask.unmatched || [], shelf);
  }, [ask, askOpen, items]);
  // A search that found nothing still points at the nearest articles.
  const emptyNearby = useMemo(() => {
    const q = debouncedQuery.trim();
    if (q.length < 3 || view.flat.some((it) => it.type !== 'ask')) return [];
    return relatedTopicsFor(q, topics);
  }, [debouncedQuery, view, topics]);

  // Cleared when it closes, not when it opens. An effect runs after the box is
  // on screen, so clearing on open wiped what a quick typist had already typed
  // (seen on vetmock.com in WebKit, 5.144.4); the next open starts clean anyway.
  useEffect(() => {
    if (open) return undefined;
    try { recRef.current?.stop(); } catch { /* closing while idle */ }
    setQuery('');
    setDebouncedQuery('');
    setActiveIdx(0);
    setExpandedGroups((groups) => (groups.size ? new Map() : groups));
    setAsk(null);
    setAgent(null);
    setVoice(null);
    return undefined;
  }, [open]);

  // New words, new results: back to the first row and to the top of the list, also after a scroll.
  useEffect(() => {
    setActiveIdx(0);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [debouncedQuery]);

  useEffect(() => {
    if (!listRef.current) return;
    const el = listRef.current.querySelector(`[data-flat-idx="${activeIdx}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIdx]);

  // A settled question with an empty list should not need ANY key — the
  // person already typed what they want to know. Once per query string;
  // never while sources are still streaming in (results may yet arrive).
  // Declared ABOVE the early return: a hook after `if (!open) return null`
  // changes the hook count with the prop, which React treats as a crash.
  const lastAutoAsk = useRef('');
  useEffect(() => {
    if (!open) return;
    const q = debouncedQuery.trim();
    if (q.length < 12 || !looksLikeQuestion(q)) return;
    if (sourcesLoading) return;
    if (view.flat.some((i) => i.type !== 'ask')) return;
    if (lastAutoAsk.current === q || ask?.phase === 'loading') return;
    // The person is still typing when the 60 ms debounce settles. Wait for a
    // real pause, and do not re-ask while the text merely extends the
    // question already answered — that cost 3-6 model calls per question
    // and spent the hourly cap on four or five real ones.
    if (lastAutoAsk.current && q.startsWith(lastAutoAsk.current)) return;
    const t = setTimeout(() => {
      // A typed ask of the same text may have started while this waited; the
      // timer's runAsk is from an older render and cannot see it as loading.
      if (lastAutoAsk.current === q) return;
      lastAutoAsk.current = q;
      runAsk();
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runAsk reads live state
  }, [open, debouncedQuery, view, sourcesLoading]);

  if (!open) return null;

  // On a phone the keyboard covers half the results. A finger that scrolls them is done typing: focus
  // moves to the dialog, the keyboard goes away and the list takes its room.
  const putKeyboardAway = () => {
    if (coarsePointer && document.activeElement === inputRef.current) dialogRef.current?.focus({ preventScroll: true });
  };

  const fire = (item) => {
    if (item.type === 'ask') { runAsk(); return; }
    if (item.type === 'go') { openStudy(item.subject, item.target); return; }
    pushRecent(item);
    if (item.type === 'library-doc') {
      // Same open logic as the shelf: PDFs navigate to the reader instantly
      // (the reader mints the link while its own chunk loads), everything
      // else opens as a plain URL in a new tab.
      const doc = item.payload;
      recordRecentDoc(doc);
      onClose();
      if (docOpenMode(doc).action === 'read') {
        handlersRef.current.onOpenLibraryDoc?.(readerPayload(doc));
        return;
      }
      // The tab opens inside this click, before the mint. A failed lookup
      // used to land on the shelf without a word (with a blocked tab, nothing
      // at all): now it says so, offers a retry, or the shelf with this
      // document searched, so the student ends with the file or its card.
      void openDocOrOffer(() => resolveDocUrl(doc), {
        title: displayDocTitle(doc?.title || ''),
        ask: (title) => confirmDialog({
          title: 'เปิดเอกสารไม่สำเร็จ',
          body: title ? `ยังเปิด "${title}" ไม่ได้ ลองอีกครั้ง หรือไปเปิดจากชั้นเอกสาร` : 'ยังเปิดเอกสารนี้ไม่ได้ ลองอีกครั้ง หรือไปเปิดจากชั้นเอกสาร',
          confirmLabel: 'ลองอีกครั้ง',
          cancelLabel: 'ไปที่ชั้นเอกสาร',
        }),
        toShelf: (title) => {
          try { if (title) sessionStorage.setItem('vmx-library-q', title); } catch { /* the shelf still opens */ }
          handlersRef.current.goView?.('library');
        },
      });
      return;
    }
    if (item.type === 'drug') {
      try { window.dispatchEvent(new Event('vmx-open-vetcalc')); } catch { /* no-op */ }
      onClose();
      return;
    }
    runItem(item, handlersRef.current);
    onClose();
  };

  // One request, read into an outcome (omni-ask.classifyAskResponse). 503
  // covers "no model key", "today's quota is spent" and "the limiter is
  // down"; printing the first for all of them told a student who merely hit
  // the cap that the feature does not exist, so they never came back to it.
  const askOnce = async (question) => {
    let res;
    try {
      res = await fetch('/api/wiki-explain', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(await authHeader()) },
        body: JSON.stringify({ question }),
      });
    } catch {
      return classifyAskResponse({ networkError: true });
    }
    const contentType = res.headers?.get?.('content-type') || '';
    // A body that will not parse was cut off on the way (a dropped
    // connection, a function stopped mid-reply): a failure worth the one
    // automatic retry, never an empty answer.
    let body = null;
    let unreadable = false;
    if (contentType.includes('application/json')) {
      try { body = await res.json(); } catch { unreadable = true; }
    }
    return classifyAskResponse({ status: res.status, contentType, body, unreadable });
  };

  const runAsk = async (spoken, { manual = false } = {}) => {
    const question = (typeof spoken === 'string' ? spoken : query).trim();
    if (question.length < 8 || ask?.phase === 'loading') return;
    const request = beginRequest('ask', question, typeof spoken === 'string');
    if (!request) return;
    // Any ask of this text counts as its one automatic ask: otherwise the
    // settled-question timer asked again after a typed ask had failed, and
    // with the retry below that became four requests for one question.
    lastAutoAsk.current = question;
    respond(request, { phase: 'loading', question });
    try {
      let outcome = await askOnce(question);
      if (!requestCurrent(request)) return;
      // A dropped connection or a server hiccup gets exactly one more try by
      // itself; after that the student decides. Never a loop.
      if (!manual && shouldAutoRetry(outcome)) {
        respond(request, { phase: 'loading', retrying: true, question });
        await new Promise((resolve) => setTimeout(resolve, AUTO_RETRY_DELAY_MS));
        if (!requestCurrent(request)) return;
        outcome = await askOnce(question);
        if (!requestCurrent(request)) return;
      }
      if (outcome.kind !== 'reply') { respond(request, { phase: 'error', ...outcome, question }); return; }
      const data = outcome.body || {};
      // Isomorphic guard: rebuild the allowed-citation map from THIS
      // build's own generated citation index and validate again. The index
      // carries exactly what validateAnswer consumes (topicId + verified per
      // sectionId, drift-gated against the corpus), so the guard costs ~40 KB
      // instead of the full corpus barrel — and it is TIGHTER than loading
      // topics: only sections the server says it supplied, intersected with
      // sections this build really has, can validate a citation.
      const [{ validateAnswer, ANSWER_SUPPORT_LABEL }, { CITATION_INDEX }] = await Promise.all([
        import('../lib/vetwiki/answer.js'),
        import('../lib/vetwiki/citation-index.generated.js'),
      ]);
      const allowed = new Map();
      for (const m of data.meta?.sections || []) {
        const id = String(m?.sectionId || '');
        const hit = CITATION_INDEX[id];
        if (!hit) continue; // server named a section this build does not have
        allowed.set(id, { sectionId: id, topicId: hit[0], verified: !!hit[1] });
      }
      const { claims } = validateAnswer(data.claims, allowed);
      // "Nothing on this" is an answer with somewhere to go, not an error.
      if (isEmptyAnswer(claims, data.meta)) {
        // null: the reply did not say (a cached or older answer), so the
        // palette may still offer the articles the question is near.
        const related = Array.isArray(data.meta?.related) ? relatedSections(data.meta) : null;
        respond(request, { phase: 'empty', question, unmatched: data.meta?.unmatched || [], related });
        return;
      }
      respond(request, { phase: 'done', claims, sections: data.meta?.sections || [], labels: ANSWER_SUPPORT_LABEL, question });
    } catch {
      respond(request, { phase: 'error', ...classifyAskResponse({ networkError: true }), question });
    }
  };


  const runAgent = async (spoken) => {
    const utterance = (typeof spoken === 'string' ? spoken : query).trim();
    if (utterance.length < 6 || agent?.phase === 'loading') return;
    const request = beginRequest('agent', utterance, typeof spoken === 'string');
    if (!request) return;
    respond(request, { phase: 'loading' });
    try {
      const res = await fetch('/api/agent-action', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(await authHeader()) },
        body: JSON.stringify({ utterance }),
      });
      if (!requestCurrent(request)) return;
      if (res.status === 503) {
        const why = await res.json().catch(() => null);
        respond(request, { phase: 'error', message: why?.reason === 'budget'
          ? 'วันนี้สั่งงานครบโควตาแล้ว พรุ่งนี้ใช้ได้อีก'
          : 'สั่งงานไม่ได้ตอนนี้ ลองอีกครั้ง' });
        return;
      }
      if (res.status === 429) { respond(request, { phase: 'error', message: 'สั่งบ่อยเกินไป ลองใหม่ในอีกสักครู่' }); return; }
      if (!(res.headers.get('content-type') || '').includes('application/json')) {
        respond(request, { phase: 'error', message: 'ผู้ช่วยสั่งงานใช้ได้เฉพาะบนเว็บจริง (vetmock.com)' }); return;
      }
      if (!res.ok) { respond(request, { phase: 'error', message: 'สั่งไม่สำเร็จ ลองใหม่อีกครั้ง' }); return; }
      const data = await res.json();
      if (!requestCurrent(request)) return;
      if (!data.action) { respond(request, { phase: 'refused', message: data.reason || 'ยังไม่มีสิ่งที่ตรงกับคำสั่งนี้ในแอป' }); return; }
      if (data.action.type === 'feature' && !visibleFeatureIdsRef.current.has(data.action.id)) {
        respond(request, { phase: 'refused', message: UNAVAILABLE_ACTION_MESSAGE }); return;
      }
      // Catalog membership and current visibility must both allow the plan.
      // The student still confirms before anything runs.
      respond(request, { phase: 'confirm', action: data.action, say: data.say });
    } catch {
      respond(request, { phase: 'error', message: 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง' });
    }
  };

  const executeAgent = (action) => {
    if (!requestCurrent(agent?.request)) return;
    const h = handlersRef.current;
    if (action.type === 'practice') { h.onPractice?.(action.invoke); onClose(); return; }
    if (action.type === 'library') {
      // Exact subject id, the same hand-off as a subject card, so the shelf
      // shows that one subject. The free-text key is only for an id-less
      // action: a name typed into the search also matches sibling subjects.
      try {
        if (action.subject) sessionStorage.setItem('vmx-library-subject', action.subject);
        else sessionStorage.setItem('vmx-library-q', action.subjectName || '');
      } catch { /* nicety */ }
      h.goView?.('library'); onClose(); return;
    }
    if (action.type === 'wiki') { h.onOpenWiki?.(action.subject, action.topic); onClose(); return; }
    if (action.type === 'feature') {
      if (!visibleFeatureIdsRef.current.has(action.id)) {
        respond(agent.request, { phase: 'refused', message: UNAVAILABLE_ACTION_MESSAGE });
        return;
      }
      const f = FEATURES.find((x) => x.id === action.id);
      if (f) runItem({ type: 'action', payload: f.invoke }, h);
      onClose();
    }
  };

  // A shelf of one course, the same way its own topic screen opens it.
  const openStudy = (subjectId, target) => {
    const h = handlersRef.current;
    if (target === 'practice') runItem({ type: 'subject', payload: subjectId }, h);
    else if (target === 'notes') { h.setSubject?.(subjectId); h.setTopic?.(null); h.goView?.('notes'); }
    else if (target === 'videos') h.goView?.('videos', { subject: subjectId });
    else if (target === 'wiki') h.onOpenWiki?.(subjectId, null);
    else if (target === 'library') {
      try { sessionStorage.setItem('vmx-library-subject', subjectId); } catch { /* the shelf still opens */ }
      h.goView?.('library');
    }
    onClose();
  };
  // The document shelf searched for one word the palette saw in it.
  const openLibrarySearch = (term) => {
    try { sessionStorage.setItem('vmx-library-q', term); } catch { /* the shelf still opens */ }
    handlersRef.current.goView?.('library');
    onClose();
  };

  const openLibraryShelf = (meta) => {
    try { sessionStorage.setItem('vmx-library-subject', meta.id || ''); } catch { /* nicety */ }
    handlersRef.current.goView?.('library');
    onClose();
  };
  // The same fresh start as a subject row: no leftover topic or scope.
  const practiceSubject = (subjectId) => {
    runItem({ type: 'subject', payload: subjectId }, handlersRef.current);
    onClose();
  };

  const handleKey = (e) => {
    // The search input owns Escape (data-vmx-owns-escape), so the dialog's capture-phase
    // handler no longer stops the key. Stop it here, or the same Escape reaches the
    // window listeners behind the palette (PDF search row, menus, term popup).
    if (e.nativeEvent?.isComposing || e.keyCode === 229) {
      // The input method keeps its own key behavior, but a cancelling Escape must not leak either.
      if (e.key === 'Escape') e.stopPropagation();
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(view.flat.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      runAsk();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      let item = view.flat[activeIdx];
      // Enter can arrive before the debounce; only the current query may navigate.
      if (query !== debouncedQuery) {
        const currentQuery = query.trim();
        const goNow = currentQuery ? goFor(detectStudyIntent(currentQuery, { selectedYear, selectedPhase })) : null;
        if (!currentQuery) item = currentRecents(items)[0] || items[0];
        else if (goNow) item = goNow;
        else if (looksLikeQuestion(currentQuery)) item = { type: 'ask' };
        else item = rankItems(items, currentQuery)[0]?.item;
      }
      if (item) fire(item);
    }
  };

  return (
    <PaletteDialog shell={shell} dialogRef={dialogRef} onClose={onClose}>
        <div className="vmx-omni-bar">
          <span className="vmx-omni-bar-icon" aria-hidden="true"><NavIcon name="search" size={20} /></span>
          <input
            className="vmx-omni-input"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              // Typing means the person moved on — clear a stale mic hint.
              setVoice((v) => (v === 'denied' || v === 'error' ? null : v));
            }}
            onKeyDown={handleKey}
            data-vmx-owns-escape="true"
            placeholder={placeholders[placeholderIdx % placeholders.length]}
            aria-label="ค้นหาใน VetMock"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={view.flat.length > 0}
            aria-controls={listboxId}
            aria-activedescendant={view.flat[activeIdx] ? optionId(activeIdx) : undefined}
            autoComplete="off"
            spellCheck="false"
          />
          {speechSupported && (
            <button
              type="button"
              onClick={toggleVoice}
              aria-label={voice === 'listening' ? 'หยุดฟังเสียง' : 'สั่งงานหรือถามด้วยเสียง'}
              aria-pressed={voice === 'listening'}
              title={voice === 'listening' ? 'หยุดฟังเสียง' : 'สั่งงานหรือถามด้วยเสียง'}
              className={voice === 'listening' ? 'vmx-omni-tool is-listening' : 'vmx-omni-tool'}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
                <line x1="12" y1="18" x2="12" y2="22" />
              </svg>
            </button>
          )}
          {/* A phone has no esc key, and the dialog fills the screen there: this is the way out. */}
          <button type="button" className="vmx-omni-tool" aria-label="ปิดการค้นหา" onClick={onClose}><NavIcon name="close" size={20} /></button>
        </div>

        {/* Voice status lives BELOW the row: inline it squeezed the input
            to 52px on a 375px phone whenever the denied hint showed. */}
        {voice && (
          <div aria-live="polite" className={voice === 'listening' ? 'vmx-omni-voice is-listening' : 'vmx-omni-voice'}>
            {voice === 'listening'
              ? 'ฟังอยู่… พูดได้เลย'
              : voice === 'denied'
                ? 'ไมค์ถูกปิดสิทธิ์ในเบราว์เซอร์ เปิดสิทธิ์ไมโครโฟนแล้วลองใหม่'
                : 'ฟังไม่สำเร็จ ลองใหม่อีกครั้ง'}
          </div>
        )}

        {/* Everything between the box and the foot scrolls as one. A list with a height of its own, under a
            card that had one too, ran past the end of the dialog, and its last rows could not be reached. */}
        <div ref={listRef} className="vmx-omni-body" onPointerDown={hold} onTouchMove={putKeyboardAway}>
        {/* "ข้อสอบ com5" in year 5: nothing on the card to open here, so it
            says where the questions are instead of leaving the search silent. */}
        {!go && study && (() => {
          const main = study.subjects[0];
          const { missing } = studyActions(main, study.want, libraryCountFor(main.meta.id));
          return missing ? <p className="vmx-omni-card vmx-omni-go-missing" role="status" style={{ margin: '10px 12px 4px', padding: '12px 14px' }}>{missing}</p> : null;
        })()}
        {/* "คลิป COM5": the course's shelf first, Enter opens it. */}
        {go && study && (
          <GoCard
            intent={study}
            active={activeIdx === 0}
            flatIdx={0}
            optionId={optionId(0)}
            onHover={() => setActiveIdx(0)}
            onOpen={onSettled(openStudy)}
            selectedYear={selectedYear}
            libraryCountFor={libraryCountFor}
          />
        )}

        {/* Ask-the-corpus. Question-shaped queries put this row in the
            keyboard order (plain Enter asks when no study card leads); other
            queries keep it as a tap/click affordance so Enter still opens the
            top result. A query that names a course and a shelf is a request to
            go there, so it gets no ask row unless it is phrased as a question. */}
        {hasQuery && debouncedQuery.trim().length >= 8 && !(go && !view.askInFlow) && (
          <button
            type="button"
            onClick={runAsk}
            id={view.askInFlow ? optionId(view.askIdx) : undefined}
            data-flat-idx={view.askInFlow ? view.askIdx : undefined}
            onMouseEnter={view.askInFlow ? () => setActiveIdx(view.askIdx) : undefined}
            className={view.askInFlow && activeIdx === view.askIdx ? 'vmx-omni-ask is-active' : 'vmx-omni-ask'}
          >
            <span className="vmx-omni-icon" aria-hidden="true"><NavIcon name="said" size={20} /></span>
            <span className="vmx-omni-text">
              <span className="vmx-omni-title">ถามคลังความรู้</span>
              <span className="vmx-omni-hint" translate="no">{debouncedQuery.trim()}</span>
            </span>
            {!coarsePointer && <kbd className="vmx-omni-kbd">{view.askInFlow && activeIdx === view.askIdx ? '↵' : 'ctrl ↵'}</kbd>}
          </button>
        )}
        <ErrorBoundary fallback={null}>
          <AskAnswerCard
            ask={ask}
            onOpenWiki={handlersRef.current.onOpenWiki}
            onClose={onClose}
            fallback={{
              onRetry: () => runAsk(undefined, { manual: true }),
              nearby: askNearby,
              library: askLibrary,
              onOpenLibrary: openLibrarySearch,
              hasResults: view.flat.some((it) => it.type !== 'ask' && it.type !== 'go'),
            }}
          />
        </ErrorBoundary>

        {/* Agentic action — the model picks from a validated catalog, the
            student confirms, the palette's own dispatch executes. */}
        {hasQuery && looksLikeAction(debouncedQuery.trim()) && !intents.length && (
          <button
            type="button"
            onClick={runAgent}
            className="vmx-omni-ask"
          >
            <span className="vmx-omni-icon" aria-hidden="true"><NavIcon name="lightning" size={20} /></span>
            <span className="vmx-omni-text">
              <span className="vmx-omni-title">สั่งให้จัดการ</span>
              <span className="vmx-omni-hint" translate="no">{debouncedQuery.trim()}</span>
            </span>
          </button>
        )}
        {agent?.phase === 'loading' && (
          <div className="vmx-omni-card" style={{ margin: '10px 12px 4px', padding: '12px 16px', display: 'flex', gap: 10, alignItems: 'center' }} aria-live="polite">
            <span className="vmx-omni-card-icon" aria-hidden="true"><NavIcon name="lightning" size={18} /></span>
            <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>กำลังอ่านคำสั่งและเทียบกับสิ่งที่แอปทำได้จริง…</span>
          </div>
        )}
        {(agent?.phase === 'refused' || agent?.phase === 'error') && (
          <div className="vmx-omni-card" style={{ margin: '10px 12px 4px', padding: '12px 16px' }}>
            <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>{agent.message}</span>
          </div>
        )}
        {agent?.phase === 'confirm' && (
          <div className="vmx-omni-card" style={{ margin: '10px 12px 4px', padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              <span className="vmx-omni-card-icon" aria-hidden="true"><NavIcon name="lightning" size={18} /></span>
              <span style={{ fontSize: 14, lineHeight: 1.6 }}>{agent.say}</span>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button type="button" onClick={() => executeAgent(agent.action)}
                style={{ font: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer', border: '1px solid var(--clr-border)', background: 'var(--clr-sage)', color: 'var(--clr-ink)', borderRadius: 8, padding: '7px 14px', ...(coarsePointer ? { minHeight: 44, fontSize: 14 } : null) }}>
                ทำเลย
              </button>
              <button type="button" onClick={() => setAgent(null)}
                style={{ font: 'inherit', fontSize: 14, cursor: 'pointer', border: '1px solid var(--clr-border)', background: 'var(--clr-surface-2)', color: 'var(--clr-ink)', borderRadius: 8, padding: '7px 14px', ...(coarsePointer ? { minHeight: 44, fontSize: 14 } : null) }}>
                ยกเลิก
              </button>
            </div>
          </div>
        )}

        {/* Answer cards — intent hits computed from real data */}
        {intents.map((intent) => (
          intent.kind === 'dose'
            ? <DoseCard key="dose" intent={intent} onOpenCalc={() => { try { window.dispatchEvent(new Event('vmx-open-vetcalc')); } catch { /* no-op */ } onClose(); }} />
            : intent.kind === 'course'
              ? <CourseCard key="course" intent={intent} onOpenLibraryShelf={onSettled(openLibraryShelf)} onPracticeSubject={onSettled(practiceSubject)} />
              : null
        ))}

        {/* A source that did not load is named, with or without a query: results with nothing from the
            shelf must not read as "the shelf has none". */}
        {missingSources.length > 0 && (
          <div className="vmx-omni-missing" role="status">
            {missingSources.map((label) => <span key={label}>{`${label}โหลดไม่สำเร็จ ผลค้นหาส่วนนี้จึงยังไม่ขึ้น`}</span>)}
            <button type="button" className="vmx-omni-next-btn" onClick={() => setSourceTry((n) => n + 1)}>โหลดอีกครั้ง</button>
          </div>
        )}

        {/* Results — grouped, streamed, keyboard-navigable across groups */}
        <div className="vmx-omni-results" aria-busy={query !== debouncedQuery || undefined}>
          {view.flat.filter((it) => it.type !== 'ask').length === 0 && !sourcesLoading && intents.length === 0 && !ask && (
            <div className="vmx-omni-empty">
              <Mochi state="curious" size={48} slot="search-empty" className="vmx-empty-mochi" />
              {debouncedQuery.trim().length >= 8
                ? <>ไม่พบรายการที่ตรง ลองถามคลังความรู้ด้านบนได้เลย</>
                : <>ไม่พบที่ตรงกับ "{query}"</>}
              <p className="vmx-omni-empty-hint">ลองพิมพ์ชื่อวิชา ชื่อโรค หรือรหัสวิชา</p>
              {emptyNearby.length > 0 && (
                <div className="vmx-omni-related vmx-omni-empty-related">
                  <div className="vmx-omni-related-label">{ASK_COPY.related}</div>
                  {emptyNearby.map((t) => (
                    <button
                      key={`${t.subject}/${t.topic}`}
                      type="button"
                      className="vmx-omni-related-link"
                      onClick={onSettled(() => { handlersRef.current.onOpenWiki?.(t.subject, t.topic); onClose(); })}
                    >
                      <Way size={16} /> {t.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* Only rows, grouped under their headings, live in the listbox; the
              empty state and the loading skeleton sit outside it. */}
          <div id={listboxId} role="listbox" aria-label="ผลการค้นหา">
          {view.sections.map((section) => (
            <div key={section.type} role="group" aria-labelledby={`${listboxId}-group-${section.type}`}>
              <div id={`${listboxId}-group-${section.type}`} className="vmx-omni-heading">
                {GROUP_META[section.type]?.label || section.type}
                <span className="vmx-omni-count">{section.total.toLocaleString()}</span>
              </div>
              {section.items.map((item, iInGroup) => {
                const flatIdx = section.startIdx + iInGroup;
                const active = flatIdx === activeIdx;
                return (
                  <button
                    key={`${item.type}-${item.label}-${flatIdx}`}
                    type="button"
                    id={optionId(flatIdx)}
                    role="option"
                    aria-selected={active}
                    data-flat-idx={flatIdx}
                    data-type={item.type}
                    className={active ? 'vmx-omni-row is-active' : 'vmx-omni-row'}
                    onClick={onSettled(() => fire(item), item)}
                    onMouseEnter={() => setActiveIdx(flatIdx)}
                  >
                    {/* A course is known by its picture before its name is read. */}
                    {item.type === 'subject' ? <OptionalFeature label="รูปประจำวิชา" pending={<BookMark />} failed={() => <BookMark />}><CourseMark subjectId={item.payload} size={36} /></OptionalFeature>
                      : <span className="vmx-omni-icon" aria-hidden="true"><NavIcon name={rowIcon(item)} size={20} /></span>}
                    <span className="vmx-omni-text">
                      <span className="vmx-omni-title"><HighlightedLabel label={item.label} query={debouncedQuery} /></span>
                      {/* A course's English name under its Thai one, not under itself. */}
                      {item.hint && item.hint !== uiText(item.label) && <span className="vmx-omni-hint">{item.hint}</span>}
                    </span>
                    {active && !coarsePointer && <kbd className="vmx-omni-kbd" aria-hidden="true">↵</kbd>}
                  </button>
                );
              })}
              {section.shown < section.total && (
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => setExpandedGroups((prev) => new Map(prev).set(section.type, (prev.get(section.type) || 0) + GROUP_CAP_EXPANDED))}
                  className="vmx-omni-more"
                >
                  แสดงเพิ่ม ({(section.total - section.shown).toLocaleString()} รายการ)
                </button>
              )}
            </div>
          ))}
          </div>
          {sourcesLoading && (
            <div className="vmx-omni-loading" role="status" aria-label="กำลังโหลดแหล่งข้อมูล">
              {[0, 1, 2].map((i) => (
                <div key={i} className="vmx-omni-loading-row">
                  <span className="vmx-skeleton" />
                  <span className="vmx-skeleton" />
                </div>
              ))}
            </div>
          )}
        </div>

        </div>

        <div className="vmx-omni-foot">
          <span>
            {/* The same total the section headings print, plus answer cards (a drug dose). */}
            {hasQuery
              ? `${(view.sections.reduce((n, sec) => n + (sec.total || 0), 0) + intents.length).toLocaleString()} ผลลัพธ์`
              : `ค้นได้ ${items.length.toLocaleString()} รายการ`}
          </span>
          {/* Keyboard hints only where there is a keyboard. */}
          {!coarsePointer && <span className="vmx-omni-keys"><span>↑↓ เลื่อน</span><span>↵ เลือก</span><span>ctrl ↵ ถามคลังความรู้</span><span>esc ปิด</span></span>}
        </div>
    </PaletteDialog>
  );
}

// Inside the one search dialog (PaletteShell) the palette draws only its contents;
// without one (a test mounting it alone) it draws the dialog itself.
function PaletteDialog({ shell, dialogRef, onClose, children }) {
  if (shell) return children;
  return (
    <OverPage>
    <div
      className="vmx-modal-overlay vmx-omni-overlay"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="vmx-modal vmx-omni"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        data-vmx-modal="true"
        aria-label="ค้นหาอัจฉริยะ"
      >
        {children}
      </div>
    </div>
    </OverPage>
  );
}
