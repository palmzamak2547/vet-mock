// The boxes a student lays over a picture (image occlusion): what a finger takes hold of, and how a box is drawn,
// moved and stretched. Places are shares of the picture (0 to 1), so a deck looks the same on every screen;
// `px` is how large the picture stands on this screen now, { w, h }, so a finger has the same room at any zoom.

const inside = (n) => Math.max(0, Math.min(1, n));
/** Smaller than this many px on the screen, a stroke was a tap. */
export const LEAST = 8;

/** The box between two places. */
export function boxBetween(a, b) {
  const x = Math.min(inside(a.x), inside(b.x)), y = Math.min(inside(a.y), inside(b.y));
  return { x, y, w: Math.abs(inside(a.x) - inside(b.x)), h: Math.abs(inside(a.y) - inside(b.y)) };
}

/** A box pushed by a share of the picture; it stops at the picture's edge. */
export function movedBox(box, by) {
  return { ...box, x: Math.max(0, Math.min(1 - box.w, box.x + by.x)), y: Math.max(0, Math.min(1 - box.h, box.y + by.y)) };
}

/** A box pulled at one corner (`nw`, `ne`, `sw`, `se`); the corner across from it stays. */
export function stretchedBox(box, corner, by) {
  const far = { x: corner.includes('w') ? box.x + box.w : box.x, y: corner.includes('n') ? box.y + box.h : box.y };
  const near = { x: corner.includes('w') ? box.x : box.x + box.w, y: corner.includes('n') ? box.y : box.y + box.h };
  return { ...box, ...boxBetween(far, { x: near.x + by.x, y: near.y + by.y }) };
}

/** Whether a box is large enough on this screen to be one. */
export const isBox = (box, px) => box.w * px.w >= LEAST && box.h * px.h >= LEAST;

const holds = (box, at) => at.x >= box.x && at.y >= box.y && at.x <= box.x + box.w && at.y <= box.y + box.h;
const away = (box, at, px) => Math.hypot(
  Math.max(box.x - at.x, 0, at.x - box.x - box.w) * px.w,
  Math.max(box.y - at.y, 0, at.y - box.y - box.h) * px.h,
);

/** The box under a tap; with `slop`, the nearest one within that many px (a label is often lower than a fingertip). */
export function boxAt(boxes, at, px, slop = 0) {
  const hit = boxes.filter((b) => holds(b, at)).at(-1);
  if (hit || !slop) return hit || null;
  const near = boxes.map((b) => ({ b, d: away(b, at, px) })).filter((r) => r.d <= slop).sort((a, b) => a.d - b.d)[0];
  return near?.b || null;
}

/**
 * What a finger that comes down here takes hold of: a corner of the chosen box, a box, or nothing (a new box starts).
 * The room of a corner lies mostly outside the box, so that a low box can still be moved by its middle.
 */
export function grabAt(boxes, chosen, at, px, touch) {
  const held = boxes.find((b) => b.id === chosen);
  if (held) {
    const within = holds(held, at);
    const room = within ? Math.min(touch ? 16 : 8, held.w * px.w * 0.25, held.h * px.h * 0.25) : (touch ? 26 : 12);
    const corners = [['nw', 0, 0], ['ne', 1, 0], ['sw', 0, 1], ['se', 1, 1]]
      .map(([name, x, y]) => ({ name, d: Math.hypot((held.x + held.w * x - at.x) * px.w, (held.y + held.h * y - at.y) * px.h) }))
      .sort((a, b) => a.d - b.d);
    if (corners[0].d <= room) return { box: held, corner: corners[0].name };
    if (within) return { box: held };
  }
  const box = boxAt(boxes, at, px);
  return box ? { box } : null;
}
