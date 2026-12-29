// The Atlas's own reckoning: how it paints the parts, what the peel slider takes off, the game of finding a
// part by its name, and how near the camera stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS_CATALOG, getAtlasSpecimen } from '../../src/data/atlas-catalog.js';
import { partTint, peelAt, peelOf, peeledLayers, systemTint } from '../../src/data/atlas-tints.js';
import { askable, findDone, showsAnswer, startFind, tapFind, wantedPart } from '../../src/lib/atlas-find.js';
import { atlasBoxDistance, atlasFacing } from '../../src/lib/atlas-workspace.js';

const dog = getAtlasSpecimen('canine-visible-ajou');
const covers = peelOf(dog).layers.flat();
const inside = dog.parts.filter((part) => !covers.includes(part.id));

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
    for (const ids of layers) assert.ok(ids.length && ids.every((id) => specimen.parts.some((part) => part.id === id)), `${specimen.id} ${ids}`);
    assert.equal(stops.length, layers.length ? layers.length + 1 : 0);
  }
});

test('the slider fades one layer after the other, a layer of many parts at once', () => {
  assert.deepEqual(peelOf(dog).layers.map((ids) => ids.length), [1, 1, 89], 'the skin, the muscle, every bone');
  const layers = [['skin'], ['muscle'], ['skull', 'mandible']];
  assert.deepEqual(peelAt(layers, 0), { gone: [], going: null, left: 1 });
  assert.deepEqual(peelAt(layers, 1), { gone: ['skin'], going: null, left: 1 });
  const half = peelAt(layers, 1.5);
  assert.deepEqual([half.gone, half.going, half.left], [['skin'], ['muscle'], 0.5]);
  assert.deepEqual(peelAt(layers, 3).gone, layers.flat());
  assert.equal(peeledLayers(layers, ['muscle']), 0, 'muscle hidden under a skin that shows is not peeled');
  assert.equal(peeledLayers(layers, ['skin', 'muscle', 'liver']), 2);
  assert.equal(peeledLayers(layers, ['skin', 'muscle', 'skull']), 2, 'one bone taken off leaves the layer');
});

test('a round asks ten different parts a finger can reach, of the bones or of the organs', () => {
  const sets = askable(dog, peelOf(dog));
  assert.deepEqual(sets.map((set) => set.label), ['กระดูก', 'อวัยวะ']);
  const [bones, organs] = sets;
  assert.deepEqual(bones.over, ['skin', 'muscle'], 'only the bones and what lies in them show while they are asked');
  assert.deepEqual(organs.over, covers);
  for (const id of ['skull', 'left-femur', 'sacrum']) assert.ok(bones.find.some((part) => part.id === id), id);
  for (const id of ['t7', 'left-rib-5', 'hyoid', 'liver']) assert.ok(!bones.find.some((part) => part.id === id), `${id} is counted, enclosed or no bone`);
  for (const id of ['skin', 'muscle', 'skull', 'lens', 'left-bronchus', 'cystic-duct']) assert.ok(!organs.find.some((part) => part.id === id), id);
  assert.ok(bones.name.every((part) => !part.id.startsWith('right-')), 'one bone of a pair is named once');
  for (const { find } of sets) assert.equal(new Set(startFind(find, { random: () => 0.5 }).ids).size, 10);
  const paths = getAtlasSpecimen('canine-musculoskeletal-stark');
  const [lines, ...none] = askable(paths, peelOf(paths));
  assert.equal(none.length, 0);
  assert.ok(lines.find.every((part) => part.representation !== 'muscle-path'), 'modelled lines are no structure to find');
  assert.deepEqual(lines.name, paths.parts, 'and still have names to go through');
  const small = getAtlasSpecimen('canine-abdomen-pixelbeaker');
  assert.deepEqual(askable(small, peelOf(small)).map((set) => set.find.length), [5], 'few parts: the layers are asked for too');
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

test('a part of the far side is looked at from its own side', () => {
  const between = (from, to) => ({ min: { x: 0, y: 0, z: from }, max: { x: 1, y: 1, z: to } });
  const dog = between(-10, 10);
  const [right, left] = [{ x: 0.1, y: 0.3, z: -1 }, { x: 0.1, y: 0.3, z: 1 }];
  for (const [id, part, from, turns] of [
    ['left-rib-1', between(-1, 3), right, -1], ['left-rib-1', between(-1, 3), left, 1],
    ['right-kidney', between(-4, -2), left, -1], ['path-right-psoas-minor', between(-2, 0), left, -1],
    // Without a side in its name the place decides, and the middle of the body turns nobody round.
    ['spleen', between(2, 8), right, -1], ['spleen', between(2, 8), left, 1],
    ['t7', between(-3, 3), right, 1], ['c4', between(-1, 5), right, 1],
  ]) assert.equal(atlasFacing(from, id, part, dog), turns, `${id} from z ${from.z}`);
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
