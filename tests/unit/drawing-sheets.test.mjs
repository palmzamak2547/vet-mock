// The sheets to draw on (Palm, 28 Dec 2026, a phone picture of the old dog skeleton: boxes and lines, its labels on top
// of each other and cut off, the dental chart of a cat with teeth a cat does not have).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { GROUPS, SHEETS } from '../../src/data/drawing-sheets.generated.js';
import { DRAWING_GROUPS, DRAWING_SHEETS } from '../../src/data/drawing-sheets.js';
import UI_EN from '../../src/data/ui-en.js';
import { aboutSheet } from '../../scripts/lib/drawing-about.mjs';
import { FORMS, TEETH, triadan } from '../../scripts/lib/drawing-forms.mjs';

const onDisk = (at) => new URL(`../../public${at}`, import.meta.url);

test('the table the page reads is the one the list makes, picture for picture', () => {
  assert.deepEqual(GROUPS, DRAWING_GROUPS);
  assert.deepEqual(SHEETS.map(({ id }) => id), DRAWING_SHEETS.map(({ id }) => id));
  const kept = new Set();
  for (const [i, sheet] of DRAWING_SHEETS.entries()) {
    const { src, small, size, en, ...said } = SHEETS[i], about = JSON.parse(JSON.stringify(aboutSheet(sheet)));
    assert.deepEqual({ ...about, ...said }, about, `${sheet.id}: run node scripts/drawing-sheets.mjs`);
    assert.ok(GROUPS.some(({ id }) => id === sheet.group), `${sheet.id} stands in no group`);
    for (const paper of [{ src, small, size }, en].filter(Boolean)) {
      assert.ok(paper.size.every((side) => side > 300), `${sheet.id} is too small to draw on`);
      assert.ok(existsSync(onDisk(paper.src)) && existsSync(onDisk(paper.small)), `${sheet.id} has no picture`);
      if (sheet.photo) continue;
      const name = /-([0-9a-f]{10})\.webp$/.exec(paper.src)[1];
      assert.equal(createHash('sha256').update(readFileSync(onDisk(paper.src))).digest('hex').slice(0, 10), name, `${paper.src} is kept for a year: other bytes need another name`);
      for (const at of [paper.src, paper.small]) kept.add(at.split('/').at(-1));
    }
    assert.equal(Boolean(en), Boolean(sheet.form), `${sheet.id}: only a sheet with words on it has an English paper`);
  }
  assert.deepEqual(readdirSync(onDisk('/templates')).filter((file) => !kept.has(file)), [], 'a picture no sheet shows');
});

test('every picture says who made it, may be shown and changed, and leads to the names of its parts', async () => {
  for (const { id, form } of DRAWING_SHEETS) {
    // A paper with drawings of a scan on it says whose scan it is.
    const shown = new Set();
    if (form) await FORMS[form]({ ink: async ({ scan }) => { shown.add(scan); return ''; }, say: (th) => th });
    if (form) assert.deepEqual([...shown], [DRAWING_SHEETS.find((sheet) => sheet.id === id).scan].filter(Boolean), id);
  }
  for (const { id, by, licence, names } of SHEETS) {
    if (['ecg', 'lab'].includes(id)) continue; // empty paper of our own
    assert.ok(by, `${id} has no maker`);
    assert.match(licence, /^(?:CC0|CC BY(?:-SA)? 4\.0|MIT)/, `${id}: ${licence}`);
    assert.match(names, /^\/app\/(?:atlas#specimen=|tissues#)/, id);
  }
});

test('each name is there in English too', () => {
  for (const { th } of [...GROUPS, ...SHEETS]) assert.ok(UI_EN[th], `no English for ${th}`);
});

// Numbers of the modified Triadan system (Floyd 1991, PMID 1815632): 42 teeth in a dog, 30 in a cat.
test('a dental chart holds the teeth of its animal, each in its own quadrant', async () => {
  const numbers = (animal) => [1, 2, 3, 4].flatMap((quadrant) => TEETH[animal][quadrant < 3 ? 'upper' : 'lower'].map((tooth) => triadan(quadrant, tooth)));
  assert.equal(numbers('dog').length, 42);
  assert.equal(numbers('cat').length, 30);
  assert.deepEqual([105, 110, 205, 210, 305, 306, 310, 311, 405, 406, 410, 411].filter((tooth) => numbers('cat').includes(tooth)), [], 'a cat has no such tooth');
  assert.deepEqual([111, 211].filter((tooth) => numbers('dog').includes(tooth)), [], 'a dog has two upper molars');
  for (const [animal, form] of [['dog', 'teethDog'], ['cat', 'teethCat']]) {
    const { html } = await FORMS[form]({ ink: async () => '', say: (th) => th });
    const shown = [...html.matchAll(/>(\d{3})<br>/g)].map(([, tooth]) => Number(tooth));
    assert.deepEqual([...shown].sort(), numbers(animal).sort(), `${animal}: the paper shows other teeth`);
    // Its right side stands on the left, so 1xx comes before 2xx and 4xx before 3xx.
    assert.deepEqual([...new Set(shown.map((tooth) => Math.floor(tooth / 100)))], [1, 2, 4, 3]);
  }
});
