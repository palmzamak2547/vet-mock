// Every state the paper filter can be in, with nothing in the data changed.
//
// Palm, 2026-10-28: "อย่าให้logic เพี้ยนหรือขัดกัน เช่น พอไปปีหน้าและผมไม่ได้ททำ
// เพิ่มแล้ว กลายเป็นว่าคนไม่เห็นข้อสอบเลย" and "เช็ค logic ดีๆ ให้ดี อย่าให้พลาด".
// So: saved pick x moment x year, from before the midterm to two years on with
// this term's timetable still in place. Every cell must name the right paper
// (or none), must never leave a subject that has questions with an empty set,
// must badge only what the timetable backs, and must say why when nothing is
// narrowed. The same matrix is computed again under TZ=UTC and Asia/Bangkok.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  PHASES, detectCurrentPhase, movedNotice, phaseAnchor, phaseState, timetableStatus, unsplitNotice,
} from '../../src/lib/current-phase.js';
import { SEMESTER } from '../../src/data/semester.js';
import { PAPER_WINDOWS } from '../../src/data/exam-papers.generated.js';
import { SUBJECTS_BY_YEAR } from '../../src/data/curriculum.js';
import { QB, loadQB } from '../../src/data/questions.js';
import { buildExamPool } from '../../src/lib/exam-pool.js';
import { contentPhase, oldContentLine } from '../../src/lib/current-phase.js';
import { WRAPUPS, wrapUpFor } from '../../src/data/exam-wrapups.js';
import { LECTURER_SETS_BY_PAPER, lecturerSetFor } from '../../src/data/lecturer-sets.js';
import { PANIC_CARD_PAPERS, panicCardPaper } from '../../src/data/panic-cards.js';
import { isQuestionDeliverable } from '../../src/data/question-delivery.generated.js';

const TIMES = {
  'before the midterm': '2026-09-01T10:00:00+07:00',
  'midterm week': '2026-09-23T10:00:00+07:00',
  'between the papers': '2026-10-28T23:00:00+07:00',
  'final weeks': '2026-11-25T10:00:00+07:00',
  'after the final': '2026-12-20T10:00:00+07:00',
  'next August, nothing updated': '2027-08-15T10:00:00+07:00',
  'next November, nothing updated': '2027-11-25T10:00:00+07:00',
  'February after next, nothing updated': '2028-02-10T10:00:00+07:00',
};
const anchorAt = (iso, term = SEMESTER.id) => ({ at: Date.parse(iso), term });
const SAVED = {
  'no pick': { saved: null },
  'midterm, saved before anchors': { saved: '1-mid' },
  'final, saved before anchors': { saved: '1-final' },
  'term 2 midterm, no timetable for it': { saved: '2-mid' },
  'an unknown value': { saved: 'preclinic' },
  'midterm picked in October to revise': { saved: '1-mid', anchor: anchorAt(TIMES['between the papers']) },
  'midterm picked after the final': { saved: '1-mid', anchor: anchorAt(TIMES['after the final']) },
  'final picked under another term\'s table': { saved: '1-final', anchor: anchorAt('2026-04-01T10:00:00+07:00', '2568-2') },
  'final picked in last school year\'s term 1': { saved: '1-final', anchor: anchorAt('2025-11-20T10:00:00+07:00', '2568-1') },
  'term 2 final picked last school year': { saved: '2-final', anchor: anchorAt('2026-04-01T10:00:00+07:00', '2568-2') },
  'term 2 midterm picked this term, ahead': { saved: '2-mid', anchor: anchorAt('2026-10-20T10:00:00+07:00') },
};
const YEARS = [5, 4, 2];

function cell(year, savedKind, when) {
  const s = phaseState(SAVED[savedKind], year, new Date(TIMES[when]));
  return { phase: s.phase, filtered: s.filtered, reason: s.reason, advancedFrom: s.advancedFrom, movedBecause: s.movedBecause, current: s.current, notice: unsplitNotice(s), moved: movedNotice(s) };
}

// The cells read out by hand, year 5: [phase, reason, advancedFrom].
const Y5 = {
  'before the midterm': {
    'no pick': [null, 'not-chosen'], 'midterm, saved before anchors': ['1-mid', 'timetable'], 'final, saved before anchors': ['1-final', 'student-choice'],
    // Saved before anchors and not on this term's table: last school year's term 2, so it follows the timetable.
    'term 2 midterm, no timetable for it': ['1-mid', 'timetable', '2-mid', 'timetable'], 'an unknown value': [null, 'not-chosen'],
    // Last school year's ปลายภาค, sat long ago. This term's table has a final by the same
    // name still ahead, but that is a different paper: the pick follows the timetable.
    'final picked under another term\'s table': ['1-mid', 'timetable', '1-final', 'timetable'],
    'final picked in last school year\'s term 1': ['1-mid', 'timetable', '1-final', 'timetable'],
  },
  'midterm week': {
    'final picked under another term\'s table': ['1-mid', 'timetable', '1-final', 'timetable'],
    'final picked in last school year\'s term 1': ['1-mid', 'timetable', '1-final', 'timetable'],
  },
  'between the papers': {
    'no pick': [null, 'not-chosen'], 'midterm, saved before anchors': ['1-final', 'timetable', '1-mid', 'sat'], 'final, saved before anchors': ['1-final', 'timetable'],
    'term 2 midterm, no timetable for it': ['1-final', 'timetable', '2-mid', 'timetable'], 'midterm picked in October to revise': ['1-mid', 'student-choice'],
    'final picked under another term\'s table': ['1-final', 'timetable'], 'final picked in last school year\'s term 1': ['1-final', 'timetable'],
    // April's ปลายภาค is last school year's paper, sat long ago, not next April's.
    'term 2 final picked last school year': ['1-final', 'timetable', '2-final', 'timetable'],
    'term 2 midterm picked this term, ahead': ['2-mid', 'student-choice'],
  },
  'final weeks': {
    'midterm, saved before anchors': ['1-final', 'timetable', '1-mid', 'sat'], 'midterm picked in October to revise': ['1-mid', 'student-choice'],
  },
  // No paper still to come: nothing is narrowed, whoever picked and when, and the page says why.
  'after the final': {
    'no pick': [null, 'term-over'], 'midterm, saved before anchors': [null, 'term-over'], 'final, saved before anchors': [null, 'term-over'],
    'term 2 midterm, no timetable for it': [null, 'term-over'], 'midterm picked in October to revise': [null, 'term-over'],
    'midterm picked after the final': [null, 'term-over'],
  },
  'next August, nothing updated': {
    'no pick': [null, 'stale-year'], 'midterm, saved before anchors': [null, 'stale-year'], 'final, saved before anchors': [null, 'stale-year'],
    'term 2 midterm, no timetable for it': [null, 'stale-year'], 'midterm picked after the final': [null, 'stale-year'],
  },
  'February after next, nothing updated': {
    'final, saved before anchors': [null, 'stale-year'], 'final picked under another term\'s table': [null, 'stale-year'],
  },
};

test('year 5: each cell names the paper the timetable backs, or none, and why', () => {
  for (const [when, row] of Object.entries(Y5)) {
    for (const [savedKind, [phase, reason, from = null, because = null]] of Object.entries(row)) {
      const c = cell(5, savedKind, when);
      assert.deepEqual([c.phase, c.reason, c.advancedFrom, c.movedBecause], [phase, reason, from, because], `${when}, ${savedKind}`);
      assert.equal(c.filtered, phase !== null, `${when}, ${savedKind}: narrowed exactly when a paper is named`);
    }
  }
});

test('year 4 follows its own last paper, and a year with no timetable is never narrowed by a guess', () => {
  // Year 4 sits food safety until 16:00 on 25 Sep; year 5 was done at 11:30.
  assert.equal(phaseState({ saved: '1-mid' }, 4, new Date('2026-09-25T12:00:00+07:00')).phase, '1-mid');
  assert.equal(phaseState({ saved: '1-mid' }, 5, new Date('2026-09-25T12:00:00+07:00')).phase, '1-final');
  assert.equal(phaseState({ saved: '1-final' }, 4, new Date('2026-12-03T11:00:00+07:00')).reason, 'term-over');
  assert.equal(phaseState({ saved: '1-final' }, 5, new Date('2026-12-03T11:00:00+07:00')).reason, 'timetable');
  for (const when of Object.keys(TIMES)) {
    for (const savedKind of ['midterm, saved before anchors', 'final, saved before anchors', 'term 2 midterm, no timetable for it']) {
      const c = cell(2, savedKind, when);
      assert.deepEqual([c.phase, c.filtered, c.reason], [null, false, 'no-timetable'], `year 2, ${when}, ${savedKind}`);
    }
    // Even a pick made there and then narrows nothing: the year has no table to narrow by.
    const own = phaseState({ saved: '1-mid', anchor: anchorAt(TIMES[when]) }, 2, new Date(TIMES[when]));
    assert.deepEqual([own.phase, own.filtered, own.reason, own.saved], [null, false, 'no-timetable', '1-mid'], `year 2, ${when}, picked then`);
    assert.ok(unsplitNotice(phaseState({ saved: null }, 2, new Date(TIMES[when]))), `year 2, ${when}: said even with no pick`);
  }
});

test('an explicit study period or all periods stays selected independently of timetable dates', () => {
  const pickedAt = new Date(TIMES['before the midterm']);
  const anchor = phaseAnchor(pickedAt, { manual: true });
  for (const year of YEARS) {
    for (const when of Object.values(TIMES)) {
      const now = new Date(when);
      for (const saved of ['1-mid', '2-final', null]) {
        const state = phaseState({ saved, anchor }, year, now);
        assert.equal(state.phase, saved, `${year}, ${when}, ${saved}`);
        assert.equal(state.filtered, saved !== null);
        assert.equal(state.reason, 'student-choice');
        assert.equal(contentPhase(state), saved);
        assert.equal(unsplitNotice(state), null);
        assert.equal(movedNotice(state), null);
      }
    }
  }
  assert.equal(phaseState({ saved: '1-mid', anchor }, 6, pickedAt, { phased: false }).phase, null);
});

const MATRIX = () => {
  const out = {};
  for (const year of YEARS) for (const when of Object.keys(TIMES)) for (const savedKind of Object.keys(SAVED)) {
    out[`${year}|${when}|${savedKind}`] = cell(year, savedKind, when);
  }
  return out;
};

test('every cell holds the invariants: a named paper is one the timetable or the student backs, and a badge only where the timetable has one', () => {
  const phaseIds = new Set(PHASES.map((p) => p.id));
  for (const [key, c] of Object.entries(MATRIX())) {
    const [year, when, savedKind] = key.split('|');
    const now = new Date(TIMES[when]);
    const { current, status } = timetableStatus(Number(year), now);
    // The badge on the phase screen is the timetable's current paper, nothing else.
    assert.equal(detectCurrentPhase(now, Number(year)), current, `${key}: badge`);
    assert.equal(c.current, current, `${key}: the state carries the same paper`);
    if (c.filtered) {
      assert.ok(phaseIds.has(c.phase), `${key}: narrowed to a real paper`);
      assert.ok(c.phase === current || c.phase === SAVED[savedKind].saved, `${key}: narrowed to the timetable's paper or the student's own`);
      assert.equal(c.notice, null, `${key}: no "not split" line while narrowed`);
    } else {
      assert.equal(c.phase, null, `${key}: nothing narrowed, no paper named`);
    }
    if (!current) {
      // With no paper to come in the data nothing is narrowed, picked or not, and the page says why.
      assert.equal(c.filtered, false, `${key}: ${status}`);
      assert.equal(c.reason, status, `${key}: says why`);
      assert.ok(c.notice, `${key}: and the page says so`);
    }
    if (c.advancedFrom) {
      assert.equal(c.phase, current, `${key}: a move lands on the current paper`);
      // It says the old paper was sat only when the timetable shows it over.
      const sat = timetableStatus(Number(year), now).papers.some((p) => p.id === c.advancedFrom && p.end <= now.getTime());
      assert.equal(c.movedBecause, sat ? 'sat' : 'timetable', `${key}: the line's reason`);
      assert.match(c.moved, sat ? /สอบไปแล้ว$/ : /ตามตารางสอบ$/, `${key}: the line`);
    }
  }
});

test('each reason a set is not split has its own line, and every line says what is not done', () => {
  const at = (iso) => new Date(iso);
  const lines = {
    'no-timetable': unsplitNotice(phaseState({ saved: '1-mid' }, 2, at(TIMES['between the papers']))),
    'term-over': unsplitNotice(phaseState({ saved: '1-final' }, 5, at(TIMES['after the final']))),
    'stale-year': unsplitNotice(phaseState({ saved: '1-final' }, 5, at(TIMES['next August, nothing updated']))),
  };
  assert.equal(lines['no-timetable'], 'ยังไม่มีตารางสอบของชั้นปีนี้ จึงแสดงข้อสอบโดยไม่แยกช่วงสอบ');
  assert.equal(lines['term-over'], 'สอบของเทอมนี้ครบแล้ว และยังไม่มีตารางสอบเทอมหน้า จึงแสดงข้อสอบโดยไม่แยกช่วงสอบ');
  assert.equal(lines['stale-year'], 'ยังไม่มีตารางสอบของปีการศึกษานี้ จึงแสดงข้อสอบโดยไม่แยกช่วงสอบ');
  for (const line of Object.values(lines)) assert.doesNotMatch(line, /·|เฉพาะ|ครบทุก/, 'promises nothing beyond what is done');
  for (const reason of ['timetable', 'student-choice', 'not-chosen', 'not-applicable']) {
    assert.equal(unsplitNotice({ filtered: reason === 'timetable' || reason === 'student-choice', reason }), null, `${reason}: nothing to explain`);
  }
  // ปี 6 has rotations, not papers: nothing to narrow and nothing to announce.
  const y6 = phaseState({ saved: '1-mid' }, 6, at(TIMES['between the papers']), { phased: false });
  assert.deepEqual([y6.phase, y6.filtered, y6.reason, unsplitNotice(y6)], [null, false, 'not-applicable', null]);
});

test('no cell leaves a subject that has questions with an empty set', async () => {
  await loadQB();
  const deliverable = QB.filter(isQuestionDeliverable);
  const bySubject = new Map();
  for (const q of deliverable) bySubject.set(q.subject, (bySubject.get(q.subject) || 0) + 1);
  const checked = new Set();
  const problems = [];
  for (const [key, c] of Object.entries(MATRIX())) {
    const year = Number(key.split('|')[0]);
    const memo = `${year}|${c.phase}`;
    if (checked.has(memo)) continue;
    checked.add(memo);
    const base = { questions: QB, practiceMode: 'all', topic: null, questionCategory: 'all', selectedYear: year, selectedPhase: c.phase };
    const subjects = (SUBJECTS_BY_YEAR[year] || []).filter((s) => bySubject.get(s.id));
    if (subjects.length && !buildExamPool({ ...base, subject: 'all' }).length) problems.push(`${memo}: the whole-year set is empty`);
    for (const s of subjects) {
      const served = buildExamPool({ ...base, subject: s.id }).length;
      if (!served) problems.push(`${memo}: ${s.id} has ${bySubject.get(s.id)} questions and serves none`);
      // Not narrowed means not narrowed: the subject serves everything it has.
      if (!c.phase && served !== buildExamPool({ ...base, selectedPhase: null, subject: s.id }).length) problems.push(`${memo}: ${s.id} narrowed with no paper named`);
    }
  }
  assert.ok(checked.size >= YEARS.length * 2, 'the matrix reached more than one paper per year');
  assert.deepEqual(problems, []);
});

test('the matrix is the same on a device in UTC and in Bangkok', () => {
  const here = fileURLToPath(import.meta.url);
  const script = `
    const { phaseState, unsplitNotice, movedNotice } = await import(${JSON.stringify(new URL('../../src/lib/current-phase.js', import.meta.url).href)});
    const T = ${JSON.stringify(TIMES)}; const S = ${JSON.stringify(SAVED)};
    const out = {};
    for (const y of ${JSON.stringify(YEARS)}) for (const w of Object.keys(T)) for (const k of Object.keys(S)) {
      const s = phaseState(S[k], y, new Date(T[w]));
      out[y + '|' + w + '|' + k] = { phase: s.phase, filtered: s.filtered, reason: s.reason, advancedFrom: s.advancedFrom, movedBecause: s.movedBecause, current: s.current, notice: unsplitNotice(s), moved: movedNotice(s) };
    }
    console.log(JSON.stringify(out));`;
  const expected = JSON.stringify(MATRIX());
  for (const TZ of ['UTC', 'Asia/Bangkok', 'America/Los_Angeles']) {
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ }, encoding: 'utf8', cwd: here.replace(/[\\/]tests[\\/]unit[\\/].*$/, '') });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout.trim(), expected, `TZ=${TZ}`);
  }
});

// The next school year's SEMESTER and timetable go in together. The pick the app
// stored this term (moved to the final, anchored to 2569-1) names 2569's final,
// not 2570's, though both are '1-final': it must not scope 2570's midterm prep.
test('a new school year\'s table in: last year\'s final follows it, a final picked this year stays', () => {
  const YEAR_ON = 364 * 24 * 60 * 60 * 1000; // 52 weeks on: the same weekdays
  const was = { id: SEMESTER.id, windows: Object.entries(PAPER_WINDOWS).map(([y, w]) => [y, { ...w }]) };
  try {
    SEMESTER.id = '2570-1';
    for (const w of Object.values(PAPER_WINDOWS)) for (const k of ['midterm', 'final']) if (w[k]) w[k] = w[k].map((t) => t + YEAR_ON);
    const stored = { saved: '1-final', anchor: anchorAt('2026-11-08T10:00:00+07:00', '2569-1') };
    const brief = (s) => [s.phase, s.reason, s.advancedFrom, s.movedBecause];
    for (const year of [5, 4]) {
      for (const iso of ['2027-08-15T10:00:00+07:00', '2027-09-22T10:00:00+07:00']) {
        const s = phaseState(stored, year, new Date(iso));
        assert.deepEqual(brief(s), ['1-mid', 'timetable', '1-final', 'timetable'], `year ${year}, ${iso}`);
        // 2570's final is still ahead, so the line never says the final was sat.
        assert.equal(movedNotice(s), 'เปลี่ยนเป็นเทอม 1 กลางภาคให้แล้ว ตามตารางสอบ', `year ${year}, ${iso}`);
        // What gets stored is this year's paper, so the next settle has nothing to move.
        assert.deepEqual([s.saved, s.anchor.term], ['1-mid', '2570-1']);
        assert.deepEqual(brief(phaseState({ saved: s.saved, anchor: s.anchor }, year, new Date(iso))), ['1-mid', 'timetable', null, null]);
      }
      // The final picked this school year is still ahead and stays.
      const fresh = phaseState({ saved: '1-final', anchor: anchorAt('2027-08-10T10:00:00+07:00') }, year, new Date('2027-08-15T10:00:00+07:00'));
      assert.deepEqual(brief(fresh), ['1-final', 'student-choice', null, null], `year ${year}, picked this year`);
      // Last year's midterm, once this year's is over too: on to the final, and the line says the midterm was sat.
      const mid = phaseState({ saved: '1-mid', anchor: anchorAt('2026-09-01T10:00:00+07:00', '2569-1') }, year, new Date('2027-10-28T10:00:00+07:00'));
      assert.deepEqual(brief(mid), ['1-final', 'timetable', '1-mid', 'sat'], `year ${year}, last year's midterm`);
    }
  } finally {
    SEMESTER.id = was.id;
    for (const [y, w] of was.windows) Object.assign(PAPER_WINDOWS[y], w);
  }
});

// Palm, 29 Oct ("อ้าว", at hiding all of it next year): with nothing updated,
// a year's written content for a paper (wrap-up, lecturer set, panic card)
// stays, from the newest term that has it, and says which year it is from.
// A newer term's content takes over the moment it is filed.
const LATER = ['2027-08-15T10:00:00+07:00', '2027-10-01T10:00:00+07:00', '2027-11-25T10:00:00+07:00', '2027-12-20T10:00:00+07:00'];

test('Aug to Dec 2027, nothing updated: a ปี 5 pick opens 2569 content, labelled with its year', () => {
  const term = SEMESTER.id;
  const fake = { w: WRAPUPS[term][5]['1-final'], l: LECTURER_SETS_BY_PAPER[term][5]['1-final'], p: PANIC_CARD_PAPERS[term][5]['1-final'] };
  WRAPUPS[term][5]['1-final'] = { ...(fake.w || {}), zoonoses: async () => ({ WRAPUP: { subject: 'zoonoses' } }) };
  LECTURER_SETS_BY_PAPER[term][5]['1-final'] = { ...(fake.l || {}), zoonoses: { examDate: '2026-11-26', lecturers: [] } };
  PANIC_CARD_PAPERS[term][5]['1-final'] = fake.p || { cards: ['zoonoses'], noCard: [] };
  try {
    for (const iso of LATER) {
      const now = new Date(iso);
      for (const phase of ['1-mid', '1-final']) {
        // The pick narrows nothing (the table is last year's), and it still names the paper whose content opens.
        const state = phaseState({ saved: phase }, 5, now);
        assert.deepEqual([state.filtered, contentPhase(state)], [false, phase], `${iso} ${phase}`);
        const wrap = wrapUpFor('zoonoses', 5, phase, now);
        const set = lecturerSetFor('zoonoses', 5, phase, now);
        const card = panicCardPaper('zoonoses', 5, phase, now);
        for (const [what, hit] of [['wrap-up', wrap], ['lecturer set', set?.source], ['panic card', card]]) {
          assert.ok(hit, `${iso} ${phase}: the ${what} is still there`);
          assert.deepEqual([hit.term, hit.own], [term, false], `${iso} ${phase}: the ${what} is 2569's, marked as such`);
        }
        assert.equal(oldContentLine(wrap), `จากปีการศึกษา ${term.split('-')[0]} (รุ่นก่อน) อาจไม่ตรงกับปีนี้`);
      }
    }
    // No pick: nothing to open, and nothing narrowed.
    assert.equal(contentPhase(phaseState({ saved: null }, 5, new Date(LATER[2]))), null);
  } finally {
    const put = (reg, v) => { if (v === undefined) delete reg[term][5]['1-final']; else reg[term][5]['1-final'] = v; };
    put(WRAPUPS, fake.w);
    put(LECTURER_SETS_BY_PAPER, fake.l);
    put(PANIC_CARD_PAPERS, fake.p);
  }
});

test('a newer term\'s content replaces the old the moment it is filed, and a term with none of its own falls back to the same paper', () => {
  const was = SEMESTER.id;
  const now = new Date('2027-11-25T10:00:00+07:00');
  WRAPUPS['2570-1'] = { 5: { '1-final': { zoonoses: async () => null, 'herd-health-rum': async () => null } } };
  try {
    SEMESTER.id = '2570-1';
    // This term has a final wrap-up for zoonoses: it is used, not 2569's.
    assert.equal(wrapUpFor('zoonoses', 5, '1-final', now).term, '2570-1');
    // This term has no midterm one: 2569's midterm, labelled; never another term's paper.
    const mid = wrapUpFor('zoonoses', 5, '1-mid', now);
    assert.deepEqual([mid.term, mid.own], ['2569-1', false]);
    assert.equal(wrapUpFor('zoonoses', 5, '2-mid', now), null, 'a term-2 midterm never borrows the term-1 one');
    // A future term's content never shows early.
    SEMESTER.id = '2569-1';
    // (herd health: 2569 has no final wrap-up for it; zoonoses has had one since 5.215.0.)
    assert.equal(wrapUpFor('herd-health-rum', 5, '1-final', now), null);
  } finally {
    SEMESTER.id = was;
    delete WRAPUPS['2570-1'];
  }
});

test('a later term that lists a paper decides its panic cards, its noCard included, and term 1 content is this year\'s under term 2', () => {
  const was = SEMESTER.id;
  const now = new Date('2026-12-20T10:00:00+07:00');
  PANIC_CARD_PAPERS['2570-1'] = { 5: { '1-mid': { cards: [], noCard: ['zoonoses'] } } };
  try {
    SEMESTER.id = '2570-1';
    // 2570-1 lists the midterm and leaves zoonoses out on purpose: 2569's card does not come back.
    assert.equal(panicCardPaper('zoonoses', 5, '1-mid', now), null);
    // A paper 2570-1 does not list at all falls back to the newest list that has it.
    delete PANIC_CARD_PAPERS['2570-1'];
    assert.deepEqual(panicCardPaper('zoonoses', 5, '1-mid', now), { term: '2569-1', own: false });
    // Term 2 of the same school year: term 1's content is the same cohort's, no "รุ่นก่อน".
    SEMESTER.id = '2569-2';
    assert.equal(wrapUpFor('zoonoses', 5, '1-mid', now).own, true);
  } finally {
    SEMESTER.id = was;
    delete PANIC_CARD_PAPERS['2570-1'];
  }
});

test('"this year" is the later of the timetable\'s school year and the calendar\'s, so an unmoved term labels last year\'s content from 1 August', () => {
  const was = SEMESTER.id;
  try {
    // Term 2 of 2569 never moved on: on 20 Aug and 22 Sep 2027 (the 2570 midterm) 2569's midterm content is last year's.
    SEMESTER.id = '2569-2';
    for (const iso of ['2027-08-20T10:00:00+07:00', '2027-09-22T10:00:00+07:00']) {
      assert.equal(wrapUpFor('zoonoses', 5, '1-mid', new Date(iso)).own, false, iso);
    }
    // ...while in January it is still this cohort's own term-1 content.
    assert.equal(wrapUpFor('zoonoses', 5, '1-mid', new Date('2027-01-15T10:00:00+07:00')).own, true);
    // A new term filed early in July counts from then: 2569's content is already last year's.
    SEMESTER.id = '2570-1';
    assert.equal(wrapUpFor('zoonoses', 5, '1-mid', new Date('2027-07-20T10:00:00+07:00')).own, false);
  } finally {
    SEMESTER.id = was;
  }
});
