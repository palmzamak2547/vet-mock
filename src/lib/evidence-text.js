// Only pointers and a digest are bundled. Read the indexed text with the
// student's session, then check it still matches the reviewed passage.
export async function readIndexedExcerpt(ref, signal) {
  const { getSupabase } = await import('./supabase.js');
  const db = await getSupabase();
  if (!db || signal.aborted) return null;
  const { data, error } = await db.from('library_doc_pages').select('body')
    .eq('doc_id', ref.docId).eq('page', ref.page).abortSignal(signal).maybeSingle();
  if (error || !data?.body || signal.aborted) return null;
  return verifiedText(data.body, ref, signal);
}

export async function verifiedText(body, ref, signal) {
  const value = body.slice(ref.start, ref.start + ref.length);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  const hash = Array.from(digest.subarray(0, 8), (n) => n.toString(16).padStart(2, '0')).join('');
  return hash === ref.hash && !signal.aborted ? value : null;
}
