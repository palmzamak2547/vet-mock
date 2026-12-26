// The Atlas's own reckoning: how it paints the parts, what the peel slider takes off, the game of finding a
// part by its name, and how near the camera stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS_CATALOG, getAtlasSpecimen } from '../../src/data/atlas-catalog.js';
import { partTint, peelAt, peelOf, peeledLayers, systemTint } from '../../src/data/atlas-tints.js';
import { findDone, findable, showsAnswer, startFind, tapFind, wantedPart } from '../../src/lib/atlas-find.js';
import { atlasBoxDistance } from '../../src/lib/atlas-workspace.js';

const dog = getAtlasSpecimen('canine-visible-ajou');
const inside = dog.parts.filter((part) => !peelOf(dog).layers.includes(part.id));

test('organs that lie against each other are told apart by their paint', () => {
  for (const [a, b] of [['liver', 'stomach'], ['stomach', 'small-intestine'], ['heart', 'left-lung'], ['liver', 'gallbladder'], ['cerebrum', 'cerebellum']]) {
    const paint = (id) => partTint(dog.parts.find((part) => part.id === id));
    const [p, q] = [paint(a), paint(b)].map((hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)));
    assert.ok(Math.hypot(...p.map((value, at) => value - q[at])) > 20, `${a} and ${b}`);
  }
  for (const specimen of ATLAS_CATALOG) for (const part of specimen.parts || []) assert.match(partTint(part), /^#[\da-f]{6}$/);
  assert.equal(systemTint('ไม่มีหมวดนี้'), partTint({ id: 'nothing' }));
});

test('every layer the slider peels is a part of its specimen, and has a name for the step under it', () => {
  for (const specimen of ATLAS_CATALOG) {
    const { layers, stops } = peelOf(specimen);
    for (const id of layers) assert.ok(specimen.parts.some((part) => part.id === id), `${specimen.id} ${id}`);
    assert.equal(stops.length, layers.length ? layers.length + 1 : 0);
  }
});

test('the slider fades one layer after the other', () => {
  const layers = ['skin', 'muscle', 'bones'];
  assert.deepEqual(peelAt(layers, 0), { gone: [], going: null, left: 1 });
  assert.deepEqual(peelAt(layers, 1), { gone: ['skin'], going: null, left: 1 });
  const half = peelAt(layers, 1.5);
  assert.deepEqual([half.gone, half.going, half.left], [['skin'], 'muscle', 0.5]);
  assert.deepEqual(peelAt(layers, 3).gone, layers);
  assert.equal(peeledLayers(layers, ['muscle']), 0, 'muscle hidden under a skin that shows is not peeled');
  assert.equal(peeledLayers(layers, ['skin', 'muscle', 'liver']), 2);
});

test('a round asks ten different parts a finger can reach', () => {
  const pool = findable(dog, peelOf(dog).layers);
  for (const id of ['skin', 'muscle', 'bones', 'lens', 'left-bronchus', 'cystic-duct']) assert.ok(!pool.some((part) => part.id === id), id);
  const game = startFind(pool, { random: () => 0.5 });
  assert.equal(new Set(game.ids).size, 10);
  const paths = getAtlasSpecimen('canine-musculoskeletal-stark');
  assert.ok(findable(paths).every((part) => part.representation !== 'muscle-path'), 'modelled lines are no structure to find');
  const small = getAtlasSpecimen('canine-abdomen-pixelbeaker');
  assert.equal(findable(small, peelOf(small).layers).length, 5, 'few parts: the layers are asked for too');
});

test('only the first tap counts as found, and three misses show the part', () => {
  let game = startFind(inside.slice(0, 3), { random: () => 0 });
  const [one, two, three] = game.ids;
  game = tapFind(game, one);
  assert.deepEqual([game.at, game.marks, game.last], [1, ['first'], { id: one, right: true }]);
  game = tapFind(game, three);
  assert.deepEqual([game.at, showsAnswer(game), game.last], [1, false, { id: three, right: false }]);
  game = tapFind(game, two);
  assert.deepEqual(game.marks, ['first', 'later']);
  for (let i = 0; i < 3; i += 1) game = tapFind(game, one);
  assert.ok(showsAnswer(game));
  game = tapFind(game, wantedPart(game));
  assert.deepEqual(game.marks, ['first', 'later', 'shown']);
  assert.ok(findDone(game));
  assert.equal(tapFind(game, one), game, 'a finished round takes no more taps');
});

test('the camera stands as near as the box allows, with every corner inside the frame', () => {
  const box = { min: { x: -3, y: -1, z: -0.5 }, max: { x: 3, y: 1, z: 0.5 } };
  const centre = { x: 0, y: 0, z: 0 };
  const fov = 34; const aspect = 1.6; const half = Math.tan((fov * Math.PI) / 360);
  const side = atlasBoxDistance(box, centre, { x: 0, y: 0, z: 1 }, fov, aspect, 1);
  // Seen from the side the length decides: the near corners touch the edges of the frame.
  assert.ok(Math.abs(3 / ((side - 0.5) * half * aspect) - 1) < 1e-6);
  const front = atlasBoxDistance(box, centre, { x: 1, y: 0, z: 0 }, fov, aspect, 1);
  assert.ok(Math.abs(1 / ((front - 3) * half) - 1) < 1e-6, 'from the head the height decides');
  const round = Math.hypot(3, 1, 0.5) / Math.sin((fov * Math.PI) / 360);
  assert.ok(side < round * 0.7, 'much nearer than the sphere round the same dog');
  assert.ok(Number.isFinite(atlasBoxDistance(box, centre, { x: 0, y: 1, z: 0 }, fov, aspect)), 'straight from above');
});
