#!/usr/bin/env node
// ============================================================
// lint-class-owners.mjs: a class is drawn in one stylesheet
// ============================================================
// Usage: node scripts/lint-class-owners.mjs
//
// Most stylesheets come with the page that needs them and stay for the rest of the visit. Two files that both
// draw `.x` therefore give it one look on the first page and another after a page elsewhere was open: the
// set-up page once took the name of the film desk's facts (5.412.0). This lists every class that stands alone
// as a selector in more than one stylesheet of vetmock.com. A layer that dresses what other files drew is no owner,
// and neither is a rule for paper. (The sister sites load their styles whole, in one order.)
// ============================================================
import fs from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');

/** These dress what others drew, and come with the first page: their order never changes. */
export const LAYERS = ['src/styles-glass.css', 'src/styles-glass-light.css', 'src/styles-glass-shell.css', 'src/styles-motion-kit.css', 'src/styles-motion-play.css'];

/** Two owners from before this rule. The list only gets shorter: rename one, then take its line out. */
export const KNOWN = [
  '.vmx-desk-count  src/styles-film-desk.css, src/styles.css',
  '.vmx-fac-card-name-th  src/styles-faculty.css, src/styles.css',
  '.vmx-lesson-card  src/styles-bench.css, src/styles.css',
  '.vmx-lib-card  src/styles-external-doc.css, src/styles-library.css',
  '.vmx-main  src/styles-pdf-ink.css, src/styles.css',
  '.vmx-mochi-select  src/styles-mochi.css, src/styles.css',
  '.vmx-rest-doors  src/styles-buddy.css, src/styles-mochi.css',
  '.vmx-ring  src/styles-drills.css, src/styles.css',
  '.vmx-sched-fold-title  src/styles-schedule.css, src/styles.css',
  '.vmx-sr-only  src/styles-gate.css, src/styles.css',
  '.vmx-topic-card  src/styles-topic.css, src/styles.css',
];

/** The stylesheet without what it says for paper: from `@media print` to the brace that closes it. */
const onScreen = (css) => css.replace(/@media\s+print\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');

/** The classes a stylesheet draws by a selector of that class alone, at any screen size. */
export function classesOf(css) {
  const found = new Set();
  for (const [, selectors] of onScreen(css.replace(/\/\*[\s\S]*?\*\//g, '')).matchAll(/(?:^|[{};])\s*([^{};@]+)\{/g))
    for (const one of selectors.split(',')) { const name = /^\.(-?[_a-zA-Z][\w-]*)$/.exec(one.trim())?.[1]; if (name) found.add(name); }
  return found;
}

/** @param {[string, string][]} sheets path and text */
export function sharedClasses(sheets, layers = LAYERS) {
  const owners = new Map();
  for (const [path, css] of sheets) if (!layers.includes(path)) for (const name of classesOf(css)) owners.set(name, [...(owners.get(name) || []), path]);
  return [...owners].filter(([, paths]) => paths.length > 1).map(([name, paths]) => ({ name, paths: paths.sort() })).sort((a, b) => a.name.localeCompare(b.name));
}

function* stylesheets(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* stylesheets(path); else if (entry.name.endsWith('.css')) yield path;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sheets = [...stylesheets(join(ROOT, 'src'))].map((p) => [relative(ROOT, p).replaceAll('\\', '/'), fs.readFileSync(p, 'utf8')]);
  const found = sharedClasses(sheets).map(({ name, paths }) => `.${name}  ${paths.join(', ')}`);
  const fresh = found.filter((l) => !KNOWN.includes(l)); const gone = KNOWN.filter((l) => !found.includes(l));
  for (const l of fresh) console.error(`✘ two stylesheets draw ${l}: give the newer one a name of its own`);
  for (const l of gone) console.error(`✘ no longer drawn twice, take it off KNOWN in scripts/lint-class-owners.mjs: ${l}`);
  if (fresh.length || gone.length) process.exit(1);
  console.log(`✓ every class has one stylesheet (${KNOWN.length} old pairs left to rename)`);
}
