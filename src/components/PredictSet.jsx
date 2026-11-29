// ============================================================
// PredictSet — one coming paper drawn as its parts
// ============================================================
// The head is a chart, not a picture: one ring per part of the paper, the
// first part outermost, its colour the part's format and its length how firm
// the evidence for that part is. Under it, the whole paper on the paper's own
// clock, then one card per part: its format, how firm the forecast is, and
// the questions to practise. What each forecast rests on (lecturer, session,
// evidence, where its questions come from) lives in one folded row under the
// cards, as every source on a screen does (AGENTS.md, Quiet screens rule 3).
// Every number on a button is the length of the list the tap serves
// (predict-sets.js, checked against the banks by a unit test). Where the set
// also exists as a printed practice set, its books sit under the parts as
// library documents to download, each with its size from the shelf: below the
// part buttons, so a list that arrives late never moves a button under a finger.
// ============================================================
import { useEffect, useRef, useState } from 'react';
import { PREDICT_FORMAT_LABEL } from '../data/predict-sets.js';
import { downloadDocFile, findLibraryDocsFresh, formatBytes, prefetchDocUrl, recordRecentDoc, resolveDocUrl } from '../lib/library.js';
import { useDocDownload, thaiMessage } from '../hooks/useDocDownload.js';
import { DownloadGlyph, DoneGlyph, ProgressRing } from './DownloadGlyph.jsx';
import '../styles-predict.css';

const TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const thaiDate = (iso) => {
  const [, m, d] = String(iso || '').split('-').map(Number);
  return m ? `${d} ${TH_MONTH[m - 1]}` : '';
};

const FORMAT_TONE = { tf: 'sage', mcq: 'gold', short: 'rose', match: 'plum' };
// Seconds a timed part gives each question. A match question gets 60 like the
// rest: timeForQuestion (hooks/utils.js) already adds 15 s for each pair.
const SECONDS_PER = { tf: 45, mcq: 60 };
// A matching question is a whole printed set (one answer list, the items down
// the page), so it is counted in ชุด, as LecturerSets counts it.
const unitOf = (format) => (format === 'match' ? 'ชุด' : 'ข้อ');
const CONFIDENCE_LABEL = { 3: 'หลักฐานแน่น', 2: 'หลักฐานพอใช้', 1: 'หลักฐานน้อย' };
// The longest ring stops short of a full turn so its round cap never meets
// its own start; a weaker part draws a shorter arc of the same circle.
const RING_MAX = 86;

function Rings({ parts, total }) {
  return (
    <svg className="vmx-predict-rings" viewBox="0 0 200 200" role="img"
      aria-label={`ข้อสอบที่คาด ${parts.length} ส่วน รวม ${total} ข้อ วงนอกสุดคือส่วนแรก สีบอกรูปแบบ ความยาววงบอกความแน่นของหลักฐาน`}>
      <g transform="rotate(-90 100 100)">
        {parts.map((p, i) => {
          const r = 90 - i * 8.4;
          return (
            <g key={p.id}>
              <circle className="vmx-predict-track" cx="100" cy="100" r={r} pathLength="100" />
              <circle
                className={`vmx-predict-arc is-${FORMAT_TONE[p.format]}`}
                cx="100" cy="100" r={r} pathLength="100"
                strokeDasharray={`${Math.round((RING_MAX * p.confidence) / 3)} 100`}
                style={{ '--i': i }}
              />
            </g>
          );
        })}
      </g>
      <text className="vmx-predict-total" x="100" y="106" textAnchor="middle">{total}</text>
      <text className="vmx-predict-unit" x="100" y="127" textAnchor="middle">ข้อ</text>
    </svg>
  );
}

// Where a part's questions come from, as a bar and its key: a senior paper,
// seniors' notes and marks, or this year's recording.
function Mix({ part }) {
  const rows = [
    ['past', 'ข้อสอบเก่า', part.past],
    ['notes', 'เอกสารรุ่นพี่', part.ids.length - part.past - part.fresh],
    ['fresh', 'คาบปีนี้', part.fresh],
  ].filter(([, , n]) => n > 0);
  return (
    <div className="vmx-predict-mix">
      <div className="vmx-predict-mixbar" aria-hidden="true">
        {rows.map(([k, , n]) => <span key={k} className={`is-${k}`} style={{ flexGrow: n }} />)}
      </div>
      <ul role="list" aria-label="ที่มาของข้อในส่วนนี้">
        {rows.map(([k, label, n]) => <li key={k} className={`is-${k}`}>{label} {n} ข้อ</li>)}
      </ul>
    </div>
  );
}

// The printed practice set, book by book. A book the shelf does not hold (yet) is
// left out, and with none the block is not drawn. A finger landing (or hover,
// or focus) mints the link ahead of the tap. On a desktop the tap hands the
// file to the browser's own download; on a phone or tablet the file is read
// here with a ring that fills, checked against the shelf, and the row offers
// "แชร์ไฟล์" (GoodNotes, Files) and "บันทึกไฟล์" (useDocDownload).
export function PracticeFiles({ files }) {
  // null while the shelf is asked; 'failed' when nothing answered (offline with no snapshot), and 'retrying'
  // while it is asked again; else one row (or null) per file.
  const [docs, setDocs] = useState(/** @type {any} */ (null));
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(null);
  const dl = useDocDownload(resolveDocUrl, { onDone: recordRecentDoc });
  // The row a keyboard or screen reader was on: when its read finishes the button it was on is replaced, and
  // focus moves to "แชร์ไฟล์" instead of falling to the page.
  const lastFocus = useRef(null);
  // The line came back while the shelf was being asked: a failure of that ask is asked again, not shown.
  const backOnline = useRef(false);
  // "ลองอีกครั้ง" had focus: when the list replaces it, focus goes to the first book.
  const retried = useRef(false);
  useEffect(() => {
    let live = true;
    backOnline.current = false;
    findLibraryDocsFresh(files.map((f) => f.slug)).then(
      (found) => { if (live) setDocs(found); },
      () => {
        if (!live) return;
        if (!backOnline.current) { setDocs('failed'); return; }
        setDocs('retrying');
        setAsked((n) => n + 1);
      },
    );
    return () => { live = false; };
  }, [files, asked]);
  const failed = docs === 'failed' || docs === 'retrying';
  useEffect(() => {
    if (Array.isArray(docs)) return undefined;
    const online = () => {
      if (docs !== 'failed') { backOnline.current = true; return; }
      setDocs('retrying');
      setAsked((n) => n + 1);
    };
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [docs]);
  if (failed) {
    const retrying = docs === 'retrying';
    return (
      <section className="vmx-predict-files" aria-labelledby="vmx-predict-files-title">
        <h3 id="vmx-predict-files-title">ชุดฝึกสอบฉบับ PDF</h3>
        <p className="vmx-predict-files-note" role="status">{retrying ? 'กำลังโหลดรายการ…' : 'โหลดรายการไฟล์ไม่สำเร็จ'}</p>
        {/* aria-disabled, not disabled: a disabled button drops the focus it holds. */}
        <button type="button" className="vmx-predict-files-retry" aria-disabled={retrying || undefined}
          onClick={() => {
            if (retrying) return;
            retried.current = true;
            setDocs('retrying');
            setAsked((n) => n + 1);
          }}>
          ลองอีกครั้ง
        </button>
      </section>
    );
  }
  const ready = Array.isArray(docs) ? files.map((f, i) => [f, docs[i]]).filter(([, d]) => d) : [];
  if (!ready.length) return null;
  const save = async (doc) => {
    const name = `${doc.title}.pdf`;
    if (dl.take(doc, name) || busy) return;
    setBusy(doc.slug);
    dl.say('');
    try {
      await downloadDocFile(() => resolveDocUrl(doc), name);
      recordRecentDoc(doc);
      // The browser takes the file from here and says nothing back, so the note claims no more than the hand-off.
      dl.say('ส่งไฟล์ให้เบราว์เซอร์ดาวน์โหลดแล้ว ถ้าไม่มีไฟล์ขึ้นมา กดอีกครั้งได้');
    } catch (err) {
      dl.say(thaiMessage(err));
    } finally {
      setBusy(null);
    }
  };
  const intent = (d) => prefetchDocUrl(d);
  return (
    <section className="vmx-predict-files" aria-labelledby="vmx-predict-files-title">
      <h3 id="vmx-predict-files-title">ชุดฝึกสอบฉบับ PDF</h3>
      <ul role="list">
        {ready.map(([f, d], i) => {
          const st = dl.files[d.slug];
          if (st?.phase === 'ready') {
            return (
              <li key={f.slug}>
                <div className="vmx-predict-file is-ready" role="group" aria-label={f.label}>
                  <DoneGlyph />
                  <span className="vmx-predict-file-name">{f.label}</span>
                  <span className="vmx-predict-file-acts">
                    <button type="button" className="is-main" onClick={() => dl.share(d)}
                      ref={(el) => {
                        if (!el || lastFocus.current !== d.slug) return;
                        lastFocus.current = null;
                        if (!document.activeElement || document.activeElement === document.body) el.focus({ preventScroll: true });
                      }}>
                      แชร์ไฟล์
                    </button>
                    {dl.canSave && <button type="button" onClick={() => dl.save(d)}>บันทึกไฟล์</button>}
                  </span>
                </div>
              </li>
            );
          }
          const reading = st?.phase === 'reading';
          const pct = reading && st.total > 0 ? Math.min(100, Math.floor((st.loaded / st.total) * 100)) : null;
          return (
            <li key={f.slug}>
              <button type="button" className={`vmx-predict-file${reading ? ' is-reading' : ''}`}
                ref={i === 0 ? (el) => {
                  if (!el || !retried.current) return;
                  retried.current = false;
                  if (!document.activeElement || document.activeElement === document.body) el.focus({ preventScroll: true });
                } : undefined}
                onClick={() => (reading ? dl.cancel(d) : save(d))}
                onPointerDown={() => intent(d)} onPointerEnter={() => intent(d)}
                onFocus={() => { intent(d); lastFocus.current = d.slug; }}
                aria-label={reading ? `ยกเลิกการดาวน์โหลด ${f.label}` : undefined}
                aria-describedby={reading ? `vmx-predict-file-${d.slug}` : undefined}
                aria-busy={busy === d.slug || undefined}>
                {reading ? <ProgressRing pct={pct} /> : <DownloadGlyph />}
                <span className="vmx-predict-file-name">{f.label}</span>
                <span className="vmx-predict-file-meta" id={`vmx-predict-file-${d.slug}`}>
                  {reading
                    ? [pct == null ? '' : `${pct}%`, st.total > 0 ? `${formatBytes(st.loaded)} / ${formatBytes(st.total)}` : ''].filter(Boolean).join(', ')
                    : [d.page_count ? `${d.page_count} หน้า` : '', d.byte_size ? formatBytes(d.byte_size) : ''].filter(Boolean).join(', ')}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="vmx-predict-files-note" aria-live="polite">
        {dl.note?.text || ''}
        {dl.note?.href ? <> <a href={dl.note.href}>เปิดในเบราว์เซอร์เพื่อดาวน์โหลด PDF</a></> : null}
      </p>
    </section>
  );
}

export default function PredictSet({ set, subject, onStart }) {
  if (!set || typeof onStart !== 'function') return null;
  const all = set.parts.flatMap((p) => p.ids);
  // A part whose lecturer named more items than the banks hold shows the named count on its tag, in the legend
  // and in the ring total (`announced`); its button still says how many it serves, and the whole-paper button
  // says that some parts are short instead of printing a count it does not serve.
  const size = (p) => p.announced ?? p.count;
  const paper = set.parts.reduce((n, p) => n + size(p), 0);
  const byFormat = ['tf', 'mcq', 'match', 'short']
    .map((f) => [f, set.parts.filter((p) => p.format === f).reduce((n, p) => n + size(p), 0)])
    .filter(([, n]) => n > 0);
  const startPart = (ids, format) => onStart({
    subjectId: subject, ids, timePerQ: SECONDS_PER[format] ?? 60, timed: format !== 'short',
  });
  // On a phone the parts are one swiped row. Tabbing into a card that only
  // peeks in at the edge brings the whole card in: left alone, the browser
  // scrolls just enough to show the button and the row snaps back to the card
  // before it, hiding the focused button. The page itself does not move.
  // Keyboard focus only: a tap focuses the button too, and moving the row
  // between press and release would send the tap to whatever slid under it.
  const bringPartIn = (e) => {
    const rail = e.currentTarget;
    const card = e.target.closest('.vmx-predict-part');
    if (!card || rail.scrollWidth <= rail.clientWidth) return;
    let keyboard = false;
    try { keyboard = e.target.matches(':focus-visible'); } catch { /* an older browser: leave its own scrolling */ }
    if (!keyboard) return;
    rail.scrollTo({ left: rail.scrollLeft + card.getBoundingClientRect().left - rail.getBoundingClientRect().left });
  };

  return (
    <section className="vmx-predict" aria-labelledby="vmx-predict-title">
      <div className="vmx-predict-hero">
        <div className="vmx-predict-head">
          <p className="vmx-predict-eyebrow">Predict ปลายภาค</p>
          <h2 id="vmx-predict-title">ชุดคาดการณ์ข้อสอบ</h2>
          <p className="vmx-predict-when">สอบ {thaiDate(set.examDate)} {set.minutes} นาที {set.parts.length} ส่วน</p>
        </div>
        <Rings parts={set.parts} total={paper} />
        <ul className="vmx-predict-legend" role="list" aria-label="จำนวนข้อตามรูปแบบ">
          {byFormat.map(([f, n]) => (
            <li key={f} className={`is-${FORMAT_TONE[f]}`}>{PREDICT_FORMAT_LABEL[f]} {n} {unitOf(f)}</li>
          ))}
        </ul>
        <button
          type="button"
          className="vmx-predict-go"
          onClick={() => onStart({ subjectId: subject, ids: all, whole: true, budget: set.minutes * 60 })}
        >
          ทำทั้งฉบับ {all.length} ข้อ จับเวลา {set.minutes} นาที
          <span><span>เรียงทีละส่วน</span> {all.length < paper && <><span>บางส่วนยังมีข้อไม่ครบ</span> </>}<span>เฉลยหลังส่ง</span></span>
        </button>
      </div>

      <ol className="vmx-predict-parts" role="list" onFocus={bringPartIn}>
        {set.parts.map((p, i) => (
          <li key={p.id} className={`vmx-predict-part is-${FORMAT_TONE[p.format]}`}>
            <span className="vmx-predict-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <h3>{p.title}</h3>
            <div className="vmx-predict-tags">
              <span className="vmx-predict-fmt">{PREDICT_FORMAT_LABEL[p.format]} {size(p)} {unitOf(p.format)}</span>
              <span className="vmx-predict-conf" data-level={p.confidence}>
                <span className="bars" aria-hidden="true"><i /><i /><i /></span>
                {CONFIDENCE_LABEL[p.confidence]}
              </span>
            </div>
            <div className="vmx-predict-acts">
              <button type="button" className="vmx-lect-btn is-primary" onClick={() => startPart(p.ids, p.format)}>
                ฝึกส่วนนี้ {p.ids.length} {unitOf(p.format)}<span className="vmx-sr-only"> {p.title}</span>
              </button>
              {p.extra.length > 0 && (
                <button type="button" className="vmx-lect-btn" onClick={() => startPart(p.extra, p.format)}>
                  ข้อเสริม {p.extra.length} {unitOf(p.format)}<span className="vmx-sr-only"> {p.title}</span>
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>

      {/* Keyed by subject: the topic screen can switch subject while mounted, and one set's books must never sit under another's labels. */}
      {set.files?.length > 0 && <PracticeFiles key={subject} files={set.files} />}

      <details className="vmx-topic-prov vmx-predict-why">
        <summary>ที่มาของการคาดการณ์แต่ละส่วน</summary>
        <p>{set.basis}</p>
        <ol role="list">
          {set.parts.map((p, i) => (
            <li key={p.id} className={`is-${FORMAT_TONE[p.format]}`}>
              <p><b>{String(i + 1).padStart(2, '0')} {p.title}</b> <span>{p.lecturer}, คาบ {thaiDate(p.session)}</span></p>
              <ul className="vmx-predict-ev" role="list">
                {p.evidence.map((line) => <li key={line}>{line}</li>)}
              </ul>
              <Mix part={p} />
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
