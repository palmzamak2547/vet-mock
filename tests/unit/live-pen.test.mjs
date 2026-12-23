// A line written with a pen is the line that is drawn again from its points, and it bends the way the hand did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawStroke, redrawInk, setInkScale } from '../../src/lib/ink.js';
import { createLivePen } from '../../src/lib/ink/live-pen.js';
import { fitShape } from '../../src/lib/shape-fit.js';

const lib = await import('@napi-rs/canvas').catch(() => null);
const W = 600; const H = 450;

// A page's ink canvas in a page: the pen puts its small canvas beside it.
function page() {
  const sheet = { kids: [], appendChild(el) { el.parentNode = this; this.kids.push(el); } };
  const c = lib.createCanvas(W, H);
  c.parentNode = sheet;
  c.ownerDocument = { createElement: () => Object.assign(lib.createCanvas(1, 1), { style: {}, setAttribute() {} }) };
  setInkScale(c, 2);
  return c;
}
const pixels = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
function differing(a, b) {
  const x = pixels(a); const y = pixels(b);
  let n = 0;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) n += 1;
  return n;
}
const loops = (n) => Array.from({ length: n }, (_, i) => {
  const t = (i / (n - 1)) * 18;
  return [0.1 + t * 0.04 + 0.05 * Math.sin(t), 0.5 + 0.15 * Math.cos(t), 0.3 + (i % 7) / 10, (i % 5) / 10];
});
const strokes = [
  { name: 'a pen with pressure', mode: 'pen', color: 'rgb(20,40,160)', size: 3, pressure: true, points: loops(60) },
  { name: 'a finger', mode: 'pen', color: 'rgb(200,30,30)', size: 3, points: loops(40).map((p) => p.slice(0, 2)) },
  { name: 'the eraser', mode: 'eraser', color: '#000', size: 3, points: loops(40).map((p) => p.slice(0, 2)) },
];

for (const { name, ...stroke } of strokes) {
  test(`${name}: written sample by sample it is, pixel for pixel, the line drawn again`, { skip: !lib }, () => {
    const under = { mode: 'pen', color: 'rgb(0,120,0)', size: W, points: [[0.05, 0.5], [0.95, 0.5]] };
    const live = page(); const again = page();
    drawStroke(live.getContext('2d'), under, W, H, 2);
    redrawInk(again, [under, stroke], 2);
    const pen = createLivePen();
    const inHand = { ...stroke, points: [stroke.points[0]] };
    pen.grow(live, inHand, 2);
    for (let i = 1; i < stroke.points.length; i++) {
      inHand.points.push(stroke.points[i]);
      if (i % 3 !== 1) pen.grow(live, inHand, 2, [[stroke.points[i][0] + 0.03, stroke.points[i][1]]]); // two samples now and then
    }
    assert.ok(differing(live, again) > 0, 'the end of a line is not on the page before the hand lifts');
    assert.equal(pen.finish(live, inHand, 2), true);
    assert.equal(differing(live, again), 0);
    pen.free();
  });
}

test('the end of the line and a guess past it lie on the small canvas, never in the ink', { skip: !lib }, () => {
  const c = page();
  let still = null;
  const pen = createLivePen({ later: (fn) => { still = fn; return 1; }, never: () => { still = null; } });
  const stroke = { mode: 'pen', color: '#000', size: 3, points: [[0.2, 0.5], [0.3, 0.5]] };
  pen.grow(c, stroke, 2, [[0.36, 0.5]]);
  const at = (x) => pixels(c)[(Math.round(H / 2) * W + Math.round(x * W)) * 4 + 3];
  assert.equal(at(0.22), 255);
  assert.equal(at(0.28), 0, 'the last half step was laid before it was known');
  const end = c.parentNode.kids[0];
  const right = () => { const d = pixels(end); let far = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) far = Math.max(far, ((i - 3) / 4) % end.width); return far; };
  const guessed = right();
  still(); // the hand stopped: the guess is taken back
  assert.ok(guessed - right() > 25, 'a guess stays on the glass when the hand stops');
  pen.finish(c, stroke, 2);
  assert.equal(at(0.28), 255);
  assert.equal(at(0.34), 0, 'a guess was written down');
  assert.equal(end.style.display, 'none');
});

test('ink laid again under a line (a zoom, a merge) takes the line along', { skip: !lib }, () => {
  const c = page(); const again = page();
  const pen = createLivePen();
  const stroke = { mode: 'pen', color: '#a00', size: 3, points: loops(30).map((p) => p.slice(0, 2)) };
  const inHand = { ...stroke, points: stroke.points.slice(0, 12) };
  pen.grow(c, inHand, 2);
  redrawInk(c, [], 2);
  inHand.points.push(...stroke.points.slice(12));
  pen.grow(c, inHand, 2);
  pen.finish(c, inHand, 2);
  redrawInk(again, [stroke], 2);
  assert.equal(differing(c, again), 0);
});

// ── the shape of a line ──────────────────────────────────────────────
function way(points) {
  const calls = [];
  const ctx = new Proxy({}, { get: (_, k) => (...a) => calls.push([k, ...a]), set: () => true });
  drawStroke(ctx, { mode: 'pen', color: '#000', size: 2, points }, 100, 100, 1);
  return calls;
}

test('a line bends through its samples instead of breaking at them', () => {
  const circle = Array.from({ length: 13 }, (_, i) => [0.5 + 0.3 * Math.cos(i / 2), 0.5 + 0.3 * Math.sin(i / 2)]);
  const bends = way(circle).filter(([k, cx, cy, x, y]) => k === 'quadraticCurveTo' && Math.hypot(cx - x, cy - y) > 1);
  assert.equal(bends.length, circle.length - 2);
  // Each bend starts where the one before it ended, in the direction it had there.
  for (const [i, [, cx, cy]] of bends.entries()) {
    assert.ok(Math.hypot(cx - circle[i + 1][0] * 100, cy - circle[i + 1][1] * 100) < 1e-9);
  }
});

test('a rectangle that snapped true keeps its four corners', () => {
  const rough = [];
  for (const [ax, ay, bx, by] of [[0.2, 0.2, 0.7, 0.2], [0.7, 0.2, 0.7, 0.6], [0.7, 0.6, 0.2, 0.6], [0.2, 0.6, 0.2, 0.2]]) {
    for (let i = 0; i < 12; i++) rough.push([ax + ((bx - ax) * i) / 12, ay + ((by - ay) * i) / 12 + (i % 2) * 0.004]);
  }
  const shape = fitShape(rough, 1);
  assert.equal(shape.kind, 'rect');
  const calls = way(shape.points);
  assert.equal(calls.filter(([k]) => k === 'quadraticCurveTo').length, 0);
  for (const [x, y] of shape.points) {
    assert.ok(calls.some(([k, a, b]) => (k === 'lineTo' || k === 'moveTo') && Math.hypot(a - x * 100, b - y * 100) < 1e-9), `no line reaches the corner ${x}, ${y}`);
  }
});
