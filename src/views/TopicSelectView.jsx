import VcaEntry from '../components/VcaEntry.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEntryState } from '../hooks/useEntryState.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from '../components/OptionalFeature.jsx';
import BackBar from '../components/BackBar.jsx';
import PanicCard from '../components/PanicCard.jsx';
import { hasPanicCard } from '../data/panic-cards.js';
import { Q_PANIC_COUNTS_BY_SUBJECT, Q_PANIC_COUNTS_BY_SUBJECT_BY_SCOPE, Q_COUNTS_BY_TOPIC_BY_SCOPE, Q_PAST_PAPER_COUNTS_BY_TOPIC_BY_SCOPE } from '../data/q-counts.js';
import { scopeForPhase, scopeForTopic, questionInScope, phaseForCourse, topicOnPaper, EXAM_SCOPE_LABEL } from '../lib/exam-scope.js';
import { oldContentLine, phaseLabel, timetableStatus } from '../lib/current-phase.js';
import { isPastPaperQuestion } from '../lib/question-metadata.js';
import { isQuestionDeliverable } from '../data/question-delivery.generated.js';
import NavIcon from '../components/NavIcon.jsx';
import CourseMark from '../components/CourseMark.jsx';
import RingMeter from '../components/charts/RingMeter.jsx';
import { topicProgress } from '../lib/topic-progress.js';
import { createStudyCatalog } from '../lib/study-catalog.js';
import { SUBJECTS, announced, hiddenTopicIdsFor } from '../data/curriculum.js';
import { withNotes } from '../data/curriculum-notes.js';
import { fetchRelatedDocs, librarySubjectCounts } from '../lib/library.js';
import { takeRelatedReturn } from '../lib/related-return.js';
import RelatedDocs from '../components/RelatedDocs.jsx';
// Lazy: the topic screen pays for the video code only when a list opens.
const TopicClips = lazyWithRetry(() => import('../components/TopicClips.jsx'));
import { takeViewIntent, consumeViewIntent } from '../lib/feature-registry.js';
import { lessonsForSubject } from '../data/lessons.js';
import { hasLecturerSet, lecturerSetFor } from '../data/lecturer-sets.js';
import { predictSetFor } from '../data/predict-sets.js';
import { topicLecturerLabel } from '../lib/lecturer-name.js';
import LecturerNames from '../components/LecturerNames.jsx';
import { wrapUpFor, wrapUpStillAhead } from '../data/exam-wrapups.js';
import { getUpcomingExams, EXAM_SCHEDULE } from '../data/schedule.js';
import { examEndMs } from '../lib/exam-countdown.js';
import { decide } from '../lib/decide.js';
import { PRACTICE_SETUP } from '../lib/decisions/practice-setup.js';
import { practiceSignals } from '../lib/decide-signals.js';
import { takePhaseReturn } from '../lib/phase-return.js';
import { topicPrimaryLabel } from '../lib/empty-state-copy.js';
import Caution from '../components/Caution.jsx';
import '../styles-charts.css';
import '../styles-topic.css';

// The profile, and the faculty directory behind it (papers and sources, about
// 300 KB gzip), load when a lecturer's name is tapped: most students browse
// topics without ever opening one. The app shell opens it (onOpenInstructor),
// beside the palette's, with its loading bar and its failure notice. A finger
// on the name starts the download here, so the profile is that much closer
// when the tap completes; a failed warm-up is the tap's to report.
const warmInstructorProfile = () => { import('../components/InstructorProfile.jsx').catch(() => {}); };

// The ข้อสอบเก่า switch over the topic grid (every question, or past papers
// only), kept on this device. A friend's ask, 23 Nov 2026: whether VetMock
// can practise only the questions that have been on a real paper. A blocked
// store only means the switch starts on ทุกข้อ.
export const PAST_ONLY_PREF = 'vmx-topic-past-only';
function readPastPref() {
  try { return globalThis.localStorage?.getItem(PAST_ONLY_PREF) === '1'; } catch { return false; }
}
function writePastPref(on) {
  try {
    if (on) globalThis.localStorage?.setItem(PAST_ONLY_PREF, '1');
    else globalThis.localStorage?.removeItem(PAST_ONLY_PREF);
  } catch { /* the switch still holds for this visit */ }
}

// VCA-specific: cross-link map from VCA topic id → existing notes subject
// (where direct match exists). Click "📖 Notes" chip → navigate to NotesView
// with that subject. Other species (swine, equine) have video summaries
// only — no NotesView entry yet, so we omit chips for those.
const VCA_NOTES_MAP = {
  exotic:   { subject: 'exotic',   label: 'Notes Exotic' },
  poultry:  { subject: 'poultry',  label: 'Notes Poultry' },
  ruminant: { subject: 'cliapprum', label: 'Notes Cli App Ruminant' },
  dogcat:   { subject: 'com5',     label: 'Notes COM V (Dog-Cat)' },
};

// Loaded when the tab is opened: it carries the per-kind count table (~96 KB)
// that no other screen needs, so the topic screen's own chunk stays as it was.
const LecturerSets = lazyWithRetry(() => import('../components/LecturerSets.jsx'));
const PredictSet = lazyWithRetry(() => import('../components/PredictSet.jsx'));

// One lazy index for the whole view (and every later visit): the names that
// have a profile, not the profiles (data/instructor-index.js).
let instructorLookupCache = null;
let instructorLookupPromise = null;
function loadInstructorLookup() {
  if (instructorLookupCache) return Promise.resolve(instructorLookupCache);
  if (!instructorLookupPromise) {
    instructorLookupPromise = import('../data/instructor-index.js')
      .then((mod) => { instructorLookupCache = mod.findInstructorByLecturerString; return instructorLookupCache; })
      .catch(() => { instructorLookupPromise = null; return null; });
  }
  return instructorLookupPromise;
}

// What a topic card shows for its lecturer string. A profile button only when
// the directory resolves the string; otherwise the label as plain text, and
// "อาจารย์" is never put in front of something that did not resolve to a
// person ("COM III Final 2019 past exam", "Surgery staff").
function lecturerChip(label, profile) {
  if (!label) return null;
  // The stored initials ("(CN)") are the roster's own; a card has no room for them and no student needs them.
  const name = label.name.replace(/\s*\([A-Z]{2,3}\)$/, '');
  if (profile) return { kind: 'profile', text: label.titled ? name : `อ. ${name}` };
  return { kind: 'text', text: name };
}

export default function TopicSelectView({ subject, setSubject, setTopic, setView, openScope, goHome, mode, setMode, setNumQuestions, setUseTimer, timePerQ = 60, setTimePerQ, practiceMode = 'all', setPracticeMode = null, hasHistory = false, history = [], questions = [], customQuestions = [], readingChecklist = {}, onOpenWiki, onOpenVideos, onOpenInstructor = null, initialSection = 'topics', onSectionChange, selectedYear = null, selectedPhase: chosenPhase = null, paperPhase: chosenPaper = chosenPhase, onStartPanic = null, onStartLecturer = null, onStartPredict = null, onOpenDoc = null, instantFeedback = true, setInstantFeedback = null, onOpenWrapUp = null, setPastOnly = null }) {
  // The period narrows a course of the student's own year only; another
  // year's course opens whole (phaseForCourse), as its study card counts it
  // and as the config pool serves it. Every period-driven number and notice
  // below reads this one value.
  const selectedPhase = phaseForCourse(subject, selectedYear, chosenPhase);
  // The paper whose wrap-up, lecturer set and panic card this page shows: the
  // one narrowed to, else the kept pick (lib/current-phase.js contentPhase).
  const paperPhase = phaseForCourse(subject, selectedYear, chosenPaper);
  // Real documents on this subject's shelf — the fourth study resource,
  // fetched from the same session-cached catalog Home uses.
  const [shelfDocs, setShelfDocs] = useState(0);
  useEffect(() => {
    let alive = true;
    librarySubjectCounts().then((m) => { if (alive) setShelfDocs(m?.get(subject) || 0); });
    return () => { alive = false; };
  }, [subject]);
  // Library pages linked to each topic by the words on them (one call per
  // subject, cached per session); a topic card opens its list in place.
  const [relatedDocs, setRelatedDocs] = useState(() => new Map());
  const [openRelated, setOpenRelated] = useState(null);
  // "ดูช่วงนี้": how many stretches of lecture video teach each topic (the
  // index is one small lazy chunk), and which topic's list is open.
  const [clipCounts, setClipCounts] = useState({});
  const [openClips, setOpenClips] = useEntryState('topicClips', null);
  useEffect(() => {
    let off = false;
    import('../data/video-topic-index.generated.js')
      .then(({ VIDEO_TOPIC_INDEX: index }) => { if (!off) setClipCounts(Object.fromEntries(Object.entries(index).map(([id, list]) => [id, new Set(list.map((x) => x.v)).size]))); })
      .catch(() => {});
    return () => { off = true; };
  }, []);
  const [landRelated, setLandRelated] = useState(null);
  useEffect(() => {
    let alive = true;
    setRelatedDocs(new Map());
    setOpenRelated(null);
    setLandRelated(null);
    const targets = (SUBJECTS.find((x) => x.id === subject)?.topics || []).map((t) => `${subject}/${t.id}`);
    if (onOpenDoc) {
      fetchRelatedDocs(targets).then((m) => {
        if (!alive) return;
        setRelatedDocs(m);
        // Back from the reader: reopen the list the student came from, in view.
        const back = takeRelatedReturn(targets);
        if (!back || !m.get(back)?.length) return;
        const id = back.slice(subject.length + 1);
        setOpenRelated(id);
        setLandRelated(id);
      });
    }
    return () => { alive = false; };
  }, [subject, !!onOpenDoc]); // eslint-disable-line react-hooks/exhaustive-deps
  // Open on the reading tab when the student came here from สรุปบทเรียน. The
  // per-topic summary buttons were always on this screen, but under the
  // practice tab, so the reading intent quietly became a practice flow.
  const initialIntentRef = useRef(null);
  const [activeSection, setActiveSection] = useState(() => {
    if (initialSection === 'resources') return 'resources';
    return takeViewIntent(initialIntentRef) === 'notes' ? 'resources' : 'topics';
  });
  useEffect(() => { consumeViewIntent(initialIntentRef.current); }, []);
  // Arriving here means any trip to the phase picker is over, whether the
  // picker sent the student back or the browser's Back did. Clearing the
  // key on arrival stops a later, ordinary visit to the picker from
  // routing to this subject instead of Home (taking it twice is harmless).
  useEffect(() => { takePhaseReturn(); }, []);
  // Preserve the tab that actually opened Notes, including topic-card entry.
  useEffect(() => { onSectionChange?.(activeSection); }, [activeSection, onSectionChange]);
  // Palm bug 2026-05-20: subjects with 50+ topics in curriculum but only
  // ~30 with Qs (e.g. COM I has 31 filled + 26 empty) flooded the view
  // with disabled "🚧 รอข้อสอบเพิ่ม" cards. Collapse empties behind a
  // toggle so the default view focuses on what users can actually do.
  const [showEmptyTopics, setShowEmptyTopics] = useEntryState('topicEmpty', false);
  const [pastPref, setPastPref] = useState(readPastPref);
  const choosePastPref = (on) => { setPastPref(on); writePastPref(on); };

  // Open instructor profile by lecturer string. Looks up via the matcher
  // in lib/instructor-lookup.js, which handles "(KB)" tag stripping +
  // partial match against Thai/English names.
  // The name index is a lazy chunk of its own; the view loads it once and
  // only then offers a profile button. A lecturer string with no
  // profile (a person the directory lacks, "Surgery staff", a past-paper
  // label) used to get a button that did nothing when tapped.
  const [findInstructor, setFindInstructor] = useState(() => instructorLookupCache);
  useEffect(() => {
    if (findInstructor) return undefined;
    let live = true;
    loadInstructorLookup().then((find) => { if (live && find) setFindInstructor(() => find); });
    return () => { live = false; };
  }, [findInstructor]);
  const openInstructorFor = (lecturerString) => {
    const found = findInstructor?.(lecturerString);
    if (found) onOpenInstructor?.(found);
  };

  const catalog = createStudyCatalog({ customQuestions, readingChecklist });
  const subjectPage = catalog.browse({ subject });
  const subjectMeta = withNotes(subjectPage.subject);
  const pageTopics = withNotes({ id: subject, topics: subjectPage.topics || [] }).topics;
  const resources = subjectPage.resources || {};

  // Only the topics that sit on the paper the student picked.
  //
  // Every topic in curriculum.js carries examScope — equine reproduction marks
  // endometritis, the male organs, AI, surgery and pregnancy as 'final', and
  // stallion infectious disease as 'both'. Nothing read it. The catalog has no
  // scope logic at all, and this view used scopeForPhase only for the panic
  // card, so choosing กลางภาค still listed all ten topics. The five final ones
  // came up with no questions behind them and printed "รอเนื้อหาเพิ่ม", which
  // says the content is coming — when the truth is that the topic is not on
  // this paper. A topic genuinely on the midterm with nothing written yet
  // still shows that line, and should.
  //
  // A topic with no examScope is kept, which is the rule exam-scope.js already
  // applies to questions: filtering on absent metadata would quietly shrink a
  // student's practice set the day someone adds a topic and forgets the field.
  // The topic's own scope decides, and a question's does not, because the two
  // fields answer different questions. A topic's examScope comes from this
  // year's timetable — the entries carry the note "(Course Schedule 2026)"
  // beside them. A question's examScope is the paper it was recorded from,
  // and many of those papers belong to another cohort: the one midterm-scoped
  // question under equine pregnancy is sourced "บันทึกหลังสอบของรุ่นพี่ Vet 85",
  // and the ten under equine dentistry are "รวบรวมโดยรุ่นพี่ Vet 85".
  //
  // Counting those questions as evidence that a topic sits on this year's
  // midterm is how endometritis, pregnancy and surgery kept appearing under
  // กลางภาค with "1 ข้อ" beside them — one senior's paper from a year whose
  // split was different. Vet 86 is taught pregnancy in lecture 13, after the
  // midterm. Those questions stay reachable on the final paper and on the
  // whole-semester view; they just stop claiming a place on a paper their
  // topic is not on.
  //
  // The topic's own field is not the whole answer, though: a topic with none
  // takes its subject's scope, then the timetable's (topicOnPaper), exactly as
  // the count tables do, so a course that sits only the final lists no topic
  // under กลางภาค instead of thirteen that each print nothing behind them.
  const paperScope = scopeForPhase(selectedPhase);
  const topics = pageTopics.filter((t) => topicOnPaper(subject, t?.id, selectedPhase));
  // Once a paper is picked the numbers come from that paper's table. A subject
  // the table does not name has NOTHING on that paper (epidemiology sits only
  // the final), which is zero, not "unscoped": falling through to the whole-
  // subject count printed "รวมทุกหัวข้อ 100 ข้อ" under กลางภาค on a card whose
  // button then opened a set of none.
  const phaseTopicTable = selectedPhase ? (Q_COUNTS_BY_TOPIC_BY_SCOPE[selectedPhase] || null) : null;
  const scopedTopics = phaseTopicTable ? (phaseTopicTable[subject] || {}) : null;

  // The generated tables know only the bank. The student's own questions are
  // served by the same buildExamPool under the same questionInScope rule, so
  // once a paper is picked they are counted here the same way: this subject,
  // this paper, then the topic or collection prefix the card names (รวมทุกหัวข้อ
  // leaves hidden topics out, as the pool does). The unscoped numbers already
  // carry them through the catalog; this overlay is for the scoped path, which
  // used to print 27 beside a topic whose button served 37.
  const scopedCustom = scopedTopics
    ? customQuestions.filter((q) => q?.subject === subject && questionInScope(q, paperScope))
    : [];
  const hiddenTopics = scopedCustom.length ? hiddenTopicIdsFor(subject) : null;
  const customInScope = (topicMatches, pastOnly = false) => scopedCustom
    .filter((q) => topicMatches(q.topic) && (!pastOnly || isPastPaperQuestion(q))).length;
  const customMatch = {
    all: (t) => !hiddenTopics?.has(t),
    prefix: (prefix) => (t) => String(t || '').startsWith(prefix),
    topic: (topicId) => (t) => t === topicId,
  };

  // Reading-checklist summary for this subject, over the topics listed here.
  // The catalog's progress counts every topic of the course, so under a paper
  // it put the other paper's reading over this paper's topics: 10/5.
  const subjReadDone = topics.filter((t) => t.read).length;

  // Collections: virtual "ทำรวม" cards that bundle topics by prefix
  // (e.g. รวมหมาหอน covers 9 mahahon-* topics, รวม Term Paper covers 12 group* topics).
  const collections = subjectPage.collections || [];

  // Counts are generated metadata plus a tiny custom-question overlay. This
  // view no longer scans or forces the full Q bank to load just to render.
  // Every topic number sits beside a button that opens buildExamPool with the
  // selected phase, so once a paper is picked the count is that paper's.
  const countFor = (topicId) => {
    if (topicId === 'all') {
      if (scopedTopics) return Object.values(scopedTopics).reduce((a, b) => a + b, 0) + customInScope(customMatch.all);
      return resources.questions?.count || 0;
    }
    const coll = collections.find((c) => c.id === topicId);
    if (coll) {
      if (!scopedTopics) return coll.questionCount || 0;
      const prefix = coll.topicPrefix || String(coll.id).replace(/^_|-all$/g, '');
      return Object.entries(scopedTopics)
        .filter(([id]) => id.startsWith(prefix))
        .reduce((a, [, n]) => a + n, 0) + customInScope(customMatch.prefix(prefix));
    }
    if (scopedTopics) return (scopedTopics[topicId] || 0) + customInScope(customMatch.topic(topicId));
    return topics.find((topic) => topic.id === topicId)?.questionCount || 0;
  };

  // Counted over the SAME set as countFor(). topic.pastPaperCount spans the whole
  // topic regardless of paper, so once the denominator became phase-scoped the
  // chip could divide a whole-topic numerator by one paper's total — equine
  // pregnancy printed "อิงแนวเดิม 15/1, 1500%" the day the split landed.
  const pastPaperCountFor = (topicId) => {
    const phasePastTable = selectedPhase ? (Q_PAST_PAPER_COUNTS_BY_TOPIC_BY_SCOPE[selectedPhase] || null) : null;
    const scopedPast = phasePastTable ? (phasePastTable[subject] || {}) : null;
    if (topicId === 'all') {
      if (scopedPast) return Object.values(scopedPast).reduce((a, b) => a + b, 0) + customInScope(customMatch.all, true);
      return resources.questions?.pastPaperCount || 0;
    }
    const coll = collections.find((c) => c.id === topicId);
    if (coll) {
      if (!scopedPast) return coll.pastPaperCount || 0;
      const prefix = coll.topicPrefix || String(coll.id).replace(/^_|-all$/g, '');
      return Object.entries(scopedPast)
        .filter(([id]) => id.startsWith(prefix))
        .reduce((a, [, n]) => a + n, 0) + customInScope(customMatch.prefix(prefix), true);
    }
    if (scopedPast) return (scopedPast[topicId] || 0) + customInScope(customMatch.topic(topicId), true);
    return topics.find((topic) => topic.id === topicId)?.pastPaperCount || 0;
  };

  // The ข้อสอบเก่า switch. Drawn only where it can change something, a subject
  // with past papers on the paper in scope; anywhere else the grid is every
  // question, whatever was kept, so a kept switch never empties a page unseen.
  // Under it, the number beside every practice button is the set that button
  // opens: its past papers, the same predicate (isPastPaperQuestion) the
  // percentage chip and the source line read, and buildExamPool serves them
  // as the last narrowing of the very set the plain count describes.
  const pastAll = Math.min(pastPaperCountFor('all'), countFor('all'));
  const showPastSwitch = Boolean(setPastOnly) && pastAll > 0;
  const pastMode = showPastSwitch && pastPref;
  const servedCountFor = (topicId) => {
    const all = countFor(topicId);
    return pastMode ? Math.min(pastPaperCountFor(topicId), all) : all;
  };
  // "ข้อสอบเก่า 12 ข้อ" under the switch, "12 ข้อ" without it.
  const countLabel = (n) => (pastMode ? `ข้อสอบเก่า ${n} ข้อ` : `${n} ข้อ`);
  // The rings: right by the latest answer, among the very questions the number beside the ring counts. A student
  // who has not met this course gets no empty rings, only the bars.
  const { met, right } = useMemo(
    () => topicProgress(history, questions, subject, (q) => questionInScope(q, paperScope) && (!pastMode || isPastPaperQuestion(q)) && isQuestionDeliverable(q)),
    [history, questions, subject, paperScope, pastMode],
  );
  const ringOf = (n, total) => (total > 0 ? Math.min(100, ((n || 0) / total) * 100) : 0);
  const hiddenIds = hiddenTopicIdsFor(subject);
  const rightAll = Object.entries(right).reduce((sum, [id, n]) => sum + (hiddenIds.has(id) ? 0 : n), 0);
  const showMarks = met || subjReadDone > 0;

  const hasTopicContent = (entry) => Boolean(
    entry?.questionCount > 0
    || entry?.resources?.notes?.enabled
    || entry?.resources?.wiki?.enabled
    || (subject === 'vca' && VCA_NOTES_MAP[entry?.id]),
  );

  // One bar per topic, all on one scale: the longest is the topic with the most questions on this page.
  const largest = Math.max(1, ...topics.map((t) => servedCountFor(t.id)));

  // Who teaches: the name the lecturer section uses for the same person, null for TBD. One person teaching every
  // topic is named once, under the course, and not again on each card.
  const whoTeaches = (t) => {
    const label = topicLecturerLabel(subject, t.lecturer);
    return lecturerChip(label, label ? findInstructor?.(t.lecturer) : null);
  };
  const lecturerButton = (t, className) => {
    const who = whoTeaches(t);
    if (!who) return null;
    if (who.kind === 'text') return <span className="vmx-topic-who"><LecturerNames name={who.text} /></span>;
    return (
      <button type="button" className={className} onPointerDown={warmInstructorProfile} onFocus={warmInstructorProfile} onClick={() => openInstructorFor(t.lecturer)} title="ดูโปรไฟล์อาจารย์ + งานวิจัย">
        <NavIcon name="user" size={16} /> {className.includes('is-wide') ? <span lang="th">{who.text}</span> : <LecturerNames name={who.text} />}
      </button>
    );
  };
  const taught = topics.filter(hasTopicContent);
  const names = new Set(taught.map((t) => whoTeaches(t)?.text));
  const soleLecturer = taught.length > 1 && names.size === 1 && !names.has(undefined) ? taught[0] : null;

  // What the small pictures on the cards open. The key names them where a card is too narrow for the words.
  const waysIn = [
    ['note', 'สรุป', taught.some((t) => t.resources?.notes?.enabled)],
    ['wiki', 'VetWiki', taught.some((t) => t.resources?.wiki?.enabled)],
    ['files', 'เอกสาร', taught.some((t) => relatedDocs.get(`${subject}/${t.id}`)?.length > 0)],
    ['video', 'คลิป', taught.some((t) => clipCounts[t.id] > 0)],
  ].filter(([, , here]) => here);

  const runStudyAction = (studyAction) => {
    const next = catalog.open(studyAction);
    if (next.status !== 'ready') return;
    const state = next.state || {};
    if (state.subject && setSubject) setSubject(state.subject);
    if (Object.prototype.hasOwnProperty.call(state, 'topic') && setTopic) setTopic(state.topic);
    if (state.mode && setMode) setMode(state.mode);
    if (next.view === 'knowledge' && onOpenWiki) {
      onOpenWiki(state.subject || subject, state.topic || null);
      return;
    }
    if (next.view === 'videos' && onOpenVideos) {
      onOpenVideos(state.subject || subject);
      return;
    }
    setView(next.view);
  };

  // A topic opens the config screen set up for the student (decide.js,
  // practice.setup): the rung of the practice ladder they last used, rung 1
  // for a newcomer (no clock, the answer after every question, ten
  // questions), with any row they changed on the config screen kept their
  // way. The config screen says what was set up and why.
  const choose = (topicId) => {
    const available = servedCountFor(topicId);
    if (setMode) setMode('quick');
    const { value, by } = decide(PRACTICE_SETUP, practiceSignals({
      subject, year: selectedYear, available, timePerQ, instantFeedback, practiceMode, hasHistory,
    }));
    if (setUseTimer) setUseTimer(value.useTimer);
    if (setInstantFeedback && (!value.useTimer || by === 'you')) setInstantFeedback(value.instantFeedback);
    if (setTimePerQ && value.useTimer && value.timePerQ !== timePerQ) setTimePerQ(value.timePerQ);
    if (setNumQuestions && available > 0) setNumQuestions(value.numQuestions);
    if (by === 'you' && setPracticeMode && (practiceMode === 'all' || practiceMode === 'adaptive')) {
      setPracticeMode(value.pick === 'adaptive' ? 'adaptive' : 'all');
    }
    setTopic(topicId === 'all' ? null : topicId);
    // The config screen opens on the set this card counted.
    setPastOnly?.(pastMode);
    setView('config');
  };
  // Nothing on this paper at all: the subject's topics are all on the other
  // paper (or it has no written paper). The grid would show one card that
  // opens an empty set, so the notice below replaces it.
  const paperLabel = paperScope === 'midterm' ? 'กลางภาค' : 'ปลายภาค';
  const paperEmpty = Boolean(paperScope && topics.length === 0 && pageTopics.length > 0);
  const otherPhase = selectedPhase
    ? (selectedPhase.endsWith('-mid') ? selectedPhase.replace(/-mid$/, '-final') : selectedPhase.replace(/-final$/, '-mid'))
    : null;
  const otherPaperCount = otherPhase
    ? Object.values(Q_COUNTS_BY_TOPIC_BY_SCOPE[otherPhase]?.[subject] || {}).reduce((a, b) => a + b, 0)
    : 0;
  const otherPaperLabel = otherPhase?.endsWith('-mid') ? 'กลางภาค' : 'ปลายภาค';
  // POA sits no paper this term, so "the other paper" would send the student
  // to a period that holds nothing of it either.
  const hasPaper = (EXAM_SCHEDULE[`y${selectedYear}`] || []).some((e) => e.subject === subject);
  const changePaper = () => openScope('phase-select', 'topic-select');
  // The practice and exam cards on the resources tab promise a set of this
  // subject; under a paper that holds none of it they must say so, not open
  // a config screen that counts zero.
  const scopedAll = countFor('all');
  const setAvailable = Boolean(resources.questions?.available) && (!paperScope || scopedAll > 0);

  // The paper split by lecturer, only where the class has been told how each
  // part is written and only while that paper is the one in scope.
  const showLecturers = Boolean(onStartLecturer && hasLecturerSet(subject, selectedYear, paperPhase));
  // Another year's set says so over the block (its dates and formats are that year's).
  const lecturerSource = showLecturers ? lecturerSetFor(subject, selectedYear, paperPhase)?.source : null;
  // How many lecturer cards the section will draw, so its loading skeleton
  // takes the same space and the topic list below it does not jump.
  const lecturerCount = lecturerSetFor(subject, selectedYear, paperPhase)?.lecturers?.length || 1;
  // A forecast of this paper, part by part (predict-sets.js), until it is sat.
  const predictSet = onStartPredict ? predictSetFor(subject, selectedYear, paperPhase) : null;
  // The one-page wrap-up of this paper (exam-wrapups.js): first thing on the
  // topics tab the week of the exam, above the lecturer block.
  // Gone once its paper is sat, the same rule as Home's strip.
  const wrapUp = onOpenWrapUp ? wrapUpFor(subject, selectedYear, paperPhase) : null;
  // ...unless the timetable itself is a past year's: then every paper in it
  // reads as sat, and last year's wrap-up, labelled, is all there is to read.
  const pastYearTable = Boolean(wrapUp) && timetableStatus(selectedYear).status === 'stale-year';
  const showWrapUp = Boolean(wrapUp && (pastYearTable
    || wrapUpStillAhead(subject, getUpcomingExams(`y${selectedYear}`), examEndMs, Date.now(), scopeForPhase(paperPhase))));

  // Only on a paper the card is listed for (panic-cards.js). A card that
  // showed all year would stop meaning "this is the one coming up".
  const showPanicCard = Boolean(onStartPanic && hasPanicCard(subject, selectedYear, paperPhase));
  // What a tap actually opens. Panic narrows to the questions from a real
  // paper plus the ones written from what a senior cohort marked, so the
  // number is a property of the subject and differs a lot between them. A
  // subject with neither falls back to its whole visible bank, and the card
  // prints that instead — either way the button and the session agree.
  // ...and once a paper is chosen, the count is that paper's. The pool the
  // session builds narrows to the paper (lib/exam-scope.js), so printing the
  // whole-subject figure promised 10 One Health questions and opened 3.
  const panicPaper = scopeForPhase(selectedPhase);
  const panicScoped = panicPaper ? Q_PANIC_COUNTS_BY_SUBJECT_BY_SCOPE[panicPaper]?.[subject] : undefined;
  const panicCount = panicScoped ?? Q_PANIC_COUNTS_BY_SUBJECT[subject] ?? countFor('all');

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero vmx-topic-hero">
        <CourseMark subjectId={subject} size={72} />
        <h1>{subjectMeta?.name}</h1>
        {topics.length > 0 && (
          <button
            type="button"
            onClick={() => setView('reading-checklist')}
            aria-label={`เปิดรายการอ่าน อ่านแล้ว ${subjReadDone} จาก ${topics.length} หัวข้อในแผนการสอน`}
            title="เปิดรายการอ่าน"
            className="vmx-topic-progress"
          >
            {/* Every topic of the syllabus, the reading list's own count. The cards
                below leave out topics with nothing to study yet (24 against 19
                for epidemiology), so the number says what it counts. */}
            <NavIcon name="book" size={16} /> อ่านแล้ว <strong>{subjReadDone}/{topics.length}</strong> หัวข้อในแผนการสอน
          </button>
        )}
        {soleLecturer && lecturerButton(soleLecturer, 'vmx-topic-lecturer')}
      </div>

      {subject === 'vca' && <VcaEntry />}
      {/* One keyboard stop, as the tabs pattern asks: the selected tab is the
          only one in the Tab order, Left/Right move and wrap, Home/End jump,
          and focus follows the selection. aria-controls names only the panel
          that is rendered; the other panel does not exist until its tab is
          selected, so the unselected tab must not point at it. */}
      <div
        className="vmx-section-tabs"
        role="tablist"
        aria-label="เลือกสิ่งที่ต้องการทำในวิชานี้"
        onKeyDown={(e) => {
          const order = ['topics', 'resources'];
          const at = order.indexOf(activeSection);
          let next = null;
          if (e.key === 'ArrowRight') next = order[(at + 1) % order.length];
          else if (e.key === 'ArrowLeft') next = order[(at - 1 + order.length) % order.length];
          else if (e.key === 'Home') next = order[0];
          else if (e.key === 'End') next = order[order.length - 1];
          if (!next) return;
          e.preventDefault();
          setActiveSection(next);
          e.currentTarget?.querySelector?.(`#vmx-topic-tab-${next}`)?.focus?.();
        }}
      >
        <button
          type="button"
          role="tab"
          id="vmx-topic-tab-topics"
          aria-controls={activeSection === 'topics' ? 'vmx-topic-panel-topics' : undefined}
          aria-selected={activeSection === 'topics'}
          tabIndex={activeSection === 'topics' ? 0 : -1}
          className={activeSection === 'topics' ? 'active' : ''}
          onClick={() => setActiveSection('topics')}
        >
          ฝึกตามหัวข้อ
        </button>
        <button
          type="button"
          role="tab"
          id="vmx-topic-tab-resources"
          aria-controls={activeSection === 'resources' ? 'vmx-topic-panel-resources' : undefined}
          aria-selected={activeSection === 'resources'}
          tabIndex={activeSection === 'resources' ? 0 : -1}
          className={activeSection === 'resources' ? 'active' : ''}
          onClick={() => setActiveSection('resources')}
        >
          สื่อเรียนและโหมดสอบ
        </button>
      </div>

      {activeSection === 'resources' && (
      <section id="vmx-topic-panel-resources" role="tabpanel" aria-labelledby="vmx-topic-tab-resources">
      {/* PRIMARY actions — promoted to top so users see "what can I do
          with this subject" before topic drill-down. Mirrors the home
          mode grid pattern but scoped to this subject. */}
      <div className="vmx-section-label">สื่อเรียนและโหมดฝึก</div>
      <div className="vmx-mode-grid" style={{ marginBottom: 20 }}>
        <button
          className="vmx-mode-card"
          disabled={!setAvailable}
          onClick={() => choose('all')}
          style={{ borderColor: subjectMeta?.color, opacity: setAvailable ? 1 : 0.55 }}
        >
          <div className="icon"><NavIcon name="practice" size={20} /></div>
          <div className="title">ฝึกซ้อม</div>
          <div className="sub">{setAvailable
            ? `ขั้นฝึกของวิชานี้ ${scopedAll} ข้อ, ปรับจำนวน/เวลาได้`
            : resources.questions?.available ? `ไม่มีข้อในช่วง${paperLabel}` : 'ยังไม่มีข้อสอบในวิชานี้'}</div>
        </button>

        <button
          className="vmx-mode-card"
          disabled={!setAvailable}
          onClick={() => {
            if (setMode) setMode('exam');
            if (setNumQuestions) setNumQuestions(Math.min(50, scopedAll || 50));
            if (setUseTimer) setUseTimer(true);
            if (setTimePerQ) setTimePerQ(60);
            setTopic(null);
            setView('config');
          }}
          style={{ borderColor: subjectMeta?.color, opacity: setAvailable ? 1 : 0.55 }}
        >
          <div className="icon"><NavIcon name="exam" size={20} /></div>
          <div className="title">สอบจริง</div>
          <div className="sub">{setAvailable
            ? 'ขั้นแบบสอบ 50 ข้อ × 60 วิ เฉลยหลังส่ง'
            : resources.questions?.available ? `ไม่มีข้อในช่วง${paperLabel}` : 'ยังไม่มีข้อสอบในวิชานี้'}</div>
        </button>

        <button
          className="vmx-mode-card"
          disabled={!resources.notes?.available}
          onClick={() => runStudyAction(resources.notes?.action)}
          style={{ opacity: resources.notes?.available ? 1 : 0.55 }}
        >
          <div className="icon"><NavIcon name="note" size={20} /></div>
          <div className="title">สรุปบทเรียน</div>
          <div className="sub">{resources.notes?.available ? `${resources.notes.count} หัวข้อ, อ้างอิงแหล่งที่มา` : 'ยังไม่มี Notes ในวิชานี้'}</div>
        </button>

        <button
          className="vmx-mode-card"
          disabled={!resources.videos?.available}
          onClick={() => runStudyAction(resources.videos?.action)}
          style={{ opacity: resources.videos?.available ? 1 : 0.55 }}
        >
          <div className="icon"><NavIcon name="video" size={20} /></div>
          <div className="title">คลิปย้อนหลัง</div>
          <div className="sub">{resources.videos?.available ? `${resources.videos.count} ชุดวิดีโอ` : 'ยังไม่มีคลิปในวิชานี้'}</div>
        </button>

        <button
          className="vmx-mode-card"
          disabled={!resources.wiki?.available}
          onClick={() => runStudyAction(resources.wiki?.action)}
          style={{ opacity: resources.wiki?.available ? 1 : 0.55 }}
        >
          <div className="icon"><NavIcon name="wiki" size={20} /></div>
          <div className="title">VetWiki</div>
          <div className="sub">{resources.wiki?.available ? `${resources.wiki.count} บทความ เชื่อมจาก Notes` : 'ยังไม่มีบทความในวิชานี้'}</div>
        </button>

        <button
          className="vmx-mode-card"
          disabled={shelfDocs === 0}
          onClick={() => {
            try { sessionStorage.setItem('vmx-library-subject', subject || ''); } catch { /* nicety */ }
            setView('library');
          }}
          style={{ opacity: shelfDocs > 0 ? 1 : 0.55 }}
        >
          <div className="icon"><NavIcon name="book" size={20} /></div>
          <div className="title">คลังเอกสาร</div>
          <div className="sub">{shelfDocs > 0 ? `เอกสารจริง ${shelfDocs} ไฟล์ของวิชานี้` : 'ยังไม่มีเอกสารในวิชานี้'}</div>
        </button>

        {/* Interactive lessons belong to their subject, not to the left rail:
            a year-5 module is not a destination a first year should walk past
            on every screen. */}
        {lessonsForSubject(subject).map((lesson) => (lesson.links ? (
          // A lesson hosted outside VetMock: one card, one link per module,
          // each opening the lecturer's page in a new tab.
          <div key={lesson.id} className="vmx-mode-card vmx-mode-card--links">
            <div className="icon"><NavIcon name="link" size={20} /></div>
            <div className="title">{lesson.title}</div>
            <div className="sub">{lesson.sub}</div>
            <ul className="vmx-mode-card__links">
              {lesson.links.map((link) => (
                <li key={link.url}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <button
            key={lesson.id}
            className="vmx-mode-card"
            onClick={() => setView(lesson.view)}
          >
            <div className="icon"><NavIcon name="grid2x2" size={20} /></div>
            <div className="title">{lesson.title}</div>
            <div className="sub">{lesson.sub}</div>
          </button>
        )))}
      </div>

      {subjectMeta?.examFormat && (
        <ExamFormatBanner format={subjectMeta.examFormat} accent={subjectMeta.color} />
      )}

      {/* VCA-only: extra mock exam preset row (Quick 25 / Mock 100 / Marathon 200).
          The standard "สอบจริง 50" above already handles the 50-question case. */}
      {subject === 'vca' && (
        <>
          <div className="vmx-section-label" style={{ marginTop: 24 }}>VCA Mock Exam Presets (cross-species)</div>
          <div className="vmx-mode-grid" style={{ marginBottom: 20 }}>
            <button
              className="vmx-mode-card"
              onClick={() => {
                if (setMode) setMode('exam');
                if (setNumQuestions) setNumQuestions(25);
                if (setUseTimer) setUseTimer(true);
                if (setTimePerQ) setTimePerQ(60);
                setTopic(null);
                setView('config');
              }}
              style={{ borderColor: '#5db4d3' }}
            >
              <div className="icon"><NavIcon name="lightning" size={20} /></div>
              <div className="title">Quick 25</div>
              <div className="sub">25 ข้อ × 60 วิ, ทำ 25 นาที</div>
            </button>

            <button
              className="vmx-mode-card"
              onClick={() => {
                if (setMode) setMode('exam');
                if (setNumQuestions) setNumQuestions(100);
                if (setUseTimer) setUseTimer(true);
                if (setTimePerQ) setTimePerQ(60);
                setTopic(null);
                setView('config');
              }}
              style={{ borderColor: '#5db4d3' }}
            >
              <div className="icon"><NavIcon name="target" size={20} /></div>
              <div className="title">Mock 100</div>
              <div className="sub">100 ข้อ × 60 วิ, ~100 นาที</div>
            </button>

            <button
              className="vmx-mode-card"
              onClick={() => {
                if (setMode) setMode('exam');
                if (setNumQuestions) setNumQuestions(200);
                if (setUseTimer) setUseTimer(true);
                if (setTimePerQ) setTimePerQ(60);
                setTopic(null);
                setView('config');
              }}
              style={{ borderColor: '#5db4d3' }}
            >
              <div className="icon"><NavIcon name="finish" size={20} /></div>
              <div className="title">Marathon 200</div>
              <div className="sub">200 ข้อ × 60 วิ, stamina training</div>
            </button>

            <button
              className="vmx-mode-card"
              onClick={() => {
                if (setMode) setMode('quick');
                if (setNumQuestions) setNumQuestions(countFor('all'));
                if (setUseTimer) setUseTimer(false);
                setTopic(null);
                setView('config');
              }}
              style={{ borderColor: '#5db4d3' }}
            >
              <div className="icon"><NavIcon name="book" size={20} /></div>
              <div className="title">All {countFor('all')}</div>
              <div className="sub">ทุกข้อ, ไม่จับเวลา, ฝึกล้วน</div>
            </button>
          </div>
        </>
      )}
      </section>
      )}

      {activeSection === 'topics' && (
      <section id="vmx-topic-panel-topics" role="tabpanel" aria-labelledby="vmx-topic-tab-topics">
      {/* The paper split by lecturer comes FIRST here, not on its own tab:
          the week of the exam a student opens this screen to practise in the
          format each lecturer set, and the topic grid below is the finer cut. */}
      {showWrapUp && (
        <section className="vmx-wrap-entry" aria-label="Wrap-up ก่อนสอบ">
          <div className="vmx-wrap-entry-text">
            <div className="vmx-wrap-entry-eyebrow">Wrap-up ก่อนสอบ</div>
            {oldContentLine(wrapUp) && <p className="vmx-old-content">{oldContentLine(wrapUp)}</p>}
            <h3>
              {subject === 'avian-medicine'
                ? 'ทุกโรคที่เรียน คีย์เวิร์ดของโรค จุดที่อาจารย์เน้น และที่มีในข้อสอบเก่า'
                : 'ทุกคาบที่เรียน กรอบคิดและคีย์เวิร์ด จุดที่อาจารย์เน้น และที่มีในข้อสอบเก่า'}
            </h3>
            <p>หน้าเดียวจบ อ่านคืนก่อนสอบหรือตอนว่าง ทุกบรรทัดอ้างคลิปบันทึกคาบ สไลด์ หรือข้อสอบเก่า</p>
          </div>
          <button type="button" className="vmx-wrap-entry-btn" onClick={() => onOpenWrapUp(subject, subjectMeta?.name)}>
            เปิด wrap-up
          </button>
        </section>
      )}
      {/* The forecast of this paper comes under the wrap-up entry: the one-page
          read stays the first thing in exam week, a tall card would push it a
          phone screen and more down. */}
      {predictSet && (
        <OptionalFeature
          pending={<PredictSetSkeleton />}
          onRetry={PredictSet.retry}
          failed={(retry) => (
            <section className="vmx-wrap-entry" role="alert">
              <div className="vmx-wrap-entry-text">
                <div className="vmx-wrap-entry-eyebrow">Predict ปลายภาค</div>
                <h3>โหลดชุดคาดการณ์ข้อสอบไม่สำเร็จ</h3>
                <p>ตรวจการเชื่อมต่อแล้วลองอีกครั้ง</p>
              </div>
              <button type="button" className="vmx-wrap-entry-btn" onClick={retry}>ลองอีกครั้ง</button>
            </section>
          )}
        >
          <PredictSet set={predictSet} subject={subject} onStart={onStartPredict} />
        </OptionalFeature>
      )}
      {showLecturers && (
        <div className="vmx-lect-block">
          <div className="vmx-section-label">ข้อสอบ{EXAM_SCOPE_LABEL[scopeForPhase(paperPhase)]}แยกตามอาจารย์ผู้สอน</div>
          {oldContentLine(lecturerSource) && <p className="vmx-old-content">{oldContentLine(lecturerSource)}</p>}
          <OptionalFeature pending={<LecturerSetsSkeleton count={lecturerCount} />}>
            <LecturerSets
              subject={subject}
              topics={topics}
              onOpenDoc={onOpenDoc}
              selectedYear={selectedYear}
              selectedPhase={paperPhase}
              onStart={onStartLecturer}
              onOpenInstructor={openInstructorFor}
              instantFeedback={instantFeedback}
              setInstantFeedback={setInstantFeedback}
            />
          </OptionalFeature>
        </div>
      )}
      {/* A subject can be real and still have nothing on the paper the
          student picked — Epidemiology's topics are seventeen final and
          seven continuous, and the faculty timetable gives it no midterm at
          all. Filtering by the paper is right, but a blank grid with one card
          that opens an empty set is the same dead end as an answer key that
          points at nothing. Say which paper emptied the page, where the
          content is, and give back the control that changes it. One block
          across the page, not a cell beside a card. */}
      {paperEmpty && (
        <div className="vmx-paper-empty" role="status">
          <span className="vmx-paper-empty-icon" aria-hidden="true"><NavIcon name="calendar" size={22} /></span>
          <div className="vmx-paper-empty-text">
            <strong>{subjectMeta?.name} ไม่มีหัวข้อในช่วง{paperLabel}</strong>
            <span>
              {otherPaperCount > 0
                ? `เนื้อหาทั้งวิชาอยู่ในช่วง${otherPaperLabel} (${otherPaperCount} ข้อ) ตามตารางเรียนปีนี้`
                : hasPaper
                  ? 'เนื้อหาทั้งหมดของวิชาอยู่ในอีกช่วงสอบหนึ่ง ตามตารางเรียนปีนี้'
                  : 'วิชานี้ไม่มีสอบในตารางสอบของคณะเทอมนี้'}
            </span>
          </div>
          <div className="vmx-paper-empty-actions">
            {hasPaper && (
              <button type="button" className="vmx-btn vmx-btn-primary vmx-btn-sm" onClick={changePaper}>
                เปลี่ยนช่วงสอบ
              </button>
            )}
            {(resources.notes?.available || resources.videos?.available || shelfDocs > 0) && (
              <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setActiveSection('resources')}>
                ดูสรุปและคลิปของวิชานี้
              </button>
            )}
          </div>
        </div>
      )}
      {!paperEmpty && (
        <div className="vmx-section-label vmx-topic-head">
          <span>เลือกหัวข้อที่จะฝึก</span>
          {/* Every question, or past papers only: two chips, the one in force
              filled, at the head of the grid it changes. Every count below
              follows it, and so does the set a card opens. */}
          {showPastSwitch && (
            <div className="vmx-chip-row vmx-topic-pool" role="group" aria-label="ข้อที่ใช้ฝึก">
              <button type="button" className={`vmx-chip ${!pastMode ? 'active' : ''}`} aria-pressed={!pastMode} onClick={() => choosePastPref(false)}>
                ทุกข้อ
              </button>
              <button type="button" className={`vmx-chip ${pastMode ? 'active' : ''}`} aria-pressed={pastMode} onClick={() => choosePastPref(true)}>
                ข้อสอบเก่า
              </button>
            </div>
          )}
        </div>
      )}
      <div className="vmx-topic-list">
      {!paperEmpty && (
        <div className="vmx-topic-key">
          {pastAll > 0 && <span className="vmx-key is-past">ข้อสอบเก่า</span>}
          {pastAll > 0 && !pastMode && topics.some((t) => servedCountFor(t.id) > pastPaperCountFor(t.id)) && <span className="vmx-key is-rest">ข้อฝึกเพิ่ม</span>}
          {met && <span><RingMeter value={70} size={16} stroke={3} /> ตอบถูกแล้ว</span>}
          {subjReadDone > 0 && <span><NavIcon name="check" size={16} /> อ่านแล้ว</span>}
          {/* On a line of their own: documents and clips are heard of last, and must not push the cards down. */}
          {waysIn.length > 0 && <div className="vmx-topic-ways">{waysIn.map(([icon, word]) => <span key={icon}><NavIcon name={icon} size={16} /> {word}</span>)}</div>}
        </div>
      )}
      {!paperEmpty && (
      <div className="vmx-topic-grid">
        {/* Panic Mode takes the first cell, immediately before รวมทุกหัวข้อ and
            the same height as it — one cell of this grid, not a banner across
            the row. It only appears while this subject's own exam is the one
            in scope, so it reads as "the paper is this week" rather than
            permanent furniture. */}
        {showPanicCard && (
          <PanicCard
            key="panic"
            subjectId={subject}
            subjectName={subjectMeta?.name}
            kicker={`ปี ${selectedYear}${selectedPhase ? ` ${phaseLabel(selectedPhase)}` : ''}`}
            questionCount={panicCount}
            onStart={onStartPanic}
          />
        )}

        {/* All-topics card — not when the paper holds nothing of this
            subject: the notice above has already said why. */}
        {!paperEmpty && (
        <button
          key="all"
          className="vmx-subject-card"
          disabled={!setAvailable}
          onClick={() => choose('all')}
          style={{ opacity: setAvailable ? 1 : 0.5, cursor: setAvailable ? 'pointer' : 'not-allowed', '--subject-accent': subjectMeta?.color || 'var(--clr-ink)' }}
        >
          <RingMeter value={ringOf(rightAll, servedCountFor('all'))} size={52} stroke={5}><NavIcon name="practice" size={22} /></RingMeter>
          <div className="title">รวมทุกหัวข้อ</div>
          <div className="count">{countLabel(servedCountFor('all'))}</div>
        </button>
        )}

        {/* Collection cards — virtual "ทำรวม" bundles for grouped topic blocks */}
        {collections.map((c) => {
          const cnt = servedCountFor(c.id);
          return (
            <button
              key={c.id}
              className="vmx-subject-card"
              disabled={cnt === 0}
              onClick={() => { if (cnt > 0) choose(c.id); }}
              style={{ opacity: cnt === 0 ? 0.5 : 1, cursor: cnt === 0 ? 'not-allowed' : 'pointer', '--subject-accent': c.accent || subjectMeta?.color || 'var(--clr-ink)' }}
            >
              <span className="icon"><NavIcon name="files" size={22} /></span>
              <div className="title">{c.label.replace(/^\p{Emoji}\s*/u, '')}</div>
              <div className="count">{cnt > 0 || !pastMode ? countLabel(cnt) : 'ไม่มีข้อสอบเก่า'}</div>
            </button>
          );
        })}

        {/* A topic is useful when any connected resource is ready. Notes-only
            topics stay visible instead of being disabled just because the Q
            bank is still empty. */}
        {(() => {
          const topicEntries = topics.map((t) => ({ t, count: countFor(t.id) }));
          const ready = topicEntries.filter(({ t }) => hasTopicContent(t));
          const empty = topicEntries.filter(({ t }) => !hasTopicContent(t));
          const visible = showEmptyTopics ? [...ready, ...empty] : ready;
          return visible.map(({ t, count }) => {
          const ppCount = Math.min(pastPaperCountFor(t.id), count);
          const hasQuestions = count > 0;
          // Under the ข้อสอบเก่า switch a topic with questions but no past
          // paper stays in its place (nothing is hidden) and says so; it opens
          // no set, since its set would be empty. Its notes and wiki buttons
          // below stay as they are.
          const noPast = pastMode && hasQuestions && ppCount === 0;
          const hasNotesForTopic = t.resources?.notes?.enabled;
          const hasWikiForTopic = t.resources?.wiki?.enabled;
          const related = relatedDocs.get(`${subject}/${t.id}`) || [];
          const isEmpty = !hasTopicContent(t);
          const isRead = t.read;
          // Only a note that changes what to study (curriculum.js marks it
          // 'caveat': off the timetable, not examined, still on the paper)
          // stays on the card, with its warning sign. Schedule and
          // provenance notes are in the page's one folded row (5.226).
          const caveat = t.lecturerNoteKind === 'caveat';
          // Under a paper, a topic whose paper nobody has recorded is kept (an
          // unknown is never filtered out) and says so, apart from the topics
          // that are on this paper.
          const unscoped = Boolean(paperScope) && !scopeForTopic(subject, t.id);
          // What the ring and the bar draw, in words, for a student who hears the page.
          const rightHere = showMarks && hasQuestions && right[t.id] ? `, ตอบถูกแล้ว ${right[t.id]} ข้อ` : '';
          const primaryLabelBase = (pastMode && hasQuestions
            ? (noPast ? `หัวข้อ ${t.label} ไม่มีข้อสอบเก่า` : `ฝึกข้อสอบเก่า ${t.label} ${ppCount} ข้อ`)
            : `${topicPrimaryLabel({ label: t.label, count, notes: hasNotesForTopic, wiki: hasWikiForTopic })}${ppCount > 0 ? `, เป็นข้อสอบเก่า ${ppCount} ข้อ` : ''}`) + rightHere;
          const primaryLabel = `${primaryLabelBase}${unscoped ? ', ยังไม่ระบุช่วงสอบ' : ''}${isRead ? ', อ่านแล้ว' : ''}${caveat && !isEmpty ? `, ${t.lecturerNote}` : ''}`;
          const openPrimary = () => {
            if (noPast) return;
            if (hasQuestions) choose(t.id);
            else if (hasNotesForTopic) runStudyAction(t.resources.notes);
          };
          return (
            <article
              key={t.id}
              className="vmx-topic-card"
              data-no-past={noPast ? '' : undefined}
              style={{
                opacity: isEmpty ? 0.5 : 1,
                position: 'relative',
              }}
            >
              {/* No colour stripe: every card on this screen is the same
                  subject, so it said nothing. */}
              <button
                type="button"
                className="vmx-topic-main"
                disabled={isEmpty || noPast}
                onClick={openPrimary}
                aria-label={primaryLabel}
                title={isEmpty ? 'ยังไม่มีข้อสอบ, Notes หรือ VetWiki ในหัวข้อนี้' : primaryLabel}
              >
                {showMarks && (
                  <RingMeter value={ringOf(right[t.id], pastMode ? ppCount : count)} size={36} stroke={4} className="vmx-topic-ring">
                    {isRead && <NavIcon name="check" size={16} />}
                  </RingMeter>
                )}
                <span className="vmx-topic-text">
                  <span className="title">{t.label}</span>
                  {unscoped && <span className="vmx-topic-unscoped">ยังไม่ระบุช่วงสอบ</span>}
                  {hasQuestions && (
                    <span className="vmx-topic-bar" aria-hidden="true"
                      style={{ '--past': ppCount / largest, '--rest': pastMode ? 0 : (count - ppCount) / largest }}>
                      <i className={ppCount > 0 ? undefined : 'is-none'} /><i className={!pastMode && count > ppCount ? undefined : 'is-none'} />
                    </span>
                  )}
                </span>
                <span className="count">
                  {hasQuestions
                    ? (noPast ? 'ไม่มีข้อสอบเก่า' : `${pastMode ? ppCount : count} ข้อ`)
                    : hasNotesForTopic ? (hasWikiForTopic ? 'มีสรุปและ VetWiki' : 'มีสรุป') : 'รอเนื้อหาเพิ่ม'}
                </span>
                {caveat && t.lecturerNote && !isEmpty && (
                  <span className="vmx-topic-note is-caveat">
                    <Caution>{t.lecturerNote}</Caution>
                  </span>
                )}
              </button>

              {!isEmpty && ((!soleLecturer && whoTeaches(t)) || hasNotesForTopic || hasWikiForTopic || related.length > 0 || clipCounts[t.id] > 0 || (subject === 'vca' && VCA_NOTES_MAP[t.id])) && (
                <div className="vmx-topic-actions" role="group" aria-label={`แหล่งเรียน ${t.label}`}>
                  {!soleLecturer && lecturerButton(t, 'vmx-topic-action is-wide')}
                  {/* Clips and documents are heard of last. They come in on the left, so no button moves under a finger. */}
                  {clipCounts[t.id] > 0 && (
                    <button
                      type="button"
                      className="vmx-topic-action"
                      aria-expanded={openClips === t.id}
                      aria-label={`คลิป ${clipCounts[t.id]}`}
                      title={`คลิป ${clipCounts[t.id]}`}
                      onClick={() => setOpenClips((cur) => (cur === t.id ? null : t.id))}
                    >
                      <NavIcon name="video" size={20} /> <span className="w">คลิป</span> {clipCounts[t.id]}
                    </button>
                  )}
                  {related.length > 0 && (
                    <button
                      type="button"
                      className="vmx-topic-action"
                      aria-expanded={openRelated === t.id}
                      aria-label={`เอกสาร ${related.length}`}
                      title={`เอกสาร ${related.length}`}
                      onClick={() => setOpenRelated((cur) => (cur === t.id ? null : t.id))}
                    >
                      <NavIcon name="files" size={20} /> <span className="w">เอกสาร</span> {related.length}
                    </button>
                  )}
                  {hasNotesForTopic && (
                    <button type="button" className="vmx-topic-action" aria-label="สรุป" title="สรุป" onClick={() => runStudyAction(t.resources.notes)}>
                      <NavIcon name="note" size={20} /> <span className="w">สรุป</span>
                    </button>
                  )}
                  {hasWikiForTopic && (
                    <button type="button" className="vmx-topic-action" aria-label="VetWiki" title="VetWiki" onClick={() => runStudyAction(t.resources.wiki)}>
                      <NavIcon name="wiki" size={20} /> <span className="w">VetWiki</span>
                    </button>
                  )}
                  {subject === 'vca' && VCA_NOTES_MAP[t.id] && (
                    <button
                      type="button"
                      className="vmx-topic-action"
                      onClick={() => {
                        if (setSubject) setSubject(VCA_NOTES_MAP[t.id].subject);
                        if (setTopic) setTopic(null);
                        setView('notes');
                      }}
                      title={`เปิด Notes: ${VCA_NOTES_MAP[t.id].label}`}
                    >
                      <NavIcon name="note" size={15} /> {VCA_NOTES_MAP[t.id].label}
                    </button>
                  )}
                </div>
              )}
              {openClips === t.id && (
                <div className="vmx-topic-related">
                  <OptionalFeature><TopicClips topicId={t.id} /></OptionalFeature>
                </div>
              )}
              {openRelated === t.id && related.length > 0 && (
                <div className="vmx-topic-related">
                  <RelatedDocs rows={related} onOpenDoc={onOpenDoc} target={`${subject}/${t.id}`} heading={false} land={landRelated === t.id} />
                </div>
              )}
            </article>
          );
        });
        })()}
      </div>
      )}
      </div>

      {/* Schedule and provenance notes for the topics on this page, one
          closed row (5.226); they were a line on 17 of 25 equine cards. */}
      {(() => {
        const notes = topics.filter((t) => hasTopicContent(t) && t.lecturerNote && t.lecturerNoteKind !== 'caveat');
        if (!notes.length) return null;
        return (
          <details className="vmx-topic-prov">
            <summary>ที่มาและตารางสอนของแต่ละหัวข้อ</summary>
            <ul>
              {notes.map((t) => <li key={t.id}><b>{t.label}</b> {t.lecturerNote}</li>)}
            </ul>
          </details>
        );
      })()}

      {/* Content-empty topic disclosure — only render when curriculum topics
          have no connected questions, Notes, or VetWiki article yet. */}
      {(() => {
        const emptyCount = topics.filter((t) => !hasTopicContent(t)).length;
        if (emptyCount === 0) return null;
        return (
          <div style={{
            marginTop: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: '12px 14px',
            borderRadius: 10,
            background: 'var(--clr-surface-2)',
            border: '1px dashed var(--clr-border)',
            fontSize: 14,
            color: 'var(--clr-ink-soft)',
          }}>
            <button
              type="button"
              onClick={() => setShowEmptyTopics((v) => !v)}
              style={{
                all: 'unset',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                // A line of text is 23 px tall: the row is the target, 44 px like every other.
                minHeight: 44,
                gap: 8,
                fontWeight: 600,
                color: 'var(--clr-ink)',
              }}
              aria-expanded={showEmptyTopics}
            >
              <span className="vmx-turn" aria-hidden="true" />
              {showEmptyTopics ? 'ซ่อนหัวข้อที่ยังไม่มีเนื้อหา' : `แสดงหัวข้อที่ยังไม่มีเนื้อหา (${emptyCount} หัวข้อ)`}
            </button>
            <div style={{ fontSize: 14, lineHeight: 1.5 }}>
              หัวข้อในแผนการสอนที่ยังไม่มีข้อสอบหรือสรุปพร้อมใช้ คุณแจ้งขอเพิ่มได้จากเมนู "แจ้งปัญหา"
            </div>
          </div>
        );
      })()}
      </section>
      )}

      {/* Bottom-row buttons removed — Notes/Videos moved to top action
          panel; "หน้าแรก" available via BackBar. Saves vertical space
          on long subjects (cliapprum has ~30 topic cards). */}

    </>
  );
}

// ─── Exam format: one folded row (shows up when subject has examFormat metadata) ───
// Weighting, cutoffs and where they came from are bookkeeping a student reads
// once, so they sit closed (5.226; they were also a chip on 12 of 19 cards in
// the subject picker until then).
function ExamFormatBanner({ format, accent }) {
  const items = [];
  if (announced(format.weight)) items.push({ k: 'สัดส่วนวิชา', v: announced(format.weight) });
  if (format.perSession) items.push({ k: 'จำนวนข้อ', v: format.perSession });
  if (format.totalEstimate) items.push({ k: 'รวมประมาณ', v: format.totalEstimate });
  if (format.choiceCount) items.push({ k: 'รูปแบบ', v: `MCQ ${format.choiceCount} ช้อยส์ (A-${String.fromCharCode(64 + format.choiceCount)})` });

  return (
    <details className="vmx-exam-format" style={{
      padding: '4px 18px',
      borderRadius: 12,
      borderLeft: `4px solid ${accent || 'var(--clr-ink)'}`,
      background: 'var(--clr-surface)',
      border: '1px solid var(--clr-border)',
      marginBottom: 20,
    }}>
      <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: 'var(--clr-ink)' }}>
        สัดส่วนคะแนนและรูปแบบข้อสอบ
      </summary>

      {items.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', marginBottom: format.notes?.length || format.questionTypes?.length ? 10 : 0 }}>
          {items.map((it) => (
            <div key={it.k} style={{ fontSize: 14 }}>
              <span style={{ color: 'var(--clr-ink-soft)' }}>{it.k}: </span>
              <strong style={{ color: 'var(--clr-ink)' }}>{it.v}</strong>
            </div>
          ))}
        </div>
      )}

      {format.questionTypes?.length > 0 && (
        <ul style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 14, lineHeight: 1.7, color: 'var(--clr-ink)' }}>
          {format.questionTypes.map((q, i) => (
            <li key={i}>
              {q.topic} — <code style={{ background: 'var(--clr-surface-2)', padding: '1px 6px', borderRadius: 4, fontSize: 11 }}>{q.type}</code>
              {q.count && <span style={{ color: 'var(--clr-ink-soft)' }}>, {q.count}</span>}
            </li>
          ))}
        </ul>
      )}

      {format.notes?.length > 0 && (
        <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 8, background: 'var(--clr-surface-2)', fontSize: 14, lineHeight: 1.6 }}>
          {format.notes.map((n, i) => <div key={i}>{n}</div>)}
        </div>
      )}

      <div style={{ margin: '8px 0 10px', fontSize: 14, fontStyle: 'italic', color: 'var(--clr-ink-soft)' }}>
        โปรดยืนยันกับอาจารย์/หัวปีอีกครั้งก่อนวันสอบจริง
      </div>
    </details>
  );
}

// The predicted paper takes its space while its code loads, so the topics
// under it do not jump: its three blocks (poster, parts, the folded sources
// row) as measured at 320, 360, 375, 540 and 840 to 1,280 px. Its stylesheet
// comes with its code, so the width is read here.
const PREDICT_SKELETON = [[360, [564, 296, 44]], [375, [557, 241, 44]], [500, [557, 189, 44]], [720, [508, 189, 44]], [Infinity, [302, 648, 44]]];
function PredictSetSkeleton() {
  const width = typeof window === 'undefined' ? 375 : window.innerWidth;
  const [, blocks] = PREDICT_SKELETON.find(([below]) => width < below);
  return (
    <div aria-busy="true" style={{ display: 'grid', gap: 14, margin: '0 0 22px' }}>
      <span className="vmx-sr-only" role="status">กำลังโหลดชุดคาดการณ์ข้อสอบ</span>
      {blocks.map((h, i) => (
        <span key={i} className="vmx-skeleton" aria-hidden="true" style={{ display: 'block', height: h, borderRadius: 'var(--r-lg)' }} />
      ))}
    </div>
  );
}

// What the lecturer section looks like before its chunk arrives: the intro
// line, the reveal switch and one card per lecturer, each laid out with the
// real card's own classes (head, cover strip, action row), so the section
// already takes its final height and the topic list under it stays put.
function LecturerSetsSkeleton({ count }) {
  return (
    <div className="vmx-lect-list" aria-busy="true">
      <span className="vmx-sr-only" role="status">กำลังโหลดข้อสอบแยกตามอาจารย์</span>
      <span className="vmx-skeleton vmx-skeleton-line vmx-lect-skel-intro" aria-hidden="true" />
      <span className="vmx-skeleton vmx-lect-skel-btn" aria-hidden="true" />
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="vmx-lect" aria-hidden="true">
          <div className="vmx-lect-head">
            <span className="vmx-skeleton vmx-lect-skel-name" />
            <span className="vmx-skeleton vmx-lect-skel-chip" />
            <span className="vmx-skeleton vmx-skeleton-line vmx-lect-skel-note" />
          </div>
          <div className="vmx-lect-strip">
            <span className="vmx-skeleton vmx-lect-skel-cover" />
            <span className="vmx-skeleton vmx-lect-skel-cover" />
          </div>
          <div className="vmx-lect-actions">
            <span className="vmx-skeleton vmx-lect-skel-btn" />
          </div>
        </div>
      ))}
    </div>
  );
}
