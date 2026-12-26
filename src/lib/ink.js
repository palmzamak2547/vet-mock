// ============================================================
// ink — how a stroke becomes pixels
// ============================================================
//
// Lifted out of PdfAnnotateView when the reader became a scrolling column of
// pages: every page draws its own ink, the export draws it again at print
// resolution, and a second implementation of any of this would eventually
// disagree with the first. These functions are pure — a context, a stroke,
// the canvas size, and a scale.
//
// Strokes carry points in normalised [0..1] space so the same stroke redraws
// correctly at any zoom, on any canvas, and in the exported file.

import { drawTextNote } from './textnote.js';

/** Sets up the context for one instrument. */
export function applyBrush(ctx, stroke) {
  ctx.lineJoin = 'round';
  if (stroke.mode === 'eraser') {
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,1)';
  } else if (stroke.mode === 'highlighter') {
    // Flat cap and a squat, translucent line: the point of a highlighter is
    // that the words underneath stay readable.
    ctx.lineCap = 'butt';
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.38;
    ctx.strokeStyle = stroke.color;
  } else {
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = stroke.color;
  }
}

export function resetBrush(ctx) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

/**
 * Width for one point. A pen that reports real pressure (Apple Pencil, S Pen)
 * gets a line that thickens as it is pressed; a mouse reports a constant 0.5
 * and would only get noise from this, so it keeps an even line. Tilt adds up
 * to half again on top, the way a pencil laid over covers more paper.
 */
export function widthAt(stroke, pt, scale) {
  const base = stroke.mode === 'eraser' ? stroke.size * 4
    : stroke.mode === 'highlighter' ? stroke.size * 4.5
      : stroke.size;
  if (!stroke.pressure || pt.length < 3) return base * scale;
  const tilt = pt.length > 3 ? (pt[3] || 0) : 0;
  return base * scale * (0.45 + pt[2] * 1.1) * (1 + tilt * 0.5);
}

/** A turn this sharp is a corner the hand meant, or one of a shape that snapped true: it stays a corner. */
const CORNER = Math.cos((80 * Math.PI) / 180);

// The way past sample i: from halfway to it, bent toward it, to halfway to the next one. The first and the last
// half step are straight, which is all that is known of them.
function wayPast(ctx, pts, i, w, h) {
  const x = pts[i][0] * w; const y = pts[i][1] * h;
  if (i === pts.length - 1) { ctx.lineTo(x, y); return; }
  const nx = pts[i + 1][0] * w; const ny = pts[i + 1][1] * h;
  const mx = (x + nx) / 2; const my = (y + ny) / 2;
  if (i === 0) { ctx.lineTo(mx, my); return; }
  const ax = x - pts[i - 1][0] * w; const ay = y - pts[i - 1][1] * h;
  const bx = nx - x; const by = ny - y;
  if (ax * bx + ay * by < CORNER * Math.hypot(ax, ay) * Math.hypot(bx, by)) { ctx.lineTo(x, y); ctx.lineTo(mx, my); return; }
  ctx.quadraticCurveTo(x, y, mx, my);
}

/**
 * One path, one stroke(): the only way a translucent instrument keeps an even
 * tone across its own overlaps. Stroking a highlighter segment by segment
 * multiplies each overlap into the last and reaches full opacity in about ten
 * segments, which is a marker that blacks out the words underneath.
 */
export function strokeAsOnePath(ctx, pts, canvasW, canvasH, width) {
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * canvasW, pts[0][1] * canvasH);
  if (pts.length === 1) ctx.lineTo(pts[0][0] * canvasW + 0.01, pts[0][1] * canvasH);
  else for (let i = 0; i < pts.length; i++) wayPast(ctx, pts, i, canvasW, canvasH);
  ctx.stroke();
}

/** Lays piece i of a line, the way past its sample i, at that sample's width. The brush is on already. */
export function drawPiece(ctx, stroke, i, canvasW, canvasH, scale) {
  const pts = stroke.points;
  const x = pts[i][0] * canvasW; const y = pts[i][1] * canvasH;
  ctx.lineWidth = widthAt(stroke, pts[i], scale);
  ctx.beginPath();
  if (i === 0) ctx.moveTo(x, y);
  else ctx.moveTo((pts[i - 1][0] * canvasW + x) / 2, (pts[i - 1][1] * canvasH + y) / 2);
  // A tap is a dot, not nothing.
  if (pts.length === 1) ctx.lineTo(x + 0.01, y);
  else wayPast(ctx, pts, i, canvasW, canvasH);
  ctx.stroke();
}

/**
 * Draws a whole stroke. Each piece is stroked on its own so the width can follow the pressure along the line;
 * lib/ink/live-pen.js lays the same pieces one by one while the line is being written.
 */
export function drawStroke(ctx, stroke, canvasW, canvasH, scale = 1) {
  const pts = stroke?.points;
  if (!pts || pts.length === 0) return;
  // A tape is drawn by the reader's tape layer, never into the ink (and so
  // never into an exported PDF either): see lib/tape.js.
  if (stroke.mode === 'tape') return;
  // Typed text is painted here too, so the export carries it for free.
  if (stroke.mode === 'text') { drawTextNote(ctx, stroke, canvasW, canvasH); return; }
  applyBrush(ctx, stroke);
  if (stroke.mode === 'highlighter') strokeAsOnePath(ctx, pts, canvasW, canvasH, widthAt(stroke, pts[0], scale));
  else for (let i = 0; i < pts.length; i++) drawPiece(ctx, stroke, i, canvasW, canvasH, scale);
  resetBrush(ctx);
}

/**
 * The one way to a drawing surface that lies over a page.
 *
 * Never with `desynchronized`: that hint hands the canvas to the screen past
 * the page's own compositing, and a see-through canvas may use it only with
 * nothing above it. Ours has the page number, tapes and the lasso above it and
 * the slide below it, and on a real screen the slide went black under the pen.
 */
export const inkContext = (canvas) => canvas?.getContext?.('2d') || null;

// What each canvas holds now: the ink's scale on it, and the list of strokes it shows.
const inkScales = new WeakMap();
const shown = new WeakMap();
const paints = new WeakMap(); // how many times it was laid from nothing

/** A canvas was given its size: `scale` is its device pixels per point of the page. It is empty now. */
export function setInkScale(canvas, scale) { inkScales.set(canvas, scale); shown.delete(canvas); laidAnew(canvas); }
/** Device pixels per point on this canvas, or `otherwise` for one that was never measured. */
export const inkScaleOf = (canvas, otherwise) => inkScales.get(canvas) ?? otherwise;
/** The canvas already shows exactly this list: a stroke just lifted was drawn as it was made. */
export function markInk(canvas, strokes) { if (canvas) shown.set(canvas, strokes); }
export const inkShows = (canvas, strokes) => !!strokes && shown.get(canvas) === strokes;

function laidAnew(canvas) { paints.set(canvas, paintsOf(canvas) + 1); }
/** Changes each time the canvas is emptied: a line being written on it has to be laid again. */
export const paintsOf = (canvas) => paints.get(canvas) || 0;

/** Clears and repaints a whole overlay. */
export function redrawInk(canvas, strokes, scale) {
  if (!canvas) return;
  const ctx = inkContext(canvas);
  if (!ctx) return;
  markInk(canvas, strokes);
  laidAnew(canvas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const stroke of strokes || []) drawStroke(ctx, stroke, canvas.width, canvas.height, scale);
}

/**
 * Repaints an overlay under a highlighter that is still moving. A translucent
 * stroke cannot be extended in place (see strokeAsOnePath), so every movement
 * lays the whole live stroke again over the settled ink. That settled ink used
 * to be re-stroked from its points on every movement too, and a page carrying
 * a thousand pen strokes cost 59,000 path calls per movement: the highlighter
 * trailed the pen. It is painted once per swipe instead, copied 1:1 into
 * `keep` (the caller's holder for this swipe), and each later movement starts
 * from the copy, only as far as the swipe reaches. The copy is taken again
 * whenever it no longer describes the overlay: another size or scale (a zoom,
 * a DPR change), or another settled list (a merge from another device, an undo).
 */
export function paintLiveHighlighter(canvas, settled, stroke, scale, keep) {
  const ctx = inkContext(canvas);
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  // drawImage throws on an empty canvas, and nothing on one is visible.
  if (!w || !h) return;
  const copy = keep?.copy;
  if (copy && keep.settled === settled && keep.scale === scale && copy.width === w && copy.height === h) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    resetBrush(ctx);
    const box = reachOf(stroke, w, h, scale);
    if (box) { ctx.clearRect(...box); ctx.drawImage(copy, ...box, ...box); }
  } else {
    // The first movement of a swipe mostly finds the settled ink as it should be.
    if (!inkShows(canvas, settled)) redrawInk(canvas, settled, scale);
    // A page with no ink yet repaints with one clearRect; a copy of it would
    // only cost an overlay-sized canvas.
    if (keep && settled?.length) keepCopy(canvas, settled, scale, keep);
  }
  applyBrush(ctx, stroke);
  strokeAsOnePath(ctx, stroke.points, w, h, widthAt(stroke, stroke.points[0], scale));
  resetBrush(ctx);
  markInk(canvas, null);
  if (keep) keep.laid = { canvas, stroke, points: stroke.points.length, paints: paintsOf(canvas) };
}

/** The overlay already shows this finished swipe, whole: the last movement laid all of it as one path. */
export function swipeIsLaid(canvas, stroke, keep) {
  const at = keep?.laid;
  return !!at && at.canvas === canvas && at.stroke === stroke && at.points === stroke.points.length && at.paints === paintsOf(canvas);
}

// The part of the canvas a stroke touches, in whole pixels.
function reachOf(stroke, w, h, scale) {
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const [x, y] of stroke.points) {
    x0 = Math.min(x0, x * w); x1 = Math.max(x1, x * w); y0 = Math.min(y0, y * h); y1 = Math.max(y1, y * h);
  }
  const room = widthAt(stroke, stroke.points[0], scale) + 2; // a joint may stand out past half the width
  x0 = Math.max(0, Math.floor(x0 - room)); y0 = Math.max(0, Math.floor(y0 - room));
  x1 = Math.min(w, Math.ceil(x1 + room)); y1 = Math.min(h, Math.ceil(y1 + room));
  return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null;
}

function keepCopy(canvas, settled, scale, keep) {
  const copy = keep.copy || canvas.ownerDocument?.createElement?.('canvas');
  const cctx = copy?.getContext?.('2d');
  // No way to hold a copy: every movement repaints in full, as it always did.
  if (!cctx) { keep.copy = null; return; }
  // Setting the size clears the copy, even when the size is unchanged.
  copy.width = canvas.width;
  copy.height = canvas.height;
  cctx.drawImage(canvas, 0, 0);
  keep.copy = copy;
  keep.settled = settled;
  keep.scale = scale;
}

/**
 * Lets go of a swipe's copy. An overlay-sized canvas runs to about 15 MB at
 * 2x, and iOS Safari counts canvas memory against a tab until the canvas is
 * emptied, not when the last reference to it goes.
 */
export function releaseHighlighterCopy(keep) {
  if (!keep) return;
  if (keep.copy) { keep.copy.width = 0; keep.copy.height = 0; }
  keep.copy = null;
  keep.settled = null;
}

/** The device pixel ratio this reader draws at, capped so a 3x phone does not
 *  triple every bitmap it holds. */
export const inkDpr = () => Math.min(typeof window === 'undefined' ? 1 : (window.devicePixelRatio || 1), 2);
