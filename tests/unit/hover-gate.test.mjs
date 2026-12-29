import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import postcss from 'postcss';
import { hoverGate, withoutHover } from '../../src/lib/family/hover-gate-plugin.mjs';

const gate = (css) => postcss([hoverGate()]).process(css, { from: undefined }).css.replace(/\s+/g, ' ').trim();
const MOUSE = '@media (hover: hover)';

test('a hover rule is for a mouse only, and stands where it stood', () => {
  assert.equal(gate('a { color: red } a:hover { color: blue } a.on { color: green }'), `a { color: red } ${MOUSE} { a:hover { color: blue } } a.on { color: green }`);
  assert.equal(gate('a:hover { color: blue } b:hover { color: red }'), `${MOUSE} { a:hover { color: blue } b:hover { color: red } }`, 'neighbours share one');
  assert.equal(gate('@media (min-width: 700px) { a:hover { color: blue } }'), `@media (min-width: 700px) { ${MOUSE} { a:hover { color: blue } } }`);
});

test('what does not need a mouse in the same rule stays for everyone', () => {
  assert.equal(gate('a:hover, a:focus-visible { color: blue }'), `a:focus-visible { color: blue } ${MOUSE} { a:hover { color: blue } }`);
  assert.equal(withoutHover('.x:is(:hover, :focus-visible) strong'), '.x:is(:focus-visible) strong');
  assert.equal(withoutHover(':is(.a [aria-pressed="true"], .a button:hover) .b'), ':is(.a [aria-pressed="true"]) .b');
  assert.equal(withoutHover('.x:is(:hover) strong'), null);
  assert.equal(withoutHover('.x:hover:not(:disabled, .y:is(.z))'), null);
});

test('left alone: a rule that is for a mouse already, one that names what is not hovered, a class called hover', () => {
  for (const css of [`${MOUSE} { a:hover { color: blue } }`, '@media (hover:hover) and (pointer: fine) { a:hover { color: blue } }', 'a:not(:hover) { color: blue }', '.is-hover { color: blue }']) assert.equal(gate(css), css);
});

test('the four sites are built with it, and the articles, which no build touches, keep the rule by hand', () => {
  for (const file of ['vite.config.js', 'vca/vite.config.js', 'ai/vite.config.js', 'research/vite.config.js']) {
    assert.match(fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), /plugins: \[hoverGate\(\)\]/, file);
  }
  const blog = fs.readFileSync(new URL('../../public/blog/blog.css', import.meta.url), 'utf8');
  assert.equal(gate(blog), blog.replace(/\s+/g, ' ').trim());
});
