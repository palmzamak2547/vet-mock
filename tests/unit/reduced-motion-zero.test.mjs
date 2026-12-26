// With reduced motion a transition takes no time at all, on every site.
//
// A hair above zero is not zero: the default transition-property is "all", so "* { transition-duration: .01ms }"
// gave every element a transition on every property, and each change read its old value for a frame or two. A
// new view stood at the last view's width and then jumped to its own (seen 23 Dec 2026 as a question card
// 280 px too wide on a slowed machine). A delay left standing holds the old value for as long as it lasts.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCss } from '../../scripts/lib/motion-lint.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sheets = ['src', 'vca/src', 'ai/src', 'research/src'].flatMap((dir) => fs.readdirSync(path.join(repo, dir), { recursive: true })
  .filter((f) => f.endsWith('.css')).map((f) => path.join(dir, f)));
const reduced = (r) => r.context.some((c) => /prefers-reduced-motion:\s*reduce/.test(c)) || /data-vmx-motion=["']?(quiet|off)/.test(r.selector);
const zero = (v) => v.replace('!important', '').split(',').every((part) => /^\s*0(ms|s)?\s*$/.test(part));

function slowed(css) {
  const found = [];
  for (const r of parseCss(css).rules.filter(reduced)) {
    const own = new Map(r.decls.map((d) => [d.prop, d.value]));
    for (const prop of ['transition-duration', 'transition-delay']) if (own.has(prop) && !zero(own.get(prop))) found.push(`${r.line} ${prop}: ${own.get(prop)}`);
    // Zero for everything has to take the delay with it: a rule's own ".2s ease .3s" would wait its .3s.
    if (/(^|[\s,])\*(,|$|::)/.test(r.selector) && own.has('transition-duration') && !own.has('transition-delay')) found.push(`${r.line} every element keeps its transition-delay`);
  }
  return found;
}

test('the check sees a hair above zero and a delay left standing', () => {
  const wrap = (decls) => `@media (prefers-reduced-motion: reduce) { *, *::before { ${decls} } }`;
  assert.equal(slowed(wrap('transition-duration: .01ms !important; transition-delay: 0s !important;')).length, 1);
  assert.equal(slowed(wrap('transition-duration: 0s !important;')).length, 1);
  assert.deepEqual(slowed(wrap('transition-duration: 0s !important; transition-delay: 0s !important;')), []);
  assert.deepEqual(slowed('.a { transition-duration: .2s; }'), []);
});

test('no stylesheet of the four sites slows a change under reduced motion', () => {
  assert.ok(sheets.length > 40, `${sheets.length} stylesheets read`);
  const found = sheets.flatMap((f) => slowed(fs.readFileSync(path.join(repo, f), 'utf8')).map((s) => `${f}:${s}`));
  assert.deepEqual(found, []);
});
