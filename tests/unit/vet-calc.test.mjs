// ============================================================
// vet-calc.test.mjs — the numbers a student copies from the calculator
// ============================================================
// Two defects found in review (B73):
//   • Fluid: the daily maintenance was divided by the correction window, so
//     any window shorter than 24 h over-infused. A 4 kg cat at 7% corrected
//     over 12 h was told 43.3 mL/h; the deficit share plus the hourly share
//     of the daily maintenance is 33.3 mL/h.
//   • CRI: the tab's own worked example said "ดูดยา ≈ 1.5 mL" while the tab
//     itself computes 3.75 mL. 1.5 mL would deliver 2 µg/kg/min, not 5.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  fluidPlan, criPlan, CRI_EXAMPLE, rer, dosePlan, syringeFor, transfusionPlan, insulinPlan, bsaPlan, UNITS, show,
} from '../../src/lib/vet-calc.js';

const calc = readFileSync(new URL('../../src/components/VetCalculator.jsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('a 24 h correction window gives the same rate as before', () => {
  const p = fluidPlan({ bw: 4, dehydPct: 7, hours: 24 });
  assert.equal(p.deficit, 280);
  assert.equal(p.maint, 240);
  assert.equal(p.total, 520);
  assert.equal(p.ratePerHr, 21.7);
});

test('maintenance is a daily volume whatever the correction window', () => {
  // deficit 280 mL over 12 h = 23.3 mL/h, maintenance 240 mL/day = 10 mL/h
  assert.equal(fluidPlan({ bw: 4, dehydPct: 7, hours: 12 }).ratePerHr, 33.3);
  // 280/6 + 10 = 56.7
  assert.equal(fluidPlan({ bw: 4, dehydPct: 7, hours: 6 }).ratePerHr, 56.7);
  // The old arithmetic, (deficit + maintenance) / window, over-infused.
  assert.notEqual(fluidPlan({ bw: 4, dehydPct: 7, hours: 12 }).ratePerHr, Math.round((520 / 12) * 10) / 10);
});

test('the ongoing-loss estimate is daily, like maintenance', () => {
  // 280/12 + (240 + 120)/24 = 23.33 + 15 = 38.3
  const p = fluidPlan({ bw: 4, dehydPct: 7, hours: 12, ongoing: 120 });
  assert.equal(p.ratePerHr, 38.3);
  assert.equal(p.rateAfter, 15);
  assert.equal(p.total, 640);
});

test('empty or impossible input shows a dash, never NaN', () => {
  assert.deepEqual(fluidPlan({ bw: '', dehydPct: '' }), { deficit: null, maint: null, total: null, ratePerHr: null, rateAfter: null });
  assert.equal(fluidPlan({ bw: 4, dehydPct: 7, hours: 0 }).ratePerHr, null);
  assert.equal(criPlan({ bw: 20, target: 5, stock: 40, bag: 250, rate: 0 }).drugMl, null);
});

test('the CRI worked example is what the tab computes, and delivers the target', () => {
  const p = criPlan(CRI_EXAMPLE);
  assert.equal(p.mgPerHr, 6);
  assert.equal(p.concNeeded, 0.6);
  assert.equal(p.drugMl, 3.75);
  // Round trip the note tells the student to do: conc × rate ÷ BW × 1000/60.
  const conc = (p.drugMl * CRI_EXAMPLE.stock) / CRI_EXAMPLE.bag;
  const back = (conc * CRI_EXAMPLE.rate) / CRI_EXAMPLE.bw * 1000 / 60;
  assert.ok(Math.abs(back - CRI_EXAMPLE.target) < 1e-9, `round trip gives ${back} µg/kg/min`);
});

test('the calculator screen uses these helpers and prints the example from them', () => {
  assert.match(calc, /from '\.\.\/lib\/vet-calc\.js'/);
  assert.match(calc, /fluidPlan\(/);
  assert.match(calc, /criPlan\(CRI_EXAMPLE\)/);
  assert.doesNotMatch(calc, /ดูดยา ≈ 1\.5 mL/, 'the hand-typed wrong example is gone');
  assert.doesNotMatch(calc, /total \/ hr/, 'no whole-day volume divided by the correction window');
});

test('resting energy: the straight line between 2 and 30 kg, the curve outside it', () => {
  assert.deepEqual(rer(20), { linear: 670, allometric: 662, use: 'linear' });
  assert.equal(rer(1).use, 'allometric');
  assert.equal(rer(45).use, 'allometric');
  assert.equal(rer('').use, null);
});

test('a dose, the volume to draw and the syringe that holds it', () => {
  assert.deepEqual(dosePlan({ bw: '20', dose: '22', conc: '100' }), { mg: 440, ml: 4.4 });
  assert.deepEqual(dosePlan({ bw: '20', dose: '22' }), { mg: 440, ml: null });
  assert.deepEqual(dosePlan({ dose: '22', conc: '0' }), { mg: null, ml: null });
  assert.deepEqual([0.4, 1, 1.2, 4.4, 5, 21, 51, 0, null].map(syringeFor), [1, 1, 3, 5, 5, 50, null, null, null]);
});

test('blood: a target no higher than the PCV of now gives no volume, and says so', () => {
  assert.deepEqual(transfusionPlan({ bw: 20, species: 'dog', now: 12, target: 25, donor: 60 }), { ml: 390, lower: false });
  assert.equal(transfusionPlan({ bw: 4, species: 'cat', now: 12, target: 25, donor: 60 }).ml, 57);
  // It used to answer -150 mL.
  assert.deepEqual(transfusionPlan({ bw: 20, species: 'dog', now: 30, target: 25, donor: 60 }), { ml: null, lower: true });
  assert.deepEqual(transfusionPlan({ bw: 20, now: 12, target: 25, donor: 0 }), { ml: null, lower: false });
});

test('insulin and body surface go by the animal', () => {
  assert.equal(insulinPlan({ bw: 20, species: 'dog' }), 44);
  assert.equal(insulinPlan({ bw: 4, species: 'cat' }), 4.4);
  assert.deepEqual(bsaPlan({ bw: 20, species: 'dog', dose: 30 }), { m2: 0.744, mg: 22.32 });
  assert.deepEqual(bsaPlan({ bw: 4, species: 'cat' }), { m2: 0.252, mg: null });
});

test('units, and a number as it is written on the page', () => {
  assert.deepEqual(UNITS.temp.rows(38.5).map(([v]) => v), [101.3, 311.6]);
  assert.deepEqual(UNITS.mass.rows(100).map(([v]) => v), [100000, 0.1, 1.5432]);
  assert.deepEqual(UNITS.rate.rows(60).map(([v]) => v), [20, 60, 1]);
  assert.equal(show(1400), '1,400');
  assert.equal(show(NaN), '');
});
