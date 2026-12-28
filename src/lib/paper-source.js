// Where a picture from outside comes from: its own page and the licence that lets it be shown.
// Out of a paper: { by, year, journal, fig, at, licence }; `at` is the DOI, or the PMC number of a paper that has none.
// Out of a museum: { by, place, file, licence }; `file` is its name on Wikimedia Commons.
// Drawn by src/components/PaperSource.jsx, in the film room and in the picture library.

/** The page of the paper, or of the file. */
export const sourceUrl = ({ at, file }) => (file ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}`
  : at.startsWith('PMC') ? `https://pmc.ncbi.nlm.nih.gov/articles/${at}/` : `https://doi.org/${at}`);

/** The paper a cut picture comes from, with its figure: "lesions/pmc13263259-2a" is Fig. 2A of paper 13263259. Every shelf that shows papers keeps its own list of them, all CC BY 4.0. */
export function paperOf(papers, at) {
  const [, paper, fig, panel] = /\/pmc(\d+)-(\d+)([a-z]?)(?:-[a-z]+)?$/.exec(at);
  return { ...papers[paper], fig: `Fig. ${fig}${panel.toUpperCase()}`, licence: 'CC BY 4.0' };
}

/** Licences that let a picture be shown, cropped and passed on with its makers named (BY-SA: the cropped one under the same licence). */
export const LICENCES = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
};
export const licenceUrl = (name) => LICENCES[name];
