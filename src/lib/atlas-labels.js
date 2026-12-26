// Pure label-layer helpers. No three.js import anywhere in this module, so the
// node --test suite can exercise every rule without a browser.

// Collapse labels to anchor dots below this stage size (owner decision 3). The
// number is measured on the real 320 px layout and pinned by test; the tests
// assert behavior relative to the constant so the measured value can move.
export const DENSITY_THRESHOLD_PX = 640;
// A phone on its side is wide enough and yet the names would cover the animal.
export const SHORT_STAGE_PX = 480;

/**
 * Presentation state machine for the label layer.
 * Returns 'hidden' | 'dots' | 'text'.
 *  - Explore only: any other mode (compare, recall, unknown) is off entirely.
 *  - Static/error/loading scenes hide the layer (the scene unmounts in static mode).
 *  - Exploded models hide labels for v1: anchors ride the group matrix and would
 *    detach from their per-mesh explode offsets (design B-1).
 *  - Below the density threshold every label is a dot; the hidden toggle state
 *    also keeps dots, so self-testing still has anchors to select (reveal =
 *    selection; no revealedIds state exists).
 */
export function labelPresentation({ mode, labelsVisible = true, stageSize = Infinity, stageHeight = Infinity, exploded = 0, sceneReady = true }) {
  if (mode !== 'explore') return 'hidden';
  if (!sceneReady) return 'hidden';
  if (Number.isFinite(exploded) && exploded > 0) return 'hidden';
  if (stageSize < DENSITY_THRESHOLD_PX || stageHeight < SHORT_STAGE_PX) return 'dots';
  return labelsVisible ? 'text' : 'dots';
}

/** Per-anchor visibility: the caller resolves clipping/frustum; this is the rule. */
export function anchorVisible({ visible = true, clipped = false, behindCamera = false, offFrustum = false }) {
  return Boolean(visible) && !clipped && !behindCamera && !offFrustum;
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

/** How high and how low the animal reaches on the stage: `span` is its box in the world, [min, max]. */
export function reachOf(span, matrix, pane, top = 0) {
  if (!span) return {};
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => projectToScreen([span[n & 1][0], span[(n >> 1) & 1][1], span[n >> 2][2]], matrix, pane.width, pane.height));
  if (corners.some((corner) => corner.behind)) return {};
  const ys = corners.map(({ y }) => pane.top + y - top);
  return { from: Math.min(...ys), to: Math.max(...ys) };
}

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
 * Places every name so no two cross, and every name stays text. Each item is
 * {id, x, y, w, h}: the anchor point and the label's size, in stage pixels;
 * an item with `first: true` (the selected part) is placed before the rest.
 * Up to three names stand beside their own point: straight above it, else below,
 * right or left of it, clear of the other points. More than that and the names
 * stand as on a printed plate: in rows over and under the animal, which reaches
 * `from` one height `to` another, or along the edges of a stage it fills, each joined to its point by a line that
 * runs under no other name and, where there is room, crosses no other line.
 * Returns {id, left, top, leader} per item; leader is null for a name straight
 * above its point, otherwise {x1, y1, x2, y2} from the point to the name's
 * nearest edge.
 */
export function placeLabels(items, { width = 4000, height = 4000, gap = 6, pad = 2, clearance = 10, from = 0, to = height } = {}) {
  const fit = (left, top, w, h) => ({
    left: Math.min(Math.max(left, 0), Math.max(width - w, 0)),
    top: Math.min(Math.max(top, 0), Math.max(height - h, 0)),
    w,
    h,
  });
  const placed = [];
  const leaders = [];
  const spot = new Map();
  const free = (box) => !placed.some((other) => hit(box, other, pad));
  const clear = (box, item) => items.every((o) => o === item || !hit(box, { left: o.x, top: o.y, w: 0, h: 0 }, clearance));
  const clean = (box, item) => free(box)
    && !leaders.some((line) => segmentHits(box, line, pad))
    && !placed.some((other) => segmentHits(other, lineTo(box, item), 0));
  const put = (item, box, above) => {
    placed.push(box);
    const leader = above ? null : lineTo(box, item);
    if (leader) leaders.push(leader);
    spot.set(item.id, { id: item.id, left: box.left, top: box.top, leader });
  };

  // First the names that stand beside their own point.
  const chosen = (a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0);
  const crowded = items.length > 3 ? [...items] : [];
  for (const item of crowded.length ? [] : [...items].sort((a, b) => chosen(a, b) || a.y - b.y || a.x - b.x)) {
    const { x, y, w, h } = item;
    const near = [[x - w / 2, y - gap - h], [x - w / 2, y + gap], [x + gap, y - h / 2], [x - gap - w, y - h / 2]];
    const index = near.findIndex(([left, top]) => {
      const box = fit(left, top, w, h);
      return (item.first || clear(box, item)) && clean(box, item);
    });
    if (index < 0) crowded.push(item);
    else {
      const box = fit(near[index][0], near[index][1], w, h);
      put(item, box, !index && box.left === near[0][0] && box.top === near[0][1]);
    }
  }

  // Then the rows: the upper half of the points names itself over the animal, the lower half under it.
  // From the middle outwards, so the lines fan out. A name goes to the nearest free place to its own point,
  // and a second row counts as far as seven steps to the side.
  const heights = crowded.map((item) => item.y).sort((a, b) => a - b);
  const middle = heights[Math.floor((heights.length - 1) / 2)];
  const cx = crowded.reduce((sum, item) => sum + item.x, 0) / (crowded.length || 1);
  const rows = 3 * (Math.max(0, ...crowded.map((item) => item.h)) + 8) + gap;
  const roof = Math.max(0, from - rows), floor = Math.min(height, to + rows);
  const search = (item, fits) => {
    const { x, y, w, h } = item;
    const seat = (left, top) => {
      const box = fit(left, top, w, h);
      return fits(box) && box;
    };
    for (let cost = 0; cost <= width + 400; cost += 10) {
      for (let row = 0; row < 3; row += 1) {
        for (const other of [0, 1]) {
          const aside = cost - row * 70 - other * 160;
          if (aside < 0) continue;
          const down = row * (h + 8);
          const top = (y <= middle) === !other ? roof + down : floor - h - down;
          const box = seat(x - w / 2 - aside, top) || seat(x - w / 2 + aside, top);
          if (box) return box;
        }
      }
    }
    return false;
  };
  for (const item of crowded.sort((a, b) => chosen(a, b) || Math.abs(a.x - cx) - Math.abs(b.x - cx))) {
    // A stage too full for every name keeps the name above its point.
    put(item, search(item, (box) => clear(box, item) && clean(box, item) && !leaders.some((line) => linesCross(line, lineTo(box, item))))
      || search(item, (box) => clean(box, item))
      || search(item, free)
      || fit(item.x - item.w / 2, item.y - gap - item.h, item.w, item.h));
  }
  return items.map((item) => spot.get(item.id));
}
