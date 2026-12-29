// A <details> tells it opens by one mark, .vmx-turn, the same on every page. Until 5.386.0 eight folds kept the
// browser's own triangle, which Chrome and Safari draw in different shapes, or drew nothing at all.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const css = files(SRC).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');

// Folds whose mark their stylesheet draws, by the class of the <details>; each must really have that rule.
const DRAWN = ['vmx-topic-prov', 'vmx-other-options', 'vw-refs', 'vmx-wrap-howto', 'vmx-gate-other', 'lp-qcard-note2', 'vmx-sched-fold'];
// Buttons that open a menu over the page, with an icon and a name of their own, and the release log only its keepers see.
const NO_FOLD = ['vmx-atlas-visibility', 'vm-family', 'ad-release'];

test('every fold carries the one mark, and none keeps the browser\'s triangle', () => {
  const bare = [];
  let seen = 0;
  for (const file of files(SRC).filter((f) => f.endsWith('.jsx'))) {
    const code = fs.readFileSync(file, 'utf8');
    for (const m of code.matchAll(/<summary\b[\s\S]*?<\/summary>/g)) {
      seen++;
      const before = code.slice(0, m.index);
      const details = before.slice(before.lastIndexOf('<details'));
      if (/vmx-turn|FoldMark/.test(m[0])) continue;
      if ([...DRAWN, ...NO_FOLD].some((name) => details.includes(name))) continue;
      bare.push(`${path.relative(SRC, file)}: ${m[0].replace(/\s+/g, ' ').slice(0, 90)}`);
    }
  }
  assert.ok(seen > 20, `read ${seen} folds`);
  assert.deepEqual(bare, []);
  for (const name of DRAWN) assert.match(css, new RegExp(`\\.${name}(?:[^{]*summary|-row)::(?:before|after)`), `${name} draws its own mark`);
  assert.match(css, /:where\(summary\) \{[^}]*list-style: none/);
  assert.match(css, /:where\(summary\)::-webkit-details-marker \{ display: none; \}/);
});
