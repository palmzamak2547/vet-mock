// Every page has the same title: `.vmx-hero h1` (or a class of its own sheet), never a size written on the spot.
// Four pages had 22 px beside the 26 to 36 px of all others until 5.375.4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

test('no page gives its title a size of its own', () => {
  const dir = new URL('../../src/views/', import.meta.url);
  const own = readdirSync(dir, { recursive: true }).filter((name) => name.endsWith('.jsx'))
    .filter((name) => /<h1[^>]*style=\{\{[^}]*font(Size|Family)/.test(readFileSync(new URL(name, dir), 'utf8')));
  assert.deepEqual(own, []);
});
