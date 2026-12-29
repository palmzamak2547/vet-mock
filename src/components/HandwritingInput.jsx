// ============================================================
// HandwritingInput: the paper of a written answer
// ============================================================
// Write with a finger, a stylus or an Apple Pencil; "แปลงเป็นข้อความ" turns the ink into text that the student checks
// and edits (AnswerDesk.jsx holds that text). The answer that is graded is always the text.
//
// The paper keeps every line as points (x, y, width) in its own measure: its width when the first line was written.
// A narrower screen shows the same paper smaller, a longer text makes it taller, and nothing written is ever outside
// it. It used to be a window of fixed size: ink written in full screen vanished on the way back, and what the model
// read was cut to what the window showed. The ink stays with its question until it is text (lib/ink-drafts.js).
// ============================================================

import { useEffect, useRef, useState } from 'react';
import {
  LINE_GAP, drawEnd, drawPiece, fitScale, inkBounds, padHeight, paperHeight, paperRatio, strokeWidth,
} from '../lib/handwriting-pad.js';
import { inkDraft, keepInkSoon, settleInk } from '../lib/ink-drafts.js';
import { useFullscreen } from '../hooks/useFullscreen.js';
import NavIcon from './NavIcon.jsx';
import { importFresh } from '../lib/chunk-error.js';

// The pointer loop, lib/ink/engine.js, is its own chunk so the exam card does
// not carry it for students who never write by hand. It is asked for as soon
// as the student reaches for the pad, and through importFresh, so a chunk that
// failed to download is fetched again under a new address when the student
// retries. A failed load is forgotten, never kept as the answer.
let inkModule = null;
function loadInk() {
  if (!inkModule) {
    inkModule = importFresh(() => import('../lib/ink/engine.js'))
      .catch((err) => { inkModule = null; throw err; });
  }
  return inkModule;
}
export const prefetchInk = () => { loadInk().catch(() => {}); };

const INK = '#141414';
const PAPER = 'white';
const GUIDE = '#e3e3e3';
const EXPORT_MARGIN = 24;
// A second finger this soon after the first means two fingers, to scroll: later it is the side of the hand.
const TOGETHER = 220;

function paint(ctx, strokes, least) {
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pts of strokes) {
    for (let n = 2; n <= pts.length; n += 1) drawPiece(ctx, pts, n, least);
    drawEnd(ctx, pts, least);
  }
}

// Ink kept from before can be taken back line by line too.
const firstInk = (draft) => (draft ? { ...draft, past: draft.strokes.map((_, n) => draft.strokes.slice(0, n)) } : { w: 0, strokes: [], past: [] });

/** @param {{ draftKey: string, busy?: boolean, say?: { text: string, words?: string } | null, onRead: (picture: string) => Promise<boolean>, onWrite?: () => void }} props */
export default function HandwritingInput({ draftKey, busy = false, say = null, onRead, onWrite }) {
  const padRef = useRef(null);
  const stageRef = useRef(null);
  const boxRef = useRef(null);
  const fullscreen = useFullscreen(boxRef);
  // The paper: { w, strokes }, with the steps behind and ahead of it. w is its width in its own px.
  const paper = useRef(null);
  if (!paper.current) paper.current = { ...firstInk(inkDraft(draftKey)), future: [] };
  const [, drawn] = useState(0);
  const refresh = () => drawn((n) => n + 1);
  const [inkState, setInkState] = useState('loading'); // 'loading' | 'ready' | 'failed'
  const [inkTry, setInkTry] = useState(0);
  const ink = useRef(null); // { engine, coalescedSamples }
  const host = useRef(null);
  const view = useRef({ scale: 1 });
  const pen = useRef(false); // a pen has touched: from then on a finger is the hand, and scrolls
  const began = useRef({ type: '', at: 0 });
  const pinch = useRef(0);

  // Sizes the canvas to the paper at the screen's sharpness and lays every line again.
  const redraw = () => {
    const c = padRef.current;
    if (!c) return;
    const p = paper.current;
    const width = c.clientWidth || 320;
    if (!p.w || !p.strokes.length) p.w = width;
    const scale = width / p.w;
    const visible = fullscreen.on ? (stageRef.current?.clientHeight || 0) : padHeight(window.innerWidth);
    const tall = Math.round(paperHeight(p.strokes, visible / scale) * scale);
    const ratio = paperRatio(width, tall, window.devicePixelRatio || 1);
    c.style.height = `${tall}px`;
    c.width = Math.round(width * ratio);
    c.height = Math.round(tall * ratio);
    view.current = { scale };
    const ctx = c.getContext('2d');
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, p.w, tall / scale);
    ctx.strokeStyle = GUIDE;
    ctx.lineWidth = 1 / scale;
    for (let y = LINE_GAP; y < tall / scale - 12; y += LINE_GAP) {
      ctx.beginPath();
      ctx.moveTo(12, y + 0.5);
      ctx.lineTo(p.w - 12, y + 0.5);
      ctx.stroke();
    }
    // Written across a whole computer screen and shown on a phone's width, a line fell under half a pixel.
    paint(ctx, p.strokes, 1.5 / scale);
  };
  const redrawRef = useRef(redraw);
  redrawRef.current = redraw;
  useEffect(() => {
    redrawRef.current();
    const again = () => redrawRef.current();
    window.addEventListener('resize', again);
    // Full screen changes the box without a window resize where the browser has none of its own (iPhone).
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(again) : 0;
    return () => { window.removeEventListener('resize', again); if (raf) cancelAnimationFrame(raf); };
  }, [fullscreen.on]);

  // Kept a moment after each line, and at once when the page goes away: opening the camera may cost a phone the page.
  useEffect(() => {
    window.addEventListener('pagehide', settleInk);
    return () => { window.removeEventListener('pagehide', settleInk); settleInk(); };
  }, []);

  const become = (strokes, { past, future }) => {
    Object.assign(paper.current, { strokes, past, future });
    keepInkSoon(draftKey, paper.current);
    refresh();
  };
  const step = (strokes) => { const p = paper.current; become(strokes, { past: [...p.past, p.strokes], future: [] }); };
  const undo = () => { const p = paper.current; if (!p.past.length) return; become(p.past.at(-1), { past: p.past.slice(0, -1), future: [...p.future, p.strokes] }); redraw(); };
  const redo = () => { const p = paper.current; if (!p.future.length) return; become(p.future.at(-1), { past: [...p.past, p.strokes], future: p.future.slice(0, -1) }); redraw(); };
  const clear = () => { if (paper.current.strokes.length) step([]); pen.current = false; redraw(); };

  useEffect(() => {
    if (ink.current) return undefined;
    let live = true;
    setInkState('loading');
    loadInk().then((m) => {
      if (!live) return;
      if (!ink.current) ink.current = { engine: m.createInkEngine(host.current), coalescedSamples: m.coalescedSamples };
      setInkState('ready');
    }, () => { if (live) setInkState('failed'); });
    return () => { live = false; };
  }, [inkTry]);

  const point = (ev) => {
    const r = padRef.current.getBoundingClientRect();
    const { scale } = view.current;
    return [(ev.clientX - r.left) / scale, (ev.clientY - r.top) / scale, strokeWidth(ev.pointerType, ev.pressure) / scale];
  };
  const scroller = () => (fullscreen.on ? stageRef.current : document.scrollingElement);
  const middle = (two) => (two[0].y + two[1].y) / 2;
  const drop = () => { ink.current.engine.drawingRef.current = { on: false, points: [] }; redraw(); };
  // What the paper asks of the engine. Any pointer writes until a pen has touched; from then on a finger scrolls.
  // Two fingers scroll in any case. A pen that comes down on a hand already resting takes the paper from it.
  const h = {
    penOnly: true,
    beforeDown: (e) => {
      const live = ink.current.engine.drawingRef.current.on;
      if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return false;
      const now = performance.now();
      if (live) {
        if (e.pointerType === 'pen' && began.current.type === 'touch') drop();
        else if (e.pointerType !== 'touch' || began.current.type !== 'touch' || now - began.current.at > TOGETHER) return false;
      }
      began.current = { type: e.pointerType, at: now };
      if (e.pointerType === 'pen') pen.current = true;
      h.penOnly = e.pointerType === 'pen' || (pen.current && e.pointerType === 'touch');
      return true;
    },
    scroller,
    pinchDown: (two) => { pinch.current = middle(two); },
    pinchMove: (two) => { const el = scroller(); const at = middle(two); if (el) el.scrollTop -= at - pinch.current; pinch.current = at; },
    discardLive: () => redraw(),
    toStored: point,
    samples: (e) => ink.current.coalescedSamples(e.nativeEvent || e),
    near: (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5,
    newId: () => 0,
    colorFor: () => INK,
    started: () => onWrite?.(),
    grow: (st, added) => {
      const ctx = padRef.current.getContext('2d');
      ctx.strokeStyle = INK;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let n = st.points.length - added + 1; n <= st.points.length; n += 1) drawPiece(ctx, st.points, n);
    },
    commit: (st) => {
      const before = paperHeight(paper.current.strokes, 0);
      step([...paper.current.strokes, st.points.map(([x, y, w]) => [x, y, w])]);
      const ctx = padRef.current.getContext('2d');
      ctx.strokeStyle = INK;
      ctx.lineCap = 'round';
      drawEnd(ctx, st.points);
      // Room under the lowest line: the paper is laid again only when it has to grow.
      const need = paperHeight(paper.current.strokes, 0) * view.current.scale;
      if (need > before * view.current.scale && need > padRef.current.clientHeight + 1) redraw();
    },
  };
  host.current = h;
  ink.current?.engine.setHost(h);
  const down = (e) => ink.current?.engine.onPointerDown(e);
  const move = (e) => ink.current?.engine.onPointerMove(e);
  const up = (e) => ink.current?.engine.onPointerUp(e);

  // The ink alone, cropped with a margin and laid again on white at the size the model reads in full detail: tone
  // marks and the vowels above and below the line are the first thing a small picture loses.
  const picture = () => {
    const { strokes, w } = paper.current;
    const box = inkBounds(strokes, { margin: EXPORT_MARGIN, width: w });
    if (!box) return null;
    const scale = fitScale(box.w, box.h);
    const c = document.createElement('canvas');
    c.width = Math.round(box.w * scale);
    c.height = Math.round(box.h * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
    paint(ctx, strokes);
    return c.toDataURL('image/png');
  };
  const convert = async () => {
    const image = picture();
    if (image && await onRead(image)) clear();
  };

  const { strokes, past, future } = paper.current;
  const tool = (name, label, act, off) => (
    <button type="button" className="vmx-hand-tool" onClick={act} disabled={off} aria-label={label} title={label}><NavIcon name={name} size={20} /></button>
  );
  return (
    <div ref={boxRef} className={`vmx-hand vmx-fs-target${fullscreen.on ? ' is-fullscreen' : ''}`} role="group" aria-label="เขียนคำตอบด้วยลายมือ">
      <div ref={stageRef} className="vmx-hand-stage">
        <canvas
          ref={padRef}
          className="vmx-hand-pad"
          aria-busy={inkState === 'loading' || undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={up}
          onContextMenu={(e) => e.preventDefault()}
        />
        {inkState === 'ready' && !strokes.length && <p className="vmx-hand-hint">เขียนตรงนี้ ตัวใหญ่ตามเส้น กระดาษยาวขึ้นเอง</p>}
        {inkState !== 'ready' && (
          <div className={`vmx-hand-wait${inkState === 'failed' ? ' is-failed' : ''}`} role="status">
            {inkState === 'failed' ? (
              <>
                <span>เปิดช่องเขียนไม่ได้ พิมพ์ตอบได้ตามเดิม</span>
                <button type="button" onClick={() => setInkTry((n) => n + 1)}>ลองอีกครั้ง</button>
              </>
            ) : (
              <span>กำลังเตรียมช่องเขียน รอสักครู่ก่อนเริ่มเขียน</span>
            )}
          </div>
        )}
      </div>
      {/* The line under the answer is out of sight here. */}
      {fullscreen.on && say && <p className="vmx-hand-say" role="status">{say.text}{say.words && <> <q translate="no">{say.words}</q></>}</p>}
      <div className="vmx-hand-actions">
        {tool('undo', 'ย้อนเส้นล่าสุด', undo, busy || !past.length)}
        {tool('redo', 'วาดเส้นที่ย้อนกลับมา', redo, busy || !future.length)}
        {tool('trash', 'ล้าง', clear, busy || !strokes.length)}
        {tool(fullscreen.on ? 'fullscreen-exit' : 'fullscreen', fullscreen.on ? 'ออกจากเต็มจอ' : 'เต็มจอ', fullscreen.toggle, false)}
        <button type="button" className="vmx-hand-read" onClick={convert} disabled={busy || !strokes.length}>{busy ? 'กำลังอ่านลายมือ' : 'แปลงเป็นข้อความ'}</button>
      </div>
    </div>
  );
}
