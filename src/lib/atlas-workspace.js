import { ATLAS_CATALOG, DEFAULT_ATLAS_ID, getAtlasSpecimen } from '../data/atlas-catalog.js';

export function readAtlasLocation(hash = '') {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const legacyPart = params.get('part');
  const id = params.get('specimen') || (legacyPart ? 'canine-skull-base-cuhl9' : DEFAULT_ATLAS_ID);
  const specimen = getAtlasSpecimen(id);
  const compareId = params.get('compare');
  return {
    specimenId: specimen.id,
    selected: specimen.parts.some((part) => part.id === legacyPart) ? legacyPart : specimen.parts[0].id,
    compareId:
      compareId !== specimen.id && ATLAS_CATALOG.some((item) => item.id === compareId) ? compareId : null,
  };
}
export function atlasSharePath({ specimenId, selected, compareId }) {
  const specimen = getAtlasSpecimen(specimenId);
  const params = new URLSearchParams({ specimen: specimen.id });
  if (specimen.parts.some((part) => part.id === selected)) params.set('part', selected);
  if (compareId !== specimen.id && ATLAS_CATALOG.some((item) => item.id === compareId))
    params.set('compare', compareId);
  return `/app/atlas#${params}`;
}
export function filterAtlasParts(specimen, query) {
  const words = String(query || '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return specimen.parts.filter((part) =>
    words.every((word) =>
      `${part.th} ${part.en} ${part.latin || ''} ${part.group || ''} ${part.systemLabel || ''} ${part.region || ''}`
        .normalize('NFKC')
        .toLowerCase()
        .includes(word),
    ),
  );
}
export function visibleAtlasParts(specimen, selected, hidden, isolated) {
  const excluded = new Set(hidden);
  return specimen.parts
    .filter((part) => !excluded.has(part.id) && (!isolated || part.id === selected))
    .map((part) => part.id);
}

// Operate on the current visible set, including isolation, and only IDs that
// actually belong to this specimen. Showing a group preserves other layers.
export function atlasGroupVisibility(specimen, visibleIds, groupIds, action) {
  const valid = new Set(specimen.parts.map((part) => part.id));
  const group = new Set(groupIds.filter((id) => valid.has(id)));
  const visible = new Set(visibleIds.filter((id) => valid.has(id)));
  if (!['show', 'hide', 'isolate'].includes(action) || !group.size) return [...visible];
  if (action === 'isolate') return specimen.parts.filter((part) => group.has(part.id)).map((part) => part.id);
  for (const id of group) {
    if (action === 'show') visible.add(id);
    else visible.delete(id);
  }
  return specimen.parts.filter((part) => visible.has(part.id)).map((part) => part.id);
}
// A bounding sphere remains inside view at every orientation, including tall
// specimens in a narrow comparison pane. No axis-dependent clipping guesses.
export function atlasFitDistance(radius, verticalFov, aspect, padding = 1.12) {
  const halfVertical = (verticalFov * Math.PI) / 360;
  const halfHorizontal = Math.atan(Math.tan(halfVertical) * Math.max(0.1, aspect));
  return (Math.max(0.05, radius) / Math.sin(Math.min(halfVertical, halfHorizontal))) * padding;
}

// How far back the camera stands for a box to fill the frame as it is seen from `direction`: every corner
// inside, the nearest edge at `padding`. A dog is three times as long as it is deep, and the sphere round it
// left two thirds of a wide screen empty.
export function atlasBoxDistance(box, centre, direction, verticalFov, aspect, padding = 1.06) {
  const length = Math.hypot(direction.x, direction.y, direction.z) || 1;
  const d = [direction.x / length, direction.y / length, direction.z / length];
  // Right and up of a camera that looks along -direction with y up; straight down it takes z for up.
  const flat = Math.hypot(d[0], d[2]);
  const right = flat < 1e-4 ? [1, 0, 0] : [d[2] / flat, 0, -d[0] / flat];
  const up = [d[1] * right[2] - d[2] * right[1], d[2] * right[0] - d[0] * right[2], d[0] * right[1] - d[1] * right[0]];
  const tall = Math.tan((verticalFov * Math.PI) / 360) / padding;
  const wide = tall * Math.max(0.1, aspect);
  let distance = 0;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const p = [x - centre.x, y - centre.y, z - centre.z];
    const along = (axis) => p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2];
    distance = Math.max(distance, along(d) + Math.abs(along(right)) / wide, along(d) + Math.abs(along(up)) / tall);
  }
  return distance;
}

// 1, or -1 when the camera must go round to the other side of a standing animal to have a part in front: a left bone is
// seen from the left, and so is the spleen, which lies there. A part near the middle is seen from either side.
export function atlasFacing(direction, id, part, whole) {
  const off = (part.min.z + part.max.z - whole.min.z - whole.max.z) / 2 / (whole.max.z - whole.min.z || 1);
  const named = /(?:^|-)(left|right)-/.exec(id)?.[1];
  const side = named ? (named === 'left' ? 1 : -1) : Math.abs(off) > 0.13 ? off : 0;
  return side * direction.z < 0 ? -1 : 1;
}

// The side of the animal that goes first on each axis of a section: the head, the back, the side the page opens on.
const CUT_FROM = { x: [1, 0, 0], y: [0, -1, 0], z: [0, 0, 1] };

// The plane that has taken `percent` of a box away along an axis: 50 is the middle of the animal. What stays
// is where normal . point + constant is not below zero.
export function atlasCut(box, axis, side, percent) {
  const normal = (CUT_FROM[axis] || CUT_FROM.z).map((value) => value * side || 0);
  const ends = [box.min, box.max].map((end) => normal[0] * end.x + normal[1] * end.y + normal[2] * end.z);
  const from = Math.min(...ends);
  return { normal, constant: -(from + (percent / 100) * Math.abs(ends[1] - ends[0])) };
}

export function atlasMotionValue(current, target, elapsedMs, reducedMotion = false) {
  const difference = target - current;
  if (reducedMotion || Math.abs(difference) < 0.02) return target;
  // Exponential damping is stable for large time steps. Capping elapsed time
  // made a busy device replay missed time instead of catching up to the user.
  const next = current + difference * (1 - Math.exp(-Math.max(0, elapsedMs) / 55));
  return Math.abs(target - next) < 0.02 ? target : next;
}
