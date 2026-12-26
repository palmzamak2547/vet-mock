// ReportPicture: "รายงานรูปนี้" under another member's own picture. A picture several members report is hidden
// from everyone but its owner, who is told on their profile. Under a member's card in a group, and under the
// picture opened from a board, a comment or a room (MemberFace.jsx).
import { useState } from 'react';
import { confirmDialog } from '../lib/dialog.js';
import { reportPicture, PICTURE_WORDS } from '../lib/profile-picture.js';
import '../styles-photo.css';

export default function ReportPicture({ ownerId, name }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const report = async () => {
    const yes = await confirmDialog({
      title: 'รายงานรูปนี้',
      body: `รายงานรูปของ ${name} ว่าไม่เหมาะสม เมื่อมีเพื่อนรายงานรูปเดียวกันหลายคน รูปจะถูกซ่อน และผู้ดูแล VetMock จะเห็นรายการนี้`,
      confirmLabel: 'รายงาน',
      tone: 'danger',
    });
    if (!yes) return;
    setBusy(true);
    const done = await reportPicture(ownerId);
    setBusy(false);
    setNote(done.ok ? PICTURE_WORDS.reported : PICTURE_WORDS[done.problem === 'offline' ? 'offline' : 'report_failed']);
  };
  return (
    <div className="vmx-report-picture">
      {note ? <p role="status">{note}</p> : (
        <button type="button" disabled={busy} onClick={report}>รายงานรูปนี้</button>
      )}
    </div>
  );
}
