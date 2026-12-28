// ============================================================
// ImageOcclusionEditor: lay boxes over the names in a picture
// ============================================================
// One deck at a time, on the whole screen: the picture, and under it (beside it on a wide screen) one line per box
// with what lies beneath. There is no tool to pick: a stroke on the bare picture lays a box, a box is moved by its
// middle and stretched by its corners, two fingers bring the picture closer (OcclusionStage.jsx).
//
// Places are kept as shares of the picture [0..1], so the same deck fits every screen.
// ============================================================
import { useEffect, useRef, useState } from 'react';
import { confirmDialog } from '../lib/dialog.js';
import { pictureToKeep } from '../lib/open-picture.js';
import DrillShell from './DrillShell.jsx';
import NavIcon from './NavIcon.jsx';
import OcclusionStage from './OcclusionStage.jsx';

export const ACCEPT_TYPES = 'image/png,image/jpeg,image/jpg,image/webp,image/svg+xml';

// A box of an older deck may hold only its short label: that is its answer.
const opening = (mask) => ({ ...mask, answer: mask.answer || mask.label || '', label: mask.answer ? mask.label || '' : '' });

export default function ImageOcclusionEditor({ initialDeck, onSave, onClose, onDelete }) {
  const [name, setName] = useState(initialDeck?.name || '');
  const [imageDataUrl, setImageDataUrl] = useState(initialDeck?.imageDataUrl || '');
  const [masks, setMasks] = useState(() => (initialDeck?.masks || []).map(opening));
  const [selectedId, setSelectedId] = useState(null);
  const [gone, setGone] = useState(null); // { said, imageDataUrl, masks }: what stood here before a box was deleted or the picture changed
  const [toast, setToast] = useState('');
  const fileInputRef = useRef(null);
  const list = useRef(null);
  const pickSeq = useRef(0);
  const now = useRef(null);
  now.current = { imageDataUrl, masks };

  // Closed by the button, Escape or Back, a drawing that is not saved yet is asked about first.
  const opened = useRef(null);
  const drawn = JSON.stringify([name, imageDataUrl.length, masks]);
  opened.current ??= drawn;
  const leave = async () => {
    if (drawn !== opened.current
      && !(await confirmDialog({ title: 'ปิดโดยไม่บันทึก?', body: 'กล่องที่วาดไว้ในรูปนี้จะหายไป', confirmLabel: 'ปิด ไม่บันทึก', cancelLabel: 'วาดต่อ', tone: 'danger' }))) return;
    onClose();
  };

  const fieldOf = (id) => list.current?.querySelector(`[data-box="${id}"] input`);
  const choose = (id, { fresh = false, touch = false } = {}) => {
    setSelectedId(id);
    // After a stroke of the mouse the answer is typed at once; a finger keeps the keyboard down and lays the next box.
    if (fresh && !touch) requestAnimationFrame(() => fieldOf(id)?.focus({ preventScroll: true }));
  };
  // The line of the chosen box comes into sight under the picture.
  useEffect(() => {
    if (selectedId) list.current?.querySelector(`[data-box="${selectedId}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const updateMask = (id, patch) => { setMasks((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m))); setToast(''); };
  const deleteMask = (id) => {
    setGone({ said: 'ลบกล่องแล้ว', imageDataUrl, masks });
    setMasks(masks.filter((m) => m.id !== id));
    setToast('');
    if (selectedId === id) setSelectedId(null);
  };
  const onKeyDown = (event) => {
    if (!selectedId || !['Backspace', 'Delete'].includes(event.key) || /^(input|textarea)$/i.test(event.target.tagName)) return;
    event.preventDefault();
    deleteMask(selectedId);
  };

  const onFile = async (file) => {
    if (!file) return;
    // Of two pictures chosen one after the other the last one counts, whichever is read first.
    const pick = ++pickSeq.current;
    try {
      const next = await pictureToKeep(file);
      const was = now.current;
      if (pick !== pickSeq.current || next === was.imageDataUrl) return;
      // Boxes laid over one picture mean nothing on another.
      setGone(was.masks.length ? { said: 'เปลี่ยนรูปแล้ว', ...was } : null);
      setImageDataUrl(next);
      setMasks([]);
      setSelectedId(null);
      setToast('');
    } catch {
      if (pick === pickSeq.current) setToast('อ่านไฟล์ไม่ได้ ลองเลือกไฟล์ภาพอื่น');
    }
  };

  const handleSave = () => {
    if (!masks.length) {
      setToast('ลากบนรูปเพื่อวางกล่องแรกก่อน');
      return;
    }
    const bare = masks.findIndex((m) => !(m.answer || '').trim());
    if (bare >= 0) {
      setSelectedId(masks[bare].id);
      setToast(`กล่อง ${bare + 1} ยังไม่มีคำตอบ`);
      fieldOf(masks[bare].id)?.focus({ preventScroll: true });
      return;
    }
    const trimmedName = name.trim() || 'ชุดปิดภาพ ' + new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
    onSave?.({
      ...(initialDeck || {}),
      name: trimmedName,
      imageDataUrl,
      masks: masks.map((m) => ({
        id: m.id,
        // The slot is the mask's card id (deck.id + slot). Leaving it out
        // made every save renumber the survivors from zero, so after a
        // deletion the next box inherited the deleted box's review history.
        ...(Number.isInteger(m.slot) ? { slot: m.slot } : {}),
        x: m.x,
        y: m.y,
        w: m.w,
        h: m.h,
        label: (m.label || '').trim(),
        answer: (m.answer || '').trim(),
      })),
    });
  };

  // Enter goes to the next box without an answer, as on a form.
  const next = (event) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const bare = masks.find((m) => !(m.answer || '').trim());
    const field = bare && fieldOf(bare.id);
    if (field) field.focus(); else event.target.blur();
  };

  return (
    <DrillShell
      title="แฟลชการ์ดปิดภาพ" onClose={leave} ownBack={false} onKeyDown={onKeyDown}
      aside={<button type="button" className="vmx-btn vmx-btn-primary vmx-btn-sm vmx-occ-save" onClick={handleSave}>บันทึก</button>}
    >
      <div className="vmx-occ" onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onFile(e.dataTransfer?.files?.[0]); }}>
        <OcclusionStage src={imageDataUrl} label="รูปของชุดนี้ ลากเพื่อวางกล่อง" boxes={masks} chosen={selectedId} onBoxes={(make) => { setGone(null); setToast(''); setMasks(make); }} onChoose={choose} />
        <div className="vmx-occ-side">
          <p className="vmx-occ-says" role="status" data-warns={toast ? '' : undefined}>
            {toast ? <span>{toast}</span>
              : gone ? <><span>{gone.said}</span><button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => { setImageDataUrl(gone.imageDataUrl); setMasks(gone.masks); setGone(null); }}><NavIcon name="undo" size={18} />เลิกทำ</button></>
                : <span>{masks.length ? 'ลากมุมเพื่อปรับขนาด ใช้สองนิ้วเพื่อซูม' : 'ลากทับชื่อในรูป เพื่อวางกล่อง'}</span>}
          </p>
          {masks.length > 0 && (
            <ol ref={list} className="vmx-occ-rows">
              {masks.map((m, i) => (
                <li key={m.id} data-box={m.id} className={m.id === selectedId ? 'is-chosen' : undefined}>
                  <b aria-hidden="true">{i + 1}</b>
                  <span>
                    <input type="text" aria-label={`คำตอบของกล่อง ${i + 1}`} value={m.answer} placeholder="ใต้กล่องนี้คืออะไร" enterKeyHint="next" autoComplete="off" onFocus={() => setSelectedId(m.id)} onChange={(e) => updateMask(m.id, { answer: e.target.value })} onKeyDown={next} />
                    {m.label && <small translate="no">{m.label}</small>}
                  </span>
                  <button type="button" aria-label={`ลบกล่อง ${i + 1}`} onClick={() => deleteMask(m.id)}><NavIcon name="trash" size={20} /></button>
                </li>
              ))}
            </ol>
          )}
          <label className="vmx-occ-name">
            <span>ชื่อชุด</span>
            <input type="text" aria-label="ชื่อชุด" value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น กระดูกขาหน้า" autoComplete="off" />
          </label>
          <div className="vmx-occ-tools">
            <input ref={fileInputRef} type="file" accept={ACCEPT_TYPES} hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
            <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={() => fileInputRef.current?.click()}><NavIcon name="image" size={18} />เปลี่ยนรูป</button>
            {onDelete && <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm vmx-occ-drop" onClick={onDelete}><NavIcon name="trash" size={18} />ลบชุดนี้</button>}
          </div>
        </div>
      </div>
    </DrillShell>
  );
}
