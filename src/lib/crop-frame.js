// crop-frame.js: a picture behind a round frame, moved and zoomed by hand
// ============================================================
// Pure arithmetic for PhotoSheet.jsx, so a test can hold it. The frame is a square of `side` CSS px. A view
// is { zoom, x, y }: zoom 1 fills the frame with the picture's short side, x and y are how far the picture's
// centre stands from the frame's centre, in CSS px. The picture always covers the frame.
// ============================================================

export const MAX_ZOOM = 4;
export const WHOLE = Object.freeze({ zoom: 1, x: 0, y: 0 });

const within = (v, low, high) => Math.min(high, Math.max(low, v)) + 0; // never -0
export const fillScale = (image, side) => side / Math.min(image.width, image.height);

/** How far the picture may stand from the middle, each way, before the frame shows past its edge. */
export function room(image, side, zoom) {
  const scale = fillScale(image, side) * zoom;
  return { x: Math.max(0, (image.width * scale - side) / 2), y: Math.max(0, (image.height * scale - side) / 2) };
}

/** The nearest view that covers the frame. */
export function settle(image, side, view) {
  const zoom = within(view.zoom, 1, MAX_ZOOM);
  const free = room(image, side, zoom);
  return { zoom, x: within(view.x, -free.x, free.x), y: within(view.y, -free.y, free.y) };
}

// Past an edge the picture follows the finger at a third of the way, as a page does at its end.
const drag = (v, limit) => (Math.abs(v) <= limit ? v : Math.sign(v) * (limit + (Math.abs(v) - limit) / 3));
/** A view under the finger: past an edge it still moves, less and less willingly. */
export function underFinger(image, side, view) {
  const zoom = within(view.zoom, 0.85, MAX_ZOOM * 1.15);
  const free = room(image, side, Math.max(1, zoom));
  return { zoom, x: drag(view.x, free.x), y: drag(view.y, free.y) };
}

/** Zooms with the point (x, y from the frame's centre) staying where it is. */
export function zoomAt(view, zoom, point = { x: 0, y: 0 }) {
  const by = zoom / view.zoom;
  return { zoom, x: point.x - (point.x - view.x) * by, y: point.y - (point.y - view.y) * by };
}

/** Two fingers, from where they were put down (a, b) to where they are now (c, d): the picture follows both. */
export function pinched(start, [a, b], [c, d]) {
  const was = Math.hypot(a.x - b.x, a.y - b.y) || 1;
  const is = Math.hypot(c.x - d.x, c.y - d.y) || 1;
  const from = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const to = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 };
  const next = zoomAt(start, start.zoom * (is / was), from);
  return { zoom: next.zoom, x: next.x + to.x - from.x, y: next.y + to.y - from.y };
}

/** The square of the picture inside the frame, in the picture's own pixels. */
export function framed(image, side, view) {
  const v = settle(image, side, view);
  const scale = fillScale(image, side) * v.zoom;
  const size = side / scale;
  return { x: (image.width - size) / 2 - v.x / scale, y: (image.height - size) / 2 - v.y / scale, size };
}
