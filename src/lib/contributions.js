// ============================================================
// contributions — Q submission + review pipeline
// ============================================================
//
// Wraps the public.q_submissions / submission_reviews /
// contributor_reputation tables + 3 RPCs defined in migration
// q_contribution_workflow (2026-05-18).
//
// Quality strategy (Palm directive):
//   • Open submission (anyone with a vetmock account can submit)
//   • Strict 4-tier review:
//       TIER 0  auto-screen — DB function, lint + schema gates
//       TIER 1  peer review — 2 verified contributors must approve
//       TIER 2  founder final — Palm's review queue
//       TIER 3  observability — post-publish (out of scope here)
//   • Reputation gates upgrade path: contributor → verified → senior
//
// All RPCs use SECURITY DEFINER + locked search_path. Client only
// dispatches; auth.uid() is read inside the function.
// ============================================================

import { getSupabase } from './supabase.js';
import { isPlainObject, readStoredJson } from './stored-json.js';

// ─── Client-side pre-submission lint ───────────────────────────
// Mirrors the DB-side auto-screen so the contributor can fix issues
// BEFORE submitting. Keeps the same banned-word list as the
// scripts/lint-academic-safety.mjs subset that's most impactful.
const BANNED_PATTERNS = [
  { pattern: /โพย/g, rule: 'academic_safety', label: 'คำว่า "โพย": เลี่ยงใช้ "สรุป" แทน' },
  { pattern: /ออกตามนี้/gi, rule: 'academic_safety', label: '"ออกตามนี้": ใช้ "อิงแนวสอบ" แทน' },
  { pattern: /ตรงข้อสอบ/gi, rule: 'academic_safety', label: '"ตรงข้อสอบ": ใช้ "ตรงตามแนวสอบ" แทน' },
  { pattern: /ตรงเป๊ะ/gi, rule: 'academic_safety', label: '"ตรงเป๊ะ": ใช้ "ใกล้เคียง" แทน' },
  { pattern: /ข้อสอบรั่ว|ข้อสอบหลุด/gi, rule: 'academic_safety', label: 'คำส่อนัยรั่วสอบ: ใช้ "เอกสารบันทึกหลังสอบ"' },
  { pattern: /leaked exam/gi, rule: 'academic_safety', label: '"leaked exam": ใช้ "past-paper note"' },
  { pattern: /ซซดาวที่ออก/gi, rule: 'academic_safety', label: '"ซซดาวที่ออก": ใช้ "ซซดาวบันทึก" แทน' },
];

const SOURCE_TYPES = [
  { id: 'exam-past', label: 'ข้อสอบเก่า' },
  { id: 'slide', label: 'สไลด์อาจารย์' },
  { id: 'textbook', label: 'ตำรา' },
  { id: 'lecture-note', label: 'เลคเชอร์โน้ต' },
  { id: 'clinical-experience', label: 'ประสบการณ์คลินิก' },
  { id: 'other', label: 'อื่น ๆ' },
];

export const CONTRIBUTION_SOURCE_TYPES = SOURCE_TYPES;

export const letterOf = (i) => String.fromCharCode(65 + i);

// What a student has typed and not sent, kept on the device: a stray Back threw a whole question away.
export const CONTRIBUTION_DRAFT_KEY = 'vmx-contribute-draft';
const TYPED = ['q_text', 'explain_text', 'source_ref', 'contributor_note'];
const typed = (p) => TYPED.some((k) => p?.[k]?.trim?.()) || (p?.q_type === 'mcq' && p.options?.some((o) => o?.trim?.()));

export function loadContributionDraft() {
  const draft = readStoredJson(CONTRIBUTION_DRAFT_KEY, null, { accept: (v) => isPlainObject(v) && Array.isArray(v.options) });
  if (!draft || !typed(draft)) return null;
  return { ...draft, options: draft.options.slice(0, 6).map((o) => String(o ?? '')) };
}

export function saveContributionDraft(payload) {
  try {
    if (typed(payload)) globalThis.localStorage.setItem(CONTRIBUTION_DRAFT_KEY, JSON.stringify(payload));
    else globalThis.localStorage.removeItem(CONTRIBUTION_DRAFT_KEY);
  } catch { /* storage denied or full: the form still works */ }
}

// ─── Schema validation (client-mirrored from DB function) ──────
export function validateSubmission(p) {
  const errors = [];
  const warnings = [];

  if (!p.q_text || p.q_text.length < 10) errors.push({ field: 'q_text', msg: 'โจทย์ต้องยาวอย่างน้อย 10 ตัวอักษร' });
  if (p.q_text && p.q_text.length > 2000) errors.push({ field: 'q_text', msg: 'โจทย์ยาวเกิน 2000 ตัวอักษร' });

  if (!Array.isArray(p.options) || p.options.length < 2) errors.push({ field: 'options', msg: 'ต้องมีตัวเลือกอย่างน้อย 2 ข้อ' });
  if (Array.isArray(p.options) && p.options.length > 6) errors.push({ field: 'options', msg: 'ตัวเลือกไม่เกิน 6 ข้อ' });
  if (Array.isArray(p.options)) {
    p.options.forEach((o, i) => {
      if (!o || !o.trim()) errors.push({ field: `options[${i}]`, msg: `ตัวเลือก ${letterOf(i)} ยังว่าง` });
      // Length-bias check (warning, not blocker)
      if (i > 0 && p.options[0] && o && Math.abs(o.length - p.options[0].length) > 50) {
        warnings.push({ field: `options[${i}]`, msg: `ตัวเลือก ${letterOf(i)} ยาวหรือสั้นกว่า A มาก คนทำอาจเดาได้จากความยาว` });
      }
      // ★ + bold strip (info)
      if (o && /★|\*\*[^*]+\*\*|__[^_]+__/.test(o)) {
        warnings.push({ field: `options[${i}]`, msg: `ตัวเลือก ${letterOf(i)} มี ★ หรือตัวหนา ระบบจะตัดออก` });
      }
    });
  }

  if (typeof p.answer_idx !== 'number' || !Number.isInteger(p.answer_idx)) {
    errors.push({ field: 'answer_idx', msg: 'ต้องเลือกคำตอบที่ถูก' });
  } else if (Array.isArray(p.options) && (p.answer_idx < 0 || p.answer_idx >= p.options.length)) {
    errors.push({ field: 'answer_idx', msg: 'ต้องเลือกคำตอบที่ถูก' });
  }

  if (!p.explain_text || p.explain_text.length < 30) {
    errors.push({ field: 'explain_text', msg: 'อธิบายเฉลยอย่างน้อย 30 ตัวอักษร' });
  }

  if (!p.subject) errors.push({ field: 'subject', msg: 'เลือกวิชา' });
  if (!p.source_type) errors.push({ field: 'source_type', msg: 'ระบุประเภทแหล่งที่มา' });
  if (!p.source_ref || p.source_ref.length < 3) errors.push({ field: 'source_ref', msg: 'บอกแหล่งที่มา เช่น "สไลด์อาจารย์ สัปดาห์ 3 หน้า 12"' });

  // Banned-word scan across stem + options + explain
  const combined = [p.q_text, ...(p.options || []), p.explain_text]
    .filter(Boolean).join('\n');
  for (const b of BANNED_PATTERNS) {
    const matches = combined.match(b.pattern);
    if (matches && matches.length > 0) {
      errors.push({ field: 'academic_safety', msg: b.label, count: matches.length });
    }
  }

  return { errors, warnings, canSubmit: errors.length === 0 };
}

// ─── RPC wrappers ──────────────────────────────────────────────
export async function ensureContributorRow() {
  const supabase = await getSupabase();
  if (!supabase) return null;
  // A PostgREST builder is thenable but has no .catch(): chaining one threw a
  // TypeError here, and every load of the contribute screen failed with it.
  // A missing row must not block the two reads that follow, so it only warns.
  try {
    const { error } = await supabase.rpc('ensure_contributor_row');
    if (error) console.warn('[contribute] ensure_contributor_row', error.message);
  } catch (err) {
    console.warn('[contribute] ensure_contributor_row', err?.message || err);
  }
  return true;
}

export async function submitProposal(payload) {
  const supabase = await getSupabase();
  if (!supabase) throw new Error('NOT_SIGNED_IN');
  const { data, error } = await supabase.rpc('submit_q_proposal', { payload });
  if (error) throw error;
  return data; // returns new submission UUID
}

export async function castReviewVote({ submissionId, verdict, feedback }) {
  const supabase = await getSupabase();
  if (!supabase) throw new Error('NOT_SIGNED_IN');
  const { data, error } = await supabase.rpc('cast_review_vote', {
    sub_id: submissionId,
    verdict_val: verdict,
    feedback_val: feedback ?? null,
  });
  if (error) throw error;
  return data; // returns new status string
}

// ─── Fetchers ──────────────────────────────────────────────────
export async function fetchMyReputation() {
  const supabase = await getSupabase();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  // The error used to be destructured away, so a dropped connection came
  // back as `data: null` — indistinguishable from "this user has no
  // reputation row". Callers then read that as "not a reviewer", and the
  // review queue quietly refused to load for someone who is one, with no
  // error shown. Both call sites already wrap this in try/catch, so
  // throwing is what they were written to expect.
  const { data, error } = await supabase
    .from('contributor_reputation')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchMySubmissions(limit = 50) {
  const supabase = await getSupabase();
  if (!supabase) return [];
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from('q_submissions')
    .select('id, subject, topic, q_text, status, screen_log, rejection_reason, created_at, reviewed_at, approved_at')
    .eq('contributor_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limit);
  // Same rule as fetchMyReputation above: a failed read is not an empty
  // list. Returning [] here told a contributor with fifteen submissions in
  // review that they had never sent anything, and the caller's catch block
  // could never run because nothing was ever thrown.
  if (error) throw error;
  return data || [];
}

// Reviewers see in_peer_review (Tier 1) + palm_review (Tier 2 if founder)
export async function fetchReviewQueue({ founderOnly = false, limit = 50 } = {}) {
  const supabase = await getSupabase();
  if (!supabase) return [];
  let q = supabase
    .from('q_submissions')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(limit);
  q = founderOnly ? q.eq('status', 'palm_review') : q.in('status', ['in_peer_review', 'palm_review']);
  const { data, error } = await q;
  // ReviewQueueView wraps this in try/catch and owns a queueError state with
  // a Thai message; swallowing the error here meant that path was dead code
  // and a reviewer whose request failed saw "nothing pending" instead.
  if (error) throw error;
  return data || [];
}

export async function fetchSubmissionReviews(submissionId) {
  const supabase = await getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('submission_reviews')
    .select('id, reviewer_id, verdict, feedback, is_palm_review, created_at')
    .eq('submission_id', submissionId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchLeaderboard(limit = 20) {
  const supabase = await getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('contributor_reputation')
    .select('user_id, display_name, score, role, submissions_total, approved_count, reviews_done')
    .neq('role', 'banned')
    .order('score', { ascending: false })
    .order('approved_count', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

// ─── Status display helpers ────────────────────────────────────
// `icon` is a NavIcon name; `step` is how far along the way a question is (contribute's four steps); `ok` says how a
// question that has stopped ended.
export const STATUS_META = {
  draft: { label: 'ร่าง', color: 'var(--clr-ink-soft)', icon: 'note-written', step: 1 },
  submitted: { label: 'รอระบบคัดกรอง', color: 'var(--clr-ocean-text)', icon: 'clock', step: 1 },
  screen_failed: { label: 'ไม่ผ่านการคัดกรอง', color: 'var(--clr-rose-text)', icon: 'close', step: 1, ok: false },
  in_peer_review: { label: 'รอเพื่อนตรวจ', color: 'var(--clr-gold-text)', icon: 'users', step: 2 },
  peer_failed: { label: 'เพื่อนตรวจแล้วไม่ผ่าน', color: 'var(--clr-rose-text)', icon: 'close', step: 2, ok: false },
  palm_review: { label: 'รอทีมงานตรวจ', color: 'var(--clr-gold-text)', icon: 'clock', step: 3 },
  approved: { label: 'ผ่านแล้ว รอเข้าคลัง', color: 'var(--clr-sage-text)', icon: 'check', step: 4, ok: true },
  published: { label: 'อยู่ในคลังแล้ว', color: 'var(--clr-sage-text)', icon: 'check', step: 4, ok: true },
  rejected: { label: 'ไม่ผ่าน', color: 'var(--clr-rose-text)', icon: 'close', step: 3, ok: false },
};

export function statusMeta(status) {
  return STATUS_META[status] || { label: status, color: 'var(--clr-ink-soft)', icon: 'info', step: 1 };
}

export const ROLE_META = {
  // Text tokens, which hold 4.5:1 on the page and the card in every theme
  // (the old fixed sky blue was 2.2:1).
  contributor: { label: 'ผู้ส่งคำถาม', icon: 'note-written', color: 'var(--clr-ocean-text)' },
  verified: { label: 'ผู้ตรวจ', icon: 'check', color: 'var(--clr-sage-text)' },
  senior: { label: 'ผู้ตรวจอาวุโส', icon: 'star', color: 'var(--clr-gold-text)' },
  founder: { label: 'ทีมงาน', icon: 'trophy', color: 'var(--clr-rose-text)' },
  banned: { label: 'ถูกระงับ', icon: 'close', color: 'var(--clr-ink-soft)' },
};

export function isPalmFounder(rep) {
  return rep?.role === 'founder';
}
export function isReviewer(rep) {
  return ['verified', 'senior', 'founder'].includes(rep?.role || '');
}

// How hard a question is, 1 to 5, in words.
export const LEVELS = ['', 'ง่ายมาก', 'ง่าย', 'กลาง', 'ยาก', 'ยากมาก'];

/** When, as a reader would say it. */
export function relTime(iso) {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - then);
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'เมื่อสักครู่';
  if (m < 60) return `${m} นาทีที่แล้ว`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ชั่วโมงที่แล้ว`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} วันที่แล้ว`;
  return new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}
