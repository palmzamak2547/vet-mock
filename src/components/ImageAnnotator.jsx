// ============================================================
// ImageAnnotator — light canvas markup overlay
// ============================================================
//
// Lets users mark up Q images while reviewing — point at a lesion,
// highlight a structure, scribble a thought. Pure canvas, no library.
//
// Tools: pen (3 colors), highlighter, eraser, undo, clear, save PNG.
// Pointer events so pen + finger + mouse all work; pinch-zoom is
// disabled inside the canvas only (touch-action: none) so a stroke
// doesn't accidentally pan the page.
//
// Data is intentionally NOT persisted — these are study aids, not
// notes. Wiping on close keeps localStorage clean and avoids stale
// drawings across exam reattempts. User can save PNG locally if
// they want a permanent copy.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { alertDialog } from '../lib/dialog.js';
import { thaiError } from '../lib/errors.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { useFullscreen } from '../hooks/useFullscreen.js';
import NavIcon from './NavIcon.jsx';
import { createInkEngine } from '../lib/ink/engine.js';
import '../styles-annotator.css';
import { OverPage } from './OverPage.jsx';

const PEN_COLORS = [
  { id: 'red',    rgb: '#c0392b', name: 'แดง' },
  { id: 'green',  rgb: '#27ae60', name: 'เขียว' },
  { id: 'blue',   rgb: '#2980b9', name: 'น้ำเงิน' },
  { id: 'gold',   rgb: '#b88940', name: 'ทอง' },
];
const HIGHLIGHTER = '#f1c40f';

export default function ImageAnnotator({ src, alt, onClose, mode = 'annotate', templateUrl = null }) {
  // mode='annotate' → image background (from src prop, e.g. Q image).
  // mode='sketch'   → blank white pad.
  // mode='template' → SVG template (from templateUrl) drawn as canvas
  //                   background; same code path as 'annotate' but the
  //                   source is a same-origin /templates/*.svg file.
  const effectiveSrc = mode === 'template' ? templateUrl : src;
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
  const [done, setDone] = useState([]);
  const [undone, setUndone] = useState([]);
  const [imgReady, setImgReady] = useState(false);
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
    const img = new Image();
    img.crossOrigin = 'anonymous'; // best effort — works for same-origin/Supabase
    img.onload = () => {
      // SVG templates declare 800×1000 in their viewBox; rasterise at
      // that size (or scale down if needed). For uploaded images we
      // clamp to 900 px on the long edge so the modal doesn't blow up.
      const max = mode === 'template' ? 1000 : 900;
      const naturalW = img.naturalWidth || 800;
      const naturalH = img.naturalHeight || 1000;
      const scale = Math.min(1, max / Math.max(naturalW, naturalH));
      const cw = Math.round(naturalW * scale);
      const ch = Math.round(naturalH * scale);
      const base = baseRef.current, draw = drawRef.current;
      if (!base || !draw) return;
      base.width = cw; base.height = ch;
      draw.width = cw; draw.height = ch;
      const bctx = base.getContext('2d');
      // Template SVGs already declare a white background, but paint
      // white first as a safety net (the SVG could be partially
      // transparent if a future template forgets the bg rect).
      if (mode === 'template') {
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(0, 0, cw, ch);
      }
      bctx.drawImage(img, 0, 0, cw, ch);
      setImgReady(true);
    };
    img.onerror = () => setImgReady(true); // still allow drawing on blank canvas
    img.src = effectiveSrc;
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveSrc, mode]);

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

  // Configure the draw context for a stroke's own tool. Called once per
  // segment so highlighter alpha + eraser composite mode are correct.
  function applyToolStyle(ctx, { tool, color, size: nib }, widthMul) {
    const size = nib * scaleRef.current;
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
    const rect = c.getBoundingClientRect();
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
  // on, only the stylus), no pinch, no double tap, one sample per event and
  // no duplicate drop, as this markup always drew.
  engine.setHost({
    penOnly: palmReject,
    pinch: false,
    tool,
    size,
    beforeDown: () => !!drawRef.current,
    onTouchIgnored: flashPalm,
    toStored: (e) => canvasPoint(e),
    samples: (e) => [e],
    near: () => false,
    newId: () => 0,
    colorFor: () => null,
    surface: () => drawRef.current,
    grow: (stroke, added) => {
      const n = stroke.points.length;
      for (let i = Math.max(2, n - added + 1); i <= n; i++) paintTo({ tool, color, size, points: stroke.points }, i);
    },
    commit: ({ points }) => {
      const stroke = { tool, color, size, points };
      paintTail(stroke);
      add(stroke);
    },
  });

  function downloadPNG() {
    const base = baseRef.current, draw = drawRef.current;
    if (!base || !draw) return;
    const out = document.createElement('canvas');
    out.width = base.width; out.height = base.height;
    const ctx = out.getContext('2d');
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
        style={fullscreen.on ? undefined : { maxWidth: 960, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
        role="dialog"
        aria-modal="true"
        aria-label={alt || 'Image annotator'}
        tabIndex={-1}
        data-vmx-modal="true"
      >
        <div className="vmx-annot-head">
          <h2>{mode === 'sketch' ? 'วาดสรุปหรือแผนภาพ' : mode === 'template' ? 'วาดบนแม่แบบ' : 'วาดทับภาพ'}</h2>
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
          {tool === 'pen' && PEN_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setColor(c.id)}
              title={c.name}
              aria-label={`สี ${c.name}`}
              aria-pressed={color === c.id}
              style={{
                width: 44, height: 44, padding: 10, boxSizing: 'border-box', borderRadius: '50%', backgroundClip: 'content-box',
                border: color === c.id ? '2px solid var(--clr-ink)' : '2px solid transparent',
                background: c.rgb, cursor: 'pointer',
              }}
            />
          ))}
          <span className="vmx-annot-sep" aria-hidden="true" />
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, minHeight: 44 }}>
            ขนาด
            <input type="range" min="1" max="10" value={size} onChange={(e) => setSize(parseInt(e.target.value, 10))} aria-label="ขนาดปากกา" style={{ width: 80 }} />
          </label>
          <span className="vmx-annot-sep" aria-hidden="true" />
          <button type="button" className="vmx-annot-tool" onClick={undo} disabled={!done.length} aria-label="ย้อนเส้นล่าสุด" title="ย้อนเส้นล่าสุด">
            <NavIcon name="undo" size={20} />
          </button>
          <button type="button" className="vmx-annot-tool" onClick={redo} disabled={!undone.length} aria-label="วาดเส้นที่ย้อนกลับมา" title="วาดเส้นที่ย้อนกลับมา">
            <NavIcon name="redo" size={20} />
          </button>
          <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={clearAll}>ล้าง</button>
          <button type="button" className="vmx-btn vmx-btn-ghost vmx-btn-sm" onClick={downloadPNG}>บันทึกเป็นรูป</button>
          <span className="vmx-annot-sep" aria-hidden="true" />
          <button
            type="button"
            className={`vmx-chip ${palmReject ? 'active' : ''}`}
            onClick={() => setPalmReject((v) => !v)}
            aria-pressed={palmReject}
            title={palmReject ? 'รับเฉพาะปากกา นิ้วใช้เลื่อนหน้า' : 'รับทั้งนิ้วและปากกา'}
          >
            รับเฉพาะปากกา
          </button>
        </div>

        {/* Canvas stack — base image + draw overlay */}
        <div ref={wrapRef} className={`vmx-annot-stage${blank ? ' is-paper' : ''}`} style={{ flex: blank ? '1 1 560px' : 1, minHeight: 0, overflow: 'auto', background: blank ? 'white' : '#000', borderRadius: fullscreen.on ? 0 : 8, border: fullscreen.on ? 0 : '1px solid var(--clr-border)' }}>
          {!imgReady && <div className="vmx-empty" style={{ color: '#ccc' }}>กำลังโหลดภาพ…</div>}
          <div style={{ position: 'relative', display: blank ? 'block' : 'inline-block', maxWidth: '100%', lineHeight: 0 }}>
            <canvas ref={baseRef} style={{ display: 'block', ...(paper || { maxWidth: '100%', height: 'auto' }), touchAction: palmReject ? 'pan-y' : 'none' }} />
            <canvas
              ref={drawRef}
              onPointerDown={engine.onPointerDown}
              onPointerMove={engine.onPointerMove}
              onPointerUp={engine.onPointerUp}
              onPointerCancel={engine.onPointerUp}
              onPointerLeave={engine.onPointerUp}
              // When palm rejection is on we want finger scrolls to
              // pan the viewport (so users can still scroll a tall
              // image), but the pen still draws because
              // pointer-cancel-on-scroll never fires for stylus.
              style={{ position: 'absolute', top: 0, left: 0, ...(paper || { maxWidth: '100%', height: 'auto' }), touchAction: palmReject ? 'pan-y' : 'none', cursor: tool === 'eraser' ? 'crosshair' : 'crosshair' }}
            />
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
          </div>
        </div>

      </div>
    </div>
    </OverPage>
  );
}
