// Which figures of VetMock another site may show, and their addresses as JPEGs (/api/picture).
// Apart from pictures.js so that serving one picture does not load what searches them.

import { SITE } from './config.js';
import { SHELVES, pictureSrc } from '../../../src/lib/tissues.js';
import { ATLAS_CATALOG } from '../../../src/data/atlas-catalog.js';
import { FILM_CASES } from '../../../src/data/film-cases.js';
import { SLIDE_IMAGES } from '../../../src/data/slide-images.generated.js';

/** A tile, a whole screen, and a LINE card, which takes a picture of up to 1,024 pixels on either side. */
export const PICTURE_WIDTHS = [480, 1280, 960];

/** The JPEG of a figure at a width; `src` is its path under public/, "/figures/film/dog-chest.webp". */
export const pictureUrl = (src, width = PICTURE_WIDTHS[1]) => `${SITE}/pictures/${width}${src.replace(/^\/figures/, '').replace(/\.webp$/, '')}.jpg`;
/** Its path under public/ again, from the middle of such an address. */
export const pictureFile = (at) => `${at.startsWith('atlas/') ? '/' : '/figures/'}${at}.webp`;

let shown = null;
/** Is it one of the pictures pictures.js can show? */
export function isShownPicture(src) {
  shown ||= new Set([
    ...FILM_CASES.map((c) => `/figures/film/${c.id}.webp`),
    ...SHELVES.flatMap((s) => s.rows.flatMap((r) => r.pictures.map(pictureSrc))),
    ...ATLAS_CATALOG.map((m) => m.poster),
    ...Object.values(SLIDE_IMAGES).flat(),
  ]);
  return shown.has(src);
}
