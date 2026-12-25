// ============================================================
// public-display.js — how another member's name and picture are DRAWN
// ============================================================
// The database takes almost anything through the API today (a blank name,
// zero-width or bidi characters, a 10-digit number; any 32 characters as the
// "avatar", so "อาจารย์" could stand in front of a name). Until the
// migration in docs/releases/5.228.0.md lands, every
// surface that shows a member draws them through these two functions:
// header, boards, groups, comments, the reading-now list, races.
// tests/unit/student-identity.test.mjs walks the source tree so a new
// surface cannot skip them. Small and dependency-free: the header is in the
// first load.
// ============================================================

/** The pictures a student can pick: animals a vet student meets. */
export const PICTURES = Object.freeze([
  { emoji: '🐾', label: 'รอยเท้า' },
  { emoji: '🐶', label: 'สุนัข' },
  { emoji: '🐱', label: 'แมว' },
  { emoji: '🐰', label: 'กระต่าย' },
  { emoji: '🐹', label: 'แฮมสเตอร์' },
  { emoji: '🐴', label: 'ม้า' },
  { emoji: '🐮', label: 'วัว' },
  { emoji: '🐷', label: 'หมู' },
  { emoji: '🐑', label: 'แกะ' },
  { emoji: '🐐', label: 'แพะ' },
  { emoji: '🐔', label: 'ไก่' },
  { emoji: '🦆', label: 'เป็ด' },
  { emoji: '🐢', label: 'เต่า' },
  { emoji: '🐠', label: 'ปลา' },
  { emoji: '🦜', label: 'นกแก้ว' },
  { emoji: '🐍', label: 'งู' },
]);
export const DEFAULT_PICTURE = '🐾';
export const STAND_IN = 'นิสิต';
export const isPicture = (value) => PICTURES.some((p) => p.emoji === value);

// Invisible characters that let two names look the same, or reorder text.
export const INVISIBLE = /[\u0000-\u001f\u007f-\u009f­؜᠎​-‏‪-‮⁠-⁯﻿]/g;

/** A member's picture as drawn: one from the set, else the paw. */
export const shownPicture = (value) => (isPicture(value) ? value : DEFAULT_PICTURE);

// A Chula student number is 10 digits, a Thai phone number 9 or 10, a
// national id 13, and the same with its prefix cut is 7. So 7 or more digits
// (any script, \p{Nd}, after NFKC so full-width digits count), joined by at
// most one space, dot, dash or underscore between two digits ("081-234-5678",
// "6431.234.567"), are drawn as an id. Six or fewer stay ("ploy55555",
// "vet86 2567" is 862567). A new name is held to a stricter rule when it is
// chosen (public-identity.js).
export const ID_DIGITS = 7;
const JOINED = /(\p{Nd})[ ._-](?=\p{Nd})/gu;
const ID_RUN = new RegExp(`\\p{Nd}{${ID_DIGITS},}`, 'u');
export const looksLikeAnId = (value) => ID_RUN.test(String(value ?? '').normalize('NFKC').replace(JOINED, '$1'));

/** A member's name as drawn: no invisible or bidi characters, one space,
 *  and "นิสิต" for a blank name, a digit run long enough to be an id
 *  (looksLikeAnId) or anything that reads as an email or a web address. */
export function shownName(value, fallback = STAND_IN) {
  const n = String(value ?? '').normalize('NFKC').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  if (!n) return fallback;
  if (looksLikeAnId(n)) return fallback;
  if (/@|https?:|www\./i.test(n)) return fallback;
  return n;
}

/** `translate` for an element that holds a name as `shownName` draws it: the person's own words are never put
 *  into English, while the stand-in for a missing name is the app's word and is. */
export const nameWords = (value) => (shownName(value, '') ? 'no' : undefined);
