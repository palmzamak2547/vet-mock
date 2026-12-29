import { useEffect, useMemo, useRef, useState } from 'react';
import { QB } from '../data/questions.js';
import { SUBJECTS, SUBJECTS_BY_YEAR, YEARS, visibleQuestionCount } from '../data/curriculum.js';
import { topicOnPaper } from '../lib/exam-scope.js';
import { Q_VISIBLE_COUNTS_BY_SUBJECT, Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE, Q_VISIBLE_COUNTS_BY_YEAR_BY_SCOPE } from '../data/q-counts.js';
import { hasNotes } from '../data/notes-registry.generated.js';
import BackBar from '../components/BackBar.jsx';
import Mochi from '../components/Mochi.jsx';
import { librarySubjectCounts } from '../lib/library.js';
import { subjectCardCopy, previewYearSubtitle } from '../lib/empty-state-copy.js';
import { computeSubjectProgress } from '../lib/subject-progress.js';
import { takeViewIntent, rememberViewIntent, consumeViewIntent } from '../lib/feature-registry.js';
import SubjectCover from '../components/SubjectCover.jsx';
import NavIcon, { Way } from '../components/NavIcon.jsx';
import { subjectMatches, subjectSearchEntry } from '../lib/subject-words.js';
import CloseButton from '../components/CloseButton.jsx';

export default function SubjectSelectView({ setSubject, setTopic, setView, setPracticeMode, goHome, mode, customQuestions = [], selectedYear, selectedPhase = null, history = [] }) {
  // Read once, on mount: someone who chose สรุปบทเรียน is here to read, and
  // this screen used to describe practice to them regardless.
  const initialIntentRef = useRef(null);
  const [readingIntent, setReadingIntent] = useState(() => takeViewIntent(initialIntentRef) === 'notes');
  useEffect(() => { consumeViewIntent(initialIntentRef.current); }, []);
  useEffect(() => {
    const receiveIntent = (event) => {
      if (event.detail?.view !== 'subject-select') return;
      const intent = takeViewIntent();
      setReadingIntent(intent === 'notes');
    };
    window.addEventListener('vmx-view-intent', receiveIntent);
    return () => window.removeEventListener('vmx-view-intent', receiveIntent);
  }, []);
  const [searchQuery, setSearchQuery] = useState('');
  // Real documents per subject — a scaffold-year card with zero questions
  // but a full shelf opens the shelf instead of dead-ending. Fetched only
  // when this view actually shows a scaffold year.
  const [docCounts, setDocCounts] = useState(null);
  // The shelf read has finished (with or without an answer).
  const [docsChecked, setDocsChecked] = useState(false);
  // Per-subject coverage — "เรียนวิชานี้ไปกี่ %". Memoised on the same
  // inputs HomeView uses; the bank lazy-loads in place, so QB.length is
  // the real "pool changed" signal (eslint-disabled like Home's presets).
  const progressBySubject = useMemo(
    () => computeSubjectProgress({ history, allQuestions: QB, customQuestions }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, customQuestions, QB.length],
  );

  // The site's own questions are counted when it is built (q-counts.js; counts-contract.test.mjs holds the
  // tables to the bank), so a card says its number on the first frame. It used to scan the bank for it, and
  // read "กำลังโหลด…" until a megabyte of questions had arrived. The student's own are few and counted here.
  const countBySubject = useMemo(() => new Map(SUBJECTS.filter((s) => s.id !== 'all')
    .map((s) => [s.id, (Q_VISIBLE_COUNTS_BY_SUBJECT[s.id] || 0) + (customQuestions.length ? visibleQuestionCount(s.id, customQuestions) : 0)])), [customQuestions]);

  // Filter subjects to selectedYear (or show all if no year selected — for
  // legacy "all subjects" flow).
  //
  // Year-agnostic (2026-05-30 architecture pass): the "รวมทุกวิชา" (all)
  // card is shown for ANY year that actually has questions — not hardcoded
  // to Y4. As Y1-3/5/6 banks land, their year picks up the all-card
  // automatically. Scaffold/empty years show their subject structure
  // (each disabled via visibleQuestionCount = 0) without an all-card that
  // would lead into an empty exam.
  const yearMeta = YEARS.find((y) => y.id === selectedYear);
  const isScaffoldYear = !!yearMeta?.scaffold;
  useEffect(() => {
    // Unconditional: this used to run only for scaffold YEARS, so the day
    // ปี 3 went live with one filled subject, its 18 empty subjects lost
    // the shelf hand-off and turned into dead "รอเติมเนื้อหา" tiles while
    // the Home grid (which always fetches) kept offering the documents.
    // One session-cached catalog fetch — same cache Home uses.
    let alive = true;
    librarySubjectCounts().then((m) => { if (alive) { setDocCounts(m); setDocsChecked(true); } });
    return () => { alive = false; };
  }, []);
  const yearSubjects = selectedYear
    ? (SUBJECTS_BY_YEAR[selectedYear] || [])
    : [];
  const yearHasQuestions = yearSubjects.some((s) => s.has_questions);
  const baseSubjects = useMemo(() => (
    selectedYear
      ? (yearHasQuestions
          ? [SUBJECTS.find((s) => s.id === 'all'), ...yearSubjects].filter(Boolean)
          : yearSubjects)
      : SUBJECTS
  ), [selectedYear, yearHasQuestions, yearSubjects]);
  const indexedSubjects = useMemo(() => baseSubjects.map((item) => ({ item, entry: subjectSearchEntry(item) })), [baseSubjects]);
  const searching = searchQuery.trim() !== '';
  const visibleSubjects = indexedSubjects
    .filter(({ item, entry }) => (!readingIntent || item.id !== 'all') && (!searching || subjectMatches(entry, searchQuery)))
    .map(({ item }) => item);
  // The same word in another year: รังสี is a course of year 4, and a student of
  // year 5 who looked for it here read that no such course exists.
  const elsewhere = useMemo(() => (selectedYear
    ? YEARS.filter((y) => y.id !== selectedYear).flatMap((y) => (SUBJECTS_BY_YEAR[y.id] || [])
      .filter((s) => (s.has_questions || hasNotes(s.id)) && s.topics?.length)
      .map((item) => ({ item, year: y.id, entry: subjectSearchEntry(item) })))
    : []), [selectedYear]);
  const otherYears = searching ? elsewhere.filter(({ entry }) => subjectMatches(entry, searchQuery)).slice(0, 6) : [];

  // Year and term are the layer a student thinks in — "ปี 2 เทอม 1" is one
  // shelf, not thirteen loose subjects. The whole-year card and the handful of
  // subjects that run across both terms sit outside the split rather than
  // being filed under a term they do not belong to.
  const subjectGroups = useMemo(() => {
    const bySemester = new Map();
    const unsorted = [];
    for (const s of visibleSubjects) {
      if (s.id === 'all' || !s.semester) { unsorted.push(s); continue; }
      if (!bySemester.has(s.semester)) bySemester.set(s.semester, []);
      bySemester.get(s.semester).push(s);
    }
    const groups = [];
    if (unsorted.length) groups.push({ key: 'any', label: null, items: unsorted });
    for (const sem of [...bySemester.keys()].sort()) {
      groups.push({ key: `sem${sem}`, label: `เทอม ${sem}`, items: bySemester.get(sem) });
    }
    // One unlabelled group when nothing splits — a lone "เทอม 1" header over
    // every subject is noise, not structure.
    return groups.length === 1 ? [{ ...groups[0], label: null }] : groups;
  }, [visibleSubjects]);

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero">
        {/* The span holds the sentence the English page reads whole; the year label stands apart. */}
        <h1>
          <span>เลือก<em>วิชา</em></span>
          {yearMeta && (
            <span data-aside style={{ fontSize: '0.55em', marginLeft: 12, color: 'var(--clr-ink-soft)', verticalAlign: 'middle' }}>
              {yearMeta.label}
            </span>
          )}
        </h1>
        <p>
          {isScaffoldYear ? (
            <>
              <strong>{yearMeta.label}</strong> เรียนตามรอบฝึกงาน{(() => {
                const line = previewYearSubtitle({ subjectIds: yearSubjects.map((x) => x.id), docCounts, docsChecked });
                return line ? `, ${line}` : '';
              })()}
            </>
          ) : readingIntent ? (
            'เลือกวิชาเพื่ออ่านสรุปจากสไลด์ พร้อมแหล่งอ้างอิงในแต่ละส่วน'
          ) : mode === 'exam' ? (
            'โหมดสอบ จับเวลาเหมือนสอบจริง ตั้งจำนวนข้อและเวลาได้ในขั้นถัดไป'
          ) : (
            'สุ่มข้อสอบตามจำนวนที่เลือก'
          )}
        </p>
      </div>

      <div style={{ paddingInline: 'var(--g-subject-inset, 20px)', marginBottom: 16 }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <span style={{ position: 'absolute', left: 14, color: 'var(--clr-ink-soft)', display: 'inline-flex', pointerEvents: 'none' }} aria-hidden="true">
            <NavIcon name="search" size={18} />
          </span>
          <input
            type="text"
            aria-label="ค้นหาวิชา"
            placeholder="ค้นหาวิชา (ชื่อวิชา, รหัสวิชา)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="vmx-input"
            style={{ width: '100%', padding: '12px 16px 12px 42px', borderRadius: 12, border: '1px solid var(--clr-border)', background: 'var(--clr-surface)', fontSize: 16 }}
          />
          {searchQuery && (
            <CloseButton onClick={() => setSearchQuery('')} label="ล้างการค้นหา" className="vmx-search-x" size={18} />
          )}
        </div>
      </div>

      {visibleSubjects.length === 0 && (
        <div className="vmx-subject-grid">
          <div className="vmx-empty" style={{ gridColumn: '1 / -1' }}><Mochi state="curious" size={48} slot="search-empty" className="vmx-empty-mochi" />{selectedYear && !isScaffoldYear ? `ไม่พบวิชานี้ในปี ${selectedYear}` : 'ไม่พบวิชาที่ค้นหา'}</div>
        </div>
      )}

      {subjectGroups.map((group) => (
        <div key={group.key}>
          {group.label && (
            <div style={{
              margin: '24px var(--g-subject-inset, 20px) 10px', display: 'flex', alignItems: 'baseline', gap: 10,
              fontSize: 14, color: 'var(--clr-ink-soft)',
            }}>
              <span style={{ fontWeight: 700, color: 'var(--clr-ink)' }}>{group.label}</span>
              <span style={{ flex: 1, height: 1, background: 'var(--clr-border)' }} />
              <span style={{ fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>{group.items.length} วิชา</span>
            </div>
          )}
          <div className={group.key === 'any' && subjectGroups.length > 1 ? 'vmx-subject-grid is-lead' : 'vmx-subject-grid'}>
            {group.items.map((s) => {
          // Count only Qs in non-hidden topics — matches what user
          // actually sees in TopicSelectView (avoids "127 promised, 70
          // visible" confusion). For 'all' subject, sum visible per
          // subject across the bank.
          // The all-card counts this year only, matching the pool the exam
          // will actually draw from.
          // Once a paper is picked this card opens a set narrowed to it, so the
          // number has to be that paper's: phase-blind it printed 100 for
          // ระบาดวิทยา under กลางภาค, a course with no midterm at all.
          const scopedCounts = Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE[selectedPhase] || null;
          // The all-card never falls back to a bank scan — it reads the memo or
          // zero, once per year subject. With a paper picked it reads the YEAR
          // table, not the sum of the subject cards: buildExamPool keeps a whole
          // year whose term holds nothing (years 1 and 3 under เทอม 1), and the
          // year table counts that way too. Summing the subject cards read 0
          // and disabled a card whose button would have served 297.
          const countOf = (id) => countBySubject.get(id) ?? 0;
          const count = s.id === 'all' && selectedYear
            ? (scopedCounts
              ? (Q_VISIBLE_COUNTS_BY_YEAR_BY_SCOPE[selectedPhase]?.[selectedYear] || 0)
              : yearSubjects.reduce((n, y) => n + countOf(y.id), 0))
            : (scopedCounts
              ? (scopedCounts[s.id] || 0)
              : countOf(s.id));
          // A subject with notes and no questions is still worth opening —
          // this selector is also where the Notes feature lands, and gating
          // it on the question count locked students out of written material
          // that was sitting right there.
          const subjectHasNotes = hasNotes(s.id);
          const isEmpty = count === 0 && !subjectHasNotes;
          // Zero under the picked paper is not "no content": a term-1 course
          // under a term-2 paper holds hundreds of questions, just not for it.
          // ...and the paper holds none of it: a course with topics on this
          // paper and no questions for them yet is not out of the period.
          // Same predicate as the topic screen and Home (topicOnPaper).
          const outOfPhase = isEmpty && !!scopedCounts && s.id !== 'all'
            && countOf(s.id) > 0
            && !(s.topics || []).some((t) => !t.hidden && topicOnPaper(s.id, t.id, selectedPhase));
          // null = the shelf is not known (loading, or unreadable): never "empty".
          const shelfDocs = isEmpty ? (docCounts ? (docCounts.get(s.id) || 0) : null) : 0;
          const card = subjectCardCopy({ count, hasNotes: subjectHasNotes, docs: shelfDocs, docsChecked, outOfPhase });

          return (
            <button
              key={s.id}
              className={`vmx-subject-card vmx-subject-card--illustrated${card.dead ? ' is-quiet' : ''}`}
              data-subject={s.id}
              disabled={card.dead}
              onClick={() => {
                if (isEmpty) {
                  if (shelfDocs > 0) {
                    // The shelf hand-off the AI search's course card uses.
                    try { sessionStorage.setItem('vmx-library-subject', s.id || ''); } catch { /* nicety */ }
                    setView('library');
                  }
                  return;
                }
                setSubject(s.id);
                setPracticeMode('all');
                if (setTopic) setTopic(null);
                // ถ้าวิชามี topics → ไป TopicSelectView ก่อน
                const hasTopics = Array.isArray(s.topics) && s.topics.length > 0;
                // Carry the reading intent one more hop so the topic screen
                // opens on its reading tab rather than practice-by-topic — but
                // only when that screen is where we are going. รวมทุกวิชา has
                // no topics and goes straight to config, which never takes the
                // intent, so stashing it there left it in sessionStorage for
                // the rest of the session and the next subject card the
                // student tapped opened on the reading tab instead.
                rememberViewIntent(readingIntent && hasTopics ? 'notes' : undefined);
                setView(hasTopics ? 'topic-select' : 'config');
              }}
              style={{
                cursor: card.dead ? 'not-allowed' : 'pointer',
                '--subject-accent': s.color,
              }}
              title={card.title}
            >
              <SubjectCover subjectId={s.id} />
              <div className="title">{s.name}</div>
              {s.name_en && s.name_en.toLowerCase() !== s.name.toLowerCase() && <div className={/[ก-๙]/.test(s.name) ? 'sub is-twin' : 'sub'}>{s.name_en}</div>}
              <div className="count" style={{ color: card.kind === 'empty' ? 'var(--clr-rose-text)' : (shelfDocs > 0 ? 'var(--clr-sage-text)' : 'var(--clr-ink-soft)') }}>
                {card.text}
              </div>
              {/* How much of the course the student has answered at least once, along the foot of the card as on Home.
                  It comes with the bank and takes no room: it used to push every row below it down. */}
              {(() => {
                const cov = progressBySubject[s.id];
                if (!cov || cov.covered === 0 || cov.total === 0 || isEmpty) return null;
                return (<>
                  <span className="vmx-sr-only">{`ทำไปแล้ว ${cov.covered}/${cov.total} ข้อที่พร้อมฝึกในวิชานี้`}</span>
                  <div className="vmx-subject-progress-bar" aria-hidden="true">
                    <div className="vmx-subject-progress-fill" style={{ '--p': Math.min(100, cov.pct) / 100 }} />
                  </div>
                </>);
              })()}
              {/* No grading chip (5.226): weighting, cutoffs and their
                  provenance are on the subject's own screen, in one folded
                  row (TopicSelectView ExamFormatBanner). A picker card says
                  what to open, nothing else. */}
            </button>
          );
            })}
          </div>
        </div>
      ))}

      {otherYears.length > 0 && (
        <section className="vmx-subject-elsewhere" aria-labelledby="vmx-subject-elsewhere-title">
          <h2 id="vmx-subject-elsewhere-title">ในปีอื่น</h2>
          <div className="vmx-chip-row">
            {otherYears.map(({ item, year }) => (
              <button key={item.id} type="button" className="vmx-chip"
                onClick={() => { setSubject(item.id); setPracticeMode('all'); setTopic?.(null); rememberViewIntent(readingIntent ? 'notes' : undefined); setView('topic-select'); }}>
                <span>{item.name}</span><span className="vmx-subject-elsewhere-year">{`ปี ${year}`}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {isScaffoldYear && (
        <div style={{ marginTop: 24, padding: 16, borderRadius: 12, background: 'var(--clr-surface-2)', fontSize: 14, color: 'var(--clr-ink-soft)', lineHeight: 1.7 }}>
          <strong>ปีนี้กำลังวางโครงสร้าง</strong> — ข้อมูลรายวิชาและผู้สอนมาจากทะเบียนที่ตรวจสอบแล้ว<br/>
          ถ้ามีสไลด์ สรุป หรือข้อสอบเก่าที่ได้รับอนุญาต ส่งผ่านเมนู "แจ้งปัญหา" ได้เลย<br/>
          ชั้นปีที่มีคลังข้อสอบพร้อมใช้: {YEARS.filter((year) => !year.scaffold).map((year) => year.label).join(', ')}
        </div>
      )}

      <div className="vmx-btn-row">
        <button className="vmx-btn vmx-btn-ghost" onClick={goHome}><Way to="back" /> กลับ</button>
      </div>
    </>
  );
}
