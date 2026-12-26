// src/lib/flags.js: code ships switched off, opens for one device with ?preview=, and for everyone with one line.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLAGS, flagOn } from '../../src/lib/flags.js';

const flags = { open: { on: true }, shut: { on: false } };
const visit = (search, store = new Map()) => {
  globalThis.window = { location: { search }, localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } };
  return store;
};

test('a flag is off until its line says otherwise, and a preview opens it on this device only', (t) => {
  t.after(() => { delete globalThis.window; });
  assert.equal(flagOn('shut', flags), false, 'without a window (prerender) too');
  assert.equal(flagOn('open', flags), true);
  const store = visit('?preview=shut');
  assert.equal(flagOn('shut', flags), true);
  visit('', store);
  assert.equal(flagOn('shut', flags), true, 'remembered on the next page');
  visit('?preview=off', store);
  assert.equal(flagOn('shut', flags), false);
  visit('?preview=nonsense,constructor');
  assert.equal(flagOn('nonsense', flags), false);
  assert.equal(flagOn('constructor', flags), false);
});

test('storage that refuses leaves the flag as its line says', (t) => {
  t.after(() => { delete globalThis.window; });
  globalThis.window = { location: { search: '?preview=shut' }, get localStorage() { throw new Error('refused'); } };
  assert.equal(flagOn('shut', flags), false);
  assert.equal(flagOn('open', flags), true);
});

test('every flag in the code is declared with a reason and a day it is due out', () => {
  for (const [name, f] of Object.entries(FLAGS)) {
    assert.match(name, /^[a-z0-9-]+$/);
    assert.ok(typeof f.on === 'boolean' && f.why?.length > 10 && /^\d{4}-\d{2}-\d{2}$/.test(f.until), name);
  }
  const src = fileURLToPath(new URL('../../src', import.meta.url));
  const files = fs.readdirSync(src, { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !f.endsWith(path.join('lib', 'flags.js')));
  const used = files.flatMap((f) => [...fs.readFileSync(path.join(src, f), 'utf8').matchAll(/\bflagOn\('([^']+)'/g)].map((m) => m[1]));
  assert.deepEqual([...new Set(used)].filter((name) => !Object.hasOwn(FLAGS, name)), []);
});
