// ============================================================
// FacultyView: the people who teach, found by course, by department or by name
// ============================================================
// Three ways to a person, one component for all of them (FacultyCard). Until 5.383.0 the page was one list of all 310,
// 81,000 px long on a phone, with three rows of filters over it.
//   the student's own year   faces, one chip per course
//   a department             a bar per department with its people folded inside, one faculty at a time
//   the search box           name, department, course, research area; the answer takes the place of the two above
// What stands open is kept with the history entry (hooks/useEntryState.js), so Back finds the page as it was left.
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { ALL_INSTRUCTORS } from '../data/instructors.js';
import { CURRENT_YEAR, SUBJECTS, SUBJECTS_BY_YEAR } from '../data/curriculum.js';
import { useEntryState } from '../hooks/useEntryState.js';
import { foldThaiName, twoPassSearch } from '../lib/thai-name-fold.js';
import { searchKey } from '../lib/search-key.js';
import BackBar from '../components/BackBar.jsx';
import CourseMark from '../components/CourseMark.jsx';
import NavIcon from '../components/NavIcon.jsx';
import InstructorPortrait from '../components/InstructorPortrait.jsx';
import LecturerNames from '../components/LecturerNames.jsx';
import '../styles-faculty.css';

const InstructorModal = lazyWithRetry(() => import('../components/InstructorModal.jsx'));

const COURSE = Object.fromEntries(SUBJECTS.map((s) => [s.id, s.name]));
const coursesOf = (ins) => (ins.subjects || []).map((id) => COURSE[id]).filter(Boolean);

// A department of one faculty is not the department of another, whatever the two are called.
const PLACES = [
  { id: 'cu', label: 'จุฬาฯ', match: /จุฬา|chulalongkorn/i },
  { id: 'ku', label: 'เกษตรศาสตร์', match: /เกษตรศาสตร์|kasetsart/i },
  { id: 'mu', label: 'มหิดล', match: /มหิดล|mahidol/i },
  { id: 'other', label: 'หน่วยงานอื่น', match: /(?:)/ },
];
const placeOf = (ins) => PLACES.find((place) => place.match.test(ins.institution || '')).id;
/** "ภาควิชาอายุรศาสตร์, หน่วย…" is อายุรศาสตร์, "เวชศาสตร์คลินิกฯ, กลุ่มวิชาสุกร" is สุกร. */
export const departmentOf = (ins) => (ins.department || '').replace(/^.*กลุ่มวิชา/, '').split(',')[0].replace(/^(ภาควิชา|หน่วย)/, '').trim();

// Said of the few who are not on a faculty's staff today.
const STATUS = {
  emeritus: 'ศาสตราจารย์กิตติคุณ',
  researcher: 'โปรไฟล์นักวิจัย',
  external: 'วิทยากรภายนอก',
  historical: 'ข้อมูลผู้สอนย้อนหลัง',
};

const byName = (a, b) => (a._sortKey < b._sortKey ? -1 : a._sortKey > b._sortKey ? 1 : 0);
const INDEX = ALL_INSTRUCTORS.map((ins) => ({
  ins,
  _hayLc: searchKey([
    ins.nameEn, ins.nameTh, ins.position, ins.department, ins.institution, ins.nickname,
    ...(ins.aliases || []), ...(ins.areas || []), ...coursesOf(ins), STATUS[ins.status],
  ].filter(Boolean).join(' ')),
  // The Thai names, folded for the second pass (lib/thai-name-fold.js).
  _looseHay: foldThaiName([ins.nameTh, ins.nickname, ...(ins.aliases || [])].filter(Boolean).join(' ')),
  // ASCII names: a plain compare gives localeCompare's order at a twentieth of its cost.
  _sortKey: (ins.nameEn || '').toLowerCase(),
})).sort(byName);

const DEPARTMENTS = Object.fromEntries(PLACES.map(({ id }) => {
  const groups = new Map();
  for (const { ins } of INDEX) if (placeOf(ins) === id) { const name = departmentOf(ins); groups.set(name, [...(groups.get(name) || []), ins]); }
  return [id, [...groups].map(([name, people]) => ({ name, people })).sort((a, b) => b.people.length - a.people.length)];
}));
const headcount = (id) => DEPARTMENTS[id].reduce((sum, { people }) => sum + people.length, 0);

export default function FacultyView({ goHome, selectedYear = CURRENT_YEAR }) {
  const [openInstructor, setOpenInstructor] = useState(null);
  const [kept, keep] = useEntryState('facultySearch', '');
  const [typed, setTyped] = useState(kept);
  const [course, setCourse] = useEntryState('facultyCourse', 'all');
  const [everyone, setEveryone] = useEntryState('facultyEveryone', false);
  const [place, setPlace] = useEntryState('facultyPlace', 'cu');
  const [open, setOpen] = useEntryState('facultyOpen', []);
  // Two whole rows of faces (the columns are in styles-faculty.css).
  const [few] = useState(() => 2 * ([[760, 6], [440, 4]].find(([width]) => { try { return window.matchMedia(`(min-width: ${width}px)`).matches; } catch { return false; } })?.[1] || 3));

  useEffect(() => {
    if (typed === kept) return undefined;
    const wait = setTimeout(() => keep(typed), 80);
    return () => clearTimeout(wait);
  }, [typed, kept, keep]);

  // Two passes: the exact text, and only when that finds nobody, the Thai
  // names folded for look-alike finals, tone marks and silent letters
  // (อนุวัฒน์ finds อนุวัตน์). Exact matches therefore always come first.
  const query = useDeferredValue(kept).trim();
  const { found, loose } = useMemo(() => {
    if (!query) return { found: [], loose: false };
    const { hits, loose: near } = twoPassSearch(INDEX, query.toLowerCase());
    return { found: hits.sort(byName).map((hit) => hit.ins), loose: near };
  }, [query]);

  // The year's courses that name their lecturers, in the order of the year.
  const courses = useMemo(() => (SUBJECTS_BY_YEAR[selectedYear] || [])
    .map(({ id, name }) => ({ id, name, people: INDEX.map(({ ins }) => ins).filter((ins) => ins.subjects?.includes(id)) }))
    .filter(({ people }) => people.length), [selectedYear]);
  const chosen = courses.find(({ id }) => id === course);
  const team = useMemo(() => (chosen ? chosen.people : [...new Set(courses.flatMap(({ people }) => people))]), [courses, chosen]);
  const teaches = (ins) => courses.filter(({ id }) => ins.subjects.includes(id)).map(({ name }) => name);
  const shown = everyone || team.length <= few + 2 ? team : team.slice(0, few);
  const largest = DEPARTMENTS[place][0].people.length;

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />

      <div className="vmx-hero">
        <h1>คณาจารย์และ<em>ผู้สอน</em></h1>
      </div>

      <div className="vmx-fac">
        <div className="vmx-fac-search">
          <span className="vmx-fac-search-icon" aria-hidden="true"><NavIcon name="search" size={18} /></span>
          <input
            type="text"
            aria-label="ค้นหาอาจารย์"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="ชื่อ วิชา ภาควิชา หรือสาขาวิจัย"
            autoComplete="off"
          />
          {typed && (
            <button
              type="button"
              className="vmx-fac-search-clear"
              onClick={(e) => { setTyped(''); keep(''); e.currentTarget.parentElement?.querySelector('input')?.focus(); }}
              aria-label="ล้างคำค้นหา"
              title="ล้างคำค้นหา"
            >
              <NavIcon name="close" size={16} />
            </button>
          )}
        </div>

        {query ? (
          <section>
            <p className="vmx-fac-count" role="status">
              {found.length ? `พบ ${found.length} คน` : `ไม่พบอาจารย์ที่ตรงกับ "${query}"`}
              {loose && ' ไม่มีชื่อที่สะกดตรงกัน จึงแสดงชื่อที่สะกดใกล้เคียง'}
            </p>
            {found.length > 0 && <People people={found} onOpen={setOpenInstructor} noteOf={(ins) => whyFound(ins, query)} />}
          </section>
        ) : (
          <>
            {courses.length > 0 && (
              <section aria-labelledby="vmx-fac-year">
                <h2 id="vmx-fac-year">{`ผู้สอนวิชาปี ${selectedYear}`}</h2>
                <Chips label="กรองตามวิชา" value={chosen ? course : 'all'} onPick={(id) => { setCourse(id); setEveryone(false); }}
                  items={[{ id: 'all', name: 'ทุกวิชา' }, ...courses.map(({ id, name, people }) => ({ id, name, course: id, count: people.length }))]} />
                <People faces people={shown} onOpen={setOpenInstructor} noteOf={(ins) => (chosen ? ins.position : teaches(ins)[0])} moreOf={chosen ? undefined : (ins) => teaches(ins).length - 1} />
                {shown.length < team.length && (
                  <button type="button" className="vmx-btn vmx-btn-ghost vmx-fac-more" onClick={() => setEveryone(true)}>{`ดูอีก ${team.length - shown.length} คน`}</button>
                )}
              </section>
            )}
            <section aria-labelledby="vmx-fac-departments">
              <h2 id="vmx-fac-departments">แยกตามภาควิชา</h2>
              <Chips label="เลือกคณะ" value={place} onPick={setPlace} items={PLACES.map(({ id, label }) => ({ id, name: label, count: headcount(id) }))} />
              {place === 'other' ? <People people={DEPARTMENTS.other.flatMap(({ people }) => people)} onOpen={setOpenInstructor} noteOf={(ins) => ins.institution} /> : (
                <ul className="vmx-fac-departments">
                  {DEPARTMENTS[place].map(({ name, people }) => {
                    const key = `${place}:${name}`, isOpen = open.includes(key);
                    return (
                      <li key={key}>
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? open.filter((one) => one !== key) : [...open, key])}>
                          <span>{name}</span>
                          <i aria-hidden="true"><i style={{ width: `${(people.length / largest) * 100}%` }} /></i>
                          <b>{people.length}</b>
                          <span className="vmx-turn" aria-hidden="true" />
                        </button>
                        {isOpen && <People people={people} onOpen={setOpenInstructor} noteOf={(ins) => STATUS[ins.status]} />}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      {openInstructor && (
        <OptionalFeature label="ข้อมูลอาจารย์" onClose={() => setOpenInstructor(null)}>
          <InstructorModal instructor={openInstructor} onClose={() => setOpenInstructor(null)} />
        </OptionalFeature>
      )}
    </>
  );
}

/** Why a person is among the answers, when their name does not say it: the research area, course or department typed. */
function whyFound(ins, query) {
  const key = searchKey(query), has = (words) => words && searchKey(words).includes(key);
  if ([ins.nameTh, ins.nameEn, ins.nickname].some(has)) return STATUS[ins.status];
  return [...(ins.areas || []), ...coursesOf(ins), departmentOf(ins)].find(has) || STATUS[ins.status];
}

function Chips({ label, value, items, onPick }) {
  const row = useRef(null);
  // The choice stands in the middle of a row that moves under the finger, also after Back.
  useEffect(() => {
    const chosen = row.current?.querySelector('[aria-pressed="true"]');
    if (chosen) row.current.scrollLeft = chosen.offsetLeft - (row.current.clientWidth - chosen.offsetWidth) / 2;
  }, [value]);
  return (
    <div className="vmx-chip-row vmx-fac-chips" role="group" aria-label={label} ref={row}>
      {items.map(({ id, name, course, count }) => (
        <button key={id} type="button" className={`vmx-chip${value === id ? ' active' : ''}`} aria-pressed={value === id} onClick={() => onPick(id)}>
          {course && <CourseMark subjectId={course} size={28} />}{name}{count > 0 && <span>{count}</span>}
        </button>
      ))}
    </div>
  );
}

function People({ people, noteOf, moreOf, onOpen, faces = false }) {
  return (
    <div className={`vmx-fac-people${faces ? ' is-faces' : ''}`}>
      {people.map((ins) => <FacultyCard key={ins.slug} instructor={ins} note={noteOf(ins) || ''} more={moreOf?.(ins) || 0} faces={faces} onOpen={onOpen} />)}
    </div>
  );
}

// Memoised with a stable onOpen (the state setter): every keystroke in the
// search box re-renders FacultyView, and without this every card on screen
// rendered again with it. A card now renders only when it first appears.
const FacultyCard = memo(function FacultyCard({ instructor, note, more, faces, onOpen }) {
  const { nameEn, nameTh } = instructor;
  return (
    <button type="button" className="vmx-fac-card" onClick={() => onOpen(instructor)}>
      <InstructorPortrait instructor={instructor} size={faces ? 72 : 44} />
      <span className="vmx-fac-card-words">
        <strong className="vmx-fac-card-name-th" translate="no">{nameTh ? <LecturerNames name={nameTh} /> : nameEn}</strong>
        {!faces && nameTh && <span translate="no">{nameEn}</span>}
        {note && <em><span>{note}</span>{more > 0 && ` +${more}`}</em>}
      </span>
    </button>
  );
});
