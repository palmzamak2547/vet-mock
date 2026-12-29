// ============================================================
// omni-sources.js — async sources for the AI Search overlay
// ============================================================
// CommandPalette's static index (features, subjects, exams, questions,
// flashcards, notes) is built synchronously from data the app already
// holds. These sources arrive while the palette is already open, and the
// UI streams them in group by group. Imported by the palette itself they
// were 140 KB (gzip) the box waited for before it showed a single row.
//
//   library — the 1,496-doc course shelf, straight from Supabase. The
//             entries carry the full row so a hit can open the PDF
//             reader directly, not just navigate to the shelf.
//   drugs   — the 57-drug dose database. Small, but it lives in the
//             calculator's chunk, not the palette's, so it loads the
//             same lazy way. The dose card reads the drugs from here too.
//   wiki, clips, lecturers — VetWiki's titles, the clips and the names.
//
// Each source caches per session and drops its cache on the same
// 'vmx-palette-invalidate' event the static index listens to, so the
// search always follows the data without anyone maintaining an index.

import { getLibraryCatalog, subjectMeta, formatBytes, indexDocs } from './library.js';
import { searchKey } from './search-key.js';
import { FEATURE_FLAGS } from './feature-registry.js';
import { importFresh } from './chunk-error.js';

const cache = new Map(); // sourceId → entries[]
let cacheEpoch = 0;
const invalidate = () => { cacheEpoch++; cache.clear(); };

if (typeof window !== 'undefined') {
  window.addEventListener('vmx-palette-invalidate', invalidate);
  window.addEventListener('vmx-library-auth-changed', invalidate);
}

// Folded the way the palette folds its own rows, the label first.
function lowered(entry) {
  const labelLc = searchKey(entry.label);
  return { ...entry, _labelLc: labelLc, _hayLc: labelLc + ' ' + searchKey(entry.kw) };
}

/** Pure mapper — exported for tests. */
export function libraryDocEntry(doc) {
  const meta = subjectMeta(doc.subject);
  const subjectName = meta?.name || doc.subject || '';
  const hint = [
    subjectName,
    doc.year != null ? `ปี ${doc.year}` : null,
    doc.description || null,
    formatBytes(doc.byte_size) || null,
  ].filter(Boolean).join(', ');
  return {
    ...lowered({
      type: 'library-doc',
      payload: doc,
      label: doc.title,
      hint,
      kw: [subjectName, meta?.name_en, meta?.code, doc.subject, doc.description, 'library เอกสาร คลัง ชีท สไลด์']
        .filter(Boolean).join(' '),
    }),
    // The shelf's own search text for this document (LibraryView searches
    // indexDocs), without the words above that every entry carries: a count
    // offered for the shelf is the count the shelf will list.
    _shelfLc: indexDocs([doc])[0]?._hayLc || '',
  };
}

export function drugEntry(drug) {
  return {
    ...lowered({
      type: 'drug',
      payload: { id: drug.id },
      label: drug.generic,
      hint: [drug.category, drug.indication].filter(Boolean).join(', '),
      kw: [drug.generic, drug.brand, drug.category, drug.indication, 'drug dose ยา ขนาดยา']
        .filter(Boolean).join(' '),
    }),
    about: drug,
  };
}

/** A clip of the course's shelf. The row opens that clip. */
const clipEntry = (s) => lowered({
  type: 'summary',
  payload: s.videoId ? { videoId: s.videoId, subject: s.subject || null } : null,
  label: s.title,
  hint: `สรุปคลิป, ${(s.subject || '').toUpperCase()}`,
  kw: `${s.title} ${s.subject || ''} ${s.instructor || ''} summary สรุป คลิป`,
});

const lecturerEntry = (ins) => lowered({
  type: 'instructor',
  payload: ins,
  label: `อ. ${ins.nameTh || ins.nameEn}`,
  hint: `${ins.nameEn}, ${(ins.subjects || []).join('/').toUpperCase()}`,
  kw: `${ins.nameEn} ${ins.nameTh || ''} ${(ins.aliases || []).join(' ')} ${ins.position || ''} ${(ins.areas || []).join(' ')} instructor faculty อาจารย์`,
});

/** An article of VetWiki. The summary is searched too, so Thai words reach a title in English. */
const wikiEntry = (t) => ({
  ...lowered({
    type: 'wiki',
    payload: { subject: t.subject, topic: t.topic },
    label: t.title,
    hint: 'VetWiki, บอกที่มาได้ทุกส่วน',
    kw: `vetwiki wiki ${t.title} ${t.summary || ''} ${t.subject} ${t.topic}`,
  }),
  about: t,
});

/** A word of the glossary page (src/lib/words.js): its Thai name under it, its other names and its meaning searched too. */
const wordEntry = (word, thai) => lowered({
  type: 'word',
  payload: { id: word.id },
  label: word.term,
  hint: thai || 'คลังศัพท์',
  kw: `${word.also.join(' ')} ${thai} ${word.meanings.map((m) => m.short || '').join(' ')}`,
});

const source = (id, label, rows) => ({
  id,
  label,
  /** The rows, if they are here already: a box opened again shows them from its first frame. */
  now: () => cache.get(id),
  async load() {
    if (cache.has(id)) return cache.get(id);
    const epoch = cacheEpoch;
    const entries = await rows();
    if (epoch !== cacheEpoch) return this.load();
    cache.set(id, entries);
    return entries;
  },
});

export const OMNI_SOURCES = [
  // getLibraryCatalog resolves { docs, configured }, the same contract LibraryView consumes.
  source('library', 'คลังเอกสาร', async () => ((await getLibraryCatalog()).docs || []).map(libraryDocEntry)),
  source('drugs', 'ขนาดยา', async () => (await importFresh(() => import('../data/vet-drug-database.js'))).VET_DRUGS.map(drugEntry)),
  source('wiki', 'VetWiki', async () => (FEATURE_FLAGS.VETWIKI_ENABLED === false ? []
    : (await importFresh(() => import('./vetwiki/registry.js'))).listTopics().map(wikiEntry))),
  source('clips', 'สรุปคลิป', async () => Object.values((await importFresh(() => import('../data/video-summaries-meta.js'))).VIDEO_META)
    .filter((s) => s?.title).map(clipEntry)),
  source('words', 'คลังศัพท์', async () => {
    const { WORDS, thaiOf } = await importFresh(() => import('./words.js'));
    return WORDS.map((word) => wordEntry(word, thaiOf(word)));
  }),
  // The name index, not the directory: instructors.js carries every profile's papers and loads when a profile opens.
  source('lecturers', 'อาจารย์', async () => (await importFresh(() => import('../data/instructor-index.js'))).INSTRUCTOR_INDEX.map(lecturerEntry)),
];
