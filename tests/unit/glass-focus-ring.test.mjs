import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import postcss from 'postcss';

// A script .focus() on a tabindex="-1" container (a dialog, a drawer, #main after a route change)
// matches :focus-visible on WebKit. styles.css answers with [tabindex="-1"]:focus-visible
// { outline: none !important }, and a later !important ring with higher specificity undoes it:
// every dialog and every page then gets a frame on iPhone. Any ring the new design draws on
// [tabindex] has to leave tabindex="-1" out.
const dir = new URL('../../src/', import.meta.url);
const sheets = readdirSync(dir).filter((f) => /^styles-glass.*\.css$/.test(f));

test('the new design never rings a script-focused tabindex="-1" container', () => {
  assert.ok(sheets.length >= 2, 'the glass stylesheets are found');
  const offenders = [];
  for (const file of sheets) {
    postcss.parse(readFileSync(new URL(file, dir), 'utf8')).walkRules((rule) => {
      const rings = rule.nodes.some((d) => d.type === 'decl' && /^outline(-style|-width)?$/.test(d.prop) && d.value !== 'none' && !/^0/.test(d.value));
      if (!rings) return;
      for (const selector of postcss.list.comma(rule.selector)) {
        if (!selector.includes(':focus')) continue;
        if (/\[tabindex\]/.test(selector) && !selector.includes(':not([tabindex="-1"])')) offenders.push(`${file}: ${selector}`);
      }
    });
  }
  assert.deepEqual(offenders, []);
});
