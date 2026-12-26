// A dialog covers the page, not the card its component stands in. `position: fixed` counts from the
// nearest box with a backdrop-filter, a transform or a container, and the cards of the glass design
// have one: "ไม่ทำต่อ" on Home drew its question inside the card (an iPad picture, 25 Dec 2026).
// So whatever covers the screen hangs on <body>, through OverPage.jsx or a portal of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../src/', import.meta.url);
const files = ['components/', 'components/film/', 'components/case/', 'components/bench/', 'views/']
  .flatMap((dir) => { try { return readdirSync(new URL(dir, root)).filter((n) => n.endsWith('.jsx')).map((n) => dir + n); } catch { return []; } });
const COVERS = /className=(?:"|\{`)[^"`]*\b(?:vmx-modal-overlay|vmx-image-lightbox|vmx-id-step-scrim|vmx-tour-overlay|vmx-card-toast)(?=["\s`$])/g;

/** Whether the place `at` stands between the opening of a portal and its end. */
function inPortal(source, at) {
  const before = source.slice(0, at);
  if (before.split(/<OverPage>/).length > before.split(/<\/OverPage>/).length) return true;
  for (const portal of before.matchAll(/createPortal\(/g)) {
    // Still open where the overlay stands: a portal beside it (a printed sheet, say) does not carry it.
    let depth = 0;
    for (const sign of before.slice(portal.index)) { if (sign === '(') depth += 1; else if (sign === ')' && (depth -= 1) === 0) break; }
    if (depth > 0) return true;
  }
  // A sheet written as a component of its own, and drawn by a portal elsewhere in the file.
  const name = [...before.matchAll(/\nfunction ([A-Z]\w*)\(/g)].at(-1)?.[1];
  return Boolean(name) && new RegExp(`createPortal\\(\\s*<${name}\\b`).test(source);
}

test('what covers the screen hangs on the body', () => {
  const caught = []; let seen = 0;
  for (const file of files) {
    const source = readFileSync(new URL(file, root), 'utf8');
    for (const found of source.matchAll(COVERS)) {
      seen += 1;
      if (!inPortal(source, found.index)) caught.push(`${file}:${source.slice(0, found.index).split('\n').length}`);
    }
  }
  assert.ok(seen > 25, `only ${seen} overlays found: the search has gone blind`);
  assert.deepEqual(caught, [], 'wrap these in <OverPage>');
});
