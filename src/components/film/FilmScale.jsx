// A measured number on the line it is judged against: the normal band, or the
// value everything is compared with, and a dot for what was measured. Several
// rows share one line, so left and right are compared at a glance.
const place = (at, from, to) => `${Math.min(100, Math.max(0, ((at - from) / (to - from)) * 100))}%`;

/** `rows` [{ name, at, words }], `band` { from, to } and `line` { at, words } on a line from `from` to `to`. */
export default function FilmScale({ from, to, rows, band, line }) {
  return (
    <div className="vmx-desk-scale">
      {rows.map((row, i) => (
        <p key={i}>
          <span>{row.name}</span>
          <i aria-hidden="true">
            {band && <u style={{ left: place(band.from, from, to), right: `calc(100% - ${place(band.to, from, to)})` }} />}
            <s style={{ left: place(line.at, from, to) }} />
            <em style={{ left: place(row.at, from, to) }} />
          </i>
          <b translate="no">{row.words}</b>
        </p>
      ))}
      <p className="vmx-desk-axis" aria-hidden="true"><span /><i><small style={{ left: place(line.at, from, to) }}>{line.words}</small></i><b /></p>
    </div>
  );
}
