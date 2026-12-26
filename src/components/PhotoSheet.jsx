// ============================================================
// PhotoSheet: the student's picture, chosen, framed and used in one place
// ============================================================
// Opened from the picture itself (OwnPhoto.jsx). Two faces: the choice (a picture from the device, one of the
// ready-made ones, or none of one's own any more), and the frame, where the picture is moved with a finger and
// zoomed with two, the slider, the wheel or the arrow keys. What stands inside the circle is what everyone
// sees: before 5.356.0 the middle of the picture was cut out without a word.
//
// The picture never leaves the device before "ใช้รูปนี้". It is then redrawn by the server from what was
// framed, as before (docs/releases/5.283.0.md). The arithmetic is in lib/crop-frame.js.
// ============================================================
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { useSheetDrag } from '../hooks/useSheetDrag.js';
import { MAX_ZOOM, WHOLE, fillScale, framed, pinched, settle, underFinger, zoomAt } from '../lib/crop-frame.js';
import { PICTURE_WORDS, MAX_UPLOAD_BYTES, SHRINK_TO } from '../lib/profile-picture.js';
import { sendPhoto, dropPhoto } from '../lib/photo-send.js';
import { identityWriteError, PICTURES, DEFAULT_PICTURE } from '../lib/public-identity.js';
import { shownPicture } from '../lib/public-display.js';
import { saveIdentity } from '../lib/identity-write.js';
import CloseButton from './CloseButton.jsx';
import Face from './Face.jsx';
import NavIcon from './NavIcon.jsx';
import '../styles-photo.css';

// The copy that is framed: enough for the closest zoom, small enough to move with the finger on any phone.
const WORK_SIDE = 1600;
const SMALL = 256; // what the server keeps and the app draws

const fail = (code) => Object.assign(new Error(code), { code });
const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

function viaImage(file) {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(Object.assign(img, { close: () => URL.revokeObjectURL(url) }));
    img.onerror = () => { URL.revokeObjectURL(url); reject(fail('not_picture')); };
    img.src = url;
  });
}

/** The chosen file as a canvas, upright, its long side at most WORK_SIDE. */
export async function openPicture(file) {
  if (!file || !/^image\//.test(file.type || '')) throw fail('not_picture');
  if (file.size > 20 * MAX_UPLOAD_BYTES) throw fail('too_large');
  const bitmap = await (typeof createImageBitmap === 'function'
    ? createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => viaImage(file))
    : viaImage(file));
  const width = bitmap.width;
  const height = bitmap.height;
  if (!width || !height) throw fail('not_picture');
  const by = Math.min(1, WORK_SIDE / Math.max(width, height));
  const canvas = canvasOf(Math.max(1, Math.round(width * by)), Math.max(1, Math.round(height * by)));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw fail('failed');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas;
}

async function cut(canvas, square, side) {
  const out = canvasOf(side, side);
  const ctx = out.getContext('2d');
  if (!ctx) throw fail('failed');
  ctx.fillStyle = 'white'; // a see-through picture gets paper, not black
  ctx.fillRect(0, 0, side, side);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, square.x, square.y, square.size, square.size, 0, 0, side, side);
  const blob = await new Promise((resolve) => { out.toBlob(resolve, 'image/jpeg', 0.88); });
  if (!blob) throw fail('failed');
  return blob;
}

/** The picture behind its round frame. `view` is a ref the sheet reads when the student is done. */
function Frame({ canvas, view }) {
  const stage = useRef(null);
  const fingers = useRef(new Map());
  const start = useRef(null); // { view, points } from the last finger put down or lifted
  const [zoom, setZoom] = useState(1);
  const side = () => stage.current?.clientWidth || 1;

  const place = (next, moving = false) => {
    view.current = next;
    const scale = fillScale(canvas, side()) * next.zoom;
    canvas.style.transition = moving ? 'none' : '';
    canvas.style.transform = `translate(-50%, -50%) translate(${next.x}px, ${next.y}px) scale(${scale})`;
    setZoom(next.zoom);
  };
  const rest = (next) => place(settle(canvas, side(), next));

  useLayoutEffect(() => {
    const el = stage.current;
    canvas.className = 'vmx-frame-picture';
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);
    view.current = WHOLE;
    let was = side();
    place(WHOLE, true);
    const sized = new ResizeObserver(() => {
      const now = side();
      if (now === was) return;
      place(settle(canvas, now, { ...view.current, x: view.current.x * (now / was), y: view.current.y * (now / was) }), true);
      was = now;
    });
    sized.observe(el);
    // React's own wheel listener is passive: the page behind would scroll with the picture.
    const wheel = (event) => {
      event.preventDefault();
      const box = el.getBoundingClientRect();
      const at = { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
      place(settle(canvas, side(), zoomAt(view.current, Math.min(MAX_ZOOM, Math.max(1, view.current.zoom * Math.exp(-event.deltaY * 0.002))), at)), true);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { sized.disconnect(); el.removeEventListener('wheel', wheel); canvas.remove(); };
  }, [canvas]); // eslint-disable-line react-hooks/exhaustive-deps

  const at = (event) => {
    const box = stage.current.getBoundingClientRect();
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  };
  const begin = () => { start.current = { view: view.current, points: [...fingers.current.values()] }; };
  const down = (event) => {
    if (event.button || fingers.current.size === 2) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    fingers.current.set(event.pointerId, at(event));
    stage.current.dataset.held = '';
    begin();
  };
  const move = (event) => {
    if (!fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId, at(event));
    const now = [...fingers.current.values()];
    const { view: from, points } = start.current;
    const next = now.length === 2 && points.length === 2
      ? pinched(from, points, now)
      : { zoom: from.zoom, x: from.x + now[0].x - points[0].x, y: from.y + now[0].y - points[0].y };
    place(underFinger(canvas, side(), next), true);
  };
  const up = (event) => {
    if (!fingers.current.delete(event.pointerId)) return;
    if (fingers.current.size) { begin(); return; }
    delete stage.current.dataset.held;
    rest(view.current);
  };
  const keys = (event) => {
    const by = event.shiftKey ? 40 : 10;
    const way = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[event.key];
    if (way) { event.preventDefault(); rest({ ...view.current, x: view.current.x + way[0], y: view.current.y + way[1] }); }
    if (event.key === '+' || event.key === '=') rest(zoomAt(view.current, view.current.zoom * 1.15));
    if (event.key === '-') rest(zoomAt(view.current, view.current.zoom / 1.15));
  };

  return (
    <>
      <div
        ref={stage}
        className="vmx-frame"
        role="application"
        tabIndex={0}
        aria-label="จัดรูปในวงกลม ลากเพื่อเลื่อน ใช้ปุ่มลูกศรกับปุ่ม + และ - ก็ได้"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={keys}
        data-testid="photo-frame"
      >
        <span className="vmx-frame-ring" aria-hidden="true" />
      </div>
      <label className="vmx-frame-zoom">
        <NavIcon name="zoom-out" size={20} />
        <input
          type="range"
          min="1"
          max={MAX_ZOOM}
          step="0.01"
          value={Math.min(MAX_ZOOM, Math.max(1, zoom))}
          style={{ '--at': `${((Math.min(MAX_ZOOM, Math.max(1, zoom)) - 1) / (MAX_ZOOM - 1)) * 100}%` }}
          onChange={(event) => place(settle(canvas, side(), zoomAt(view.current, Number(event.target.value))), true)}
          aria-label="ขยายรูป"
        />
        <NavIcon name="zoom-in" size={20} />
      </label>
    </>
  );
}

export default function PhotoSheet({ user, profile, face = null, onProfile, onClose }) {
  const [canvas, setCanvas] = useState(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState('');
  const has = Boolean(face?.src);
  const emoji = shownPicture(profile?.avatar_emoji || DEFAULT_PICTURE);
  const [pick, setPick] = useState(has ? '' : emoji);
  const view = useRef(WHOLE);
  const input = useRef(null);
  const sheet = useModalFocus({ onClose, ownBack: true });
  const grip = useSheetDrag(sheet, onClose);
  // Swiped down or closed while a file was opening: nothing to draw on any more.
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  const choose = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setProblem('');
    setBusy('opening');
    try {
      const opened = await openPicture(file);
      if (!gone.current) setCanvas(opened);
    } catch (error) {
      if (!gone.current) setProblem(PICTURE_WORDS[/** @type {any} */ (error)?.code] || PICTURE_WORDS.not_picture);
    }
    if (!gone.current) setBusy('');
  };

  const use = async () => {
    setBusy('cutting');
    try {
      const where = framed(canvas, canvas.parentElement.clientWidth, view.current);
      const [big, small] = await Promise.all([
        cut(canvas, where, Math.min(SHRINK_TO, Math.max(SMALL, Math.round(where.size)))),
        cut(canvas, where, SMALL),
      ]);
      sendPhoto(user.id, big, small);
      onClose();
    } catch {
      setBusy('');
      setProblem(PICTURE_WORDS.failed);
    }
  };

  // A ready-made picture takes the place of the student's own: that one goes first, so what is chosen here is
  // what everyone sees.
  const useReady = async () => {
    setProblem('');
    setBusy('saving');
    try {
      if (has) {
        const done = await dropPhoto(user.id);
        if (!done.ok) { setBusy(''); setProblem(PICTURE_WORDS[done.problem] || PICTURE_WORDS.failed); return; }
      }
      if (pick !== emoji) {
        const result = await saveIdentity({ avatarEmoji: pick, introDone: true, expectUserId: user.id });
        onProfile?.(result.profile || { ...profile, avatar_emoji: pick });
      }
      onClose();
    } catch (error) {
      setBusy('');
      setProblem(identityWriteError(error));
    }
  };

  const ready = Boolean(pick) && (has || pick !== emoji);
  return createPortal(
    <div className="vmx-modal-overlay vmx-sheet-overlay" onClick={onClose}>
      <div
        ref={sheet}
        className="vmx-modal vmx-photo-sheet"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vmx-photo-title"
        tabIndex={-1}
        data-vmx-modal="true"
      >
        <div className="vmx-photo-head" {...grip}>
          <h2 id="vmx-photo-title">{canvas ? 'จัดรูปให้อยู่ในวงกลม' : 'รูปโปรไฟล์'}</h2>
          <CloseButton onClick={onClose} />
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="vmx-sr-only" tabIndex={-1} aria-hidden="true" onChange={choose} data-testid="profile-photo-input" />
        {canvas ? (
          <>
            <Frame canvas={canvas} view={view} />
            <div className="vmx-photo-go">
              <button type="button" className="vmx-btn vmx-btn-primary" onClick={use} disabled={Boolean(busy)}>
                <NavIcon name="check" size={18} /> ใช้รูปนี้
              </button>
              <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => input.current?.click()} disabled={Boolean(busy)}>เลือกรูปอื่น</button>
            </div>
          </>
        ) : (
          <>
            <Face className="vmx-photo-now" size={136} emoji={pick || emoji} photo={pick ? '' : face?.src || ''} />
            <div className="vmx-photo-go">
              <button type="button" className={`vmx-btn ${ready ? 'vmx-btn-ghost' : 'vmx-btn-primary'}`} onClick={() => input.current?.click()} disabled={Boolean(busy)} aria-busy={busy === 'opening' || undefined}>
                <NavIcon name="camera" size={20} /> {busy === 'opening' ? 'กำลังเปิดรูป' : has ? 'เปลี่ยนรูป' : 'ใส่รูปของคุณ'}
              </button>
              {has && !pick && (
                <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => setPick(emoji)} disabled={Boolean(busy)}>
                  <NavIcon name="trash" size={18} /> ลบรูป
                </button>
              )}
            </div>
            <fieldset className="vmx-photo-ready" disabled={Boolean(busy)}>
              <legend>รูปสำเร็จรูป</legend>
              <div className="vmx-photo-grid">
                {PICTURES.map((p) => (
                  <label key={p.emoji} className="vmx-id-pic-opt">
                    <input type="radio" name="vmx-photo-ready" value={p.emoji} checked={pick === p.emoji} onChange={() => setPick(p.emoji)} />
                    <span aria-hidden="true">{p.emoji}</span>
                    <span className="vmx-sr-only">{p.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="button" className={`vmx-btn vmx-btn-primary vmx-photo-swap${ready ? ' is-on' : ''}`} onClick={useReady} disabled={Boolean(busy) || !ready} aria-busy={busy === 'saving' || undefined}>
              {busy === 'saving' ? 'กำลังบันทึก' : has ? 'ลบรูปของฉัน แล้วใช้รูปนี้' : 'ใช้รูปนี้'}
            </button>
          </>
        )}
        <p className="vmx-photo-problem" role="alert">{problem}</p>
      </div>
    </div>,
    document.body,
  );
}
