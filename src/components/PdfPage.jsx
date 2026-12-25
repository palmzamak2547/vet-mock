// ============================================================
// PdfPage — one page of the scrolling reader
// ============================================================
//
// The reader is a scrolling column and this is one row of it. Each page:
//
//   • knows its own number, which is what a stroke drawn here is filed under
//   • draws itself only when it comes near the frame, and lets go of its
//     bitmap when it goes far away again — a 300-page textbook cannot hold 300
//     rasters, and on iOS a tab that tries is killed with no error at all
//   • reserves its height BEFORE it is drawn, so the column does not jump under
//     the reader's hand as pages arrive
//   • never goes blank once it has been seen. A new size is drawn on a canvas
//     of its own and changes places with the old one when it is done; until
//     then the old picture stands stretched. A page let go of leaves a small
//     picture behind for when it comes back.
//
// Which page draws first is lib/reader/raster-queue.js. Drawing state (the
// stroke in progress, the pinch, the pan) lives in the parent, because a
// gesture can begin on one page and end on another. This component only
// supplies its own page number to the handlers it is given.

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { inkShows, inkScaleOf, redrawInk, setInkScale } from '../lib/ink.js';
import { rasterDensity } from '../lib/reader/raster-queue.js';
import NavIcon from './NavIcon.jsx';

// How far outside the frame a page still draws, in frame heights each way.
const RUNWAY = 1.5;
/** Width of the picture a page leaves behind, in device pixels. */
const SMALL_W = 180;
/** A page that is quick to draw says nothing; a slow one says that it is on its way. */
const SAY_AFTER_MS = 500;

const free = (canvas) => { if (canvas) { canvas.width = 0; canvas.height = 0; } };
// The page's picture fills its row, whatever size it was drawn at.
const SHEET_STYLE = 'display:block;width:100%;height:100%';

// memo: the parent re-renders on every toast, sync-badge tick and panel
// toggle, and without this each of those re-rendered every page in the
// column. All props are stable except the two that SHOULD invalidate a page:
// its own strokes array and the active flag.
export default memo(function PdfPage({
  pdfDoc,
  pageNum,
  scale,
  zoom = 1,
  guess = null, // the first page's size in points, until this one has said its own
  wait = false, // the document has not shown its first page yet, and this is not it
  strokes,
  queue,
  small, // Map: page number -> the small picture it left behind
  onDrawn,
  handlers,
  registerOverlay,
  active,
  scrollRoot,
  layer = null, // (w, h) => the lasso, on the one page that has it
}) {
  const rowRef = useRef(null);
  const sheetRef = useRef(null); // the element that holds the page's picture
  const pictureRef = useRef(null); // the canvas in it: { canvas, sharp }
  const overlayRef = useRef(null);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [measured, setMeasured] = useState(null); // the pdf.js page, once it has answered
  const [renderStatus, setRenderStatus] = useState('idle');
  const [renderAttempt, setRenderAttempt] = useState(0);
  const [slow, setSlow] = useState(false);

  // ── near the frame, and in it ────────────────────────────────────────
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); setSeen(true); return undefined; }
    // The root MUST be the scrolling frame, not the viewport. With a null root
    // the browser clips the target against every scrolling ancestor BEFORE it
    // applies rootMargin, so a row scrolled out of the frame is already gone
    // and no amount of runway brings it back — measured: exactly one page
    // rendered at a time, and a page only started drawing once it was already
    // on screen.
    const root = scrollRoot?.current || el.parentElement || null;
    const io = new IntersectionObserver(
      (entries) => { for (const e of entries) setNear(e.isIntersecting); },
      { root, rootMargin: `${Math.round(RUNWAY * 100)}% 0px` },
    );
    const inView = new IntersectionObserver(
      (entries) => { for (const e of entries) setSeen(e.isIntersecting); },
      { root },
    );
    io.observe(el);
    inView.observe(el);
    return () => { io.disconnect(); inView.disconnect(); };
  }, [scrollRoot]);

  // ── the page's own size, known before it is drawn ────────────────────
  // pdf.js is asked for the page once per document, not once per zoom step.
  // The size at any scale is getViewport's own arithmetic on that page, done
  // here in render, so a zoom resizes every row in the same render as the new
  // scale.
  //
  // A row handed another document keeps the page it has until the new one
  // answers, exactly as it kept its old size before, so the column does not
  // collapse to placeholders for the length of a worker round trip.
  //
  // `wait`: where a page stands in the file is where its size has to be read,
  // so a hundred rows asking at once fetched a deck from end to end before the
  // one page the reader had come for (lib/pdf-range-source.js).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!pdfDoc || wait) return;
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (!cancelled) setMeasured(page);
      } catch { /* a page that will not measure will not render either */ }
    })();
    return () => { cancelled = true; };
  }, [pdfDoc, pageNum, wait]);

  const size = useMemo(() => { // { w, h } in CSS px at this scale
    if (!measured) return null;
    try {
      const vp = measured.getViewport({ scale });
      return { w: Math.floor(vp.width), h: Math.floor(vp.height) };
    } catch { return null; }
  }, [measured, scale]);

  const density = size
    ? rasterDensity(size.w, size.h, { ratio: typeof window === 'undefined' ? 1 : window.devicePixelRatio, seen })
    : 0;

  // ── the page's picture ───────────────────────────────────────────────
  function show(canvas, sharp) {
    const sheet = sheetRef.current;
    if (!sheet) { free(canvas); return; }
    canvas.style.cssText = SHEET_STYLE;
    const old = pictureRef.current?.canvas;
    pictureRef.current = { canvas, sharp };
    if (old && old.parentNode === sheet) sheet.replaceChild(canvas, old);
    else sheet.appendChild(canvas);
    if (old !== canvas) free(old);
  }

  // Leaves a small picture and lets the large one go. Setting width to 0 is
  // what actually frees it; dropping the canvas leaves its store allocated
  // until the collector comes.
  function letGo() {
    const had = pictureRef.current;
    if (!had?.canvas.width) return;
    if (had.sharp && small) {
      const w = Math.min(SMALL_W, had.canvas.width);
      const h = Math.max(1, Math.round((had.canvas.height / had.canvas.width) * w));
      const keep = small.get(pageNum) || document.createElement('canvas');
      keep.width = w;
      keep.height = h;
      keep.getContext('2d')?.drawImage(had.canvas, 0, 0, w, h);
      small.delete(pageNum);
      small.set(pageNum, keep); // last in the map: the last to be dropped
      while (small.size > 60) { const [first, old] = small.entries().next().value; free(old); small.delete(first); }
    }
    free(had.canvas);
    had.sharp = false;
  }

  function showSmall() {
    const kept = small?.get(pageNum);
    if (!kept?.width || pictureRef.current?.canvas.width) return;
    const c = document.createElement('canvas');
    c.width = kept.width;
    c.height = kept.height;
    c.getContext('2d')?.drawImage(kept, 0, 0);
    show(c, false);
  }

  // Before paint: a page coming back shows its small picture in the frame it
  // comes back in, and a page that starts empty has a canvas to be asked about.
  useLayoutEffect(() => {
    if (!sheetRef.current) return;
    if (!pictureRef.current) show(Object.assign(document.createElement('canvas'), { width: 0, height: 0 }), false);
    if (near) showSmall();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near]);

  // ── the ink's canvas ─────────────────────────────────────────────────
  // Most pages carry no ink, and an empty canvas costs as much memory as a full
  // one: it gets its pixels with the first stroke, on the page or in the hand.
  const inkRef = useRef({});
  inkRef.current = { size, scale, density, strokes };
  function fitInk() {
    const c = overlayRef.current;
    const { size: box, scale: at, density: d, strokes: list } = inkRef.current;
    if (!c || !box || !d) return;
    const w = Math.round(box.w * d);
    const h = Math.round(box.h * d);
    if (c.width === w && c.height === h) return;
    c.width = w;
    c.height = h;
    setInkScale(c, (w / box.w) * at);
    redrawInk(c, list, inkScaleOf(c, d * at));
  }

  useLayoutEffect(() => {
    const c = overlayRef.current;
    if (!c || !size) return;
    if (!near) { free(c); return; }
    if (!strokes?.length && !c.width) return;
    if (!c.width) { fitInk(); return; }
    // At a new zoom the ink stands stretched like the page, and is drawn again with it.
    if (!inkShows(c, strokes)) redrawInk(c, strokes, inkScaleOf(c, density * scale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes, near, !size]);

  // ── draw, and release when far away ──────────────────────────────────
  useEffect(() => {
    if (!pdfDoc || !size || !density) return undefined;
    if (!near) {
      letGo();
      setRenderStatus('idle');
      return undefined;
    }
    if (wait) return undefined;
    let over = false;
    let task = null;
    setRenderStatus('loading');
    const withdraw = queue.add({
      // How far the row stands from the frame, asked when the line is looked at.
      rank: () => {
        const a = rowRef.current?.getBoundingClientRect();
        const b = scrollRoot?.current?.getBoundingClientRect();
        if (!a || !b) return 0;
        return Math.max(0, a.top - b.bottom, b.top - a.bottom);
      },
      run: async (gate) => {
        let canvas = null;
        try {
          const page = await pdfDoc.getPage(pageNum);
          if (over) return;
          canvas = document.createElement('canvas');
          canvas.width = Math.round(size.w * density);
          canvas.height = Math.round(size.h * density);
          task = page.render({
            canvasContext: canvas.getContext('2d'),
            viewport: page.getViewport({ scale: scale * (canvas.width / size.w) }),
          });
          task.onContinue = gate; // the queue may stop it between two strokes of the page
          await task.promise;
          if (over) { free(canvas); return; }
          task = null;
          show(canvas, true);
          canvas = null;
          if (overlayRef.current?.width || inkRef.current.strokes?.length) fitInk();
          setRenderStatus('ready');
          onDrawn?.(pageNum);
        } catch (e) {
          free(canvas);
          if (!over && e?.name !== 'RenderingCancelledException') {
            setRenderStatus('error');
            console.error('[pdf-page] render failed on page', pageNum, e);
            onDrawn?.(pageNum); // it has had its turn: the others need not wait for it
          }
        }
      },
    });
    return () => {
      over = true;
      withdraw();
      if (task) { try { task.cancel(); } catch { /* already done */ } }
    };
    // `strokes` is deliberately absent: repainting the ink does not need the
    // page rendered again, and the effect above does it on its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfDoc, pageNum, scale, near, wait, size?.w, size?.h, density, queue, renderAttempt]);

  // A phone short of graphics memory takes a canvas back. The browser says when
  // it may be drawn on again.
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return undefined;
    const again = () => { free(overlayRef.current); setRenderAttempt((n) => n + 1); };
    row.addEventListener('contextrestored', again, true);
    return () => row.removeEventListener('contextrestored', again, true);
  }, []);

  useEffect(() => () => { free(pictureRef.current?.canvas); free(overlayRef.current); }, []);

  useEffect(() => {
    registerOverlay?.(pageNum, { get current() { return overlayRef.current; }, open: () => fitInk() });
    return () => registerOverlay?.(pageNum, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageNum, registerOverlay]);

  // Nothing to look at yet, and it takes a while: say so.
  const waiting = near && renderStatus === 'loading' && !pictureRef.current?.canvas.width;
  useEffect(() => {
    if (!waiting) { setSlow(false); return undefined; }
    const t = setTimeout(() => setSlow(true), SAY_AFTER_MS);
    return () => clearTimeout(t);
  }, [waiting]);

  const h = size?.h ?? Math.floor((guess?.h ?? 800) * (scale || 1));
  const w = size?.w ?? Math.floor((guess?.w ?? 600) * (scale || 1));
  const hasInk = (strokes?.length || 0) > 0;

  return (
    <div
      ref={rowRef}
      data-page={pageNum}
      data-render-state={renderStatus}
      data-sized={size ? '' : undefined} // its own size, not the placeholder's
      className={`vmx-pdf-page${active ? ' is-active' : ''}${layer ? ' has-layer' : ''}`}
      style={{ width: w, height: h, marginBottom: 14 * zoom }}
    >
      <div ref={sheetRef} className="vmx-pdf-sheet" />
      <canvas
        ref={overlayRef}
        width={0}
        height={0}
        className="vmx-pdf-ink"
        {...(handlers || {})}
      />
      {near && (renderStatus === 'error' || (waiting && slow)) && (
        <div className={`vmx-pdf-page-note${renderStatus === 'error' ? ' is-error' : ''}`}>
          {renderStatus === 'error' ? <>
            <p role="alert">โหลดหน้า {pageNum} ไม่สำเร็จ</p>
            <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => setRenderAttempt((n) => n + 1)}>ลองโหลดหน้าอีกครั้ง</button>
          </> : <span role="status">กำลังโหลดหน้า {pageNum}…</span>}
        </div>
      )}
      {/* Under the page: in a scrolling column the counter at the foot of the
          screen speaks of one page only, and on the page it hid a corner. */}
      <span aria-hidden="true" className="vmx-pdf-page-number">{hasInk && <NavIcon name="pen" size={12} />}{pageNum}</span>
      {/* The layer is laid out in this page's CSS px, which only the page knows. */}
      {layer ? layer(w, h) : null}
    </div>
  );
});
