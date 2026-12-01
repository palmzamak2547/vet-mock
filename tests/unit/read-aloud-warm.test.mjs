import test from 'node:test';
import assert from 'node:assert/strict';
import { warm } from '../../src/lib/read-aloud.js';
import { getSharedAudio, loadWords, warmSharedAudio } from '../../src/lib/tts-shared.js';
import { getEventListeners } from 'node:events';
import { clipKey, clipText, ELEVEN_TTS, questionLang } from '../../src/lib/tts-text.js';

const nav = { onLine: true, connection: { saveData: false } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: nav });
const kept = new Map();
globalThis.window = {
  localStorage: { getItem: (key) => kept.get(key), setItem: (key, value) => kept.set(key, value) },
};
let manifest = [];
const requests = [];
globalThis.fetch = async (url) => {
  requests.push(url);
  if (url.includes('/m/')) {
    return new Response(JSON.stringify(url.includes('/e1/') ? manifest : []));
  }
  if (url.endsWith('.json')) return new Response('no', { status: 404 });
  return new Response(new Uint8Array([requests.length]));
};
const part = (key) => ({ key, url: 'https://tts.vetmock.com/e1/' + key + '.mp4' });
const job = (subject, stem) => ({ what: 'q', subject, stem, options: [] });

test('question warming is for a past listener and skips Save-Data, offline and missing clips', async () => {
  const question = job('no-clip', 'ข้อใดถูกต้อง');
  await warm(question, { clip: true });
  assert.deepEqual(requests, []);
  kept.set('vmx-tts-used', '1');
  nav.connection.saveData = true;
  await warm(question, { clip: true });
  await warmSharedAudio(part('save-data'));
  assert.deepEqual(requests, []);
  nav.connection.saveData = false;
  nav.onLine = false;
  await warm(question, { clip: true });
  await warmSharedAudio(part('offline'));
  assert.deepEqual(requests, []);
  nav.onLine = true;
  await warm(question, { clip: true });
  assert.ok(requests.length > 0);
  assert.ok(requests.every((url) => url.includes('/m/')));
});

test('the question warm path fills memory with the first clip used by playback', async () => {
  const question = job('has-clip', 'ข้อใดเป็นสาเหตุของ PRRS');
  const lang = questionLang(question.stem, question.options);
  const key = await clipKey(clipText(question.stem, lang), ELEVEN_TTS);
  manifest = [key];
  await warm(question, { clip: true });
  const first = requests.filter((url) => url.endsWith('.mp4'));
  assert.equal(first.length, 1);
  assert.ok(first[0].endsWith('/' + key + '.mp4'));
  const warmBytes = await getSharedAudio({ key, url: first[0] });
  assert.ok(warmBytes.byteLength);
  assert.deepEqual(requests.filter((url) => url.endsWith('.mp4')), first);
});

test('memory keeps three clips and a playback hit refreshes the least recently used order', async () => {
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(part);
  requests.length = 0;
  for (const clip of [a, b, c]) await warmSharedAudio(clip);
  const firstA = await getSharedAudio(a);
  await warmSharedAudio(d);
  assert.equal(await getSharedAudio(a), firstA);
  await getSharedAudio(c);
  await getSharedAudio(d);
  await getSharedAudio(b);
  assert.deepEqual(requests, [a.url, b.url, c.url, d.url, b.url]);
});

async function heldClips(check, holdTimings = false) {
  const original = globalThis.fetch;
  const pending = [];
  globalThis.fetch = (url, options) => {
    if (!url.endsWith('.mp4') && (!holdTimings || url.includes('/m/'))) return original(url, options);
    return new Promise((resolve, reject) => {
      const signal = options.signal;
      const settle = (answer) => { signal.removeEventListener('abort', abort); resolve(answer); };
      const abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      const data = url.endsWith('.json') ? '{"w":[0]}' : new Uint8Array([42]);
      pending.push({ url, signal, finish: () => settle(new Response(data)) });
    });
  };
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  try { await check(pending, flush); } finally {
    for (const request of pending) request.finish();
    await flush();
    globalThis.fetch = original;
  }
}

test('question cleanup cancels an unclaimed warm clip and its timings already on the wire', async () => {
  const question = job('leaving', 'A clip left behind.');
  manifest = [await clipKey(clipText(question.stem, 'en'), ELEVEN_TTS)];
  await heldClips(async (pending, flush) => {
    const questionScope = new AbortController();
    const warming = warm(question, { clip: true, signal: questionScope.signal });
    const deadline = Date.now() + 2000;
    while (!pending.some((request) => request.url.endsWith('.mp4')) && Date.now() < deadline) await flush();
    assert.equal(pending.length, 2);
    questionScope.abort();
    await flush();
    assert.ok(pending.every((request) => request.signal.aborted));
    await warming;
  }, true);
});

test('playback claims a warm request and owns it through cleanup and eviction', async () => {
  await heldClips(async (pending, flush) => {
    const questionScope = new AbortController();
    const clip = part('claimed');
    const warming = warmSharedAudio(clip, questionScope.signal);
    await flush();
    const playback = getSharedAudio(clip);
    await flush();
    assert.equal(pending.length, 1);
    questionScope.abort();
    for (const key of ['evict-1', 'evict-2', 'evict-3']) {
      const next = warmSharedAudio(part(key));
      await flush();
      pending.at(-1).finish();
      await next;
    }
    assert.equal(pending[0].signal.aborted, false);
    pending[0].finish();
    assert.deepEqual([...new Uint8Array(await playback)], [42]);
    await warming;
  });
});

test('a playback deadline and cancellation are local to that clip consumer', async () => {
  await heldClips(async (pending, flush) => {
    const clip = part('independent');
    const early = getSharedAudio(clip, undefined, 10);
    const rejects = assert.rejects(early, { name: 'TimeoutError' });
    const controller = new AbortController();
    const aborted = assert.rejects(getSharedAudio(clip, controller.signal), { name: 'AbortError' });
    const later = getSharedAudio(clip);
    const warming = warmSharedAudio(clip);
    await flush();
    assert.equal(pending.length, 1);
    controller.abort();
    await aborted;
    assert.equal(pending[0].signal.aborted, false);
    await rejects;
    assert.equal(pending[0].signal.aborted, false);
    pending[0].finish();
    await Promise.all([later, warming]);
  });
});

const timedPart = (key) => ({ ...part(key), gen: 'e1', kind: 'stem' });

test('a timing deadline still applies when headers arrive and the JSON body stalls', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const original = globalThis.fetch;
  const scope = new AbortController();
  let networkSignal;
  let reading;
  try {
    globalThis.fetch = async (_url, { signal }) => {
      networkSignal = signal;
      return { ok: true, json: () => { reading = true; return new Promise(() => {}); } };
    };
    const result = loadWords(timedPart('stuck-body'), { warm: true, signal: scope.signal });
    await Promise.resolve();
    assert.equal(reading, true);
    t.mock.timers.tick(8_000);
    assert.equal(networkSignal.aborted, true);
    assert.equal(await result, null);
    assert.equal(getEventListeners(scope.signal, 'abort').length, 0);
    assert.equal(getEventListeners(networkSignal, 'abort').length, 0);
  } finally { globalThis.fetch = original; }
});

test('completed timing entries are bounded and recent entries are reused', async () => {
  const original = globalThis.fetch;
  const urls = [];
  try {
    globalThis.fetch = async (url) => {
      urls.push(url);
      return new Response('{"w":[0]}');
    };
    for (let i = 0; i < 64; i++) await loadWords(timedPart('words-' + i), { warm: true });
    assert.deepEqual(await loadWords(timedPart('words-0')), [0]);
    assert.equal(urls.length, 64);
    await loadWords(timedPart('words-64'));
    await loadWords(timedPart('words-0'));
    assert.equal(urls.length, 65);
    await loadWords(timedPart('words-1'));
    assert.equal(urls.length, 66);
  } finally { globalThis.fetch = original; }
});
