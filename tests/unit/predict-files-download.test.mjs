// ============================================================
// A practice set's PDFs on a phone: read here, then shared; a list that could not be fetched offers a retry
// ============================================================
// PredictSet draws the printed practice set's books under the parts (PracticeFiles). On a phone with a share
// sheet a tap reads the book in the page (useDocDownload) and the row turns into "แชร์ไฟล์" and "บันทึกไฟล์".
// When the shelf could not be asked at all (offline, no snapshot), the block says so with "ลองอีกครั้ง" and asks
// again on that tap or when the browser comes back online, instead of vanishing as if there were no books.
// Driven through the real PracticeFiles in PredictSet.jsx (fake-react harness, which keeps state only for the
// component it mounts).
// ============================================================
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadModule, mount, settle, findAll } from '../helpers/fake-react.mjs';
import { PREDICT_SETS } from '../../src/data/predict-sets.js';

const BYTES = new Uint8Array(Array.from({ length: 6000 }, (_, i) => (i * 3) % 256));
const SHA16 = createHash('sha256').update(BYTES).digest('hex').slice(0, 16);
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const SET = PREDICT_SETS.find((s) => s.files?.length >= 2);
const rowFor = (slug, i) => ({
  slug, title: `ชุดฝึกสอบทดลอง ${i + 1}`, storage_provider: 'r2', status: 'public', byte_size: BYTES.length, sha256_16: SHA16,
  mime: 'application/pdf', page_count: 4,
});

let PracticeFiles;
const saved = {};
before(async () => {
  ({ PracticeFiles } = await loadModule('src/components/PredictSet.jsx', {
    stubs: [{
      match: '/lib/library\\.js$',
      contents: `export const findLibraryDocsFresh = (slugs) => globalThis.__lookup(slugs);
        export const resolveDocUrl = async () => '/api/library-blob?t=x';
        export const prefetchDocUrl = () => {};
        export const recordRecentDoc = () => {};
        export const downloadDocFile = async () => {};
        export const formatBytes = (n) => n + ' B';`,
    }],
  }));
  for (const k of ['navigator', 'matchMedia', 'fetch', 'window']) saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
});
after(() => {
  for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  delete globalThis.__lookup;
});

function phone() {
  const calls = { fetched: [], shared: [], listeners: {} };
  const nav = {
    userAgent: IPHONE,
    canShare: (data) => Array.isArray(data?.files),
    share: async (data) => { calls.shared.push(data.files[0]); },
  };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  globalThis.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
  globalThis.window = {
    location: { href: 'https://vetmock.com/app', origin: 'https://vetmock.com' },
    open() {},
    addEventListener(type, fn) { calls.listeners[type] = fn; },
    removeEventListener(type, fn) { if (calls.listeners[type] === fn) delete calls.listeners[type]; },
  };
  globalThis.fetch = async (u) => { calls.fetched.push(String(u)); return new Response(BYTES, { status: 200, headers: { 'content-length': String(BYTES.length) } }); };
  return calls;
}

const textOf = (n) => [].concat(n.props.children).filter((c) => typeof c === 'string').join('').trim();
const mountSet = () => mount(PracticeFiles, { files: SET.files });
const rows = (inst) => findAll(inst.tree, (n) => n.type === 'button' && String(n.props.className || '').startsWith('vmx-predict-file'));

test('a phone reads a practice book in the page, then offers it to share or save', async () => {
  assert.ok(SET, 'no predict set with two or more books to drive');
  const calls = phone();
  globalThis.__lookup = async (slugs) => slugs.map(rowFor);
  const inst = mountSet();
  await settle(inst);
  const first = rows(inst)[0];
  assert.ok(first, 'the first book did not render');
  first.props.onClick();
  await settle(inst, 20);
  assert.deepEqual(calls.fetched, ['/api/library-blob?t=x'], 'the book should be read here, without dl=1');
  const group = findAll(inst.tree, (n) => n.type === 'div' && String(n.props.className).includes('is-ready'))[0];
  assert.ok(group, 'the row did not turn ready');
  assert.equal(group.props['aria-label'], SET.files[0].label);
  const share = findAll(group, (n) => n.type === 'button' && textOf(n) === 'แชร์ไฟล์')[0];
  assert.ok(share, 'no share button');
  assert.ok(findAll(group, (n) => n.type === 'button' && textOf(n) === 'บันทึกไฟล์').length, 'no save button outside an app browser');
  await share.props.onClick();
  assert.equal(calls.shared.length, 0, 'a tap in the same instant the file became ready (meant to stop it) opened the share sheet');
  await new Promise((r) => setTimeout(r, 420));
  await share.props.onClick();
  assert.equal(calls.shared.length, 1);
  assert.equal(calls.shared[0].name, 'ชุดฝึกสอบทดลอง 1.pdf');
  assert.equal(calls.shared[0].size, BYTES.length);
  const note = findAll(inst.tree, (n) => n.type === 'p' && n.props.className === 'vmx-predict-files-note')[0];
  assert.equal(textOf(note), 'ไฟล์พร้อมแล้ว');
  inst.unmount();
});

test('a list the shelf could not be asked for says so, and asks again on a tap or when the line is back', async () => {
  const calls = phone();
  let asks = 0;
  let release;
  globalThis.__lookup = async () => {
    asks += 1;
    if (asks === 2) await new Promise((r) => { release = r; }); // the second ask is held, to see it being asked
    throw new Error('offline');
  };
  const inst = mountSet();
  await settle(inst);
  const note = findAll(inst.tree, (n) => n.type === 'p' && n.props.className === 'vmx-predict-files-note')[0];
  assert.ok(note, 'the block vanished instead of saying the list failed');
  assert.equal(textOf(note), 'โหลดรายการไฟล์ไม่สำเร็จ');
  const retry = findAll(inst.tree, (n) => n.type === 'button' && n.props.className === 'vmx-predict-files-retry')[0];
  assert.equal(textOf(retry), 'ลองอีกครั้ง');
  assert.equal(typeof calls.listeners.online, 'function', 'no retry waits for the line to come back');

  retry.props.onClick(); // still offline: asked again, still failed
  await settle(inst);
  const busyNote = findAll(inst.tree, (n) => n.type === 'p' && n.props.className === 'vmx-predict-files-note')[0];
  assert.equal(textOf(busyNote), 'กำลังโหลดรายการ…', 'the second ask says it is asking, so its failure is said again');
  const held = findAll(inst.tree, (n) => n.type === 'button' && n.props.className === 'vmx-predict-files-retry')[0];
  assert.equal(held.props['aria-disabled'], true, 'the retry is not marked busy while it asks');
  assert.equal(held.props.disabled, undefined, 'a disabled button would drop the focus it holds');
  release();
  await settle(inst);
  assert.equal(asks, 2);
  assert.ok(findAll(inst.tree, (n) => n.type === 'button' && n.props.className === 'vmx-predict-files-retry').length, 'the retry is gone after a second failure');

  globalThis.__lookup = async (slugs) => { asks += 1; return slugs.map(rowFor); };
  calls.listeners.online(); // the browser is back online
  await settle(inst);
  assert.equal(asks, 3);
  assert.equal(rows(inst).length, SET.files.length, 'the books did not come back with the line');
  assert.equal(calls.listeners.online, undefined, 'the online listener outlived the failure');
  inst.unmount();
});

test('the line coming back while the list is being asked turns that ask\'s failure into another ask', async () => {
  const calls = phone();
  let asks = 0;
  let fail;
  globalThis.__lookup = (slugs) => {
    asks += 1;
    if (asks === 1) return new Promise((_ok, bad) => { fail = bad; }); // offline: the ask hangs, then fails
    return Promise.resolve(slugs.map(rowFor));
  };
  const inst = mountSet();
  await settle(inst);
  assert.equal(typeof calls.listeners.online, 'function', 'nothing listens for the line while the list is asked');
  calls.listeners.online(); // back online mid-ask
  fail(new Error('offline'));
  await settle(inst);
  assert.equal(asks, 2, 'the failed ask was not asked again');
  assert.equal(rows(inst).length, SET.files.length);
  assert.equal(findAll(inst.tree, (n) => n.type === 'button' && n.props.className === 'vmx-predict-files-retry').length, 0, 'a failure was shown while online');
  inst.unmount();
});
