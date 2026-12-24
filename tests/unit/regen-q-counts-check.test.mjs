// The count tables behind Home, the topic list, the lecturer cards and the
// wrap-up page are generated. lint:curriculum and q-counts.test.mjs recount
// only some of them, so a push that moved questions between papers or kinds
// without changing a total could print stale numbers with the gate green.
// `regen-q-counts.mjs --check` rebuilds both modules in memory and compares
// every leaf (the tables are summed from the leaves when the modules load,
// src/lib/q-count-tables.js) with the checked-in copy.
//
// The generator reads its inputs relative to its own location, so each case
// runs it inside a scratch copy of src/ and can make a table deliberately wrong
// without touching the checked-in one.
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintDataCommands } from '../../scripts/lib/lint-list.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const COUNTS = 'src/data/q-counts.js';
const KINDS = 'src/data/q-kind-counts.generated.js';

function withScratchRepo(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vetmock-q-counts-'));
  try {
    fs.cpSync(path.join(repo, 'src'), path.join(dir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'scripts/lib'), { recursive: true });
    for (const rel of ['scripts/regen-q-counts.mjs', 'scripts/lib/q-count-leaves.mjs', 'scripts/lib/merge-friendly.mjs']) {
      fs.copyFileSync(path.join(repo, rel), path.join(dir, rel));
    }
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}\n');
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const regen = (dir, ...args) => spawnSync(
  process.execPath,
  ['scripts/regen-q-counts.mjs', ...args],
  { cwd: dir, encoding: 'utf8' },
);

const snapshot = (dir) => [COUNTS, KINDS].map((rel) => {
  const file = path.join(dir, rel);
  return {
    rel,
    sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
    mtimeMs: fs.statSync(file).mtimeMs,
  };
});

// Adds one to a number inside the cells of the nth leaf, which no other check
// recounts, and returns the text with the leaf's subject and topic. In
// q-counts that is the count of the leaf's first cell (`["s","t",0,[[12,`),
// in the kind table the first mcq count of its first phase
// (`["s","t",9,{"1-mid":[12,`).
const COUNT_CELL = /^ {2}\["([^"\n]+)","([^"\n]+)",\d+,\[\[(\d+),/gm;
const KIND_CELL = /^ {2}\["([^"\n]+)","([^"\n]+)",\d+,\{"[^"\n]+":\[(\d+),/gm;
function bumpLeaf(text, nth, leaf) {
  leaf.lastIndex = 0;
  let m;
  for (let i = 0; i <= nth; i += 1) m = leaf.exec(text);
  assert.ok(m, 'the table must hold leaves');
  const numberAt = m.index + m[0].length - m[3].length - 1;
  return {
    text: text.slice(0, numberAt) + String(Number(m[3]) + 1) + text.slice(numberAt + m[3].length),
    leaf: `["${m[1]}","${m[2]}"]`,
  };
}

test('--check agrees with a fresh regen through CRLF and another build time, and writes nothing', () => {
  withScratchRepo((dir) => {
    const built = regen(dir);
    assert.equal(built.status, 0, built.stderr);

    // What a Windows checkout with core.autocrlf holds, built at another time.
    for (const rel of [COUNTS, KINDS]) {
      const file = path.join(dir, rel);
      const text = fs.readFileSync(file, 'utf8')
        .replace(/^\/\/ Built: .*$/m, '// Built: 2020-01-01T00:00:00.000Z')
        .replace(/\n/g, '\r\n');
      fs.writeFileSync(file, text, 'utf8');
    }
    const before = snapshot(dir);

    const check = regen(dir, '--check');
    assert.equal(check.status, 0, check.stdout + check.stderr);
    assert.deepEqual(snapshot(dir), before, '--check must not write either table');
  });
});

test('--check fails on one wrong number in a table no other check recounts, names the leaf and repairs nothing', () => {
  withScratchRepo((dir) => {
    const built = regen(dir);
    assert.equal(built.status, 0, built.stderr);

    const kindsFile = path.join(dir, KINDS);
    const kinds = bumpLeaf(fs.readFileSync(kindsFile, 'utf8'), 3, KIND_CELL);
    fs.writeFileSync(kindsFile, kinds.text, 'utf8');
    const countsFile = path.join(dir, COUNTS);
    const counts = bumpLeaf(fs.readFileSync(countsFile, 'utf8'), 5, COUNT_CELL);
    fs.writeFileSync(countsFile, counts.text, 'utf8');
    const named = (leaf) => leaf.replace(/[[\]]/g, '\\$&');
    const before = snapshot(dir);

    const check = regen(dir, '--check');
    assert.equal(check.status, 1, check.stdout + check.stderr);
    assert.match(check.stderr, new RegExp(`q-kind-counts\\.generated\\.js[^\\n]*leaf ${named(kinds.leaf)}`));
    assert.match(check.stderr, new RegExp(`q-counts\\.js[^\\n]*leaf ${named(counts.leaf)}`));
    assert.match(check.stderr, /npm run regen:q-counts/);
    assert.deepEqual(snapshot(dir), before, '--check must leave the stale tables for a human to regenerate');
  });
});

test('lint:all runs the q-counts check (through lint:data)', () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
  assert.equal(scripts['lint:q-counts'], 'node scripts/regen-q-counts.mjs --check');
  assert.ok(scripts['lint:all'].split(' && ').includes('npm run lint:data'));
  assert.ok(
    lintDataCommands().includes('npm run lint:q-counts'),
    'lint:data must include npm run lint:q-counts',
  );
});

// ── The year table follows the pool's never-empty guard (OV-content-27) ──
// buildExamPool narrows a year to the phase's term and never empties it: years
// 1 and 3 hold term-2 banks only, so under เทอม 1 the whole year is kept and
// then the paper filter runs. The generator counted the term strictly, so the
// year table had no year 1 or 3 under '1-mid'/'1-final' and the รวมทุกวิชา card
// read 0 and was disabled, while the same button would have served 297.
test('the year table prints what รวมทุกวิชา serves, for every year and phase', async () => {
  const { QB, loadQB } = await import('../../src/data/questions.js');
  const { buildExamPool } = await import('../../src/lib/exam-pool.js');
  const { Q_VISIBLE_COUNTS_BY_YEAR_BY_SCOPE, Q_VISIBLE_COUNTS_BY_YEAR } = await import('../../src/data/q-counts.js');
  await loadQB();
  const years = Object.keys(Q_VISIBLE_COUNTS_BY_YEAR).map(Number);
  assert.ok(years.length >= 5, 'the bank did not load');
  const faults = [];
  for (const phase of ['1-mid', '1-final', '2-mid', '2-final']) {
    for (const year of years) {
      const printed = Q_VISIBLE_COUNTS_BY_YEAR_BY_SCOPE[phase]?.[year] ?? 0;
      const served = buildExamPool({ questions: QB, practiceMode: 'all', subject: 'all', topic: null, questionCategory: 'all', selectedYear: year, selectedPhase: phase }).length;
      if (printed !== served) faults.push(`${phase} year ${year}: card ${printed}, served ${served}`);
    }
  }
  assert.deepEqual(faults, []);
});

test('the รวมทุกวิชา card reads the year table once a paper is picked, not the sum of its subject cards', async (t) => {
  // Stubbed tables: no subject holds anything for this phase, while the year
  // table (which follows the pool's guard) says 42. The card must say 42.
  const { loadModule, mount, settle, findAll, textOf } = await import('../helpers/fake-react.mjs');
  const library = await import('../../src/lib/library.js');
  globalThis.__allCardLibrary = { ...library, librarySubjectCounts: async () => new Map() };
  const stubs = [
    { match: '\.css$', contents: '' },
    { match: '/components/Mochi\.jsx$', contents: 'export default () => null;' },
    { match: '/hooks/useMotionPreferences\.js$', contents: 'export const useMotionPreferences = () => ({ reduced: true });' },
    { match: '/lib/library\.js$', contents: `export const { ${Object.keys(library).join(', ')} } = globalThis.__allCardLibrary;` },
    { match: '/data/questions\.js$', contents: 'export const QB = []; export const isQBYearLoaded = () => true; export const isQBFullyLoaded = () => true;' },
    { match: '/data/q-counts\.js$', contents: `
      export const Q_VISIBLE_COUNTS_BY_SUBJECT = {};
      export const Q_VISIBLE_COUNTS_BY_SUBJECT_BY_SCOPE = { '1-mid': {}, '2-final': {} };
      export const Q_VISIBLE_COUNTS_BY_YEAR_BY_SCOPE = { '1-mid': { 1: 42 }, '2-final': {} };` },
  ];
  const { default: SubjectSelectView } = await loadModule('src/views/SubjectSelectView.jsx', { stubs });
  const storage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  globalThis.sessionStorage = storage();
  globalThis.localStorage = storage();
  globalThis.window = { sessionStorage, localStorage, location: new URL('https://fixture.test/app/subjects'), addEventListener() {}, removeEventListener() {} };
  t.after(() => { delete globalThis.window; delete globalThis.sessionStorage; delete globalThis.localStorage; });

  const allCard = (tree) => findAll(tree, (n) => n.props.className?.split(/\s+/).includes('vmx-subject-card') && textOf(n).includes('รวมทุกวิชา'))[0];
  const props = { selectedYear: 1, mode: 'quick', setSubject() {}, setTopic() {}, setPracticeMode() {}, setView() {} };

  // The card's text runs its title straight into the number ("…Subjects42 ข้อ"),
  // so the number is anchored on what precedes a digit, not on \b.
  let view = mount(SubjectSelectView, { ...props, selectedPhase: '1-mid' });
  await settle(view);
  assert.match(textOf(allCard(view.tree)), /(?<!\d)42 ข้อ/, 'the year table is the card\'s number');
  assert.equal(allCard(view.tree).props.disabled, false, 'and a year with questions is not greyed out');
  view.unmount();

  view = mount(SubjectSelectView, { ...props, selectedPhase: '2-final' });
  await settle(view);
  assert.match(textOf(allCard(view.tree)), /ยังไม่มีเนื้อหา/, 'a phase the year table has nothing for is the empty card, not a number');
  assert.equal(allCard(view.tree).props.disabled, true);
  view.unmount();
});
