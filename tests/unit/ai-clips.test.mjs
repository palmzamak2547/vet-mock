import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCorpus } from '../../api/_lib/ai/corpus.js';
import { bridgeSearch, validateBridge } from '../../api/_lib/ai/bridge.js';
import { clipTopic } from '../../api/_lib/ai/clips.js';

const corpus = await loadCorpus();
const ask = (query, more = {}) => bridgeSearch(validateBridge({ op: 'videos', query, member: true, ...more }), { env: {}, deps: { loadCorpus: async () => corpus } });

test('a clip on a subject, each once, at the minute that says it', async () => {
  const { videos, locked } = await ask('มีวิดีโอผ่าตัดทำหมันแมวไหม');
  assert.ok(videos.length >= 3 && locked === 0);
  assert.match(videos[0].title, /neutering/i);
  assert.equal(new Set(videos.map((v) => v.url.split('&')[0])).size, videos.length);
  assert.ok(videos.some((v) => v.at > 0 && v.url.endsWith(`&at=${v.at}`)));
  for (const v of videos) {
    assert.match(v.url, /^https:\/\/vetmock\.com\/app\/videos\?v=[\w-]{11}&at=\d+$/);
    assert.doesNotMatch(`${v.title} ${v.part}`, /\p{Extended_Pictographic}|\[\d|\(\d{4}-|\*\*/u, 'a title as a person says it');
  }
  assert.match((await ask('ขอคลิปเรื่อง PRRS')).videos[0].title, /PRRS/);
  assert.match((await ask('คลิป FIP')).videos[0].title, /^FIP/);
});

test('a subject alone is its clips, the newest first; nothing is offered for what no clip is about', async () => {
  const { videos } = await ask('มีคลิปวิชา swine clinic ไหม');
  assert.equal(videos.length, 6);
  assert.equal(new Set(videos.map((v) => v.subject)).size, 1);
  for (const q of ['คลิปวาดรูป', 'มีคลิปไหม', 'วิดีโอ']) assert.deepEqual((await ask(q)).videos, [], q);
  assert.equal(clipTopic('ขอวิดีโอเรื่องการวางยาสลบหน่อยครับ'), 'การวางยาสลบ');
});

test('a reader who has not signed in is told only how many there are', async () => {
  const out = await ask('ขอคลิปเรื่อง PRRS', { member: false });
  assert.deepEqual(out.videos, []);
  assert.ok(out.locked > 0 && out.reason === 'members_only');
  assert.doesNotMatch(JSON.stringify(out), /PRRSV|v=/);
});
