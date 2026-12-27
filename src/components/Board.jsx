import { shownName, nameWords } from '../lib/public-display.js';
import MemberFace from './MemberFace.jsx';
import { SUBJECTS } from '../data/questions.js';
import '../styles-board.css';

/** What a row was: "สอบ, COM V", "ฝึก, ทุกวิชา", or the mode alone when its subject has left the list. */
export function boardRowKind({ mode, subject }) {
  const name = subject ? SUBJECTS.find((s) => s.id === subject)?.name : 'ทุกวิชา';
  return [mode === 'exam' ? 'สอบ' : 'ฝึก', name].filter(Boolean).join(', ');
}

/** The ranking of everyone or of one group, seen before it is read: the first three on a podium, then a bar as long
    as each score. A name of any length stays in its own column; the score keeps its place at the right. */
export default function Board({ rows, me = null }) {
  const steps = rows.length > 2 ? 3 : 0;
  const face = (row, size) => <MemberFace id={row.user_id} name={row.profiles?.username} emoji={row.profiles?.avatar_emoji} size={size} />;
  const who = (row) => (
    <span className="vmx-rank-name">
      <span translate={nameWords(row.profiles?.username)}>{shownName(row.profiles?.username, 'ไม่ระบุชื่อ')}</span>
      {row.user_id === me && ' '}{row.user_id === me && <span className="vmx-rank-me">(คุณ)</span>}
    </span>
  );
  const score = (row) => <span className="vmx-rank-score"><b>{row.pct}%</b><small>{row.correct}/{row.total}</small></span>;
  return (
    <>
      {steps > 0 && (
        <ol className="vmx-podium">
          {rows.slice(0, steps).map((row, i) => (
            <li key={row.id} className={row.user_id === me ? 'is-mine' : undefined}>
              {face(row, i ? 48 : 64)}
              {who(row)}
              {score(row)}
              <span className="vmx-podium-step" aria-hidden="true">{i + 1}</span>
            </li>
          ))}
        </ol>
      )}
      {rows.length > steps && (
        <ol className="vmx-rank" start={steps + 1}>
          {rows.slice(steps).map((row, i) => (
            <li key={row.id} className={`vmx-rank-row${row.user_id === me ? ' is-mine' : ''}`} style={{ '--p': `${row.pct}%` }}>
              <b className="vmx-rank-no" aria-hidden="true">{steps + i + 1}</b>
              {face(row, 32)}
              <span className="vmx-rank-who">
                {who(row)}
                <span className="vmx-rank-kind">
                  <span>{boardRowKind(row)}</span>
                  {row.attempts > 1 && <span title={`ทำ ${row.attempts} ครั้ง, แสดงคะแนนสูงสุด`}>× {row.attempts}</span>}
                </span>
              </span>
              {score(row)}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
