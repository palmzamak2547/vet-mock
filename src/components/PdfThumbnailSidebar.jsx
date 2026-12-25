// ============================================================
// PdfThumbnailSidebar: the document's pages, small, beside or over the reader
// ============================================================
//
// Every row has its frame from the start, so nothing moves while the pictures come. A picture is drawn when its row
// is near the rail's view, once, and in the reader's own line of drawing (lib/reader/raster-queue.js) behind every
// page of the column: the rail never takes the thread from the page a hand is moving.
//
// The rail follows the reader: the page being read is kept in view.
//
// ============================================================

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const THUMB_W = 240; // device pixels: the row is about 110 points wide
const BEHIND_THE_PAGES = 1e6;

export default function PdfThumbnailSidebar({ pdfDoc, currentPage, onPageSelect, annotatedPages, queue, wait = false }) {
  const railRef = useRef(null);
  const total = pdfDoc?.numPages || 0;
  const [shape, setShape] = useState(0); // the first page's proportions stand for every page not measured yet
  useEffect(() => {
    let over = false;
    pdfDoc?.getPage(1).then((page) => {
      const { width, height } = page.getViewport({ scale: 1 });
      if (!over) setShape(width / height);
    }).catch(() => { /* the page in the column says so */ });
    return () => { over = true; };
  }, [pdfDoc]);

  const selectRef = useRef(onPageSelect);
  selectRef.current = onPageSelect;
  const select = useCallback((n) => selectRef.current?.(n), []);

  useLayoutEffect(() => {
    const rail = railRef.current;
    const row = rail?.children[currentPage - 1];
    if (!row) return;
    const top = row.offsetTop - rail.scrollTop;
    if (top < 0 || top + row.offsetHeight > rail.clientHeight) rail.scrollTop = row.offsetTop - (rail.clientHeight - row.offsetHeight) / 2;
  }, [currentPage, shape]);

  if (!pdfDoc) return null;
  return (
    <div ref={railRef} className="vmx-pdf-sidebar" role="list" aria-label="หน้าของ PDF" style={{ '--shape': shape || 0.75 }}>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <Thumb key={n} pdfDoc={pdfDoc} pageNum={n} isActive={n === currentPage}
          hasAnnotation={annotatedPages?.has(n) || false} onSelect={select} queue={queue} wait={wait} />
      ))}
    </div>
  );
}

const Thumb = memo(function Thumb({ pdfDoc, pageNum, isActive, hasAnnotation, onSelect, queue, wait }) {
  const rowRef = useRef(null);
  const canvasRef = useRef(null);
  const [near, setNear] = useState(false);
  const [shape, setShape] = useState(0);

  useEffect(() => {
    const el = rowRef.current;
    if (!el || near) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return undefined; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setNear(true);
    }, { root: el.parentElement, rootMargin: '60% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near || wait) return undefined; // the page itself is drawn first
    let over = false;
    let task = null;
    const withdraw = queue.add({
      rank: () => {
        const row = rowRef.current; const rail = row?.parentElement;
        return BEHIND_THE_PAGES + (rail ? Math.abs(row.offsetTop - rail.scrollTop) : 0);
      },
      run: async (gate) => {
        const page = await pdfDoc.getPage(pageNum);
        const canvas = canvasRef.current;
        if (over || !canvas) return;
        const one = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: THUMB_W / one.width });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        setShape(one.width / one.height);
        task = page.render({ canvasContext: canvas.getContext('2d'), viewport });
        task.onContinue = gate;
        // A page that will not draw stays blank here: the column says what went wrong.
        await task.promise;
      },
    });
    return () => { over = true; withdraw(); task?.cancel(); };
  }, [near, pdfDoc, pageNum, queue, wait]);

  return (
    <button ref={rowRef} type="button" className="vmx-pdf-thumb" onClick={() => onSelect(pageNum)}
      aria-current={isActive ? 'page' : undefined}
      aria-label={`หน้า ${pageNum}${hasAnnotation ? ' (มี annotation)' : ''}`}>
      <span className="vmx-pdf-thumb-sheet" style={shape ? { '--shape': shape } : undefined}>
        <canvas ref={canvasRef} width="0" height="0" />
        {hasAnnotation && <span aria-hidden="true" className="vmx-pdf-thumb-inked" />}
      </span>
      <span className="vmx-pdf-thumb-number">{pageNum}</span>
    </button>
  );
});
