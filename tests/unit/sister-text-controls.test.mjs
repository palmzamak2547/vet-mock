// Safari on an iPhone enlarges the whole page when a text control under 16 px takes the focus, and the page stays
// enlarged. vetmock.com holds the floor in text-control-font-floor.test.mjs and a11y-inline-floors.test.mjs; this holds
// it for the style sheets of the sister sites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import postcss from 'postcss';

const ROOT = new URL('../../', import.meta.url);
const sheets = (dir) => readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((entry) => (
  entry.isDirectory() ? sheets(`${dir}/${entry.name}`) : entry.name.endsWith('.css') ? [`${dir}/${entry.name}`] : []));

// The control itself, by its element or by a class of its own that says so (`.rs-select`, `.rs-tl-preset-select`).
const CONTROL = /(?:^|[\s>+~])(?:input|textarea|select)(?![\w-])|\.[\w-]*(?:input|select)(?:--[\w-]+)?(?=$|[:[.])/;
const NOT_TYPED = /type="?(?:checkbox|radio|range|file)|::placeholder|\.is-/;

export function smallControls(css, file) {
  const found = [];
  postcss.parse(css).walkDecls(/^font(-size)?$/, (decl) => {
    const size = /(?:^|\s)(\d+(?:\.\d+)?)px/.exec(decl.value)?.[1];
    if (!size || Number(size) >= 16 || decl.parent.type !== 'rule') return;
    for (const selector of decl.parent.selectors) {
      const last = selector.split(/\s*[\s>+~]\s*/).pop();
      if (CONTROL.test(` ${last}`) && !NOT_TYPED.test(last)) found.push(`${file}:${decl.source.start.line} ${selector} ${size}px`);
    }
  });
  return found;
}

test('the check sees a small control and leaves its neighbours alone', () => {
  assert.equal(smallControls('.select select { font: 500 15px/1 var(--sans); }', 'a').length, 1);
  assert.equal(smallControls('.rs-select--sm { font-size: 15px; }', 'a').length, 1);
  assert.equal(smallControls('.select .ic, .input-hint { font-size: 13px; } .x input { font-size: 16px; }', 'a').length, 0);
});

test('no text control of the sister sites is under 16 px', () => {
  assert.deepEqual(['vca/src', 'ai/src', 'research/src'].flatMap(sheets).flatMap((file) => smallControls(readFileSync(new URL(file, ROOT), 'utf8'), file)), []);
});
