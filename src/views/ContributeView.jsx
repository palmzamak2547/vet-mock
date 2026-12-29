// ============================================================
// ContributeView — Q submission form (4-tier review pipeline)
// ============================================================
// Any signed-in user can submit a proposed exam question. Flow:
//   TIER 0  auto-screen (DB lint + schema)
//   TIER 1  peer review — 2 verified contributors approve
//   TIER 2  Palm final review (founder queue)
//   TIER 3  publish into Q bank
//
// Lib does the heavy lifting (validation mirrored to DB, RPC
// dispatch, reputation lookup). This view is purely a form +
// "my submissions" list with live validation feedback.
// ============================================================
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import '../styles-contribute.css';
import BackBar from '../components/BackBar.jsx';
import StatePanel from '../components/StatePanel.jsx';
import { thaiError } from '../lib/errors.js';
import {
  CONTRIBUTION_SOURCE_TYPES,
  validateSubmission,
  submitProposal,
  fetchMyReputation,
  fetchMySubmissions,
  statusMeta,
  ROLE_META,
  ensureContributorRow,
  loadContributionDraft,
  saveContributionDraft,
  letterOf,
  relTime,
  LEVELS,
} from '../lib/contributions.js';
import { SUBJECTS, SUBJECTS_BY_YEAR } from '../data/curriculum.js';
import CloseButton from '../components/CloseButton.jsx';
import Caution from '../components/Caution.jsx';
import NavIcon from '../components/NavIcon.jsx';

const day = (iso) => new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });

// The way of a question, drawn: who has it at each step.
const STEPS = [['note-written', 'คุณเขียน'], ['users', 'เพื่อนตรวจ 2 คน'], ['search', 'ทีมงานตรวจ'], ['practice', 'เข้าคลังข้อสอบ']];
const Steps = () => (
  <ol className="vmx-contrib-steps">
    {STEPS.map(([icon, label]) => <li key={icon}><NavIcon name={icon} size={20} /><span>{label}</span></li>)}
  </ol>
);

const Miss = ({ of }) => (of ? <div className="vmx-contrib-miss"><Caution>{of[0]}</Caution></div> : null);

// The fields that can hold an error, in the order they stand on the page: [names in
// validateSubmission, the control's id or its group's data-field].
const FIELDS = [
  [['subject'], 'vmx-contribute-subject'],
  [['q_text'], 'vmx-contribute-question'],
  [['options', 'answer_idx'], 'options'],
  [['explain_text'], 'vmx-contribute-explanation'],
  [['source_type'], 'vmx-contribute-source-type'],
  [['source_ref'], 'vmx-contribute-source-ref'],
];
const TYPES = [{ id: 'mcq', label: 'ปรนัย' }, { id: 'tf', label: 'ถูก-ผิด' }];
const EXPLAIN_MIN = 30;

const freshAnswers = () => ({ mcq: { options: ['', ''], answer_idx: 0 }, tf: { options: ['ถูก', 'ผิด'], answer_idx: 0 } });

// ─── Empty payload factory ─────────────────────────────────────
function emptyPayload(defaultYear = 4) {
  return {
    year: defaultYear,
    subject: '',
    topic: '',
    q_type: 'mcq',
    q_text: '',
    options: ['', ''],
    answer_idx: 0,
    explain_text: '',
    difficulty: 3,
    source_type: '',
    source_ref: '',
    contributor_note: '',
  };
}

export default function ContributeView({ goHome, setView, user, selectedYear = 4 }) {
  // ─── Auth gate ───────────────────────────────────────────────
  // The form's hooks live in ContributeForm. App renders this view with no
  // user gate, so a sign-out on this page (or in another tab) re-renders the
  // same instance with user = null; returning here before the form's hooks
  // made React throw "Rendered fewer hooks than expected".
  if (user) return <ContributeForm goHome={goHome} setView={setView} user={user} selectedYear={selectedYear} />;
  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero">
        <h1><em>ส่งคำถาม</em>เข้าคลัง</h1>
      </div>
      <Steps />
      <div className="vmx-config-panel vmx-contrib-gate">
        <p>เข้าสู่ระบบด้วยบัญชี VetMock ก่อน แล้วส่งคำถามได้เลย</p>
        <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => setView && setView('auth')}>เข้าสู่ระบบเพื่อส่งคำถาม</button>
      </div>
    </>
  );
}

function ContributeForm({ goHome, setView, user, selectedYear = 4 }) {
  // ─── Form state ─────────────────────────────────────────────
  const [draft] = useState(loadContributionDraft);
  const [payload, setPayload] = useState(() => ({ ...emptyPayload(selectedYear), ...draft }));
  const [restored, setRestored] = useState(Boolean(draft));
  useEffect(() => { saveContributionDraft(payload); }, [payload]);
  const formRef = useRef(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');
  const [warningsDismissed, setWarningsDismissed] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // ─── Reputation + submissions ───────────────────────────────
  const [rep, setRep] = useState(null);
  const [mySubs, setMySubs] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [loadingSubs, setLoadingSubs] = useState(true);
  const [loadError, setLoadError] = useState('');

  const toastTimerRef = useRef(null);
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const refreshAll = useCallback(async () => {
    setLoadingSubs(true);
    setLoadError('');
    try {
      await ensureContributorRow();
      const [r, s] = await Promise.all([fetchMyReputation(), fetchMySubmissions(20)]);
      setRep(r);
      setMySubs(s || []);
    } catch (e) {
      // A failed lookup used to fall through to the same screen as a brand-new
      // contributor: score 0, approved 0, "ยังไม่มีคำถามที่ส่ง". Someone with
      // fifteen questions in review read that as their record being wiped,
      // and nothing offered a retry. Keep what we already had on screen and
      // say that the refresh failed instead.
      console.warn('[contribute] refresh failed', e);
      setLoadError(thaiError(e, 'โหลดข้อมูลการส่งคำถามไม่สำเร็จ ลองใหม่อีกครั้ง'));
    } finally {
      setLoadingSubs(false);
    }
  }, []);

  useEffect(() => { refreshAll(); }, [refreshAll]);

  // ─── Derived: subject options + topic options ───────────────
  const subjectOptions = useMemo(
    () => (SUBJECTS_BY_YEAR[payload.year] || []),
    [payload.year]
  );
  const currentSubject = useMemo(
    () => subjectOptions.find((s) => s.id === payload.subject),
    [subjectOptions, payload.subject]
  );
  const topicOptions = currentSubject?.topics || [];

  // ─── Live validation ─────────────────────────────────────────
  const validation = useMemo(() => validateSubmission(payload), [payload]);
  // A field asks for its answer once the student has left it, with the ones above it: a form
  // nobody had typed in opened on five red lines. The line above the send button counts all of them.
  const [passed, setPassed] = useState(-1);
  const leaveField = (e) => {
    const at = FIELDS.findIndex(([, id]) => e.target.id === id || e.target.closest?.(`[data-field="${id}"]`));
    setPassed((p) => Math.max(p, at));
  };
  const errorByField = useMemo(() => {
    const map = {};
    const later = new Set(FIELDS.slice(passed + 1).flatMap(([names]) => names));
    for (const e of validation.errors) {
      if (later.has(e.field.replace(/\[\d+\]$/, ''))) continue;
      if (!map[e.field]) map[e.field] = [];
      map[e.field].push(e.msg);
    }
    return map;
  }, [validation.errors, passed]);

  // ─── Patch helper ────────────────────────────────────────────
  const patch = (next) => { setPayload((p) => ({ ...p, ...next })); setRestored(false); };
  // Each kind keeps its own options and its own right answer while the other one is shown.
  const kinds = useRef(freshAnswers());
  const pickType = (id) => {
    if (id === payload.q_type) return;
    kinds.current[payload.q_type] = { options: payload.options, answer_idx: payload.answer_idx };
    patch({ q_type: id, ...kinds.current[id] });
  };

  // ─── Option ops ──────────────────────────────────────────────
  const setOption = (i, val) => {
    const next = [...payload.options];
    next[i] = val;
    patch({ options: next });
  };
  const addOption = () => {
    if (payload.options.length >= 6) return;
    patch({ options: [...payload.options, ''] });
  };
  const removeOption = (i) => {
    if (payload.options.length <= 2) return;
    const next = payload.options.filter((_, idx) => idx !== i);
    let nextAnswer = payload.answer_idx;
    // The right answer itself was taken out: the student says which one it is now, never A by default.
    if (nextAnswer === i) nextAnswer = -1;
    else if (nextAnswer > i) nextAnswer -= 1;
    patch({ options: next, answer_idx: nextAnswer });
  };

  // ─── Submit handler ──────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!validation.canSubmit) {
      // The button answers: every field that lacks something says so, and the first one is brought to the thumb.
      setPassed(FIELDS.length);
      const at = FIELDS.find(([names]) => validation.errors.some((x) => names.includes(x.field.replace(/\[\d+\]$/, ''))))?.[1];
      const box = formRef.current?.querySelector(at ? `#${at}, [data-field="${at}"]` : '.vmx-contrib-lint');
      box?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      (box?.matches('input, select, textarea') ? box : [...(box?.querySelectorAll('input[type="text"]') || [])].find((f) => !f.value.trim()))?.focus({ preventScroll: true });
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitProposal(payload);
      setPayload(emptyPayload(payload.year));
      kinds.current = freshAnswers();
      setPassed(-1);
      setWarningsDismissed(false);
      // Toast
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast('ส่งแล้ว คำถามอยู่ในคิวตรวจ');
      toastTimerRef.current = setTimeout(() => setToast(''), 4500);
      // Refresh "my submissions" + reputation (count bumps)
      refreshAll();
    } catch (err) {
      console.error('[contribute] submit failed', err);
      // err.message here can be an internal code ('NOT_SIGNED_IN') or a raw
      // PostgREST/Postgres string — neither is readable or actionable.
      setSubmitError(/not_signed_in|jwt|auth/i.test(err?.message || '')
        ? 'ต้องเข้าสู่ระบบก่อนจึงจะส่งคำถามได้'
        : thaiError(err, 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง'));
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────────
  const role = (rep?.role && ROLE_META[rep.role]) || ROLE_META.contributor;
  const showWarnings = validation.warnings.length > 0 && !warningsDismissed;
  const missing = FIELDS.map(([names]) => validation.errors.some((e) => names.includes(e.field.replace(/\[\d+\]$/, ''))));
  const left = missing.filter(Boolean).length;
  const short = EXPLAIN_MIN - payload.explain_text.length;
  const tf = payload.q_type === 'tf';

  return (
    <div className="vmx-form-page vmx-contrib">
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero">
        <h1><em>ส่งคำถาม</em>เข้าคลัง</h1>
      </div>
      <Steps />
      <p className="vmx-contrib-me" aria-busy={loadingSubs && !rep}>
        <span style={{ color: role.color }}><NavIcon name={role.icon} size={18} /><b>{role.label}</b></span>
        {!(loadError && !rep) && <><span>{`คะแนน ${rep?.score ?? 0}`}</span><span>{`ผ่านแล้ว ${rep?.approved_count ?? 0} ข้อ`}</span></>}
      </p>

      <div className="vmx-config-panel">
        {restored && <p className="vmx-draft-kept" role="status">กู้คืนข้อที่พิมพ์ค้างไว้ให้แล้ว แก้ต่อหรือส่งได้เลย</p>}
        <form ref={formRef} onSubmit={handleSubmit} onBlur={leaveField} noValidate>
          <div className="vmx-contrib-row">
            <div className="vmx-form-group">
              <label htmlFor="vmx-contribute-year">ชั้นปี</label>
              <select id="vmx-contribute-year" value={payload.year} onChange={(e) => patch({ year: Number(e.target.value), subject: '', topic: '' })}>
                {[1, 2, 3, 4, 5, 6].map((y) => <option key={y} value={y}>{`ปี ${y}`}</option>)}
              </select>
            </div>
            <div className="vmx-form-group">
              <label htmlFor="vmx-contribute-subject">วิชา</label>
              <select id="vmx-contribute-subject" value={payload.subject} onChange={(e) => patch({ subject: e.target.value, topic: '' })}>
                <option value="">เลือกวิชา</option>
                {subjectOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <Miss of={errorByField.subject} />
            </div>
          </div>

          {topicOptions.length > 0 && (
            <div className="vmx-form-group">
              <label htmlFor="vmx-contribute-topic">หัวข้อ <small>ไม่ใส่ก็ได้</small></label>
              <select id="vmx-contribute-topic" value={payload.topic} onChange={(e) => patch({ topic: e.target.value })}>
                <option value="">ไม่ระบุ</option>
                {topicOptions.map((topic) => <option key={topic.id} value={topic.id}>{topic.label}</option>)}
              </select>
            </div>
          )}

          <div className="vmx-form-group">
            <label htmlFor="vmx-contribute-question">คำถาม {payload.q_text.length > 1500 && <small>{`${payload.q_text.length}/2000`}</small>}</label>
            <textarea id="vmx-contribute-question" rows={3} value={payload.q_text} maxLength={2000}
              onChange={(e) => patch({ q_text: e.target.value.slice(0, 2000) })}
              placeholder="เช่น Doberman เพศผู้ 7 ปี เป็นลมตอนออกกำลังกาย echo พบหัวใจห้องล่างซ้ายโต วินิจฉัยว่าอะไร" />
            <Miss of={errorByField.q_text} />
          </div>

          <div className="vmx-form-group" role="group" aria-labelledby="vmx-contribute-options-label" data-field="options">
            <div className="vmx-contrib-options-head">
              <span id="vmx-contribute-options-label">คำตอบ <small>แตะตัวอักษรของข้อที่ถูก</small></span>
              <span className="vmx-contrib-type" role="group" aria-label="รูปแบบคำถาม">
                {TYPES.map((kind) => <button key={kind.id} type="button" aria-pressed={payload.q_type === kind.id} onClick={() => pickType(kind.id)}>{kind.label}</button>)}
              </span>
            </div>
            <ul className="vmx-contrib-options">
              {payload.options.map((opt, i) => {
                const letter = tf ? ['ถ', 'ผ'][i] : letterOf(i);
                return (
                  <li key={i} className={payload.answer_idx === i ? 'is-right' : undefined}>
                    <label className="vmx-contrib-key">
                      <input type="radio" name="vmx-contribute-answer" checked={payload.answer_idx === i} onChange={() => patch({ answer_idx: i })} aria-label={tf ? ['ข้อความนี้ถูก', 'ข้อความนี้ผิด'][i] : `ข้อ ${letter} คือคำตอบที่ถูก`} />
                      <span aria-hidden="true">{payload.answer_idx === i ? <NavIcon name="check" size={20} /> : letter}</span>
                    </label>
                    {tf ? <span className="vmx-contrib-fixed">{['ข้อความนี้ถูก', 'ข้อความนี้ผิด'][i]}</span> : (
                      <input type="text" value={opt} onChange={(e) => setOption(i, e.target.value)} maxLength={500}
                        aria-label={`ข้อความตัวเลือก ${letter}`} placeholder={`ตัวเลือก ${letter}`} />
                    )}
                    {!tf && payload.options.length > 2 && <CloseButton onClick={() => removeOption(i)} label={`ลบตัวเลือก ${letter}`} />}
                  </li>
                );
              })}
            </ul>
            {!tf && payload.options.length < 6 && <button type="button" onClick={addOption} className="vmx-btn vmx-btn-ghost vmx-btn-sm">เพิ่มตัวเลือก</button>}
            <Miss of={payload.options.map((_, i) => errorByField[`options[${i}]`]).find(Boolean) || errorByField.options || errorByField.answer_idx} />
          </div>

          <div className="vmx-form-group">
            <label htmlFor="vmx-contribute-explanation">อธิบายเฉลย {payload.explain_text && short > 0 && <small>{`อีก ${short} ตัวอักษร`}</small>}</label>
            <textarea id="vmx-contribute-explanation" rows={4} value={payload.explain_text} maxLength={5000}
              onChange={(e) => patch({ explain_text: e.target.value.slice(0, 5000) })}
              placeholder="ข้อนี้ถูกเพราะอะไร ข้ออื่นผิดตรงไหน" />
            <Miss of={errorByField.explain_text} />
          </div>

          <div className="vmx-form-group">
            <label htmlFor="vmx-contribute-difficulty">ความยาก <small>{LEVELS[payload.difficulty]}</small></label>
            <input id="vmx-contribute-difficulty" className="vmx-contrib-level" type="range" min={1} max={5} step={1} value={payload.difficulty}
              aria-valuetext={LEVELS[payload.difficulty]} onChange={(e) => patch({ difficulty: Number(e.target.value) })} />
          </div>

          <div className="vmx-contrib-row is-source">
            <div className="vmx-form-group">
              <label htmlFor="vmx-contribute-source-type">มาจาก</label>
              <select id="vmx-contribute-source-type" value={payload.source_type} onChange={(e) => patch({ source_type: e.target.value })}>
                <option value="">เลือกแหล่งที่มา</option>
                {CONTRIBUTION_SOURCE_TYPES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <Miss of={errorByField.source_type} />
            </div>
            <div className="vmx-form-group">
              <label htmlFor="vmx-contribute-source-ref">ตรงไหน</label>
              <input id="vmx-contribute-source-ref" type="text" value={payload.source_ref} maxLength={300}
                onChange={(e) => patch({ source_ref: e.target.value.slice(0, 300) })} placeholder="เช่น สัปดาห์ 3 หน้า 12" />
              <Miss of={errorByField.source_ref} />
            </div>
          </div>

          <div className="vmx-form-group">
            <label htmlFor="vmx-contribute-note">ฝากถึงคนตรวจ <small>ไม่ใส่ก็ได้</small></label>
            <textarea id="vmx-contribute-note" rows={2} value={payload.contributor_note} maxLength={1000}
              onChange={(e) => patch({ contributor_note: e.target.value.slice(0, 1000) })} placeholder="เช่น ไม่แน่ใจข้อ C ช่วยดูให้หน่อย" />
          </div>

          {errorByField.academic_safety && (
            <div className="vmx-contrib-lint is-stop">
              <Caution><b>แก้คำเหล่านี้ก่อนส่ง</b></Caution>
              <ul>{errorByField.academic_safety.map((m, i) => <li key={i}>{m}</li>)}</ul>
            </div>
          )}
          {showWarnings && (
            <div className="vmx-contrib-lint">
              <div className="vmx-contrib-lint-head"><b>{`ข้อสังเกต ${validation.warnings.length} จุด`}</b><CloseButton onClick={() => setWarningsDismissed(true)} label="ปิดข้อสังเกต" /></div>
              <ul>{validation.warnings.map((w, i) => <li key={i}>{w.msg}</li>)}</ul>
            </div>
          )}
          {submitError && <div className="vmx-contrib-lint is-stop" role="alert"><Caution>{submitError}</Caution></div>}

          <div className="vmx-contrib-send">
            <div className="vmx-contrib-left">
              <span aria-hidden="true">{missing.map((gone, i) => <i key={FIELDS[i][1]} className={gone ? undefined : 'is-done'} />)}</span>
              <span role="status">{toast || (left > 0 ? `เหลืออีก ${left} ช่อง` : validation.canSubmit ? 'ครบแล้ว ส่งได้เลย' : 'มีคำที่ต้องแก้ก่อนส่ง')}</span>
            </div>
            <button type="submit" className="vmx-btn vmx-btn-primary" disabled={submitting}>{submitting ? 'กำลังส่ง' : 'ส่งคำถามให้ทีมตรวจ'}</button>
          </div>
        </form>
      </div>

      <section className="vmx-contrib-mine" aria-labelledby="vmx-contrib-mine-title">
        <h2 id="vmx-contrib-mine-title">คำถามที่ส่งไปแล้ว</h2>
        {loadError && !loadingSubs && (
          <StatePanel kind="error" title="โหลดคำถามที่ส่งไม่สำเร็จ" body={loadError} actionLabel="ลองอีกครั้ง" onAction={refreshAll} />
        )}
        {mySubs.length === 0 && !(loadError && !loadingSubs) && <p>{loadingSubs ? 'กำลังโหลด' : 'ยังไม่มี ส่งข้อแรกจากด้านบนได้เลย'}</p>}
        {mySubs.length > 0 && <ul>{mySubs.map((s) => <Sent key={s.id} s={s} open={expandedId === s.id} onToggle={() => setExpandedId(expandedId === s.id ? null : s.id)} />)}</ul>}
      </section>
    </div>
  );
}

const logLine = (line) => (typeof line === 'string' ? line : (line?.msg || JSON.stringify(line)));

/** One question sent: how far it is along the four steps, and the whole of it when opened. */
function Sent({ s, open, onToggle }) {
  const meta = statusMeta(s.status);
  const subject = SUBJECTS.find((x) => x.id === s.subject);
  const topic = subject?.topics?.find((x) => x.id === s.topic);
  const log = Array.isArray(s.screen_log) ? s.screen_log : [];
  const why = meta.ok === false ? [s.rejection_reason, ...log.map(logLine)].filter(Boolean) : [];
  return (
    <li className={open ? 'is-open' : undefined}>
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <span className="vmx-contrib-status" style={{ color: meta.color }}><NavIcon name={meta.icon} size={16} /><b>{meta.label}</b></span>
        <span className="vmx-contrib-when">{relTime(s.created_at)}</span>
        <span className="vmx-turn" aria-hidden="true" />
        <span className="vmx-contrib-q" translate="no">{s.q_text}</span>
        <span className="vmx-contrib-way" aria-hidden="true" style={{ '--way': meta.color }}>{STEPS.map(([icon], i) => <i key={icon} className={i < meta.step ? 'is-done' : undefined} />)}</span>
      </button>
      {why.length > 0 && <ul className="vmx-contrib-why">{(open ? why : why.slice(0, 2)).map((line, i) => <li key={i} translate="no">{line}</li>)}</ul>}
      {open && (
        <dl>
          {subject && <div><dt>วิชา</dt><dd>{subject.name}{topic && <>, {topic.label}</>}</dd></div>}
          <div><dt>ส่งเมื่อ</dt><dd>{day(s.created_at)}</dd></div>
          {s.reviewed_at && <div><dt>ตรวจเมื่อ</dt><dd>{day(s.reviewed_at)}</dd></div>}
          {s.approved_at && <div><dt>ผ่านเมื่อ</dt><dd>{day(s.approved_at)}</dd></div>}
        </dl>
      )}
    </li>
  );
}
