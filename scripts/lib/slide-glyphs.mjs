// What a deck's own fonts leave behind when a slide's text is read out of a PDF, and what each one stood for.
// Windows drew Thai marks and bullets from its private range (U+F000 to U+F8FF), which no font on a phone
// holds: a student saw an empty box, or a word with its mark gone. Some decks go further and swap whole
// letters ("ÿุกร" for "สุกร").
//
// The one place that turns them back into words. scripts/video-registry.mjs reads every slide heading and
// number through it, and tests/unit/readable-glyphs.test.mjs keeps them out of what the site ships.

// Thai marks as Windows drew them, moved left or down to clear a tall letter: the mark itself.
const THAI_MARKS = {
  '\uF700': 'ฐ', '\uF701': 'ิ', '\uF702': 'ี', '\uF703': 'ึ', '\uF704': 'ื',
  '\uF705': '่', '\uF706': '้', '\uF707': '๊', '\uF708': '๋', '\uF709': '์',
  '\uF70A': '่', '\uF70B': '้', '\uF70C': '๊', '\uF70D': '๋', '\uF70E': '์', '\uF70F': 'ญ',
  '\uF710': 'ั', '\uF711': 'ํ', '\uF712': '็', '\uF713': '่', '\uF714': '้', '\uF715': '๊', '\uF716': '๋', '\uF717': '์',
  '\uF718': 'ุ', '\uF719': 'ู', '\uF71A': 'ฺ',
};
// Letters two decks' fonts swapped. Read only beside a Thai letter, so "Tänzer" and "naïve" stay.
const SWAPPED = { 'Ā': 'ห', 'ÿ': 'ส', 'ü': 'ว', 'ý': 'ศ', 'Ō': '้', 'ŉ': '่' };
const THAI = '\u0E01-\u0E5B';
const SWAPS = `[${Object.keys(SWAPPED).join('')}]`;
const BESIDE_THAI = new RegExp(`(?<=[${THAI}])${SWAPS}|${SWAPS}(?=${SWAPS}*[${THAI}])`, 'g');

/** A slide's words with its fonts' private letters read back. A bullet or an arrow without a meaning goes. */
export function readGlyphs(text) {
  let t = String(text ?? '').replace(/[\uF700-\uF71A]/g, (c) => THAI_MARKS[c]);
  // A swapped letter can stand beside another swapped one ("เüลา", "ÿัตü์"), so it is read until nothing changes.
  for (let was = null; was !== t;) { was = t; t = t.replace(BESIDE_THAI, (c) => SWAPPED[c]); }
  return t
    .replace(/(\d\s*)\uF0B0\s*(?=[CF]\b)/g, '$1°') // Symbol's degree sign
    .replace(/PGF2\uF061/g, 'PGF2α') // Symbol's alpha
    .replace(/(\S)[ \t]*\uF0E0[ \t]*(?=\S)/g, '$1 → ') // the arrow PowerPoint makes of "-->"
    .replace(/(\S)[ \t]*[\uE000-\uF8FF]+[ \t]*(?=\S)/g, '$1, ') // one that parted two items on a line
    .replace(/[\uE000-\uF8FF]+/g, '')
    .replace(/[\u0080-\u009F]/g, '')
    // Sara am split in two or pushed off its letter: "น้ํา", "ก ำเนิด", "น ้ำ", "ต ่ำ".
    .replace(/\u0E4D([่-๋]?)า/g, '$1ำ')
    .replace(/([ก-ฮ])[ \t]+([่-๋]?)ำ/g, '$1$2ำ')
    // One deck's font read sara aa as sara am. This word has no other reading.
    .replace(/อย่ำง/g, 'อย่าง')
    .trim();
}
