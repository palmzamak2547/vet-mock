// The subjects of a <select>, a shelf per year, with the student's own year first. A flat list, or one that opens
// on another year's subject, files a fifth-year's question under year 4, where their own sets never look.
import { SUBJECTS_BY_YEAR, YEARS } from '../data/curriculum.js';

export function subjectShelves(year, { withQuestions = false } = {}) {
  return YEARS
    .map(({ id, label }) => ({ year: id, label, items: (SUBJECTS_BY_YEAR[id] || []).filter((s) => !withQuestions || !s.scaffold) }))
    .filter((shelf) => shelf.items.length)
    .sort((a, b) => (b.year === year) - (a.year === year));
}

/** The subject such a list opens on: the first of the student's year. */
export const firstSubject = (year, options) => subjectShelves(year, options)[0].items[0].id;
