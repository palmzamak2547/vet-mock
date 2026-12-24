// ============================================================
// CalendarFollow: the exam timetable in the student's own calendar
// ============================================================
// What works on the device in hand comes first. An iPhone follows the whole
// timetable in one tap. Google's phone app cannot follow an address, so on a
// phone its button opens the papers ahead, one tap each. Such an event is a
// copy that no later change reaches, so the list says that, and how the whole
// timetable gets there. A computer gets all three apps. The connected
// apps page and the timetable page show the same thing.
// ============================================================

import { useMemo, useState } from 'react';
import '../styles-connect.css';
import { CALENDAR_YEARS, followLinks, googlePaperUrl, papersAhead } from '../lib/exam-calendar.js';
import { examTitle } from '../data/schedule.js';
import { installEnvironment } from '../lib/install-guide.js';
import { copyText } from '../lib/clipboard.js';

const PAGE = 'https://vetmock.com/app/connect';

const device = () => {
  const nav = typeof navigator === 'undefined' ? {} : navigator;
  const { ios } = installEnvironment({
    ua: nav.userAgent, platform: nav.platform, maxTouchPoints: nav.maxTouchPoints,
    touchEnd: typeof document !== 'undefined' && 'ontouchend' in document,
  });
  return { ios, phone: ios || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) };
};

const day = (date) => new Date(date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function Target({ logo, name, note, ...rest }) {
  const Tag = rest.href ? 'a' : 'button';
  return (
    <Tag className="vmx-conn-target" {...(rest.href ? { rel: 'noopener noreferrer' } : { type: 'button' })} {...rest}>
      <img src={`/brand/${logo}.svg`} alt="" width="22" height="22" loading="lazy" decoding="async" />
      <span className="vmx-conn-target-words">{name}{note && <small>{note}</small>}</span>
    </Tag>
  );
}

export default function CalendarFollow({ year: given }) {
  const [year, setYear] = useState(CALENDAR_YEARS.includes(given) ? given : CALENDAR_YEARS.at(-1));
  const [onGoogle, setOnGoogle] = useState(false);
  const [said, setSaid] = useState('');
  const { ios, phone } = useMemo(device, []);
  const links = followLinks(year);
  const ahead = useMemo(() => papersAhead(year), [year]);

  const copy = async (what, words) => { setSaid((await copyText(what)).ok ? words : 'คัดลอกไม่สำเร็จ ลองอีกครั้ง'); };
  const sendPage = async () => {
    if (typeof navigator.share !== 'function') { copy(PAGE, 'คัดลอกลิงก์แล้ว เปิดบนคอมได้เลย'); return; }
    try { await navigator.share({ url: PAGE }); } catch (err) { if (err?.name !== 'AbortError') copy(PAGE, 'คัดลอกลิงก์แล้ว เปิดบนคอมได้เลย'); }
  };

  return (
    <div className="vmx-conn-follow">
      <p className="vmx-conn-does">
        {ahead.length > 0
          ? <><span>{`สอบอีก ${ahead.length} วิชา`}</span> <span>{`วิชาถัดไป ${examTitle(ahead[0])}, ${day(ahead[0].date)}`}</span></>
          : 'ยังไม่มีสอบรอบถัดไปในตาราง เชื่อมไว้ก่อนได้ วิชาใหม่จะขึ้นในปฏิทินเอง'}
      </p>
      {CALENDAR_YEARS.length > 1 && (
        <div className="vmx-conn-years" role="group" aria-label="ปีของตารางสอบ">
          {CALENDAR_YEARS.map((y) => (
            <button key={y} type="button" className={`vmx-chip${y === year ? ' active' : ''}`} aria-pressed={y === year} onClick={() => setYear(y)}>ปี {y}</button>
          ))}
        </div>
      )}
      <div className="vmx-conn-targets">
        {(ios || !phone) && <Target logo="apple-calendar" name="Apple Calendar" note={ios ? 'ทั้งตาราง แตะครั้งเดียว' : ''} href={links.apple} />}
        {phone
          ? <Target logo="google-calendar" name="Google Calendar" note={ahead.length ? 'เพิ่มทีละวิชา' : ''} aria-expanded={onGoogle} onClick={() => setOnGoogle((v) => !v)} />
          : <Target logo="google-calendar" name="Google Calendar" href={links.google} target="_blank" />}
        {!phone && <Target logo="outlook" name="Outlook" href={links.outlook} target="_blank" />}
      </div>
      {phone && onGoogle && (
        <div className="vmx-conn-google">
          {ahead.length > 0 && (
            <ul>
              {ahead.map((exam) => (
                <li key={exam.id}>
                  <span><b>{examTitle(exam)}</b><small>{day(exam.date)} {exam.time}{exam.location ? `, ${exam.location}` : ''}</small></span>
                  <a className="vmx-btn vmx-btn-ghost vmx-btn-sm" href={googlePaperUrl(exam)} target="_blank" rel="noopener noreferrer" aria-label={`เพิ่ม ${examTitle(exam)} ลง Google Calendar`}>เพิ่ม</a>
                </li>
              ))}
            </ul>
          )}
          {ahead.length > 0 && <p className="vmx-conn-note">วิชาที่เพิ่มตรงนี้ไม่เปลี่ยนตามเมื่อตารางสอบเปลี่ยน เช็กวัน เวลา และห้องใน VetMock อีกครั้งก่อนสอบ</p>}
          <p className="vmx-conn-note">ถ้าอยากได้ทั้งตารางที่เปลี่ยนตามเอง เปิดหน้านี้บนคอมแล้วกด Google Calendar ครั้งเดียว ตารางจะตามมาที่มือถือ</p>
          <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={sendPage}>ส่งลิงก์ไปเปิดบนคอม</button>
        </div>
      )}
      <button type="button" className="vmx-conn-copy" onClick={() => copy(links.feed, 'คัดลอกลิงก์ปฏิทินแล้ว')}>คัดลอกลิงก์ปฏิทินสำหรับแอปอื่น</button>
      <p className="vmx-conn-said" role="status">{said}</p>
    </div>
  );
}
