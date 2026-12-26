import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { readerUrl } from '../lib/view-route.js';
import { cropOf, evidenceBase, evidenceFor, forgetEvidenceBase, hasEvidence, knownBase, prefetchEvidence, slideUrl } from '../lib/evidence.js';
import { forgetExcerptLinks, loadExcerpt } from '../lib/evidence-excerpt.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { EVIDENCE_LOADERS } from '../data/evidence/loaders.generated.js';
import { pictureFor } from '../lib/question-pictures.js';
import AnswerPicture from './AnswerPicture.jsx';
import NavIcon, { Way } from './NavIcon.jsx';
import '../styles-evidence.css';

// The slide a revealed answer rests on: the lines that state it, highlighted
// on the real page (docs/ANSWER-EVIDENCE.md). Inline it shows the part of the
// page around those lines; a tap opens the whole page.
//
// Nothing here may move the page after the verdict has painted. The frame is
// drawn only when the address of the images is already known, and with the
// shape the filed record gives it, so neither the image arriving nor the image
// failing changes a height. A visitor the wall does not serve, and a device
// that asks to save data, get the citation line (and, for the latter, a
// button), from the first paint.

/** A subject's index, and the images' address when the subject has slides: asked for while the question is read. */
export async function warm(subject) {
  await prefetchEvidence(subject);
  if (hasEvidence(subject)) await evidenceBase();
}

// Another account, or none: the address is asked for again.
if (typeof window !== 'undefined') window.addEventListener('vmx-auth-changed', () => { forgetEvidenceBase(); forgetExcerptLinks(); });

const KIND = { slide: 'สไลด์', handout: 'เอกสารประกอบ' };
const pct = (v) => `${Math.round(v * 10000) / 100}%`;

/** The whole page with its highlights; the parent sizes and places it. */
function Page({ src, rec, alt, lazy = false, onLoad, onError, style }) {
  return (
    <div className="vmx-evi-page" style={{ aspectRatio: `${rec.w} / ${rec.h}`, ...style }}>
      <img src={src} alt={alt} decoding="async" loading={lazy ? 'lazy' : undefined} onLoad={onLoad} onError={onError} draggable={false} />
      {rec.boxes.map(([x, y, w, h], i) => (
        <span key={i} className="vmx-evi-mark" aria-hidden="true" style={{ left: pct(x / 1000), top: pct(y / 1000), width: pct(w / 1000), height: pct(h / 1000) }} />
      ))}
    </div>
  );
}

export default function AnswerEvidence(props) {
  const { note, indexed, quote, method } = props.rec;
  if (indexed) return <IndexedEvidence source={indexed} />;
  if (note) return (
    <div className="vmx-evi">
      <div className="vmx-evi-head"><span className="k">สรุปจากสไลด์</span><span className="vmx-evi-cite">{note.title} หน้าไฟล์ {note.pages}</span></div>
      <p className="vmx-evi-quote"><mark>{note.text}</mark></p>
    </div>
  );
  if (quote) return (
    <div className="vmx-evi">
      <div className="vmx-evi-head"><span className="k">{method ? 'หลักที่ใช้แปลผล' : 'หลักฐานเสริม'}</span><span className="vmx-evi-cite">{quote.title}</span></div>
      <blockquote className="vmx-evi-quote" lang={/[ก-๙]/.test(quote.text) ? 'th' : 'en'}><mark>{quote.text}</mark></blockquote>
      <a href={quote.url} target="_blank" rel="noopener noreferrer">อ่านต้นฉบับจาก {quote.publisher} <Way to="external" /></a>
    </div>
  );
  return <SlideEvidence {...props} />;
}

function IndexedEvidence({ source }) {
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    if (!expanded) return undefined;
    const controller = new AbortController();
    const revoke = () => { controller.abort(); setText(null); setExpanded(false); };
    window.addEventListener('vmx-auth-changed', revoke);
    async function read() {
      try {
        if (!(await evidenceBase()) || controller.signal.aborted) return;
        const { readIndexedExcerpt } = await import('../lib/evidence-text.js');
        const value = await readIndexedExcerpt(source, controller.signal);
        if (!controller.signal.aborted) setText(value);
      } catch { /* The reader link remains available. */ }
      finally { if (!controller.signal.aborted) setUnavailable(true); }
    }
    read();
    return () => {
      controller.abort();
      window.removeEventListener('vmx-auth-changed', revoke);
    };
  }, [source, expanded]);
  return (
    <div className="vmx-evi">
      <div className="vmx-evi-head"><span className="k">ข้อความจากสไลด์</span><span className="vmx-evi-cite">{source.title} หน้า {source.page}</span></div>
      <details open={expanded} onToggle={(e) => {
        setExpanded(e.currentTarget.open);
        if (!e.currentTarget.open) { setText(null); setUnavailable(false); }
      }}>
        <summary>อ่านข้อความที่ไฮไลต์<span className="vmx-turn" aria-hidden="true" /></summary>
        <blockquote className="vmx-evi-quote vmx-evi-indexed">
          {text ? <mark>{text}</mark> : unavailable ? 'อ่านข้อความได้จากสไลด์ต้นฉบับด้านล่าง' : 'กำลังโหลดข้อความ…'}
        </blockquote>
      </details>
      <a href={readerUrl(source.slug, source.page)} target="_blank" rel="noopener noreferrer">เปิดสไลด์หน้า {source.page} <Way to="external" /></a>
    </div>
  );
}

function SlideEvidence({ rec, late = false }) {
  const saveData = typeof navigator !== 'undefined' && navigator.connection?.saveData === true;
  const [wanted, setWanted] = useState(!saveData && !(rec.native?.size > 4 * 1024 * 1024));   // on a data-saving device the slide waits for a tap
  // The address as this tab knows it now: a string, null (the wall refused) or undefined (still being asked).
  const [base, setBase] = useState(() => knownBase());
  const [state, setState] = useState('wait');        // wait | ready | failed
  const [open, setOpen] = useState(false);
  const [excerptUrl, setExcerptUrl] = useState(null);
  const citeId = useId();   // two pages under one answer: each button says which page it opens
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const scrollRef = useRef(null);
  const close = () => {
    setOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  };
  const dialogRef = useModalFocus({ active: open, onClose: close, initialFocusRef: closeRef });

  // An address that was still on its way when this block appeared may join a review row, or follow the tap of
  // a data-saving device. The practice card keeps what it painted first.
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    const reset = () => { setBase(undefined); setExcerptUrl(null); setOpen(false); setState('wait'); };
    window.addEventListener('vmx-auth-changed', reset);
    return () => window.removeEventListener('vmx-auth-changed', reset);
  }, []);
  const mayJoin = late || saveData || asked;
  useEffect(() => {
    if (base !== undefined || !wanted) return undefined;
    let live = true;
    evidenceBase().then((b) => { if (live && mayJoin) setBase(b); });
    return () => { live = false; };
  }, [base, wanted, mayJoin]);

  useEffect(() => {
    if (!open) return undefined;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, [open]);

  // Read once: the frame keeps its shape if the phone is turned, so nothing under it moves.
  const [narrow] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 640px)').matches === true);
  const crop = cropOf(rec, { narrow });
  const zoom = narrow ? (rec.w > rec.h * 1.2 ? 2.2 : 1.6) : 1;
  useEffect(() => {
    const box = scrollRef.current;
    if (!open || !box || zoom === 1 || !rec.boxes.length) return;
    const [x, y, w, h] = rec.boxes[0];
    box.scrollLeft = ((x + w / 2) / 1000) * box.scrollWidth - box.clientWidth / 2;
    box.scrollTop = ((y + h / 2) / 1000) * box.scrollHeight - box.clientHeight / 2;
  }, [open, zoom, rec]);

  const canShow = wanted && typeof base === 'string';
  useEffect(() => {
    if (!(rec.clip || rec.native) || !canShow) return undefined;
    const controller = new AbortController();
    let objectUrl;
    let observer;
    function start() {
      observer?.disconnect();
      const image = rec.native
        ? import('../lib/evidence-pdf.js').then((m) => m.renderEvidencePage(rec, controller.signal))
        : loadExcerpt(rec.clip, controller.signal);
      image.then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setExcerptUrl(objectUrl);
      }).catch(() => { if (!controller.signal.aborted) setState('failed'); });
    }
    if (late && triggerRef.current && typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) start();
      }, { rootMargin: '240px' });
      observer.observe(triggerRef.current);
    } else start();
    return () => {
      controller.abort();
      observer?.disconnect();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [rec, canShow, late]);

  const kind = KIND[rec.kind] || 'เอกสาร';
  const cite = `${rec.title} หน้า ${rec.page}`;
  const alt = `${kind} ${cite} ไฮไลต์คือข้อความที่ใช้เฉลยข้อนี้`;
  const src = rec.clip || rec.native ? excerptUrl : canShow ? slideUrl(base, rec) : null;
  const openLabel = rec.clip ? 'ขยายภาพจากสไลด์' : 'เปิดเต็มหน้า';
  const ratio = rec.w / rec.h;

  return (
    <div className="vmx-evi">
      <div className="vmx-evi-head">
        <span className="k">{rec.method ? 'หลักที่ใช้แปลผลจาก' + kind : 'จาก' + kind + 'ที่เรียน'}</span>
        <span className="vmx-evi-cite" id={citeId}>{cite}</span>
      </div>
      {base !== null && (!wanted || (base === undefined && !mayJoin)) && (
        <button type="button" className="vmx-evi-ask" aria-describedby={citeId} onClick={() => { setWanted(true); setAsked(true); }}>{rec.native?.size > 4 * 1024 * 1024 ? `ดูสไลด์ที่ใช้เฉลย (${Math.ceil(rec.native.size / 1024 / 1024)} MB)` : 'ดูสไลด์ที่ใช้เฉลย'}</button>
      )}
      {canShow && state === 'failed' && (rec.native || rec.clip) ? (
        <a className="vmx-evi-frame" style={{ aspectRatio: String(crop.shape) }}
          href={readerUrl(rec.clip?.book.slug || rec.slug, rec.clip?.bookPage || rec.page)} target="_blank" rel="noopener noreferrer">
          <span className="vmx-evi-note">โหลดภาพสไลด์ไม่ได้<br />เปิดเอกสารในคลัง <Way to="external" /></span>
        </a>
      ) : canShow && (
        <button
          ref={triggerRef}
          type="button"
          className={`vmx-evi-frame${state === 'ready' ? ' is-ready' : ''}`}
          style={{ aspectRatio: String(crop.shape) }}
          onClick={() => state === 'ready' && setOpen(true)}
          aria-disabled={state !== 'ready' || undefined}
          aria-label={state === 'failed' ? `โหลดภาพไม่ได้: ${alt}` : `${openLabel}: ${alt}`}
        >
          {src && state !== 'failed' && (
            <Page
              src={src}
              rec={rec}
              alt={alt}
              lazy={late}
              onLoad={() => setState('ready')}
              // The box stays: a note takes the image's place. The address is asked for again with the next
              // question, which is what repairs a tab that kept an address from before the folder was moved.
              onError={() => { setState('failed'); if (!rec.clip && !rec.native) forgetEvidenceBase(); }}
              style={{ width: pct(1 / crop.cw), left: pct(-crop.cx / crop.cw), top: pct(-crop.cy / crop.ch) }}
            />
          )}
          {state === 'failed' && <span className="vmx-evi-note">โหลดภาพสไลด์ไม่ได้</span>}
          {state === 'ready' && (
            <span className="vmx-evi-hint" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
              <span className="vmx-evi-hint-text">{rec.clip ? 'ขยายภาพ' : 'ดูเต็มหน้า'}</span>
            </span>
          )}
        </button>
      )}
      {/* In <body>, not inside the verdict panel: that panel is a live region, and it animates with a transform. */}
      {open && src && createPortal((
        <div
          ref={dialogRef}
          onClick={close}
          role="dialog"
          aria-modal="true"
          aria-label={`${kind} ${cite}`}
          data-vmx-modal="true"
          tabIndex={-1}
          className="vmx-image-lightbox"
        >
          <button ref={closeRef} type="button" onClick={(e) => { e.stopPropagation(); close(); }} aria-label="ปิด" className="vmx-image-lightbox__close"><NavIcon name="close" size={22} /></button>
          {/* On a phone a landscape slide at screen width is too small to read: it opens magnified,
              scrolled to the highlighted lines, and is panned by dragging. */}
          <div
            className="vmx-evi-scroll"
            ref={scrollRef}
            style={narrow ? undefined : { width: `min(100%, calc((100vh - 120px) * ${ratio}))` }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vmx-evi-full" style={{ aspectRatio: `${rec.w} / ${rec.h}`, width: pct(zoom) }}>
              <Page src={src} rec={rec} alt={alt} style={{ width: '100%' }} />
            </div>
          </div>
          <div className="vmx-image-lightbox__hint">{cite}{rec.clip && `, ${rec.clip.book.title} หน้า ${rec.clip.bookPage}`}</div>
        </div>
      ), document.body)}
    </div>
  );
}


// A review row can acquire its source while it is visible. On a practice
// card a late arrival waits for a tap so the next-question button stays put.
export function EvidencePanel(props) {
  const picture = pictureFor(props.q.original || props.q);
  return <><SlideOrQuote {...props} />{picture && <AnswerPicture row={picture} />}</>;
}

function SlideOrQuote({ q, late, initialRequest }) {
  const [rec, setRec] = useState(() => evidenceFor(q));
  const [requested, setRequested] = useState(initialRequest);
  useEffect(() => {
    if (rec !== undefined || !(late || requested)) return;
    let live = true;
    warm(q.subject).then(() => { if (live) setRec(evidenceFor(q) || null); });
    return () => { live = false; };
  }, [q, late, requested, rec]);
  if (rec === undefined && !late && Object.hasOwn(EVIDENCE_LOADERS, q.subject)) {
    return <button type="button" className="vmx-btn vmx-btn-ghost" disabled={requested} onClick={() => setRequested(true)}>
      {requested ? 'กำลังดูแหล่งที่มา…' : 'ดูแหล่งที่มา'}
    </button>;
  }
  if (!rec) return requested ? <p>ยังไม่มีภาพสไลด์ที่ยืนยันสำหรับข้อนี้</p> : null;
  return [rec, ...(rec.more || [])].map((r, i) => <AnswerEvidence key={`${i}:${r.sha16}:${r.page}`} rec={r} late={late} />);
}
