// A finger has no hover, but a phone still sets :hover on what was tapped and leaves it there until the next tap:
// a row stays tinted, a key stays lifted. So every :hover rule of the four sites is written for a mouse here, at
// build time, inside @media (hover: hover), and nobody has to remember it. What a press looks like under a finger is
// one rule per site (`:active` in its base stylesheet).
const MOUSE = '(hover: hover)';

/** The alternatives of a selector list, split at its own commas only. */
function alternatives(text) {
  const out = []; let depth = 0; let from = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '(' || text[i] === '[') depth += 1;
    else if (text[i] === ')' || text[i] === ']') depth -= 1;
    else if (text[i] === ',' && depth === 0) { out.push(text.slice(from, i)); from = i + 1; }
  }
  return [...out, text.slice(from)].map((part) => part.trim());
}

const negated = (selector) => selector.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '');
const hovers = (selector) => /:hover(?![\w-])/.test(negated(selector));

/** What is left of a selector without a mouse: null when nothing is, the other half of `:is(:hover, :focus-visible)`. */
export function withoutHover(selector) {
  if (!hovers(selector)) return selector;
  const at = /:(?:is|where)\(/g;
  for (let found = at.exec(selector); found; found = at.exec(selector)) {
    const open = found.index + found[0].length;
    let depth = 1; let end = open;
    while (depth && end < selector.length) { if (selector[end] === '(') depth += 1; else if (selector[end] === ')') depth -= 1; end += 1; }
    const all = alternatives(selector.slice(open, end - 1));
    const still = all.filter((part) => !hovers(part));
    if (still.length && still.length < all.length) {
      const rest = selector.slice(0, open) + still.join(', ') + selector.slice(end - 1);
      return hovers(rest) ? withoutHover(rest) : rest;
    }
  }
  return null;
}

const forMouse = (rule) => {
  for (let up = rule.parent; up; up = up.parent) if (up.type === 'atrule' && up.name === 'media' && /hover\s*:\s*hover/.test(up.params)) return true;
  return false;
};

export function hoverGate() {
  return {
    postcssPlugin: 'vmx-hover-gate',
    OnceExit(root, { AtRule }) {
      root.walkRules(/:hover/, (rule) => {
        const mouse = rule.selectors.filter(hovers);
        if (!mouse.length || forMouse(rule)) return;
        const rest = rule.selectors.map(withoutHover).filter(Boolean);
        if (rest.length) rule.cloneBefore({ selectors: rest });
        const before = rule.prev();
        const gate = before?.type === 'atrule' && before.name === 'media' && before.params === MOUSE ? before : new AtRule({ name: 'media', params: MOUSE });
        if (gate !== before) rule.before(gate);
        rule.selectors = mouse;
        gate.append(rule);
      });
    },
  };
}
