// ============================================================
// live-pen: a line that is still being written
// ============================================================
//
// A line bends between two samples toward the next one (lib/ink.js), so its last half step is not known until the
// hand has gone on. That end lies on a small canvas of its own over the page, with the browser's guess of where the
// nib will be by the time the picture reaches the glass; the page's own ink takes each piece once, when it is
// final. So a finished line is, pixel for pixel, the one that is drawn again from its points.
//
// The small canvas is moved, never read back from the page's: on an iPad that read may copy the whole page.
//
// ============================================================

import { applyBrush, drawPiece, inkContext, paintsOf, resetBrush, widthAt } from '../ink.js';

const SIDE = 256; // device pixels; a line's end that needs more waits for its next sample
const MARGIN = 6;
/** With no word from the hand for this long, a guess is a mistake: it is taken back. */
const STILL = 34;
const AHEAD_MAX = 48; // device pixels a guess may run past the nib

export function createLivePen({ later = (fn, ms) => setTimeout(fn, ms), never = (id) => clearTimeout(id) } = {}) {
  let end = null; // the small canvas
  let line = null; // { stroke, canvas, paints, pieces, unit }
  let timer = 0;

  function clearEnd() {
    never(timer);
    if (end && end.style.display !== 'none') end.style.display = 'none';
  }

  function start(canvas, stroke) {
    line = { stroke, canvas, paints: paintsOf(canvas), pieces: 0, unit: (canvas.clientWidth || canvas.width) / canvas.width };
  }

  // The last half step, a guess past it, or the dot of a line that has just begun.
  function showEnd(canvas, stroke, scale, ahead) {
    // An eraser takes ink away, which nothing lying over the ink can do.
    if (stroke.mode === 'eraser' || !canvas.parentNode?.appendChild) return;
    const pts = stroke.points;
    const w = canvas.width; const h = canvas.height;
    const n = pts.length;
    const last = [pts[n - 1][0] * w, pts[n - 1][1] * h];
    const from = n > 1 ? [(pts[n - 2][0] * w + last[0]) / 2, (pts[n - 2][1] * h + last[1]) / 2] : last;
    const way = [from, last];
    for (const p of ahead) {
      const q = [p[0] * w, p[1] * h];
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) > AHEAD_MAX) break;
      way.push(q);
    }
    const width = widthAt(stroke, pts[n - 1], scale);
    const xs = way.map((p) => p[0]); const ys = way.map((p) => p[1]);
    const room = width / 2 + MARGIN;
    const x = Math.floor(Math.min(...xs) - room); const y = Math.floor(Math.min(...ys) - room);
    if (Math.max(...xs) + room - x > SIDE || Math.max(...ys) + room - y > SIDE) { clearEnd(); return; }
    if (!end) {
      end = canvas.ownerDocument.createElement('canvas');
      end.className = 'vmx-pdf-line-end';
      end.width = SIDE; end.height = SIDE;
      end.setAttribute('aria-hidden', 'true');
    }
    if (end.parentNode !== canvas.parentNode) canvas.parentNode.appendChild(end);
    const ctx = end.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, SIDE, SIDE);
    ctx.translate(-x, -y);
    applyBrush(ctx, stroke);
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...way[0]);
    for (let i = 1; i < way.length; i++) ctx.lineTo(...way[i]);
    if (n === 1 && way.length === 2) ctx.lineTo(last[0] + 0.01, last[1]);
    ctx.stroke();
    const { unit } = line;
    end.style.width = `${SIDE * unit}px`; end.style.height = `${SIDE * unit}px`;
    end.style.transform = `translate(${x * unit}px, ${y * unit}px)`;
    end.style.display = '';
  }

  return {
    /** The line has new samples. `ahead`: where the browser thinks the nib goes next, in the same space. */
    grow(canvas, stroke, scale, ahead = []) {
      const ctx = inkContext(canvas);
      if (!ctx) return;
      // Another line, or the page's ink was laid again under this one: it is drawn from its first point.
      if (line?.stroke !== stroke || line.canvas !== canvas || line.paints !== paintsOf(canvas)) start(canvas, stroke);
      applyBrush(ctx, stroke);
      for (; line.pieces < stroke.points.length - 1; line.pieces += 1) drawPiece(ctx, stroke, line.pieces, canvas.width, canvas.height, scale);
      resetBrush(ctx);
      never(timer);
      showEnd(canvas, stroke, scale, ahead);
      if (ahead.length) timer = later(() => { if (line?.stroke === stroke) showEnd(canvas, stroke, scale, []); }, STILL);
    },
    /** The hand lifted: the page takes the end too. True when the page now shows the whole line. */
    finish(canvas, stroke, scale) {
      const ctx = inkContext(canvas);
      if (!ctx || !canvas.width) { this.drop(); return false; }
      this.grow(canvas, stroke, scale);
      applyBrush(ctx, stroke);
      drawPiece(ctx, stroke, stroke.points.length - 1, canvas.width, canvas.height, scale);
      resetBrush(ctx);
      this.drop();
      return true;
    },
    /** Nothing is being written any more. What the page took of an unfinished line is for the caller to repaint. */
    drop() { clearEnd(); line = null; },
    /** The document closed. */
    free() {
      this.drop();
      if (end) { end.width = 0; end.height = 0; end.remove?.(); }
      end = null;
    },
  };
}
