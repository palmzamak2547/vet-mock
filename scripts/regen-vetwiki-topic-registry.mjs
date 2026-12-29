// Generate the browser-light VetWiki topic catalog from the canonical note
// corpus. The full VetWiki index is intentionally a build-time dependency
// here: browser callers import the generated catalog instead, so checking
// article availability never downloads verification/source payloads.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Line endings normalised before comparing. Git checks these files out
// with CRLF on Windows while the generator writes LF, so a byte-for-byte
// comparison called the file STALE on every Windows machine until someone
// regenerated locally — and then called it stale again after the next
// checkout. Same shape as the localeCompare collation bug this file
// already documents: a check that is red for reasons unrelated to its
// subject teaches people to ignore it.
const eol = (s) => String(s).replace(/\r\n/g, '\n');


const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src/lib/vetwiki/topic-registry.generated.js');
// The slim companion: topic ids only. Views that merely ask "is there an
// article for this question" (results, review, spaced repetition) import
// it instead of the full catalog, which carries titles and section lists
// they never render — and which Home prefetches on their behalf.
const OUT_KEYS = path.join(ROOT, 'src/lib/vetwiki/topic-keys.generated.js');
// The shelves' numbers and cloth (scripts/lib/vetwiki-shelf.mjs): what the
// index shows without loading a single article.
const OUT_SHELF = path.join(ROOT, 'src/lib/vetwiki/shelf.generated.js');
// The volumes beside them: notes in paper, picture books.
const OUT_MORE = path.join(ROOT, 'src/lib/vetwiki/shelf-more.generated.js');
const OUT_PLATES = path.join(ROOT, 'src/lib/vetwiki/shelf-plates.generated.js');
const CHECK = process.argv.includes('--check');

const { listTopics, loadTopic, provenanceSummary } = await import(
  new URL(`../src/lib/vetwiki/index.js?registry=${Date.now()}`, import.meta.url).href
);
const { SUBJECT_COVERS } = await import(new URL('../src/data/subject-covers.js', import.meta.url).href);
const { buildShelf } = await import(new URL('./lib/vetwiki-shelf.mjs', import.meta.url).href);
const { yearForSubject } = await import(new URL('../src/data/curriculum.js', import.meta.url).href);

const topics = listTopics();
const output = `// ============================================================
// VetWiki topic registry -- GENERATED, do not hand-edit
// ============================================================
// Source: the canonical note corpus exposed by ./index.js.
// Regenerate with: node scripts/regen-vetwiki-topic-registry.mjs

export const VETWIKI_TOPICS = ${JSON.stringify(topics, null, 2)};

export default VETWIKI_TOPICS;
`;
const keysOutput = `// ============================================================
// VetWiki topic keys -- GENERATED, do not hand-edit
// ============================================================
// The ids from topic-registry.generated.js and nothing else, for callers
// that only check whether an article exists. Regenerated together with the
// registry by node scripts/regen-vetwiki-topic-registry.mjs.

export const VETWIKI_TOPIC_KEYS = ${JSON.stringify(topics.map((t) => t.id), null, 2)};
`;

// A shelf is a year: the cloth only has to part from the subjects beside it.
// Subjects with notes and no article yet stand in the list only (lib/vetwiki/notes-only.js): a book goes on a shelf
// when the whole of it has been checked. Written here so the index never loads a note.
const { SUBJECTS_WITH_NOTES } = await import(new URL('../src/data/notes-registry.generated.js', import.meta.url).href);
const checked = new Set(topics.map((t) => t.subject));
const notesOnly = [...SUBJECTS_WITH_NOTES].filter((id) => !checked.has(id)).sort();
const shelf = buildShelf({ topics, loadTopic, provenanceSummary, covers: SUBJECT_COVERS, shelfOf: yearForSubject });
// The picture books: what each holds is counted from its own table.
const { ROWS, SHELVES, countOf, noteOf, thumbSrc } = await import(new URL('../src/lib/tissues.js', import.meta.url).href);
const { FILM_CASES } = await import(new URL('../src/data/film-cases.js', import.meta.url).href);
const { ATLAS_CATALOG } = await import(new URL('../src/data/atlas-catalog.js', import.meta.url).href);
const { SHEETS } = await import(new URL('../src/data/drawing-sheets.generated.js', import.meta.url).href);
const covers = { tissues: 'liver', microbes: 'trypanosoma', lesions: 'toxoplasma-brain', specimens: 'real-heart' };
const pictureBooks = [
  ...SHELVES.map((one) => ({ id: one.id, view: 'tissues', path: `/app/tissues#${one.id}`, th: one.th, count: countOf(one), unit: 'ภาพ',
    cover: thumbSrc(one.rows.find((row) => row.id === covers[one.id]).pictures[0]).slice(1) })),
  { id: 'films', view: 'lab', path: '/#lab', th: 'ฟิล์มจริง', count: FILM_CASES.length, unit: 'เคส', cover: `figures/film/${FILM_CASES[0].id}-s.webp` },
  { id: 'atlas', view: 'atlas', path: '/app/atlas', th: 'Atlas สามมิติ', count: ATLAS_CATALOG.length, unit: 'ตัวอย่าง', cover: SHEETS.find((sheet) => sheet.id === 'dog-skull').small.slice(1) },
];
// Pictures of the library that a subject's own notes tell of: at most six, one of each kind first.
const plates = {};
for (const id of Object.keys(shelf.subjects)) {
  const rows = ROWS.filter((row) => row.pictures.some((picture) => noteOf(row, picture)?.subject === id));
  const kinds = [...Map.groupBy(rows, (row) => row.group).values()];
  const some = [...kinds.map(([row]) => row), ...kinds.flatMap((kind) => kind.slice(1))].slice(0, 6);
  if (some.length) plates[id] = some.map((row) => [row.id, row.th, thumbSrc(row.pictures.find((picture) => noteOf(row, picture)?.subject === id)).slice('/figures/tissues/'.length)]);
}
const moreOutput = `// Written by npm run regen:wiki-registry. Do not edit.
// PICTURE_BOOKS: the site's collections of real pictures, each counted from its own table.
// PLATE_COUNTS: how many pictures of the library a pulled-out volume shows (PLATES in shelf-plates.generated.js).
export const PLATE_COUNTS = ${JSON.stringify(Object.fromEntries(Object.entries(plates).map(([id, list]) => [id, list.length])))};

export const PICTURE_BOOKS = [\n${pictureBooks.map((book) => `  ${JSON.stringify(book)},`).join('\n')}\n];
`;
const platesOutput = `// Written by npm run regen:wiki-registry. Do not edit.
// Fetched when a volume is pulled out: the pictures of the library that belong to it, [row, name, file in /figures/tissues].
export const PLATES = {\n${Object.entries(plates).map(([id, list]) => `  ${JSON.stringify(id)}: ${JSON.stringify(list)},`).join('\n')}\n};
`;
const shelfOutput = `// ============================================================
// VetWiki shelves -- GENERATED, do not hand-edit
// ============================================================
// Written by npm run regen:wiki-registry, with the topic registry.
// Per subject: topics, sections, checked points, conflicts, the newest check
// and the spine cloth; in total: the masthead's figures. Counted by
// scripts/lib/vetwiki-shelf.mjs the way stats.mjs counts the inventory.

export const SHELF_TOTALS = ${JSON.stringify(shelf.totals, null, 2)};

export const SHELF_SUBJECTS = ${JSON.stringify(shelf.subjects, null, 2)};

// Per topic: [[topic, sources both cite], ...], the end of an article's
// "อ้างแหล่งเดียวกัน" (at least two shared, four topics at most).
export const SHELF_RELATED = ${JSON.stringify(shelf.related)};

// Subjects with notes and no shelf: listed in the index, opened in the notes reader.
export const NOTES_ONLY_SUBJECTS = ${JSON.stringify(notesOnly)};
`;

if (CHECK) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  const currentKeys = fs.existsSync(OUT_KEYS) ? fs.readFileSync(OUT_KEYS, 'utf8') : '';
  const currentShelf = fs.existsSync(OUT_SHELF) ? fs.readFileSync(OUT_SHELF, 'utf8') : '';
  const stale = ([file, text]) => eol(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '') !== eol(text);
  if (eol(current) !== eol(output) || eol(currentKeys) !== eol(keysOutput) || eol(currentShelf) !== eol(shelfOutput)
    || [[OUT_MORE, moreOutput], [OUT_PLATES, platesOutput]].some(stale)) {
    console.error('VetWiki topic registry is stale. Run node scripts/regen-vetwiki-topic-registry.mjs');
    process.exit(1);
  }
  console.log(`VetWiki topic registry is current (${topics.length} topics)`);
} else {
  fs.writeFileSync(OUT, output, 'utf8');
  fs.writeFileSync(OUT_KEYS, keysOutput, 'utf8');
  fs.writeFileSync(OUT_SHELF, shelfOutput, 'utf8');
  fs.writeFileSync(OUT_MORE, moreOutput, 'utf8');
  fs.writeFileSync(OUT_PLATES, platesOutput, 'utf8');
  console.log(`Wrote ${path.relative(ROOT, OUT)}, ${path.relative(ROOT, OUT_KEYS)} and ${path.relative(ROOT, OUT_SHELF)} (${topics.length} topics)`);
}
