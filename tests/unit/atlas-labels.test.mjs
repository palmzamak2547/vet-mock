// Atlas label layer contracts: the presentation state machine, the pure
// projection math, the registry builder, and the real pilot label set.
// No filesystem writes anywhere — the regen writing path never runs here.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { labelPresentation, placeLabels, projectToScreen } from '../../src/lib/atlas-labels.js';
import { buildLabelRegistry } from '../../scripts/lib/atlas-label-registry.mjs';
import { displayToSource, sourceToDisplay } from '../../scripts/lib/atlas-label-transform.mjs';

const repo = resolve(resolve(dirname()), '../..');
function dirname() { return fileURLToPath(new URL('.', import.meta.url)); }

test('presentation: explore shows text by default and dots when the toggle is off', () => {
  assert.equal(labelPresentation({ mode: 'explore', labelsVisible: true, sceneReady: true }), 'text');
  assert.equal(labelPresentation({ mode: 'explore', labelsVisible: false, sceneReady: true }), 'dots');
});

test('presentation: compare, recall, exploded and dead scenes hide the layer', () => {
  for (const mode of ['compare', 'recall']) {
    assert.equal(labelPresentation({ mode, labelsVisible: true, sceneReady: true }), 'hidden');
  }
  assert.equal(labelPresentation({ mode: 'explore', labelsVisible: true, sceneReady: true, exploded: 1 }), 'hidden');
  assert.equal(labelPresentation({ mode: 'explore', labelsVisible: true, sceneReady: true, exploded: 0 }), 'text');
  assert.equal(labelPresentation({ mode: 'explore', labelsVisible: true, sceneReady: false }), 'hidden');
});

test('projection maps NDC centre to the pane centre and rejects the far hemisphere', () => {
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  assert.deepEqual(projectToScreen([0, 0, 0], identity, 800, 600), { x: 400, y: 300, behind: false });
  assert.deepEqual(projectToScreen([1, 0, 0], identity, 800, 600), { x: 800, y: 300, behind: false });
  assert.equal(projectToScreen([0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 800, 600).behind, true);
});

test('transform round-trip survives the real visible-ajou ledger', () => {
  const proof = JSON.parse(readFileSync(resolve(repo, 'public/atlas/canine-visible-ajou-provenance.json'), 'utf8'));
  const point = [618.962463, -1278.313393, 1796.253377];
  const back = displayToSource(sourceToDisplay(point, proof.sourceToDisplay), proof.sourceToDisplay);
  assert.ok(Math.abs(back[0] - point[0]) < 1e-4, `x drifted: ${back[0]}`);
  assert.ok(Math.abs(back[1] - point[1]) < 1e-4, `y drifted: ${back[1]}`);
  assert.ok(Math.abs(back[2] - point[2]) < 1e-4, `z drifted: ${back[2]}`);
});

const SYNTHETIC_PROOF = {
  id: 'spec-x',
  sourceToDisplay: { rotationDegreesXYZ: [0, 90, 180], center: [10, 20, 30], scale: 0.5 },
  profiles: { quick: { parts: [{ id: 'heart' }, { id: 'lung' }] } },
};

test('registry builder: emits display anchors, th only when overridden', () => {
  const entry = buildLabelRegistry(SYNTHETIC_PROOF, {
    specimen: 'spec-x',
    labels: [
      { partId: 'heart', source: [1, 2, 3], latin: 'Cor', pickedAt: '2026-11-07', pickedAgainst: 'abc' },
      { partId: 'lung', source: [4, 5, 6], latin: 'Pulmo', th: 'ปอด', pickedAt: '2026-11-07', pickedAgainst: 'abc' },
    ],
  });
  assert.equal(entry['spec-x'].labels[0].latin, 'Cor');
  assert.equal(entry['spec-x'].labels[0].th, undefined);
  assert.equal(entry['spec-x'].labels[1].th, 'ปอด');
  const expected = sourceToDisplay([1, 2, 3], SYNTHETIC_PROOF.sourceToDisplay);
  entry['spec-x'].labels[0].display.forEach((value, axis) => assert.ok(Math.abs(value - expected[axis]) <= 5e-5, `axis ${axis} within half a ten-thousandth`));
});

test('registry builder: nothing authored means nothing emitted (rollback contract)', () => {
  assert.equal(buildLabelRegistry(SYNTHETIC_PROOF, null), null);
});

test('registry builder: defaultHidden passes through, validated against known part ids', () => {
  const entry = buildLabelRegistry(SYNTHETIC_PROOF, {
    specimen: 'spec-x',
    defaultHidden: ['heart'],
    labels: [{ partId: 'lung', source: [4, 5, 6], latin: 'Pulmo', pickedAt: '2026-11-07', pickedAgainst: 'abc' }],
  });
  assert.deepEqual(entry['spec-x'].defaultHidden, ['heart']);
  assert.throws(() => buildLabelRegistry(SYNTHETIC_PROOF, {
    specimen: 'spec-x',
    defaultHidden: ['spleen'],
    labels: [{ partId: 'lung', source: [4, 5, 6], latin: 'Pulmo', pickedAt: '2026-11-07', pickedAgainst: 'abc' }],
  }), /defaultHidden/);
  assert.throws(() => buildLabelRegistry(SYNTHETIC_PROOF, {
    specimen: 'spec-x',
    defaultHidden: ['heart', 'heart'],
    labels: [{ partId: 'lung', source: [4, 5, 6], latin: 'Pulmo', pickedAt: '2026-11-07', pickedAgainst: 'abc' }],
  }), /defaultHidden/);
});

test('registry builder: rejects unknown parts, empty latin, missing anchors and mismatches', () => {
  const base = { specimen: 'spec-x', pickedAt: '2026-11-07', pickedAgainst: 'abc' };
  assert.throws(() => buildLabelRegistry(SYNTHETIC_PROOF, { specimen: 'other', labels: [] }), /targets/);
  assert.throws(() => buildLabelRegistry(SYNTHETIC_PROOF, { ...base, labels: [{ partId: 'spleen', source: [0, 0, 0], latin: 'X' }] }), /Unknown partId/);
  assert.throws(() => buildLabelRegistry(SYNTHETIC_PROOF, { ...base, labels: [{ partId: 'heart', source: [0, 0, 0], latin: '' }] }), /empty latin/);
  assert.throws(() => buildLabelRegistry(SYNTHETIC_PROOF, { ...base, labels: [{ partId: 'heart', latin: 'Cor' }] }), /finite source anchor/);
  assert.throws(() => buildLabelRegistry(SYNTHETIC_PROOF, { ...base, labels: [{ partId: 'heart', source: [0, 0, 0], latin: 'Cor' }] }), /pick provenance/);
});

test('the real pilot label set is inside the owner-agreed bounds and inside its part', () => {
  const proof = JSON.parse(readFileSync(resolve(repo, 'public/atlas/canine-visible-ajou-provenance.json'), 'utf8'));
  const authored = JSON.parse(readFileSync(resolve(repo, 'scripts/atlas-labels/canine-visible-ajou.json'), 'utf8'));
  const entry = buildLabelRegistry(proof, authored);
  const labels = entry['canine-visible-ajou'].labels;
  assert.ok(labels.length >= 10 && labels.length <= 20, `label count ${labels.length} outside 10-20`);
  const partIds = new Set(proof.profiles.quick.parts.map((part) => part.id));
  const composites = new Set(['skin', 'muscle']);
  for (const label of labels) {
    assert.ok(!composites.has(label.partId), `composite ${label.partId} must not be labeled`);
    assert.ok(partIds.has(label.partId));
    assert.ok(label.latin.trim().length > 0);
    const draft = authored.labels.find((item) => item.partId === label.partId);
    const [min, max] = draft.sourceBounds;
    for (let axis = 0; axis < 3; axis++) {
      assert.ok(draft.source[axis] >= min[axis] - 1e-3 && draft.source[axis] <= max[axis] + 1e-3,
        `${label.partId} anchor outside its part bounds on axis ${axis}`);
      assert.ok(label.display[axis] >= -1.05 && label.display[axis] <= 1.05,
        `${label.partId} display anchor outside the normalized model`);
    }
  }
});

test('the built atlas first-load graph carries no label chunk (run after npm run build)', () => {
  const manifestPath = resolve(repo, 'dist/.vite/manifest.json');
  if (!existsSync(manifestPath)) {
    console.log('skip: no dist manifest (npm run build first for this check)');
    return;
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const seen = new Set();
  const walk = (key) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    const entry = manifest[key];
    if (!entry) return;
    for (const dependency of entry.imports || []) walk(dependency);
  };
  walk('atlas.html');
  for (const key of seen) {
    assert.ok(!/AtlasLabels/.test(key), `label chunk ${key} leaked into the atlas static graph`);
    for (const file of [manifest[key].file, ...(manifest[key].css || [])]) {
      assert.ok(!/atlas-labels/i.test(file), `label asset ${file} leaked into the atlas static graph`);
    }
  }
});

const overlapping = (a, b) => a.left < b.left + b.w && b.left < a.left + a.w && a.top < b.top + b.h && b.top < a.top + a.h;

test('placement: crowded names never cross, and nearly every one finds a box of its own', () => {
  // Fourteen names whose points sit almost on each other, as the dog's organs do.
  const items = Array.from({ length: 14 }, (_, i) => ({ id: 'p' + i, x: 600 + (i % 4) * 9, y: 380 + Math.floor(i / 4) * 7, w: 96, h: 38 }));
  const spots = placeLabels(items, { width: 1180, height: 760 });
  assert.equal(spots.length, items.length);
  const boxes = spots.filter((spot) => !spot.dot);
  for (let i = 0; i < boxes.length; i += 1) {
    assert.ok(boxes[i].left >= 0 && boxes[i].top >= 0 && boxes[i].left + boxes[i].w <= 1180 && boxes[i].top + boxes[i].h <= 760, 'inside the stage');
    for (let j = i + 1; j < boxes.length; j += 1) assert.equal(overlapping(boxes[i], boxes[j]), false, boxes[i].id + ' crosses ' + boxes[j].id);
  }
  // A name moved away from its point is joined back to it.
  for (const spot of spots.slice(1)) {
    if (!spot.leader) continue;
    const item = items.find((it) => it.id === spot.id);
    assert.deepEqual([spot.leader.x1, spot.leader.y1], [item.x, item.y]);
  }
  assert.ok(spots.filter((spot) => spot.leader).length >= 12, 'the crowded names are moved out with a line');
  // No line runs under another name: sampled along each line.
  for (const spot of spots) {
    if (!spot.leader) continue;
    const { x1, y1, x2, y2 } = spot.leader;
    for (let t = 0.02; t <= 1; t += 0.02) {
      const px = x1 + (x2 - x1) * t; const py = y1 + (y2 - y1) * t;
      const under = boxes.find((box) => box.id !== spot.id && px > box.left + 1 && px < box.left + box.w - 1 && py > box.top + 1 && py < box.top + box.h - 1);
      assert.equal(under, undefined, spot.id + "'s line runs under " + under?.id);
    }
  }
});

// An animal in the middle of a stage: a body of 300 x 120 px, with points of its surface all over it.
const body = Array.from({ length: 31 * 13 }, (_, i) => ({ x: 50 + (i % 31) * 10, y: 440 + Math.floor(i / 31) * 10 }));

test('placement: the names stand close round the animal and never on it, not at the far edges of the stage', () => {
  const items = Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, x: 62 + i * 25, y: 444 + (i % 5) * 26, w: 60, h: 22 }));
  const spots = placeLabels(items, { width: 400, height: 1000, points: body });
  const seated = spots.filter((spot) => !spot.dot);
  assert.ok(seated.length >= 10, `${seated.length} of 12 names have a seat`);
  for (const spot of seated) {
    assert.ok(body.every((point) => point.x <= spot.left || point.x >= spot.left + 60 || point.y <= spot.top || point.y >= spot.top + 22), `${spot.id} stands on the animal`);
    assert.ok(spot.top >= 440 - 130 && spot.top + 22 <= 560 + 130, `${spot.id} stands ${Math.round(spot.top)} px down`);
    // The upper half is named over the animal and the lower half under it: no line runs through the whole body.
    const { y } = items.find((item) => item.id === spot.id);
    if (spot.leader) assert.ok(Math.abs(spot.leader.y2 - y) <= 130, `${spot.id}'s line is ${Math.round(Math.abs(spot.leader.y2 - y))} px high`);
  }
});

test('placement: where there is no room a name waits as a dot, a small one before a great one', () => {
  const names = (minor) => Array.from({ length: 24 }, (_, i) => ({ id: 'p' + i, x: 60 + i * 12, y: 450 + (i % 9) * 12, w: 90, h: 22, minor: minor(i) }));
  const seats = placeLabels(names((i) => i % 2 === 1), { width: 390, height: 1000, points: body });
  assert.ok(seats.some((seat) => seat.dot), 'not every name fits a phone');
  const waiting = (odd) => seats.filter((seat, i) => seat.dot && i % 2 === odd).length;
  assert.ok(waiting(1) > waiting(0), `${waiting(1)} small and ${waiting(0)} great names wait`);
  const picked = names((i) => i % 2 === 1).map((item, i) => ({ ...item, first: i === 11 }));
  assert.ok(!placeLabels(picked, { width: 390, height: 1000, points: body })[11].dot, 'the part picked always has its name');
});

test('placement: a lone name sits straight above its point with no line, the selected name is placed first', () => {
  const [alone] = placeLabels([{ id: 'a', x: 300, y: 300, w: 80, h: 30 }], { width: 900, height: 600 });
  assert.deepEqual(alone, { id: 'a', left: 260, top: 264, w: 80, h: 30, leader: null });
  const pair = placeLabels([
    { id: 'other', x: 300, y: 300, w: 80, h: 30 },
    { id: 'chosen', x: 302, y: 302, w: 80, h: 30, first: true },
  ], { width: 900, height: 600 });
  assert.equal(pair[1].leader, null, 'the selected name keeps the spot above its point');
  assert.notEqual(pair[0].leader, null);
});
