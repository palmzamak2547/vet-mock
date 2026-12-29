import { getAllScores, knownScoreTotal, scoreShares, scoreTotalNote } from '../data/scores.js';
import { SUBJECTS } from '../data/curriculum.js';
import BackBar from '../components/BackBar.jsx';
import '../styles-pages.css';

const PARTS = { midterm: 'กลางภาค', final: 'ปลายภาค', work: 'งานเก็บคะแนน', free: 'คะแนนฟรี' };

export default function ScoresView({ goHome }) {
  const scores = getAllScores();

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero">
        <h1>สัดส่วน<em>คะแนน</em></h1>
        <p>ปี 4 เทอม 2/2568 (เทอมที่ผ่านมา) จากประกาศสัดส่วนคะแนนของคณะ</p>
      </div>

      {/* The names of the parts stand once, over the columns their numbers are read down. */}
      <ul className="vmx-share-parts vmx-share-key" aria-hidden="true">
        {Object.entries(PARTS).map(([id, name]) => <li key={id} data-share={id}><span>{name}</span></li>)}
      </ul>
      {/* One bar is the whole of a course's marks; what is not in the announcement stays empty. */}
      <ul className="vmx-rows vmx-shares">
        {scores.map((s) => {
          const total = knownScoreTotal(s);
          const note = scoreTotalNote(total);
          const shares = scoreShares(s);
          return (
            <li key={s.name} className="vmx-share">
              {/* The course's own name, the one every other page uses; the sheet's label is the fallback. */}
              <h2>{SUBJECTS.find((sub) => sub.id === s.subject_id)?.name || s.name}</h2>
              <div className="vmx-share-bar" aria-hidden="true">
                {shares.filter((part) => part.pct > 0).map((part) => (
                  <i key={part.id} data-share={part.id} style={{ width: `${(part.pct / Math.max(100, total)) * 100}%` }} />
                ))}
              </div>
              <ul className="vmx-share-parts">
                {shares.map((part) => (
                  <li key={part.id} data-share={part.id} className={part.pct > 0 ? undefined : 'is-unsaid'}>
                    <span className="vmx-sr-only">{PARTS[part.id]}{part.how ? ` (${part.how})` : ''}</span>
                    {part.pct > 0 ? <b>{part.pct}%</b> : null}
                    {part.how && <small aria-hidden="true">{part.how}</small>}
                  </li>
                ))}
              </ul>
              {note && <p className="vmx-share-note">{note}</p>}
            </li>
          );
        })}
      </ul>

      <p className="vmx-share-note" style={{ marginBottom: 24 }}>
        ข้อมูลอาจไม่ครบหรือคลาดเคลื่อน แจ้งแก้ไขได้ที่หน้า<strong>แจ้งปัญหา</strong> หรือ <a href="mailto:palmzamak2547@gmail.com" style={{ color: 'var(--clr-sage-text)' }}>palmzamak2547@gmail.com</a>
      </p>
    </>
  );
}
