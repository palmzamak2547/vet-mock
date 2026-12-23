// What a student typed into the form for a question of their own, ready to be kept: { parts } to keep, or
// { reason } to tell them. The form always shows four option rows, and a question with two answers was kept
// with C and D empty: two empty rows to tap in every set, and an empty row could be the key.

import { isPlainObject, readStoredJson } from './stored-json.js';

const text = (value) => String(value ?? '').trim();

/** The option rows that say something, and where the key is among them. */
function options(form) {
  const rows = (form.options || []).map((option, i) => ({ option, key: i === Number(form.answer) })).filter((row) => text(row.option));
  if (rows.length < 2) return { reason: 'ข้อแบบเลือกตอบต้องมีอย่างน้อย 2 ตัวเลือก' };
  const answer = rows.findIndex((row) => row.key);
  if (answer < 0) return { reason: 'ตัวเลือกที่ตั้งเป็นเฉลยยังไม่มีข้อความ' };
  return { parts: { options: rows.map((row) => row.option), answer } };
}

/** The key of each gap. One left empty between two others would move every key after it to the gap before. */
function blanks(form) {
  const keys = (form.blanks || []).map(text);
  while (keys.length && !keys.at(-1)) keys.pop();
  const empty = keys.indexOf('');
  if (empty >= 0) return { reason: `ช่องที่ ${empty + 1} ยังไม่มีคำตอบ` };
  return { parts: { blanks: keys } };
}

/** Whole pairs. One with a single side written is asked about: it was dropped without a word. */
function pairs(form) {
  const rows = form.pairs || [];
  const half = rows.findIndex((pair) => Boolean(text(pair.left)) !== Boolean(text(pair.right)));
  if (half >= 0) return { reason: `คู่ที่ ${half + 1} ยังใส่ไม่ครบสองด้าน` };
  return {
    parts: {
      pairs: rows.filter((pair) => text(pair.left)),
      distractors: (form.distractors || []).map(text).filter(Boolean),
    },
  };
}

export function ownQuestionParts(form) {
  if (form.type === 'mcq') return options(form);
  if (form.type === 'tf') return { parts: { answer: form.answer === true || form.answer === 'true' } };
  if (form.type === 'fill') return blanks(form);
  if (form.type === 'match') return pairs(form);
  return { parts: {} };
}

/** The four rows the form shows, with what is kept in the first of them. */
export const optionRows = (kept) => [...(Array.isArray(kept) ? kept : []), '', '', '', ''].slice(0, Math.max(4, kept?.length || 0));

// ── A question typed and not yet kept ──
// A tap on Back, or a phone that reloads the page behind another app, emptied the form. What is typed stays in
// this tab until it is saved or thrown away; `owner` keeps one account's words out of another's form.
export const OWN_QUESTION_DRAFT_KEY = 'vmx-own-question-draft';
const tabStorage = () => { try { return globalThis.window?.sessionStorage; } catch { return undefined; } };

/** { form, id } of the unsaved question, or null. `questions` are the kept ones: an edit of one since deleted is not offered. */
export function loadOwnQuestionDraft(owner, questions, storage = tabStorage()) {
  const kept = readStoredJson(OWN_QUESTION_DRAFT_KEY, null, { storage, accept: (v) => isPlainObject(v) && isPlainObject(v.form) });
  if (!kept || kept.owner !== (owner ?? null)) return null;
  if (kept.id !== null && !questions.some((q) => q.id === kept.id)) return null;
  return { form: kept.form, id: kept.id };
}

/** Keeps the draft; `form` null forgets it. */
export function saveOwnQuestionDraft(owner, form, id = null, storage = tabStorage()) {
  try {
    if (form) storage?.setItem(OWN_QUESTION_DRAFT_KEY, JSON.stringify({ owner: owner ?? null, id, form }));
    else storage?.removeItem(OWN_QUESTION_DRAFT_KEY);
  } catch { /* storage off or full: the form still works */ }
}
