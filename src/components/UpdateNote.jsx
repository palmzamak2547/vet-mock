// What is new, opened from Home's chip or from the link at its foot. Home itself carries only the version
// numbers and the newest headline (recent-releases.generated.js); the changes come when they are asked for.
import { useEffect, useRef, useState } from 'react';
import { RECENT_CHANGELOG } from '../data/latest-changelog.generated.js';
import { fmtThaiDate } from '../data/schedule.js';
import { CloseButton } from './NavIcon.jsx';
import '../styles-update-note.css';

const KIND = { feature: 'ใหม่', fix: 'แก้บั๊ก', content: 'เพิ่มเนื้อหา' };

/** `versions`: what was unread when it opened. `opened` counts the taps: each one brings the note into view and tells Home it is on the page. */
export default function UpdateNote({ versions, opened, onShown, onClose }) {
  const note = useRef(null);
  // The list stands open: a headline with nothing behind it reads as nothing new.
  const [expanded, setExpanded] = useState(true);
  useEffect(() => {
    note.current?.scrollIntoView({ block: 'start' });
    note.current?.focus({ preventScroll: true });
    onShown?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);
  const releases = RECENT_CHANGELOG.filter((r) => versions.includes(r.version));
  const count = releases.reduce((n, r) => n + r.changes.length, 0);
  return (
    <div ref={note} tabIndex={-1} role="region" aria-label="อัปเดตล่าสุด" className="vmx-changelog-notice">
      <CloseButton className="vmx-changelog-close" onClick={onClose} label="ปิดประกาศ" />
      {releases.map((release) => (
        <section key={release.version}>
          <p className="vmx-changelog-kicker">อัปเดตใหม่, {fmtThaiDate(release.date)}</p>
          {/* A release note is written per release, in Thai, and keeps its language in English. */}
          <p className="vmx-changelog-title" lang="th">{release.headline}</p>
          {expanded && (
            <ul>
              {release.changes.map((c) => (
                <li key={c.title} data-kind={c.kind}>
                  <strong lang="th">{c.title}</strong>
                  {c.fromFeedback && <span title="แก้จาก feedback ที่ส่งมา">จาก feedback</span>}
                  <span className="is-kind">{KIND[c.kind] || KIND.content}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <button type="button" className="vmx-changelog-more" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
        {expanded ? 'ซ่อนรายละเอียด' : `ดูรายละเอียด (${count} รายการ)`}
      </button>
    </div>
  );
}
