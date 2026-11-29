// The download button's three faces: the arrow, the ring that fills while
// the file is read (a square inside it stops the read), and the tick when the
// file is ready. All draw in currentColor.

export const DownloadGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 12.5h11" />
  </svg>
);

/** pct 0 to 100; null while the size is unknown (the arc turns instead). */
export const ProgressRing = ({ pct }) => (
  <svg className={`vmx-dl-ring${pct == null ? ' is-unknown' : ''}`} viewBox="0 0 20 20" aria-hidden="true">
    <circle className="vmx-dl-ring-track" cx="10" cy="10" r="8" />
    <circle className="vmx-dl-ring-arc" cx="10" cy="10" r="8" pathLength="100" style={{ strokeDasharray: `${pct == null ? 25 : pct} 100` }} />
    <rect className="vmx-dl-ring-stop" x="7" y="7" width="6" height="6" rx="1" />
  </svg>
);

export const DoneGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8.5 6.5 12 13 4.5" />
  </svg>
);
