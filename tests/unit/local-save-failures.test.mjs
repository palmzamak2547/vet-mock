import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLocalExtras } from '../../src/lib/local-extras.js';
import { addNote, updateNote, deleteNote, loadNotes } from '../../src/lib/video-notes.js';
import { addPin, removePin, clearPinboard, loadPins, removePins } from '../../src/lib/pinboard.js';

test('failed note edits and pin mutations retain the saved copy and return failure', () => {
  const data = new Map();
  let full = false;
  globalThis.window = {
    localStorage: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => { if (full) throw new Error('QuotaExceeded'); data.set(key, value); },
    }, dispatchEvent() {},
  };
  try {
    const note = addNote('video', 10, 'saved note');
    const pin = addPin({ type: 'note', payload: { qKey: 'q' }, label: 'saved pin' });
    assert.ok(note && pin);
    full = true;
    assert.equal(addNote('video', 11, 'unsaved draft'), null);
    assert.equal(updateNote('video', note.id, 'unsaved edit'), false);
    assert.equal(deleteNote('video', note.id), false);
    assert.deepEqual(loadNotes('video'), [note]);
    assert.equal(addPin({ type: 'note', payload: { qKey: 'other' }, label: 'unsaved' }), null);
    assert.equal(removePin(pin.id), false);
    assert.equal(clearPinboard(), false);
    assert.deepEqual(loadPins(), [pin]);
  } finally { delete globalThis.window; }
});

test('deletion uses the latest restored bundle before a storage event arrives', t => {
  const a = { id: 1, type: 'question', payload: { id: 301 }, label: 'A', addedAt: 1 };
  const b = { id: 2, type: 'question', payload: { id: 302 }, label: 'B', addedAt: 2 };
  const changes = { 'vmx-pinboard': [a, b], 'vmx-video-notes': { lesson: { notes: [{ id: 1, text: 'new note', t: 35 }] } } };
  assert.equal(parseLocalExtras({ format: 'vetmock-local-extras-v1', data: changes }).success, true);
  let bundle = JSON.stringify({ 'vmx-pinboard': [a] });
  let blocked = false;
  globalThis.window = { localStorage: {
    getItem: key => {
      if (blocked) throw new Error('Storage unavailable');
      return key === 'vmx-local-extras-v1' ? bundle : null;
    },
    setItem: (_key, value) => { bundle = value; },
  } };
  t.after(() => { delete globalThis.window; });
  const shown = loadPins();
  assert.deepEqual(shown, [a]);
  bundle = JSON.stringify(changes); // Another tab wrote; its storage event is still queued.
  blocked = true;
  assert.equal(removePins(shown), false);
  assert.deepEqual(JSON.parse(bundle), changes);
  blocked = false;
  assert.equal(removePins(shown), true);
  assert.deepEqual(JSON.parse(bundle), { ...changes, 'vmx-pinboard': [b] });
});
