// A reviewed slide image already embedded in a member library PDF. Fetching its
// byte range uses the same access check as opening the book and transfers only
// the excerpt. Never display bytes from a different edition or a whole book.
import { authHeader } from './api-auth.js';

const signed = new Map();
export const forgetExcerptLinks = () => signed.clear();

export function bookLink(book, fetchImpl) {
  const hit = signed.get(book.slug);
  if (hit && Date.now() < hit.until) return hit.job;
  const entry = { until: Date.now() + 60_000 };
  entry.job = (async () => {
    const res = await fetchImpl(`/api/library-file?slug=${encodeURIComponent(book.slug)}`, { headers: await authHeader() });
    if (!res.ok) throw new Error('library');
    const { url, mime, byteSize, expiresIn } = await res.json();
    if (!url || mime !== 'application/pdf' || byteSize !== book.size) throw new Error('edition');
    entry.until = Date.now() + Math.min(60, Math.max(0, (expiresIn || 0) - 10)) * 1000;
    return url;
  })().catch((error) => {
    if (signed.get(book.slug) === entry) signed.delete(book.slug);
    throw error;
  });
  signed.set(book.slug, entry);
  return entry.job;
}

export async function loadExcerpt(clip, signal, fetchImpl = fetch) {
  const { book, offset, length, hash } = clip;
  const end = offset + length - 1;
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(length) || length < 4 || end >= book.size) throw new Error('range');
  const url = await bookLink(book, fetchImpl);
  const res = await fetchImpl(url, { signal, headers: { Range: `bytes=${offset}-${end}` }, cache: 'no-store' });
  if (res.status !== 206) {
    await res.body?.cancel();
    if (res.status === 401 || res.status === 403) signed.delete(book.slug);
    throw new Error('range');
  }
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength !== length) throw new Error('length');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest.subarray(0, 8), (n) => n.toString(16).padStart(2, '0')).join('');
  if (actual !== hash) throw new Error('edition');
  return new Blob([bytes], { type: 'image/jpeg' });
}
