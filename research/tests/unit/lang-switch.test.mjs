// On a phone the bar shows one language button, the one you are not reading (styles/workspace.css). Pressed, it goes away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickLang } from '../../src/i18n/index.js';

function press({ hidden }) {
  const focused = []; const chosen = []; let frame;
  const other = { focus: () => focused.push('other') };
  const button = { getClientRects: () => (hidden ? [] : [{}]), parentElement: { querySelector: (q) => (q === '[aria-pressed="false"]' ? other : null) } };
  const real = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (fn) => { frame = fn; };
  try { pickLang({ currentTarget: button }, (next) => chosen.push(next), 'en'); } finally { globalThis.requestAnimationFrame = real; }
  assert.deepEqual(chosen, ['en']);
  frame();
  return focused;
}

test('the keyboard moves on to the button that took the place of the one pressed', () => {
  assert.deepEqual(press({ hidden: true }), ['other']);
});

test('where both languages have a button, the keyboard stays on the one pressed', () => {
  assert.deepEqual(press({ hidden: false }), []);
});
