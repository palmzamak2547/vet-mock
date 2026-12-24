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
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('/api/profile-picture')) {
      const ids = new URL(url, 'https://x.test').searchParams.get('users').split(',');
      asked.push(ids);
      if (answers.down) throw new TypeError('network');
      return Response.json({ ready: true, pictures: Object.fromEntries(ids.filter((id) => answers[id]).map((id) => [id, answers[id]])) });
    }
    served++;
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
