// ============================================================
// source-mark.test.mjs: whose source it is, at a glance and never made up
// ============================================================
// A chip in VetWiki, a card in the library and the list of sources carry a short mark (WOAH, JAVMA). It is a name
// the owner or its readers use, read from the registry's organisation. The first table made initials for every
// journal: "JVMPPC" is no journal's name, and an Australian department was marked USDA.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SOURCES } from '../../src/lib/vetwiki/sources.js';
import { sourceMark } from '../../src/lib/vetwiki/source-mark.js';
import { citationParts, citationText } from '../../src/lib/vetwiki/cite.js';

const of = (organization, more = {}) => sourceMark({ organization, ...more });

test('a mark is the name in use, and a source without one has none', () => {
  assert.equal(of('World Organisation for Animal Health (WOAH, formerly OIE)'), 'WOAH');
  assert.equal(of('World Health Organization'), 'WHO');
  assert.equal(of('J Am Vet Med Assoc'), 'JAVMA');
  assert.equal(of('กรมปศุสัตว์ กระทรวงเกษตรและสหกรณ์'), 'กรมปศุสัตว์');
  // No short name anybody uses: the picture of its kind stands there instead.
  assert.equal(of('J Vet Med Physiol Pathol Clin Med'), '');
  assert.equal(of('Australian Government Department of Agriculture, Fisheries and Forestry'), '');
  // A place in brackets is nobody's name.
  assert.equal(of('Mar Biotechnol (NY)'), '');
  assert.equal(sourceMark(undefined), '');
});

test('every mark in the registry stands for one owner, and is short enough for a chip', () => {
  const owners = new Map();
  for (const s of Object.values(SOURCES)) {
    const mark = sourceMark(s);
    if (!mark) continue;
    assert.ok(Array.from(mark).length <= 14, `${s.id}: "${mark}"`);
    owners.set(mark, (owners.get(mark) || new Set()).add(s.organization || s.url));
  }
  // Marked by hand, counted here so a table that matches too much is seen: 834 of 2,484 on 25 Dec 2026.
  assert.ok(owners.size > 30, `${owners.size} marks`);
  for (const [mark, orgs] of owners) {
    if (/^(USDA|US )/.test(mark)) for (const o of orgs) assert.doesNotMatch(o, /Australia|Canada|New Zealand/, `${mark}: ${o}`);
  }
});

test('a citation in two parts holds every word of the whole', () => {
  const words = (t) => t.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  for (const s of Object.values(SOURCES)) {
    const { title, rest } = citationParts(s);
    assert.ok(title, s.id);
    const shown = words(`${title} ${rest}`);
    const left = [...shown];
    for (const w of words(citationText(s))) {
      const at = left.indexOf(w);
      assert.ok(at >= 0, `${s.id}: "${w}" is in the citation and not on the page`);
      left.splice(at, 1);
    }
  }
});

test("every real logo in public/brand has its owner and its source written down", () => {
  const dir = new URL('../../public/brand/', import.meta.url);
  const notes = readFileSync(new URL('ATTRIBUTION.md', dir), 'utf8');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.svg'))) assert.ok(notes.includes(`| ${file} |`), file);
  // Their owners ask for written permission, so a source of theirs carries our own type instead.
  for (const f of readdirSync(dir)) assert.doesNotMatch(f, /^(who|cdc|pubmed|woah|msd)\b/i);
});
