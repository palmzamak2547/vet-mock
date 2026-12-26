import Mochi from '../components/Mochi.jsx';
import { topicLecturerLabel } from '../lib/lecturer-name.js';
import LecturerNames from '../components/LecturerNames.jsx';
import ReadingEffects from '../components/ReadingEffects.jsx';
import { MotionEnter } from '../components/MotionFeedback.jsx';
import MotionLoader from '../components/MotionLoader.jsx';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  NOTE_SUBJECT_IDS,
  clearNotesSubjectCache,
  getCachedNotesSubject,
  loadNotesSubject,
  preloadNotesSubject,
} from '../data/note-corpus.js';
import { SUBJECTS, YEARS, yearForSubject } from '../data/curriculum.js';
import { RichText } from '../lib/richtext.jsx';
import { hasTopic } from '../lib/vetwiki/registry.js';
import { correctionsFor } from '../lib/vetwiki/corrections.js';
import { sectionId } from '../lib/vetwiki/schema.js';
import SlideFigures from '../components/SlideFigures.jsx';
import ConflictNote from '../components/ConflictNote.jsx';
import FeatureTip from '../components/FeatureTip.jsx';
import { FEATURE_FLAGS } from '../lib/feature-registry.js';
import BackBar from '../components/BackBar.jsx';
import ImageAnnotator from '../components/ImageAnnotator.jsx';
import TemplateLibrary from '../components/TemplateLibrary.jsx';
import { saveNoteRetryTarget } from '../lib/note-retry.js';
import { recordQuestEvent, todayKey } from '../lib/quests.js';
import NavIcon, { Way } from '../components/NavIcon.jsx';
import NoteList from '../components/NoteList.jsx';
import { withoutSign } from '../lib/note-shape.js';
import { motionIsReduced } from '../lib/motion-preferences.js';
// A file name a registered document claims is shown as that document's title
// (the same line the VetWiki article shows).
import { noteSourceLine } from '../lib/note-source-line.js';
import ScrollFrame from '../components/ScrollFrame.jsx';
import { searchKey, searchTerms, matchesAll } from '../lib/search-key.js';
import { leaveFor } from '../lib/case-entry.js';

// One topic can only count once a day towards the reading quests, so
// re-opening the same page cannot tick the counter three times. The day is
// the quest's own local day: a UTC day turned over at 07:00 in Bangkok, so a
// re-read after midnight earned nothing and 06:59/07:01 counted twice.
const READ_LOG_LS = 'vmx-notes-read-day';
const DWELL_MS = 10_000;

function markTopicReadOnce(subject, topic) {
  const key = `${subject}:${topic}`;
  const day = todayKey();
  try {
    const raw = localStorage.getItem(READ_LOG_LS);
    const saved = raw ? JSON.parse(raw) : null;
    const log = saved && saved.day === day ? saved : { day, topics: [] };
    if (log.topics.includes(key)) return false;
    log.topics.push(key);
    localStorage.setItem(READ_LOG_LS, JSON.stringify(log));
    return true;
  } catch {
    // Storage disabled: crediting the read is better than never crediting it.
    return true;
  }
}

// ============================================================
// NotesView — ทวนเนื้อหา (study notes per topic)
// ============================================================
//
// Props:
//   subject: string (com3 | com5)
//   initialTopic: string | null    — open this topic by default
//   initialSection: string | null  — and stand at this section of it, by its id (lib/vetwiki/schema.js)
//   setSubject: function (optional, for in-view subject switching)
//   goBack, goHome
// ============================================================

const EMPTY_NOTES = Object.freeze({});
const EMPTY_SECTIONS = Object.freeze([]);
// correctionsFor returns a fresh [] for a section without corrections, which
// would defeat SectionBlock's memo on every keystroke in the search box.
const NO_CONFLICTS = Object.freeze([]);

// Walk a section's structured body and collect all searchable text
// into a single lower-cased string. Done once per (topic, section)
// pair via a WeakMap cache, so the filter never re-stringifies the
// 5-20KB section tree on every keystroke.
//
// Previous implementation did `JSON.stringify(sec).toLowerCase()` per
// section per keystroke — for a 50-section topic that's ~500KB of
// string ops on every typed letter.
const _sectionHaystackCache = new WeakMap();
function getSectionHaystack(sec) {
  if (!sec || typeof sec !== 'object') return '';
  const cached = _sectionHaystackCache.get(sec);
  if (cached !== undefined) return cached;
  const buf = [];
  const walk = (v) => {
    if (v == null) return;
    if (typeof v === 'string') { buf.push(v); return; }
    if (typeof v === 'number' || typeof v === 'boolean') { buf.push(String(v)); return; }
    if (Array.isArray(v)) { for (const it of v) walk(it); return; }
    if (typeof v === 'object') {
      for (const k in v) walk(v[k]);
    }
  };
  walk(sec);
  const out = searchKey(buf.join(' '));
  _sectionHaystackCache.set(sec, out);
  return out;
}

export default function NotesView({ subject: subjectProp = 'com5', initialTopic = null, initialSection = null, onSection, setSubject: setSubjectProp, goBack, backLabel = 'เลือกหัวข้ออื่น', goHome, onOpenWiki }) {
  const [activeSubject, setActiveSubjectLocal] = useState(subjectProp);
  const subject = activeSubject;
  const [notesState, setNotesState] = useState({ subject: null, status: 'loading', notes: EMPTY_NOTES, error: null });
  const [loadVersion, setLoadVersion] = useState(0);

  useEffect(() => {
    setActiveSubjectLocal(subjectProp);
  }, [subjectProp]);

  useEffect(() => {
    let current = true;
    const cached = getCachedNotesSubject(subject);
    if (cached) {
      setNotesState({ subject, status: 'ready', notes: cached, error: null });
      return () => { current = false; };
    }
    setNotesState({ subject, status: 'loading', notes: EMPTY_NOTES, error: null });
    loadNotesSubject(subject)
      .then((loaded) => {
        if (current) setNotesState({ subject, status: 'ready', notes: loaded, error: null });
      })
      .catch((error) => {
        if (current) setNotesState({ subject, status: 'error', notes: EMPTY_NOTES, error });
      });
    return () => { current = false; };
  }, [subject, loadVersion]);

  const notesReady = notesState.subject === subject && notesState.status === 'ready';
  const notes = notesReady ? notesState.notes : EMPTY_NOTES;
  // Memoised — only re-derives when subject changes. The previous
  // version recomputed topicIds + subjectMeta on every render
  // (including every keystroke in the search box).
  const { subjectMeta, topicIds } = useMemo(() => {
    const sm = SUBJECTS.find((s) => s.id === subject);
    const ids = (sm?.topics || []).map((t) => t.id).filter((id) => notes[id]);
    Object.keys(notes).forEach((id) => { if (!ids.includes(id)) ids.push(id); });
    return { subjectMeta: sm, topicIds: ids };
  }, [notes, subject]);
  const [activeTopic, setActiveTopic] = useState(initialTopic || null);
  const [search, setSearch] = useState('');
  // Debounced version drives the filter — 80ms below input-echo threshold
  // but plenty to coalesce a burst of fast typing.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    if (search === debouncedSearch) return;
    const t = setTimeout(() => setDebouncedSearch(search), 80);
    return () => clearTimeout(t);
  }, [search, debouncedSearch]);

  // ✅ Derive a guaranteed-valid topic for the current subject. Using the
  //    activeTopic state directly leaves a render cycle with the previous
  //    subject's id (→ blank page) when the user switches subjects.
  const validTopic = topicIds.includes(activeTopic) ? activeTopic : topicIds[0];

  useEffect(() => {
    if (window.history.state?.vmxView !== 'notes') return;
    try {
      window.history.replaceState({ ...window.history.state, vmxNotesSubject: subject,
        vmxNotesTopic: (notesReady ? validTopic : activeTopic) || null }, '');
    } catch {}
  }, [notesReady, subject, validTopic, activeTopic]);

  const switchSubject = (next) => {
    const cached = getCachedNotesSubject(next);
    if (cached) setNotesState({ subject: next, status: 'ready', notes: cached, error: null });
    setActiveSubjectLocal(next);
    setActiveTopic(null);
    if (setSubjectProp) setSubjectProp(next);
  };

  const availableSubjects = NOTE_SUBJECT_IDS;

  // Every subject that has notes used to sit in one flat row of chips, so a
  // second-year reading histology saw Year 5 clinical subjects as immediate
  // neighbours. Year is the shelf; term is the shelf within it. The year being
  // read comes first so the switcher opens on the reader's own year.
  const subjectShelves = useMemo(() => {
    const here = yearForSubject(subject);
    const byYear = new Map();
    for (const sid of availableSubjects) {
      const y = yearForSubject(sid) ?? 0;
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y).push(sid);
    }
    const order = [...byYear.keys()].sort((a, b) => {
      if (a === here) return -1;
      if (b === here) return 1;
      return a - b;
    });
    return order.map((y) => {
      const label = YEARS.find((x) => x.id === y)?.label || 'ไม่ระบุชั้นปี';
      const items = byYear.get(y).slice().sort((a, b) => {
        const sa = SUBJECTS.find((s) => s.id === a)?.semester ?? 9;
        const sb = SUBJECTS.find((s) => s.id === b)?.semester ?? 9;
        return sa - sb;
      });
      return { year: y, label, items };
    });
  }, [availableSubjects.join('|'), subject]);

  const topic = notes[validTopic];
  const mainRef = useRef(null);
  const sectionRefs = useRef({});
  const topicHeadRef = useRef(null);
  // A topic chosen from far down the page (the end-of-topic pager, or the
  // picker after reading) should open at its first line, not leave the
  // student mid-way through the next topic's sections.
  const scrollToTopicRef = useRef(false);
  const openTopic = (id) => {
    scrollToTopicRef.current = true;
    setActiveTopic(id);
  };
  // A long topic gets a way back up to its header (the pickers, the search
  // and the tools live there): a small pill once the header has scrolled
  // away above. An observer decides, never a scroll listener.
  // It stands aside near the end of the topic, where the previous and next
  // buttons sit under it: the end marker counts as reached 200px early.
  const [headAway, setHeadAway] = useState(false);
  const [endNear, setEndNear] = useState(false);
  const endRef = useRef(null);
  useEffect(() => {
    const el = topicHeadRef.current;
    const end = endRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => {
      setHeadAway(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    io.observe(el);
    // The marker sits right after the last section, so the pill is gone before
    // the last line reaches it, and stays gone over the pager below.
    const endIo = end ? new IntersectionObserver(([entry]) => setEndNear(entry.isIntersecting || entry.boundingClientRect.top < 0), { rootMargin: '0px 0px 200px 0px' }) : null;
    if (end) endIo.observe(end);
    return () => { io.disconnect(); endIo?.disconnect(); };
  }, [notesState.status, subject, validTopic]);
  const backToTopicHead = () => {
    const el = topicHeadRef.current;
    if (!el) return;
    setEndNear(false);
    el.scrollIntoView({ block: 'start', behavior: motionIsReduced() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  };
  const topicIndex = topicIds.indexOf(validTopic);
  const prevTopicId = topicIndex > 0 ? topicIds[topicIndex - 1] : null;
  const nextTopicId = topicIndex >= 0 && topicIndex < topicIds.length - 1 ? topicIds[topicIndex + 1] : null;

  // Template picker → ImageAnnotator (in 'template' mode) bridge.
  // showTemplateLibrary controls the picker modal; activeTemplate (set
  // from the picker's onPick) opens the annotator with that SVG as the
  // canvas background. Closing either resets that piece of state only,
  // so the user can open the picker again without re-entering Notes.
  const [showTemplateLibrary, setShowTemplateLibrary] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState(null);

  // Reset scroll + search when topic changes
  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
    setSearch('');
    // The end observer reports only when its marker starts or stops touching the
    // screen. A jump from below the marker to above it never does, so the
    // "near the end" reading is cleared here and the observer sets it again.
    setEndNear(false);
    if (scrollToTopicRef.current) {
      scrollToTopicRef.current = false;
      const head = topicHeadRef.current;
      if (head && head.getBoundingClientRect().top < 0) head.scrollIntoView({ block: 'start' });
    }
  }, [validTopic, subject]);

  // The section a picture of the tissue library asked for, once its topic is drawn. The app keeps it on screen while
  // the figures above it arrive, and forgets it, so the next visit to the notes starts at the top again.
  const wantedSection = useRef(initialSection);
  useEffect(() => {
    if (!notesReady || !wantedSection.current) return;
    const id = wantedSection.current;
    wantedSection.current = null;
    onSection?.([...document.querySelectorAll('.vmx-notes-section')].find((el) => el.dataset.section === id));
  }, [notesReady]);

  // Credit the reading quests. The quest templates and their matcher existed,
  // but nothing in the app ever emitted 'notes-read', so "อ่าน 3 หัวข้อ" had a
  // target that could not be reached however much the student read.
  //
  // The dwell timer is the point: clicking down a topic list is not reading,
  // so the topic has to stay open. Dedup is per topic per day, in storage, so
  // reloading the page cannot farm it.
  useEffect(() => {
    if (!validTopic || notesState.status !== 'ready') return undefined;
    const t = setTimeout(() => {
      if (markTopicReadOnce(subject, validTopic)) {
        recordQuestEvent('notes-read', { subject, topic: validTopic });
      }
    }, DWELL_MS);
    return () => clearTimeout(t);
  }, [validTopic, subject, notesState.status]);

  const topicSections = topic?.sections || EMPTY_SECTIONS;
  // Filter sections by search. Each section's haystack is cached in
  // a module-scope WeakMap (see getSectionHaystack) so a 50-section
  // topic doesn't re-stringify ~500KB of JSON on every keystroke.
  // Every word typed must be in the section, in any order, as in the search box.
  const filteredSections = useMemo(() => {
    const terms = searchTerms(debouncedSearch);
    if (!terms.length) return topicSections;
    return topicSections.filter((sec) => matchesAll(getSectionHaystack(sec), terms));
  }, [topicSections, debouncedSearch]);
  // A section's own number in its topic, whatever the search leaves on screen.
  const sectionNumber = useMemo(() => new Map(topicSections.map((sec, i) => [sec, i + 1])), [topicSections]);

  const retryLoad = () => {
    clearNotesSubjectCache(subject);
    // Native ESM remembers a failed import for the life of the document. Once
    // connectivity is back, a reload is the only reliable retry; preserve the
    // exact Notes destination so that reload returns here instead of Home.
    if (navigator.onLine !== false) {
      saveNoteRetryTarget(subject, activeTopic);
      leaveFor(() => window.location.reload());
      return;
    }
    setLoadVersion((v) => v + 1);
  };

  if (notesState.subject !== subject || notesState.status === 'loading') {
    return (
      <>
        <BackBar onBack={goBack || goHome} label={goBack ? backLabel : 'หน้าแรก'} />
        <div className="vmx-hero"><h1>กำลังเปิด<em>โน้ต</em></h1></div>
        <div className="vmx-config-panel" role="status" aria-live="polite">
          <Mochi state="loading" size={36} animate slot="loading" className="vmx-status-mochi" /><MotionLoader label="กำลังโหลดสรุปบทเรียน" />
          กำลังโหลดเฉพาะวิชา {subjectMeta?.name || subject}…
        </div>
      </>
    );
  }

  if (notesState.status === 'error') {
    return (
      <>
        <BackBar onBack={goBack || goHome} label={goBack ? backLabel : 'หน้าแรก'} />
        <div className="vmx-hero"><h1>เปิดโน้ต<em>ไม่สำเร็จ</em></h1></div>
        <div className="vmx-empty" role="alert">
          <Mochi state="encourage" size={52} slot="error" className="vmx-empty-mochi" />
          การเชื่อมต่อสะดุดขณะโหลดวิชา {subjectMeta?.name || subject} ข้อมูลเดิมยังอยู่ครบ
        </div>
        <div className="vmx-btn-row">
          <button className="vmx-btn vmx-btn-ghost" onClick={goBack || goHome}>{backLabel === 'เลือกหัวข้ออื่น' ? 'กลับไปเลือกหัวข้อ' : `กลับ${backLabel}`}</button>
          <button className="vmx-btn vmx-btn-primary" onClick={retryLoad}>ลองอีกครั้ง</button>
        </div>
      </>
    );
  }

  if (!topic) {
    return (
      <>
        <BackBar onBack={goBack || goHome} label={goBack ? backLabel : 'หน้าแรก'} />
        <div className="vmx-hero"><h1>ทวน<em>เนื้อหา</em></h1></div>
        <div className="vmx-empty"><Mochi state="curious" size={52} slot="empty" className="vmx-empty-mochi" />ยังไม่มีโน้ตสำหรับวิชานี้</div>
        <div className="vmx-btn-row">
          <button className="vmx-btn vmx-btn-ghost" onClick={goHome}><Way to="back" /> หน้าแรก</button>
        </div>
      </>
    );
  }

  return (
    <>
      <BackBar onBack={goBack || goHome} label={goBack ? backLabel : 'หน้าแรก'} subtitle={subjectMeta?.name || ''} />
      <div className="vmx-hero">
        <h1>ทวน<em>เนื้อหา</em></h1>
        <p>
          {subjectMeta?.name} — เนื้อหาจากสไลด์เลกเชอร์ปี 2569 และสรุปรุ่นพี่ โดยระบุแหล่งที่มาในแต่ละส่วน
        </p>
      </div>

      <FeatureTip id="notes" />

      <div className="vmx-notes-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 280px) minmax(0, 1fr)', gap: 16, alignItems: 'flex-start' }}>
        {/* Topic sidebar. Up to 880px wide the picker at the top of the
            content column takes its place (CSS hides this one): stacked whole,
            it put a nested scroll box of subject pills between the student and
            the topic they had just chosen. */}
        <div className="vmx-notes-sidebar">
          {/* Subject switcher */}
          {availableSubjects.length > 1 && (
            <>
              {subjectShelves.map((shelf) => (
              <div key={shelf.year}>
              <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)', marginBottom: 4 }}>
                {shelf.label}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                {shelf.items.map((sid) => {
                  const meta = SUBJECTS.find((s) => s.id === sid);
                  const active = sid === subject;
                  return (
                    <button
                      key={sid}
                      type="button"
                      // The app's chip, the same control as every other filter
                      // row: the old all:unset pill plus the 44px rescue class
                      // grew into a tall oval around 12px text.
                      className={`vmx-chip ${active ? 'active' : ''}`}
                      aria-pressed={active}
                      onClick={() => switchSubject(sid)}
                      onPointerEnter={() => preloadNotesSubject(sid)}
                      onFocus={() => preloadNotesSubject(sid)}
                    >
                      {meta?.name}
                    </button>
                  );
                })}
              </div>
              </div>
              ))}
            </>
          )}
          <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)', marginBottom: 6 }}>
            หัวข้อ
          </div>
          {topicIds.map((id) => {
            const t = notes[id];
            const active = id === validTopic;
            return (
              <button
                key={id}
                onClick={() => openTopic(id)}
                aria-current={active ? 'true' : undefined}
                style={{
                  all: 'unset',
                  display: 'block',
                  cursor: 'pointer',
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: active ? 'var(--clr-rose-soft)' : 'var(--clr-surface)',
                  border: `1px solid ${active ? 'var(--clr-rose)' : 'var(--clr-border)'}`,
                  transition: 'all 0.12s',
                }}
              >
                <div style={{ fontSize: 14, fontWeight: active ? 600 : 500, lineHeight: 1.3 }}>
                  {t.title}
                </div>
                {/* Some decks never name their lecturer, and a bare "by Aj."
                    reads as a rendering failure rather than a missing field. */}
                {/* "TBD" is a placeholder in the data, not a person: no line at all. */}
                {topicLecturerLabel(activeSubject, t.lecturer) && (
                  <div style={{ fontSize: 14, color: active ? 'var(--clr-ink)' : 'var(--clr-ink-soft)', fontStyle: 'italic', marginTop: 4 }}>
                    ผู้สอน: <LecturerNames name={topicLecturerLabel(activeSubject, t.lecturer).name} />
                  </div>
                )}
                <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: active ? 'var(--clr-ink)' : 'var(--clr-ink-soft)', marginTop: 4 }}>
                  {t.sections.length} ส่วน
                </div>
              </button>
            );
          })}
          <div className="vmx-btn-row" style={{ marginTop: 12, flexDirection: 'column' }}>
            {goBack && <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={goBack} style={{ justifyContent: 'center' }}><Way to="back" /> กลับ</button>}
            <button className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={goHome} style={{ justifyContent: 'center' }}>หน้าแรก</button>
          </div>
        </div>

        {/* Main content */}
        <div ref={mainRef}>
          {/* Phone and narrow tablet: the platform's own pickers instead of the
              sidebar, one row each, so the topic starts on the first screen. */}
          <div className="vmx-notes-picker">
            {availableSubjects.length > 1 && (
              <label className="vmx-notes-picker-field">
                <span>วิชา</span>
                <select value={subject} onChange={(e) => switchSubject(e.target.value)}>
                  {subjectShelves.map((shelf) => (
                    <optgroup key={shelf.year} label={shelf.label}>
                      {shelf.items.map((sid) => (
                        <option key={sid} value={sid}>{SUBJECTS.find((s) => s.id === sid)?.name || sid}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}
            <label className="vmx-notes-picker-field">
              <span>หัวข้อ</span>
              <select value={validTopic} onChange={(e) => openTopic(e.target.value)}>
                {topicIds.map((id, i) => <option key={id} value={id}>{`${i + 1}. ${notes[id].title}`}</option>)}
              </select>
            </label>
          </div>
          <div ref={topicHeadRef} tabIndex={-1} className="vmx-notes-topic-head" style={{ marginBottom: 16, padding: 16, borderRadius: 12, background: 'var(--clr-surface)', border: '1px solid var(--clr-border)', boxShadow: 'var(--shadow-sm)' }}>
            <div className="vmx-notes-topic-kicker">
              {topicLecturerLabel(activeSubject, topic.lecturer) ? `หัวข้อ ${topicIndex + 1} จาก ${topicIds.length}, ผู้สอน ${topicLecturerLabel(activeSubject, topic.lecturer).name}` : `หัวข้อ ${topicIndex + 1} จาก ${topicIds.length}`}
            </div>
            <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--vmx-display)', fontSize: 22, fontWeight: 600 }}>
              {topic.title}
            </h2>
            {topic.summary && (
              <div style={{
                fontSize: 14,
                color: 'var(--clr-ink)',
                lineHeight: 1.6,
                marginBottom: 12,
                padding: '10px 14px',
                borderRadius: 8,
                background: 'var(--clr-surface-2)',
                border: '1px solid var(--clr-border)',
              }}>
                <span style={{ fontWeight: 700, color: 'var(--clr-gold-text)', marginRight: 6 }}>สรุปสั้น:</span>
                {topic.summary}
              </div>
            )}
            {/* Cross-link to the governed VetWiki version — only for topics
                that actually have one, and only while the feature is on. */}
            {FEATURE_FLAGS.VETWIKI_ENABLED !== false && onOpenWiki && hasTopic(subject, validTopic) && (
              <button
                type="button"
                className="vmx-chip"
                onClick={() => onOpenWiki(subject, validTopic)}
                title="ดูหัวข้อนี้แบบบอกที่มาได้ทุกส่วน"
                style={{ marginBottom: 10, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <NavIcon name="wiki" size={14} />
                <span>ดูฉบับตรวจสอบได้ใน VetWiki</span>
              </button>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <button
                type="button"
                onClick={() => setShowTemplateLibrary(true)}
                className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                title="เปิดแบบฝึกวาดโครงกระดูก ECG ทันตกรรม และผลตรวจ"
              >
                <NavIcon name="pen" size={14} />
                <span>วาดบนแบบฝึก</span>
              </button>
              {/* With the topic, on every screen: it used to live only at the
                  foot of the sidebar, which a phone never shows. The browser's
                  print sheet is also where "save as PDF" lives. */}
              <button
                type="button"
                onClick={() => window.print()}
                className="vmx-btn vmx-btn-ghost vmx-btn-sm"
                style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                title="พิมพ์ หรือเลือกบันทึกเป็น PDF จากหน้าพิมพ์ของเบราว์เซอร์"
              >
                <NavIcon name="files" size={14} />
                <span>พิมพ์</span>
              </button>
            </div>
            <input
              type="search"
              className="vmx-notes-search"
              placeholder="ค้นหาในหัวข้อนี้"
              aria-label="ค้นหาในหัวข้อนี้"
              enterKeyHint="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              // No fontSize here: the inline 13px beat styles.css's max(16px, 1em)
        // floor, and iOS zooms the page whenever a focused input is under 16px.
        style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid var(--clr-border)', background: 'var(--clr-bg)', color: 'var(--clr-ink)', fontFamily: 'inherit' }}
            />
          </div>

          {filteredSections.length === 0 && (
            <div className="vmx-empty">
              <Mochi state="curious" size={48} slot="search-empty" className="vmx-empty-mochi" />ไม่พบเนื้อหาที่ตรงกับ “{search}”
              <div style={{ marginTop: 10 }}>
                <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => { setSearch(''); setDebouncedSearch(''); }}>ล้างคำค้น</button>
              </div>
            </div>
          )}

          {/* highlight prop uses the debounced value so RichText doesn't
              re-walk every text node on every keystroke. The visible
              <input> still reads `search` for instant feedback. */}
          <ReadingEffects contentKey={`${subject}:${validTopic}:${debouncedSearch}`}>
          {filteredSections.map((section) => {
            const id = sectionId(subject, validTopic, section.heading);
            const conflicts = correctionsFor(id);
            const number = sectionNumber.get(section);
            // Keyed by the section, not its slot: a slot key carried one
            // topic's collapsed §3 onto the next topic's §3, and onto whatever
            // the search moved into that slot.
            return (
              <SectionBlock
                key={`${id}@${number}`}
                section={section}
                number={number}
                highlight={debouncedSearch}
                conflicts={conflicts.length > 0 ? conflicts : NO_CONFLICTS}
                figSectionId={id}
              />
            );
          })}
          </ReadingEffects>
          <div ref={endRef} aria-hidden="true" className="vmx-reading-end" />

          {headAway && !endNear && (
            <button type="button" className="vmx-wiki-toc-return vmx-reading-return" onClick={backToTopicHead}>
              <span aria-hidden="true">↑</span> กลับไปต้นหัวข้อ
            </button>
          )}

          {/* The end of a topic is where the next one is wanted: before this,
              the only way on was back up to the topic list. */}
          {(prevTopicId || nextTopicId) && (
            <nav className="vmx-notes-pager" aria-label="หัวข้อก่อนหน้าและถัดไป">
              {prevTopicId ? (
                <button type="button" className="vmx-notes-pager-btn" onClick={() => openTopic(prevTopicId)}>
                  <span className="vmx-notes-pager-kicker"><Way to="back" /> หัวข้อก่อนหน้า</span>
                  <span className="vmx-notes-pager-title">{notes[prevTopicId].title}</span>
                </button>
              ) : <span aria-hidden="true" />}
              {nextTopicId && (
                <button type="button" className="vmx-notes-pager-btn is-next" onClick={() => openTopic(nextTopicId)}>
                  <span className="vmx-notes-pager-kicker">หัวข้อถัดไป <Way /></span>
                  <span className="vmx-notes-pager-title">{notes[nextTopicId].title}</span>
                </button>
              )}
            </nav>
          )}
        </div>
      </div>

      {showTemplateLibrary && (
        <TemplateLibrary
          onPick={(url) => setActiveTemplate(url)}
          onClose={() => setShowTemplateLibrary(false)}
        />
      )}
      {activeTemplate && (
        <ImageAnnotator
          mode="template"
          templateUrl={activeTemplate}
          alt="แบบฝึกวาดกายวิภาค"
          onClose={() => setActiveTemplate(null)}
        />
      )}
    </>
  );
}

// ── Single section ─────────────────────────────────────────────
// Memoised: every keystroke in the search box re-renders NotesView, but a
// section's props only change when the debounced query (its highlight) does.
// Without it a long topic re-split the text of every section on each letter.
const SectionBlock = memo(function SectionBlock({ section, number, highlight, conflicts, figSectionId = null }) {
  const [open, setOpen] = useState(true);
  const hasConflict = conflicts.length > 0;

  return (
    <div className="vmx-notes-section" data-section={figSectionId} style={{ marginBottom: 16, borderRadius: 12, background: 'var(--clr-surface)', border: '1px solid var(--clr-border)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden' }}>
      {/* The ARIA accordion pattern: the heading WRAPS the button. These
          section titles were styled divs inside the button, so they looked like
          headings but a screen reader could not jump between them the way it
          can in the wiki — and heading-inside-button is invalid content model,
          which most assistive tech flattens anyway. */}
      <h3 style={{ margin: 0, font: 'inherit' }}>
      <button
        onClick={() => setOpen(!open)}
        type="button"
        aria-expanded={open}
        style={{ all: 'unset', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', width: '100%', boxSizing: 'border-box', borderBottom: open ? '1px solid var(--clr-border)' : 'none' }}
      >
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', fontVariantNumeric: 'tabular-nums', color: 'var(--clr-ink-soft)', marginBottom: 2 }}>
            §{number}
          </div>
          <div style={{ fontFamily: 'var(--vmx-display)', fontSize: 17, fontWeight: 600, lineHeight: 1.3 }}>
            <RichText text={section.heading} highlight={highlight} />
          </div>
          {/* The note body below has already been corrected to match the
              evidence. Without this marker a student revising here would read
              the corrected version and never learn the lecturer marks it
              differently — which is the opposite of useful before an exam. */}
          {hasConflict && (
            <div style={{ marginTop: 5, fontSize: 14, fontWeight: 700, color: 'var(--clr-rose-text)' }}>
              {conflicts.length === 1 ? 'มี 1 จุดที่หลักฐานไม่ตรงกับที่บรรยาย' : `มี ${conflicts.length} จุดที่หลักฐานไม่ตรงกับที่บรรยาย`}
            </div>
          )}
        </div>
        <span className="vmx-turn" aria-hidden="true" />
      </button>
      </h3>

      {open && (
        <MotionEnter effect="accordion" className="vmx-notes-section-body">
          {section.body.map((item, i) => <BodyItem key={i} item={item} highlight={highlight} />)}
          {conflicts.map((c, i) => <ConflictNote key={i} item={c} />)}
          {/* Shared with the VetWiki article page — one figure renderer,
              two surfaces, zero drift. */}
          <SlideFigures sectionId={figSectionId} source={section.source || ''} />
          {section.source && (
            <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px dashed var(--clr-border)', fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)', fontStyle: 'italic' }}>
              แหล่งที่มา: {noteSourceLine(section.source)}
            </div>
          )}
        </MotionEnter>
      )}
    </div>
  );
});

// ── Polymorphic body item renderer ─────────────────────────────
function BodyItem({ item, highlight }) {
  if (item == null) return null;

  if (typeof item === 'string') {
    return <p style={{ margin: '0 0 10px' }}><RichText text={item} highlight={highlight} /></p>;
  }

  if (item.bullets) return <NoteList lines={item.bullets} highlight={highlight} />;

  if (item.sub) {
    return (
      <div style={{ margin: '16px 0' }}>
        <div style={{ fontFamily: 'var(--vmx-display)', fontWeight: 600, fontSize: 14, marginBottom: 8, color: 'var(--clr-ink)' }}>
          <RichText text={item.sub} highlight={highlight} />
        </div>
        {item.body?.map((b, i) => <BodyItem key={i} item={b} highlight={highlight} />)}
      </div>
    );
  }

  if (item.table) {
    const { headers, rows } = item.table;
    return (
      <ScrollFrame style={{ margin: '12px 0' }}>
        {/* Never under the 14 px floor: 0.93em of the 14 px desktop body was 13 px. */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'max(14px, 0.93em)', lineHeight: 1.5 }}>
          <thead>
            <tr style={{ background: 'var(--clr-surface-2)' }}>
              {headers.map((h, i) => (
                <th key={i} style={{ padding: '8px 10px', borderBottom: '1px solid var(--clr-border)', textAlign: 'left', fontFamily: 'var(--vmx-sans)', fontSize: 14, color: 'var(--clr-ink-soft)' }}>
                  <RichText text={h} highlight={highlight} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} style={{ borderBottom: '1px solid var(--clr-border)' }}>
                {row.map((cell, j) => (
                  <td key={j} style={{ padding: '8px 10px', verticalAlign: 'top' }}>
                    <RichText text={cell} highlight={highlight} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollFrame>
    );
  }

  if (item.callout) {
    const palette = {
      tip: { bg: 'rgba(74, 107, 74, 0.10)', border: 'var(--clr-sage)', icon: 'bulb' },
      warn: { bg: 'rgba(184, 137, 64, 0.12)', border: 'var(--clr-gold)', icon: 'caution' },
      flag: { bg: 'var(--clr-rose-soft)', border: 'var(--clr-rose)', icon: 'flag' },
    };
    const p = palette[item.kind] || palette.tip;
    return (
      <div style={{ margin: '12px 0', padding: '10px 14px', borderRadius: 10, background: p.bg, fontSize: 'max(14px, 0.93em)', lineHeight: 1.65 }} className="vmx-notes-callout">
        <span style={{ marginInlineEnd: 6, display: 'inline-block', verticalAlign: '-0.15em', color: p.border }}><NavIcon name={p.icon} size={16} /></span>
        <RichText text={withoutSign(item.callout)} highlight={highlight} />
      </div>
    );
  }

  return null;
}

// RichText is now imported from src/lib/richtext.jsx and used everywhere
