// ============================================================
// option-shuffle — the display permutation for MCQ options
// ============================================================
// Lifted out of Question.jsx so the keyboard path and the click path can
// share ONE source of truth. They did not: clicking passed
// displayToOriginal[displayIdx], while the 1-4 shortcut passed the digit
// straight through as if visual position and source index were the same
// thing. Every MCQ with 2+ options is permuted (no question data sets
// noShuffle), so pressing "1" stored option A wherever A had moved to,
// and the highlight jumped to a different row than the one pressed.
//
// The seed lives here, at module scope, which is what makes the two callers
// agree: one module instance per page load, so recomputing the permutation
// anywhere yields the identical order.
//
// A set that is parked and resumed keeps its seed in the parked record: a new
// page dealt new letters, so the D a student had read as "none of these" was
// an A after a reload, and phones reload a page left in the background.
// ============================================================

let sessionSeed = (() => {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0];
    }
  } catch {}
  return ((Date.now() & 0xffffffff) ^ (Math.random() * 0xffffffff)) >>> 0;
})();

/** The seed the options are dealt with now, for a set that is parked. */
export const optionSeed = () => sessionSeed;

/** Deals the options of a resumed set as they were. A record without a seed keeps this page's own. */
export function keepOptionSeed(seed) {
  if (Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff) sessionSeed = seed;
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The option rows a question shows, on screen and on paper: the written ones, and the key's even when it is empty. */
export function shownRows(q) {
  const options = Array.isArray(q?.options) ? q.options : [];
  return options.map((_, i) => i).filter((i) => i === q.answer || String(options[i] ?? '').trim());
}

/**
 * Derives a stable display permutation for the given question.
 * Returns { displayOptions, displayToOriginal, originalToDisplay }
 * where displayOptions is the rendered array and the two index maps
 * translate between visual-order and source-order indices.
 *
 * Honors `q.noShuffle === true` for questions whose options have a
 * meaningful order (e.g. "All of the above" / chronological steps /
 * Likert scales). Caller can opt out per-question without disabling
 * the global behavior.
 *
 * A row with nothing written on it is not dealt, unless it is the key: a
 * student's own question kept with two answers and two empty rows (all of them
 * before lib/own-question.js) drew C and D as empty buttons.
 */
export function getShuffledOptions(q) {
  const options = Array.isArray(q?.options) ? q.options : [];
  // A question shown in English (question-language.js) is dealt by the bank's own words: the rule below reads
  // them, and a letter must not move because the language did.
  const written = q?.original?.options || options;
  const rows = shownRows(q?.original || q);
  const dealt = (displayToOriginal) => {
    const originalToDisplay = new Array(options.length);
    displayToOriginal.forEach((original, display) => { originalToDisplay[original] = display; });
    return { displayOptions: displayToOriginal.map((i) => options[i]), displayToOriginal, originalToDisplay };
  };
  if (rows.length <= 1 || q?.noShuffle === true) return dealt(rows);
  // Detect "All/None of the above" by text — keep those pinned to the
  // bottom even when shuffling the rest.
  // ไม่มีข้อใดถูก is the corpus's own "none of the above" (23 questions, the
  // author put it last in every one) and it starts with ไม่มี, which none of
  // the earlier alternatives matched — so it shuffled into the middle and
  // read as a broken question. ไม่มีข้อกำหนด ("no requirement") is a real
  // option and must keep shuffling, hence the ถูก|ผิด tail.
  // Eight catch-alls start with ทุกข้อ instead ("ทุกข้อถูก", "ทุกข้อข้างต้น",
  // "ทำได้ทุกข้อที่กล่าวมา") and landed mid-list. ข้อ is also "joint", so
  // ทุกข้อ pins only when it ends the row or runs into ถูก/ข้างต้น/ที่กล่าว:
  // "ทุกข้อต่อมีการอักเสบ" is a real answer and keeps shuffling.
  // ทั้ง ("both", "the whole") used to pin any row it began, and in this bank
  // those rows are answers: "ทั้งสองชนิดอุ้มไข่ไว้ที่ท้อง…", "ทั้งคืนไม่มีการ
  // สังเคราะห์แสง…", 95 rows in 64 questions, each held on one row for every
  // student, so a key among them never moved. A ทั้ง… row sums up the options
  // only as ทั้งหมด / ทั้งคู่ / ทั้งสอง… (with or without ข้อ) ending the row or
  // running into ถูก/ผิด, ข้างต้น, ที่กล่าว or นี้, and names them as
  // ทั้งข้อ ก และ ข. "All correct" / "All incorrect" (poultry) and
  // ไม่มีข้อใดกล่าวผิด are catch-alls the rule did not know, so they shuffled.
  // Neither did it know "All are not correct." (ten zoonoses questions, on row
  // A above the three it denies), ติดทุกข้อ and รวมกันทุกข้อ.
  const TAIL_RE = /^(?:ถูก(?:ทั้ง|ทุก)|ผิด(?:ทั้ง|ทุก)|all of the above|none of the above|all\s+(?:are\s+)?(?:not\s+)?(?:in)?correct(?=\s*\.?\s*$)|ทั้ง(?:หมด|คู่|สอง|สาม|สี่|ห้า)(?:ข้อ)?(?=\s*(?:(?:ถูก(?:ต้อง)?|ผิด)\s*$|ข้างต้น|ที่กล่าว|นี้|$))|(?:ทั้ง)?ข้อ\s*[a-zก-ฮ]\s*และ|ไม่มีข้อ(?:ใด|ไหน)?(?:กล่าว)?(?:ถูก|ผิด)|(?:ทำได้|ติด|รวมกัน)?ทุกข้อ(?=\s*$|\s*(?:ถูก|ข้างต้น|ที่กล่าว))|ข้อ(?:ที่)?กล่าวมา(?:แล้ว)?ทั้งหมด)/i;
  const tailIndices = [];
  const headIndices = [];
  for (const i of rows) {
    const txt = String(written[i] || '').trim();
    if (TAIL_RE.test(txt)) tailIndices.push(i);
    else headIndices.push(i);
  }
  // Seed: (q.id ^ session) so a given user sees consistent order for a
  // question across a session, but two users on the same Q see different
  // orders. Falls back to subject:id hash if id is missing.
  const idNum = Number.isFinite(q?.id)
    ? q.id
    : Array.from(String((q?.subject || '') + ':' + (q?.id || ''))).reduce(
        (h, ch) => ((h * 31) + ch.charCodeAt(0)) >>> 0,
        0
      );
  const rand = mulberry32((idNum ^ sessionSeed) >>> 0);
  // Fisher-Yates on the HEAD only; tails preserved.
  const shuffledHead = headIndices.slice();
  for (let i = shuffledHead.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffledHead[i], shuffledHead[j]] = [shuffledHead[j], shuffledHead[i]];
  }
  return dealt(shuffledHead.concat(tailIndices));
}
