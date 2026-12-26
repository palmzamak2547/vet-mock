// ============================================================
// page-layers.js: any page of any library document, as a picture, as text, as its figures
// ============================================================
// One document is one folder beside the slides of answer evidence, named by its
// file's hash (library_docs.sha256_16). scripts/page-layers.py makes it, and
// docs/PAGE-LAYERS.md says what is in it. A page is named by the pair
// (sha16, page) everywhere: the shelf, the reader, an answer, an article.
//
// The list of documents that have their folder is asked for once a tab, so no
// picture is asked for that is not there. Until it is here, offline and for a
// visitor outside the wall, a page has no picture and nothing is drawn. The
// list and a document's figures come through /api/evidence-pass (members only);
// the pictures themselves come straight from the edge.
import { evidenceBase, knownBase } from './evidence-base.js';

const SHA = /^[0-9a-f]{16}$/;
const CUT = 8;                          // the list keeps this much of each hash, end to end
let listed = null;                      // { base, has: Set } once the list is here
let listing = null;
const docs = new Map();                 // sha16 -> promise of its pages, or of null

const isPage = (n) => Number.isInteger(n) && n > 0;

async function asked(query, fetchImpl) {
  const { authHeader } = await import('./api-auth.js');
  const res = await fetchImpl(`/api/evidence-pass?pages=${query}`, { headers: await authHeader() });
  return res.ok ? (await res.json())?.pages : null;
}

/** The list as a set; anything that is not one (an error page, half a file) names no document. */
export function readDirectory(text) {
  const all = String(text || '').trim();
  if (!all || all.length % CUT || /[^0-9a-f]/.test(all)) return new Set();
  return new Set(all.match(/.{8}/g));
}

/** Asks which documents have their pages, once per address. Resolves to whether there is a list. */
export function loadPageLayers({ fetchImpl = globalThis.fetch, base = evidenceBase } = {}) {
  listing ||= (async () => {
    const at = await base();
    if (!at) return false;
    if (listed?.base === at) return true;
    const list = await asked('all', fetchImpl);
    if (typeof list !== 'string') return false;
    listed = { base: at, has: readDirectory(list) };
    return true;
  })().catch(() => false).finally(() => { listing = null; });
  return listing;
}

/** Whether this document's pages can be drawn now, without asking anyone. */
export function hasPages(sha16, { base = knownBase() } = {}) {
  return Boolean(SHA.test(String(sha16)) && base && listed?.base === base && listed.has.has(String(sha16).slice(0, CUT)));
}

/** The address of a page's picture: 'full' is 1280 px across, 'small' 320. Null when there is none to draw. */
export function pagePicture(sha16, page, size = 'full', { base = knownBase() } = {}) {
  if (!isPage(page) || !hasPages(sha16, { base })) return null;
  return `${base}/${sha16}/${size === 'small' ? 't' : 'p'}${String(page).padStart(3, '0')}.webp`;
}

/** A document's pages: [{ page, w, h, figures: [{x,y,w,h}], clean }], or null. Boxes are in thousandths of the page. */
export function documentPages(sha16, { fetchImpl = globalThis.fetch, base = knownBase() } = {}) {
  if (!hasPages(sha16, { base })) return Promise.resolve(null);
  if (!docs.has(sha16)) {
    docs.set(sha16, asked(sha16, fetchImpl).then((rec) => {
      if (rec?.v !== 1 || !Array.isArray(rec.p)) throw new Error('no pages');
      return rec.p.map(([w, h, figures, clean], i) => ({
        page: i + 1, w, h, clean: clean === true, figures: (figures || []).map(([x, y, fw, fh]) => ({ x, y, w: fw, h: fh })),
      }));
    }).catch(() => { docs.delete(sha16); return null; }));
  }
  return docs.get(sha16);
}

/** Tests start from an empty memory. */
export function resetPageLayers() { listed = null; listing = null; docs.clear(); }
