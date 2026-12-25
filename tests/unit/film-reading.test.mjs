// What a student has read in the film room (src/lib/film/reading.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { filmOfDay, nextFilm, noteReading, onSpot, readReadings } from '../../src/lib/film/reading.js';

const cases = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
const shelf = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
};
const withWindow = (storage, run) => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { value: { get localStorage() { return storage(); } }, configurable: true });
  try { return run(); } finally { if (had) Object.defineProperty(globalThis, 'window', had); else delete globalThis.window; }
};

test('the first reading counts, and it is there after a reload', () => {
  const storage = shelf();
  withWindow(() => storage, () => {
    const once = noteReading({}, 'a', false, 5);
    assert.deepEqual(once, { a: { right: false, at: 5 } });
    assert.equal(noteReading(once, 'a', true, 9), once, 'a second look does not turn a miss into a hit');
    assert.deepEqual(readReadings(storage), once);
  });
});

test('a full or closed storage loses nothing on the page, and a broken record reads as none', () => {
  withWindow(() => { throw new Error('closed'); }, () => {
    assert.deepEqual(noteReading({}, 'b', true, 1), { b: { right: true, at: 1 } });
  });
  for (const raw of ['{', '[]', '7', 'null']) assert.deepEqual(readReadings(shelf({ 'vmx-film-read': raw })), {}, raw);
});

test('the film of the day changes at midnight in Bangkok and comes round to every film', () => {
  const at = (iso) => filmOfDay(cases, Date.parse(iso)).id;
  assert.equal(at('2026-12-24T17:00:00Z'), at('2026-12-25T16:59:59Z'));
  assert.notEqual(at('2026-12-24T16:59:59Z'), at('2026-12-24T17:00:00Z'));
  const seen = new Set([0, 1, 2, 3].map((d) => filmOfDay(cases, Date.UTC(2026, 11, 25 + d)).id));
  assert.equal(seen.size, cases.length);
});

test('the next film is the next one not read, round the end, until none is left', () => {
  assert.equal(nextFilm(cases, { a: {}, b: {} }, 'a').id, 'c');
  assert.equal(nextFilm(cases, { d: {}, b: {} }, 'd').id, 'a');
  assert.equal(nextFilm(cases, { a: {}, b: {}, c: {}, d: {} }, 'b'), null);
});

test('a tap counts within the finding, with room for a fingertip on a small one', () => {
  const film = { width: 1000, height: 800 };
  const spots = [{ x: 200, y: 200, r: 100 }, { x: 700, y: 600, r: 4 }];
  assert.ok(onSpot({ x: 290, y: 200 }, spots, film));
  assert.ok(!onSpot({ x: 330, y: 200 }, spots, film));
  assert.ok(onSpot({ x: 725, y: 610 }, spots, film));
  assert.ok(!onSpot({ x: 760, y: 600 }, spots, film));
});
