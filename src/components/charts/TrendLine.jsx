// One course over some days, as a small line of its own with the 70% line behind it. Several courses are several of
// these, each on the same scale, and not one frame with a line in a colour for each.
// The drawing is stretched to its box and the lines keep their thickness: scaled as a picture, one course alone on
// an iPad was a line 10 px thick with a dot of 30.
const W = 160, H = 56, PAD = 6;

export default function TrendLine({ points, days, goal = 70, floor = 0, label }) {
  const x = (day) => PAD + ((W - PAD * 2) * day) / Math.max(1, days - 1);
  const y = (pct) => PAD + (H - PAD * 2) * (1 - (pct - floor) / (100 - floor));
  const last = points[points.length - 1];
  // A line of no length with round ends is a dot that stays round.
  const dot = `M${x(last.day).toFixed(1)} ${y(last.pct).toFixed(1)}h0`;
  return (
    <svg className="vmx-trend" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <line className="vmx-trend-goal" x1={PAD} x2={W - PAD} y1={y(goal)} y2={y(goal)} />
      <polyline points={points.map((p) => `${x(p.day).toFixed(1)},${y(p.pct).toFixed(1)}`).join(' ')} />
      <path className="vmx-trend-ring" d={dot} />
      <path className="vmx-trend-dot" d={dot} />
    </svg>
  );
}
