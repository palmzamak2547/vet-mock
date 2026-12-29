// ============================================================
// FacultyView — typing in the search box must not redraw every card
// ============================================================
// The search box is controlled, so each keystroke re-renders FacultyView at
// once, and the debounced filter re-renders it again 80 ms later. A card is
// memoised with a stable onOpen, so a keystroke renders no card at all and a
// narrowing search renders none that is already on screen.
//
// This is a real render, not a source pin: FacultyView is bundled with
// esbuild and mounted with react-dom/client into a minimal DOM, and a
// counter is added at the top of FacultyCard's body so each card render
// is counted. The same harness pins what the page shows (5.383.0): the
// lecturers of the student's own year by course, a bar per department whose
// people are folded inside, and for a query the same people in the same order
// as an independent search.

import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);

// ─────────────────────────────────────────────────────────────
// A minimal DOM: just what react-dom 18 touches to mount and update
// divs, spans, buttons and a text input, and what the page itself asks of it.
// ─────────────────────────────────────────────────────────────
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const DOCUMENT_NODE = 9;
const HTML_NS = 'http://www.w3.org/1999/xhtml';

class FakeNode {
  constructor(nodeType, nodeName, ownerDocument) {
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.childNodes = [];
  }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] ?? null; }
  get nextSibling() {
    if (!this.parentNode) return null;
    const siblings = this.parentNode.childNodes;
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }
  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  insertBefore(child, ref) {
    if (!ref) return this.appendChild(child);
    if (child.parentNode) child.parentNode.removeChild(child);
    const at = this.childNodes.indexOf(ref);
    if (at < 0) throw new Error('insertBefore: reference node is not a child');
    this.childNodes.splice(at, 0, child);
    child.parentNode = this;
    return child;
  }
  removeChild(child) {
    const at = this.childNodes.indexOf(child);
    if (at < 0) throw new Error('removeChild: node is not a child');
    this.childNodes.splice(at, 1);
    child.parentNode = null;
    return child;
  }
  addEventListener() {}
  removeEventListener() {}
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(value) {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    if (value !== '' && value != null) this.appendChild(this.ownerDocument.createTextNode(String(value)));
  }
}

class FakeText extends FakeNode {
  constructor(text, ownerDocument) {
    super(TEXT_NODE, '#text', ownerDocument);
    this.nodeValue = text;
  }
  get textContent() { return this.nodeValue; }
  set textContent(value) { this.nodeValue = String(value); }
}

class FakeStyle {
  setProperty(name, value) { this[name] = value; }
  removeProperty(name) { delete this[name]; }
}

class FakeElement extends FakeNode {
  constructor(tagName, ownerDocument, namespaceURI = HTML_NS) {
    super(ELEMENT_NODE, tagName.toUpperCase(), ownerDocument);
    this.tagName = tagName.toUpperCase();
    this.namespaceURI = namespaceURI;
    this.attributes = new Map();
    this.style = new FakeStyle();
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  hasAttribute(name) { return this.attributes.has(name); }
  removeAttribute(name) { this.attributes.delete(name); }
  /** Only `[name="value"]`, the one shape the page asks for. */
  querySelector(selector) {
    const [, name, value] = /^\[([\w-]+)="([^"]*)"\]$/.exec(selector);
    return findAll(this, (n) => n !== this && n.getAttribute(name) === value)[0] ?? null;
  }
}

class FakeDocument extends FakeNode {
  constructor() {
    super(DOCUMENT_NODE, '#document', null);
    this.ownerDocument = null;
    this.documentElement = new FakeElement('html', this);
    this.body = new FakeElement('body', this);
    this.documentElement.appendChild(this.body);
    this.activeElement = null;
  }
  createElement(tag) { return new FakeElement(tag, this); }
  createElementNS(ns, tag) { return new FakeElement(tag, this, ns); }
  createTextNode(text) { return new FakeText(text, this); }
}

function walk(node, visit) {
  visit(node);
  for (const child of node.childNodes) walk(child, visit);
}
function findAll(root, predicate) {
  const out = [];
  walk(root, (n) => { if (n.nodeType === ELEMENT_NODE && predicate(n)) out.push(n); });
  return out;
}
function reactProps(node) {
  const key = Object.keys(node).find((k) => k.startsWith('__reactProps$'));
  assert.ok(key, `no React props on <${node.tagName}>`);
  return node[key];
}

// ─────────────────────────────────────────────────────────────
// Bundle FacultyView with its real data, a render counter in FacultyCard,
// and a stub for the lazily loaded modal (its focus trap needs a real DOM).
// React itself stays external and loads from node_modules as usual: bundled,
// its act() cannot reach Node's timers and falls back to MessageChannel
// ports that keep the test process alive after the last test.
// ─────────────────────────────────────────────────────────────
let tmp;
let mod;
let document;
const consoleErrors = [];
const originalConsoleError = console.error;

before(async () => {
  document = new FakeDocument();
  class HTMLIFrameElement {}
  const fakeWindow = {
    document,
    HTMLIFrameElement,
    addEventListener() {},
    removeEventListener() {},
    location: { protocol: 'file:' },
    history: { state: null, replaceState(state) { this.state = state; } },
    matchMedia: () => ({ matches: false }),
  };
  globalThis.window = fakeWindow;
  globalThis.document = document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  console.error = (...args) => { consoleErrors.push(args.map(String).join(' ')); };

  const countCardRenders = {
    name: 'count-faculty-card-renders',
    setup(b) {
      b.onLoad({ filter: /[\\/]src[\\/]views[\\/]FacultyView\.jsx$/ }, (args) => {
        const source = readFileSync(args.path, 'utf8');
        const entry = /function FacultyCard\(\{[^}]*\}\) \{/g;
        const hits = source.match(entry) || [];
        if (hits.length !== 1) {
          throw new Error(`expected one "function FacultyCard({ ... }) {" in FacultyView.jsx, found ${hits.length}`);
        }
        return {
          contents: source.replace(entry, (m) => `${m} globalThis.__facultyCardRenders = (globalThis.__facultyCardRenders || 0) + 1;`),
          loader: 'jsx',
        };
      });
      b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (args) => ({
        path: pathToFileURL(require.resolve(args.path)).href,
        external: true,
      }));
      b.onResolve({ filter: /InstructorModal\.jsx$/ }, () => ({ path: 'instructor-modal', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
        contents: 'export default function InstructorModal({ instructor }) { return <div className="stub-instructor-modal" data-slug={instructor.slug} />; }',
        loader: 'jsx',
        resolveDir: repoRoot,
      }));
    },
  };

  const result = await build({
    stdin: {
      contents: [
        "export { default as FacultyView } from './src/views/FacultyView.jsx';",
        "export { departmentOf } from './src/views/FacultyView.jsx';",
        "export { SUBJECTS, SUBJECTS_BY_YEAR } from './src/data/curriculum.js';",
        "export { ALL_INSTRUCTORS } from './src/data/instructors.js';",
        "export { act, createElement } from 'react';",
        "export { createRoot } from 'react-dom/client';",
      ].join('\n'),
      resolveDir: repoRoot,
      loader: 'js',
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    jsx: 'automatic',
    loader: { '.js': 'jsx', '.jsx': 'jsx', '.css': 'empty' },
    plugins: [countCardRenders],
    write: false,
    logLevel: 'silent',
  });
  tmp = mkdtempSync(join(tmpdir(), 'faculty-view-'));
  const file = join(tmp, 'faculty-view.bundle.mjs');
  writeFileSync(file, result.outputFiles[0].text);
  mod = await import(pathToFileURL(file).href);
});

after(() => {
  console.error = originalConsoleError;
  if (tmp) rmSync(tmp, { recursive: true, force: true });
});

// ─────────────────────────────────────────────────────────────
// Driving the view
// ─────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const renders = () => globalThis.__facultyCardRenders || 0;

// Unmounted after the test even when it fails, so a pending debounce never
// lands outside act() and muddles the next test.
async function mount(t, props = { selectedYear: 5 }) {
  window.history.state = null;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = mod.createRoot(container);
  await mod.act(async () => { root.render(mod.createElement(mod.FacultyView, props)); });
  t.after(async () => {
    await mod.act(async () => { root.unmount(); });
    document.body.removeChild(container);
  });
  return { container };
}

const has = (n, name) => (n.getAttribute('class') || '').split(' ').includes(name);
const cards = (node) => findAll(node, (n) => has(n, 'vmx-fac-card'));
const searchBox = (container) => findAll(container, (n) => n.tagName === 'INPUT' && n.getAttribute('aria-label') === 'ค้นหาอาจารย์')[0];
const statusLine = (container) => findAll(container, (n) => n.getAttribute('role') === 'status')[0]?.textContent ?? null;
const button = (node, label) => {
  const hits = findAll(node, (n) => n.tagName === 'BUTTON' && !has(n, 'vmx-fac-card') && n.textContent.startsWith(label));
  assert.equal(hits.length, 1, `expected one button "${label}", found ${hits.length}`);
  return hits[0];
};
const region = (container, id) => findAll(container, (n) => n.getAttribute('aria-labelledby') === id)[0];

// One keystroke: the controlled input's onChange, exactly as React calls it.
// Returns how many cards rendered in that commit, before the debounce fires.
async function keystroke(container, value) {
  const input = searchBox(container);
  const before = renders();
  await mod.act(async () => { reactProps(input).onChange({ target: { value } }); });
  return renders() - before;
}
// Let the 80 ms debounce land. Returns how many cards rendered in that commit.
async function settle() {
  const before = renders();
  await mod.act(async () => { await sleep(120); });
  return renders() - before;
}
async function click(node) {
  await mod.act(async () => { reactProps(node).onClick(); });
  await mod.act(async () => { await sleep(0); });
}

// The search contract, written out independently of the component: the same
// fields searched, case-insensitive and trimmed, then ordered by English name.
const STATUS = { emeritus: 'ศาสตราจารย์กิตติคุณ', researcher: 'โปรไฟล์นักวิจัย', external: 'วิทยากรภายนอก', historical: 'ข้อมูลผู้สอนย้อนหลัง' };
const byName = (a, b) => { const [x, y] = [a, b].map((ins) => (ins.nameEn || '').toLowerCase()); return x < y ? -1 : x > y ? 1 : 0; };
function expectedList(q) {
  const lq = q.trim().toLowerCase();
  const course = (id) => mod.SUBJECTS.find((s) => s.id === id)?.name;
  const hay = (ins) => [
    ins.nameEn, ins.nameTh, ins.position, ins.department, ins.institution, ins.nickname,
    ...(ins.aliases || []), ...(ins.areas || []), ...(ins.subjects || []).map(course), STATUS[ins.status],
  ].filter(Boolean).join(' ').toLowerCase();
  return mod.ALL_INSTRUCTORS.filter((ins) => hay(ins).includes(lq)).sort(byName);
}

function assertCardsMatch(node, expected, label) {
  const shown = cards(node);
  assert.equal(shown.length, expected.length, `${label}: card count`);
  expected.forEach((ins, i) => {
    const text = shown[i].textContent;
    assert.ok(text.includes(ins.nameTh || ins.nameEn), `${label}: card ${i} should be ${ins.nameEn}, got "${text.slice(0, 80)}"`);
  });
}

// ─────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────
test('a keystroke in the faculty search renders no card, and a narrowing search renders none either', async (t) => {
  const { container } = await mount(t);
  // Each letter re-renders FacultyView at once (the input is controlled).
  // No card may render on that commit: its instructor, note and onOpen are unchanged.
  assert.equal(await keystroke(container, 's'), 0, 'typing "s" re-rendered the cards');
  await settle();
  assertCardsMatch(container, expectedList('s'), '"s"');
  assert.equal(await keystroke(container, 'sw'), 0, 'typing "w" re-rendered the cards');
  assert.equal(await keystroke(container, 'swi'), 0, 'typing "i" re-rendered the cards');
  const before = new Set(cards(container));
  await settle();
  assertCardsMatch(container, expectedList('swi'), '"swi"');
  assert.ok(cards(container).every((card) => before.has(card)), 'a card that stays is the same card');
});

test('search results and their order for every kind of query, with how many were found', async (t) => {
  const { container } = await mount(t);
  for (const q of ['a', 'swine', 'PATHOLOGY', '  aquatic  ', 'zoonos', 'Med', 'วิทยากรภายนอก', 'ระบาดวิทยา']) {
    await keystroke(container, q);
    await settle();
    const expected = expectedList(q);
    assert.ok(expected.length, q);
    assertCardsMatch(container, expected, JSON.stringify(q));
    assert.equal(statusLine(container), `พบ ${expected.length} คน`);
  }
  await keystroke(container, 'zzqx-no-such-lecturer');
  await settle();
  assert.equal(cards(container).length, 0);
  assert.equal(statusLine(container), 'ไม่พบอาจารย์ที่ตรงกับ "zzqx-no-such-lecturer"');
});

test("the student's own year: its lecturers, a chip per course, and the rest one press away", async (t) => {
  const { container } = await mount(t);
  const ids = mod.SUBJECTS_BY_YEAR[5].map((s) => s.id);
  const team = mod.ALL_INSTRUCTORS.filter((ins) => ins.subjects?.some((id) => ids.includes(id)));
  const year = () => region(container, 'vmx-fac-year');
  assert.ok(cards(year()).length < team.length);
  await click(button(year(), `ดูอีก ${team.length - cards(year()).length} คน`));
  assert.equal(cards(year()).length, team.length, 'each once, whatever number of courses they teach');
  const zoonoses = mod.ALL_INSTRUCTORS.filter((ins) => ins.subjects?.includes('zoonoses')).sort(byName);
  const chip = button(year(), mod.SUBJECTS.find((s) => s.id === 'zoonoses').name);
  assert.ok(chip.textContent.endsWith(String(zoonoses.length)));
  await click(chip);
  assert.equal(cards(year()).length < zoonoses.length, zoonoses.length > 8, 'a long course folds as well');
  if (zoonoses.length > 8) await click(button(year(), 'ดูอีก'));
  assertCardsMatch(year(), zoonoses, 'zoonoses');
});

test('a year whose courses name nobody has no empty section', async (t) => {
  const { container } = await mount(t, { selectedYear: 1 });
  assert.equal(region(container, 'vmx-fac-year'), undefined);
  assert.ok(region(container, 'vmx-fac-departments'));
});

test('every lecturer stands in one department of one faculty, and the bar counts them', async (t) => {
  const { container } = await mount(t);
  const part = () => region(container, 'vmx-fac-departments');
  const seen = [];
  for (const place of ['จุฬาฯ', 'เกษตรศาสตร์', 'มหิดล']) {
    await click(button(part(), place));
    assert.equal(cards(part()).length, 0, 'the people are folded');
    for (const row of findAll(part(), (n) => n.tagName === 'BUTTON' && n.getAttribute('aria-expanded') === 'false')) {
      await click(row);
      const people = cards(row.parentNode).map((n) => n.textContent);
      const count = findAll(row, (n) => n.tagName === 'B')[0].textContent;
      assert.equal(String(people.length), count, row.textContent);
      seen.push(...people);
      await click(row);
    }
  }
  await click(button(part(), 'หน่วยงานอื่น'));
  assert.equal(seen.length + cards(part()).length, mod.ALL_INSTRUCTORS.length);
  assert.equal(mod.departmentOf({ department: 'เวชศาสตร์คลินิกและการสาธารณสุข, กลุ่มวิชาสุกร' }), 'สุกร');
  assert.equal(mod.departmentOf({ department: 'ภาควิชาอายุรศาสตร์, หน่วยเวชศาสตร์ป้องกันการสัตว์และโรคสัตว์ปีก' }), 'อายุรศาสตร์');
});

test('opening a card still opens that instructor', async (t) => {
  const view = await mount(t);
  await keystroke(view.container, 'swine');
  await settle();
  const expected = expectedList('swine');
  assert.ok(expected.length > 1);
  await click(cards(view.container)[1]);
  const modal = findAll(view.container, (n) => n.getAttribute('class') === 'stub-instructor-modal');
  assert.equal(modal.length, 1, 'the instructor modal did not open');
  assert.equal(modal[0].getAttribute('data-slug'), expected[1].slug);
});

// React's development build reports duplicate keys, updates outside act()
// and prop mistakes through console.error. None of them may appear.
test('the directory renders without a single React warning', () => {
  assert.deepEqual(consoleErrors, []);
});
