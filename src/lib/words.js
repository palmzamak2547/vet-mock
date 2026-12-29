// คลังศัพท์: every word that the site explains, in one list from A to Z. Three places explain words, and each keeps its
// own file: the cards behind the dotted words of a question (src/data/glossary.js), the boxes at the end of a VetWiki
// chapter (src/data/vetwiki-glossary-zoonoses.js) and the named pictures (src/lib/tissues.js). Nothing is written here:
// a word that two places explain becomes one entry with two meanings, and a picture stands with the word it shows.
import { entryKey, GLOSSARY } from '../data/glossary.js';
import { VETWIKI_GLOSSARY_ZOONOSES } from '../data/vetwiki-glossary-zoonoses.js';
import { ROWS, SHELVES } from './tissues.js';

export const KINDS = [
  { id: 'disease', th: 'โรค', en: 'Diseases' },
  { id: 'sign', th: 'อาการ', en: 'Signs' },
  { id: 'lesion', th: 'รอยโรค', en: 'Lesions' },
  { id: 'germ', th: 'เชื้อ', en: 'Pathogens' },
  { id: 'body', th: 'อวัยวะและเนื้อเยื่อ', en: 'Organs and tissues' },
  { id: 'lab', th: 'แล็บและตัวเลข', en: 'Lab and numbers' },
  { id: 'drug', th: 'ยา', en: 'Drugs' },
  { id: 'zoonosis', th: 'โรคสัตว์สู่คน', en: 'Zoonoses' },
];
const KIND_OF = { disease: 'disease', symptom: 'sign', drug: 'drug', 'lab-value': 'lab', anatomy: 'body', organism: 'germ' };
/** Whose word it is, where one spelling means two things (IBD of a dog, IBD of a chicken). */
export const FIELD = {
  'small-animal': { th: 'สัตว์เล็ก', en: 'Small animals' }, ruminant: { th: 'สัตว์เคี้ยวเอื้อง', en: 'Ruminants' }, swine: { th: 'สุกร', en: 'Swine' },
  avian: { th: 'สัตว์ปีก', en: 'Birds' }, equine: { th: 'ม้า', en: 'Horses' }, aquatic: { th: 'สัตว์น้ำ', en: 'Aquatic animals' },
  'public-health': { th: 'สาธารณสุข', en: 'Public health' }, epidemiology: { th: 'ระบาดวิทยา', en: 'Epidemiology' },
};

const rowsOf = (ids = []) => ids.map((id) => ROWS.find((row) => row.id === id)).filter(Boolean);
const keyOf = (term) => term.toLowerCase().replace(/[’‘]/g, "'").replace(/\s*\([^)]*\)/g, '').trim();
/** A word as the head of an entry: "azotemia" gets its capital, "p-value" and "aMPV" keep theirs. */
const headOf = (term) => (/^[a-z]{3}/.test(term) ? term[0].toUpperCase() + term.slice(1) : term);
/** The letter it stands under: that of its first word, so "95% CI" stands under C. */
export const letterOf = (term) => (term.match(/[a-z]/i)?.[0] || '#').toUpperCase();
const slug = (term) => term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function build() {
  const words = new Map();
  const put = (term, kind, meaning, rows = [], also = []) => {
    const key = keyOf(term);
    const word = words.get(key) || { id: slug(key), term: headOf(term), letter: letterOf(term), kinds: [], meanings: [], rows: [], also: [] };
    if (!word.kinds.includes(kind)) word.kinds.push(kind);
    word.meanings.push(meaning);
    word.rows.push(...rows.filter((row) => !word.rows.includes(row)));
    word.also.push(...also);
    words.set(key, word);
  };
  for (const entry of GLOSSARY) {
    const field = entry.scope === 'universal' ? null : FIELD[entry.scope[0]] || null;
    put(entry.term, KIND_OF[entry.category], { from: 'card', key: entryKey(entry), field, th: entry.thai, short: entry.defShort, long: entry.defLong },
      rowsOf(entry.pictures), [...(entry.aliases || []), ...(entry.synonyms || [])]);
  }
  for (const [topic, rows] of Object.entries(VETWIKI_GLOSSARY_ZOONOSES)) {
    for (const row of rows) put(row.term, 'zoonosis', { from: 'chapter', key: `${topic}|${row.term}`, topic, th: row.th, short: row.meaning }, rowsOf(row.pictures));
  }
  // A card's picture belongs to its word and has no entry of its own; that of a chapter's word keeps one under its own name.
  const placed = new Set(GLOSSARY.flatMap(({ pictures }) => pictures || []));
  for (const shelf of SHELVES) {
    if (shelf.id === 'specimens') continue; // whole organs: "Heart, opened" is a picture and not a word
    for (const row of shelf.rows) {
      if (placed.has(row.id)) continue;
      const kind = shelf.id === 'tissues' ? 'body' : shelf.id === 'lesions' ? 'lesion' : ['test', 'plate'].includes(row.group) ? 'lab' : 'germ';
      put(row.en, kind, { from: 'picture', key: row.id, th: row.th, see: row.see }, [row]);
    }
  }
  return [...words.values()].sort((a, b) => a.letter.localeCompare(b.letter) || keyOf(a.term).localeCompare(keyOf(b.term)));
}
export const WORDS = build();
export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
export const wordOf = (id) => WORDS.find((word) => word.id === id) || null;
/** Its Thai names, each once; one that only repeats the English is none. */
export const thaiOf = (word) => [...new Set(word.meanings.map(({ th }) => th).filter((th) => th && keyOf(th) !== keyOf(word.term)))].join(' / ');
export const ofKind = (kind, words = WORDS) => (kind === 'all' ? words : words.filter((word) => word.kinds.includes(kind)));
/** How many words stand under each letter. */
export const skyline = (words) => LETTERS.map((letter) => words.filter((word) => word.letter === letter).length);

const plain = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
/** Words for what was typed: those that begin with it, then those that hold it in a name, then those whose meaning does. */
export function findWords(typed, words = WORDS) {
  const wanted = plain(typed);
  if (!wanted) return words;
  const rank = (word) => {
    const names = [word.term, ...word.also, thaiOf(word)].map(plain);
    if (names.some((name) => name.startsWith(wanted))) return 0;
    if (names.some((name) => name.includes(wanted))) return 1;
    return wanted.length > 2 && word.meanings.some((m) => plain(`${m.short || ''} ${m.see ? `${m.see.th} ${m.see.en}` : ''}`).includes(wanted)) ? 2 : 9;
  };
  return words.map((word) => [rank(word), word]).filter(([at]) => at < 9).sort((a, b) => a[0] - b[0]).map(([, word]) => word);
}
