// The page's side of the DICOM reader (src/lib/film/open-film.js): one worker for one film, ended with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { openFilm } from '../../src/lib/film/open-film.js';

function fakeWorker() {
  const heard = {};
  return {
    asked: [], ended: 0,
    addEventListener: (kind, fn) => { heard[kind] = fn; },
    postMessage(message) { this.asked.push(message); },
    terminate() { this.ended += 1; },
    answer(message, value) { heard.message({ data: { film: message.film, id: message.id, value } }); },
    refuse(message, failed) { heard.message({ data: { film: message.film, id: message.id, failed } }); },
    break(message) { heard.error({ message }); },
    say(data) { heard.message({ data }); },
  };
}
const file = { arrayBuffer: async () => new ArrayBuffer(8) };
const tick = () => new Promise((resolve) => setImmediate(resolve));

test('what the film says comes back, and a file that does not decode says so', async () => {
  const good = fakeWorker();
  const film = openFilm(file, () => good);
  await tick();
  good.say({ type: 'MESSAGE' }); // the decoder package talks on the same line
  good.answer(good.asked[0], { width: 3 });
  assert.deepEqual(await film.opened, { width: 3 });

  const bad = fakeWorker();
  const broken = openFilm(file, () => bad);
  await tick();
  bad.refuse(bad.asked[0], 'no picture in the file');
  await assert.rejects(broken.opened, /no picture/);
});

test('a reader whose own file did not come fails the open instead of waiting for ever', async () => {
  const worker = fakeWorker();
  const film = openFilm(file, () => worker);
  await tick();
  worker.break('');
  await assert.rejects(film.opened, /did not start/);
});

test('while a finger moves the light only the newest ask is drawn', async () => {
  const worker = fakeWorker();
  const film = openFilm(file, () => worker);
  await tick();
  worker.answer(worker.asked[0], {});
  const first = film.paint({ lo: 1 });
  const between = [film.paint({ lo: 2 }), film.paint({ lo: 3 })];
  const last = film.paint({ lo: 4 });
  assert.equal(worker.asked.length, 2, 'one picture at a time');
  worker.answer(worker.asked[1], 'one');
  assert.equal(await first, 'one');
  assert.deepEqual(await Promise.all(between), [null, null]);
  await tick();
  assert.equal(worker.asked[2].lo, 4);
  worker.answer(worker.asked[2], 'four');
  assert.equal(await last, 'four');
});

test('closing the film ends its worker once, and nothing that was asked is left waiting', async () => {
  const worker = fakeWorker();
  const film = openFilm(file, () => worker);
  await tick();
  worker.answer(worker.asked[0], {});
  const drawing = film.paint({ lo: 1 });
  const queued = film.paint({ lo: 2 });
  film.close();
  film.close();
  assert.equal(worker.ended, 1);
  await assert.rejects(drawing, /closed/);
  assert.equal(await queued, null);
  await assert.rejects(film.paint({ lo: 3 }), /closed/);
});

test('no WebGL viewer comes back: only the worker takes anything from the decoder package', () => {
  // Cornerstone drew a film as a floating point texture. A phone without OES_texture_float_linear showed it black
  // (24 Dec 2026), and the page downloaded 1.7 MB for it.
  const root = new URL('../../src/', import.meta.url);
  const users = readdirSync(root, { recursive: true }).filter((f) => /\.(js|jsx)$/.test(f))
    .filter((f) => /from\s+'[^']*@cornerstonejs|import\('[^']*@cornerstonejs/.test(readFileSync(new URL(f, root), 'utf8')));
  assert.deepEqual(users, ['lib/film/film-worker.js']);
});
