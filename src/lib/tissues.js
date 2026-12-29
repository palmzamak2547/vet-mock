// What the picture library, its naming round and the pictures under the notes ask of src/data/tissues.js,
// src/data/microbes.js, src/data/lesions.js and src/data/specimens.js. Plain sums over the data, so scripts and tests read the same answers.
import { GROUPS, NOT_TOGETHER, TISSUES } from '../data/tissues.js';
import { MICROBE_GROUPS, MICROBES, MICROBES_APART, sourceOf as printedIn } from '../data/microbes.js';
import { LESION_GROUPS, LESIONS, LESIONS_APART, sourceOf as paperOf } from '../data/lesions.js';
import { SPECIMEN_GROUPS, SPECIMENS, SPECIMENS_APART, sourceOf as keptBy } from '../data/specimens.js';
import { slideImageSize } from '../data/slide-image-sizes.generated.js';

// A picture from outside has a folder of its own, and the room shows it with its animal and where it comes from. The
// microbes mix both: a larger picture out of a paper before the slide's own.
const OUTSIDE = /^(?:lesions|microbes|specimens)\//;
const sourced = (rows, sourceOf) => rows.map((row) => ({ ...row, pictures: row.pictures.map((picture) => (OUTSIDE.test(picture.at) ? { animal: row.animal, ...picture, source: sourceOf(picture) } : picture)) }));

const SLIDES = 'ภาพจริงจากสไลด์ที่ใช้เรียน';
/** The shelves of the library. A new one needs its rows, its groups and a line here; `cover`: three rows for its door; `from`: where its pictures come from; `outside`: not out of our own slides, so a row may have no note. */
export const SHELVES = [
  { id: 'tissues', th: 'เนื้อเยื่อ', en: 'Tissues', groups: GROUPS, rows: TISSUES, cover: ['liver', 'cerebellum', 'thick-skin'], from: SLIDES },
  { id: 'microbes', th: 'เชื้อและปรสิต', en: 'Microbes and parasites', groups: MICROBE_GROUPS, rows: sourced(MICROBES, printedIn), cover: ['trypanosoma', 'aspergillus', 'citrate'], from: 'ภาพจริงจากสไลด์ที่ใช้เรียนและงานวิจัย' },
  { id: 'lesions', th: 'พยาธิวิทยา', en: 'Pathology', groups: LESION_GROUPS, rows: sourced(LESIONS, paperOf), cover: ['papilloma', 'tuberculosis', 'toxoplasma-brain'], from: 'ภาพจริงจากงานวิจัยทางสัตวแพทย์', outside: true },
  { id: 'specimens', th: 'อวัยวะจริง', en: 'Specimens', groups: SPECIMEN_GROUPS, rows: sourced(SPECIMENS, keptBy), cover: ['real-heart-open', 'real-brain-slices', 'real-lungs-cast'], from: 'ชิ้นส่วนจริงจากพิพิธภัณฑ์กายวิภาคสัตว์ FMVZ USP และงานวิจัย', outside: true },
];
export const ROWS = SHELVES.flatMap((shelf) => shelf.rows);
const SHELF_OF = new Map(SHELVES.flatMap((shelf) => shelf.rows.map((row) => [row.id, shelf])));
export const shelfOf = (id) => SHELF_OF.get(id) || null;
export const countOf = ({ rows }) => rows.reduce((sum, row) => sum + row.pictures.length, 0);

// The histology rows name a deck without its course ("epithelium"), the others in full ("parasit-1--lect-8").
const courseOf = (deck) => (deck.includes('--') ? `vet-${deck.split('--')[0]}` : 'vet-histo');
const topicOf = (deck) => (deck.includes('--') ? deck : `histo--${deck}`);
export const pictureSrc = ({ at }) => (OUTSIDE.test(at) ? `/figures/${at}.webp` : `/figures/${courseOf(at)}/${topicOf(at)}.webp`);
export const thumbSrc = ({ at }) => `/figures/tissues/${at.replace('/', '-')}.webp`;
/** A picture as the room and the round draw it. */
export function itemOf(picture) {
  const src = pictureSrc(picture), [width, height] = picture.size || slideImageSize(src) || [1400, 730];
  return { src, thumb: thumbSrc(picture), width, height, picture };
}
/** Where the words about a picture stand: { subject, topic, heading }, or null for a row no note tells of. */
export const noteOf = (tissue, picture) => {
  if (tissue.read) { const [subject, topic, heading] = tissue.read; return { subject, topic, heading }; }
  if (!tissue.note) return null;
  const [deck, heading] = picture?.under || tissue.note;
  return { subject: courseOf(deck), topic: topicOf(deck), heading };
};
/** The address that opens the library at one tissue. */
export const tissuePath = (id) => `/app/tissues#${id}`;

const PLACES = new Map(ROWS.flatMap((tissue) => tissue.pictures.map((picture, index) => [pictureSrc(picture), { tissue, picture, index }])));
/** The tissue a picture of the notes shows, with its row, or null. */
export const tissueOf = (src) => PLACES.get(src) || null;

/** Every picture of these tissues in one row, so a swipe leads from one tissue into the next. */
export const rowOf = (tissues) => tissues.flatMap((tissue) => tissue.pictures.map((picture, index) => ({ tissue, picture, index })));
/** The same as the room takes them. */
export const itemsOf = (tissues) => rowOf(tissues).map(({ tissue, picture }) => ({ ...itemOf(picture), tissue }));

/** A row that can be asked: no name printed on it, and enough on it to tell. */
export const canAsk = (picture) => !picture.named && !picture.hard;
export const askable = (group = 'all', shelf = SHELVES[0]) => shelf.rows.filter((tissue) => (group === 'all' || tissue.group === group) && tissue.pictures.some(canAsk));

const APART = new Set([...NOT_TOGETHER, ...MICROBES_APART, ...LESIONS_APART, ...SPECIMENS_APART].flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
/** The names that may stand beside `id`: its own group first, then the rest of its shelf, never one that would also be right. */
export function rivals(id, random = Math.random) {
  const { rows } = shelfOf(id), own = rows.find((tissue) => tissue.id === id);
  const fits = rows.filter((tissue) => tissue !== own && !APART.has(`${id} ${tissue.id}`));
  const shuffled = (list) => list.map((item) => [random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
  const land = ({ group }) => group === 'bird' || group === 'fish';
  return [...shuffled(fits.filter((tissue) => tissue.group === own.group)), ...shuffled(fits.filter((tissue) => tissue.group !== own.group && !land(tissue)))].map((tissue) => tissue.id);
}

/** What to set beside `id`, to see where they differ: what is easily taken for it, then its own group, the nearest on the shelf first. */
export function kinOf(id, most = 6) {
  const { rows } = shelfOf(id), place = rows.findIndex((tissue) => tissue.id === id);
  return rows
    .map((tissue, index) => ({ tissue, alike: APART.has(`${id} ${tissue.id}`), far: Math.abs(index - place) }))
    .filter(({ tissue, alike, far }) => far && (alike || tissue.group === rows[place].group))
    .sort((a, b) => b.alike - a.alike || a.far - b.far)
    .slice(0, most).map(({ tissue }) => tissue);
}

const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
/** Tissues whose name, clue, slide or animal holds what was typed. */
export function findTissues(typed, tissues = ROWS) {
  const wanted = plain(typed);
  if (!wanted) return tissues;
  const inName = (tissue) => plain(`${tissue.th} ${tissue.en}`).includes(wanted);
  const inRest = (tissue) => plain(`${tissue.see.th} ${tissue.see.en} ${tissue.pictures.map((p) => [p.slide, p.animal?.th, p.animal?.en].filter(Boolean).join(' ')).join(' ')}`).includes(wanted);
  const named = tissues.filter(inName);
  return [...named, ...tissues.filter((tissue) => !named.includes(tissue) && inRest(tissue))];
}
