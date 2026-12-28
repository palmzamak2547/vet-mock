// ============================================================
// ImageAnnotator — light canvas markup overlay
// ============================================================
//
// Lets users mark up Q images while reviewing — point at a lesion,
// highlight a structure, scribble a thought. Pure canvas, no library.
//
// Tools: pen, highlighter, eraser, undo, clear, save PNG. Pointer events, so pen, finger and mouse all work. A picture
// stands whole on its stage; two fingers or the wheel bring a part of it closer, and with pen only on, one finger moves it.
//
// What is drawn on a sheet or on the blank board stays until the page is left (lib/kept-drawings.js), what is drawn on
// a question's picture only until the board is closed. Neither is saved: the student can keep a PNG.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { alertDialog } from '../lib/dialog.js';
import { thaiError } from '../lib/errors.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { useFullscreen } from '../hooks/useFullscreen.js';
import NavIcon from './NavIcon.jsx';
import { createInkEngine } from '../lib/ink/engine.js';
import { fitView, settleView, zoomAt } from '../lib/zoom/view.js';
import { bindWheel } from '../lib/zoom/wheel.js';
import { drawingOn, keepDrawing } from '../lib/kept-drawings.js';
import '../styles-annotator.css';
import { OverPage } from './OverPage.jsx';

const PEN_COLORS = [
  { id: 'red',    rgb: '#c0392b', name: 'แดง' },
  { id: 'green',  rgb: '#27ae60', name: 'เขียว' },
  { id: 'blue',   rgb: '#2980b9', name: 'น้ำเงิน' },
  { id: 'gold',   rgb: '#b88940', name: 'ทอง' },
];
const HIGHLIGHTER = '#f1c40f';

const LONGEST = 1600; // canvas pixels of a picture's longer side

export default function ImageAnnotator({ src, alt, onClose, mode = 'annotate', sheet = null }) {
  // mode='annotate' → a picture (src), such as a question's.
  // mode='sketch'   → a blank white pad.
  // mode='template' → a sheet of data/drawing-sheets.generated.js: the same as a picture, with its name, who made it
  //                   and the page that names its parts.
  const effectiveSrc = mode === 'template' ? sheet.src : src;
  const keepAs = { template: sheet?.id, sketch: 'blank' }[mode] || null;
  const wrapRef = useRef(null);
  const baseRef = useRef(null);
  const drawRef = useRef(null);
  // Esc (and a tap outside) while full screen only leaves full screen: closing
  // the board there threw the drawing away with it.
  const fsRef = useRef(null);
  const dismiss = () => {
    if (fsRef.current?.on) { fsRef.current.exit(); return; }
    if (fsRef.current?.justExited()) return;
    onClose();
  };
  const dialogRef = useModalFocus({ onClose: dismiss });
  const fullscreen = useFullscreen(dialogRef);
  fsRef.current = fullscreen;
  const [tool, setTool] = useState('pen');         // pen | highlighter | eraser
  const [color, setColor] = useState('red');
  const [size, setSize] = useState(3);
  // What was drawn, kept as strokes: undo and redo lay them again, with no picture of the whole board to encode
  // each time the pen lifts. `{ clear: true }` is a step of its own.
  const [done, setDone] = useState(() => (keepAs ? drawingOn(keepAs) : []));
  const [undone, setUndone] = useState([]);
  const [imgReady, setImgReady] = useState(false);
  const [lost, setLost] = useState(false);
  const [asked, setAsked] = useState(0);
  // Palm rejection — when ON, only pointerType==='pen' (Apple Pencil /
  // Surface Pen / Android stylus) draws. Touch + mouse are ignored,
  // letting the user rest their palm on the iPad while writing.
  const [palmReject, setPalmReject] = useState(() => {
    try { return localStorage.getItem('vmx-anno-palm-reject') === '1'; }
    catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('vmx-anno-palm-reject', palmReject ? '1' : '0'); }
    catch {}
  }, [palmReject]);
  // Transient "palm rejected" toast — { x, y, t } where t is the
  // mount timestamp. Cleared by a 1.5 s timer.
  const [palmFlash, setPalmFlash] = useState(null);
  // The pointer loop is lib/ink/engine.js. A stroke's points are [x, y, p]
  // in canvas pixels, p the pressure (0..1); the whole stroke is kept so
  // each segment is a smoothed curve at its own pressure width.
  const engineRef = useRef(null);
  if (!engineRef.current) engineRef.current = createInkEngine();
  const engine = engineRef.current;

  const blank = !effectiveSrc || mode === 'sketch';
  const [paper, setPaper] = useState(null);        // the blank paper's size in CSS pixels
  const scaleRef = useRef(1);                      // canvas pixels per CSS pixel of the blank paper
  const strokesRef = useRef([]);
  strokesRef.current = done;
  useEffect(() => { if (keepAs) keepDrawing(keepAs, done); }, [keepAs, done]);
  // Where a picture stands on its stage: `k` canvas-to-screen scale, `x` and `y` its top left corner.
  const layerRef = useRef(null), viewRef = useRef(null), pinchRef = useRef(null);
  const [near, setNear] = useState(false);
  const roomOf = () => ({ width: wrapRef.current.clientWidth, height: wrapRef.current.clientHeight });
  const stand = (view) => {
    viewRef.current = view;
    layerRef.current.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
    setNear(view.k > fitView(roomOf(), baseRef.current).k * 1.01);
  };
  const closer = (factor, at) => stand(zoomAt(viewRef.current, factor, at, roomOf(), baseRef.current));
  const onStage = ({ clientX, clientY }) => { const box = wrapRef.current.getBoundingClientRect(); return { x: clientX - box.left - wrapRef.current.clientLeft, y: clientY - box.top - wrapRef.current.clientTop }; };
  const middle = ([a, b]) => ({ ...onStage({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }), apart: Math.hypot(a.x - b.x, a.y - b.y) || 1 });
  // The engine moves a picture under one finger as it would scroll a page (pen only).
  const movable = useRef(null);
  if (!movable.current) {
    const move = (to) => stand(settleView({ ...viewRef.current, ...to }, roomOf(), baseRef.current));
    movable.current = { get scrollLeft() { return -viewRef.current.x; }, set scrollLeft(x) { move({ x: -x }); }, get scrollTop() { return -viewRef.current.y; }, set scrollTop(y) { move({ y: -y }); } };
  }

  // Load image + size canvas to image's natural dimensions (clamped to
  // a reasonable max so giant radiographs don't blow up the modal).
  // In sketch mode (no src) the paper is blank and as large as its stage.
  // Template mode reuses the image-loading path with a same-origin
  // /templates/*.svg URL so the canvas isn't tainted on export.
  useEffect(() => {
    if (blank) {
      const stage = wrapRef.current;
      if (!stage || !baseRef.current || !drawRef.current) return undefined;
      // The paper covers its stage at the screen's own sharpness and grows with it (full screen, a turned tablet).
      // It never shrinks, so nothing drawn is cut off. At a fixed 800 px it left the rest of a wider board black.
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      let w = 0;
      let h = 0;
      const grow = () => {
        const nextW = Math.max(w, Math.floor(stage.clientWidth * ratio));
        const nextH = Math.max(h, Math.floor(stage.clientHeight * ratio));
        if (nextW === w && nextH === h) return;
        w = nextW;
        h = nextH;
        for (const canvas of [baseRef.current, drawRef.current]) { canvas.width = w; canvas.height = h; }
        const bctx = baseRef.current.getContext('2d');
        // White, so the saved picture has a ground.
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(0, 0, w, h);
        repaint(strokesRef.current);
        setPaper({ width: w / ratio, height: h / ratio });
      };
      scaleRef.current = ratio;
      grow();
      setImgReady(true);
      const watch = new ResizeObserver(grow);
      watch.observe(stage);
      return () => watch.disconnect();
    }
    let watch = null;
    const img = new Image();
    img.crossOrigin = 'anonymous'; // best effort — works for same-origin/Supabase
    img.onload = () => {
      const naturalW = img.naturalWidth || 800, naturalH = img.naturalHeight || 1000;
      const scale = Math.min(1, LONGEST / Math.max(naturalW, naturalH));
      const base = baseRef.current, draw = drawRef.current;
      if (!base || !draw) return;
      for (const canvas of [base, draw]) { canvas.width = Math.round(naturalW * scale); canvas.height = Math.round(naturalH * scale); }
      const bctx = base.getContext('2d');
      // White first: a picture may be partly transparent.
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(0, 0, base.width, base.height);
      bctx.drawImage(img, 0, 0, base.width, base.height);
      const whole = fitView(roomOf(), base);
      // A pen of size 3 is 3 px on the screen, however many pixels the picture has.
      scaleRef.current = 1 / whole.k;
      stand(whole);
      repaint(strokesRef.current);
      setImgReady(true);
      let room = roomOf();
      watch = new ResizeObserver(() => {
        const before = fitView(room, base).k, now = roomOf();
        if (now.width === room.width && now.height === room.height) return;
        room = now;
        stand(settleView({ ...viewRef.current, k: viewRef.current.k / before * fitView(now, base).k }, now, base));
      });
      watch.observe(wrapRef.current);
    };
    img.onerror = () => setLost(true);
    img.src = effectiveSrc;
    return () => { img.onload = null; watch?.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveSrc, mode, asked]);

  function repaint(strokes) {
    const c = drawRef.current;
    const ctx = c?.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, c.width, c.height);
    for (const stroke of strokes.slice(strokes.map((s) => Boolean(s.clear)).lastIndexOf(true) + 1)) {
      for (let n = 2; n <= stroke.points.length; n += 1) paintTo(stroke, n);
      paintTail(stroke);
    }
  }
  function show(strokes) { setDone(strokes); repaint(strokes); }
  function add(stroke) { setDone((all) => [...all, stroke]); setUndone([]); }
  function undo() {
    if (!done.length) return;
    setUndone([...undone, done.at(-1)]);
    show(done.slice(0, -1));
  }
  function redo() {
    if (!undone.length) return;
    setUndone(undone.slice(0, -1));
    show([...done, undone.at(-1)]);
  }
  function clearAll() {
    if (!done.length || done.at(-1).clear) return;
    add({ clear: true });
    repaint([]);
  }

  // Map raw pointer pressure (0..1) to a stroke-width multiplier in
  // 0.4..1.6. Pressure==0 happens on devices that don't report it
  // (mouse on some browsers, finger on iOS without 3D Touch) — those
  // arrive as 0.5 from the web spec, so the multiplier lands at 1.0
  // and the line looks identical to the pre-stylus behaviour.
  function pressureToWidthMul(p) {
    const clamped = Math.max(0.05, Math.min(1, p || 0.5));
    return 0.4 + clamped * 1.2; // 0.05→0.46, 0.5→1.0, 1.0→1.6
  }

  // A stroke keeps its width in pixels of the picture, as it does its points: painted again on a screen of another
  // size it is as wide as it was drawn.
  const pen = () => ({ tool, color, size: size * scaleRef.current });

  // Configure the draw context for a stroke's own tool. Called once per
  // segment so highlighter alpha + eraser composite mode are correct.
  function applyToolStyle(ctx, { tool, color, size }, widthMul) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = size * 4; // pressure ignored on eraser
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.globalAlpha = 1;
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = size * 4; // wide constant nib for highlighter
      ctx.strokeStyle = HIGHLIGHTER;
      ctx.globalAlpha = 0.35;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = Math.max(0.5, size * widthMul);
      ctx.strokeStyle = PEN_COLORS.find((p) => p.id === color)?.rgb || '#c0392b';
      ctx.globalAlpha = 1;
    }
  }

  // A point in canvas pixels, [x, y, p]. Pointer Events spec: pressure is 0
  // when the device doesn't report it (typical for fingers on iOS) — fall
  // back to 0.5 so the multiplier lands at 1.0 and the line looks unchanged.
  function canvasPoint(e) {
    const c = drawRef.current;
    const rect = c.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (c.width / rect.width);
    const y = (e.clientY - rect.top) * (c.height / rect.height);
    return [x, y, e.pressure > 0 ? e.pressure : 0.5];
  }

  // Palm rejection — only the actual stylus is allowed to draw. Flash a
  // small toast so the user knows why their finger was ignored (otherwise
  // it looks like the app froze).
  function flashPalm(e) {
    const c = drawRef.current;
    if (!c) return;
    const rect = (wrapRef.current || c).getBoundingClientRect();
    setPalmFlash({ x: e.clientX - rect.left, y: e.clientY - rect.top, t: Date.now() });
    setTimeout(() => setPalmFlash((f) => (f && Date.now() - f.t >= 1400 ? null : f)), 1500);
  }

  // Paint the segment that the n-th point of a stroke adds.
  function paintTo(stroke, n) {
    const pts = stroke.points;
    const ctx = drawRef.current.getContext('2d');
    // Eraser uses raw line segments — spatial accuracy matters more
    // than visual smoothness, and the wide nib hides any blockiness.
    if (stroke.tool === 'eraser') {
      applyToolStyle(ctx, stroke, 1.0);
      const a = pts[n - 2], b = pts[n - 1];
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      return;
    }
    if (n === 2) {
      // First segment — straight line, no smoothing possible yet.
      const a = pts[0], b = pts[1];
      applyToolStyle(ctx, stroke, pressureToWidthMul(b[2]));
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    } else if (n >= 3) {
      // Quadratic Bezier midpoint smoothing: draw a curve from the
      // midpoint of (n-3, n-2) to the midpoint of (n-2, n-1), with
      // (n-2) as the control point. This removes the polygonal look
      // without losing the user's actual track.
      const a = pts[n - 3], b = pts[n - 2], d = pts[n - 1];
      const m1x = (a[0] + b[0]) / 2, m1y = (a[1] + b[1]) / 2;
      const m2x = (b[0] + d[0]) / 2, m2y = (b[1] + d[1]) / 2;
      applyToolStyle(ctx, stroke, pressureToWidthMul(b[2]));
      ctx.beginPath();
      ctx.moveTo(m1x, m1y);
      ctx.quadraticCurveTo(b[0], b[1], m2x, m2y);
      ctx.stroke();
    }
  }

  // The last segment, so the stroke reaches its final point: smoothing leaves the line at the midpoint of the
  // last two.
  function paintTail(stroke) {
    const pts = stroke.points;
    if (stroke.tool === 'eraser' && pts.length > 1) return;
    // A tap is a dot.
    const [b, d] = pts.length > 1 ? pts.slice(-2) : [pts[0], pts[0]];
    const ctx = drawRef.current.getContext('2d');
    applyToolStyle(ctx, stroke, pressureToWidthMul(d[2]));
    ctx.beginPath();
    ctx.moveTo((b[0] + d[0]) / 2, (b[1] + d[1]) / 2);
    ctx.lineTo(d[0] + 0.01, d[1]);
    ctx.stroke();
  }

  // What this surface asks of the engine: every pointer draws (with pen only
  // on, only the stylus), two fingers move a picture and bring it closer (the
  // blank pad has nothing to move), no double tap, one sample per event and
  // no duplicate drop, as this markup always drew.
  engine.setHost({
    penOnly: palmReject,
    pinch: !blank && imgReady,
    pinchDown: (two) => { pinchRef.current = middle(two); },
    pinchMove: (two) => {
      const from = pinchRef.current, to = middle(two);
      stand(zoomAt({ ...viewRef.current, x: viewRef.current.x + to.x - from.x, y: viewRef.current.y + to.y - from.y }, to.apart / from.apart, to, roomOf(), baseRef.current));
      pinchRef.current = to;
    },
    discardLive: () => repaint(strokesRef.current),
    scroller: () => (blank || !imgReady ? null : movable.current),
    tool,
    size,
    beforeDown: () => !!drawRef.current && (blank || imgReady),
    onTouchIgnored: flashPalm,
    toStored: (e) => canvasPoint(e),
    samples: (e) => [e],
    near: () => false,
    newId: () => 0,
    colorFor: () => null,
    surface: () => drawRef.current,
    grow: (stroke, added) => {
      const n = stroke.points.length;
      for (let i = Math.max(2, n - added + 1); i <= n; i++) paintTo({ ...pen(), points: stroke.points }, i);
    },
    commit: ({ points }) => {
      const stroke = { ...pen(), points };
      paintTail(stroke);
      add(stroke);
    },
  });

  // A wheel and a trackpad bring the picture closer, and two fingers on a trackpad move it.
  useEffect(() => {
    const stage = wrapRef.current;
    if (blank || !imgReady || !stage) return undefined;
    return bindWheel(stage, {
      near: () => viewRef.current.k > fitView(roomOf(), baseRef.current).k * 1.01,
      size: (factor, event) => closer(factor, onStage(event)),
      move: (dx, dy) => { movable.current.scrollLeft += dx; movable.current.scrollTop += dy; },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blank, imgReady]);

  function downloadPNG() {
    const base = baseRef.current, draw = drawRef.current;
    if (!base || !draw) return;
    const out = document.createElement('canvas');
    // Who made the picture goes with it, under it.
    const line = sheet?.by ? Math.round(base.width / 36) : 0;
    out.width = base.width; out.height = base.height + line * 2;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    if (line) {
      ctx.fillStyle = '#5c4f3d';
      ctx.font = `${line}px Sarabun, sans-serif`;
      ctx.fillText(`${sheet.by}, ${sheet.licence}`, line, base.height + line * 1.3, out.width - line * 2);
    }
    try {
      ctx.drawImage(base, 0, 0);
      ctx.drawImage(draw, 0, 0);
      // Cross-origin images without CORS headers taint the canvas;
      // toBlob then returns null. Try-catch + null-check so we surface
      // a friendly fallback (export only the overlay) instead of
      // silent-failing.
      out.toBlob((blob) => {
        if (!blob) {
          // Fallback: export ONLY the user's drawing (no base image)
          // — the overlay canvas isn't tainted so it always exports.
          draw.toBlob((overlayBlob) => {
            if (!overlayBlob) {
              alertDialog('บันทึกไม่ได้: ภาพต้นฉบับมีข้อจำกัด CORS ลองคลิกขวาที่รูปภาพแล้ว Save image แทน');
              return;
            }
            triggerDownload(overlayBlob, `vetmock-overlay-${Date.now()}.png`);
          }, 'image/png');
          return;
        }
        triggerDownload(blob, `vetmock-annotation-${Date.now()}.png`);
      }, 'image/png');
    } catch (e) {
      // A tainted canvas throws here ("Tainted canvases may not be exported"),
      // so the fallback names the one thing that still works.
      alertDialog(thaiError(e, 'บันทึกภาพ PNG ไม่สำเร็จ ลองคลิกขวาที่รูปแล้วเลือก Save image แทน'));
    }
  }
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <OverPage>
    <div className="vmx-modal-overlay vmx-editor-overlay" onClick={dismiss}>
      <div
        ref={dialogRef}
        className={`vmx-modal vmx-annot vmx-fs-target${fullscreen.on ? ' is-fullscreen' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={sheet?.th || alt || 'วาดทับภาพ'}
        tabIndex={-1}
        data-vmx-modal="true"
      >
        <div className="vmx-annot-head">
          <h2>{mode === 'sketch' ? 'วาดสรุปหรือแผนภาพ' : sheet?.th || 'วาดทับภาพ'}</h2>
          <button type="button" className="vmx-annot-tool" onClick={fullscreen.toggle} aria-pressed={fullscreen.on}
            aria-label={fullscreen.on ? 'ออกจากเต็มจอ' : 'เต็มจอ'} title={fullscreen.on ? 'ออกจากเต็มจอ' : 'เต็มจอ'}>
            <NavIcon name={fullscreen.on ? 'fullscreen-exit' : 'fullscreen'} size={20} />
          </button>
          <button type="button" className="vmx-annot-tool" onClick={onClose} aria-label="ปิด" title="ปิด">
            <NavIcon name="close" size={20} />
          </button>
        </div>

        {/* Toolbar */}
        <div className="vmx-annot-bar" role="toolbar" aria-label="เครื่องมือวาด">
          {[['pen', 'ปากกา'], ['highlighter', 'ไฮไลต์'], ['eraser', 'ยางลบ']].map(([id, label]) => (
            <button key={id} type="button" className={`vmx-annot-tool${tool === id ? ' is-active' : ''}`}
              onClick={() => setTool(id)} aria-pressed={tool === id} aria-label={label} title={label}>
              <NavIcon name={id} size={20} />
            </button>
          ))}
          <span className="vmx-annot-sep" aria-hidden="true" />
          <button type="button" className="vmx-annot-tool" onClick={undo} disabled={!done.length} aria-label="ย้อนเส้นล่าสุด" title="ย้อนเส้นล่าสุด">
            <NavIcon name="undo" size={20} />
          </button>
          <button type="button" className="vmx-annot-tool" onClick={redo} disabled={!undone.length} aria-label="วาดเส้นที่ย้อนกลับมา" title="วาดเส้นที่ย้อนกลับมา">
            <NavIcon name="redo" size={20} />
          </button>
          <button type="button" className="vmx-annot-tool has-word" onClick={clearAll} title="ล้าง"><NavIcon name="trash" size={20} /><span>ล้าง</span></button>
          <button type="button" className="vmx-annot-tool has-word" onClick={downloadPNG} title="บันทึกเป็นรูป"><NavIcon name="save" size={20} /><span>บันทึกเป็นรูป</span></button>
          <span className="vmx-annot-row" aria-hidden="true" />
          {PEN_COLORS.map((c) => (
            <button key={c.id} type="button" className="vmx-annot-ink" onClick={() => { setColor(c.id); setTool('pen'); }}
              title={c.name} aria-label={`สี ${c.name}`} aria-pressed={tool === 'pen' && color === c.id} style={{ '--ink': c.rgb }} />
          ))}
          <label className="vmx-annot-size">
            <input type="range" min="1" max="10" value={size} onChange={(e) => setSize(parseInt(e.target.value, 10))} aria-label="ขนาดปากกา" />
          </label>
          <button type="button" className="vmx-annot-tool has-word" onClick={() => setPalmReject((v) => !v)} aria-pressed={palmReject}
            title={palmReject ? 'รับเฉพาะปากกา นิ้วใช้เลื่อนภาพ' : 'รับทั้งนิ้วและปากกา'}>
            <NavIcon name="hand-off" size={20} /><span>รับเฉพาะปากกา</span>
          </button>
        </div>

        {/* The picture and, over it, what is drawn: a picture stands where `stand` puts it, the blank pad fills its stage. */}
        <div ref={wrapRef} className={`vmx-annot-stage${blank ? ' is-paper' : ''}${sheet ? ' is-sheet' : ''}`}>
          {!blank && !imgReady && (lost ? (
            <p className="vmx-annot-wait" role="status">
              <span>ภาพนี้ยังไม่มา</span>
              <button type="button" className="vmx-btn vmx-btn-ghost" onClick={() => { setLost(false); setAsked((n) => n + 1); }}>ลองใหม่</button>
            </p>
          ) : <p className="vmx-annot-wait" role="status">กำลังโหลดภาพ…</p>)}
          <div ref={layerRef} className="vmx-annot-layer" hidden={!blank && !imgReady}>
            <canvas ref={baseRef} style={paper || undefined} />
            {/* The picture as a picture: made small, a canvas loses its fine lines. The canvas under it is what is saved. */}
            {imgReady && !blank && <img src={effectiveSrc} crossOrigin="anonymous" alt="" draggable="false" />}
            <canvas
              ref={drawRef}
              style={paper || undefined}
              onPointerDown={engine.onPointerDown}
              onPointerMove={engine.onPointerMove}
              onPointerUp={engine.onPointerUp}
              onPointerCancel={engine.onPointerUp}
              onPointerLeave={engine.onPointerUp}
            />
          </div>
          {palmFlash && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: Math.max(8, palmFlash.x - 110),
                top: Math.max(8, palmFlash.y - 36),
                background: 'rgba(20, 20, 20, 0.92)',
                color: '#fff',
                fontSize: 14,
                padding: '6px 10px',
                borderRadius: 6,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
              }}
            >
              ไม่นับนิ้วและฝ่ามือ เขียนด้วยปากกา
            </div>
          )}
          {near && (
            <button type="button" className="vmx-annot-whole" onClick={() => stand(fitView(roomOf(), baseRef.current))} aria-label="ดูทั้งภาพ" title="ดูทั้งภาพ">
              <NavIcon name="fullscreen-exit" size={22} />
            </button>
          )}
        </div>
        {sheet?.by && (
          <p className="vmx-annot-from">
            <a href={sheet.names} target="_blank" rel="noopener">{sheet.names.startsWith('/app/atlas') ? 'ดูชื่อใน Atlas' : 'ดูชื่อในคลังภาพ'} <NavIcon name="external" size={16} /></a>
            <span lang="en">{sheet.by}, {sheet.licence}</span>
          </p>
        )}

      </div>
    </div>
    </OverPage>
  );
}
