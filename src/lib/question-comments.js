import { getSupabase } from './supabase.js';
import { thaiError } from './errors.js';

// The discussion under a question (components/QComments.jsx). Apart from api.js, which every visit downloads: a thread is
// opened on the page of answers only.
// q_comments uses compound key (q_subject, q_id) since Q ids alone
// aren't unique across the bank (known dupe-ID issue, see vault).

export async function listQComments(qSubject, qId) {
  const supabase = await getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('q_comments')
    .select('id, q_subject, q_id, user_id, body, parent_id, created_at, updated_at, profiles ( username, avatar_emoji )')
    .eq('q_subject', qSubject)
    .eq('q_id', qId)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) {
    // Returning [] here made a dropped connection read as an empty thread
    // (ยังไม่มีความเห็น) and let a failed background refetch wipe a thread
    // that was already on screen. Reject with a Thai message instead, so
    // the caller can show it as-is and keep what it already has.
    console.warn('[qcomments] list failed:', error.message);
    throw new Error(thaiError(error, 'โหลดความเห็นไม่สำเร็จ ลองใหม่อีกครั้ง'));
  }
  return data || [];
}

export async function postQComment(qSubject, qId, body, userId, parentId = null) {
  const supabase = await getSupabase();
  if (!supabase) throw new Error('ต้อง login ก่อน');
  try { await supabase.rpc('ensure_profile'); } catch { /* the insert says what is wrong */ }
  const text = String(body || '').trim();
  if (!text) throw new Error('ข้อความว่าง');
  if (text.length > 2000) throw new Error('ยาวเกิน 2000 ตัวอักษร');
  const { data, error } = await supabase
    .from('q_comments')
    .insert({ q_subject: qSubject, q_id: qId, user_id: userId, body: text, parent_id: parentId })
    .select('id, q_subject, q_id, user_id, body, parent_id, created_at, updated_at, profiles ( username, avatar_emoji )')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteQComment(commentId) {
  const supabase = await getSupabase();
  if (!supabase) throw new Error('ต้อง login ก่อน');
  const { error } = await supabase.from('q_comments').delete().eq('id', commentId);
  if (error) throw error;
}

// Subscribe to live comment changes for a single question. Returns the
// channel so the caller can `.unsubscribe()` on cleanup.
export async function subscribeQComments(qSubject, qId, onEvent) {
  const supabase = await getSupabase();
  if (!supabase) return null;
  const channel = supabase
    .channel(`qc:${qSubject}:${qId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'q_comments', filter: `q_subject=eq.${qSubject}` },
      (payload) => {
        // A DELETE on an RLS table carries only the primary key, so it has no
        // q_id to match; it is handled by the unfiltered listener below.
        if (payload.eventType === 'DELETE') return;
        // Server-side filter only narrows by subject — final filter on q_id
        // happens here so we don't depend on multi-column filter syntax.
        const row = payload.new || payload.old;
        if (!row || row.q_id !== qId) return;
        if (payload.eventType !== 'INSERT') { onEvent(payload); return; }
        // The realtime row has no profiles join, so a classmate's new comment
        // drew as "ผู้ใช้ 🐾" until a reload. Read it back with its author.
        // A row that is already gone (posted then deleted) is not shown.
        supabase.from('q_comments')
          .select('id, q_subject, q_id, user_id, body, parent_id, created_at, updated_at, profiles ( username, avatar_emoji )')
          .eq('id', row.id)
          .maybeSingle()
          .then(({ data, error }) => {
            if (error) { onEvent(payload); return; }
            if (data) onEvent({ ...payload, new: data });
          }, () => onEvent(payload));
      },
    )
    // Realtime cannot evaluate a column filter on a DELETE (the old row holds
    // only the key), so deletions are heard unfiltered and matched by id in
    // the thread, which ignores ids it does not hold.
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'q_comments' },
      (payload) => { if (payload?.old?.id != null) onEvent(payload); },
    )
    .subscribe();
  return channel;
}
