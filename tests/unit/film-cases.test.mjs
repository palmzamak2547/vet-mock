// The films of the Practical Imaging Lab (src/data/film-cases.js): every record
// has its two pictures, its makers with a licence that allows showing them, both
// languages, and marks that lie on the film.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { FILM_CASES } from '../../src/data/film-cases.js';
import { GROUPS, PARTS, filmSrc, marksOf, said, thumbSrc } from '../../src/lib/film/cases.js';
import { LICENCES, licenceUrl, sourceUrl } from '../../src/lib/paper-source.js';

const THAI = /[\u0E00-\u0E7F]/;
const pub = (src) => new URL(`../../public${src}`, import.meta.url).pathname;

/** What is wrong with one record, in words. */
export function faults(c) {
  const out = [];
  const say = (ok, words) => { if (!ok) out.push(`${c.id}: ${words}`); };
  const pair = (value, name) => {
    say(Array.isArray(value) && value.length === 2 && value.every((v) => typeof v === 'string' && v.trim()), `${name} is not [Thai, English]`);
    if (Array.isArray(value)) {
      say(!THAI.test(value[1] || ''), `${name}: Thai in the English text`);
      say(!/[\u2014\u00B7\u2026]/.test(value.join(' ')), `${name}: a long dash, a middle dot or an ellipsis`);
    }
  };
  say(/^[a-z][a-z0-9-]*$/.test(c.id) && !c.id.endsWith('-s'), 'an id is small letters, and -s is the square\'s ending');
  // The id is the picture's file name, and a file name is easy to see.
  const told = `${c.find?.[1]} ${c.options?.[c.answer]?.[1] ?? ''}`.toLowerCase();
  for (const word of String(c.id).split('-')) say(word.length < 4 || !told.includes(word), `the id says "${word}", and so does the answer`);
  say(GROUPS[c.group], `no group ${c.group}`);
  say(PARTS[c.part], `no part ${c.part}`);
  for (const key of ['animal', 'story', 'find', 'after']) pair(c[key], key);
  say(THAI.test(c.animal[0]) && THAI.test(c.story[0]) && THAI.test(c.after[0]), 'the Thai text holds no Thai');
  say(c.marks.length > 0, 'nothing is marked on the film');
  for (const m of c.marks) {
    pair(m.say, 'a mark');
    say(m.r >= 2 && m.r <= 40, `a mark of ${m.r}%`);
    say(m.x > 0 && m.x < 100 && m.y > 0 && m.y < 100, `a mark off the film: ${m.x}, ${m.y}`);
  }
  const taps = c.marks.some((m) => m.spot);
  if (taps) {
    say(!c.options && c.answer === undefined && !c.ask, 'asks for a tap and has options as well');
    // An arrow, an asterisk or a frame drawn by the paper would give the place away.
    say(!c.marks.some((m) => /ลูกศร|ดอกจัน|กรอบ|arrow|asterisk|box/i.test(m.say.join(' '))), 'asks for a tap on a film with the paper\'s own pointer');
  } else {
    pair(c.ask, 'ask');
    say(c.options?.length === 4, 'not four options');
    c.options?.forEach((o) => pair(o, 'an option'));
    say(new Set(c.options?.map((o) => o[0])).size === 4 && new Set(c.options?.map((o) => o[1])).size === 4, 'two options read the same');
    say(Number.isInteger(c.answer) && c.answer >= 0 && c.answer < 4, 'no right option');
  }
  const s = c.source;
  say(LICENCES[s.licence], `licence ${s.licence} is not one that allows this`);
  say(/^10\.\d{4,}\/\S+$/.test(s.at) || /^PMC\d+$/.test(s.at), `no DOI or PMC number: ${s.at}`);
  say(s.by && s.journal && /^Fig\. \S/.test(s.fig) && s.year >= 2000 && s.year <= new Date().getFullYear() + 1, 'makers, journal, figure or year is missing');
  return out;
}

test('every film case is whole', () => {
  assert.ok(FILM_CASES.length >= 30);
  assert.deepEqual(FILM_CASES.flatMap(faults), []);
  assert.equal(new Set(FILM_CASES.map((c) => c.id)).size, FILM_CASES.length, 'an id stands twice');
  for (const key of Object.keys(GROUPS)) assert.ok(FILM_CASES.some((c) => c.group === key), `no film under ${key}`);
});

test('the check itself refuses what it is there for', () => {
  const good = FILM_CASES.find((c) => c.options);
  const tap = FILM_CASES.find((c) => c.marks.some((m) => m.spot));
  const bad = (c, change) => faults({ ...c, ...change }).length > 0;
  assert.ok(bad(good, { source: { ...good.source, licence: 'CC BY-NC 4.0' } }));
  assert.ok(bad(good, { source: { ...good.source, at: '' } }));
  assert.ok(bad(good, { answer: 4 }));
  assert.ok(bad(good, { id: `dog-${good.find[1].toLowerCase().match(/[a-z]{5,}/)[0]}` }));
  assert.ok(bad(good, { options: [good.options[0], good.options[0], good.options[2], good.options[3]] }));
  assert.ok(bad(good, { after: [good.after[0], good.after[0]] }));
  assert.ok(bad(good, { marks: [{ ...good.marks[0], x: 104 }] }));
  assert.ok(bad(tap, { marks: [{ ...tap.marks[0], say: ['ลูกศรชี้เข็ม', 'The arrow points at a needle'] }] }));
});

test('each film has its picture and its square, of the size the record says, and no picture is left over', async () => {
  const wanted = new Set();
  for (const c of FILM_CASES) {
    const film = await sharp(pub(filmSrc(c))).metadata();
    assert.deepEqual([film.width, film.height], [c.film.w, c.film.h], c.id);
    const square = await sharp(pub(thumbSrc(c))).metadata();
    assert.equal(square.width, square.height, `${c.id}: the wall's picture is not square`);
    assert.ok(statSync(pub(filmSrc(c))).size <= 200 * 1024 && statSync(pub(thumbSrc(c))).size <= 40 * 1024, `${c.id}: too heavy`);
    wanted.add(`${c.id}.webp`).add(`${c.id}-s.webp`);
  }
  assert.deepEqual(readdirSync(pub('/figures/film')).filter((f) => !wanted.has(f)), []);
});

test('a source leads to its paper and its licence, and marks turn from per cent into pixels', () => {
  for (const c of FILM_CASES) {
    assert.match(sourceUrl(c.source), /^https:\/\/(doi\.org\/10\.|pmc\.ncbi\.nlm\.nih\.gov\/articles\/PMC)/, c.id);
    assert.match(licenceUrl(c.source.licence), /^https:\/\/creativecommons\.org\//, c.id);
  }
  const [m] = marksOf({ film: { w: 200, h: 100 }, marks: [{ x: 50, y: 50, r: 10, spot: true }] });
  assert.deepEqual(m, { x: 100, y: 50, r: 20, spot: true });
});

test('a number stays on one line with its unit', () => {
  assert.equal(said(['ยาว 4.8 ซม.', '4.8 cm long'], 'th'), 'ยาว 4.8\u00a0ซม.');
  assert.equal(said(['ยาว 4.8 ซม.', '4.8 cm long'], 'en'), '4.8\u00a0cm long');
});

test('a word the browser would cut in two is held together, and nothing else of it changes', () => {
  const thai = 'ข้อต่อ'; // left as it is
  assert.equal(said([thai, ''], 'th'), thai);
  const held = said(['แต่อีกัวนาไม่ฟื้น', ''], 'th');
  assert.equal(held.replace(/\u2060/g, ''), 'แต่อีกัวนาไม่ฟื้น');
  assert.ok(held.includes('กั\u2060ว'), 'the place where Chrome broke the line');
  assert.ok(!/\u2060[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(held), 'a mark is parted from its letter');
});
