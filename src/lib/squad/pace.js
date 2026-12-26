// How sharp the figure is drawn. It starts as sharp as the screen can show (two dots to a CSS pixel are enough)
// and gives sharpness up only where that buys smoother movement. A phone that saves its battery draws 30 times
// a second whatever it is given: there the picture goes back to being sharp.
export const SHARPEST = 2;
const STEPS = [2, 1.5, 1.2, 1];
const WINDOW = 40; // frames looked at before a verdict
const SMOOTH_MS = 21; // 48 frames a second
const WORTH = 0.88; // a step down has to save an eighth of the time, or it is taken back

const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

export function createPace(ratio, set) {
  let gaps = [], before = null, settled = false;
  return {
    get ratio() { return ratio; },
    /** The time since the last frame, in milliseconds. */
    frame(ms) {
      if (settled || !(ms > 0) || ms > 250) return;
      gaps.push(ms);
      if (gaps.length < WINDOW) return;
      const now = middle(gaps);
      gaps = [];
      if (before && now > before.ms * WORTH) { settled = true; ratio = before.ratio; set(ratio); return; }
      before = null;
      if (now <= SMOOTH_MS) return;
      const next = STEPS.find((s) => s < ratio - 0.01);
      if (!next) { settled = true; return; }
      before = { ms: now, ratio };
      ratio = next;
      set(ratio);
    },
  };
}
