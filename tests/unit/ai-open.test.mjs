// What a search names can be opened whole, by its ref or by the address an older conversation kept,
// and only by a reader who may have it (ai/open.js through the bridge's op 'open').

import test from 'node:test';
import assert from 'node:assert/strict';
import { bridgeSearch, validateBridge } from '../../api/_lib/ai/bridge.js';
import { refAt, refOf } from '../../api/_lib/ai/open.js';
import { loadCorpus } from '../../api/_lib/ai/corpus.js';
import { docLink, headingSeconds } from '../../api/_lib/ai/retrieve.js';
import { questionSetLink } from '../../api/_lib/ai/links.js';
import { fileRef, readFileRef } from '../../api/_lib/ai/library.js';
import { verifyOpenTicket } from '../../api/_lib/open-ticket.js';

const PARVO = 'การรักษา canine parvovirus มีอะไรบ้าง';
const never = async (url) => { throw new Error(`nothing is fetched: ${url}`); };
const ask = (b, { env = {}, fetchImpl = never } = {}) => {
  const input = validateBridge(b);
  assert.ok(input.ok, JSON.stringify(b));
  return bridgeSearch(input, { env, deps: { fetchImpl } });
};
const open = (b, io) => ask({ op: 'open', member: true, ...b }, io);

test('every document has a ref of its own and opens by it as itself', async () => {
  const corpus = await loadCorpus();
  const refs = corpus.docs.map((d) => refOf(corpus, d));
  assert.ok(refs.every((r) => /^[A-Za-z0-9_-]{12}$/.test(r)));
  assert.equal(new Set(refs).size, refs.length);
  for (let i = 0; i < refs.length; i += 97) {
    const d = corpus.docs[i];
    const { item, locked } = await open({ ref: refs[i] });
    assert.deepEqual([item.kind, item.ref, locked], [d.kind, refs[i], 0]);
    assert.ok(item.title, `${d.kind} ${d.title} has a name`);
    assert.ok(!/\[object |native code/.test(item.text), item.text.slice(0, 200));
    if (d.kind === 'question') assert.equal(item.questions[0].id, d.q.id);
    else assert.ok(item.parts.some((p) => p.ref === refs[i]), 'it stands among the sections around it');
  }
});

test('a search, the clips and the questions carry the ref that opens what they bring', async () => {
  const corpus = await loadCorpus();
  const { items } = await ask({ op: 'search', query: PARVO, member: true, max: 8 });
  assert.ok(items.length > 3);
  for (const it of items) {
    if (it.kind === 'guide') { assert.equal(it.ref, null); continue; }
    const { item } = await open({ ref: it.ref });
    assert.equal(item.kind, it.kind);
    if (it.kind === 'wiki' || it.kind === 'note') assert.equal(item.subtitle, it.subtitle);
  }
  const { videos } = await ask({ op: 'videos', query: 'canine parvovirus', member: true });
  assert.ok(videos.length);
  for (const v of videos) {
    const { item } = await open({ ref: v.ref });
    assert.equal(item.video.id, new URL(v.url).searchParams.get('v'));
    assert.equal(item.video.at, v.at);
    assert.ok(item.parts.some((p) => p.ref === item.ref));
  }
  const { quiz } = await ask({ op: 'quiz', query: 'ขอข้อสอบ parvovirus 3 ข้อ', member: true, max: 3 });
  assert.ok(quiz.questions.length);
  for (const q of quiz.questions) assert.deepEqual((await open({ ref: q.ref })).item.questions[0], q);
});

test('an address kept from before refs opens the same thing, however it was written down', async () => {
  const corpus = await loadCorpus();
  const wiki = corpus.docs.find((d) => d.kind === 'wiki' && /[\u0E00-\u0E7F]/.test(d.sectionId) && corpus.docs.find((x) => x.group === d.group) !== d);
  for (const url of [docLink(wiki), new URL(docLink(wiki)).href]) assert.equal((await open({ url })).item.ref, refOf(corpus, wiki));
  // cut off by an older reader: the page it was on, from its first section
  assert.equal((await open({ url: docLink(wiki).slice(0, -3) })).item.title, (await open({ url: docLink(wiki) })).item.title);
  // a second inside a section
  const moment = async (id, at) => (await open({ url: `https://vetmock.com/app/videos?v=${id}&at=${at}` })).item.video.at;
  // this clip's chapters are followed by sections of its summary, some of them without a time
  assert.equal(await moment('130fSmEeitU', 781), 780);
  // a set
  const three = corpus.docs.filter((d) => d.kind === 'question').slice(5, 8);
  const set = (await open({ url: questionSetLink(three.map((d) => d.q)) })).item;
  assert.deepEqual(set.questions.map((q) => q.id), three.map((d) => d.q.id));
  // what is not here, and what is not ours
  assert.equal((await open({ url: 'https://vetmock.com/wiki/nothing/here' })).item, null);
  assert.equal((await open({ ref: 'AAAAAAAAAAAA' })).item, null);
  for (const b of [{}, { ref: '' }, { ref: '../../etc' }, { url: 'https://example.com/wiki/com5/x' }, { url: 'http://vetmock.com/wiki' }, { url: 'nothing' }]) {
    assert.equal(validateBridge({ op: 'open', member: true, ...b }).ok, false, JSON.stringify(b));
  }
});

test('the sections of a clip stand in the order of the film, those without a time last, and any second opens the one it is in', async () => {
  const corpus = await loadCorpus();
  const clips = Map.groupBy(corpus.docs.filter((d) => d.kind === 'video'), (d) => d.videoId);
  const said = (d) => /\[\d/.test(d.heading);
  const mixed = [...clips.values()].filter((all) => all.some(said) && !all.every(said) && all.length < 100);
  assert.ok(mixed.length > 50);
  for (const all of mixed) {
    const { parts } = (await open({ ref: refOf(corpus, all[0]) })).item;
    const times = parts.map((p) => p.at), timed = times.filter((at) => at !== null);
    assert.equal(parts.length, all.length);
    assert.deepEqual(times, [...timed.toSorted((a, b) => a - b), ...times.filter((at) => at === null)]);
    for (const [i, at] of timed.entries()) {
      if (timed[i + 1] === at) continue;
      const here = parts.find((p) => p.ref === refAt(corpus, `https://vetmock.com/app/videos?v=${all[0].videoId}&at=${at + ((timed[i + 1] ?? at + 9) - at - 1)}`));
      assert.equal(here.at, at);
    }
  }
});

test('a reader who has not signed in opens VetWiki as its page prints it, and learns only the kind of the rest', async () => {
  const corpus = await loadCorpus();
  const claims = corpus.docs.find((d) => d.kind === 'wiki' && d.text.length > d.bodyChars + 200);
  const { item } = await open({ ref: refOf(corpus, claims), member: false });
  assert.equal(item.kind, 'wiki');
  const first = claims.text.slice(claims.bodyChars).split('\n').find((l) => l.length > 40).slice(2, 42);
  assert.ok(!item.text.includes(first), first);
  for (const kind of ['note', 'video', 'question']) {
    const d = corpus.docs.find((x) => x.kind === kind);
    assert.deepEqual(await open({ ref: refOf(corpus, d), member: false }), { note: (await open({ ref: refOf(corpus, d) })).note, item: null, locked: 1, lockedKinds: [kind], reason: 'members_only' });
  }
  // nor whether a file is there
  assert.equal((await open({ ref: fileRef(ID, 3), member: false })).reason, 'members_only');
});

const ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const ENV = { VITE_SUPABASE_URL: 'https://db.example', VITE_SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', LIBRARY_BLOB_SECRET: 'a secret of the test' };
const DOC = { id: ID, slug: 'ระบบหัวใจ-com5', title: 'Heart_failure.pdf', description: '', kind: 'slide', subject: 'com5', academic_year: 2569, lecturer: 'อ. ทดสอบ', page_count: 40, byte_size: 2_000_000, mime: 'application/pdf', storage_provider: 'r2' };

test('a file opens at its page, with its text and an address good for minutes; never one that is held or not public', async () => {
  assert.deepEqual(readFileRef(fileRef(ID, 7)), { id: ID, page: 7 });
  assert.deepEqual(readFileRef(fileRef(ID)), { id: ID, page: 0 });
  assert.equal(readFileRef('fnotone'), null);
  const asked = [];
  const fetchImpl = async (url) => {
    asked.push(decodeURIComponent(String(url)));
    return Response.json(String(url).includes('library_doc_pages') ? [{ body: 'Pimobendan   0.25 mg/kg' }] : [DOC]);
  };
  const { item } = await open({ ref: fileRef(ID, 99) }, { env: ENV, fetchImpl });
  assert.deepEqual([item.kind, item.title, item.file.name, item.file.format, item.file.page, item.file.pages, item.ref], ['file', 'Heart_failure', 'Heart_failure.pdf', 'PDF', 40, 40, fileRef(ID, 40)]);
  assert.match(item.text, /Pimobendan/);
  assert.match(asked[0], new RegExp(`id=eq\\.${ID}&status=eq\\.public&or=\\(text_status\\.is\\.null,text_status\\.neq\\.pii_held\\)`));
  assert.match(asked[1], /page=eq\.40&/);
  const at = new URL(item.file.url);
  const [vt, ve] = [at.searchParams.get('vt'), Number(at.searchParams.get('ve'))];
  assert.ok(verifyOpenTicket(DOC.slug, vt, ve, { env: ENV }));
  assert.ok(!verifyOpenTicket(DOC.slug, vt, ve, { env: ENV, now: Date.now() + 11 * 60_000 }), 'it dies in minutes');
  // the address of the reader, and of the file itself
  for (const url of [`https://vetmock.com/app/tools/pdf?doc=${encodeURIComponent(DOC.slug)}&page=3`, `https://vetmock.com/api/library-file?slug=${encodeURIComponent(DOC.slug)}&open=1#page=3`]) {
    assert.equal((await open({ url }, { env: ENV, fetchImpl })).item.file.page, 3);
    assert.match(asked.at(-2), new RegExp(`slug=eq\\.${DOC.slug}&status=eq\\.public`));
  }
  assert.deepEqual((await open({ ref: fileRef(ID, 1) }, { env: ENV, fetchImpl: async () => Response.json([]) })).item, null);
  // a library that does not answer is an error, not a file that is gone
  await assert.rejects(open({ ref: fileRef(ID, 1) }, { env: ENV, fetchImpl: async () => new Response('', { status: 503 }) }));
});
