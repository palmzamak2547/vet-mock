// "ชี้ชื่ออวัยวะ": the rules of a round, and the pictures it is played on. The drill before it drew its own organs
// (a heart was a red box) and let a point be answered again and again until it was right.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';

import { answer, askedPart, cameraOn, firstRight, nextPart, pathBox, roundDone, roundScore, startRound } from '../../src/lib/name-part.js';
import { PLATES } from '../../src/data/name-plates.generated.js';
import { OSCE_CHECKLISTS } from '../../src/data/osce-checklists.js';

const ROOT = new URL('../../', import.meta.url);
const plate = PLATES[0];
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const wrongFor = (round) => round.options.find((id) => id !== askedPart(round));

test('every question has four different names, the right one among them', () => {
  for (const one of PLATES) {
    const random = seeded(7);
    let round = startRound(one, { random });
    const asked = [];
    while (!roundDone(round)) {
      assert.equal(new Set(round.options).size, 4, one.id);
      assert.ok(round.options.includes(askedPart(round)));
      asked.push(askedPart(round));
      round = nextPart(answer(round, askedPart(round)), one, random);
    }
    assert.deepEqual([...asked].sort(), one.parts.map((part) => part.id).sort(), 'every part is asked once');
    assert.equal(roundScore(round), 100);
  }
});

test('a missed part comes back at the end, and the score keeps the first answer', () => {
  const random = seeded(3);
  let round = startRound(plate, { random });
  const missed = askedPart(round);
  round = answer(round, wrongFor(round));
  const second = answer(round, missed);
  assert.equal(second, round, 'a second tap on the same question changes nothing');
  round = nextPart(round, plate, random);
  const order = [];
  while (!roundDone(round)) { order.push(askedPart(round)); round = nextPart(answer(round, askedPart(round)), plate, random); }
  assert.equal(order.at(-1), missed);
  assert.equal(order.length, plate.parts.length);
  assert.deepEqual(round.missed, [missed]);
  assert.equal(firstRight(round), plate.parts.length - 1);
});

test('a round of what was missed asks those parts only, with names from the whole picture', () => {
  const only = plate.parts.slice(0, 2).map((part) => part.id);
  const round = startRound(plate, { only, random: seeded(5) });
  assert.equal(round.size, 2);
  assert.deepEqual([...round.queue].sort(), [...only].sort());
  assert.equal(round.options.length, 4);
});

test('a question does not move on before it is answered', () => {
  const round = startRound(plate, { random: seeded(2) });
  assert.equal(nextPart(round, plate), round);
  assert.equal(answer(round, 'no-such-part'), round);
});

test('every picture is there, light, and says where it comes from', () => {
  assert.equal(PLATES.length, 6);
  assert.deepEqual(readdirSync(new URL('public/figures/plates/', ROOT)).sort(), PLATES.map((one) => one.src.split('/').at(-1)).sort(), 'no picture is left over');
  for (const one of PLATES) {
    const file = new URL(`public${one.src}`, ROOT);
    assert.ok(existsSync(file), one.src);
    assert.ok(statSync(file).size < 120_000, `${one.src} is ${statSync(file).size} bytes`);
    for (const key of ['title', 'titleEn', 'specimen', 'credit', 'license', 'licenseUrl', 'source']) assert.ok(one[key], `${one.id} has no ${key}`);
    assert.ok(one.parts.length >= 4, 'four names to choose from');
    assert.equal(new Set(one.parts.map((part) => part.th)).size, one.parts.length, `${one.id}: two parts share a Thai name`);
    assert.equal(new Set(one.parts.map((part) => part.en)).size, one.parts.length, `${one.id}: two parts share an English name`);
  }
});

test('every outline lies on its picture, and the camera shows the whole of it', () => {
  for (const one of PLATES) for (const part of one.parts) {
    const box = pathBox(part.path), camera = cameraOn(part.path, one.height), at = `${one.id} ${part.id}`;
    assert.ok(box.w > 8 && box.h > 8, `${at}: nothing to look at`);
    assert.ok(box.x >= -2 && box.y >= -2 && box.x + box.w <= 1002 && box.y + box.h <= one.height + 2, `${at}: off the picture`);
    // The flattest frame of the drill is a phone's, about 0.74 as high as it is wide.
    assert.ok(box.w * camera.scale <= 1000 && box.h * camera.scale <= 740, `${at}: cut by the frame`);
  }
});

test('the parts are parts of the Atlas, so a name leads to its place there', () => {
  const catalogue = ['atlas-catalog.js', 'atlas-visible-dog.js', 'atlas-dogmodel.generated.js'].map((name) => readFileSync(new URL(`src/data/${name}`, ROOT), 'utf8')).join('\n');
  for (const one of PLATES) {
    assert.ok(catalogue.includes(one.specimen), one.specimen);
    for (const part of one.parts) assert.match(catalogue, new RegExp(`['"]${part.id}['"]`), `${one.specimen} has no ${part.id}`);
  }
});

test('OSCE: every step stands in a phase, in both languages, and its picture exists', () => {
  assert.equal(new Set(OSCE_CHECKLISTS.map((station) => station.id)).size, OSCE_CHECKLISTS.length);
  for (const station of OSCE_CHECKLISTS) {
    assert.ok(station.title && station.en && station.icon && station.minutes > 0, station.id);
    assert.equal(station.items.length, station.phases.reduce((sum, phase) => sum + phase.items.length, 0));
    assert.ok(station.items.some((item) => item.weight === 2), `${station.id} has no key step`);
    if (station.source) assert.match(station.source.url, /^https:\/\//);
    for (const phase of station.phases) assert.ok(phase.title && phase.en, station.id);
    for (const item of station.items) {
      assert.ok(item.text && item.en, `${station.id}: ${item.text || item.en}`);
      assert.doesNotMatch(item.en, /[\u0e00-\u0e7f]/, item.en);
      if (!item.look) continue;
      const [id, part] = item.look.split('/');
      const plateOf = PLATES.find((one) => one.id === id), shown = plateOf?.parts.find((other) => other.id === part);
      assert.ok(shown, item.look);
      // The card's picture is twice as wide as it is high.
      const box = pathBox(shown.path);
      assert.ok(box.h * cameraOn(shown.path, plateOf.height).scale <= 500, `${item.look}: cut by the card`);
    }
  }
});

test('OSCE: used-up CO₂ absorbent is the purple one', () => {
  // The old station called pink or violet granules fresh. Ethyl violet turns purple as the absorbent is used up.
  const step = OSCE_CHECKLISTS.flatMap((station) => station.items).find((item) => /CO₂ absorbent/.test(item.en));
  assert.match(step.en, /purple means used up/);
  assert.match(step.text, /ม่วงแปลว่าหมดสภาพ/);
});
