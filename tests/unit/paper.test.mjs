// A page read in the dark is printed in the light inks, on every site (src/lib/family/paper.js).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { lightOnPaper } from '../../src/lib/family/paper.js';

const page = (theme) => {
  const win = new EventTarget(); const kept = { 'data-theme': theme };
  win.document = { documentElement: { style: { colorScheme: theme }, getAttribute: (k) => kept[k] ?? null, setAttribute: (k, v) => { kept[k] = v; } } };
  lightOnPaper(win);
  return { say: (what) => win.dispatchEvent(new Event(what)), look: () => [kept['data-theme'], win.document.documentElement.style.colorScheme] };
};

test('dark goes to paper light and comes back dark, light is left alone', () => {
  const dark = page('dark'), light = page('light');
  for (const p of [dark, light]) { p.say('beforeprint'); assert.deepEqual(p.look(), ['light', 'light']); p.say('beforeprint'); }
  dark.say('afterprint'); light.say('afterprint');
  assert.deepEqual([dark.look(), light.look()], [['dark', 'dark'], ['light', 'light']]);
  dark.say('afterprint');
  assert.deepEqual(dark.look(), ['dark', 'dark'], 'a second word changes nothing');
});

test('each of the four sites prints so, and no colour is caught half way in a transition', () => {
  const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
  for (const [main, css] of [['src/main.jsx', 'src/styles.css'], ['vca/src/main.jsx', 'vca/src/styles/base.css'], ['ai/src/main.jsx', 'ai/src/styles/base.css'], ['research/src/main.jsx', 'research/src/styles/base.css']]) {
    assert.match(read(main), /^lightOnPaper\(\)/m, main);
    assert.ok(read(css).split('@media print').slice(1).some((part) => /::after \{ transition-property: none !important; \}/.test(part.slice(0, 700))), css);
  }
});
