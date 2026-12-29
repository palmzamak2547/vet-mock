// The meaning of a word in English: the cards of src/data/glossary.js and the words at the end of the VetWiki chapters.
// One file per field under src/data/words-en/, fetched only while the site is in English, and only the field of the word
// that is open (4 to 16 KB). Until it is here the card shows that it is coming; if it cannot come, the Thai stands.
// scripts/lib/words-en.mjs holds each file to its Thai.
import { useEffect, useState } from 'react';
import { importFresh } from './chunk-error.js';
import { langOf } from './content-lang.js';
import { useShownLang } from './ui-lang.js';

export const FILES = {
  universal: () => import('../data/words-en/universal.js'),
  'small-animal': () => import('../data/words-en/small-animal.js'),
  ruminant: () => import('../data/words-en/ruminant.js'),
  swine: () => import('../data/words-en/swine.js'),
  avian: () => import('../data/words-en/avian.js'),
  equine: () => import('../data/words-en/equine.js'),
  aquatic: () => import('../data/words-en/aquatic.js'),
  'public-health': () => import('../data/words-en/public-health.js'),
  epidemiology: () => import('../data/words-en/epidemiology.js'),
  zoonoses: () => import('../data/words-en/zoonoses.js'),
};

/** The file a word is in. A card's key ends with its field ("ibd|avian"), a chapter's word begins with its chapter ("zoo-vbz|Vector"). */
export const fileOf = (key) => (key.startsWith('zoo-') ? 'zoonoses' : key.slice(key.lastIndexOf('|') + 1));

const arrived = new Map(), asked = new Map();

/** Fetches the English of these words. Resolves once each file has come or failed; asking again tries a failed one again. */
export function loadWords(keys) {
  return Promise.all([...new Set(keys.map(fileOf))].filter((file) => FILES[file]).map((file) => {
    if (!asked.has(file)) asked.set(file, importFresh(FILES[file]).then((m) => { arrived.set(file, m.default); }, () => { asked.delete(file); }));
    return asked.get(file);
  }));
}

/**
 * The meanings of these words in the language on screen: `said(key, short, long)` gives { lang, short, long }, in English
 * where there is English, else as it was written. `waiting` while the English is on its way.
 */
export function useWords(keys) {
  const english = useShownLang() === 'en';
  const need = english ? [...new Set(keys.map(fileOf))].filter((file) => FILES[file] && !arrived.has(file)).join() : '';
  const [tried, setTried] = useState('');
  useEffect(() => {
    if (!need) return undefined;
    let alive = true;
    loadWords(keys).then(() => { if (alive) setTried(need); });
    return () => { alive = false; };
  }, [need]);
  const said = (key, short, long) => {
    const row = english && arrived.get(fileOf(key))?.[key];
    return row ? { lang: 'en', short: row[0] || short, long: row[1] } : { lang: langOf(`${short || ''} ${long || ''}`), short, long };
  };
  return { said, waiting: Boolean(need) && tried !== need };
}
