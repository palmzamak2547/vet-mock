import BackBar from '../components/BackBar.jsx';
import Mochi from '../components/Mochi.jsx';
import NavIcon from '../components/NavIcon.jsx';
import { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { SUBJECTS } from '../data/questions.js';
import { yearForSubject } from '../data/curriculum.js';
import { downloadJSON } from '../hooks/utils.js';
import { confirmDialog, alertDialog, promptDialog } from '../lib/dialog.js';
import { parseCustomQuestion, USER_DATA_IMPORT_MAX_BYTES } from '../lib/user-data-schema.js';
import { loadOwnQuestionDraft, optionRows, ownQuestionParts, saveOwnQuestionDraft } from '../lib/own-question.js';
import { firstSubject, subjectShelves } from '../lib/subject-shelves.js';
import { assignCustomQuestionIds } from '../lib/custom-question-ids.js';
import { thaiError } from '../lib/errors.js';
import { EMPTY_ART } from '../data/art.js';
import EmptyState from '../components/EmptyState.jsx';
import QuestionPaper, { paperTitle } from '../components/QuestionPaper.jsx';
import { printDocument } from '../lib/print-document.js';
import OwnQuestionList, { CourseSheet, ownCourses, PaperSheet, PickBar, Tool, TYPE_NAME } from '../components/OwnQuestionList.jsx';
import { useBackCloses } from '../hooks/useBackCloses.js';
import '../styles-own-questions.css';

export default function QuestionManagerView({ customQuestions, setCustomQuestions, appendQuestions, goHome, selectedYear = null, ownerId = null }) {
  const mountedRef = useRef(true);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);
  const [draft] = useState(() => loadOwnQuestionDraft(ownerId, customQuestions));
  const [restored, setRestored] = useState(Boolean(draft));
  const [showForm, setShowForm] = useState(Boolean(draft));
  const [editingId, setEditingId] = useState(draft ? draft.id : null);
  const [formData, setFormData] = useState(() => draft?.form || initForm());
  // The form as it was opened: what differs from it is the student's typing. null: all of a restored draft is.
  const openedRef = useRef(draft ? null : JSON.stringify(formData));
  const typed = showForm && JSON.stringify(formData) !== openedRef.current;
  useEffect(() => { saveOwnQuestionDraft(ownerId, typed ? formData : null, editingId); }, [ownerId, typed, formData, editingId]);
  // The form opens at its top, and the list comes back where it was left, or at the question just added.
  const listRef = useRef(null);
  const listYRef = useRef(null);
  useLayoutEffect(() => {
    if (showForm) { window.scrollTo(0, 0); return; }
    if (listYRef.current === null) return;
    if (listYRef.current === 'added') listRef.current?.querySelector('.is-new')?.scrollIntoView({ block: 'center' });
    else window.scrollTo(0, listYRef.current);
    listYRef.current = null;
  }, [showForm]);
  const [added, setAdded] = useState(false);
  const append = incoming => appendQuestions ? appendQuestions(incoming)
    : setCustomQuestions(prev => [...prev, ...assignCustomQuestionIds(incoming, prev)]);

  // Picking questions to print, tag, move or delete. Back ends it, as the cross does.
  const picking = useBackCloses();
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [lastSelectedId, setLastSelectedId] = useState(null); // for shift-click range
  const [showSubjectPicker, setShowSubjectPicker] = useState(false);
  // The question set on paper: the choice of form, then the paper itself,
  // mounted only while the print window is open.
  const [printSheet, setPrintSheet] = useState(false);
  const [paperForm, setPaperForm] = useState('paper');
  const [paper, setPaper] = useState(null);
  const startPrint = async () => {
    const chosen = selectedIds.size ? customQuestions.filter(q => selectedIds.has(q.id)) : customQuestions;
    if (!chosen.length) return;
    const { title, subject } = paperTitle(chosen);
    const date = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
    setPaper({ questions: chosen, form: paperForm });
    setPrintSheet(false);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      await printDocument('questions', { head: [title, subject].filter(Boolean).join(' '), foot: `VetMock ${date}` });
    } finally {
      if (mountedRef.current) setPaper(null);
    }
  };

  const clearSelection = () => { setSelectedIds(new Set()); setLastSelectedId(null); };
  useEffect(() => { if (!picking.open) clearSelection(); }, [picking.open]);
  // What was asked for is done: the list stands as before, with what changed on it.
  const donePicking = () => picking.hide();
  const courses = useMemo(() => ownCourses(customQuestions, (id) => SUBJECTS.find((s) => s.id === id)?.name || id), [customQuestions]);
  const pickCourse = (items, on) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      items.forEach((q) => (on ? next.add(q.id) : next.delete(q.id)));
      return next;
    });
    setLastSelectedId(null);
  };

  // Toggle a single id, supporting shift-click range from lastSelectedId.
  // Uses functional setState so scroll position never resets and we don't
  // depend on a possibly-stale selectedIds reference inside event handlers.
  const toggleId = (id, shiftKey = false) => {
    if (shiftKey && lastSelectedId != null && lastSelectedId !== id) {
      const ids = courses.flatMap((course) => course.items.map((q) => q.id)); // as they stand on the page
      const a = ids.indexOf(lastSelectedId);
      const b = ids.indexOf(id);
      if (a !== -1 && b !== -1) {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        const range = ids.slice(lo, hi + 1);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          range.forEach((r) => next.add(r));
          return next;
        });
        setLastSelectedId(id);
        return;
      }
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    setLastSelectedId(id);
  };

  const bulkDelete = async () => {
    const n = selectedIds.size;
    if (n === 0) return;
    if (!(await confirmDialog({ title: `ลบ ${n} ข้อ?`, note: 'ลบแล้วกู้คืนไม่ได้', confirmLabel: 'ลบ', tone: 'danger' })) || !mountedRef.current) return;
    setCustomQuestions((prev) => prev.filter((q) => !selectedIds.has(q.id)));
    donePicking();
  };

  const bulkAddTag = async () => {
    if (selectedIds.size === 0) return;
    const raw = await promptDialog({
      title: 'เพิ่มแท็ก',
      body: `จะเพิ่มให้ทุกข้อที่เลือกไว้ ${selectedIds.size} ข้อ`,
      placeholder: 'ชื่อแท็ก',
      maxLength: 30,
      confirmLabel: 'เพิ่ม',
    });
    if (raw == null || !mountedRef.current) return;
    const tag = raw.trim();
    if (!tag) return;
    setCustomQuestions((prev) => prev.map((q) => {
      if (!selectedIds.has(q.id)) return q;
      const existing = Array.isArray(q.tags) ? q.tags : [];
      if (existing.includes(tag)) return q; // de-dup
      return { ...q, tags: [...existing, tag] };
    }));
    donePicking();
  };

  const bulkChangeSubject = (subjectId) => {
    if (selectedIds.size === 0) return;
    // The year goes with the subject, and the old subject's topic does not: left as they were, the question
    // stayed in the sets of the year it came from.
    const year = yearForSubject(subjectId);
    setCustomQuestions((prev) => prev.map((q) => {
      if (!selectedIds.has(q.id) || q.subject === subjectId) return q;
      const { topic: _topic, ...rest } = q;
      return { ...rest, subject: subjectId, year: year ?? q.year };
    }));
    setShowSubjectPicker(false);
    donePicking();
  };

  function initForm() {
    return {
      subject: firstSubject(selectedYear),
      tags: '',
      type: 'mcq',
      q: '',
      options: ['', '', '', ''],
      answer: 0,
      blanks: [''],
      pairs: [{ left: '', right: '' }],
      distractors: [''],
      explain: '',
      image: '',
    };
  }

  const openForm = (form, id) => {
    openedRef.current = JSON.stringify(form);
    listYRef.current = window.scrollY;
    setRestored(false);
    setFormData(form);
    setMoreOpen(Boolean(form.tags || form.image));
    setEditingId(id);
    setShowForm(true);
  };
  const cancelForm = async () => {
    if (typed && !(await confirmDialog({ title: 'ทิ้งสิ่งที่พิมพ์ไว้?', confirmLabel: 'ทิ้ง', cancelLabel: 'พิมพ์ต่อ', tone: 'danger' }))) return;
    if (mountedRef.current) setShowForm(false);
  };
  const [moreOpen, setMoreOpen] = useState(() => Boolean(formData.tags || formData.image));
  const startAdd = () => openForm(initForm(), null);
  const startEdit = (q) => {
    openForm({
      subject: q.subject,
      tags: (q.tags || []).join(', '),
      type: q.type,
      q: q.q,
      options: optionRows(q.options),
      answer: q.answer || 0,
      blanks: q.blanks || [''],
      pairs: q.pairs || [{ left: '', right: '' }],
      distractors: q.distractors || [''],
      explain: q.explain || '',
      image: q.image || '',
    }, q.id);
  };

  const save = () => {
    if (!formData.q.trim()) { alertDialog('กรุณาใส่คำถาม'); return; }
    // Year auto-derived from subject (data-layer audit 2026-05-18).
    // Custom Qs inherit the curriculum year of their subject. Without
    // this tag, SR session + Pinboard year-toggles couldn't filter
    // custom Qs and they'd leak into other-year views.
    // SUBJECTS_BY_YEAR is the source of truth; falls back to 4 (the
    // current dominant year) when the subject is unmapped.
    const yearTag = yearForSubject(formData.subject) ?? 4;
    const base = {
      subject: formData.subject,
      year: yearTag,
      tags: formData.tags.split(',').map((t) => t.trim()).filter(Boolean),
      type: formData.type,
      q: formData.q,
      explain: formData.explain,
      image: formData.image,
    };
    const { parts, reason } = ownQuestionParts(formData);
    if (reason) { alertDialog(reason); return; }
    Object.assign(base, parts);

    const parsed = parseCustomQuestion({ ...customQuestions.find((q) => q.id === editingId), ...base });
    if (!parsed.success) { alertDialog(parsed.reason); return; }
    try {
      const result = editingId !== null
        ? setCustomQuestions((prev) => prev.map((q) => q.id === editingId ? { ...q, ...base } : q))
        : append([parsed.data]);
      if (result?.accepted === false) {
        alertDialog(thaiError(result.error, 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง'));
        return;
      }
    } catch (error) {
      alertDialog(thaiError(error, 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง'));
      return;
    }
    if (editingId === null) { listYRef.current = 'added'; setAdded(true); }
    setShowForm(false);
  };

  const deleteOpen = async () => {
    if (!(await confirmDialog({ title: 'ลบข้อนี้?', note: 'ลบแล้วกู้คืนไม่ได้', confirmLabel: 'ลบ', tone: 'danger' })) || !mountedRef.current) return;
    setCustomQuestions((prev) => prev.filter((q) => q.id !== editingId));
    setShowForm(false);
  };

  const exportCustom = () => downloadJSON(customQuestions, `custom-questions-${Date.now()}.json`);

  const importCustom = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > USER_DATA_IMPORT_MAX_BYTES) {
      alertDialog('ไฟล์ใหญ่เกิน 20 MB กรุณาแบ่งเป็นหลายไฟล์แล้วนำเข้าทีละชุด');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      if (!mountedRef.current) return;
      try {
        const data = JSON.parse(ev.target.result);
        if (!Array.isArray(data)) throw new Error('top-level is not an array');
        if (data.length === 0) throw new Error('ไฟล์ไม่มีข้อสอบ');

        // Pre-validate all items so we can give the user a real preview
        // of how many will succeed. Reject entire import if all-invalid.
        const valid = [];
        const invalidReasons = {};
        data.forEach((q) => {
          const parsed = parseCustomQuestion(q);
          if (!parsed.success) {
            invalidReasons[parsed.reason] = (invalidReasons[parsed.reason] || 0) + 1;
          } else {
            valid.push(parsed.data);
          }
        });

        if (valid.length === 0) {
          alertDialog(`นำเข้าไม่ได้ — ทั้ง ${data.length} ข้อมีข้อมูลไม่ครบ:\n\n` +
            Object.entries(invalidReasons).map(([r, n]) => `• ${n} ข้อ: ${r}`).join('\n'));
          e.target.value = ''; // reset so same file can be re-tried
          return;
        }

        const skipped = data.length - valid.length;
        const summary = skipped === 0
          ? `นำเข้า ${valid.length} ข้อ`
          : `นำเข้า ${valid.length}/${data.length} ข้อ (ข้าม ${skipped} ข้อที่ไม่ครบ)\n\nสาเหตุที่ข้าม:\n` +
            Object.entries(invalidReasons).map(([r, n]) => `• ${n} ข้อ: ${r}`).join('\n');

        if (await confirmDialog({ title: summary.split('\n')[0], body: summary.split('\n').slice(1).join('\n').trim(), confirmLabel: 'นำเข้า' }) && mountedRef.current) {
          // Always reassign IDs so importing the same file twice doesn't
          // duplicate IDs (was a silent bug — IDs collided with QB and the
          // app would render whichever came first in the array).
          const result = append(valid);
          if (result?.accepted === false) alertDialog(thaiError(result.error, 'นำเข้าไม่สำเร็จ กรุณาลองอีกครั้ง'));
        }
        e.target.value = '';
      } catch (err) {
        e.target.value = '';
        if (!mountedRef.current) return;
        alertDialog(thaiError(err, 'อ่านข้อสอบจากไฟล์นี้ไม่ได้ กรุณาเลือกไฟล์ JSON ที่ส่งออกจาก VetMock'));
      }
    };
    reader.onerror = () => {
      e.target.value = '';
      if (!mountedRef.current) return;
      alertDialog('อ่านไฟล์ไม่สำเร็จ กรุณาลองเลือกไฟล์อีกครั้ง');
    };
    reader.readAsText(file);
  };

  if (showForm) {
    return (
      <>
        <div className="vmx-hero">
        <Mochi state="think" size={44} slot="page-intro" className="vmx-hero-mochi" />
          <h1>{editingId !== null ? 'แก้ไข' : 'เพิ่ม'}<em>ข้อสอบ</em></h1>
        </div>

        <div className="vmx-config-panel">
          {restored && <p className="vmx-draft-kept" role="status">กู้คืนข้อที่พิมพ์ค้างไว้ให้แล้ว แก้ต่อหรือบันทึกได้เลย</p>}
          <div className="vmx-own-pair">
          <div className="vmx-form-group">
            <label htmlFor="vmx-custom-subject">วิชา</label>
            <select id="vmx-custom-subject" value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })}>
              {subjectShelves(selectedYear).map((shelf) => (
                <optgroup key={shelf.year} label={shelf.label}>
                  {shelf.items.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="vmx-form-group">
            <label htmlFor="vmx-custom-type">ชนิด</label>
            <select id="vmx-custom-type" value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })}>
              {['mcq', 'tf', 'fill', 'match'].map((type) => <option key={type} value={type}>{TYPE_NAME[type]}</option>)}
              {(formData.type === 'short' || formData.type === 'essay') && <option value={formData.type}>{TYPE_NAME[formData.type]}</option>}
            </select>
          </div>
          </div>

          <div className="vmx-form-group">
            <label htmlFor="vmx-custom-question">คำถาม</label>
            <textarea id="vmx-custom-question" value={formData.q} onChange={(e) => setFormData({ ...formData, q: e.target.value })} />
          </div>

          {formData.type === 'mcq' && (
            <div className="vmx-form-group" role="group" aria-labelledby="vmx-custom-options-label">
              <div id="vmx-custom-options-label" className="vmx-own-legend">ตัวเลือก (แตะวงกลมหน้าข้อที่ถูก)</div>
              {formData.options.map((opt, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6, alignItems: 'center' }}>
                  <label className="vmx-own-key">
                    <input type="radio" name="answer" checked={formData.answer == i} onChange={() => setFormData({ ...formData, answer: i })} aria-label={`ตั้งตัวเลือก ${String.fromCharCode(65 + i)} เป็นคำตอบที่ถูก`} />
                    {String.fromCharCode(65 + i)}.
                  </label>
                  <input value={opt} onChange={(e) => { const opts = [...formData.options]; opts[i] = e.target.value; setFormData({ ...formData, options: opts }); }} aria-label={`ข้อความตัวเลือก ${String.fromCharCode(65 + i)}`} />
                </div>
              ))}
            </div>
          )}

          {formData.type === 'tf' && (
            <div className="vmx-form-group">
              <label htmlFor="vmx-custom-tf-answer">คำตอบ</label>
              <select id="vmx-custom-tf-answer" value={formData.answer === true ? 'true' : 'false'} onChange={(e) => setFormData({ ...formData, answer: e.target.value === 'true' })}>
                <option value="true">ถูก</option>
                <option value="false">ผิด</option>
              </select>
            </div>
          )}

          {formData.type === 'fill' && (
            <div className="vmx-form-group" role="group" aria-labelledby="vmx-custom-blanks-label">
              <div id="vmx-custom-blanks-label" className="vmx-own-legend">คำตอบแต่ละช่อง (ใส่ ____ ในคำถามตรงตำแหน่งที่ต้องการให้เติม)</div>
              {formData.blanks.map((b, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                  <span style={{ minWidth: 70, fontSize: 14, alignSelf: 'center' }}>ช่องที่ {i + 1}</span>
                  <input value={b} onChange={(e) => { const bs = [...formData.blanks]; bs[i] = e.target.value; setFormData({ ...formData, blanks: bs }); }} aria-label={`คำตอบช่องที่ ${i + 1}`} />
                </div>
              ))}
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setFormData({ ...formData, blanks: [...formData.blanks, ''] })}>+ ช่อง</button>
                {formData.blanks.length > 1 && (
                  <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setFormData({ ...formData, blanks: formData.blanks.slice(0, -1) })}>− ช่อง</button>
                )}
              </div>
            </div>
          )}

          {formData.type === 'match' && (
            <>
              <div className="vmx-form-group" role="group" aria-labelledby="vmx-custom-pairs-label">
                <div id="vmx-custom-pairs-label" className="vmx-own-legend">คู่ที่ถูกต้อง (ซ้าย ↔ ขวา)</div>
                {formData.pairs.map((p, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                    <input style={{ flex: 1 }} value={p.left} placeholder="ซ้าย" aria-label={`คู่ที่ ${i + 1} ด้านซ้าย`} onChange={(e) => { const ps = [...formData.pairs]; ps[i] = { ...ps[i], left: e.target.value }; setFormData({ ...formData, pairs: ps }); }} />
                    <span style={{ alignSelf: 'center' }}>↔</span>
                    <input style={{ flex: 1 }} value={p.right} placeholder="ขวา" aria-label={`คู่ที่ ${i + 1} ด้านขวา`} onChange={(e) => { const ps = [...formData.pairs]; ps[i] = { ...ps[i], right: e.target.value }; setFormData({ ...formData, pairs: ps }); }} />
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setFormData({ ...formData, pairs: [...formData.pairs, { left: '', right: '' }] })}>+ คู่</button>
                  {formData.pairs.length > 1 && (
                    <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setFormData({ ...formData, pairs: formData.pairs.slice(0, -1) })}>− คู่</button>
                  )}
                </div>
              </div>
              <div className="vmx-form-group" role="group" aria-labelledby="vmx-custom-distractors-label">
                <div id="vmx-custom-distractors-label" className="vmx-own-legend">ตัวลวงฝั่งขวาที่ไม่มีคู่ (ไม่ใส่ก็ได้)</div>
                {(formData.distractors || ['']).map((d, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                    <span style={{ minWidth: 70, fontSize: 14, alignSelf: 'center', color: 'var(--clr-ink-soft)' }}>ตัวลวง {i + 1}</span>
                    <input style={{ flex: 1 }} value={d} placeholder="เช่น ยาหลอก / ชื่อยาผิด" aria-label={`ตัวลวงที่ ${i + 1}`} onChange={(e) => { const ds = [...(formData.distractors || [''])]; ds[i] = e.target.value; setFormData({ ...formData, distractors: ds }); }} />
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setFormData({ ...formData, distractors: [...(formData.distractors || ['']), ''] })}>+ ตัวลวง</button>
                  {(formData.distractors || []).length > 1 && (
                    <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => setFormData({ ...formData, distractors: (formData.distractors || ['']).slice(0, -1) })}>− ตัวลวง</button>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="vmx-form-group">
            <label htmlFor="vmx-custom-explanation">คำอธิบายเฉลย</label>
            <textarea id="vmx-custom-explanation" value={formData.explain} onChange={(e) => setFormData({ ...formData, explain: e.target.value })} placeholder="เพราะเซลล์ไตจะ..." />
          </div>

          <details className="vmx-own-extra" open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
            <summary>แท็กและรูป<span className="vmx-turn" aria-hidden="true" /></summary>
            <div className="vmx-form-group">
              <label htmlFor="vmx-custom-tags">แท็ก คั่นด้วยจุลภาค</label>
              <input id="vmx-custom-tags" value={formData.tags} onChange={(e) => setFormData({ ...formData, tags: e.target.value })} placeholder="เช่น ortho, plate, fracture" />
            </div>
            <div className="vmx-form-group">
              <label htmlFor="vmx-custom-image">ลิงก์รูปภาพ</label>
              <input id="vmx-custom-image" value={formData.image} onChange={(e) => setFormData({ ...formData, image: e.target.value })} placeholder="https://... หรือ data:image/..." />
            </div>
          </details>
        </div>

        <div className="vmx-btn-row">
          {editingId !== null && <button className="vmx-btn vmx-btn-ghost vmx-own-delete" onClick={deleteOpen}><NavIcon name="trash" size={18} />ลบข้อนี้</button>}
          <button className="vmx-btn vmx-btn-ghost" onClick={cancelForm}>ยกเลิก</button>
          <button className="vmx-btn vmx-btn-primary" onClick={save}>บันทึก</button>
        </div>
      </>
    );
  }

  // App opens a set from any page by its ids (the glossary card asks the same way).
  const practice = (items) => window.dispatchEvent(new CustomEvent('vmx:open-related-qs', { detail: { ids: items.map((q) => q.id) } }));
  const total = customQuestions.length;
  const chosen = selectedIds.size;
  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" mochi={false} />
      <div className="vmx-hero">
        <Mochi state="think" size={44} slot="page-intro" className="vmx-hero-mochi" />
        <h1>จัดการ<em>ข้อสอบส่วนตัว</em></h1>
        {total > 0 && <p>{courses.length > 1 ? `${total} ข้อ ใน ${courses.length} วิชา` : `${total} ข้อ`}</p>}
      </div>

      {!picking.open && (
        <div className={`vmx-own-acts${total ? '' : ' is-empty'}`}>
          {total > 0 && <button className="vmx-btn vmx-btn-primary" onClick={() => practice(customQuestions)}><NavIcon name="play" size={18} />{`ฝึกทั้ง ${total} ข้อ`}</button>}
          <button className={`vmx-btn ${total ? 'vmx-btn-ghost' : 'vmx-btn-primary'}`} onClick={startAdd}>เพิ่มข้อสอบ</button>
          <div className="vmx-own-tools">
            <Tool icon="bring" label="นำเข้า" name="นำเข้าไฟล์ JSON" file={importCustom} />
            {total > 0 && <>
              <Tool icon="take" label="ส่งออก" name="ส่งออกไฟล์ JSON" onClick={exportCustom} />
              <Tool icon="print" label="พิมพ์" name="พิมพ์ชุดข้อสอบ" onClick={() => setPrintSheet(true)} />
              <Tool icon="pick" label="เลือก" name="เลือกหลายข้อ" onClick={picking.show} />
            </>}
          </div>
        </div>
      )}
      {printSheet && <PaperSheet count={chosen || total} form={paperForm} onForm={setPaperForm} onPrint={startPrint} onClose={() => setPrintSheet(false)} />}
      {paper && <QuestionPaper questions={paper.questions} form={paper.form} />}

      {total === 0
        ? <EmptyState art={EMPTY_ART['question-manager']} title="ยังไม่มีข้อสอบส่วนตัว" body="กด เพิ่มข้อสอบ เพื่อสร้างข้อแรกของตัวเอง" />
        : <OwnQuestionList courses={courses} picking={picking.open} picked={selectedIds} onPick={toggleId} onPickCourse={pickCourse}
            onOpen={startEdit} onPractice={practice} added={added ? customQuestions[total - 1].id : null} listRef={listRef} />}

      {picking.open && (
        <PickBar count={chosen} onClose={() => picking.hide()} actions={[
          { icon: 'play', label: 'ฝึก', name: 'ฝึกข้อที่เลือก', onClick: () => { const items = customQuestions.filter((q) => selectedIds.has(q.id)); picking.hide(() => practice(items)); } },
          { icon: 'print', label: 'พิมพ์', name: 'พิมพ์ข้อที่เลือก', onClick: () => setPrintSheet(true) },
          { icon: 'tag', label: 'เพิ่มแท็ก', onClick: bulkAddTag },
          { icon: 'move', label: 'ย้ายวิชา', onClick: () => setShowSubjectPicker(true) },
          { icon: 'trash', label: 'ลบ', name: 'ลบข้อที่เลือก', onClick: bulkDelete },
        ]} />
      )}
      {showSubjectPicker && chosen > 0 && <CourseSheet count={chosen} selectedYear={selectedYear} onChoose={bulkChangeSubject} onClose={() => setShowSubjectPicker(false)} />}
    </>
  );
}
