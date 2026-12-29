// A deck of covered names, played: say what lies under a box, then tap it. Nothing is graded here; the same boxes
// come back in the daily review (ImageOcclusionCard.jsx).
import { useState } from 'react';
import DrillShell from './DrillShell.jsx';
import NavIcon from './NavIcon.jsx';
import OcclusionStage from './OcclusionStage.jsx';

export default function OcclusionPlay({ deck, onEdit, onClose }) {
  const [open, setOpen] = useState(() => new Set());
  const [last, setLast] = useState(null);
  const boxes = deck.masks || [];
  const turn = (id) => {
    if (!id) return;
    setLast(id);
    setOpen((was) => { const next = new Set(was); if (!next.delete(id)) next.add(id); return next; });
  };
  const whole = boxes.length > 0 && boxes.every((b) => open.has(b.id));
  return (
    <DrillShell
      title={<span translate="no">{deck.name}</span>} onClose={onClose} ownBack={false} way={boxes.length ? open.size / boxes.length : null}
      aside={<button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm vmx-occ-edit" onClick={onEdit}><NavIcon name="pen" size={18} />แก้ไข</button>}
    >
      <div className="vmx-occ">
        <OcclusionStage src={deck.imageDataUrl} label="รูปของชุดนี้ แตะกล่องเพื่อเปิด" boxes={boxes} chosen={open.has(last) ? null : last} opened={open} onChoose={turn} />
        <div className="vmx-occ-side">
          <p className="vmx-occ-says" role="status">
            <span>{!boxes.length ? 'ชุดนี้ยังไม่มีกล่อง' : open.size ? `เปิดไป ${open.size} จาก ${boxes.length} กล่อง` : 'ทายในใจก่อน แล้วแตะกล่อง'}</span>
            {open.size > 0 && <button type="button" className={`vmx-btn vmx-btn-sm ${whole ? 'vmx-btn-primary' : 'vmx-btn-ghost'}`} onClick={() => { setOpen(new Set()); setLast(null); }}><NavIcon name="repeat" size={18} />ปิดกล่องใหม่</button>}
          </p>
          <ol className="vmx-occ-rows is-play">
            {boxes.map((b, i) => (
              <li key={b.id}>
                <button type="button" aria-pressed={open.has(b.id)} aria-label={open.has(b.id) ? undefined : `เปิดกล่อง ${i + 1}`} onClick={() => turn(b.id)}>
                  <b aria-hidden="true">{i + 1}</b>
                  {open.has(b.id) && !(b.answer || b.label) ? <span>ยังไม่มีคำตอบ</span> : open.has(b.id) ? <span translate="no">{b.answer || b.label}</span> : <i aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </DrillShell>
  );
}
