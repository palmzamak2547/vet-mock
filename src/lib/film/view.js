// Where a film stands on its stage: `k` is the scale, `x` and `y` the place of
// its top left corner. Plain sums, so a gesture is the same in the case room,
// in the DICOM viewer and in a test (tests/unit/film-view.test.mjs).

const MOST = 12;

/** The whole film, as large as the stage lets it be, in the middle. */
export function fitView(stage, film) {
  const k = Math.min(stage.width / film.width, stage.height / film.height) || 1;
  return { k, x: (stage.width - film.width * k) / 2, y: (stage.height - film.height * k) / 2 };
}

/** The view with nothing lost off the stage: a film smaller than the stage stays in the middle. */
export function settleView(view, stage, film) {
  const least = fitView(stage, film).k;
  const k = Math.min(Math.max(view.k, least), Math.max(least * MOST, 1));
  const along = (place, size, room) => {
    const drawn = size * k;
    if (drawn <= room) return (room - drawn) / 2;
    return Math.min(0, Math.max(room - drawn, place));
  };
  return { k, x: along(view.x, film.width, stage.width), y: along(view.y, film.height, stage.height) };
}

/** Scaled by `factor` with the spot under `at` (a place on the stage) kept under it. */
export function zoomAt(view, factor, at, stage, film) {
  const least = fitView(stage, film).k;
  const k = Math.min(Math.max(view.k * factor, least), Math.max(least * MOST, 1));
  const share = k / view.k;
  return settleView({ k, x: at.x - (at.x - view.x) * share, y: at.y - (at.y - view.y) * share }, stage, film);
}

/** The view that brings one round part of the film (its own pixels) to the middle, `fill` of the stage wide.
    A small old picture is not blown up past what it holds. */
export function viewOf(spot, stage, film, fill = 0.5) {
  const least = fitView(stage, film).k;
  const wanted = (Math.min(stage.width, stage.height) * fill) / (spot.r * 2);
  const k = Math.max(least, Math.min(wanted, least * 4, 2.4));
  return settleView({ k, x: stage.width / 2 - spot.x * k, y: stage.height / 2 - spot.y * k }, stage, film);
}

export const toFilm = (view, at) => ({ x: (at.x - view.x) / view.k, y: (at.y - view.y) / view.k });
export const toStage = (view, spot) => ({ x: view.x + spot.x * view.k, y: view.y + spot.y * view.k });

/** Two fingers from one moment to the next: the pinch and the drag in one step. */
export function pinchView(view, before, after, stage, film) {
  const middle = (pair) => ({ x: (pair[0].x + pair[1].x) / 2, y: (pair[0].y + pair[1].y) / 2 });
  const apart = (pair) => Math.max(1, Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y));
  const from = middle(before);
  const to = middle(after);
  const zoomed = zoomAt(view, apart(after) / apart(before), from, stage, film);
  return settleView({ ...zoomed, x: zoomed.x + to.x - from.x, y: zoomed.y + to.y - from.y }, stage, film);
}

/** Where one looks, said without the window's size or the film's, so a second film can follow. */
export function lookOf(view, stage, film) {
  const middle = toFilm(view, { x: stage.width / 2, y: stage.height / 2 });
  return { near: view.k / fitView(stage, film).k, x: middle.x / film.width, y: middle.y / film.height };
}
export function lookAt(look, stage, film) {
  const k = fitView(stage, film).k * look.near;
  return settleView({ k, x: stage.width / 2 - look.x * film.width * k, y: stage.height / 2 - look.y * film.height * k }, stage, film);
}
