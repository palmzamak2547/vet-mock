// The start of a review, seen and not read: today's round as a row of cards, and the week to come as seven columns.

/** One small card for each card of the round, the ones that are due first. A long round is one bar in two shares. */
export function PackToday({ due, fresh, hidden = false }) {
  const total = due + fresh;
  if (!total) return null;
  return (
    <div className={`vmx-pack${hidden ? ' vmx-decide-ghost' : ''}`} aria-hidden={hidden || undefined}>
      <span className={`vmx-pack-row${total > 50 ? ' is-long' : ''}`} aria-hidden="true">
        {total > 50
          ? [['is-due', due], ['is-new', fresh]].map(([kind, n]) => n > 0 && <i key={kind} className={kind} style={{ flexGrow: n }} />)
          : Array.from({ length: total }, (_, n) => <i key={n} className={n < due ? 'is-due' : 'is-new'} style={{ animationDelay: `${n * 12}ms` }} />)}
      </span>
      <span className="vmx-pack-key">
        {due > 0 && <span className="is-due"><i aria-hidden="true" />{`ค้างทบทวน ${due.toLocaleString()}`}</span>}
        {fresh > 0 && <span className="is-new"><i aria-hidden="true" />{`ใหม่ ${fresh.toLocaleString()}`}</span>}
      </span>
    </div>
  );
}

/** The colour of the row above means the same here: the part of today's column in it can be reviewed now, the rest comes
    due later. Drawn only when a card comes due after today: a single column says no more than the row. */
export function DueWeek({ days }) {
  if (!days.slice(1).some((d) => d.count)) return null;
  const most = Math.max(...days.map((d) => d.count));
  return (
    <section className="vmx-due-week" aria-labelledby="vmx-due-week-h">
      <h2 id="vmx-due-week-h">ถึงรอบใน 7 วัน</h2>
      <ol role="list">
        {days.map((d, i) => (
          <li key={d.day} className={i === 0 ? 'is-today' : undefined}>
            <b>{d.count || ''}</b>
            <i aria-hidden="true" className={d.count ? undefined : 'is-none'} style={d.count ? { '--tall': d.count / most } : undefined}>
              {d.now > 0 && <i style={{ height: `${(d.now / d.count) * 100}%` }} />}
            </i>
            <span>{d.label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
