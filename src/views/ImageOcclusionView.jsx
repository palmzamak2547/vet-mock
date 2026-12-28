// ============================================================
// ImageOcclusionView: pictures whose names are covered
// ============================================================
// No deck yet: a deck to try, on the page itself, and one button for the student's own picture. After that the
// decks as pictures; a tap plays one (OcclusionPlay), the pen edits it (ImageOcclusionEditor). Both lie over the
// page, so closing them gives the focus back to what opened them.
//
// Decks live in localStorage (`vmx-image-occlusion-decks` through lib/image-occlusion.js). Each box is one card of
// the daily review, type 'image-occlusion'.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { lazyWithRetry } from '../lib/lazy-retry.js';
import NavIcon from '../components/NavIcon.jsx';
import {
  loadDecks, saveDeck, deleteDeck, touchDeck,
  IMAGE_OCCLUSION_EVENT,
} from '../lib/image-occlusion.js';
import { confirmDialog, alertDialog } from '../lib/dialog.js';
import { pictureToKeep } from '../lib/open-picture.js';
import { useShownLang } from '../lib/ui-lang.js';
import { OCCLUSION_SAMPLE } from '../data/occlusion-sample.js';
import BackBar from '../components/BackBar.jsx';
import OcclusionPicture from '../components/OcclusionPicture.jsx';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { OverlayPending } from '../components/OverlayPending.jsx';
import { OverPage } from '../components/OverPage.jsx';

const ImageOcclusionEditor = lazyWithRetry(() => import('../components/ImageOcclusionEditor.jsx'));
const OcclusionPlay = lazyWithRetry(() => import('../components/OcclusionPlay.jsx'));
const ACCEPT_TYPES = 'image/png,image/jpeg,image/jpg,image/webp,image/svg+xml';

/** The skeleton with five bones covered: what this page is for, seen by touching it. */
function TryDeck() {
  const [open, setOpen] = useState(() => new Set());
  const [last, setLast] = useState(null);
  const english = useShownLang() === 'en';
  const { boxes, src, width, height, credit } = OCCLUSION_SAMPLE;
  const named = boxes.find((b) => b.id === last && open.has(b.id));
  return (
    <figure className="vmx-occ-try">
      <OcclusionPicture
        src={src} size={{ width, height }} boxes={boxes} opened={open} nameOf={(box, i) => `กล่อง ${i + 1}`}
        onOpen={(id) => { setLast(id); setOpen((was) => { const next = new Set(was); if (!next.delete(id)) next.add(id); return next; }); }}
      />
      <figcaption>
        <strong role="status">{named ? <span key={named.id} translate="no" lang={english ? 'en' : 'th'}>{english ? named.en : named.th}</span> : 'แตะกล่อง แล้วดูว่าทายถูกไหม'}</strong>
        <small translate="no">{credit}</small>
      </figcaption>
    </figure>
  );
}

function DeckCard({ deck, onPlay, onEdit }) {
  const count = deck.masks?.length || 0;
  return (
    <article className="vmx-occ-deck">
      <button type="button" className="vmx-occ-play" onClick={() => onPlay(deck)} aria-label={`เปิด deck ${deck.name}, ${count} กล่อง`}>
        <span className="vmx-occ-frame">{deck.imageDataUrl && <OcclusionPicture src={deck.imageDataUrl} alt={deck.name} boxes={deck.masks || []} />}</span>
        <strong translate="no">{deck.name}</strong>
        <span>{`${count} กล่อง`}</span>
      </button>
      <button type="button" className="vmx-occ-pen" onClick={() => onEdit(deck)} aria-label={`แก้ไข ${deck.name}`}><NavIcon name="pen" size={20} /></button>
    </article>
  );
}

export default function ImageOcclusionView({ goHome /*, setView */ }) {
  const [decks, setDecks] = useState(() => loadDecks());
  // null | { play: deck } | { edit: deck }: `edit` of a new picture is { imageDataUrl, masks: [] }, without an id.
  const [open, setOpen] = useState(null);
  const [reading, setReading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [toast, setToast] = useState('');
  const files = useRef(null);
  const pickSeq = useRef(0);

  // Re-load when another tab / component mutates the store
  useEffect(() => {
    const onChange = () => setDecks(loadDecks());
    const onStorage = (e) => {
      if (e.key === null || e.key === 'vmx-image-occlusion-decks' || e.key === 'vmx-local-extras-v1') onChange();
    };
    window.addEventListener(IMAGE_OCCLUSION_EVENT, onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(IMAGE_OCCLUSION_EVENT, onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const choose = useCallback(() => files.current?.click(), []);
  const show = useCallback((deck, how) => { touchDeck(deck.id); setToast(''); setOpen({ [how]: deck }); }, []);
  const play = useCallback((deck) => show(deck, 'play'), [show]);
  const edit = useCallback((deck) => show(deck, 'edit'), [show]);
  const close = useCallback(() => setOpen(null), []);

  // A picture from the button or dropped on the page: shrunk to fit this browser's store, then opened to draw on.
  const onFile = useCallback(async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setToast('ไฟล์ไม่ใช่รูป');
      return;
    }
    const pick = ++pickSeq.current;
    setReading(true);
    ImageOcclusionEditor.prefetch?.();
    try {
      const imageDataUrl = await pictureToKeep(file);
      if (pick === pickSeq.current) setOpen({ edit: { imageDataUrl, masks: [], name: '' } });
    } catch {
      if (pick === pickSeq.current) setToast('อ่านไฟล์ไม่ได้ ลองเลือกไฟล์ภาพอื่น');
    } finally {
      if (pick === pickSeq.current) setReading(false);
    }
  }, []);

  // A slide copied from another program is pasted as a picture.
  useEffect(() => {
    if (open) return undefined;
    const onPaste = (event) => {
      const file = [...(event.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
      if (file) { event.preventDefault(); onFile(file); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, onFile]);

  const handleSave = useCallback((deckPayload) => {
    const saved = saveDeck(deckPayload);
    if (!saved) {
      setToast('บันทึกไม่สำเร็จ ลองลบชุดที่ไม่ใช้แล้ว หรือใช้รูปที่ไฟล์เล็กลง');
      return false;
    }
    setDecks(loadDecks());
    setOpen(null);
    // Storage can only fit so many image decks. When the save had to drop
    // others to make room it used to say "saved ✓" and nothing else, so a
    // student found decks missing with no idea what had removed them.
    if (saved._evicted?.length) {
      alertDialog({
        title: 'บันทึกแล้ว แต่พื้นที่เก็บในเครื่องเต็ม',
        body: `บันทึก "${saved.name}" เรียบร้อย แต่ต้องลบชุดที่ไม่ได้เปิดนานที่สุดออกเพื่อให้มีที่ว่าง\n\nที่ถูกลบ: ${saved._evicted.join(', ')}\n\nถ้าไม่อยากให้เกิดอีก ลบชุดที่ไม่ใช้แล้วออกเอง หรือใช้รูปที่ไฟล์เล็กลง`,
      });
    } else {
      setToast(`บันทึก "${saved.name}" แล้ว (${saved.masks.length} กล่อง)`);
    }
    return saved;
  }, []);

  const handleDelete = useCallback(async (deck) => {
    if (!(await confirmDialog({ title: `ลบ deck "${deck.name}"?`, note: 'ย้อนกลับไม่ได้', confirmLabel: 'ลบ deck', tone: 'danger' }))) return;
    if (!deleteDeck(deck.id)) { setToast('ยังลบไม่สำเร็จ ข้อมูลเดิมยังอยู่ กรุณาลองใหม่'); return; }
    setOpen(null);
    setDecks(loadDecks());
    setToast(`ลบ "${deck.name}" แล้ว`);
  }, []);

  return (
    <div
      className="vmx-occ-page" data-drop={dragOver ? '' : undefined}
      // What is dragged over an open deck belongs to it, although it reaches this page as well.
      onDragOver={(e) => { e.preventDefault(); if (!open) setDragOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false); }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (!open) onFile(e.dataTransfer?.files?.[0]);
      }}
    >
      <BackBar onBack={goHome} label="หน้าแรก" />
      <div className="vmx-hero">
        <h1>แฟลชการ์ดปิดภาพ</h1>
        <p>วางกล่องทับชื่อในรูป แล้วทายว่าใต้กล่องคืออะไร</p>
      </div>
      <input ref={files} type="file" accept={ACCEPT_TYPES} hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />

      {decks.length === 0 && <TryDeck />}
      <div className="vmx-occ-new">
        <button type="button" className="vmx-btn vmx-btn-primary" disabled={reading} onClick={choose}>
          <NavIcon name="image" size={20} /><span>{reading ? 'กำลังเปิดรูป…' : decks.length ? 'สร้างชุดใหม่' : 'เลือกรูป'}</span>
        </button>
        <p>{decks.length < 25 ? 'เก็บไว้ในเครื่องนี้เท่านั้น' : `${decks.length} จาก 30 ชุดที่เครื่องนี้เก็บได้`}</p>
        <small>หรือลากรูปมาวาง หรือกด Ctrl+V</small>
      </div>

      {decks.length > 0 && (
        <div className="vmx-occ-decks">
          {decks.map((d) => <DeckCard key={d.id} deck={d} onPlay={play} onEdit={edit} />)}
        </div>
      )}

      {open?.play && (
        <OptionalFeature label="ชุดปิดภาพ" onClose={close} pending={<OverlayPending label="กำลังเปิดรูป…" />}>
          <OcclusionPlay deck={open.play} onClose={close} onEdit={() => edit(open.play)} />
        </OptionalFeature>
      )}
      {open?.edit && (
        <OptionalFeature label="ชุดปิดภาพ" onClose={close} pending={<OverlayPending label="กำลังเปิดรูป…" />}>
          <ImageOcclusionEditor initialDeck={open.edit} onSave={handleSave} onClose={close} onDelete={open.edit.id ? () => handleDelete(open.edit) : undefined} />
        </OptionalFeature>
      )}

      {toast && <OverPage><div className="vmx-occ-toast" role="status">{toast}</div></OverPage>}
    </div>
  );
}
