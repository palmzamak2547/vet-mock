// Modules moved out of the first load stay out. perf-budgets.json `lazyOnly` names them; perf:budget
// checks each against the build manifest (scripts/lib/perf-logic.mjs lazyOnlyProblems), and this file
// checks the same list, plus the helpers only they import, against the source import graph, so a
// static import that would pull one back fails before anything is built.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { lazyOnlyProblems } from '../../scripts/lib/perf-logic.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const budgets = JSON.parse(readFileSync(join(ROOT, 'perf-budgets.json'), 'utf8'));
const LAZY = budgets.lazyOnly.modules;
// Helpers imported only by a lazyOnly module: they leave with it and must not come back on their own.
const HELPERS = { 'src/lib/move-base.js': 'src/lib/origin-move.js' };
// Used by lazy screens, so not single-owner, but off the first load too.
const ALSO_OFF = ['src/lib/haptics.js', 'src/lib/daily-q.js'];

let inputs;
before(async () => {
  const result = await build({
    entryPoints: [join(ROOT, 'src/main.jsx')],
    absWorkingDir: ROOT,
    bundle: true, write: false, metafile: true, splitting: true, format: 'esm',
    outdir: join(ROOT, '.first-load-lazy-probe'),
    packages: 'external', platform: 'browser', jsx: 'automatic', logLevel: 'silent',
    loader: {
      '.js': 'jsx', '.jsx': 'jsx', '.json': 'json',
      '.png': 'empty', '.jpg': 'empty', '.jpeg': 'empty', '.svg': 'empty', '.webp': 'empty',
      '.woff2': 'empty', '.woff': 'empty', '.wasm': 'empty', '.glb': 'empty',
    },
    plugins: [{
      name: 'vite-only-specifiers',
      setup(b) {
        b.onResolve({ filter: /\?/ }, (a) => ({ path: a.path, external: true }));
        b.onResolve({ filter: /^\// }, (a) => (a.importer.endsWith('.css') ? { path: a.path, external: true } : undefined));
      },
    }],
  });
  inputs = result.metafile.inputs;
});

function staticReach(from) {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length) {
    for (const edge of inputs[queue.shift()]?.imports || []) {
      if (edge.external || edge.kind !== 'import-statement') continue;
      if (!seen.has(edge.path)) { seen.add(edge.path); queue.push(edge.path); }
    }
  }
  return seen;
}

test('every lazyOnly module and its helpers are outside the static imports of src/main.jsx', () => {
  const boot = staticReach('src/main.jsx');
  assert.ok(boot.has('src/App.jsx'), 'the walk sees the app');
  for (const file of [...LAZY, ...Object.keys(HELPERS), ...ALSO_OFF]) {
    assert.ok(inputs[file], `${file} is still in the graph (loaded with import())`);
    assert.ok(!boot.has(file), `${file} is statically reachable from src/main.jsx again: load it with import() behind its gate`);
  }
});

test('the UI sound engine and synthesizer stay outside the first-load import graph', () => {
  const boot = staticReach('src/main.jsx');
  const engine = 'src/lib/ui-sound.js';
  for (const file of [engine, 'src/lib/ui-sound-synth.js']) {
    assert.ok(inputs[file], `${file} is still in the app`);
    assert.ok(!boot.has(file), `${file} is statically reachable from src/main.jsx`);
  }
  assert.ok([...boot].some((file) => inputs[file].imports.some(
    (edge) => edge.path === engine && edge.kind === 'dynamic-import',
  )), 'the boot graph can warm the sound engine with import()');
});

test('the boot graph does not load the daily question bank for date helpers', () => {
  const boot = staticReach('src/main.jsx');
  const daily = 'src/lib/daily-q.js';
  assert.deepEqual([...boot].filter((file) => inputs[file]?.imports.some(
    (edge) => edge.path === daily && edge.kind === 'dynamic-import',
  )), [], 'a boot-time task can read the date from study-day.js');
});

test('a lazyOnly helper is imported only by the module it leaves with', () => {
  for (const [helper, owner] of Object.entries(HELPERS)) {
    const importers = Object.entries(inputs).filter(([, v]) => v.imports.some((e) => e.path === helper)).map(([k]) => k);
    assert.deepEqual(importers, [owner], `${helper} gained an importer`);
  }
});

test('the theme panel holds the motion settings\' closed row while they load, word for word', () => {
  const picker = readFileSync(join(ROOT, 'src/components/ThemePanel.jsx'), 'utf8');
  const settings = readFileSync(join(ROOT, 'src/components/MotionSettings.jsx'), 'utf8');
  const shown = settings.match(/<details className="([^"]+)">\s*<summary>([^<]+)(<span className="vmx-turn" aria-hidden="true" \/>)<\/summary>/);
  assert.ok(shown, 'MotionSettings opens from a <details> row');
  assert.match(picker, new RegExp(`const MOTION_SETTINGS_SUMMARY = '${shown[2]}';`));
  assert.match(picker, new RegExp(`<details className="${shown[1]}"[\\s\\S]*?<summary[\\s\\S]*?>\\{MOTION_SETTINGS_SUMMARY\\}${shown[3]}</summary>\\s*</details>`));
  assert.match(settings, /export default function MotionSettings\(\)/, 'the component keeps its default export and no props');
});

// Where each lazyOnly module may be asked for with import(), and the condition each import sits behind.
// An import() anywhere else on the boot path (an App.jsx effect that warms the settings, say) would
// fetch it on every visit while every static check above still passed.
const ASKED_FROM = {
  'src/lib/origin-move.js': { from: 'src/main.jsx', behind: /^\s*(?:\}\s*else\s+)?if \(move === '(now|later)'\)/ },
  'src/lib/native-app.js': { from: 'src/main.jsx', behind: /^\s*if \(IS_APP\)/ },
  'src/components/ThemePanel.jsx': { from: 'src/components/ThemePicker.jsx', behind: /^const ThemePanel = lazyWithRetry\(\(\) => import/ },
};

test('a lazyOnly module is asked for only from its gate, and the gate only behind its condition', () => {
  const boot = staticReach('src/main.jsx');
  for (const [target, { from, behind }] of Object.entries(ASKED_FROM)) {
    const askers = [...boot].filter((file) => (inputs[file]?.imports || []).some((e) => e.path === target && e.kind === 'dynamic-import'));
    assert.deepEqual(askers, [from], `${target} is imported from ${askers.join(', ')}`);
    // Each import() line in the gate, with the line it depends on: itself, or the if above it.
    const lines = readFileSync(join(ROOT, from), 'utf8').replace(/\r\n/g, '\n').split('\n');
    const name = target.split('/').pop();
    const at = lines.map((l, i) => (l.includes(`import('./`) && l.includes(name) ? i : -1)).filter((i) => i >= 0);
    assert.ok(at.length, `${from} imports ${name}`);
    for (const i of at) {
      const guarded = behind.test(lines[i]) || (i > 0 && behind.test(lines[i - 1])) || (i > 1 && behind.test(lines[i - 2]));
      assert.ok(guarded, `${from}:${i + 1} imports ${name} outside its condition: ${lines[i].trim()}`);
    }
  }
  // The panel's inside is asked for on the button's own events or as it opens, never at start-up; the motion
  // settings are asked for by the panel's inside alone.
  const picker = readFileSync(join(ROOT, 'src/components/ThemePicker.jsx'), 'utf8');
  const calls = [...picker.matchAll(/.*\bThemePanel\b.*/g)].map((m) => m[0].trim()).filter((l) => !l.startsWith('//'));
  for (const line of calls) {
    assert.match(line, /^(const ThemePanel = lazyWithRetry\(|on(PointerEnter|Focus)=\{ThemePanel\.prefetch\}|<ThemePanel )/, `ThemePicker asks for the panel at: ${line}`);
  }
  assert.doesNotMatch(picker, /MotionSettings/);
});

test('lazyOnlyProblems: a dynamic chunk outside the route passes, a static or merged one fails', () => {
  const manifest = {
    'index.html': { file: 'assets/main.js', isEntry: true, imports: ['_shared.js'], dynamicImports: ['src/lazy.js', 'src/also-static.js'] },
    '_shared.js': { file: 'assets/shared.js', imports: ['src/also-static.js'] },
    'src/lazy.js': { file: 'assets/lazy.js', src: 'src/lazy.js', isDynamicEntry: true },
    'src/also-static.js': { file: 'assets/also-static.js', src: 'src/also-static.js', isDynamicEntry: true },
    'src/plain.js': { file: 'assets/plain.js', src: 'src/plain.js' },
  };
  assert.deepEqual(lazyOnlyProblems(manifest, ['index.html'], ['src/lazy.js']), []);
  assert.match(lazyOnlyProblems(manifest, ['index.html'], ['src/also-static.js'])[0], /statically reachable/);
  assert.match(lazyOnlyProblems(manifest, ['index.html'], ['src/gone.js'])[0], /no chunk of its own/);
  assert.match(lazyOnlyProblems(manifest, ['index.html'], ['src/plain.js'])[0], /not loaded with import/);
});
