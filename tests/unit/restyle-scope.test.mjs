// A rule that hangs a page's descendants on a :has() at the root makes the browser style the whole page again for
// every node that is put into it, on every page, whether the rule applies or not. One such rule stood in
// styles-glass.css until 24 Dec 2026: 16,141 elements were styled for one new node on the faculty page (71 now).
// What the root has to know is an attribute that the code sets on it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import postcss from 'postcss';

const ROOT = new URL('../../', import.meta.url);
const sheets = ['src', 'vca/src', 'ai/src', 'research/src'].flatMap((dir) => readdirSync(new URL(`${dir}/`, ROOT), { recursive: true })
  .map(String).filter((f) => f.endsWith('.css')).map((f) => `${dir}/${f.replaceAll('\\', '/')}`));

/** The selector cut at its descendant, child and sibling combinators, brackets kept whole. */
function compounds(selector) {
  const parts = [''];
  let depth = 0;
  for (const c of selector.trim()) {
    if ('([' .includes(c)) depth += 1;
    if (')]'.includes(c)) depth -= 1;
    if (!depth && /[\s>+~]/.test(c)) { if (parts.at(-1)) parts.push(''); } else parts[parts.length - 1] += c;
  }
  return parts.filter(Boolean);
}
const AT_ROOT = /^(?::root|html|body|#root|\.vmx-app|\.vmx-main|#main)(?![\w-])/;

function wholePage(css, name) {
  const found = [];
  postcss.parse(css).walkRules((rule) => {
    for (const selector of rule.selectors) {
      const parts = compounds(selector);
      if (parts.slice(0, -1).some((part) => AT_ROOT.test(part) && part.includes(':has('))) found.push(`${name}: ${selector}`);
    }
  });
  return found;
}

test('no rule asks the root :has() on behalf of the page under it', () => {
  assert.ok(sheets.length > 30, `only ${sheets.length} stylesheets were found`);
  assert.deepEqual(sheets.flatMap((f) => wholePage(readFileSync(new URL(f, ROOT), 'utf8'), f)), []);
});

test('the check tells such a rule from the ones that cost nothing', () => {
  assert.equal(wholePage(':root[data-design="glass"]:has([data-vmx-timed]) :is(#main, [role="dialog"]) * { animation: none }', 'a').length, 1);
  assert.equal(wholePage(':root:not(:has(.x)) .vmx-modal { opacity: 0 }', 'a').length, 1);
  assert.deepEqual(wholePage(':root:has(.mode-chat) { scroll-padding: 0 } .card:has(> .a) .b { gap: 0 } :root[data-vmx-timed] * { animation: none }', 'a'), []);
});
