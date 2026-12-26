import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transformSync } from 'esbuild';
import {
  humanSource, humanSourceParts, sessionLabel,
  citeSeconds, recordingMoments, momentHref, momentFromSearch,
} from '../../src/lib/source-label.js';
import { QB, loadQB } from '../../src/data/questions.js';

test('a recording becomes the session a student sat in', () => {
  // avian คาบแรก, 4 ส.ค.
  assert.equal(sessionLabel('7XyI0SjnuBA'), 'คาบ 1 (4 ส.ค.)');
  assert.equal(humanSource('7XyI0SjnuBA [12:34]'), 'คาบ 1 (4 ส.ค.) นาที 12:34');
  assert.equal(humanSource('VET86 7XyI0SjnuBA [6:15-7:09]'), 'คาบ 1 (4 ส.ค.) นาที 6:15-7:09');
  assert.equal(humanSource('7XyI0SjnuBA [5:24], [3:47-4:01]'), 'คาบ 1 (4 ส.ค.) นาที 5:24, 3:47-4:01');
});

test('one recording that carries two timetabled sessions names both', () => {
  // One Health 9 ก.ย. and 16 ก.ย. are the same video
  assert.equal(sessionLabel('xkJw4A0OS7A'), 'คาบ 5 และ 6 (9 ก.ย.)');
});

test('an id that is not a taught session is left exactly as written', () => {
  assert.equal(sessionLabel('ZZZZZZZZZZZ'), null);
  assert.equal(humanSource('ZZZZZZZZZZZ [1:00]'), 'ZZZZZZZZZZZ [1:00]');
});

test('decks, compilations and notes read as what they are', () => {
  assert.equal(humanSource('deck oh-vet-role.pdf p4, p7'), 'สไลด์ หน้า 4, 7');
  assert.equal(humanSource('deck oh-eid.pdf p12-13'), 'สไลด์ หน้า 12-13');
  assert.equal(humanSource('TJ p5, p6'), 'ชีทรุ่นพี่ หน้า 5, 6');
  assert.equal(humanSource('deck p9'), 'สไลด์ หน้า 9');
  assert.equal(humanSource('MID 86 audit p71'), 'บันทึกรุ่นพี่ หน้า 71');
  assert.equal(humanSource('audit p12'), 'บันทึกรุ่นพี่ หน้า 12');
  assert.equal(humanSource('TJ p5'), 'ชีทรุ่นพี่ หน้า 5');
});

test('one page named twice in a row is named once', () => {
  assert.equal(humanSource('Lecture 7 (2569) หน้า 16 และหน้า 16; คาบ 1 ต.ค.'), 'Lecture 7 (2569) หน้า 16; คาบ 1 ต.ค.');
  assert.equal(humanSource('หน้า 16 และหน้า 17'), 'หน้า 16 และหน้า 17');
  assert.equal(humanSource('หน้า 1 และหน้า 16'), 'หน้า 1 และหน้า 16');
  assert.equal(humanSource('หน้า 12 และหน้า 12-13'), 'หน้า 12 และหน้า 12-13');
});

test('a scanned page of a senior paper reads as a scan, not as a file path', () => {
  assert.equal(
    humanSource('images/7.jpg ข้อ 15 ลักษณะเชื้อ Mycoplasma'),
    'ภาพสแกนข้อสอบเก่า ข้อ 15 ลักษณะเชื้อ Mycoplasma',
  );
});

test('a past-paper pointer is already readable and is not touched', () => {
  assert.equal(humanSource('ข้อสอบเก่า 203013'), 'ข้อสอบเก่า 203013');
  assert.equal(humanSource('TJ p5, ข้อสอบเก่า 202275'), 'ชีทรุ่นพี่ หน้า 5, ข้อสอบเก่า 202275');
});

test('empty and rubbish input do not throw', () => {
  assert.equal(humanSource(''), '');
  assert.equal(humanSource(null), '');
  assert.equal(humanSource(undefined), '');
  assert.equal(humanSource('   '), '');
});

test('a compound citation splits into readable pieces', () => {
  assert.deepEqual(
    humanSourceParts('7XyI0SjnuBA [8:15-8:42]; deck oh-vet-role.pdf p4'),
    ['คาบ 1 (4 ส.ค.) นาที 8:15-8:42', 'สไลด์ หน้า 4'],
  );
});

// ============================================================
// The source chip under every question, rendered
// ============================================================
// QSourceChip.jsx and VideoView.jsx are JSX, so the test compiles the real
// files with esbuild and renders them with a stub React whose elements are
// plain { type, props } objects. Function components the chip draws (its
// Row) are called; everything else is read off the tree.

const COMPILED = {
  'vetmock-test:q-source-chip': 'src/components/QSourceChip.jsx',
  'vetmock-test:video-view': 'src/views/VideoView.jsx',
};
const STUB = 'vetmock-test:stub:';
const STUBS = {
  react: [
    'const h = () => globalThis.__vmxHooks;',
    'export const useState = (v) => h().useState(v);',
    'export const useEffect = (f, d) => h().useEffect(f, d);',
    'export const useMemo = (f) => f();',
    'export const useRef = (v) => h().useRef(v);',
    'export const useCallback = (f) => f;',
    // A lazy child renders nothing here: the test reads the chip, not it.
    'export const lazy = () => function Lazy() { return null; };',
    'export const Suspense = ({ children }) => children ?? null;',
  ].join('\n'),
  'react/jsx-runtime': [
    "export const Fragment = 'fragment';",
    'export const jsx = (type, props, key) => ({ type, props: props || {}, key });',
    'export const jsxs = jsx;',
  ].join('\n'),
  // VideoView's children that need a browser. The test reads the tree
  // VideoView and its player build, not the insides of these.
  '../components/BackBar.jsx': 'export default function BackBar() { return null; }',
  '../components/SummaryModal.jsx': 'export default function SummaryModal() { return null; }',
  '../components/VideoNotePanel.jsx': 'export default function VideoNotePanel() { return null; }',
  '../components/ClipStudy.jsx': 'export default function ClipStudy() { return null; }',
  // The once-a-day usage hint. Stubbed by name like the others: the test
  // compiles VideoView through Node's loader, which has no JSX transform,
  // so every .jsx child is replaced before it is ever resolved.
  '../components/FeatureTip.jsx': 'export default function FeatureTip() { return null; }',
  '../hooks/useEntryState.js': 'export const useEntryState = (key, v) => globalThis.__vmxHooks.useState(v);',
  '../hooks/useModalFocus.js': 'export const useModalFocus = () => ({ current: null });',
  // The chip's line icon. A named function, so the tree can say which glyph.
  './NavIcon.jsx': 'export default function NavIcon() { return null; } export function Way() { return null; }',
  '../components/NavIcon.jsx': 'export default function NavIcon() { return null; } export function Way() { return null; }',
  '../components/Caution.jsx': 'export default function Caution() { return null; }',
  '../components/CourseMark.jsx': 'export default function CourseMark() { return null; }',
  '../styles-charts.css': '',
  // Hangs a dialog on the body; here it stays in place.
  '../components/OverPage.jsx': 'export const OverPage = ({ children }) => children;',
  '../components/CloseButton.jsx': 'export default function CloseButton() { return null; }',
  // The source clips' boundary: draws its children.
  './OptionalFeature.jsx': 'export default function OptionalFeature({ children }) { return children; }',
};
const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const fileUrl = (rel) => pathToFileURL(repoRoot + rel).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (Object.hasOwn(COMPILED, specifier)) return { url: specifier, shortCircuit: true };
    if (Object.hasOwn(COMPILED, context.parentURL || '')) {
      if (Object.hasOwn(STUBS, specifier)) return { url: STUB + specifier, shortCircuit: true };
      return nextResolve(specifier, { ...context, parentURL: fileUrl(COMPILED[context.parentURL]) });
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (Object.hasOwn(COMPILED, url)) {
      const file = repoRoot + COMPILED[url];
      const { code } = transformSync(readFileSync(file, 'utf8'), { loader: 'jsx', jsx: 'automatic', format: 'esm', sourcefile: file });
      return { format: 'module', shortCircuit: true, source: code };
    }
    if (url.startsWith(STUB)) return { format: 'module', shortCircuit: true, source: STUBS[url.slice(STUB.length)] };
    return nextLoad(url, context);
  },
});

const { default: QSourceChip } = await import('vetmock-test:q-source-chip');
await loadQB();

/** A hook set for one render: state starts at its initial value, effects are kept to run by hand. */
function hooks({ open } = {}) {
  const effects = [];
  return {
    effects,
    useState: (v) => [v === false && open !== undefined ? open : (typeof v === 'function' ? v() : v), () => {}],
    useEffect: (fn, deps) => { effects.push({ fn, deps }); },
    useRef: (v) => ({ current: v }),
  };
}

/** Call every function component in a tree, so what remains is host elements and text. */
function expand(node) {
  if (node == null || typeof node === 'boolean') return null;
  if (Array.isArray(node)) return node.map(expand);
  if (typeof node !== 'object') return node;
  if (typeof node.type === 'function') return expand(node.type(node.props));
  return { ...node, props: { ...node.props, children: expand(node.props.children) } };
}
const textOf = (node) => {
  if (node == null) return '';
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node !== 'object') return String(node);
  return textOf(node.props.children);
};
const findAll = (node, pred, out = []) => {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) { for (const c of node) findAll(c, pred, out); return out; }
  if (pred(node)) out.push(node);
  findAll(node.props?.children, pred, out);
  return out;
};

// The full source shows once the key is on screen (5.189.2); before it the
// line names only the kind of source (source-line-no-spoiler.test.mjs).
// These tests read the full line and its panel, so they render it revealed.
function renderChip(q, { open = false, revealed = true } = {}) {
  globalThis.__vmxHooks = hooks({ open });
  const tree = expand(QSourceChip({ q, revealed }));
  return { tree, text: textOf(tree).replace(/\s+/g, ' ') };
}
const bankRow = (subject, id) => {
  const q = QB.find((x) => x.subject === subject && x.id === id);
  assert.ok(q, `${subject}#${id} is in the bank`);
  return q;
};

/** The label of every Row the open chip draws, read off the element itself:
 *  the flattened text runs a label into its value ("SourceGI_protozoa.pdf"),
 *  where a word-boundary check cannot see an English label. */
function rowLabels(q) {
  globalThis.__vmxHooks = hooks({ open: true });
  return findAll(QSourceChip({ q, revealed: true }), (n) => typeof n.type === 'function' && n.type.name === 'Row').map((n) => n.props.label);
}

// The stored origin keeps its "·" (exam-origins.js keys it that way); the
// student reads a comma. 445 questions printed the dot under the stem on
// 28 Oct 2026, from examOrigin and verified alike.
test('no question shows a middle dot in its source, closed or open, before or after the key', () => {
  const dotted = QB.filter((q) => [q.examOrigin, q.verified, q.source].some((v) => typeof v === 'string' && v.includes('·')));
  assert.ok(dotted.length > 0, 'the bank still stores dotted origins, so this test reads real rows');
  for (const q of dotted) {
    for (const [open, revealed] of [[false, false], [false, true], [true, true]]) {
      const { text } = renderChip(q, { open, revealed });
      assert.ok(!text.includes('·'), `${q.subject}#${q.id} (${open ? 'open' : 'closed'}${revealed ? '' : ', before the key'}): ${text.slice(0, 120)}`);
    }
  }
});

test('the source panel reads in Thai, with no internal ids or status words', () => {
  // A row with every citation field: source, verified, a flag and tags.
  // com5 568 is major since 11 Nov; as a minor flag its note is a panel row.
  const row568 = bankRow('com5', 568);
  const full = { ...row568, flag: { ...row568.flag, severity: 'minor' } };
  const { text } = renderChip(full, { open: true });
  const labels = rowLabels(full);
  for (const english of ['Source', 'Verified', 'Flag', 'Tags']) {
    assert.ok(!labels.includes(english), `"${english}" is still a row label`);
    assert.doesNotMatch(text, new RegExp(`\\b${english}\\b`), `"${english}" is still a row label`);
  }
  for (const thai of ['ที่มา', 'ตรวจกับ', 'หมายเหตุ']) assert.ok(labels.includes(thai), `no "${thai}" label`);
  // Tags that are working slugs (tritrichomonas, gold-standard) are not printed:
  // the panel names a topic only when a tag is one (tagTopicLabels, 11 Nov 2026).
  assert.ok(!labels.includes('แท็ก'), 'the tag slugs are back');
  assert.doesNotMatch(text, /gold-standard/);
  // Every label is Thai; "Wiki" inside a Thai label is the product's name.
  for (const label of labels) assert.match(label.replace(/Vet ?Wiki|Wiki/g, ''), /^[฀-๿\s]+$/, `label "${label}"`);
  // A major flag's note is read from the caution chip in the verdict panel, not
  // repeated here (docs/releases/pending/quiet-labels.md).
  const major = { ...full, flag: { ...full.flag, severity: 'major' } };
  assert.ok(!renderChip(major, { open: true }).text.includes(full.flag.note.slice(0, 20)));

  // An approved VetWiki citation shows its title, not "page#anchor".
  const cited = renderChip(bankRow('com5', 501), { open: true });
  assert.ok(cited.text.includes('Clinical Presentation & Risk Factors'));
  assert.doesNotMatch(cited.text, /com5-canine-viral-enteritis|#clinical-presentation|เปิดบทความ:/);

  // A displayable wiki reference with no approved citation behind it.
  const refOnly = renderChip({
    id: 999999999, subject: 'no-such-subject', source: 'deck p9',
    wikiRefs: [{ pageId: 'com5-rabies', anchorId: 'anchor-12', label: 'Rabies: clinical signs', status: 'approved', mappingStatus: 'verified' }],
  }, { open: true });
  assert.ok(refOnly.text.includes('Rabies: clinical signs'));
  assert.doesNotMatch(refOnly.text, /Target|Status|Mapping|com5-rabies|anchor-12|#|approved|verified/);
});

// ── the source line ─────────────────────────────────────────────────
// 46 food-industry rows store their source as "WRttiWQ7D9s [28:22]" with no
// examOrigin, so the chip's one visible line printed the bare YouTube id.
const RAW_MOMENT = /(?<![0-9A-Za-z_-])[0-9A-Za-z_-]{11}\s*,?\s*\[\d/;

test('the source line under a question names the lecture, not a YouTube id', () => {
  const q = bankRow('food-industry', 207001);
  assert.equal(q.source, 'WRttiWQ7D9s [28:22]', 'the stored pointer is unchanged');
  const closed = renderChip(q);
  assert.match(closed.text, /ที่มา: คาบ 3 \(2 ก\.ย\.\) นาที 28:22/);
  assert.doesNotMatch(closed.text, /WRttiWQ7D9s/);
  const opened = renderChip(q, { open: true });
  assert.doesNotMatch(opened.text, /WRttiWQ7D9s/, 'the expanded source row is read through humanSource too');
});

test('no row that cites a recording shows its raw id anywhere on the chip', () => {
  const rows = QB.filter((q) => RAW_MOMENT.test(String(q.source || '')));
  assert.ok(rows.length >= 53, `the bank still holds the rows this is about (${rows.length})`);
  const shown = [];
  for (const q of rows) {
    for (const open of [false, true]) {
      const { text } = renderChip(q, { open });
      if (RAW_MOMENT.test(text)) shown.push(`${q.subject}#${q.id}${open ? ' (open)' : ''}`);
    }
  }
  assert.deepEqual(shown, []);
});

// ============================================================
// A cited moment a student can open
// ============================================================
// 546 questions cite a lecture moment, "WRttiWQ7D9s [26:48]", and none of
// those citations could be opened: the student read "คาบ 3 นาที 26:48" and
// then had to find the clip and scrub to that minute by hand. The citation
// now carries the clip and the second, and the clip page plays from there.

test('a bracketed time is the second the recording is at', () => {
  assert.equal(citeSeconds('26:48'), 1608);
  assert.equal(citeSeconds('0:05'), 5);
  // A long recording's player counts minutes past the hour.
  assert.equal(citeSeconds('129:25'), 7765);
  assert.equal(citeSeconds('1:02:03'), 3723);
  assert.equal(citeSeconds(' 6:15 '), 375);
  for (const bad of ['', '6', '6:5', '6:75', '1:75:00', '1:02:75', 'p12', null, undefined]) {
    assert.equal(citeSeconds(bad), null, JSON.stringify(bad));
  }
});

test('each cited moment is a clip and a second, in order and once each', () => {
  assert.deepEqual(recordingMoments('MID 86 audit p12; WRttiWQ7D9s [26:48]'), [
    { videoId: 'WRttiWQ7D9s', seconds: 1608, stamp: '26:48', session: 'คาบ 3 (2 ก.ย.)', label: 'คาบ 3 (2 ก.ย.) นาที 26:48' },
  ]);
  // A range opens where it starts; a bracket may hold a list.
  assert.deepEqual(
    recordingMoments('VET86 7XyI0SjnuBA [5:24], [3:47-4:01]').map((m) => [m.seconds, m.stamp]),
    [[324, '5:24'], [227, '3:47-4:01']],
  );
  assert.deepEqual(
    recordingMoments('7XyI0SjnuBA [131:42-133:10, 121:47]').map((m) => m.seconds),
    [7902, 7307],
  );
  // The same second cited twice is one moment.
  assert.equal(recordingMoments('7XyI0SjnuBA [5:24] + 7XyI0SjnuBA [5:24-6:00]').length, 1);
});

test('text with no taught recording has no moment', () => {
  assert.deepEqual(recordingMoments('ZZZZZZZZZZZ [1:00]'), []);
  assert.deepEqual(recordingMoments('deck oh-vet-role.pdf p4, p7'), []);
  assert.deepEqual(recordingMoments('7XyI0SjnuBA'), []);
  assert.deepEqual(recordingMoments('xx7XyI0SjnuBA [1:00]'), [], 'an id is never read out of a longer token');
  assert.deepEqual(recordingMoments(null), []);
});

test('a moment is an address on the clip page, and the address reads back', () => {
  const href = momentHref({ videoId: 'WRttiWQ7D9s', seconds: 1608 });
  assert.equal(href, '/app/videos?v=WRttiWQ7D9s&at=1608');
  assert.deepEqual(momentFromSearch(href.slice(href.indexOf('?'))), { videoId: 'WRttiWQ7D9s', seconds: 1608 });
  assert.deepEqual(momentFromSearch('?subject=food-industry&v=-9iGaiDgagI'), { videoId: '-9iGaiDgagI', seconds: 0 });
  assert.deepEqual(momentFromSearch('?v=WRttiWQ7D9s&at=abc'), { videoId: 'WRttiWQ7D9s', seconds: 0 });
  for (const none of ['', '?subject=food-industry', '?v=short', '?v=<script>alert</script>', null]) {
    assert.equal(momentFromSearch(none), null, JSON.stringify(none));
  }
});

const momentLinks = (tree) => findAll(tree, (n) => n.type === 'a' && String(n.props.href || '').startsWith('/app/videos'));

test('a cited moment opens its clip at that second, in a tab of its own', () => {
  // #207000 cites [26:48] in source and [26:48-28:22] in verified: one moment.
  const { tree } = renderChip(bankRow('food-industry', 207000), { open: true });
  assert.deepEqual(momentLinks(tree).map((a) => a.props.href), ['/app/videos?v=WRttiWQ7D9s&at=1608']);
  // #207001 cites [26:48-28:22] and [28:22]: two moments of one clip.
  const two = renderChip(bankRow('food-industry', 207001), { open: true });
  const links = momentLinks(two.tree);
  assert.deepEqual(links.map((a) => a.props.href), ['/app/videos?v=WRttiWQ7D9s&at=1608', '/app/videos?v=WRttiWQ7D9s&at=1702']);
  for (const a of links) {
    // The question the student is on stays open behind it.
    assert.equal(a.props.target, '_blank');
    assert.match(a.props.rel, /noopener/);
    assert.match(a.props['aria-label'], /คาบ 3 \(2 ก\.ย\.\) นาที/);
  }
  // Closed, the chip is one line and links nowhere.
  assert.equal(findAll(renderChip(bankRow('food-industry', 207000)).tree, (n) => n.type === 'a').length, 0);
});

test('a question that cites no moment gets no clip link', () => {
  for (const q of [bankRow('com5', 568), bankRow('com5', 501)]) {
    const { tree } = renderChip(q, { open: true });
    assert.equal(findAll(tree, (n) => String(n.props?.href || '').startsWith('/app/videos')).length, 0, `${q.subject}#${q.id}`);
  }
});

// ── a summarised clip that is not a timetabled session (OV-reading-17) ──
// 208044 and 208058 were checked against COM V's heartworm and protozoa
// clips. Neither is a session in lecturer-sets.js, so the ตรวจกับ row printed
// "ZblHFqIn5wA [14:59]" and "v6uVIpRJxZU [24:05] [24:18]" and offered no
// minute to open, although both clips have summaries in the app. A small
// generated map (subject name and date per summarised clip) names them now;
// the 270 KB clip index itself never loads with the chip.

const { CLIPS_BY_SUBJECT } = await import('../../src/data/clip-labels.generated.js');
const { clipDate, clipDateLabel, generateClipLabels, OUT: CLIP_LABELS_FILE } = await import('../../scripts/regen-clip-labels.mjs');
const { sameGenerated } = await import('../../scripts/lib/same-generated.mjs');
const KNOWN_CLIPS = new Set(Object.values(CLIPS_BY_SUBJECT).flatMap((clips) => Object.keys(clips)));

test('a summarised clip that is not a session is named by its course and date', () => {
  assert.equal(sessionLabel('ZblHFqIn5wA'), 'คลิป COM V (11 ก.พ. 2568)');
  assert.equal(sessionLabel('v6uVIpRJxZU'), 'คลิป COM V (1 เม.ย. 2568)');
  // A clip whose summary carries no date is still named by its course.
  assert.equal(sessionLabel('0zkTYJYCUWA'), 'คลิป Vet Surg Lab II');
  // A timetabled session keeps its session name.
  assert.match(sessionLabel('gwgmq6oGOWc'), /^คาบ \d/);
  assert.equal(sessionLabel('7XyI0SjnuBA'), 'คาบ 1 (4 ส.ค.)');
  assert.equal(humanSource('v6uVIpRJxZU [24:05] [24:18]'), 'คลิป COM V (1 เม.ย. 2568) นาที 24:05, 24:18');
  assert.equal(humanSource('ZblHFqIn5wA'), 'คลิป COM V (11 ก.พ. 2568)');
  assert.deepEqual(recordingMoments('ZblHFqIn5wA [14:59]-[15:36]'), [
    { videoId: 'ZblHFqIn5wA', seconds: 899, stamp: '14:59', session: 'คลิป COM V (11 ก.พ. 2568)', label: 'คลิป COM V (11 ก.พ. 2568) นาที 14:59' },
  ]);
});

test('208044 and 208058 show readable clip names and clickable minutes', () => {
  const heartworm = renderChip(bankRow('zoonoses', 208044), { open: true });
  assert.doesNotMatch(heartworm.text, /ZblHFqIn5wA|gwgmq6oGOWc/);
  assert.match(heartworm.text, /คลิป COM V \(11 ก\.พ\. 2568\) นาที 14:59/);
  assert.ok(momentLinks(heartworm.tree).some((a) => a.props.href === '/app/videos?v=ZblHFqIn5wA&at=899'),
    'the heartworm clip minute must open');

  const protozoa = renderChip(bankRow('zoonoses', 208058), { open: true });
  assert.doesNotMatch(protozoa.text, /v6uVIpRJxZU|gwgmq6oGOWc/);
  assert.match(protozoa.text, /คลิป COM V \(1 เม\.ย\. 2568\) นาที 24:05, 24:18/);
  const hrefs = momentLinks(protozoa.tree).map((a) => a.props.href);
  for (const at of [1445, 1458]) assert.ok(hrefs.includes(`/app/videos?v=v6uVIpRJxZU&at=${at}`), `v6uVIpRJxZU at ${at}`);
});

test('no question shows the raw id of a clip the app has a summary for', () => {
  const ID_RUN = /(?<![0-9A-Za-z_-])([0-9A-Za-z_-]{11})(?![0-9A-Za-z_-])/g;
  const cites = (q) => [q.source, q.verified].some((f) => [...String(f || '').matchAll(ID_RUN)].some((m) => KNOWN_CLIPS.has(m[1])));
  const rows = QB.filter(cites);
  assert.ok(rows.length >= 2, `rows citing a summarised clip (${rows.length})`);
  const shown = [];
  for (const q of rows) {
    const { text } = renderChip(q, { open: true });
    const raw = [...text.matchAll(ID_RUN)].map((m) => m[1]).filter((id) => KNOWN_CLIPS.has(id));
    if (raw.length) shown.push(`${q.subject}#${q.id}: ${raw.join(', ')}`);
  }
  assert.deepEqual(shown, []);
});

test('a clip summary date is read the ways the index writes it, and never guessed', () => {
  assert.equal(clipDate('2025-10-14'), '14 ต.ค.');
  assert.equal(clipDate('2025-5-6'), '6 พ.ค.');
  assert.equal(clipDate('11 Feb 68'), '11 ก.พ.');
  assert.equal(clipDate('1 Apr 69'), '1 เม.ย.');
  assert.equal(clipDate('7 Oct 2024 (DekDokVet85, อ.วชิรา)'), '7 ต.ค.');
  assert.equal(clipDate('27 มิ.ย. 69'), '27 มิ.ย.');
  for (const none of ['มิถุนายน 69', 'surg1 lab', '31 Foo 68', '2025-13-01', '', null, undefined]) {
    assert.equal(clipDate(none), '', JSON.stringify(none));
  }
});

test('a clip from an earlier academic year says its year, and this year\'s does not', () => {
  // 2569's academic year opens in June 2026: last November and this April are earlier.
  assert.equal(clipDateLabel('2025-11-07', 2569), '7 พ.ย. 2568');
  assert.equal(clipDateLabel('1 Apr 69', 2569), '1 เม.ย. 2569');
  assert.equal(clipDateLabel('11 Feb 68', 2569), '11 ก.พ. 2568');
  assert.equal(clipDateLabel('7 Oct 2024 (DekDokVet85, อ.วชิรา)', 2569), '7 ต.ค. 2567');
  assert.equal(clipDateLabel('2026-10-09', 2569), '9 ต.ค.');
  assert.equal(clipDateLabel('27 มิ.ย. 69', 2569), '27 มิ.ย.');
  // No year in the date, or no academic year to compare: the day alone.
  assert.equal(clipDateLabel('surg1 lab', 2569), '');
  assert.equal(clipDateLabel('2025-11-07', 0), '7 พ.ย.');
});

test('the clip label map is current with the clip summaries, and stays small', async () => {
  const current = readFileSync(CLIP_LABELS_FILE, 'utf8');
  assert.ok(sameGenerated(current, await generateClipLabels()),
    'src/data/clip-labels.generated.js is stale; run node scripts/regen-clip-labels.mjs');
  assert.doesNotMatch(current, /^\s*import\b/m, 'the map is data only');
  assert.ok(Buffer.byteLength(current) < 40_000, `the map grew to ${Buffer.byteLength(current)} bytes`);
  const label = readFileSync(new URL('../../src/lib/source-label.js', import.meta.url), 'utf8');
  assert.doesNotMatch(label, /(?:from|import\()\s*['"][^'"]*video-summaries-meta/, 'the source chip must not load the whole clip index');
  assert.match(label, /from '\.\.\/data\/clip-labels\.generated\.js'/);
});

// ── the clip page ───────────────────────────────────────────────────

// VideoView reads the address and the browser's storage when it renders.
const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
globalThis.window = {
  location: { search: '', href: 'https://vetmock.com/app/videos', pathname: '/app/videos' },
  history: { state: null, replaceState() {}, pushState() {} },
  localStorage: memoryStorage(),
  addEventListener() {},
  removeEventListener() {},
};
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };

const { default: VideoView } = await import('vetmock-test:video-view');

function renderVideoView(search) {
  window.location.search = search;
  window.location.href = `https://vetmock.com/app/videos${search}`;
  globalThis.__vmxHooks = hooks();
  return VideoView({ goHome() {} });
}
const playerIn = (tree) => findAll(tree, (n) => n.type?.name === 'PlayerModal')[0] || null;

/** Mount the player a PlayerModal element describes and return what YT.Player was given. */
async function mountPlayer(modal) {
  const h = hooks();
  globalThis.__vmxHooks = h;
  const tree = modal.type(modal.props);
  const box = findAll(tree, (n) => n.type === 'div' && String(n.key || '').startsWith('yt-'))[0];
  assert.ok(box, 'the player box is drawn');
  box.props.ref.current = {};
  const made = [];
  window.YT = { Player: function Player(node, opts) { made.push(opts); this.destroy = () => {}; } };
  try {
    // [currentVideoId, playlistId, ownStatus]: a guest's clip plays on YouTube.
    const effect = h.effects.find((e) => e.deps?.length === 3 && typeof e.deps[0] === 'string' && e.deps[0].length === 11 && e.deps[2] === 'none');
    assert.ok(effect, 'the player effect is registered for this clip');
    effect.fn();
    await new Promise((r) => setTimeout(r, 0));
  } finally {
    delete window.YT;
  }
  assert.equal(made.length, 1);
  return { opts: made[0], tree };
}

test('the clip page opens a cited moment at once and plays from that second', async () => {
  const modal = playerIn(renderVideoView('?v=WRttiWQ7D9s&at=1608'));
  assert.ok(modal, 'the player opens without a tap');
  const { opts, tree } = await mountPlayer(modal);
  assert.equal(opts.videoId, 'WRttiWQ7D9s');
  assert.equal(opts.playerVars.start, 1608);
  assert.equal(opts.playerVars.autoplay, 1);
  // The way out to YouTube, for when the in-app player cannot start, lands on
  // the same second.
  const out = findAll(tree, (n) => n.type === 'a' && String(n.props.href || '').startsWith('https://www.youtube.com/watch'))[0];
  assert.equal(out.props.href, 'https://www.youtube.com/watch?v=WRttiWQ7D9s&t=1608s');
});

const searchOf = (href) => href.slice(href.indexOf('?'));

test('a cited moment\'s address is not read as a challenge link', async () => {
  // App reads a shared quiz's sender from the address it boots on, and a
  // "t" there is the sender's time. A moment link carrying its second as "t"
  // made the tab it opened believe a friend had sent a challenge, and its
  // exam and results screens then showed "เพื่อน ท้าคุณ" to nobody's sending.
  const { readSenderInfoFromLocation } = await import('../../src/lib/share-link.js');
  const saved = window.location.search;
  try {
    for (const seconds of [5, 1608, 7765]) {
      window.location.search = searchOf(momentHref({ videoId: 'WRttiWQ7D9s', seconds }));
      assert.equal(readSenderInfoFromLocation(), null, window.location.search);
    }
  } finally {
    window.location.search = saved;
  }
});

test('an address naming a clip the app does not have opens nothing', () => {
  // Any eleven characters fit the id's shape; only a clip of the app's own
  // opens, so a crafted link cannot play a stranger's video as a lecture.
  assert.equal(playerIn(renderVideoView(searchOf(momentHref({ videoId: 'ZZZZZZZZZZZ', seconds: 60 })))), null);
  assert.ok(playerIn(renderVideoView(searchOf(momentHref({ videoId: 'WRttiWQ7D9s', seconds: 60 })))));
});

test('closing a cited clip takes the moment out of the address, and nothing else', () => {
  const writes = [];
  const replaceState = window.history.replaceState;
  window.history.replaceState = (state, _title, url) => writes.push(String(url));
  try {
    playerIn(renderVideoView('?subject=food-industry&v=WRttiWQ7D9s&at=1608')).props.onClose();
    assert.deepEqual(writes, ['https://vetmock.com/app/videos?subject=food-industry']);
    // A clip opened from a card leaves the address alone, as before.
    writes.length = 0;
    const modal = playerIn(renderVideoView('?v=WRttiWQ7D9s&at=1608'));
    window.location.href = 'https://vetmock.com/app/videos?subject=food-industry';
    modal.props.onClose();
    assert.deepEqual(writes, []);
  } finally {
    window.history.replaceState = replaceState;
  }
});

test('the clip page without a moment behaves as it always did', async () => {
  assert.equal(playerIn(renderVideoView('')), null, 'nothing opens by itself');
  assert.equal(playerIn(renderVideoView('?subject=food-industry')), null);
  // A clip opened from a card plays from its start.
  const modal = playerIn(renderVideoView('?v=WRttiWQ7D9s&at=1608'));
  const card = { ...modal, props: { ...modal.props, video: { url: 'https://www.youtube.com/watch?v=WRttiWQ7D9s', topic: 'x', subject: 'food-industry' } } };
  const { opts, tree } = await mountPlayer(card);
  assert.equal('start' in opts.playerVars, false);
  const out = findAll(tree, (n) => n.type === 'a' && String(n.props.href || '').startsWith('https://www.youtube.com/watch'))[0];
  assert.equal(out.props.href, 'https://www.youtube.com/watch?v=WRttiWQ7D9s');
});

// ============================================================
// The documents a page citation points into
// ============================================================
// "EQUINE MED MID 86.pdf หน้า 21" is one page in the 44-page edition and the
// next page in the 45-page revision, which repeats p10 at p20. The citation
// now carries { doc, edition, page } beside the raw text, and
// lint-source-docs checks it against src/data/source-docs.js.

const { SOURCE_DOCS } = await import('../../src/data/source-docs.js');
const { SUBJECTS } = await import('../../src/data/curriculum.js');
const { checkSourceDocs, pageNumbers, FREE_TEXT_BUDGET } = await import('../../scripts/lint-source-docs.mjs');
const SUBJECT_IDS = new Set(SUBJECTS.map((s) => s.id));

const TEST_DOCS = [
  { slug: 'one-ed', subject: 'equine-medicine', title: 'One Ed', match: /\bOne Ed\b/, editions: [{ id: '10p', pages: 10 }] },
  { slug: 'two-ed', subject: 'equine-medicine', title: 'Two Ed', match: /\bTwo Ed\b/i, editions: [{ id: '44p', pages: 44 }, { id: '45p', pages: 45 }] },
];
const lintRows = (questions, docs = TEST_DOCS) => checkSourceDocs({ questions, docs, subjects: SUBJECT_IDS });
const row = (extra) => ({ id: 1, subject: 'equine-medicine', source: 'One Ed p4', ...extra });

test('page numbers are read the ways the bank writes them', () => {
  assert.deepEqual(pageNumbers('Aqua Med Mid 86 p.43, หน้า 21 และ น.3; pp. 4 p12'), [43, 21, 3, 4, 12]);
  assert.deepEqual(pageNumbers('EQUINE MED MID 86.pdf หน้า 18, 19 และ 25 + jOm4PZtiC8o [67:44]'), [18, 19, 25]);
  assert.deepEqual(pageNumbers('HHM p.8-9 Brucellosis; MID86 🏅 p12-p17'), [8, 9, 12, 13, 14, 15, 16, 17]);
  assert.deepEqual(pageNumbers('p.43 ข้อ 2, 3'), [43], 'an item number is not a page');
  assert.deepEqual(pageNumbers('step 2 top 10 Group 3'), [], 'the p ending a word is not a page');
});

test('a structured cite must name a listed document, edition and page', () => {
  assert.deepEqual(lintRows([row({ sourcePages: [{ doc: 'one-ed', edition: '10p', page: 4 }] })]).errors, []);
  const errs = (sourcePages, extra) => lintRows([row({ sourcePages, ...extra })]).errors.join('\n');
  assert.match(errs([{ doc: 'nope', edition: '10p', page: 4 }]), /unknown document slug "nope"/);
  assert.match(errs([{ doc: 'one-ed', edition: '20p', page: 4 }]), /one-ed has no edition "20p"/);
  assert.match(errs([{ doc: 'one-ed', edition: '10p', page: 11 }], { source: 'One Ed p11' }), /page 11 is past the end of one-ed 10p \(10 pages\)/);
  assert.match(errs([{ doc: 'one-ed', edition: '10p', page: 0 }]), /page 0 is past the end/);
  assert.match(errs([{ doc: 'one-ed', edition: '10p', page: 4 }], { subject: 'aquatic-clinic' }), /one-ed belongs to equine-medicine/);
  assert.match(errs([{ doc: 'one-ed', edition: '10p', page: 5 }]), /the raw citation has no page 5/);
  assert.match(errs([{ doc: 'one-ed', edition: '10p', page: 4 }], { source: 'Other Doc p4' }), /does not name One Ed/);
  assert.match(errs([{ doc: 'one-ed', page: 4 }]), /must be \{ doc, edition, page \}/);
  assert.match(errs([]), /non-empty array/);
});

test('a document with two editions cannot be cited at a page without one', () => {
  assert.match(lintRows([row({ source: 'TWO ED หน้า 21' })]).errors.join('\n'), /cites Two Ed at a page without saying which edition \(44p, 45p\)/);
  assert.deepEqual(lintRows([row({ source: 'TWO ED หน้า 21', sourcePages: [{ doc: 'two-ed', edition: '45p', page: 21 }] })]).errors, []);
  // Named without a page, there is nothing to pin down.
  assert.deepEqual(lintRows([row({ source: 'Two Ed (compiled by seniors)' })]).errors, []);
});

test('page citations held only as text are counted, and a structured one is not', () => {
  const { freeText } = lintRows([
    row({ source: 'One Ed p4', verified: 'Some Book p. 12, p. 13 + One Ed p4' }),
    row({ id: 2, source: 'One Ed p4', sourcePages: [{ doc: 'one-ed', edition: '10p', page: 4 }] }),
  ]);
  // Row 1: One Ed p4 (twice) and Some Book p12, p13. Row 2: none.
  assert.equal(freeText, 4);
});

test('the registry itself is checked', () => {
  const bad = [
    { slug: 'Bad Slug', subject: 'no-such-subject', title: '', match: /x/g, editions: [{ id: '1p', pages: 0 }, { id: '1p', pages: 1 }] },
    { slug: 'one-ed', subject: 'equine-medicine', title: 'x', match: /x/, editions: [] },
    { slug: 'one-ed', subject: 'equine-medicine', title: 'x', match: /x/, editions: [{ id: '1p', pages: 1 }] },
  ];
  const errs = lintRows([], bad).errors.join('\n');
  for (const want of [/slug must be lowercase/, /unknown subject "no-such-subject"/, /no title/, /must not be global/, /edition 1p has no page count/, /edition 1p is listed twice/, /no editions/, /slug is listed twice/]) {
    assert.match(errs, want);
  }
});

test('the bank passes: every structured cite is a real page of a real edition', () => {
  const { errors, freeText } = checkSourceDocs({ questions: QB, docs: SOURCE_DOCS, subjects: SUBJECT_IDS });
  assert.deepEqual(errors.slice(0, 10), []);
  assert.ok(freeText <= FREE_TEXT_BUDGET, `${freeText} text-only page citations, budget ${FREE_TEXT_BUDGET}`);
});

test('every Equine Med Mid 86 citation at p20 or later names its edition', () => {
  // The 44-page and 45-page editions part ways at p20. The dentistry pages
  // were read from the 45-page revision, everything else from the 44-page one.
  const late = QB.filter((q) => q.subject === 'equine-medicine'
    && [q.source, q.verified].some((t) => /EQUINE MED MID 86/.test(String(t || '')) && pageNumbers(t).some((p) => p >= 20)));
  assert.ok(late.length >= 46, `the rows this is about are still in the bank (${late.length})`);
  const missing = late.filter((q) => !(q.sourcePages || []).some((c) => c.doc === 'equine-med-mid86' && c.page >= 20 && ['44p', '45p'].includes(c.edition)));
  assert.deepEqual(missing.map((q) => q.id), []);
  const edition = (id) => [...new Set(QB.find((q) => q.subject === 'equine-medicine' && q.id === id).sourcePages.map((c) => c.edition))];
  assert.deepEqual(edition(207538), ['45p'], 'the dentistry recall page, read from the revision');
  assert.deepEqual(edition(207549), ['44p'], 'the colic page, read from the 44-page copy');
  // 207580 also cites Eq Respi (80p) since the 2569 deck check added its pages 68 and 72; the Mid 86 page is still the 44-page copy's.
  assert.deepEqual(edition(207580), ['44p', '80p'], 'p44 of the 44-page copy is p45 of the revision, plus the Eq Respi deck pages');
});

test('the food-industry questions written from the 25-page re-upload cite its pages', () => {
  // FOOD INDUSTRY MID 86 went from 22 to 25 pages at 20:52 on 21 ก.ย., its
  // pages reordered and p4-p6 new, and both are written "MID 86 audit". The
  // questions ingested that night from the new file cite its p4 (a page the
  // 22-page copy does not have) and its p7 (the 22-page copy's p21). Everything
  // ingested earlier that day, and #207482, cites the 22-page copy.
  const edition = (id) => [...new Set(bankRow('food-industry', id).sourcePages.map((c) => c.edition))];
  for (const id of [207475, 207476, 207477, 207479]) assert.deepEqual(edition(id), ['25p'], `#${id}`);
  for (const id of [207000, 207002, 207030, 207043, 207482]) assert.deepEqual(edition(id), ['22p'], `#${id}`);
});

// ── UI-07: the source toggle is a real control ──────────────────────
// It was an `all: unset` button 20px tall (290x20 at 390px, 728x20 at
// 1280px), under the 44px floor, led by a 📚 emoji, with "▾ ดูเต็ม" at
// opacity 0.7: 3.48:1 in light and 3.91:1 in dark at 11px.
test('UI-07: the source toggle is a class-styled button with a line icon and full-opacity text', () => {
  const q = bankRow('food-industry', 207001);
  globalThis.__vmxHooks = hooks();
  // The row exists only once the key is on screen (11 Nov 2026).
  assert.equal(QSourceChip({ q }), null);
  const raw = QSourceChip({ q, revealed: true });
  const button = findAll(raw, (n) => n.type === 'button')[0];
  assert.equal(button.props.className, 'vmx-qsource-toggle');
  assert.equal(button.props.style, undefined, 'an inline all:unset resets the class it depends on');
  const icons = findAll(raw, (n) => typeof n.type === 'function' && n.type.name === 'NavIcon');
  assert.deepEqual(icons.map((n) => n.props.name), ['book']);
  const { tree, text } = renderChip(q);
  assert.doesNotMatch(text, /📚/);
  const faded = findAll(tree, (n) => n.props?.style && 'opacity' in n.props.style);
  assert.deepEqual(faded.map((n) => textOf(n)), [], 'text on the chip is dimmed by opacity');
  // The closed chip still reads the same line the VCA spec selects on.
  assert.match(textOf(button), /ที่มา: /);
});

test('the open panel says ตรวจกับ once and names each page once', () => {
  const q = bankRow('equine-repro', 220001);
  assert.match(q.verified, /^ตรวจกับ .*หน้า 16 และหน้า 16/, 'the bank line opens with the label and names page 16 twice');
  const { text } = renderChip(q, { open: true });
  assert.doesNotMatch(text, /ตรวจกับ[\s✓]*ตรวจกับ/);
  assert.doesNotMatch(text, /หน้า 16 และหน้า 16/);
  assert.match(text, /ตรวจกับ[\s✓]*Lecture 7 Endometritis in mare \(2569\) หน้า 16;/);
});
