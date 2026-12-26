// Where a picture out of a published paper comes from: the paper's own page and the licence that lets it be shown.
// A source is { by, year, journal, fig, at, licence }; `at` is the DOI, or the PMC number of a paper that has none.
// Drawn by src/components/PaperSource.jsx, in the film room and in the picture library.

/** The paper's own page. */
export const sourceUrl = ({ at }) => (at.startsWith('PMC') ? `https://pmc.ncbi.nlm.nih.gov/articles/${at}/` : `https://doi.org/${at}`);

/** Licences that let a picture be shown, cropped and passed on with its makers named. */
export const LICENCES = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
};
export const licenceUrl = (name) => LICENCES[name];
