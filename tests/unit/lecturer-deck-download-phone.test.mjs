// ============================================================
// A deck downloaded on a phone is read in the page, then shared or saved
// ============================================================
// On a phone with a share sheet, the deck's download button reads the file
// here (useDocDownload), and the deck then sits under the covers ready with
// "แชร์ไฟล์" and "บันทึกไฟล์". In LINE's own browser, which can neither save
// nor share, the button reads nothing and the note gives the way out.
// Driven through the real LecturerSets source (fake-react harness).
// ============================================================
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadModule, mount, settle, findAll } from '../helpers/fake-react.mjs';

const BYTES = new Uint8Array(Array.from({ length: 5000 }, (_, i) => i % 256));
const DOC = {
  slug: 'role-of-veterinarians-in-one-health-sj-5-aug-2026-735daf', title: 'Role of Veterinarians', storage_provider: 'r2', status: 'public',
  byte_size: BYTES.length, sha256_16: createHash('sha256').update(BYTES).digest('hex').slice(0, 16), mime: 'application/pdf',
};
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

let LecturerSets;
const saved = {};
before(async () => {
  globalThis.__deckDoc = DOC;
  LecturerSets = (await loadModule('src/components/LecturerSets.jsx', {
    stubs: [{
      match: '/lib/library\\.js$',
      contents: `const docs = () => ({ docs: [globalThis.__deckDoc] });
        export const getLibraryCatalogFast = () => ({ stale: Promise.resolve(docs()), fresh: Promise.resolve(docs()) });
        export const readerPayload = (d) => d;
        export const recordRecentDoc = () => {};
        export const resolveDocUrl = async () => '/api/library-blob?t=x&h=' + globalThis.__deckDoc.sha256_16;`,
    }],
  })).default;
  for (const k of ['navigator', 'matchMedia', 'fetch', 'window']) saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
});
after(() => {
  for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  delete globalThis.__deckDoc;
});

function device({ ua, share }) {
  const calls = { fetched: [], shared: [] };
  const nav = { userAgent: ua };
  if (share) {
    nav.canShare = (data) => Array.isArray(data?.files);
    nav.share = async (data) => { calls.shared.push(data.files[0]); };
  }
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  globalThis.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
  globalThis.window = { location: { href: 'https://vetmock.com/app/topics', origin: 'https://vetmock.com' }, open() {} };
  globalThis.fetch = async (u) => { calls.fetched.push(String(u)); return new Response(BYTES, { status: 200, headers: { 'content-length': String(BYTES.length) } }); };
  return calls;
}

const label = 'ดาวน์โหลดสไลด์ Role of Veterinarians in One Health';
// The cards are closed until their lecturer is tapped in the row.
async function openCards(inst) {
  const pick = findAll(inst.tree, (n) => n.type === 'button' && n.props.className === 'vmx-lect-pick')[0];
  assert.ok(pick, 'no row of lecturers');
  pick.props.onClick();
  await settle(inst);
}

async function mountDeck() {
  const inst = mount(LecturerSets, { subject: 'one-health', topics: [], onStart: () => {}, onOpenDoc: () => {}, selectedYear: 5, selectedPhase: '1-mid' });
  await settle(inst);
  await openCards(inst);
  const btn = findAll(inst.tree, (n) => n.type === 'button' && n.props['aria-label'] === label)[0];
  assert.ok(btn, 'the deck download button did not render');
  return { inst, btn };
}
const textOf = (n) => [].concat(n.props.children).filter((c) => typeof c === 'string').join('');

test('a phone with a share sheet reads the deck here, then offers it to share or save', async () => {
  const calls = device({ ua: IPHONE, share: true });
  const { inst, btn } = await mountDeck();
  btn.props.onClick();
  await settle(inst, 20);
  assert.deepEqual(calls.fetched, [`/api/library-blob?t=x&h=${DOC.sha256_16}`], 'the file should be read in the page, without dl=1');
  const ready = findAll(inst.tree, (n) => n.type === 'ul' && n.props.className === 'vmx-lect-ready');
  assert.equal(ready.length, 1, 'no ready list after the read');
  const shareBtn = findAll(ready[0], (n) => n.type === 'button' && textOf(n) === 'แชร์ไฟล์')[0];
  assert.ok(shareBtn, 'no share button');
  assert.ok(findAll(ready[0], (n) => n.type === 'button' && textOf(n) === 'บันทึกไฟล์').length, 'no save button outside an app browser');
  await shareBtn.props.onClick();
  assert.equal(calls.shared.length, 0, 'a tap in the same instant the file became ready (meant to stop it) opened the share sheet');
  await new Promise((r) => setTimeout(r, 420));
  await shareBtn.props.onClick();
  assert.equal(calls.shared.length, 1);
  assert.equal(calls.shared[0].name, 'Role of Veterinarians.pdf');
  assert.equal(calls.shared[0].size, BYTES.length);
  const note = findAll(inst.tree, (n) => n.type === 'p' && n.props.className === 'vmx-lect-dl-note');
  assert.deepEqual(note.map(textOf), ['ไฟล์พร้อมแล้ว']);
  inst.unmount();
});

test('LINE with no share sheet reads nothing and says how to leave for the browser', async () => {
  const calls = device({ ua: `${IPHONE} Line/14.19.0`, share: false });
  const { inst, btn } = await mountDeck();
  btn.props.onClick();
  await settle(inst);
  assert.deepEqual(calls.fetched, [], 'nothing should be read where it cannot be handed over');
  const note = findAll(inst.tree, (n) => n.type === 'p' && n.props.className === 'vmx-lect-dl-note')[0];
  assert.ok(note, 'no note');
  assert.match(textOf(note), /LINE ดาวน์โหลดไฟล์จากหน้าเว็บโดยตรงไม่ได้/);
  const link = findAll(note, (n) => n.type === 'a')[0];
  assert.match(link.props.href, /openExternalBrowser=1/);
  inst.unmount();
});
