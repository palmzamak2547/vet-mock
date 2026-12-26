// tests/e2e/outside-hosts.js and the fixture that applies it (tests/e2e/fixtures.js): a file of another site
// that never arrives does not hold a test, and nothing else about a goto or a reload is different.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { guardOutsideHosts } from '../e2e/outside-hosts.js';

const SITE = 'http://127.0.0.1:4173';
const FONTS = 'https://fonts.googleapis.com/css2?family=Sarabun';
const request = (url) => ({ url: () => url });
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function fakePage() {
  const calls = [];
  const listeners = {};
  let settle;
  const load = new Promise((resolve, reject) => { settle = { resolve, reject }; });
  const page = {
    on: (event, fn) => { (listeners[event] ??= []).push(fn); },
    url: () => `${SITE}/app/progress`,
    goto: async (...args) => { calls.push(['goto', ...args]); return 'the response'; },
    reload: async (...args) => { calls.push(['reload', ...args]); return 'the response'; },
    waitForLoadState: () => load,
  };
  const emit = (event, value) => (listeners[event] || []).forEach((fn) => fn(value));
  return { page, calls, emit, settle };
}
const state = (promise) => Promise.race([promise.then(() => 'done', () => 'failed'), wait(0).then(() => 'waiting')]);

test('a stylesheet of another site that never comes: the test goes on, and the host is kept', async () => {
  for (const name of ['goto', 'reload']) {
    const notes = [];
    const { page, emit } = fakePage();
    guardOutsideHosts(page, (d) => notes.push(d), 100);
    emit('request', request(FONTS));
    assert.equal(await page[name](...(name === 'goto' ? ['/app/progress'] : [])), 'the response');
    assert.deepEqual(notes, [`${name}: went on without fonts.googleapis.com`]);
  }
});

test("the page's own files are waited for, however long they take", async () => {
  const { page, emit, settle } = fakePage();
  guardOutsideHosts(page, () => assert.fail('nothing to note'), 60);
  const chunk = request(`${SITE}/assets/HomeView-x.js`);
  emit('request', chunk);
  emit('request', request(FONTS));
  const going = page.goto('/app/progress');
  await wait(300);
  assert.equal(await state(going), 'waiting');
  emit('requestfinished', chunk);
  settle.resolve();
  assert.equal(await going, 'the response');
});

test('with nothing left on its way the load event is still waited for, and its failure is the test\'s', async () => {
  const { page, settle } = fakePage();
  guardOutsideHosts(page, () => assert.fail('nothing to note'), 60);
  const going = page.goto('/app/progress');
  await wait(200);
  assert.equal(await state(going), 'waiting');
  settle.reject(new Error('page.waitForLoadState: Test timeout of 30000ms exceeded.'));
  await assert.rejects(going, /Test timeout/);
});

test('a goto that names another state is left as it is', async () => {
  const { page, calls } = fakePage();
  guardOutsideHosts(page, () => assert.fail('nothing to note'), 60);
  await page.goto('/app/progress', { waitUntil: 'commit' });
  await page.reload({ waitUntil: 'networkidle' });
  assert.deepEqual(calls, [['goto', '/app/progress', { waitUntil: 'commit' }], ['reload', { waitUntil: 'networkidle' }]]);
});

test('every page of the suite has it, on every engine, inside the WebKit guard', () => {
  const fixture = fs.readFileSync(new URL('../e2e/fixtures.js', import.meta.url), 'utf8');
  const body = fixture.slice(fixture.indexOf('page: async ({ page }, use, testInfo)'));
  const outside = body.indexOf('guardOutsideHosts(page');
  assert.ok(outside > 0 && outside < body.indexOf("startsWith('webkit')"), 'applied first and without a condition');
  assert.match(body, /type: 'outside-host-slow'/);
});
