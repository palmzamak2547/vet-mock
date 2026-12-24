import BackBar from '../components/BackBar.jsx';
import Mochi from '../components/Mochi.jsx';
import { useState, useEffect, useCallback, useRef } from 'react';
import { getLeaderboard } from '../lib/api.js';
import { aggregateLeaderboard, LEADERBOARD_MIN_QUESTIONS } from '../lib/leaderboard-gate.js';
import StatePanel from '../components/StatePanel.jsx';
import { thaiError } from '../lib/errors.js';
import { EMPTY_ART } from '../data/art.js';
import BoardPresenceNotice from '../components/BoardPresenceNotice.jsx';
import BoardRow from '../components/BoardRow.jsx';

export default function LeaderboardView({ user, goHome, selectedYear, setView }) {
  // Raw rows from the API — 1 row per exam attempt. The display below
  // aggregates per-user so the same student doesn't appear N times.
  const [rawScores, setRawScores] = useState([]);
  // Aggregated leaderboard (BEST attempt per user_id). Runs smaller than
  // LEADERBOARD_MIN_QUESTIONS never rank — a 1-question 100% is luck,
  // not a ranking signal (LAUNCH_READINESS 2026-08 → fixed 2026-09).
  const scores = aggregateLeaderboard(rawScores);
  const [loading, setLoading] = useState(true);
  // Distinguish "API failed" from "no scores yet" — silent fallback
  // to [] gaslights the user about what's wrong. Track the failure
  // explicitly and surface it with a retry button.
  const [error, setError] = useState(null);
  const requestId = useRef(0);
  // Year-scope toggle — Palm directive 2026-05-18 Q2=C: user picks
  // between current-year leaderboard and lifetime cross-year ranking.
  // Default = current year (most relevant context). Survives view
  // re-mount via localStorage so the choice sticks across sessions.
  const [yearScope, setYearScope] = useState(() => {
    try {
      const saved = window.localStorage?.getItem('vmx-leaderboard-year-scope');
      return saved === 'all' ? 'all' : 'current';
    } catch { return 'current'; }
  });
  useEffect(() => {
    try { window.localStorage?.setItem('vmx-leaderboard-year-scope', yearScope); } catch {}
  }, [yearScope]);

  const load = useCallback(() => {
    const request = ++requestId.current;
    setLoading(true);
    setError(null);
    const yearArg = yearScope === 'current' && Number.isFinite(selectedYear)
      ? selectedYear
      : null;
    // Only runs the server marked against the set's key. Scores a phone sent
    // by itself (old runs and private sets) are anyone's to write, so they
    // stay in each student's own history and never rank.
    getLeaderboard({ year: yearArg, scoreSource: 'server' })
      .then((rows) => { if (request === requestId.current) setRawScores(Array.isArray(rows) ? rows : []); })
      .catch((err) => {
        if (request !== requestId.current) return;
        setRawScores([]);
        setError(thaiError(err, 'โหลดข้อมูลไม่สำเร็จ'));
      })
      .finally(() => { if (request === requestId.current) setLoading(false); });
  }, [yearScope, selectedYear]);

  useEffect(() => { load(); return () => { requestId.current++; }; }, [load]);

  return (
    <>
      <BackBar onBack={goHome} label="หน้าแรก" mochi={false} />
      <div className="vmx-hero">
        <Mochi state="happy" size={44} slot="page-intro" className="vmx-hero-mochi" />
        <h1>อันดับคะแนน<em>รวม</em></h1>
        <p>
          {yearScope === 'current' && Number.isFinite(selectedYear)
            ? <>เฉพาะปี {selectedYear} เทียบกับเพื่อนรุ่นเดียวกัน</>
            : <>คะแนนสูงสุดของทุกชั้นปี</>}
        </p>
      </div>
      {/* Year-scope toggle — Palm directive Q2=C. Defaults to current
          year (sticky via localStorage). Hidden when selectedYear is
          null (no year context, just show lifetime). */}
      {Number.isFinite(selectedYear) && (
        <div style={{
          display: 'flex',
          gap: 8,
          marginBottom: 18,
          padding: 4,
          borderRadius: 999,
          background: 'var(--clr-surface)',
          border: '1px solid var(--clr-border)',
          width: 'fit-content',
          margin: '0 auto 18px',
        }}>
          {[
            { id: 'current', label: `ปี ${selectedYear}` },
            { id: 'all', label: 'ทุกชั้นปี' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setYearScope(opt.id)}
              aria-pressed={yearScope === opt.id}
              style={{
                border: 0, minHeight: 44,
                cursor: 'pointer',
                padding: '6px 14px',
                borderRadius: 999,
                fontSize: 14,
                fontFamily: 'var(--vmx-sans)',
                fontWeight: yearScope === opt.id ? 700 : 500,
                background: yearScope === opt.id ? 'var(--clr-sage)' : 'transparent',
                color: yearScope === opt.id ? 'var(--clr-bg)' : 'var(--clr-ink-soft)',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Where the student stands on this board, or why they are not on it. It arrives with the board, so it
          stands with it, under the choice of year: above that it pushed the choice down as it came. An empty
          board says itself how a name gets on it. */}
      <BoardPresenceNotice user={user} rows={loading || error || !scores.length ? null : scores} onEdit={setView ? () => setView('profile') : null} />

      {loading ? (
        <StatePanel kind="loading" art={EMPTY_ART.leaderboard} title="กำลังโหลดอันดับคะแนน…" />
      ) : error ? (
        <StatePanel kind="error" title="โหลดอันดับคะแนนไม่สำเร็จ" body={error} actionLabel="ลองอีกครั้ง" onAction={load} />
      ) : scores.length === 0 ? (
        <StatePanel art={EMPTY_ART.leaderboard} title="ยังไม่มีคะแนน" body="ทำชุดข้อสอบอย่างน้อย 5 ข้อแล้วส่งผลสำเร็จ คะแนนจะขึ้นที่นี่" />
      ) : (
        <div>
          {scores.map((r, idx) => <BoardRow key={r.id} row={r} index={idx} mine={r.user_id === user?.id} />)}
        </div>
      )}
      {!loading && !error && scores.length > 0 && (
        <p style={{ marginTop: 14, fontSize: 14, color: 'var(--clr-ink-soft)', textAlign: 'center' }}>
          นับเฉพาะชุดที่ระบบตรวจคำตอบ และมีอย่างน้อย {LEADERBOARD_MIN_QUESTIONS} ข้อ ไม่มีการคุมสอบ
        </p>
      )}
    </>
  );
}
