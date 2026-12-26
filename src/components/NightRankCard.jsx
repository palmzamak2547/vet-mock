// Night-owl rank card — shows the user's current late-night study
// rank (สิบเอกนอนเยอะ → พลเอกนอนน้อย) with progress toward the next
// promotion. Purely derived from `history` timestamps — see
// src/lib/night-rank.js. Sits on the Dashboard under the heatmap.
// The mark is drawn here: a moon for a recruit, then stars that count one,
// two, three within each tier and a line under them for each tier above.
import { useEffect, useState } from 'react';
import { getNightStats, NIGHT_RANK_EVENT, rankIndex, takePromotion } from '../lib/night-rank.js';
import RingMeter from './charts/RingMeter.jsx';

const STAR = 'M0-7 1.9-2.4 6.8-2 3-.1 4.2 4.9 0 2.2-4.2 4.9-3-.1-6.8-2-1.9-2.4Z';
function RankMark({ index }) {
  // 0 a moon, 1 a chevron, 2-4, 5-7 and 8-10 one to three stars with 0, 1 and 2 lines under them.
  const stars = index < 2 ? 0 : ((index - 2) % 3) + 1;
  const lines = index < 2 ? 0 : Math.floor((index - 2) / 3);
  return (
    <svg className="vmx-rank-mark" viewBox="0 0 56 56" width="52" height="52" aria-hidden="true">
      {index <= 0 && <path className="is-line" d="M34 14a15 15 0 1 0 9 22 12.5 12.5 0 0 1-9-22Z" />}
      {index === 1 && <path className="is-line" d="m15 27 13-10 13 10M15 37l13-10 13 10" />}
      {Array.from({ length: stars }, (_, i) => <path key={i} d={STAR} transform={`translate(${28 + (i - (stars - 1) / 2) * 15} ${29 - lines * 4})`} />)}
      {Array.from({ length: lines }, (_, i) => <path key={i} className="is-line" d={`M16 ${37 + i * 6}h24`} />)}
    </svg>
  );
}

export default function NightRankCard({ history }) {
  const { nightCount, rank, progress } = getNightStats(history);
  // A promotion earned by the last set: finishExam leaves it in the stash, and
  // it is said here, on Progress, instead of between a score and what to do.
  const [promo, setPromo] = useState(null);
  useEffect(() => {
    const pending = takePromotion();
    if (pending) setPromo(pending);
    const onPromo = (e) => {
      const { from, to } = e?.detail || {};
      if (from?.label && to?.label) setPromo({ from, to });
    };
    window.addEventListener(NIGHT_RANK_EVENT, onPromo);
    return () => window.removeEventListener(NIGHT_RANK_EVENT, onPromo);
  }, []);

  // The history on the page can change under a promotion (a backup brought in): the rank is always the one it gives, and
  // the promotion is said only while it is that rank.
  const promoted = promo?.to.id === rank.id;
  return (
    <section className="vmx-dash-card vmx-night-rank-card">
      {/* h2 like every other dashboard card: this card is a peer of
          them, not a subsection of the one rendered before it. */}
      <h2>ยศโต้รุ้ง</h2>
      {promoted && (
        <p className="vmx-night-rank-promo" role="status">
          <strong>เลื่อนยศแล้ว</strong> <span>{`จาก ${promo.from.label} เป็น ${promo.to.label}`}</span>
        </p>
      )}
      <div className="vmx-night-rank-row">
        <RingMeter value={progress.hasNext ? progress.pct : 100} size={84} stroke={6} className="is-night">
          <RankMark index={rankIndex(rank)} />
        </RingMeter>
        <div className="vmx-night-rank-info">
          <div className="vmx-night-rank-label">{rank.label}</div>
          <div className="vmx-night-rank-blurb">{rank.blurb}</div>
        </div>
      </div>
      <p className="vmx-night-rank-meta">
        <span>{`ตอบช่วง 23:00 ถึง 04:59 แล้ว ${nightCount} ข้อ`}</span>
        <span>{progress.hasNext ? `อีก ${progress.needed} ข้อเป็น ${progress.next.label}` : 'ได้ยศสูงสุดแล้ว คืนนี้พักได้'}</span>
      </p>
    </section>
  );
}
