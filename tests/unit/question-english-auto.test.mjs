// A course put into English by a model (scripts/lib/question-en-auto.mjs): what may go in, and what is held for a person.
// Nothing here asks a model: the two readers are stand-ins.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { batches, everySoOften, translate } from '../../scripts/lib/question-en-auto.mjs';
import { stillThai, withCourse } from '../../scripts/lib/question-en.mjs';

const question = (id, extra = {}) => ({ id, subject: 'x', type: 'mcq', q: `ข้อ ${id} ให้ยา 20 mg/kg กี่วัน`, options: ['5 วัน', '7 วัน'], answer: 1, explain: 'ให้ 7 วัน\n- ยา 20 mg/kg', ...extra });
const good = (id) => `#${id}\n@q Question ${id}: 20 mg/kg is given for how many days?\n@A 5 days\n@B 7 days\n@explain Give it for 7 days\n- The drug at 20 mg/kg`;
const same = async () => ({ differs: [] });

test('the questions keep their order, and a group holds no more than one call can carry', () => {
  const all = Array.from({ length: 21 }, (_, i) => question(i + 1));
  const groups = batches(all, { count: 8 });
  assert.deepEqual(groups.map((g) => g.length), [8, 8, 5]);
  assert.deepEqual(groups.flat().map((q) => q.id), all.map((q) => q.id));
  assert.deepEqual(batches([question(1, { explain: 'ก'.repeat(500) }), question(2)], { chars: 300 }).map((g) => g.length), [1, 1], 'a long question goes alone, and is not left out');
});

test('a version that lost a number goes back once, with what was wrong named', async () => {
  const asked = [];
  const write = async (user) => { asked.push(user); return asked.length === 1 ? `${good(1)}\n${good(2).replaceAll('20 mg/kg', 'the dose')}` : good(2); };
  const { put, held } = await translate([question(1), question(2)], { write, compare: same });
  assert.deepEqual(Object.keys(put), ['1', '2']);
  assert.deepEqual(held, []);
  assert.equal(asked.length, 2);
  assert.match(asked[1], /^#2 /, 'only the refused one is asked again');
  assert.match(asked[1], /2: q: number 20 is not in the English/);
});

test('one that fails twice is held, and the rest of its group still goes in', async () => {
  const write = async () => `${good(1)}\n#2\n@q ยังเป็นไทย 20 mg/kg`;
  const { put, held } = await translate([question(1), question(2)], { write, compare: same });
  assert.deepEqual(Object.keys(put), ['1']);
  assert.equal(held.length, 1);
  assert.equal(held[0].id, '2');
  assert.match(held[0].why, /Thai left/);
});

test('one whose meaning moved is held for a person', async () => {
  const seen = [];
  const compare = async (user) => { seen.push(user); return { differs: [{ id: '2', field: 'q', why: 'the Thai asks for the dose' }] }; };
  const { put, held } = await translate([question(1), question(2)], { write: async () => `${good(1)}\n${good(2)}`, compare });
  assert.deepEqual(Object.keys(put), ['1']);
  assert.deepEqual(held, [{ id: '2', why: 'q: the Thai asks for the dose' }]);
  assert.match(seen[0], /ให้ยา 20 mg\/kg[\s\S]*20 mg\/kg is given/, 'the second reader sees both languages');
});

test('without a second reading nothing goes in', async () => {
  const { put, held } = await translate([question(1)], { write: async () => good(1), compare: async () => null });
  assert.deepEqual(put, {});
  assert.deepEqual(held, [{ id: '1', why: 'no second reading' }]);
});

test('the balance is looked at every fifty calls, however many workers ask at once', async () => {
  let looks = 0; let open = 0; let calls = 0;
  const watch = everySoOften(50, async () => { looks += 1; });
  // Twelve workers whose answers come in bunches: counted as they end, the fiftieth went by between two of them.
  const worker = async () => { while (calls < 600) { calls += 1; await watch(); open += 1; await new Promise((r) => setTimeout(r, open % 3)); open -= 1; } };
  await Promise.all(Array.from({ length: 12 }, worker));
  assert.equal(looks, 12);
  const low = everySoOften(2, async () => { throw new Error('under the floor'); });
  await low();
  await assert.rejects(low, /under the floor/);
});

test('a course on its way says which questions still wait', () => {
  const all = [question(12), question(3), { ...question(4), q: 'Which drug?', options: ['A', 'B'], explain: 'None' }];
  const whole = { q: 'Question 12: 20 mg/kg is given for how many days?', options: ['5 days', '7 days'], explain: 'Give it for 7 days\n- The drug at 20 mg/kg' };
  assert.deepEqual(stillThai(all, {}), [3, 12], 'one without Thai never waits');
  assert.deepEqual(stillThai(all, { 12: whole }), [3]);
});

test('a course written for the first time gets its line in the list the page fetches from', () => {
  const list = readFileSync(new URL('../../src/lib/question-language.js', import.meta.url), 'utf8');
  assert.equal(withCourse(list, 'com1'), list, 'one that is there stays as it is');
  const next = withCourse(list, 'never-seen');
  assert.match(next, /\n  'never-seen': \(\) => import\('\.\.\/data\/question-en\/never-seen\.js'\),\n\};/);
  assert.equal(next.replace(/\n  'never-seen'.*/, ''), list, 'and nothing else changes');
  assert.match(withCourse(list, 'com9'), /\n  com9: /);
  assert.throws(() => withCourse('nothing here', 'com9'), /no longer holds its list/);
});

test('only a person starts the workflow that pays, and what it makes waits as a draft', () => {
  const wf = readFileSync(new URL('../../.github/workflows/question-english.yml', import.meta.url), 'utf8');
  assert.match(wf, /\non:\n  workflow_dispatch:\n    inputs:/);
  assert.doesNotMatch(wf, /^  (push|schedule|pull_request|workflow_run):/m);
  assert.match(wf, /gh pr create --draft --base main/);
  assert.match(wf, /default: '8'/, 'a first press tries eight questions');
  assert.doesNotMatch(wf.match(/run: \|[\s\S]*?question-en\.mjs auto.*/)[0], /\$\{\{/, 'what is typed into the form reaches the shell as a variable, never as code');
});
