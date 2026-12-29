// ── The caution chip under the stem ──────────────────────────────────────
// A label earns a place on the card only when it changes what the student
// does with the answer (Palm, 11 Nov 2026: "อย่าให้มันเยอะไปจนน่ารำคาญ").
// A disputed key does: the chip is for `severity: 'major'` alone. A minor
// flag is a note on the source, read in the panel ("ดูเต็ม") as หมายเหตุ;
// an unclear flag is withheld from delivery (question-prediction.js).

/** Whether the card draws the caution chip for this flag. */
export const cautionChipShown = (flag) => flag?.severity === 'major';

/** The chip's words, the same before and after the answer; its note opens
 *  only once the key is on screen (Question.jsx). */
export const CAUTION_CHIP_TEXT = 'ข้อควรระวัง';
