// tests/e2e/webkit-navigation.js and the fixture that applies it (tests/e2e/fixtures.js): on the CI
// image's WebKit, a goto or reload that fails with "WebKit encountered an internal error" is tried once
// more and the sighting is kept; nothing else is retried.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { retryInternalNavigation } from '../e2e/webkit-navigation.js';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const INTERNAL = 'page.reload: WebKit encountered an internal error\nCall log:\n  - waiting for navigation until "load"';

function fakePage(failures) {
  const calls = [];
  const page = {};
  for (const name of ['goto', 'reload', 'goBack', 'goForward']) {
    page[name] = async (...args) => {
      calls.push(name);
      const failure = failures.shift();
      if (failure) throw new Error(failure);
      return `${name} ok`;
    };
  }
  return { page, calls };
}

test('a goto or reload that fails with the internal error is tried once more, and the sighting is kept', async () => {
  for (const name of ['goto', 'reload']) {
    const notes = [];
    const { page, calls } = fakePage([INTERNAL]);
    retryInternalNavigation(page, (d) => notes.push(d));
    assert.equal(await page[name]('/app/videos'), `${name} ok`);
    assert.deepEqual(calls, [name, name]);
    assert.deepEqual(notes, [`${name}: Error: page.reload: WebKit encountered an internal error`]);
  }
});

test('any other failure, and a second internal error, still fail the navigation', async () => {
  const other = fakePage(['page.goto: net::ERR_CONNECTION_REFUSED at http://127.0.0.1/app']);
  retryInternalNavigation(other.page, () => assert.fail('nothing to note'));
  await assert.rejects(other.page.goto('/app'), /ERR_CONNECTION_REFUSED/);
  assert.deepEqual(other.calls, ['goto']);

  const twice = fakePage([INTERNAL, INTERNAL]);
  retryInternalNavigation(twice.page, () => {});
  await assert.rejects(twice.page.reload(), /internal error/);
  assert.deepEqual(twice.calls, ['reload', 'reload']);
});

test('a step back or forward is never tried twice: it may have been taken before the error', async () => {
  for (const name of ['goBack', 'goForward']) {
    const { page, calls } = fakePage([INTERNAL]);
    retryInternalNavigation(page, () => assert.fail('nothing to note'));
    await assert.rejects(page[name](), /internal error/);
    assert.deepEqual(calls, [name]);
  }
});

test('the shared page fixture applies it on WebKit on Linux only, and records each sighting', () => {
  const src = fs.readFileSync(path.join(repo, 'tests/e2e/fixtures.js'), 'utf8');
  const fixture = src.slice(src.indexOf('page: async'));
  assert.match(fixture, /project\.name\.startsWith\('webkit'\) && process\.platform === 'linux'/);
  assert.match(fixture, /retryInternalNavigation\(page,/);
  assert.match(fixture, /type: 'webkit-navigation-retried'/);
});

test('no spec catches the internal error again on the fixture page, so a second one still fails', () => {
  // A spec's own retry on top of the wrapped page allows four navigations where two are promised.
  // service-worker-live-update.spec.js keeps its own for a tab it opens with context.newPage(), which
  // the fixture does not wrap.
  const ownTab = new Set(['service-worker-live-update.spec.js']);
  const dir = path.join(repo, 'tests/e2e');
  const retrying = fs.readdirSync(dir, { recursive: true })
    .filter((name) => name.endsWith('.spec.js') && !ownTab.has(name))
    .filter((name) => /\/[^/\n]*internal error[^/\n]*\/i?\.test\(/.test(fs.readFileSync(path.join(dir, name), 'utf8')));
  assert.deepEqual(retrying, []);
});
