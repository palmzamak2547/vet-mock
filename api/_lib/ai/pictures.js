// ============================================================
// ai/pictures.js — the pictures of VetMock an answer may show
// ============================================================
// One small index over everything here that is a picture with a name: the films
// of the Practical Imaging Lab (data/film-cases.js), the four shelves of the
// picture library (lib/tissues.js), the 3D models of the Atlas and, for a
// member, the figures of our own slides under a note section
// (data/slide-images.generated.js). Built once
// beside the corpus and searched with the same concepts, so "พิษสุนัขบ้า" finds
// the Negri body as it finds the lecture.
//
// findPictures answers three questions:
//   a topic         "ภาพเนื้องอกเซลล์มาสต์": the rows about it
//   a kind          "มีภาพ X-ray ไหม": how many there are, by group, and a few of each
//   a kind + topic  "X-ray ช่องอกแมว": the films about it. `exact` is false when
//                   nothing here shows it: then there is no item, or the same
//                   thing in another animal, which must be called that
//
// Who sees what (docs/CHULA-SIGNIN.md). A picture out of a published paper or a
// museum's collection carries a licence that lets anyone show it with its credit, so everyone
// gets it. A figure of our own slides is course material: members only, and
// anyone else is told how many were held back, never which.
//
// Every address is a JPEG made by /api/picture (LINE and older phones do not
// read WebP), at a fixed width, cached at the edge.
// ============================================================

import { TextIndex } from './textindex.js';
import { buildConcepts, speciesIn } from './concepts.js';
import { relevance } from './retrieve.js';
import { tissueLink, filmLink, noteLink, wikiLink, viewLink } from './links.js';
import { clip } from './text.js';
import { pictureUrl, PICTURE_WIDTHS } from './picture-files.js';
import { SHELVES, itemOf, tissueOf } from '../../../src/lib/tissues.js';
import { ATLAS_CATALOG } from '../../../src/data/atlas-catalog.js';
import { FILM_CASES } from '../../../src/data/film-cases.js';
import { GROUPS as FILM_GROUPS, PARTS } from '../../../src/lib/film/cases.js';
import { SLIDE_IMAGES } from '../../../src/data/slide-images.generated.js';
import { slideImageSize } from '../../../src/data/slide-image-sizes.generated.js';
import { sectionId } from '../../../src/lib/vetwiki/schema.js';

const OPEN = new Set(['film', 'lesions', 'specimens']);
const DECK = 'สไลด์ที่ใช้เรียน คณะสัตวแพทยศาสตร์ จุฬาฯ';

// ── what there is ───────────────────────────────────────────────────

// What a student calls a part of the body when the case record says only "chest".
const PART_WORDS = {
  chest: 'ทรวงอก ปอด หัวใจ thorax thoracic lung heart cardiac',
  belly: 'ท้อง ลำไส้ กระเพาะ abdominal intestine stomach',
  limb: 'กระดูก แขน เท้า ข้อ bone leg joint',
  hip: 'กระดูกเชิงกราน ข้อสะโพก pelvis hip joint',
  neck: 'กระดูกคอ กระดูกสันหลัง cervical spine',
  head: 'กะโหลก ขากรรไกร ฟัน skull jaw dental',
  body: 'whole body',
};
// The same, as a question says it.
const PART_ASKED = [
  ['chest', /ช่องอก|ทรวงอก|หน้าอก|(?<![ก-๙])อก(?!หัก|ุ)|\bchest\b|thora\w*/gi], ['belly', /ช่องท้อง|ท้อง|abdom\w*|\bbelly\b/gi],
  ['hip', /ข้อสะโพก|สะโพก|เชิงกราน|\bhips?\b|pelvi\w*/gi], ['head', /กะโหลก|หัว(?!ใจ)|ขากรรไกร|\bskull\b|\bhead\b/gi],
  ['neck', /(?:ช่วง|ลำ|ส่วน)คอ|(?<![ก-๙])คอ(?![ก-๙])|\bneck\b|cervical/gi], ['limb', /ขา(?:หน้า|หลัง)?|แขน|\blimbs?\b|\blegs?\b/gi],
];
const doi = (at) => (/^PMC\d+$/i.test(at) ? `https://pmc.ncbi.nlm.nih.gov/articles/${at.toUpperCase()}/` : `https://doi.org/${at}`);
const paper = (s) => ({ credit: `${s.by}, ${s.journal} ${s.year}, ${s.fig}`, licence: s.licence, sourceUrl: doi(s.at) });

function filmDocs() {
  return FILM_CASES.map((c) => ({
    kind: 'film', id: c.id, group: null, of: c.group, part: c.part, open: true,
    title: `${c.find[0]} ${c.find[1]}`,
    text: [c.animal, c.story, PARTS[c.part], [PART_WORDS[c.part]], c.marks.flatMap((m) => m.say), c.after, FILM_GROUPS[c.group]].flat().filter(Boolean).join(' '),
    name: [c.find[0], c.find[1]],
    about: [`${c.animal[0]}, ${PARTS[c.part][0]}`, `${c.animal[1]}, ${PARTS[c.part][1]}`],
    see: [c.marks[0].say[0], c.marks[0].say[1]],
    url: filmLink(c.id),
    pictures: [{ src: `/figures/film/${c.id}.webp`, width: c.film.w, height: c.film.h, ...paper(c.source) }],
  }));
}

const museum = (s) => ({
  credit: `${s.by}, ${s.place}`, licence: s.licence,
  sourceUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(s.file.replace(/^File:/, '').replace(/ /g, '_'))}`,
});

function shelfDocs() {
  return SHELVES.flatMap((shelf) => {
    const groups = new Map(shelf.groups.map((g) => [g.id, g]));
    return shelf.rows.map((row) => {
      const animals = [...new Map(row.pictures.map((p) => p.animal || row.animal).filter(Boolean).map((a) => [a.en, a])).values()];
      const group = groups.get(row.group);
      return {
        kind: shelf.id, id: row.id, group: null, of: row.group, open: OPEN.has(shelf.id),
        title: `${row.th} ${row.en} ${PART_OF[row.id] || ''}`,
        text: [row.see.th, row.see.en, ...animals.flatMap((a) => [a.th, a.en]), group?.th, group?.en, ...(row.read || row.note || []).slice(-1), ...row.pictures.flatMap((p) => [p.slide, p.stain])].filter(Boolean).join(' '),
        name: [row.th, row.en],
        about: animals.length ? [animals.map((a) => a.th).join(', '), animals.map((a) => a.en).join(', ')] : [group?.th || '', group?.en || ''],
        see: [row.see.th, row.see.en],
        url: tissueLink(row.id),
        pictures: row.pictures.map((p) => {
          const { src, width, height } = itemOf(p);
          return { src, width, height, ...(p.stain ? { stain: p.stain } : {}), ...(p.source ? (p.source.file ? museum(p.source) : paper(p.source)) : { credit: DECK }) };
        }),
      };
    });
  });
}

// The models a student turns in the Atlas, by their still.
function modelDocs() {
  return ATLAS_CATALOG.filter((m) => m.poster).map((m) => ({
    kind: 'models', id: m.id, group: null, of: m.speciesId, open: /^(?:CC|MIT)/.test(m.license),
    title: `${m.title} ${m.titleEn}`,
    text: [m.species, m.speciesEn, 'โมเดล 3 มิติ 3D model anatomy กายวิภาค', ...m.parts.flatMap((p) => [p.th, p.en])].filter(Boolean).join(' '),
    name: [m.title, m.titleEn], about: ['โมเดล 3 มิติ หมุนดูได้', '3D model to turn'], see: ['', ''],
    url: viewLink('atlas'),
    pictures: [{ src: m.poster, width: 0, height: 0, credit: m.authors, ...(/^(?:CC|MIT)/.test(m.license) ? { licence: m.license } : {}), sourceUrl: m.sourceOverview }],
  }));
}

// A figure of a slide has no name of its own, only the section it stands under; one that stands
// on a shelf is found there, under its own name.
function slideDocs(corpus) {
  const docs = [];
  for (const d of corpus.docs) {
    if (d.kind !== 'note' && d.kind !== 'wiki') continue;
    const id = d.sectionId || sectionId(d.subject, d.topic, d.heading);
    const own = (SLIDE_IMAGES[id] || []).filter((src) => !tissueOf(src));
    if (!own.length) continue;
    docs.push({
      kind: 'slides', id, group: null, of: d.subject, open: false,
      title: d.heading, text: d.title,
      name: [d.heading, d.heading], about: [d.title, d.title], see: ['', ''],
      url: d.kind === 'wiki' ? wikiLink(d.subject, d.topic, d.sectionId) : noteLink(d.subject, d.topic, d.heading),
      pictures: own.map((src) => {
        const [width, height] = slideImageSize(src) || [0, 0];
        return { src, width, height, credit: DECK };
      }),
    });
  }
  return docs;
}

let built = null;
/** The index of the pictures, built once from the corpus the search already holds. */
export function pictureIndex(corpus) {
  if (built?.corpus === corpus) return built;
  const docs = [...filmDocs(), ...shelfDocs(), ...modelDocs(), ...slideDocs(corpus)];
  const count = {};
  for (const d of docs) count[d.kind] = (count[d.kind] || 0) + d.pictures.length;
  built = { corpus, docs, index: new TextIndex(docs), count };
  return built;
}

// The animals a picture names, so a cat is not shown for a dog. A case record may name only the breed,
// and in Thai a bear carries the buffalo's name and an owl the cat's: a film is read by its English one.
const KIN = [
  [/shepherd|labrador|schnauzer|maltese|dane|terrier|poodle|bulldog|retriever/i, 'dog'],
  [/shorthair|persian|coon|siamese/i, 'cat'], [/owl|parrot|eagle/i, 'bird'], [/sturgeon|carp|trout/i, 'fish'],
];
const animalsOf = (d) => {
  if (d.animals) return d.animals;
  const text = d.kind === 'film' ? d.about[1] : [...d.name, ...d.about].join(' ');
  d.animals = speciesIn([text, ...KIN.filter(([re]) => re.test(text)).map(([, a]) => a)].join(' '));
  if (d.kind === 'film' && !d.animals.size) d.animals = new Set(['another']); // a kangaroo is nobody's dog
  return d.animals;
};
// "พิษสุนัขบ้าเทียม" and "pseudorabies" hold the name of another disease.
const FALSE_NAME = /เทียม|pseudo/i;
// The shelf's parasites are single cells and a fungus carries the worms' name: a worm is shown only by a row that says it is one.
const WORM = /พยาธิ(?:ตัว|ใบไม้|หัวใจ|ปอด|ไส้เดือน|เส้นด้าย|ปากขอ|แส้ม้า|เม็ดตืด|หลอดเลือด)|หนอนพยาธิ|ตัวตืด|(?:heart|hook|tape|round|whip|lung|kidney)?worms?\b|\bflukes?\b|nematod\w*|cestod\w*|trematod\w*|helminth(?!osporium)\w*/i;
// A worm asked for by its own name is that worm: the heart's is not shown for the lung's.
const WORMS = [
  /พยาธิหัวใจ|heartworm|dirofilari\w*/i, /พยาธิปอด|lungworm|aelurostrongyl\w*/i, /ปากขอ|hookworm|ancylostom\w*/i, /แส้ม้า|whipworm|trichuri\w*/i,
  /ตัวตืด|เม็ดตืด|tapeworm|cestod\w*/i, /ใบไม้|\bflukes?\b|trematod\w*/i, /ตัวกลม|ไส้เดือน|roundworm|ascari\w*/i,
];
const FUNGUS_NAMED_WORM = 'helminthosporium';
// "กระเพาะ" alone is the stomach, not the bladder of the urine or of a fish's air.
const OTHER_BLADDER = /กระเพาะ(?:ปัสสาวะ|ลม)|bladder/i;
// What these rows are part of, as a reader asks for it.
const PART_OF = {
  'primordial-follicle': 'รังไข่ ovary', 'secondary-follicle': 'รังไข่ ovary', 'mature-follicle': 'รังไข่ ovary',
  alveoli: 'ปอด lung', bronchiole: 'ปอด lung',
  'real-heart-open': 'ห้อง ลิ้นไมทรัล chambers ventricle mitral valve chordae tendineae papillary muscle',
  'real-eye-tapetum': 'ลูกตา จอตา fundus retina choroid optic nerve', 'real-eye-iris': 'ลูกตา eye', 'real-eye-ciliary': 'ลูกตา eye ciliary body', 'real-eye': 'eye cornea กระจกตา limbus sclera',
};
// Pictures nobody has here: a row counts as one only when its own words say it was made so.
const MADE_SO = [
  /อั[ลน]ตร้?า\s?ซาวน?ด์?|ultraso\w*|sonogra\w*|echocardio\w*|เอคโค่?/i, /\bct\b|ซีที(?:สแกน)?|tomogra\w*/i, /\bmri\b|เอ็มอาร์ไอ/i,
  /\be[ck]g\b|คลื่นไฟฟ้าหัวใจ/i, /endoscop\w*|ส่องกล้อง/i,
];
// A question about a disease wants the diseased tissue before the healthy one.
const DISEASE = /มะเร็ง|เนื้องอก|อักเสบ|ติดเชื้อ|โรค|tumou?r|cancer|(?:om|it)(?:a|is)\b|patholog|lesion|infect/i;
// What a question asks of a thing, which no picture is named for.
const ASPECT = /โครงสร้าง|ส่วนประกอบ|ลักษณะ|อธิบาย|สรุป|เล่า|เรื่อง|เกี่ยวกับ|\b(?:structure|explain|summari[sz]e|about)\b/gi;
// How sure a picture beside an answer has to be: "หมาขาหัก" is not a film of a broken bone plate.
const BESIDE_AT = 0.36;
const plain = (t) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
const WORDS = new Intl.Segmenter('th', { granularity: 'word' });
const wordsOf = (t) => [...WORDS.segment(t.toLowerCase())].filter((s) => s.isWordLike).map((s) => s.segment);
// The word list drops what is this short (รก, ขน, หู, ตา); in a name it stands alone or ends a word (รูขุมขน).
const namedShort = (d, w) => (d.words ||= wordsOf(d.name.join(' '))).some((x) => x === w || x.endsWith(w));

// ── what is asked ───────────────────────────────────────────────────

// The words that name a kind of picture, taken out before the subject is read. A name of a kind
// of germ stays in: it is a subject too, and alone it opens its own part of the shelf (`of`).
const KINDS = [
  { id: 'film', re: /x[\s-]?rays?\b|เอ็?[กค]ซ?์?\s?-?เรย์|ฟิล์ม|รังสี|radiograph\w*|radiolog\w*/gi },
  { id: 'tissues', re: /เนื้อเยื่อ|จุลกายวิภาค(?:ศาสตร์)?|ใต้กล้อง|กล้องจุลทรรศน์|histology|\bhisto\b|microscop\w*/gi },
  { id: 'lesions', re: /พยาธิวิทยา|รอยโรค|ชิ้นเนื้อ|histopatholog\w*|patholog\w*|lesions?\b/gi },
  { id: 'models', re: /3\s?มิติ|สามมิติ|โมเดล|\b3\s?d\b|models?\b|atlas|แอตลาส/gi },
  { id: 'specimens', re: /อวัยวะ(?:ของ)?จริง|ของจริง|ดอง|specimens?\b/gi },
];
const GERMS = [
  { re: /แบคทีเรีย|bacteri\w*/gi, of: ['bacteria'] },
  { re: /เชื้อรา|สาหร่าย|fung\w*/gi, of: ['fungi'] },
  { re: /ไวรัส|virus\w*/gi, of: ['virus'] },
  { re: /ปรสิต|โปรโตซัว|หนอนพยาธิ|พยาธิ(?!วิทยา|สภาพ)|parasit\w*|protozoa\w*/gi, of: ['gut', 'haemo'] },
  { re: /เชื้อ(?:โรค)?|จุลชีพ|microb\w*|germs?\b/gi, of: null },
];
// What a request for a picture says around its subject. Thai runs its words together, so these are cut out as text.
const REQUEST = /ภาพถ่าย|รูปถ่าย|ภาพจริง|รูปจริง|ของจริง|จริงๆ|จริง|รูปภาพ|ภาพ|รูป|สไลด์|vet\s?mock|เว็ตม็อค|เวทมอค|หมายถึง|เท่าไหร่|ทั้งหมด|อะไรบ้าง|บ้างไหม|บ้างมั้ย|หรือเปล่า|หรือป่าว|ช่วย|อยากดู|อยากเห็น|ขอดู|ขอ|ให้ดู|ให้หน่อย|หน่อย|ส่งมา|หน้าตา|เป็นยังไง|เป็นไง|ยังไง|แบบไหน|ไหม|มั้ย|มั๊ย|ครับ|ค่ะ|คะ|นะ|จาก|มี|\b(?:pictures?|photos?|images?|pics?|slides?|show|me|please|any|real|of|the|an?|do|does|you|have|from|in|is|are|there|what|look|like|see|want|to|can|i)\b/gi;

/** The kinds a question names, `only` the rows it means when it names a part of one, and the words left for its subject. */
export function readAsk(query) {
  const kinds = [];
  let rest = ` ${query} `;
  for (const k of KINDS) {
    if (rest.search(k.re) < 0) continue;
    kinds.push(k.id);
    rest = rest.replace(k.re, ' ');
  }
  // the word list reads หมาใน as the wild dog, in "x-ray หมาในช่องท้อง" too
  const tidy = (t) => t.replace(/หมาใน/g, 'หมา ใน ').replace(REQUEST, ' ').replace(/[?!.,"'“”()]+/g, ' ').replace(/\s+/g, ' ').trim();
  rest = tidy(rest);
  if (kinds.includes('film')) {
    const parts = PART_ASKED.filter(([, re]) => rest.search(re) >= 0);
    const left = tidy(parts.reduce((t, [, re]) => t.replace(re, ' '), rest));
    const animals = speciesIn(left);
    // "x-ray ช่องอกแมว": a part, an animal, and nothing else to look for
    if (!buildConcepts(left).concepts.some((c) => c.core && !c.species)) {
      return { kinds, rest: '', parts: parts.map(([id]) => id), animals, only: (d) => !parts.length || parts.some(([id]) => id === d.part) };
    }
  }
  const germs = GERMS.filter((g) => rest.search(g.re) >= 0);
  // "มีภาพปรสิตไหม" asks for a part of the shelf; "พยาธิตัวตืด" for one thing on it.
  if (germs.length && !tidy(germs.reduce((t, g) => t.replace(g.re, ' '), rest))) {
    const { of } = germs[0];
    return { kinds: [...kinds, 'microbes'], rest: '', only: (d) => !of || of.includes(d.of) };
  }
  return { kinds, rest };
}

const LABEL = {
  film: ['ฟิล์มเอกซเรย์', 'X-ray films'],
  ...Object.fromEntries(SHELVES.map((s) => [s.id, [s.th, s.en]])),
  models: ['โมเดล 3 มิติ', '3D models'],
  slides: ['ภาพจากสไลด์', 'Slide figures'],
};

function shape(doc, score, more = 0) {
  const [first, ...others] = doc.pictures;
  const at = (p) => ({ image: pictureUrl(p.src), thumb: pictureUrl(p.src, PICTURE_WIDTHS[0]), width: p.width, height: p.height, credit: p.credit, ...(p.licence ? { licence: p.licence } : {}), ...(p.sourceUrl ? { sourceUrl: p.sourceUrl } : {}), ...(p.stain ? { stain: p.stain } : {}) });
  return {
    kind: doc.kind, id: doc.id, title: clip(doc.name[0], 120), titleEn: clip(doc.name[1], 120),
    about: clip(doc.about[0], 100), aboutEn: clip(doc.about[1], 100), see: clip(doc.see[0], 220), seeEn: clip(doc.see[1], 220),
    url: doc.url, count: doc.pictures.length, ...(score === undefined ? {} : { score }), ...at(first),
    ...(more && others.length ? { more: others.slice(0, more).map(at) } : {}),
  };
}

// A few of a kind, one from each group in turn, another few tomorrow.
function browse(docs, max, day, groupOf) {
  const groups = new Map();
  for (const d of docs) groups.set(groupOf(d), [...(groups.get(groupOf(d)) || []), d]);
  const lists = [...groups.values()].map((l) => l.map((_, i) => l[(i + day) % l.length]));
  const out = [];
  for (let i = 0; out.length < max && lists.some((l) => l[i]); i += 1) for (const l of lists) if (l[i] && out.length < max) out.push(l[i]);
  return out;
}

/**
 * @param {object} corpus  loadCorpus()
 * @param {{ query: string, terms?: string[], member?: boolean, max?: number, skip?: number, beside?: boolean, day?: number }} ask
 *   skip: how many of these the reader has seen already, so "more" goes on from there.
 *   beside: the pictures stand next to an answer about something else, so only a row that carries the
 *   question's own subject in its name counts, and nothing is said about what is not there.
 * @returns {{ kinds: string[], exact: boolean, instead?: boolean, items: object[], have: { kind: string, label: string, labelEn: string, count: number }[], locked: number }}
 */
export function findPictures(corpus, { query, terms = [], member = false, max = 6, skip = 0, beside = false, day = Math.floor(Date.now() / 86_400_000) }) {
  const { docs, index, count } = pictureIndex(corpus);
  const { kinds, rest, only = () => true, animals: of } = beside ? { kinds: [], rest: query.replace(ASPECT, ' ') } : readAsk(query);
  const have = (kinds.length ? kinds : Object.keys(LABEL)).filter((k) => count[k] && (member || OPEN.has(k)))
    .map((k) => ({ kind: k, label: LABEL[k][0], labelEn: LABEL[k][1], count: docs.reduce((n, d) => n + (d.kind === k && only(d) ? d.pictures.length : 0), 0) }));
  const asked = kinds.length ? new Set(kinds) : null;
  const mine = (d) => member || d.open;
  const out = { kinds, exact: false, items: [], have: beside ? [] : have, locked: 0 };

  const { concepts } = rest ? buildConcepts(rest, { extraTerms: terms }) : { concepts: [] };
  const subjects = concepts.filter((c) => c.core && !c.species);
  const short = subjects.length || beside ? [] : [...new Set(concepts.filter((c) => !c.core).flatMap((c) => c.forms.map((f) => f.thai).filter(Boolean)))];
  const byShort = docs.flatMap((d, i) => (short.some((w) => namedShort(d, w)) ? [{ i, score: d.kind === 'slides' ? 12 : 24, coverage: 1 }] : []));
  if (short.length && !byShort.length) return out; // a word nothing here is called by
  if (!subjects.length && !byShort.length) {
    if (beside) return out;
    const wanted = new Set([...(of || []), ...concepts.map((c) => c.species).filter(Boolean)]);
    const named = docs.filter((d) => (asked ? asked.has(d.kind) && only(d) : d.kind !== 'slides'));
    const theirs = wanted.size ? named.filter((d) => [...animalsOf(d)].some((a) => wanted.has(a))) : named;
    const pool = theirs.length || !of ? theirs : named;
    const open = pool.filter(mine);
    return { ...out, exact: theirs.length > 0, items: browse(open, skip + max, day, (d) => (asked ? d.of : d.kind)).slice(skip).map((d) => shape(d)), locked: pool.length - open.length };
  }

  const titled = new Set(byShort.map((r) => r.i)); // rows that carry the subject in their name, and not only its animal
  const holds = subjects.map((c) => { // and the rows that hold each part of it at all
    const rows = new Set();
    for (const f of c.forms) for (const [d, h] of index.hits(f)) { rows.add(d); if (h.title) titled.add(d); }
    return rows;
  });
  const whole = (i) => !holds.length || holds.filter((rows) => rows.has(i)).length / holds.length > 0.7;
  const how = MADE_SO.filter((re) => re.test(query));
  const madeSo = (d) => how.every((re) => re.test(d.title));
  const worm = WORM.test(rest);
  const stomach = /กระเพาะ(?!ปัสสาวะ|ลม)/.test(rest);
  const named = WORMS.filter((re) => re.test(rest));
  const other = (d) => (worm && !(named.length ? named : [WORM]).some((re) => re.test(`${d.title} ${d.text}`))) || (stomach && OTHER_BLADDER.test(d.title))
    || (d.id === FUNGUS_NAMED_WORM && !/sporium|รา/i.test(rest));
  const animals = new Set(concepts.map((c) => c.species).filter(Boolean));
  const elsewhere = (d) => animals.size > 0 && animalsOf(d).size > 0 && ![...animalsOf(d)].some((a) => animals.has(a));
  const phrase = plain(rest);
  const stray = (d) => !animals.size && speciesIn(d.name[0]).size > 0 && !speciesIn(rest).size;
  const latin = (rest.toLowerCase().match(/[a-z][a-z-]{4,}/g) || []).filter((w) => !speciesIn(w).size);
  const called = (d) => phrase.length > 1 && d.name.some((n) => plain(n) === phrase || (plain(n).startsWith(phrase) && !stray(d)));
  const typed = (d) => (!stray(d) && latin.length > 0 && latin.every((w) => d.name.some((n) => n.toLowerCase().split(/[^a-z-]+/).includes(w))));
  const ill = DISEASE.test(rest);
  // Asked for no kind, a picture of the thing itself comes before a film or a slide that shows it among others.
  // A fish's kidney waits behind the kidney when no animal was named.
  const weight = (d) => (asked || (d.kind !== 'slides' && d.kind !== 'film') ? 1 : 0.6)
    * (stray(d) ? 0.5 : 1)
    * (ill && d.kind === 'tissues' ? 0.6 : 1)
    * (FALSE_NAME.test(d.name.join(' ')) && !FALSE_NAME.test(rest) ? 0.4 : 1);
  const results = byShort.length ? byShort : index.rank(concepts, { limit: 80 }).results;
  // A name typed as it stands ("ไตปลา", which the word list reads as a dish) is found without the index.
  if (!results.length && !beside) docs.forEach((d, i) => { if (called(d)) results.push({ i, score: 0.8, coverage: 1 }); });
  const ranked = results
    .map((r) => ({ ...r, doc: docs[r.i], score: r.score * weight(docs[r.i]) * (titled.has(r.i) ? 1.5 : 1) * (typed(docs[r.i]) ? 2 : called(docs[r.i]) ? 1.5 : 1) }))
    .filter((r) => !other(r.doc))
    .filter((r) => (!asked || asked.has(r.doc.kind) || (r.doc.kind === 'slides' && !asked.has('film') && !asked.has('models')))
      && r.coverage >= (beside ? 0.6 : 0.5) && (!beside || (titled.has(r.i) && (!FALSE_NAME.test(r.doc.name.join(' ')) || FALSE_NAME.test(rest)))))
    .sort((a, b) => b.score - a.score || a.i - b.i);
  const top = ranked[0]?.score || 0;
  const near = ranked.filter((r) => r.score >= top * 0.45 && r.coverage >= ranked[0].coverage * 0.8);
  const fits = near.filter((r) => !elsewhere(r.doc) && (!beside || relevance(r.score) >= BESIDE_AT));
  // A disease typed by its name is only that disease.
  const same = ill ? fits.filter((r) => typed(r.doc)) : [];
  const right = same.length ? same : fits;
  const pool = right.length ? right : beside ? [] : near;
  const shown = pool.filter((r) => mine(r.doc)).slice(skip, skip + max);
  // No model or specimen of it: a photograph or a slide of the same thing, called that. (Healthy tissue is not
  // swapped for a lesion, nor a film for anything: those are different answers.)
  if (!shown.length && kinds.length === 1 && (asked.has('models') || asked.has('specimens'))) {
    const same = findPictures(corpus, { query: rest, terms, member, max, skip, day });
    if (same.exact) return { ...same, kinds, exact: false, instead: true, have, locked: pool.length - pool.filter((r) => mine(r.doc)).length };
  }
  return {
    ...out, exact: right.length > 0 && shown.length > 0 && whole(right[0].i) && madeSo(right[0].doc),
    items: shown.map((r) => shape(r.doc, relevance(r.score), shown.length < 3 ? 3 : 0)),
    locked: pool.length - pool.filter((r) => mine(r.doc)).length,
  };
}
