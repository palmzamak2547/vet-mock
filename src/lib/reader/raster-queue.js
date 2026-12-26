// ============================================================
// reader/raster-queue.js — which page is drawn next
// ============================================================
// Every page near the frame used to start drawing at once. pdf.js draws on the
// main thread, so six pages shared it: the one being looked at came last as
// often as first, and a pinch had to wait behind all of them. Pages now wait
// in one line. The page in view goes first, then the nearest; two are drawn at
// a time (one may be waiting for its bytes); and while a hand sizes the page
// the drawing stands still, in the middle of a page if need be.

/** Pages drawn side by side. A page in view may push past two that are not. */
const LANES = 2;
/** The frame the hand leaves behind is shown first; then drawing goes on. */
const BREATH_MS = 60;

export function createRasterQueue({ breath = BREATH_MS } = {}) {
  const waiting = new Set();
  const running = new Set();
  const holders = new Set(); // who asked for quiet: the hand on the page, the pen
  let held = false;
  let letGo = 0; // the timer that ends the quiet
  let soon = false;

  function next() {
    soon = false;
    if (held) return;
    while (waiting.size) {
      let best = null;
      let rank = Infinity;
      for (const job of waiting) {
        const r = job.rank();
        if (!best || r < rank) { best = job; rank = r; }
      }
      const room = running.size < LANES
        || (rank === 0 && running.size < LANES + 2 && [...running].every((job) => job.rank() > 0));
      if (!room) return;
      waiting.delete(best);
      running.add(best);
      const gate = (go) => { if (held) best.parked = go; else go(); };
      Promise.resolve()
        .then(() => (best.live ? best.run(gate) : null))
        .catch(() => { /* the page says so itself */ })
        .then(() => { running.delete(best); later(); });
    }
  }
  function later() {
    if (soon) return;
    soon = true;
    Promise.resolve().then(next);
  }
  function goOn() {
    held = false;
    for (const job of running) { const go = job.parked; job.parked = null; go?.(); }
    later();
  }

  return {
    /** `rank()` is the distance from the view, 0 in it; `run(gate)` draws. Returns the way to withdraw it. */
    add({ rank, run }) {
      const job = { rank, run, live: true, parked: null };
      waiting.add(job);
      later();
      return () => {
        job.live = false;
        waiting.delete(job);
        // Let a parked page see that it was withdrawn, or its lane never frees.
        const go = job.parked;
        job.parked = null;
        go?.();
      };
    },
    hold(on, who = 'hand') {
      if (on) holders.add(who); else holders.delete(who);
      clearTimeout(letGo);
      if (holders.size) held = true;
      else if (held) letGo = setTimeout(goOn, breath);
    },
    get size() { return waiting.size + running.size; },
  };
}

/** The most pixels one page's canvas may hold. iOS draws nothing at all past 16.7 million. */
export const RASTER_MAX_PX = 12e6;
/** A page outside the view is kept lighter until it comes in. */
export const RASTER_FAR_PX = 4e6;

/**
 * Device pixels per CSS pixel for a page of w x h CSS px. A phone's 3x screen
 * is used in full while the page is small; a page zoomed far in, or a tablet's,
 * stays under what one canvas may hold.
 */
export function rasterDensity(w, h, { ratio = 1, seen = true } = {}) {
  const full = Math.min(3, Math.max(1, ratio));
  const most = Math.sqrt((seen ? RASTER_MAX_PX : RASTER_FAR_PX) / Math.max(1, w * h));
  return Math.round(Math.min(full, most) * 1000) / 1000;
}
