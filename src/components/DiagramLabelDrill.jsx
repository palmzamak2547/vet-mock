// ============================================================
// DiagramLabelDrill — anatomy labeling exercise modal
// ============================================================
//
// Pick a diagram → tap each anchor → choose its label from the pool.
// Wrong = red flash; correct = green stick. Score reveals on completion.
// Pure SVG + tap-to-pick UX (works on phone, no DnD complexity).
// ============================================================

import { useMemo, useState } from 'react';
import { DIAGRAM_DRILLS } from '../data/diagram-drills.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { OverPage } from './OverPage.jsx';

export default function DiagramLabelDrill({ onClose }) {
  const [drillId, setDrillId] = useState(null);
  const drill = useMemo(() => DIAGRAM_DRILLS.find((d) => d.id === drillId), [drillId]);
  const dialogRef = useModalFocus({ active: !drill, onClose });

  if (!drill) {
    return (
      <OverPage>
      <div className="vmx-modal-overlay" onClick={onClose}>
        <div ref={dialogRef} className="vmx-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }} role="dialog" aria-modal="true" aria-labelledby="vmx-diagram-picker-title" tabIndex={-1} data-vmx-modal="true">
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Diagram label drill
            </div>
            <h2 id="vmx-diagram-picker-title" style={{ margin: '4px 0 0', fontSize: 22 }}>เลือก diagram ที่จะฝึก</h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--clr-ink-soft)' }}>
              ฝึก label anatomy แบบ active recall — แตะจุดที่ diagram → เลือก label ที่ตรง
            </p>
          </div>
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            {DIAGRAM_DRILLS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDrillId(d.id)}
                className="vmx-btn vmx-btn-ghost"
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: '12px 14px', height: 'auto', textAlign: 'left' }}
              >
                <span style={{ fontSize: 18 }}>{d.icon} {d.title}</span>
                <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-sans)' }}>
                  {d.anchors.length} จุดให้ label
                </span>
              </button>
            ))}
          </div>
          <div className="vmx-btn-row" style={{ marginTop: 16 }}>
            <button className="vmx-btn vmx-btn-ghost" onClick={onClose} type="button">ปิด</button>
          </div>
        </div>
      </div>
      </OverPage>
    );
  }

  return <DrillRunner drill={drill} onBack={() => setDrillId(null)} onClose={onClose} />;
}

function DrillRunner({ drill, onBack, onClose }) {
  const [activeAnchor, setActiveAnchor] = useState(null);
  // Map anchor id → { picked: labelText, correct: bool, firstCorrect: bool }.
  // `picked` and `correct` follow the latest pick; `firstCorrect` is set by
  // the first pick on that anchor and never changes, because it is what the
  // score counts.
  const [progress, setProgress] = useState({});
  const [revealed, setRevealed] = useState(false);
  const dialogRef = useModalFocus({ onClose });

  // Build pool from this drill's labels (shuffled deterministically per
  // mount so the order isn't always the same).
  const labelPool = useMemo(() => {
    const labels = drill.anchors.map((a) => a.label);
    return [...labels].sort(() => Math.random() - 0.5);
  }, [drill]);

  function pickLabel(label) {
    if (!activeAnchor) return;
    const anchor = drill.anchors.find((a) => a.id === activeAnchor);
    const correct = anchor?.label === label;
    setProgress((prev) => ({
      ...prev,
      [activeAnchor]: { picked: label, correct, firstCorrect: prev[activeAnchor]?.firstCorrect ?? correct },
    }));
    setActiveAnchor(null);
  }

  const completedCount = Object.keys(progress).length;
  const correctCount = Object.values(progress).filter((p) => p.correct).length;
  // Retries are allowed (that is how the drill teaches) but they must not buy
  // a perfect score: it counts the anchors that were right on the first pick.
  const firstTryCount = Object.values(progress).filter((p) => p.firstCorrect).length;
  const allDone = completedCount === drill.anchors.length;
  const scorePct = drill.anchors.length > 0 ? Math.round((firstTryCount / drill.anchors.length) * 100) : 0;

  // Available labels — drop ones the user has correctly placed already
  // so they can't reuse them. Wrong picks stay available so user has
  // a chance to try again on a different anchor.
  const usedCorrectly = new Set(
    Object.values(progress).filter((p) => p.correct).map((p) => p.picked)
  );
  const remainingLabels = labelPool.filter((l) => !usedCorrectly.has(l));

  return (
    <OverPage>
    <div className="vmx-modal-overlay" onClick={onClose}>
      <div ref={dialogRef} className="vmx-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 720, maxHeight: '90vh', overflow: 'auto' }} role="dialog" aria-modal="true" aria-labelledby="vmx-diagram-drill-title" tabIndex={-1} data-vmx-modal="true">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <button type="button" onClick={onBack} className="vmx-btn vmx-btn-ghost vmx-btn-sm">← เปลี่ยน diagram</button>
          <span style={{ fontFamily: 'var(--vmx-sans)', fontSize: 14 }}>
            {correctCount}/{drill.anchors.length} ถูก
            {revealed && allDone && `, คะแนน ${scorePct}%`}
          </span>
        </div>

        <h2 id="vmx-diagram-drill-title" style={{ margin: '0 0 8px', fontSize: 18 }}>{drill.icon} {drill.title}</h2>

        <div style={{ background: 'var(--clr-surface-2)', borderRadius: 12, padding: 8, marginBottom: 14 }}>
          <svg
            viewBox={drill.viewBox}
            style={{ width: '100%', height: 'auto', maxHeight: 420, display: 'block' }}
            xmlns="http://www.w3.org/2000/svg"
            dangerouslySetInnerHTML={{ __html: drill.svg + drill.anchors.map((a) => {
              const p = progress[a.id];
              const fill = revealed
                ? (p?.correct ? '#27ae60' : (p?.picked ? '#c0392b' : '#888'))
                : (p?.correct ? '#27ae60' : (p?.picked ? '#c0392b' : (activeAnchor === a.id ? '#b88940' : '#3d6b82')));
              const stroke = activeAnchor === a.id ? '#000' : '#fff';
              return `<g class="anchor" data-id="${a.id}" tabindex="0" role="button" aria-label="เลือกจุด ${a.id}">
                <circle cx="${a.x}" cy="${a.y}" r="11" fill="${fill}" stroke="${stroke}" stroke-width="2" style="cursor:pointer"/>
                <text x="${a.x}" y="${a.y + 4}" text-anchor="middle" font-size="11" font-family="Sarabun, sans-serif" font-weight="700" fill="white">${p?.correct ? '✓' : (p?.picked ? '✗' : '?')}</text>
              </g>`;
            }).join('') }}
            onClick={(e) => {
              // Bubble up from <g> or <circle> via data-id attr
              let el = e.target;
              while (el && el !== e.currentTarget && !el.dataset?.id) el = el.parentNode;
              if (el?.dataset?.id) {
                if (revealed) return;
                setActiveAnchor((prev) => prev === el.dataset.id ? null : el.dataset.id);
              }
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              const id = e.target?.dataset?.id;
              if (!id || revealed) return;
              e.preventDefault();
              setActiveAnchor((previous) => previous === id ? null : id);
            }}
          />
        </div>

        {!revealed && (
          <>
            <div style={{ fontSize: 14, fontFamily: 'var(--vmx-sans)', color: 'var(--clr-ink-soft)', marginBottom: 6 }}>
              {activeAnchor ? '⬇ เลือก label สำหรับจุดที่เลือก' : '⬇ แตะจุดบน diagram → แล้วเลือก label จากด้านล่าง'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {remainingLabels.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => pickLabel(l)}
                  disabled={!activeAnchor}
                  className="vmx-chip"
                  style={{
                    cursor: activeAnchor ? 'pointer' : 'not-allowed',
                    opacity: activeAnchor ? 1 : 0.5,
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </>
        )}

        {allDone && !revealed && (
          <div className="vmx-btn-row" style={{ marginTop: 14 }}>
            <button type="button" className="vmx-btn vmx-btn-primary" onClick={() => setRevealed(true)}>
              ดูคะแนน
            </button>
          </div>
        )}

        {revealed && (
          <div style={{ marginTop: 14, padding: 14, borderRadius: 10, background: scorePct >= 70 ? 'rgba(74,107,74,0.10)' : 'rgba(192,57,43,0.10)', border: `1px solid ${scorePct >= 70 ? 'var(--clr-right)' : 'var(--clr-rose, #c0392b)'}` }}>
            <div style={{ fontSize: 22, fontFamily: 'var(--vmx-display)', fontWeight: 700, marginBottom: 4 }}>
              {scorePct}%, ถูกตั้งแต่ครั้งแรก {firstTryCount}/{drill.anchors.length}
            </div>
            {correctCount > firstTryCount && (
              <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)', marginBottom: 4 }}>
                ตอบถูกเมื่อลองใหม่ {correctCount - firstTryCount} จุด
              </div>
            )}
            <div style={{ fontSize: 14, color: 'var(--clr-ink-soft)' }}>
              {scorePct === 100 ? 'perfect! anatomy แม่นมาก' : scorePct >= 70 ? 'ผ่านเกณฑ์' : 'ลองใหม่อีกรอบ — เน้น label ที่ตอบผิด'}
            </div>
            <details style={{ marginTop: 10, fontSize: 14, lineHeight: 1.6 }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>ดูเฉลย</summary>
              <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
                {drill.anchors.map((a) => {
                  const p = progress[a.id];
                  return (
                    <li key={a.id} style={{ marginBottom: 4 }}>
                      <strong>{a.label}</strong> {p?.correct ? '✓' : <span style={{ color: 'var(--clr-rose-text, #c0392b)' }}>(คุณตอบ: {p?.picked || '—'})</span>}
                    </li>
                  );
                })}
              </ul>
            </details>
            <div className="vmx-btn-row" style={{ marginTop: 12 }}>
              <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={onBack}>เปลี่ยน diagram</button>
              <button type="button" className="vmx-btn vmx-btn-primary vmx-btn-sm" onClick={() => { setProgress({}); setActiveAnchor(null); setRevealed(false); }}>🔁 ทำซ้ำ</button>
            </div>
          </div>
        )}

        <div className="vmx-btn-row" style={{ marginTop: 14 }}>
          <button className="vmx-btn vmx-btn-ghost" onClick={onClose} type="button">ปิด</button>
        </div>
      </div>
    </div>
    </OverPage>
  );
}
