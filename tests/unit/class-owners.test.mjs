// A class drawn in two stylesheets looks one way before a page was open and another way after it (lint:class-owners).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LAYERS, classesOf, sharedClasses } from '../../scripts/lint-class-owners.mjs';

test('a class that stands alone in two stylesheets is found, whatever the screen size', () => {
  const film = '.vmx-facts { display: flex; } .vmx-desk .vmx-row { gap: 0; }';
  const setUp = '/* .vmx-old {} */ @media (max-width: 500px) { .vmx-set, .vmx-facts { display: grid; } }';
  assert.deepEqual(sharedClasses([['src/a.css', film], ['src/b.css', setUp]]), [{ name: 'vmx-facts', paths: ['src/a.css', 'src/b.css'] }]);
  assert.deepEqual([...classesOf(setUp)], ['vmx-set', 'vmx-facts']);
});

test('a rule inside another block, a rule for paper and a layer over all pages own nothing', () => {
  const page = '.vmx-card { color: red; }';
  for (const [name, css] of [
    ['src/other.css', '.vmx-page .vmx-card { color: blue; }'],
    ['src/other.css', '@media print { .vmx-nav { display: none; } .vmx-card { display: none; } } .vmx-mine { color: red; }'],
    [LAYERS[0], '.vmx-card { background: white; }'],
  ]) assert.deepEqual(sharedClasses([['src/page.css', page], [name, css]]), [], css);
});
