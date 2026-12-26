// What a student measures on a film: a length, an angle, the Norberg angle and
// the vertebral heart score. Points are places on the film in its own pixels;
// everything here is a plain sum (tests/unit/film-measure.test.mjs).

/** How many points each measurement takes. `many`: the film can carry several. */
export const KINDS = {
  length: { points: 2, many: true },
  angle: { points: 3, many: true },
  norberg: { points: 4 },
  vhs: { points: 6 },
};

export const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** The angle at `corner` between the lines to `a` and `b`, in degrees. */
export function angleAt(corner, a, b) {
  const one = { x: a.x - corner.x, y: a.y - corner.y };
  const two = { x: b.x - corner.x, y: b.y - corner.y };
  const long = Math.hypot(one.x, one.y) * Math.hypot(two.x, two.y);
  if (!long) return 0;
  return (Math.acos(Math.min(1, Math.max(-1, (one.x * two.x + one.y * two.y) / long))) * 180) / Math.PI;
}

/**
 * Norberg angle of both hips. Points: the two femoral heads (the animal's left
 * first), then the two acetabular rims. Each rim goes with the head it lies
 * nearest to, so rims marked the other way round still give the right angles.
 */
export function norbergOf([left, right, rimA, rimB]) {
  const crossed = apart(left, rimA) + apart(right, rimB) > apart(left, rimB) + apart(right, rimA);
  const [rimLeft, rimRight] = crossed ? [rimB, rimA] : [rimA, rimB];
  return { left: angleAt(left, right, rimLeft), right: angleAt(right, left, rimRight), rims: { left: rimLeft, right: rimRight } };
}

/** The name kept with a saved result, as every record before it was kept. */
export function norbergClass({ left, right }) {
  const least = Math.min(left, right);
  if (least >= 105) return 'Normal';
  return least >= 100 ? 'Borderline' : 'Dysplastic';
}

/**
 * Vertebral heart score. Points: the long axis, the short axis, then a ruler
 * laid along the spine from the front edge of T4 over `count` vertebrae.
 * `lean` is the angle between the two axes, which should be square.
 */
export function vhsOf([baseA, apex, frontA, backA, spineA, spineB], count = 1) {
  const vertebra = apart(spineA, spineB) / count;
  if (!vertebra) return null;
  const long = apart(baseA, apex) / vertebra;
  const short = apart(frontA, backA) / vertebra;
  const corner = angleAt({ x: 0, y: 0 }, { x: apex.x - baseA.x, y: apex.y - baseA.y }, { x: backA.x - frontA.x, y: backA.y - frontA.y });
  return { long, short, vhs: long + short, lean: Math.min(corner, 180 - corner) };
}

/** Mean and SD of normal animals, from the two papers that set the method up. */
export const VHS_NORMAL = {
  dog: { mean: 9.7, sd: 0.5, animals: 100, source: { by: 'Buchanan & Bücheler', year: 1995, url: 'https://pubmed.ncbi.nlm.nih.gov/7751220/' } },
  cat: { mean: 7.5, sd: 0.3, animals: 100, source: { by: 'Litster & Buchanan', year: 2000, url: 'https://doi.org/10.2460/javma.2000.216.210' } },
};

/** Which animal a file or a case names, or null. */
export function animalOf(...names) {
  const all = names.filter(Boolean).join(' ').toLowerCase();
  if (/feline|felis|\bcat\b|แมว/.test(all)) return 'cat';
  if (/canine|canis|\bdog\b|สุนัข|หมา/.test(all)) return 'dog';
  return null;
}

/** A length for reading: mm under 1 cm, else cm; pixels when the file gives no size. */
export function lengthWords(pixels, mm) {
  if (!mm) return { value: Math.round(pixels).toLocaleString('en-US'), unit: 'px' };
  const long = pixels * mm;
  return long < 10 ? { value: long.toFixed(1), unit: 'mm' } : { value: (long / 10).toFixed(1), unit: 'cm' };
}

const full = (mark) => mark.points.length >= KINDS[mark.kind].points;

/** The marks after a tap at `spot` with the `kind` tool: the open mark goes on, or a new one begins. */
export function addPoint(marks, kind, spot) {
  const at = marks.findIndex((m) => m.kind === kind && !full(m));
  if (at >= 0) return marks.map((m, i) => (i === at ? { ...m, points: [...m.points, spot] } : m));
  if (!KINDS[kind].many && marks.some((m) => m.kind === kind)) return marks;
  return [...marks, { kind, points: [spot] }];
}

export function movePoint(marks, { mark, point }, spot) {
  return marks.map((m, i) => (i === mark ? { ...m, points: m.points.map((p, j) => (j === point ? spot : p)) } : m));
}

/** The point nearest to `spot` within `reach` film pixels, or null; with `kind`, only of that tool. */
export function pointNear(marks, spot, reach, kind) {
  let best = null;
  marks.forEach((m, mark) => (kind && m.kind !== kind) || m.points.forEach((p, point) => {
    const far = apart(p, spot);
    if (far <= reach && (!best || far < best.far)) best = { mark, point, far };
  }));
  return best && { mark: best.mark, point: best.point };
}

/** The mark this tool is on: the one still open, else the last whole one. */
export function markOf(marks, kind) {
  const own = marks.filter((m) => m.kind === kind);
  return own.find((m) => !full(m)) || own[own.length - 1] || null;
}
export const isWhole = (mark) => Boolean(mark) && full(mark);
