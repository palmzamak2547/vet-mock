// "Tap where it is": the name is given, the student finds the part on the model.

// Inside another part, where no finger reaches them.
const ENCLOSED = ['lens', 'right-bronchus', 'left-bronchus', 'cystic-duct', 'hyoid'];

/**
 * The sets a student can be asked about: every layer of many parts is one, what lies under the layers another.
 * `find` holds the parts a finger can reach, `name` those to be named by sight, one side of a pair, and `over` the
 * parts that cover them. A numbered part (the fifth rib) is a matter of counting and never asked.
 */
export function askable(specimen, { layers, stops }) {
  const covers = layers.flat();
  const all = specimen.parts.filter((part) => !part.numbered);
  const reach = all.filter((part) => part.representation !== 'muscle-path' && !ENCLOSED.includes(part.id));
  const sets = layers.map((ids, index) => ({
    label: stops[index], over: layers.slice(0, index).flat(),
    find: reach.filter((part) => ids.includes(part.id)), name: all.filter((part) => ids.includes(part.id) && !part.id.startsWith('right-')),
  })).filter((set) => set.find.length >= 5);
  const inner = reach.filter((part) => !covers.includes(part.id));
  return [...sets, {
    label: stops[layers.length], over: sets.length ? covers : [],
    find: inner.length >= 5 ? inner : reach, name: sets.length ? all.filter((part) => !covers.includes(part.id)) : all,
  }];
}

export function startFind(parts, { size = 10, random = Math.random } = {}) {
  const pool = [...parts];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return { ids: pool.slice(0, size).map((part) => part.id), at: 0, tries: 0, marks: [], last: null };
}

export const findDone = (game) => game.at >= game.ids.length;
export const wantedPart = (game) => game.ids[game.at] ?? null;

/** One tap. A part found on the first try counts; after three misses the model shows it. */
export function tapFind(game, id) {
  const wanted = wantedPart(game);
  if (!wanted) return game;
  if (id === wanted) {
    return { ...game, at: game.at + 1, tries: 0, marks: [...game.marks, game.tries === 0 ? 'first' : game.tries < 3 ? 'later' : 'shown'], last: { id, right: true } };
  }
  return { ...game, tries: game.tries + 1, last: { id, right: false } };
}

export const showsAnswer = (game) => game.tries >= 3;
