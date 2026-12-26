// A round of "ชี้ชื่ออวัยวะ": one part is lit, four names stand beside it. A part that was missed comes back at the
// end of the round until its name is right. The score counts the first answer only.

const mixed = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

/** `only`: the ids to ask, for a round of what was missed. A plate with `rivals(id)` says itself which names may stand
    beside a part, the likeliest first. */
export function startRound(plate, { only, random = Math.random } = {}) {
  const ids = plate.parts.map((part) => part.id).filter((id) => !only || only.includes(id));
  return ask({ size: ids.length, queue: mixed(ids, random), right: [], missed: [], picked: null, options: [] }, plate, random);
}

function ask(round, plate, random) {
  const [id] = round.queue;
  if (!id) return { ...round, picked: null, options: [] };
  const others = (plate.rivals ? plate.rivals(id, random) : mixed(plate.parts.map((part) => part.id).filter((other) => other !== id), random)).slice(0, 3);
  return { ...round, picked: null, options: mixed([id, ...others], random) };
}

export const askedPart = (round) => round.queue[0] ?? null;
export const roundDone = (round) => round.queue.length === 0;
export const firstRight = (round) => round.size - round.missed.length;
export const roundScore = (round) => (round.size ? Math.round((firstRight(round) / round.size) * 100) : 0);

/** One answer to the part that is lit. A second tap on the same question changes nothing. */
export function answer(round, id) {
  const wanted = askedPart(round);
  if (!wanted || round.picked || !round.options.includes(id)) return round;
  if (id === wanted) return { ...round, picked: id, right: [...round.right, id] };
  return { ...round, picked: id, missed: round.missed.includes(wanted) ? round.missed : [...round.missed, wanted] };
}

export function nextPart(round, plate, random = Math.random) {
  if (!round.picked) return round;
  const [id, ...rest] = round.queue;
  return ask({ ...round, queue: round.picked === id ? rest : [...rest, id] }, plate, random);
}

/** The box round an outline, in the units it was traced in. */
export function pathBox(path) {
  const n = path.match(/-?\d+/g).map(Number), x = n.filter((_, i) => i % 2 === 0), y = n.filter((_, i) => i % 2);
  return { x: Math.min(...x), y: Math.min(...y), w: Math.max(...x) - Math.min(...x), h: Math.max(...y) - Math.min(...y) };
}

/** Where the camera stands so that a part fills about half of the picture: a scale and a shift in percent. */
export function cameraOn(path, height) {
  const box = pathBox(path), scale = Math.min(2.4, Math.max(1.12, 460 / Math.max(box.w, box.h * 1.3)));
  const shift = (middle, whole) => Math.round((0.5 - middle / whole) * scale * 1000) / 10;
  return { scale: Math.round(scale * 100) / 100, x: shift(box.x + box.w / 2, 1000), y: shift(box.y + box.h / 2, height) };
}
