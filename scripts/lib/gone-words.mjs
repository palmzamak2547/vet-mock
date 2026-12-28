// Words, classes and data attributes that a change took off the screen, and the tests that still look for them.
// A test that asks for a word nobody shows any more is red on four engines a quarter of an hour later; one that asks
// for its absence stays green for good and guards nothing. scripts/check.mjs prints what this finds.
const THAI = /[\u0e00-\u0e7f]/;
const MARK = /\b(?:vmx|vm|lp|vw|lj)-[a-z0-9_-]+|\bdata-[a-z-]+/g;

/** The texts a line of source may put on the screen: quoted, between tags, or a line of Thai on its own. */
export function shownWords(line) {
  const out = new Set();
  for (const m of line.matchAll(/(['"`])((?:(?!\1).)*)\1/g)) out.add(m[2].trim());
  for (const m of line.matchAll(/[>}]([^<>{}]+)[<{]/g)) out.add(m[1].trim());
  const bare = line.trim();
  if (THAI.test(bare) && !/[<>{}=;]/.test(bare)) out.add(bare);
  return [...out].filter((w) => w.length >= 3 && (THAI.test(w) || /^[A-Z][A-Za-z ]{3,}$/.test(w)));
}

/**
 * removed: lines the change took out of src. kept: [path, text] of the sources as they stand. tests: [path, text].
 * Returns { path, line, asks, was }: the place in a test, what it asks for, and the text that went.
 */
export function goneWords({ removed, kept, tests }) {
  const source = kept.map(([, text]) => text).join('\n');
  const still = new Set(kept.flatMap(([, text]) => text.split('\n').filter((l) => l.length < 2000).flatMap(shownWords)));
  const gone = [...new Set(removed.flatMap(shownWords))].filter((w) => !still.has(w));
  const marks = [...new Set(removed.flatMap((l) => l.match(MARK) || []))].filter((m) => !new RegExp(`${m}(?![a-z0-9_-])`).test(source));
  const out = [];
  if (!gone.length && !marks.length) return out;
  for (const [path, text] of tests) {
    text.split('\n').forEach((l, i) => {
      for (const m of l.matchAll(/(['"`/])((?:(?!\1).)*)\1/g)) {
        const asks = m[2];
        const was = gone.find((w) => asks === w || (asks.length >= 6 && w.includes(asks)));
        if (was && (gone.includes(asks) || !source.includes(asks))) { out.push({ path, line: i + 1, asks, was }); break; }
      }
      const mark = marks.find((x) => new RegExp(`${x}(?![a-z0-9_-])`).test(l));
      if (mark) out.push({ path, line: i + 1, asks: mark, was: mark });
    });
  }
  return out;
}
