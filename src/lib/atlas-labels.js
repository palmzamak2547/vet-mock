// Pure label-layer helpers. No three.js import anywhere in this module, so the
// node --test suite can exercise every rule without a browser.

/**
 * Presentation state machine for the label layer.
 * Returns 'hidden' | 'dots' | 'text'.
 *  - Explore only: any other mode (compare, recall, unknown) is off entirely.
 *  - Static/error/loading scenes hide the layer (the scene unmounts in static mode).
 *  - Exploded models hide labels for v1: anchors ride the group matrix and would
 *    detach from their per-mesh explode offsets (design B-1).
 *  - The hidden toggle state keeps dots, so self-testing still has anchors to
 *    select (reveal = selection; no revealedIds state exists).
 * How many of the names are text is a matter of room, on a phone as on a desk: placeLabels decides.
 */
export function labelPresentation({ mode, labelsVisible = true, exploded = 0, sceneReady = true }) {
  if (mode !== 'explore' || !sceneReady || exploded > 0) return 'hidden';
  return labelsVisible ? 'text' : 'dots';
}

/**
 * World → NDC → CSS pixels. `matrix` is the 16-number column-major
 * view-projection matrix (three.js order). Returns {x, y} in CSS pixels, or
 * {behind: true} when the point is at or behind the camera.
 */
export function projectToScreen([x, y, z], matrix, width, height) {
  const cx = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
  const cy = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
  const cw = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
  if (!(cw > 0)) return { behind: true };
  return { x: (cx / cw * 0.5 + 0.5) * width, y: (-cy / cw * 0.5 + 0.5) * height, behind: false };
}

// Room a name keeps to its own point, to other names and lines, and to the body.
const GAP = 6;
const PAD = 2;
const CLEARANCE = 4;

const hit = (a, b, pad) => a.left < b.left + b.w + pad && b.left < a.left + a.w + pad && a.top < b.top + b.h + pad && b.top < a.top + a.h + pad;

// Whether the segment from (x1, y1) to (x2, y2) passes through the box (Liang-Barsky).
function segmentHits(box, { x1, y1, x2, y2 }, pad) {
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[x1 - x2, x1 - box.left + pad], [x2 - x1, box.left + box.w + pad - x1], [y1 - y2, y1 - box.top + pad], [y2 - y1, box.top + box.h + pad - y1]]) {
    if (!p) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return t1 - t0 > 1e-6;
}

// Whether two leader lines cross: the ends of each lie on either side of the other.
const sideOf = (l, x, y) => (l.x2 - l.x1) * (y - l.y1) - (l.y2 - l.y1) * (x - l.x1);
const linesCross = (a, b) => sideOf(a, b.x1, b.y1) * sideOf(a, b.x2, b.y2) < 0 && sideOf(b, a.x1, a.y1) * sideOf(b, a.x2, a.y2) < 0;

/** The line from a point to the nearest edge of its name's box. */
export const lineTo = (box, { x, y }) => ({ x1: x, y1: y, x2: Math.min(Math.max(x, box.left), box.left + box.w), y2: Math.min(Math.max(y, box.top), box.top + box.h) });

/**
 * Places the names so that no two cross, as many as there is room for. Each item is {id, x, y, w, h}: the anchor
 * point and the name's size, in stage pixels. An item with `first: true` (the part picked) is placed before the
 * rest and is always text; one with `minor: true` waits until the others stand.
 *
 * A name stands beside its own point where it covers none of `points` (spread over the parts in sight, so they
 * draw the body), or else, as on a printed plate, in a row in the free space over or under the body. A line joins it
 * to its point, runs under no other name and crosses no other line. The nearer the eye comes, the more names find
 * room.
 *
 * Returns {id, left, top, w, h, leader} per item; leader is null for a name straight above its point, otherwise
 * {x1, y1, x2, y2} from the point to the name's nearest edge. A name without room is {id, dot: true}.
 */
export function placeLabels(items, { width, height, points = items }) {
  const from = Math.min(...points.map((point) => point.y));
  const to = Math.max(...points.map((point) => point.y));
  const tall = Math.max(0, ...items.map((item) => (item.first ? 0 : item.h))) + GAP;
  const cx = items.reduce((sum, item) => sum + item.x, 0) / (items.length || 1);
  const fit = (left, top, w, h) => ({
    left: Math.max(Math.min(left, width - w), 0),
    top: Math.max(Math.min(top, height - h), 0),
    w,
    h,
  });
  const clear = (box, item) => points.every((o) => (o.x === item.x && o.y === item.y) || !hit(box, { left: o.x, top: o.y, w: 0, h: 0 }, CLEARANCE));

  // One seating, its rows `away` from the body: first the part picked, then the great names, then the small ones, and
  // of each the ends of the animal, which have one free side. In a crowd a name close by would stand in the way of
  // every other line, so there they go to the rows, further off, and their lines fan out from the middle.
  const seat = (away, crowd) => {
    const order = [...items].sort((a, b) => Boolean(b.first) - Boolean(a.first) || Boolean(a.minor) - Boolean(b.minor)
      || (Math.abs(b.x - cx) - Math.abs(a.x - cx)) * (crowd ? -1 : 1));
    const placed = [];
    const leaders = [];
    const spot = new Map();
    const clean = (box, item) => {
      const line = lineTo(box, item);
      return !placed.some((other) => hit(box, other, PAD) || segmentHits(other, line, 0))
        && !leaders.some((other) => segmentHits(box, other, PAD) || linesCross(other, line));
    };
    const put = (item, box, above) => {
      placed.push(box);
      const leader = above ? null : lineTo(box, item);
      if (leader) leaders.push(leader);
      spot.set(item.id, { id: item.id, ...box, leader });
      return true;
    };
    const beside = (item) => {
      const { x, y, w, h } = item;
      for (const far of [GAP, 24, 44, 64, ...(item.first ? [90, 120] : [])]) {
        const near = [[x - w / 2, y - far - h], [x - w / 2, y + far], [x + far, y - h / 2], [x - far - w, y - h / 2]];
        for (const [index, [left, top]] of near.entries()) {
          const box = fit(left, top, w, h);
          if (clean(box, item) && clear(box, item)) return put(item, box, !index && far === GAP && box.left === left && box.top === top);
        }
      }
      return false;
    };
    // The upper half of the animal is named over it and the lower half under it, so no line runs through the whole
    // body. A name goes to the free place nearest to its own point; a row further out counts as 70 px to the side.
    const inRows = (item) => {
      const { x, y, w, h } = item;
      const over = y < (from + to) / 2;
      const rows = Math.min(4, Math.floor(((over ? from : height - to) - away) / tall));
      for (let cost = 0; cost <= width / 2; cost += 10) {
        for (let row = 0; row < rows; row += 1) {
          const aside = cost - row * 70;
          for (const side of aside > 0 ? [-aside, aside] : aside ? [] : [0]) {
            const box = fit(x - w / 2 + side, over ? from - away - row * tall - h : to + away + row * tall, w, h);
            if (clean(box, item)) return put(item, box);
          }
        }
      }
      return false;
    };
    for (const item of order) {
      if (!((item.first || !crowd) && beside(item)) && !inRows(item) && item.first) put(item, fit(item.x - item.w / 2, item.y - GAP - item.h, item.w, item.h));
    }
    return spot;
  };

  const worth = (spot) => items.reduce((sum, item) => sum + (spot.has(item.id) ? (item.minor ? 1 : 3) : 0), 0);
  let best = seat(GAP);
  for (const [away, crowd] of [[40], [40, true], [120, true]]) {
    if (best.size === items.length) break;
    const next = seat(away, crowd);
    if (worth(next) > worth(best)) best = next;
  }
  return items.map((item) => best.get(item.id) || { id: item.id, dot: true });
}
