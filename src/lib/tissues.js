// What the tissue library, its naming round and the pictures under the notes ask of src/data/tissues.js.
// Plain sums over the data, so scripts and tests read the same answers.
import { NOT_TOGETHER, TISSUES } from '../data/tissues.js';

export const pictureSrc = ({ at }) => `/figures/vet-histo/histo--${at}.webp`;
export const thumbSrc = ({ at }) => `/figures/tissues/${at.replace('/', '-')}.webp`;
/** The address that opens the library at one tissue. */
export const tissuePath = (id) => `/app/tissues#${id}`;

const PLACES = new Map(TISSUES.flatMap((tissue) => tissue.pictures.map((picture, index) => [pictureSrc(picture), { tissue, picture, index }])));
/** The tissue a picture of the notes shows, with its row, or null. */
export const tissueOf = (src) => PLACES.get(src) || null;

/** Every picture of these tissues in one row, so a swipe leads from one tissue into the next. */
export const rowOf = (tissues) => tissues.flatMap((tissue) => tissue.pictures.map((picture, index) => ({ tissue, picture, index })));

/** A row that can be asked: no name printed on it, and enough on it to tell. */
export const canAsk = (picture) => !picture.named && !picture.hard;
export const askable = (group = 'all') => TISSUES.filter((tissue) => (group === 'all' || tissue.group === group) && tissue.pictures.some(canAsk));

const APART = new Set(NOT_TOGETHER.flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
/** The names that may stand beside `id`: its own group first, then the others, never one that would also be right. */
export function rivals(id, random = Math.random) {
  const own = TISSUES.find((tissue) => tissue.id === id);
  const fits = TISSUES.filter((tissue) => tissue !== own && !APART.has(`${id} ${tissue.id}`));
  const shuffled = (list) => list.map((item) => [random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
  const land = ({ group }) => group === 'bird' || group === 'fish';
  return [...shuffled(fits.filter((tissue) => tissue.group === own.group)), ...shuffled(fits.filter((tissue) => tissue.group !== own.group && !land(tissue)))].map((tissue) => tissue.id);
}

const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
/** Tissues whose name, clue or slide holds what was typed. */
export function findTissues(typed, tissues = TISSUES) {
  const wanted = plain(typed);
  if (!wanted) return tissues;
  const inName = (tissue) => plain(`${tissue.th} ${tissue.en}`).includes(wanted);
  const inRest = (tissue) => plain(`${tissue.see.th} ${tissue.see.en} ${tissue.pictures.map((p) => p.slide || '').join(' ')}`).includes(wanted);
  const named = tissues.filter(inName);
  return [...named, ...tissues.filter((tissue) => !named.includes(tissue) && inRest(tissue))];
}
