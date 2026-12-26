// A file made in the page, handed to another app: the share sheet on a phone, a download on a computer, the way out
// of an in-app browser that can do neither.
import { test, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { handFile } from '../../src/lib/family/hand-file.js';
import { lineShareHref } from '../../src/lib/family/line-share.js';

// The link of a download lives five minutes; the test does not wait for it.
mock.timers.enable({ apis: ['setTimeout'] });

const real = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
afterEach(() => {
  Object.defineProperty(globalThis, 'navigator', real);
  for (const name of ['matchMedia', 'document']) delete globalThis[name];
});

/** A device: does it take a tap with a finger, can it share this file, what does the share sheet do. */
function device({ touch, canShare = false, share, active = true }) {
  const seen = { shared: [], saved: [] };
  globalThis.matchMedia = () => ({ matches: touch });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    canShare: ({ files }) => canShare && files.length === 1,
    share: async (what) => { seen.shared.push(what.files[0].name); await share?.(); },
    userActivation: { isActive: active },
  } });
  globalThis.document = {
    createElement: () => ({ click() { seen.saved.push(this.download); }, remove() {} }),
    body: { appendChild() {} },
  };
  return seen;
}
const file = new File(['x'], 'vetmock.apkg');
const refuse = (name) => async () => { throw Object.assign(new Error(name), { name }); };

test('a phone shares the file, a computer downloads it even where it could share', async () => {
  let seen = device({ touch: true, canShare: true });
  assert.equal(await handFile(file), 'shared');
  assert.deepEqual(seen, { shared: ['vetmock.apkg'], saved: [] });
  seen = device({ touch: false, canShare: true });
  assert.equal(await handFile(file), 'saved');
  assert.deepEqual(seen, { shared: [], saved: ['vetmock.apkg'] });
});

test('a sheet that was closed is not followed by a download nobody asked for', async () => {
  const seen = device({ touch: true, canShare: true, share: refuse('AbortError') });
  assert.equal(await handFile(file), 'closed');
  assert.deepEqual(seen.saved, []);
});

test('a browser that will not share this kind of file saves it', async () => {
  const seen = device({ touch: true, canShare: true, share: refuse('NotAllowedError') });
  assert.equal(await handFile(file), 'saved');
  assert.deepEqual(seen.saved, ['vetmock.apkg']);
});

test('a file that took longer to make than a tap lasts asks for one more tap', async () => {
  const seen = device({ touch: true, canShare: true, active: false });
  assert.equal(await handFile(file), 'tap');
  assert.deepEqual(seen, { shared: [], saved: [] });
});

test('inside another app\'s browser: shared where it can, else the way out, never a download that goes nowhere', async () => {
  let seen = device({ touch: true, canShare: true });
  assert.equal(await handFile(file, { inApp: true }), 'shared');
  seen = device({ touch: true });
  assert.equal(await handFile(file, { inApp: true }), 'leave');
  assert.deepEqual(seen, { shared: [], saved: [] });
});

test('LINE: the app takes the message on a phone, its own share page takes the link on a computer', () => {
  const set = { url: 'https://vetmock.com/s/abc', text: 'ชุดโจทย์ & เฉลย' };
  const phone = new URL(lineShareHref({ ...set, phone: true }));
  assert.equal(phone.origin + phone.pathname, 'https://line.me/R/share');
  assert.equal(phone.searchParams.get('text'), 'ชุดโจทย์ & เฉลย\nhttps://vetmock.com/s/abc');
  const computer = new URL(lineShareHref({ ...set, phone: false }));
  assert.equal(computer.origin + computer.pathname, 'https://social-plugins.line.me/lineit/share');
  assert.deepEqual([computer.searchParams.get('url'), computer.searchParams.get('text')], [set.url, set.text]);
});
