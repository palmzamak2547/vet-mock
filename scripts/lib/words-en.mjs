// Holds the English of the word cards and of the chapters' words (src/data/words-en/) to the Thai it was written from.
import { createHash } from 'node:crypto';
import { entryKey, GLOSSARY } from '../../src/data/glossary.js';
import { VETWIKI_GLOSSARY_ZOONOSES } from '../../src/data/vetwiki-glossary-zoonoses.js';
import { fileOf } from '../../src/lib/words-english.js';

const THAI = /[\u0E00-\u0E7F]/;
/** Every word that says anything in Thai: { key, file, short, long }. */
export const THAI_WORDS = [
  ...GLOSSARY.map((entry) => ({ key: entryKey(entry), short: entry.defShort || '', long: entry.defLong || '' })),
  ...Object.entries(VETWIKI_GLOSSARY_ZOONOSES).flatMap(([topic, rows]) => rows.map((row) => ({ key: `${topic}|${row.term}`, short: row.meaning, long: '' }))),
].filter(({ short, long }) => THAI.test(short + long)).map((word) => ({ ...word, file: fileOf(word.key) }));

/** What the Thai was when its English was written. */
export const sealOf = ({ short, long }) => createHash('sha256').update(`${short}\n${long}`).digest('hex').slice(0, 10);

const figures = (text) => new Set(text.match(/\d+(?:[.,]\d+)?/g) || []);
const names = (text) => new Set(text.match(/\b[A-Z][A-Za-z]*[A-Z0-9][A-Za-z0-9]*\b/g) || []);
const less = (all, those) => [...all].filter((one) => !those.has(one));

/** What is wrong with the English of a word: a figure or an abbreviation lost, a figure of its own, Thai left in it. */
export function faults(word, row) {
  if (!row) return ['has no English'];
  const thai = `${word.short} ${word.long}`, english = `${row[0] || word.short} ${row[1] || ''}`;
  if (Boolean(word.long) !== Boolean(row[1])) return ['a short line or a whole meaning is missing'];
  // A Thai year stands in English as its year of the common era: 2547 is 2004.
  const had = figures(thai), has = figures(english);
  const years = new Set([...had].filter((year) => /^2[45]\d\d$/.test(year)).map((year) => String(year - 543)));
  return [
    ...less(had, has).filter((figure) => !(years.has(String(figure - 543)) && has.has(String(figure - 543)))).map((figure) => `lost ${figure}`),
    ...less(has, had).filter((figure) => !years.has(figure)).map((figure) => `has ${figure} of its own`),
    ...less(names(thai), names(english)).map((name) => `lost ${name}`),
    ...(THAI.test(english.replace('(ฉ.)', '')) ? ['holds Thai'] : []), // the letter of the Act's list, beside its name
  ];
}
