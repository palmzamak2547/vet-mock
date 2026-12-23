// The hand on the pages of a document (src/lib/reader/): what a pinch, a
// two-finger pan, a wheel and a button do to the zoom and the scroll, without
// a browser. The frame below is a model of the column's layout: rows, gaps and
// the edge all grow with the zoom, whole pixels as in the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage, give, landZoom, landing, ZOOM_MAX, ZOOM_MIN } from '../../src/lib/reader/stage.js';

function column({ pages = 20, w = 366, h = 206, frame = { w: 390, h: 420 }, zoom = 1, still = true } = {}) {
  const at = { zoom, left: 0, top: 0, set: [], busy: [], now: 0, timers: [], frames: [] };
  const edge = () => 12 * at.zoom;
  const rowH = () => Math.floor(h * at.zoom);
  const rowW = () => Math.floor(w * at.zoom);
  const inner = () => rowW() + 2 * edge();
  const width = () => Math.max(frame.w, inner());
  const height = () => 2 * edge() + pages * (rowH() + 14 * at.zoom);
  const rows = Array.from({ length: pages }, (_, i) => ({
    get offsetWidth() { return rowW(); },
    get offsetHeight() { return rowH(); },
    get offsetLeft() { return Math.round((width() - rowW()) / 2); },
    get offsetTop() { return Math.round(edge() + i * (rowH() + 14 * at.zoom)); },
  }));
  const clamp = (v, hi) => Math.max(0, Math.min(v, Math.max(0, hi)));
  const frameEl = {
    clientWidth: frame.w, clientHeight: frame.h, style: {},
    getBoundingClientRect: () => ({ left: 0, top: 100 }),
    get scrollLeft() { return at.left; }, set scrollLeft(v) { at.left = clamp(v, width() - frame.w); },
    get scrollTop() { return at.top; }, set scrollTop(v) { at.top = clamp(v, height() - frame.h); },
  };
  const stageEl = { style: {}, querySelectorAll: () => rows, get offsetHeight() { return height(); } };
  const env = {
    performance: { now: () => at.now },
    getComputedStyle: () => ({ paddingLeft: `${edge()}px` }),
    requestAnimationFrame: (fn) => { at.frames.push(fn); return at.frames.length; },
    cancelAnimationFrame: (id) => { at.frames[id - 1] = null; },
    setTimeout: (fn, ms) => { at.timers.push({ fn, due: at.now + ms }); return at.timers.length; },
    clearTimeout: (id) => { if (at.timers[id - 1]) at.timers[id - 1].fn = null; },
  };
  const tick = (ms = 16) => {
    at.now += ms;
    for (const t of at.timers) if (t.fn && t.due <= at.now) { const fn = t.fn; t.fn = null; fn(); }
    const due = at.frames.map((f, i) => { at.frames[i] = null; return f; });
    for (const fn of due) fn?.();
  };
  const stage = createStage({
    frame: () => frameEl,
    stage: () => stageEl,
    zoom: () => at.zoom,
    setZoom: (z) => { at.zoom = z; at.set.push(z); },
    busy: (on) => at.busy.push(on),
    still: () => still,
  }, env);
  /** The page and the fraction of it at a point of the screen, wherever the stage stands now. */
  const under = (x, y) => {
    const m = /translate3d\((.+)px, (.+)px, 0\) scale\((.+)\)/.exec(stageEl.style.transform || '') || [0, 0, 0, 1];
    const [tx, ty, k] = m.slice(1).map(Number);
    const px = (x + at.left - tx) / k;
    const py = (y - 100 + at.top - ty) / k;
    const i = rows.findLastIndex((r) => r.offsetTop <= py);
    return { page: i + 1, fx: (px - rows[i].offsetLeft) / rows[i].offsetWidth, fy: (py - rows[i].offsetTop) / rows[i].offsetHeight };
  };
  return { at, stage, frameEl, stageEl, tick, under };
}
const two = (x, y, d) => [{ x: x - d / 2, y }, { x: x + d / 2, y }];
const near = (a, b, by, what) => {
  assert.equal(a.page, b.page, `${what}: another page is under the fingers`);
  assert.ok(Math.abs(a.fx - b.fx) < by && Math.abs(a.fy - b.fy) < by, `${what}: the point moved from ${b.fx.toFixed(3)}, ${b.fy.toFixed(3)} to ${a.fx.toFixed(3)}, ${a.fy.toFixed(3)}`);
};

test('a pinch follows the fingers at every move, and the zoom is set once, when they let go', () => {
  const c = column();
  c.at.top = 900;
  const start = c.under(200, 300);
  c.stage.down(two(200, 300, 80), 'touch');
  const sizes = new Set();
  for (let d = 84; d <= 200; d += 4) {
    c.stage.move(two(200, 300, d), 'touch');
    c.tick();
    sizes.add(/scale\((.+)\)/.exec(c.stageEl.style.transform || 'scale(1)')[1]);
    near(c.under(200, 300), start, 0.02, `fingers ${d} apart`);
    assert.deepEqual(c.at.set, [], 'the pages were laid out again under the moving fingers');
  }
  assert.ok(sizes.size > 20, `the pages took ${sizes.size} sizes on the way: steps, not a zoom`);
  c.stage.lift(0, 'touch');
  assert.equal(c.at.set.length, 1, 'the zoom is committed once');
  assert.ok(c.at.zoom > 2 && c.at.zoom < 2.6, `zoom ${c.at.zoom}`);
  assert.equal(c.stageEl.style.transform, '', 'the transform stayed after the commit');
  near(c.under(200, 300), start, 0.02, 'after letting go');
  assert.deepEqual(c.at.busy, [true, false], 'pages are not drawn while the hand sizes them');
});

test('two fingers that move together move the page, without a zoom', () => {
  const c = column({ zoom: 2 });
  c.at.left = 100; c.at.top = 1000;
  const start = c.under(200, 300);
  c.stage.down(two(200, 300, 120), 'touch');
  for (let i = 1; i <= 10; i++) c.stage.move(two(200 - i * 5, 300 - i * 12, 120 + (i % 3)), 'touch');
  near(c.under(150, 180), start, 0.01, 'after the move');
  c.stage.lift(0, 'touch');
  assert.deepEqual(c.at.set, []);
});

test('the point under the fingers goes where the fingers go, also while they zoom', () => {
  const c = column({ zoom: 1.5 });
  c.at.left = 100; c.at.top = 1200;
  const start = c.under(150, 260);
  c.stage.down(two(150, 260, 100), 'touch');
  for (let i = 1; i <= 20; i++) { c.stage.move(two(150 + i * 4, 260 + i * 3, 100 + i * 5), 'touch'); c.tick(); }
  near(c.under(230, 320), start, 0.02, 'under the moved fingers');
});

test('a pinch ends inside the limits, and nearly the whole width is the whole width', () => {
  for (const [from, to, zoom] of [[200, 40, ZOOM_MIN], [40, 390, ZOOM_MAX], [100, 108, 1], [100, 117, 1], [100, 140, 1.25]]) {
    const c = column();
    c.at.top = 900;
    c.stage.down(two(200, 300, from), 'touch');
    c.stage.move(two(200, 300, (from + to) / 2), 'touch');
    c.stage.move(two(200, 300, to), 'touch');
    c.stage.lift(0, 'touch');
    assert.equal(Math.round(c.at.zoom * 100) / 100, zoom, `fingers from ${from} to ${to}`);
  }
  assert.equal(landZoom(1.05), 1);
  assert.equal(landZoom(1.07), 1.07);
  assert.ok(give(6) > 5 && give(6) < 5.3, 'past the end the page gives a little');
  assert.ok(give(0.5) < 1 && give(0.5) > 0.8);
});

test('the scroll that is set exists: no page lands with empty space beside it', () => {
  const held = { z0: 1, frame: { w: 390, h: 420 }, row: { left: 12, top: 12, w: 366, h: 206 }, inner: 390, height: 4400, fx: 0, fy: 0, x: 380, y: 400 };
  const to = landing(held, 2);
  assert.equal(to.left, 0);
  assert.equal(to.top, 0);
  assert.equal(landing({ ...held, fx: 1, x: 0 }, 1).left, 0, 'at the whole width there is nowhere to go sideways');
});

test('touch events take the fingers over from pointer events, and the end of the others is no end', () => {
  const c = column();
  c.stage.down(two(200, 300, 100), 'pointer');
  c.stage.down(two(200, 300, 100), 'touch');
  assert.equal(c.stage.source, 'touch');
  assert.equal(c.stage.move(two(200, 300, 300), 'pointer'), false);
  assert.equal(c.stage.lift(0, 'pointer'), false);
  c.stage.move(two(200, 300, 168), 'touch');
  assert.equal(c.stage.sizing, true);
  c.stage.lift(1, 'touch');
  assert.equal(c.stage.source, 'touch', 'one finger still holds the page');
  c.stage.lift(0, 'touch');
  assert.equal(c.at.zoom, 1.5);
});

test('lifting one finger of two does not jump the page', () => {
  const c = column({ zoom: 2 });
  c.at.left = 100; c.at.top = 1000;
  const start = c.under(200, 300);
  c.stage.down(two(200, 300, 120), 'touch');
  c.stage.move(two(200, 300, 122), 'touch');
  c.stage.lift(1, 'touch');
  c.stage.move([{ x: 260, y: 300 }], 'touch'); // the right finger, where it already was
  near(c.under(200, 300), start, 0.01, 'one finger left');
  c.stage.move([{ x: 260, y: 250 }], 'touch');
  near(c.under(200, 250), start, 0.01, 'one finger moved the page on');
});

test('a wheel zooms about its own point and is committed once it rests', () => {
  const c = column();
  c.at.top = 700;
  const start = c.under(120, 200);
  for (let i = 0; i < 12; i++) { c.stage.wheel(-6, 120, 200); c.tick(); near(c.under(120, 200), start, 0.02, `step ${i}`); }
  assert.deepEqual(c.at.set, []);
  c.tick(160);
  assert.equal(c.at.set.length, 1);
  near(c.under(120, 200), start, 0.02, 'after the wheel');
  // A wheel at the end of its range does nothing, and holds nothing.
  const full = column();
  full.stage.wheel(120, 100, 100);
  assert.equal(full.stage.sizing, false);
});

test('a button goes to its zoom about the middle of the frame; a double tap goes in and out at its point', () => {
  const c = column();
  c.at.top = 900;
  const middle = c.under(195, 310);
  c.stage.to(1.5);
  assert.equal(c.at.zoom, 1.5);
  near(c.under(195, 310), middle, 0.02, 'the middle of the frame');
  const tapped = c.under(100, 200);
  c.stage.to(1);
  c.stage.flip(100, 200);
  assert.equal(c.at.zoom, 2);
  c.stage.flip(100, 200);
  assert.equal(c.at.zoom, 1);
  assert.equal(c.under(100, 200).page, tapped.page);
});

test('a flick goes on by itself and comes to rest; a hand on the page stops it', () => {
  const c = column({ zoom: 2, still: false });
  c.at.top = 3000;
  const flick = () => {
    c.stage.down(two(200, 300, 120), 'touch');
    for (let i = 1; i <= 6; i++) { c.at.now += 16; c.stage.move(two(200, 300 - i * 20, 120), 'touch'); }
    c.stage.lift(0, 'touch');
  };
  flick();
  const left = c.at.top;
  assert.equal(c.stage.gliding, true);
  for (let i = 0; i < 400 && c.stage.gliding; i++) c.tick();
  assert.equal(c.stage.gliding, false, 'the page never came to rest');
  assert.ok(c.at.top > left + 150, `it went on for ${Math.round(c.at.top - left)} px`);
  flick();
  c.stage.rest();
  assert.equal(c.stage.gliding, false);
});

test('leaving the document in the middle of a pinch leaves nothing behind', () => {
  const c = column();
  c.stage.down(two(200, 300, 80), 'touch');
  c.stage.move(two(200, 300, 160), 'touch');
  c.tick();
  assert.ok(c.stageEl.style.transform);
  c.stage.drop();
  assert.equal(c.stageEl.style.transform, '');
  assert.equal(c.at.busy.at(-1), false);
  assert.deepEqual(c.at.set, []);
});
