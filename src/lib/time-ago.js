// How long ago something happened, as a reader would say it. The one place for it: five files each had words of their
// own ("เมื่อกี้", "ชม.ที่แล้ว", the browser's "3 วันที่ผ่านมา"), and the English of the site did not know all of them.
/** @param {number | string | null | undefined} when epoch ms or an ISO date @param {number} [now] */
export function timeAgo(when, now = Date.now()) {
  const then = when ? new Date(when).getTime() : NaN;
  if (Number.isNaN(then)) return '';
  const min = Math.floor((now - then) / 60000);
  if (min < 1) return 'เมื่อสักครู่';
  if (min < 60) return `${min} นาทีที่แล้ว`;
  if (min < 1440) return `${Math.floor(min / 60)} ชั่วโมงที่แล้ว`;
  if (min < 10080) return `${Math.floor(min / 1440)} วันที่แล้ว`;
  const year = (/** @type {number} */ ts) => new Date(ts).toLocaleDateString('th-TH', { year: 'numeric', timeZone: 'Asia/Bangkok' });
  return new Date(then).toLocaleDateString('th-TH', {
    day: 'numeric', month: 'short', year: year(then) === year(now) ? undefined : 'numeric', timeZone: 'Asia/Bangkok',
  });
}
