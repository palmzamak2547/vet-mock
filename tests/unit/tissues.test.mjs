// The picture library (src/data/tissues.js, microbes.js, lesions.js and specimens.js): every picture there, small and large, named once, standing under words of
// the notes that are about it, and a naming round that never offers two right names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NOT_TOGETHER, TISSUES } from '../../src/data/tissues.js';
import { MICROBES, MICROBES_APART, PAPERS as MICROBE_PAPERS } from '../../src/data/microbes.js';
import { LESIONS, LESIONS_APART, PAPERS } from '../../src/data/lesions.js';
import { PAPERS as ORGAN_PAPERS, SPECIMENS, SPECIMENS_APART } from '../../src/data/specimens.js';
import { loadNotesSubject } from '../../src/data/note-corpus.js';
import { LICENCES, sourceUrl } from '../../src/lib/paper-source.js';
import { PHOTOS } from '../../src/data/atlas-tints.js';
import { VISIBLE_DOG } from '../../src/data/atlas-visible-dog.js';
import sharp from 'sharp';
import { SLIDE_IMAGES } from '../../src/data/slide-images.generated.js';
import { slideImageSize } from '../../src/data/slide-image-sizes.generated.js';
import * as histo from '../../src/data/notes-y2-histo.js';
import * as microbio from '../../src/data/notes-y2-microbio-1.js';
import * as parasit from '../../src/data/notes-y2-parasit-1.js';
import { sectionId } from '../../src/lib/vetwiki/schema.js';
import { askable, canAsk, countOf, findTissues, itemOf, kinOf, noteOf, pictureSrc, rivals, ROWS, rowOf, shelfOf, SHELVES, thumbSrc, tissueOf } from '../../src/lib/tissues.js';
import { answer, askedPart, nextPart, roundDone, roundScore, startRound } from '../../src/lib/name-part.js';
import { CROPS } from '../../scripts/lib/slide-figure-placements.mjs';
import { cropsToDo } from '../../scripts/lib/slide-figure-crop.mjs';

const NOTES = Object.assign({}, ...[histo, microbio, parasit].flatMap((file) => Object.values(file)).filter((value) => Object.values(value || {})[0]?.sections));
const pictures = rowOf(ROWS);
const onDisk = (src) => path.join('public', src);

test('every picture is on disk, large and small, with its size known, and is named once', () => {
  for (const { picture, tissue } of pictures) {
    assert.ok(fs.existsSync(onDisk(pictureSrc(picture))), `${tissue.id}: ${pictureSrc(picture)}`);
    assert.ok(fs.existsSync(onDisk(thumbSrc(picture))), `${tissue.id}: ${thumbSrc(picture)}; run npm run regen:tissues`);
    assert.ok(picture.size || slideImageSize(pictureSrc(picture)), `${picture.at}: no size; run npm run regen:media`);
    assert.equal(tissueOf(pictureSrc(picture)).tissue, tissue);
  }
  assert.equal(new Set(pictures.map(({ picture }) => picture.at)).size, pictures.length);
  assert.equal(new Set(ROWS.map(({ id }) => id)).size, ROWS.length);
  const wanted = new Set(pictures.map(({ picture }) => path.basename(thumbSrc(picture))));
  assert.deepEqual(fs.readdirSync('public/figures/tissues').filter((name) => !wanted.has(name)), [], 'small pictures of nothing');
  const heavy = [...wanted].filter((name) => fs.statSync(path.join('public/figures/tissues', name)).size > 40_000);
  assert.deepEqual(heavy, [], 'a tile of a wall of a hundred stays small');
});

test('every tissue has a system, both names and what to look for', () => {
  for (const { groups, rows, cover } of SHELVES) {
    const known = new Set(groups.map(({ id }) => id));
    for (const { id, group, th, en, see } of rows) {
      assert.ok(known.has(group), id);
      assert.ok(th && en && see.th && see.en, id);
      assert.doesNotMatch(`${en} ${see.en}`, /[\u0e00-\u0e7f]/, id);
    }
    for (const { id } of groups) assert.ok(rows.some((tissue) => tissue.group === id), `${id}: an empty group`);
    for (const id of cover) assert.ok(rows.some((tissue) => tissue.id === id), `${id}: on the door of a shelf that has no such row`);
  }
});

test('every tissue leads to a heading the notes have', () => {
  for (const { tissue, picture } of pictures) {
    if (shelfOf(tissue.id).outside) continue;
    const { subject, topic, heading } = noteOf(tissue, picture);
    assert.ok(NOTES[topic]?.sections.some((section) => section.heading === heading), `${tissue.id}: ${topic}, ${heading}`);
    assert.ok(picture.source || pictureSrc(picture).startsWith(`/figures/${subject}/`), `${tissue.id}: a picture of another course`);
  }
});

// One mark to a line, "the mark: what it points at", the same marks in both languages (letters are the same letters).
function marksAgree({ at, mark }) {
  const [thai, english] = ['th', 'en'].map((tongue) => (mark?.[tongue] ?? '').split('\n').map((line) => /^(.+?): \S/.exec(line)?.[1] ?? null));
  assert.deepEqual(thai.map(Boolean), english.map(Boolean), at);
  for (const [i, key] of thai.entries()) if ([key, english[i]].some((one) => /^(?:[A-Z]{1,4}|[a-z]{1,2})$/.test(one ?? ''))) assert.equal(key, english[i], at);
  for (const line of (mark?.th ?? '').split('\n')) assert.ok((line.match(/: /g) ?? []).length < 2, `two marks on one line: ${at}`);
}

for (const [shelf, rows, papers] of [['lesions', LESIONS, PAPERS], ['microbes', MICROBES, MICROBE_PAPERS]]) test(`a picture of the ${shelf} out of a paper says so, and its file is named after it`, async () => {
  const cut = rows.flatMap(({ pictures: own }) => own.map(({ at }) => at)).filter((at) => at.startsWith(`${shelf}/`));
  assert.deepEqual(fs.readdirSync(`public/figures/${shelf}`).sort(), cut.map((at) => `${path.basename(at)}.webp`).sort(), 'every file of the folder is a picture of the shelf');
  const used = new Set();
  for (const { tissue, picture } of rowOf(shelfOf(rows[0].id).rows)) {
    const { source, at, size } = picture;
    assert.equal(Boolean(source), at.startsWith(`${shelf}/`), at);
    if (!source) { if (picture.mark) marksAgree(picture); continue; }
    used.add(/pmc(\d+)-/.exec(at)[1]);
    assert.ok(source.by && source.year && source.journal && LICENCES[source.licence], at);
    assert.match(sourceUrl(source), /^https:\/\/doi\.org\/10\./, at);
    assert.match(source.fig, /^Fig\. \d+[A-Z]?$/, at);
    const { width, height } = await sharp(onDisk(pictureSrc(picture))).metadata();
    assert.deepEqual([width, height], size, at);
    assert.deepEqual([itemOf(picture).width, itemOf(picture).height], size, at);
    for (const words of [picture.animal, picture.mark]) if (words) assert.ok(words.th && words.en && !/[\u0e00-\u0e7f]/.test(words.en), `${tissue.id} ${at}`);
    marksAgree(picture);
  }
  assert.deepEqual([...used].sort(), Object.keys(papers).sort(), 'a paper nothing came out of');
});

test('a specimen names its file at the museum or the paper that opened it, and its picture is the size the row says', async () => {
  const cut = SPECIMENS.flatMap((specimen) => specimen.pictures);
  assert.deepEqual(fs.readdirSync('public/figures/specimens').sort(), cut.map(({ at }) => `${path.basename(at)}.webp`).sort(), 'every file of the folder is a picture of the shelf');
  const ours = cut.filter(({ file }) => file), printed = cut.filter(({ file }) => !file);
  assert.equal(new Set(ours.map(({ file }) => file)).size, ours.length, 'one photograph, one picture');
  assert.deepEqual([...new Set(printed.map(({ at }) => /pmc(\d+)-/.exec(at)[1]))].sort(), Object.keys(ORGAN_PAPERS).sort(), 'a paper nothing came out of');
  for (const { tissue, picture } of rowOf(shelfOf('real-heart').rows)) {
    const { source, at, size } = picture;
    assert.ok(source.by && LICENCES[source.licence], at);
    marksAgree(picture);
    if (!picture.file) {
      assert.ok(source.year && source.journal, at);
      assert.match(source.fig, /^Fig\. \d+[A-Z]?$/, at);
      assert.match(sourceUrl(source), /^https:\/\/doi\.org\/10\./, at);
    } else assert.match(sourceUrl(source), /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^ ]+\.jpe?g$/, at);
    const { width, height } = await sharp(onDisk(pictureSrc(picture))).metadata();
    assert.deepEqual([width, height], size, at);
    for (const words of [picture.animal, picture.made, picture.mark]) if (words || words === picture.made) assert.ok(words.th && words.en && !/[\u0e00-\u0e7f]/.test(words.en), `${tissue.id} ${at}`);
  }
});

test('a row from outside that the notes tell of leads there, and the others offer no door', async () => {
  const told = [...LESIONS, ...SPECIMENS].filter(({ read }) => read);
  assert.ok(told.length >= 18);
  for (const lesion of told) {
    const [subject, topic, heading] = lesion.read;
    assert.deepEqual(noteOf(lesion, lesion.pictures[0]), { subject, topic, heading });
    const notes = await loadNotesSubject(subject);
    assert.ok(notes?.[topic]?.sections.some((section) => section.heading === heading), `${lesion.id}: ${topic}, ${heading}`);
  }
  assert.equal(noteOf(LESIONS.find(({ read }) => !read), {}), null);
});

test('a photograph of the lab screen stands under the words about what it shows', () => {
  const lab = ['avian', 'circulatory-system', 'endocrine', 'epithelium', 'fish', 'integument', 'nervous-system', 'placenta-lab-manual', 'special-sense', 'urinary-system'];
  const wrong = [];
  for (const { tissue, picture } of pictures) {
    if (!lab.includes(picture.at.split('/')[0])) continue;
    const src = pictureSrc(picture);
    const places = Object.keys(SLIDE_IMAGES).filter((id) => SLIDE_IMAGES[id].includes(src));
    const [deck, heading] = picture.under || tissue.note;
    const own = sectionId('vet-histo', `histo--${deck}`, heading);
    if (places.length !== 1 || places[0] !== own) wrong.push(`${tissue.id} ${picture.at}: ${places.join(', ')}`);
  }
  assert.deepEqual(wrong, []);
  const bladder = sectionId('vet-histo', 'histo--urinary-system', NOTES['histo--urinary-system'].sections.find(({ heading }) => /bladder/i.test(heading)).heading);
  for (const src of SLIDE_IMAGES[bladder] || []) assert.match(tissueOf(src)?.tissue.id || '', /bladder|urothel|transition/, src);
});

test('the lab photographs of the crop table are cut to the slide', async () => {
  assert.ok(CROPS.length >= 11);
  const { todo, problems } = await cropsToDo(CROPS);
  assert.deepEqual([...todo.map(({ figure }) => figure), ...problems], []);
});

test('the naming round: no printed name, three rivals that are wrong, the own system first', () => {
  const pairs = [...NOT_TOGETHER, ...MICROBES_APART, ...LESIONS_APART, ...SPECIMENS_APART];
  const apart = new Set(pairs.flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
  for (const [a, b] of pairs) assert.ok(tissueIds.has(a) && tissueIds.has(b), `${a} ${b}`);
  for (const shelf of SHELVES) for (const tissue of askable('all', shelf)) {
    const names = rivals(tissue.id);
    assert.ok(!names.includes(tissue.id));
    assert.ok(names.every((name) => !apart.has(`${tissue.id} ${name}`)), tissue.id);
    assert.ok(names.every((name) => shelfOf(name) === shelf), `${tissue.id}: a name from another shelf`);
    const near = shelf.rows.filter(({ id, group }) => group === tissue.group && id !== tissue.id && !apart.has(`${tissue.id} ${id}`)).length;
    assert.ok(names.slice(0, Math.min(3, near)).every((name) => ROWS.find(({ id }) => id === name).group === tissue.group), tissue.id);
    assert.ok(names.length >= 3);
    assert.ok(tissue.pictures.some(canAsk));
  }
  // The whole is in every picture of its parts: "Eyeball" would be a right answer marked wrong.
  for (const part of ['iris', 'ciliary', 'tapetum']) assert.ok(!rivals(`real-eye-${part}`).includes('real-eye'), part);
});
const tissueIds = new Set(ROWS.map(({ id }) => id));

test('what a picture is compared with: the look-alikes first, then the nearest of its own group, never itself', () => {
  let asked = 0;
  for (const shelf of SHELVES) for (const row of shelf.rows) {
    const kin = kinOf(row.id);
    assert.ok(!kin.includes(row) && new Set(kin).size === kin.length && kin.every((one) => shelf.rows.includes(one)), row.id);
    assert.equal(kin.length, Math.min(6, new Set([...shelf.rows.filter((one) => one.group === row.group), ...kin]).size - 1), `${row.id}: as many as there are, six at most`);
    asked += kin.length > 0;
  }
  assert.ok(asked > 240, `${asked} rows have something to stand beside`);
  assert.deepEqual(kinOf('nocardia', 2).map(({ id }) => id).sort(), ['actinomyces-bovis', 'streptomyces']);
});

test('a plate that names its own rivals is asked with them', () => {
  const plate = { parts: [{ id: 'a' }, { id: 'b' }], rivals: () => ['x', 'y', 'z', 'w'] };
  let round = startRound(plate, { random: () => 0 });
  const first = askedPart(round);
  assert.deepEqual([...round.options].sort(), [first, 'x', 'y', 'z'].sort());
  round = nextPart(answer(round, 'x'), plate);
  assert.equal(askedPart(round), first === 'a' ? 'b' : 'a');
  while (!roundDone(round)) round = nextPart(answer(round, askedPart(round)), plate);
  assert.equal(roundScore(round), 50);
});

test('the search finds a tissue by its Thai name, its English name and its slide', () => {
  assert.equal(findTissues('').length, ROWS.length);
  assert.ok(findTissues('พยาธิ', MICROBES).length === 0 && findTissues('citrate', MICROBES).some(({ id }) => id === 'citrate'));
  assert.ok(findTissues('ม้าม').some(({ id }) => id === 'spleen'));
  assert.ok(findTissues('แมว', shelfOf('papilloma').rows).length >= 5, 'a lesion is found by its animal');
  assert.ok(findTissues('SMOOTH').some(({ id }) => id === 'smooth-muscle'));
  const slide = pictures.find(({ picture }) => picture.slide);
  assert.ok(findTissues(slide.picture.slide).includes(slide.tissue));
  assert.deepEqual(findTissues('ไม่มีคำนี้แน่'), []);
});

test('a shelf is long enough for a round, and every group of it can be read about', () => {
  assert.ok(countOf(SHELVES[0]) >= 350 && countOf(SHELVES[1]) >= 140);
  for (const shelf of SHELVES) assert.ok(askable('all', shelf).length >= ({ lesions: 28, specimens: 20 }[shelf.id] || 40), shelf.id);
});

test('an organ of the Atlas opens photographs the library has', () => {
  for (const [part, id] of Object.entries(PHOTOS)) {
    assert.ok(VISIBLE_DOG.parts.some((one) => one.id === part), part);
    assert.equal(shelfOf(`real-${id}`)?.id, 'specimens', part);
  }
});

test('the numbers written on the doors are the numbers inside', () => {
  const door = fs.readFileSync('src/views/DashboardView.jsx', 'utf8');
  assert.ok(door.includes(`<strong>ภาพแล็บ</strong><span>${pictures.length} ภาพ</span>`));
});

test('cleaning the decks never touches a folder that is not a deck', () => {
  // It removes what no section of the notes lists: run once with the films still counted as a deck, it took them all.
  const source = fs.readFileSync('scripts/extract-slide-figures.mjs', 'utf8');
  assert.match(source, /const NOT_DECKS = new Set\(\['questions', \.\.\.HELD_ELSEWHERE\.map/);
});
