// ============================================================
// The pictures an answer may show (ai/pictures.js), and their JPEGs (/api/picture)
// ============================================================
// A student asked Athene "มีภาพ X ray ไหม", then "หมายถึงจาก VetMock", and was told nobody knew,
// while thirty films stood in the lab. Held here: a request finds the kind, the part, the animal and
// the subject it names; what is shown for something else is called that (`exact`); a figure of our
// slides reaches a member only; every picture has its credit and an address the endpoint serves; and
// the endpoint fetches nothing that is not on the list.

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

import { loadCorpus } from '../../api/_lib/ai/corpus.js';
import { findPictures, pictureIndex, readAsk } from '../../api/_lib/ai/pictures.js';
import { isShownPicture, pictureFile, pictureUrl, PICTURE_WIDTHS } from '../../api/_lib/ai/picture-files.js';
import { bridgeSearch, validateBridge } from '../../api/_lib/ai/bridge.js';
import { SHARED_ABBREVIATIONS, buildConcepts } from '../../api/_lib/ai/concepts.js';
import { quizTopic } from '../../api/_lib/ai/quiz.js';
import { readSubjects } from '../../api/_lib/ai/subjects.js';
import { noteLink } from '../../api/_lib/ai/links.js';
import picture, { readPicture } from '../../api/picture.js';
import { FILM_CASES } from '../../src/data/film-cases.js';
import { filmAsked, filmPath } from '../../src/lib/film/cases.js';
import { noteAsked, noteHref } from '../../src/lib/note-retry.js';

const corpus = await loadCorpus();
const find = (query, over = {}) => findPictures(corpus, { query, member: true, day: 3, ...over });
const beside = (query, over = {}) => find(query, { beside: true, max: 3, ...over });
const names = (r) => r.items.map((i) => i.titleEn);

test('a kind of picture: how many there are, and a few from different groups', () => {
  const r = find('มีภาพ X ray ไหม');
  assert.deepEqual([r.kinds, r.exact, r.have.map((h) => h.count)], [['film'], true, [FILM_CASES.length]]);
  assert.equal(r.items.length, 6);
  assert.ok(new Set(r.items.map((i) => FILM_CASES.find((c) => c.id === i.id).group)).size >= 3);
  assert.notDeepEqual(names(find('มีภาพ X ray ไหม', { day: 4 })), names(r), 'others tomorrow');
  for (const q of ['ขอดูเอกซเรย์หน่อย', 'มีฟิล์มไหมครับ', 'show me an x-ray', 'ภาพเอ็กซเรย์จาก VetMock']) assert.deepEqual([readAsk(q).kinds, readAsk(q).rest], [['film'], ''], q);
  const all = find('หมายถึงจาก Vetmock');
  assert.ok(new Set(all.items.map((i) => i.kind)).size >= 5, 'no kind named: one of each');
});

test('a film by its part, its animal, both, or its finding', () => {
  const cats = find('ขอดูภาพ X-ray ช่องอกแมว');
  assert.ok(cats.exact && cats.items.length >= 3);
  assert.ok(cats.items.every((i) => /cat|persian/i.test(i.aboutEn) && /chest/i.test(i.aboutEn)), cats.items.map((i) => i.aboutEn).join(' | '));
  assert.ok(find('x-ray นก').items.every((i) => /owl/i.test(i.aboutEn)), 'an owl is a bird, not a cat (นกเค้าแมว)');
  assert.ok(find('ภาพช่องท้องหมาใน x-ray').items.every((i) => /Labrador|Terrier/.test(i.aboutEn)), 'หมาใน is a dog in something');
  assert.match(names(find('ฟิล์มเข็มในหัวใจ'))[0], /needle/);
  const dogs = find('ขอภาพเอกซเรย์อกสุนัข');
  assert.ok(dogs.exact && dogs.items.length >= 2);
  assert.ok(dogs.items.every((i) => /chest/i.test(i.aboutEn)), `อก alone is the chest too: ${dogs.items.map((i) => i.aboutEn).join(' | ')}`);
  const cow = find('x-ray วัว');
  assert.ok(!cow.exact && cow.items.length, 'no cow: others, and called others');
});

test('no 3D model of it: pictures of the same thing, said to be another kind', () => {
  assert.ok(find('อยากดูโมเดลหัวใจหมา', { member: true }).exact, 'a member turns the dog whose heart it is');
  const heart = find('อยากดูโมเดลหัวใจหมา', { member: false });
  assert.ok(!heart.exact && heart.instead && heart.items.length && heart.locked === 1);
  assert.ok(heart.items.every((i) => i.kind !== 'models'), names(heart).join(' | '));
  assert.equal(names(heart)[0], 'Heart');
  assert.ok(!find('ภาพเนื้อเยื่อตับ', { member: false }).instead, 'healthy tissue is not swapped for a lesion');
  assert.ok(!find('โมเดลเครื่องบิน').items.length);
});

test('a subject by name, in Thai or English; nothing is made up for what is not here', () => {
  assert.deepEqual(names(find('ขอภาพ mast cell tumor')), ['Mast cell tumour']);
  assert.equal(names(find('ภาพหัวใจจริง'))[0], 'Heart');
  assert.match(names(find('show me a histology picture of the kidney'))[0], /^Renal/, 'not a fish\'s');
  assert.equal(names(find('รูปไตปลา'))[0], 'Kidney, fish');
  assert.ok(names(find('ขอดูภาพเซลล์ตับอ่อน')).every((n) => /pancrea|islet/i.test(n)), 'ตับอ่อน is not a soft liver');
  assert.match(names(find('ภาพ rabies'))[0], /^Rabies/);
  assert.deepEqual(names(find('ภาพ demodex')), ['Demodicosis']);
  assert.deepEqual(find('ภาพ trichinella').items, []);
  assert.equal(find('ภาพ sarcoptes').exact, false, 'another mite is said to be another');
  assert.ok(find('มีภาพปรสิตไหม').have[0].count < find('มีภาพเชื้อไหม').have[0].count);
});

test('what is not on a shelf is said not to be there, and a short word finds its organ', () => {
  for (const q of ['อยากดูภาพพยาธิหัวใจ', 'ภาพพยาธิตัวกลม', 'ภาพดอกไม้', 'รูปหมาพันธุ์คอร์กี้', 'x-ray นิ่ว']) {
    assert.deepEqual([find(q).exact, names(find(q))], [false, []], q);
  }
  for (const q of ['ภาพ CT สมอง', 'ultrasound ท้องหมา', 'รูปปอดหมูติดเชื้อ', 'x-ray งู']) assert.equal(find(q).exact, false, `${q}: what is shown is of something else`);
  for (const [q, first] of [
    ['ภาพรก', /^Placent/], ['ภาพขน', /[Hh]air/], ['ภาพหู', /\b[Ee]ar\b/], ['รูปตาแมว', /eye|Iris|Conjunctiva/], ['ภาพรังไข่', /follicle/],
    ['ภาพ lymphoma', /lymphoma/], ['ภาพเนื้องอกเต้านม', /Mammary carcinoma/], ['ภาพกระเพาะ', /^Stomach$/], ['ภาพกระเพาะปัสสาวะ', /Urinary bladder/],
    ['ภาพ pancreas', /pancreas/], ['ภาพปอด', /[Ll]ung/], ['ภาพพยาธิปอดแมว', /^Lungworm/], ['mitral valve', /^Heart, opened/], ['ภาพห้องหัวใจ', /^Heart, opened/], ['lungworm', /^Lungworm/],
    ['ภาพม่านตา', /^Iris/], ['ภาพเลนส์ตา', /^Lens/], ['tapetum lucidum', /^Tapetum/], ['ciliary body', /^Lens and ciliary/],
  ]) assert.match(names(find(q))[0], first, q);
});

test('asked for more, the next ones come and none twice', async () => {
  for (const [query, max] of [['มีภาพ X ray ไหม', 4], ['ภาพตับ', 2]]) {
    const page = async (skip) => (await bridgeSearch(validateBridge({ op: 'pictures', query, member: true, max, skip }), { env: {} })).pictures.items.map((d) => d.image);
    const [first, second, end] = [await page(0), await page(max), await page(400)];
    assert.ok(first.length === max && second.length > 0, query);
    assert.equal(new Set([...first, ...second]).size, first.length + second.length, query);
    assert.deepEqual(end, []);
  }
});

test('beside an answer: only a picture named for what was asked', () => {
  assert.deepEqual(names(beside('mast cell tumor ในหมารักษายังไง')), ['Mast cell tumour']);
  assert.deepEqual(names(beside('โรคพิษสุนัขบ้ามีอาการอะไรบ้าง')), ['Rabies encephalitis (Negri body)'], 'pseudorabies is another disease');
  assert.ok(names(beside('หมาเป็น lymphoma รักษายังไง')).every((n) => /lymphoma/.test(n)));
  for (const q of ['สวัสดีครับ', 'หมาขาหัก', 'วิธีคิดเกรด', 'ขนาดยา meloxicam ในแมว', 'หัวใจหมามีกี่ห้อง', 'หมากินช็อกโกแลต', 'feline panleukopenia']) assert.deepEqual(beside(q).items, [], q);
});

test('an abbreviation two diseases share joins neither to the other', () => {
  const forms = (q) => buildConcepts(q).concepts.flatMap((c) => c.forms).map((f) => f.thai || f.re.source).join(' ');
  assert.ok(!/fowl|avian/.test(forms('feline panleukopenia')));
  assert.ok(!/circovirus/.test(forms('packed cell volume')));
  for (const a of SHARED_ABBREVIATIONS) assert.ok(buildConcepts(a).concepts.length, a);
});

test('a figure of our slides is a member\'s; a published one is everyone\'s, with its credit', () => {
  const guest = find('ภาพโคโลนีแบคทีเรีย', { member: false });
  assert.ok(guest.items.length === 0 && guest.locked > 0);
  for (const q of ['มีรูปอะไรบ้าง', 'ภาพหัวใจ', 'มีภาพเนื้อเยื่อไหม', 'ภาพ rabies']) {
    const r = find(q, { member: false, max: 10 });
    assert.ok(r.items.every((i) => i.licence && i.credit && /^https:/.test(i.sourceUrl)), q);
    assert.ok(r.have.every((h) => ['film', 'lesions', 'specimens'].includes(h.kind)), q);
  }
});

test('every picture is a file here, has its credit, and has an address the endpoint takes', () => {
  const { docs } = pictureIndex(corpus);
  assert.ok(docs.length > 900);
  for (const d of docs) for (const p of d.pictures) {
    assert.ok(p.credit, `${d.kind}/${d.id}`);
    assert.ok(existsSync(`public${p.src}`), p.src);
    const [, w, at] = /^https:\/\/vetmock\.com\/pictures\/(\d+)\/(.+)\.jpg$/.exec(pictureUrl(p.src));
    assert.equal(pictureFile(at), p.src);
    assert.deepEqual(readPicture({ w, at }), { src: p.src, width: PICTURE_WIDTHS[1] });
  }
});

const fakeRes = () => ({ headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, status(c) { this.code = c; return this; }, send(b) { this.body = b; return this; }, end() { return this; } });
const at = `film/${FILM_CASES[0].id}`;

test('the endpoint makes a JPEG no wider than asked, for any site', async () => {
  const res = fakeRes();
  let asked;
  await picture({ method: 'GET', query: { w: '480', at } }, res, { fetchImpl: async (u) => { asked = u; return new Response(readFileSync(`public/figures/${at}.webp`)); } });
  assert.equal(asked, `https://vetmock.com/figures/${at}.webp`);
  const meta = await sharp(res.body).metadata();
  assert.deepEqual([res.code, meta.format, meta.width <= 480, res.headers['content-type'], res.headers['cross-origin-resource-policy']], [200, 'jpeg', true, 'image/jpeg', 'cross-origin']);
  assert.match(res.headers['cache-control'], /s-maxage=31536000/);
});

test('a LINE card gets a picture of at most 1,024 pixels on either side, a tall one too', async () => {
  const { docs } = pictureIndex(corpus);
  const tall = docs.flatMap((d) => d.pictures).reduce((a, b) => (b.height / b.width > a.height / a.width ? b : a));
  assert.ok(tall.height > tall.width);
  const res = fakeRes();
  await picture({ method: 'GET', query: { w: '960', at: /\/pictures\/960\/(.+)\.jpg$/.exec(pictureUrl(tall.src, 960))[1] } }, res, { fetchImpl: async () => new Response(readFileSync(`public${tall.src}`)) });
  const meta = await sharp(res.body).metadata();
  assert.deepEqual([res.code, meta.width <= 1024, meta.height <= 1024], [200, true, true]);
  // vercel.json sends each of these widths here
  const rule = JSON.parse(readFileSync('vercel.json', 'utf8')).rewrites.find((r) => r.destination.startsWith('/api/picture')).source;
  assert.deepEqual(/:w\(([\d|]+)\)/.exec(rule)[1].split('|').map(Number).sort((a, b) => a - b), [...PICTURE_WIDTHS].sort((a, b) => a - b));
});

test('it fetches nothing that is not on the list, and keeps no failure', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return new Response('', { status: 500 }); };
  for (const q of [{ w: '480', at: '../api/health' }, { w: '480', at: 'https://evil.example/x' }, { w: '9999', at }, { w: '480', at: `${at}?x` }, { w: '480' }, {}, { w: '480', at: [at] }]) {
    const res = fakeRes();
    await picture({ method: 'GET', query: q }, res, { fetchImpl });
    assert.equal(res.code, 404, JSON.stringify(q));
  }
  assert.equal(calls, 0);
  assert.ok(!isShownPicture('/figures/none.webp'));
  const failed = fakeRes();
  const { error } = console; console.error = () => {};
  await picture({ method: 'GET', query: { w: '480', at } }, failed, { fetchImpl });
  console.error = error;
  assert.deepEqual([failed.code, failed.headers['cache-control']], [502, 'no-store']);
  const post = fakeRes();
  await picture({ method: 'POST', query: { w: '480', at } }, post, { fetchImpl });
  assert.equal(post.code, 405);
  const cfg = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const order = cfg.headers.map((h) => h.source);
  assert.ok(order.indexOf('/pictures/(.*)') > order.indexOf('/(.*)'), 'the catch-all keeps every other file to this site');
});

test('a link opens the film or the section it names', () => {
  const id = FILM_CASES[2].id;
  assert.equal(filmPath(id), `/?film=${id}#lab`);
  assert.equal(filmAsked(new URL(filmPath(id), 'https://x').search, FILM_CASES), id);
  assert.equal(filmAsked('?film=nothing', FILM_CASES), null);
  const doc = corpus.docs.find((d) => d.kind === 'note');
  const url = new URL(noteLink(doc.subject, doc.topic, doc.heading));
  assert.deepEqual(noteAsked(url.search), { subject: doc.subject, topic: doc.topic, section: url.searchParams.get('at') });
  assert.ok(url.searchParams.get('at').startsWith(`${doc.subject}--${doc.topic}--`));
  assert.deepEqual(noteAsked(noteHref('com5').slice(1)), { subject: 'com5', topic: null, section: null });
  for (const bad of ['', '?note=', '?note=../x', '?topic=a']) assert.equal(noteAsked(bad), null, bad);
});

// ── the bridge ──────────────────────────────────────────────────────

const over = async (b) => bridgeSearch(validateBridge(b), { env: {}, deps: { rng: () => 0.5 } });

test('the bridge: pictures alone, and beside a search', async () => {
  const alone = await over({ op: 'pictures', query: 'มีภาพ X ray ไหม', member: false });
  assert.equal(alone.pictures.items.length, 6);
  assert.equal(alone.items, undefined, 'no text search was made');
  const both = await over({ op: 'search', query: 'mast cell tumor ในหมารักษายังไง', member: false, pictures: 2 });
  assert.deepEqual([names(both.pictures), both.items.length > 0], [['Mast cell tumour'], true]);
  assert.equal((await over({ op: 'search', query: 'mast cell tumor', member: false })).pictures, undefined, 'only when asked for');
});

test('the bridge: questions from the bank with the key the bank holds, for a member', async () => {
  const ask = 'ขอ PDF โจทย์พร้อมข้อยส์ พร้อมเฉลย วิชา Swine Medicine 20 ข้อ';
  const { quiz } = await over({ op: 'quiz', query: ask, member: true, max: 20 });
  assert.equal(quiz.questions.length, 20);
  const bank = new Map(corpus.docs.filter((d) => d.kind === 'question').map((d) => [`${d.q.subject}:${d.q.id}`, d.q]));
  for (const q of quiz.questions) {
    const real = bank.get(q.key);
    assert.equal(real.subject, 'swine-clinic');
    if (real.type !== 'tf') assert.deepEqual([q.options, q.answer], [real.options.map(String), real.answer]);
  }
  const guest = await over({ op: 'quiz', query: ask, member: false });
  assert.deepEqual([guest.quiz.questions, guest.reason], [[], 'members_only']);
  assert.equal(guest.locked, quiz.pool);
  const prrs = await over({ op: 'quiz', query: 'ข้อสอบ PRRS ในสุกร', member: true, max: 20 });
  assert.ok(prrs.quiz.questions.every((q) => /prrs/i.test(`${q.stem} ${q.options.join(' ')} ${q.topic}`) || /prrs|สืบพันธุ์และทางเดินหายใจ/i.test(JSON.stringify(corpus.docs.find((d) => d.q && `${d.q.subject}:${d.q.id}` === q.key)))));
  assert.equal((await over({ op: 'quiz', query: 'ขอโจทย์', member: true })).quiz.pool, 0, 'no topic, no guess');
});

test('the bridge: a file is a link a reader can open, for a member', async () => {
  const doc = { id: 'd1', slug: 'parvo-deck-1', title: 'Canine parvovirus lecture', kind: 'lecture', subject: 'infect', mime: 'application/pdf', page_count: 40, storage_provider: 'r2', status: 'published', visibility: 'all' };
  const fetchImpl = async (url) => {
    const u = String(url);
    if (u.includes('/rpc/library_search')) return Response.json([{ slug: doc.slug, page: 7, hits: 9, snippet: 'Canine parvovirus enteritis' }]);
    return Response.json(u.includes('/library_docs') ? [doc] : []);
  };
  const env = { SUPABASE_URL: 'https://db.test', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service-key' };
  const get = (member) => bridgeSearch(validateBridge({ op: 'files', query: 'ขอไฟล์ canine parvovirus', member }), { env, deps: { fetchImpl } });
  const { files } = await get(true);
  assert.equal(files[0].title, 'Canine parvovirus lecture');
  for (const f of files) assert.match(f.url, /^https:\/\/vetmock\.com\/\S*parvo-deck-1/, 'each file has its address');
  const guest = await get(false);
  assert.deepEqual([guest.files, guest.locked, guest.reason], [[], files.length, 'members_only']);
});

test('what a request for questions is about, without the request', () => {
  assert.equal(quizTopic('ขอโจทย์เรื่อง rabies 10 ข้อ เป็นไฟล์ PDF พร้อมเฉลย'), 'rabies');
  assert.deepEqual(readSubjects('swine medicine').ids, ['swine-clinic']);
  assert.equal(quizTopic(readSubjects('ข้อสอบ Swine Medicine 5 ข้อ').rest), '');
});
