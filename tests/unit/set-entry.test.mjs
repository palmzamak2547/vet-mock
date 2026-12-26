// What a page without an address was showing is read back from its history entry (src/lib/set-entry.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepSet, pageOnReload, setIn } from '../../src/lib/set-entry.js';

let came = 'reload';
performance.getEntriesByType = (kind) => (kind === 'navigation' ? [{ type: came }] : []);
function stand(state, address = {}) {
  globalThis.window = {
    location: { pathname: '/', hash: '', search: '', ...address },
    history: { state, replaceState(next) { this.state = next; this.writes = (this.writes || 0) + 1; } },
  };
  return globalThis.window.history;
}
const set = { subject: 'swine-clinic', topic: null, mode: 'exam', numQuestions: 50, useTimer: false };

test('an entry holds the set of its own page, and is written only when that changes', () => {
  const history = stand({ vmxView: 'config', vmxKey: 'k' });
  keepSet('config', set); keepSet('config', { ...set });
  assert.equal(history.writes, 1);
  assert.equal(history.state.vmxKey, 'k', 'what else the entry holds stays');
  keepSet('topic-select', { subject: 'com5' });
  keepSet('exam', { subject: 'com5' });
  assert.equal(history.writes, 1, 'a page never writes on the entry of another');
  const read = setIn(history.state);
  assert.deepEqual([read.subject, read.mode, read.numQuestions, read.useTimer, read.pastOnly], ['swine-clinic', 'exam', 50, false, null]);
  assert.equal(setIn(history.state, 'topic-select'), null);
});

test('a value of another kind is left out, and an entry without a subject holds nothing', () => {
  const read = setIn({ vmxView: 'config', vmxSet: { subject: 'com5', topic: 4, numQuestions: '10', useTimer: 'yes' } });
  assert.deepEqual([read.subject, read.topic, read.numQuestions, read.useTimer], ['com5', null, null, null]);
  assert.equal(setIn({ vmxView: 'config', vmxSet: { topic: 'x' } }), null);
  assert.equal(setIn({ vmxView: 'config' }), null);
  assert.equal(setIn(null), null);
});

test('a reload opens the page the entry names, unless an address, a hash or a question mark says otherwise', () => {
  const entry = { vmxView: 'config', vmxSet: set };
  stand(entry);
  assert.equal(pageOnReload().view, 'config');
  for (const address of [{ pathname: '/app/study' }, { hash: '#access_token=x' }, { search: '?code=1' }]) {
    stand(entry, address);
    assert.equal(pageOnReload(), null);
  }
  stand({ vmxView: 'notes', vmxNotesSubject: 'com5', vmxNotesTopic: 'com5-rhinitis' });
  assert.deepEqual(pageOnReload(), { view: 'notes', set: { subject: 'com5', topic: 'com5-rhinitis' } });
  // A tab the phone had dropped may come back as a step in the history; the address typed again asks for Home.
  came = 'back_forward'; assert.equal(pageOnReload().view, 'notes');
  came = 'navigate'; assert.equal(pageOnReload(), null);
  came = 'reload';
  stand({ vmxView: 'profile' });
  assert.deepEqual(pageOnReload(), { view: 'profile', set: null });
  // An exam's set waits on Home, and these two need what only a sign-in or a finished paper gives them.
  for (const view of ['exam', 'results', 'auth', 'config', 'notes']) { stand({ vmxView: view }); assert.equal(pageOnReload(), null, view); }
});
