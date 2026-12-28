import test from 'node:test';
import assert from 'node:assert/strict';
import { searchQuestions } from '../../src/lib/search.js';

test('CO2 finds CO₂ in the bank, and CO₂ finds CO2', () => {
  const bank = [{ id: 1, q: 'PaCO₂ สูงและ HCO₃⁻ ต่ำ', options: [] }, { id: 2, q: 'ให้ CO2', options: [] }, { id: 3, q: 'ให้ O2', options: [] }];
  const ids = (query) => searchQuestions(bank, query).map((q) => q.id);
  assert.deepEqual(ids('co2'), [1, 2]);
  assert.deepEqual(ids('CO₂'), [1, 2]);
  assert.deepEqual(ids('hco3-'), [1]);
});
