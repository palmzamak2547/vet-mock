// ============================================================
// source-id.mjs: one registry id, one document
// ============================================================
// The ingest pass used to name a guideline by its organisation and year alone
// (`guide-world-organisation-for-2021`). An organisation publishes more than
// one document a year, so the second chapter took the id of the first: its own
// title and address were never written down, and 245 references in VetWiki
// opened another document (5.347.0). An id now stands for one document, and a
// second one of the same organisation and year gets its own.
// ============================================================

import { createHash } from 'node:crypto';

const slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const words = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const link = (u) => String(u || '').trim().toLowerCase()
  .replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[#?].*$/, '').replace(/\/+$/, '');

/** Two records of one document: the same identifier, else the same address,
 *  else (where one of them has no address) the same title. */
export function sameDocument(a, b) {
  if (a.pmid && b.pmid) return String(a.pmid) === String(b.pmid);
  if (a.doi && b.doi) return String(a.doi).toLowerCase() === String(b.doi).toLowerCase();
  if (a.url && b.url) return link(a.url) === link(b.url);
  return words(a.title) !== '' && words(a.title) === words(b.title);
}

function baseId({ pmid, doi, organization, year }) {
  if (pmid) return `pmid-${pmid}`;
  if (doi) return `doi-${String(doi).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`.slice(0, 52);
  return `guide-${String(organization || 'org').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 22)}-${year || 'na'}`;
}

/**
 * The id a document is registered under.
 * @param {{pmid?: string, doi?: string, url?: string, title: string, organization?: string, year?: number|string}} doc
 * @param {(id: string) => object|null|undefined} lookup what already stands under an id
 */
export function sourceIdFor(doc, lookup) {
  const base = baseId(doc);
  const mark = createHash('sha1').update(link(doc.url) || words(doc.title)).digest('hex').slice(0, 6);
  const own = [slug(doc.title).slice(-28).replace(/^-+/, ''), mark].filter(Boolean).join('-');
  for (const id of [base, `${base}-${own}`]) {
    const there = lookup(id);
    if (!there || sameDocument(there, doc)) return id;
  }
  throw new Error(`${base}-${own} already stands for another document: ${doc.title}`);
}
