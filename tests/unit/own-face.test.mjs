// The student's own name and picture on this device (src/lib/own-face.js) and what keeps them true
// (src/lib/profile-picture.js): one account at a time, never a classmate's, and a failed ask loses nothing.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window = globalThis;
const windowListeners = {};
globalThis.addEventListener = (name, fn) => { (windowListeners[name] ||= []).push(fn); };

const own = await import('../../src/lib/own-face.js');
const pictures = await import('../../src/lib/profile-picture.js');
const { OWN_FACE_KEY, setViewer, ownFace, keepOwnFace, tryOwnPicture, onOwnFace, resetOwnFace, viewerId } = own;

const ME = '11111111-1111-4111-8111-111111111111';
const FRIEND = '22222222-2222-4222-8222-222222222222';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const kept = () => JSON.parse(store.get(OWN_FACE_KEY) || 'null');
const newVisit = () => resetOwnFace();

let asked;
let answers;
let served;
beforeEach(() => {
  store.clear();
  resetOwnFace();
  pictures.forgetPictures();
  asked = [];
  served = 0;
  answers = {};
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('/api/profile-picture')) {
      if (init?.method === 'POST' || init?.method === 'DELETE') return answers.send(init);
      const ids = new URL(url, 'https://x.test').searchParams.get('users').split(',');
      asked.push(ids);
      await answers.hold?.[ids[0]];
      if (answers.down) throw new TypeError('network');
      return Response.json({ ready: true, pictures: Object.fromEntries(ids.filter((id) => answers[id]).map((id) => [id, answers[id]])) });
    }
    served++;
    await answers.holdPixels;
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'image/webp' } });
  };
});

test('the next visit draws what this one kept, before anything is asked', () => {
  setViewer(ME);
  keepOwnFace(ME, { name: 'ping_vet', emoji: '🐴' });
  keepOwnFace(ME, { src: PNG, id: 'a', state: 'shown', at: 5 });
  newVisit();
  assert.deepEqual(ownFace(ME), { uid: ME, name: 'ping_vet', emoji: '🐴', src: PNG, id: 'a', state: 'shown', at: 5 });
  assert.equal(ownFace(ME), ownFace(ME), 'one object until something changes');
});

test('signing out, another account, and a visit with no session each take the copy off the device', () => {
  for (const next of [null, FRIEND]) {
    setViewer(ME);
    keepOwnFace(ME, { src: PNG, state: 'shown' });
    setViewer(next);
    assert.equal(kept(), null);
    assert.equal(ownFace(ME), null);
  }
  store.set(OWN_FACE_KEY, JSON.stringify({ uid: ME, src: PNG, state: 'shown' }));
  newVisit();
  setViewer(null);
  assert.equal(kept(), null, 'left behind by a session that ran out');
});

test('nothing is kept for anyone but the account signed in', () => {
  setViewer(ME);
  keepOwnFace(FRIEND, { src: PNG, state: 'shown' });
  assert.equal(kept(), null);
  setViewer(null);
  keepOwnFace(ME, { src: PNG, state: 'shown' });
  assert.equal(kept(), null, 'an answer that came after signing out');
  tryOwnPicture(ME, PNG);
  assert.equal(ownFace(ME), null);
  assert.equal(viewerId(), null);
});

test('a record that is not ours to trust is not drawn', () => {
  for (const bad of ['{', '[]', JSON.stringify({ uid: ME, src: 'https://elsewhere.test/a.png' }), JSON.stringify({ uid: ME, src: 'data:image/svg+xml;base64,PHN2Zz4=' }), JSON.stringify({ src: PNG })]) {
    store.set(OWN_FACE_KEY, bad);
    newVisit();
    assert.equal(ownFace(ME), null, bad);
  }
});

test('a picture on its way is drawn everywhere, and the one before comes back when it is refused', () => {
  setViewer(ME);
  keepOwnFace(ME, { src: PNG, id: 'a', state: 'shown' });
  let told = 0;
  const off = onOwnFace(() => { told++; });
  tryOwnPicture(ME, 'data:image/jpeg;base64,AAAA');
  assert.deepEqual([ownFace(ME).src, ownFace(ME).busy], ['data:image/jpeg;base64,AAAA', true]);
  assert.equal(kept().src, PNG, 'not on the device before the server took it');
  tryOwnPicture(ME, null);
  assert.deepEqual([ownFace(ME).src, ownFace(ME).busy], [PNG, undefined]);
  assert.equal(told, 2);
  off();
});

test('another tab that changed it, or signed out, is followed', () => {
  setViewer(ME);
  keepOwnFace(ME, { src: PNG, state: 'shown' });
  store.set(OWN_FACE_KEY, JSON.stringify({ uid: ME, src: 'data:image/webp;base64,BBBB', state: 'shown' }));
  windowListeners.storage.forEach((fn) => fn({ key: OWN_FACE_KEY }));
  assert.equal(ownFace(ME).src, 'data:image/webp;base64,BBBB');
  store.clear();
  windowListeners.storage.forEach((fn) => fn({ key: null }));
  assert.equal(ownFace(ME), null);
});

test('the copy is asked about once in a while, and its pixels are fetched only when it is another picture', async () => {
  setViewer(ME);
  answers[ME] = { url: '/blob/1', state: 'shown', id: 'one', expiresIn: 900 };
  await pictures.readOwnPicture(ME);
  assert.deepEqual([asked.length, served, kept().id], [1, 1, 'one']);
  await pictures.readOwnPicture(ME);
  assert.equal(asked.length, 1, 'a fresh copy is not asked about again');

  pictures.forgetPictures();
  keepOwnFace(ME, { at: Date.now() - pictures.OWN_LIFE_MS - 1 });
  answers[ME] = { url: '/blob/1-again', state: 'shown', id: 'one', expiresIn: 900 };
  await pictures.readOwnPicture(ME);
  assert.deepEqual([asked.length, served], [2, 1], 'the same picture behind a new link');

  pictures.forgetPictures();
  answers[ME] = { url: '/blob/2', state: 'hidden_reports', id: 'two', expiresIn: 900 };
  await pictures.readOwnPicture(ME, { now: true });
  assert.deepEqual([served, kept().id, kept().state], [2, 'two', 'hidden_reports']);
});

test('no answer leaves the copy; an answer without a picture takes it away', async () => {
  setViewer(ME);
  keepOwnFace(ME, { src: PNG, id: 'one', state: 'shown', at: 1 });
  answers.down = true;
  await pictures.readOwnPicture(ME, { now: true });
  assert.equal(kept().src, PNG);
  answers.down = false;
  pictures.forgetPictures();
  await pictures.readOwnPicture(ME, { now: true });
  assert.equal(kept().src, null);
});

test('rows that ask in the same moment go out as one request, and a classmate is never written to the device', async () => {
  setViewer(ME);
  answers[FRIEND] = { url: '/blob/f', state: 'shown', id: 'f', expiresIn: 900 };
  const arrived = new Promise((resolve) => { pictures.onPicturesChanged(resolve); });
  for (const id of [FRIEND, '33333333-3333-4333-8333-333333333333', FRIEND]) pictures.wantPicture(id);
  await arrived;
  assert.deepEqual(asked.map((ids) => ids.length), [2]);
  assert.equal(pictures.pictureNow(FRIEND).url, '/blob/f');
  assert.equal(store.size, 0);
  pictures.wantPicture(FRIEND);
  await new Promise((resolve) => { setTimeout(resolve, 80); });
  assert.equal(asked.length, 1, 'known, so not asked again');
});

// ── Things that happen at the same time ─────────────────────────────────────
const gate = () => {
  let open;
  const held = new Promise((resolve) => { open = resolve; });
  return { held, open };
};
const JPEG = (n) => new Blob([new Uint8Array([n])], { type: 'image/jpeg' });
const srcOf = (n) => `data:image/jpeg;base64,${Buffer.from([n]).toString('base64')}`;
const soon = () => new Promise((resolve) => { setTimeout(resolve, 5); });

test('a picture still coming down does not take the place of a newer one', async () => {
  setViewer(ME);
  answers[ME] = { url: '/blob/old', state: 'shown', id: 'old', expiresIn: 900 };
  answers.send = async () => Response.json({ url: '/blob/new', id: 'new', expiresIn: 900 });
  const pixels = gate();
  answers.holdPixels = pixels.held;
  const read = pictures.readOwnPicture(ME);
  while (!served) await soon();
  assert.equal((await pictures.uploadPicture(JPEG(7), ME, { ready: true, small: JPEG(7) })).ok, true);
  assert.equal(kept().id, 'new');
  pixels.open();
  await read;
  assert.deepEqual([kept().id, kept().src], ['new', srcOf(7)]);
});

test('nor does an answer about the picture before, nor one after it was removed', async () => {
  setViewer(ME);
  answers[ME] = { url: '/blob/old', state: 'shown', id: 'old', expiresIn: 900 };
  answers.send = async (init) => Response.json(init.method === 'DELETE' ? {} : { url: '/blob/new', id: 'new', expiresIn: 900 });
  for (const change of [() => pictures.uploadPicture(JPEG(7), ME, { ready: true, small: JPEG(7) }), () => pictures.removePicture(ME)]) {
    pictures.forgetPictures();
    keepOwnFace(ME, { at: 1 });
    const before = asked.length;
    const answer = gate();
    answers.hold = { [ME]: answer.held };
    const read = pictures.readOwnPicture(ME);
    while (asked.length === before) await soon();
    await change();
    const now = kept();
    assert.notEqual(now.id, 'old');
    answer.open();
    await read;
    assert.deepEqual(kept(), now);
    assert.notEqual(pictures.pictureNow(ME)?.url, '/blob/old', 'nor the link the rows of a board draw');
  }
});

test('two pictures one after the other: the last one is drawn, and sent last', async () => {
  setViewer(ME);
  const sent = [];
  const first = gate();
  answers.send = async (init) => {
    sent.push(init.body);
    if (sent.length === 1) await first.held;
    return Response.json({ url: `/blob/${sent.length}`, id: `n${sent.length}`, expiresIn: 900 });
  };
  const one = pictures.uploadPicture(JPEG(1), ME, { ready: true, small: JPEG(1) });
  while (!sent.length) await soon();
  const two = pictures.uploadPicture(JPEG(2), ME, { ready: true, small: JPEG(2) });
  await soon();
  assert.equal(ownFace(ME).src, srcOf(2));
  assert.equal(sent.length, 1, 'the second waits for the first');
  first.open();
  await one;
  assert.equal(ownFace(ME).src, srcOf(2), 'the first arriving does not bring the first one back');
  await two;
  assert.deepEqual([kept().src, kept().id, ownFace(ME).busy], [srcOf(2), 'n2', undefined]);
});

test('another account signing in while the first one is being asked for gets its own picture', async () => {
  setViewer(ME);
  answers[ME] = { url: '/blob/me', state: 'shown', id: 'mine', expiresIn: 900 };
  answers[FRIEND] = { url: '/blob/f', state: 'shown', id: 'theirs', expiresIn: 900 };
  const slow = gate();
  answers.hold = { [ME]: slow.held };
  const first = pictures.readOwnPicture(ME);
  while (!asked.length) await soon();
  setViewer(FRIEND);
  await pictures.readOwnPicture(FRIEND);
  assert.deepEqual([kept().uid, kept().id], [FRIEND, 'theirs']);
  slow.open();
  await first;
  assert.deepEqual([kept().uid, kept().id], [FRIEND, 'theirs']);
});

test('a picture that waited while the account changed is not sent for the next one', async () => {
  setViewer(ME);
  const sent = [];
  const first = gate();
  answers.send = async (init) => { sent.push(init.method); await first.held; return Response.json({ url: '/blob/1', id: 'n1', expiresIn: 900 }); };
  const one = pictures.uploadPicture(JPEG(1), ME, { ready: true, small: JPEG(1) });
  while (!sent.length) await soon();
  const two = pictures.uploadPicture(JPEG(2), ME, { ready: true, small: JPEG(2) });
  const gone = pictures.removePicture(ME);
  setViewer(FRIEND);
  first.open();
  await one;
  assert.deepEqual([(await two).ok, (await gone).ok, sent, kept()], [false, false, ['POST'], null]);
});
