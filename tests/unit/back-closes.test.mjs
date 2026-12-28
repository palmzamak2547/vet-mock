// A sheet of hooks/useBackCloses.js hears Back from the moment it has a history entry. It used to listen only once
// React had run the effects of the drawn sheet: on a busy machine a Back in between went to the app, and the sheet
// stayed open with no entry left to close it.
// And a sheet that a link opened gets its entry with the first touch: Firefox's Back passes over a page nobody has touched,
// so with an entry pushed before that, Back never closed the film a link had opened (CI, 27 December, every time).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

const { useBackCloses } = await import('../../src/hooks/useBackCloses.js');

function page(more = {}) {
  const entries = [{ vmxView: 'lab' }];
  const listeners = [];
  globalThis.window = {
    ...more,
    history: {
      scrollRestoration: 'auto',
      get state() { return entries.at(-1); },
      pushState(state) { entries.push(state); },
      replaceState(state) { entries[entries.length - 1] = state; },
    },
    location: { href: 'https://vetmock.com/#lab' },
    addEventListener(type, fn) { listeners.push([type, fn]); },
    removeEventListener(type, fn) { const at = listeners.findIndex(([t, f]) => t === type && f === fn); if (at >= 0) listeners.splice(at, 1); },
  };
  let sheet;
  // The server's renderer runs no effect, which is the page before React has come round to them.
  renderToString(createElement(() => { sheet = useBackCloses(); return null; }));
  const send = (type, event = {}) => { for (const [t, fn] of [...listeners]) if (t === type) fn(event); };
  /** Back, and whether the sheet kept it from the app. */
  const back = () => {
    entries.pop();
    let kept = false;
    send('popstate', { state: entries.at(-1), stopImmediatePropagation() { kept = true; } });
    return kept;
  };
  return { entries, listeners, sheet, send, back };
}

test('Back in the same moment a sheet opens is the sheet\'s, before anything is drawn', () => {
  const { entries, sheet, back } = page();
  sheet.show();
  assert.equal(entries.length, 2);
  assert.equal(back(), true, 'the app heard the Back that belongs to the sheet');
});

test('a sheet a link opened gets its entry with the first touch, once', () => {
  const userActivation = { hasBeenActive: false };
  const { entries, listeners, sheet, send, back } = page({ navigator: { userActivation } });
  const quiet = listeners.length;
  sheet.show();
  assert.equal(entries.length, 1, 'an entry over a page nobody has touched is one Back passes over');
  send('keydown'); // Escape and the like touch nothing
  assert.equal(entries.length, 1);
  userActivation.hasBeenActive = true;
  send('pointerup'); send('pointerup');
  assert.equal(entries.length, 2);
  assert.equal(back(), true);
  assert.ok(listeners.length <= quiet + 1, 'nothing goes on waiting for a touch');
});

test('a sheet that a link of the site opened has no entry: Back is the page\'s, and leads to where the link is', () => {
  const { entries, sheet, send, back } = page({ navigator: { userActivation: { hasBeenActive: true } } });
  entries.push({ vmxView: 'tissues' });
  sheet.show({ entry: false });
  send('pointerup');
  assert.equal(entries.length, 2);
  let after = 0;
  sheet.hide(() => { after += 1; });
  sheet.hide(() => { after += 1; });
  assert.equal(after, 1, 'what waits for its close runs once');
  sheet.show({ entry: false });
  assert.equal(back(), false, 'the sheet kept a Back that belongs to the page');
  assert.equal(entries.at(-1).vmxView, 'lab');
  sheet.show(); // the next one, tapped on this page, has its own again
  assert.equal(entries.length, 2);
  assert.equal(back(), true);
});

test('a sheet closed before any touch leaves nothing behind, and what waited for its close still runs', () => {
  const userActivation = { hasBeenActive: false };
  const { entries, sheet, send } = page({ navigator: { userActivation } });
  sheet.show();
  let after = 0;
  sheet.hide(() => { after += 1; });
  sheet.hide(() => { after += 1; }); // the second of a double tap
  userActivation.hasBeenActive = true;
  send('pointerup');
  assert.deepEqual([entries.length, after], [1, 1]);
});
