// What the picture library, its naming round and the pictures under the notes ask of src/data/tissues.js and
// src/data/microbes.js. Plain sums over the data, so scripts and tests read the same answers.
import { GROUPS, NOT_TOGETHER, TISSUES } from '../data/tissues.js';
import { MICROBE_GROUPS, MICROBES, MICROBES_APART } from '../data/microbes.js';

/** The shelves of the library. A new one needs its rows, its groups and a line here; `cover`: three rows for its door. */
export const SHELVES = [
  { id: 'tissues', th: 'เนื้อเยื่อ', en: 'Tissues', groups: GROUPS, rows: TISSUES, cover: ['liver', 'cerebellum', 'thick-skin'] },
  { id: 'microbes', th: 'เชื้อและปรสิต', en: 'Microbes and parasites', groups: MICROBE_GROUPS, rows: MICROBES, cover: ['trypanosoma', 'aspergillus', 'citrate'] },
];
export const ROWS = SHELVES.flatMap((shelf) => shelf.rows);
const SHELF_OF = new Map(SHELVES.flatMap((shelf) => shelf.rows.map((row) => [row.id, shelf])));
export const shelfOf = (id) => SHELF_OF.get(id) || null;
export const countOf = ({ rows }) => rows.reduce((sum, row) => sum + row.pictures.length, 0);

// The histology rows name a deck without its course ("epithelium"), the others in full ("parasit-1--lect-8").
const courseOf = (deck) => (deck.includes('--') ? `vet-${deck.split('--')[0]}` : 'vet-histo');
const topicOf = (deck) => (deck.includes('--') ? deck : `histo--${deck}`);
export const pictureSrc = ({ at }) => `/figures/${courseOf(at)}/${topicOf(at)}.webp`;
export const thumbSrc = ({ at }) => `/figures/tissues/${at.replace('/', '-')}.webp`;
/** Where the words about a picture stand: { subject, topic, heading }. */
export const noteOf = (tissue, picture) => {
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

/** A row that can be asked: no name printed on it, and enough on it to tell. */
export const canAsk = (picture) => !picture.named && !picture.hard;
export const askable = (group = 'all', shelf = SHELVES[0]) => shelf.rows.filter((tissue) => (group === 'all' || tissue.group === group) && tissue.pictures.some(canAsk));

const APART = new Set([...NOT_TOGETHER, ...MICROBES_APART].flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
/** The names that may stand beside `id`: its own group first, then the rest of its shelf, never one that would also be right. */
export function rivals(id, random = Math.random) {
  const { rows } = shelfOf(id), own = rows.find((tissue) => tissue.id === id);
  const fits = rows.filter((tissue) => tissue !== own && !APART.has(`${id} ${tissue.id}`));
  const shuffled = (list) => list.map((item) => [random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
  const land = ({ group }) => group === 'bird' || group === 'fish';
  return [...shuffled(fits.filter((tissue) => tissue.group === own.group)), ...shuffled(fits.filter((tissue) => tissue.group !== own.group && !land(tissue)))].map((tissue) => tissue.id);
}

const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
/** Tissues whose name, clue or slide holds what was typed. */
export function findTissues(typed, tissues = ROWS) {
  const wanted = plain(typed);
  if (!wanted) return tissues;
  const inName = (tissue) => plain(`${tissue.th} ${tissue.en}`).includes(wanted);
  const inRest = (tissue) => plain(`${tissue.see.th} ${tissue.see.en} ${tissue.pictures.map((p) => p.slide || '').join(' ')}`).includes(wanted);
  const named = tissues.filter(inName);
  return [...named, ...tissues.filter((tissue) => !named.includes(tissue) && inRest(tissue))];
}
