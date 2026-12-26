// ink-drafts.js: what a student has written by hand and not yet turned into text.
//
// It stays with its question while the set is open: over a move to the next question and back, a pad that is
// closed, a page the phone threw away to open the camera. It lives in this tab only (sessionStorage), and a new
// set starts with clean paper. A draft is { w, strokes }: the paper's width in CSS px when the first line was
// written, and lines of [x, y, width] in the same measure.
import { readStoredJson } from './stored-json.js';

export const INK_KEY = 'vmx-ink';
const store = () => { try { return globalThis.sessionStorage || null; } catch { return null; } };
const sound = (d) => d && d.w > 0 && Array.isArray(d.strokes) && d.strokes.length > 0
  && d.strokes.every((s) => Array.isArray(s) && s.length > 0 && s.every((p) => Array.isArray(p) && p.length >= 3 && p.every(Number.isFinite)));
const readAll = () => readStoredJson(INK_KEY, {}, { accept: (v) => typeof v === 'object' && !Array.isArray(v), storage: store() });

// Ink is written a moment after the hand rests, not between two strokes. Whoever asks before that gets it all the same.
const soon = new Map();
let timer = 0;
/** Keeps the question's ink once the hand rests. */
export function keepInkSoon(id, draft) {
  soon.set(id, draft);
  clearTimeout(timer);
  timer = setTimeout(settleInk, 250);
}
/** Writes what still waits for that moment. */
export function settleInk() {
  clearTimeout(timer);
  const waiting = [...soon];
  soon.clear();
  for (const [id, draft] of waiting) keepInk(id, draft);
}

/** The question's ink, or null. */
export function inkDraft(id) {
  settleInk();
  const draft = readAll()[id];
  return sound(draft) ? draft : null;
}

/** Keeps the question's ink; with no strokes the question is forgotten. */
export function keepInk(id, draft) {
  const all = readAll();
  if (draft?.strokes?.length) {
    const tenth = (n) => Math.round(n * 10) / 10;
    all[id] = { w: draft.w, strokes: draft.strokes.map((s) => s.map((p) => p.map(tenth))) };
  } else if (id in all) delete all[id];
  else return;
  try { store()?.setItem(INK_KEY, JSON.stringify(all)); } catch { /* full or refused: the pad still holds it */ }
}

/** Which of these questions have ink that never became text. */
export function inkWaiting(ids) {
  settleInk();
  const all = readAll();
  return ids.filter((id) => sound(all[id]));
}

/** A new set starts with clean paper. */
export function dropInk() {
  soon.clear();
  try { store()?.removeItem(INK_KEY); } catch { /* nothing kept */ }
}
