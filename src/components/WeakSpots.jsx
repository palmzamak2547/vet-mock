// ============================================================
// WeakSpots — what the misses in one session had in common
// ============================================================
// The results screen already counts. A count tells a student how much they
// missed, never what went wrong: four misses spread across four topics and
// four misses that are all the same two organisms being swapped read
// identically as "4".
//
// So this looks for the pattern instead, and shows the questions each pattern
// was drawn from beside it. The citation is not decoration — it is the only
// way for the student to check the claim, and a pattern the server could not
// tie back to at least two of their own questions never reaches this screen.
// ============================================================

import { useState } from 'react';
import NavIcon, { Way } from './NavIcon.jsx';
import { reviewMisses, COACH_MESSAGE } from '../lib/study-coach.js';

const shortLabel = (q) => {
  const text = String(q?.q || '').replace(/\s+/g, ' ').trim();
  return text.length > 34 ? `${text.slice(0, 34)}…` : text || `ข้อ ${q?.id ?? ''}`;
};

export default function WeakSpots({ wrongQs, answers }) {
  const [state, setState] = useState({ status: 'idle' });

  // Two misses is the floor for a pattern — with one there is nothing to
  // compare it against, and the server refuses those anyway.
  // tfc is left out with the other typed kinds: the server reads a picked option, not a written correction.
  const gradeable = (wrongQs || []).filter((q) => q.type === 'mcq' || q.type === 'tf');
  if (gradeable.length < 2) return null;
  // The server reads the first 25 and no more, so a 79-miss session was being
  // offered "เทียบ 79 ข้อ" and given a pattern drawn from a third of them. Say
  // the number that is actually compared, and send only those.
  const COMPARED = 25;
  const considered = gradeable.slice(0, COMPARED);
  const trimmed = gradeable.length - considered.length;

  const run = async () => {
    setState({ status: 'loading' });
    const res = await reviewMisses(considered.map((q) => ({ qid: String(q.id), chosen: answers[q.id] })));
    setState(res.ok
      ? { status: 'done', data: res.data }
      : { status: 'failed', message: COACH_MESSAGE[res.reason] || COACH_MESSAGE.error });
  };

  const byId = new Map(considered.map((q) => [String(q.id), q]));
  const data = state.data;
  const patterns = data?.patterns || [];

  if (state.status !== 'done') {
    const reading = state.status === 'loading';
    return (
      <div>
        <button type="button" className="vmx-res-find" onClick={run} disabled={reading} aria-busy={reading}>
          <span className="vmx-res-next-icon" aria-hidden="true"><NavIcon name="search" size={20} /></span>
          <span className="vmx-res-next-words">
            <span className="vmx-res-next-label">{reading ? 'กำลังอ่านข้อที่ผิด' : 'หาจุดร่วมของข้อที่ผิด'}</span>
            <span className="vmx-res-next-sub">{trimmed > 0 ? `เทียบ ${considered.length} จาก ${gradeable.length} ข้อ` : `เทียบ ${considered.length} ข้อ`}</span>
          </span>
          <span className="vmx-res-next-go" aria-hidden="true"><Way /></span>
        </button>
        {state.status === 'failed' && <p className="vmx-coach-foot" role="status">{state.message}</p>}
      </div>
    );
  }

  return (
    <div className="vmx-weakspots" role="status">
      <span className="vmx-kicker">ที่พลาดรอบนี้มีอะไรร่วมกัน</span>
      {patterns.length === 0 && (
        <p className="vmx-coach-foot">
          รอบนี้ข้อที่ผิดไม่ได้พลาดด้วยเหตุผลเดียวกัน แยกทบทวนเป็นข้อ ๆ ได้เลย
        </p>
      )}
      {patterns.map((p, i) => (
        <div key={i} className="vmx-weakspot">
          <p className="vmx-weakspot-text">{p.text}</p>
          <ul className="vmx-weakspot-refs">
            {p.questionIds.map((id) => (
              <li key={id}>{shortLabel(byId.get(String(id)))}</li>
            ))}
          </ul>
        </div>
      ))}
      {data.focus && (
        <div className="vmx-weakspot-focus">
          <span className="vmx-kicker">ทำต่อ</span>
          <p>{data.focus}</p>
        </div>
      )}
    </div>
  );
}
