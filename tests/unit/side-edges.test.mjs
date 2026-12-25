// Palm, 25 Dec 2026, about a VetWiki note with a red line down its left side: no box is marked that way, on any of the
// four sites. An icon, a tint or the layout says what the box is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRAWN, scan, sideEdges } from '../../scripts/lint-side-edges.mjs';

test('no box on the four sites is marked by an edge on one side', () => {
  assert.deepEqual(scan(), []);
  for (const [file, , what] of DRAWN) assert.ok(what, `${file}: an exception says what it draws`);
});

test('the check sees every way such an edge is written, and leaves drawings alone', () => {
  const css = (rule) => sideEdges(`.x { ${rule} }`, true).length;
  for (const bad of ['border-left: 3px solid var(--clr-rose)', 'border-inline-start: 0.25rem solid red', 'border-left-width: 4px',
    'border-left: max(3px, 0.2em) solid red', 'box-shadow: inset 3px 0 0 var(--clr-gold)', 'box-shadow: var(--shadow-md), -4px 0 0 #6E8B58']) assert.equal(css(bad), 1, bad);
  for (const fine of ['border-left: 1px solid var(--clr-border)', 'border: 2px solid red', 'border-right: 2px solid currentColor; border-bottom: 2px solid currentColor',
    'border-left: 7px solid currentColor; border-top: 5px solid transparent', 'border-left: 2px dashed var(--line)', 'box-shadow: 0 2px 0 rgba(0, 0, 0, 0.04), 0 16px 26px -16px red',
    'box-shadow: 8px 8px 0 -1px red', 'box-shadow: 4px 0 12px red']) assert.equal(css(fine), 0, fine);
  assert.equal(sideEdges("<div style={{ borderLeft: '4px solid red' }} />", false).length, 1);
  assert.equal(sideEdges("<div style={{ borderLeft: `3px solid ${tint}`, padding: 4 }} />", false).length, 1);
  assert.equal(sideEdges("<div style={{ borderLeft: '1px solid red', padding: '4px' }} />", false).length, 0);
});
