import { useState } from 'react';

// Seven days as seven columns on one axis: how many answers, and how many of them right (below) and wrong (above).
// It used to be bars for the count with a line for the accuracy over them, two scales in one frame. Each day is a
// button as wide as its share of the card, so a finger never has to hit the column itself.
export default function WeekColumns({ week }) {
  const { days } = week;
  const most = Math.max(...days.map((d) => d.total));
  // The last day with an answer is what the student did most recently: open on it.
  const [at, setAt] = useState(() => days.reduce((last, d, i) => (d.total ? i : last), 6));
  const day = days[at];
  return (
    <div className="vmx-week">
      <div className="vmx-week-days" role="group" aria-label="กราฟการฝึก 7 วันล่าสุด" data-week-days>
        {days.map((d, i) => (
          <button key={d.date} type="button" aria-pressed={i === at} onClick={() => setAt(i)}
            aria-label={d.total ? `${d.name}, ${d.total} ข้อ, ${d.pct}%` : `${d.name}, ไม่ได้ฝึก`}>
            <span className="vmx-week-col" aria-hidden="true">
              <b>{d.total || ''}</b>
              {d.wrong > 0 && <i className="is-wrong" style={{ '--tall': d.wrong / most }} />}
              {d.right > 0 && <i className="is-right" style={{ '--tall': d.right / most }} />}
              {!d.total && <i className="is-none" />}
            </span>
            <span className={`vmx-week-letter${d.isToday ? ' is-today' : ''}`} aria-hidden="true">{d.letter}</span>
          </button>
        ))}
      </div>
      <p className="vmx-week-said" aria-live="polite">
        <strong>{day.name}</strong>
        {day.total ? (
          <>
            <span className="vmx-key is-right">{`ถูก ${day.right} ข้อ`}</span>
            <span className="vmx-key is-wrong">{`ผิด ${day.wrong} ข้อ`}</span>
          </>
        ) : <span>ไม่ได้ฝึก</span>}
      </p>
    </div>
  );
}
