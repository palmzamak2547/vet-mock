// ============================================================
// page-layers.js: the pages of the library's documents, for the server
// ============================================================
// The same folder the browser draws from (docs/PAGE-LAYERS.md), read by the
// functions: which documents have it, the figures of one, the words of one, and
// the address of one page's picture for a model that reads pictures. Every
// caller has been through the wall already; the address itself is the grant, so
// it is never logged and never put in an answer to anyone but a member.
const HOST = 'https://slides.vetmock.com/';
const SHA = /^[0-9a-f]{16}$/;
const TIMEOUT_MS = 2500;

export function layersBase(env = process.env) {
  const base = String(env.EVIDENCE_BASE || '').replace(/\/+$/, '');
  return base.startsWith(HOST) ? base : null;
}

async function read(path, as, { env = process.env, fetchImpl = fetch } = {}) {
  const base = layersBase(env);
  if (!base) return null;
  try {
    const res = await fetchImpl(`${base}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return res.ok ? await res[as]() : null;
  } catch { return null; }   // a slow or missing folder is a page without its picture, never a failed request
}

/** The documents that have their pages: the first 8 characters of each hash, end to end. */
export const pageDirectory = (opts) => read('have.txt', 'text', opts);

/** The size of each page and the boxes of its figures: { v, n, p: [[w, h, figures, clean]] }. */
export const pageRecord = (sha16, opts) => (SHA.test(String(sha16)) ? read(`${sha16}/pages.json`, 'json', opts) : Promise.resolve(null));

/** The lines of one page in reading order: [{ x, y, w, h, words }], boxes in thousandths of the page. */
export async function pageLines(sha16, page, opts) {
  if (!SHA.test(String(sha16)) || !Number.isInteger(page) || page < 1) return null;
  const rec = await read(`${sha16}/text.json`, 'json', opts);
  const lines = rec?.v === 1 ? rec.p?.[page - 1] : null;
  return Array.isArray(lines) ? lines.map(([x, y, w, h, words]) => ({ x, y, w, h, words })) : null;
}

/** The address of a page's picture. */
export function pagePictureUrl(sha16, page, { env = process.env, small = false } = {}) {
  const base = layersBase(env);
  if (!base || !SHA.test(String(sha16)) || !Number.isInteger(page) || page < 1) return null;
  return `${base}/${sha16}/${small ? 't' : 'p'}${String(page).padStart(3, '0')}.webp`;
}
