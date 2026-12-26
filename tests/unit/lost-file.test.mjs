// A screen file lost on the way, on every site (src/lib/family/lost-file.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { isLostFile, reloadLost } from '../../src/lib/family/lost-file.js';

const LOST = [
  'Failed to fetch dynamically imported module: https://research.vetmock.com/assets/OpenEpiTool-x.js', // Chromium
  'error loading dynamically imported module: https://vca.vetmock.com/assets/Bank-x.js', // Firefox
  'Importing a module script failed.', // Safari
  'Unable to preload CSS for /assets/Workspace-x.css', // Vite, the stylesheet alone
];
const page = (over = {}) => {
  const kept = {}; let loads = 0;
  return { win: { navigator: { onLine: true }, sessionStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }, location: { reload: () => { loads += 1; } }, ...over }, loads: () => loads };
};

test('each engine\'s words for a lost file are known, and a real fault is not taken for one', () => {
  for (const message of LOST) assert.equal(isLostFile(new Error(message)), true, message);
  for (const e of [new TypeError("Cannot read properties of undefined (reading 'map')"), new Error('Failed to fetch'), null]) assert.equal(isLostFile(e), false);
});

test('the page loads again by itself once in a minute, and every time the student asks', () => {
  const { win, loads } = page(); const error = new Error(LOST[0]); const now = 1_800_000_000_000;
  assert.equal(reloadLost(error, { win, now }), true);
  assert.equal(reloadLost(error, { win, now: now + 5_000 }), false);
  assert.equal(loads(), 1);
  assert.equal(reloadLost(error, { win, now: now + 6_000, asked: true }), true);
  assert.equal(reloadLost(error, { win, now: now + 61_000 }), true);
  assert.equal(loads(), 3);
  assert.equal(reloadLost(new TypeError('x is not a function'), { win, now: now + 200_000, asked: true }), false);
});

test('offline or with no storage it never reloads by itself', () => {
  const off = page({ navigator: { onLine: false } }); const none = page({ sessionStorage: undefined }); const error = new Error(LOST[2]);
  assert.equal(reloadLost(error, { win: off.win }), false); assert.equal(reloadLost(error, { win: none.win }), false);
  assert.equal(off.loads() + none.loads(), 0);
});

test('every boundary that catches a screen asks it, and the guard counts with it', () => {
  for (const file of ['vca/src/App.jsx', 'research/src/workspace/Workspace.jsx']) assert.match(fs.readFileSync(file, 'utf8'), /componentDidCatch\(error\) \{\s*reloadLost\(error\);/, file);
  assert.match(fs.readFileSync('research/src/workspace/Workspace.jsx', 'utf8'), /onClick=\{onRetry\}>\{t\('ws\.action\.retry'\)\}/);
  const key = /KEY = '([^']+)'/;
  assert.equal(key.exec(fs.readFileSync('src/lib/family/boot-guard.js', 'utf8'))[1], key.exec(fs.readFileSync('src/lib/family/lost-file.js', 'utf8'))[1]);
});
