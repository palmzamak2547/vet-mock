// "Tap where it is": the name is given, the student finds the part on the model.

// Inside another part, where no finger reaches them.
const ENCLOSED = ['lens', 'right-bronchus', 'left-bronchus', 'cystic-duct'];

/** What can be asked for. The layers that lie over the rest are left out while enough parts remain. */
export function findable(specimen, layers = []) {
  const parts = specimen.parts.filter((part) => part.representation !== 'muscle-path' && !ENCLOSED.includes(part.id));
  const inner = parts.filter((part) => !layers.includes(part.id));
  return inner.length >= 5 ? inner : parts;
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
