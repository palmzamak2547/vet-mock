// What a page calls a lecturer. curriculum.js and the notes hold a name as somebody typed it: in English
// ("Teerapol Chinkangsadarn"), with initials or a department in brackets ("... (Prof., DTBVM, CU Vet)"), two people
// joined with " + ", or no person at all ("TBD", "Surgery staff", "COM III Final 2019 past exam").
// lecturer-names.generated.js holds the one name each of them goes by, the one the lecturers' section of a course page
// uses; scripts/regen-instructor-index.mjs makes it from the lecturer sets and the faculty directory.
import { peopleIn } from './lecturer-people.js';
import { LECTURER_NAMES, LECTURERS_IN_THAI } from '../data/lecturer-names.generated.js';

/** No English spelling of this name is on record, so a page in English shows it in Thai. */
export const onlyInThai = (name) => LECTURERS_IN_THAI.includes(name);

/**
 * { name, titled }, or null when the string names nobody. `titled` when the name carries its own title, so a page
 * puts no "อ." before it. The English of a name is in the dictionary, as every other word of the page.
 */
export function lecturerLabel(typed) {
  const people = peopleIn(typed);
  if (!people.length) return null;
  const name = people.map((person) => LECTURER_NAMES[person] || person).join(' และ ');
  return { name, titled: /^(?:ศ|รศ|ผศ|อ|น\.สพ|สพ\.ญ|นพ|ดร)\./.test(name) };
}
