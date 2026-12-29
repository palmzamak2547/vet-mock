#!/usr/bin/env node
// The English of the words (src/data/words-en/): says which are missing, changed in Thai since, or wrong.
//   node --import ./tests/unit/setup-generated.mjs scripts/words-en.mjs            what is to do
//   node --import ./tests/unit/setup-generated.mjs scripts/words-en.mjs --write    the English is up to date with the Thai of today
import { readFileSync, writeFileSync } from 'node:fs';
import { FILES } from '../src/lib/words-english.js';
import { faults, sealOf, THAI_WORDS } from './lib/words-en.mjs';

const seals = new URL('../src/data/words-en/sources.json', import.meta.url);
const english = Object.assign({}, ...await Promise.all(Object.values(FILES).map(async (load) => (await load()).default)));
const wrong = THAI_WORDS.flatMap((word) => faults(word, english[word.key]).map((fault) => `${word.file}  ${word.key}: ${fault}`));
if (process.argv.includes('--write') && !wrong.length) {
  writeFileSync(seals, `${JSON.stringify(Object.fromEntries(THAI_WORDS.map((word) => [word.key, sealOf(word)])), null, 0).replaceAll('",', '",\n')}\n`);
}
let sealed = {};
try { sealed = JSON.parse(readFileSync(seals, 'utf8')); } catch { /* the first time */ }
const changed = THAI_WORDS.filter((word) => english[word.key] && sealed[word.key] !== sealOf(word)).map((word) => `${word.file}  ${word.key}: the Thai has changed since`);
for (const line of [...wrong, ...changed]) console.log(line);
console.log(`${THAI_WORDS.length} words, ${wrong.length} wrong, ${changed.length} changed`);
process.exit(wrong.length || changed.length ? 1 : 0);
