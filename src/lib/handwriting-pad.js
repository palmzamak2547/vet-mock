// ============================================================
// handwriting-pad.js — the pure parts of the handwriting pad
// ============================================================
// HandwritingInput.jsx draws; these decide what gets drawn and how the
// drawing leaves the device. Kept apart so they can be tested without a
// canvas: which pointers count once an Apple Pencil is in play, how wide a
// stroke is at a given pressure, where the ink is, and how large the model
// should see it — Thai tone marks and short vowels are the first thing a
// small image loses, and they change the word.
// ============================================================

/** The pad's palm rule is the ink engine's: once a pen has touched the pad,
 *  fingers are ignored until the pad is cleared. */
export { createPointerPolicy } from './ink/hand.js';

/** Stroke width in CSS px. A pen varies with pressure (light 1.6, firm 4.2);
 *  a finger or a mouse, which report no real pressure, draws a steady 3. */
export function strokeWidth(pointerType, pressure) {
  if (pointerType !== 'pen' || !(pressure > 0)) return 3;
  return 1.6 + Math.min(1, pressure) * 2.6;
}

/** Pad height in CSS px: room for two or three lines of Thai on a phone,
 *  more on a tablet where the pen is. */
export function padHeight(viewportWidth) {
  return viewportWidth >= 768 ? 380 : 300;
}

/** The paper's ruled lines, in paper px. */
export const LINE_GAP = 84;

/** How tall the paper is, in paper px: what the student sees of it, and always a line and a half free under the
 *  lowest ink. So it grows as it is written on, and what was written on a larger screen is never cut off. */
export function paperHeight(strokes, visible) {
  let low = 0;
  for (const pts of strokes) for (const p of pts) if (p[1] > low) low = p[1];
  return Math.max(visible, low ? low + LINE_GAP * 1.5 : 0);
}

/** Canvas pixels per CSS pixel: the screen's own, less on a paper so long that a phone would refuse the canvas. */
export function paperRatio(width, height, screen = 1, most = 12_000_000) {
  return Math.min(3, screen, Math.sqrt(most / Math.max(1, width * height)));
}

/** Draws the piece of a line that its n-th point adds: a curve to the middle of the last two points, bent by the
 *  one between. Straight pieces left a corner at every sample, and a finger gives only 60 a second. `least` keeps ink
 *  from a large screen readable on small paper. */
export function drawPiece(ctx, pts, n, least = 0) {
  const b = pts[n - 1];
  const a = pts[n - 2];
  if (!a) return;
  const from = n > 2 ? pts[n - 3] : null;
  ctx.beginPath();
  ctx.lineWidth = Math.max(least, (a[2] + b[2]) / 2);
  if (from) ctx.moveTo((from[0] + a[0]) / 2, (from[1] + a[1]) / 2); else ctx.moveTo(a[0], a[1]);
  if (from) ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  else ctx.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  ctx.stroke();
}

/** The end of a line, from the middle of its last two points to the last. A tap is a dot. */
export function drawEnd(ctx, pts, least = 0) {
  const b = pts[pts.length - 1];
  const a = pts[pts.length - 2] || b;
  ctx.beginPath();
  ctx.lineWidth = Math.max(least, b[2]);
  ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  ctx.lineTo(b[0] + 0.1, b[1] + 0.1);
  ctx.stroke();
}

/** The box around every stroke point (each point is [x, y, width]), grown by
 *  `margin` and clamped to the paper. Null when nothing was drawn. */
export function inkBounds(strokes, { margin = 24, width = Infinity, height = Infinity } = {}) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const pts of strokes) {
    for (const [x, y, w = 3] of pts) {
      const r = w / 2;
      if (x - r < minX) minX = x - r;
      if (y - r < minY) minY = y - r;
      if (x + r > maxX) maxX = x + r;
      if (y + r > maxY) maxY = y + r;
    }
  }
  if (!(minX <= maxX)) return null;
  const x0 = Math.max(0, Math.floor(minX - margin));
  const y0 = Math.max(0, Math.floor(minY - margin));
  const x1 = Math.min(width, Math.ceil(maxX + margin));
  const y1 = Math.min(height, Math.ceil(maxY + margin));
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

/** Scale that fits a w x h image to what the model reads at full detail:
 *  at most `long` px on the long side and `pixels` in all (Anthropic resizes
 *  anything larger, so pixels past that are lost, not read). The pad's ink
 *  is enlarged up to `max`; a photo is only ever shrunk (max 1, min 0). */
export function fitScale(w, h, { long = 1568, pixels = 1_150_000, min = 1, max = 4 } = {}) {
  const W = Math.max(1, w), H = Math.max(1, h);
  let s = Math.min(max, long / Math.max(W, H));
  if (W * H * s * s > pixels) s = Math.sqrt(pixels / (W * H));
  return Math.max(min, s);
}
