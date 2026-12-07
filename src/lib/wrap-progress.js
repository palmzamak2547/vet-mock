// ============================================================
// wrap-progress.js — where the student is among a wrap-up's items
// ============================================================
// The page is one long read of 28 items or more. The sticky index says
// "5 จาก 28" and marks item 5, so a student who looks up knows how far they
// are and how much is left. An IntersectionObserver (in the view) reports
// which items sit in a reading band under the sticky bar; this picks the one
// the student is on. No scroll listener: the observer fires only when an item
// crosses the band, never per frame.
// ============================================================

/** The band an item must cross to be "the one being read": from just under
 *  the sticky bars down to 45% of the screen. Its top is the items' own
 *  scroll-margin, the line a jump lands an item on, plus a little: 56 + 8
 *  under the classic index, 124 + 8 where the new design pins the index under
 *  its glass header. An item hidden behind the bars is never the one read.
 *  On a short screen (a phone on its side, under the new design's two bars)
 *  45% falls above that top and no item would ever be read, so the band keeps
 *  at least 48 px, which no 10 px gap between two items can fall through. */
export function readingBand(scrollMargin, height) {
  const margin = Number.isFinite(scrollMargin) && scrollMargin >= 0 ? Math.round(scrollMargin) : 56;
  const top = margin + 8;
  if (!(height > 0) || height * 0.45 >= top + 48) return `-${top}px 0px -55% 0px`;
  return `-${top}px 0px ${-Math.max(0, Math.floor(height - top - 48))}px 0px`;
}

/**
 * The item being read: the first of those in the band (the one whose end the
 * student has not yet passed), or, when none is in it (the page's top, or a
 * gap between two items), the one read last.
 */
export function currentItem(inBand, last = 0) {
  let first = null;
  for (const n of inBand) if (Number.isInteger(n) && n >= 0 && (first === null || n < first)) first = n;
  return first === null ? last : first;
}

/** "5 จาก 28", counted from one. */
export function progressLabel(index, total) {
  if (!total) return '';
  const n = Math.min(Math.max(index, 0), total - 1) + 1;
  return `${n} จาก ${total}`;
}
