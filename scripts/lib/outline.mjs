// The outline of a shape in a picture where every pixel says which part it belongs to.

/** Closed loops of corner points round every blob for which `inside(x, y)` holds, the blob on the right of the line. */
export function loops(width, height, inside) {
  const on = (x, y) => x >= 0 && y >= 0 && x < width && y < height && inside(x, y);
  const next = new Map(), key = (x, y) => y * (width + 1) + x;
  const edge = (x1, y1, x2, y2) => { const from = key(x1, y1); if (!next.has(from)) next.set(from, []); next.get(from).push([x2, y2]); };
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    if (!on(x, y)) continue;
    if (!on(x, y - 1)) edge(x, y, x + 1, y);
    if (!on(x + 1, y)) edge(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) edge(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) edge(x, y + 1, x, y);
  }
  const found = [];
  for (const [start, ends] of next) {
    while (ends.length) {
      const loop = [[start % (width + 1), Math.floor(start / (width + 1))]];
      let [x, y] = ends.pop();
      while (key(x, y) !== start) { loop.push([x, y]); [x, y] = next.get(key(x, y)).pop(); }
      found.push(loop);
    }
  }
  return found;
}

/** Twice the area inside a loop, positive for a blob and negative for a hole in one. */
export const loopArea = (loop) => loop.reduce((sum, [x, y], i) => { const [u, v] = loop[(i + 1) % loop.length]; return sum + x * v - u * y; }, 0) / 2;

/** Each point moved to the middle of its neighbours, which takes the stairs of the pixels away. */
function smooth(loop, reach = 2) {
  return loop.map((_, i) => {
    let x = 0, y = 0;
    for (let d = -reach; d <= reach; d += 1) { const p = loop[(i + d + loop.length) % loop.length]; x += p[0]; y += p[1]; }
    return [x / (2 * reach + 1), y / (2 * reach + 1)];
  });
}

/** Fewer points: none that lies nearer than `slack` to the line between the ones kept (Douglas and Peucker). */
function thin(points, slack) {
  const keep = new Uint8Array(points.length); keep[0] = 1; keep[points.length - 1] = 1;
  const open = [[0, points.length - 1]];
  while (open.length) {
    const [a, b] = open.pop(); const [ax, ay] = points[a], [bx, by] = points[b], long = Math.hypot(bx - ax, by - ay);
    let far = slack, at = -1;
    for (let i = a + 1; i < b; i += 1) {
      const [x, y] = points[i];
      const off = long ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / long : Math.hypot(x - ax, y - ay);
      if (off > far) { far = off; at = i; }
    }
    if (at > 0) { keep[at] = 1; open.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

/** The outline as the `d` of an SVG path, `scale` turning a pixel into the units of the drawing. */
export function outlinePath(width, height, inside, { scale = 1, slack = 0.9, least = 40 } = {}) {
  return loops(width, height, inside).filter((loop) => Math.abs(loopArea(loop)) >= least).map((loop) => {
    const soft = smooth(loop), half = Math.floor(soft.length / 2);
    const points = [...thin(soft.slice(0, half + 1), slack), ...thin([...soft.slice(half), soft[0]], slack).slice(1, -1)];
    return `M${points.map(([x, y]) => `${Math.round(x * scale)} ${Math.round(y * scale)}`).join('L')}Z`;
  }).join('');
}
