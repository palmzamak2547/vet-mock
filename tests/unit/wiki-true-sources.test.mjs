// ============================================================
// wiki-true-sources.test.mjs: a reference opens the document it was read from
// ============================================================
// The ingest pass named a guideline by its organisation and year. The second
// chapter WOAH published in 2021 therefore took the id of the first, and a
// student who pressed "WOAH 2021" under fowl pox, Newcastle disease or horse
// piroplasmosis got the chapter on infectious laryngotracheitis: 245
// references in all (5.347.0). Three rules read from the data itself, one
// table of what each repaired article has to cite, and the id function.
// ============================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, resolveSource, workOf } from '../../src/lib/vetwiki/sources.js';
import { VERIFICATIONS } from '../../src/lib/vetwiki/verification.js';
import { citationRest } from '../../src/lib/vetwiki/cite.js';
import { sameDocument, sourceIdFor } from '../../scripts/lib/source-id.mjs';

const refs = [];
for (const [topic, sections] of Object.entries(VERIFICATIONS)) {
  for (const entry of Object.values(sections)) {
    for (const claim of entry.claims || []) {
      for (const ref of claim.sourceRefs || []) {
        const src = SOURCES[ref.sourceId];
        if (src) refs.push({ topic: topic.split('--')[1], claim: claim.id, src, locator: ref.locator || '' });
      }
    }
  }
}
const bySource = new Map();
for (const r of refs) bySource.set(r.src.id, [...(bySource.get(r.src.id) || []), r]);

const numbered = (text) => [...String(text).matchAll(/\b(?:Chapter|Article)\s+(\d+(?:\.\d+)+)/gi)].map((m) => m[1]);
const within = (n, chapter) => n === chapter || n.startsWith(`${chapter}.`) || chapter.startsWith(`${n}.`);

test('a source that is one chapter is cited for that chapter only', () => {
  assert.ok(refs.length > 3000, `${refs.length} references read`);
  const wrong = [];
  for (const r of refs) {
    const [chapter] = numbered(r.src.title);
    if (!chapter) continue;
    for (const n of numbered(r.locator)) if (!within(n, chapter)) wrong.push(`${r.claim}: ${n} of "${r.src.title}"`);
  }
  assert.deepEqual(wrong, []);
});

test('one web page has one date, and one law stands in one issue of the Gazette', () => {
  const day = /\b\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/g;
  const issue = /เล่ม\s*\d+\s*ตอน(?:ที่)?\s*(?:พิเศษ\s*)?\d+/g;
  for (const [id, list] of bySource) {
    for (const [what, re] of [['dates', day], ['Gazette issues', issue]]) {
      const seen = new Set(list.flatMap((r) => r.locator.match(re) || []).map((s) => s.replace(/\s+|ที่/g, '')));
      assert.ok(seen.size <= 1, `${id} (${SOURCES[id].title}) is cited with ${seen.size} ${what}: ${[...seen].join(', ')}`);
    }
  }
});

// [article, the organisation whose references were wrong there, what they must name]
const TRUE_SOURCES = [
  ['avian-pox', /World Organisation/, /fowlpox/i],
  ['avian-nd', /World Organisation/, /newcastle|avian influenza/i],
  ['avian-myco', /World Organisation/, /mycoplasm/i],
  ['avian-mpv', /World Organisation/, /metapneumovirus/i],
  ['avian-lt', /World Organisation/, /laryngotracheitis/i],
  ['avian-ib', /World Organisation/, /infectious bronchitis/i],
  ['avian-serology', /World Organisation/, /mycoplasm|avian influenza|fowlpox/i],
  ['avian-vaccine-prog', /World Organisation/, /mycoplasm|newcastle|fowlpox/i],
  ['zoo-ai-basic', /World Organisation/, /avian influenza/i],
  ['zoo-bacterial', /World Organisation/, /brucell/i],
  ['zoo-prion', /World Organisation|Merck/, /spongiform|scrapie/i],
  ['equine-parasites', /World Organisation/, /piroplasmosis|trypanosoma/i],
  ['equine-poa', /World Organisation/, /equine infectious anaemia/i],
  ['swine-fmd', /World Organisation/, /foot and mouth/i],
  ['aqua-shrimp-diseases', /World Organisation/, /aquatic/i],
  ['aqua-fish-diseases', /World Organisation/, /aquatic/i],
  ['zoo-vbz', /World Health Organization/, /japanese encephalitis|rift valley|yellow fever|crimean|dengue|vector|west nile|chikungunya|zika/i],
  ['oh-vet-role', /World Health Organization/, /mercury|lead poisoning|rabies|one health|zoono|antimicrobial/i],
];
for (const [topic, org, names] of TRUE_SOURCES) {
  test(`${topic}: every guideline of ${org.source.replace(/\|/g, ' or ')} is about the subject of the article`, () => {
    const list = refs.filter((r) => r.topic === topic && r.src.kind !== 'primary-literature' && r.src.kind !== 'journal' && org.test(r.src.organization));
    assert.ok(list.length > 0, 'the article still cites them');
    const off = [...new Set(list.filter((r) => !names.test(r.src.title)).map((r) => `${r.src.id}: ${r.src.title}`))];
    assert.deepEqual(off, []);
  });
}

test('a document whose name was never written down says so and carries no link', () => {
  for (const id of ['woah-trade-standards-role', 'fao-ukraine-maize-2022']) {
    assert.match(SOURCES[id].title, /ไม่ได้บันทึกชื่อเอกสารไว้/);
    assert.equal(SOURCES[id].url, undefined);
    assert.equal(SOURCES[id].availability, 'named');
  }
});

test('two documents of one organisation and year get two ids', () => {
  const org = 'World Organisation for Animal Health (WOAH)';
  const lt = { title: 'Chapter 3.3.3 Avian infectious laryngotracheitis', organization: org, year: 2021, url: 'https://www.woah.org/x/3.03.03_AVIAN_INF_LARYNGO.pdf' };
  const nd = { title: 'Chapter 3.3.10 Newcastle disease', organization: org, year: 2021, url: 'https://www.woah.org/x/3.03.10_NEWCASTLE_DIS.pdf' };
  const shelf = new Map();
  const put = (doc) => { const id = sourceIdFor(doc, (at) => shelf.get(at)); if (!shelf.has(id)) shelf.set(id, doc); return id; };
  const [a, b] = [put(lt), put(nd)];
  assert.notEqual(a, b);
  assert.equal(put({ ...nd, url: 'http://woah.org/x/3.03.10_NEWCASTLE_DIS.pdf#page=4' }), b, 'the same document keeps its id');
  assert.equal(put(lt), a);
  const thai = ['พระราชบัญญัติโรคระบาดสัตว์ พ.ศ. 2558', 'พระราชบัญญัติโรคติดต่อ พ.ศ. 2558', 'ข้อกำหนดทั่วไปในการรับรอง'].map((title) => put({ title, organization: 'ราชกิจจานุเบกษา', year: 2558 }));
  assert.equal(new Set(thai).size, 3, 'Thai titles, which leave nothing for a slug, are told apart too');
  for (const id of shelf.keys()) assert.match(id, /^[a-z0-9-]+$/);
});

test('an id already in the registry is reused for its own document and no other', () => {
  const registered = SOURCES['guide-world-organisation-for-2021'];
  const lookup = (id) => SOURCES[id];
  assert.equal(sourceIdFor(registered, lookup), registered.id);
  const other = sourceIdFor({ ...registered, title: 'Another chapter', url: 'https://www.woah.org/other.pdf' }, lookup);
  assert.notEqual(other, registered.id);
  assert.equal(sameDocument({ title: 'Rabies' }, { title: 'Rabies.' }), true);
  assert.equal(sameDocument({ title: 'Manual', url: 'https://a.org/1' }, { title: 'Manual', url: 'https://a.org/2' }), false);
});

test('a document read again keeps the id it has, whatever that id is called', () => {
  const lookup = (id) => SOURCES[id];
  const shelf = Object.values(SOURCES);
  // As the importer sees a record: its fields, not its id.
  const again = ({ pmid, doi, url, title, organization, year }) => sourceIdFor({ pmid, doi, url, title, organization, year }, lookup, shelf);
  assert.equal(again(SOURCES['woah-manual-fowlpox-2023']), 'woah-manual-fowlpox-2023');
  const moved = shelf.filter((s) => again(s) !== s.id && workOf(SOURCES[again(s)]) !== workOf(s)).map((s) => `${s.id} -> ${again(s)}`);
  assert.deepEqual(moved, []);
  // An index page that two works share names neither of them.
  const index = 'https://a.org/codes';
  const two = [{ id: 'x', title: 'Code X', url: index }, { id: 'y', title: 'Code Y', url: index }];
  assert.ok(!['x', 'y'].includes(sourceIdFor({ title: 'Code Z', url: index, organization: 'A', year: 2020 }, () => null, two)));
});

test('a source line names the organisation once', () => {
  assert.deepEqual(citationRest({ citation: 'Rabies. World Health Organization. 2024.', organization: 'World Health Organization', year: 2024 }), []);
  assert.deepEqual(citationRest({ title: 'Rabies', organization: 'World Health Organization', year: 2024 }), ['World Health Organization', '2024']);
  assert.ok(resolveSource({ sourceId: 'who-yellow-fever-2025' }).citation.includes('World Health Organization'));
});
