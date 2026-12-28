// ============================================================
// PrivateNotes — the shelf only the admin account can open
// ============================================================
// Anything under src/data/ ships inside the public JavaScript bundle, so a
// document that exactly one person may read cannot live there: hiding the
// route would hide the link, not the bytes. These notes live in Postgres in
// private_notes, a table with RLS on and no policy at all, reachable only
// through SECURITY DEFINER functions whose first line asks is_admin(). A
// signed-in student calling them by hand gets 42501 and no rows.
//
// A note arrives by the admin picking a file off their own disk. The browser
// splits it into parts and writes each one through admin_private_note_put
// under their own session, so a large document never has to travel any other
// way, and rebuilding it locally is one click to re-import.
// ============================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { adminRpc } from '../lib/admin-api.js';
import { confirmDialog } from '../lib/dialog.js';
import { splitKey, slugify } from '../lib/private-notes.js';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import OptionalFeature from './OptionalFeature.jsx';

const BigPicture = lazyWithRetry(() => import('./BigPicture.jsx'));

const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const fmtWhen = (iso) => {
  const d = new Date(iso || '');
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${String(d.getFullYear() + 543).slice(-2)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const TYPE_LABEL = { MULTIPLE_CHOICE: 'ปรนัย', ESSAY: 'อัตนัย', FIB: 'เติมคำ' };

function Question({ q }) {
  const [near, setNear] = useState(false), alt = `รูปประกอบข้อ ${q.n}`;
  const keyLetter = String(q.answer ?? '').trim().toUpperCase();
  const disputed = /DISPUTED/i.test(q.note || '');
  return (
    <article className="ad-pn-q" id={`pn-q${q.n}`}>
      <div className="ad-pn-qh">
        <span className="ad-pn-n">{q.n}</span>
        <span className="ad-pn-t">{TYPE_LABEL[q.type] || q.type}</span>
        {disputed && <span className="ad-pn-flag is-bad">ยังเถียงกันอยู่</span>}
        {!disputed && q.confidence === 'low' && <span className="ad-pn-flag is-warn">มั่นใจต่ำ</span>}
      </div>
      <p className="ad-pn-stem" lang="th">{q.stem}</p>
      {q.fig ? (
        <figure className="ad-pn-fig">
          <button type="button" className="vmx-zoom-trigger" aria-label={`เปิดภาพขยาย: ${alt}`} onClick={() => setNear(true)}><img src={q.fig} alt={alt} loading="lazy" /></button>
          {near && <OptionalFeature label="ภาพขยาย" onClose={() => setNear(false)}><BigPicture picture={{ src: q.fig, alt }} onClose={() => setNear(false)} /></OptionalFeature>}
        </figure>
      ) : q.image ? <p className="ad-muted">มีรูปประกอบในข้อนี้ แต่ยังไม่ได้ฝังไฟล์</p> : null}
      {Array.isArray(q.opts) && q.opts.length ? (
        <ol className="ad-pn-opts">
          {q.opts.map(([L, text]) => (
            <li key={L} className={L === keyLetter ? 'is-key' : ''}><b>{L}</b> {text}</li>
          ))}
        </ol>
      ) : null}
      <div className="ad-pn-ans">
        <i>เฉลย</i>
        {q.type === 'MULTIPLE_CHOICE' ? <b>{q.answer}</b> : <span className="ad-pn-free">{q.answer}</span>}
      </div>
      {q.why ? <p className="ad-pn-why" lang="th">{q.why}</p> : null}
      {q.src ? <p className="ad-pn-src">ที่มา {q.src}</p> : null}
      {q.textbook ? <p className="ad-pn-note is-book"><i>ตำราว่า</i> {q.textbook}</p> : null}
      {q.note ? <p className="ad-pn-note"><i>หมายเหตุ</i> {q.note}</p> : null}
    </article>
  );
}

export default function PrivateNotes() {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState(null);
  const [reading, setReading] = useState('');
  const [readerErr, setReaderErr] = useState(null);
  const [filter, setFilter] = useState('');
  const mountedRef = useRef(false);
  const readerRef = useRef(null);

  const reload = () => adminRpc('admin_private_notes')
    .then((rows) => { if (mountedRef.current) setList(Array.isArray(rows) ? rows : []); })
    .catch((e) => { if (mountedRef.current) { setList([]); setErr(e); } });

  useEffect(() => {
    mountedRef.current = true;
    reload();
    return () => { mountedRef.current = false; readerRef.current = null; };
  }, []);

  const view = async (slug, expectedReader = readerRef.current) => {
    if (!mountedRef.current || readerRef.current !== expectedReader) return;
    const request = { slug: open?.slug === slug ? null : slug };
    readerRef.current = request;
    setReaderErr(null);
    if (request.slug === null) { setOpen(null); setReading(''); return; }
    setReading(`กำลังเปิด ${slug}`); setFilter('');
    try {
      const note = await adminRpc('admin_private_note', { note_slug: slug });
      if (mountedRef.current && readerRef.current === request) setOpen(note);
    } catch (e) {
      if (mountedRef.current && readerRef.current === request) setReaderErr(e);
    } finally {
      if (mountedRef.current && readerRef.current === request) setReading('');
    }
  };

  const onFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const admittedReader = readerRef.current;
    if (mountedRef.current) setErr(null);
    try {
      // ponytail: a re-import overwrites parts 1..N and leaves any part
      // above N behind, which only happens if the same document loses a
      // section. Delete the note and import again if that ever comes up.
      const key = JSON.parse(await file.text());
      const parts = splitKey(key);
      const slug = slugify(key.slug || key.course || file.name);
      const title = String(key.title || file.name).slice(0, 200);
      if (!slug) throw new Error('ตั้งชื่อ slug จากไฟล์นี้ไม่ได้');
      for (const p of parts) {
        if (mountedRef.current) setBusy(`กำลังอัปโหลด ${p.part}/${parts.length}`);
        await adminRpc('admin_private_note_put', {
          note_slug: slug, note_part: p.part, note_title: title,
          note_kind: key.kind || 'exam-key', note_payload: p.payload,
        });
      }
      if (mountedRef.current) setBusy('');
      await reload();
      await view(slug, admittedReader);
    } catch (e) { if (mountedRef.current) { setBusy(''); setErr(e); } }
  };

  const remove = async (slug) => {
    if (!(await confirmDialog({
      title: `ลบ ${slug}?`,
      body: 'ลบออกจากฐานข้อมูลแล้วเอากลับไม่ได้',
      confirmLabel: 'ลบ',
      tone: 'danger',
    }))) return;
    if (mountedRef.current) { setBusy(`กำลังลบ ${slug}`); setErr(null); }
    try {
      await adminRpc('admin_private_note_delete', { note_slug: slug });
      if (mountedRef.current) {
        if (readerRef.current?.slug === slug) {
          readerRef.current = { slug: null };
          setReading(''); setReaderErr(null);
        }
        setOpen(current => current?.slug === slug ? null : current);
      }
      await reload();
    } catch (e) { if (mountedRef.current) setErr(e); }
    finally { if (mountedRef.current) setBusy(''); }
  };

  // The parts come back ordered, so the questions concatenate straight into
  // the paper's own order and each section keeps its heading.
  const sections = useMemo(() => (open?.parts || []).map((p) => ({
    title: p.section || `ส่วนที่ ${p.part}`,
    questions: (p.questions || []).filter((q) => {
      const f = filter.trim().toLowerCase();
      if (!f) return true;
      if (String(q.n) === f) return true;
      return `${q.stem} ${q.answer} ${q.why}`.toLowerCase().includes(f);
    }),
  })).filter((s) => s.questions.length), [open, filter]);

  const shown = sections.reduce((t, s) => t + s.questions.length, 0);
  const total = (open?.parts || []).reduce((t, p) => t + (p.questions?.length || 0), 0);
  const visibleError = err || readerErr;

  return (
    <section id="ad-notes" className="ad-card">
      <div className="ad-card-head">
        <h2>บันทึกส่วนตัว</h2>
        <p>เก็บในฐานข้อมูลหลังการตรวจสิทธิ์ ไม่ได้อยู่ในไฟล์ที่ส่งให้เครื่องอื่น บัญชีอื่นเรียกเองก็ไม่ได้ข้อมูล</p>
      </div>

      <div className="ad-pn-bar">
        <label className="vmx-btn vmx-btn-ghost vmx-btn-sm">
          เพิ่มจากไฟล์
          <input type="file" accept="application/json,.json" onChange={onFile} hidden />
        </label>
        {busy || reading ? <span className="ad-muted">{busy || reading}</span> : null}
        {visibleError ? <span className="ad-pn-err">ทำไม่สำเร็จ: {visibleError.message}</span> : null}
      </div>

      {list === null ? <div className="ad-skeleton" style={{ width: '45%' }} /> : null}
      {list?.length === 0 ? <p className="ad-muted">ยังไม่มีบันทึก เลือกไฟล์ JSON เพื่อเพิ่ม</p> : null}

      {list?.length ? (
        <ul className="ad-pn-list">
          {list.map((row) => (
            <li key={row.slug} className={open?.slug === row.slug ? 'is-open' : ''}>
              <button type="button" onClick={() => view(row.slug)}>
                <b>{row.title}</b>
                <small>{row.parts} ส่วน แก้ล่าสุด {fmtWhen(row.updatedAt)}</small>
              </button>
              <button type="button" className="ad-pn-del" onClick={() => remove(row.slug)} aria-label={`ลบ ${row.title}`}>ลบ</button>
            </li>
          ))}
        </ul>
      ) : null}

      {open ? (
        <div className="ad-pn-doc">
          <div className="ad-pn-tools">
            <input
              type="search" value={filter} onChange={(e) => setFilter(e.target.value)}
              placeholder="พิมพ์เลขข้อ หรือคำในโจทย์" aria-label="ค้นในบันทึก"
            />
            <span className="ad-muted">{shown === total ? `${total} ข้อ` : `${shown} จาก ${total} ข้อ`}</span>
          </div>
          {sections.map((s) => (
            <div key={s.title}>
              <h3 className="ad-pn-sec">{s.title}</h3>
              {s.questions.map((q) => <Question key={q.n} q={q} />)}
            </div>
          ))}
          {!sections.length ? <p className="ad-muted">ไม่พบข้อที่ตรงกับคำค้น</p> : null}
        </div>
      ) : null}
    </section>
  );
}
