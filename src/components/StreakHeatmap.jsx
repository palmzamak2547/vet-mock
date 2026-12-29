// ============================================================
// StreakHeatmap — GitHub-style year activity grid
// ============================================================
// Visualizes daily practice volume over the last 12 months. Each cell
// = one day; color intensity = Qs answered. SVG-based, no library.
// A finger moved over the map (or a mouse) names the day under it: a cell is
// 12 px, too small to aim at, so the whole map listens and finds the cell.
//
// Layout: 7 rows (Sun-Sat) × N weeks. Right-most column = today;
// cells fill leftward. Month labels above. Day labels for Mon/Wed/Fri.
//
// Why: encouragement loop — visible streaks + small daily commits
// reward consistent study, identical to GitHub's contribution graph
// that makes devs habit-form their commit cadence.
// ============================================================

import { useMemo, useState } from 'react';

const CELL = 12;            // px per day cell
const GAP = 2;              // gap between cells: with 3 the year was 37 px wider than its card on an iPad on its side
const ROWS = 7;             // days per week (Sun=0..Sat=6)
const WEEKS = 52;
const PAD_TOP = 18;         // space for month labels
const PAD_LEFT = 30;        // space for day labels: "Mon" in English needs 28 px

// Bucket → CSS color. 5 levels using warm gold/amber gradient
// matching the app's streak theme (fire/gold palette).
function bucket(n) {
  if (n === 0) return 0;
  if (n < 5) return 1;
  if (n < 15) return 2;
  if (n < 30) return 3;
  return 4;
}

// One hue, each step further from the empty cell than the last, in every theme and palette: the page's gold
// ink mixed into the empty cell. (Four gold tokens stood here in an order that put the darkest second.)
const mix = (share) => `color-mix(in srgb, var(--clr-gold-text) ${share}%, var(--clr-surface-2))`;
const FILL = ['var(--clr-surface-2)', mix(24), mix(48), mix(74), 'var(--clr-gold-text)'];
const side = CELL - 4;
const square = ({ w, d }) => `M${w * (CELL + GAP) + 2} ${PAD_TOP + d * (CELL + GAP)}h${side}q2 0 2 2v${side}q0 2-2 2h-${side}q-2 0-2-2v-${side}q0-2 2-2z`;

// A phone shows about four of the twelve months: open on this week, not on last January.
const openOnThisWeek = (el) => { if (el) el.scrollLeft = el.scrollWidth; };

export default function StreakHeatmap({ history = [] }) {
  const [hovered, setHovered] = useState(null);

  // Build 7 × WEEKS grid keyed by (week, dow) where week is days-back / 7
  // and dow is the day-of-week in our column. We anchor on today's date
  // so the right-most column is the current week, fading into the past.
  const grid = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const totalDays = WEEKS * 7;
    // Map historic dates to count (only count the date day, not time)
    const counts = new Map();
    for (const h of history) {
      const d = new Date(h.date);
      d.setHours(0, 0, 0, 0);
      const key = d.getTime();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    // Compute the very-leftmost day in the grid: today - (totalDays-1)
    // then snap to the start of THAT week (Sun) so the grid aligns
    const startMs = today.getTime() - (totalDays - 1) * 86400000;
    const startD = new Date(startMs);
    const dow = startD.getDay(); // 0=Sun
    const gridStart = new Date(startMs - dow * 86400000); // back to Sunday
    const cells = [];
    let total = 0, studied = 0;
    for (let w = 0; w < WEEKS + 1; w++) {
      for (let d = 0; d < ROWS; d++) {
        const cellDate = new Date(gridStart.getTime() + (w * 7 + d) * 86400000);
        if (cellDate > today) break;
        const c = counts.get(cellDate.getTime()) || 0;
        total += c;
        if (c) studied += 1;
        cells.push({ w, d, date: cellDate, count: c });
      }
    }
    return { cells, total, studied };
  }, [history]);

  if (grid.cells.length === 0) {
    return (
      <div className="vmx-empty" style={{ fontSize: 14 }}>
        ยังไม่มีข้อมูลเลย: เริ่มทำข้อสอบเพื่อดูสถิติ
      </div>
    );
  }

  // Find unique month labels (for column labels — first cell of each month)
  const monthLabels = [];
  let lastMonth = -1;
  for (const c of grid.cells) {
    if (c.d !== 0) continue; // only Sundays for top label alignment
    const m = c.date.getMonth();
    if (m !== lastMonth) {
      monthLabels.push({ w: c.w, label: c.date.toLocaleDateString('th-TH', { month: 'short' }) });
      lastMonth = m;
    }
  }
  // A label needs about three weeks of width: the first month is often a week
  // or two of a month cut by the start of the grid, and its name printed over
  // the next one's. Drop a label the next one follows within four weeks.
  for (let i = monthLabels.length - 2; i >= 0; i -= 1) {
    if (monthLabels[i + 1].w - monthLabels[i].w < 4) monthLabels.splice(i, 1);
  }

  const pick = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const w = Math.floor((e.clientX - box.left) / (CELL + GAP));
    const d = Math.floor((e.clientY - box.top - PAD_TOP) / (CELL + GAP));
    setHovered(grid.cells.find((c) => c.w === w && c.d === d) || null);
  };

  const SVG_W = (WEEKS + 1) * (CELL + GAP);
  const SVG_H = PAD_TOP + ROWS * (CELL + GAP);

  return (
    <div className="vmx-heatmap-wrapper">
      <div className="vmx-heatmap-header">
        <span className="vmx-heatmap-total">
          {`${grid.total.toLocaleString('en-US')} ข้อ ใน ${grid.studied} วัน`}
        </span>
        {hovered && (
          <span className="vmx-heatmap-tooltip" role="status">
            {`${hovered.date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}, ${hovered.count} ข้อ`}
          </span>
        )}
      </div>
      <div style={{ display: 'flex' }}>
        {/* Day labels (Mon/Wed/Fri), beside the months so they stay while the months scroll. */}
        <svg width={PAD_LEFT} height={SVG_H} aria-hidden="true" style={{ flexShrink: 0 }}>
          {[1, 3, 5].map((d) => (
            <text
              key={d}
              x={2}
              y={PAD_TOP + d * (CELL + GAP) + 9}
              fontSize="14"
              fontFamily="var(--vmx-sans)"
              fill="var(--clr-ink-soft)"
            >
              {['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'][d]}
            </text>
          ))}
        </svg>
        <div ref={openOnThisWeek} className="vmx-heatmap-scroll">
        <svg width={SVG_W} height={SVG_H} role="img" aria-label="แผนที่ความหนาแน่นกิจกรรม 12 เดือน"
          onPointerMove={(e) => { if (e.pointerType === 'mouse') pick(e); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHovered(null); }} onClick={pick}>
          {/* Month labels */}
          {monthLabels.map((m) => (
            <text
              key={`${m.w}-${m.label}`}
              x={m.w * (CELL + GAP)}
              y={12}
              fontSize="14"
              fontFamily="var(--vmx-sans)"
              fill="var(--clr-ink-soft)"
            >
              {m.label}
            </text>
          ))}
          {/* One path per step, not a square per day: 378 squares with a name each were 756 elements. */}
          {FILL.map((fill, step) => {
            const cells = grid.cells.filter((c) => bucket(c.count) === step);
            return cells.length > 0 && <path key={step} fill={fill} d={cells.map((c) => square(c)).join('')} />;
          })}
          {hovered && <path d={square(hovered)} fill="none" stroke="var(--clr-ink)" strokeWidth="2" />}
        </svg>
        </div>
      </div>
      {/* Legend */}
      <div className="vmx-heatmap-legend">
        <span>น้อย</span>
        {[0, 1, 2, 3, 4].map((b) => (
          <span key={b} className={`vmx-heatmap-legend-dot ${b >= 3 ? 'vmx-heatmap-legend-hot' : ''}`} style={{ background: FILL[b] }} />
        ))}
        <span>มาก</span>
      </div>
    </div>
  );
}
