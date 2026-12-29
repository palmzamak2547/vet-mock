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

/** The address that opens the lab with one film on the light box (LabView reads it back with filmAsked). */
export const filmPath = (id) => `/?film=${encodeURIComponent(id)}#lab`;
/** The film an address asks for, when it is one of `cases`. */
export function filmAsked(search, cases) {
  const id = new URLSearchParams(search || '').get('film');
  return cases.some((c) => c.id === id) ? id : null;
}

export const filmSrc = (c) => `/figures/film/${c.id}.webp`;
export const thumbSrc = (c) => `/figures/film/${c.id}-s.webp`; // a square around the finding

/** The marks of a case in pixels of its film; the record keeps them in per cent. */
export const marksOf = ({ film, marks }) => marks.map((m) => ({
  ...m, x: (m.x * film.w) / 100, y: (m.y * film.h) / 100, r: (m.r * film.w) / 100,
}));
