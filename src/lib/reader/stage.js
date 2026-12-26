// ============================================================
// reader/stage.js — moving and sizing the column of pages by hand
// ============================================================
// Two fingers, a trackpad and the zoom buttons all end up here. While the hand
// is on the page nothing is drawn again and React renders nothing: the column
// is one layer that the graphics card moves and scales (a transform). When the
// hand lets go, the zoom is committed once: the pages take their new size, the
// transform goes, and the scroll is set so that the point that was held stays
// where it is, all before the next frame is shown.
//
// The old way took a step of the zoom (1, 1.25, 1.5…) whenever the pinch came
// near one, and drew every page again at each step, under the moving fingers.
//
// Framework-free. The reader hands it:
//   frame()       the scrolling element
//   stage()       the column inside it (what gets the transform)
//   zoom()        the committed zoom, 1 = fit to width
//   setZoom(z)    commits a zoom and renders it before returning
//   busy(on)      a hand is sizing the page: hold the drawing of pages
//   still()       true when the student asked for less motion

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 5;
/** How far two fingers move apart, in CSS px, before a scroll becomes a zoom. */
const PINCH_SLOP = 12;
/** A glide loses its speed at the pace of a phone's own scroll. */
const GLIDE_MS = 325;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Past a limit the page gives a little, so the end is felt and not hit. */
export function give(z, min = ZOOM_MIN, max = ZOOM_MAX) {
  if (z < min) return min * (1 - 0.3 * (1 - Math.max(0, z) / min));
  if (z > max) return max * (1 + 0.2 * (1 - max / z));
  return z;
}

/** The zoom a let-go pinch lands on: inside the limits, and the fit when it is nearly the fit. */
export function landZoom(z, min = ZOOM_MIN, max = ZOOM_MAX) {
  const v = clamp(z, min, max);
  return Math.abs(v - 1) < 0.06 ? 1 : Math.round(v * 1000) / 1000;
}

/**
 * Where the column stands once zoom `z` is committed with a page's point
 * (fx, fy) held at (x, y) of the frame. Sizes in `held` are the ones at the
 * zoom the gesture began with, `held.z0`; pages, gaps and margins all grow
 * with the zoom, so one ratio carries them over. The scroll is the nearest one
 * that exists: a page never lands with empty space beside it.
 */
export function landing(held, z) {
  const r = z / held.z0;
  const { frame, row, inner, height, tail = 0, fx, fy, x, y } = held;
  const width = Math.max(frame.w, inner * r);
  const rowW = row.w * r;
  const rowLeft = (width - rowW) / 2;
  const rowTop = row.top * r;
  const left = clamp(rowLeft + fx * rowW - x, 0, Math.max(0, width - frame.w));
  const top = clamp(rowTop + fy * row.h * r - y, 0, Math.max(0, height * r + tail - frame.h));
  return { left, top, rowX: rowLeft - left, rowY: rowTop - top };
}

const css = (tx, ty, k) => `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${k.toFixed(5)})`;

export function createStage(host, env = globalThis) {
  const raf = (fn) => env.requestAnimationFrame(fn);
  const unraf = (id) => env.cancelAnimationFrame(id);
  const now = () => env.performance.now();
  let held = null; // the point of the page under the hand, while the page is being sized
  let hand = null; // the fingers: { source, mode: 'pan' | 'zoom', ... }
  let frameId = 0;
  let settling = null;
  let glideId = 0;
  let wheelTimer = 0;

  // ── sizing ─────────────────────────────────────────────────
  function hold(cx, cy) {
    finishSettling();
    stopGlide();
    const frame = host.frame();
    const stage = host.stage();
    if (!frame || !stage) return null;
    const box = frame.getBoundingClientRect();
    const x = cx == null ? frame.clientWidth / 2 : cx - box.left;
    const y = cy == null ? frame.clientHeight / 2 : cy - box.top;
    const sl = frame.scrollLeft;
    const st = frame.scrollTop;
    const px = sl + x;
    const py = st + y;
    let el = null;
    let widest = 0;
    for (const row of stage.querySelectorAll('[data-page]')) {
      widest = Math.max(widest, row.offsetWidth);
      if (!el || row.offsetTop <= py) el = row;
    }
    if (!el) return null;
    const row = { left: el.offsetLeft, top: el.offsetTop, w: Math.max(1, el.offsetWidth), h: Math.max(1, el.offsetHeight) };
    const z0 = host.zoom();
    held = {
      el, row, z0, z: z0, x, y, sl, st, px, py,
      boxLeft: box.left, boxTop: box.top,
      fx: (px - row.left) / row.w, fy: (py - row.top) / row.h,
      frame: { w: frame.clientWidth, h: frame.clientHeight },
      inner: widest + 2 * (Number.parseFloat(env.getComputedStyle(stage).paddingLeft) || 0),
      height: stage.offsetHeight,
      tail: Math.max(0, frame.scrollHeight - Math.max(frame.clientHeight, stage.offsetHeight)), // the room under the last page does not grow
      k: 1, tx: 0, ty: 0,
    };
    stage.style.willChange = 'transform';
    // The browser's own keeping of the place would correct what is set by hand.
    frame.style.overflowAnchor = 'none';
    host.busy?.(true);
    return held;
  }

  function draw() {
    frameId = 0;
    if (!held) return;
    const k = give(held.z) / held.z0;
    held.k = k;
    held.tx = held.x + held.sl - held.px * k;
    held.ty = held.y + held.st - held.py * k;
    const stage = host.stage();
    if (stage) stage.style.transform = css(held.tx, held.ty, k);
  }
  const drawSoon = () => { if (!frameId) frameId = raf(draw); };

  // The hand let go (or a button was pressed): glide to the place that will be
  // committed, then commit it. Without motion the commit comes at once.
  function settle(duration = 200) {
    if (!held) return;
    if (frameId) { unraf(frameId); draw(); }
    const z = landZoom(held.z);
    const to = landing(held, z);
    const k = z / held.z0;
    const tx = to.rowX + held.sl - held.row.left * k;
    const ty = to.rowY + held.st - held.row.top * k;
    const stage = host.stage();
    const far = Math.max(Math.abs(tx - held.tx), Math.abs(ty - held.ty), Math.abs(k - held.k) * 200);
    if (!stage?.animate || host.still?.() || far < 1) { commit(z); return; }
    const run = stage.animate(
      [{ transform: css(held.tx, held.ty, held.k) }, { transform: css(tx, ty, k) }],
      { duration, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' },
    );
    settling = { run, z };
    run.onfinish = () => { if (settling?.run === run) commit(z); };
  }

  function commit(z) {
    const h = held;
    const run = settling?.run;
    settling = null;
    held = null;
    if (frameId) { unraf(frameId); frameId = 0; }
    const frame = host.frame();
    const stage = host.stage();
    if (h && frame && stage) {
      if (z !== h.z0) host.setZoom(z);
      stage.style.transform = '';
      stage.style.willChange = '';
      // The page's own numbers now, not the predicted ones: whole pixels differ.
      frame.scrollLeft = h.el.offsetLeft + h.fx * h.el.offsetWidth - h.x;
      frame.scrollTop = h.el.offsetTop + h.fy * h.el.offsetHeight - h.y;
      frame.style.overflowAnchor = '';
    }
    run?.cancel();
    host.busy?.(false);
  }
  function finishSettling() { if (settling) commit(settling.z); }

  // ── gliding on after the hand has left ─────────────────────
  function stopGlide() { if (glideId) unraf(glideId); glideId = 0; }
  function glide(vx, vy) {
    stopGlide();
    const frame = host.frame();
    if (!frame || host.still?.() || Math.hypot(vx, vy) < 0.15) return;
    let left = frame.scrollLeft;
    let top = frame.scrollTop;
    let last = now();
    const step = () => {
      const t = now();
      const dt = Math.min(34, t - last);
      last = t;
      left -= vx * dt;
      top -= vy * dt;
      frame.scrollLeft = left;
      frame.scrollTop = top;
      const slow = Math.exp(-dt / GLIDE_MS);
      vx *= slow;
      vy *= slow;
      glideId = Math.hypot(vx, vy) > 0.02 ? raf(step) : 0;
    };
    glideId = raf(step);
  }

  // ── fingers ────────────────────────────────────────────────
  const middle = (pts) => (pts.length > 1
    ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2, d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) }
    : { x: pts[0].x, y: pts[0].y, d: 0 });

  /** Two fingers are down. A second source for the same fingers (touch after pointer events) takes over. */
  function down(pts, source) {
    if (pts.length < 2) return false;
    if (held && !settling) commit(landZoom(held.z)); // a trackpad was sizing the page
    finishSettling();
    stopGlide();
    const frame = host.frame();
    if (!frame) return false;
    const m = middle(pts);
    hand = { source, mode: 'pan', d0: m.d, x0: m.x, y0: m.y, dx: 0, dy: 0, n: pts.length, sl: frame.scrollLeft, st: frame.scrollTop, trail: [] };
    return true;
  }

  function move(pts, source) {
    if (!hand || hand.source !== source || !pts.length) return false;
    const m = middle(pts);
    // A finger more or less moves the middle; the page does not jump after it.
    if ((pts.length > 1) !== (hand.n > 1)) {
      const last = hand.trail[hand.trail.length - 1];
      if (last) { hand.dx = last.x - m.x; hand.dy = last.y - m.y; }
      if (pts.length > 1) { hand.d0 = m.d; if (held) hand.zAt = held.z; }
    }
    hand.n = pts.length;
    const x = m.x + hand.dx;
    const y = m.y + hand.dy;
    const t = now();
    hand.trail.push({ t, x, y });
    while (hand.trail.length > 2 && t - hand.trail[0].t > 90) hand.trail.shift();
    if (hand.mode === 'pan') {
      const frame = host.frame();
      if (!frame) return false;
      frame.scrollLeft = hand.sl - (x - hand.x0);
      frame.scrollTop = hand.st - (y - hand.y0);
      const apart = m.d ? m.d - hand.d0 : 0;
      if (Math.abs(apart) <= PINCH_SLOP || !hold(x, y)) return true;
      hand.mode = 'zoom';
      hand.d0 += Math.sign(apart) * PINCH_SLOP; // the zoom starts from nothing, not with a jump
      hand.zAt = held.z0;
    }
    if (!held) return true;
    held.x = x - held.boxLeft;
    held.y = y - held.boxTop;
    if (m.d) held.z = clamp(hand.zAt * (m.d / Math.max(1, hand.d0)), 0.3, ZOOM_MAX * 2);
    drawSoon();
    return true;
  }

  /** `left` fingers stay down. The last one to go ends the gesture. */
  function lift(left, source) {
    if (!hand || hand.source !== source) return false;
    if (left > 0) return true;
    const { mode, trail } = hand;
    hand = null;
    const [a, b] = [trail[0], trail[trail.length - 1]];
    const dt = a && b ? b.t - a.t : 0;
    const fresh = b && now() - b.t < 60 && dt > 12;
    const vx = fresh ? (b.x - a.x) / dt : 0;
    const vy = fresh ? (b.y - a.y) / dt : 0;
    if (mode === 'pan') { glide(vx, vy); return true; }
    if (held && Math.hypot(vx, vy) > 0.5 && held.z > ZOOM_MIN && held.z < ZOOM_MAX) {
      if (frameId) { unraf(frameId); draw(); }
      commit(landZoom(held.z));
      glide(vx, vy);
    } else settle();
    return true;
  }

  // ── wheel and buttons ──────────────────────────────────────
  /** One step of a zoom that has no end of its own: it is over when no other step follows. */
  function size(want, cx, cy) {
    if (hand) return;
    finishSettling();
    const z = clamp(want, ZOOM_MIN, ZOOM_MAX);
    if (!held && (z === host.zoom() || !hold(cx, cy))) return;
    held.z = z;
    drawSoon();
    env.clearTimeout(wheelTimer);
    wheelTimer = env.setTimeout(() => { if (!hand) settle(); }, 140);
  }

  /** Ctrl or ⌘ with the wheel, which is also what a trackpad pinch sends. */
  function wheel(deltaY, cx, cy) {
    // A mouse wheel sends about 100 a notch and a trackpad 1 to 10: a notch is worth a fifth.
    const push = Math.sign(deltaY) * Math.min(24, Math.abs(deltaY));
    size((held && !settling ? held.z : settling?.z ?? host.zoom()) * Math.exp(-push * 0.0085), cx, cy);
  }

  /** To one zoom, about a point of the screen (the middle of the frame when none is given). */
  function to(z, cx, cy) {
    env.clearTimeout(wheelTimer);
    if (!hold(cx, cy)) return;
    held.z = z;
    settle(240);
  }

  return {
    down, move, lift, wheel, size, to, glide,
    /** Closer at a point, or back to the whole width. */
    flip(cx, cy) { to(host.zoom() > 1.05 ? 1 : 2, cx, cy); },
    /** Everything under way is finished where it is: a pen, a jump to a page. */
    rest() { env.clearTimeout(wheelTimer); hand = null; stopGlide(); if (settling) finishSettling(); else if (held) commit(landZoom(held.z)); },
    /** The reader closes, or shows another document. */
    drop() {
      env.clearTimeout(wheelTimer);
      stopGlide();
      if (frameId) unraf(frameId);
      frameId = 0;
      settling?.run.cancel();
      const stage = host.stage();
      if (stage) { stage.style.transform = ''; stage.style.willChange = ''; }
      const frame = host.frame();
      if (frame) frame.style.overflowAnchor = '';
      if (held) host.busy?.(false);
      settling = null; held = null; hand = null;
    },
    get zoom() { return host.zoom(); },
    get source() { return hand?.source || null; },
    get sizing() { return !!held; },
    get gliding() { return !!glideId; },
  };
}
