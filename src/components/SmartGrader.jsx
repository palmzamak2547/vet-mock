import { useState, useEffect, useMemo, useRef } from 'react';
import AiGradePanel from './AiGradePanel.jsx';
import NavIcon from './NavIcon.jsx';
import { keywordCoverage } from './AnswerReveal.jsx';
import { langOf } from '../lib/content-lang.js';
import { reportFailure } from '../lib/report-failure.js';
import { isPlainObject, readStoredJson } from '../lib/stored-json.js';

// Said under the grader when the browser refused to keep its ticks or the
// prediction: they would be gone the next time this question opens.
export const GRADE_NOT_SAVED = 'คะแนนที่ตรวจไว้ยังไม่ได้บันทึกในเครื่อง เบราว์เซอร์นี้เก็บข้อมูลไม่ได้ (พื้นที่เต็มหรือปิดการเก็บข้อมูลไว้) ลบไฟล์ที่ไม่ใช้ในคลังเอกสาร หรือเปิดการเก็บข้อมูลของเว็บนี้ แล้วลองอีกครั้ง';

// ============================================================
// SmartGrader: marking a written answer by hand, on the page of answers
// ============================================================
// What the page can count, then what only the student can judge:
//
//   1) The answer's own words against the key's: which keywords it holds
//      (keywordCoverage in AnswerReveal.jsx, the rule of the exam screen).
//      Where there is a passage, the stretches taken over word for word; for
//      an essay, its length against the target and the caps.
//   2) The marks. A short answer has two criteria, each not yet, partly or
//      in full. An essay has the course's 15 points (7 + 5 + 3), one tick a
//      criterion, less what its length costs.
//   3) For an essay, a guess before the marking, and over three or more of
//      them which way the guesses lean.
//
// Kept per question in localStorage: vmx-grade-<qid> →
// { checks, shortGrade, predicted, predictedSubmitted }, and across essays
// vmx-grade-calibration → [{ qid, predicted, actual, max, ts }].
// ============================================================

// The course's scheme for the final's essay. `id` and `cat` name a tick in what
// is already stored, so they stay as they were first written.
const ESSAY_RUBRIC = [
  { cat: 'Content', name: 'เนื้อหา', max: 7, items: [
    { id: 'Topic sentence paraphrases main idea', name: 'ประโยคแรกบอกใจความหลักด้วยคำของตัวเอง', pts: 1 },
    { id: 'All major supporting details covered', name: 'มีรายละเอียดสำคัญครบ', pts: 3 },
    { id: 'Captures author\'s key argument/conclusion', name: 'จับข้อสรุปของผู้เขียนได้', pts: 1 },
    { id: 'No personal opinion or new info added', name: 'ไม่ใส่ความเห็นหรือข้อมูลใหม่ของตัวเอง', pts: 1 },
    { id: 'Cites source ("In the article by [Author]...")', name: 'บอกว่าสรุปจากบทความไหน เช่น In the article by …', pts: 1 },
  ]},
  { cat: 'Organization & Grammar', name: 'การเรียบเรียงและไวยากรณ์', max: 5, items: [
    { id: 'Logical paragraph flow', name: 'เรียงเรื่องต่อกันเป็นลำดับ', pts: 2 },
    { id: 'Transitions used (However / Moreover / On the other hand)', name: 'ใช้คำเชื่อมประโยค เช่น However, In addition', pts: 1 },
    { id: 'Subject-verb / tense consistency', name: 'ประธาน กริยา และ tense ตรงกันทั้งเรื่อง', pts: 1 },
    { id: 'Spelling and punctuation acceptable', name: 'สะกดคำและใช้เครื่องหมายถูกต้อง', pts: 1 },
  ]},
  { cat: 'Paraphrasing', name: 'เขียนใหม่ด้วยคำของตัวเอง', max: 3, items: [
    { id: 'Synonyms used (not lifted vocabulary)', name: 'ใช้คำอื่นแทนคำในบทความ', pts: 1 },
    { id: 'Sentence structure changed (not just word swap)', name: 'เปลี่ยนโครงสร้างประโยค ไม่ใช่แค่สลับคำ', pts: 1 },
    { id: 'Source explicitly cited (in-text reference)', name: 'อ้างอิงที่มาไว้ในเนื้อความ', pts: 1 },
  ]},
];
const ESSAY_MAX = ESSAY_RUBRIC.reduce((s, g) => s + g.max, 0);
const tickOf = (group, item) => `${group.cat}::${item.id}`;

const SHORT_RUBRIC = ['ใจความหลัก', 'ศัพท์เฉพาะและรายละเอียด'];
const SHORT_MARKS = [[0, 'ยัง'], [0.5, 'บางส่วน'], [1, 'ครบถ้วน']];

const words = (s) => (s || '').toLowerCase().replace(/[^a-z0-9฀-๿\s]/g, ' ').split(/\s+/).filter((x) => x.length > 1);

// Find longest runs of ≥minWords consecutive words from the
// passage that appear verbatim in the answer. Naïve O(n·m·k)
// but answers ≤200 words and passages ≤800 words make it cheap.
function copyDetector(passage, answer, minWords = 6) {
  const aw = words(answer);
  const pw = words(passage);
  if (aw.length < minWords || pw.length < minWords) return [];
  const out = [];
  let i = 0;
  while (i <= aw.length - minWords) {
    let bestLen = 0;
    for (let j = 0; j <= pw.length - minWords; j++) {
      let k = 0;
      while (i + k < aw.length && j + k < pw.length && aw[i + k] === pw[j + k]) k++;
      if (k > bestLen) bestLen = k;
    }
    if (bestLen >= minWords) {
      out.push(aw.slice(i, i + bestLen).join(' '));
      i += bestLen;
    } else {
      i++;
    }
  }
  return out;
}

export default function SmartGrader({ q, userAnswer }) {
  const isEssay = q.type === 'essay';
  const ans = typeof userAnswer === 'string' ? userAnswer.trim() : '';
  const wordCount = ans ? ans.split(/\s+/).length : 0;
  const target = q.target_words || 150;
  const softMax = q.soft_max_words || 180;
  const hardMax = q.hard_max_words || 200;

  const coverage = useMemo(() => keywordCoverage(ans, q.keywords, q.original?.keywords), [ans, q.keywords, q.original]);
  const copied = useMemo(() => copyDetector(q.passage, ans, isEssay ? 6 : 4), [q.passage, ans, isEssay]);

  // Per-question saved state
  const storageKey = `vmx-grade-${q.id}`;
  const [checks, setChecks] = useState({});
  const [predicted, setPredicted] = useState('');
  const [predictedSubmitted, setPredictedSubmitted] = useState(false);
  const [shortGrade, setShortGrade] = useState({});
  // Which of the two writes the browser last refused. Each failure is counted
  // once, when a write that worked starts failing, not on every tick after it.
  const [notSaved, setNotSaved] = useState(false);
  const failedRef = useRef({ grade: false, calibration: false });
  // A calibration history that cannot be read is not a refused save: counted once, never said.
  const unreadRef = useRef(false);
  const noteSave = (part, error) => {
    const failed = error != null;
    if (failedRef.current[part] === failed) return;
    failedRef.current = { ...failedRef.current, [part]: failed };
    if (failed) reportFailure('save', error);
    setNotSaved(failedRef.current.grade || failedRef.current.calibration);
  };

  useEffect(() => {
    const saved = readStoredJson(storageKey, {}, { accept: isPlainObject });
    setChecks(saved.checks || {});
    setShortGrade(saved.shortGrade || {});
    setPredicted(saved.predicted ?? '');
    setPredictedSubmitted(!!saved.predictedSubmitted);
  }, [storageKey]);

  // Debounced autosave — 400ms so a fast-typing prediction field
  // doesn't trigger a synchronous JSON.stringify + setItem on every
  // keystroke. The rubric checkbox toggles still feel instant because
  // the state update + visual feedback is unrelated to the write.
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ checks, shortGrade, predicted, predictedSubmitted }));
        noteSave('grade', null);
      } catch (error) { noteSave('grade', error); }
    }, 400);
    return () => clearTimeout(id);
  }, [storageKey, checks, shortGrade, predicted, predictedSubmitted]);

  const maxScore = isEssay ? ESSAY_MAX : SHORT_RUBRIC.length;
  const penalty = !isEssay ? 0 : wordCount > hardMax ? 2 : wordCount > softMax ? 1 : 0;
  const marked = isEssay
    ? ESSAY_RUBRIC.reduce((s, g) => s + earnedIn(g, checks), 0)
    : SHORT_RUBRIC.reduce((s, _, i) => s + (Number(shortGrade[i]) || 0), 0);
  const total = Math.max(0, marked - penalty);
  const touched = Object.keys(checks).length + Object.keys(shortGrade).length > 0;

  // The guess and what the marking came to go to one list keyed by qid, so
  // marking the same essay again changes its entry instead of adding one.
  useEffect(() => {
    if (!isEssay || !predictedSubmitted || !touched) return;
    let arr;
    try {
      arr = JSON.parse(localStorage.getItem('vmx-grade-calibration') || '[]');
      if (!Array.isArray(arr)) throw new TypeError('calibration history is not a list');
    } catch (error) {
      if (!unreadRef.current) { unreadRef.current = true; reportFailure('load', error); }
      return;
    }
    try {
      const idx = arr.findIndex((e) => e.qid === q.id);
      const entry = { qid: q.id, predicted: parseFloat(predicted), actual: total, max: maxScore, ts: Date.now() };
      if (idx >= 0) arr[idx] = entry; else arr.push(entry);
      // Cap history at 50 most recent
      const trimmed = arr.slice(-50);
      localStorage.setItem('vmx-grade-calibration', JSON.stringify(trimmed));
      noteSave('calibration', null);
    } catch (error) { noteSave('calibration', error); }
  }, [isEssay, predictedSubmitted, touched, total, predicted, q.id, maxScore]);

  // Which way the guesses lean, over the essays marked before this one: read
  // when the guess is made, not again on every tick.
  const lean = useMemo(() => {
    if (!predictedSubmitted) return null;
    const past = readStoredJson('vmx-grade-calibration', [], { accept: Array.isArray })
      .filter((e) => e?.max === maxScore && e.qid !== q.id && Number.isFinite(e.predicted - e.actual));
    return past.length < 3 ? null : { count: past.length, by: past.reduce((s, e) => s + e.predicted - e.actual, 0) / past.length };
  }, [predictedSubmitted, maxScore, q.id]);

  if (!ans) return null;
  return (
    <section className="vmx-mark-own" aria-label="ตรวจคำตอบของคุณ">
      {coverage && (
        <div>
          <Head title="คำสำคัญในเฉลย" note={`พบ ${coverage.found.length} จาก ${coverage.found.length + coverage.missing.length}`} />
          <ul className="vmx-kw-list" lang={langOf(q.keywords.join(' '))}>
            {[...coverage.found, ...coverage.missing].map((kw, i) => (
              <li key={kw} className={i < coverage.found.length ? 'is-found' : 'is-missing'}>{i < coverage.found.length && <NavIcon name="check" size={14} />}{kw}</li>
            ))}
          </ul>
        </div>
      )}
      {(isEssay || copied.length > 0) && (
        <div className="vmx-mark-facts">
          {isEssay && <p><b>{`ความยาว ${wordCount} คำ`}</b> <span>{lengthNote(wordCount, { target, softMax, hardMax })}</span></p>}
          {copied.length > 0
            ? <p><b>{`ยกมาจากเนื้อเรื่องทั้งท่อน ${copied.length} ช่วง`}</b> <q lang="en">{copied[0].length > 60 ? `${copied[0].slice(0, 60)}…` : copied[0]}</q></p>
            : q.passage && <p>ไม่มีช่วงที่ยกมาจากเนื้อเรื่องทั้งท่อน</p>}
        </div>
      )}
      {isEssay && (
        <Guess
          value={predicted} onChange={setPredicted} made={predictedSubmitted} max={maxScore} lean={lean}
          onMake={(e) => {
            e.preventDefault();
            const n = parseFloat(predicted);
            if (n >= 0 && n <= maxScore) setPredictedSubmitted(true);
          }}
        />
      )}
      <div>
        <Head title="ให้คะแนนตัวเอง" note={touched ? `${total} จาก ${maxScore} คะแนน` : ''} />
        {isEssay
          ? <EssayMarks checks={checks} setChecks={setChecks} penalty={penalty} />
          : <ShortMarks grade={shortGrade} setGrade={setShortGrade} />}
        {notSaved && <p role="alert" className="vmx-mark-alert">{GRADE_NOT_SAVED}</p>}
      </div>
      {/* A second opinion, asked for, and last on purpose: a score handed over
          before the student has judged their own answer replaces the thinking
          instead of checking it. Never fires on its own. */}
      <AiGradePanel q={q} userAnswer={ans} />
    </section>
  );
}

const Head = ({ title, note }) => <div className="vmx-mark-head"><b>{title}</b><span role="status">{note}</span></div>;

const earnedIn = (group, checks) => group.items.reduce((s, it) => s + (checks[tickOf(group, it)] ? it.pts : 0), 0);

function lengthNote(count, { target, softMax, hardMax }) {
  if (count > hardMax) return `เกิน ${hardMax} คำ หัก 2 คะแนน`;
  if (count > softMax) return `เกิน ${softMax} คำ หัก 1 คะแนน`;
  if (count > target) return `เกินเป้า ${target} คำ แต่ยังไม่ถูกหัก`;
  if (count < target * 0.6) return `สั้นกว่าเป้า ${target} คำอยู่มาก`;
  return `เป้า ${target} คำ`;
}

function Guess({ value, onChange, made, onMake, max, lean }) {
  if (!made) {
    return (
      <form className="vmx-mark-guess" onSubmit={onMake}>
        <label>
          <b>ทายคะแนนก่อนตรวจ</b>
          <input type="number" inputMode="decimal" min={0} max={max} step={0.5} required value={value} onChange={(e) => onChange(e.target.value)} placeholder={`0-${max}`} />
        </label>
        <button type="submit" className="vmx-btn vmx-btn-ghost vmx-btn-sm">ทายเลย</button>
      </form>
    );
  }
  return (
    <p className="vmx-mark-guessed">
      <b>{`ทายไว้ ${value} คะแนน`}</b>
      {lean && <span>{Math.abs(lean.by) < 0.5
        ? `${lean.count} เรื่องที่ผ่านมาทายได้ใกล้มาก`
        : lean.by > 0
          ? `${lean.count} เรื่องที่ผ่านมามักทายสูงไป ${lean.by.toFixed(1)} คะแนน`
          : `${lean.count} เรื่องที่ผ่านมามักทายต่ำไป ${(-lean.by).toFixed(1)} คะแนน`}</span>}
    </p>
  );
}

function EssayMarks({ checks, setChecks, penalty }) {
  return (
    <>
      {ESSAY_RUBRIC.map((g) => (
        <fieldset key={g.cat} className="vmx-mark-group">
          <legend>{g.name} <span>{`${earnedIn(g, checks)} จาก ${g.max}`}</span></legend>
          {g.items.map((it) => {
            const key = tickOf(g, it);
            return (
              <label key={key} className="vmx-mark-row">
                <input type="checkbox" checked={!!checks[key]} onChange={() => setChecks((c) => ({ ...c, [key]: !c[key] }))} />
                <span>{it.name}</span>
                <small>{`${it.pts} คะแนน`}</small>
              </label>
            );
          })}
        </fieldset>
      ))}
      {penalty > 0 && <p className="vmx-mark-alert">{`หักเพราะยาวเกิน ${penalty} คะแนน`}</p>}
    </>
  );
}

function ShortMarks({ grade, setGrade }) {
  return SHORT_RUBRIC.map((name, i) => (
    <div key={name} className="vmx-mark-short" role="group" aria-label={name}>
      <span>{name}</span>
      <div className="vmx-mark-seg">
        {SHORT_MARKS.map(([v, label]) => (
          <button key={v} type="button" aria-pressed={grade[i] === v} onClick={() => setGrade((g) => ({ ...g, [i]: v }))}>{label}</button>
        ))}
      </div>
    </div>
  ));
}
