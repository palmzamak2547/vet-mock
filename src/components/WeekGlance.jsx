// The last seven days on Home: the run in one number, the answers of each day as columns. One series on one scale, so
// it needs no legend; today and the fullest day carry their number, and the whole of it opens the progress page, where each day is told.
import NavIcon from './NavIcon.jsx';
import { streakShown } from '../hooks/utils.js';

export default function WeekGlance({ streakData, history, days, onOpen }) {
  const run = streakShown(streakData, Date.now(), history);
  const total = days.reduce((n, d) => n + d.count, 0);
  const most = Math.max(1, ...days.map((d) => d.count));
  return (
    <button type="button" className="vmx-glance" data-week-glance onClick={onOpen}
      aria-label={total > 0 ? `ต่อเนื่อง ${run} วัน, 7 วันล่าสุดทำ ${total} ข้อ, เปิดความคืบหน้า` : 'เริ่มวันแรกวันนี้, เปิดความคืบหน้า'}>
      <span className="vmx-glance-run">
        <NavIcon name="flame" size={26} />
        {run > 0 ? <><b>{run}</b><span>วันต่อเนื่อง</span></>
          : total > 0 ? <><b>{total}</b><span>ข้อใน 7 วัน</span></>
            : <strong>เริ่มวันแรกวันนี้</strong>}
      </span>
      <span className="vmx-glance-days" style={total > 0 ? undefined : { '--high': '0px' }}>
        {days.map((d) => (
          <span key={d.date} className={d.isToday ? 'is-today' : undefined}>
            {d.count > 0 && (d.isToday || d.count === most) && <b>{d.count}</b>}
            <i className={d.count ? undefined : 'is-none'} style={d.count ? { '--tall': d.count / most } : undefined} />
            <span>{d.dowLabel}</span>
          </span>
        ))}
      </span>
    </button>
  );
}
