// A share of a whole as a ring, with whatever is said in the middle of it. The ring is drawn; the number it shows
// is always written as text beside or inside it, so nothing rests on the drawing alone.
export default function RingMeter({ value, size = 128, stroke = 12, className = '', children }) {
  const r = 50 - (stroke / size) * 50;
  const share = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <span className={`vmx-ring ${className}`.trim()} style={{ '--ring': `${size}px`, '--ring-stroke': (stroke / size) * 100, '--ring-share': share }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="vmx-ring-track" cx="50" cy="50" r={r} pathLength="100" />
        {share > 0 && <circle className="vmx-ring-share" cx="50" cy="50" r={r} pathLength="100" />}
      </svg>
      <span className="vmx-ring-in">{children}</span>
    </span>
  );
}
