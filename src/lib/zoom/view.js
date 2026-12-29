// Where a picture stands on its stage: `k` is the scale, `x` and `y` the place of its top left corner. Plain sums, so
// a gesture is the same for a film, a question's picture, a slide and in a test (tests/unit/zoom-view.test.mjs).
//
// `stage` is { width, height }, with `left` and `top` when only a part of the window is the picture's place at rest
// (the bars of the full screen stand over the rest). Fingers and pictures are both counted from the window's corner.

const MOST = 12;
const FULL = 2; // of the screen's own units to one point of the sharpest file: nearer than that a picture only falls to blocks

/** The whole picture, as large as the stage lets it be, in the middle. */
export function fitView(stage, film) {
  const k = Math.min(stage.width / film.width, stage.height / film.height) || 1;
  return { k, x: (stage.left || 0) + (stage.width - film.width * k) / 2, y: (stage.top || 0) + (stage.height - film.height * k) / 2 };
}

/** The scales a picture may rest at. `film.holds`: how many points wide its sharpest file is, where that is known. A
    small one still comes three times nearer, so what one finger covers can be looked at. */
export function limits(stage, film) {
  const least = fitView(stage, film).k;
  const far = Math.max(least * MOST, 1);
  return { least, most: film.holds ? Math.min(far, Math.max(least * 3, (FULL * film.holds) / film.width)) : far };
}

/** `holds` of a picture whose file is `width` points wide. A drawing (SVG) is as sharp from any distance. */
export const holdsOf = (src, width) => (width && !/\.svg\b|^data:image\/svg/i.test(src || '') ? width : undefined);

/** How far the corner may stand along one side: `from` and `to` are the same while the picture is smaller than its place. */
function along(size, k, room, off = 0) {
  const spare = room - size * k;
  return spare >= 0 ? { from: off + spare / 2, to: off + spare / 2 } : { from: off + spare, to: off };
}
export const bounds = (k, stage, film) => ({ x: along(film.width, k, stage.width, stage.left), y: along(film.height, k, stage.height, stage.top) });
const within = (v, { from, to }) => Math.min(to, Math.max(from, v));

/** The view with nothing lost off the stage: a picture smaller than the stage stays in the middle. */
export function settleView(view, stage, film) {
  const { least, most } = limits(stage, film);
  const k = Math.min(Math.max(view.k, least), most);
  const side = bounds(k, stage, film);
  return { k, x: within(view.x, side.x), y: within(view.y, side.y) };
}

/** Scaled to `k` with the spot under `at` (a place on the stage) kept under it, wherever that leaves the edges. */
export function scaleAt(view, k, at) {
  const share = k / view.k;
  return { k, x: at.x - (at.x - view.x) * share, y: at.y - (at.y - view.y) * share };
}

/** The same by a factor, inside the limits and with nothing lost off the stage. */
export function zoomAt(view, factor, at, stage, film) {
  const { least, most } = limits(stage, film);
  return settleView(scaleAt(view, Math.min(Math.max(view.k * factor, least), most), at), stage, film);
}

/** The view that brings one round part of the film (its own pixels) to the middle, `fill` of the stage wide.
    A small old picture is not blown up past what it holds. */
export function viewOf(spot, stage, film, fill = 0.5) {
  const least = fitView(stage, film).k;
  const wanted = (Math.min(stage.width, stage.height) * fill) / (spot.r * 2);
  const k = Math.max(least, Math.min(wanted, least * 4, 2.4));
  const middle = middleOf(stage);
  return settleView({ k, x: middle.x - spot.x * k, y: middle.y - spot.y * k }, stage, film);
}

export const middleOf = (stage) => ({ x: (stage.left || 0) + stage.width / 2, y: (stage.top || 0) + stage.height / 2 });
export const toFilm = (view, at) => ({ x: (at.x - view.x) / view.k, y: (at.y - view.y) / view.k });
export const toStage = (view, spot) => ({ x: view.x + spot.x * view.k, y: view.y + spot.y * view.k });

/** Two fingers: their middle and how far apart they are. */
export const pairOf = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) });

/** Two fingers from one moment to the next: the pinch and the drag in one step. */
export function pinchView(view, before, after, stage, film) {
  const from = pairOf(before), to = pairOf(after);
  const zoomed = zoomAt(view, to.apart / from.apart, from, stage, film);
  return settleView({ ...zoomed, x: zoomed.x + to.x - from.x, y: zoomed.y + to.y - from.y }, stage, film);
}

/** Where a double tap goes: near enough to read, and at least so near that the picture fills the stage. */
export function nearer(stage, film) {
  const { least, most } = limits(stage, film);
  const fills = Math.max(stage.width / film.width, stage.height / film.height);
  return Math.min(Math.max(least * 2.6, fills), least * 4, most);
}

// ── past an edge ──────────────────────────────────────────────
// A picture pulled past its edge, or pinched past its limit, still follows the hand, less and less willingly, and
// goes back when it is let go. Each sum has its inverse, so a hand that catches a picture on its way back takes it
// up where it is.
const GIVE = 0.55, BEND = 0.4;
const rubber = (d, room) => room * (1 - 1 / ((d * GIVE) / room + 1));
const unrubber = (d, room) => (room / GIVE) * (1 / (1 - Math.min(0.98, d / room)) - 1);
const past = (v, { from, to }, room, bend) => (v < from ? from - bend(from - v, room) : v > to ? to + bend(v - to, room) : v);

export const pulled = (view, stage, film) => {
  const side = bounds(view.k, stage, film);
  return { k: view.k, x: past(view.x, side.x, stage.width, rubber), y: past(view.y, side.y, stage.height, rubber) };
};
export const unpulled = (view, stage, film) => {
  const side = bounds(view.k, stage, film);
  return { k: view.k, x: past(view.x, side.x, stage.width, unrubber), y: past(view.y, side.y, stage.height, unrubber) };
};
const bent = (k, { least, most }, power) => (k < least ? least * (k / least) ** power : k > most ? most * (k / most) ** power : k);
export const giving = (k, stage, film) => bent(k, limits(stage, film), BEND);
export const ungiving = (k, stage, film) => bent(k, limits(stage, film), 1 / BEND);

/** From one view to another: the scale by equal shares, so near and far feel the same, and about one still spot. */
export function between(from, to, e) {
  const k = from.k * (to.k / from.k) ** e;
  const share = Math.abs(to.k - from.k) < from.k * 1e-4 ? e : (k - from.k) / (to.k - from.k);
  return { k, x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

const TAU = 325; // ms, the pace at which a phone's own scroll slows down
const PULL = 0.013; // per ms, how stiffly an edge draws the picture back
/** One side of a picture gliding on after the hand has left it: `at` and `v` (px per ms) `dt` ms later. */
export function drift({ at, v }, side, dt) {
  const edge = at < side.from ? side.from : at > side.to ? side.to : null;
  if (edge == null) return { at: at + v * TAU * (1 - Math.exp(-dt / TAU)), v: v * Math.exp(-dt / TAU) };
  // Past the edge it is a spring that comes back without swinging.
  const off = at - edge, w = v + PULL * off, e = Math.exp(-PULL * dt);
  return { at: edge + (off + w * dt) * e, v: (v - PULL * w * dt) * e };
}

/** Where one looks, said without the window's size or the film's, so a second film can follow. */
export function lookOf(view, stage, film) {
  const middle = toFilm(view, middleOf(stage));
  return { near: view.k / fitView(stage, film).k, x: middle.x / film.width, y: middle.y / film.height };
}
export function lookAt(look, stage, film) {
  const k = fitView(stage, film).k * look.near, middle = middleOf(stage);
  return settleView({ k, x: middle.x - look.x * film.width * k, y: middle.y - look.y * film.height * k }, stage, film);
}
