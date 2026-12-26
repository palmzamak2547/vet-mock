import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIRST_SCREEN_VEIL } from '../../src/lib/veil.js';

test('the animals turn faint under the words of the first screen', () => {
  assert.ok(FIRST_SCREEN_VEIL >= 0.8, 'until 5.375.4 it was 0.62, and the examples were read through grey tiles');
  const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
  assert.match(app, /setContent\(\{[^}]*\}, og \? CARD_VEIL : FIRST_SCREEN_VEIL\)/);
});
