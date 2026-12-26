// The words and addresses every film case shares. The cases themselves are in
// data/film-cases.js, one record a film; tests/unit/film-cases.test.mjs holds
// each to its picture, its source and its licence.

// Words the browsers' Thai dictionary does not know, or finds in the wrong place, and cuts in two at a line's end.
const WHOLE = /อีกัวนา|ซูลคาตา|สกรู|กระดูก|ปกติ|การุณยฆาต|มินิเอเจอร์|ชเนาเซอร์|เทอร์เรียร์|เชตแลนด์|แกสบี|โอพอสซัม|ซีสต์|ขากรรไกร|รังสี/g;
const joined = (word) => word[0] + word.slice(1).replace(/[ก-ฮเ-ไ]/g, '\u2060$&');

/** A text of a case is [Thai, English]. A number stays on one line with its unit, a word stays whole. */
export const said = (pair, lang) => (lang === 'en' ? pair[1] : pair[0])
  .replace(/(\d) (?=\S)/g, '$1\u00a0')
  .replace(WHOLE, joined);

export const PARTS = {
  chest: ['ช่องอก', 'Chest'],
  belly: ['ช่องท้อง', 'Abdomen'],
  limb: ['ขา', 'Limb'],
  hip: ['สะโพก', 'Hips'],
  neck: ['คอ', 'Neck'],
  head: ['หัว', 'Head'],
  body: ['ทั้งตัว', 'Whole body'],
};

/** The rows of the wall a student can choose from. */
export const GROUPS = {
  pet: ['หมาแมว', 'Dogs and cats'],
  farm: ['ม้าวัวแกะ', 'Horses and farm animals'],
  exotic: ['เอ็กโซติก', 'Exotic pets'],
  wild: ['สัตว์ป่า', 'Wild animals'],
};

export const filmSrc = (c) => `/figures/film/${c.id}.webp`;
export const thumbSrc = (c) => `/figures/film/${c.id}-s.webp`; // a square around the finding

/** The paper's own page. */
export const sourceUrl = ({ at }) => (at.startsWith('PMC') ? `https://pmc.ncbi.nlm.nih.gov/articles/${at}/` : `https://doi.org/${at}`);

/** The marks of a case in pixels of its film; the record keeps them in per cent. */
export const marksOf = ({ film, marks }) => marks.map((m) => ({
  ...m, x: (m.x * film.w) / 100, y: (m.y * film.h) / 100, r: (m.r * film.w) / 100,
}));

/** Licences that let a picture be shown, cropped and passed on with its makers named. */
export const LICENCES = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
};
export const licenceUrl = (name) => LICENCES[name];
