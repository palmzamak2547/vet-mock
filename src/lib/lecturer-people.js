// Who a typed `lecturer:` string names. Its own file because scripts/regen-instructor-index.mjs reads it to make the
// table that lecturer-name.js stands on.
const NOBODY = /^tbd\b|\bstaff\b|\bpast exam\b|\bguest\b|^term paper\b|^culi\b|^team\)?$|^NIAH\b|^[A-Z]{2}[A-Za-z]?(?:, [A-Z][A-Za-z]{1,2})+$/i;

/** The name without what stands in brackets, closed or not. */
export const cleanLecturer = (name) => String(name).replace(/\s*[([][^)\]]*(?:[)\]]+|$)/g, '').trim();

/** The people a typed string names, each without brackets. */
export function peopleIn(typed) {
  return String(typed ?? '').split(/\s+\+\s+/).map(cleanLecturer).filter((name) => name && !NOBODY.test(name));
}
