// The reasons an explanation gives option by option: — "Swine influenza" = ไข้และไอเฉียบพลัน
//
// About 2,200 explanations write them as a list of such lines. Read as a list, the option's name and
// the reason run into each other; reasonParts cuts the line, so a page can set them as two columns.
// The parts joined are the line, character for character. VCA reads the same bank with the same rule.

const QUOTED = /^(["“])([^"”\n]+)(["”]\s*(?:=|:|—|–)\s*)(\S.*)$/;
const PLAIN = /^()([^=\n"“]{1,70}?)(\s+=\s+)(\S.*)$/;

/** { open, name, mid, reason } of a list line's text (its bullet already off), or null. */
export function reasonParts(text) {
  const m = QUOTED.exec(text) || PLAIN.exec(text);
  // A bold run or a code run that opens in the name and ends in the reason stays whole.
  if (!m || (m[2].split('**').length % 2) === 0 || (m[2].split('`').length % 2) === 0) return null;
  return { open: m[1], name: m[2], mid: m[3], reason: m[4] };
}

const bare = (s) => String(s ?? '').replace(/[*`"“”\s]/g, '').toLowerCase();

/** Whether a line names this option. */
export const namesOption = (name, option) => !!option && bare(name) === bare(option);

/**
 * How rows with these names stand: a name that is a sentence goes over its reason (is-long); a name with a
 * word such as "pleuropneumoniae" does so where the page is narrow (is-wide), or the reason would have half a phone.
 */
export const rowsClass = (rows) => (rows.some((r) => r.name.length > 36) ? ' is-long'
  : rows.some((r) => /[A-Za-z-]{13}/.test(r.name)) ? ' is-wide' : '');
