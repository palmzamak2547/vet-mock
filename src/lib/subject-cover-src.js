// ============================================================
// subject-cover-src.js — the small copy of a subject cover
// ============================================================
// Every engraving in public/subject-art is 512 px, about 70 KB. On a phone the
// plate draws it at 80 px (100 px on a wider phone), so even at 3x a 320 px
// copy is enough, at about half the bytes: the 76 covers go from 5.4 MB to
// 2.6 MB in all. The copies live in public/subject-art/sm/ under the same
// name, are made by scripts/make-cover-small.mjs, and scripts/lint-art.mjs
// fails when a cover has no copy or a copy has no cover.
//
// The covers borrowed from Panic mode (/panic-art/) have no copy and keep
// their one file.
// ============================================================

export const COVER_SMALL_PX = 320;
export const COVER_FULL_PX = 512;

// How wide the drawn engraving is, not the card: the image is contained in a
// plate as tall as --subject-cover-height (96 px up to 640 px wide, 116 px up
// to 700 px, 148 px above) less 8 px of padding top and bottom
// (src/styles.css .vmx-subject-cover). Saying the card width here would make
// a 3x phone ask for the large file.
export const COVER_SIZES = '(max-width: 640px) 80px, (max-width: 700px) 100px, 132px';

export function coverSmallSrc(src) {
  const m = /^\/subject-art\/([a-z0-9-]+)\.webp$/.exec(typeof src === 'string' ? src : '');
  return m ? `/subject-art/sm/${m[1]}.webp` : null;
}

// The srcset for a cover, or null when it has no small copy.
export function coverSrcSet(src) {
  const small = coverSmallSrc(src);
  return small ? `${small} ${COVER_SMALL_PX}w, ${src} ${COVER_FULL_PX}w` : null;
}
