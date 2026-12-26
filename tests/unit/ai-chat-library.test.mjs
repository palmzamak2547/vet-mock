// ============================================================
// ai-chat library — slides and handouts: found, ranked, opened, downloaded
// ============================================================
// The study library answers two kinds of turn: a request for files (the card
// is the answer) and an ordinary question (the matching slide pages become
// sources the answer may cite, and their decks a card under it). These tests
// pin the ranking against the real failure (a 952-page compilation burying
// the deck named "Rabies"), the mis-encoded Thai filter, the links, the
// planner's separation of files from quizzes and questions, and a whole turn
// of each kind with a fake database.

import test from 'node:test';
import assert from 'node:assert/strict';

import { garbled, rankFiles, searchPhrases, fileLinks, findFiles, pageSource, subjectLabel, filesLead } from '../../api/_lib/ai/library.js';
import { heuristicPlan, parsePlan, fileKindIn, asksForFiles } from '../../api/_lib/ai/planner.js';
import { runChat } from '../../api/_lib/ai/pipeline.js';

const ENV = { VITE_SUPABASE_URL: 'https://db.example', VITE_SUPABASE_ANON_KEY: 'anon', DEEPSEEK_API_KEY: 'test' };
const turn = (content) => [{ role: 'user', content }];

test('mis-encoded Thai is caught, real Thai and English with units are not', () => {
  assert.equal(garbled('ne 13. o°ÄÁÈª´¸µÁ¨º° °Â¤ª(non y core vaccine)'), true);
  assert.equal(garbled('Negri bodies Histopathology การวินิจฉัยโรคพิษสุนัขบ้า'), false);
  assert.equal(garbled('Give 0.1 mg/kg (100 µg/kg) at 37 °C, ± 2 hours'), false);
  assert.equal(garbled(''), false);
});

test('a deck named for the topic beats a long compilation that mentions it often', () => {
  const docs = [
    { slug: 'vetku-80', title: 'เฉลย Vetku 80', kind: 'pastpaper', subject: 'vca', page_count: 952, hits: 187 },
    { slug: 'rabies', title: 'Rabies', kind: 'slide', subject: 'com5', page_count: 34, hits: 6 },
    { slug: 'who', title: 'WHO Expert Consultation on Rabies', kind: 'guideline', subject: 'zoonoses', page_count: 195, hits: 187 },
    { slug: 'vax', title: 'Vaccine considerations', kind: 'slide', subject: 'com5', page_count: 41, hits: 14 },
  ];
  const ranked = rankFiles(docs, { terms: ['rabies'] }).map((d) => d.slug);
  assert.equal(ranked.at(-1) === 'vetku-80' || ranked.indexOf('vetku-80') > ranked.indexOf('rabies'), true);
  assert.ok(ranked.indexOf('rabies') < ranked.indexOf('vetku-80'), `deck before compilation: ${ranked}`);
  assert.ok(ranked.indexOf('rabies') < ranked.indexOf('vax'));
  // asked for past papers, a past paper comes first
  assert.equal(rankFiles(docs, { terms: ['rabies'], kind: 'pastpaper' })[0].slug, 'vetku-80');
  // the subject asked about lifts its documents
  assert.equal(rankFiles(docs.filter((d) => d.slug !== 'rabies'), { terms: ['rabies'], subjects: ['com5'] })[0].subject, 'zoonoses');
});

test('a title naming the specific term beats titles naming only words every lecture uses', () => {
  // production 2026-10-28, "ORT ในไก่ ... ควบคุมป้องกันอย่างไร": the policy deck's title
  // says ควบคุม and ป้องกัน and the search for ควบคุม found 55 of its 63 pages
  const docs = [
    { slug: 'policy', title: 'นโยบายภาครัฐ และการป้องกัน ควบคุมและกำจัดโรคระบาดสัตว์', kind: 'slide', subject: 'epidemiology', page_count: 63, hits: 55, found: [{ hits: 55, weight: 0.4 }] },
    { slug: 'ort', title: 'Ornithobacteriosis (ORT) (3 พ.ย. 69)', kind: 'slide', subject: 'avian-medicine', page_count: 32, hits: 1, found: [{ hits: 1, weight: 1 }] },
    { slug: 'report', title: 'Class 8 Human Achievement Report (Thailand)', kind: 'handout', subject: '5100101', page_count: 174, hits: 33, found: [{ hits: 33, weight: 0.4 }] },
  ];
  // what termSpecificity measures against ORT's idf in VetMock's own text
  const specificity = (t) => ({ ort: 1, ควบคุม: 0.4, ป้องกัน: 0.34, โรค: 0.25, การ: 0.1 }[t] ?? 1);
  const ranked = rankFiles(docs, { terms: ['ORT', 'ควบคุม', 'ป้องกัน', 'โรค', 'การ'], specificity });
  assert.equal(ranked[0].slug, 'ort', ranked.map((d) => `${d.slug} ${d.score.toFixed(2)}`).join(', '));
  assert.ok(ranked[0].titleHit, 'the deck named for ORT names the topic');
  const policy = ranked.find((d) => d.slug === 'policy');
  assert.ok(!policy.titleHit, 'ควบคุม and ป้องกัน in a title do not name the topic');
  assert.ok(!ranked.find((d) => d.slug === 'report').titleHit, 'ORT is a word: "Report" does not hold it');
  // with no specificity measured, every term counts in full, as before
  assert.ok(rankFiles(docs, { terms: ['ORT', 'ควบคุม'] }).find((d) => d.slug === 'policy').titleHit);
});

test('search phrases: specific English first, then the pair, then the strongest Thai term', () => {
  assert.deepEqual(searchPhrases({ terms: ['rabies', 'incubation period'], needles: ['ระยะฟักตัว', 'rabies'] }), ['rabies', 'rabies incubation period', 'ระยะฟักตัว']);
  assert.deepEqual(searchPhrases({ terms: [], needles: ['พิษสุนัขบ้า'] }), ['พิษสุนัขบ้า']);
  assert.deepEqual(searchPhrases({ terms: ['ab'], needles: [] }), [], 'too short to search');
  assert.equal(searchPhrases({ title: 'Avian 2.1', terms: ['avian influenza'] })[0], 'avian 2.1');
});

test('links open at the matching page and download under the document title', () => {
  // A PDF opens in VetMock's reader: a phone's own viewer ignores #page.
  const l = fileLinks('การวินิจฉัย-rabies', 12, 'Rabies: diagnosis.pdf');
  assert.equal(l.open, 'https://vetmock.com/app/tools/pdf?doc=%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%A7%E0%B8%B4%E0%B8%99%E0%B8%B4%E0%B8%88%E0%B8%89%E0%B8%B1%E0%B8%A2-rabies&page=12');
  // The file itself rides along, for in-app browsers (ai/src/lib/env.js openLink).
  assert.ok(l.file.startsWith('https://vetmock.com/api/library-file?slug=%E0%B8%81') && l.file.endsWith('&open=1#page=12'));
  const d = new URL(l.download);
  assert.equal(d.pathname, '/api/library-file');
  assert.equal(d.searchParams.get('dl'), '1');
  assert.equal(d.searchParams.get('name'), 'Rabies: diagnosis.pdf');
  assert.equal(new URL(fileLinks('x-deck', 1).open).searchParams.get('page'), null, 'page 1 is where a deck opens anyway');
  // The ticket rides in the reader's link (its fallback, if the deck is not found) and on the download.
  const ticket = { vt: 'a'.repeat(43), ve: 1900000000 };
  const ticketed = fileLinks('x-deck', 3, 'X.pdf', 'application/pdf', ticket);
  assert.equal(ticketed.open, `https://vetmock.com/app/tools/pdf?doc=x-deck&page=3&vt=${ticket.vt}&ve=1900000000`);
  assert.ok(ticketed.download.includes(`&vt=${ticket.vt}&ve=1900000000`));
  // A slide file, and a copy kept on Google Drive, open through the gate, as the shelf opens them.
  const pptx = fileLinks('x-slides', 4, 'X.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ticket);
  assert.equal(pptx.open, `https://vetmock.com/api/library-file?slug=x-slides&open=1&vt=${ticket.vt}&ve=1900000000#page=4`);
  assert.equal(fileLinks('x-drive', 1, 'X.pdf', 'application/pdf', null, 'google-drive').open, 'https://vetmock.com/api/library-file?slug=x-drive&open=1');
  assert.equal(subjectLabel('xyz'), 'XYZ', 'an id with no name is shown as itself');
});

/** A fake library: search rows per phrase, catalog rows, page bodies. */
function fakeLibrary({ search = {}, docs = [], pages = [] } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const u = String(url);
    calls.push(u);
    if (u.includes('/rpc/library_search')) return Response.json(search[JSON.parse(init.body).q] || []);
    if (u.includes('/library_doc_pages')) return Response.json(pages);
    if (u.includes('/library_docs')) {
      const q = decodeURIComponent(u);
      if (q.includes('title=ilike')) return Response.json(docs.filter((d) => q.toLowerCase().includes(String(d.title).toLowerCase().split(' ')[0])));
      return Response.json(docs.filter((d) => q.includes(`"${d.slug}"`)));
    }
    throw new Error(`unexpected ${u}`);
  };
  return { fetchImpl, calls };
}

const DOCS = [
  { id: 'd1', slug: 'rabies-com5', title: 'Rabies', kind: 'slide', subject: 'com5', year: 4, lecturer: 'อ.ก', page_count: 34, byte_size: 3_853_000, mime: 'application/pdf' },
  { id: 'd2', slug: 'vetku-80', title: 'เฉลย Vetku 80', kind: 'pastpaper', subject: 'vca', year: 5, page_count: 952, byte_size: 64_000_000, mime: 'application/pdf' },
];
const SEARCH = {
  rabies: [{ slug: 'vetku-80', page: 80, hits: 39, snippet: 'ne 13. o°ÄÁÈª´¸µÁ¨º° °Â¤ª' }, { slug: 'rabies-com5', page: 12, hits: 6, snippet: 'Negri bodies Histopathology การวินิจฉัยโรคพิษสุนัขบ้า' }],
};

test('a request for files: ranked documents with links, a garbled snippet dropped', async () => {
  const lib = fakeLibrary({ search: SEARCH, docs: DOCS });
  const r = await findFiles({ terms: ['rabies'], files: true }, { env: ENV, fetchImpl: lib.fetchImpl });
  assert.equal(r.failed, false);
  assert.equal(r.items[0].slug, 'rabies-com5');
  assert.equal(r.items[0].kindLabel, 'สไลด์');
  assert.equal(r.items[0].page, 12);
  assert.ok(r.items[0].open.endsWith('/app/tools/pdf?doc=rabies-com5&page=12'));
  assert.ok(r.items[0].snippet.includes('Negri'));
  const paper = r.items.find((i) => i.slug === 'vetku-80');
  assert.equal(paper.snippet, '', 'mis-encoded text never reaches the page');
  assert.deepEqual(r.pages, [], 'a request for files quotes no pages');
});

test('an answer gets the text of the best pages, garbled ones skipped', async () => {
  const lib = fakeLibrary({ search: SEARCH, docs: DOCS, pages: [{ doc_id: 'd1', page: 12, body: 'Negri bodies\nHistopathology\nการวินิจฉัยโรคพิษสุนัขบ้า' }, { doc_id: 'd2', page: 80, body: 'o°ÄÁÈª´¸µÁ¨º° °Â¤ª o°ÄÁÈª´' }] });
  const r = await findFiles({ terms: ['rabies'], needles: ['พิษสุนัขบ้า'] }, { env: ENV, fetchImpl: lib.fetchImpl });
  assert.equal(r.items.length <= 3, true);
  assert.equal(r.pages.length, 1);
  const s = pageSource(r.pages[0], { needles: ['Negri'] });
  assert.equal(s.kind, 'library');
  assert.equal(s.subtitle, 'สไลด์ com5, หน้า 12'.replace('com5', subjectLabel('com5')));
  assert.ok(s.url.endsWith('/app/tools/pdf?doc=rabies-com5&page=12') && s.context.includes('Negri'));
  assert.ok(s.file.endsWith('/api/library-file?slug=rabies-com5&open=1#page=12'), 'and the file itself, for in-app browsers');
});

test('no config, a slow or broken database: no files, never an error', async () => {
  assert.deepEqual(await findFiles({ terms: ['rabies'] }, { env: {} }), { items: [], pages: [], failed: true });
  const broken = await findFiles({ terms: ['rabies'] }, { env: ENV, fetchImpl: async () => new Response('down', { status: 503 }) });
  assert.deepEqual(broken.items, []);
});

test('a library that does not answer is a failed lookup, never a library without the file', async () => {
  const down = async () => new Response('down', { status: 503 });
  const dropped = async () => { throw new TypeError('fetch failed'); };
  // answers only when the time limit cuts it off
  const slow = (url, init) => new Promise((resolve, reject) => {
    const held = setTimeout(() => reject(new Error('never answered')), 5000);
    init.signal.addEventListener('abort', () => { clearTimeout(held); reject(init.signal.reason); }, { once: true });
  });
  for (const [name, fetchImpl, timeoutMs] of [['503', down], ['dropped', dropped], ['time limit', slow, 50]]) {
    const r = await findFiles({ terms: ['rabies'], files: true }, { env: ENV, fetchImpl, timeoutMs });
    assert.deepEqual(r, { items: [], pages: [], failed: true }, name);
  }
  // a library that answered and has nothing is not a failure
  assert.deepEqual(await findFiles({ terms: ['rabies'], files: true }, { env: ENV, fetchImpl: fakeLibrary().fetchImpl }), { items: [], pages: [], failed: false });

  // the student hears that the library could not be opened this time, not that the file does not exist
  const prompts = [];
  const sse = () => new Response(new Blob([`data: ${JSON.stringify({ choices: [{ delta: { content: 'ตอนนี้เปิดห้องสมุดไม่ได้' } }] })}\n\ndata: [DONE]\n\n`]).stream(), { headers: { 'Content-Type': 'text/event-stream' } });
  const { log, warn } = console;
  console.log = () => {}; console.warn = () => {};
  try {
    await runChat({ messages: turn('ขอสไลด์ rabies'), image: null, question: 'ขอสไลด์ rabies' }, {
      send: () => true,
      env: ENV,
      deps: {
        chat: async () => ({ ok: true, text: JSON.stringify({ intent: 'files', query_th: 'ขอสไลด์ rabies', terms_en: ['rabies'], subjects: [], files: { kind: 'slide', title: '' } }) }),
        fetchImpl: async (url, init) => (String(url).includes('api.deepseek.com') ? (prompts.push(String(init.body)), sse()) : down()),
        kv: { get: async () => null, set: async () => {} },
      },
    });
  } finally { console.log = log; console.warn = warn; }
  assert.equal(prompts.length, 1);
  assert.ok(prompts[0].includes('เปิดห้องสมุดไม่สำเร็จในครั้งนี้'), 'told the library could not be opened');
  assert.ok(!prompts[0].includes('ห้องสมุดยังไม่มีไฟล์'), 'never told there is no such file');
});

test('the planner keeps files, quizzes, openings and questions apart', () => {
  const slides = heuristicPlan(turn('ขอสไลด์ rabies หน่อย'));
  assert.equal(slides.intent, 'files');
  assert.equal(slides.files.kind, 'slide');
  assert.equal(heuristicPlan(turn('ขอข้อสอบเก่า COM5')).files.kind, 'pastpaper');
  assert.equal(heuristicPlan(turn('ขอข้อสอบ COM5 5 ข้อ')).intent, 'quiz');
  assert.equal(heuristicPlan(turn('เปิดคลังเอกสารวิชาระบาด')).intent, 'action');
  assert.equal(heuristicPlan(turn('ขอชีท PRRS')).files.kind, 'handout');
  assert.equal(heuristicPlan(turn('rabies ในสุนัขมีระยะฟักตัวเท่าไหร่')).intent, 'answer');
  assert.equal(fileKindIn('ขอตำรา pathology'), 'textbook');
  assert.equal(fileKindIn('ขอไฟล์'), 'any');
  const model = parsePlan(JSON.stringify({ intent: 'files', query_th: 'สไลด์ Avian 2.1', terms_en: ['avian influenza'], files: { kind: 'slide', title: 'Avian 2.1' } }), heuristicPlan(turn('ขอสไลด์ Avian 2.1')));
  assert.deepEqual(model.files, { kind: 'slide', title: 'Avian 2.1' });
  const junk = parsePlan(JSON.stringify({ intent: 'files', files: { kind: 'video' } }), heuristicPlan(turn('ขอสไลด์')));
  assert.equal(junk.files.kind, 'slide', 'an unknown kind falls back to what the words said');
});

/** A whole turn with the fake library and a fake writer. */
async function chatTurn(content, plan, lib) {
  const events = [];
  const sse = (lines) => new Response(new ReadableStream({ start(c) { for (const l of lines) c.enqueue(new TextEncoder().encode(l)); c.close(); } }), { headers: { 'Content-Type': 'text/event-stream' } });
  const fetchImpl = async (url, init) => (String(url).includes('api.deepseek.com')
    ? sse([`data: ${JSON.stringify({ choices: [{ delta: { content: 'ไฟล์แรกคือสไลด์ Rabies' } }] })}\n\n`, 'data: [DONE]\n\n'])
    : lib.fetchImpl(url, init));
  const log = console.log; const warn = console.warn;
  console.log = () => {}; console.warn = () => {};
  try {
    await runChat({ messages: turn(content), image: null, question: content }, {
      send: (event, data) => { events.push({ event, data }); return true; },
      env: ENV,
      deps: { chat: async () => ({ ok: true, text: JSON.stringify(plan) }), fetchImpl, kv: { get: async () => null, set: async () => {} } },
    });
  } finally { console.log = log; console.warn = warn; }
  return events;
}

test('a files turn: the card carries the files, before the short introduction', async () => {
  const events = await chatTurn('ขอสไลด์ rabies', { intent: 'files', query_th: 'ขอสไลด์ rabies', terms_en: ['rabies'], subjects: [], files: { kind: 'slide', title: '' } }, fakeLibrary({ search: SEARCH, docs: DOCS }));
  const names = events.map((e) => e.event);
  const card = events.find((e) => e.event === 'cards').data.items.find((c) => c.type === 'files');
  assert.ok(card && !card.related);
  assert.equal(card.items[0].title, 'Rabies');
  assert.ok(names.indexOf('cards') < names.indexOf('delta'));
  assert.equal(events.find((e) => e.event === 'sources').data.items.length, 0);
  assert.equal(events.find((e) => e.event === 'sources').data.covered, true);
  // the line above the card is made from the card, not written by the model
  const text = events.filter((e) => e.event === 'delta').map((e) => e.data.text).join('');
  assert.equal(text, filesLead(card.items));
  assert.deepEqual(events.find((e) => e.event === 'check').data, { ungrounded: [], invalidCitations: [] });
  assert.equal(events.at(-1).event, 'done');
});

test('the line above a files card names the first file as the card shows it', () => {
  const rabies = { title: 'Rabies', kindLabel: 'สไลด์', subjectName: 'COM V', pages: 34, page: 12 };
  assert.equal(filesLead([rabies, rabies, rabies]), 'ไฟล์ที่ตรงที่สุดคือสไลด์ **Rabies** (COM V, 34 หน้า) เปิดแล้วไปที่หน้า 12 ซึ่งตรงกับคำค้น การ์ดด้านล่างมี 3 ไฟล์ กดเปิดหรือดาวน์โหลดได้');
  assert.equal(filesLead([{ title: 'Reproduction in swine (VCA60-68)', kindLabel: 'ข้อสอบเก่า', subjectName: '', pages: null, page: null }]), 'ไฟล์ที่ตรงที่สุดคือข้อสอบเก่า **Reproduction in swine (VCA60-68)** กดเปิดหรือดาวน์โหลดจากการ์ดด้านล่างได้');
});

test('an answer turn: slide pages join the sources, their decks a related card', async () => {
  const lib = fakeLibrary({ search: SEARCH, docs: DOCS, pages: [{ doc_id: 'd1', page: 12, body: 'Negri bodies การวินิจฉัยโรคพิษสุนัขบ้า' }] });
  const events = await chatTurn('rabies วินิจฉัยยังไง', { intent: 'answer', query_th: 'วินิจฉัย rabies ยังไง', terms_en: ['rabies'], subjects: [] }, lib);
  const sources = events.find((e) => e.event === 'sources').data.items;
  const slide = sources.find((s) => s.kind === 'library');
  assert.ok(slide, 'a slide page is a citable source');
  assert.equal(slide.url, 'https://vetmock.com/app/tools/pdf?doc=rabies-com5&page=12');
  const card = events.find((e) => e.event === 'cards').data.items.find((c) => c.type === 'files');
  assert.equal(card.related, true);
  assert.ok(card.items.length >= 1 && card.items.length <= 3);
});

test('needles arrive as objects: only real words become phrases, never "[object Object]"', () => {
  // the shape retrieve.js hands over: { thai } or { re }
  const needles = [{ re: /\bswine\b/gi }, { thai: 'เก่า' }, { thai: 'วิชา' }, { thai: 'สุกร' }];
  const phrases = searchPhrases({ terms: [], needles });
  assert.deepEqual(phrases, ['สุกร'], 'stop words skipped, the topic word kept');
  assert.ok(!phrases.some((p) => /object/.test(p)));
  assert.deepEqual(searchPhrases({ terms: [], needles: [{ re: /x/ }, { thai: 'โรค' }] }), [], 'no topic word, no search');
  const s = pageSource({ doc: { slug: 'a', title: 'Swine medicine.pdf', kind: 'pastpaper', subject: 'xyz' }, page: 3, body: 'Intro text. Swine fever is a viral disease of pigs.' }, { needles: [{ re: /\bswine fever\b/g }] });
  assert.equal(s.title, 'Swine medicine');
  assert.ok(s.snippet.startsWith('Intro text. Swine fever') || s.snippet.includes('Swine fever'));
});

test('two uploads of the same title are one file', async () => {
  const docs = [
    { id: 'a', slug: 'cfm-1', title: 'Canine and Feline Medicine (58-66).pdf', kind: 'handout', subject: 'vca', page_count: 72, byte_size: 1, mime: 'application/pdf' },
    { id: 'b', slug: 'cfm-2', title: 'Canine and Feline Medicine (58-66)', kind: 'handout', subject: 'vca', page_count: 78, byte_size: 1, mime: 'application/pdf' },
  ];
  const lib = fakeLibrary({ search: { distemper: [{ slug: 'cfm-1', page: 9, hits: 3, snippet: 'distemper' }, { slug: 'cfm-2', page: 10, hits: 3, snippet: 'distemper' }] }, docs });
  const r = await findFiles({ terms: ['distemper'], files: true }, { env: ENV, fetchImpl: lib.fetchImpl });
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].title, 'Canine and Feline Medicine (58-66)');
});

test('a syllabus that names the topic does not sit beside an answer', () => {
  const docs = [
    { slug: 'cdv', title: 'Canine Distemper', kind: 'slide', subject: 'com5', page_count: 28, hits: 7 },
    { slug: 'syl', title: 'course syllabus', kind: 'handout', subject: 'vet-path-2', page_count: 14, hits: 3 },
    { slug: 'wsava', title: 'WSAVA 2025 Vaccine Guideline', kind: 'guideline', subject: 'immuno', page_count: 40, hits: 11 },
  ];
  const ranked = rankFiles(docs, { terms: ['canine distemper'] });
  const syl = ranked.find((d) => d.slug === 'syl');
  assert.ok(syl.score < 3.5, `syllabus score ${syl.score.toFixed(2)} is under the floor`);
  assert.equal(ranked[0].slug, 'cdv');
});

test('asking for files in so many words beats a model that read it as a question', async () => {
  assert.equal(asksForFiles('ขอสไลด์ rabies หน่อย'), true);
  assert.equal(asksForFiles('ขอข้อสอบเก่าวิชาสุกร'), true);
  assert.equal(asksForFiles('ดาวน์โหลดชีท PRRS'), true);
  assert.equal(asksForFiles('rabies มีระยะฟักตัวเท่าไหร่'), false);
  assert.equal(asksForFiles('สไลด์เรื่อง rabies บอกว่าอะไร'), false, 'a question about a slide is a question');
  // production: the model planned "ขอสไลด์ rabies หน่อย" as answer
  const events = await chatTurn('ขอสไลด์ rabies หน่อย', { intent: 'answer', query_th: 'rabies', terms_en: ['rabies'], subjects: [] }, fakeLibrary({ search: SEARCH, docs: DOCS }));
  const card = events.find((e) => e.event === 'cards')?.data.items.find((c) => c.type === 'files');
  assert.ok(card && !card.related, 'the files card, not a related one');
  assert.equal(card.items[0].slug, 'rabies-com5');
});

test('a deck titled by a code is found and named through its description, a kind-only description is not', async () => {
  const docs = [
    { id: 'c1', slug: 'ohvph-sp-e4', title: 'OHVPH_SP_E4', description: 'One Health approach for livestock waste management', kind: 'slide', subject: 'ohvph', page_count: 30, mime: 'application/pdf' },
    { id: 'c2', slug: 'mi-sp-e3', title: 'MI_SP_E3', description: 'Lecture Slides', kind: 'slide', subject: 'mi', page_count: 30, mime: 'application/pdf' },
    { id: 'c3', slug: 'waste-title', title: 'Livestock waste management', kind: 'slide', subject: 'ohvph', page_count: 30, mime: 'application/pdf' },
  ];
  const terms = ['livestock waste'];
  const ranked = rankFiles(docs.map((d) => ({ ...d, hits: 3 })), { terms }).map((d) => d.slug);
  assert.ok(ranked.indexOf('ohvph-sp-e4') < ranked.indexOf('mi-sp-e3'), `description finds the deck: ${ranked}`);
  assert.ok(ranked.indexOf('waste-title') < ranked.indexOf('ohvph-sp-e4'), 'a title match still ranks first');
  const byCode = rankFiles([docs[1]].map((d) => ({ ...d, hits: 0 })), { terms });
  assert.equal(byCode[0].titleHit, false, '"Lecture Slides" names no topic');

  const lib = fakeLibrary({ search: { 'livestock waste': [{ slug: 'ohvph-sp-e4', page: 5, hits: 4, snippet: 'manure' }, { slug: 'mi-sp-e3', page: 2, hits: 4, snippet: 'x' }] }, docs });
  const r = await findFiles({ terms, files: true }, { env: ENV, fetchImpl: lib.fetchImpl });
  const code = r.items.find((i) => i.slug === 'ohvph-sp-e4');
  assert.equal(code.description, 'One Health approach for livestock waste management');
  assert.equal(r.items.find((i) => i.slug === 'mi-sp-e3').description, '', 'a kind-only description is not shown');
  assert.ok(filesLead([code]).includes('เรื่อง One Health approach for livestock waste management'));
  assert.ok(lib.calls.some((u) => decodeURIComponent(u).includes('description,kind')), 'the description column is fetched');
});

test('a member sees the slide an answer rests on, as a picture; nobody else is given its address', async () => {
  const { forgetPageDirectory } = await import('../../api/_lib/page-layers.js');
  const { numberSources } = await import('../../api/_lib/ai/retrieve.js');
  const BASE = 'https://slides.vetmock.com/e/0123456789abcdef0123456789abcdef';
  const env = { ...ENV, EVIDENCE_BASE: BASE };
  const deck = (sha) => ({ id: 'd1', slug: 'rabies-com5', title: 'Rabies', kind: 'slide', subject: 'com5', page_count: 34, mime: 'application/pdf', storage_provider: 'r2', sha256_16: sha });
  const asked = [];
  const net = (sha, list) => async (url) => {
    const u = String(url);
    if (u.startsWith(BASE)) { asked.push(u.slice(BASE.length)); if (list instanceof Promise) return list; return list === null ? new Response('', { status: 404 }) : new Response(list); }
    if (u.includes('/rpc/library_search')) return Response.json([{ slug: 'rabies-com5', page: 12, hits: 6, snippet: 'Negri bodies' }]);
    if (u.includes('/library_doc_pages')) return Response.json([{ doc_id: 'd1', page: 12, body: 'Negri bodies are eosinophilic inclusions in neurons of the hippocampus and the cerebellum. '.repeat(5) }]);
    if (u.includes('/library_docs')) return Response.json([deck(sha)]);
    return Response.json([]);
  };
  const find = async (sha, list, who) => { forgetPageDirectory(); asked.length = 0; return findFiles({ terms: ['rabies'], needles: ['Negri'], subjects: ['com5'] }, { env, fetchImpl: net(sha, list), ...who }); };

  const member = await find('aaaaaaaa11112222', 'aaaaaaaa', { token: 'session' });
  const picture = `${BASE}/aaaaaaaa11112222/t012.webp`;
  assert.equal(member.items[0].picture, picture);
  const sent = numberSources([pageSource(member.pages[0], { needles: ['Negri'], token: 'session' })]);
  assert.equal(sent.items[0].picture, picture, 'it reaches the page');
  assert.ok(!sent.contextBlocks.includes('slides.vetmock.com') && !sent.contextText.includes('slides.vetmock.com'), 'and never the writer');

  for (const who of [{}, { bearer: 'server-key' }]) {
    const other = await find('aaaaaaaa11112222', 'aaaaaaaa', who);
    assert.equal(other.items.length, 1);
    assert.ok(!JSON.stringify(other).includes('slides.vetmock.com'), 'no address without a session');
    assert.deepEqual(asked, [], 'and the folder is not read');
  }
  assert.ok(!('picture' in (await find('bbbbbbbb11112222', 'aaaaaaaa', { token: 't' })).items[0]), 'a deck without its pages');
  assert.ok(!('picture' in (await find('aaaaaaaa11112222', null, { token: 't' })).items[0]), 'no list yet');
  const t0 = Date.now();
  const slow = await find('aaaaaaaa11112222', new Promise(() => {}), { token: 't' });
  assert.equal(slow.items.length, 1);
  assert.ok(Date.now() - t0 < 2500, 'a folder that does not answer holds nothing up for long');
});
