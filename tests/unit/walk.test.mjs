import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import UI_EN from '../../src/data/ui-en.js';
import { brokenWords, CRASH, dice, join, nextStep } from '../../scripts/walk.mjs';

test('a walk is made again by its number', () => {
  const steps = (seed) => { const roll = dice(seed); return Array.from({ length: 200 }, () => nextStep(roll())); };
  assert.deepEqual(steps(7), steps(7));
  assert.notDeepEqual(steps(7), steps(8));
  const many = [1, 2, 3, 4, 5, 6, 7, 8].flatMap(steps);
  assert.deepEqual([...new Set(many)].sort(), ['back', 'press', 'reload', 'scroll', 'signal', 'theme']);
  assert.ok(many.filter((s) => s === 'press').length > many.length * 0.75, 'mostly it presses');
});

test('the words no page should show, and the ones that only look like them', () => {
  assert.match(brokenWords('ทำแล้ว NaN ข้อ'), /NaN/);
  assert.match(brokenWords('สวัสดี undefined'), /undefined/);
  assert.match(brokenWords('[object Object]'), /object/);
  assert.equal(brokenWords('The null hypothesis is rejected; annulled, NaNobody'), '');
});

test('the walk knows the error cards of the site by their own words, in both languages', () => {
  const card = readFileSync(new URL('../../src/components/ErrorBoundary.jsx', import.meta.url), 'utf8');
  const [, crashed, lost] = card.match(/\{!lost \? '([^']+)' : online \? '([^']+)'/);
  for (const title of [crashed, lost]) {
    assert.match(title, CRASH);
    assert.match(UI_EN[title], CRASH);
  }
});

test('only what broke goes into the nightly issue, with its picture and its own command', (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'vmx-walk-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(path.join(dir, 'walk'));
  const row = (detector) => ({ site: 'vca', size: 'phone', screen: 'walk /bank', picture: `${detector}.png`, again: 'npm run hunt:walk', findings: [{ detector, detail: 'x' }] });
  writeFileSync(path.join(dir, 'screens.json'), JSON.stringify([{ screen: 'bank', findings: [] }]));
  writeFileSync(path.join(dir, 'walk', 'screens.json'), JSON.stringify([row('walk'), row('overlap')]));
  assert.equal(join(dir, path.join(dir, 'walk')), 1);
  const rows = JSON.parse(readFileSync(path.join(dir, 'screens.json'), 'utf8'));
  assert.deepEqual(rows.map((r) => [r.screen, r.picture]), [['bank', undefined], ['walk', path.join('walk', 'walk.png')]]);
});
