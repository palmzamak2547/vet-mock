// The one list of screens (scripts/lib/screens.mjs) against the sites themselves: a page or a site
// that is not on it is a page nobody looks at, by hand or by night. How to add one: docs/DELIVERY.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINES, LOOKS, NOT_ROUTED, ROUTES, SCHEMES, SITES, SIZES, SWEEP_SIZES, nightRounds, sitesTouched, sweepSizes, within } from '../../scripts/lib/screens.mjs';
import { ROUTES as SPEC_ROUTES } from '../e2e/lib/routes.js';
import { VISITS } from '../e2e/lib/sites.js';
import * as research from '../../research/src/router.js';
import * as vca from '../../vca/src/router.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

/** The pages a router's source can name, minus the ones the list has or gives a reason for. */
export function missingPages(site, names) {
  const { screens, off } = SITES[site];
  const listed = new Set([...screens.map((s) => s.name || s.id), ...Object.keys(off)]);
  return [...names].filter((name) => !listed.has(name));
}
const named = (source) => new Set([...source.matchAll(/\bname: '([A-Za-z0-9-]+)'/g)].map((m) => m[1]));

test('every site in the repository is on the list, with someone to open it', () => {
  const sites = fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !/^(node_modules|dist|\.)/.test(d.name) && ['index.html', 'vercel.json'].every((f) => fs.existsSync(path.join(root, d.name, f))))
    .map((d) => d.name);
  const known = Object.values(SITES).map((s) => s.dir);
  assert.ok(known.includes('.'), 'the main app');
  assert.deepEqual(sites.filter((dir) => !known.includes(dir)), [], 'a site with no entry in SITES (scripts/lib/screens.mjs)');
  assert.deepEqual(Object.keys(VISITS).sort(), Object.keys(SITES).sort(), 'each site needs an entry in tests/e2e/lib/sites.js too');
});

test('vetmock.com: every view App.jsx draws is a screen or has a reason not to be', () => {
  const views = new Set([...read('src/App.jsx').matchAll(/\bview === '([a-z0-9-]+)'/g)].map((m) => m[1]));
  assert.ok(views.size > 30, 'the views were read');
  assert.deepEqual(missingPages('vetmock', views), []);
  assert.deepEqual(SITES.vetmock.off, NOT_ROUTED);
  assert.equal(SPEC_ROUTES, ROUTES, 'the specs read the same rows');
});

test('vca.vetmock.com: every page its router can name', () => {
  const names = new Set([...named(read(SITES.vca.router)), ...Object.values(vca.PAGES), 'post']); // 'compose' : 'post' is a choice in the source
  assert.ok(names.has('bank') && names.has('question'), 'the pages were read');
  assert.deepEqual(missingPages('vca', names), []);
});

test('research.vetmock.com: every page, tool and pane', () => {
  const names = new Set([...named(read(SITES.research.router)), ...Object.values(research.TOOLS), ...Object.values(research.PUBLIC_PAGES)]);
  assert.deepEqual(missingPages('research', names), []);
  const panes = SITES.research.screens.flatMap((s) => (s.pane ? [s.pane] : []));
  assert.deepEqual([...research.PANES].sort(), [...panes].sort());
});

test('a page that is not on the list is found', () => {
  assert.deepEqual(missingPages('vca', new Set(['home', 'leaderboard'])), ['leaderboard']);
  assert.deepEqual(missingPages('research', named("return { name: 'licenses' }; return { name: 'posters' };")), ['posters']);
});

test('each site names its screens once, and its addresses lead to them', () => {
  for (const [site, { screens }] of Object.entries(SITES)) {
    const ids = screens.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length, `${site} has two screens of one id`);
    for (const s of screens) assert.match(s.path, /^(\/|\{)/, `${site} ${s.id}`);
  }
  for (const s of SITES.vca.screens.filter((x) => x.path.startsWith('/'))) {
    const { pathname, search } = new URL(s.path, 'http://x');
    assert.equal(vca.parseRoute(pathname, search).name, s.name || s.id, s.path);
  }
  for (const s of SITES.research.screens) {
    assert.equal(research.parseRoute(s.path.replace('{project}', '3f1c')).name, s.name || s.id, s.path);
  }
});

test('sixty nights see every size, theme, look and engine of each site', () => {
  for (const [site, { looks }] of Object.entries(SITES)) {
    const rounds = Array.from({ length: 60 }, (_, day) => nightRounds(day)).flat().filter((r) => r.site === site);
    const seen = (key) => new Set(rounds.map((r) => r[key]));
    assert.deepEqual([...seen('size')].sort(), Object.keys(SIZES).sort(), site);
    assert.deepEqual([...seen('scheme')].sort(), [...SCHEMES].sort(), site);
    assert.deepEqual([...seen('engine')].sort(), [...ENGINES].sort(), site);
    assert.deepEqual([...seen('look')].sort(), [...looks].sort(), site);
    // The pair most students have: a phone, in Safari, in both themes.
    for (const scheme of SCHEMES) assert.ok(rounds.some((r) => r.size === 'phone' && r.engine === 'webkit' && r.scheme === scheme), `${site}: phone, WebKit, ${scheme}`);
  }
  assert.ok(Object.keys(LOOKS).length >= 9);
  assert.deepEqual(SWEEP_SIZES.map((s) => s.id), ['390x664', '820x1180', '1180x820', '1280x800'], "the names the sweep's baseline was counted with");
});

test('a narrowed sweep looks at any size it is asked for', () => {
  assert.equal(sweepSizes(''), SWEEP_SIZES);
  assert.equal(sweepSizes('390x664')[0], SWEEP_SIZES[0], 'a size of the list is that size');
  assert.deepEqual(sweepSizes('1133x687, 700x900').map((s) => [s.id, s.width, s.height, s.touch]), [['1133x687', 1133, 687, true], ['700x900', 700, 900, true]]);
  assert.throws(() => sweepSizes('phone'), /390x664/);
});

test('one screen that never answers does not hold the others', async () => {
  await assert.rejects(within(20, new Promise(() => {})), /no answer within 0.02 s/);
  assert.equal(await within(1000, Promise.resolve('drawn')), 'drawn');
  // Every wait on a page goes through it: a bare look() or close() is how a run stood still for 20 minutes.
  const tool = fs.readFileSync(new URL('../../scripts/screens.mjs', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.deepEqual(tool.match(/await (look|make|context\.close|browser\.close)\(/g), null);
});

test('a change names the sites whose screens it can alter', () => {
  assert.deepEqual(sitesTouched(['src/styles.css', 'docs/GITFLOW.md']), ['vetmock']);
  assert.deepEqual(sitesTouched(['src/lib/family/family.js']), Object.keys(SITES));
  assert.deepEqual(sitesTouched(['research/src/styles/pages.css', 'research/tests/unit/x.test.mjs']), ['research']);
  assert.deepEqual(sitesTouched(['api/chat.js', 'tests/e2e/smoke.spec.js', '.github/workflows/vca.yml', 'AGENTS.md']), []);
  assert.deepEqual(Object.keys(SITES).filter((site) => !sitesTouched([`${SITES[site].dir === '.' ? '' : `${SITES[site].dir}/`}src/main.jsx`]).includes(site)), [], 'a site DRAWS does not know');
});

test('a site marked clean is read strictly on every pull request, and vetmock.com is the one still to be', () => {
  assert.deepEqual(Object.keys(SITES).filter((name) => !SITES[name].clean), ['vetmock']);
  const flow = read('.github/workflows/screens.yml');
  assert.match(flow, /side \. "\$RUNNER_TEMP\/after" --strict/, 'the pull request\'s own side');
  assert.match(flow, /--strict & wait\n +wide\n/, 'and after it a wide phone and an iPad');
  assert.match(flow, /for size in phone-wide tablet-mini tablet; do\n.*--size=\$size --strict/);
  assert.match(flow, /^ {2}clean:\n {4}needs: pictures\n {4}if: needs\.pictures\.outputs\.unclean != ''/m);
  assert.match(read('scripts/screens.mjs'), /process\.exit\(failed\.length \|\| unclean\.length \? 1 : 0\)/);
});
