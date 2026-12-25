import { shownName, nameWords } from '../lib/public-display.js';
import MemberFace from './MemberFace.jsx';
import { SUBJECTS } from '../data/questions.js';

const MEDALS = ['🥇', '🥈', '🥉'];
const pctColor = (pct) => (pct >= 80 ? 'var(--clr-right-text)' : pct >= 60 ? 'var(--clr-part-text)' : 'var(--clr-rose-text)');

/** What a row was: "สอบ, COM V", "ฝึก, ทุกวิชา", or the mode alone when its subject has left the list. */
export function boardRowKind({ mode, subject }) {
  const name = subject ? SUBJECTS.find((s) => s.id === subject)?.name : 'ทุกวิชา';
  return [mode === 'exam' ? 'สอบ' : 'ฝึก', name].filter(Boolean).join(', ');
}

/** One place on a board, drawn the same for everyone's board and a group's. A name of any length stays in its
    own column, beside its picture; the score keeps its place at the right. */
export default function BoardRow({ row, index, mine = false }) {
  const top = index < 3;
  return (
    <div className="vmx-review-item vmx-board-row" style={{
      background: index === 0 ? 'rgba(184, 137, 64, 0.15)' : top ? 'rgba(184, 137, 64, 0.08)' : 'var(--clr-surface)',
      borderLeft: top ? '4px solid var(--clr-gold)' : undefined,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 44, height: 44, borderRadius: '50%', background: top ? 'var(--clr-gold)' : 'var(--clr-surface-2)', color: top ? 'var(--clr-surface)' : 'var(--clr-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--vmx-display)', fontWeight: 700, fontSize: 20, flexShrink: 0 }}>
          {MEDALS[index] || index + 1}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--vmx-display)', fontWeight: 600, fontSize: 17, lineHeight: 1.4 }}>
            <MemberFace id={row.user_id} name={row.profiles?.username} emoji={row.profiles?.avatar_emoji} />
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <span translate={nameWords(row.profiles?.username)}>{shownName(row.profiles?.username, 'ไม่ระบุชื่อ')}</span>
              {mine && ' '}{mine && <span style={{ fontSize: 14, color: 'var(--clr-sage-text)', fontStyle: 'italic', whiteSpace: 'nowrap' }}>(คุณ)</span>}
            </span>
          </div>
          <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-sans)', marginTop: 2 }}>
            {boardRowKind(row)}
            {row.attempts > 1 && (
              <span title={`ทำ ${row.attempts} ครั้ง, แสดงคะแนนสูงสุด`} style={{ marginLeft: 8, padding: '1px 6px', borderRadius: 4, background: 'var(--clr-surface-2)', fontSize: 14, whiteSpace: 'nowrap' }}>
                × {row.attempts}
              </span>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ fontFamily: 'var(--vmx-display)', fontWeight: 700, fontSize: 24, color: pctColor(row.pct) }}>{row.pct}%</div>
          <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-sans)' }}>{row.correct}/{row.total}</div>
        </div>
      </div>
    </div>
  );
}
