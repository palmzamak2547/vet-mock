// tests/e2e/webkit-navigation.js and the fixture that applies it (tests/e2e/fixtures.js): on the CI
// image's WebKit, a navigation waits until the page's own requests are done, and a goto or reload that
// fails with "WebKit encountered an internal error" is tried once more and the sighting is kept; nothing
// else is retried.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { guardWebKitNavigation } from '../e2e/webkit-navigation.js';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const INTERNAL = 'page.reload: WebKit encountered an internal error\nCall log:\n  - waiting for navigation until "load"';
const request = (url) => ({ url: () => url });

function fakePage(failures) {
  const calls = [];
  const listeners = {};
  const page = {
    on: (event, fn) => { (listeners[event] ??= []).push(fn); },
    url: () => 'http://127.0.0.1:4173/app/study',
  };
  for (const name of ['goto', 'reload', 'goBack', 'goForward']) {
    page[name] = async (...args) => {
      calls.push(name);
      const failure = failures.shift();
      if (failure) throw new Error(failure);
      return `${name} ok`;
    };
  }
  const emit = (event, value) => (listeners[event] || []).forEach((fn) => fn(value));
  return { page, calls, emit };
}

test('a goto or reload that fails with the internal error is tried once more, and the sighting is kept', async () => {
  for (const name of ['goto', 'reload']) {
    const notes = [];
    const { page, calls } = fakePage([INTERNAL]);
    guardWebKitNavigation(page, (d) => notes.push(d));
    assert.equal(await page[name]('/app/videos'), `${name} ok`);
    assert.deepEqual(calls, [name, name]);
    assert.deepEqual(notes, [`${name}: Error: page.reload: WebKit encountered an internal error; still loading as it left: nothing`]);
  }
});

test('any other failure, and a second internal error, still fail the navigation', async () => {
  const other = fakePage(['page.goto: net::ERR_CONNECTION_REFUSED at http://127.0.0.1/app']);
  guardWebKitNavigation(other.page, () => assert.fail('nothing to note'));
  await assert.rejects(other.page.goto('/app'), /ERR_CONNECTION_REFUSED/);
  assert.deepEqual(other.calls, ['goto']);

  const twice = fakePage([INTERNAL, INTERNAL]);
  guardWebKitNavigation(twice.page, () => {});
  await assert.rejects(twice.page.reload(), /internal error/);
  assert.deepEqual(twice.calls, ['reload', 'reload']);
});

test('a step back or forward is never tried twice: it may have been taken before the error', async () => {
  for (const name of ['goBack', 'goForward']) {
    const { page, calls } = fakePage([INTERNAL]);
    guardWebKitNavigation(page, () => assert.fail('nothing to note'));
    await assert.rejects(page[name](), /internal error/);
    assert.deepEqual(calls, [name]);
  }
});

test('a navigation leaves only once the page\'s own requests are done, finished or failed', async () => {
  // Leaving while a screen's chunks were loading blanked the next page on the CI image's WebKit.
  for (const name of ['goto', 'reload', 'goBack', 'goForward']) {
    const { page, calls, emit } = fakePage([]);
    guardWebKitNavigation(page, () => {});
    const chunk = request('http://127.0.0.1:4173/assets/HomeView-x.js');
    const bank = request('http://127.0.0.1:4173/assets/questions-y5-x.js');
    emit('request', chunk);
    emit('request', bank);
    emit('request', request('https://fonts.googleapis.com/css2?family=Sarabun'));
    const going = page[name]('/');
    await new Promise((resolve) => setTimeout(resolve, 80));
    assert.deepEqual(calls, [], `${name} left while chunks were loading`);
    emit('requestfinished', chunk);
    emit('requestfailed', bank);
    assert.equal(await going, `${name} ok`);
    assert.deepEqual(calls, [name], 'another origin\'s request does not hold it');
  }
});

test('a request that never ends holds a navigation no longer than the wait', async () => {
  const { page, calls, emit } = fakePage([]);
  guardWebKitNavigation(page, () => {}, 60);
  emit('request', request('http://127.0.0.1:4173/api/ai-chat'));
  const started = Date.now();
  assert.equal(await page.goto('/'), 'goto ok');
  assert.ok(Date.now() - started >= 50, 'it waited for the request first');
  assert.deepEqual(calls, ['goto']);
});

test('a sighting names what was still loading as the navigation left, any origin, without its query', async () => {
  // The wait covers the page's own requests only; on 30 Nov a reload still met the error after it.
  const notes = [];
  const { page, emit } = fakePage([INTERNAL]);
  guardWebKitNavigation(page, (d) => notes.push(d));
  emit('request', request('https://fonts.gstatic.com/s/sarabun/v15/x.woff2?v=1'));
  assert.equal(await page.reload(), 'reload ok');
  assert.deepEqual(notes, ['reload: Error: page.reload: WebKit encountered an internal error; still loading as it left: https://fonts.gstatic.com/s/sarabun/v15/x.woff2']);
});

test('the shared page fixture applies it on WebKit on Linux only, and records each sighting', () => {
  const src = fs.readFileSync(path.join(repo, 'tests/e2e/fixtures.js'), 'utf8');
  const fixture = src.slice(src.indexOf('page: async'));
  assert.match(fixture, /project\.name\.startsWith\('webkit'\) && process\.platform === 'linux'/);
  assert.match(fixture, /guardWebKitNavigation\(page,/);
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
