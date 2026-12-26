// ============================================================
// StudyBuddiesPanel — who's currently online + what they study
// ============================================================
// Reads the realtime presence map produced by useStudyBuddies. Renders
// a compact card on HomeView grouping buddies by current subject so
// you can see "5 คนเรียน COM IV อยู่" + click to jump there.
//
// Self is hidden from the list (we know we're online). Empty list (no
// other buddies online) is hidden completely — no point showing an
// empty card.
// ============================================================

import { shownName, shownPicture } from '../lib/public-display.js';
import { useMemo } from 'react';
import { SUBJECTS } from '../data/curriculum.js';
import CourseMark from './CourseMark.jsx';

// Names come from the server's profile of each account (useStudyBuddies
// asks buddy_profiles); a classmate it does not name is counted, not named.
// Until that lookup exists on the database the row is a count alone.
export function namesLine(list) {
  const named = (list || []).filter((b) => b?.username);
  if (!named.length) return ['', ''];
  const shown = named.slice(0, 3).map((b) => `${shownPicture(b.avatar)} ${shownName(b.username)}`).join(', ');
  const rest = (list || []).length - Math.min(3, named.length);
  return [shown, rest > 0 ? `และอีก ${rest} คน` : ''];
}

export default function StudyBuddiesPanel({ buddies = {}, selfUserId, onJumpToSubject }) {
  const grouped = useMemo(() => {
    const map = new Map();
    let countOthers = 0;
    for (const [k, b] of Object.entries(buddies)) {
      if (k === selfUserId) continue;
      countOthers++;
      const key = b.subject || '_idle';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(b);
    }
    const groups = Array.from(map.entries()).map(([subj, list]) => {
      const meta = SUBJECTS.find((s) => s.id === subj);
      return {
        subjectId: subj,
        subjectMeta: meta,
        list,
      };
    });
    // Sort: largest groups first, idle last
    groups.sort((a, b) => {
      if (a.subjectId === '_idle') return 1;
      if (b.subjectId === '_idle') return -1;
      return b.list.length - a.list.length;
    });
    return { groups, total: countOthers };
  }, [buddies, selfUserId]);

  if (grouped.total === 0) return null;

  return (
    <div className="vmx-dash-card" style={{ padding: 14, marginBottom: 18 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>เพื่อนร่วมรุ่นที่ออนไลน์</h3>
        <span style={{ fontSize: 14, color: 'var(--clr-ink-soft)', fontFamily: 'var(--vmx-sans)' }}>{grouped.total} คน</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {grouped.groups.map((g) => {
          const m = g.subjectMeta;
          const idle = g.subjectId === '_idle' || !m;
          const [names, more] = namesLine(g.list);
          return (
            <button
              key={g.subjectId}
              type="button"
              onClick={() => !idle && onJumpToSubject?.(g.subjectId)}
              disabled={idle}
              style={{
                all: 'unset',
                cursor: idle ? 'default' : 'pointer',
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 10px', borderRadius: 8,
                background: idle ? 'transparent' : 'var(--clr-surface)',
                border: idle ? '1px dashed var(--clr-border)' : '1px solid var(--clr-border)',
                opacity: idle ? 0.65 : 1,
              }}
              title={idle ? 'ออนไลน์ (ยังไม่เลือกวิชา)' : `ไปยัง ${m.name}`}
            >
              {m && <CourseMark subjectId={g.subjectId} size={28} />}
              <span style={{ flex: 1, fontSize: 14 }}>
                <strong>{m?.name || 'ยังไม่เลือกวิชา'}</strong>
                <span style={{ marginLeft: 8, color: 'var(--clr-ink-soft)' }}>
                  <span>{g.list.length} คน</span> <span translate="no">{names}</span> <span>{more}</span>
                </span>
              </span>
              {!idle && <span className="vmx-turn" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
