// The last seven days on Home: the run in one number, the answers of each day as columns. One series on one scale, so
// it needs no legend; today and the fullest day carry their number, and the whole of it opens the progress page, where each day is told.
// A week with nothing in it was seven flat lines in half a panel: then the last twelve weeks stand there, and for a student who
// has answered nothing yet, a starting line (`art`).
import NavIcon from './NavIcon.jsx';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import { streakShown } from '../hooks/utils.js';
import { weeksTrack } from '../lib/study-record.js';

const sum = (cols) => cols.reduce((n, d) => n + d.count, 0);

export default function WeekGlance({ streakData, history, days, art, onOpen }) {
  const wide = useMediaQuery('(min-width: 1024px)');
  const run = streakShown(streakData, Date.now(), history);
  const week = sum(days);
  const weeks = week ? null : weeksTrack(history);
  const long = weeks ? sum(weeks) : 0;
  const cols = long ? weeks : days;
  const total = week + long;
  const most = Math.max(1, ...cols.map((d) => d.count));
  // Two figures at most, today's and the highest day's: with a figure on every day of a tie, the one bar without looked broken.
  const top = cols.map((d) => d.count).lastIndexOf(most);
  const named = (d, i) => d.isToday || (i === top && !cols.some((c) => c.isToday && c.count === most));
  return (
    <button type="button" className={`vmx-glance${long ? ' is-weeks' : ''}${total ? '' : ' is-new'}`} data-week-glance onClick={onOpen}
      aria-label={long ? `12 สัปดาห์ล่าสุดทำ ${long} ข้อ, เปิดความคืบหน้า`
        : total > 0 ? `ต่อเนื่อง ${run} วัน, 7 วันล่าสุดทำ ${total} ข้อ, เปิดความคืบหน้า` : 'เริ่มวันแรกวันนี้, เปิดความคืบหน้า'}>
      <span className="vmx-glance-run">
        <NavIcon name="flame" size={26} />
        {run > 0 ? <><b>{run}</b><span>วันต่อเนื่อง</span></>
          : total > 0 ? <><b>{total}</b><span>{long ? 'ข้อใน 12 สัปดาห์' : 'ข้อใน 7 วัน'}</span></>
            : <strong>เริ่มวันแรกวันนี้</strong>}
      </span>
      {!total && art && wide && <img className="vmx-glance-art" src={art.src} alt="" />}
      <span className="vmx-glance-days" style={total > 0 ? undefined : { '--high': '0px' }}>
        {cols.map((d, i) => (
          <span key={d.date} className={d.isToday ? 'is-today' : undefined}>
            {d.count > 0 && named(d, i) && <b>{d.count}</b>}
            <i className={d.count ? undefined : 'is-none'} style={d.count ? { '--tall': d.count / most } : undefined} />
            <span>{d.dowLabel}</span>
          </span>
        ))}
      </span>
    </button>
  );
}
