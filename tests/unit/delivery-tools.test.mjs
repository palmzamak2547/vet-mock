// The tools that look at a change and at what is live: before and after pictures, the nightly ledger, the
// live check and the way back (docs/DELIVERY.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { diffScreens, summary, MOST } from '../../scripts/screens-diff.mjs';
import { bodyOf, LONGEST, MARK } from '../../scripts/screens-post.mjs';
import { nextLedger, nightSummary } from '../../scripts/screens-night.mjs';
import { OWN_BUTTON, STEPS, mayLeave } from '../../scripts/live-check.mjs';
import { ENVIRONMENTS, pickRollback } from '../../scripts/rollback.mjs';
import { SITES } from '../../scripts/lib/screens.mjs';

const round = { site: 'vca', size: 'phone', scheme: 'light', look: 'plain', engine: 'chromium' };

test('before and after: a screen that moved, a new one and a gone one are shown, the same one is not', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vmx-diff-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const shot = (height, mark) => sharp({ create: { width: 60, height, channels: 3, background: '#fff' } })
    .composite(mark ? [{ input: { create: { width: 20, height: 10, channels: 3, background: '#222' } }, left: 4, top: 4 }] : []).png().toBuffer();
  const side = async (name, shots) => {
    fs.mkdirSync(path.join(dir, name));
    for (const [screen, args] of Object.entries(shots)) fs.writeFileSync(path.join(dir, name, `${screen}.png`), await shot(...args));
    fs.writeFileSync(path.join(dir, name, 'screens.json'), JSON.stringify(Object.keys(shots).map((screen) => ({ ...round, screen, path: '/', picture: `${screen}.png`, moving: screen === 'game' }))));
    return path.join(dir, name);
  };
  const before = await side('before', { same: [80], moved: [80], taller: [80], gone: [80], game: [80] });
  const after = await side('after', { same: [80], moved: [80, true], taller: [90], fresh: [80], game: [80, true] });
  const out = path.join(dir, 'out');
  const changed = await diffScreens(before, after, out);
  assert.deepEqual(Object.fromEntries(changed.map((c) => [c.screen, c.state])), { gone: 'gone', fresh: 'new', taller: 'changed', moved: 'changed' });
  assert.equal(changed.find((c) => c.screen === 'moved').pixels, 200);
  for (const c of changed) assert.ok(fs.existsSync(path.join(out, c.picture)), c.picture);
  const text = fs.readFileSync(path.join(out, 'summary.md'), 'utf8');
  assert.match(text, /4 of 5 pictures changed/);
  assert.match(text, /!\[vca moved\]\(\{base\}\/\d\d-vca-moved-phone-light\.jpg\)/);
  assert.match(summary([], 12), /12 pictures before and after, none changed/);
  assert.match(summary(Array.from({ length: MOST + 1 }, (_, i) => ({ ...round, screen: `s${i}`, state: 'changed', ...(i < MOST ? { picture: 'x.jpg' } : {}) })), 99), new RegExp(`Changed as well: vca \`s${MOST}\``));
});

test('the comment is found again by its mark, points at the pictures and fits', () => {
  assert.equal(bodyOf('![a]({base}/a.jpg)', 'https://x/1'), `${MARK}\n![a](https://x/1/a.jpg)`);
  const long = bodyOf(`${'a line\n'.repeat(20_000)}`, 'https://x');
  assert.ok(long.length < LONGEST + 100 && long.startsWith(MARK) && /cut here/.test(long));
});

test('the nights: known at the first look, new after it, gone when it is no longer there', () => {
  const f = (sig) => ({ detector: 'clipped', detail: 'text cut', a: { sig, text: 'ข้อความ' } });
  const look = (findings, extra = {}) => [{ ...round, screen: 'bank', path: '/bank', findings, ...extra }];
  const states = (l) => Object.fromEntries(Object.values(l.findings).map((x) => [x.sig, x.state]));
  const one = nextLedger(null, look([f('a'), f('a'), f('b')]), '2026-12-23');
  assert.deepEqual(states(one), { a: 'known', b: 'known' });
  assert.equal(Object.values(one.findings)[0].count, 2);
  const two = nextLedger(one, look([f('a'), f('c')], { engine: 'webkit', scheme: 'dark' }), '2026-12-24');
  assert.deepEqual(states(two), { a: 'known', c: 'new' }, 'b is gone, c is new');
  // The same site in another size is a first look of its own, and leaves the phone's findings alone.
  const three = nextLedger(two, look([f('d')], { size: 'wide' }), '2026-12-25');
  assert.deepEqual(states(three), { a: 'known', c: 'new', d: 'known' });
  assert.equal(Object.values(three.findings).find((x) => x.sig === 'c').first, '2026-12-24');
  const text = nightSummary(three, look([]));
  assert.match(text, /## New \(1\)/);
  assert.match(text, /--only==bank --scan --build/);
  const four = nextLedger(three, [{ ...round, screen: 'bank', path: '/bank', findings: [], failed: 'timeout' }], '2026-12-26');
  assert.deepEqual(Object.values(four.findings).filter((x) => x.state === 'new').map((x) => x.detector), ['failed']);
});

test('the nightly ledger: what broke on a walk is new at once and stays, though the next walk goes elsewhere', () => {
  const broke = { ...round, screen: 'walk', path: '/bank', again: 'npm run hunt:walk -- --seed=7 --walks=1', findings: [{ detector: 'walk', detail: 'blank, after Back', a: { sig: 'blank', text: '' } }] };
  const one = nextLedger(null, [broke], '2026-12-26');
  assert.deepEqual(Object.values(one.findings).map((x) => x.state), ['new']);
  assert.deepEqual(one.looked, [], 'a walk is no look at every screen of that size');
  assert.match(nightSummary(one, [round]), /hunt:walk -- --seed=7/);
  const elsewhere = [{ ...broke, findings: [{ detector: 'walk', detail: 'threw', a: { sig: 'threw', text: '' } }] }];
  assert.equal(Object.keys(nextLedger(one, elsewhere, '2027-01-05').findings).length, 2);
  assert.equal(Object.keys(nextLedger(one, elsewhere, '2027-01-12').findings).length, 1, 'after two weeks unmet it goes');
});

test('the live check looks for the sign-in button each site really draws', () => {
  const walls = { vetmock: 'src/views/ChulaGateView.jsx', vca: 'vca/src/online/ui/ChulaWall.jsx', ai: 'ai/src/components/Wall.jsx', research: 'research/src/workspace/components/ChulaGate.jsx' };
  assert.deepEqual(Object.keys(OWN_BUTTON).sort(), Object.keys(SITES).sort());
  for (const [site, sel] of Object.entries(OWN_BUTTON)) {
    const drawn = new RegExp('className=[{"`]+' + sel.slice(1) + '[^\\w-]');
    assert.match(fs.readFileSync(walls[site], 'utf8').match(drawn)?.[0] || `no ${sel} in ${walls[site]}`, drawn);
  }
});

test('the live check reads and never writes, and knows every site', () => {
  assert.deepEqual(Object.keys(STEPS).sort(), Object.keys(SITES).sort());
  assert.equal(mayLeave('GET', 'https://vetmock.com/app'), true);
  assert.equal(mayLeave('POST', 'https://vetmock.com/api/ai-chat'), false);
  assert.equal(mayLeave('GET', 'https://mpovsdzdggvksmeehqfj.supabase.co/rest/v1/profiles'), false);
});

test('the way back is the version before the live one, or the one asked for', () => {
  const d = (sha, state = 'success') => ({ id: 1, sha, state, url: `https://${sha}.vercel.app`, created_at: '2026-12-23T00:00:00Z' });
  // The live version redeployed, and one that failed, are not a way back.
  const list = [d('cccc'), d('cccc'), d('bbbb', 'failure'), d('aaaa'), d('9999')];
  assert.equal(pickRollback(list).live.sha, 'cccc');
  assert.equal(pickRollback(list).back.sha, 'aaaa');
  assert.equal(pickRollback(list, '99').back.sha, '9999');
  assert.throws(() => pickRollback(list, 'cc'), /live version already/);
  assert.throws(() => pickRollback(list, 'bbbb'), /no production deployment of bbbb/);
  assert.throws(() => pickRollback([d('aaaa')]), /no earlier version/);
  assert.deepEqual(Object.keys(ENVIRONMENTS).sort(), Object.keys(SITES).sort());
});
